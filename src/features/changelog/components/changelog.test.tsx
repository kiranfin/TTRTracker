import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../../../test/renderWithProviders';
import type { ChangelogRelease } from '../types';
import { ChangeList } from './ChangeList';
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

describe('ChangeList', () => {
  it('shows a badge per kind and orders new before improved before fixed', async () => {
    await renderWithProviders(<ChangeList items={release.items} />);

    expect(await screen.findByText('Neu')).toBeTruthy();
    expect(screen.getByText('Verbessert')).toBeTruthy();
    expect(screen.getByText('Behoben')).toBeTruthy();

    const texts = screen.getAllByText(/Widgets|schneller|hängt/).map((node) => node.props.children);

    expect(texts).toEqual(['Homescreen Widgets', 'Live Stände schneller', 'Freigabe erstellen hängt nicht mehr']);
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
    expect(screen.queryByText('Behoben')).toBeNull();
  });

  it('falls back to the other changes when nothing is new, and closes with "Alles klar"', async () => {
    mockWhatsNew.releases = [{ version: '1.0.3', date: '', items: release.items.filter((item) => item.type === 'fixed') }];

    await renderWithProviders(<WhatsNewModal />);
    await fireEvent.press(await screen.findByText('Alles klar'));

    expect(screen.getByText('Freigabe erstellen hängt nicht mehr')).toBeTruthy();
    expect(mockDismiss).toHaveBeenCalled();
  });
});
