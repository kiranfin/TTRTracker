import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import { styles } from '../styles';

const ICON_SIZE = 24;

/** Shown while no player profile is chosen: invites the user to find themselves. */
export function FindYourselfCard({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme();
  const { t } = useI18n();

  return (
      <Card style={styles.messageCard}>
        <View style={[styles.findIcon, { backgroundColor: colors.accentSoft }]}>
          <Ionicons name="person-add-outline" size={ICON_SIZE} color={colors.accentInk} />
        </View>

        <View style={styles.messageText}>
          <Text style={[typeStyles.h4, { color: colors.ink }]}>{t('home.findYourselfTitle')}</Text>
          <Text style={[typeStyles.body, { color: colors.inkMuted }]}>{t('home.findYourselfSubtitle')}</Text>
        </View>

        <Button variant="primary" icon="search-outline" onPress={onPress}>
          {t('home.findYourselfAction')}
        </Button>
      </Card>
  );
}
