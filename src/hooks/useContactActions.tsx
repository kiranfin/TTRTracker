import { useCallback, useState } from 'react';

import { ContactActionSheet, type ContactTarget } from '../components/ContactActionSheet';

// Opens the action sheet for address, phone number or mail. The caller renders contactSheet itself, inside
// the modal if used in a modal (e.g. ClubInfoSheet), otherwise it does not appear on iOS.
export function useContactActions() {
  const [target, setTarget] = useState<ContactTarget | null>(null);
  const [visible, setVisible] = useState(false);

  const openContact = useCallback((next: ContactTarget) => {
    setTarget(next);
    setVisible(true);
  }, []);

  const close = useCallback(() => setVisible(false), []);

  // The target stays on closing so the content does not vanish during the animation.
  const contactSheet = <ContactActionSheet visible={visible} target={target} onClose={close} />;

  return { openContact, contactSheet };
}
