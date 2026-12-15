import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { Avatar } from '@/src/components/Avatar';
import type { ContactTarget } from '@/src/components/ContactActionSheet';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import { openExternalUrl } from '@/src/utils/links';
import type { IconName } from '../types';
import { cleanValue } from '../utils';
import { INFO_ICON_SIZE, styles } from '../styles';

export type InfoItem = {
  icon: IconName;
  label: string;
  value?: string;
  // Opens the value as a link (website, PDF)
  link?: boolean;
  // Opens the contact sheet (address, phone, mail). The row then looks tappable.
  action?: ContactTarget;
  // Own action on tap (e.g. player search), also looks tappable.
  onPress?: () => void;
};

const TRAILING_ICON_SIZE = 16;

/** Only entries with content, so ListGroup gets no empty rows and dividers. */
export function filterInfoItems(items: InfoItem[]) {
  return items
      .map((item) => ({ ...item, value: cleanValue(item.value) }))
      .filter((item): item is InfoItem & { value: string } => Boolean(item.value));
}

/** Row in an info list: icon tile, small label, the value below. */
export function InfoRow({ item, openContact }: { item: InfoItem & { value: string }; openContact?: (target: ContactTarget) => void }) {
  const { colors } = useTheme();

  const onAction = item.action && openContact ? () => openContact(item.action!) : item.onPress;
  const tappable = Boolean(item.link || onAction);

  const content = (
      <>
        <Avatar icon={item.icon} tone="neutral" size={INFO_ICON_SIZE} />

        <View style={styles.infoContent}>
          <Text style={[typeStyles.caption, { color: colors.inkMuted }]}>{item.label}</Text>
          <Text style={[typeStyles.body, { color: tappable ? colors.accentInk : colors.ink }]} numberOfLines={item.link ? 2 : undefined}>
            {item.value}
          </Text>
        </View>

        {item.link ? <Ionicons name="open-outline" size={TRAILING_ICON_SIZE} color={colors.inkSubtle} /> : null}
        {!item.link && onAction ? <Ionicons name="chevron-forward" size={TRAILING_ICON_SIZE} color={colors.inkSubtle} /> : null}
      </>
  );

  if (!tappable) return <View style={styles.infoRow}>{content}</View>;

  return (
      <Pressable
          accessibilityRole="link"
          onPress={onAction ?? (() => openExternalUrl(item.value))}
          style={({ pressed }) => [styles.infoRow, pressed && { backgroundColor: colors.surfaceSunken }]}
      >
        {content}
      </Pressable>
  );
}
