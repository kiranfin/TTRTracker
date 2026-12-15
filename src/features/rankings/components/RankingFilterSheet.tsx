import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { BottomSheet } from '@/src/components/BottomSheet';
import { Button } from '@/src/components/Button';
import { Chip } from '@/src/components/Chip';
import { ListGroup } from '@/src/components/ListGroup';
import { ListRow } from '@/src/components/ListRow';
import { SegmentedTabs } from '@/src/components/SegmentedTabs';
import { TextField } from '@/src/components/TextField';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { font, typeStyles } from '@/src/theme/typography';
import { styles } from '../styles';
import type { AgeClass, RankingAssociation, RankingFilter } from '../types';
import { AGE_CLASSES, ageClassRange, birthYearMax, BIRTH_YEAR_MIN, DEFAULT_RANKING_FILTER } from '../utils';

type RankingFilterSheetProps = {
  visible: boolean;
  filter: RankingFilter;
  associations: RankingAssociation[];
  ownAssociation: RankingAssociation | null;
  onClose: () => void;
  onApply: (filter: RankingFilter) => void;
};

function parseYear(text: string) {
  const year = Number(text.trim());

  return /^\d{4}$/.test(text.trim()) && Number.isFinite(year) ? year : undefined;
}

/**
 * Filter sheet: nationality, association, age class and Q-TTR period. The gender sits at the top of the screen.
 * Changes apply only with "Show", so nothing loads on every tap.
 */
