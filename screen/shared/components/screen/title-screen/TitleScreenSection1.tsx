import Thumbnail from '@ui/Thumbnail.tsx';
import type { TitleSectionProps } from '../TitleScreen.tsx';

export const sectionId = 'section1';

export default function TitleScreenSection1({ insetPercent, thumbnail }: TitleSectionProps) {
  if (!thumbnail) return null;
  return (
    <div
      style={{
        position: 'absolute',
        inset: `${insetPercent}%`,
        containerType: 'size',
        display: 'grid',
        placeItems: 'center',
      }}
    >
      <Thumbnail part={thumbnail} fit="contain" />
    </div>
  );
}
