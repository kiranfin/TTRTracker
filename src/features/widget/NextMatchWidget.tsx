'use no memo';

import { FlexWidget, TextWidget, type ColorProp } from 'react-native-android-widget';

import { formatAsOf, getNextMatchView, type WidgetEnv } from './env';

// Das Widget "Nächstes Spiel": Zeitpunkt, Mannschaften, Ort. Helle und dunkle Fassung wie das System.
// Reine Funktion der Daten (kein Hook, deshalb "use no memo").

const PALETTE = {
  light: { background: '#ffffff', text: '#111827', muted: '#6b7280', border: '#e5e7eb' },
  dark: { background: '#1f2937', text: '#f9fafb', muted: '#9ca3af', border: '#374151' },
} as const;

type Props = {
  env: WidgetEnv;
  dark: boolean;
  height: number;
};

export function NextMatchWidget({ env, dark, height }: Props) {
  const { t } = env;
  const palette = PALETTE[dark ? 'dark' : 'light'];
  const text = palette.text as ColorProp;
  const muted = palette.muted as ColorProp;
  const accent = env.accent as ColorProp;
  const compact = height < 90;
  const view = getNextMatchView(env);

  const frame = {
    width: 'match_parent' as const,
    height: 'match_parent' as const,
    backgroundColor: palette.background as ColorProp,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: palette.border as ColorProp,
    paddingHorizontal: 14,
    paddingVertical: compact ? 8 : 12,
    flexDirection: 'column' as const,
    justifyContent: 'center' as const,
  };

  if (view.kind === 'noClub' || view.kind === 'none' || view.kind === 'notLoaded') {
    const message =
      view.kind === 'noClub' ? t('widget.noClub') : view.kind === 'none' ? t('widget.noMatch') : t('widget.notLoaded');

    return (
      <FlexWidget clickAction="OPEN_APP" style={frame}>
        <TextWidget text={t('widget.nextMatch')} style={{ fontSize: 11, fontWeight: '600', color: accent }} />
        <TextWidget text={message} maxLines={2} style={{ fontSize: 15, fontWeight: '700', color: text }} />
      </FlexWidget>
    );
  }

  const { match, score, finished, canFollow } = view;
  const live = view.kind === 'live';
  const headline = finished ? t('widget.finished') : live ? t('widget.live') : view.when;
  // Mit Stand: "Läuft gerade · 5:3". Der Stand kommt nur, solange die Begegnung verfolgt wird (oder als Endstand).
  const title = score ? `${headline} · ${score}` : headline;
  const asOf = score && !finished ? formatAsOf(env, view.scoreAt) : null;
  const tag = match.isHome === undefined ? null : match.isHome ? t('widget.homeGame') : t('widget.awayGame');
  const versus = t('widget.versus', { home: match.home, away: match.away });

  const matchUri = match.meetingId ? `${env.snapshot.scheme}://match/${encodeURIComponent(match.meetingId)}` : null;
  const click = matchUri ? { clickAction: 'OPEN_URI', clickActionData: { uri: matchUri } } : { clickAction: 'OPEN_APP' };

  return (
    <FlexWidget {...click} style={frame}>
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <TextWidget
          text={compact || score || canFollow ? title : `${t('widget.nextMatch')} · ${title}`}
          maxLines={1}
          truncate="END"
          style={{ fontSize: 12, fontWeight: '700', color: accent }}
        />
        {canFollow && matchUri ? (
          // Der Dienst startet nicht aus dem Widget (Start aus dem Hintergrund ist unsicher): die App öffnet die Spielseite
          // und startet das Verfolgen dort, der Tipp zählt als Start per Knopf.
          <FlexWidget
            clickAction="OPEN_URI"
            clickActionData={{ uri: `${matchUri}?follow=1` }}
            style={{
              backgroundColor: accent,
              borderRadius: 14,
              paddingHorizontal: 10,
              paddingVertical: 4,
              marginLeft: 8,
            }}
          >
            <TextWidget text={t('liveFollow.start')} maxLines={1} style={{ fontSize: 11, fontWeight: '700', color: env.foreground as ColorProp }} />
          </FlexWidget>
        ) : tag ? (
          <TextWidget text={tag} style={{ fontSize: 11, color: muted }} />
        ) : null}
      </FlexWidget>

      <TextWidget text={versus} maxLines={compact ? 1 : 2} truncate="END" style={{ fontSize: compact ? 14 : 16, fontWeight: '700', color: text }} />

      {!compact && (asOf || match.venue) ? (
        <TextWidget text={asOf ?? match.venue ?? ''} maxLines={1} truncate="END" style={{ fontSize: 11, color: muted }} />
      ) : null}
    </FlexWidget>
  );
}
