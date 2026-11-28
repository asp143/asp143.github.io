import {
  showToast,
  setActiveTaskbarApp,
  getDraggableController,
  makeDraggable,
  raiseWindow,
  applyCrt,
  CRT_STORAGE_KEY,
  DESKTOP_GATE
} from './window';
import { makeSnappable, restore as restoreSnap, syncMaxButton } from './snap';
import { bindOutboundLinkTracking } from './outbound';
import { capturePostHog, type PostHogClient } from './analytics';

const homeDocumentTitle = document.title;
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const isMotionDisabled = () =>
  reducedMotionQuery.matches || document.documentElement.classList.contains('motion-off');
let keyboardShortcutsEnabled = true;

function revealStaticContent() {
  document.querySelectorAll<HTMLElement>('.hero-name-letter, .motion-fade, .motion-stagger').forEach((el) => {
    el.style.opacity = '1';
    el.style.transform = 'none';
  });
}

function setStatValuesFinal() {
  document.querySelectorAll<HTMLElement>('.about-stat-number[data-count]').forEach((el) => {
    el.textContent = `${el.dataset.count ?? '0'}+`;
  });
}

function wireStartMenuSettings() {
  const readSetting = (key: string) => {
    try {
      return localStorage.getItem(key) !== '0';
    } catch {
      return true;
    }
  };
  const storeSetting = (key: string, enabled: boolean) => {
    try {
      localStorage.setItem(key, enabled ? '1' : '0');
    } catch {
      /* storage unavailable — session-only toggle */
    }
  };

  keyboardShortcutsEnabled = readSetting('ralphos:shortcuts');
  const motionEnabled = readSetting('ralphos:motion');
  document.documentElement.classList.toggle('motion-off', !motionEnabled);

  const sync = () => {
    document.querySelectorAll<HTMLButtonElement>('[data-setting-toggle="shortcuts"]').forEach((button) => {
      button.ariaPressed = String(keyboardShortcutsEnabled);
      button.textContent = `keyboard shortcuts: ${keyboardShortcutsEnabled ? 'on' : 'off'}`;
    });
    document.querySelectorAll<HTMLButtonElement>('[data-setting-toggle="motion"]').forEach((button) => {
      const enabled = !document.documentElement.classList.contains('motion-off');
      button.ariaPressed = String(enabled);
      button.textContent = `motion: ${enabled ? 'on' : 'off'}`;
    });
    document.querySelectorAll<HTMLElement>('[data-shortcuts-hint]').forEach((hint) => {
      hint.hidden = hint.dataset.shortcutsHint !== (keyboardShortcutsEnabled ? 'on' : 'off');
    });
  };
  const finishOwnedMotion = () => {
    document.querySelector<HTMLElement>('main.portfolio-page')
      ?.getAnimations({ subtree: true })
      .forEach((animation) => animation.cancel());
    revealStaticContent();
    setStatValuesFinal();
  };

  reducedMotionQuery.addEventListener('change', (event) => {
    if (event.matches) finishOwnedMotion();
    document.dispatchEvent(new CustomEvent('home:motion-change'));
  });


  document.querySelectorAll<HTMLButtonElement>('[data-setting-toggle]').forEach((button) => {
    button.addEventListener('click', () => {
      if (button.dataset.settingToggle === 'shortcuts') {
        keyboardShortcutsEnabled = !keyboardShortcutsEnabled;
        storeSetting('ralphos:shortcuts', keyboardShortcutsEnabled);
        document.dispatchEvent(new CustomEvent('home:shortcuts-change'));
        if (!keyboardShortcutsEnabled) {
          document.getElementById('kbd-toast')?.classList.remove('kbd-toast--visible');
        }
      } else if (button.dataset.settingToggle === 'motion') {
        const enabled = document.documentElement.classList.contains('motion-off');
        document.documentElement.classList.toggle('motion-off', !enabled);
        storeSetting('ralphos:motion', enabled);
        if (!enabled) finishOwnedMotion();
        document.dispatchEvent(new CustomEvent('home:motion-change'));
      }
      sync();
    });
  });
  sync();
}

/* ---------- Pause idle CSS motion in background tabs ---------- */
function wireAnimationVisibility() {
  const apply = () => {
    document.documentElement.classList.toggle('is-document-hidden', document.hidden);
  };
  apply();
  document.addEventListener('visibilitychange', apply);
}

