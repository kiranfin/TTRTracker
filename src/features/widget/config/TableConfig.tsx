import { useEffect, useState } from 'react';
import { Linking, Text, View } from 'react-native';

import { ttApi } from '@/src/api/tttracker';
import { Button } from '@/src/components/Button';
import { useI18n } from '@/src/i18n/I18nProvider';
import { getMeClub } from '@/src/storage/meClub';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import type { ClubTeam } from '@/src/types/tttracker';
import { getAppScheme } from '@/src/utils/appScheme';
import { normalizeTeams } from '@/src/utils/normalizers';
import { getTableConfig, setTableConfig, toTableTeamRef } from '../config';
import { renderWidgetFor } from '../render';
import { updateWidgetTable } from '../tables';
import { Choice } from './Choice';
import type { Props } from './types';
import { Spinner } from '@/src/components/Spinner';

/** Which team's table the table widget shows. */
export function TableConfig({ widgetInfo, renderWidget, setResult }: Props) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const [teams, setTeams] = useState<ClubTeam[] | null>(null);
  const [hasClub, setHasClub] = useState(true);
  const [failed, setFailed] = useState(false);
  const [current, setCurrent] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      const [club, config] = await Promise.all([getMeClub(), getTableConfig(widgetInfo.widgetId)]);

      if (!active) return;

      setCurrent(config?.teamId ?? null);

      if (!club) {
        setHasClub(false);

        return;
      }

      try {
        // First what is already on the device, otherwise a fetch
        const response = (await ttApi.peekClubTeams(club.organization, club.clubNumber)) ?? (await ttApi.getClubTeams(club.organization, club.clubNumber));

        if (active) setTeams(normalizeTeams(response).filter((team) => toTableTeamRef(team) !== null));
      } catch {
        if (active) setFailed(true);
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [widgetInfo.widgetId]);

  async function choose(team: ClubTeam) {
    const ref = toTableTeamRef(team);

    if (!ref || saving) return;

    setSaving(true);
    await setTableConfig(widgetInfo.widgetId, ref);
    // Load the table right away so the widget does not appear empty. If that fails, the background task
    // fetches it later.
    await updateWidgetTable(ref);
    renderWidget(await renderWidgetFor(widgetInfo.widgetName, widgetInfo));
    setResult('ok');
  }

  async function openApp() {
    await Linking.openURL(`${getAppScheme()}://settings`).catch(() => undefined);
    setResult('cancel');
  }

  return (
    <View style={{ gap: 12 }}>
      <Text style={{ color: colors.ink, ...typeStyles.h5 }}>{t('widgetConfig.tableTitle')}</Text>
      <Text style={{ color: colors.inkMuted, ...typeStyles.bodySm }}>{t('widgetConfig.tableHint')}</Text>

      {!hasClub ? (
        <>
          <Text style={{ color: colors.ink, ...typeStyles.bodySm }}>{t('widgetConfig.noClub')}</Text>
          <Button onPress={() => void openApp()}>{t('widgetConfig.openApp')}</Button>
        </>
      ) : failed ? (
        <Text style={{ color: colors.negative, ...typeStyles.bodySm }}>{t('widgetConfig.tableError')}</Text>
      ) : teams === null || saving ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Spinner size="large" />
          <Text style={{ color: colors.inkMuted }}>{saving ? t('widgetConfig.tableSaving') : t('widgetConfig.tableLoading')}</Text>
        </View>
      ) : teams.length === 0 ? (
        <Text style={{ color: colors.inkMuted, ...typeStyles.bodySm }}>{t('widgetConfig.tableEmpty')}</Text>
      ) : (
        teams.map((team) => (
          <Choice
            key={team.id}
            label={team.teamName}
            detail={team.leagueName}
            selected={(team.teamId ?? team.id) === current}
            onPress={() => void choose(team)}
          />
        ))
      )}

      <Button variant="outline" disabled={saving} onPress={() => setResult('cancel')}>
        {t('widgetConfig.cancel')}
      </Button>
    </View>
  );
}
