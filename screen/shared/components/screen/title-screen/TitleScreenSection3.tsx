import SortableTable from '@ui/SortableTable.tsx';
import type { TitleSectionProps } from '../TitleScreen.tsx';

export const sectionId = 'section3';

export default function TitleScreenSection3({ table }: TitleSectionProps) {
  return table ? <SortableTable config={table} /> : null;
}
