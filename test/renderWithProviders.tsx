import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { I18nProvider } from '../src/i18n/I18nProvider';
import { ThemeProvider } from '../src/theme/ThemeProvider';

/** Renders a component inside the theme and i18n providers it needs at runtime. */
export function renderWithProviders(ui: ReactElement) {
  return render(
    <ThemeProvider>
      <I18nProvider>{ui}</I18nProvider>
    </ThemeProvider>,
  );
}
