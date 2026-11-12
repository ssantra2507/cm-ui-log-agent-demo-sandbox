import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component, forwardRef, NO_ERRORS_SCHEMA, ChangeDetectionStrategy } from '@angular/core';
import { AbstractControl, ControlValueAccessor, NG_VALUE_ACCESSOR, ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CMValidators } from 'src/cm-core/classes/validators';
import { QREvent } from 'src/cm-model/public-api';

import { SummaryActionsComponent } from './summary-actions.component';

/** Mock ControlValueAccessor component to satisfy formControlName bindings in the template */
@Component({
  selector: 'cm-date, cm-dictionary, cm-dictionarylocal, cm-comment',
  template: '',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => MockControlValueAccessorComponent), multi: true },
  ],
})
class MockControlValueAccessorComponent implements ControlValueAccessor {
  writeValue() {}
  registerOnChange() {}
  registerOnTouched() {}
}

describe('SummaryActionsComponent', () => {
  let component: SummaryActionsComponent;
  let fixture: ComponentFixture<SummaryActionsComponent>;
  let fb: UntypedFormBuilder;
  let modalServiceMock: jasmine.SpyObj<BsModalService>;

  const customValidators = new CMValidators();

  /** Helper: build an Actions FormArray */
  function buildActions(count: number, overrides: Record<string, unknown>[] = []): UntypedFormArray {
    const rows = [];
    for (let i = 0; i < count; i++) {
      const row = fb.group({
        Physician: [''],
        ActionDate: ['', customValidators.dateSyntaxValidator()],
        FinalDisposition: [''],
        StdOfCare: [''],
        MajorIssue: [''],
      });
      if (overrides[i]) {
        row.patchValue(overrides[i]);
      }
      rows.push(row);
    }
    return fb.array(rows);
  }

  /** Helper: build an Events FormArray */
  function buildEvents(actionCounts: number[][], actionOverrides: Record<string, unknown>[][] = []): UntypedFormArray {
    const events = actionCounts.map((actionRows, idx) => {
      return fb.group({
        Event: [''],
        Outcome: [''],
        Actions: buildActions(actionRows.length || 1, actionOverrides[idx] || []),
      });
    });
    return fb.array(events);
  }

  /** Helper: build a full theForm */
  function buildForm(actionCounts: number[][] = [[1]], actionOverrides: Record<string, unknown>[][] = []): UntypedFormGroup {
    return fb.group({
      Events: buildEvents(actionCounts, actionOverrides),
    });
  }

  /** Helper: get Actions FormArray for a specific event row */
  function getActions(eventIdx = 0): UntypedFormArray {
    const events = component.theForm.get('Events') as UntypedFormArray;
    return events.controls[eventIdx].get('Actions') as UntypedFormArray;
  }

  /** Helper: get a specific action row FormGroup */
  function getActionRow(actionIdx = 0, eventIdx = 0): UntypedFormGroup {
    return getActions(eventIdx).controls[actionIdx] as UntypedFormGroup;
  }

  beforeEach(async () => {
    modalServiceMock = jasmine.createSpyObj('BsModalService', ['show'], {
      onHide: jasmine.createSpyObj('EventEmitter', ['subscribe']),
      onHidden: jasmine.createSpyObj('EventEmitter', ['subscribe']),
    });

    await TestBed.configureTestingModule({
      declarations: [SummaryActionsComponent, MockControlValueAccessorComponent],
      imports: [ReactiveFormsModule],
      providers: [
        { provide: BsModalService, useValue: modalServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fb = new UntypedFormBuilder();
    fixture = TestBed.createComponent(SummaryActionsComponent);
    component = fixture.componentInstance;
    component.theForm = buildForm([[1]]);
    component.submittedInvalid = false;
  });

  afterEach(() => {
    fixture.destroy();
  });

  // ─── INITIAL STATE ───────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should have errorMessage undefined before dateValidation runs', () => {
      expect(component.errorMessage).toBeUndefined();
    });

    it('should have trackByFn defined', () => {
      expect(component.trackByFn).toBeDefined();
      expect(typeof component.trackByFn).toBe('function');
    });

    it('should extend MidasTabComponent', () => {
      expect(typeof component.hasValue).toBe('function');
      expect(typeof component.hasError).toBe('function');
      expect(typeof component.validationError).toBe('function');
      expect(typeof component.getControls).toBe('function');
      expect(component.customValidators).toBeDefined();
      expect(component.customValidators instanceof CMValidators).toBeTrue();
    });
  });

  // ─── ngOnInit ────────────────────────────────────────────────────

  describe('ngOnInit', () => {
    it('should set currentRow to 0', () => {
      component.ngOnInit();
      expect(component.currentRow).toBe(0);
    });

    it('should call setCurrentRow with 0', () => {
      spyOn(component, 'setCurrentRow').and.callThrough();
      component.ngOnInit();
      expect(component.setCurrentRow).toHaveBeenCalledWith(0);
    });
  });

  // ─── setCurrentRow ───────────────────────────────────────────────

  describe('setCurrentRow', () => {
    it('should set currentRow to the given index', () => {
      component.setCurrentRow(0);
      expect(component.currentRow).toBe(0);
    });

    it('should set currentRow to 1', () => {
      component.setCurrentRow(1);
      expect(component.currentRow).toBe(1);
    });

    it('should set currentRow to a higher index', () => {
      component.setCurrentRow(5);
      expect(component.currentRow).toBe(5);
    });

    it('should allow switching between rows', () => {
      component.setCurrentRow(0);
      expect(component.currentRow).toBe(0);

      component.setCurrentRow(2);
      expect(component.currentRow).toBe(2);

      component.setCurrentRow(1);
      expect(component.currentRow).toBe(1);
    });
  });

  // ─── dateValidation ──────────────────────────────────────────────

  describe('dateValidation', () => {
    beforeEach(() => component.ngOnInit());

    it('should set errorMessage to empty when no ActionDate errors exist', () => {
      component.dateValidation();
      expect(component.errorMessage).toBe('');
    });

    it('should set errorMessage when ActionDate has an error', () => {
      component.submittedInvalid = true;
      const actionDate = getActionRow().get('ActionDate');
      actionDate.setErrors({ dateSyntax: 'Invalid date' });

      spyOn(component, 'hasError').and.callFake((field: AbstractControl) => field === actionDate);
      spyOn(component, 'validationError').and.returnValue('Invalid date format');

      component.dateValidation();

      expect(component.errorMessage).toBe('Invalid date format');
    });

    it('should check ActionDate on all action rows and stop at first error', () => {
      component.theForm = buildForm([[1, 1, 1]]);
      component.ngOnInit();
      component.submittedInvalid = true;

      const actionDate0 = getActionRow(0).get('ActionDate');
      const actionDate1 = getActionRow(1).get('ActionDate');
      actionDate0.setErrors({ dateSyntax: 'Bad date' });
      actionDate1.setErrors({ dateSyntax: 'Also bad' });

      let hasErrorCallCount = 0;
      spyOn(component, 'hasError').and.callFake((field: AbstractControl) => {
        hasErrorCallCount++;
        return field === actionDate0;
      });
      spyOn(component, 'validationError').and.returnValue('First row error');

      component.dateValidation();

      expect(component.errorMessage).toBe('First row error');
      expect(hasErrorCallCount).toBe(1);
    });

    it('should detect error on second action row when first is valid', () => {
      component.theForm = buildForm([[1, 1]]);
      component.ngOnInit();
      component.submittedInvalid = true;

      const actionDate1 = getActionRow(1).get('ActionDate');
      actionDate1.setErrors({ dateSyntax: 'Bad date' });

      spyOn(component, 'hasError').and.callFake((field: AbstractControl) => field === actionDate1);
      spyOn(component, 'validationError').and.returnValue('Second row date error');

      component.dateValidation();

      expect(component.errorMessage).toBe('Second row date error');
    });

    it('should set empty errorMessage when hasError returns false for all rows', () => {
      component.theForm = buildForm([[1, 1, 1]]);
      component.ngOnInit();

      spyOn(component, 'hasError').and.returnValue(false);

      component.dateValidation();

      expect(component.errorMessage).toBe('');
    });

    it('should validate actions for the correct event based on currentRow', () => {
      component.theForm = buildForm([[1], [1]]);
      component.ngOnInit();
      component.setCurrentRow(1);
      component.submittedInvalid = true;

      const actionDateEvent1 = getActionRow(0, 1).get('ActionDate');
      actionDateEvent1.setErrors({ dateSyntax: 'Event 1 date error' });

      spyOn(component, 'hasError').and.callFake((field: AbstractControl) => field === actionDateEvent1);
      spyOn(component, 'validationError').and.returnValue('Event 1 action date error');

      component.dateValidation();

      expect(component.errorMessage).toBe('Event 1 action date error');
    });

    it('should handle null Events form array gracefully', () => {
      component.theForm = fb.group({});
      component.setCurrentRow(0);

      expect(() => component.dateValidation()).not.toThrow();
      expect(component.errorMessage).toBe('');
    });

    it('should handle null actions controls gracefully', () => {
      // Event exists but has no Actions
      component.theForm = fb.group({
        Events: fb.array([fb.group({ Event: [''], Outcome: [''] })]),
      });
      component.setCurrentRow(0);

      expect(() => component.dateValidation()).not.toThrow();
      expect(component.errorMessage).toBe('');
    });

    it('should handle currentRow beyond Events array length gracefully', () => {
      component.setCurrentRow(99);

      expect(() => component.dateValidation()).not.toThrow();
      expect(component.errorMessage).toBe('');
    });

    it('should clear errorMessage when actions become valid after previously having errors', () => {
      component.submittedInvalid = true;

      // First call: has error
      const actionDate = getActionRow().get('ActionDate');
      actionDate.setErrors({ dateSyntax: 'Bad' });

      const hasErrorSpy = spyOn(component, 'hasError').and.returnValue(true);
      spyOn(component, 'validationError').and.returnValue('Error!');

      component.dateValidation();
      expect(component.errorMessage).toBe('Error!');

      // Second call: error cleared
      actionDate.setErrors(null);
      hasErrorSpy.and.returnValue(false);

      component.dateValidation();
      expect(component.errorMessage).toBe('');
    });
  });

  // ─── INPUTS ──────────────────────────────────────────────────────

  describe('INPUTS', () => {
    it('should accept and store peerReviewer', () => {
      const data = [{ OID: 1, Name: 'Dr. Smith' }];
      component.peerReviewer = data;
      expect(component.peerReviewer).toBe(data);
    });

    it('should accept and store qmDisposition', () => {
      const data = [{ OID: 1, Name: 'Disposition 1' }];
      component.qmDisposition = data;
      expect(component.qmDisposition).toBe(data);
    });

    it('should accept and store qmStdOfCare', () => {
      const data = [{ OID: 1, Name: 'Standard 1' }];
      component.qmStdOfCare = data;
      expect(component.qmStdOfCare).toBe(data);
    });

    it('should accept and store qmMajorIssue', () => {
      const data = [{ OID: 1, Name: 'Issue 1' }];
      component.qmMajorIssue = data;
      expect(component.qmMajorIssue).toBe(data);
    });

    it('should accept inherited isInquiry input', () => {
      component.isInquiry = true;
      expect(component.isInquiry).toBeTrue();
      component.isInquiry = false;
      expect(component.isInquiry).toBeFalse();
    });

    it('should accept inherited submittedInvalid input', () => {
      component.submittedInvalid = true;
      expect(component.submittedInvalid).toBeTrue();
    });

    it('should accept inherited theForm input', () => {
      const form = buildForm([[1]]);
      component.theForm = form;
      expect(component.theForm).toBe(form);
    });

    it('should accept inherited theModel input', () => {
      const model = { Events: [{ Event: { Name: 'E1' } }] } as unknown as QREvent;
      component.theModel = model;
      expect(component.theModel).toBe(model);
    });
  });

  // ─── INHERITED MEMBERS ──────────────────────────────────────────

  describe('INHERITED MEMBERS', () => {
    it('should expose getControls from MidasTabComponent', () => {
      component.ngOnInit();
      const controls = component.getControls(component.theForm, 'Events');
      expect(controls).toBeTruthy();
      expect(controls.length).toBeGreaterThan(0);
    });

    it('should return undefined from getControls for non-existent field', () => {
      const controls = component.getControls(component.theForm, 'NonExistent');
      expect(controls).toBeUndefined();
    });

    it('should have hasValue function', () => {
      expect(typeof component.hasValue).toBe('function');
    });

    it('should have isEmpty function', () => {
      expect(typeof component.isEmpty).toBe('function');
    });

    it('should have currentRow getter/setter from base class', () => {
      component.currentRow = 3;
      expect(component.currentRow).toBe(3);
    });
  });

  // ─── trackByFn ───────────────────────────────────────────────────

  describe('trackByFn', () => {
    it('should return the index passed to it', () => {
      expect(component.trackByFn(0)).toBe(0);
      expect(component.trackByFn(5)).toBe(5);
      expect(component.trackByFn(99)).toBe(99);
    });
  });

  // ─── MULTIPLE EVENTS ────────────────────────────────────────────

  describe('MULTIPLE EVENTS', () => {
    it('should handle multiple event rows', () => {
      component.theForm = buildForm([[1], [1], [1]]);
      component.ngOnInit();
      expect(component.currentRow).toBe(0);

      component.setCurrentRow(2);
      expect(component.currentRow).toBe(2);
    });

    it('should validate actions on the correct event after switching', () => {
      component.theForm = buildForm([[1], [1]]);
      component.ngOnInit();
      component.setCurrentRow(1);

      spyOn(component, 'hasError').and.returnValue(false);

      component.dateValidation();
      expect(component.errorMessage).toBe('');
    });

    it('should not cross-contaminate errors between events', () => {
      component.theForm = buildForm([[1], [1]]);
      component.ngOnInit();
      component.submittedInvalid = true;

      // Event 0 has error, event 1 does not
      const event0ActionDate = getActionRow(0, 0).get('ActionDate');
      event0ActionDate.setErrors({ dateSyntax: 'Bad' });

      // Validate event 1 (currentRow = 1)
      component.setCurrentRow(1);

      spyOn(component, 'hasError').and.returnValue(false);

      component.dateValidation();
      expect(component.errorMessage).toBe('');
    });
  });

  // ─── TEMPLATE INTERACTIONS ──────────────────────────────────────

  describe('TEMPLATE INTERACTIONS', () => {
    beforeEach(() => {
      component.theModel = {
        Events: [
          { Event: { Name: 'Event A' }, Outcome: { Name: 'Outcome A' } },
          { Event: { Name: 'Event B' }, Outcome: { Name: 'Outcome B' } },
        ],
      } as unknown as QREvent;
      component.theForm = buildForm([[1], [1]]);
      component.ngOnInit();
    });

    it('should render errorMessage in the template', () => {
      component.errorMessage = 'Date validation failed';
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const errorEl = compiled.querySelector('.invalid-id');
      expect(errorEl?.textContent).toContain('Date validation failed');
    });

    it('should render empty when errorMessage is not set', () => {
      component.errorMessage = '';
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const errorEl = compiled.querySelector('.invalid-id');
      expect(errorEl?.textContent?.trim()).toBe('');
    });

    it('should render event rows from theModel', () => {
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const rows = compiled.querySelectorAll('.grid-row');
      expect(rows.length).toBe(2);
    });

    it('should display event name and outcome in grid rows', () => {
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const firstRow = compiled.querySelector('.grid-row');
      expect(firstRow?.textContent).toContain('Event A');
      expect(firstRow?.textContent).toContain('Outcome A');
    });

    it('should call setCurrentRow when an event row is clicked', () => {
      fixture.detectChanges();
      spyOn(component, 'setCurrentRow').and.callThrough();

      const rows = fixture.nativeElement.querySelectorAll('.grid-row');
      if (rows.length > 1) {
        rows[1].click();
        expect(component.setCurrentRow).toHaveBeenCalledWith(1);
      }
    });

    it('should apply selected row classes to current row', () => {
      component.isInquiry = false;
      component.setCurrentRow(0);
      fixture.detectChanges();

      const rows = fixture.nativeElement.querySelectorAll('.grid-row');
      if (rows.length > 0) {
        expect(rows[0].classList.contains('grid-selected-row-border')).toBeTrue();
        expect(rows[0].classList.contains('grid-selected-row-background')).toBeTrue();
      }
    });

    it('should apply grid-row-border class to non-selected rows', () => {
      component.isInquiry = false;
      component.setCurrentRow(0);
      fixture.detectChanges();

      const rows = fixture.nativeElement.querySelectorAll('.grid-row');
      if (rows.length > 1) {
        expect(rows[1].classList.contains('grid-row-border')).toBeTrue();
        expect(rows[1].classList.contains('grid-selected-row-border')).toBeFalse();
      }
    });

    it('should apply grid-row-border to all rows when isInquiry is true', () => {
      component.isInquiry = true;
      component.setCurrentRow(0);
      fixture.detectChanges();

      const rows = fixture.nativeElement.querySelectorAll('.grid-row');
      if (rows.length > 0) {
        expect(rows[0].classList.contains('grid-row-border')).toBeTrue();
        expect(rows[0].classList.contains('grid-selected-row-border')).toBeFalse();
      }
    });

    it('should render Actions header with event name', () => {
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const header = compiled.querySelector('.grid-header-main:last-of-type');
      if (header) {
        expect(header.textContent).toContain('Actions');
        expect(header.textContent).toContain('Event A');
      }
    });
  });

  // ─── EDGE CASES ─────────────────────────────────────────────────

  describe('EDGE CASES', () => {
    it('should handle theModel being null in template without throwing', () => {
      component.theModel = null;
      component.ngOnInit();
      expect(() => fixture.detectChanges()).not.toThrow();
    });

    it('should handle theModel being undefined in template without throwing', () => {
      component.theModel = undefined;
      component.ngOnInit();
      expect(() => fixture.detectChanges()).not.toThrow();
    });

    it('should handle empty Events array in theModel', () => {
      component.theModel = { Events: [] } as unknown as QREvent;
      component.theForm = fb.group({ Events: fb.array([]) });
      component.ngOnInit();
      expect(() => fixture.detectChanges()).not.toThrow();
    });

    it('should handle dateValidation when Actions array is empty', () => {
      component.theForm = fb.group({
        Events: fb.array([
          fb.group({
            Event: [''],
            Outcome: [''],
            Actions: fb.array([]),
          }),
        ]),
      });
      component.setCurrentRow(0);

      expect(() => component.dateValidation()).not.toThrow();
      expect(component.errorMessage).toBe('');
    });
  });

  // ─── CONSTRUCTOR ─────────────────────────────────────────────────

  describe('CONSTRUCTOR', () => {
    it('should create via constructor with modalService', () => {
      const instance = new SummaryActionsComponent(modalServiceMock);
      expect(instance).toBeTruthy();
      expect(instance.errorMessage).toBeUndefined();
    });

    it('should have modalService accessible as protected member', () => {
      // modalService is protected, verify indirectly via inherited openMessage
      expect(typeof component.openMessage).toBe('function');
    });
  });

  // ─── setCurrentRow does NOT trigger dateValidation ───────────────

  describe('setCurrentRow - no dateValidation side-effect', () => {
    it('should NOT call dateValidation (unlike ProcessComments override)', () => {
      component.ngOnInit();
      spyOn(component, 'dateValidation');

      component.setCurrentRow(0);

      expect(component.dateValidation).not.toHaveBeenCalled();
    });

    it('should only set currentRow without any other side effects', () => {
      component.ngOnInit();
      component.errorMessage = 'existing error';

      component.setCurrentRow(1);

      // errorMessage unchanged — setCurrentRow does not validate
      expect(component.errorMessage).toBe('existing error');
      expect(component.currentRow).toBe(1);
    });
  });

  // ─── dateValidation - optional chaining paths ────────────────────

  describe('dateValidation - optional chaining edge cases', () => {
    it('should handle events being null from form.get', () => {
      component.theForm = fb.group({ NotEvents: [''] });
      component.setCurrentRow(0);

      expect(() => component.dateValidation()).not.toThrow();
      expect(component.errorMessage).toBe('');
    });

    it('should handle controls[currentRow] being undefined when index is within array but event has no Actions key', () => {
      component.theForm = fb.group({
        Events: fb.array([fb.group({ Event: [''] })]),
      });
      component.setCurrentRow(0);

      expect(() => component.dateValidation()).not.toThrow();
      expect(component.errorMessage).toBe('');
    });

    it('should handle actions with single valid row followed by multiple valid rows', () => {
      component.theForm = buildForm([[1, 1, 1, 1]]);
      component.ngOnInit();

      spyOn(component, 'hasError').and.returnValue(false);

      component.dateValidation();

      expect(component.errorMessage).toBe('');
      expect(component.hasError).toHaveBeenCalledTimes(4);
    });

    it('should handle error on last action row out of many', () => {
      component.theForm = buildForm([[1, 1, 1]]);
      component.ngOnInit();
      component.submittedInvalid = true;

      const lastActionDate = getActionRow(2).get('ActionDate');
      lastActionDate.setErrors({ dateSyntax: 'Bad' });

      spyOn(component, 'hasError').and.callFake((field: AbstractControl) => field === lastActionDate);
      spyOn(component, 'validationError').and.returnValue('Last row error');

      component.dateValidation();

      expect(component.errorMessage).toBe('Last row error');
    });
  });

  // ─── TEMPLATE - Actions grid rendering ──────────────────────────

  describe('TEMPLATE - Actions grid conditional rendering', () => {
    beforeEach(() => {
      component.theModel = {
        Events: [
          { Event: { Name: 'Event A' }, Outcome: { Name: 'Outcome A' } },
          { Event: { Name: 'Event B' }, Outcome: { Name: 'Outcome B' } },
        ],
      } as unknown as QREvent;
      component.theForm = buildForm([[1], [1]]);
      component.ngOnInit();
      fixture.detectChanges();
    });

    it('should render actions only for the current row via @if (currentRow === i)', () => {

      const actionSections = fixture.nativeElement.querySelectorAll('[formarrayname="Actions"]');
      // Only one Actions section should be visible (for currentRow)
      expect(actionSections.length).toBe(1);
    });

    it('should switch visible actions when currentRow changes', () => {
      component.setCurrentRow(1);
      fixture.changeDetectorRef.detectChanges();

      const actionSections = fixture.nativeElement.querySelectorAll('[formarrayname="Actions"]');
      expect(actionSections.length).toBe(1);
    });

    it('should update Actions header when switching event rows', () => {
      component.setCurrentRow(1);
      fixture.changeDetectorRef.detectChanges();

      const headers = fixture.nativeElement.querySelectorAll('.grid-header-main');
      const actionsHeader = headers[headers.length - 1];
      expect(actionsHeader?.textContent).toContain('Event B');
    });

    it('should render Episode Summary header', () => {
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const headers = compiled.querySelectorAll('.grid-header-main');
      expect(headers[0]?.textContent).toContain('Episode Summary');
    });

    it('should render column headers for Event and Outcome', () => {
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const gridHeaders = compiled.querySelectorAll('.grid-header');
      const headerTexts = Array.from(gridHeaders).map(h => h.textContent?.trim());
      expect(headerTexts).toContain('Event');
      expect(headerTexts).toContain('Outcome');
    });

    it('should render column headers for Actions grid', () => {
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const gridHeaders = compiled.querySelectorAll('.grid-header');
      const headerTexts = Array.from(gridHeaders).map(h => h.textContent?.trim());
      expect(headerTexts).toContain('Provider');
      expect(headerTexts).toContain('Action date');
      expect(headerTexts).toContain('Final Disposition');
      expect(headerTexts).toContain('Standard of Care');
      expect(headerTexts).toContain('Major Issue');
    });

    it('should display second event data in grid rows', () => {
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const rows = compiled.querySelectorAll('.grid-row');
      expect(rows.length).toBe(2);
      expect(rows[1]?.textContent).toContain('Event B');
      expect(rows[1]?.textContent).toContain('Outcome B');
    });
  });

  // ─── TEMPLATE - ngClass row selection with switching ─────────────

  describe('TEMPLATE - row selection CSS after switching', () => {
    beforeEach(() => {
      component.theModel = {
        Events: [
          { Event: { Name: 'E1' }, Outcome: { Name: 'O1' } },
          { Event: { Name: 'E2' }, Outcome: { Name: 'O2' } },
          { Event: { Name: 'E3' }, Outcome: { Name: 'O3' } },
        ],
      } as unknown as QREvent;
      component.theForm = buildForm([[1], [1], [1]]);
      component.isInquiry = false;
      component.ngOnInit();
      fixture.detectChanges();
    });

    it('should apply selected row styling to currentRow', () => {
      component.setCurrentRow(2);
      fixture.changeDetectorRef.detectChanges();

      const rows = fixture.nativeElement.querySelectorAll('.grid-row');
      expect(rows[0].classList.contains('grid-row-border')).toBeTrue();
      expect(rows[2].classList.contains('grid-selected-row-border')).toBeTrue();
    });

    it('should apply selected background to currentRow', () => {
      component.setCurrentRow(1);
      fixture.changeDetectorRef.detectChanges();

      const rows = fixture.nativeElement.querySelectorAll('.grid-row');
      expect(rows[1].classList.contains('grid-selected-row-background')).toBeTrue();
      expect(rows[0].classList.contains('grid-selected-row-background')).toBeFalse();
    });
  });

  // ─── dateValidation with multiple events and actions ─────────────

  describe('dateValidation - complex multi-event scenarios', () => {
    it('should validate only the current event actions even when other events have errors', () => {
      component.theForm = buildForm([[1, 1], [1, 1]]);
      component.ngOnInit();
      component.submittedInvalid = true;

      // Set error on event 0, action 0
      getActionRow(0, 0).get('ActionDate').setErrors({ dateSyntax: 'Bad' });

      // Set error on event 1, action 1
      getActionRow(1, 1).get('ActionDate').setErrors({ dateSyntax: 'Also bad' });

      // Validate event 0
      component.setCurrentRow(0);
      const event0ActionDate = getActionRow(0, 0).get('ActionDate');
      spyOn(component, 'hasError').and.callFake((field: AbstractControl) => field === event0ActionDate);
      spyOn(component, 'validationError').and.returnValue('Event 0 error');

      component.dateValidation();
      expect(component.errorMessage).toBe('Event 0 error');
    });

    it('should independently validate each event actions', () => {
      component.theForm = buildForm([[1], [1]]);
      component.ngOnInit();
      component.submittedInvalid = true;

      // Event 1 has error
      const event1ActionDate = getActionRow(0, 1).get('ActionDate');
      event1ActionDate.setErrors({ dateSyntax: 'Bad' });

      // Validate event 0 first — no error
      component.setCurrentRow(0);
      const hasErrorSpy = spyOn(component, 'hasError').and.returnValue(false);
      component.dateValidation();
      expect(component.errorMessage).toBe('');

      // Validate event 1 — has error
      component.setCurrentRow(1);
      hasErrorSpy.and.callFake((field: AbstractControl) => field === event1ActionDate);
      spyOn(component, 'validationError').and.returnValue('Event 1 date bad');
      component.dateValidation();
      expect(component.errorMessage).toBe('Event 1 date bad');
    });
  });
});
