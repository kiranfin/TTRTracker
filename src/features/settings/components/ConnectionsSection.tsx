import { Text, View } from 'react-native';
import { ListGroup } from '@/src/components/ListGroup';
import { ListRow } from '@/src/components/ListRow';
import { SectionHeader } from '@/src/components/SectionHeader';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import type { SettingsSectionProps } from '../types';
import { sectionStyles } from './sectionStyles';
import { RowIcon, RowValue, StatusBadge } from './SettingsRows';

/** myTischtennis, the app account and sharing. myTischtennis comes first: it needs no account, the account is only for sharing. */
export function ConnectionsSection({ settings, openSheet }: SettingsSectionProps) {
  const { colors } = useTheme();
  const { t, user, isAuthenticated, myttStatus, grants } = settings;

  const connected = Boolean(myttStatus?.hasSession && !myttStatus.expired);
  const myttTone = connected ? 'pos' : myttStatus?.expired ? 'warn' : 'neutral';

  const grantsValue = !isAuthenticated
    ? t('settings.grantsNeedAccount')
    : grants.length > 0
      ? t('settings.grantsCount', { count: grants.length })
      : t('settings.grantsNone');

  return (
    <View style={sectionStyles.section}>
      <SectionHeader title={t('settings.groupConnections')} />

      <ListGroup>
        <ListRow
          leading={<RowIcon icon="link-outline" />}
          title="myTischtennis"
          trailing={<StatusBadge label={connected ? t('settings.connected') : t('settings.notConnected')} tone={myttTone} />}
          onPress={() => openSheet('mytt')}
        />

        <ListRow
          leading={<RowIcon icon="person-outline" />}
          title={isAuthenticated ? t('settings.signedIn') : t('settings.signIn')}
          trailing={<RowValue>{isAuthenticated && user ? user.username : t('settings.notLoggedIn')}</RowValue>}
          onPress={() => openSheet('account')}
        />

        {/* Without an account the row stays visible, so it is clear what the account is for. It leads to the sign in. */}
        <ListRow
          leading={<RowIcon icon="people-outline" />}
          title={t('settings.grantsRow')}
          trailing={<RowValue>{grantsValue}</RowValue>}
          onPress={() => openSheet(isAuthenticated ? 'grants' : 'account')}
        />
      </ListGroup>

      {!isAuthenticated ? (
        <Text style={[typeStyles.bodySm, sectionStyles.hint, { color: colors.inkMuted }]}>{t('settings.accountOptionalHint')}</Text>
      ) : null}
    </View>
  );
}
