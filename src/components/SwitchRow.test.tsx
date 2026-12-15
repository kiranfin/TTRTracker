import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../test/renderWithProviders';
import { SwitchRow } from './SwitchRow';

describe('SwitchRow', () => {
  it('toggles when the row is tapped', async () => {
    const onValueChange = jest.fn();

    await renderWithProviders(<SwitchRow title="Erinnerungen" value={false} onValueChange={onValueChange} />);

    await fireEvent.press(await screen.findByText('Erinnerungen'));

    expect(onValueChange).toHaveBeenCalledWith(true);
  });

  it('turns an active setting off', async () => {
    const onValueChange = jest.fn();

    await renderWithProviders(<SwitchRow title="Erinnerungen" value onValueChange={onValueChange} />);

    await fireEvent.press(await screen.findByText('Erinnerungen'));

    expect(onValueChange).toHaveBeenCalledWith(false);
  });

  it('does nothing while disabled', async () => {
    const onValueChange = jest.fn();

    await renderWithProviders(<SwitchRow title="Erinnerungen" value={false} onValueChange={onValueChange} disabled />);

    await fireEvent.press(await screen.findByText('Erinnerungen'));

    expect(onValueChange).not.toHaveBeenCalled();
  });
});
