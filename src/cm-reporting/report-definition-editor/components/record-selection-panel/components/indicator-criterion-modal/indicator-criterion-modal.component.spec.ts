import { Component, forwardRef, Input, ChangeDetectionStrategy } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { of, throwError } from 'rxjs';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api/api/core.service';
import { ReporTrackReportParameter } from 'projects/cm-midas-api/model/reporTrackReportParameter';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CMValidators } from 'src/cm-core/classes/validators';
import { ParameterType } from '../../../../services/record-selection-data';
import { IndicatorCriterionModalComponent } from './indicator-criterion-modal.component';

/**
 * Stand-ins for the CmCoreModule controls this template uses. The real ones inject DictionaryService ->
 * AuthenticationService -> OpenitemsService -> LockingService -> QMService; this suite drives the
 * `indicator` / `startMonth` / `endMonth` controls and the `facilities` FormArray directly.
 */
@Component({
  selector: 'cm-dictionary, cm-date',
  template: '',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => StubValueFieldComponent), multi: true }],
})
class StubValueFieldComponent implements ControlValueAccessor {
  @Input() cmclass: string;
  @Input() dpConfig: unknown;
  writeValue(): void {}
  registerOnChange(): void {}
  registerOnTouched(): void {}
  setDisabledState(): void {}
}

@Component({ selector: 'cm-dictionarymultr', changeDetection: ChangeDetectionStrategy.Eager,
 template: '' })
class StubDictionaryMultiRowComponent {
  @Input() parentArray: unknown;
  @Input() templateItem: unknown;
  @Input() disabled: boolean;
  @Input() applyInvalidClass: boolean;
}

