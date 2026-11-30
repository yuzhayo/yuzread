import { useId, useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';

function place(screen: HTMLDialogElement, x: number, y: number) {
  screen.style.left = `${Math.max(0, Math.min(x, innerWidth - screen.offsetWidth))}px`;
  screen.style.top = `${Math.max(0, Math.min(y, innerHeight - screen.offsetHeight))}px`;
}

// This screen positions its content; the browser's color input owns the entire palette.
export default function LibraryBodyWorkspace3AppearancePickerScreen({
  anchor,
  label,
  openPicker,
  dismiss,
  children,
}: {
  anchor: HTMLButtonElement;
  label: string;
  openPicker(): void;
  dismiss(accept: boolean): void;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDialogElement>(null),
    title = useId();
  const grip = useRef({ x: 0, y: 0 });
  useLayoutEffect(() => {
    const screen = panel.current;
    if (!screen) return;
    screen.showModal();
    const swatch = anchor.getBoundingClientRect();
    const gap = parseFloat(getComputedStyle(screen).getPropertyValue('--yr-layout-gap')) || 0;
    const right = swatch.right + gap;
    place(
      screen,
      right + screen.offsetWidth <= innerWidth ? right : swatch.left - gap - screen.offsetWidth,
      swatch.top,
    );
    const fit = () => place(screen, screen.offsetLeft, screen.offsetTop);
    const observer = new ResizeObserver(fit);
    observer.observe(screen);
    window.addEventListener('resize', fit);
    openPicker();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', fit);
      screen.close();
      if (anchor.isConnected) anchor.focus({ preventScroll: true });
    };
  }, [anchor, openPicker]);

  return (
    <dialog
      ref={panel}
      className="library-color-picker"
      aria-labelledby={title}
      data-drag-region="no-drag"
      onCancel={(event) => {
        event.preventDefault();
        dismiss(false);
      }}
    >
      <button
        type="button"
        className="color-picker-grip"
        aria-label="Move color picker"
        title="Drag to move, or use arrow keys and press Enter"
        onClick={openPicker}
        onPointerDown={(event) => {
          if (!panel.current || event.button !== 0 || !event.isPrimary) return;
          const box = panel.current.getBoundingClientRect();
          grip.current = { x: event.clientX - box.left, y: event.clientY - box.top };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (
            panel.current &&
            event.isPrimary &&
            event.currentTarget.hasPointerCapture(event.pointerId)
          )
            place(panel.current, event.clientX - grip.current.x, event.clientY - grip.current.y);
        }}
        onKeyDown={(event) => {
          const screen = panel.current;
          if (!screen) return;
          let x = screen.offsetLeft,
            y = screen.offsetTop;
          switch (event.key) {
            case 'ArrowLeft':
              x -= 10;
              break;
            case 'ArrowRight':
              x += 10;
              break;
            case 'ArrowUp':
              y -= 10;
              break;
            case 'ArrowDown':
              y += 10;
              break;
            default:
              return;
          }
          event.preventDefault();
          place(screen, x, y);
        }}
      >
        <strong id={title}>Color picker · {label}</strong>
      </button>
      <div className="color-picker-actions">
        <button type="button" onClick={() => dismiss(false)}>
          Cancel
        </button>
        <button type="button" onClick={() => dismiss(true)}>
          Done
        </button>
        {children}
      </div>
    </dialog>
  );
}
