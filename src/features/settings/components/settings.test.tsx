import { fireEvent, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { AccentPresets } from '@/src/components/AccentPresets';
import { useI18n } from '@/src/i18n/I18nProvider';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import type { SettingsController } from '../hooks/useSettings';
import { ConnectionsSection } from './ConnectionsSection';
import { ProfileSection } from './ProfileSection';
import { SystemSection } from './SystemSections';

type Overrides = Partial<Record<keyof SettingsController, unknown>>;

// The controller has dozens of fields; a section only reads a few, so the tests pass just those.
function WithSettings({ overrides, render }: { overrides: Overrides; render: (settings: SettingsController) => ReactElement }) {
  const { t } = useI18n();
  const settings = { t, ...overrides } as unknown as SettingsController;

  return render(settings);
}

const emptyProfile: Overrides = {
  savedMeNuid: null,
  savedMeName: null,
  savedMeClub: null,
  ttrGoal: null,
  birthYear: null,
  openSavedMeProfile: jest.fn(),
};

describe('AccentPresets', () => {
  it('shows the seven presets and a custom tile', async () => {
    await renderWithProviders(<AccentPresets value="#1a5cd6" customOpen={false} onSelectPreset={jest.fn()} onSelectCustom={jest.fn()} />);

    for (const label of ['Tischblau', 'Hallengrün', 'Pink', 'Violett', 'Petrol', 'Graphit', 'Orange', 'Eigene']) {
      expect(await screen.findByText(label)).toBeTruthy();
    }
  });

  it('marks the preset that matches the accent', async () => {
    await renderWithProviders(<AccentPresets value="#11753a" customOpen={false} onSelectPreset={jest.fn()} onSelectCustom={jest.fn()} />);

    expect((await screen.findByLabelText('Hallengrün')).props.accessibilityState.selected).toBe(true);
    expect(screen.getByLabelText('Tischblau').props.accessibilityState.selected).toBe(false);
  });

  it('marks the custom tile for a color that is no preset', async () => {
    await renderWithProviders(<AccentPresets value="#facc15" customOpen={false} onSelectPreset={jest.fn()} onSelectCustom={jest.fn()} />);

    expect((await screen.findByLabelText('Eigene Farbe')).props.accessibilityState.selected).toBe(true);
    expect(screen.getByLabelText('Tischblau').props.accessibilityState.selected).toBe(false);
  });

  it('hands over the light color of a tapped preset and reports the custom tile', async () => {
    const onSelectPreset = jest.fn();
    const onSelectCustom = jest.fn();

    await renderWithProviders(<AccentPresets value="#1a5cd6" customOpen={false} onSelectPreset={onSelectPreset} onSelectCustom={onSelectCustom} />);

    await fireEvent.press(await screen.findByLabelText('Pink'));
    await fireEvent.press(screen.getByLabelText('Eigene Farbe'));

    expect(onSelectPreset).toHaveBeenCalledWith('#b8216b');
    expect(onSelectCustom).toHaveBeenCalled();
  });
});

describe('ProfileSection', () => {
  it('invites to set up a profile and opens the player picker', async () => {
    const openSheet = jest.fn();

    await renderWithProviders(
      <WithSettings overrides={emptyProfile} render={(settings) => <ProfileSection settings={settings} openSheet={openSheet} />} />,
    );

    expect(await screen.findByText('Noch kein Profil')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Festlegen'));

    expect(openSheet).toHaveBeenCalledWith('mePlayer');
  });

  it('shows the saved player and opens the profile, while "Ändern" opens the picker', async () => {
    const openSheet = jest.fn();
    const openSavedMeProfile = jest.fn();

    await renderWithProviders(
      <WithSettings
        overrides={{ ...emptyProfile, savedMeNuid: 'NU1', savedMeName: 'Max Müller', ttrGoal: 1650, openSavedMeProfile }}
        render={(settings) => <ProfileSection settings={settings} openSheet={openSheet} />}
      />,
    );

    await fireEvent.press(await screen.findByText('Max Müller'));
    expect(openSavedMeProfile).toHaveBeenCalled();

    await fireEvent.press(screen.getByLabelText('Ändern'));
    expect(openSheet).toHaveBeenCalledWith('mePlayer');
    expect(screen.getByText('1650')).toBeTruthy();
  });
});

describe('ConnectionsSection', () => {
  const signedOut: Overrides = { user: null, isAuthenticated: false, myttStatus: null, grants: [] };

  it('explains that the account is only for sharing and sends the grants row to the sign in', async () => {
    const openSheet = jest.fn();

    await renderWithProviders(
      <WithSettings overrides={signedOut} render={(settings) => <ConnectionsSection settings={settings} openSheet={openSheet} />} />,
    );

    expect(await screen.findByText('Nur zum Teilen nötig, alles andere geht ohne Konto')).toBeTruthy();
    expect(screen.getByText('Nicht verbunden')).toBeTruthy();

    await fireEvent.press(screen.getByText('Freigaben'));
    expect(openSheet).toHaveBeenCalledWith('account');
  });

  it('shows a connected myTischtennis as a badge', async () => {
    await renderWithProviders(
      <WithSettings
        overrides={{ ...signedOut, myttStatus: { hasSession: true, expired: false } }}
        render={(settings) => <ConnectionsSection settings={settings} openSheet={jest.fn()} />}
      />,
    );

    expect(await screen.findByText('Verbunden')).toBeTruthy();
  });
});

describe('SystemSection', () => {
  it('shows the server state as a badge', async () => {
    await renderWithProviders(
      <WithSettings overrides={{ healthOk: true, checking: false }} render={(settings) => <SystemSection settings={settings} openSheet={jest.fn()} />} />,
    );

    expect(await screen.findByText('Online')).toBeTruthy();
  });
});