/* ---------- Stat counter ---------- */
function runStatCounter() {
  if (isMotionDisabled()) {
    setStatValuesFinal();
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      observer.unobserve(entry.target);

      if (isMotionDisabled()) {
        setStatValuesFinal();
        return;
      }
      entry.target.querySelectorAll<HTMLElement>('.about-stat-number[data-count]').forEach((el) => {
        const target = Number.parseInt(el.dataset.count ?? '0', 10);
        const duration = 1000;
        const start = performance.now();
        el.textContent = '0+';
        const step = (now: number) => {
          if (isMotionDisabled()) {
            el.textContent = `${target}+`;
            return;
          }
          const p = Math.min((now - start) / duration, 1);
          const eased = 1 - Math.pow(1 - p, 3);
          el.textContent = `${Math.round(eased * target)}+`;
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    });
  }, { threshold: 0.25 });

  const about = document.getElementById('about');
  if (about) observer.observe(about);
}

/* ---------- Section entrance stagger (subtle) ---------- */
function runEntranceAnimations() {
  if (isMotionDisabled()) {
    revealStaticContent();
    return;
  }

  // Hero letters cascade (snappy, ≤420ms total)
  document.querySelectorAll<HTMLElement>('.hero-name-letter').forEach((el, i) => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(28%)';
    const anim = el.animate(
      [
        { opacity: 0, transform: 'translateY(28%)' },
        { opacity: 1, transform: 'translateY(0)' }
      ],
      { duration: 240, delay: i * 18, fill: 'forwards', easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
    );
    anim.addEventListener('finish', () => {
      anim.cancel();
      el.style.opacity = '';
      el.style.transform = '';
    });
  });

  // Section stagger/fade on scroll-in (total spread capped at ≤140ms)
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      if (isMotionDisabled()) {
        revealStaticContent();
        return;
      }
      observer.unobserve(entry.target);

      const targets = entry.target.querySelectorAll<HTMLElement>('.motion-fade, .motion-stagger');
      const step = targets.length > 1 ? Math.min(24, Math.floor(140 / (targets.length - 1))) : 0;
      targets.forEach((el, i) => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(6px)';
        const anim = el.animate(
          [
            { opacity: 0, transform: 'translateY(6px)' },
            { opacity: 1, transform: 'translateY(0)' }
          ],
          { duration: 240, delay: i * step, fill: 'forwards', easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
        );
        anim.addEventListener('finish', () => {
          anim.cancel();
          el.style.opacity = '';
          el.style.transform = '';
        });
      });
    });
  }, { threshold: 0.08 });

  document.querySelectorAll('.home-sections .win--section').forEach((s) => observer.observe(s));
}

/* ---------- Signature: vim-style keyboard nav ---------- */
type SectionKey = 'h' | 'a' | 'p' | 's' | 'w' | 'c';
const SECTION_MAP: Record<SectionKey, string> = {
  h: 'hero',
  a: 'about',
  p: 'projects',
  s: 'side-projects',
  w: 'writing',
  c: 'contact'
};

/* ---------- Desktop window manager (PostHog-style) ----------
   Under the js-desktop gate the home page stops scrolling: section windows
   hide until opened from a desktop icon / taskbar app / g-key / #hash,
   then float on the desktop — draggable, closable, focus-raised. Flow
   layout (mobile / no-JS / coarse pointer) keeps sections in flow;
   close controls are only available for floating windows. */
interface DesktopController {
  isDesktop(): boolean;
  openWin(id: string, opener?: HTMLElement, opts?: { focus?: boolean }): void;
  raiseHero(): void;
}

