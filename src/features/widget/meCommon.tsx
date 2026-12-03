'use no memo';

import type { WidgetEnv } from './env';
import type { WidgetSnapshot } from './snapshot';
import { DESIGN_HEIGHT, type WidgetLayout } from './ui/layout';
import { appLink, Frame, Label, Meta, Txt, type WidgetClick } from './ui/parts';
import type { Surface } from './ui/theme';

// Was Kombi, Saisonbilanz und TTR Ziel gemeinsam haben: alle liegen auf der Akzentfläche, zeigen Daten über den
// Nutzer und führen mit einem Tipp zum eigenen Profil.

/** Tipp auf die Fläche: das eigene Profil, ohne Spieler die Suche. */
export function getProfileClick(snapshot: WidgetSnapshot): WidgetClick {
  return snapshot.nuid ? appLink(snapshot.scheme, `player/${encodeURIComponent(snapshot.nuid)}`) : appLink(snapshot.scheme, 'search');
}

export function getSettingsClick(snapshot: WidgetSnapshot): WidgetClick {
  return appLink(snapshot.scheme, 'settings');
}

/** Fehlt der Spieler oder der Wert, ist die Meldung für alle drei Widgets dieselbe: wie beim TTR Widget. */
export function getMeProblem(env: WidgetEnv): { text: string; hint: string } | null {
  const { snapshot, t } = env;

  if (!snapshot.nuid && snapshot.ttr === undefined) return { text: t('widget.noPlayer'), hint: t('widget.noPlayerHint') };
  if (snapshot.ttr === undefined) return { text: t('widget.noValue'), hint: t('widget.notLoaded') };

  return null;
}

type MessageProps = {
  s: Surface;
  layout: WidgetLayout;
  height: number;
  label: string;
  text: string;
  hint: string;
  click: WidgetClick;
};

/** Meldung statt Werten (kein Spieler, kein Wert, kein Ziel, keine Spiele). */
export function MeMessage({ s, layout, height, label, text, hint, click }: MessageProps) {
  if (layout.rows === 1) {
    return (
      <Frame surface={s} oneRow justify="center" click={click}>
        <Label s={s} text={label} />
        <Txt text={text} size={15} weight="700" color={s.text} />
      </Frame>
    );
  }

  return (
    <Frame surface={s} justify="space-between" click={click} height={height} designHeight={DESIGN_HEIGHT[2]}>
      <Label s={s} text={label} />
      <Txt text={text} size={15} weight="700" color={s.text} lines={3} />
      <Meta s={s} text={hint} lines={2} />
    </Frame>
  );
}
