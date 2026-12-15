import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../../../test/renderWithProviders';
import { LEGAL_CONTENT } from '../content';
import { LegalView } from './LegalView';

const [imprintHeading] = LEGAL_CONTENT.de.imprint.map((section) => section.heading);
const [privacyHeading] = LEGAL_CONTENT.de.privacy.map((section) => section.heading);

describe('LegalView', () => {
  it('starts on the requested page and switches with the tabs', async () => {
    await renderWithProviders(<LegalView initialPage="privacy" />);

    expect(await screen.findByText(privacyHeading)).toBeTruthy();
    expect(screen.queryByText(imprintHeading)).toBeNull();

    await fireEvent.press(screen.getByText('Impressum'));

    expect(screen.getByText(imprintHeading)).toBeTruthy();
    expect(screen.queryByText(privacyHeading)).toBeNull();
  });
});