function initDesktopWindows(): DesktopController {
  const gate = window.matchMedia(DESKTOP_GATE);
  const isDesktop = () => gate.matches && window.self === window.top;

  const wins = new Map<string, HTMLElement>();
  ['about', 'projects', 'side-projects', 'writing', 'contact'].forEach((id) => {
    const el = document.querySelector<HTMLElement>(`.home-sections #${id}.win`);
    if (el) wins.set(id, el);
  });
  const openers = new Map<string, HTMLElement>();
  const heroTerminal = document.querySelector<HTMLElement>('.hero-window');
  const constraint = document.querySelector<HTMLElement>('main[data-desktop]');
  const taskbarApp = (id: string) =>
    document.querySelector<HTMLElement>(`.taskbar-app[data-target="${id}"]`);

  const raiseHero = () => {
    if (heroTerminal) {
      raiseWindow(heroTerminal);
      setActiveTaskbarApp(null);
    }
  };

  const focusWin = (el: HTMLElement, moveFocus = true) => {
    raiseWindow(el);
    setActiveTaskbarApp(el.id);
    if (moveFocus) el.focus({ preventScroll: true });
  };

  const topOpenWin = (except?: HTMLElement): HTMLElement | undefined =>
    [...wins.values()]
      .filter((el) => el !== except && el.classList.contains('is-open'))
      .sort((a, b) => Number(b.style.zIndex || 0) - Number(a.style.zIndex || 0))[0];

  const openWin = (id: string, opener?: HTMLElement, opts?: { focus?: boolean }) => {
    const el = wins.get(id);
    if (!el) return;
    if (opener) openers.set(id, opener);
    el.classList.add('is-open');
    taskbarApp(id)?.classList.add('is-open');
    focusWin(el, opts?.focus ?? true);
  };

  const closeWin = (el: HTMLElement) => {
    restoreSnap(el);
    syncMaxButton(el);
    el.classList.remove('is-open', 'is-focused');
    taskbarApp(el.id)?.classList.remove('is-open');
    const next = topOpenWin(el);
    if (next) {
      focusWin(next);
      return;
    }
    setActiveTaskbarApp(null);
    const opener = openers.get(el.id);
    const focusTarget = opener?.isConnected ? opener : taskbarApp(el.id);
    focusTarget?.focus({ preventScroll: true });
  };

  /* wire each window once: drag by titlebar, raise on pointerdown, close */
  let dragWired = false;
  const wireDrag = () => {
    if (dragWired) return;
    dragWired = true;
    wins.forEach((el) => {
      const bar = el.querySelector<HTMLElement>('.win-bar');
      makeDraggable(el, bar ?? el, constraint, makeSnappable(el, constraint));
    });
  };

  wins.forEach((el) => {
    el.tabIndex = -1;
    el.addEventListener('pointerdown', () => {
      if (isDesktop() && el.classList.contains('is-open')) focusWin(el, false);
    });
    const closeBtn = el.querySelector<HTMLButtonElement>('button[data-window-close]');
    closeBtn?.addEventListener('click', () => {
      if (isDesktop()) closeWin(el);
    });
  });
  heroTerminal?.addEventListener('pointerdown', () => {
    if (isDesktop()) raiseHero();
  });

  /* ── in-desktop browser: internal page links open here ── */
  const browser = document.getElementById('browser-win');
  const browserFrame = document.getElementById('browser-frame') as HTMLIFrameElement | null;
  const browserTitle = document.getElementById('browser-title');
  const browserAddress = document.getElementById('browser-address');
  const browserOpenTab = document.getElementById('browser-open-tab') as HTMLAnchorElement | null;
  const browserBack = document.getElementById('browser-back') as HTMLButtonElement | null;
  const browserForward = document.getElementById('browser-forward') as HTMLButtonElement | null;
  const browserLoading = document.getElementById('browser-loading');
  const browserError = document.getElementById('browser-error');
  const browserErrorLink = document.getElementById('browser-error-link') as HTMLAnchorElement | null;
  let browserPaths: string[] = [];
  let browserPathIndex = -1;
  let traversingBrowserHistory = false;
  let browserHistoryPushes = 0;
  let ignoringPopstate = false;
  let browserLoadTimer: number | undefined;
  const syncBrowserHistory = () => {
    if (browserBack) browserBack.disabled = traversingBrowserHistory || browserPathIndex <= 0;
    if (browserForward) browserForward.disabled = traversingBrowserHistory || browserPathIndex >= browserPaths.length - 1;
  };
  let browserDragWired = false;
  const neutralBrowserFrameTitle = browserFrame?.title ?? 'page preview';
  let browserOpener: HTMLElement | null = null;

  const setBrowserLoading = (loading: boolean, path?: string) => {
    window.clearTimeout(browserLoadTimer);
    if (browserLoading) browserLoading.hidden = !loading;
    if (browserError) browserError.hidden = true;
    if (loading && path) {
      if (browserErrorLink) browserErrorLink.href = path;
      browserLoadTimer = window.setTimeout(() => {
        if (browserLoading) browserLoading.hidden = true;
        if (browserError) browserError.hidden = false;
      }, 10000);
    }
  };

  const setBrowserLocation = (path: string, docTitle?: string) => {
    if (browserTitle) browserTitle.textContent = docTitle || `browser — ${path}`;
    if (browserAddress) browserAddress.textContent = `ralphjonas.com${path}`;
    if (browserOpenTab) browserOpenTab.href = path;
    if (browserErrorLink) browserErrorLink.href = path;
  };

  const openBrowser = (url: URL, opener?: HTMLElement, opts?: { pushHistory?: boolean }) => {
    if (url.origin !== window.location.origin || url.pathname.startsWith('//')) return;
    if (!browser || !browserFrame) {
      window.location.href = url.href;
      return;
    }
    const shouldPush = opts?.pushHistory ?? true;
    browserOpener = opener ?? browserOpener;
    const path = url.pathname + url.search + url.hash;
    browser.classList.add('is-open');
    if (!browserDragWired) {
      browserDragWired = true;
      browser.tabIndex = -1;
      makeDraggable(
        browser,
        browser.querySelector<HTMLElement>('.win-bar') ?? browser,
        constraint,
        makeSnappable(browser, constraint)
      );
      browser.addEventListener('pointerdown', () => {
        if (browser.classList.contains('is-open')) raiseWindow(browser);
      });
    }
    if (browserFrame.getAttribute('src') !== path) {
      setBrowserLocation(path);
      setBrowserLoading(true, path);
      browserFrame.src = path;
    }
    if (shouldPush && window.location.pathname + window.location.search + window.location.hash !== path) {
      history.pushState({ browserPath: path }, '', path);
      browserHistoryPushes += 1;
    }
    raiseWindow(browser);
    browser.focus({ preventScroll: true });
    capturePostHog(
      (window as Window & { posthog?: PostHogClient }).posthog,
      'browser_window_opened',
      { path }
    );
  };

  const closeBrowser = (opts?: { fromPopstate?: boolean }) => {
    if (!browser?.classList.contains('is-open')) return;
    setBrowserLoading(false);
    restoreSnap(browser);
    syncMaxButton(browser);
    browser.classList.remove('is-open', 'is-focused');
    browserPaths = [];
    browserPathIndex = -1;
    traversingBrowserHistory = false;
    syncBrowserHistory();
    document.title = homeDocumentTitle;
    if (browserFrame) {
      browserFrame.title = neutralBrowserFrameTitle;
      browserFrame.setAttribute('src', 'about:blank'); // stop playback/loading
    }
    if (!opts?.fromPopstate) {
      if (browserHistoryPushes > 0) {
        const steps = browserHistoryPushes;
        browserHistoryPushes = 0;
        ignoringPopstate = true;
        history.go(-steps);
      } else if (window.location.pathname !== '/') {
        history.replaceState(null, '', '/');
      }
    } else {
      browserHistoryPushes = Math.max(0, browserHistoryPushes - 1);
    }
    const opener = browserOpener;
    browserOpener = null;
    const next = topOpenWin();
    if (next) {
      focusWin(next);
      return;
    }
    setActiveTaskbarApp(null);
    let focusTarget: HTMLElement | null = null;
    if (opener?.isConnected) {
      const startMenu = opener.closest<HTMLDetailsElement>('details.startmenu:not([open])');
      if (startMenu) {
        const summary = startMenu.querySelector<HTMLElement>(':scope > summary');
        if (
          summary?.isConnected &&
          summary.checkVisibility() &&
          getComputedStyle(summary).visibility !== 'hidden'
        ) {
          focusTarget = summary;
        }
      } else if (
        opener.checkVisibility() &&
        getComputedStyle(opener).visibility !== 'hidden'
      ) {
        focusTarget = opener;
      }
    }
    focusTarget?.focus({ preventScroll: true });
  };

  window.addEventListener('popstate', (event) => {
    if (ignoringPopstate) {
      ignoringPopstate = false;
      return;
    }
    if (!isDesktop()) return;
    const state = event.state as { browserPath?: string } | null;
    if (state?.browserPath) {
      const url = new URL(state.browserPath, window.location.origin);
      openBrowser(url, undefined, { pushHistory: false });
    } else if (browser?.classList.contains('is-open')) {
      closeBrowser({ fromPopstate: true });
    }
  });

  document.getElementById('browser-close')?.addEventListener('click', () => closeBrowser());
  document.getElementById('browser-home')?.addEventListener('click', () => closeBrowser());
  const traverseBrowser = (delta: number) => {
    const next = browserPathIndex + delta;
    if (!browserFrame || next < 0 || next >= browserPaths.length) return;
    browserPathIndex = next;
    traversingBrowserHistory = true;
    setBrowserLoading(true, browserPaths[next]);
    browserFrame.src = browserPaths[next];
    syncBrowserHistory();
  };
  browserBack?.addEventListener('click', () => traverseBrowser(-1));
  browserForward?.addEventListener('click', () => traverseBrowser(1));

  const returnToDesktop = (hash: string) => {
    closeBrowser();
    const id = decodeURIComponent(hash.slice(1));
    if (wins.has(id)) openWin(id);
    else raiseHero();
  };

  /* keep the address bar honest when the user browses inside the frame */
  browserFrame?.addEventListener('load', () => {
    setBrowserLoading(false);
    try {
      const loc = browserFrame.contentWindow?.location;
      if (!loc || loc.href === 'about:blank') return;
      if (loc.origin !== window.location.origin) return;
      if (loc.pathname === '/') {
        returnToDesktop(loc.hash);
        return;
      }
      const path = loc.pathname + loc.search + loc.hash;
      const wasTraversing = traversingBrowserHistory;
      if (traversingBrowserHistory) {
        browserPaths[browserPathIndex] = path;
        traversingBrowserHistory = false;
      } else if (browserPaths[browserPathIndex] !== path) {
        browserPaths = browserPaths.slice(0, browserPathIndex + 1);
        browserPaths.push(path);
        browserPathIndex = browserPaths.length - 1;
      }
      syncBrowserHistory();
      const frameDocument = browserFrame.contentDocument;
      // Home links return to this desktop; never render another desktop in it.
      frameDocument?.addEventListener('click', (event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const link = (event.target as Element).closest<HTMLAnchorElement>('a[href]');
        if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
        const url = new URL(link.href);
        if (url.origin !== window.location.origin || url.pathname !== '/') return;
        event.preventDefault();
        returnToDesktop(url.hash);
      }, true);
      frameDocument?.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape' || frameDocument.querySelector('dialog[open], details[open]')) return;
        event.preventDefault();
        closeBrowser();
      });
      frameDocument?.addEventListener('pointerdown', () => {
        if (browser) raiseWindow(browser);
      });
      const loadedTitle = frameDocument?.title;
      if (loadedTitle) {
        document.title = loadedTitle;
        browserFrame.title = loadedTitle;
      }
      setBrowserLocation(
        path,
        loadedTitle?.split('—')[0]?.trim().toLowerCase()
      );
      const currentPath = window.location.pathname + window.location.search + window.location.hash;
      if (currentPath !== path) {
        if (wasTraversing) {
          history.replaceState({ browserPath: path }, '', path);
        } else {
          history.pushState({ browserPath: path }, '', path);
          browserHistoryPushes += 1;
        }
      }
    } catch {
      /* cross-origin frame — leave the chrome as-is */
    }
  });

  browserFrame?.addEventListener('error', () => {
    window.clearTimeout(browserLoadTimer);
    if (browserLoading) browserLoading.hidden = true;
    if (browserError) browserError.hidden = false;
  });

  /* Start menu: "close all windows" action */
  document.querySelectorAll<HTMLButtonElement>('[data-close-all-windows]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document
        .querySelectorAll<HTMLDetailsElement>('details.startmenu[open]')
        .forEach((menu) => { menu.open = false; });
      if (!isDesktop()) return;
      if (browser?.classList.contains('is-open')) closeBrowser();
      wins.forEach((el) => {
        restoreSnap(el);
        syncMaxButton(el);
        el.classList.remove('is-open', 'is-focused');
        taskbarApp(el.id)?.classList.remove('is-open');
      });
      setActiveTaskbarApp(null);
      raiseHero();
      showToast('all windows closed');
    });
  });

  /* intercept EVERY internal page link on the home desktop (icons, window
     rows, keycaps, sticky note, start menu entries like now/tags) — they
     all open in the browser window. Only external/_blank links and xml
     feeds keep their normal behavior. */
  document.addEventListener('click', (ev) => {
    if (!isDesktop() || ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    const a = (ev.target as HTMLElement).closest<HTMLAnchorElement>('a[href]');
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
    if (a.getAttribute('href')?.startsWith('#')) return;
    if (a.closest('#browser-win')) return;
    const url = new URL(a.href, window.location.href);
    if (url.origin !== window.location.origin) return;
    if (url.pathname === '/') {
      ev.preventDefault();
      returnToDesktop(url.hash);
      return;
    }
    if (url.pathname.endsWith('.xml')) return; // rss/sitemap are real navigations
    ev.preventDefault();
    // a start-menu link keeps its <details> open after preventDefault
    document
      .querySelectorAll<HTMLDetailsElement>('details.startmenu[open]')
      .forEach((menu) => { menu.open = false; });
    openBrowser(url, a);
  });

  /* ── shared-link entry: post pages bounce desktop visitors here as
     /?open=/blog/<slug>/ — open the path in the browser pane and put the
     canonical URL back in the address bar. Small screens (someone shares
     the /?open= form directly) go straight to the real page. ── */
  let openedDirectEntry = false;
  const openParam = new URLSearchParams(window.location.search).get('open');
  const openUrl = openParam && /^\/[^/]/.test(openParam)
    ? new URL(openParam, window.location.origin)
    : null;
  if (openUrl?.origin === window.location.origin && !openUrl.pathname.startsWith('//')) {
    if (isDesktop()) {
      openedDirectEntry = true;
      history.replaceState({ browserPath: openUrl.pathname + openUrl.search + openUrl.hash }, '', openUrl.pathname + openUrl.search + openUrl.hash);
      openBrowser(openUrl, undefined, { pushHistory: false });
    } else {
      window.location.replace(openUrl.href);
    }
  }

  const syncMode = () => {
    if (isDesktop()) {
      wireDrag();
      wins.forEach((el) => {
        const closeBtn = el.querySelector<HTMLButtonElement>('button[data-window-close]');
        if (closeBtn) closeBtn.hidden = false;
        // restore taskbar indicators for windows opened before a mode switch
        taskbarApp(el.id)?.classList.toggle('is-open', el.classList.contains('is-open'));
      });
    } else {
      wins.forEach((el) => {
        const closeBtn = el.querySelector<HTMLButtonElement>('button[data-window-close]');
        if (closeBtn) closeBtn.hidden = true;
        taskbarApp(el.id)?.classList.remove('is-open');
        // flow layout must never inherit a snapped window's inline size
        restoreSnap(el);
        syncMaxButton(el);
      });
      if (heroTerminal) {
        restoreSnap(heroTerminal);
        syncMaxButton(heroTerminal);
      }
      if (browser) {
        restoreSnap(browser);
        syncMaxButton(browser);
      }
      // Keep the current page when a desktop is resized into flow mode.
      if (browser?.classList.contains('is-open')) window.location.reload();
    }
  };
  syncMode();
  gate.addEventListener('change', syncMode);

  /* desktop icons + taskbar apps + start menu links point at #section hashes */
  document.addEventListener('click', (ev) => {
    if (!isDesktop() || ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    const a = (ev.target as HTMLElement).closest<HTMLAnchorElement>('a[href*="#"]');
    if (!a) return;
    const url = new URL(a.href, window.location.href);
    if (url.pathname !== window.location.pathname) return;
    const id = decodeURIComponent(url.hash.slice(1));
    if (id === 'hero') {
      ev.preventDefault();
      raiseHero();
      return;
    }
    const el = wins.get(id);
    if (!el) return;
    ev.preventDefault();
    document
      .querySelectorAll<HTMLDetailsElement>('details.startmenu[open]')
      .forEach((menu) => { menu.open = false; });
    openers.set(id, a);
    if (a.classList.contains('taskbar-app') && el.classList.contains('is-open')) {
      // taskbar: focused → close (minimize), unfocused → bring to front
      if (el.classList.contains('is-focused')) closeWin(el);
      else focusWin(el);
    } else {
      openWin(id, a);
    }
  });

  /* hash deep links (/#contact from other pages, hand-typed anchors) */
  const openFromHash = (): boolean => {
    if (!isDesktop()) return false;
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (wins.has(id)) {
      openWin(id);
      return true;
    }
    return false;
  };
  window.addEventListener('hashchange', openFromHash);
  const openedFromHash = openFromHash();

  /* Boot desktop with selected-work — 02 open cleanly on the left so work is
     visible immediately without stealing initial keyboard focus. */
  if (isDesktop() && !openedDirectEntry && !openedFromHash) {
    openWin('projects', undefined, { focus: false });
  }

  /* Esc closes the focused window — capture phase so the start-menu Esc
     handler (which closes menus) hasn't run yet and we can defer to it */
  document.addEventListener(
    'keydown',
    (ev) => {
      if (ev.key !== 'Escape' || !isDesktop()) return;
      if (document.querySelector('details.startmenu[open]')) return;
      if (document.querySelector('dialog[open]')) return;
      if (browser?.classList.contains('is-focused') && browser.classList.contains('is-open')) {
        closeBrowser();
        return;
      }
      const focused = [...wins.values()].find(
        (el) => el.classList.contains('is-focused') && el.classList.contains('is-open')
      );
      if (focused) closeWin(focused);
    },
    true
  );

  return { isDesktop, openWin, raiseHero };
}

/* ---------- sudo → CRT mode (easter egg) ----------
   applyCrt / CRT_STORAGE_KEY live in window.ts, which also restores the
   persisted state on every page — only the toggle UX is home-only. */
function toggleCrt() {
  const on = !document.documentElement.classList.contains('crt');
  applyCrt(on);
  try {
    localStorage.setItem(CRT_STORAGE_KEY, on ? '1' : '0');
  } catch {
    /* storage unavailable — session-only toggle */
  }
  showToast(on ? 'root access granted' : 'root session closed');
  capturePostHog(
    (window as Window & { posthog?: PostHogClient }).posthog,
    'crt_toggled',
    { on: on ? 1 : 0 }
  );
}

function wireKeyboardNav(desktop: DesktopController) {
  const toast = document.getElementById('kbd-toast');
  let prefixActive = false;
  let prefixTimer: number | null = null;
  let sudoBuffer = '';

  const showToast = () => {
    if (!toast) return;
    toast.classList.add('kbd-toast--visible');
  };
  const hideToast = () => {
    if (!toast) return;
    toast.classList.remove('kbd-toast--visible');
  };

  const endPrefix = () => {
    prefixActive = false;
    hideToast();
    if (prefixTimer !== null) {
      window.clearTimeout(prefixTimer);
      prefixTimer = null;
    }
  };
  document.addEventListener('home:shortcuts-change', () => {
    sudoBuffer = '';
    endPrefix();
  });


  window.addEventListener('keydown', (ev) => {
    if (!keyboardShortcutsEnabled) {
      sudoBuffer = '';
      endPrefix();
      return;
    }
    const target = ev.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
      return;
    }
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;

    const key = ev.key.toLowerCase();

    // 'sudo' typed anywhere (outside inputs) toggles CRT mode
    if (!prefixActive && key.length === 1 && key >= 'a' && key <= 'z') {
      sudoBuffer = (sudoBuffer + key).slice(-4);
      if (sudoBuffer === 'sudo') {
        sudoBuffer = '';
        toggleCrt();
        return;
      }
    }

    if (!prefixActive) {
      if (key === 'g') {
        prefixActive = true;
        showToast();
        prefixTimer = window.setTimeout(endPrefix, 1500);
      }
      return;
    }

    // prefixActive === true
    if (key in SECTION_MAP) {
      ev.preventDefault();
      const id = SECTION_MAP[key as SectionKey];
      if (desktop.isDesktop()) {
        // desktop mode: open the window instead of scrolling
        if (id === 'hero') desktop.raiseHero();
        else desktop.openWin(
          id,
          document.querySelector<HTMLElement>(`.taskbar-app[data-target="${id}"]`) ?? undefined
        );
        capturePostHog(
          (window as Window & { posthog?: PostHogClient }).posthog,
          'keyboard_nav',
          { section: id }
        );
      } else {
        const el = document.getElementById(id);
        if (el) {
          el.scrollIntoView({ behavior: isMotionDisabled() ? 'auto' : 'smooth', block: 'start' });
          capturePostHog(
            (window as Window & { posthog?: PostHogClient }).posthog,
            'keyboard_nav',
            { section: id }
          );
        }
      }
    }
    endPrefix();
  });
}

