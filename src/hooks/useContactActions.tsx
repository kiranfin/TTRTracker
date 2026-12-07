import { useCallback, useState } from 'react';

import { ContactActionSheet, type ContactTarget } from '../components/ContactActionSheet';

// Öffnet das Aktions Sheet für Adresse, Telefonnummer oder Mail. Der Aufrufer rendert contactSheet selbst,
// in einem Modal (z. B. ClubInfoSheet) innerhalb des Modals, sonst erscheint es auf iOS nicht.
export function useContactActions() {
  const [target, setTarget] = useState<ContactTarget | null>(null);
  const [visible, setVisible] = useState(false);

  const openContact = useCallback((next: ContactTarget) => {
    setTarget(next);
    setVisible(true);
  }, []);

  const close = useCallback(() => setVisible(false), []);

  // Das Ziel bleibt beim Schließen stehen, damit der Inhalt während der Animation nicht verschwindet.
  const contactSheet = <ContactActionSheet visible={visible} target={target} onClose={close} />;

  return { openContact, contactSheet };
}
