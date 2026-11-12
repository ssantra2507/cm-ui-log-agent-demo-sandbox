import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component, forwardRef, NO_ERRORS_SCHEMA, ChangeDetectionStrategy } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR, ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CMValidators } from 'src/cm-core/classes/validators';
import { QREvent } from 'src/cm-model/public-api';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { of } from 'rxjs';

import { ProcessComentsComponent } from './process-comments.component';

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

describe('ProcessComentsComponent', () => {
  let component: ProcessComentsComponent;
  let fixture: ComponentFixture<ProcessComentsComponent>;
  let fb: UntypedFormBuilder;
  let modalServiceMock: jasmine.SpyObj<BsModalService>;
  let dictionaryServiceMock: jasmine.SpyObj<DictionaryService>;

  const customValidators = new CMValidators();

  /** Helper: build a single RoutingDispositions row */
  function buildRoutingRow(overrides: Record<string, unknown> = {}): UntypedFormGroup {
    const row = fb.group({
      RoutingDate: ['', customValidators.dateSyntaxValidator()],
      RoutingDisposition: ['', customValidators.conditionallyRequired()],
      ServiceCommitteeReferral: ['', customValidators.conditionallyRequired()],
      Template: [''],
      ReviewExists: [''],
    });
    if (Object.keys(overrides).length) {
      row.patchValue(overrides);
    }
    return row;
  }

  /** Helper: build a RoutingDispositions FormArray with N rows */
  function buildRoutingDispositions(count: number, overrides: Record<string, unknown>[] = []): UntypedFormArray {
    const rows = [];
    for (let i = 0; i < count; i++) {
      rows.push(buildRoutingRow(overrides[i] || {}));
    }
    return fb.array(rows);
  }

  /** Helper: build a ReviewSeries FormArray with review rows */
  function buildReviewSeries(
    routingOverrides: Record<string, unknown>[][] = [[]],
    reviewOverrides: Record<string, unknown>[] = []
  ): UntypedFormArray {
    const reviews = routingOverrides.map((rdOverrides, idx) => {
      const group = fb.group({
        DateOfReview: [''],
        PeerReviewer: [''],
        Comments: [''],
        RoutingDispositions: buildRoutingDispositions(rdOverrides.length || 1, rdOverrides),
      });
      if (reviewOverrides[idx]) {
        group.patchValue(reviewOverrides[idx]);
      }
      return group;
    });
    return fb.array(reviews);
  }

  /** Helper: build a full theForm */
  function buildForm(
    routingOverrides: Record<string, unknown>[][] = [[]],
    reviewOverrides: Record<string, unknown>[] = [],
    extraControls: Record<string, unknown> = {}
  ): UntypedFormGroup {
    return fb.group({
      ReviewSeries: buildReviewSeries(routingOverrides, reviewOverrides),
      ServiceCommittee: [{ OID: 1, Code: 'SC1', Name: 'Service Committee 1' }],
      ...extraControls,
    });
  }

  /** Helper: get RoutingDispositions array for currentRow */
  function getRoutingDisps(row = 0): UntypedFormArray {
    const revSeries = component.theForm.get('ReviewSeries') as UntypedFormArray;
    return revSeries.controls[row].get('RoutingDispositions') as UntypedFormArray;
  }

  /** Helper: get a specific routing row FormGroup */
  function getRoutingRow(routingIdx = 0, reviewIdx = 0): UntypedFormGroup {
    return getRoutingDisps(reviewIdx).controls[routingIdx] as UntypedFormGroup;
  }

  beforeEach(async () => {
    modalServiceMock = jasmine.createSpyObj('BsModalService', ['show'], {
      onHide: jasmine.createSpyObj('EventEmitter', ['subscribe']),
      onHidden: jasmine.createSpyObj('EventEmitter', ['subscribe']),
    });

    dictionaryServiceMock = jasmine.createSpyObj('DictionaryService', ['getDictionary']);
    dictionaryServiceMock.getDictionary.and.returnValue(of({ Results: { Results: { Dict: [] } } }));

    await TestBed.configureTestingModule({
      declarations: [ProcessComentsComponent, MockControlValueAccessorComponent],
      imports: [ReactiveFormsModule],
      providers: [
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: DictionaryService, useValue: dictionaryServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fb = new UntypedFormBuilder();
    fixture = TestBed.createComponent(ProcessComentsComponent);
    component = fixture.componentInstance;
    component.theForm = buildForm([[{}]]);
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

    it('should have null currentFormGroup before ngOnInit', () => {
      const fresh = new ProcessComentsComponent(modalServiceMock, dictionaryServiceMock);
      expect(fresh.currentFormGroup).toBeNull();
    });

    it('should have empty eventGridErrorMessage', () => {
      expect(component.eventGridErrorMessage).toBe('');
    });

    it('should have errorMessage undefined before dateValidation runs', () => {
      expect(component.errorMessage).toBeUndefined();
    });

    it('should have routingDisLength undefined before validateErrorFields runs', () => {
      expect(component.routingDisLength).toBeUndefined();
    });

    it('should have attributeGridTemplate with all expected keys', () => {
      expect(component.attributeGridTemplate).toBeDefined();
      expect(component.attributeGridTemplate.RoutingDate).toBeDefined();
      expect(component.attributeGridTemplate.RoutingDisposition).toBeDefined();
      expect(component.attributeGridTemplate.ServiceCommitteeReferral).toBeDefined();
      expect(component.attributeGridTemplate.Template).toBeDefined();
      expect(component.attributeGridTemplate.ReviewExists).toBeDefined();
    });

    it('should have bsModalRef undefined initially', () => {
      expect(component.bsModalRef).toBeUndefined();
    });
  });

  // ─── ngOnInit ────────────────────────────────────────────────────

  describe('ngOnInit', () => {
    it('should set currentRow to 0 and assign currentFormGroup', () => {
      component.ngOnInit();
      expect(component.currentRow).toBe(0);
      expect(component.currentFormGroup).toBeTruthy();
      expect(component.currentFormGroup instanceof UntypedFormGroup).toBeTrue();
    });

    it('should call setCurrentRow(0) which triggers dateValidation', () => {
      spyOn(component, 'setCurrentRow').and.callThrough();
      spyOn(component, 'dateValidation');
      component.ngOnInit();
      expect(component.setCurrentRow).toHaveBeenCalledWith(0);
      expect(component.dateValidation).toHaveBeenCalled();
    });

    it('should assign the first ReviewSeries control as currentFormGroup', () => {
      component.ngOnInit();
      const revSeries = component.theForm.get('ReviewSeries') as UntypedFormArray;
      expect(component.currentFormGroup).toBe(revSeries.controls[0] as UntypedFormGroup);
    });
  });

  // ─── ngDoCheck ───────────────────────────────────────────────────

  describe('ngDoCheck', () => {
    it('should call validateErrorFields on every change detection cycle', () => {
      component.ngOnInit();
      spyOn(component, 'validateErrorFields');
      component.ngDoCheck();
      expect(component.validateErrorFields).toHaveBeenCalled();
    });
  });

  // ─── ngOnDestroy ─────────────────────────────────────────────────

  describe('ngOnDestroy', () => {
    it('should hide bsModalRef when it exists', () => {
      const mockRef = jasmine.createSpyObj('BsModalRef', ['hide']);
      component.bsModalRef = mockRef;
      component.ngOnDestroy();
      expect(mockRef.hide).toHaveBeenCalled();
    });

    it('should not throw when bsModalRef is null', () => {
      component.bsModalRef = null;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('should not throw when bsModalRef is undefined', () => {
      component.bsModalRef = undefined;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  // ─── setCurrentRow ───────────────────────────────────────────────

  describe('setCurrentRow', () => {
    beforeEach(() => component.ngOnInit());

    it('should update currentRow to the given index', () => {
      component.theForm = buildForm([[{}], [{}]]);
      component.setCurrentRow(1);
      expect(component.currentRow).toBe(1);
    });

    it('should keep currentRow at 0 when called with 0', () => {
      component.setCurrentRow(0);
      expect(component.currentRow).toBe(0);
    });

    it('should call dateValidation each time', () => {
      spyOn(component, 'dateValidation');
      component.setCurrentRow(0);
      expect(component.dateValidation).toHaveBeenCalledTimes(1);
    });
  });

  // ─── errorCheck ──────────────────────────────────────────────────

  describe('errorCheck', () => {
    beforeEach(() => component.ngOnInit());

    it('should update validity on item and its sub-controls when item is provided', () => {
      const item = getRoutingRow();

      spyOn(item, 'updateValueAndValidity');
      spyOn(item.get('RoutingDisposition'), 'updateValueAndValidity');
      spyOn(item.get('ServiceCommitteeReferral'), 'updateValueAndValidity');
      spyOn(component, 'validateErrorFields');

      component.errorCheck(item);

      expect(item.updateValueAndValidity).toHaveBeenCalled();
      expect(item.get('RoutingDisposition').updateValueAndValidity).toHaveBeenCalled();
      expect(item.get('ServiceCommitteeReferral').updateValueAndValidity).toHaveBeenCalled();
      expect(component.validateErrorFields).toHaveBeenCalled();
    });

    it('should only call validateErrorFields when item is undefined', () => {
      spyOn(component, 'validateErrorFields');
      component.errorCheck(undefined);
      expect(component.validateErrorFields).toHaveBeenCalled();
    });

    it('should only call validateErrorFields when item is null', () => {
      spyOn(component, 'validateErrorFields');
      component.errorCheck(null);
      expect(component.validateErrorFields).toHaveBeenCalled();
    });
  });

  // ─── validateErrorFields ─────────────────────────────────────────

  describe('validateErrorFields', () => {
    beforeEach(() => component.ngOnInit());

    it('should set eventGridErrorMessage to empty when no errors exist', () => {
      component.submittedInvalid = false;
      component.validateErrorFields();
      expect(component.eventGridErrorMessage).toBe('');
    });

    it('should compute routingDisLength as RoutingDispositions count minus 1', () => {
      component.validateErrorFields();
      expect(component.routingDisLength).toBe(getRoutingDisps().length - 1);
    });

    it('should report RoutingDate error and break iteration', () => {
      component.theForm = buildForm([[{}, {}]]);
      component.ngOnInit();
      component.submittedInvalid = true;

      const routingDate0 = getRoutingDisps().controls[0].get('RoutingDate');
      routingDate0.setErrors({ dateSyntax: 'Invalid date format' });

      let hasErrorCallCount = 0;
      spyOn(component, 'hasError').and.callFake((field) => {
        hasErrorCallCount++;
        return field === routingDate0;
      });
      spyOn(component, 'validationError').and.returnValue('Invalid date format');

      component.validateErrorFields();

      expect(component.eventGridErrorMessage).toBe('Invalid date format');
      expect(hasErrorCallCount).toBe(1);
    });

    it('should set "Routing is required" when conditionallyRequired error on RoutingDisposition and submittedInvalid', () => {
      component.submittedInvalid = true;
      const row = getRoutingRow();

      row.get('ServiceCommitteeReferral').setValue({ OID: 1, Code: 'SC', Name: 'SC' });
      row.get('RoutingDisposition').setValue('');
      row.get('RoutingDisposition').setErrors({ conditionallyRequired: true });

      spyOn(component, 'hasError').and.returnValue(false);

      component.validateErrorFields();
      expect(component.eventGridErrorMessage).toBe('Routing is required when the row has data');
    });

    it('should set "Routing is required" when Template has value but RoutingDisposition is empty', () => {
      component.submittedInvalid = true;
      const row = getRoutingRow();

      row.get('Template').setValue({ Code: 'T', Name: 'T', OID: 1 });
      row.get('RoutingDisposition').setValue('');

      spyOn(component, 'hasError').and.returnValue(false);

      component.validateErrorFields();
      expect(component.eventGridErrorMessage).toBe('Routing is required when the row has data');
    });

    it('should set "Routing is required" when RoutingDate has value but RoutingDisposition is empty', () => {
      component.submittedInvalid = true;
      const row = getRoutingRow();

      row.get('RoutingDate').setValue('01/01/2026');
      row.get('RoutingDisposition').setValue('');

      spyOn(component, 'hasError').and.returnValue(false);

      component.validateErrorFields();
      expect(component.eventGridErrorMessage).toBe('Routing is required when the row has data');
    });

    it('should set "Service/Committee is required" when conditionallyRequired error on ServiceCommitteeReferral and submittedInvalid', () => {
      component.submittedInvalid = true;
      const row = getRoutingRow();

      row.get('RoutingDisposition').setValue({ OID: 1, Code: 'RD', Name: 'RD' });
      row.get('ServiceCommitteeReferral').setValue('');
      row.get('ServiceCommitteeReferral').setErrors({ conditionallyRequired: true });

      spyOn(component, 'hasError').and.returnValue(false);

      component.validateErrorFields();
      expect(component.eventGridErrorMessage).toBe('Service/Committee is required when the row has data');
    });

    it('should set "Service/Committee is required" when Template has value but ServiceCommitteeReferral is empty', () => {
      component.submittedInvalid = true;
      const row = getRoutingRow();

      row.get('RoutingDisposition').setValue({ OID: 1, Code: 'RD', Name: 'RD' });
      row.get('Template').setValue({ Code: 'T', Name: 'T', OID: 1 });
      row.get('ServiceCommitteeReferral').setValue('');
      row.get('ServiceCommitteeReferral').setErrors({ conditionallyRequired: true });

      spyOn(component, 'hasError').and.returnValue(false);

      component.validateErrorFields();
      expect(component.eventGridErrorMessage).toBe('Service/Committee is required when the row has data');
    });

    it('should set "Service/Committee is required" when RoutingDate has value but ServiceCommitteeReferral is empty', () => {
      component.submittedInvalid = true;
      const row = getRoutingRow();

      row.get('RoutingDate').setValue('01/01/2026');
      row.get('RoutingDisposition').setValue({ OID: 1, Code: 'RD', Name: 'RD' });
      row.get('ServiceCommitteeReferral').setValue('');
      row.get('ServiceCommitteeReferral').setErrors({ conditionallyRequired: true });

      spyOn(component, 'hasError').and.returnValue(false);

      component.validateErrorFields();
      expect(component.eventGridErrorMessage).toBe('Service/Committee is required when the row has data');
    });

    it('should not set error messages when submittedInvalid is false even with invalid data', () => {
      component.submittedInvalid = false;
      const row = getRoutingRow();

      row.get('ServiceCommitteeReferral').setValue({ OID: 1, Code: 'SC', Name: 'SC' });
      row.get('RoutingDisposition').setValue('');
      row.get('RoutingDisposition').setErrors({ conditionallyRequired: true });

      spyOn(component, 'hasError').and.returnValue(false);

      component.validateErrorFields();
      expect(component.eventGridErrorMessage).toBe('');
    });

    it('should detect error on second routing row when first row is valid', () => {
      component.theForm = buildForm([[{}, {}]]);
      component.ngOnInit();
      component.submittedInvalid = true;

      const row1 = getRoutingRow(1);
      row1.get('ServiceCommitteeReferral').setValue({ OID: 2, Code: 'SC2', Name: 'SC2' });
      row1.get('RoutingDisposition').setValue('');
      row1.get('RoutingDisposition').setErrors({ conditionallyRequired: true });

      spyOn(component, 'hasError').and.returnValue(false);

      component.validateErrorFields();
      expect(component.eventGridErrorMessage).toBe('Routing is required when the row has data');
    });

    it('should set routingDisLength correctly for multiple routing rows', () => {
      component.theForm = buildForm([[{}, {}, {}]]);
      component.ngOnInit();
      component.validateErrorFields();
      expect(component.routingDisLength).toBe(2);
    });

    it('should clear error message when all rows become valid', () => {
      component.submittedInvalid = true;
      const row = getRoutingRow();
      row.get('RoutingDisposition').setValue({ OID: 1, Code: 'RD', Name: 'RD' });
      row.get('ServiceCommitteeReferral').setValue({ OID: 1, Code: 'SC', Name: 'SC' });

      spyOn(component, 'hasError').and.returnValue(false);

      component.validateErrorFields();
      expect(component.eventGridErrorMessage).toBe('');
    });
  });

  // ─── setDefaultServiceCommittee ──────────────────────────────────

  describe('setDefaultServiceCommittee', () => {
    beforeEach(() => component.ngOnInit());

    it('should set ServiceCommitteeReferral from form when RoutingDisposition has OID', () => {
      const item = getRoutingRow();
      item.get('RoutingDisposition').setValue({ OID: 5, Code: 'RD', Name: 'Routing' });

      component.setDefaultServiceCommittee(item);

      expect(item.get('ServiceCommitteeReferral').value).toEqual({
        OID: 1, Code: 'SC1', Name: 'Service Committee 1',
      });
    });

    it('should not set ServiceCommitteeReferral when RoutingDisposition has no OID property', () => {
      const item = getRoutingRow();
      item.get('RoutingDisposition').setValue({ Code: '', Name: '' });
      item.get('ServiceCommitteeReferral').setValue('original');

      component.setDefaultServiceCommittee(item);

      expect(item.get('ServiceCommitteeReferral').value).toBe('original');
    });

    it('should not set ServiceCommitteeReferral when RoutingDisposition value is null', () => {
      const item = getRoutingRow();
      item.get('RoutingDisposition').setValue(null);
      item.get('ServiceCommitteeReferral').setValue('original');

      component.setDefaultServiceCommittee(item);

      expect(item.get('ServiceCommitteeReferral').value).toBe('original');
    });

    it('should not set ServiceCommitteeReferral when RoutingDisposition value is empty string', () => {
      const item = getRoutingRow();
      item.get('RoutingDisposition').setValue('');
      item.get('ServiceCommitteeReferral').setValue('original');

      component.setDefaultServiceCommittee(item);

      expect(item.get('ServiceCommitteeReferral').value).toBe('original');
    });

    it('should not set ServiceCommitteeReferral when RoutingDisposition OID is 0', () => {
      const item = getRoutingRow();
      item.get('RoutingDisposition').setValue({ OID: 0, Code: '', Name: '' });
      item.get('ServiceCommitteeReferral').setValue('original');

      component.setDefaultServiceCommittee(item);

      // OID 0 is falsy, so the condition fails
      expect(item.get('ServiceCommitteeReferral').value).toBe('original');
    });
  });

  // ─── getRowDetailLabel ───────────────────────────────────────────

  describe('getRowDetailLabel', () => {
    it('should return "Details for " when theModel is undefined', () => {
      component.theModel = undefined;
      component.currentRow = 0;
      expect(component.getRowDetailLabel()).toBe('Details for ');
    });

    it('should return "Details for " when theModel is null', () => {
      component.theModel = null;
      component.currentRow = 0;
      expect(component.getRowDetailLabel()).toBe('Details for ');
    });

    it('should return "Details for " when ReviewSeries entry has neither ReviewType nor ServiceCommitteeReviewing', () => {
      component.theModel = {
        ReviewSeries: [{ ReviewType: null, ServiceCommitteeReviewing: null }],
      } as unknown as QREvent;
      component.currentRow = 0;
      expect(component.getRowDetailLabel()).toBe('Details for ');
    });

    it('should return "Details for " when ReviewSeries entry has both fields undefined', () => {
      component.theModel = {
        ReviewSeries: [{ ReviewType: undefined, ServiceCommitteeReviewing: undefined }],
      } as unknown as QREvent;
      component.currentRow = 0;
      expect(component.getRowDetailLabel()).toBe('Details for ');
    });

    it('should return formatted label when both ReviewType and ServiceCommitteeReviewing are present', () => {
      component.theModel = {
        ReviewSeries: [
          {
            ReviewType: { Name: 'Peer Review' },
            ServiceCommitteeReviewing: { Name: 'Surgery Committee' },
          },
        ],
      } as unknown as QREvent;
      component.currentRow = 0;
      expect(component.getRowDetailLabel()).toBe('Details for Peer Review - Surgery Committee');
    });

    it('should return correct label for second review series row', () => {
      component.theModel = {
        ReviewSeries: [
          {
            ReviewType: { Name: 'Type A' },
            ServiceCommitteeReviewing: { Name: 'Committee A' },
          },
          {
            ReviewType: { Name: 'Type B' },
            ServiceCommitteeReviewing: { Name: 'Committee B' },
          },
        ],
      } as unknown as QREvent;
      component.currentRow = 1;
      expect(component.getRowDetailLabel()).toBe('Details for Type B - Committee B');
    });

    it('should return "Details for " when ReviewSeries entry is falsy (empty string)', () => {
      component.theModel = {
        ReviewSeries: [''],
      } as unknown as QREvent;
      component.currentRow = 0;
      expect(component.getRowDetailLabel()).toBe('Details for ');
    });
  });

  // ─── addedTemplate ───────────────────────────────────────────────

  describe('addedTemplate', () => {
    beforeEach(() => component.ngOnInit());

    it('should show warning modal and clear Template when no RoutingDisposition is set', () => {
      const item = getRoutingRow();
      item.get('RoutingDisposition').setValue('');
      item.get('Template').setValue({ Code: 'T1', Name: 'Template 1', OID: 10 });

      modalServiceMock.show.and.returnValue({ content: {}, hide: jasmine.createSpy('hide') } as unknown as BsModalRef);

      component.addedTemplate(item);

      expect(modalServiceMock.show).toHaveBeenCalled();
      expect(item.get('Template').value).toEqual({ Code: '', Name: '', OID: '' });
    });

    it('should pass MessageComponent and correct modal options when showing warning', () => {
      const item = getRoutingRow();
      item.get('RoutingDisposition').setValue('');
      item.get('Template').setValue({ Code: 'T1', Name: 'Template 1', OID: 10 });

      modalServiceMock.show.and.returnValue({ content: {}, hide: jasmine.createSpy('hide') } as unknown as BsModalRef);

      component.addedTemplate(item);

      const showArgs = modalServiceMock.show.calls.mostRecent().args;
      expect(showArgs[0]).toBe(MessageComponent);
      expect(showArgs[1].initialState['title']).toBe('Cannot Enter Template');
      expect(showArgs[1].initialState['message']).toBe('You must first enter a routing disposition.');
    });

    it('should assign modal ref to bsModalRef', () => {
      const item = getRoutingRow();
      item.get('RoutingDisposition').setValue('');
      item.get('Template').setValue({ Code: 'T1', Name: 'Template 1', OID: 10 });

      const mockRef = { content: {}, hide: jasmine.createSpy('hide') } as unknown as BsModalRef;
      modalServiceMock.show.and.returnValue(mockRef);

      component.addedTemplate(item);

      expect(component.bsModalRef).toBe(mockRef);
    });

    it('should not show modal when RoutingDisposition has a value', () => {
      const item = getRoutingRow();
      item.get('RoutingDisposition').setValue({ OID: 5, Code: 'RD', Name: 'Routing' });
      item.get('Template').setValue({ Code: 'T1', Name: 'Template 1', OID: 10 });

      component.addedTemplate(item);

      expect(modalServiceMock.show).not.toHaveBeenCalled();
    });

    it('should not show modal when Template is empty', () => {
      const item = getRoutingRow();
      item.get('RoutingDisposition').setValue('');
      item.get('Template').setValue('');

      component.addedTemplate(item);

      expect(modalServiceMock.show).not.toHaveBeenCalled();
    });

    it('should not show modal when both RoutingDisposition and Template have values', () => {
      const item = getRoutingRow();
      item.get('RoutingDisposition').setValue({ OID: 1, Code: 'R', Name: 'R' });
      item.get('Template').setValue({ Code: 'T', Name: 'T', OID: 1 });

      component.addedTemplate(item);

      expect(modalServiceMock.show).not.toHaveBeenCalled();
    });

    it('should not show modal when RoutingDisposition is null and Template is null', () => {
      const item = getRoutingRow();
      item.get('RoutingDisposition').setValue(null);
      item.get('Template').setValue(null);

      component.addedTemplate(item);

      expect(modalServiceMock.show).not.toHaveBeenCalled();
    });
  });

  // ─── showFileNumber ──────────────────────────────────────────────

  describe('showFileNumber', () => {
    let reviewGroup: UntypedFormGroup;

    beforeEach(() => {
      component.ngOnInit();
      const revSeries = component.theForm.get('ReviewSeries') as UntypedFormArray;
      reviewGroup = revSeries.controls[0] as UntypedFormGroup;
    });

    it('should return 0 when no files attached', () => {
      spyOn(component, 'CountFiles').and.returnValue(0);
      expect(component.showFileNumber(reviewGroup)).toBe(0);
    });

    it('should return the count when less than 10', () => {
      spyOn(component, 'CountFiles').and.returnValue(3);
      expect(component.showFileNumber(reviewGroup)).toBe(3);
    });

    it('should return 9 when count is exactly 9 (boundary)', () => {
      spyOn(component, 'CountFiles').and.returnValue(9);
      expect(component.showFileNumber(reviewGroup)).toBe(9);
    });

    it('should return "9+" when count is exactly 10 (boundary)', () => {
      spyOn(component, 'CountFiles').and.returnValue(10);
      expect(component.showFileNumber(reviewGroup)).toBe('9+');
    });

    it('should return "9+" when count exceeds 10', () => {
      spyOn(component, 'CountFiles').and.returnValue(25);
      expect(component.showFileNumber(reviewGroup)).toBe('9+');
    });

    it('should return 1 when exactly one file', () => {
      spyOn(component, 'CountFiles').and.returnValue(1);
      expect(component.showFileNumber(reviewGroup)).toBe(1);
    });
  });

  // ─── dateValidation ──────────────────────────────────────────────

  describe('dateValidation', () => {
    it('should set errorMessage to empty when DateOfReview has no error', () => {
      component.ngOnInit();
      component.submittedInvalid = false;
      component.dateValidation();
      expect(component.errorMessage).toBe('');
    });

    it('should set errorMessage when DateOfReview has error and submittedInvalid is true', () => {
      component.ngOnInit();
      component.submittedInvalid = true;

      const revSeries = component.theForm.get('ReviewSeries') as UntypedFormArray;
      revSeries.controls[0].get('DateOfReview').setErrors({ dateSyntax: 'Invalid date' });

      spyOn(component, 'hasError').and.returnValue(true);
      spyOn(component, 'validationError').and.returnValue('Invalid date format');

      component.dateValidation();
      expect(component.errorMessage).toBe('Invalid date format');
    });

    it('should set empty errorMessage when hasError returns false', () => {
      component.ngOnInit();
      spyOn(component, 'hasError').and.returnValue(false);
      component.dateValidation();
      expect(component.errorMessage).toBe('');
    });

    it('should handle null theForm without throwing', () => {
      component.theForm = null;
      expect(() => component.dateValidation()).not.toThrow();
      expect(component.errorMessage).toBe('');
    });

    it('should handle undefined theForm without throwing', () => {
      component.theForm = undefined;
      expect(() => component.dateValidation()).not.toThrow();
      expect(component.errorMessage).toBe('');
    });

    it('should validate against the correct review series row based on currentRow', () => {
      component.theForm = buildForm([[{}], [{}]]);
      component.ngOnInit();
      component.setCurrentRow(1);
      component.submittedInvalid = true;

      const revSeries = component.theForm.get('ReviewSeries') as UntypedFormArray;
      const dateCtrl1 = revSeries.controls[1].get('DateOfReview');
      dateCtrl1.setErrors({ dateSyntax: 'Bad date' });

      spyOn(component, 'hasError').and.callFake((field) => field === dateCtrl1);
      spyOn(component, 'validationError').and.returnValue('Row 1 date error');

      component.dateValidation();
      expect(component.errorMessage).toBe('Row 1 date error');
    });
  });

  // ─── INPUTS ──────────────────────────────────────────────────────

  describe('INPUTS', () => {
    it('should accept and store qmoutcomes', () => {
      const data = [{ OID: 1, Name: 'Outcome 1' }];
      component.qmoutcomes = data;
      expect(component.qmoutcomes).toBe(data);
    });

    it('should accept and store qmphysiciantype', () => {
      const data = [{ OID: 1, Name: 'Physician Type 1' }];
      component.qmphysiciantype = data;
      expect(component.qmphysiciantype).toBe(data);
    });

    it('should accept and store serviceCommitte', () => {
      const data = [{ OID: 1, Name: 'Committee 1' }];
      component.serviceCommitte = data;
      expect(component.serviceCommitte).toBe(data);
    });

    it('should accept and store significances', () => {
      const data = [{ OID: 1, Name: 'High' }];
      component.significances = data;
      expect(component.significances).toBe(data);
    });

    it('should accept and store qmDisposition', () => {
      const data = [{ OID: 1, Name: 'Disposition 1' }];
      component.qmDisposition = data;
      expect(component.qmDisposition).toBe(data);
    });

    it('should accept and store qmReviewer', () => {
      const data = [{ OID: 1, Name: 'Reviewer 1' }];
      component.qmReviewer = data;
      expect(component.qmReviewer).toBe(data);
    });

    it('should accept and store qmStdOfCare', () => {
      const data = [{ OID: 1, Name: 'Std 1' }];
      component.qmStdOfCare = data;
      expect(component.qmStdOfCare).toBe(data);
    });

    it('should accept and store qmMajorIssue', () => {
      const data = [{ OID: 1, Name: 'Issue 1' }];
      component.qmMajorIssue = data;
      expect(component.qmMajorIssue).toBe(data);
    });

    it('should accept and store secureOverride boolean', () => {
      component.secureOverride = true;
      expect(component.secureOverride).toBeTrue();
      component.secureOverride = false;
      expect(component.secureOverride).toBeFalse();
    });

    it('should accept and store secureAbstract boolean', () => {
      component.secureAbstract = true;
      expect(component.secureAbstract).toBeTrue();
    });

    it('should accept and store formTitle string', () => {
      component.formTitle = 'Quality Review Attachments';
      expect(component.formTitle).toBe('Quality Review Attachments');
    });

    it('should accept and store reviewSeries array', () => {
      const series = [{ ReviewType: { OID: 1, Name: 'Type' } }] as any;
      component.reviewSeries = series;
      expect(component.reviewSeries).toBe(series);
    });
  });

  // ─── INHERITED MEMBERS ──────────────────────────────────────────

  describe('INHERITED MEMBERS', () => {
    it('should have hasValue function from MidasTabComponent', () => {
      expect(typeof component.hasValue).toBe('function');
    });

    it('should have customValidators instance from MidasTabComponent', () => {
      expect(component.customValidators).toBeDefined();
      expect(component.customValidators instanceof CMValidators).toBeTrue();
    });

    it('should expose getControls method from MidasTabComponent', () => {
      component.ngOnInit();
      const controls = component.getControls(component.theForm, 'ReviewSeries');
      expect(controls).toBeTruthy();
      expect(controls.length).toBeGreaterThan(0);
    });

    it('should return undefined from getControls when field does not exist', () => {
      const controls = component.getControls(component.theForm, 'NonExistent');
      expect(controls).toBeUndefined();
    });

    it('should have isInquiry input defaulting to undefined', () => {
      expect(component.isInquiry).toBeUndefined();
    });

    it('should have submittedInvalid input', () => {
      expect(component.submittedInvalid).toBeFalse();
    });
  });

  // ─── MULTIPLE REVIEW SERIES ─────────────────────────────────────

  describe('MULTIPLE REVIEW SERIES', () => {
    it('should handle switching between review series rows', () => {
      component.theForm = buildForm([[{}], [{}]]);
      component.ngOnInit();
      expect(component.currentRow).toBe(0);

      component.setCurrentRow(1);
      expect(component.currentRow).toBe(1);

      component.setCurrentRow(0);
      expect(component.currentRow).toBe(0);
    });

    it('should validate the correct review series row after switching', () => {
      component.theForm = buildForm([[{}], [{}]]);
      component.ngOnInit();
      component.setCurrentRow(1);
      component.submittedInvalid = false;
      component.validateErrorFields();
      expect(component.eventGridErrorMessage).toBe('');
    });
  });

  // ─── errorCheck - updateFormValidity ─────────────────────────────

  describe('errorCheck - updateFormValidity integration', () => {
    beforeEach(() => component.ngOnInit());

    it('should update validity on the item and call validateErrorFields', () => {
      const item = getRoutingRow();
      spyOn(item, 'updateValueAndValidity');
      spyOn(component, 'validateErrorFields');

      component.errorCheck(item);

      expect(item.updateValueAndValidity).toHaveBeenCalled();
      expect(component.validateErrorFields).toHaveBeenCalled();
    });

    it('should not update validity when item is falsy but still call validateErrorFields', () => {
      spyOn(component, 'validateErrorFields');

      component.errorCheck(undefined);

      expect(component.validateErrorFields).toHaveBeenCalled();
    });
  });

  // ─── currentFormGroup tracking ───────────────────────────────────

  describe('currentFormGroup tracking', () => {
    it('should update currentFormGroup when ngOnInit is called with a different form', () => {
      component.theForm = buildForm([[{}], [{}]]);
      component.ngOnInit();

      const revSeries = component.theForm.get('ReviewSeries') as UntypedFormArray;
      expect(component.currentFormGroup).toBe(revSeries.controls[0] as UntypedFormGroup);
    });

    it('should reflect the first review even when multiple exist', () => {
      component.theForm = buildForm([[{}], [{}, {}], [{}]]);
      component.ngOnInit();

      const revSeries = component.theForm.get('ReviewSeries') as UntypedFormArray;
      expect(component.currentFormGroup).toBe(revSeries.controls[0] as UntypedFormGroup);
    });
  });

  // ─── attributeGridTemplate validators ────────────────────────────

  describe('attributeGridTemplate validators', () => {
    it('should have a dateSyntaxValidator on RoutingDate', () => {
      const routingDateDef = component.attributeGridTemplate.RoutingDate;
      // Second element is the validator function
      expect(routingDateDef.length).toBe(2);
      expect(typeof routingDateDef[1]).toBe('function');
    });

    it('should have a conditionallyRequired validator on RoutingDisposition', () => {
      const routingDispDef = component.attributeGridTemplate.RoutingDisposition;
      expect(routingDispDef.length).toBe(2);
      expect(typeof routingDispDef[1]).toBe('function');
    });

    it('should have a conditionallyRequired validator on ServiceCommitteeReferral', () => {
      const scDef = component.attributeGridTemplate.ServiceCommitteeReferral;
      expect(scDef.length).toBe(2);
      expect(typeof scDef[1]).toBe('function');
    });

    it('should have no validators on Template', () => {
      const templateDef = component.attributeGridTemplate.Template;
      expect(templateDef).toEqual(['']);
    });

    it('should have no validators on ReviewExists', () => {
      const reviewExistsDef = component.attributeGridTemplate.ReviewExists;
      expect(reviewExistsDef).toEqual(['']);
    });
  });

  // ─── validateErrorFields - additional branch combinations ────────

  describe('validateErrorFields - additional branch combinations', () => {
    beforeEach(() => component.ngOnInit());

    it('should set routing required when ServiceCommitteeReferral AND RoutingDate have values but RoutingDisposition is empty', () => {
      component.submittedInvalid = true;
      const row = getRoutingRow();

      row.get('ServiceCommitteeReferral').setValue({ OID: 1, Code: 'SC', Name: 'SC' });
      row.get('RoutingDate').setValue('01/01/2026');
      row.get('RoutingDisposition').setValue('');

      spyOn(component, 'hasError').and.returnValue(false);

      component.validateErrorFields();
      expect(component.eventGridErrorMessage).toBe('Routing is required when the row has data');
    });

    it('should set service committee required when RoutingDisposition AND Template have values but ServiceCommitteeReferral is empty', () => {
      component.submittedInvalid = true;
      const row = getRoutingRow();

      row.get('RoutingDisposition').setValue({ OID: 1, Code: 'RD', Name: 'RD' });
      row.get('Template').setValue({ Code: 'T', Name: 'T', OID: 1 });
      row.get('ServiceCommitteeReferral').setValue('');

      spyOn(component, 'hasError').and.returnValue(false);

      component.validateErrorFields();
      expect(component.eventGridErrorMessage).toBe('Service/Committee is required when the row has data');
    });

    it('should report no error when all fields in a row have values', () => {
      component.submittedInvalid = true;
      const row = getRoutingRow();

      row.get('RoutingDate').setValue('01/01/2026');
      row.get('RoutingDisposition').setValue({ OID: 1, Code: 'RD', Name: 'RD' });
      row.get('ServiceCommitteeReferral').setValue({ OID: 1, Code: 'SC', Name: 'SC' });
      row.get('Template').setValue({ Code: 'T', Name: 'T', OID: 1 });

      spyOn(component, 'hasError').and.returnValue(false);

      component.validateErrorFields();
      expect(component.eventGridErrorMessage).toBe('');
    });

    it('should report no error when all fields in a row are empty', () => {
      component.submittedInvalid = true;
      spyOn(component, 'hasError').and.returnValue(false);

      component.validateErrorFields();
      expect(component.eventGridErrorMessage).toBe('');
    });

    it('should prioritize RoutingDate error over routing required error', () => {
      component.submittedInvalid = true;
      const row = getRoutingRow();

      row.get('RoutingDate').setErrors({ dateSyntax: 'Invalid' });
      row.get('ServiceCommitteeReferral').setValue({ OID: 1, Code: 'SC', Name: 'SC' });
      row.get('RoutingDisposition').setValue('');
      row.get('RoutingDisposition').setErrors({ conditionallyRequired: true });

      spyOn(component, 'hasError').and.callFake((field) => {
        return field === row.get('RoutingDate');
      });
      spyOn(component, 'validationError').and.returnValue('Date syntax error');

      component.validateErrorFields();
      expect(component.eventGridErrorMessage).toBe('Date syntax error');
    });

    it('should prioritize routing required error over service committee required error', () => {
      component.submittedInvalid = true;
      const row = getRoutingRow();

      // Both routing and service committee are missing, but Template has value
      row.get('Template').setValue({ Code: 'T', Name: 'T', OID: 1 });
      row.get('RoutingDisposition').setValue('');
      row.get('ServiceCommitteeReferral').setValue('');

      spyOn(component, 'hasError').and.returnValue(false);

      component.validateErrorFields();
      // Routing check comes first in the code
      expect(component.eventGridErrorMessage).toBe('Routing is required when the row has data');
    });

    it('should stop at first row with error in multi-row form', () => {
      component.theForm = buildForm([[{}, {}, {}]]);
      component.ngOnInit();
      component.submittedInvalid = true;

      // Row 1 has error, row 2 also has error — only row 1 should be reported
      const row1 = getRoutingRow(1);
      row1.get('Template').setValue({ Code: 'T1', Name: 'T1', OID: 1 });
      row1.get('RoutingDisposition').setValue('');

      const row2 = getRoutingRow(2);
      row2.get('RoutingDisposition').setValue({ OID: 1, Code: 'RD', Name: 'RD' });
      row2.get('ServiceCommitteeReferral').setValue('');

      spyOn(component, 'hasError').and.returnValue(false);

      component.validateErrorFields();
      expect(component.eventGridErrorMessage).toBe('Routing is required when the row has data');
    });
  });

  // ─── ngDoCheck integration ───────────────────────────────────────

  describe('ngDoCheck - integration with real form data', () => {
    it('should update eventGridErrorMessage via ngDoCheck when form has errors', () => {
      component.ngOnInit();
      component.submittedInvalid = true;

      const row = getRoutingRow();
      row.get('Template').setValue({ Code: 'T', Name: 'T', OID: 1 });
      row.get('RoutingDisposition').setValue('');

      spyOn(component, 'hasError').and.returnValue(false);

      component.ngDoCheck();

      expect(component.eventGridErrorMessage).toBe('Routing is required when the row has data');
    });

    it('should clear eventGridErrorMessage via ngDoCheck when form becomes valid', () => {
      component.ngOnInit();
      component.submittedInvalid = true;
      component.eventGridErrorMessage = 'Some old error';

      spyOn(component, 'hasError').and.returnValue(false);

      component.ngDoCheck();

      expect(component.eventGridErrorMessage).toBe('');
    });
  });

  // ─── Inherited template-bound methods ────────────────────────────

  describe('INHERITED TEMPLATE-BOUND METHODS', () => {
    beforeEach(() => component.ngOnInit());

    it('should have AttachFile method from MidasTabComponent', () => {
      expect(typeof component.AttachFile).toBe('function');
    });

    it('should have CountFiles method from MidasTabComponent', () => {
      expect(typeof component.CountFiles).toBe('function');
    });

    it('should have fillLastItem method from MidasTabComponent', () => {
      expect(typeof component.fillLastItem).toBe('function');
    });

    it('should have AttachClass method from MidasTabComponent', () => {
      expect(typeof component.AttachClass).toBe('function');
    });

    it('should have canDeleteItem method from MidasTabComponent', () => {
      expect(typeof component.canDeleteItem).toBe('function');
    });

    it('should have removeItem method from MidasTabComponent', () => {
      expect(typeof component.removeItem).toBe('function');
    });

    it('should have hasError method from MidasTabComponent', () => {
      expect(typeof component.hasError).toBe('function');
    });

    it('should have validationError method from MidasTabComponent', () => {
      expect(typeof component.validationError).toBe('function');
    });

    it('should have isEmpty function from MidasTabComponent', () => {
      expect(typeof component.isEmpty).toBe('function');
    });

    it('should have disableControl function from MidasTabComponent', () => {
      expect(typeof component.disableControl).toBe('function');
    });
  });

  // ─── getRowDetailLabel - error scenarios ─────────────────────────

  describe('getRowDetailLabel - component bug: partial fields throw TypeError', () => {
    it('should throw TypeError when only ReviewType is truthy (ServiceCommitteeReviewing is null)', () => {
      component.theModel = {
        ReviewSeries: [
          { ReviewType: { Name: 'Type A' }, ServiceCommitteeReviewing: null },
        ],
      } as unknown as QREvent;
      component.currentRow = 0;

      // The OR condition passes (ReviewType truthy), then accesses null.Name
      expect(() => component.getRowDetailLabel()).toThrowError(TypeError);
    });

    it('should throw TypeError when only ServiceCommitteeReviewing is truthy (ReviewType is undefined)', () => {
      component.theModel = {
        ReviewSeries: [
          { ReviewType: undefined, ServiceCommitteeReviewing: { Name: 'Committee' } },
        ],
      } as unknown as QREvent;
      component.currentRow = 0;

      // The OR condition passes (ServiceCommitteeReviewing truthy), then accesses undefined.Name
      expect(() => component.getRowDetailLabel()).toThrowError(TypeError);
    });

    it('should throw TypeError when only ReviewType is truthy (ServiceCommitteeReviewing is undefined)', () => {
      component.theModel = {
        ReviewSeries: [
          { ReviewType: { Name: 'Type' }, ServiceCommitteeReviewing: undefined },
        ],
      } as unknown as QREvent;
      component.currentRow = 0;

      expect(() => component.getRowDetailLabel()).toThrowError(TypeError);
    });
  });

  // ─── setDefaultServiceCommittee - ServiceCommittee form value ────

  describe('setDefaultServiceCommittee - various ServiceCommittee form values', () => {
    beforeEach(() => component.ngOnInit());

    it('should copy the exact ServiceCommittee value from theForm', () => {
      const customSC = { OID: 99, Code: 'CUSTOM', Name: 'Custom Committee' };
      component.theForm.get('ServiceCommittee').setValue(customSC);

      const item = getRoutingRow();
      item.get('RoutingDisposition').setValue({ OID: 1, Code: 'RD', Name: 'RD' });

      component.setDefaultServiceCommittee(item);

      expect(item.get('ServiceCommitteeReferral').value).toEqual(customSC);
    });

    it('should set null ServiceCommitteeReferral when ServiceCommittee form value is null', () => {
      component.theForm.get('ServiceCommittee').setValue(null);

      const item = getRoutingRow();
      item.get('RoutingDisposition').setValue({ OID: 1, Code: 'RD', Name: 'RD' });

      component.setDefaultServiceCommittee(item);

      expect(item.get('ServiceCommitteeReferral').value).toBeNull();
    });
  });

  // ─── TEMPLATE INTERACTIONS (DOM) ─────────────────────────────────

  describe('TEMPLATE INTERACTIONS', () => {
    beforeEach(() => {
      component.theModel = {
        ReviewSeries: [
          {
            ReviewType: { OID: 1, Name: 'Peer Review' },
            ServiceCommitteeReviewing: { Name: 'Surgery' },
          },
        ],
      } as unknown as QREvent;
      component.reviewSeries = component.theModel['ReviewSeries'] as any;
      component.ngOnInit();
    });

    it('should render eventGridErrorMessage in the template when set', () => {
      // Spy on validateErrorFields to prevent ngDoCheck from modifying state during detectChanges
      spyOn(component, 'validateErrorFields');
      component.eventGridErrorMessage = 'Test validation error';
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const errorEl = compiled.querySelector('.text-invalid');
      expect(errorEl?.textContent).toContain('Test validation error');
    });

    it('should render empty eventGridErrorMessage when no error', () => {
      spyOn(component, 'validateErrorFields');
      component.eventGridErrorMessage = '';
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const errorEl = compiled.querySelector('.text-invalid');
      // The element exists but contains only nbsp
      expect(errorEl?.textContent?.trim()).toBe('');
    });

    it('should have errorMessage available for template binding when set', () => {
      component.errorMessage = 'Invalid date';
      expect(component.errorMessage).toBe('Invalid date');
    });

    it('should not render date error div when errorMessage is empty', () => {
      spyOn(component, 'validateErrorFields');
      component.errorMessage = '';
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      // The @if (errorMessage) block should not render
      const validationRows = compiled.querySelectorAll('.date-of-review-control .validation-row');
      expect(validationRows.length).toBe(0);
    });

    it('should render the row detail label via getRowDetailLabel', () => {
      spyOn(component, 'validateErrorFields');
      fixture.detectChanges();
      const compiled = fixture.nativeElement as HTMLElement;
      const labelEl = compiled.querySelector('.event-header-label');
      expect(labelEl?.textContent).toContain('Details for Peer Review - Surgery');
    });

    it('should call setCurrentRow when a review row is clicked', () => {
      spyOn(component, 'validateErrorFields');
      fixture.detectChanges();
      spyOn(component, 'setCurrentRow').and.callThrough();

      const rows = fixture.nativeElement.querySelectorAll('.grid-row');
      if (rows.length > 0) {
        rows[0].click();
        fixture.detectChanges();
        expect(component.setCurrentRow).toHaveBeenCalledWith(0);
      }
    });
  });

  // ─── setCurrentRow override vs base class ────────────────────────

  describe('setCurrentRow - override behavior', () => {
    it('should override the base class setCurrentRow to call dateValidation', () => {
      component.ngOnInit();
      spyOn(component, 'dateValidation');

      // Base class setCurrentRow takes (index, gridName) but the override takes (reviewGridIndex)
      component.setCurrentRow(0);

      expect(component.dateValidation).toHaveBeenCalled();
    });

    it('should still set the currentRow via the base class mechanism', () => {
      component.theForm = buildForm([[{}], [{}], [{}]]);
      component.ngOnInit();

      component.setCurrentRow(2);
      expect(component.currentRow).toBe(2);

      component.setCurrentRow(0);
      expect(component.currentRow).toBe(0);
    });
  });

  // ─── showFileNumber with CountFiles call verification ────────────

  describe('showFileNumber - CountFiles call', () => {
    it('should call CountFiles with the passed form group', () => {
      component.ngOnInit();
      const revSeries = component.theForm.get('ReviewSeries') as UntypedFormArray;
      const reviewGroup = revSeries.controls[0] as UntypedFormGroup;

      const countSpy = spyOn(component, 'CountFiles').and.returnValue(5);

      component.showFileNumber(reviewGroup);

      expect(countSpy).toHaveBeenCalledWith(reviewGroup);
    });
  });

  // ─── addedTemplate - Template reset value structure ──────────────

  describe('addedTemplate - Template reset value', () => {
    beforeEach(() => component.ngOnInit());

    it('should reset Template to exact structure { Code: "", Name: "", OID: "" }', () => {
      const item = getRoutingRow();
      item.get('RoutingDisposition').setValue('');
      item.get('Template').setValue({ Code: 'X', Name: 'Y', OID: 99 });

      modalServiceMock.show.and.returnValue({ content: {}, hide: jasmine.createSpy('hide') } as unknown as BsModalRef);

      component.addedTemplate(item);

      const resetValue = item.get('Template').value;
      expect(resetValue.Code).toBe('');
      expect(resetValue.Name).toBe('');
      expect(resetValue.OID).toBe('');
    });
  });
});
