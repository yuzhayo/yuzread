import SortableTable from '@ui/SortableTable.tsx';
import type { TitleSectionProps } from '../TitleScreen.tsx';

export const sectionId = 'section3';

export default function TitleScreenSection3({
  section,
  tableActions,
  tableStatus,
}: TitleSectionProps) {
  if (!section.table) return null;
  return (
    <div className="fill" style={{ display: 'grid', gridTemplateRows: 'auto minmax(0,1fr)' }}>
      <span role="status">{tableStatus}</span>
      <SortableTable config={section.table} actions={tableActions} />
    </div>
  );
}
