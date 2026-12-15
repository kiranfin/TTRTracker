import { Text, View } from 'react-native';
import { ListGroup } from '@/src/components/ListGroup';
import { ListRow } from '@/src/components/ListRow';
import { SectionHeader } from '@/src/components/SectionHeader';
import { SegmentedTabs } from '@/src/components/SegmentedTabs';
import { SwitchRow } from '@/src/components/SwitchRow';
import { languageOptions } from '@/src/i18n';
import { findAccentPreset } from '@/src/theme/accents';
import { ThemeMode, useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import type { SettingsSectionProps } from '../types';
import { sectionStyles } from './sectionStyles';
import { AccentValue, RowIcon, RowValue } from './SettingsRows';

/** Theme, accent, language, background image and the two switches for the events widget and the rank badges. */
export function AppearanceSection({ settings, openSheet }: SettingsSectionProps) {
  const { accent } = useTheme();
  const {
    colors,
    t,
    mode,
    setMode,
    language,
    backgroundImageUri,
    eventsWidgetEnabled,
    handleToggleEventsWidget,
    rankBadgesEnabled,
    handleToggleRankBadges,
  } = settings;

  const themeOptions: { value: ThemeMode; label: string }[] = [
    { value: 'light', label: t('settings.themeLight') },
    { value: 'dark', label: t('settings.themeDark') },
    { value: 'system', label: t('settings.themeSystem') },
  ];

  const preset = findAccentPreset(accent);
  const accentLabel = preset ? t(preset.labelKey) : t('settings.accentOwn');
  const languageLabel = t(languageOptions.find((option) => option.value === language)?.labelKey ?? 'settings.german');

  return (
    <View style={sectionStyles.section}>
      <SectionHeader title={t('settings.groupAppearance')} />

      <ListGroup>
        <View style={sectionStyles.segment}>
          <SegmentedTabs
            value={mode}
            onChange={(value) => {
              setMode(value).catch(() => undefined);
            }}
            options={themeOptions}
          />
        </View>

        <ListRow
          leading={<RowIcon icon="color-palette-outline" />}
          title={t('settings.accentColor')}
          trailing={<AccentValue label={accentLabel} />}
          onPress={() => openSheet('accent')}
        />

        <ListRow
          leading={<RowIcon icon="image-outline" />}
          title={t('settings.backgroundRow')}
          trailing={<RowValue>{backgroundImageUri ? t('settings.backgroundCustom') : t('settings.backgroundNone')}</RowValue>}
          onPress={() => openSheet('background')}
        />

        <ListRow
          leading={<RowIcon icon="globe-outline" />}
          title={t('settings.languageTitle')}
          trailing={<RowValue>{languageLabel}</RowValue>}
          onPress={() => openSheet('language')}
        />

        <SwitchRow
          leading={<RowIcon icon="calendar-outline" />}
          title={t('settings.eventsWidget')}
          value={eventsWidgetEnabled}
          onValueChange={(next) => {
            handleToggleEventsWidget(next).catch(() => undefined);
          }}
        />

        <SwitchRow
          leading={<RowIcon icon="podium-outline" />}
          title={t('settings.rankBadges')}
          value={rankBadgesEnabled}
          onValueChange={(next) => {
            handleToggleRankBadges(next).catch(() => undefined);
          }}
        />
      </ListGroup>

      <Text style={[typeStyles.bodySm, sectionStyles.hint, { color: colors.inkMuted }]}>{t('settings.eventsWidgetDescription')}</Text>
      <Text style={[typeStyles.bodySm, sectionStyles.hint, { color: colors.inkMuted }]}>{t('settings.rankBadgesDescription')}</Text>
    </View>
  );
}
