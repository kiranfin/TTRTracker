import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';

import { ThemeProvider, useTheme } from './ThemeProvider';

function AccentProbe() {
  const { accent, colors } = useTheme();

  return <Text testID="probe">{`${accent}|${colors.accent}|${'primary' in colors}|${colors.canvas}`}</Text>;
}

async function renderProbe() {
  await render(
    <ThemeProvider>
      <AccentProbe />
    </ThemeProvider>,
  );
}

describe('ThemeProvider accent migration', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('maps an old preset color to the new preset and saves it once', async () => {
    await AsyncStorage.setItem('tttracker.accent', '#2563eb');

    await renderProbe();

    await waitFor(() => expect(screen.getByTestId('probe').props.children).toContain('#1a5cd6|'));
    expect(await AsyncStorage.getItem('tttracker.accent')).toBe('#1a5cd6');
  });

  it('keeps a custom color', async () => {
    await AsyncStorage.setItem('tttracker.accent', '#facc15');

    await renderProbe();

    await waitFor(() => expect(screen.getByTestId('probe').props.children).toContain('#facc15|'));
    expect(await AsyncStorage.getItem('tttracker.accent')).toBe('#facc15');
  });

  it('does not remap a color picked after the migration ran', async () => {
    await AsyncStorage.setItem('tttracker.accent', '#2563eb');
    await AsyncStorage.setItem('tttracker.accentMigrated.v2', '1');

    await renderProbe();

    await waitFor(() => expect(screen.getByTestId('probe').props.children).toContain('#2563eb|'));
  });

  it('offers only the design system names, the old aliases are gone', async () => {
    await renderProbe();

    await waitFor(() => {
      const [, accent, hasPrimary, canvas] = String(screen.getByTestId('probe').props.children).split('|');

      expect(accent).toMatch(/^#/);
      expect(hasPrimary).toBe('false');
      expect(canvas).toMatch(/^#/);
    });
  });
});
