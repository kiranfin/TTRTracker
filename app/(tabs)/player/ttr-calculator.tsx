import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from '@/src/components/BottomSheet';
import { Button } from '@/src/components/Button';
import { Chip, ChipRow } from '@/src/components/Chip';
import { PlayerPickerSheet } from '@/src/components/PlayerPickerSheet';
import { Screen } from '@/src/components/Screen';
import { ScreenHeader } from '@/src/components/ScreenHeader';
import { BirthYearSheet } from '@/src/features/settings/components/BirthYearSheet';
import { OpponentCard } from '@/src/features/ttr-calculator/components/OpponentCard';
import { OwnCard } from '@/src/features/ttr-calculator/components/OwnCard';
import { ResultCard } from '@/src/features/ttr-calculator/components/ResultCard';
import { reasonsLine } from '@/src/features/ttr-calculator/reasons';
import { useTtrCalculator } from '@/src/features/ttr-calculator/useTtrCalculator';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { space } from '@/src/theme/spacing';
import { typeStyles } from '@/src/theme/typography';
import { K_OPTIONS } from '@/src/utils/ttrFactor';

// Room for the floating tab bar below the last section.
const TAB_BAR_CLEARANCE = space[12] * 2 + space[4];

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
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
        >
          <ScreenHeader title={t('calculator.title')} />

          <OwnCard
              ownText={calc.ownText}
              onChangeOwn={calc.setOwnText}
              autoK={calc.ownAuto.k}
              autoReasons={calc.ownAuto.reasons}
              kOverride={calc.ownKOverride}
              onChangeK={calc.setOwnKOverride}
              hasBirthYear={calc.birthYear !== null}
              onEditBirthYear={() => setBirthYearOpen(true)}
          />

          {calc.rows.map((row) => (
              <OpponentCard
                  key={row.id}
                  row={row}
                  onChangeTtr={(text) => calc.patchOpponent(row.id, { ttrText: text })}
                  onChangeWon={(won) => calc.patchOpponent(row.id, { won })}
                  onPick={() => calc.setPickerFor(row.id)}
                  onFactor={() => calc.setFactorFor(row.id)}
                  onRemove={() => calc.removeOpponent(row.id)}
              />
          ))}

          <View style={styles.addButtons}>
            <Button variant="outline" icon="person-add-outline" onPress={calc.addOpponentWithPicker}>
              {t('calculator.addOpponent')}
            </Button>
            <Button variant="outline" icon="create-outline" onPress={() => calc.addOpponent()}>
              {t('calculator.addManual')}
            </Button>
          </View>

          {result && calc.own !== null ? (
              <ResultCard own={calc.own} result={result} />
          ) : (
              <Text style={[typeStyles.body, { color: colors.inkMuted }]}>{t('calculator.empty')}</Text>
          )}

          <Text style={[typeStyles.caption, { color: colors.inkMuted }]}>{t('calculator.hint')}</Text>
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
              <View style={styles.factorSheet}>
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

                <Text style={[typeStyles.caption, { color: colors.inkMuted }]}>{reasonsLine(t, factorRow.reasons)}</Text>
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

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: space[4],
    paddingTop: space[1],
    paddingBottom: TAB_BAR_CLEARANCE,
    gap: space[4],
  },
  addButtons: {
    gap: space[2],
  },
  factorSheet: {
    gap: space[3],
    paddingBottom: space[2],
  },
});
