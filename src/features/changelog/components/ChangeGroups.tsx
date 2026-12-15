import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import type { TranslationKey } from '@/src/i18n';
import { useI18n } from '@/src/i18n/I18nProvider';
import { radius, space } from '@/src/theme/spacing';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import type { ChangelogItem, ChangelogItemType } from '../types';

type Group = {
  id: 'new' | 'improved' | 'fixed';
  // Item types that end up in this group. Design changes count as improvements.
  types: ChangelogItemType[];
  icon: keyof typeof Ionicons.glyphMap;
  labelKey: TranslationKey;
};

// Three groups, new first and fixes last.
const GROUPS: Group[] = [
  { id: 'new', types: ['new'], icon: 'sparkles-outline', labelKey: 'changelog.typeNew' },
  { id: 'improved', types: ['improved', 'design'], icon: 'trending-up-outline', labelKey: 'changelog.typeImproved' },
  { id: 'fixed', types: ['fixed'], icon: 'construct-outline', labelKey: 'changelog.typeFixed' },
];

const ICON_SIZE = 16;
const DOT_SIZE = 4;

type ChangeGroupsProps = {
  items: ChangelogItem[];
};

/** One heading with an icon and a count per kind (new, improved, bug fixes), the changes as bullets below it. */
export function ChangeGroups({ items }: ChangeGroupsProps) {
  const { colors } = useTheme();
  const { t, language } = useI18n();

  return (
    <View style={styles.groups}>
      {GROUPS.map((group) => {
        const entries = items.filter((item) => group.types.includes(item.type));

        if (entries.length === 0) return null;

        const isNew = group.id === 'new';

        return (
          <View key={group.id} style={styles.group}>
            <View style={styles.groupHeader}>
              <Ionicons name={group.icon} size={ICON_SIZE} color={isNew ? colors.accentInk : colors.inkMuted} />
              <Text style={[typeStyles.h6, { color: colors.ink }]}>{t(group.labelKey)}</Text>
              {entries.length > 1 ? (
                <Text style={[typeStyles.caption, { color: colors.inkSubtle }]}>{entries.length}</Text>
              ) : null}
            </View>

            {entries.map((item, index) => (
              <View key={`${group.id}-${index}`} style={styles.bullet}>
                <View style={[styles.dot, { backgroundColor: colors.inkSubtle }]} />
                <Text style={[typeStyles.bodySm, styles.bulletText, { color: colors.ink }]}>
                  {language === 'de' ? item.de : item.en}
                </Text>
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  groups: {
    gap: space[4],
  },
  group: {
    gap: space[1],
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    marginBottom: space[1],
  },
  bullet: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space[2],
    paddingLeft: space[1],
  },
  dot: {
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: radius.full,
    // Centers the dot on the first text line (20 px line height)
    marginTop: (20 - DOT_SIZE) / 2,
    marginHorizontal: space[1],
  },
  bulletText: {
    flex: 1,
  },
});
