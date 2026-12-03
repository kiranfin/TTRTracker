import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { BottomSheet } from '@/src/components/BottomSheet';
import { Button } from '@/src/components/Button';
import { Chip } from '@/src/components/Chip';
import { ListGroup } from '@/src/components/ListGroup';
import { ListRow } from '@/src/components/ListRow';
import { SegmentedTabs } from '@/src/components/SegmentedTabs';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typography } from '@/src/theme/typography';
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

// Filter als Sheet: Nationalität, Verband, Altersklasse und Q-TTR Stand. Das Geschlecht steht oben am Screen.
// Änderungen gelten erst mit "Anzeigen", damit nicht bei jedem Tippen geladen wird.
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

  // Beim Öffnen mit dem aktuellen Filter starten.
  useEffect(() => {
    if (!visible) return;

    setDraft(filter);
    setShowAllAssociations(false);
    setFromText(filter.birthFrom ? String(filter.birthFrom) : '');
    setToText(filter.birthTo ? String(filter.birthTo) : '');
  }, [visible, filter]);

  const update = (patch: Partial<RankingFilter>) => setDraft((current) => ({ ...current, ...patch }));

  // Die Verbandsliste: alle, der eigene und der gewählte. "Alle Verbände" klappt den Rest auf.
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

    // Ein Verband gibt es nur in der deutschen Liste.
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
              <Text style={[typography.metaStrong, { color: colors.primary }]}>{t('rankings.filterReset')}</Text>
            </Pressable>
          }
      >
        <View style={styles.filterGroup}>
          <Text style={[typography.groupLabel, { color: colors.mutedText }]}>{t('rankings.nationality')}</Text>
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
              <Text style={[typography.groupLabel, { color: colors.mutedText }]}>{t('rankings.association')}</Text>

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
                                <Ionicons name="checkmark" size={20} color={colors.primary} />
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
                  <Text style={[typography.label, { color: colors.mutedText }]}>{t('rankings.associationHint')}</Text>
              ) : null}
            </View>
        ) : null}

        <View style={styles.filterGroup}>
          <Text style={[typography.groupLabel, { color: colors.mutedText }]}>{t('rankings.ageClass')}</Text>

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

          <Text style={[typography.label, { color: colors.mutedText }]}>{ageHint(draft.ageClass)}</Text>

          {draft.ageClass === 'custom' ? (
              <View style={styles.yearRow}>
                {[
                  { label: t('rankings.birthFrom'), value: fromText, set: setFromText },
                  { label: t('rankings.birthTo'), value: toText, set: setToText },
                ].map((field) => (
                    <View key={field.label} style={styles.yearField}>
                      <Text style={[typography.label, { color: colors.mutedText }]}>{field.label}</Text>
                      <TextInput
                          value={field.value}
                          onChangeText={(text) => field.set(text.replace(/\D/g, '').slice(0, 4))}
                          keyboardType="number-pad"
                          maxLength={4}
                          placeholder={field.label === t('rankings.birthFrom') ? String(BIRTH_YEAR_MIN) : String(birthYearMax())}
                          placeholderTextColor={colors.mutedText}
                          style={[styles.yearInput, { color: colors.text, backgroundColor: colors.card, borderColor: colors.border }]}
                      />
                    </View>
                ))}
              </View>
          ) : null}
        </View>

        <View style={styles.filterGroup}>
          <Text style={[typography.groupLabel, { color: colors.mutedText }]}>{t('rankings.period')}</Text>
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
