import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import type { WidgetConfigurationScreenProps } from 'react-native-android-widget';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ttApi } from '@/src/api/tttracker';
import { Button } from '@/src/components/Button';
import { I18nProvider, useI18n } from '@/src/i18n/I18nProvider';
import { getFavorites, type FavoriteItem } from '@/src/storage/favorites';
import { getMeClub } from '@/src/storage/meClub';
import { getMePlayerNuid } from '@/src/storage/mePlayer';
import { ThemeProvider, useTheme } from '@/src/theme/ThemeProvider';
import type { ClubTeam } from '@/src/types/tttracker';
import { getAppScheme } from '@/src/utils/appScheme';
import { normalizeTeams } from '@/src/utils/normalizers';
import {
  FAVORITES_MAX,
  getFavoritesConfig,
  getShortcutsConfig,
  getTableConfig,
  setFavoritesConfig,
  SHORTCUT_MAX,
  SHORTCUT_TARGETS,
  setShortcutsConfig,
  setTableConfig,
  toTableTeamRef,
  type ShortcutTarget,
} from '../config';
import { getFavoritePlayerKey, refreshFavoritePlayers } from '../favorites';
import { FAVORITES_WIDGET, SHORTCUTS_WIDGET, TABLE_WIDGET } from '../names';
import { renderWidgetFor } from '../render';
import { updateWidgetTable } from '../tables';

// Die Einstellungen eines Widgets, die beim Hinzufügen (Tabelle) oder lang gedrückt unter "Einstellungen" erscheinen.
// Läuft in einer eigenen Activity ohne expo-router, deshalb hat der Bildschirm seine eigenen Provider.

type Props = WidgetConfigurationScreenProps;

const LABELS = {
  search: 'widget.shortcutSearch',
  profile: 'widget.shortcutProfile',
  club: 'widget.shortcutClub',
  calculator: 'widget.shortcutCalculator',
  favorites: 'widget.shortcutFavorites',
  leagues: 'widget.shortcutLeagues',
  rankings: 'widget.shortcutRankings',
} as const;

function Choice({ label, detail, selected, onPress }: { label: string; detail?: string; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={{
        padding: 14,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: selected ? colors.primary : colors.border,
        backgroundColor: selected ? colors.primarySoft : colors.card,
      }}
    >
      <Text style={{ color: colors.text, fontSize: 15, fontWeight: '600' }}>{label}</Text>
      {detail ? <Text style={{ color: colors.mutedText, fontSize: 12, marginTop: 2 }}>{detail}</Text> : null}
    </Pressable>
  );
}

