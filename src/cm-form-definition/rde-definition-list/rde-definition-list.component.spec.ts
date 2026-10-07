import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FocusCriteriaDefn, FocusDefnCriteriaOrigin, MidasFunctions } from 'projects/cm-midas-api';
import { AuthenticationService, PatientService } from 'src/cm-services/public-api';
import { FocusStudyDefinitionListComponent } from '../focus-study-definition-list/focus-study-definition-list.component';
import { RdeDefinitionListComponent } from './rde-definition-list.component';

describe('RdeDefinitionListComponent', () => {
  let fixture: ComponentFixture<RdeDefinitionListComponent>;
  let component: RdeDefinitionListComponent;
  let grantedCodes: string[];
  let patientService: jasmine.SpyObj<PatientService>;

  const row = (origin: FocusDefnCriteriaOrigin): FocusCriteriaDefn => ({ OID: 5, Name: 'RDE ONE', Origin: origin });

  const create = (granted: string[]): void => {
    grantedCodes = granted;
    fixture = TestBed.createComponent(RdeDefinitionListComponent);
    component = fixture.componentInstance;
  };

  beforeEach(async () => {
    patientService = jasmine.createSpyObj<PatientService>('PatientService', ['clearPatient']);
    const authService = {
      hasFunctionOrWorklistFunctionSecurity: (code: string) => grantedCodes.includes(code),
    };

    await TestBed.configureTestingModule({
      imports: [RdeDefinitionListComponent],
      providers: [
        { provide: AuthenticationService, useValue: authService },
        { provide: PatientService, useValue: patientService },
      ],
    })
      // The embedded listing has its own spec; here only the host's wiring is under test.
      .overrideComponent(RdeDefinitionListComponent, {
        remove: { imports: [FocusStudyDefinitionListComponent] },
        add: { schemas: [NO_ERRORS_SCHEMA] },
      })
      .compileComponents();
  });

  it('renders the shared listing with the RDE config', () => {
    create([MidasFunctions.RDEDR]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('cm-app-focus-study-definition-list')).not.toBeNull();
    expect(component.config.origin).toBe(FocusDefnCriteriaOrigin.RemoteDataEntry);
    expect(component.config.componentKey).toBe('RDED|');
    expect(component.config.pageTitle).toBe('Remote Data Entry definition');
    expect(component.config.createCode).toBe(MidasFunctions.RDED);
    expect(component.config.showImport).toBeFalse();
    expect(component.config.showExport).toBeFalse();
    expect(component.config.showViewCriteria).toBeFalse();
  });

  it('clears the patient context on init (CF-030)', () => {
    create([MidasFunctions.RDEDR]);
    fixture.detectChanges();
    expect(patientService.clearPatient).toHaveBeenCalledTimes(1);
  });

  it('maps each origin to its own code when granted', () => {
    create([MidasFunctions.RDEDR, MidasFunctions.RDEDP, MidasFunctions.RDEEHE]);
    expect(component.config.rowCode(row(FocusDefnCriteriaOrigin.RiskManagement))).toBe(MidasFunctions.RDEDR);
    expect(component.config.rowCode(row(FocusDefnCriteriaOrigin.PatientRelations))).toBe(MidasFunctions.RDEDP);
    expect(component.config.rowCode(row(FocusDefnCriteriaOrigin.RiskRdeEmphealth))).toBe(MidasFunctions.RDEEHE);
  });

  it('returns undefined for an ungranted or unmapped origin, never another type', () => {
    create([MidasFunctions.RDEDR]);
    expect(component.config.rowCode(row(FocusDefnCriteriaOrigin.PatientRelations))).toBeUndefined();
    expect(component.config.rowCode(row(FocusDefnCriteriaOrigin.Focus))).toBeUndefined();
    expect(component.config.rowVisible(row(FocusDefnCriteriaOrigin.PatientRelations))).toBeFalse();
    expect(component.config.rowVisible(row(FocusDefnCriteriaOrigin.RiskManagement))).toBeTrue();
  });

  it('labels the Type column by origin', () => {
    create([MidasFunctions.RDEDR]);
    expect(component.config.typeLabel(row(FocusDefnCriteriaOrigin.RiskManagement))).toBe('Risk');
    expect(component.config.typeLabel(row(FocusDefnCriteriaOrigin.PatientRelations))).toBe('Patient Relations');
    expect(component.config.typeLabel(row(FocusDefnCriteriaOrigin.RiskRdeEmphealth))).toBe('Employee Health');
  });

  it('offers Create only with at least one per-type code', () => {
    create([]);
    expect(component.config.canCreate()).toBeFalse();
  });

  it('offers Create with a single per-type code', () => {
    create([MidasFunctions.RDEEHE]);
    expect(component.config.canCreate()).toBeTrue();
  });

  it('never offers Create from the grouped RDED alone', () => {
    create([MidasFunctions.RDED]);
    expect(component.config.canCreate()).toBeFalse();
    expect(component.grantedRdeCodes).toEqual([]);
  });

  it('returns undefined for a row with no Origin or a null row', () => {
    create([MidasFunctions.RDEDR, MidasFunctions.RDEDP, MidasFunctions.RDEEHE]);
    expect(component.config.rowCode({ OID: 5, Name: 'NO ORIGIN' } as FocusCriteriaDefn)).toBeUndefined();
    expect(component.config.rowCode(null as unknown as FocusCriteriaDefn)).toBeUndefined();
    expect(component.config.rowVisible(null as unknown as FocusCriteriaDefn)).toBeFalse();
  });

  it('labels the Type column blank for an unmapped, missing or null origin', () => {
    create([MidasFunctions.RDEDR]);
    expect(component.config.typeLabel(row(FocusDefnCriteriaOrigin.Focus))).toBe('');
    expect(component.config.typeLabel({ OID: 5, Name: 'NO ORIGIN' } as FocusCriteriaDefn)).toBe('');
    expect(component.config.typeLabel(null as unknown as FocusCriteriaDefn)).toBe('');
  });
});
