'use no memo';

import { FlexWidget, SvgWidget, TextWidget, type ColorProp } from 'react-native-android-widget';

import { withAlpha } from '@/src/theme/colorUtils';
import { formatAsOf, formatDelta, getWidgetSize, type WidgetEnv } from './env';
import { buildSparklineSvg } from './sparkline';

// Das Widget "TTR": Wert groß in der Akzentfarbe, mittel mit Verlauf und Kennzahlen, groß mit den letzten Spielen.
// Reine Funktion der Daten: Widgets werden außerhalb von React gebaut (kein Hook, deshalb "use no memo").

const PADDING = 12;
const ROW_HEIGHT = 20;

type Props = {
  env: WidgetEnv;
  width: number;
  height: number;
};

function shortDate(value?: string) {
  const match = value?.match(/^\d{4}-(\d{2})-(\d{2})/);

  return match ? `${match[2]}.${match[1]}.` : '';
}

function Message({ env, text, hint }: { env: WidgetEnv; text: string; hint?: string }) {
  const muted = withAlpha(env.foreground, 0.78) as ColorProp;

  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        width: 'match_parent',
        height: 'match_parent',
        backgroundColor: env.accent as ColorProp,
        borderRadius: 22,
        padding: PADDING,
        flexDirection: 'column',
        justifyContent: 'center',
      }}
    >
      <TextWidget text={env.t('widget.ttr')} style={{ fontSize: 12, fontWeight: '600', color: muted }} />
      <TextWidget text={text} maxLines={3} style={{ fontSize: 15, fontWeight: '700', color: env.foreground as ColorProp }} />
      {hint ? <TextWidget text={hint} maxLines={2} style={{ fontSize: 11, color: muted }} /> : null}
    </FlexWidget>
  );
}

export function TtrWidget({ env, width, height }: Props) {
  const { snapshot, t, foreground } = env;
  const fg = foreground as ColorProp;
  const muted = withAlpha(foreground, 0.78) as ColorProp;
  const soft = withAlpha(foreground, 0.18) as ColorProp;

  if (!snapshot.nuid && snapshot.ttr === undefined) return <Message env={env} text={t('widget.noPlayer')} />;
  if (snapshot.ttr === undefined) return <Message env={env} text={t('widget.noValue')} hint={t('widget.notLoaded')} />;

  const size = getWidgetSize(width, height);
  const delta = formatDelta(snapshot.delta30);
  const asOf = formatAsOf(env, snapshot.meAt);
  // Hinweis statt Zeitangabe, wenn der Wert nur der öffentliche oder ein alter Stand ist
  const note = snapshot.needsLogin ? t('widget.needsLogin') : snapshot.source === 'public' ? t('widget.publicOnly') : null;
  const label = [t('widget.ttr'), size === 'small' ? null : asOf].filter(Boolean).join(' · ');

  const numberStyle = { fontSize: size === 'small' ? 38 : 34, fontWeight: '800' as const, color: fg };

  const deltaPill = delta ? (
    <FlexWidget style={{ backgroundColor: soft, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 }}>
      <TextWidget text={`${delta} · ${t('widget.days30')}`} maxLines={1} style={{ fontSize: 11, fontWeight: '600', color: fg }} />
    </FlexWidget>
  ) : null;

  if (size === 'small') {
    return (
      <FlexWidget
        clickAction="OPEN_APP"
        style={{
          width: 'match_parent',
          height: 'match_parent',
          backgroundColor: env.accent as ColorProp,
          borderRadius: 22,
          padding: PADDING,
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <TextWidget text={label} maxLines={1} style={{ fontSize: 12, fontWeight: '600', color: muted }} />
        <FlexWidget style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
          <TextWidget text={String(snapshot.ttr)} style={numberStyle} />
          {deltaPill}
        </FlexWidget>
        <TextWidget text={note ?? asOf ?? ''} maxLines={1} truncate="END" style={{ fontSize: 10, color: muted }} />
      </FlexWidget>
    );
  }

  const innerWidth = Math.max(0, width - PADDING * 2);
  const sparkWidth = Math.round(Math.min(150, innerWidth * 0.42));
  const spark = buildSparklineSvg(snapshot.series, sparkWidth, 44, withAlpha(foreground, 0.9));

  const stats = [
    { label: t('widget.qttr'), value: snapshot.qttr !== undefined ? String(snapshot.qttr) : '–' },
    { label: t('widget.best'), value: snapshot.maxTtr !== undefined ? String(snapshot.maxTtr) : '–' },
    { label: t('widget.winRate'), value: snapshot.winRate !== undefined ? `${snapshot.winRate} %` : '–' },
  ];

  // Wie viele der letzten Spiele noch in die Höhe passen
  const fixedHeight = PADDING * 2 + 62 + 34;
  const recentRows = size === 'large' ? Math.max(0, Math.min(snapshot.recent.length, Math.floor((height - fixedHeight - 18) / ROW_HEIGHT))) : 0;

  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        width: 'match_parent',
        height: 'match_parent',
        backgroundColor: env.accent as ColorProp,
        borderRadius: 22,
        padding: PADDING,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <FlexWidget style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
          <TextWidget text={label} maxLines={1} style={{ fontSize: 12, fontWeight: '600', color: muted }} />
          <TextWidget text={String(snapshot.ttr)} style={numberStyle} />
          {deltaPill}
        </FlexWidget>
        {spark ? <SvgWidget svg={spark} style={{ width: sparkWidth, height: 44 }} /> : null}
      </FlexWidget>

      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', justifyContent: 'space-between' }}>
        {stats.map((stat) => (
          <FlexWidget key={stat.label} style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
            <TextWidget text={stat.value} style={{ fontSize: 15, fontWeight: '700', color: fg }} />
            <TextWidget text={stat.label} style={{ fontSize: 10, color: muted }} />
          </FlexWidget>
        ))}
        {note ? <TextWidget text={note} maxLines={1} truncate="END" style={{ fontSize: 10, color: muted }} /> : null}
      </FlexWidget>

      {recentRows > 0 ? (
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'column' }}>
          <TextWidget text={t('widget.recent')} style={{ fontSize: 10, fontWeight: '600', color: muted }} />
          {snapshot.recent.slice(0, recentRows).map((entry, index) => (
            <FlexWidget
              key={`${entry.meetingId ?? entry.label}-${index}`}
              clickAction={entry.meetingId ? 'OPEN_URI' : 'OPEN_APP'}
              clickActionData={entry.meetingId ? { uri: `${snapshot.scheme}://match/${encodeURIComponent(entry.meetingId)}` } : undefined}
              style={{ width: 'match_parent', height: ROW_HEIGHT, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
            >
              <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <TextWidget text={shortDate(entry.date)} style={{ fontSize: 11, color: muted }} />
                <TextWidget
                  text={`  ${entry.label}`}
                  maxLines={1}
                  truncate="END"
                  style={{ fontSize: 12, color: fg }}
                />
              </FlexWidget>
              <TextWidget text={formatDelta(entry.delta) ?? ''} style={{ fontSize: 12, fontWeight: '700', color: fg }} />
            </FlexWidget>
          ))}
        </FlexWidget>
      ) : null}
    </FlexWidget>
  );
}