/* ---------- Trash dialog (easter egg) ---------- */
function wireTrash() {
  const dialog = document.querySelector<HTMLDialogElement>('#trash-modal');
  const openBtn = document.querySelector<HTMLButtonElement>('#open-trash');
  if (!dialog || !openBtn) return;

  const closeBtn = dialog.querySelector<HTMLButtonElement>('.trash-close');
  const emptyBtn = dialog.querySelector<HTMLButtonElement>('#empty-trash');

  openBtn.addEventListener('click', () => {
    // re-center in case a previous drag moved it
    getDraggableController(dialog)?.reset();
    dialog.showModal();
    capturePostHog(
      (window as Window & { posthog?: PostHogClient }).posthog,
      'trash_opened'
    );
  });

  closeBtn?.addEventListener('click', () => dialog.close());

  // click on the backdrop (the dialog element itself) closes it
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  emptyBtn?.addEventListener('click', () => {
    if (!isMotionDisabled()) {
      dialog.classList.remove('trash-shake');
      void dialog.offsetWidth; // restart the animation
      dialog.classList.add('trash-shake');
    }
    showToast('permission denied');
  });
}

/* ---------- Section observer: taskbar active state + analytics ----------
   ONE observer serves both concerns (zero new observers rule): every
   intersection updates the taskbar pressed-in state; the first
   intersection per section also fires the section_viewed capture. */
