import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import type { TranslationKey } from '@/src/i18n';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typography } from '@/src/theme/typography';
import type { ChangelogItem, ChangelogItemType } from '../types';

// Reihenfolge der Gruppen: Neues zuerst, Fixes zuletzt.
const GROUPS: { type: ChangelogItemType; icon: keyof typeof Ionicons.glyphMap; labelKey: TranslationKey }[] = [
  { type: 'new', icon: 'sparkles-outline', labelKey: 'changelog.typeNew' },
  { type: 'improved', icon: 'trending-up-outline', labelKey: 'changelog.typeImproved' },
  { type: 'design', icon: 'color-palette-outline', labelKey: 'changelog.typeDesign' },
  { type: 'fixed', icon: 'construct-outline', labelKey: 'changelog.typeFixed' },
];

type ChangeGroupsProps = {
  items: ChangelogItem[];
};

// Eine Überschrift mit Symbol pro Art, darunter die Stichpunkte über die volle Breite.
export function ChangeGroups({ items }: ChangeGroupsProps) {
  const { colors } = useTheme();
  const { t, language } = useI18n();

  return (
      <View style={styles.groups}>
        {GROUPS.map((group) => {
          const entries = items.filter((item) => item.type === group.type);

          if (entries.length === 0) return null;

          const isNew = group.type === 'new';

          return (
              <View key={group.type} style={styles.group}>
                <View style={styles.groupHeader}>
                  <Ionicons name={group.icon} size={16} color={isNew ? colors.primary : colors.mutedText} />
                  <Text style={[typography.bodyStrong, { color: colors.text }]}>
                    {t(group.labelKey)}
                  </Text>
                  {entries.length > 1 ? (
                      <Text style={[typography.meta, { color: colors.mutedText }]}>{entries.length}</Text>
                  ) : null}
                </View>

                {entries.map((item, index) => (
                    <View key={`${group.type}-${index}`} style={styles.bullet}>
                      <Text style={[typography.body, styles.dot, { color: colors.mutedText }]}>•</Text>
                      <Text style={[typography.body, styles.bulletText, { color: colors.text }]}>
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
    gap: 12,
  },
  group: {
    gap: 3,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  bullet: {
    flexDirection: 'row',
    gap: 8,
    paddingLeft: 4,
  },
  dot: {
    width: 10,
  },
  bulletText: {
    flex: 1,
  },
});
