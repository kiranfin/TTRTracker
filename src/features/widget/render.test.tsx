import { COMBO_WIDGET, FAVORITES_WIDGET, GOAL_WIDGET, NEXT_MATCH_WIDGET, SEASON_WIDGET, SHORTCUTS_WIDGET, TABLE_WIDGET, TTR_WIDGET } from './names';
import { buildSampleEnv, getStatesFor, PREVIEW_SIZES } from './preview/samples';
import { renderWidget } from './render';

// The widget parts are plain function components. Calling them down to the library primitives draws the whole
// tree without a native host, so a broken variant throws here.
const LIBRARY_PRIMITIVES = new Set(['FlexWidget', 'TextWidget', 'ImageWidget', 'SvgWidget', 'OverlapWidget', 'ListWidget', 'IconWidget']);

function expand(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(expand);

  if (node && typeof node === 'object' && 'type' in node && 'props' in node) {
    const element = node as { type: unknown; props: Record<string, unknown> };

    if (typeof element.type === 'function' && !LIBRARY_PRIMITIVES.has(element.type.name)) {
      return expand((element.type as (props: unknown) => unknown)(element.props));
    }

    return { type: typeof element.type === 'string' ? element.type : (element.type as { name?: string }).name, props: expand({ ...element.props }) };
  }

  if (node && typeof node === 'object') {
    return Object.fromEntries(Object.entries(node).map(([key, value]) => [key, expand(value)]));
  }

  return node;
}

function draw(widget: string, state: string, size: (typeof PREVIEW_SIZES)[number]) {
  const env = buildSampleEnv(widget, state as never, { accent: '#2563eb', language: 'en' });
  const { light, dark } = renderWidget(widget, env, { width: size.width, height: size.height }) as { light: unknown; dark: unknown };

  return { light: JSON.stringify(expand(light)), dark: JSON.stringify(expand(dark)) };
}

describe('widget rendering', () => {
  const widgets = [TTR_WIDGET, NEXT_MATCH_WIDGET, COMBO_WIDGET, SEASON_WIDGET, GOAL_WIDGET, FAVORITES_WIDGET, TABLE_WIDGET, SHORTCUTS_WIDGET];

  it.each(widgets)('%s draws every state at every size in both modes', (widget) => {
    for (const state of getStatesFor(widget)) {
      for (const size of PREVIEW_SIZES) {
        const { light, dark } = draw(widget, state, size);

        expect(light.length).toBeGreaterThan(100);
        expect(dark.length).toBeGreaterThan(100);
      }
    }
  });

  it('shows the live score on the followed next match and on the combo widget', () => {
    expect(draw(NEXT_MATCH_WIDGET, 'live', PREVIEW_SIZES[4]).light).toContain('5:3');
    expect(draw(COMBO_WIDGET, 'live', PREVIEW_SIZES[4]).light).toContain('5:3');
  });

  it('shows the final score of a finished match', () => {
    expect(draw(NEXT_MATCH_WIDGET, 'finished', PREVIEW_SIZES[4]).light).toContain('9:7');
  });
});
