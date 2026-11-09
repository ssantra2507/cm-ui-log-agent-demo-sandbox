import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { ReporTrackDocumentLabel } from 'projects/cm-midas-api/model/reporTrackDocumentLabel';
import {
  CUSTOM_LABEL_PRODUCT,
  LABEL_NUMBER_FIELDS,
  LABEL_PAGE_SIZES,
  LabelInformationModalComponent,
} from './label-information-modal.component';
import { LabelInformationModalTestIds } from './label-information-modal.testids';

describe('LabelInformationModalComponent (legacy LabelInformation.vb)', () => {
  let fixture: ComponentFixture<LabelInformationModalComponent>;
  let component: LabelInformationModalComponent;
  let modalRef: jasmine.SpyObj<BsModalRef>;

  const baseLabel = (): ReporTrackDocumentLabel => ({
    Name: '5160',
    Type: 'Address',
    ProductName: 'Avery',
    IsCustom: false,
    PageSize: 'Letter (8.5 x 11 in)',
    TopMargin: 0.5,
    SideMargin: 0.19,
    Height: 1,
    Width: 2.63,
    VerticalPitch: 1,
    HorizontalPitch: 2.75,
    NumberAcross: 3,
    NumberDown: 10,
  });

  const evt = (detail: unknown): Event => new CustomEvent('symplvalue', { detail });
  const field = (key: string) => LABEL_NUMBER_FIELDS.find((f) => f.key === key)!;
  const byId = (id: string): HTMLElement | null => (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${id}"]`);

  const create = (overrides: Partial<LabelInformationModalComponent> = {}): LabelInformationModalComponent => {
    fixture = TestBed.createComponent(LabelInformationModalComponent);
    const comp = fixture.componentInstance;
    comp.label = baseLabel();
    comp.existingNames = ['5160', 'Mine'];
    Object.assign(comp, overrides);
    fixture.detectChanges();
    return comp;
  };

  const capture = (comp: LabelInformationModalComponent): ReporTrackDocumentLabel[] => {
    const out: ReporTrackDocumentLabel[] = [];
    comp.saved.subscribe((l) => out.push(l));
    return out;
  };

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    await TestBed.configureTestingModule({
      imports: [LabelInformationModalComponent],
      providers: [{ provide: BsModalRef, useValue: modalRef }],
    }).compileComponents();
    component = create();
  });

  describe('init', () => {
    it('Details mode shows a read-only copy of the label', () => {
      expect(component.editable()).toBeFalse();
      expect(component.title()).toBe('Label Information');
      expect(component.working()).toEqual(baseLabel());
      expect(component.working()).not.toBe(component.label!);
    });

    it('New Label mode clears the name, marks custom and is editable', () => {
      const comp = create({ isNew: true });
      expect(comp.editable()).toBeTrue();
      expect(comp.title()).toBe('New Label Entry');
      expect(comp.working().Name).toBe('');
      expect(comp.working().IsCustom).toBeTrue();
      expect(comp.working().Width).toBe(2.63);
    });

    it('New Label mode stays non-editable when read-only', () => {
      expect(create({ isNew: true, readOnly: true }).editable()).toBeFalse();
    });

    it('works with no label', () => {
      expect(create({ label: null }).working()).toEqual({});
    });

    it('exposes the page-size options verbatim', () => {
      expect(component.pageSizeOptions.map((o) => o.key)).toEqual([...LABEL_PAGE_SIZES]);
    });
  });

  describe('numberValue', () => {
    it('returns the member or 0 when unset', () => {
      expect(component.numberValue('Width')).toBe(2.63);
      expect(create({ label: {} }).numberValue('Width')).toBe(0);
    });
  });

  describe('onNumber', () => {
    it('editing a Details value turns the dialog into New Label Entry with a cleared name', () => {
      component.onNumber(field('Width'), evt(3));
      expect(component.editable()).toBeTrue();
      expect(component.working().Name).toBe('');
      expect(component.working().Width).toBe(3);
    });

    it('an unchanged value does nothing', () => {
      component.onNumber(field('Width'), evt(2.63));
      expect(component.editable()).toBeFalse();
      expect(component.working().Name).toBe('5160');
    });

    it('keeps the entered name when already editable', () => {
      const comp = create({ isNew: true });
      comp.onName(evt('Mine2'));
      comp.onNumber(field('Height'), evt(2));
      expect(comp.working().Name).toBe('Mine2');
      expect(comp.working().Height).toBe(2);
    });

    it('clamps negatives to 0 and treats null, undefined and NaN as 0', () => {
      component.onNumber(field('Width'), evt(-4));
      expect(component.working().Width).toBe(0);
      component.onNumber(field('Height'), evt(null));
      expect(component.working().Height).toBe(0);
      component.onNumber(field('TopMargin'), evt(undefined));
      expect(component.working().TopMargin).toBe(0);
      component.onNumber(field('SideMargin'), evt('abc'));
      expect(component.working().SideMargin).toBe(0);
    });

    it('rounds the integer counts', () => {
      component.onNumber(field('NumberAcross'), evt(1.6));
      expect(component.working().NumberAcross).toBe(2);
      component.onNumber(field('NumberDown'), evt(4.4));
      expect(component.working().NumberDown).toBe(4);
    });

    it('is a no-op when read-only', () => {
      const comp = create({ readOnly: true });
      comp.onNumber(field('Width'), evt(9));
      expect(comp.working().Width).toBe(2.63);
      expect(comp.editable()).toBeFalse();
    });
  });

  describe('onPageSize', () => {
    it('a different size turns the dialog into New Label Entry', () => {
      component.onPageSize(evt('A4 (21 x 29.7 cm)'));
      expect(component.working().PageSize).toBe('A4 (21 x 29.7 cm)');
      expect(component.editable()).toBeTrue();
    });

    it('ignores the same size, an empty value and read-only', () => {
      component.onPageSize(evt('Letter (8.5 x 11 in)'));
      component.onPageSize(evt(''));
      component.onPageSize(evt(null));
      expect(component.editable()).toBeFalse();
      const comp = create({ readOnly: true });
      comp.onPageSize(evt('A4 (21 x 29.7 cm)'));
      expect(comp.working().PageSize).toBe('Letter (8.5 x 11 in)');
    });
  });

  describe('onName', () => {
    it('sets the name and forces the custom label identity', () => {
      component.onName(evt('Mine2'));
      expect(component.working()).toEqual(
        jasmine.objectContaining({ Name: 'Mine2', IsCustom: true, Type: 'Custom', ProductName: CUSTOM_LABEL_PRODUCT })
      );
    });

    it('treats a null detail as an empty name', () => {
      component.onName(evt(null));
      expect(component.working().Name).toBe('');
    });
  });

  describe('nameError', () => {
    it('is empty before submit and when not editable', () => {
      const comp = create({ isNew: true });
      expect(comp.nameError()).toBe('');
      component.submitted.set(true);
      expect(component.nameError()).toBe('');
    });

    it('is Required for a blank name after submit', () => {
      const comp = create({ isNew: true });
      comp.onName(evt('   '));
      comp.ok();
      expect(comp.nameError()).toBe('Required');
    });

    it('rejects a duplicate name case-insensitively', () => {
      const comp = create({ isNew: true });
      comp.onName(evt(' mine '));
      comp.ok();
      expect(comp.nameError()).toBe('A label is already defined with the name mine.');
    });

    it('is empty for a unique name and with no existing names', () => {
      const comp = create({ isNew: true, existingNames: null as never });
      comp.onName(evt('Fresh'));
      comp.ok();
      expect(comp.nameError()).toBe('');
    });
  });

  describe('ok', () => {
    it('emits the trimmed custom label and hides', () => {
      const comp = create({ isNew: true });
      const saved = capture(comp);
      comp.onName(evt('  Fresh  '));
      comp.ok();
      expect(saved.length).toBe(1);
      expect(saved[0]).toEqual(jasmine.objectContaining({ Name: 'Fresh', IsCustom: true, Type: 'Custom', ProductName: CUSTOM_LABEL_PRODUCT }));
      expect(modalRef.hide).toHaveBeenCalled();
    });

    it('does not emit or hide when the name is invalid', () => {
      const comp = create({ isNew: true });
      const saved = capture(comp);
      comp.ok();
      expect(comp.submitted()).toBeTrue();
      expect(saved).toEqual([]);
      expect(modalRef.hide).not.toHaveBeenCalled();
    });

    it('is a no-op in Details mode and when read-only', () => {
      const saved = capture(component);
      component.ok();
      expect(component.submitted()).toBeFalse();
      expect(saved).toEqual([]);
      const comp = create({ isNew: true, readOnly: true });
      comp.ok();
      expect(modalRef.hide).not.toHaveBeenCalled();
    });
  });

  describe('preview', () => {
    it('draws at most the top-left 2 x 2 cells scaled to 180', () => {
      const comp = create({
        label: { SideMargin: 1, HorizontalPitch: 3, Width: 2, TopMargin: 0.5, VerticalPitch: 2, Height: 1, NumberAcross: 2, NumberDown: 1 },
      });
      const p = comp.preview();
      const scale = 180 / 6.25;
      expect(p.cells.length).toBe(2);
      expect(p.width).toBeCloseTo(6.25 * scale, 5);
      expect(p.height).toBeCloseTo(1.75 * scale, 5);
      expect(p.cells[0].x).toBeCloseTo(1 * scale, 5);
      expect(p.cells[1].x).toBeCloseTo(4 * scale, 5);
      expect(p.cells[0].y).toBeCloseTo(0.5 * scale, 5);
      expect(p.cells[0].w).toBeCloseTo(2 * scale, 5);
    });

    it('caps big counts at 2 and floors missing counts at 1', () => {
      expect(component.preview().cells.length).toBe(4);
      expect(create({ label: {} }).preview().cells.length).toBe(1);
    });
  });

  it('close hides the modal without emitting', () => {
    const saved = capture(component);
    component.close();
    expect(modalRef.hide).toHaveBeenCalled();
    expect(saved).toEqual([]);
  });

  it('completes the saved emitter on destroy', () => {
    const spy = jasmine.createSpy('complete');
    component.saved.subscribe({ complete: spy });
    fixture.destroy();
    expect(spy).toHaveBeenCalled();
  });

  describe('template', () => {
    it('Details mode shows the name as text, no OK button and a field per number member', () => {
      expect(byId(LabelInformationModalTestIds.name)?.textContent).toContain('5160');
      expect(byId(LabelInformationModalTestIds.ok)).toBeNull();
      LABEL_NUMBER_FIELDS.forEach((f) => expect(byId(`${LabelInformationModalTestIds.field}-${f.key}`)).not.toBeNull());
    });

    it('New Label mode shows the name input, OK, and the Required error after a failed OK', () => {
      const comp = create({ isNew: true });
      expect(byId(LabelInformationModalTestIds.ok)).not.toBeNull();
      byId(LabelInformationModalTestIds.ok)?.click();
      fixture.detectChanges();
      expect(comp.submitted()).toBeTrue();
      expect(byId(LabelInformationModalTestIds.nameError)?.textContent).toContain('Required');
    });

    it('a number symplvalue event edits the label', () => {
      byId(`${LabelInformationModalTestIds.field}-Width`)?.dispatchEvent(evt(5));
      expect(component.working().Width).toBe(5);
    });

    it('dot-matrix labels show the page size as text instead of a dropdown', () => {
      create({ label: { ...baseLabel(), IsDotMatrix: true } });
      const el = byId(LabelInformationModalTestIds.pageSize)!;
      expect(el.tagName.toLowerCase()).toBe('div');
      expect(el.textContent).toContain('Letter');
    });

    it('other labels use the page-size dropdown', () => {
      expect(byId(LabelInformationModalTestIds.pageSize)?.tagName.toLowerCase()).toBe('sympl-dropdown');
      byId(LabelInformationModalTestIds.pageSize)?.dispatchEvent(evt('Mini (4.25 x 5 in)'));
      expect(component.working().PageSize).toBe('Mini (4.25 x 5 in)');
    });

    it('Close and the close icon hide the modal', () => {
      byId(LabelInformationModalTestIds.close)?.click();
      byId(LabelInformationModalTestIds.cancel)?.click();
      expect(modalRef.hide).toHaveBeenCalledTimes(2);
    });
  });
});
