import { StyleSheet, Text, View } from 'react-native';

import { Badge, type BadgeTone } from '@/src/components/Badge';
import type { TranslationKey } from '@/src/i18n';
import { useI18n } from '@/src/i18n/I18nProvider';
import { space } from '@/src/theme/spacing';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import type { ChangelogItem, ChangelogItemType } from '../types';

// New first, fixes last. Each kind has its own badge, so the list reads without group headings.
const KINDS: { type: ChangelogItemType; tone: BadgeTone; labelKey: TranslationKey }[] = [
  { type: 'new', tone: 'accent', labelKey: 'changelog.typeNew' },
  { type: 'improved', tone: 'neutral', labelKey: 'changelog.typeImproved' },
  { type: 'design', tone: 'accent', labelKey: 'changelog.typeDesign' },
  { type: 'fixed', tone: 'pos', labelKey: 'changelog.typeFixed' },
];

// The badges differ in width, a fixed column keeps the texts aligned
const BADGE_COLUMN_WIDTH = 84;

type ChangeListProps = {
  items: ChangelogItem[];
};

/** One row per change: a badge for its kind and the text in the app language. Ordered new, improved, design, fixed. */
export function ChangeList({ items }: ChangeListProps) {
  const { colors } = useTheme();
  const { t, language } = useI18n();

  const rows = KINDS.flatMap((kind) => items.filter((item) => item.type === kind.type).map((item) => ({ kind, item })));

  return (
    <View style={styles.list}>
      {rows.map(({ kind, item }, index) => (
        <View key={`${kind.type}-${index}`} style={styles.row}>
          <View style={styles.badge}>
            <Badge tone={kind.tone}>{t(kind.labelKey)}</Badge>
          </View>
          <Text style={[typeStyles.body, styles.text, { color: colors.ink }]}>{language === 'de' ? item.de : item.en}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: space[3],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space[2],
  },
  badge: {
    width: BADGE_COLUMN_WIDTH,
    // Centers the badge on the first text line (22 px badge, 24 px line)
    paddingTop: space.half,
  },
  text: {
    flex: 1,
  },
});
