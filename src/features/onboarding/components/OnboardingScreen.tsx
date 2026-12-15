import { Ionicons } from '@expo/vector-icons';
import { AppIcon, type AppIconName } from '@/src/components/AppIcon';
import { useState } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/src/components/Button';
import { ClubPickerSheet } from '@/src/components/ClubPickerSheet';
import { ListGroup } from '@/src/components/ListGroup';
import { ListRow } from '@/src/components/ListRow';
import { PlayerPickerSheet } from '@/src/components/PlayerPickerSheet';
import { Screen } from '@/src/components/Screen';
import { LegalSheet } from '@/src/features/legal/components';
import { styles } from '@/src/features/onboarding/styles';
import { onboardingAccentSwatches, useOnboarding } from '@/src/features/onboarding/useOnboarding';
import { normalizeAccent } from '@/src/theme/accents';
import { getReadableTextColor } from '@/src/theme/colorUtils';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typography } from '@/src/theme/typography';

const appIcon = require('@/assets/images/icon.png');

type OnboardingScreenProps = {
    // Wird nach "Los geht's" aufgerufen, das Tabs Layout blendet dann die App ein.
    onFinished: () => void;
};

// Willkommensseite beim ersten Start. Sie ist keine eigene Route, sondern wird vom Tabs Layout anstelle
// der Tabs gezeigt (siehe app/(tabs)/_layout.tsx).
export function OnboardingScreen({ onFinished }: OnboardingScreenProps) {
    const { colors } = useTheme();
    const { t } = useI18n();
    const insets = useSafeAreaInsets();
    const onboarding = useOnboarding(onFinished);
    const [legalOpen, setLegalOpen] = useState(false);
    const selectedAccent = normalizeAccent(onboarding.accent);
    const hasSelection = onboarding.hasPlayer || Boolean(onboarding.clubName);

    function renderIcon(name: AppIconName) {
        return (
            <View style={[styles.iconBox, { backgroundColor: colors.primarySoft }]}>
                <AppIcon name={name} size={20} color={colors.primary} />
            </View>
        );
    }

    function renderDone(done: boolean) {
        return done ? <Ionicons name="checkmark-circle" size={22} color={colors.primary} /> : undefined;
    }

    return (
        <Screen>
            <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                <View style={styles.hero}>
                    <View style={styles.heroRow}>
                        <Image source={appIcon} style={styles.appIcon} accessibilityIgnoresInvertColors />
                        <View style={{ flex: 1 }}>
                            <Text style={[typography.body, { color: colors.mutedText }]}>{t('onboarding.welcomeTo')}</Text>
                            <Text style={[typography.title, { color: colors.text }]}>{t('onboarding.appName')}</Text>
                        </View>
                    </View>
                    <Text style={[typography.body, { color: colors.mutedText }]}>{t('onboarding.intro')}</Text>
                </View>

                <View style={styles.section}>
                    <Text style={[typography.groupLabel, styles.sectionLabel, { color: colors.mutedText }]}>
                        {t('onboarding.profileSection')}
                    </Text>
                    <ListGroup>
                        <ListRow
                            leading={renderIcon('person-outline')}
                            title={t('onboarding.player')}
                            subtitle={onboarding.hasPlayer ? (onboarding.playerName ?? t('onboarding.selected')) : t('onboarding.playerHint')}
                            trailing={renderDone(onboarding.hasPlayer)}
                            chevron={!onboarding.hasPlayer}
                            onPress={() => onboarding.setPlayerPickerOpen(true)}
                        />
                        <ListRow
                            leading={renderIcon('club')}
                            title={t('onboarding.club')}
                            subtitle={onboarding.clubName ?? t('onboarding.clubHint')}
                            trailing={renderDone(Boolean(onboarding.clubName))}
                            chevron={!onboarding.clubName}
                            onPress={() => onboarding.setClubPickerOpen(true)}
                        />
                    </ListGroup>
                </View>

                <View style={styles.section}>
                    <Text style={[typography.groupLabel, styles.sectionLabel, { color: colors.mutedText }]}>
                        {t('onboarding.myttSection')}
                    </Text>
                    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <View style={styles.myttRow}>
                            {renderIcon(onboarding.myttConnected ? 'checkmark-circle-outline' : 'link-outline')}
                            <View style={styles.myttText}>
                                {onboarding.myttConnected ? (
                                    <Text style={[typography.bodyStrong, { color: colors.text }]}>
                                        {t('onboarding.myttConnected')}
                                    </Text>
                                ) : null}
                                <Text style={[typography.meta, { color: colors.mutedText }]}>
                                    {onboarding.myttConnected ? t('onboarding.myttConnectedBody') : t('onboarding.myttBody')}
                                </Text>
                            </View>
                        </View>

                        {onboarding.myttConnected ? null : (
                            <Button variant="outline" icon="log-in-outline" onPress={onboarding.connectMytt}>
                                {t('onboarding.myttConnect')}
                            </Button>
                        )}
                    </View>
                </View>

                <View style={styles.section}>
                    <Text style={[typography.groupLabel, styles.sectionLabel, { color: colors.mutedText }]}>
                        {t('onboarding.accentSection')}
                    </Text>
                    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <View style={styles.swatchRow}>
                            {onboardingAccentSwatches.map((swatch) => {
                                const selected = selectedAccent === swatch;

                                return (
                                    <Pressable
                                        key={swatch}
                                        accessibilityRole="button"
                                        accessibilityLabel={`${t('onboarding.accentSection')} ${swatch}`}
                                        accessibilityState={{ selected }}
                                        hitSlop={4}
                                        onPress={() => onboarding.selectAccent(swatch)}
                                        style={({ pressed }) => [
                                            styles.swatchRing,
                                            { borderColor: selected ? swatch : 'transparent', opacity: pressed ? 0.72 : 1 },
                                        ]}
                                    >
                                        <View style={[styles.swatch, { backgroundColor: swatch }]}>
                                            {selected ? (
                                                <Ionicons name="checkmark" size={16} color={getReadableTextColor(swatch)} />
                                            ) : null}
                                        </View>
                                    </Pressable>
                                );
                            })}
                        </View>
                    </View>
                </View>
            </ScrollView>

            <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
                <Button
                    variant="primary"
                    icon="arrow-forward-outline"
                    onPress={() => {
                        onboarding.finish().catch(() => undefined);
                    }}
                >
                    {t('onboarding.start')}
                </Button>

                {hasSelection ? null : (
                    <Button
                        variant="ghost"
                        onPress={() => {
                            onboarding.finish().catch(() => undefined);
                        }}
                    >
                        {t('onboarding.skip')}
                    </Button>
                )}

                <Text style={[typography.caption, { color: colors.mutedText, textAlign: 'center' }]}>
                    {t('onboarding.disclaimer')}{' '}
                    <Text
                        accessibilityRole="link"
                        onPress={() => setLegalOpen(true)}
                        style={{ color: colors.primary }}
                    >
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
