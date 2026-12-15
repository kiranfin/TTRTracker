import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../test/renderWithProviders';
import { TextField } from './TextField';

describe('TextField', () => {
  it('shows label and helper text', async () => {
    await renderWithProviders(<TextField label="E-Mail" helper="Nur zum Teilen" value="" onChangeText={jest.fn()} />);

    expect(await screen.findByText('E-Mail')).toBeTruthy();
    expect(screen.getByText('Nur zum Teilen')).toBeTruthy();
  });

  it('shows the error instead of the helper', async () => {
    await renderWithProviders(
      <TextField label="E-Mail" helper="Nur zum Teilen" error="Ungültige Adresse" value="x" onChangeText={jest.fn()} />,
    );

    expect(await screen.findByText('Ungültige Adresse')).toBeTruthy();
    expect(screen.queryByText('Nur zum Teilen')).toBeNull();
  });

  it('reports typed text', async () => {
    const onChangeText = jest.fn();

    await renderWithProviders(<TextField label="E-Mail" value="" onChangeText={onChangeText} />);

    await fireEvent.changeText(await screen.findByLabelText('E-Mail'), 'a@b.de');

    expect(onChangeText).toHaveBeenCalledWith('a@b.de');
  });
});
