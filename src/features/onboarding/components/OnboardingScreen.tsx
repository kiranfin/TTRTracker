import { useState } from 'react';
import { Image, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccentPresets } from '@/src/components/AccentPresets';
import { Avatar } from '@/src/components/Avatar';
import { Badge } from '@/src/components/Badge';
import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { ClubPickerSheet } from '@/src/components/ClubPickerSheet';
import { ListGroup } from '@/src/components/ListGroup';
import { ListRow } from '@/src/components/ListRow';
import { PlayerPickerSheet } from '@/src/components/PlayerPickerSheet';
import { Screen } from '@/src/components/Screen';
import { SectionHeader } from '@/src/components/SectionHeader';
import { LegalSheet } from '@/src/features/legal/components';
import { styles } from '@/src/features/onboarding/styles';
import { useOnboarding } from '@/src/features/onboarding/useOnboarding';
import { useI18n } from '@/src/i18n/I18nProvider';
import { space } from '@/src/theme/spacing';
import { useTheme } from '@/src/theme/ThemeProvider';
import { displayText, typeStyles } from '@/src/theme/typography';

const appIcon = require('@/assets/images/icon.png');

const TITLE_SIZE = 36;
const TITLE_LINE_HEIGHT = 40;

type OnboardingScreenProps = {
  // Called after "Los geht's"; the tabs layout then shows the app.
  onFinished: () => void;
};

/**
 * Welcome page on the first start. It is not a route of its own: the tabs layout shows it instead of the
 * tabs (see app/(tabs)/_layout.tsx).
 */
export function OnboardingScreen({ onFinished }: OnboardingScreenProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const onboarding = useOnboarding(onFinished);
  const [legalOpen, setLegalOpen] = useState(false);
  const hasSelection = onboarding.hasPlayer || Boolean(onboarding.clubName);

  const selectedBadge = (
    <Badge tone="pos" icon="checkmark">
      {t('onboarding.selected')}
    </Badge>
  );

  function finish() {
    onboarding.finish().catch(() => undefined);
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <Image source={appIcon} style={styles.appIcon} accessibilityIgnoresInvertColors />
          <Text style={[typeStyles.bodyLg, { color: colors.inkMuted }]}>{t('onboarding.welcomeTo')}</Text>
          <Text accessibilityRole="header" style={[displayText(TITLE_SIZE, '700'), { lineHeight: TITLE_LINE_HEIGHT, color: colors.ink }]}>
            {t('onboarding.appName')}
          </Text>
          <Text style={[typeStyles.body, { color: colors.inkMuted }]}>{t('onboarding.intro')}</Text>
        </View>

        <View style={styles.section}>
          <SectionHeader title={t('onboarding.profileSection')} />
          <ListGroup>
            <ListRow
              leading={
                onboarding.hasPlayer && onboarding.playerName ? (
                  <Avatar name={onboarding.playerName} tone="accent" />
                ) : (
                  <Avatar icon="person-outline" tone="accent" />
                )
              }
              title={t('onboarding.player')}
              subtitle={onboarding.hasPlayer ? (onboarding.playerName ?? t('onboarding.selected')) : t('onboarding.playerHint')}
              trailing={onboarding.hasPlayer ? selectedBadge : undefined}
              chevron={!onboarding.hasPlayer}
              onPress={() => onboarding.setPlayerPickerOpen(true)}
            />
            <ListRow
              leading={<Avatar icon="club" tone="neutral" />}
              title={t('onboarding.club')}
              subtitle={onboarding.clubName ?? t('onboarding.clubHint')}
              trailing={onboarding.clubName ? selectedBadge : undefined}
              chevron={!onboarding.clubName}
              onPress={() => onboarding.setClubPickerOpen(true)}
            />
          </ListGroup>
        </View>

        <View style={styles.section}>
          <SectionHeader title={t('onboarding.myttSection')} />
          <Card style={styles.card}>
            {onboarding.myttConnected ? (
              <Badge tone="pos" icon="checkmark">
                {t('onboarding.myttConnected')}
              </Badge>
            ) : null}

            <Text style={[typeStyles.body, { color: colors.inkMuted }]}>
              {onboarding.myttConnected ? t('onboarding.myttConnectedBody') : t('onboarding.myttBody')}
            </Text>

            {onboarding.myttConnected ? null : (
              <Button variant="secondary" icon="link-outline" onPress={onboarding.connectMytt}>
                {t('onboarding.myttConnect')}
              </Button>
            )}
          </Card>
        </View>

        <View style={styles.section}>
          <SectionHeader title={t('onboarding.accentSection')} />
          <AccentPresets value={onboarding.accent} onSelectPreset={onboarding.selectAccent} />
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space[3]) }]}>
        <Button variant="primary" onPress={finish}>
          {t('onboarding.start')}
        </Button>

        {hasSelection ? null : (
          <Button variant="ghost" onPress={finish}>
            {t('onboarding.skip')}
          </Button>
        )}

        <Text style={[typeStyles.caption, styles.disclaimer, { color: colors.inkMuted }]}>
          {t('onboarding.disclaimer')}{' '}
          <Text accessibilityRole="link" onPress={() => setLegalOpen(true)} style={{ color: colors.accentInk }}>
            {t('onboarding.privacyLink')}
          </Text>
        </Text>
      </View>

      <LegalSheet visible={legalOpen} initialPage="privacy" onClose={() => setLegalOpen(false)} />

      <PlayerPickerSheet
        visible={onboarding.playerPickerOpen}
        title={t('picker.meTitle')}
        onClose={() => onboarding.setPlayerPickerOpen(false)}
        onSelect={(selection) => onboarding.selectPlayer(selection.nuid, selection.name)}
      />

      <ClubPickerSheet
        visible={onboarding.clubPickerOpen}
        title={t('settings.myClub')}
        onClose={() => onboarding.setClubPickerOpen(false)}
        onSelect={onboarding.selectClub}
      />
    </Screen>
  );
}
