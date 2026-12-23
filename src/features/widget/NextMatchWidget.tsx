'use no memo';

import { getNextMatchView, type NextMatchView, type WidgetEnv } from './env';
import { buildMatchContext, type Live } from './nextMatch/context';
import { renderScoreboard } from './nextMatch/scoreboard';
import { renderFollow, renderPlanned } from './nextMatch/upcoming';
import type { WidgetNextMatch } from './snapshot';
import { getWidgetLayout, type WidgetLayout } from './ui/layout';
import { appLink, Frame, Label, Meta, Title, type WidgetClick } from './ui/parts';
import { FONT, getSurface, type Surface } from './ui/theme';

// The "Next match" widget after the board "NextMatch" in the design canvas: neutral surface (light or dark like the system), planned, soon (with button), followed live (scoreboard), finished and the empty states.
// Pure function of the data (no hook, hence "use no memo"). The variants live in `./nextMatch/`.

type Props = {
  env: WidgetEnv;
  dark: boolean;
  width: number;
  height: number;
};

function MessageView({ env, s, layout, view }: { env: WidgetEnv; s: Surface; layout: WidgetLayout; view: Exclude<NextMatchView, { match: WidgetNextMatch }> }) {
  const { t, snapshot } = env;
  const text = view.kind === 'noClub' ? t('widget.noClub') : view.kind === 'none' ? t('widget.noMatch') : t('widget.notLoaded');
  // Without a club the tap leads to the search, otherwise into the app
  const click: WidgetClick = view.kind === 'noClub' ? appLink(snapshot.scheme, 'search') : 'app';

  if (layout.rows > 1 && view.kind === 'notLoaded') {
    return (
      <Frame surface={s} justify="space-between" click={click}>
        <Label s={s} text={t('widget.nextMatch')} />
        <Title s={s} text={text} lines={2} size={FONT.num5} />
        <Meta s={s} text={t('widget.notLoadedMeta')} />
      </Frame>
    );
  }

  return (
    <Frame surface={s} oneRow={layout.rows === 1} justify="center" click={click}>
      <Label s={s} text={t('widget.nextMatch')} />
      <Title s={s} text={text} lines={2} />
    </Frame>
  );
}

function MatchView(input: { env: WidgetEnv; s: Surface; layout: WidgetLayout; width: number; height: number; view: Live }) {
  const ctx = buildMatchContext(input);

  if (ctx.score !== undefined) return renderScoreboard({ ...ctx, score: ctx.score });

  return renderFollow(ctx) ?? renderPlanned(ctx);
}

export function NextMatchWidget({ env, dark, width, height }: Props) {
  const s = getSurface('surface', dark, env.accent);
  const layout = getWidgetLayout(width, height);
  const view = getNextMatchView(env);

  if (view.kind !== 'live' && view.kind !== 'scheduled') return <MessageView env={env} s={s} layout={layout} view={view} />;

  return <MatchView env={env} s={s} layout={layout} width={width} height={height} view={view} />;
}
