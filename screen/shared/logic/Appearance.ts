import { mergeVisual } from './VisualConfig.ts';
import type { Bounds, Visual, VisualPatch, VisualState } from './VisualConfig.ts';
import type { SystemStyleObject, Theme } from '@mui/system';

const length = (value: number | undefined, unit: 'px' | 'cqw' | 'cqh') =>
  value === undefined ? undefined : `${value}${unit}`;

// Interaction rules emit only their declared properties so the component keeps its layout.
function declarations({
  colors,
  geometry,
  typography,
  content,
}: VisualPatch): SystemStyleObject<Theme> {
  return {
    backgroundColor: colors?.background,
    color: colors?.foreground,
    borderColor: colors?.border,
    borderWidth: length(geometry?.borderWidth, 'px'),
    borderStyle: geometry?.borderStyle,
    borderRadius: length(geometry?.radius, 'px'),
    outlineColor: colors?.outline,
    outlineWidth: length(geometry?.outlineWidth, 'px'),
    outlineStyle: geometry?.outlineStyle,
    outlineOffset: length(geometry?.outlineOffset, 'px'),
    paddingInline: length(geometry?.paddingX, 'cqw'),
    paddingBlock: length(geometry?.paddingY, 'cqh'),
    fontFamily: typography?.family,
    fontWeight: typography?.weight,
    fontSize: length(geometry?.fontSize, 'px'),
    lineHeight: geometry?.lineHeight,
    letterSpacing: length(geometry?.letterSpacing, 'px'),
    opacity: geometry?.opacity,
    boxShadow: geometry?.shadow,
    transition:
      geometry?.transitionMs === undefined
        ? undefined
        : `background-color ${geometry.transitionMs}ms, color ${geometry.transitionMs}ms`,
    alignItems: content?.verticalAlign,
    justifyContent: content?.horizontalAlign,
    textAlign: content?.textAlign,
    whiteSpace: content?.whiteSpace,
    overflow: content?.overflow,
  };
}

export function appearance(visual: Visual): SystemStyleObject<Theme> {
  return { display: 'flex', ...declarations(visual) };
}

export function configuredSx(
  node: { visual: Visual },
  state?: VisualState,
): SystemStyleObject<Theme> {
  const patch = state ? node.visual.states?.[state] : undefined;
  const visual = patch ? mergeVisual(node.visual, patch) : node.visual;
  const states: Record<string, SystemStyleObject<Theme>> = {};
  const selectors: [VisualState, string][] = [
    ['hover', '&:hover'],
    ['active', '&:active'],
    ['focusVisible', '&:focus-visible, &.Mui-focusVisible'],
    ['disabled', '&.Mui-disabled'],
  ];
  for (const [name, selector] of selectors) {
    const patch = visual.states?.[name];
    if (patch) states[selector] = declarations(patch);
  }
  return { ...appearance(visual), ...states };
}

export function boundsStyle(bounds: Bounds) {
  return {
    left: `${bounds.x}%`,
    top: `${bounds.y}%`,
    width: `${bounds.width}%`,
    height: `${bounds.height}%`,
  };
}