function TableConfig({ widgetInfo, renderWidget, setResult }: Props) {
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
        // Erst, was schon auf dem Gerät liegt, sonst ein Abruf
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
    // Die Tabelle gleich laden, damit das Widget nicht leer erscheint. Gelingt es nicht, holt der Hintergrundtask sie nach.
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
      <Text style={{ color: colors.text, fontSize: 20, fontWeight: '700' }}>{t('widgetConfig.tableTitle')}</Text>
      <Text style={{ color: colors.mutedText, fontSize: 13 }}>{t('widgetConfig.tableHint')}</Text>

      {!hasClub ? (
        <>
          <Text style={{ color: colors.text, fontSize: 14 }}>{t('widgetConfig.noClub')}</Text>
          <Button onPress={() => void openApp()}>{t('widgetConfig.openApp')}</Button>
        </>
      ) : failed ? (
        <Text style={{ color: colors.destructive, fontSize: 14 }}>{t('widgetConfig.tableError')}</Text>
      ) : teams === null || saving ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <ActivityIndicator color={colors.primary} />
          <Text style={{ color: colors.mutedText }}>{saving ? t('widgetConfig.tableSaving') : t('widgetConfig.tableLoading')}</Text>
        </View>
      ) : teams.length === 0 ? (
        <Text style={{ color: colors.mutedText, fontSize: 14 }}>{t('widgetConfig.tableEmpty')}</Text>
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

function ShortcutsConfig({ widgetInfo, renderWidget, setResult }: Props) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const [targets, setTargets] = useState<ShortcutTarget[] | null>(null);

  useEffect(() => {
    void getShortcutsConfig(widgetInfo.widgetId).then(setTargets);
  }, [widgetInfo.widgetId]);

  function toggle(target: ShortcutTarget) {
    setTargets((list) => {
      const current = list ?? [];

      if (current.includes(target)) return current.length > 1 ? current.filter((entry) => entry !== target) : current;

      return current.length >= SHORTCUT_MAX ? current : [...current, target];
    });
  }

  async function save() {
    if (!targets) return;

    await setShortcutsConfig(widgetInfo.widgetId, targets);
    renderWidget(await renderWidgetFor(widgetInfo.widgetName, widgetInfo));
    setResult('ok');
  }

  return (
    <View style={{ gap: 12 }}>
      <Text style={{ color: colors.text, fontSize: 20, fontWeight: '700' }}>{t('widgetConfig.shortcutsTitle')}</Text>
      <Text style={{ color: colors.mutedText, fontSize: 13 }}>{t('widgetConfig.shortcutsHint', { max: SHORTCUT_MAX })}</Text>

      {SHORTCUT_TARGETS.map((target) => (
        <Choice key={target} label={t(LABELS[target])} selected={targets?.includes(target) ?? false} onPress={() => toggle(target)} />
      ))}

      <Button disabled={!targets} onPress={() => void save()}>
        {t('common.save')}
      </Button>
      <Button variant="outline" onPress={() => setResult('cancel')}>
        {t('widgetConfig.cancel')}
      </Button>
    </View>
  );
}

function FavoritesConfig({ widgetInfo, renderWidget, setResult }: Props) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const [players, setPlayers] = useState<FavoriteItem[] | null>(null);
  const [selected, setSelected] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;

    void Promise.all([getFavorites().catch(() => []), getFavoritesConfig(widgetInfo.widgetId)]).then(([items, config]) => {
      if (!active) return;

      const list = items.filter((item) => item.type === 'player' && Boolean(getFavoritePlayerKey(item)));

      setPlayers(list);
      // Gewählte, die inzwischen keine Favoriten mehr sind, fallen weg
      setSelected(config.filter((key) => list.some((item) => getFavoritePlayerKey(item) === key)));
    });

    return () => {
      active = false;
    };
  }, [widgetInfo.widgetId]);

  function toggle(key: string) {
    setSelected((list) => {
      const current = list ?? [];

      if (current.includes(key)) return current.filter((entry) => entry !== key);

      return current.length >= FAVORITES_MAX ? current : [...current, key];
    });
  }

  async function save() {
    if (!selected || saving) return;

    setSaving(true);
    await setFavoritesConfig(widgetInfo.widgetId, selected);
    // Die Werte gleich holen, damit das Widget nicht ohne Zahlen erscheint. Gelingt es nicht, holt der Hintergrundtask sie nach.
    await refreshFavoritePlayers([selected], { meNuid: (await getMePlayerNuid()) ?? undefined }).catch(() => false);
    renderWidget(await renderWidgetFor(widgetInfo.widgetName, widgetInfo));
    setResult('ok');
  }

  async function openApp() {
    await Linking.openURL(`${getAppScheme()}://favorites`).catch(() => undefined);
    setResult('cancel');
  }

  return (
    <View style={{ gap: 12 }}>
      <Text style={{ color: colors.text, fontSize: 20, fontWeight: '700' }}>{t('widgetConfig.favoritesTitle')}</Text>

      {players === null ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <ActivityIndicator color={colors.primary} />
          <Text style={{ color: colors.mutedText }}>{t('widgetConfig.favoritesLoading')}</Text>
        </View>
      ) : players.length === 0 ? (
        <>
          <Text style={{ color: colors.text, fontSize: 14 }}>{t('widgetConfig.favoritesEmpty')}</Text>
          <Button onPress={() => void openApp()}>{t('widgetConfig.openApp')}</Button>
        </>
      ) : (
        <>
          <Text style={{ color: colors.mutedText, fontSize: 13 }}>{t('widgetConfig.favoritesHint', { max: FAVORITES_MAX })}</Text>
          {players.map((item) => {
            const key = getFavoritePlayerKey(item);

            return (
              <Choice
                key={key}
                label={item.title}
                detail={item.params?.clubName || item.subtitle}
                selected={selected?.includes(key) ?? false}
                onPress={() => toggle(key)}
              />
            );
          })}
          <Button disabled={!selected || saving} onPress={() => void save()}>
            {t('common.save')}
          </Button>
        </>
      )}

      <Button variant="outline" disabled={saving} onPress={() => setResult('cancel')}>
        {t('widgetConfig.cancel')}
      </Button>
    </View>
  );
}

function Content(props: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const name = props.widgetInfo.widgetName;

  // Andere Widgets haben keine Einstellungen: gleich bestätigen
  useEffect(() => {
    if (name !== TABLE_WIDGET && name !== SHORTCUTS_WIDGET && name !== FAVORITES_WIDGET) props.setResult('ok');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: 20, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 }}
    >
      {name === TABLE_WIDGET ? (
        <TableConfig {...props} />
      ) : name === SHORTCUTS_WIDGET ? (
        <ShortcutsConfig {...props} />
      ) : name === FAVORITES_WIDGET ? (
        <FavoritesConfig {...props} />
      ) : null}
    </ScrollView>
  );
}

export function WidgetConfigScreen(props: Props) {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <I18nProvider>
          <Content {...props} />
        </I18nProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
