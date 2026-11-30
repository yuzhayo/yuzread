import Box from '@mui/material/Box';
import { configuredSx } from '@logic/Appearance.ts';
import type { LibraryBodyWorkspace1RegionDefinition } from '../LibraryBodyContract.ts';
import LibraryGroupPicker from '../../shared/components/LibraryGroupPicker.tsx';
import LibraryButton from '../../shared/components/LibraryButton.tsx';
import { displayTitleName } from '@ui/screen/TitleScreen.tsx';
import { oneOf } from '@logic/VisualConfig.ts';

const sortChoices = ['newest', 'oldest', 'ascending', 'descending'] as const;
const action: LibraryBodyWorkspace1RegionDefinition = {
  region: 'action',
  render: ({ config, browse }) => {
    const { parts, browseLabels: labels, actionRow: row } = config;
    return (
      <Box
        data-workspace-region="action"
        sx={{
          ...configuredSx(config.parts.action),
          width: `${config.parts.action.size.width}%`,
          height: `calc(${config.parts.action.size.height}% + ${row.gapPx}px)`,
          flexShrink: 0,
          overflowX: 'auto',
          scrollbarWidth: 'thin',
          display: 'grid',
          gridTemplateColumns: `minmax(0,${row.titleWeight}fr) repeat(3,minmax(max-content,1fr))`,
          gap: `${row.gapPx}px`,
          // The first grid row supplies the gap below the toolbar.
          padding: `${row.gapPx}px ${row.gapPx}px 0`,
          alignItems: 'stretch',
          '& > :not(dialog)': { minWidth: 0 },
          '& > button, & > label': { minWidth: `${row.minControlWidthPx}px`, paddingInline: '4px' },
        }}
      >
        <Box
          component="output"
          aria-label={labels.selectedTitle}
          sx={{
            ...configuredSx(parts.titleHeading),
            display: 'grid',
            gridTemplateColumns: 'minmax(0,1fr)',
            alignContent: 'center',
            justifyContent: 'stretch',
            overflow: 'hidden',
            textAlign: 'center',
          }}
        >
          <span
            title={
              browse.selected ? displayTitleName(browse.selected, browse.placeholder) : undefined
            }
            style={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              padding: '0 6px',
            }}
          >
            {browse.selected ? displayTitleName(browse.selected, browse.placeholder) : ''}
          </span>
        </Box>
        <LibraryGroupPicker
          gapPx={row.gapPx}
          label={labels.filter}
          groups={browse.groups}
          choice={{
            mode: 'filter',
            current: browse.filter,
            choose: browse.setFilter,
            all: labels.all,
          }}
          part={parts.titleButton}
          empty={labels.empty}
          closeLabel={labels.close}
        />
        <LibraryButton
          label={browse.scanning ? 'Scanning…' : labels.scan}
          part={parts.titleButton}
          disabled={!browse.canScan || browse.scanning}
          onClick={browse.scan}
        />
        <Box
          component="label"
          sx={{
            ...configuredSx(parts.titleButton),
            position: 'relative',
            gap: '3px',
            '&:focus-within': { outline: '2px solid currentColor', outlineOffset: '-2px' },
            '& select, & select::picker(select)': { appearance: 'base-select' },
            '& select::picker(select)': {
              background: 'var(--yr-sortOption-fill)',
              color: 'var(--yr-sortOption-text)',
              font: 'inherit',
              fontSize: 'var(--yr-sortOption-size)',
              padding: '3px',
            },
            '& option': { minHeight: '1.6em', paddingInline: '8px' },
          }}
        >
          <span data-sort-mode>
            {labels.sort}: {labels[browse.sort]} ▾
          </span>
          <select
            aria-label={labels.sort}
            title={labels[browse.sort]}
            value={browse.sort}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              opacity: 0,
              cursor: 'pointer',
            }}
            onChange={(e) => {
              if (oneOf(e.target.value, sortChoices)) browse.setSort(e.target.value);
            }}
          >
            {sortChoices.map((key) => (
              <option key={key} value={key}>
                {labels[key]}
              </option>
            ))}
          </select>
        </Box>
      </Box>
    );
  },
};
export const workspaceRegion = action;
