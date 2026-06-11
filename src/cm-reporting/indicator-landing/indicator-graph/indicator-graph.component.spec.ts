import { ComponentFixture, TestBed } from '@angular/core/testing';
import { IndicatorGraphComponent } from './indicator-graph.component';
import { ReactiveFormsModule, FormsModule, UntypedFormControl, FormArray, FormControl, FormGroup } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { Utilities } from 'src/cm-core/classes/utilities';
import { of, throwError } from 'rxjs';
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

const INDICATOR_WITH_OID = [{ SmarTrackRules: { OID: 1 } }];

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
     ngOnInit
  ------------------------- */
  describe('ngOnInit', () => {
    it('should set userOID from authservice', () => {
      const authSvc = TestBed.inject(AuthenticationService);
      (authSvc.getUser as jasmine.Spy).and.returnValue({ OID: 99 });

      component.ngOnInit();

      expect(component.userOID).toBe(99);
    });

    it('should set lookupID from sessionStorage MidasUser', () => {
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify({ SessionID: 'abc123' }));

      component.ngOnInit();

      expect(component.lookupID).toBe('abc123');
    });

    it('should set lookupID to undefined when MidasUser is not in sessionStorage', () => {
      spyOn(sessionStorage, 'getItem').and.returnValue(null);

      component.ngOnInit();

      expect(component.lookupID).toBeUndefined();
    });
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

  it('should return empty string when control is valid', () => {
    const control = new UntypedFormControl();
    spyOn(Utilities, 'validationError').and.returnValue('');

    const result = component.validationError(control);

    expect(result).toBe('');
  });

  /* -------------------------
     comparisonYearsError
  ------------------------- */
  it('should return error when pattern is invalid', () => {
    const control = component.graphForm.get('numberOfComparisonYears')!;
    control.setValue('abc');
    control.setErrors({ pattern: true });
    control.markAsTouched();

    expect(component.comparisonYearsError).toBe('Number of comparison years must be between 1 and 9.');
  });

  it('should return error when value is below min', () => {
    const control = component.graphForm.get('numberOfComparisonYears')!;
    control.setValue(-1);
    control.setErrors({ min: true });
    control.markAsTouched();

    expect(component.comparisonYearsError).toBe('Number of comparison years must be between 1 and 9.');
  });

  it('should return error when value exceeds max', () => {
    const control = component.graphForm.get('numberOfComparisonYears')!;
    control.setValue(10);
    control.setErrors({ max: true });
    control.markAsTouched();

    expect(component.comparisonYearsError).toBe('Number of comparison years must be between 1 and 9.');
  });

  it('should return null when control errors are cleared', () => {
    const control = component.graphForm.get('numberOfComparisonYears')!;
    control.setErrors(null);

    expect(component.comparisonYearsError).toBeNull();
  });

  it('should return null when numberOfComparisonYears has no value', () => {
    const control = component.graphForm.get('numberOfComparisonYears')!;
    control.setValue(null);

    expect(component.comparisonYearsError).toBeNull();
  });

  it('should return null when control has an unrecognised error type', () => {
    const control = component.graphForm.get('numberOfComparisonYears')!;
    control.setValue(5);
    control.setErrors({ custom: true });

    expect(component.comparisonYearsError).toBeNull();
  });

  it('should return null when numberOfComparisonYears control does not exist in the form', () => {
    component.graphForm = new FormGroup({ startMonth: new FormControl('') }) as any;

    expect(component.comparisonYearsError).toBeNull();
  });

  /* -------------------------
     onTrendChange
  ------------------------- */
  it('should emit trend change with Monthly', () => {
    spyOn(component.trendChange, 'emit');
    component.onTrendChange('Monthly');
    expect(component.trendChange.emit).toHaveBeenCalledWith({ tab: 'GraphTab', value: 'Monthly' });
  });

  it('should emit trend change with Quarterly', () => {
    spyOn(component.trendChange, 'emit');
    component.onTrendChange('Quarterly');
    expect(component.trendChange.emit).toHaveBeenCalledWith({ tab: 'GraphTab', value: 'Quarterly' });
  });

  /* -------------------------
     onSelectAllChange
  ------------------------- */
  it('should emit selectAllToggle with checked true', () => {
    spyOn(component.selectAllToggle, 'emit');
    const event = { target: { checked: true } } as unknown as Event;

    component.onSelectAllChange(event);

    expect(component.selectAllToggle.emit).toHaveBeenCalledWith({ checked: true, tab: 'GraphTab' });
  });

  it('should emit selectAllToggle with checked false', () => {
    spyOn(component.selectAllToggle, 'emit');
    const event = { target: { checked: false } } as unknown as Event;

    component.onSelectAllChange(event);

    expect(component.selectAllToggle.emit).toHaveBeenCalledWith({ checked: false, tab: 'GraphTab' });
  });

  it('should emit selectAllToggle with false when event target is null', () => {
    spyOn(component.selectAllToggle, 'emit');
    const event = { target: null } as unknown as Event;

    component.onSelectAllChange(event);

    expect(component.selectAllToggle.emit).toHaveBeenCalledWith({ checked: false, tab: 'GraphTab' });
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
     monthYearConfig
  ------------------------- */
  it('should merge baseDpConfig and monthYearDpConfig', () => {
    const config = component.monthYearConfig;
    expect(config.dateInputFormat).toBe('MM/YYYY');
    expect(config.containerClass).toBe('theme-default');
    expect(config.showWeekNumbers).toBeFalse();
    expect(config.minMode).toBe('month');
  });

  /* -------------------------
     ngOnChanges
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

  it('should do nothing when ngOnChanges has no disableAllFacilityCheck key', () => {
    const control = component.graphForm.get('selectAllFacilitiesCheckBox')!;
    control.enable();

    component.ngOnChanges({});

    expect(control.enabled).toBeTrue();
  });

  it('should return early without throwing when selectAllFacilitiesCheckBox control does not exist', () => {
    component.graphForm = new FormGroup({ startMonth: new FormControl('') }) as any;

    expect(() => component.ngOnChanges({
      disableAllFacilityCheck: {
        currentValue: true,
        previousValue: false,
        firstChange: false,
        isFirstChange: () => false,
      }
    })).not.toThrow();
  });

  /* -------------------------
     onIndicatorChange — empty OIDs
  ------------------------- */
  it('should reset selectAll, emit false, and enable control when indicators are empty and disableAllFacilityCheck is false', () => {
    spyOn(component.selectAllToggle, 'emit');
    component.disableAllFacilityCheck = false;
    const control = component.graphForm.get('selectAllFacilitiesCheckBox')!;
    control.setValue(true);

    component.onIndicatorChange([]);

    expect(control.value).toBeFalse();
    expect(control.enabled).toBeTrue();
    expect(component.selectAllToggle.emit).toHaveBeenCalledWith({ checked: false, tab: 'GraphTab' });
  });

  it('should emit false and clear selectAll when indicators are empty and disableAllFacilityCheck is true', () => {
    spyOn(component.selectAllToggle, 'emit');
    component.disableAllFacilityCheck = true;
    const control = component.graphForm.get('selectAllFacilitiesCheckBox')!;
    control.setValue(true);

    component.onIndicatorChange([]);

    expect(component.selectAllToggle.emit).toHaveBeenCalledWith({ checked: false, tab: 'GraphTab' });
    expect(control.value).toBeFalse();
  });

  it('should filter out items with null SmarTrackRules or falsy OID and treat result as empty', () => {
    spyOn(component.selectAllToggle, 'emit');
    component.disableAllFacilityCheck = false;
    const control = component.graphForm.get('selectAllFacilitiesCheckBox')!;
    control.setValue(true);

    // null SmarTrackRules covers the ?. null branch; OID=0 covers the falsy OID branch
    component.onIndicatorChange([
      { SmarTrackRules: null },
      { SmarTrackRules: { OID: 0 } },
      { SmarTrackRules: undefined },
    ]);

    // all filtered out → oids empty → early return with disableAllFacilityCheck=false
    expect(control.value).toBeFalse();
    expect(component.selectAllToggle.emit).toHaveBeenCalledWith({ checked: false, tab: 'GraphTab' });
  });

  /* -------------------------
     onIndicatorChange — forkJoin paths
  ------------------------- */
  describe('onIndicatorChange with OIDs (forkJoin)', () => {
    let indicatorSvc: MockIndicatorProfileService;

    beforeEach(() => {
      indicatorSvc = TestBed.inject(IndicatorProfileService) as unknown as MockIndicatorProfileService;
    });

    it('should set selectAll true and emit true when all EmpHealth and disableAllFacilityCheck is true', () => {
      indicatorSvc.getIndicatorIsEmpHealthWorkCompRule.and.returnValue(of(true));
      spyOn(component.selectAllToggle, 'emit');
      component.disableAllFacilityCheck = true;
      const control = component.graphForm.get('selectAllFacilitiesCheckBox')!;

      component.onIndicatorChange(INDICATOR_WITH_OID);

      expect(control.value).toBeTrue();
      expect(component.selectAllToggle.emit).toHaveBeenCalledWith({ checked: true, tab: 'GraphTab' });
    });

    it('should set selectAll false and emit false when not all EmpHealth and disableAllFacilityCheck is true', () => {
      indicatorSvc.getIndicatorIsEmpHealthWorkCompRule.and.returnValue(of(false));
      spyOn(component.selectAllToggle, 'emit');
      component.disableAllFacilityCheck = true;
      const control = component.graphForm.get('selectAllFacilitiesCheckBox')!;

      component.onIndicatorChange(INDICATOR_WITH_OID);

      expect(control.value).toBeFalse();
      expect(component.selectAllToggle.emit).toHaveBeenCalledWith({ checked: false, tab: 'GraphTab' });
    });

    it('should set selectAll true, emit true, and disable control when all EmpHealth and disableAllFacilityCheck is false', () => {
      indicatorSvc.getIndicatorIsEmpHealthWorkCompRule.and.returnValue(of(true));
      spyOn(component.selectAllToggle, 'emit');
      component.disableAllFacilityCheck = false;
      const control = component.graphForm.get('selectAllFacilitiesCheckBox')!;
      control.enable();

      component.onIndicatorChange(INDICATOR_WITH_OID);

      expect(control.value).toBeTrue();
      expect(control.disabled).toBeTrue();
      expect(component.selectAllToggle.emit).toHaveBeenCalledWith({ checked: true, tab: 'GraphTab' });
    });

    it('should reset selectAll, emit false, and enable control when not all EmpHealth, disableAllFacilityCheck is false, and control was disabled', () => {
      indicatorSvc.getIndicatorIsEmpHealthWorkCompRule.and.returnValue(of(false));
      spyOn(component.selectAllToggle, 'emit');
      component.disableAllFacilityCheck = false;
      const control = component.graphForm.get('selectAllFacilitiesCheckBox')!;
      control.disable();

      component.onIndicatorChange(INDICATOR_WITH_OID);

      expect(control.value).toBeFalse();
      expect(control.enabled).toBeTrue();
      expect(component.selectAllToggle.emit).toHaveBeenCalledWith({ checked: false, tab: 'GraphTab' });
    });

    it('should only enable control when not all EmpHealth, disableAllFacilityCheck is false, and control was already enabled', () => {
      indicatorSvc.getIndicatorIsEmpHealthWorkCompRule.and.returnValue(of(false));
      spyOn(component.selectAllToggle, 'emit');
      component.disableAllFacilityCheck = false;
      const control = component.graphForm.get('selectAllFacilitiesCheckBox')!;
      control.enable();
      control.setValue(true);

      component.onIndicatorChange(INDICATOR_WITH_OID);

      expect(control.value).toBeTrue();
      expect(control.enabled).toBeTrue();
      expect(component.selectAllToggle.emit).not.toHaveBeenCalled();
    });

    it('should log error when indicator profile service throws', () => {
      indicatorSvc.getIndicatorIsEmpHealthWorkCompRule.and.returnValue(throwError(() => new Error('API error')));
      spyOn(console, 'error');
      component.disableAllFacilityCheck = false;

      component.onIndicatorChange(INDICATOR_WITH_OID);

      expect(console.error).toHaveBeenCalledWith('API error:', jasmine.any(Error));
    });

    it('should ignore null and missing-SmarTrackRules items and process the remaining valid OID', () => {
      indicatorSvc.getIndicatorIsEmpHealthWorkCompRule.and.returnValue(of(true));
      spyOn(component.selectAllToggle, 'emit');
      component.disableAllFacilityCheck = false;
      const control = component.graphForm.get('selectAllFacilitiesCheckBox')!;
      control.enable();

      // null item covers item?.null branch; SmarTrackRules:null covers SmarTrackRules?.null branch
      component.onIndicatorChange([null, { SmarTrackRules: null }, { SmarTrackRules: { OID: 1 } }]);

      // only OID 1 passes filter → forkJoin([of(true)]) → allEmpHealth=true, disableFacility=false
      expect(control.value).toBeTrue();
      expect(control.disabled).toBeTrue();
      expect(component.selectAllToggle.emit).toHaveBeenCalledWith({ checked: true, tab: 'GraphTab' });
    });

    it('should handle multiple indicators where not all are EmpHealth', () => {
      indicatorSvc.getIndicatorIsEmpHealthWorkCompRule.and.returnValues(of(true), of(false));
      spyOn(component.selectAllToggle, 'emit');
      component.disableAllFacilityCheck = false;
      const control = component.graphForm.get('selectAllFacilitiesCheckBox')!;
      control.enable();

      component.onIndicatorChange([{ SmarTrackRules: { OID: 1 } }, { SmarTrackRules: { OID: 2 } }]);

      // responses=[true,false] → allEmpHealth=false, control was enabled → only enable(), no emit
      expect(control.enabled).toBeTrue();
      expect(component.selectAllToggle.emit).not.toHaveBeenCalled();
    });
  });
});