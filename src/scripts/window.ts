/**
 * ralphOS window manager — loaded by BaseLayout on every page.
 * Progressive enhancement only: everything below upgrades markup that
 * already works without JS.
 *
 * Responsibilities:
 * - `.js-desktop` gate on <html> (≥1024px + fine pointer) — CSS switches
 *   floating windows from in-flow to absolute only when this is present.
 * - Auto-wires [data-draggable] elements (drag + focus/z-raise). Values:
 *   ""     → handle is the element's .win-bar (falls back to the element)
 *   "self" → whole element is the handle (sticky note)
 *   other  → CSS selector for the handle inside the element
 *   Constraint box = closest [data-desktop] ancestor, if any.
 * - Wires .win-btn--min (collapse) and .win-btn--max (desktop maximize/snap).
 *   Section close buttons belong to the home desktop manager.
 * - Start menu (<details class="startmenu">): Esc + outside-click close.
 * - Taskbar active state: listens for `os:section-viewed` CustomEvent
 *   (detail: { id }) or call setActiveTaskbarApp(id) directly.
 * - showToast(message) — pixel toast at --z-toast.
 * - Restores persisted CRT mode (sudo easter egg, toggled on home) so it
 *   survives navigation to every page.
 */

import { makeDraggable, raiseWindow, canDrag, type DraggableController } from './draggable';
import { makeSnappable, wireMaximize } from './snap';
import { DESKTOP_GATE } from './media';

export { makeDraggable, raiseWindow, canDrag };
export { DESKTOP_GATE } from './media';

let toastEl: HTMLElement | null = null;
let toastTimer: number | undefined;

const draggables = new Map<HTMLElement, DraggableController>();

export function showToast(message: string, duration = 2200): void {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.className = 'os-toast';
    toastEl.setAttribute('role', 'status');
    document.body.appendChild(toastEl);
  }
  toastEl.textContent = message;
  // restart the transition even for back-to-back toasts
  toastEl.classList.remove('is-visible');
  void toastEl.offsetWidth;
  toastEl.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl?.classList.remove('is-visible'), duration);
}

export function setActiveTaskbarApp(id: string | null): void {
  document.querySelectorAll<HTMLElement>('.taskbar-app').forEach((app) => {
    app.classList.toggle('is-active', app.getAttribute('data-target') === id);
  });
}

export function getDraggableController(el: HTMLElement): DraggableController | undefined {
  return draggables.get(el);
}

/* ── CRT easter egg (class + persistence; toggle UX lives in home.ts) ── */

export const CRT_STORAGE_KEY = 'ralphos-crt';

export function applyCrt(on: boolean): void {
  document.documentElement.classList.toggle('crt', on);
}

function initCrt(): void {
  try {
    if (localStorage.getItem(CRT_STORAGE_KEY) === '1') applyCrt(true);
  } catch {
    /* storage unavailable — CRT stays session-only */
  }
}

function initDesktopGate(): void {
  const query = window.matchMedia(DESKTOP_GATE);
  const apply = () =>
    document.documentElement.classList.toggle('js-desktop', query.matches && window.self === window.top);
  apply();
  query.addEventListener('change', apply);
}

function initDraggables(): void {
  document.querySelectorAll<HTMLElement>('[data-draggable]').forEach((el) => {
    const value = el.getAttribute('data-draggable') ?? '';
    let handle: HTMLElement = el;
    if (value === '' || value === 'win-bar') {
      handle = el.querySelector<HTMLElement>('.win-bar') ?? el;
    } else if (value !== 'self') {
      handle = el.querySelector<HTMLElement>(value) ?? el;
    }
    const constraint = el.closest<HTMLElement>('[data-desktop]');
    // Snapping is opt-in: a window earns it by declaring `maximizable`, which
    // is what puts a .win-btn--max in its chrome. Keeps the browser pane,
    // sticky note and trash dialog draggable but un-snappable.
    const hooks = el.querySelector('.win-btn--max')
      ? makeSnappable(el, constraint)
      : {};
    const controller = makeDraggable(el, handle, constraint, hooks);
    if (controller) draggables.set(el, controller);
  });
}

function initWindowControls(): void {
  document.querySelectorAll<HTMLElement>('.win').forEach((win) => {
    wireMaximize(win, win.closest<HTMLElement>('[data-desktop]'));
  });

  document.querySelectorAll<HTMLButtonElement>('.win-btn--min').forEach((btn) => {
    btn.hidden = false;
    btn.addEventListener('click', () => {
      const win = btn.closest('.win');
      if (!win) return;
      const collapsed = win.classList.toggle('is-collapsed');
      btn.setAttribute('aria-expanded', String(!collapsed));
    });
  });

}

function initStartMenus(): void {
  const menus = Array.from(
    document.querySelectorAll<HTMLDetailsElement>('details.startmenu')
  );
  if (!menus.length) return;

  document.addEventListener('click', (event) => {
    menus.forEach((menu) => {
      if (menu.open && event.target instanceof Node && !menu.contains(event.target)) {
        menu.open = false;
      }
    });
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    menus.forEach((menu) => {
      if (menu.open) {
        menu.open = false;
        menu.querySelector<HTMLElement>('summary')?.focus();
      }
    });
  });
}

function initTaskbarSync(): void {
  document.addEventListener('os:section-viewed', (event) => {
    const id = (event as CustomEvent<{ id?: string }>).detail?.id;
    if (id) setActiveTaskbarApp(id);
  });
}

function init(): void {
  const main = document.querySelector('main');
  if (main && !main.id) main.id = 'main-content';
  initCrt();
  initDesktopGate();
  initDraggables();
  initWindowControls();
  initStartMenus();
  initTaskbarSync();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
