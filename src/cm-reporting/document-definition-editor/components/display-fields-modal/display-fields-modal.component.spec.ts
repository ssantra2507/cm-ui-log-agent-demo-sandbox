import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { wordFieldCode } from '../../services/date-time-formats';
import { DisplayFieldsModalComponent, MAX_DISPLAY_FIELDS } from './display-fields-modal.component';
import { DisplayFieldsModalTestIds } from './display-fields-modal.testids';

describe('DisplayFieldsModalComponent (legacy DocumentKeyFields.vb)', () => {
  let fixture: ComponentFixture<DisplayFieldsModalComponent>;
  let component: DisplayFieldsModalComponent;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let modalService: jasmine.SpyObj<BsModalService>;

  const candidates = [
    { mergeName: 'Patient_Name', displayName: 'Patient Name' },
    { mergeName: 'Admit_Date', displayName: 'Admit Date' },
    { mergeName: 'Facility', displayName: 'Facility' },
    { mergeName: 'Unit', displayName: 'Unit' },
    { mergeName: 'Charge_COL', displayName: 'Charge_COL' },
  ];

  const create = (overrides: Partial<DisplayFieldsModalComponent> = {}): DisplayFieldsModalComponent => {
    fixture = TestBed.createComponent(DisplayFieldsModalComponent);
    const comp = fixture.componentInstance;
    comp.documentName = 'DOC1';
    comp.candidates = candidates;
    Object.assign(comp, overrides);
    fixture.detectChanges();
    return comp;
  };

  const toggle = (index: number, checked: boolean): void =>
    component.onToggle(component.rows()[index], new CustomEvent('symplvalue', { detail: checked }));

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    modalService = jasmine.createSpyObj('BsModalService', ['show']);
    modalService.show.and.returnValue({ content: {}, onHidden: new Subject<void>() } as never);

    await TestBed.configureTestingModule({
      imports: [DisplayFieldsModalComponent],
      providers: [
        { provide: BsModalRef, useValue: modalRef },
        { provide: BsModalService, useValue: modalService },
      ],
    }).compileComponents();
    component = create();
  });

  it('builds a row per candidate and excludes _COL envelope columns', () => {
    expect(component.rows().map((r) => r.mergeName)).toEqual(['Patient_Name', 'Admit_Date', 'Facility', 'Unit']);
    expect(component.rows()[0].field.DisplayName).toBe('Patient Name');
  });

  it('title includes the document name when present', () => {
    expect(component.title()).toBe('Display Fields - DOC1');
    expect(create({ documentName: '' }).title()).toBe('Display Fields');
  });

  it('seeds the selection from keyFields as copies', () => {
    const existing = [{ FieldCode: wordFieldCode('Facility'), DisplayName: 'Facility' }];
    const comp = create({ keyFields: existing });
    expect(comp.selected().length).toBe(1);
    expect(comp.selected()[0]).not.toBe(existing[0]);
    expect(comp.isSelected(comp.rows()[2])).toBeTrue();
  });

  describe('onToggle', () => {
    it('checking adds the field and unchecking removes it', () => {
      toggle(0, true);
      expect(component.selected().map((wf) => wf.DisplayName)).toEqual(['Patient Name']);
      toggle(0, false);
      expect(component.selected()).toEqual([]);
    });

    it('checking an already-selected row does not add it twice', () => {
      toggle(0, true);
      toggle(0, true);
      expect(component.selected().length).toBe(1);
    });

    it('refuses a fourth field with the max-three warning', () => {
      toggle(0, true);
      toggle(1, true);
      toggle(2, true);
      expect(component.atMax()).toBeTrue();
      toggle(3, true);
      expect(component.selected().length).toBe(MAX_DISPLAY_FIELDS);
      const initialState = (modalService.show.calls.mostRecent().args[1] as { initialState: { message: string } }).initialState;
      expect(modalService.show.calls.mostRecent().args[0]).toBe(MessageComponent);
      expect(initialState.message).toBe('Only three display fields can be defined.');
    });

    it('refuses a second field with the same display name', () => {
      const comp = create({
        candidates: [
          { mergeName: 'Patient_Name', displayName: 'Patient Name' },
          { mergeName: 'Patient Name', displayName: 'Patient Name' },
        ],
      });
      comp.onToggle(comp.rows()[0], new CustomEvent('symplvalue', { detail: true }));
      comp.onToggle(comp.rows()[1], new CustomEvent('symplvalue', { detail: true }));
      expect(comp.selected().length).toBe(1);
      expect((modalService.show.calls.mostRecent().args[1] as { initialState: { message: string } }).initialState.message).toBe(
        'Patient Name is already a display field.'
      );
    });

    it('is a no-op when read-only', () => {
      const comp = create({ readOnly: true });
      comp.onToggle(comp.rows()[0], new CustomEvent('symplvalue', { detail: true }));
      expect(comp.selected()).toEqual([]);
    });
  });

  describe('onLabelClick (the label toggles its checkbox)', () => {
    it('selects an unselected row and deselects a selected one', () => {
      component.onLabelClick(component.rows()[0]);
      expect(component.isSelected(component.rows()[0])).toBeTrue();
      component.onLabelClick(component.rows()[0]);
      expect(component.isSelected(component.rows()[0])).toBeFalse();
    });

    it('does nothing when read-only', () => {
      const comp = create({ readOnly: true });
      comp.onLabelClick(comp.rows()[0]);
      expect(comp.selected()).toEqual([]);
    });

    it('does not select an unselected row at max, and shows no warning (its checkbox is disabled)', () => {
      toggle(0, true);
      toggle(1, true);
      toggle(2, true);
      modalService.show.calls.reset();
      component.onLabelClick(component.rows()[3]);
      expect(component.selected().length).toBe(MAX_DISPLAY_FIELDS);
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('still deselects a selected row at max', () => {
      toggle(0, true);
      toggle(1, true);
      toggle(2, true);
      component.onLabelClick(component.rows()[1]);
      expect(component.selected().length).toBe(2);
      expect(component.isSelected(component.rows()[1])).toBeFalse();
    });
  });

  it('onCaption sets the caption on the indexed selected field only', () => {
    toggle(0, true);
    toggle(1, true);
    component.onCaption(1, new CustomEvent('symplvalue', { detail: 'Admitted' }));
    expect(component.selected()[0].DocumentListCaption).toBeFalsy();
    expect(component.selected()[1].DocumentListCaption).toBe('Admitted');
  });

  it('ok emits the selection renumbered 1..n under the _KEYFIELDS list and hides', () => {
    const applied: unknown[] = [];
    component.applied.subscribe((list) => applied.push(list));
    toggle(2, true);
    toggle(0, true);
    component.ok();
    const emitted = applied[0] as { ReportName: string; DocumentListOrder: number; DisplayName: string }[];
    expect(emitted.map((wf) => wf.DocumentListOrder)).toEqual([1, 2]);
    expect(emitted.map((wf) => wf.DisplayName)).toEqual(['Facility', 'Patient Name']);
    expect(emitted.every((wf) => wf.ReportName === 'DOC1_KEYFIELDS')).toBeTrue();
    expect(modalRef.hide).toHaveBeenCalled();
  });

  // `^ ~ \` are invalid in Cache — same `CMValidators.noInvalidCacheCharacters` every other cache-bound
  // text field in the app rejects (common-validator-pattern.md §0, codebase standard).
  it('ok warns and does not apply when a caption contains an invalid cache character', () => {
    toggle(0, true);
    component.onCaption(0, new CustomEvent('symplvalue', { detail: '~^\\' }));
    const spy = jasmine.createSpy('applied');
    component.applied.subscribe(spy);
    component.ok();
    expect(spy).not.toHaveBeenCalled();
    expect(modalRef.hide).not.toHaveBeenCalled();
    expect(modalService.show.calls.mostRecent().args[0]).toBe(MessageComponent);
    const args = modalService.show.calls.mostRecent().args[1] as { initialState: { message: string } };
    expect(args.initialState.message).toContain('Cannot contain ^, ~, or \\');
  });

  it('captionError reports the invalid-character message for the live field', () => {
    toggle(0, true);
    component.onCaption(0, new CustomEvent('symplvalue', { detail: 'a~b' }));
    expect(component.captionError(0)).toBe('Cannot contain ~');
  });

  it('ok is a no-op when read-only', () => {
    const comp = create({ readOnly: true });
    const spy = jasmine.createSpy('applied');
    comp.applied.subscribe(spy);
    modalRef.hide.calls.reset();
    comp.ok();
    expect(spy).not.toHaveBeenCalled();
    expect(modalRef.hide).not.toHaveBeenCalled();
  });

  it('close hides the modal', () => {
    component.close();
    expect(modalRef.hide).toHaveBeenCalled();
  });

  it('template: clicking a field label toggles that row and the count updates', () => {
    const el: HTMLElement = fixture.nativeElement;
    el.querySelector<HTMLElement>('.field-label')?.click();
    fixture.detectChanges();
    expect(component.selected().length).toBe(1);
    expect(el.querySelector(`[data-testid="${DisplayFieldsModalTestIds.count}"]`)?.textContent).toContain(`1/${MAX_DISPLAY_FIELDS}`);
  });

  describe('null and edge inputs (branch coverage)', () => {
    it('treats missing documentName, candidates and keyFields as empty', () => {
      const comp = create({ documentName: undefined as never, candidates: undefined as never, keyFields: undefined as never });
      expect(comp.rows()).toEqual([]);
      expect(comp.selected()).toEqual([]);
      expect(comp.title()).toBe('Display Fields');
    });

    it('ok with no document name uses the bare _KEYFIELDS list name', () => {
      const comp = create({ documentName: undefined as never });
      const applied: { ReportName: string }[][] = [];
      comp.applied.subscribe((list) => applied.push(list as { ReportName: string }[]));
      comp.onToggle(comp.rows()[0], new CustomEvent('symplvalue', { detail: true }));
      comp.ok();
      expect(applied[0][0].ReportName).toBe('_KEYFIELDS');
    });

    it('drops candidates with an empty merge name or a lower-case _col suffix', () => {
      const comp = create({
        candidates: [
          { mergeName: '', displayName: 'Blank' },
          { mergeName: 'Charge_col', displayName: 'Charge_col' },
          { mergeName: 'Unit', displayName: 'Unit' },
        ],
      });
      expect(comp.rows().map((r) => r.mergeName)).toEqual(['Unit']);
    });

    it('matches a stored field to its row case-insensitively', () => {
      const comp = create({ keyFields: [{ FieldCode: wordFieldCode('patient_name'), DisplayName: 'Patient Name' }] });
      expect(comp.isSelected(comp.rows()[0])).toBeTrue();
    });

    it('a stored field without a FieldCode matches no row', () => {
      const comp = create({ keyFields: [{ DisplayName: 'Orphan' }] });
      expect(comp.rows().some((r) => comp.isSelected(r))).toBeFalse();
    });

    it('unchecking a row that is not selected changes nothing', () => {
      toggle(0, false);
      expect(component.selected()).toEqual([]);
    });

    it('an event without a detail counts as unchecked', () => {
      toggle(0, true);
      component.onToggle(component.rows()[0], new CustomEvent('symplvalue'));
      expect(component.selected()).toEqual([]);
    });

    it('a named row is added next to a selected field that has no display name', () => {
      const comp = create({ keyFields: [{ FieldCode: wordFieldCode('Other') }] });
      comp.rows.set([{ mergeName: 'Named', field: { FieldCode: wordFieldCode('Named'), DisplayName: 'Named' } }]);
      comp.onToggle(comp.rows()[0], new CustomEvent('symplvalue', { detail: true }));
      expect(comp.selected().length).toBe(2);
    });

    it('two fields without a display name count as duplicates and the second is refused', () => {
      const comp = create({ keyFields: [{ FieldCode: wordFieldCode('Other') }] });
      comp.rows.set([{ mergeName: 'Nameless', field: { FieldCode: wordFieldCode('Nameless') } }]);
      modalService.show.calls.reset();
      comp.onToggle(comp.rows()[0], new CustomEvent('symplvalue', { detail: true }));
      expect(comp.selected().length).toBe(1);
      expect(modalService.show).toHaveBeenCalled();
    });

    it('a warning modal without an onHidden stream does not throw', () => {
      modalService.show.and.returnValue({ content: {} } as never);
      toggle(0, true);
      toggle(1, true);
      toggle(2, true);
      expect(() => toggle(3, true)).not.toThrow();
      expect(modalService.show).toHaveBeenCalled();
    });

    it('onCaption with no detail stores an empty caption', () => {
      toggle(0, true);
      component.onCaption(0, new CustomEvent('symplvalue'));
      expect(component.selected()[0].DocumentListCaption).toBe('');
    });

    it('onLabelClick on a row that is already selected at max is allowed', () => {
      toggle(0, true);
      toggle(1, true);
      toggle(2, true);
      component.onLabelClick(component.rows()[0]);
      expect(component.selected().length).toBe(2);
    });
  });
});
