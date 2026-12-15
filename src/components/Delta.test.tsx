import { render, screen } from '@testing-library/react-native';

import { ThemeProvider } from '../theme/ThemeProvider';
import { DeltaText, formatDelta } from './Delta';

describe('formatDelta', () => {
  it('uses a real minus sign and a plus sign', () => {
    expect(formatDelta(12)).toBe('+12');
    expect(formatDelta(-7)).toBe('\u22127');
    expect(formatDelta(0)).toBe('\u00b10');
  });

  it('shows a dash for missing values', () => {
    expect(formatDelta(null)).toBe('\u2013');
  });
});

describe('DeltaText', () => {
  it('renders the formatted value inside the theme', async () => {
    await render(
      <ThemeProvider>
        <DeltaText value={-3.4} decimals={1} />
      </ThemeProvider>,
    );

    expect(await screen.findByText('\u22123,4')).toBeTruthy();
  });

  it('renders the fallback when the value is missing', async () => {
    await render(
      <ThemeProvider>
        <DeltaText value={undefined} fallback="n/a" />
      </ThemeProvider>,
    );

    expect(await screen.findByText('n/a')).toBeTruthy();
  });
});
