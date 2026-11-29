import SortableTable from '@ui/SortableTable.tsx';
import type { TitleSectionProps } from '../TitleScreen.tsx';

export const sectionId = 'section3';

export default function TitleScreenSection3({
  section,
  tableRows,
  tableStatus,
}: TitleSectionProps) {
  if (!section.table) return null;
  const table = (
    <SortableTable config={tableRows ? { ...section.table, rows: tableRows } : section.table} />
  );
  return tableStatus ? (
    <div className="fill" style={{ display: 'grid', gridTemplateRows: 'auto minmax(0,1fr)' }}>
      <span role="status">{tableStatus}</span>
      {table}
    </div>
  ) : (
    table
  );
}
