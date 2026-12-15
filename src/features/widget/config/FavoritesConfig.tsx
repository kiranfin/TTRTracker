import { useEffect, useState } from 'react';
import { Linking, Text, View } from 'react-native';

import { Button } from '@/src/components/Button';
import { useI18n } from '@/src/i18n/I18nProvider';
import { getFavorites, type FavoriteItem } from '@/src/storage/favorites';
import { getMePlayerNuid } from '@/src/storage/mePlayer';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import { getAppScheme } from '@/src/utils/appScheme';
import { FAVORITES_MAX, getFavoritesConfig, setFavoritesConfig } from '../config';
import { getFavoritePlayerKey, refreshFavoritePlayers } from '../favorites';
import { renderWidgetFor } from '../render';
import { Choice } from './Choice';
import type { Props } from './types';
import { Spinner } from '@/src/components/Spinner';

/** Which favorite players the favorites widget shows. */
export function FavoritesConfig({ widgetInfo, renderWidget, setResult }: Props) {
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
      // Chosen ones that are no longer favorites drop out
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
    // Fetch the values right away so the widget does not appear without numbers. If that fails, the
    // background task fetches them later.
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
      <Text style={{ color: colors.ink, ...typeStyles.h5 }}>{t('widgetConfig.favoritesTitle')}</Text>

      {players === null ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Spinner size="large" />
          <Text style={{ color: colors.inkMuted }}>{t('widgetConfig.favoritesLoading')}</Text>
        </View>
      ) : players.length === 0 ? (
        <>
          <Text style={{ color: colors.ink, ...typeStyles.bodySm }}>{t('widgetConfig.favoritesEmpty')}</Text>
          <Button onPress={() => void openApp()}>{t('widgetConfig.openApp')}</Button>
        </>
      ) : (
        <>
          <Text style={{ color: colors.inkMuted, ...typeStyles.bodySm }}>{t('widgetConfig.favoritesHint', { max: FAVORITES_MAX })}</Text>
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
