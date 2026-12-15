import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { renderWithProviders } from '../../test/renderWithProviders';
import { Entrance } from './Entrance';
import { SegmentedTabs } from './SegmentedTabs';

describe('SegmentedTabs', () => {
  const options = [
    { value: 'a', label: 'Alpha' },
    { value: 'b', label: 'Beta' },
  ];

  it('marks the selected segment and reports a change', async () => {
    const onChange = jest.fn();

    await renderWithProviders(<SegmentedTabs value="a" onChange={onChange} options={options} />);

    await screen.findByText('Alpha');

    expect(screen.getAllByRole('tab').map((tab) => tab.props.accessibilityState.selected)).toEqual([true, false]);

    await fireEvent.press(screen.getByText('Beta'));

    expect(onChange).toHaveBeenCalledWith('b');
  });

  it('still renders every label before the track has been measured', async () => {
    await renderWithProviders(<SegmentedTabs value="b" onChange={jest.fn()} options={options} />);

    expect(await screen.findByText('Alpha')).toBeTruthy();
    expect(screen.getByText('Beta')).toBeTruthy();
  });
});

describe('Entrance', () => {
  it('renders its children', async () => {
    await render(
      <Entrance>
        <Text>Inhalt</Text>
      </Entrance>,
    );

    expect(screen.getByText('Inhalt')).toBeTruthy();
  });
});
