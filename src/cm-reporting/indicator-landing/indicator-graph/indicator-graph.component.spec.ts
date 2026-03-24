import { ComponentFixture, TestBed } from '@angular/core/testing';
import { IndicatorGraphComponent } from './indicator-graph.component';
import { ReactiveFormsModule, FormsModule, UntypedFormGroup, UntypedFormControl, Validators, FormArray, FormControl, FormGroup } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { Utilities } from 'src/cm-core/classes/utilities';
import { of } from 'rxjs';
import { CoreService, DictionaryService } from 'src/cm-services/public-api';
import { IndicatorProfileService } from 'projects/cm-midas-api/api/indicatorProfile.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';


class MockDictionaryService {
  getDictionary = jasmine.createSpy().and.returnValue(of({}));
}

class MockCoreService {}

class MockIndicatorProfileService {
  getIndicatorIsEmpHealthWorkCompRule = jasmine.createSpy().and.returnValue(of(false));
}

class MockAuthenticationService {
  getUser = jasmine.createSpy().and.returnValue({ OID: 1 });
}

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
        { provide: IndicatorProfileService, useClass: MockIndicatorProfileService },
        { provide: AuthenticationService, useClass: MockAuthenticationService },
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
    control.setValue('abc');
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

    expect(component.trendChange.emit).toHaveBeenCalledWith({ tab: 'GraphTab', value: 'Monthly' });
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

  /* -------------------------
     select all unchecked
  ------------------------- */
  it('should emit selectAllToggle with false when unchecked', () => {
    spyOn(component.selectAllToggle, 'emit');

    const event = {
      target: { checked: false }
    } as unknown as Event;

    component.onSelectAllChange(event);

    expect(component.selectAllToggle.emit).toHaveBeenCalledWith({
      checked: false,
      tab: 'GraphTab'
    });
  });

  /* -------------------------
     comparisonYearsError - min/max
  ------------------------- */
  it('should return error when min is invalid', () => {
    const control = component.graphForm.get('numberOfComparisonYears')!;
    control.setValue(-1);
    control.setErrors({ min: true });
    control.markAsTouched();

    expect(component.comparisonYearsError).toBe('Number of comparison years must be between 1 and 9.');
  });

  it('should return error when max is invalid', () => {
    const control = component.graphForm.get('numberOfComparisonYears')!;
    control.setValue(10);
    control.setErrors({ max: true });
    control.markAsTouched();

    expect(component.comparisonYearsError).toBe('Number of comparison years must be between 1 and 9.');
  });

  it('should return null when numberOfComparisonYears has no value', () => {
    const control = component.graphForm.get('numberOfComparisonYears')!;
    control.setValue(null);

    expect(component.comparisonYearsError).toBeNull();
  });

  /* -------------------------
     ngOnChanges - disableAllFacilityCheck
  ------------------------- */
  it('should disable selectAllFacilitiesCheckBox when disableAllFacilityCheck becomes true', () => {
    const control = component.graphForm.get('selectAllFacilitiesCheckBox')!;
    control.enable();

    component.ngOnChanges({
      disableAllFacilityCheck: {
        currentValue: true,
        previousValue: false,
        firstChange: false,
        isFirstChange: () => false,
      }
    });

    expect(control.disabled).toBeTrue();
  });

  it('should enable selectAllFacilitiesCheckBox when disableAllFacilityCheck becomes false', () => {
    const control = component.graphForm.get('selectAllFacilitiesCheckBox')!;
    control.disable();

    component.ngOnChanges({
      disableAllFacilityCheck: {
        currentValue: false,
        previousValue: true,
        firstChange: false,
        isFirstChange: () => false,
      }
    });

    expect(control.enabled).toBeTrue();
  });

  it('should do nothing when ngOnChanges has no disableAllFacilityCheck', () => {
    const control = component.graphForm.get('selectAllFacilitiesCheckBox')!;
    control.enable();

    component.ngOnChanges({});

    expect(control.enabled).toBeTrue();
  });

  /* -------------------------
     onIndicatorChange - empty indicators
  ------------------------- */
  it('should reset selectAll and emit false when indicators are empty and not disabled', () => {
    spyOn(component.selectAllToggle, 'emit');
    component.disableAllFacilityCheck = false;

    const control = component.graphForm.get('selectAllFacilitiesCheckBox')!;
    control.setValue(true);

    component.onIndicatorChange([]);

    expect(control.value).toBeFalse();
    expect(component.selectAllToggle.emit).toHaveBeenCalledWith({ checked: false, tab: 'GraphTab' });
    expect(control.enabled).toBeTrue();
  });

  it('should emit false when indicators are empty and disableAllFacilityCheck is true', () => {
    spyOn(component.selectAllToggle, 'emit');
    component.disableAllFacilityCheck = true;

    const control = component.graphForm.get('selectAllFacilitiesCheckBox')!;
    control.setValue(true);

    component.onIndicatorChange([]);

    expect(component.selectAllToggle.emit).toHaveBeenCalledWith({ checked: false, tab: 'GraphTab' });
    expect(control.value).toBeFalse();
  });

  /* -------------------------
     trend change with different values
  ------------------------- */
  it('should emit trend change with Quarterly', () => {
    spyOn(component.trendChange, 'emit');

    component.onTrendChange('Quarterly');

    expect(component.trendChange.emit).toHaveBeenCalledWith({ tab: 'GraphTab', value: 'Quarterly' });
  });

  /* -------------------------
     monthYearConfig includes all base properties
  ------------------------- */
  it('should include showWeekNumbers from base config', () => {
    const config = component.monthYearConfig;
    expect(config.showWeekNumbers).toBeFalse();
  });

  it('should include minMode from monthYear config', () => {
    const config = component.monthYearConfig;
    expect(config.minMode).toBe('month');
  });
});