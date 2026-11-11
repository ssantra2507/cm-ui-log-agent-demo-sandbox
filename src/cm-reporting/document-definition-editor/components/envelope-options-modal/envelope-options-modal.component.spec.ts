import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalRef } from 'ngx-bootstrap/modal';
import {
  CUSTOM_ENVELOPE_SIZE,
  DEFAULT_ENVELOPE_SIZE,
  ENVELOPE_HEIGHT_MIN,
  ENVELOPE_HEIGHT_ZERO,
  ENVELOPE_SIZES,
  ENVELOPE_WIDTH_MIN,
  ENVELOPE_WIDTH_ZERO,
} from '../../services/envelope-sizes';
import { EnvelopeOptionsModalComponent, EnvelopeOptionsResult } from './envelope-options-modal.component';
import { EnvelopeOptionsModalTestIds } from './envelope-options-modal.testids';

describe('EnvelopeOptionsModalComponent (legacy EnvelopeOptions.vb)', () => {
  let fixture: ComponentFixture<EnvelopeOptionsModalComponent>;
  let component: EnvelopeOptionsModalComponent;
  let modalRef: jasmine.SpyObj<BsModalRef>;

  const evt = (detail: unknown): Event => new CustomEvent('symplvalue', { detail });
  const byId = (id: string): HTMLElement | null => (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${id}"]`);

  const create = (overrides: Partial<EnvelopeOptionsModalComponent> = {}): EnvelopeOptionsModalComponent => {
    fixture = TestBed.createComponent(EnvelopeOptionsModalComponent);
    const comp = fixture.componentInstance;
    Object.assign(comp, overrides);
    fixture.detectChanges();
    return comp;
  };

  const captureApplied = (comp: EnvelopeOptionsModalComponent): EnvelopeOptionsResult[] => {
    const out: EnvelopeOptionsResult[] = [];
    comp.applied.subscribe((r) => out.push(r));
    return out;
  };

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    await TestBed.configureTestingModule({
      imports: [EnvelopeOptionsModalComponent],
      providers: [{ provide: BsModalRef, useValue: modalRef }],
    }).compileComponents();
    component = create();
  });

  describe('init', () => {
    it('defaults to the default size with empty dimensions', () => {
      expect(component.selected()).toBe(DEFAULT_ENVELOPE_SIZE);
      expect(component.widthValue()).toBeNull();
      expect(component.heightValue()).toBeNull();
      expect(component.isCustom()).toBeFalse();
    });

    it('builds one option per legacy size with the size text as secondary text', () => {
      expect(component.options.length).toBe(ENVELOPE_SIZES.length);
      expect(component.options[0]).toEqual({ key: ENVELOPE_SIZES[0].name, text: ENVELOPE_SIZES[0].name, secondaryText: ENVELOPE_SIZES[0].sizeText });
    });

    it('restores a stored known size and positive dimensions', () => {
      const comp = create({ envelopeSize: CUSTOM_ENVELOPE_SIZE, width: 7, height: 5 });
      expect(comp.selected()).toBe(CUSTOM_ENVELOPE_SIZE);
      expect(comp.isCustom()).toBeTrue();
      expect(comp.widthValue()).toBe(7);
      expect(comp.heightValue()).toBe(5);
    });

    it('falls back to the default size for an unknown stored size', () => {
      expect(create({ envelopeSize: 'Nonsense' }).selected()).toBe(DEFAULT_ENVELOPE_SIZE);
    });
  });

  describe('onSizeChanged', () => {
    it('selects a known size by string key', () => {
      component.onSizeChanged(evt('B5'));
      expect(component.selected()).toBe('B5');
    });

    it('ignores unknown keys and non string/number details', () => {
      component.onSizeChanged(evt('Nope'));
      component.onSizeChanged(evt({}));
      component.onSizeChanged(evt(null));
      expect(component.selected()).toBe(DEFAULT_ENVELOPE_SIZE);
    });

    it('ignores changes when read-only', () => {
      const comp = create({ readOnly: true });
      comp.onSizeChanged(evt('B5'));
      expect(comp.selected()).toBe(DEFAULT_ENVELOPE_SIZE);
    });
  });

  describe('onSizeDoubleClick', () => {
    it('accepts a fixed size immediately', () => {
      const applied = captureApplied(component);
      component.onSizeDoubleClick(evt('B5'));
      expect(applied.length).toBe(1);
      expect(applied[0].envelopeSize).toBe('B5');
      expect(modalRef.hide).toHaveBeenCalled();
    });

    it('does not accept the custom size', () => {
      const applied = captureApplied(component);
      component.onSizeDoubleClick(evt(CUSTOM_ENVELOPE_SIZE));
      expect(component.isCustom()).toBeTrue();
      expect(applied).toEqual([]);
      expect(modalRef.hide).not.toHaveBeenCalled();
    });
  });

  describe('onNumber', () => {
    it('stores numbers per target', () => {
      component.onNumber('width', evt(7.5));
      component.onNumber('height', evt('5'));
      expect(component.widthValue()).toBe(7.5);
      expect(component.heightValue()).toBe(5);
    });

    it('stores null for null, undefined and empty string', () => {
      component.onNumber('width', evt(7));
      component.onNumber('width', evt(null));
      expect(component.widthValue()).toBeNull();
      component.onNumber('width', evt(7));
      component.onNumber('width', evt(undefined));
      expect(component.widthValue()).toBeNull();
      component.onNumber('height', evt(7));
      component.onNumber('height', evt(''));
      expect(component.heightValue()).toBeNull();
    });
  });

  describe('custom size validation', () => {
    beforeEach(() => component.onSizeChanged(evt(CUSTOM_ENVELOPE_SIZE)));

    it('shows no errors before submit', () => {
      expect(component.widthError()).toBe('');
      expect(component.heightError()).toBe('');
    });

    it('reports Required when both empty after submit', () => {
      component.ok();
      expect(component.widthError()).toBe('Required');
      expect(component.heightError()).toBe('Required');
    });

    it('reports the zero messages', () => {
      component.onNumber('width', evt(0));
      component.onNumber('height', evt(0));
      component.ok();
      expect(component.widthError()).toBe(ENVELOPE_WIDTH_ZERO);
      expect(component.heightError()).toBe(ENVELOPE_HEIGHT_ZERO);
    });

    it('reports the minimum messages below 6.4 x 4.0', () => {
      component.onNumber('width', evt(6.3));
      component.onNumber('height', evt(3.9));
      component.ok();
      expect(component.widthError()).toBe(ENVELOPE_WIDTH_MIN);
      expect(component.heightError()).toBe(ENVELOPE_HEIGHT_MIN);
    });

    it('accepts exactly the minimums', () => {
      component.onNumber('width', evt(6.4));
      component.onNumber('height', evt(4));
      component.ok();
      expect(component.widthError()).toBe('');
      expect(component.heightError()).toBe('');
    });

    it('blocks apply while invalid and renders the error text', () => {
      const applied = captureApplied(component);
      component.ok();
      fixture.detectChanges();
      expect(applied).toEqual([]);
      expect(modalRef.hide).not.toHaveBeenCalled();
      expect(byId(EnvelopeOptionsModalTestIds.widthError)?.textContent).toContain('Required');
      expect(byId(EnvelopeOptionsModalTestIds.heightError)?.textContent).toContain('Required');
    });

    it('applies the typed custom dimensions', () => {
      const applied = captureApplied(component);
      component.onNumber('width', evt(8));
      component.onNumber('height', evt(5));
      component.ok();
      expect(applied).toEqual([{ envelopeSize: CUSTOM_ENVELOPE_SIZE, height: 5, width: 8 }]);
      expect(modalRef.hide).toHaveBeenCalled();
    });
  });

  describe('ok', () => {
    it('does not validate dimensions for a fixed size and keeps the original height/width', () => {
      const comp = create({ envelopeSize: 'B5', height: 3, width: 4 });
      const applied = captureApplied(comp);
      comp.ok();
      expect(applied).toEqual([{ envelopeSize: 'B5', height: 3, width: 4 }]);
      expect(comp.widthError()).toBe('');
    });

    it('is a no-op when read-only', () => {
      const comp = create({ readOnly: true });
      const applied = captureApplied(comp);
      comp.ok();
      expect(applied).toEqual([]);
      expect(comp.submitted()).toBeFalse();
      expect(modalRef.hide).not.toHaveBeenCalled();
    });
  });

  it('close hides the modal', () => {
    component.close();
    expect(modalRef.hide).toHaveBeenCalled();
  });

  it('completes the applied emitter on destroy', () => {
    const spy = jasmine.createSpy('complete');
    component.applied.subscribe({ complete: spy });
    fixture.destroy();
    expect(spy).toHaveBeenCalled();
  });

  describe('template', () => {
    it('shows width/height fields only for the custom size', () => {
      expect(byId(EnvelopeOptionsModalTestIds.width)).toBeNull();
      component.onSizeChanged(evt(CUSTOM_ENVELOPE_SIZE));
      fixture.detectChanges();
      expect(byId(EnvelopeOptionsModalTestIds.width)).not.toBeNull();
      expect(byId(EnvelopeOptionsModalTestIds.height)).not.toBeNull();
    });

    it('hides the OK button when read-only but keeps Close', () => {
      expect(byId(EnvelopeOptionsModalTestIds.ok)).not.toBeNull();
      create({ readOnly: true });
      expect(byId(EnvelopeOptionsModalTestIds.ok)).toBeNull();
      expect(byId(EnvelopeOptionsModalTestIds.cancel)).not.toBeNull();
    });

    it('OK, Close and the close icon invoke their handlers', () => {
      byId(EnvelopeOptionsModalTestIds.close)?.click();
      byId(EnvelopeOptionsModalTestIds.cancel)?.click();
      expect(modalRef.hide).toHaveBeenCalledTimes(2);
      byId(EnvelopeOptionsModalTestIds.ok)?.click();
      expect(modalRef.hide).toHaveBeenCalledTimes(3);
    });

    it('the sizes list change event selects a size', () => {
      byId(EnvelopeOptionsModalTestIds.sizes)?.dispatchEvent(new CustomEvent('change', { detail: 'C5' }));
      expect(component.selected()).toBe('C5');
    });
  });
});
