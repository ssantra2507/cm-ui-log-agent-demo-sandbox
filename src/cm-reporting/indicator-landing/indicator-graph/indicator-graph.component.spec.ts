import { ComponentFixture, TestBed } from '@angular/core/testing';
import { IndicatorGraphComponent } from './indicator-graph.component';
import { ReactiveFormsModule, FormsModule, UntypedFormGroup, UntypedFormControl, Validators, FormArray, FormControl, FormGroup } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { Utilities } from 'src/cm-core/classes/utilities';
import { of } from 'rxjs';
import { CoreService, DictionaryService } from 'src/cm-services/public-api';


class MockDictionaryService {
  getDictionary = jasmine.createSpy().and.returnValue(of({}));
}

class MockCoreService {}

describe('IndicatorGraphComponent', () => {
  let component: IndicatorGraphComponent;
  let fixture: ComponentFixture<IndicatorGraphComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        IndicatorGraphComponent,
        ReactiveFormsModule,
        FormsModule,
        CommonModule
      ],
        providers: [
        { provide: DictionaryService, useClass: MockDictionaryService },
        { provide: CoreService, useClass: MockCoreService },
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(IndicatorGraphComponent);
    component = fixture.componentInstance;

    component.graphForm = new FormGroup({
    startMonth: new FormControl(''),
    endMonth: new FormControl(''),
    trend: new FormControl(null),
    numberOfComparisonYears: new FormControl(null),
    referenceByFiscalYear: new FormControl(false),
    selectAllFacilitiesCheckBox: new FormControl(false),

    indicators: new FormArray([]),
    facilities: new FormArray([])
  });

    component.placeholder$ = of('');
    component.submittedIGForm = false;

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  /* -------------------------
     validationError()
  ------------------------- */
  it('should call Utilities.validationError', () => {
    const control = new UntypedFormControl();
    spyOn(Utilities, 'validationError').and.returnValue('Required');

    const result = component.validationError(control);

    expect(Utilities.validationError).toHaveBeenCalledWith(control);
    expect(result).toBe('Required');
  });

  it('should return empty when control valid', () => {
    const control = new UntypedFormControl();

    spyOn(Utilities, 'validationError').and.returnValue('');

    const result = component.validationError(control);

    expect(result).toBe('');
  });

  /* -------------------------
     comparisonYearsError
  ------------------------- */
  it('should return error when pattern invalid', () => {
    const control = component.graphForm.get('numberOfComparisonYears')!;
    control.setErrors({ pattern: true });
    control.markAsTouched();

    const result = component.comparisonYearsError;

    expect(result).toBe('Number of comparison years must be between 1 and 9.');
  });

  it('should return null when valid', () => {
    const control = component.graphForm.get('numberOfComparisonYears')!;
    control.setErrors(null);

    const result = component.comparisonYearsError;

    expect(result).toBeNull();
  });

  /* -------------------------
     trend change emitter
  ------------------------- */
  it('should emit trend change', () => {
    spyOn(component.trendChange, 'emit');

    component.onTrendChange('Monthly');

    expect(component.trendChange.emit).toHaveBeenCalledWith('Monthly');
  });

  /* -------------------------
     select all emitter
  ------------------------- */
  it('should emit selectAllToggle', () => {
    spyOn(component.selectAllToggle, 'emit');

    const event = {
      target: { checked: true }
    } as unknown as Event;

    component.onSelectAllChange(event);

    expect(component.selectAllToggle.emit).toHaveBeenCalledWith({
      checked: true,
      tab: 'GraphTab'
    });
  });

  /* -------------------------
     getters
  ------------------------- */
  it('should return indicators FormArray', () => {
    expect(component.indicators instanceof FormArray).toBeTrue();
  });

  it('should return facilities FormArray', () => {
    expect(component.facilities instanceof FormArray).toBeTrue();
  });

  /* -------------------------
     date config merge
  ------------------------- */
  it('should merge date configs', () => {
    const config = component.monthYearConfig;
    expect(config.dateInputFormat).toBe('MM/YYYY');
    expect(config.containerClass).toBe('theme-default');
  });
});