import { CommonModule } from '@angular/common';
import { Component, Directive, EventEmitter, forwardRef, inject, Input, NO_ERRORS_SCHEMA, Output, ChangeDetectionStrategy } from '@angular/core';
import { ComponentFixture, fakeAsync, flushMicrotasks, TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  FormGroup,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
  UntypedFormGroup,
} from '@angular/forms';
import { By } from '@angular/platform-browser';

import { BsModalRef, BsModalService, ModalOptions } from 'ngx-bootstrap/modal';
import { Subject } from 'rxjs';

import { DictTerm, SmarTrackDisplayWhere, SmarTrackRulesIndicatorRestrictions } from 'projects/cm-midas-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { DictlookupSelectValueComponent } from 'src/cm-core/modal/dictlookup-select-value/dictlookup-select-value.component';
import { INDICATOR_NOTES_MAX } from 'src/cm-model/indicator-definition';
import { ManualIndicatorDialogComponent } from './manual-indicator-dialog.component';
import { ManualIndicatorDialogTestIds } from './manual-indicator-dialog.testids';

/** Stands in for `cm-text`: a value accessor with no outputs, so `(onblur)` binds as a DOM event. */
@Directive({
  selector: 'cm-text',
  standalone: true,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => StubTextDirective), multi: true }],
})
class StubTextDirective implements ControlValueAccessor {
  writeValue(): void {}
  registerOnChange(): void {}
  registerOnTouched(): void {}
}

/** Stands in for `cm-comment`: a value accessor recording the inputs the side panel's Notes also sets. */
@Directive({
  selector: 'cm-comment',
  standalone: true,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => StubCommentDirective), multi: true }],
})
class StubCommentDirective implements ControlValueAccessor {
  @Input() secure: boolean;
  @Input() override: boolean;
  @Input() commentsCSS: string;
  @Input() viewonly: boolean;
  @Input() inquire: boolean;
  @Input() commentRows: number;
  @Input() maxlength: number;
  value: unknown;
  writeValue(value: unknown): void {
    this.value = value;
  }
  registerOnChange(): void {}
  registerOnTouched(): void {}
}

/** Stands in for `cm-dictionary` (a component, so the `#restrictionDict` query resolves to it), with its `changed` output. */
@Component({
  selector: 'cm-dictionary',
  standalone: true,
  template: '',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => StubDictionaryDirective), multi: true }],
})
class StubDictionaryDirective implements ControlValueAccessor {
  /** When set, the stub starts out already pointing its search at the dialog's lookup. */
  static presetLookup = false;
  @Output() changed = new EventEmitter<DictTerm>();
  openDictionarySearch: unknown;

  constructor() {
    if (StubDictionaryDirective.presetLookup) {
      this.openDictionarySearch = inject(ManualIndicatorDialogComponent)['restrictionLookupFn'];
    }
  }

  writeValue(): void {}
  registerOnChange(): void {}
  registerOnTouched(): void {}
}

const buildForm = (notes = ''): UntypedFormGroup =>
  new FormGroup({
    Header: new FormGroup({
      Name: new FormControl(''),
      Code: new FormControl(''),
      Title: new FormControl(''),
    }),
    Body: new FormGroup({
      DisplaySymbol: new FormControl(''),
      DisplaySymbolWhere: new FormControl(SmarTrackDisplayWhere.After),
      Notes: new FormControl(notes),
    }),
  }) as UntypedFormGroup;

const restriction = (oid: number | null | undefined, name = `R${oid}`): SmarTrackRulesIndicatorRestrictions => ({
  IndicatorRestrictions: { OID: oid, Name: name },
});

