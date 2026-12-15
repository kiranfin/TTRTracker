import { render, screen } from '@testing-library/react-native';

import { ThemeProvider } from '@/src/theme/ThemeProvider';
import { Spinner } from './Spinner';

describe('Spinner', () => {
  it('exposes its label to screen readers', async () => {
    await render(
      <ThemeProvider>
        <Spinner label="Loading" />
      </ThemeProvider>,
    );

    expect(screen.getByLabelText('Loading')).toBeTruthy();
  });
});
