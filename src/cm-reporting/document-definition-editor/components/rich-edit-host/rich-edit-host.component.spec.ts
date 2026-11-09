import { signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RichEditBridge } from '../../services/rich-edit-bridge';
import { RichEditHostComponent, RichEditHostTestIds as T } from './rich-edit-host.component';

describe('RichEditHostComponent', () => {
  let fixture: ComponentFixture<RichEditHostComponent>;
  let component: RichEditHostComponent;
  let ready: WritableSignal<boolean>;
  let bridge: { pageUrl: string; ready: WritableSignal<boolean>; attach: jasmine.Spy; hello: jasmine.Spy; detach: jasmine.Spy };

  const frameEl = (): HTMLIFrameElement => fixture.nativeElement.querySelector(`[data-testid="${T.frame}"]`);

  beforeEach(async () => {
    ready = signal(false);
    bridge = {
      pageUrl: 'about:blank',
      ready,
      attach: jasmine.createSpy('attach'),
      hello: jasmine.createSpy('hello'),
      detach: jasmine.createSpy('detach'),
    };
    await TestBed.configureTestingModule({
      imports: [RichEditHostComponent],
      providers: [{ provide: RichEditBridge, useValue: bridge }],
    }).compileComponents();
    fixture = TestBed.createComponent(RichEditHostComponent);
    component = fixture.componentInstance;
  });

  it('renders the host and an iframe pointed at the bridge page url', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector(`[data-testid="${T.host}"]`)).not.toBeNull();
    expect(frameEl().getAttribute('src')).toBe('about:blank');
    expect(frameEl().title).toBe('Document editor');
  });

  it('attaches the bridge to the iframe element after view init', () => {
    fixture.detectChanges();
    expect(bridge.attach).toHaveBeenCalledOnceWith(frameEl());
    expect(component.frame().nativeElement).toBe(frameEl());
  });

  it('sends hello when onFrameLoad runs', () => {
    fixture.detectChanges();
    bridge.hello.calls.reset();
    component.onFrameLoad();
    expect(bridge.hello).toHaveBeenCalledTimes(1);
  });

  it('sends hello from the iframe load event', () => {
    fixture.detectChanges();
    bridge.hello.calls.reset();
    frameEl().dispatchEvent(new Event('load'));
    expect(bridge.hello).toHaveBeenCalledTimes(1);
  });

  describe('ready output', () => {
    it('does not emit while the bridge is not ready', () => {
      const spy = jasmine.createSpy('ready');
      component.ready.subscribe(spy);
      fixture.detectChanges();
      expect(spy).not.toHaveBeenCalled();
    });

    it('emits when the bridge becomes ready', () => {
      const spy = jasmine.createSpy('ready');
      component.ready.subscribe(spy);
      fixture.detectChanges();
      ready.set(true);
      fixture.detectChanges();
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('emits again on a later ready transition', () => {
      const spy = jasmine.createSpy('ready');
      component.ready.subscribe(spy);
      fixture.detectChanges();
      ready.set(true);
      fixture.detectChanges();
      ready.set(false);
      fixture.detectChanges();
      ready.set(true);
      fixture.detectChanges();
      expect(spy).toHaveBeenCalledTimes(2);
    });
  });

  it('detaches the bridge on destroy', () => {
    fixture.detectChanges();
    fixture.destroy();
    expect(bridge.detach).toHaveBeenCalledTimes(1);
  });
});
