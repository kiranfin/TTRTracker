import { Ionicons } from '@expo/vector-icons';
import { Image, StyleSheet, View } from 'react-native';
import { ListRow } from '@/src/components/ListRow';
import { radius, size } from '@/src/theme/spacing';
import { useTheme } from '@/src/theme/ThemeProvider';
import type { EventSummary } from '@/src/types/events';

type EventRowProps = {
  event: EventSummary;
  subtitle?: string | null;
  onPress: () => void;
};

const THUMB_SIZE = size.touch;
const PLACEHOLDER_ICON_SIZE = 20;

/** Event as a list row: flyer on the left, title and date or time next to it. */
export function EventRow({ event, subtitle, onPress }: EventRowProps) {
  const { colors } = useTheme();

  return (
    <ListRow
      leading={
        event.imageUrl ? (
          <Image source={{ uri: event.imageUrl }} style={[styles.thumb, { backgroundColor: colors.surfaceSunken }]} resizeMode="cover" />
        ) : (
          <View style={[styles.thumb, styles.placeholder, { backgroundColor: colors.surfaceSunken }]}>
            <Ionicons name="musical-notes-outline" size={PLACEHOLDER_ICON_SIZE} color={colors.inkMuted} />
          </View>
        )
      }
      title={event.title}
      subtitle={subtitle || undefined}
      chevron
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  thumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: radius.sm,
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
