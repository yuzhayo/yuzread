import SortableTable from '@ui/SortableTable.tsx';
import type { TitleSectionProps } from '../TitleScreen.tsx';

export const sectionId = 'section3';

export default function TitleScreenSection3({ section }: TitleSectionProps) {
  return section.table ? <SortableTable config={section.table} /> : null;
}
