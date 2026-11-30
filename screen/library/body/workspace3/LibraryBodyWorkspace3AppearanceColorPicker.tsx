import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';

interface ColorPoint {
  hue: number;
  saturation: number;
  brightness: number;
}
const clamp = (value: number, max: number) => Math.max(0, Math.min(value, max));
const hexColor = /^#?[\da-f]{6}$/i;
function arrowStep(key: string) {
  switch (key) {
    case 'ArrowLeft':
      return { x: -1, y: 0 };
    case 'ArrowRight':
      return { x: 1, y: 0 };
    case 'ArrowUp':
      return { x: 0, y: -1 };
    case 'ArrowDown':
      return { x: 0, y: 1 };
    default:
      return null;
  }
}

function fromHex(hex: string, previousHue = 0): ColorPoint {
  const channel = (start: number) => parseInt(hex.slice(start, start + 2), 16) / 255;
  const r = channel(1),
    g = channel(3),
    b = channel(5);
  const brightness = Math.max(r, g, b),
    delta = brightness - Math.min(r, g, b);
  let hue = previousHue;
  if (delta > 0) {
    const sector =
      brightness === r
        ? (g - b) / delta
        : brightness === g
          ? 2 + (b - r) / delta
          : 4 + (r - g) / delta;
    hue = (sector * 60 + 360) % 360;
  }
  return { hue, saturation: brightness ? delta / brightness : 0, brightness };
}

function toHex({ hue, saturation, brightness }: ColorPoint) {
  // Each RGB channel follows the same six-sector hue ramp, offset by 120 degrees.
  const channel = (offset: number) => {
    const sector = (offset + hue / 60) % 6;
    const ramp = clamp(Math.min(sector, 4 - sector), 1);
    return Math.round(255 * brightness * (1 - saturation * ramp))
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(5)}${channel(3)}${channel(1)}`;
}

function movePanel(panel: HTMLDialogElement, left: number, top: number) {
  panel.style.left = `${clamp(left, innerWidth - panel.offsetWidth)}px`;
  panel.style.top = `${clamp(top, innerHeight - panel.offsetHeight)}px`;
}

export default function LibraryBodyWorkspace3AppearanceColorPicker({
  label,
  anchor,
  color,
  preview,
  dismiss,
}: {
  label: string;
  anchor: HTMLButtonElement;
  color: string;
  preview(rgb: string): void;
  dismiss(accept: boolean): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    title = useId();
  const grip = useRef({ x: 0, y: 0 });
  const [point, setPoint] = useState(() => fromHex(color));
  const [hex, setHex] = useState(color);
  useLayoutEffect(() => {
    const panel = dialog.current;
    if (!panel) return;
    panel.showModal();
    const swatch = anchor.getBoundingClientRect();
    const gap = parseFloat(getComputedStyle(panel).getPropertyValue('--yr-layout-gap')) || 0;
    const left =
      swatch.right + gap + panel.offsetWidth <= innerWidth
        ? swatch.right + gap
        : swatch.left - panel.offsetWidth - gap;
    movePanel(panel, left, swatch.top);
    const fit = () => movePanel(panel, panel.offsetLeft, panel.offsetTop);
    window.addEventListener('resize', fit);
    const observer = new ResizeObserver(fit);
    observer.observe(panel);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', fit);
      panel.close();
      if (anchor.isConnected) anchor.focus({ preventScroll: true });
    };
  }, [anchor]);

  const choose = (next: ColorPoint) => {
    const rgb = toHex(next);
    setPoint(next);
    setHex(rgb);
    preview(rgb);
  };
  const editHex = (value: string) => {
    setHex(value);
    if (!hexColor.test(value)) return;
    const rgb = '#' + value.replace(/^#/, '').toLowerCase();
    setPoint(fromHex(rgb, point.hue));
    preview(rgb);
  };
  const sample = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    choose({
      ...point,
      saturation: clamp((event.clientX - box.left) / box.width, 1),
      brightness: 1 - clamp((event.clientY - box.top) / box.height, 1),
    });
  };
  const sampleCaptured = (event: PointerEvent<HTMLDivElement>) => {
    if (event.isPrimary && event.currentTarget.hasPointerCapture(event.pointerId)) sample(event);
  };
  return (
    <dialog
      ref={dialog}
      className="library-color-picker"
      aria-labelledby={title}
      data-drag-region="no-drag"
      onCancel={(event) => {
        event.preventDefault();
        dismiss(false);
      }}
    >
      <header
        tabIndex={0}
        role="group"
        aria-label="Move color picker"
        title="Drag or use arrow keys to move"
        onPointerDown={(event) => {
          const panel = dialog.current;
          if (!panel || event.button !== 0 || !event.isPrimary) return;
          const box = panel.getBoundingClientRect();
          grip.current = { x: event.clientX - box.left, y: event.clientY - box.top };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (
            dialog.current &&
            event.isPrimary &&
            event.currentTarget.hasPointerCapture(event.pointerId)
          )
            movePanel(
              dialog.current,
              event.clientX - grip.current.x,
              event.clientY - grip.current.y,
            );
        }}
        onKeyDown={(event) => {
          const panel = dialog.current;
          const step = arrowStep(event.key);
          if (!panel || !step) return;
          event.preventDefault();
          movePanel(panel, panel.offsetLeft + 10 * step.x, panel.offsetTop + 10 * step.y);
        }}
      >
        <strong id={title}>Color picker · {label}</strong>
      </header>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (hexColor.test(hex)) dismiss(true);
        }}
      >
        <div
          className="color-picker-field"
          tabIndex={0}
          aria-label="Saturation and brightness"
          aria-description="Left and right adjust saturation. Up and down adjust brightness."
          role="group"
          style={{ backgroundColor: `hsl(${point.hue} 100% 50%)` }}
          onPointerDown={(event) => {
            if (event.button !== 0 || !event.isPrimary) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            sample(event);
          }}
          onPointerMove={sampleCaptured}
          onPointerUp={sampleCaptured}
          onKeyDown={(event) => {
            const step = arrowStep(event.key);
            if (!step) return;
            event.preventDefault();
            choose({
              ...point,
              saturation: clamp(point.saturation + step.x / 100, 1),
              brightness: clamp(point.brightness - step.y / 100, 1),
            });
          }}
        >
          <span
            style={{ left: `${point.saturation * 100}%`, top: `${(1 - point.brightness) * 100}%` }}
          />
        </div>
        <label>
          Hue{' '}
          <input
            type="range"
            min={0}
            max={360}
            step={1}
            value={point.hue}
            onChange={(e) => choose({ ...point, hue: e.target.valueAsNumber })}
          />
        </label>
        <div className="color-picker-value">
          <label>
            Hex{' '}
            <input
              type="text"
              spellCheck={false}
              maxLength={7}
              aria-invalid={!hexColor.test(hex)}
              value={hex}
              onChange={(e) => editHex(e.target.value)}
            />
          </label>
          <input
            type="color"
            aria-label="Open system color picker"
            title="Open system color picker"
            value={color}
            onChange={(e) => editHex(e.target.value)}
          />
        </div>
        <footer>
          <button type="button" onClick={() => dismiss(false)}>
            Cancel
          </button>
          <button type="submit" disabled={!hexColor.test(hex)}>
            Done
          </button>
        </footer>
      </form>
    </dialog>
  );
}
