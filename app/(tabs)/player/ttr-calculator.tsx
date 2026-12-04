import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { BottomSheet } from '@/src/components/BottomSheet';
import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { Chip, ChipRow } from '@/src/components/Chip';
import { PlayerPickerSheet } from '@/src/components/PlayerPickerSheet';
import { Screen } from '@/src/components/Screen';
import { ScreenHeader } from '@/src/components/ScreenHeader';
import { SegmentedTabs } from '@/src/components/SegmentedTabs';
import { BirthYearSheet } from '@/src/features/settings/components/BirthYearSheet';
import { SettingsInput } from '@/src/features/settings/components/SettingsInput';
import { useTtrCalculator, type CalculatorOpponent } from '@/src/features/ttr-calculator/useTtrCalculator';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { numeric, typography } from '@/src/theme/typography';
import { formatChange } from '@/src/utils/ttr';
import { K_OPTIONS, type KReason } from '@/src/utils/ttrFactor';

type TranslateFn = ReturnType<typeof useI18n>['t'];

const REASON_KEYS = {
  youth16: 'calculator.reasonYouth16',
  youth21: 'calculator.reasonYouth21',
  fewGames: 'calculator.reasonFewGames',
  comeback: 'calculator.reasonComeback',
} as const satisfies Record<KReason, string>;

function reasonsLine(t: TranslateFn, reasons: KReason[]) {
  if (reasons.length === 0) return t('calculator.noSurcharge');

  return t('calculator.reasons', { list: reasons.map((reason) => t(REASON_KEYS[reason])).join(', ') });
}

export default function TtrCalculatorScreen() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const calc = useTtrCalculator();
  const [birthYearOpen, setBirthYearOpen] = useState(false);

  const { result } = calc;
  const factorRow = calc.rows.find((row) => row.id === calc.factorFor) ?? null;

  return (
      <Screen>
        <ScrollView
            contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: 112, gap: 16 }}
            keyboardShouldPersistTaps="handled"
        >
          <ScreenHeader title={t('calculator.title')} />

          <Card style={{ padding: 16, gap: 12 }}>
            <View style={{ gap: 6 }}>
              <Text style={[typography.label, { color: colors.mutedText }]}>{t('calculator.ownTtr')}</Text>
              <SettingsInput value={calc.ownText} onChangeText={calc.setOwnText} keyboardType="numeric" placeholder="1500" />
            </View>

            <View style={{ gap: 8 }}>
              <Text style={[typography.label, { color: colors.mutedText }]}>{t('calculator.yourFactor')}</Text>

              <ChipRow>
                <Chip
                    label={t('calculator.factorAuto', { k: calc.ownAuto.k })}
                    active={calc.ownKOverride === null}
                    onPress={() => calc.setOwnKOverride(null)}
                />
                {K_OPTIONS.map((k) => (
                    <Chip key={k} label={String(k)} active={calc.ownKOverride === k} onPress={() => calc.setOwnKOverride(k)} />
                ))}
              </ChipRow>

              <Text style={[typography.caption, { color: colors.mutedText }]}>
                {calc.ownKOverride === null ? reasonsLine(t, calc.ownAuto.reasons) : t('calculator.factorChip', { k: calc.ownKOverride })}
              </Text>

              {calc.birthYear === null ? (
                  <Text style={[typography.caption, { color: colors.mutedText }]}>{t('calculator.birthYearMissing')}</Text>
              ) : null}

              <Pressable onPress={() => setBirthYearOpen(true)} accessibilityRole="button" hitSlop={8}>
                <Text style={[typography.bodyStrong, { color: colors.primary }]}>
                  {calc.birthYear === null ? t('calculator.addBirthYear') : t('calculator.editBirthYear')}
                </Text>
              </Pressable>
            </View>
          </Card>

          {calc.rows.map((row, index) => (
              <OpponentCard
                  key={row.id}
                  row={row}
                  index={index}
                  onChangeTtr={(text) => calc.patchOpponent(row.id, { ttrText: text })}
                  onChangeWon={(won) => calc.patchOpponent(row.id, { won })}
                  onPick={() => calc.setPickerFor(row.id)}
                  onFactor={() => calc.setFactorFor(row.id)}
                  onRemove={() => calc.removeOpponent(row.id)}
              />
          ))}

          <View style={{ gap: 8 }}>
            <Button variant="outline" icon="person-add-outline" onPress={calc.addOpponentWithPicker}>
              {t('calculator.addOpponent')}
            </Button>
            <Button variant="outline" icon="create-outline" onPress={() => calc.addOpponent()}>
              {t('calculator.addManual')}
            </Button>
          </View>

          {result ? (
              <Card style={{ padding: 16, gap: 12 }}>
                {result.opponent ? null : (
                    <Text style={[typography.label, { color: colors.mutedText }]}>{t('calculator.total')}</Text>
                )}

                <ResultRow label={t('calculator.you')} before={calc.own!} after={result.ownAfter} delta={result.ownDelta} />

                {result.opponent ? (
                    <ResultRow
                        label={t('calculator.opponent')}
                        before={result.opponent.before}
                        after={result.opponent.after}
                        delta={result.opponent.delta}
                    />
                ) : (
                    <Text style={[typography.caption, { color: colors.mutedText }]}>
                      {t('calculator.totalGames', { won: result.won, games: result.games })}
                    </Text>
                )}
              </Card>
          ) : (
              <Text style={[typography.body, { color: colors.mutedText }]}>{t('calculator.empty')}</Text>
          )}

          <Text style={[typography.caption, { color: colors.mutedText }]}>{t('calculator.hint')}</Text>
        </ScrollView>

        <PlayerPickerSheet
            visible={calc.pickerFor !== null}
            title={t('calculator.pickOpponent')}
            onClose={() => calc.setPickerFor(null)}
            onSelect={(selection) => {
              const target = calc.pickerFor;

              calc.setPickerFor(null);
              if (target) void calc.selectOpponent(target, selection);
            }}
        />

        <BottomSheet
            visible={factorRow !== null}
            title={
              factorRow?.name ? t('calculator.opponentFactor', { name: factorRow.name }) : t('calculator.opponentFactorFallback')
            }
            onClose={() => calc.setFactorFor(null)}
        >
          {factorRow ? (
              <View style={{ gap: 12, paddingBottom: 8 }}>
                <ChipRow>
                  <Chip
                      label={t('calculator.factorAuto', { k: factorRow.autoK })}
                      active={factorRow.kOverride === null}
                      onPress={() => {
                        calc.patchOpponent(factorRow.id, { kOverride: null });
                        calc.setFactorFor(null);
                      }}
                  />
                  {K_OPTIONS.map((k) => (
                      <Chip
                          key={k}
                          label={String(k)}
                          active={factorRow.kOverride === k}
                          onPress={() => {
                            calc.patchOpponent(factorRow.id, { kOverride: k });
                            calc.setFactorFor(null);
                          }}
                      />
                  ))}
                </ChipRow>

                <Text style={[typography.caption, { color: colors.mutedText }]}>{reasonsLine(t, factorRow.reasons)}</Text>
              </View>
          ) : null}
        </BottomSheet>

        <BirthYearSheet
            visible={birthYearOpen}
            onClose={() => setBirthYearOpen(false)}
            birthYear={calc.birthYear}
            onSave={calc.saveBirthYear}
        />
      </Screen>
  );
}