describe('IndicatorCriterionModalComponent (legacy ReporTrackIndCriterion.vb)', () => {
  let fixture: ComponentFixture<IndicatorCriterionModalComponent>;
  let component: IndicatorCriterionModalComponent;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let apiCore: jasmine.SpyObj<ApiCoreService>;

  const addFacilityRow = (comp: IndicatorCriterionModalComponent, oid: number, name: string): void => {
    comp.facilitiesArray.push(comp['fb'].group({ facility: [{ OID: oid, Name: name }], facilityName: name }));
  };

  const create = (overrides: Partial<IndicatorCriterionModalComponent> = {}, securityOk = true, siteParam = 'N'): IndicatorCriterionModalComponent => {
    apiCore.userHasSecurityForFacility.and.returnValue(of(securityOk) as never);
    apiCore.getSiteParameter.and.returnValue(of(siteParam) as never);
    fixture = TestBed.createComponent(IndicatorCriterionModalComponent);
    const comp = fixture.componentInstance;
    comp.tempOid = -1;
    comp.logicalJoin = 'AND';
    comp.containerOid = 0;
    comp.readOnly = false;
    Object.assign(comp, overrides);
    fixture.detectChanges();
    return comp;
  };

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    apiCore = jasmine.createSpyObj('ApiCoreService', ['userHasSecurityForFacility', 'getSiteParameter']);

    await TestBed.configureTestingModule({
      imports: [IndicatorCriterionModalComponent],
      providers: [
        CMValidators,
        { provide: BsModalRef, useValue: modalRef },
        { provide: ApiCoreService, useValue: apiCore },
      ],
    })
      .overrideComponent(IndicatorCriterionModalComponent, {
        remove: { imports: [CmCoreModule] },
        add: { imports: [StubValueFieldComponent, StubDictionaryMultiRowComponent] },
      })
      .compileComponents();
    component = create();
  });

  it('checks all-facilities availability via security, and auto-checks All Facilities from the site parameter for a new criterion', () => {
    component = create({}, true, 'Y');
    expect(component.allFacilitiesAvailable()).toBeTrue();
    expect(component.allFacilities()).toBeTrue();
  });

  it('does not auto-check All Facilities when editing an existing criterion', () => {
    const existing: ReporTrackReportParameter = {
      OID: 1,
      ParameterType: ParameterType.Indicator,
      SmarTrackIndicator: { OID: 10, Name: 'Falls', Code: 'FALL' },
      PromptForValues: false,
      PredicateValues: [{ OID: 0, Name: '1/2024' }, { OID: 0, Name: '12/2024' }],
      IndAllFacilities: false,
      IndicatorFacilities: [],
    };
    component = create({ parameter: existing }, true, 'Y');
    expect(component.allFacilities()).toBeFalse();
    expect(component.indicator.value).toEqual({ OID: 10, Code: 'FALL', Name: 'Falls' });
    expect(component.startMonth.value).toBe('01/2024');
    expect(component.endMonth.value).toBe('12/2024');
  });

  it('fieldError requires the indicator', () => {
    component.submitted.set(true);
    expect(component.fieldError('indicator')).toBe('Indicator is required');
    component.indicator.setValue({ OID: 7, Code: '', Name: 'X' });
    expect(component.fieldError('indicator')).toBe('');
  });

  it('fieldError requires start/end months unless prompted', () => {
    component.submitted.set(true);
    expect(component.fieldError('start')).toBe('Start month is required');
    expect(component.fieldError('end')).toBe('End month is required');
    component.onPromptChanged(new CustomEvent('x', { detail: true }));
    expect(component.fieldError('start')).toBe('');
    expect(component.fieldError('end')).toBe('');
  });

  it('fieldError flags an end month before the start month', () => {
    component.startMonth.setValue('06/2024');
    component.endMonth.setValue('01/2024');
    component.submitted.set(true);
    expect(component.fieldError('end')).toBe('The End month must be after the Start month.');
  });

  it('onPromptChanged clears dates and facilities and disables the month controls', () => {
    component.startMonth.setValue('01/2024');
    addFacilityRow(component, 5, 'Main');
    component.onPromptChanged(new CustomEvent('x', { detail: true }));
    expect(component.startMonth.value).toBe('');
    expect(component.facilityRows()).toEqual([]);
    expect(component.startMonth.disabled).toBeTrue();
  });

  it('onAllFacilitiesChanged clears any chosen facility rows when turned on', () => {
    component.facilityRows.set([{ facility: { OID: 1, Name: 'Main' }, facilityName: 'Main' }]);
    component.onAllFacilitiesChanged(new CustomEvent('x', { detail: true }));
    expect(component.facilityRows()).toEqual([]);
    expect(component.allFacilities()).toBeTrue();
  });

  it('fieldError requires a facility unless All Facilities or prompted', () => {
    component.submitted.set(true);
    expect(component.fieldError('facility')).toContain('All Facilities');
    component.onAllFacilitiesChanged(new CustomEvent('x', { detail: true }));
    expect(component.fieldError('facility')).toBe('');
  });

  it('save blocks when the form is invalid', () => {
    const saved: ReporTrackReportParameter[] = [];
    component.saved.subscribe((p) => saved.push(p));
    component.save();
    expect(saved.length).toBe(0);
    expect(component.submitted()).toBeTrue();
  });

  it('save emits a prompted indicator criterion with empty predicate/facility data', () => {
    component.indicator.setValue({ OID: 7, Code: 'C7', Name: 'Falls' });
    component.onPromptChanged(new CustomEvent('x', { detail: true }));
    const saved: ReporTrackReportParameter[] = [];
    component.saved.subscribe((p) => saved.push(p));
    component.save();
    expect(saved[0]).toEqual(
      jasmine.objectContaining({
        ParameterType: ParameterType.Indicator,
        DisplayName: 'Ind. - Falls',
        PromptForValues: true,
        PredicateValues: [],
        IndAllFacilities: false,
        IndicatorFacilities: [],
      })
    );
    expect(modalRef.hide).toHaveBeenCalled();
  });

  it('save emits a fixed-dates criterion with normalised months and chosen facilities', () => {
    component.indicator.setValue({ OID: 7, Code: 'C7', Name: 'Falls' });
    component.startMonth.setValue('1/2024');
    component.endMonth.setValue('12/2024');
    addFacilityRow(component, 5, 'Main');
    const saved: ReporTrackReportParameter[] = [];
    component.saved.subscribe((p) => saved.push(p));
    component.save();
    expect(saved[0].PredicateValues).toEqual([{ OID: 0, Name: '1/2024' }, { OID: 0, Name: '12/2024' }]);
    expect(saved[0].IndicatorFacilities).toEqual([{ OID: 5, Name: 'Main' }]);
  });

  it('save is a no-op when readOnly', () => {
    component = create({ readOnly: true });
    const saved: ReporTrackReportParameter[] = [];
    component.saved.subscribe((p) => saved.push(p));
    component.save();
    expect(saved.length).toBe(0);
  });

  it('close hides the modal', () => {
    component.close();
    expect(modalRef.hide).toHaveBeenCalled();
  });

  describe('branch coverage', () => {
    const collect = (): ReporTrackReportParameter[] => {
      const saved: ReporTrackReportParameter[] = [];
      component.saved.subscribe((p) => saved.push(p));
      return saved;
    };

    const fillValid = (): void => {
      component.indicator.setValue({ OID: 7, Code: 'C7', Name: 'Falls' });
      component.startMonth.setValue('01/2024');
      component.endMonth.setValue('12/2024');
    };

    describe('init', () => {
      it('read-only disables the indicator and the dates, and Save does nothing', () => {
        component = create({ readOnly: true });
        expect(component.indicator.disabled).toBeTrue();
        expect(component.startMonth.disabled).toBeTrue();
        expect(component.endMonth.disabled).toBeTrue();
        const saved = collect();
        component.save();
        expect(saved.length).toBe(0);
      });

      it('a failed facility-security check leaves All Facilities unavailable', () => {
        apiCore.userHasSecurityForFacility.and.returnValue(throwError(() => new Error('boom')) as never);
        fixture = TestBed.createComponent(IndicatorCriterionModalComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
        expect(component.allFacilitiesAvailable()).toBeFalse();
      });

      it('no security grants All Facilities unavailable', () => {
        component = create({}, false);
        expect(component.allFacilitiesAvailable()).toBeFalse();
      });

      it('reads the single-facility site parameter case- and space-insensitively', () => {
        component = create({}, true, ' y ');
        expect(component.allFacilities()).toBeTrue();
      });

      it('leaves All Facilities off for any other or missing site parameter value', () => {
        component = create({}, true, null);
        expect(component.allFacilities()).toBeFalse();
      });

      it('edits a criterion with missing fields using empty defaults', () => {
        component = create({ parameter: { OID: 4, ParameterType: ParameterType.Indicator } });
        expect(component.indicator.value).toEqual({ OID: 0, Code: '', Name: '' });
        expect(component.startMonth.value).toBe('');
        expect(component.endMonth.value).toBe('');
        expect(component.prompt()).toBeFalse();
        expect(component.allFacilities()).toBeFalse();
        expect(component.facilityRows()).toEqual([]);
      });

      it('edits a prompted criterion, and keeps a non-month stored value as typed', () => {
        component = create({
          parameter: {
            OID: 4,
            ParameterType: ParameterType.Indicator,
            PromptForValues: true,
            PredicateValues: [{ OID: 0, Name: 'bad' }],
            IndicatorFacilities: [{ OID: 5, Name: 'Main' }],
          },
        });
        expect(component.prompt()).toBeTrue();
        expect(component.startMonth.value).toBe('bad');
        expect(component.startMonth.disabled).toBeTrue();
        expect(component.facilityRows()).toEqual([{ facility: { OID: 5, Name: 'Main', Code: '' }, facilityName: 'Main' }]);
      });
    });

    describe('checkboxes', () => {
      it('unticking Prompt keeps the entered dates and re-enables them', () => {
        component.startMonth.setValue('01/2024');
        component.onPromptChanged(new CustomEvent('x', { detail: true }));
        component.startMonth.setValue('02/2024');
        component.onPromptChanged(new CustomEvent('x', { detail: false }));
        expect(component.prompt()).toBeFalse();
        expect(component.startMonth.enabled).toBeTrue();
      });

      it('unticking All Facilities keeps the facility rows', () => {
        component.facilityRows.set([{ facility: { OID: 1, Name: 'Main' }, facilityName: 'Main' }]);
        component.onAllFacilitiesChanged(new CustomEvent('x', { detail: false }));
        expect(component.allFacilities()).toBeFalse();
        expect(component.facilityRows().length).toBe(1);
      });
    });

    describe('month errors', () => {
      // AB#1804925: yearTooLow/yearTooHigh-specific messages were removed from fieldError() — a
      // year too high (or too low) now falls through to the same generic "Invalid date" as any
      // other malformed month value.
      it('shows "Invalid date" (not "Must be before 2700") live for a year too high', () => {
        component.startMonth.setValue('01/2800');
        expect(component.fieldError('start')).toBe('Invalid date');
      });

      it('shows "Invalid date" live for a year too low', () => {
        component.startMonth.setValue('01/1700');
        expect(component.fieldError('start')).toBe('Invalid date');
      });

      it('shows "Invalid date" live for an impossible month', () => {
        component.endMonth.setValue('13/2024');
        expect(component.fieldError('end')).toBe('Invalid date');
      });

      it('rejects a value that passes syntax but is not M/yyyy live, before and after Save', () => {
        component.startMonth.setValue('1-2024');
        expect(component.fieldError('start')).toBe('Invalid date');
        component.submitted.set(true);
        expect(component.fieldError('start')).toBe('Invalid date');
      });

      it('an empty month shows no format error before Save', () => {
        component.startMonth.setValue('');
        expect(component.fieldError('start')).toBe('');
      });

      it('accepts a valid month after Save', () => {
        component.startMonth.setValue('1/2024');
        component.submitted.set(true);
        expect(component.fieldError('start')).toBe('');
      });

      it('the facility rule only applies once Save is attempted', () => {
        expect(component.fieldError('facility')).toBe('');
      });
    });

    describe('calendar bounds', () => {
      it('Start cannot pass End and End cannot precede Start', () => {
        component.startMonth.setValue('03/2024');
        component.endMonth.setValue('06/2024');
        expect(component.startConfig().maxDate).toEqual(new Date(2024, 5, 1));
        expect(component.endConfig().minDate).toEqual(new Date(2024, 2, 1));
        expect(component.startConfig().dateInputFormat).toBe('MM/YYYY');
      });

      it('has no bound while the other month is blank or invalid', () => {
        component.endMonth.setValue('bad');
        expect(component.startConfig().maxDate).toBeUndefined();
        expect(component.endConfig().minDate).toBeUndefined();
      });
    });

    describe('save', () => {
      it('posts only real facility picks, converting string OIDs', () => {
        fillValid();
        component.facilitiesArray.push(component['fb'].group({ facility: ['typed text'], facilityName: 'typed text' }));
        component.facilitiesArray.push(component['fb'].group({ facility: [{ OID: '9', Name: 'East' }], facilityName: 'East' }));
        component.facilitiesArray.push(component['fb'].group({ facility: [{ OID: 0, Name: 'None' }], facilityName: 'None' }));
        const saved = collect();
        component.save();
        expect(saved[0].IndicatorFacilities).toEqual([{ OID: 9, Name: 'East' }]);
      });

      it('with All Facilities posts no facility list', () => {
        fillValid();
        component.onAllFacilitiesChanged(new CustomEvent('x', { detail: true }));
        const saved = collect();
        component.save();
        expect(saved[0].IndAllFacilities).toBeTrue();
        expect(saved[0].IndicatorFacilities).toEqual([]);
      });

      it('keeps the edited criterion\'s own identity', () => {
        component = create({
          parameter: { OID: 4, ParameterType: ParameterType.Indicator, LogicalJoin: 'OR', ContainerParameterOID: 2 },
        });
        fillValid();
        component.onAllFacilitiesChanged(new CustomEvent('x', { detail: true }));
        const saved = collect();
        component.save();
        expect(saved[0]).toEqual(jasmine.objectContaining({ OID: 4, LogicalJoin: 'OR', ContainerParameterOID: 2 }));
      });

      it('a new criterion takes the host\'s temp OID, join and container, and defaults Operator to Between', () => {
        component = create({ tempOid: -9, logicalJoin: 'OR', containerOid: 3 });
        fillValid();
        component.onAllFacilitiesChanged(new CustomEvent('x', { detail: true }));
        const saved = collect();
        component.save();
        expect(saved[0]).toEqual(
          jasmine.objectContaining({ OID: -9, LogicalJoin: 'OR', ContainerParameterOID: 3, Operator: 'Between', DisplayInSelCritSpFld: true })
        );
      });

      it('names an indicator without a name as "Ind. - "', () => {
        component.indicator.setValue({ OID: 7, Code: 'C7', Name: undefined });
        component.onPromptChanged(new CustomEvent('x', { detail: true }));
        const saved = collect();
        component.save();
        expect(saved[0].DisplayName).toBe('Ind. - ');
      });

      it('clears an earlier dialog-level error on each Save attempt', () => {
        component.errorMessage.set('stale');
        component.save();
        expect(component.errorMessage()).toBe('');
      });
    });

    it('ngOnDestroy completes the saved emitter', () => {
      let completed = false;
      component.saved.subscribe({ complete: () => (completed = true) });
      component.ngOnDestroy();
      expect(completed).toBeTrue();
    });
  });
});
