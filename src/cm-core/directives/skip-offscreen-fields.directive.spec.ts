import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { OFFSCREEN_SKIP_CLASS, SkipOffscreenFieldsDirective } from './skip-offscreen-fields.directive';

@Component({
  standalone: true,
  imports: [SkipOffscreenFieldsDirective],
  template: `
    <div id="scroller" style="overflow-y: auto; height: 100px">
      <div cmSkipOffscreenFields>
        <formly-field id="a"></formly-field>
        <formly-field id="b"></formly-field>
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

  it('should observe every formly-field relative to the nearest scroll container', () => {
    expect(observed.map((t) => t.id)).toEqual(['a', 'b']);
    expect(options.root).toBe(fixture.nativeElement.querySelector('#scroller'));
    expect(options.rootMargin).toBe('200% 0px');
  });

  it('should skip a far-off field, keeping its measured size', () => {
    callback([entry(el('a'), false, 320, 48)], null);
    expect(el('a').classList).toContain(OFFSCREEN_SKIP_CLASS);
    expect(el('a').style.getPropertyValue('contain-intrinsic-size')).toBe('320px 48px');
  });

  it('should un-skip a field once it comes near the viewport', () => {
    callback([entry(el('a'), false)], null);
    callback([entry(el('a'), true)], null);
    expect(el('a').classList).not.toContain(OFFSCREEN_SKIP_CLASS);
    expect(el('a').style.getPropertyValue('contain-intrinsic-size')).toBe('');
  });

  it('should leave a field with no box (hidden by a rule) alone', () => {
    callback([entry(el('a'), false, 0, 0)], null);
    expect(el('a').classList).not.toContain(OFFSCREEN_SKIP_CLASS);
  });

  it('should pick up fields rendered later and drop removed ones', async () => {
    const host = fixture.nativeElement.querySelector('[cmSkipOffscreenFields]') as HTMLElement;
    const late = document.createElement('formly-field');
    late.id = 'c';
    host.appendChild(late);
    el('a').remove();
    await new Promise((r) => setTimeout(r));
    expect(observed.map((t) => t.id)).toEqual(['b', 'c']);
  });

  it('should add the skip style once and let an inline display:none win', () => {
    expect(document.querySelectorAll('#cm-offscreen-skip-style').length).toBe(1);
    el('b').style.display = 'none';
    callback([entry(el('b'), false)], null);
    expect(getComputedStyle(el('b')).display).toBe('none');
  });

  it('should stop observing on destroy', () => {
    fixture.destroy();
    expect(observed).toEqual([]);
  });
});