function OpponentCard({
  row,
  index,
  onChangeTtr,
  onChangeWon,
  onPick,
  onFactor,
  onRemove,
}: {
  row: CalculatorOpponent;
  index: number;
  onChangeTtr: (text: string) => void;
  onChangeWon: (won: boolean) => void;
  onPick: () => void;
  onFactor: () => void;
  onRemove: () => void;
}) {
  const { colors } = useTheme();
  const { t } = useI18n();

  const title = row.name ?? t('calculator.opponentTitle', { n: index + 1 });
  const chance = row.winChance === null ? null : Math.round(row.winChance * 100);
  const pointsColor = row.points === null ? colors.mutedText : row.points > 0 ? colors.positive : row.points < 0 ? colors.negative : colors.mutedText;

  return (
      <Card style={{ padding: 16, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Text style={[typography.bodyStrong, { color: colors.text, flex: 1 }]} numberOfLines={1}>
            {title}
          </Text>

          <Pressable
              onPress={onPick}
              accessibilityRole="button"
              accessibilityLabel={row.name ? t('calculator.changeOpponent') : t('calculator.pickOpponent')}
              hitSlop={8}
          >
            <Ionicons name="search-outline" size={20} color={colors.primary} />
          </Pressable>

          <Pressable onPress={onRemove} accessibilityRole="button" accessibilityLabel={t('calculator.removeOpponent')} hitSlop={8}>
            <Ionicons name="close-circle-outline" size={22} color={colors.mutedText} />
          </Pressable>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={[typography.label, { color: colors.mutedText }]}>{t('calculator.opponentTtr')}</Text>
          <SettingsInput value={row.ttrText} onChangeText={onChangeTtr} keyboardType="numeric" placeholder="1500" />

          {row.loading ? (
              <Text style={[typography.caption, { color: colors.mutedText }]}>{t('calculator.loadingOpponent')}</Text>
          ) : row.lookupFailed ? (
              <Text style={[typography.caption, { color: colors.mutedText }]}>{t('calculator.lookupFailed')}</Text>
          ) : null}
        </View>

        <SegmentedTabs
            value={row.won ? 'win' : 'loss'}
            onChange={(value) => onChangeWon(value === 'win')}
            options={[
              { value: 'win', label: t('calculator.outcomeWin') },
              { value: 'loss', label: t('calculator.outcomeLoss') },
            ]}
        />

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={[typography.caption, { color: colors.mutedText }]}>{t('calculator.winChance')}</Text>
            <Text style={[numeric.row, { color: colors.text }]}>{chance === null ? '-' : `${chance} %`}</Text>
          </View>

          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <Text style={[typography.caption, { color: colors.mutedText }]}>{t('calculator.gamePoints')}</Text>
            <Text style={[numeric.row, { color: pointsColor }]}>{row.points === null ? '-' : formatChange(row.points)}</Text>
          </View>
        </View>

        <Chip
            label={row.kOverride === null ? t('calculator.factorChipAuto', { k: row.k }) : t('calculator.factorChip', { k: row.k })}
            onPress={onFactor}
        />
      </Card>
  );
}

function ResultRow({ label, before, after, delta }: { label: string; before: number; after: number; delta: number }) {
  const { colors } = useTheme();
  const deltaColor = delta > 0 ? colors.positive : delta < 0 ? colors.negative : colors.mutedText;

  return (
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <Text style={[typography.bodyStrong, { color: colors.text }]}>{label}</Text>
        <Text style={[numeric.row, { color: colors.text }]}>
          {before} → {after} <Text style={{ color: deltaColor }}>({formatChange(delta)})</Text>
        </Text>
      </View>
  );
}
