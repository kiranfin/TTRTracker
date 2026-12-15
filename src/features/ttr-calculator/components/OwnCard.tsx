import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card } from '@/src/components/Card';
import { Chip, ChipRow } from '@/src/components/Chip';
import { TextField } from '@/src/components/TextField';
import { useI18n } from '@/src/i18n/I18nProvider';
import { space } from '@/src/theme/spacing';
import { useTheme } from '@/src/theme/ThemeProvider';
import { font, typeStyles } from '@/src/theme/typography';
import { K_OPTIONS, type KReason } from '@/src/utils/ttrFactor';
import { reasonsLine } from '../reasons';

type OwnCardProps = {
  ownText: string;
  onChangeOwn: (text: string) => void;
  autoK: number;
  autoReasons: KReason[];
  kOverride: number | null;
  onChangeK: (k: number | null) => void;
  hasBirthYear: boolean;
  onEditBirthYear: () => void;
};

const HIT_SLOP = 8;

/** The own TTR and the own change factor with its surcharge hint. */
export function OwnCard({ ownText, onChangeOwn, autoK, autoReasons, kOverride, onChangeK, hasBirthYear, onEditBirthYear }: OwnCardProps) {
  const { colors } = useTheme();
  const { t } = useI18n();

  return (
      <Card style={styles.card}>
        <TextField
            label={t('calculator.ownTtr')}
            value={ownText}
            onChangeText={onChangeOwn}
            keyboardType="numeric"
            placeholder="1500"
        />

        <View style={styles.factor}>
          <Text style={[typeStyles.bodySm, font('600'), { color: colors.ink }]}>{t('calculator.yourFactor')}</Text>

          <ChipRow>
            <Chip label={t('calculator.factorAuto', { k: autoK })} active={kOverride === null} onPress={() => onChangeK(null)} />
            {K_OPTIONS.map((k) => (
                <Chip key={k} label={String(k)} active={kOverride === k} onPress={() => onChangeK(k)} />
            ))}
          </ChipRow>

          <Text style={[typeStyles.caption, { color: colors.inkMuted }]}>
            {kOverride === null ? reasonsLine(t, autoReasons) : t('calculator.factorChip', { k: kOverride })}
          </Text>

          {hasBirthYear ? null : (
              <Text style={[typeStyles.caption, { color: colors.inkMuted }]}>{t('calculator.birthYearMissing')}</Text>
          )}

          <Pressable onPress={onEditBirthYear} accessibilityRole="button" hitSlop={HIT_SLOP} style={styles.link}>
            <Text style={[typeStyles.bodyStrong, { color: colors.accentInk }]}>
              {hasBirthYear ? t('calculator.editBirthYear') : t('calculator.addBirthYear')}
            </Text>
          </Pressable>
        </View>
      </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: space[4],
    gap: space[3],
  },
  factor: {
    gap: space[2],
  },
  link: {
    alignSelf: 'flex-start',
  },
});