describe('ManualIndicatorDialogComponent', () => {
  let component: ManualIndicatorDialogComponent;
  let fixture: ComponentFixture<ManualIndicatorDialogComponent>;
  let form: UntypedFormGroup;
  let modalService: jasmine.SpyObj<BsModalService>;
  let modalHide: Subject<unknown>;
  let lookupContent: Partial<DictlookupSelectValueComponent>;

  const el = (testId: string): HTMLElement =>
    fixture.nativeElement.querySelector(`[data-testid="${testId}"]`) as HTMLElement;

  beforeEach(async () => {
    modalHide = new Subject();
    lookupContent = {};
    modalService = jasmine.createSpyObj<BsModalService>('BsModalService', ['show']);
    modalService.show.and.returnValue({ content: lookupContent, onHide: modalHide } as unknown as BsModalRef);

    await TestBed.configureTestingModule({
      imports: [ManualIndicatorDialogComponent],
      providers: [{ provide: BsModalService, useValue: modalService }],
    })
      .overrideComponent(ManualIndicatorDialogComponent, {
        set: {
          imports: [CommonModule, ReactiveFormsModule, StubTextDirective, StubCommentDirective, StubDictionaryDirective],
          schemas: [NO_ERRORS_SCHEMA],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(ManualIndicatorDialogComponent);
    component = fixture.componentInstance;
    form = buildForm();
    fixture.componentRef.setInput('form', form);
  });

  // ---------------------------------------------------------------------------
  // INITIAL STATE
  // ---------------------------------------------------------------------------

  describe('initial state', () => {
    beforeEach(() => fixture.detectChanges());

    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should expose its test ids', () => {
      expect(component.testIds).toEqual(ManualIndicatorDialogTestIds);
    });

    it('should default its inputs', () => {
      expect(component.title()).toBe('');
      expect(component.typeLabel()).toBe('');
      expect(component.readOnly()).toBeFalse();
      expect(component.canEditRestrictions()).toBeFalse();
      expect(component.restrictions()).toEqual([]);
      expect(component.displayWhere()).toBe(SmarTrackDisplayWhere.After);
      expect(component.saving()).toBeFalse();
      expect(component.errors()).toEqual({});
      expect(component.focusInvalid()).toBeFalse();
      expect(component.canDelete()).toBeFalse();
    });

    it('should list Before then After as display-order options', () => {
      expect(component['displayWhereOptions'].map((o) => o.key)).toEqual([
        SmarTrackDisplayWhere.Before,
        SmarTrackDisplayWhere.After,
      ]);
    });

    it('should expose the notes limit', () => {
      expect(component['notesMax']).toBe(INDICATOR_NOTES_MAX);
    });

    it('should start with an empty restriction picker', () => {
      expect(component['restrictionPicker'].value).toBeNull();
    });
  });

  // ---------------------------------------------------------------------------
  // SIGNAL / RxJS WIRING
  // ---------------------------------------------------------------------------

  describe('type display', () => {
    it('should mirror the typeLabel input', () => {
      fixture.componentRef.setInput('typeLabel', 'Manual Entry');
      fixture.detectChanges();
      expect(component['typeDisplay'].value).toBe('Manual Entry');
    });

    it('should follow a later typeLabel change', () => {
      fixture.componentRef.setInput('typeLabel', 'Manual Entry');
      fixture.detectChanges();
      fixture.componentRef.setInput('typeLabel', 'Other');
      fixture.detectChanges();
      expect(component['typeDisplay'].value).toBe('Other');
    });
  });

  describe('repaint on host form changes', () => {
    it('should mark for check when the form value changes', () => {
      fixture.detectChanges();
      const spy = spyOn(component['cd'], 'markForCheck');
      form.get('Header.Code').setValue('IND-001');
      expect(spy).toHaveBeenCalled();
    });

    it('should mark for check when only the form status changes', () => {
      fixture.detectChanges();
      const spy = spyOn(component['cd'], 'markForCheck');
      form.get('Header.Name').setErrors({ required: true });
      form.updateValueAndValidity();
      expect(spy).toHaveBeenCalled();
    });

    it('should follow a replaced form and stop listening to the old one', () => {
      fixture.detectChanges();
      const next = buildForm();
      fixture.componentRef.setInput('form', next);
      fixture.detectChanges();
      const spy = spyOn(component['cd'], 'markForCheck');

      form.get('Header.Name').setValue('old');
      expect(spy).not.toHaveBeenCalled();

      next.get('Header.Name').setValue('new');
      expect(spy).toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // METHODS
  // ---------------------------------------------------------------------------

  describe('onDisplayWhereChange', () => {
    let emitted: SmarTrackDisplayWhere[];

    beforeEach(() => {
      emitted = [];
      component.displayWhereChange.subscribe((v) => emitted.push(v));
    });

    it('should emit the picked value', () => {
      component['onDisplayWhereChange'](new CustomEvent('symplvalue', { detail: SmarTrackDisplayWhere.Before }));
      expect(emitted).toEqual([SmarTrackDisplayWhere.Before]);
    });

    it('should fall back to After when the event has no detail', () => {
      component['onDisplayWhereChange'](new CustomEvent('symplvalue'));
      expect(emitted).toEqual([SmarTrackDisplayWhere.After]);
    });

    it('should fall back to After for a missing event', () => {
      component['onDisplayWhereChange'](null);
      expect(emitted).toEqual([SmarTrackDisplayWhere.After]);
    });
  });

  describe('onRestrictionPicked', () => {
    let added: DictTerm[];

    beforeEach(() => {
      added = [];
      component.restrictionAdded.subscribe((t) => added.push(t));
    });

    it('should ignore a missing term', () => {
      component['onRestrictionPicked'](null);
      expect(added).toEqual([]);
    });

    it('should ignore a term without an OID', () => {
      component['onRestrictionPicked']({ Name: 'x' } as DictTerm);
      expect(added).toEqual([]);
    });

    it('should ignore the blank term (OID 0)', () => {
      component['onRestrictionPicked']({ OID: 0 } as DictTerm);
      expect(added).toEqual([]);
    });

    it('should ignore a negative OID', () => {
      component['onRestrictionPicked']({ OID: -1 } as DictTerm);
      expect(added).toEqual([]);
    });

    it('should emit a real term and clear the picker afterwards', fakeAsync(() => {
      component['restrictionPicker'].setValue({ OID: 5, Name: 'Five' } as DictTerm);
      component['onRestrictionPicked']({ OID: 5, Name: 'Five' } as DictTerm);

      expect(added).toEqual([{ OID: 5, Name: 'Five' } as DictTerm]);
      // Deferred to a microtask, not cleared synchronously.
      expect(component['restrictionPicker'].value).toEqual({ OID: 5, Name: 'Five' } as DictTerm);
      flushMicrotasks();
      expect(component['restrictionPicker'].value).toBeNull();
    }));
  });

  describe('openRestrictionLookup', () => {
    let added: DictTerm[];
    let removed: number[];

    /** Closes the lookup as Save (default) or X with the given checked set. */
    const closeLookup = (selectedData: DictTerm[], isClosedByXButton = false): void => {
      lookupContent.selectedData = selectedData;
      lookupContent.isClosedByXButton = isClosedByXButton;
      modalHide.next(null);
    };

    beforeEach(() => {
      added = [];
      removed = [];
      component.restrictionAdded.subscribe((t) => added.push(t));
      component.restrictionRemoved.subscribe((oid) => removed.push(oid));
      fixture.componentRef.setInput('canEditRestrictions', true);
      fixture.componentRef.setInput('restrictions', [restriction(1), restriction(null), restriction(2)]);
    });

    it('should not open when restrictions are not editable', () => {
      fixture.componentRef.setInput('canEditRestrictions', false);
      component['openRestrictionLookup']();
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('should not open when read-only', () => {
      fixture.componentRef.setInput('readOnly', true);
      component['openRestrictionLookup']();
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('should open the restriction dictionary in multiple mode with the listed OIDs pre-checked', () => {
      component['openRestrictionLookup']();
      const [modalType, options] = modalService.show.calls.mostRecent().args as [
        unknown,
        ModalOptions<DictlookupSelectValueComponent>,
      ];
      expect(modalType).toBe(DictlookupSelectValueComponent);
      expect(options.initialState.dictionary).toBe(DictionaryEnum.IndicatorRestriction);
      expect(options.initialState.selectionMode).toBe('multiple');
      expect(options.initialState.ignoreList).toEqual([1, 2]);
    });

    it('should emit added for new terms and removed for unchecked ones on Save', () => {
      component['openRestrictionLookup']();
      closeLookup([
        { OID: 2, Name: 'R2' },
        { OID: '3' as unknown as number, Name: 'Three' },
      ] as DictTerm[]);
      expect(added).toEqual([{ OID: 3, Name: 'Three' } as DictTerm]);
      expect(removed).toEqual([1]);
    });

    it('should skip terms without a real OID', () => {
      component['openRestrictionLookup']();
      closeLookup([{ OID: 1 }, { OID: 2 }, { OID: 0 }, { Name: 'x' }] as DictTerm[]);
      expect(added).toEqual([]);
      expect(removed).toEqual([]);
    });

    it("should report a removal with the row's own OID value, even when it is a string", () => {
      fixture.componentRef.setInput('restrictions', [restriction('5' as unknown as number), restriction(2)]);
      component['openRestrictionLookup']();
      closeLookup([{ OID: 2 }] as DictTerm[]);
      expect(removed).toEqual(['5' as unknown as number]);
      expect(added).toEqual([]);
    });

    it('should remove every listed restriction when Done is clicked with nothing checked', () => {
      component['openRestrictionLookup']();
      closeLookup([]);
      expect(removed).toEqual([1, 2]);
    });

    it('should ignore the duplicate string/number entries the lookup returns for pre-checked rows', () => {
      component['openRestrictionLookup']();
      closeLookup([{ OID: '1' as unknown as number }, { OID: 1 }, { OID: 2 }, { OID: '2' as unknown as number }] as DictTerm[]);
      expect(added).toEqual([]);
      expect(removed).toEqual([]);
    });

    it('should treat a Save with no selection data as nothing checked', () => {
      component['openRestrictionLookup']();
      lookupContent.selectedData = undefined;
      lookupContent.isClosedByXButton = false;
      modalHide.next(null);
      expect(added).toEqual([]);
      expect(removed).toEqual([1, 2]);
    });

    it('should change nothing when closed with X', () => {
      component['openRestrictionLookup']();
      closeLookup([{ OID: 9, Name: 'Nine' }] as DictTerm[], true);
      expect(added).toEqual([]);
      expect(removed).toEqual([]);
    });
  });

  describe('backdrop', () => {
    let cancelled: number;
    let backdrop: HTMLElement;
    let dialog: HTMLElement;

    const mouse = (type: string, target: HTMLElement, currentTarget: HTMLElement): MouseEvent =>
      ({ type, target, currentTarget }) as unknown as MouseEvent;

    beforeEach(() => {
      fixture.detectChanges();
      cancelled = 0;
      component.cancelled.subscribe(() => cancelled++);
      backdrop = el(ManualIndicatorDialogTestIds.manualBackdrop);
      dialog = el(ManualIndicatorDialogTestIds.manualDialog);
    });

    it('should cancel when the press and the click are both on the backdrop', () => {
      component['onBackdropMouseDown'](mouse('mousedown', backdrop, backdrop));
      component['onBackdropClick'](mouse('click', backdrop, backdrop));
      expect(cancelled).toBe(1);
    });

    it('should not cancel when the press started inside the dialog', () => {
      component['onBackdropMouseDown'](mouse('mousedown', dialog, backdrop));
      component['onBackdropClick'](mouse('click', backdrop, backdrop));
      expect(cancelled).toBe(0);
    });

    it('should not cancel when the click lands inside the dialog', () => {
      component['onBackdropMouseDown'](mouse('mousedown', backdrop, backdrop));
      component['onBackdropClick'](mouse('click', dialog, backdrop));
      expect(cancelled).toBe(0);
    });

    it('should not cancel a click with no press before it', () => {
      component['onBackdropClick'](mouse('click', backdrop, backdrop));
      expect(cancelled).toBe(0);
    });

    it('should reset the press after each click', () => {
      component['onBackdropMouseDown'](mouse('mousedown', backdrop, backdrop));
      component['onBackdropClick'](mouse('click', backdrop, backdrop));
      component['onBackdropClick'](mouse('click', backdrop, backdrop));
      expect(cancelled).toBe(1);
      expect(component['backdropPressed']).toBeFalse();
    });

    it('should cancel from real DOM events on the backdrop', () => {
      backdrop.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      backdrop.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      expect(cancelled).toBe(1);
    });

    it('should not cancel from real DOM events inside the dialog', () => {
      dialog.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      dialog.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      expect(cancelled).toBe(0);
    });
  });

  // ---------------------------------------------------------------------------
  // TEMPLATE
  // ---------------------------------------------------------------------------

  describe('template', () => {
    it('should render the title', () => {
      fixture.componentRef.setInput('title', 'New Manual Entry Indicator');
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('#manualIndicatorTitle').textContent.trim()).toBe(
        'New Manual Entry Indicator'
      );
      expect(el(ManualIndicatorDialogTestIds.manualTitle).textContent.trim()).toBe('New Manual Entry Indicator');
    });

    it('should emit cancelled from the close icon', () => {
      fixture.detectChanges();
      let cancelled = 0;
      component.cancelled.subscribe(() => cancelled++);
      el(ManualIndicatorDialogTestIds.manualClose).dispatchEvent(new Event('click'));
      expect(cancelled).toBe(1);
    });

    it('should emit cancelled from the Cancel button', () => {
      fixture.detectChanges();
      let cancelled = 0;
      component.cancelled.subscribe(() => cancelled++);
      el(ManualIndicatorDialogTestIds.manualCancel).dispatchEvent(new Event('click'));
      expect(cancelled).toBe(1);
    });

    it('should emit saved from the Save button', () => {
      fixture.detectChanges();
      let saved = 0;
      component.saved.subscribe(() => saved++);
      el(ManualIndicatorDialogTestIds.manualSave).dispatchEvent(new Event('click'));
      expect(saved).toBe(1);
    });

    describe('Help and Delete', () => {
      it('should emit help from the Help button', () => {
        fixture.detectChanges();
        let help = 0;
        component.help.subscribe(() => help++);
        el(ManualIndicatorDialogTestIds.manualHelp).dispatchEvent(new Event('click'));
        expect(help).toBe(1);
      });

      it('should show Delete disabled on create, and not emit', () => {
        fixture.detectChanges();
        let deleted = 0;
        component.deleted.subscribe(() => deleted++);
        expect(el(ManualIndicatorDialogTestIds.manualDelete).hasAttribute('disabled')).toBeTrue();
        el(ManualIndicatorDialogTestIds.manualDelete).dispatchEvent(new Event('click'));
        expect(deleted).toBe(0);
      });

      it('should enable Delete and emit when it is offered', () => {
        fixture.componentRef.setInput('canDelete', true);
        fixture.detectChanges();
        let deleted = 0;
        component.deleted.subscribe(() => deleted++);
        expect(el(ManualIndicatorDialogTestIds.manualDelete).hasAttribute('disabled')).toBeFalse();
        el(ManualIndicatorDialogTestIds.manualDelete).dispatchEvent(new Event('click'));
        expect(deleted).toBe(1);
      });

      it('should keep Delete disabled when read-only, even if offered', () => {
        fixture.componentRef.setInput('canDelete', true);
        fixture.componentRef.setInput('readOnly', true);
        fixture.detectChanges();
        let deleted = 0;
        component.deleted.subscribe(() => deleted++);
        expect(el(ManualIndicatorDialogTestIds.manualDelete).hasAttribute('disabled')).toBeTrue();
        el(ManualIndicatorDialogTestIds.manualDelete).dispatchEvent(new Event('click'));
        expect(deleted).toBe(0);
      });
    });

    it('should hide Save when read-only', () => {
      fixture.componentRef.setInput('readOnly', true);
      fixture.detectChanges();
      expect(el(ManualIndicatorDialogTestIds.manualSave)).toBeNull();
      expect(el(ManualIndicatorDialogTestIds.manualCancel)).not.toBeNull();
    });

    it('should disable Save while saving', () => {
      fixture.componentRef.setInput('saving', true);
      fixture.detectChanges();
      expect(el(ManualIndicatorDialogTestIds.manualSave).hasAttribute('disabled')).toBeTrue();
    });

    it('should not disable Save when not saving', () => {
      fixture.detectChanges();
      expect(el(ManualIndicatorDialogTestIds.manualSave).hasAttribute('disabled')).toBeFalse();
    });

    it('should emit the blur outputs from the header fields', () => {
      fixture.detectChanges();
      const calls: string[] = [];
      component.nameBlur.subscribe(() => calls.push('name'));
      component.codeBlur.subscribe(() => calls.push('code'));
      component.titleBlur.subscribe(() => calls.push('title'));

      el(ManualIndicatorDialogTestIds.name).dispatchEvent(new CustomEvent('onblur'));
      el(ManualIndicatorDialogTestIds.code).dispatchEvent(new CustomEvent('onblur'));
      el(ManualIndicatorDialogTestIds.title).dispatchEvent(new CustomEvent('onblur'));

      expect(calls).toEqual(['name', 'code', 'title']);
    });

    it('should emit displayWhereChange from the radio group', () => {
      fixture.detectChanges();
      const emitted: SmarTrackDisplayWhere[] = [];
      component.displayWhereChange.subscribe((v) => emitted.push(v));
      el(ManualIndicatorDialogTestIds.displayWhere).dispatchEvent(
        new CustomEvent('symplvalue', { detail: SmarTrackDisplayWhere.Before })
      );
      expect(emitted).toEqual([SmarTrackDisplayWhere.Before]);
    });

    it('should mark the radio group disabled only when read-only', () => {
      fixture.detectChanges();
      expect(el(ManualIndicatorDialogTestIds.displayWhere).hasAttribute('disabled')).toBeFalse();
      fixture.componentRef.setInput('readOnly', true);
      fixture.detectChanges();
      expect(el(ManualIndicatorDialogTestIds.displayWhere).hasAttribute('disabled')).toBeTrue();
    });

    it('should emit restrictionAdded when the lookup picks a term', () => {
      fixture.detectChanges();
      const added: DictTerm[] = [];
      component.restrictionAdded.subscribe((t) => added.push(t));
      const lookup = fixture.debugElement.query(By.directive(StubDictionaryDirective)).injector.get(StubDictionaryDirective);
      lookup.changed.emit({ OID: 3, Name: 'Three' } as DictTerm);
      expect(added).toEqual([{ OID: 3, Name: 'Three' } as DictTerm]);
    });

    it("should point the restriction dictionary's search at the multi-select lookup", () => {
      fixture.componentRef.setInput('canEditRestrictions', true);
      fixture.detectChanges();
      const dict = component['restrictionDict']() as unknown as { openDictionarySearch: (...args: unknown[]) => void };
      expect(dict.openDictionarySearch).toBe(component['restrictionLookupFn']);

      dict.openDictionarySearch(undefined, undefined, 'abc');
      const options = modalService.show.calls.mostRecent().args[1] as ModalOptions<DictlookupSelectValueComponent>;
      expect(modalService.show.calls.mostRecent().args[0]).toBe(DictlookupSelectValueComponent);
      expect(options.initialState.seedValue).toBe('abc');
    });

    it('should leave a dictionary that already uses the multi-select lookup untouched', () => {
      StubDictionaryDirective.presetLookup = true;
      try {
        // A fresh dialog, so the stub is constructed while the preset is on.
        fixture.destroy();
        fixture = TestBed.createComponent(ManualIndicatorDialogComponent);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('form', buildForm());
        fixture.detectChanges();
        const dict = component['restrictionDict']() as unknown as StubDictionaryDirective;
        expect(dict).toBe(fixture.debugElement.query(By.directive(StubDictionaryDirective)).componentInstance);
        expect(dict.openDictionarySearch).toBe(component['restrictionLookupFn']);
      } finally {
        StubDictionaryDirective.presetLookup = false;
      }
    });

    describe('restriction chips', () => {
      it('should render no chips when there are no restrictions', () => {
        fixture.detectChanges();
        expect(el(ManualIndicatorDialogTestIds.restrictionChips)).toBeNull();
      });

      it('should render one chip per restriction', () => {
        fixture.componentRef.setInput('restrictions', [restriction(1), restriction(2)]);
        fixture.detectChanges();
        expect(el(`${ManualIndicatorDialogTestIds.restrictionChip}-0`)).not.toBeNull();
        expect(el(`${ManualIndicatorDialogTestIds.restrictionChip}-1`)).not.toBeNull();
        expect(el(`${ManualIndicatorDialogTestIds.restrictionChip}-2`)).toBeNull();
        expect(el(`${ManualIndicatorDialogTestIds.restrictionName}-1`).textContent.trim()).toBe('R2');
      });

      it('should show the selected count', () => {
        fixture.componentRef.setInput('restrictions', [restriction(1), restriction(2)]);
        fixture.detectChanges();
        expect(el(ManualIndicatorDialogTestIds.restrictionCount).textContent.trim()).toBe('2 selected');
      });

      it('should emit restrictionRemoved with the removed card OID', () => {
        fixture.componentRef.setInput('restrictions', [restriction(1), restriction(2)]);
        fixture.detectChanges();
        const removed: number[] = [];
        component.restrictionRemoved.subscribe((oid) => removed.push(oid));
        el(`${ManualIndicatorDialogTestIds.restrictionRemove}-1`).click();
        expect(removed).toEqual([2]);
      });

      it('should not emit for a card without an OID', () => {
        fixture.componentRef.setInput('restrictions', [restriction(null, 'none')]);
        fixture.detectChanges();
        const removed: number[] = [];
        component.restrictionRemoved.subscribe((oid) => removed.push(oid));
        el(`${ManualIndicatorDialogTestIds.restrictionRemove}-0`).click();
        expect(removed).toEqual([]);
      });

      it('should hide the remove icon when read-only', () => {
        fixture.componentRef.setInput('restrictions', [restriction(1)]);
        fixture.componentRef.setInput('readOnly', true);
        fixture.detectChanges();
        expect(el(`${ManualIndicatorDialogTestIds.restrictionChip}-0`)).not.toBeNull();
        expect(el(`${ManualIndicatorDialogTestIds.restrictionRemove}-0`)).toBeNull();
      });
    });

    describe('validation messages', () => {
      const messages = (): string[] =>
        Array.from(fixture.nativeElement.querySelectorAll('.text-invalid') as NodeListOf<HTMLElement>).map((e) =>
          e.textContent.trim()
        );

      it('should render nothing when there are no errors', () => {
        fixture.detectChanges();
        expect(messages()).toEqual([]);
      });

      it('should render each provided message', () => {
        fixture.componentRef.setInput('errors', {
          name: 'Indicator name is required',
          code: 'Code is required',
          title: 'Title error',
          displaySymbol: 'Symbol error',
        });
        fixture.detectChanges();
        expect(messages()).toEqual([
          'Indicator name is required',
          'Code is required',
          'Title error',
          'Symbol error',
        ]);
        expect(el(ManualIndicatorDialogTestIds.nameError).textContent.trim()).toBe('Indicator name is required');
        expect(el(ManualIndicatorDialogTestIds.codeError).textContent.trim()).toBe('Code is required');
        expect(el(ManualIndicatorDialogTestIds.titleError).textContent.trim()).toBe('Title error');
        expect(el(ManualIndicatorDialogTestIds.displaySymbolError).textContent.trim()).toBe('Symbol error');
      });

      it('should give each errored field the red invalid border, and only those', () => {
        const cmclass = (testId: string): string => (el(testId) as unknown as { cmclass: string }).cmclass;
        fixture.detectChanges();
        expect(cmclass(ManualIndicatorDialogTestIds.name)).toBe('');
        fixture.componentRef.setInput('errors', { name: 'Required', displaySymbol: 'Symbol error' });
        fixture.detectChanges();
        expect(cmclass(ManualIndicatorDialogTestIds.name)).toBe('form-icon-field-invalid');
        expect(cmclass(ManualIndicatorDialogTestIds.displaySymbol)).toBe('form-icon-field-invalid');
        expect(cmclass(ManualIndicatorDialogTestIds.code)).toBe('');
        expect(cmclass(ManualIndicatorDialogTestIds.title)).toBe('');
        fixture.componentRef.setInput('errors', { code: 'Code is required', title: 'Title error' });
        fixture.detectChanges();
        expect(cmclass(ManualIndicatorDialogTestIds.name)).toBe('');
        expect(cmclass(ManualIndicatorDialogTestIds.code)).toBe('form-icon-field-invalid');
        expect(cmclass(ManualIndicatorDialogTestIds.title)).toBe('form-icon-field-invalid');
      });

      it('should leave the notes error to cm-comment, as the side panel does', () => {
        fixture.componentRef.setInput('errors', { notes: 'Notes error' });
        fixture.detectChanges();
        expect(messages()).toEqual([]);
      });

      it('should render only the messages that are set', () => {
        fixture.componentRef.setInput('errors', { code: 'Code is required' });
        fixture.detectChanges();
        expect(messages()).toEqual(['Code is required']);
      });
    });

    describe('notes', () => {
      const notes = (): StubCommentDirective =>
        fixture.debugElement
          .query(By.css(`[data-testid="${ManualIndicatorDialogTestIds.notes}"]`))
          .injector.get(StubCommentDirective);

      it('should render cm-comment configured as the side panel Notes', () => {
        fixture.detectChanges();
        const comment = notes();
        expect(el(ManualIndicatorDialogTestIds.notes).tagName.toLowerCase()).toBe('cm-comment');
        expect(el(ManualIndicatorDialogTestIds.notes).id).toBe('manualIndicatorNotes');
        expect(comment.secure).toBeFalse();
        expect(comment.override).toBeFalse();
        expect(comment.commentsCSS).toBe('form-control');
        expect(comment.commentRows).toBe(4);
        expect(comment.maxlength).toBe(INDICATOR_NOTES_MAX);
        expect(comment.viewonly).toBeFalse();
        expect(comment.inquire).toBeFalse();
      });

      it('should be view-only when the dialog is read-only', () => {
        fixture.componentRef.setInput('readOnly', true);
        fixture.detectChanges();
        expect(notes().viewonly).toBeTrue();
        expect(notes().inquire).toBeTrue();
      });

      it('should bind to the Body.Notes control', () => {
        form.get('Body.Notes').setValue('hello');
        fixture.detectChanges();
        expect(notes().value).toBe('hello');
      });
    });
  });
});