function wireSectionObserver(desktop: DesktopController) {
  const sectionIds = ['hero', 'about', 'projects', 'side-projects', 'writing', 'contact'];
  const viewedSections = new Set<string>();

  const sectionObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const id = entry.target.id;
      // Flow mode: scroll position drives the taskbar ('hero' matches no
      // app → clears). Desktop mode: the window manager owns the taskbar,
      // but the observer still fires analytics when a window first opens.
      if (!desktop.isDesktop()) setActiveTaskbarApp(id);
      if (viewedSections.has(id)) return;
      viewedSections.add(id);
      capturePostHog(
        (window as Window & { posthog?: PostHogClient }).posthog,
        'section_viewed',
        { section: id }
      );
    });
  }, { threshold: 0.3 });

  sectionIds.forEach((id) => {
    const el = document.getElementById(id);
    if (el) sectionObserver.observe(el);
  });
}

/* ---------- Bootstrap ---------- */
wireStartMenuSettings();
wireAnimationVisibility();
const supportsAnimate = typeof Element.prototype.animate === 'function';
if (!isMotionDisabled() && supportsAnimate) {
  runEntranceAnimations();
  runStatCounter();
} else {
  revealStaticContent();
  setStatValuesFinal();
}

const desktop = initDesktopWindows();
wireKeyboardNav(desktop);
wireTrash();
wireSectionObserver(desktop);

