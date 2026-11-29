import { Fragment } from 'react';
import Box from '@mui/material/Box';
import { configuredSx } from '@logic/Appearance.ts';
import type { TitleSectionProps } from '../TitleScreen.tsx';

export const sectionId = 'section2';

export default function TitleScreenSection2({
  section,
  displayName,
  headingPart,
  renderButton,
}: TitleSectionProps) {
  const details = section.details;
  if (!details || !headingPart || !renderButton) return null;
  return (
    <div
      className="fill"
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
        gridTemplateRows: 'minmax(max-content, 1.25fr) repeat(2, minmax(max-content, 1fr))',
        overflow: 'auto',
        gap: details.gapPx,
      }}
    >
      <Box
        component="h2"
        sx={{
          ...configuredSx(headingPart),
          gridColumn: '1 / -1',
          margin: 0,
          minWidth: 0,
          minHeight: 0,
        }}
      >
        {displayName}
      </Box>
      {details.buttons.map((button, slot) =>
        button && typeof button === 'object' ? (
          <Fragment key={button.id}>{renderButton(button.label, button.id)}</Fragment>
        ) : (
          <Fragment key={slot}>{renderButton(button)}</Fragment>
        ),
      )}
    </div>
  );
}
