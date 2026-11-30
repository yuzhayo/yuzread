import Thumbnail from '@ui/Thumbnail.tsx';
import type { TitleSectionProps } from '../TitleScreen.tsx';

export const sectionId = 'section1';

export default function TitleScreenSection1({
  section,
  thumbnail,
  onClose,
  image,
}: TitleSectionProps) {
  if (!thumbnail) return null;
  return (
    <div
      style={{
        position: 'absolute',
        inset: `${section.insetPercent ?? 0}%`,
        containerType: 'size',
        display: 'grid',
        placeItems: 'center',
      }}
    >
      <div style={{ position: 'relative' }}>
        <Thumbnail part={thumbnail} fit="contain" image={image} imageFit="cover" />
        {section.backLabel && onClose && (
          <button
            type="button"
            aria-label={section.backLabel}
            onClick={onClose}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '50%',
              border: 0,
              margin: 0,
              padding: 0,
              background: 'transparent',
              cursor: 'pointer',
              outlineOffset: -2,
            }}
          />
        )}
      </div>
    </div>
  );
}