export function RankingFilterSheet({
                                     visible,
                                     filter,
                                     associations,
                                     ownAssociation,
                                     onClose,
                                     onApply,
                                   }: RankingFilterSheetProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const [draft, setDraft] = useState(filter);
  const [showAllAssociations, setShowAllAssociations] = useState(false);
  const [fromText, setFromText] = useState('');
  const [toText, setToText] = useState('');

  // Start from the current filter whenever the sheet opens.
  useEffect(() => {
    if (!visible) return;

    setDraft(filter);
    setShowAllAssociations(false);
    setFromText(filter.birthFrom ? String(filter.birthFrom) : '');
    setToText(filter.birthTo ? String(filter.birthTo) : '');
  }, [visible, filter]);

  const update = (patch: Partial<RankingFilter>) => setDraft((current) => ({ ...current, ...patch }));

  // The association list: all, the own and the chosen one. "All associations" expands the rest.
  const visibleAssociations = showAllAssociations
      ? associations
      : associations.filter(
          (item) => item.pattern === draft.association || item.pattern === ownAssociation?.pattern,
      );

  const associationRows: { key: string; title: string; subtitle?: string; pattern: string }[] = [
    { key: 'all', title: t('rankings.associationAll'), pattern: 'all' },
    ...[...visibleAssociations]
        .sort((a, b) => (a.pattern === ownAssociation?.pattern ? -1 : b.pattern === ownAssociation?.pattern ? 1 : 0))
        .map((item) => ({
          key: item.pattern,
          title: item.name,
          subtitle: item.pattern === ownAssociation?.pattern ? t('rankings.associationOwn') : undefined,
          pattern: item.pattern,
        })),
  ];

  function ageHint(ageClass: AgeClass) {
    if (ageClass === 'all') return t('rankings.ageHintAll');
    if (ageClass === 'custom') {
      return t('rankings.ageHintCustom', { min: BIRTH_YEAR_MIN, max: birthYearMax() });
    }

    const range = ageClassRange(ageClass);

    return range.from !== undefined
        ? t('rankings.ageHintYounger', { year: range.from })
        : t('rankings.ageHintOlder', { year: range.to ?? '' });
  }

  function apply() {
    const next: RankingFilter =
        draft.ageClass === 'custom'
            ? { ...draft, birthFrom: parseYear(fromText), birthTo: parseYear(toText) }
            : { ...draft, birthFrom: undefined, birthTo: undefined };

    // An association exists only in the German list.
    onApply({ ...next, country: next.association !== 'all' ? 'DE' : next.country });
    onClose();
  }

  return (
      <BottomSheet
          visible={visible}
          title={t('rankings.filter')}
          onClose={onClose}
          headerRight={
            <Pressable accessibilityRole="button" onPress={() => setDraft({ ...DEFAULT_RANKING_FILTER, gender: draft.gender })} hitSlop={8}>
              <Text style={[typeStyles.bodySm, font('600'), { color: colors.accentInk }]}>{t('rankings.filterReset')}</Text>
            </Pressable>
          }
      >
        <View style={styles.filterGroup}>
          <Text style={[typeStyles.overline, { color: colors.inkMuted }]}>{t('rankings.nationality')}</Text>
          <SegmentedTabs
              value={draft.country}
              onChange={(country) => update({ country, association: country === 'all' ? 'all' : draft.association })}
              options={[
                { value: 'DE', label: t('rankings.nationDe') },
                { value: 'all', label: t('rankings.nationAll') },
              ]}
          />
        </View>

        {draft.country === 'DE' ? (
            <View style={styles.filterGroup}>
              <Text style={[typeStyles.overline, { color: colors.inkMuted }]}>{t('rankings.association')}</Text>

              <ListGroup>
                {[
                  ...associationRows.map((row) => (
                      <ListRow
                          key={row.key}
                          title={row.title}
                          subtitle={row.subtitle}
                          chevron={false}
                          trailing={
                            draft.association === row.pattern ? (
                                <Ionicons name="checkmark" size={20} color={colors.accentInk} />
                            ) : undefined
                          }
                          onPress={() => update({ association: row.pattern })}
                      />
                  )),
                  associations.length > visibleAssociations.length ? (
                      <ListRow
                          key="more"
                          title={t('rankings.associationShowAll', { count: associations.length })}
                          onPress={() => setShowAllAssociations(true)}
                      />
                  ) : null,
                ]}
              </ListGroup>

              {draft.association !== 'all' ? (
                  <Text style={[typeStyles.caption, { color: colors.inkMuted }]}>{t('rankings.associationHint')}</Text>
              ) : null}
            </View>
        ) : null}

        <View style={styles.filterGroup}>
          <Text style={[typeStyles.overline, { color: colors.inkMuted }]}>{t('rankings.ageClass')}</Text>

          <View style={styles.chipWrap}>
            {AGE_CLASSES.map((ageClass) => (
                <Chip
                    key={ageClass}
                    label={t(`rankings.age.${ageClass}`)}
                    active={draft.ageClass === ageClass}
                    onPress={() => update({ ageClass })}
                />
            ))}
          </View>

          <Text style={[typeStyles.caption, { color: colors.inkMuted }]}>{ageHint(draft.ageClass)}</Text>

          {draft.ageClass === 'custom' ? (
              <View style={styles.yearRow}>
                {[
                  { label: t('rankings.birthFrom'), value: fromText, set: setFromText },
                  { label: t('rankings.birthTo'), value: toText, set: setToText },
                ].map((field) => (
                    <View key={field.label} style={styles.yearField}>
                      <TextField
                          label={field.label}
                          value={field.value}
                          onChangeText={(text) => field.set(text.replace(/\D/g, '').slice(0, 4))}
                          keyboardType="number-pad"
                          placeholder={field.label === t('rankings.birthFrom') ? String(BIRTH_YEAR_MIN) : String(birthYearMax())}
                      />
                    </View>
                ))}
              </View>
          ) : null}
        </View>

        <View style={styles.filterGroup}>
          <Text style={[typeStyles.overline, { color: colors.inkMuted }]}>{t('rankings.period')}</Text>
          <SegmentedTabs
              value={draft.period}
              onChange={(period) => update({ period })}
              options={[
                { value: 'current', label: t('rankings.periodCurrent') },
                { value: 'previous', label: t('rankings.periodPrevious') },
              ]}
          />
        </View>

        <Button onPress={apply}>{t('rankings.apply')}</Button>
      </BottomSheet>
  );
}
