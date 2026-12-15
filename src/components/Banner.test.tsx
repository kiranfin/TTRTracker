import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../test/renderWithProviders';
import { Banner } from './Banner';

describe('Banner', () => {
  it('shows title and message', async () => {
    await renderWithProviders(<Banner tone="warning" title="Anmeldung abgelaufen" message="Bitte melde dich neu an." />);

    expect(await screen.findByText('Anmeldung abgelaufen')).toBeTruthy();
    expect(screen.getByText('Bitte melde dich neu an.')).toBeTruthy();
  });

  it('runs the action', async () => {
    const onPress = jest.fn();

    await renderWithProviders(<Banner title="Offline" action={{ label: 'Erneut versuchen', onPress }} />);

    await fireEvent.press(await screen.findByText('Erneut versuchen'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

});
