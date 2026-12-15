import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { IconButton } from '@/src/components/IconButton';
import { ScreenHeader } from '@/src/components/ScreenHeader';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { font, typeStyles } from '@/src/theme/typography';
import { styles } from '../styles';

type HomeHeaderProps = {
  firstName: string;
};

/** Date line with the settings button, and the greeting as the screen title. */
export function HomeHeader({ firstName }: HomeHeaderProps) {
  const { colors } = useTheme();
  const { t, language } = useI18n();

  const dateLabel = new Date().toLocaleDateString(language === 'de' ? 'de-DE' : 'en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
      <View>
        <View style={styles.headerBar}>
          <Text style={[typeStyles.body, font('500'), styles.headerDate, { color: colors.inkMuted }]} numberOfLines={1}>
            {dateLabel}
          </Text>

          <IconButton
              tonal
              icon="settings-outline"
              accessibilityLabel={t('home.openSettings')}
              onPress={() => router.push('/settings')}
          />
        </View>

        <ScreenHeader
            hideBack
            title={firstName ? t('home.greeting', { name: firstName }) : t('home.greetingAnonymous')}
        />
      </View>
  );
}
