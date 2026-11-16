import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { OFFSCREEN_SKIP_CLASS, SkipOffscreenFieldsDirective } from './skip-offscreen-fields.directive';

@Component({
  standalone: true,
  imports: [SkipOffscreenFieldsDirective],
  template: `
    <div id="scroller" style="overflow-y: auto; height: 100px">
      <div cmSkipOffscreenFields>
        <!-- block-level itself (a flex item is blockified the same way) -->
        <formly-field id="a" style="display: block"></formly-field>
        <!-- inline host wrapping a block box -->
        <formly-field id="b"><div id="b-box">b</div></formly-field>
        <!-- inline content only: no block box to skip -->
        <formly-field id="c"><span>c</span></formly-field>
      </div>
    </div>
  `,
})
class HostComponent {}

describe('SkipOffscreenFieldsDirective', () => {
  let fixture: ComponentFixture<HostComponent>;
  let observed: Element[];
  let callback: IntersectionObserverCallback;
  let options: IntersectionObserverInit;
  let originalIO: typeof IntersectionObserver;

  const entry = (target: Element, isIntersecting: boolean, width = 300, height = 40) =>
    ({ target, isIntersecting, boundingClientRect: { width, height } }) as unknown as IntersectionObserverEntry;
  const el = (id: string) => fixture.nativeElement.querySelector('#' + id) as HTMLElement;
  const host = () => fixture.nativeElement.querySelector('[cmSkipOffscreenFields]') as HTMLElement;
  const afterRescan = () => new Promise((r) => setTimeout(r, 250));

  beforeEach(() => {
    observed = [];
    originalIO = window.IntersectionObserver;
    (window as any).IntersectionObserver = class {
      constructor(cb: IntersectionObserverCallback, opts: IntersectionObserverInit) {
        callback = cb;
        options = opts;
      }
      observe(target: Element) {
        observed.push(target);
      }
      unobserve(target: Element) {
        observed = observed.filter((t) => t !== target);
      }
      disconnect() {
        observed = [];
      }
    };
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    window.IntersectionObserver = originalIO;
  });

  it('should watch each row by its block-level box, relative to the nearest scroll container', () => {
    expect(observed.map((t) => t.id)).toEqual(['a', 'b-box']);
    expect(options.root).toBe(fixture.nativeElement.querySelector('#scroller'));
    expect(options.rootMargin).toBe('200% 0px');
  });

  it('should leave a row with only inline content alone', () => {
    expect(observed).not.toContain(el('c'));
  });

  it('should skip a far-off row with its measured size and never change display', () => {
    callback([entry(el('a'), false, 320, 48), entry(el('b-box'), false, 300, 40)], null);
    expect(el('a').classList).toContain(OFFSCREEN_SKIP_CLASS);
    expect(el('a').style.getPropertyValue('contain-intrinsic-size')).toBe('320px 48px');
    expect(el('b-box').classList).toContain(OFFSCREEN_SKIP_CLASS);
    expect(getComputedStyle(el('a')).display).toBe('block');
    expect(getComputedStyle(el('b')).display).toBe('inline');
    expect(getComputedStyle(el('b-box')).display).toBe('block');
  });

  it('should only set content-visibility in the skip rule', () => {
    const rule = document.getElementById('cm-offscreen-skip-style').textContent;
    expect(rule).toContain('content-visibility: auto');
    expect(rule).not.toContain('display');
    expect(document.querySelectorAll('#cm-offscreen-skip-style').length).toBe(1);
  });

  it('should un-skip a row once it comes near the viewport', () => {
    callback([entry(el('a'), false)], null);
    callback([entry(el('a'), true)], null);
    expect(el('a').classList).not.toContain(OFFSCREEN_SKIP_CLASS);
    expect(el('a').style.getPropertyValue('contain-intrinsic-size')).toBe('');
  });

  it('should leave a row with no box (hidden by a rule) alone', () => {
    callback([entry(el('a'), false, 0, 0)], null);
    expect(el('a').classList).not.toContain(OFFSCREEN_SKIP_CLASS);
  });

  it('should pick up rows rendered later and drop removed ones', async () => {
    const late = document.createElement('formly-field');
    late.innerHTML = '<div id="d-box">d</div>';
    host().appendChild(late);
    el('a').remove();
    await afterRescan();
    expect(observed.map((t) => t.id)).toEqual(['b-box', 'd-box']);
  });

  it('should watch the new box when a row re-renders its wrapper', async () => {
    const replacement = document.createElement('div');
    replacement.id = 'b-box-2';
    el('b-box').replaceWith(replacement);
    await afterRescan();
    expect(observed.map((t) => t.id)).toEqual(['a', 'b-box-2']);
  });

  it('should stop observing on destroy', () => {
    fixture.destroy();
    expect(observed).toEqual([]);
  });
});
