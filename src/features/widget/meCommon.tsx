'use no memo';

import type { WidgetEnv } from './env';
import type { WidgetSnapshot } from './snapshot';
import { DESIGN_HEIGHT, type WidgetLayout } from './ui/layout';
import { appLink, Frame, Label, Meta, Txt, type WidgetClick } from './ui/parts';
import type { Surface } from './ui/theme';

// What combo, season balance and TTR goal have in common: all sit on the accent surface, show data about the
// user and lead to the own profile with a tap.

/** Tap on the surface: the own profile, without a player the search. */
export function getProfileClick(snapshot: WidgetSnapshot): WidgetClick {
  return snapshot.nuid ? appLink(snapshot.scheme, `player/${encodeURIComponent(snapshot.nuid)}`) : appLink(snapshot.scheme, 'search');
}

export function getSettingsClick(snapshot: WidgetSnapshot): WidgetClick {
  return appLink(snapshot.scheme, 'settings');
}

/** If the player or the value is missing, the message is the same for all three widgets: like the TTR widget. */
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

/** Message instead of values (no player, no value, no goal, no matches). */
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
