import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../../../test/renderWithProviders';
import type { ChangelogRelease } from '../types';
import { ChangeGroups } from './ChangeGroups';
import { ReleaseCard } from './ReleaseCard';
import { WhatsNewModal } from './WhatsNewModal';

const mockDismiss = jest.fn();
const mockWhatsNew = { releases: [] as ChangelogRelease[], visible: true, dismiss: mockDismiss };

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('../useWhatsNew', () => ({ useWhatsNew: () => mockWhatsNew }));

const release: ChangelogRelease = {
  version: '1.0.2',
  date: '2026-12-06',
  items: [
    { type: 'fixed', de: 'Freigabe erstellen hängt nicht mehr', en: 'Creating a share no longer hangs' },
    { type: 'new', de: 'Homescreen Widgets', en: 'Home screen widgets' },
    { type: 'improved', de: 'Live Stände schneller', en: 'Faster live scores' },
  ],
};

describe('ChangeGroups', () => {
  it('groups the changes under one heading per kind, ordered new, improved, bug fixes', async () => {
    await renderWithProviders(<ChangeGroups items={release.items} />);

    const headings = [await screen.findByText('Neu'), screen.getByText('Verbessert'), screen.getByText('Bug Fixes')];

    expect(headings).toHaveLength(3);

    const texts = screen.getAllByText(/Widgets|schneller|hängt/).map((node) => node.props.children);

    expect(texts).toEqual(['Homescreen Widgets', 'Live Stände schneller', 'Freigabe erstellen hängt nicht mehr']);
  });

  it('counts design changes as improvements, shows a count for several and hides empty groups', async () => {
    const items: ChangelogRelease['items'] = [
      { type: 'improved', de: 'Eins', en: 'One' },
      { type: 'design', de: 'Zwei', en: 'Two' },
    ];

    await renderWithProviders(<ChangeGroups items={items} />);

    expect(await screen.findByText('Verbessert')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.queryByText('Design')).toBeNull();
    expect(screen.queryByText('Neu')).toBeNull();
    expect(screen.queryByText('Bug Fixes')).toBeNull();
  });
});

describe('ReleaseCard', () => {
  it('shows version, date and the installed badge for the running version', async () => {
    await renderWithProviders(<ReleaseCard release={release} current />);

    expect(await screen.findByText('Version 1.0.2')).toBeTruthy();
    expect(screen.getByText('Installiert')).toBeTruthy();
    expect(screen.getByText(/Dezember 2026/)).toBeTruthy();
  });

  it('says "In Arbeit" for a release without a date and has no installed badge', async () => {
    await renderWithProviders(<ReleaseCard release={{ ...release, date: '' }} />);

    expect(await screen.findByText('In Arbeit')).toBeTruthy();
    expect(screen.queryByText('Installiert')).toBeNull();
  });
});

describe('WhatsNewModal', () => {
  it('lists at most four new features and leaves the fixes out', async () => {
    const news = ['Eins', 'Zwei', 'Drei', 'Vier', 'Fünf'].map((de) => ({ type: 'new' as const, de, en: de }));

    mockWhatsNew.releases = [{ version: '1.1.0', date: '', items: [...news, ...release.items.filter((item) => item.type === 'fixed')] }];

    await renderWithProviders(<WhatsNewModal />);

    expect(await screen.findByText('Neu in 1.1.0')).toBeTruthy();
    expect(screen.getByText('Vier')).toBeTruthy();
    expect(screen.queryByText('Fünf')).toBeNull();
    expect(screen.queryByText('Bug Fixes')).toBeNull();
  });

  it('falls back to the other changes when nothing is new, and closes with "Alles klar"', async () => {
    mockWhatsNew.releases = [{ version: '1.0.3', date: '', items: release.items.filter((item) => item.type === 'fixed') }];

    await renderWithProviders(<WhatsNewModal />);
    await fireEvent.press(await screen.findByText('Alles klar'));

    expect(screen.getByText('Freigabe erstellen hängt nicht mehr')).toBeTruthy();
    expect(mockDismiss).toHaveBeenCalled();
  });
});