/* ---------- PostHog ---------- */
const posthog = (window as Window & { posthog?: PostHogClient }).posthog;
if (posthog) {
  const main = document.querySelector<HTMLElement>('main.portfolio-page');
  if (main) bindOutboundLinkTracking(posthog, { root: main });

  const scrollDepthMarks = [25, 50, 75, 100];
  const depthMarks = new Set<number>();
  let depthTicking = false;
  let docHeight = 0;

  const refreshDocHeight = () => {
    docHeight = document.documentElement.scrollHeight - window.innerHeight;
  };

  const resizeObserver = new ResizeObserver(refreshDocHeight);

  const stopScrollDepthTracking = () => {
    window.removeEventListener('scroll', onScrollDepth);
    window.removeEventListener('resize', refreshDocHeight);
    resizeObserver.disconnect();
  };

  const onScrollDepth = () => {
    if (depthTicking) return;
    depthTicking = true;
    requestAnimationFrame(() => {
      if (docHeight > 0) {
        const pct = Math.round((window.scrollY / docHeight) * 100);
        scrollDepthMarks.forEach((mark) => {
          if (pct >= mark && !depthMarks.has(mark)) {
            depthMarks.add(mark);
            capturePostHog(posthog, 'scroll_depth', { percent: mark });
          }
        });
      }
      depthTicking = false;
      if (depthMarks.size === scrollDepthMarks.length) stopScrollDepthTracking();
    });
  };

  refreshDocHeight();
  resizeObserver.observe(document.documentElement);
  window.addEventListener('resize', refreshDocHeight, { passive: true });
  window.addEventListener('scroll', onScrollDepth, { passive: true });

  document.addEventListener('click', (ev) => {
    const link = (ev.target as HTMLElement).closest('a[href]') as HTMLAnchorElement | null;
    if (!link) return;
    const href = link.href;

    if (link.closest('#contact')) {
      capturePostHog(posthog, 'contact_clicked', {
        method: link.textContent?.trim().toLowerCase() || href,
        href
      });
      return;
    }
    if (link.closest('#writing')) {
      capturePostHog(posthog, 'writing_clicked', {
        title: link.querySelector('.writing-title')?.textContent?.trim() || href,
        href
      });
      return;
    }
    if (link.closest('#side-projects')) {
      capturePostHog(posthog, 'side_project_clicked', {
        name: link.querySelector('.side-project-name')?.textContent?.trim() || href,
        href
      });
    }
  });
}
