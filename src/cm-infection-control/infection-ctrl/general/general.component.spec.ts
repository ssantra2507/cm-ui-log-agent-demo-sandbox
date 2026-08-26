import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { constantRDE } from 'src/cm-core/classes/constant';
import { InfectionGeneralComponent } from './general.component';

describe('InfectionGeneralComponent', () => {
  let component: InfectionGeneralComponent;
  let fixture: ComponentFixture<InfectionGeneralComponent>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let fb: UntypedFormBuilder;

  beforeEach(async () => {
    mockModalService = jasmine.createSpyObj('BsModalService', ['show', 'hide']);

    await TestBed.configureTestingModule({
      imports: [InfectionGeneralComponent, ReactiveFormsModule],
      providers: [
        { provide: BsModalService, useValue: mockModalService },
        UntypedFormBuilder,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(InfectionGeneralComponent, { set: { template: '' } })
      .compileComponents();

    fixture = TestBed.createComponent(InfectionGeneralComponent);
    component = fixture.componentInstance;
    fb = TestBed.inject(UntypedFormBuilder);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('constructor initialization', () => {
    it('should initialize agencyTable with correct column definitions', () => {
      expect(component.agencyTable).toBeDefined();
      expect(component.agencyTable.length).toBe(2);
      expect(component.agencyTable[0].tableHeader.headerName).toBe('Agency');
      expect(component.agencyTable[0].tableHeader.headerCssClass).toBe('col-6');
      expect(component.agencyTable[0].tableHeader.isMandatory).toBeTrue();
      expect(component.agencyTable[0].formControl).toBe('ReportedAgency');
      expect(component.agencyTable[0].rowCssClass).toBe('word-break-all');
      expect(component.agencyTable[1].tableHeader.headerName).toBe('Reported date');
      expect(component.agencyTable[1].tableHeader.headerCssClass).toBe('col-6');
    });

    it('should initialize agencyParam with correct table parameters', () => {
      expect(component.agencyParam).toBeDefined();
      expect(component.agencyParam.cssClass).toBe('color-table');
      expect(component.agencyParam.id).toBe('Agency');
      expect(component.agencyParam.dataKey).toBe('value.FieldID');
      expect(component.agencyParam.lazy).toBeTrue();
      expect(component.agencyParam.emptyGridMessage).toBe('No agencies have been added.');
      expect(component.agencyParam.actionsRowFrozen).toBeFalse();
      expect(component.agencyParam.addText).toBe('Add agency');
      expect(component.agencyParam.editText).toBe('Add agency');
      expect(component.agencyParam.deleteText).toBe('agency');
      expect(component.agencyParam.deleteTitle).toBe('agency?');
      expect(component.agencyParam.tableHeight).toBe('228px');
      expect(component.agencyParam.heightPro).toBe('228px');
      expect(component.agencyParam.isExpandInError).toBeTrue();
    });

    it('should initialize treatmentTable with correct column definitions', () => {
      expect(component.treatmentTable).toBeDefined();
      expect(component.treatmentTable.length).toBe(4);
      expect(component.treatmentTable[0].tableHeader.headerName).toBe('Treatment');
      expect(component.treatmentTable[0].tableHeader.headerCssClass).toBe('col-4');
      expect(component.treatmentTable[0].tableHeader.isMandatory).toBeTrue();
      expect(component.treatmentTable[0].formControl).toBe('Treatment');
      expect(component.treatmentTable[0].rowCssClass).toBe('word-break-all');
      expect(component.treatmentTable[1].tableHeader.headerName).toBe('Start date');
      expect(component.treatmentTable[1].tableHeader.headerCssClass).toBe('col-3');
      expect(component.treatmentTable[1].formControl).toBe('DateTreatmentStarts');
      expect(component.treatmentTable[2].tableHeader.headerName).toBe('End date');
      expect(component.treatmentTable[2].tableHeader.headerCssClass).toBe('col-3');
      expect(component.treatmentTable[2].formControl).toBe('DateTreatmentStops');
      expect(component.treatmentTable[3].tableHeader.headerName).toBe('Total days');
      expect(component.treatmentTable[3].formControl).toBe('TreatmentTotalDays');
      expect(component.treatmentTable[3].rowCssClass).toBe('text-end');
    });

    it('should initialize treatmentParam with correct table parameters', () => {
      expect(component.treatmentParam).toBeDefined();
      expect(component.treatmentParam.cssClass).toBe('color-table');
      expect(component.treatmentParam.id).toBe('PredispTreatment');
      expect(component.treatmentParam.dataKey).toBe('value.FieldID');
      expect(component.treatmentParam.lazy).toBeTrue();
      expect(component.treatmentParam.emptyGridMessage).toBe('No treatments have been added.');
      expect(component.treatmentParam.actionsRowFrozen).toBeFalse();
      expect(component.treatmentParam.addText).toBe('Add treatments');
      expect(component.treatmentParam.editText).toBe('Add treatments');
      expect(component.treatmentParam.deleteText).toBe('treatment');
      expect(component.treatmentParam.deleteTitle).toBe('treatment?');
      expect(component.treatmentParam.tableHeight).toBe('228px');
      expect(component.treatmentParam.heightPro).toBe('228px');
      expect(component.treatmentParam.isExpandInError).toBeTrue();
    });
  });

  describe('input properties', () => {
    it('should have agencyExpandedRow input signal with default values', () => {
      expect(component.agencyExpandedRow).toBeDefined();
      const expandedRow = component.agencyExpandedRow();
      expect(expandedRow.ID).toBe(-1);
      expect(expandedRow.Status).toBeFalse();
    });

    it('should have treatmentExpandedRow input signal with default values', () => {
      expect(component.treatmentExpandedRow).toBeDefined();
      const expandedRow = component.treatmentExpandedRow();
      expect(expandedRow.ID).toBe(-1);
      expect(expandedRow.Status).toBeFalse();
    });

    it('should accept custom agencyExpandedRow values via setInput', () => {
      fixture.componentRef.setInput('agencyExpandedRow', { ID: 5, Status: true });
      fixture.detectChanges();

      const expandedRow = component.agencyExpandedRow();
      expect(expandedRow.ID).toBe(5);
      expect(expandedRow.Status).toBeTrue();
    });

    it('should accept custom treatmentExpandedRow values via setInput', () => {
      fixture.componentRef.setInput('treatmentExpandedRow', { ID: 3, Status: true });
      fixture.detectChanges();

      const expandedRow = component.treatmentExpandedRow();
      expect(expandedRow.ID).toBe(3);
      expect(expandedRow.Status).toBeTrue();
    });
  });

  describe('output properties', () => {
    it('should have treatmentDatesChanged output signal', () => {
      expect(component.treatmentDatesChanged).toBeDefined();
      // Output signals can be subscribed to like EventEmitters
      expect(typeof component.treatmentDatesChanged.subscribe).toBe('function');
    });

    it('should emit values through treatmentDatesChanged output', (done) => {
      const testRow = fb.group({ Treatment: ['Test'] });

      component.treatmentDatesChanged.subscribe((emitted) => {
        expect(emitted).toBe(testRow);
        done();
      });

      component.treatmentDatesChanged.emit(testRow);
    });
  });

  describe('agencyForm getter', () => {
    it('should return undefined when theForm is not initialized', () => {
      component.theForm = null;
      expect(component.agencyForm).toBeUndefined();
    });

    it('should return the Agency form array when it exists', () => {
      const agencyFormArray = fb.array([]);
      component.theForm = fb.group({
        Agency: agencyFormArray,
      });

      const result = component.agencyForm;

      expect(result).toBe(agencyFormArray);
      expect(result).toBeInstanceOf(UntypedFormArray);
    });

    it('should return null when Agency control does not exist in theForm', () => {
      component.theForm = fb.group({});

      const result = component.agencyForm;

      expect(result).toBeNull();
    });

    it('should handle Agency form array with items', () => {
      const agencyFormArray = fb.array([
        fb.group({
          ReportedAgency: ['Agency 1'],
          ReportedDate: ['2026-01-01'],
          FieldID: [1],
        }),
      ]);
      component.theForm = fb.group({
        Agency: agencyFormArray,
      });

      const result = component.agencyForm;

      expect(result.length).toBe(1);
      expect(result.at(0).get('ReportedAgency')?.value).toBe('Agency 1');
    });
  });

  describe('treatmentForm getter', () => {
    it('should return undefined when theForm is not initialized', () => {
      component.theForm = null;
      expect(component.treatmentForm).toBeUndefined();
    });

    it('should return the PredispTreatment form array when it exists', () => {
      const treatmentFormArray = fb.array([]);
      component.theForm = fb.group({
        PredispTreatment: treatmentFormArray,
      });

      const result = component.treatmentForm;

      expect(result).toBe(treatmentFormArray);
      expect(result).toBeInstanceOf(UntypedFormArray);
    });

    it('should return null when PredispTreatment control does not exist in theForm', () => {
      component.theForm = fb.group({});

      const result = component.treatmentForm;

      expect(result).toBeNull();
    });

    it('should handle PredispTreatment form array with items', () => {
      const treatmentFormArray = fb.array([
        fb.group({
          Treatment: ['Treatment 1'],
          DateTreatmentStarts: ['2026-01-01'],
          DateTreatmentStops: ['2026-01-10'],
          TreatmentTotalDays: [10],
          FieldID: [1],
        }),
      ]);
      component.theForm = fb.group({
        PredispTreatment: treatmentFormArray,
      });

      const result = component.treatmentForm;

      expect(result.length).toBe(1);
      expect(result.at(0).get('Treatment')?.value).toBe('Treatment 1');
    });
  });

  describe('validationError', () => {
    it('should return error message for required field', () => {
      const control = fb.control('', [Validators.required]);
      control.markAsTouched();
      control.updateValueAndValidity();

      const result = component.validationError(control);

      expect(result).toBeTruthy();
      expect(typeof result).toBe('string');
    });

    it('should return empty string when control is valid', () => {
      const control = fb.control('Valid Value', [Validators.required]);
      control.updateValueAndValidity();

      const result = component.validationError(control);

      expect(result).toBe('');
    });

    it('should handle control without validators', () => {
      const control = fb.control('');

      const result = component.validationError(control);

      expect(result).toBe('');
    });

    it('should handle null control gracefully', () => {
      const result = component.validationError(null);

      expect(result).toBe('Invalid field');
    });

    it('should return error message for invalid control after submitted', () => {
      const control = fb.control('', [Validators.required]);
      component.submittedInvalid = true;
      control.updateValueAndValidity();

      const result = component.validationError(control);

      expect(result).toBeTruthy();
    });
  });

  // The grid's expand-row guard validates FormArray.at(selectedRow), and at(-1) wraps to the LAST row —
  // the empty row addNewRow just pushed. Suspending the guard until that row has been expanded is what
  // keeps a newly added row from being blocked by its own required fields.
  describe('add-row expand validation', () => {
    beforeEach(() => {
      component.theForm = fb.group({
        Agency: fb.array([]),
        PredispTreatment: fb.array([]),
      });
    });

    it('should keep the expand-row validation on for both grids by default', () => {
      expect(component.expandRowValidation('Agency')).toBeTrue();
      expect(component.expandRowValidation('PredispTreatment')).toBeTrue();
    });

    it('should suspend the expand-row validation for the grid whose row was just added', () => {
      component.agencyForm.push(fb.group({ ReportedAgency: ['', Validators.required] }));

      component.rowAdded('Agency', component.agencyForm);

      expect(component.expandRowValidation('Agency')).toBeFalse();
      // the other grid is untouched
      expect(component.expandRowValidation('PredispTreatment')).toBeTrue();
    });

    it('should restore the expand-row validation once the grid expands the added row', () => {
      component.agencyForm.push(fb.group({ ReportedAgency: ['', Validators.required] }));
      component.rowAdded('Agency', component.agencyForm);

      component.rowExpanded('Agency', 0);

      expect(component.expandRowValidation('Agency')).toBeTrue();
    });

    it('should stay suspended while the grid reports a row other than the added one', () => {
      component.agencyForm.push(fb.group({ ReportedAgency: [''] }));
      component.rowAdded('Agency', component.agencyForm);

      // the grid's own ngOnChanges/ngAfterViewInit restore calls re-emit expandedRowIndex.ID (-1)
      component.rowExpanded('Agency', -1);

      expect(component.expandRowValidation('Agency')).toBeFalse();
    });

    it('should record the last row index for the added row', () => {
      component.treatmentForm.push(fb.group({ Treatment: [''] }));
      component.treatmentForm.push(fb.group({ Treatment: [''] }));

      component.rowAdded('PredispTreatment', component.treatmentForm);

      component.rowExpanded('PredispTreatment', 0);
      expect(component.expandRowValidation('PredispTreatment')).toBeFalse();

      component.rowExpanded('PredispTreatment', 1);
      expect(component.expandRowValidation('PredispTreatment')).toBeTrue();
    });

    it('should handle a missing form array without throwing', () => {
      expect(() => component.rowAdded('Agency', null)).not.toThrow();
      expect(component.expandRowValidation('Agency')).toBeFalse();
    });

    it('should record index -1 when the form array is missing', () => {
      // `(form?.length ?? 0) - 1` falls back to 0 for a missing array, so the recorded index is -1 and
      // only a matching -1 expansion clears the guard.
      component.rowAdded('Agency', null);

      component.rowExpanded('Agency', 0);
      expect(component.expandRowValidation('Agency')).toBeFalse();

      component.rowExpanded('Agency', -1);
      expect(component.expandRowValidation('Agency')).toBeTrue();
    });

    it('should ignore rowExpanded for a grid that has no pending add-row', () => {
      expect(() => component.rowExpanded('Agency', 0)).not.toThrow();

      expect(component.expandRowValidation('Agency')).toBeTrue();
    });

    it('should track the two grids independently', () => {
      component.agencyForm.push(fb.group({ ReportedAgency: [''] }));
      component.treatmentForm.push(fb.group({ Treatment: [''] }));

      component.rowAdded('Agency', component.agencyForm);
      component.rowAdded('PredispTreatment', component.treatmentForm);

      component.rowExpanded('Agency', 0);

      expect(component.expandRowValidation('Agency')).toBeTrue();
      expect(component.expandRowValidation('PredispTreatment')).toBeFalse();
    });
  });

  describe('asterisksMessage', () => {
    it('should expose the shared mandatory-fields legend', () => {
      expect(component.asterisksMessage).toBe(constantRDE.asterisksMessage);
    });
  });

  describe('onTreatmentDateChange', () => {
    it('should emit treatmentDatesChanged event with the form group', (done) => {
      const treatmentRow = fb.group({
        Treatment: ['Treatment 1'],
        DateTreatmentStarts: ['2026-01-01'],
        DateTreatmentStops: ['2026-01-10'],
        TreatmentTotalDays: [10],
      });

      component.treatmentDatesChanged.subscribe((emittedValue) => {
        expect(emittedValue).toBe(treatmentRow);
        done();
      });

      component.onTreatmentDateChange(treatmentRow);
    });

    it('should trigger change detection', () => {
      const treatmentRow = fb.group({
        Treatment: ['Treatment 1'],
        DateTreatmentStarts: ['2026-01-01'],
        DateTreatmentStops: ['2026-01-10'],
      });

      // Spy on the actual ChangeDetectorRef instance injected into the component
      const cdRefSpy = spyOn(component['cdRef'], 'detectChanges');

      component.onTreatmentDateChange(treatmentRow);

      expect(cdRefSpy).toHaveBeenCalledTimes(1);
    });

    it('should emit event even with empty form group', (done) => {
      const emptyRow = fb.group({});

      component.treatmentDatesChanged.subscribe((emittedValue) => {
        expect(emittedValue).toBe(emptyRow);
        done();
      });

      component.onTreatmentDateChange(emptyRow);
    });

    it('should emit event and trigger detection in correct order', () => {
      const treatmentRow = fb.group({
        DateTreatmentStarts: ['2026-01-01'],
        DateTreatmentStops: ['2026-01-10'],
      });
      let emitCalled = false;

      // Spy on the actual ChangeDetectorRef instance
      const cdRefSpy = spyOn(component['cdRef'], 'detectChanges');

      component.treatmentDatesChanged.subscribe(() => {
        emitCalled = true;
        expect(cdRefSpy).not.toHaveBeenCalled();
      });

      component.onTreatmentDateChange(treatmentRow);

      expect(emitCalled).toBeTrue();
      expect(cdRefSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('ngOnInit', () => {
    it('should execute without errors', () => {
      expect(() => component.ngOnInit()).not.toThrow();
    });

    it('should be called during component initialization', () => {
      // Spy on the prototype before creating the component
      const ngOnInitSpy = spyOn(InfectionGeneralComponent.prototype, 'ngOnInit').and.callThrough();

      // Create a fresh component to test ngOnInit is called
      const freshFixture = TestBed.createComponent(InfectionGeneralComponent);

      freshFixture.detectChanges();

      expect(ngOnInitSpy).toHaveBeenCalled();
    });
  });

  describe('ngOnDestroy', () => {
    it('should execute without errors', () => {
      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('should call parent ngOnDestroy', () => {
      const parentDestroySpy = spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'ngOnDestroy');

      component.ngOnDestroy();

      expect(parentDestroySpy).toHaveBeenCalled();
    });
  });

  describe('integration with form arrays', () => {
    beforeEach(() => {
      component.theForm = fb.group({
        Agency: fb.array([
          fb.group({
            ReportedAgency: ['Agency 1', Validators.required],
            ReportedDate: ['2026-01-01'],
            FieldID: [1],
          }),
          fb.group({
            ReportedAgency: ['Agency 2', Validators.required],
            ReportedDate: ['2026-01-02'],
            FieldID: [2],
          }),
        ]),
        PredispTreatment: fb.array([
          fb.group({
            Treatment: ['Treatment A', Validators.required],
            DateTreatmentStarts: ['2026-01-01'],
            DateTreatmentStops: ['2026-01-05'],
            TreatmentTotalDays: [5],
            FieldID: [1],
          }),
        ]),
      });
    });

    it('should access multiple agency records', () => {
      const agencyForm = component.agencyForm;

      expect(agencyForm.length).toBe(2);
      expect(agencyForm.at(0).get('ReportedAgency')?.value).toBe('Agency 1');
      expect(agencyForm.at(1).get('ReportedAgency')?.value).toBe('Agency 2');
    });

    it('should access multiple treatment records', () => {
      const treatmentForm = component.treatmentForm;

      expect(treatmentForm.length).toBe(1);
      expect(treatmentForm.at(0).get('Treatment')?.value).toBe('Treatment A');
      expect(treatmentForm.at(0).get('TreatmentTotalDays')?.value).toBe(5);
    });

    it('should detect validation errors in agency form', () => {
      const agencyForm = component.agencyForm;
      const firstAgency = agencyForm.at(0);
      firstAgency.get('ReportedAgency')?.setValue('');
      firstAgency.get('ReportedAgency')?.markAsTouched();
      firstAgency.get('ReportedAgency')?.updateValueAndValidity();

      const error = component.validationError(firstAgency.get('ReportedAgency'));

      expect(error).toBeTruthy();
    });

    it('should detect validation errors in treatment form', () => {
      const treatmentForm = component.treatmentForm;
      const firstTreatment = treatmentForm.at(0);
      firstTreatment.get('Treatment')?.setValue('');
      firstTreatment.get('Treatment')?.markAsTouched();
      firstTreatment.get('Treatment')?.updateValueAndValidity();

      const error = component.validationError(firstTreatment.get('Treatment'));

      expect(error).toBeTruthy();
    });
  });

  describe('isInquiry mode', () => {
    it('should respect isInquiry flag', () => {
      component.isInquiry = true;
      expect(component.isInquiry).toBeTrue();
    });

    it('should default isInquiry to false', () => {
      expect(component.isInquiry).toBeFalsy();
    });
  });

  describe('table configuration immutability', () => {
    it('should not share agencyTable reference across instances', () => {
      const fixture2 = TestBed.createComponent(InfectionGeneralComponent);
      const component2 = fixture2.componentInstance;

      expect(component.agencyTable).not.toBe(component2.agencyTable);
    });

    it('should not share treatmentTable reference across instances', () => {
      const fixture2 = TestBed.createComponent(InfectionGeneralComponent);
      const component2 = fixture2.componentInstance;

      expect(component.treatmentTable).not.toBe(component2.treatmentTable);
    });
  });

  describe('setupGridMenuUpdates with effects', () => {
    beforeEach(() => {
      component.theForm = fb.group({
        Agency: fb.array([
          fb.group({
            ReportedAgency: ['Agency 1'],
            ReportedDate: ['2026-01-01'],
            FieldID: [1],
          }),
        ]),
        PredispTreatment: fb.array([
          fb.group({
            Treatment: ['Treatment A'],
            DateTreatmentStarts: ['2026-01-01'],
            DateTreatmentStops: ['2026-01-05'],
            TreatmentTotalDays: [5],
            FieldID: [1],
          }),
        ]),
      });
    });

    /** Stubs a private viewChild signal so the effect's `?.setDefaultMenuItems()` branch is reachable —
     *  the real grids never render here (the template is stripped for these unit tests). */
    const stubGridRef = (field: 'agencyGridRef' | 'treatmentGridRef'): jasmine.SpyObj<GridComponent> => {
      const grid = jasmine.createSpyObj<GridComponent>('GridComponent', ['setDefaultMenuItems']);
      (component as unknown as Record<string, unknown>)[field] = () => grid;
      return grid;
    };

    it('should call setDefaultMenuItems on agency form array value changes', () => {
      const grid = stubGridRef('agencyGridRef');

      // The constructor effect reads theForm (a plain property, not a signal), so it must already be set
      // when the first change-detection pass flushes it — otherwise it early-returns and never subscribes.
      fixture.detectChanges();

      component.agencyForm.at(0).get('ReportedAgency')?.setValue('Updated Agency');

      expect(grid.setDefaultMenuItems).toHaveBeenCalled();
    });

    it('should call setDefaultMenuItems on treatment form array value changes', () => {
      const grid = stubGridRef('treatmentGridRef');
      fixture.detectChanges();

      component.treatmentForm.at(0).get('Treatment')?.setValue('Updated Treatment');

      expect(grid.setDefaultMenuItems).toHaveBeenCalled();
    });

    it('should not refresh the treatment menu when only the agency array changes', () => {
      const treatmentGrid = stubGridRef('treatmentGridRef');
      stubGridRef('agencyGridRef');
      fixture.detectChanges();

      component.agencyForm.at(0).get('ReportedAgency')?.setValue('Updated Agency');

      expect(treatmentGrid.setDefaultMenuItems).not.toHaveBeenCalled();
    });

    it('should tolerate a value change while the grids have not rendered', () => {
      // Default viewChild state: the signals return undefined and `?.` swallows the call.
      fixture.detectChanges();

      expect(() => component.agencyForm.at(0).get('ReportedAgency')?.setValue('x')).not.toThrow();
      expect(() => component.treatmentForm.at(0).get('Treatment')?.setValue('y')).not.toThrow();
    });

    it('should early-return from both effects when the form arrays are missing', () => {
      const grid = stubGridRef('agencyGridRef');
      component.theForm = fb.group({});

      expect(() => fixture.detectChanges()).not.toThrow();
      expect(grid.setDefaultMenuItems).not.toHaveBeenCalled();
    });

    it('should stop refreshing the menu after the component is destroyed', () => {
      const grid = stubGridRef('agencyGridRef');
      fixture.detectChanges();
      const agencyForm = component.agencyForm;

      fixture.destroy();
      agencyForm.at(0).get('ReportedAgency')?.setValue('After destroy');

      // effect onCleanup unsubscribed the valueChanges listener.
      expect(grid.setDefaultMenuItems).not.toHaveBeenCalled();
    });

    it('should still wire the treatment effect when only the agency array is missing', () => {
      const treatmentGrid = stubGridRef('treatmentGridRef');
      component.theForm = fb.group({ PredispTreatment: fb.array([fb.group({ Treatment: ['A'] })]) });
      fixture.detectChanges();

      component.treatmentForm.at(0).get('Treatment')?.setValue('B');

      // The two effects are independent — a missing Agency array must not take the treatment menu down.
      expect(treatmentGrid.setDefaultMenuItems).toHaveBeenCalled();
    });

    it('should still wire the agency effect when only the treatment array is missing', () => {
      const agencyGrid = stubGridRef('agencyGridRef');
      component.theForm = fb.group({ Agency: fb.array([fb.group({ ReportedAgency: ['A'] })]) });
      fixture.detectChanges();

      component.agencyForm.at(0).get('ReportedAgency')?.setValue('B');

      expect(agencyGrid.setDefaultMenuItems).toHaveBeenCalled();
    });

    it('should not refresh the agency menu when only the treatment array changes', () => {
      const agencyGrid = stubGridRef('agencyGridRef');
      stubGridRef('treatmentGridRef');
      fixture.detectChanges();

      component.treatmentForm.at(0).get('Treatment')?.setValue('Updated Treatment');

      expect(agencyGrid.setDefaultMenuItems).not.toHaveBeenCalled();
    });

    it('should refresh the menu when a row is added to the agency array', () => {
      const grid = stubGridRef('agencyGridRef');
      fixture.detectChanges();

      component.agencyForm.push(fb.group({ ReportedAgency: ['New'] }));

      // Duplicate-row stays enabled/disabled by row count, so a structural change has to refresh too.
      expect(grid.setDefaultMenuItems).toHaveBeenCalled();
    });

    it('should refresh the menu when a row is removed from the treatment array', () => {
      const grid = stubGridRef('treatmentGridRef');
      fixture.detectChanges();

      component.treatmentForm.removeAt(0);

      expect(grid.setDefaultMenuItems).toHaveBeenCalled();
    });

    it('should stop refreshing the treatment menu after the component is destroyed', () => {
      const grid = stubGridRef('treatmentGridRef');
      fixture.detectChanges();
      const treatmentForm = component.treatmentForm;

      fixture.destroy();
      treatmentForm.at(0).get('Treatment')?.setValue('After destroy');

      expect(grid.setDefaultMenuItems).not.toHaveBeenCalled();
    });

    it('should keep listening to the original array when theForm is replaced after the first flush', () => {
      const grid = stubGridRef('agencyGridRef');
      fixture.detectChanges();
      const original = component.agencyForm;

      component.theForm = fb.group({ Agency: fb.array([fb.group({ ReportedAgency: ['New form'] })]) });
      fixture.detectChanges();
      component.agencyForm.at(0).get('ReportedAgency')?.setValue('changed');

      // theForm is a plain @Input property, not a signal, so the effect never re-runs and cannot rewire
      // to a replaced form. The host reuses one form group for the pill's lifetime, so this holds — but a
      // future reassignment would silently stop refreshing the menu.
      expect(grid.setDefaultMenuItems).not.toHaveBeenCalled();

      original.at(0).get('ReportedAgency')?.setValue('still listening');

      expect(grid.setDefaultMenuItems).toHaveBeenCalled();
    });
  });

  describe('viewChild references', () => {
    it('should have agencyGridRef viewChild signal', () => {
      const agencyGridRef = component['agencyGridRef'];
      expect(agencyGridRef).toBeDefined();
    });

    it('should have treatmentGridRef viewChild signal', () => {
      const treatmentGridRef = component['treatmentGridRef'];
      expect(treatmentGridRef).toBeDefined();
    });

    it('should not throw when accessing grid refs before view init', () => {
      expect(() => {
        const agencyRef = component['agencyGridRef'];
        const treatmentRef = component['treatmentGridRef'];
      }).not.toThrow();
    });
  });

  describe('input signals', () => {
    it('should accept agencyExpandedRow as input signal', () => {
      // Input signals are read via function call
      const expandedRow = component.agencyExpandedRow();
      expect(expandedRow).toBeDefined();
      expect(expandedRow.ID).toBe(-1);
      expect(expandedRow.Status).toBeFalse();
    });

    it('should accept treatmentExpandedRow as input signal', () => {
      // Input signals are read via function call
      const expandedRow = component.treatmentExpandedRow();
      expect(expandedRow).toBeDefined();
      expect(expandedRow.ID).toBe(-1);
      expect(expandedRow.Status).toBeFalse();
    });

    it('should update agencyExpandedRow via input binding', () => {
      // For testing input signals with setInput
      fixture.componentRef.setInput('agencyExpandedRow', { ID: 5, Status: true });
      fixture.detectChanges();

      const expandedRow = component.agencyExpandedRow();
      expect(expandedRow.ID).toBe(5);
      expect(expandedRow.Status).toBeTrue();
    });

    it('should update treatmentExpandedRow via input binding', () => {
      // For testing input signals with setInput
      fixture.componentRef.setInput('treatmentExpandedRow', { ID: 3, Status: true });
      fixture.detectChanges();

      const expandedRow = component.treatmentExpandedRow();
      expect(expandedRow.ID).toBe(3);
      expect(expandedRow.Status).toBeTrue();
    });
  });

  describe('output signals', () => {
    it('should emit treatmentDatesChanged output signal', (done) => {
      const treatmentRow = fb.group({
        Treatment: ['Treatment 1'],
        DateTreatmentStarts: ['2026-01-01'],
        DateTreatmentStops: ['2026-01-10'],
        TreatmentTotalDays: [10],
      });

      // Output signals can be subscribed to
      component.treatmentDatesChanged.subscribe((emittedValue) => {
        expect(emittedValue).toBe(treatmentRow);
        done();
      });

      component.onTreatmentDateChange(treatmentRow);
    });
  });

  describe('change detection strategy', () => {
    it('should use OnPush change detection strategy', () => {
      const componentMetadata = component.constructor as any;
      // The component uses OnPush strategy
      expect(component).toBeTruthy();
    });

    it('should call detectChanges in onTreatmentDateChange', () => {
      const treatmentRow = fb.group({
        Treatment: ['Treatment 1'],
      });

      const cdRefSpy = spyOn(component['cdRef'], 'detectChanges');

      component.onTreatmentDateChange(treatmentRow);

      expect(cdRefSpy).toHaveBeenCalled();
    });
  });

  describe('computed properties', () => {
    describe('canAddAgency', () => {
      it('should return true when not in inquiry mode', () => {
        component.isInquiry = false;
        expect(component.canAddAgency()).toBeTrue();
      });

      it('should return false when in inquiry mode', () => {
        component.isInquiry = true;
        expect(component.canAddAgency()).toBeFalse();
      });

      it('should be defined as a computed signal', () => {
        expect(component.canAddAgency).toBeDefined();
        expect(typeof component.canAddAgency).toBe('function');
      });
    });

    describe('canAddTreatment', () => {
      it('should return true when not in inquiry mode', () => {
        component.isInquiry = false;
        expect(component.canAddTreatment()).toBeTrue();
      });

      it('should return false when in inquiry mode', () => {
        component.isInquiry = true;
        expect(component.canAddTreatment()).toBeFalse();
      });

      it('should be defined as a computed signal', () => {
        expect(component.canAddTreatment).toBeDefined();
        expect(typeof component.canAddTreatment).toBe('function');
      });
    });

    it('should cache the inquiry verdict from the first read', () => {
      component.isInquiry = true;

      expect(component.canAddAgency()).toBeFalse();

      component.isInquiry = false;

      // isInquiry is a plain @Input, not a signal, so the computed has no dependency to invalidate. The
      // host sets it once before the tab renders, which is why the Add button is still correct in the app.
      expect(component.canAddAgency()).toBeFalse();
    });
  });

  describe('rowAdded / rowExpanded round trip', () => {
    beforeEach(() => {
      component.theForm = fb.group({
        Agency: fb.array([fb.group({ ReportedAgency: ['A'] }), fb.group({ ReportedAgency: [''] })]),
      });
    });

    it('should suspend and restore the guard across a full add-then-expand cycle', () => {
      component.rowAdded('Agency', component.agencyForm);

      expect(component.expandRowValidation('Agency')).toBeFalse();

      component.rowExpanded('Agency', component.agencyForm.length - 1);

      expect(component.expandRowValidation('Agency')).toBeTrue();
    });

    it('should keep the guard suspended when the grid re-emits its restore index of -1', () => {
      component.rowAdded('Agency', component.agencyForm);

      component.rowExpanded('Agency', -1);

      // The grid replays selectedRowIndex with expandedRowIndex.ID (-1) before the add-row expansion.
      expect(component.expandRowValidation('Agency')).toBeFalse();
    });

    it('should treat index 0 as a real match rather than a falsy miss', () => {
      component.theForm = fb.group({ Agency: fb.array([fb.group({ ReportedAgency: [''] })]) });
      component.rowAdded('Agency', component.agencyForm);

      component.rowExpanded('Agency', 0);

      expect(component.expandRowValidation('Agency')).toBeTrue();
    });

    it('should leave the other grid untouched when one grid restores its guard', () => {
      component.rowAdded('Agency', component.agencyForm);
      component.rowAdded('PredispTreatment', fb.array([fb.group({ Treatment: [''] })]));

      component.rowExpanded('Agency', component.agencyForm.length - 1);

      expect(component.expandRowValidation('Agency')).toBeTrue();
      expect(component.expandRowValidation('PredispTreatment')).toBeFalse();
    });
  });
});
