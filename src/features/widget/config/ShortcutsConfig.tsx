import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/src/components/Button';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import { getShortcutsConfig, setShortcutsConfig, SHORTCUT_MAX, SHORTCUT_TARGETS, type ShortcutTarget } from '../config';
import { renderWidgetFor } from '../render';
import { Choice } from './Choice';
import type { Props } from './types';

/** Which targets the quick access widget shows. */
const LABELS = {
  search: 'widget.shortcutSearch',
  profile: 'widget.shortcutProfile',
  club: 'widget.shortcutClub',
  calculator: 'widget.shortcutCalculator',
  favorites: 'widget.shortcutFavorites',
  leagues: 'widget.shortcutLeagues',
  rankings: 'widget.shortcutRankings',
} as const;

export function ShortcutsConfig({ widgetInfo, renderWidget, setResult }: Props) {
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
      <Text style={{ color: colors.ink, ...typeStyles.h5 }}>{t('widgetConfig.shortcutsTitle')}</Text>
      <Text style={{ color: colors.inkMuted, ...typeStyles.bodySm }}>{t('widgetConfig.shortcutsHint', { max: SHORTCUT_MAX })}</Text>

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
