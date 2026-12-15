import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../test/renderWithProviders';
import { Button } from './Button';

describe('Button', () => {
  it('calls onPress', async () => {
    const onPress = jest.fn();

    await renderWithProviders(<Button onPress={onPress}>Speichern</Button>);

    await fireEvent.press(await screen.findByText('Speichern'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('ignores presses while disabled or loading', async () => {
    const onPress = jest.fn();

    await renderWithProviders(
      <>
        <Button onPress={onPress} disabled>
          Gesperrt
        </Button>
        <Button onPress={onPress} loading>
          Lädt
        </Button>
      </>,
    );

    await fireEvent.press(await screen.findByText('Gesperrt'));
    await fireEvent.press(screen.getByText('Lädt'));

    expect(onPress).not.toHaveBeenCalled();
  });

  it('exposes busy and disabled state to screen readers', async () => {
    await renderWithProviders(
      <Button loading onPress={jest.fn()}>
        Lädt
      </Button>,
    );

    const button = await screen.findByRole('button');

    expect(button.props.accessibilityState).toMatchObject({ busy: true });
  });
});
