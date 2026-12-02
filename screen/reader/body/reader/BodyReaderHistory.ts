import type { Chapter, HistoryReading, ReadingPosition, Result } from '../../../../ShellHost.js';

type VisibleChapter = Chapter & { slots: HTMLElement[]; root: HTMLElement };
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
function viewportBounds(view: HTMLElement) {
  const box = view.getBoundingClientRect();
  return {
    left: box.left + view.clientLeft,
    top: box.top + view.clientTop,
    width: view.clientWidth,
    height: view.clientHeight,
  };
}

// Bookmark a point on the actual page AND its location in the reading window. Both are
// needed: aligning the right page to the top loses the panel at the foot of a tall image.
export function captureReadingPosition(
  chapter: VisibleChapter,
  view: HTMLElement,
  zoom: number,
): ReadingPosition | null {
  if (!chapter.root.isConnected || !view.clientWidth || !view.clientHeight || !chapter.slots.length)
    return null;
  const bounds = viewportBounds(view),
    bottom = bounds.top + bounds.height,
    right = bounds.left + bounds.width;
  const chapterBox = chapter.root.getBoundingClientRect();
  if (chapterBox.bottom <= bounds.top || chapterBox.top >= bottom) return null;
  const last = chapter.slots.at(-1)?.getBoundingClientRect();
  const atBottom = last && last.bottom > bounds.top && last.bottom <= bottom + 1;
  const targetY = atBottom ? last.bottom : bounds.top + bounds.height / 2;
  let low = 0,
    high = chapter.slots.length - 1;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    const slot = chapter.slots[mid];
    if (!slot) return null;
    if (slot.getBoundingClientRect().bottom < targetY) low = mid + 1;
    else high = mid;
  }
  const page = chapter.pages[low],
    box = chapter.slots[low]?.getBoundingClientRect();
  if (
    !box ||
    !page ||
    box.height <= 0 ||
    box.width <= 0 ||
    box.bottom < bounds.top ||
    box.top > bottom
  )
    return null;
  const x = clamp(bounds.left + bounds.width / 2, box.left, box.right),
    y = clamp(targetY, box.top, box.bottom);
  return {
    sourceRevision: chapter.sourceRevision,
    pageId: page.id,
    zoom,
    pageX: (x - box.left) / box.width,
    pageY: (y - box.top) / box.height,
    viewX: (clamp(x, bounds.left, right) - bounds.left) / bounds.width,
    viewY: (clamp(y, bounds.top, bottom) - bounds.top) / bounds.height,
  };
}
export function restoreReadingPosition(
  view: HTMLElement,
  slot: HTMLElement,
  position: ReadingPosition,
) {
  const page = slot.getBoundingClientRect(),
    bounds = viewportBounds(view);
  view.scrollLeft +=
    page.left + page.width * position.pageX - (bounds.left + bounds.width * position.viewX);
  view.scrollTop +=
    page.top + page.height * position.pageY - (bounds.top + bounds.height * position.viewY);
}

// A scroll schedules at most one outstanding timer; the geometry is sampled when it fires,
// not for every wheel tick. Replacement and window close flush the final point immediately.
export function createReadingCheckpoint(
  save: (value: HistoryReading) => Promise<Result>,
  report: (message: string | null) => void,
) {
  interface Checkpoint {
    token: string;
    capture(): ReadingPosition | null;
    saved: string;
    latest?: ReadingPosition;
    pending?: Promise<Result>;
  }
  let active: Checkpoint | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function drain(session: Checkpoint): Promise<Result> {
    let result: Result = { ok: true };
    try {
      while (session.latest) {
        const position = session.latest;
        delete session.latest;
        const key = JSON.stringify(position);
        if (key === session.saved) continue;
        result = await save({ token: session.token, position }).catch(() => ({
          ok: false as const,
          error: 'Could not save the reading position.',
        }));
        if (result.ok) session.saved = key;
        if (active === session) report(result.ok ? null : result.error);
      }
      return result;
    } finally {
      delete session.pending;
    }
  }
  async function flush(): Promise<Result> {
    clearTimeout(timer);
    timer = undefined;
    const session = active;
    if (!session) return { ok: true };
    const position = session.capture();
    if (position) {
      session.latest = position;
      session.pending ??= Promise.resolve().then(() => drain(session));
    }
    return session.pending ?? { ok: true };
  }
  return {
    track(token: string, capture: () => ReadingPosition | null) {
      active = { token, capture, saved: '' };
      void flush();
    },
    schedule() {
      if (active && timer === undefined) timer = setTimeout(() => void flush(), 1500);
    },
    flush,
    detach() {
      const pending = flush();
      active = null;
      return pending;
    },
  };
}
