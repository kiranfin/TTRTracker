import { useCallback, useState } from 'react';
import { ScrollView, Switch, Text, View } from 'react-native';
import { WidgetPreview, type WidgetRepresentation } from 'react-native-android-widget';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/src/components/Button';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import { COMBO_WIDGET, FAVORITES_WIDGET, GOAL_WIDGET, NEXT_MATCH_WIDGET, SEASON_WIDGET, SHORTCUTS_WIDGET, TABLE_WIDGET, TTR_WIDGET } from '../names';
import { renderWidget } from '../render';
import { buildSampleEnv, getStatesFor, PREVIEW_SIZES, type PreviewState } from './samples';

// Development view: every widget in all sizes of the design canvas, light and dark, in every state, without a widget
// on the home screen. It is drawn with the library's WidgetPreview, so with the same code as the real widget.

const WALL = { light: '#c7d0de', dark: '#0d1119' } as const;

type ItemProps = {
  widget: string;
  state: PreviewState;
  dark: boolean;
  accent: string;
  size: (typeof PREVIEW_SIZES)[number];
};

function PreviewItem({ widget, state, dark, accent, size }: ItemProps) {
  const { colors } = useTheme();
  const { language } = useI18n();

  const render = useCallback(
    ({ width, height }: { width: number; height: number }) => {
      const representation: WidgetRepresentation = renderWidget(widget, buildSampleEnv(widget, state, { accent, language }), { width, height });

      // Without a dark version the system draws the light one
      return 'light' in representation ? ((dark ? representation.dark : null) ?? representation.light) : representation;
    },
    [widget, state, dark, accent, language],
  );

  return (
    <View style={{ gap: 6 }}>
      <Text style={[typeStyles.bodySm, { color: colors.ink }]}>{`${size.label}  (${size.width} x ${size.height} dp)`}</Text>
      <View style={{ alignSelf: 'flex-start', padding: 12, borderRadius: 12, backgroundColor: dark ? WALL.dark : WALL.light }}>
        <WidgetPreview renderWidget={render} width={size.width} height={size.height} />
      </View>
    </View>
  );
}

export function PreviewScreen() {
  const { colors, accent } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [widget, setWidget] = useState<string>(TTR_WIDGET);
  const [state, setState] = useState<PreviewState>('normal');
  const [dark, setDark] = useState(false);

  const states = getStatesFor(widget);

  function selectWidget(next: string) {
    setWidget(next);
    setState(getStatesFor(next)[0]);
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.canvas }}
      contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 32, gap: 16 }}
    >
      <Text style={[typeStyles.h3, { color: colors.ink }]}>{t('widgetPreview.title')}</Text>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Button variant={widget === TTR_WIDGET ? 'primary' : 'secondary'} onPress={() => selectWidget(TTR_WIDGET)}>
          {t('widgetPreview.ttr')}
        </Button>
        <Button variant={widget === NEXT_MATCH_WIDGET ? 'primary' : 'secondary'} onPress={() => selectWidget(NEXT_MATCH_WIDGET)}>
          {t('widgetPreview.nextMatch')}
        </Button>
        <Button variant={widget === COMBO_WIDGET ? 'primary' : 'secondary'} onPress={() => selectWidget(COMBO_WIDGET)}>
          {t('widgetPreview.combo')}
        </Button>
        <Button variant={widget === SEASON_WIDGET ? 'primary' : 'secondary'} onPress={() => selectWidget(SEASON_WIDGET)}>
          {t('widgetPreview.season')}
        </Button>
        <Button variant={widget === GOAL_WIDGET ? 'primary' : 'secondary'} onPress={() => selectWidget(GOAL_WIDGET)}>
          {t('widgetPreview.goal')}
        </Button>
        <Button variant={widget === TABLE_WIDGET ? 'primary' : 'secondary'} onPress={() => selectWidget(TABLE_WIDGET)}>
          {t('widgetPreview.table')}
        </Button>
        <Button variant={widget === SHORTCUTS_WIDGET ? 'primary' : 'secondary'} onPress={() => selectWidget(SHORTCUTS_WIDGET)}>
          {t('widgetPreview.shortcuts')}
        </Button>
        <Button variant={widget === FAVORITES_WIDGET ? 'primary' : 'secondary'} onPress={() => selectWidget(FAVORITES_WIDGET)}>
          {t('widgetPreview.favorites')}
        </Button>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {states.map((entry) => (
          <Button key={entry} variant={entry === state ? 'primary' : 'secondary'} onPress={() => setState(entry)}>
            {entry}
          </Button>
        ))}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Switch value={dark} onValueChange={setDark} />
        <Text style={[typeStyles.body, { color: colors.ink }]}>{t('widgetPreview.dark')}</Text>
      </View>

      {PREVIEW_SIZES.map((size) => (
        <PreviewItem key={size.label} widget={widget} state={state} dark={dark} accent={accent} size={size} />
      ))}
    </ScrollView>
  );
}
