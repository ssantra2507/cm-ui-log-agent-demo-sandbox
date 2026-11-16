import { AfterViewInit, Directive, ElementRef, Input, NgZone, OnDestroy, inject } from '@angular/core';

/** Class put on a row's block-level box while it is far outside the scroll viewport. */
export const OFFSCREEN_SKIP_CLASS = 'cm-offscreen-skip';

const STYLE_ID = 'cm-offscreen-skip-style';

/*
 * Only `content-visibility`. `display` is never changed: the class goes on a box that is already block-level
 * (see `blockBoxOf`), so skipping and un-skipping a row cannot move it, and the measured size set inline next
 * to it is the size of that same box.
 */
const STYLE = `.${OFFSCREEN_SKIP_CLASS} { content-visibility: auto; }`;

/** Display values whose box `content-visibility` applies to (it has no effect on inline boxes). */
const BLOCK_LEVEL = new Set(['block', 'flex', 'grid', 'flow-root', 'list-item', 'table']);

/** How long the DOM must be quiet before rows are (re)scanned, so a render burst costs one scan. */
const RESCAN_DELAY_MS = 150;

/** Adds the skip rule to the document once. */
const ensureStyle = (doc: Document): void => {
  if (doc.getElementById(STYLE_ID)) {
    return;
  }
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = STYLE;
  doc.head.appendChild(style);
};

/**
 * The outermost already-block-level box of a row: the `formly-field` itself when it is block-level (a flex item
 * is blockified, which covers most rows), else down through its single-child chain of inline wrappers
 * (`formly-field` > wrapper host > ...). `undefined` when there is none (no box yet, hidden by a rule, or real
 * inline content): such a row is left alone and tried again on the next scan.
 */
const blockBoxOf = (field: Element): HTMLElement | undefined => {
  const view = field.ownerDocument.defaultView;
  for (let el: Element | null = field; el; el = el.children.length === 1 ? el.children[0] : null) {
    const { display } = view.getComputedStyle(el);
    if (BLOCK_LEVEL.has(display)) {
      return el as HTMLElement;
    }
    if (display !== 'inline' && display !== 'contents') {
      return undefined;
    }
  }
  return undefined;
};

/** Nearest scrolling ancestor, or `null` (the viewport). */
const scrollParent = (el: HTMLElement): HTMLElement | null => {
  const view = el.ownerDocument.defaultView;
  for (let p = el.parentElement; p; p = p.parentElement) {
    const { overflowY } = view.getComputedStyle(p);
    if (overflowY === 'auto' || overflowY === 'scroll') {
      return p;
    }
  }
  return null;
};

/**
 * Lets the browser skip rendering and hit-testing for user-field rows far outside the visible part of
 * their scroll container.
 *
 * Why: a large definition (1000 fields, Form Definition preview) is one long scroll with ~15,000 rendered
 * elements, of which only a few hundred are on screen. The browser hit-tests the whole tree on every
 * mouse move (~4 ms per move with ~2,500 positioned elements), which kept a core at ~25% while the
 * pointer moved over the form. Skipping the far rows removes most of that work.
 *
 * Why not plain `content-visibility: auto` on every row: it always applies paint containment, which would
 * clip the popups several field controls render inside the field (tooltips placed in the wrapper, inline
 * dictionary / comment dropdowns). Here only rows more than `marginViewports` viewports away carry the
 * class. A row loses it well before it scrolls into view, so a visible row never has containment.
 *
 * `content-visibility: auto` (not `hidden`) is deliberate: skipped rows stay focusable (focusing one
 * brings it back), findable with Ctrl+F, and in the accessibility tree.
 */
@Directive({
  standalone: true,
  selector: '[cmSkipOffscreenFields]',
})
export class SkipOffscreenFieldsDirective implements AfterViewInit, OnDestroy {
  /** How far (in heights of the scroll container) outside the visible area a row must be before it is skipped. */
  @Input() marginViewports = 2;

  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly zone = inject(NgZone);
  private intersection: IntersectionObserver | undefined;
  private mutation: MutationObserver | undefined;
  /** Boxes being watched. */
  private readonly observed = new Set<Element>();
  /** Each `formly-field`'s resolved box; re-resolved when that box is replaced (a wrapper re-rendered). */
  private readonly resolved = new WeakMap<Element, Element>();
  private rescanTimer: ReturnType<typeof setTimeout> | undefined;

  ngAfterViewInit(): void {
    if (typeof IntersectionObserver === 'undefined' || typeof MutationObserver === 'undefined') {
      return;
    }
    this.zone.runOutsideAngular(() => {
      ensureStyle(this.host.ownerDocument);
      const root = scrollParent(this.host);
      const margin = `${Math.round(this.marginViewports * 100)}% 0px`;
      this.intersection = new IntersectionObserver((entries) => this.onIntersect(entries), {
        root,
        rootMargin: margin,
      });
      // Fields render after this hook (formly is lazy, user-fields sits behind @defer, tabs re-render).
      this.mutation = new MutationObserver(() => this.scheduleRescan());
      this.mutation.observe(this.host, { childList: true, subtree: true });
      this.observeFields();
    });
  }

  ngOnDestroy(): void {
    clearTimeout(this.rescanTimer);
    this.intersection?.disconnect();
    this.mutation?.disconnect();
    this.observed.clear();
  }

  /** Debounced `observeFields`. */
  private scheduleRescan(): void {
    clearTimeout(this.rescanTimer);
    this.rescanTimer = setTimeout(() => this.observeFields(), RESCAN_DELAY_MS);
  }

  /** Starts watching the block box of every `formly-field` not resolved yet, and forgets removed boxes. */
  private observeFields(): void {
    for (const el of Array.from(this.observed)) {
      if (!el.isConnected) {
        this.intersection?.unobserve(el);
        this.observed.delete(el);
      }
    }
    this.host.querySelectorAll('formly-field').forEach((field) => {
      if (this.resolved.get(field)?.isConnected) {
        return;
      }
      const box = blockBoxOf(field);
      if (!box) {
        return;
      }
      this.resolved.set(field, box);
      if (!this.observed.has(box)) {
        this.observed.add(box);
        this.intersection?.observe(box);
      }
    });
  }

  private onIntersect(entries: IntersectionObserverEntry[]): void {
    for (const entry of entries) {
      const el = entry.target as HTMLElement;
      if (entry.isIntersecting) {
        if (el.classList.contains(OFFSCREEN_SKIP_CLASS)) {
          el.classList.remove(OFFSCREEN_SKIP_CLASS);
          el.style.removeProperty('contain-intrinsic-size');
        }
        continue;
      }
      const { width, height } = entry.boundingClientRect;
      // A row hidden by a rule (display: none) has no box: leave it alone.
      if (!width && !height) {
        continue;
      }
      if (!el.classList.contains(OFFSCREEN_SKIP_CLASS)) {
        el.style.setProperty('contain-intrinsic-size', `${width}px ${height}px`);
        el.classList.add(OFFSCREEN_SKIP_CLASS);
      }
    }
  }
}
