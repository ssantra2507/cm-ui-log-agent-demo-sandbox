import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FocusDefnCriteriaOrigin, MidasFunctions } from 'projects/cm-midas-api';
import { AuthenticationService, PatientService } from 'src/cm-services/public-api';
import { FocusStudyDefinitionListComponent } from '../focus-study-definition-list/focus-study-definition-list.component';
import { MedRecDefinitionListComponent } from './medrec-definition-list.component';

describe('MedRecDefinitionListComponent', () => {
  let fixture: ComponentFixture<MedRecDefinitionListComponent>;
  let component: MedRecDefinitionListComponent;
  let hasSecurityFor: jasmine.Spy;
  let patientService: jasmine.SpyObj<PatientService>;

  const create = (hasMrs: boolean): void => {
    hasSecurityFor.and.callFake((code: string) => (code === MidasFunctions.MRS ? hasMrs : false));
    fixture = TestBed.createComponent(MedRecDefinitionListComponent);
    component = fixture.componentInstance;
  };

  beforeEach(async () => {
    patientService = jasmine.createSpyObj<PatientService>('PatientService', ['clearPatient']);
    hasSecurityFor = jasmine.createSpy('hasFunctionOrWorklistFunctionSecurity');
    const authService = { hasFunctionOrWorklistFunctionSecurity: hasSecurityFor };

    await TestBed.configureTestingModule({
      imports: [MedRecDefinitionListComponent],
      providers: [
        { provide: AuthenticationService, useValue: authService },
        { provide: PatientService, useValue: patientService },
      ],
    })
      // The embedded listing has its own spec; here only the host's wiring is under test.
      .overrideComponent(MedRecDefinitionListComponent, {
        remove: { imports: [FocusStudyDefinitionListComponent] },
        add: { schemas: [NO_ERRORS_SCHEMA] },
      })
      .compileComponents();
  });

  it('renders the shared listing with the MRS config', () => {
    create(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('cm-app-focus-study-definition-list')).not.toBeNull();
    expect(component.config.origin).toBe(FocusDefnCriteriaOrigin.MedicalRecordsQM);
    expect(component.config.componentKey).toBe('MRS|');
    expect(component.config.pageTitle).toBe('Medical Records Definition');
    expect(component.config.createCode).toBe(MidasFunctions.MRS);
    expect(component.config.createLabel).toBe('New definition');
    expect(component.config.showImport).toBeFalse();
    expect(component.config.showExport).toBeFalse();
    expect(component.config.showViewCriteria).toBeTrue();
    expect(component.config.showType).toBe(false);
  });

  it('clears the patient context on init (CF-030)', () => {
    create(true);
    fixture.detectChanges();
    expect(patientService.clearPatient).toHaveBeenCalledTimes(1);
  });

  it('checks MRS security on construction', () => {
    create(true);
    expect(hasSecurityFor).toHaveBeenCalledWith(MidasFunctions.MRS, true, false, false, true);
    expect(component.canMrs).toBeTrue();
  });

  it('sets canMrs to false when MRS security is denied', () => {
    create(false);
    expect(component.canMrs).toBeFalse();
  });

  it('canCreate returns the canMrs result', () => {
    create(true);
    expect(component.config.canCreate()).toBeTrue();

    create(false);
    expect(component.config.canCreate()).toBeFalse();
  });

  it('rowCode returns MRS when granted, undefined when not', () => {
    create(true);
    expect(component.config.rowCode(null as any)).toBe(MidasFunctions.MRS);

    create(false);
    expect(component.config.rowCode(null as any)).toBeUndefined();
  });

  it('duplicate config hides Type and options', () => {
    create(true);
    expect(component.config.duplicate?.showType).toBe(false);
    expect(component.config.duplicate?.showOptions).toBe(false);
    expect(component.config.duplicate?.title).toBe('Duplicate Medical Records Definition');
  });

  it('duplicate config forces newFocusType to Encounter', () => {
    create(true);
    expect(component.config.duplicate?.newFocusType).toBe('Encounter');
  });

  it('duplicate config forces savedFlags all false except displayDeactivatedItems', () => {
    create(true);
    const flags = component.config.duplicate?.savedFlags;
    expect(flags?.draft).toBe(false);
    expect(flags?.authentication).toBe(false);
    expect(flags?.preview).toBe(false);
  });
});
