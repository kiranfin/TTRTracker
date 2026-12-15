import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Contacts from 'expo-contacts';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { useI18n } from '../i18n/I18nProvider';
import { useTheme } from '../theme/ThemeProvider';
import { radius, size, space } from '../theme/spacing';
import { typeStyles } from '../theme/typography';
import {
  buildDirectionsUrl,
  buildMapsUrl,
  formatAddress,
  openExternalUrl,
  toMailUrl,
  toPhoneUrl,
  type PostalAddress,
} from '../utils/links';
import { hapticSuccess } from '../utils/haptics';
import { BottomSheet } from './BottomSheet';
import { ListGroup } from './ListGroup';
import { ListRow } from './ListRow';

export type ContactTarget =
  | { kind: 'address'; title: string; address: PostalAddress }
  // place: the number belongs to a place (e.g. a hall) and is saved as a company instead of a person
  | { kind: 'phone'; number: string; name?: string; place?: boolean }
  | { kind: 'email'; address: string; name?: string };

type IconName = keyof typeof Ionicons.glyphMap;

type ActionId = 'maps' | 'directions' | 'copy' | 'call' | 'mail' | 'save';

type Action = { id: ActionId; icon: IconName; label: string };

// After copying, "Kopiert" stays visible briefly, then the sheet closes.
const COPIED_CLOSE_MS = 1000;
const ROW_ICON_SIZE = 18;
// The contact form is a separate view: the sheet (a modal) has to be gone first.
const FORM_DELAY_MS = 350;

function getTitle(target: ContactTarget) {
  if (target.kind === 'address') return target.title;
  if (target.kind === 'phone') return target.number;
  return target.address;
}

function buildContact(target: Extract<ContactTarget, { kind: 'phone' | 'email' }>): Contacts.Contact {
  const name = target.name?.trim() ?? '';
  const isPlace = target.kind === 'phone' && target.place;

  const contact: Record<string, unknown> = {
    contactType: isPlace ? Contacts.ContactTypes.Company : Contacts.ContactTypes.Person,
    name,
  };

  if (isPlace) {
    contact.company = name;
  } else if (name) {
    // "First Last": the last word is the last name, the rest is the first name
    const parts = name.split(/\s+/);
    if (parts.length > 1) contact.lastName = parts.pop();
    contact.firstName = parts.join(' ');
  }

  if (target.kind === 'phone') {
    contact.phoneNumbers = [{ label: 'work', number: target.number }];
  } else {
    contact.emails = [{ label: 'work', email: target.address }];
  }

  return contact as unknown as Contacts.Contact;
}

function RowIcon({ icon }: { icon: IconName }) {
  const { colors } = useTheme();

  return (
      <View style={[styles.icon, { backgroundColor: colors.surfaceSunken }]}>
        <Ionicons name={icon} size={ROW_ICON_SIZE} color={colors.ink} />
      </View>
  );
}

type ContactActionSheetProps = {
  visible: boolean;
  target: ContactTarget | null;
  onClose: () => void;
};

export function ContactActionSheet({ visible, target, onClose }: ContactActionSheetProps) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const [copied, setCopied] = useState(false);
  const [denied, setDenied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The next time the sheet opens, it starts without "Kopiert" and without a hint.
  useEffect(() => {
    if (visible) {
      setCopied(false);
      setDenied(false);
    }
  }, [visible, target]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  if (!target) return null;

  const actions: Action[] =
      target.kind === 'address'
          ? [
            { id: 'maps', icon: 'map-outline', label: t('contact.openInMaps') },
            { id: 'directions', icon: 'navigate-outline', label: t('contact.directions') },
            { id: 'copy', icon: 'copy-outline', label: t('contact.copyAddress') },
          ]
          : target.kind === 'phone'
              ? [
                { id: 'call', icon: 'call-outline', label: t('contact.call') },
                { id: 'copy', icon: 'copy-outline', label: t('contact.copyNumber') },
                { id: 'save', icon: 'person-add-outline', label: t('contact.saveContact') },
              ]
              : [
                { id: 'mail', icon: 'mail-outline', label: t('contact.writeMail') },
                { id: 'copy', icon: 'copy-outline', label: t('contact.copyMail') },
                { id: 'save', icon: 'person-add-outline', label: t('contact.saveContact') },
              ];

  const addressLine = target.kind === 'address' ? formatAddress(target.address) : undefined;

  async function copy(current: ContactTarget) {
    const text =
        current.kind === 'address'
            ? formatAddress(current.address) ?? current.title
            : current.kind === 'phone'
                ? current.number
                : current.address;

    try {
      await Clipboard.setStringAsync(text);
    } catch {
      return;
    }

    hapticSuccess();
    setCopied(true);
    timer.current = setTimeout(onClose, COPIED_CLOSE_MS);
  }

  async function save(current: Extract<ContactTarget, { kind: 'phone' | 'email' }>) {
    try {
      // The form itself needs no permission on iOS, on Android the module checks read access.
      // So the question is asked only here and only there.
      if (Platform.OS === 'android') {
        const permission = await Contacts.requestPermissionsAsync();

        if (!permission.granted) {
          setDenied(true);
          return;
        }
      }

      onClose();
      await new Promise((resolve) => setTimeout(resolve, FORM_DELAY_MS));
      await Contacts.presentFormAsync(null, buildContact(current), { isNew: true });
    } catch {
      // Form cancelled or not available: nothing else to do
    }
  }

  function run(action: ActionId) {
    if (!target) return;

    switch (action) {
      case 'maps':
        if (target.kind === 'address') openExternalUrl(buildMapsUrl(target.address));
        onClose();
        break;
      case 'directions':
        if (target.kind === 'address') openExternalUrl(buildDirectionsUrl(target.address));
        onClose();
        break;
      case 'call':
        if (target.kind === 'phone') openExternalUrl(toPhoneUrl(target.number));
        onClose();
        break;
      case 'mail':
        if (target.kind === 'email') openExternalUrl(toMailUrl(target.address));
        onClose();
        break;
      case 'copy':
        copy(target).catch(() => undefined);
        break;
      case 'save':
        if (target.kind !== 'address') save(target).catch(() => undefined);
        break;
    }
  }

  return (
      <BottomSheet visible={visible} title={getTitle(target)} onClose={onClose}>
        <View style={styles.body}>
          {addressLine && addressLine !== getTitle(target) ? (
              <Text style={[typeStyles.bodySm, { color: colors.inkMuted }]}>{addressLine}</Text>
          ) : null}

          {target.kind !== 'address' && target.name ? (
              <Text style={[typeStyles.bodySm, { color: colors.inkMuted }]}>{target.name}</Text>
          ) : null}

          <ListGroup>
            {actions.map((action) => (
                <ListRow
                    key={action.id}
                    leading={<RowIcon icon={action.icon} />}
                    title={action.label}
                    subtitle={action.id === 'copy' && copied ? t('contact.copied') : undefined}
                    chevron={false}
                    onPress={() => run(action.id)}
                />
            ))}
          </ListGroup>

          {denied ? <Text style={[typeStyles.bodySm, { color: colors.negative }]}>{t('contact.permissionDenied')}</Text> : null}
        </View>
      </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: space[3],
  },
  icon: {
    width: size.controlSm,
    height: size.controlSm,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
