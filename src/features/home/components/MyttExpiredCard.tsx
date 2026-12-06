import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/src/components/Button';
import { useI18n } from '@/src/i18n/I18nProvider';
import { withAlpha } from '@/src/theme/colorUtils';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typography } from '@/src/theme/typography';
import type { MyttExpiredShowing } from '../types';

type MyttExpiredCardProps = {
  // Was die TTR Karte darunter gerade zeigt, damit der Text genau dazu passt.
  showing: MyttExpiredShowing;
};

// Warnung über der TTR Karte, wenn die myTischtennis Anmeldung auf dem Gerät abgelaufen ist. Der Knopf führt direkt
// zum Login, danach lädt die Startseite von selbst neu (useOnMyttConnected).
export function MyttExpiredCard({ showing }: MyttExpiredCardProps) {
  const { colors } = useTheme();
  const { t } = useI18n();

  const body =
      showing === 'public'
          ? t('home.myttExpiredPublic')
          : showing === 'lastKnown'
              ? t('home.myttExpiredLastKnown')
              : t('home.myttExpiredNothing');

  return (
      <View
          accessibilityRole="alert"
          style={[
            styles.card,
            { backgroundColor: withAlpha(colors.warning, 0.12), borderColor: withAlpha(colors.warning, 0.4) },
          ]}
      >
        <View style={styles.header}>
          <View style={[styles.icon, { backgroundColor: withAlpha(colors.warning, 0.2) }]}>
            <Ionicons name="key-outline" size={20} color={colors.warning} />
          </View>

          <View style={styles.text}>
            <Text style={[typography.section, { color: colors.text }]}>{t('home.myttExpiredTitle')}</Text>
            <Text style={[typography.body, { color: colors.mutedText }]}>{body}</Text>
          </View>
        </View>

        <Button variant="primary" icon="log-in-outline" onPress={() => router.push('/mytt-connect')}>
          {t('mytt.renewAction')}
        </Button>
      </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    gap: 4,
  },
});
