import { Pressable, Text, View } from 'react-native';
import { Avatar } from '@/src/components/Avatar';
import { ClubLogo } from '@/src/components/ClubLogo';
import { ListGroup } from '@/src/components/ListGroup';
import { ListRow } from '@/src/components/ListRow';
import { SectionHeader } from '@/src/components/SectionHeader';
import { size } from '@/src/theme/spacing';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import type { SettingsSectionProps } from '../types';
import { getClubDisplayName } from '../utils';
import { sectionStyles } from './sectionStyles';
import { RowIcon, RowValue } from './SettingsRows';

const ACTION_HIT_SLOP = { top: 12, bottom: 12, left: 8, right: 8 };

/** Who you are (player and club), your TTR goal and birth year. The player row opens the profile once it is set. */
export function ProfileSection({ settings, openSheet }: SettingsSectionProps) {
  const { colors } = useTheme();
  const { t, savedMeNuid, savedMeName, savedMeClub, ttrGoal, birthYear, openSavedMeProfile } = settings;

  const clubName = savedMeClub ? getClubDisplayName(savedMeClub) : '';
  const notSet = t('settings.notSet');

  const subtitle = savedMeNuid
    ? clubName
      ? t('settings.meSubtitleWithClub', { club: clubName })
      : t('settings.meSubtitle')
    : t('settings.meNotSetSubtitle');

  return (
    <View style={sectionStyles.section}>
      <SectionHeader title={t('settings.groupProfile')} />

      <ListGroup>
        <ListRow
          leading={savedMeNuid ? <Avatar name={savedMeName} tone="accent" /> : <Avatar icon="person-add-outline" tone="accent" />}
          title={savedMeNuid ? savedMeName ?? t('settings.meFallbackName') : t('settings.meNotSetTitle')}
          subtitle={subtitle}
          chevron={false}
          onPress={savedMeNuid ? openSavedMeProfile : () => openSheet('mePlayer')}
          trailing={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={savedMeNuid ? t('settings.change') : t('settings.setUp')}
              hitSlop={ACTION_HIT_SLOP}
              onPress={() => openSheet('mePlayer')}
              style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
            >
              <Text style={[typeStyles.label, { color: colors.accentInk }]}>
                {savedMeNuid ? t('settings.change') : t('settings.setUp')}
              </Text>
            </Pressable>
          }
        />

        <ListRow
          leading={
            savedMeClub ? (
              <ClubLogo organization={savedMeClub.organization} clubNumber={savedMeClub.clubNumber} size={size.avatar} />
            ) : (
              <RowIcon icon="club" />
            )
          }
          title={t('settings.myClub')}
          trailing={<RowValue>{clubName || notSet}</RowValue>}
          onPress={() => openSheet('meClub')}
        />

        <ListRow
          leading={<RowIcon icon="flag-outline" />}
          title={t('settings.ttrGoal')}
          trailing={<RowValue>{ttrGoal === null ? notSet : String(ttrGoal)}</RowValue>}
          onPress={() => openSheet('ttrGoal')}
        />

        <ListRow
          leading={<RowIcon icon="calendar-number-outline" />}
          title={t('settings.birthYear')}
          trailing={<RowValue>{birthYear === null ? notSet : String(birthYear)}</RowValue>}
          onPress={() => openSheet('birthYear')}
        />
      </ListGroup>
    </View>
  );
}
