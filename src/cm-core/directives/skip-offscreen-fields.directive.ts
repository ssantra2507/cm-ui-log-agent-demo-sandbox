import { AfterViewInit, Directive, ElementRef, Input, NgZone, OnDestroy, inject } from '@angular/core';

/** Class put on a `formly-field` that is far outside the scroll viewport. */
export const OFFSCREEN_SKIP_CLASS = 'cm-offscreen-skip';

const STYLE_ID = 'cm-offscreen-skip-style';

/*
 * `display: block` because `content-visibility` has no effect on inline boxes, and `formly-field` is an
 * inline custom element. It is a class rule, not an inline style, so formly's own inline
 * `display: none` (a field hidden by a rule) still wins. The measured size goes inline per element (see
 * below), so a skipped field keeps its exact footprint and the scroll position never jumps.
 */
const STYLE = `.${OFFSCREEN_SKIP_CLASS} { display: block; content-visibility: auto; }`;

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
  private readonly observed = new Set<Element>();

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
      this.mutation = new MutationObserver(() => this.observeFields());
      this.mutation.observe(this.host, { childList: true, subtree: true });
      this.observeFields();
    });
  }

  ngOnDestroy(): void {
    this.intersection?.disconnect();
    this.mutation?.disconnect();
    this.observed.clear();
  }

  /** Starts watching every `formly-field` under the host that is not watched yet, and forgets removed ones. */
  private observeFields(): void {
    for (const el of Array.from(this.observed)) {
      if (!el.isConnected) {
        this.intersection?.unobserve(el);
        this.observed.delete(el);
      }
    }
    this.host.querySelectorAll('formly-field').forEach((el) => {
      if (!this.observed.has(el)) {
        this.observed.add(el);
        this.intersection?.observe(el);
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
      // A field hidden by a rule (display: none) has no box: leave it alone.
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
