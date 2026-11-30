import { useEffect, useId, useState } from 'react';
import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import { configuredSx } from '@logic/Appearance.ts';
import type { ResolvedPart } from '@logic/ConfigValidation.ts';
import { isId, isObject } from '@logic/VisualConfig.ts';

// CONFIG AND CONTRACT — shared collapsible chrome; each feature supplies its own body.
export interface SettingScreenSectionCardConfig {
  id: string;
  label: string;
  expanded: boolean;
}
export interface SettingScreenSectionCardParts {
  card: ResolvedPart;
  header: ResolvedPart;
  body: ResolvedPart;
}
export function isSettingScreenSectionCardConfig(
  value: unknown,
): value is SettingScreenSectionCardConfig {
  return (
    isObject(value) &&
    isId(value.id) &&
    typeof value.label === 'string' &&
    !!value.label.trim() &&
    typeof value.expanded === 'boolean'
  );
}

// UI AND LOCAL EVENTS — collapse hides the mounted body without discarding feature state.
// Lazy bodies mount on first expansion and stay mounted so staged edits survive collapse.
export default function SettingScreenSectionCard({
  config,
  parts,
  insetPx,
  children,
}: {
  config: SettingScreenSectionCardConfig;
  parts: SettingScreenSectionCardParts;
  insetPx?: number;
  children?: ReactNode | (() => ReactNode);
}) {
  const bodyId = useId();
  const [expanded, setExpanded] = useState(config.expanded),
    [opened, setOpened] = useState(config.expanded);
  useEffect(() => {
    setExpanded(config.expanded);
    if (config.expanded) setOpened(true);
  }, [config.id, config.expanded]);
  useEffect(() => {
    if (expanded) setOpened(true);
  }, [expanded]);
  return (
    <Box
      data-setting-section={config.id}
      sx={{
        ...configuredSx(parts.card),
        flexDirection: 'column',
        alignItems: 'stretch',
        justifyContent: 'flex-start',
        width: '100%',
        flexShrink: 0,
      }}
    >
      <Box
        component="button"
        type="button"
        data-setting-section-header
        aria-expanded={expanded}
        aria-controls={bodyId}
        onClick={() => setExpanded((value) => !value)}
        sx={{
          ...configuredSx(parts.header),
          ...(insetPx !== undefined && { padding: `${insetPx}px` }),
          width: '100%',
          flexShrink: 0,
          font: 'inherit',
          cursor: 'pointer',
          textAlign: 'inherit',
          justifyContent: 'space-between',
        }}
      >
        <Box
          component="span"
          sx={{ minWidth: 0, flex: '1 1 auto', textAlign: parts.header.visual.content.textAlign }}
        >
          {config.label}
        </Box>
      </Box>
      <Box
        id={bodyId}
        data-setting-section-body
        hidden={!expanded}
        sx={{
          ...configuredSx(parts.body),
          ...(insetPx !== undefined && { padding: `${insetPx}px` }),
          display: expanded ? 'flex' : 'none',
          width: '100%',
          flex: '0 1 auto',
          minHeight: 0,
        }}
      >
        {typeof children === 'function' ? (opened || expanded) && children() : children}
      </Box>
    </Box>
  );
}
