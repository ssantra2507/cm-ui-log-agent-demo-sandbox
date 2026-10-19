/* eslint-disable @typescript-eslint/no-explicit-any */
import { DatePipe, Location } from '@angular/common';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { ReactiveFormsModule, UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { Idle } from '@ng-idle/core';
import { Keepalive, NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrModule } from 'ngx-toastr';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  EmployeeService,
  EncounterService as ApiEncounterService,
  FocusDefnCriteriaOrigin,
  FocusService as ApiFocusService,
  HelpService as ApiHelpService,
  HomeService as ApiHomeService,
  MultipleDictLookupResults,
  NeonatalService,
  PatientService as ApiPatientService,
  QMService,
  RDEService as ApiRDEService,
  WorklistService as ApiWorklistService,
} from 'projects/cm-midas-api';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/public_api';
import { HelpService } from 'src/cm-help/service/help.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { EMRLinkService } from 'src/cm-services/core/emrlink.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { RdeService } from 'src/cm-services/core/rde.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { RdeHomeComponent } from './rde-home.component';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { ListboxModule } from 'primeng/listbox';

/**
 * Employee Health lookup/launch, privacy restrictions, search-button state and the remaining
 * RdeHomeComponent branches that the other specs for this component do not reach.
 */
describe('RdeHomeComponent - Employee Health and remaining branches', () => {
  let component: RdeHomeComponent;
  let fixture: ComponentFixture<RdeHomeComponent>;
  let rdeService: RdeService;
  let authService: AuthenticationService;
  let patientService: PatientService;
  let coreService: CoreService;
  let emrLinkService: EMRLinkService;
  let location: Location;
  let router: Router;
  let modalService: BsModalService;
  let user: any;
  let lists: Record<string, Observable<any>>;

  const facilities: MultipleDictLookupResults = {
    DictNum: DictionaryEnum.Facilities,
    Results: {
      Results: [
        { OID: 1, Code: 'FAC1', Name: 'Facility 1', Description: 'Test Facility 1' },
        { OID: 2, Code: 'FAC2', Name: 'Facility 2', Description: 'Test Facility 2' },
      ],
      ColumnHeaders: ['OID', 'Code', 'Name', 'Description'],
    },
  };

  const riskForm = { OID: 100, Name: 'Risk Form', Origin: FocusDefnCriteriaOrigin.RiskManagement, HelpText: '' };
  const ehForm = { OID: 300, Name: 'EH Form', Origin: FocusDefnCriteriaOrigin.RiskRdeEmphealth, HelpText: '' };

  const boot = (): void => {
    fixture.detectChanges();
    tick(1100);
  };

  /** Puts the form in a type/search combination whose validators and error state the test then controls. */
  const setSearch = (formType: string, searchType: string): void => {
    component.rdeForm.controls.formType.setValue(formType);
    component.rdeForm.controls.searchType.setValue(searchType);
  };
  const clearErrors = (...names: string[]): void =>
    names.forEach((name) => component.rdeForm.controls[name].setErrors(null));

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        RouterTestingModule.withRoutes([]),
        ListboxModule,
        CmCoreModule,
        ReactiveFormsModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [RdeHomeComponent],
      providers: [
        AuthenticationService,
        Keepalive,
        CMValidators,
        DatePipe,
        HelpService,
        BsModalService,
        BsModalRef,
        Idle,
        ApiPatientService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiEncounterService,
        ApiWorklistService,
        ApiRDEService,
        ApiFocusService,
        ApiHomeService,
        EmployeeService,
        QMService,
        NeonatalService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RdeHomeComponent);
    component = fixture.componentInstance;
    rdeService = TestBed.inject(RdeService);
    authService = TestBed.inject(AuthenticationService);
    patientService = TestBed.inject(PatientService);
    coreService = TestBed.inject(CoreService);
    emrLinkService = TestBed.inject(EMRLinkService);
    location = TestBed.inject(Location);
    router = TestBed.inject(Router);
    modalService = TestBed.inject(BsModalService);

    user = {
      Code: 'USER1',
      Employee: { OID: 0, Name: '' },
      PrivacyProfile: { MinCharsFirstName: 2, MinCharsLastName: 3 },
    };
    lists = { RSK: of({ Forms: [] }), PTRL: of({ Forms: [] }), RDEEHE: of({ Forms: [] }) };

    spyOn(authService, 'getUser').and.callFake(() => user);
    spyOn(TestBed.inject(DictionaryService), 'getDictionaries').and.returnValue(of([facilities]));
    spyOn(rdeService, 'getFormList').and.callFake((code: string) => lists[code] as any);
    spyOn(coreService, 'getSiteParameter').and.returnValue(of({ Value: 'x' } as any));
    spyOn(location, 'getState').and.returnValue({} as any);
    spyOn(rdeService, 'stopTimeout').and.stub();
    spyOn(rdeService, 'startTimeout').and.stub();
    spyOn(rdeService, 'cleanupHeader').and.stub();
    spyOn(rdeService, 'showFormHeader').and.stub();
    spyOn(TestBed.inject(CommonPropertiesService), 'setMidasUser').and.stub();
    rdeService.isReady = new BehaviorSubject(false);
    rdeService.siteParameters = {
      FacilityIsDictionary: true,
      RDERiskScreenActive: true,
      RDEPatRelScreenActive: true,
      RDEEmployeeScreenActive: true,
    } as any;
    emrLinkService.isReady = new BehaviorSubject(false);
    emrLinkService.urlParameters = {
      InternalID: '',
      FacilityOID: '',
      FacilityName: '',
      IDNumber: '',
      LastName: '',
      FirstName: '',
    };
    emrLinkService.bypassOptions = { facilityEventDateLookup: false, encounterLookup: false, encounterSelect: false };
    emrLinkService.siteParameters = { EnableEMRLinking: false } as any;
    emrLinkService.originalSource = false;
  });

  describe('route reuse', () => {
    it('forces a fresh component on every navigation to the RDE home', fakeAsync(() => {
      boot();
      expect(router.routeReuseStrategy.shouldReuseRoute(null, null)).toBeFalse();
    }));
  });

  describe('card visibility getters', () => {
    it('allThreeCardsVisible is true only when Risk, Patient Relations and Employee Health are all active', fakeAsync(() => {
      boot();
      const params = rdeService.siteParameters as any;
      expect(component.allThreeCardsVisible).toBeTrue();
      params.RDEEmployeeScreenActive = false;
      expect(component.allThreeCardsVisible).toBeFalsy();
      params.RDEEmployeeScreenActive = true;
      params.RDEPatRelScreenActive = false;
      expect(component.allThreeCardsVisible).toBeFalsy();
      params.RDEPatRelScreenActive = true;
      params.RDERiskScreenActive = false;
      expect(component.allThreeCardsVisible).toBeFalsy();
    }));

    it('allThreeCardsVisible is undefined without site parameters', fakeAsync(() => {
      boot();
      (rdeService as any).siteParameters = undefined;
      expect(component.allThreeCardsVisible).toBeUndefined();
    }));

    it('isRiskOrPatientRelations is true for Risk and Patient Relations only', fakeAsync(() => {
      boot();
      component.rdeForm.controls.formType.setValue('risk');
      expect(component.isRiskOrPatientRelations).toBeTrue();
      component.rdeForm.controls.formType.setValue('pt-relation');
      expect(component.isRiskOrPatientRelations).toBeTrue();
      component.rdeForm.controls.formType.setValue('employee-health');
      expect(component.isRiskOrPatientRelations).toBeFalse();
      component.rdeForm.controls.formType.setValue(null);
      expect(component.isRiskOrPatientRelations).toBeFalse();
    }));
  });

  describe('isSearchEnabled', () => {
    beforeEach(fakeAsync(() => boot()));

    it('is false until a search type is chosen', () => {
      component.rdeForm.controls.formType.setValue('risk');
      component.rdeForm.controls.searchType.setValue(null);
      expect(component.isSearchEnabled).toBeFalse();
    });

    it('Employee Health name search needs a valid last and first name', () => {
      setSearch('employee-health', 'nameSearch');
      clearErrors('LastName', 'FirstName');
      expect(component.isSearchEnabled).toBeTrue();
      component.rdeForm.controls.LastName.setErrors({ required: true });
      expect(component.isSearchEnabled).toBeFalse();
      clearErrors('LastName');
      component.rdeForm.controls.FirstName.setErrors({ required: true });
      expect(component.isSearchEnabled).toBeFalse();
    });

    it('Employee Health number search needs only the ID number', () => {
      setSearch('employee-health', 'numberSearch');
      clearErrors('IDNumber');
      expect(component.isSearchEnabled).toBeTrue();
      component.rdeForm.controls.IDNumber.setErrors({ required: true });
      expect(component.isSearchEnabled).toBeFalse();
    });

    it('Employee Health with an unknown search type is not searchable', () => {
      setSearch('employee-health', 'other');
      expect(component.isSearchEnabled).toBeFalse();
    });

    it('Risk and Patient Relations name search needs a valid last and first name', () => {
      setSearch('risk', 'nameSearch');
      clearErrors('LastName', 'FirstName');
      expect(component.isSearchEnabled).toBeTrue();
      component.rdeForm.controls.LastName.setErrors({ required: true });
      expect(component.isSearchEnabled).toBeFalse();
      clearErrors('LastName');
      component.rdeForm.controls.FirstName.setErrors({ required: true });
      expect(component.isSearchEnabled).toBeFalse();
    });

    it('Risk and Patient Relations number search needs both the ID number and the ID type', () => {
      setSearch('pt-relation', 'numberSearch');
      clearErrors('IDNumber', 'IDType');
      expect(component.isSearchEnabled).toBeTrue();
      component.rdeForm.controls.IDNumber.setErrors({ required: true });
      expect(component.isSearchEnabled).toBeFalse();
      clearErrors('IDNumber');
      component.rdeForm.controls.IDType.setErrors({ required: true });
      expect(component.isSearchEnabled).toBeFalse();
    });

    it('Risk with an unknown search type is not searchable', () => {
      setSearch('risk', 'other');
      expect(component.isSearchEnabled).toBeFalse();
    });

    it('is false when no form type is chosen', () => {
      component.rdeForm.controls.formType.setValue(null);
      component.rdeForm.controls.searchType.setValue('nameSearch');
      expect(component.isSearchEnabled).toBeFalse();
    });
  });

  describe('field change handlers', () => {
    it('keeps the hospital name when a hospital is picked and clears it when removed', fakeAsync(() => {
      boot();
      component.rdeForm.controls.Hospital.setValue({ OID: 5, Name: 'Hospital 5' });
      expect(component.hospitalName).toBe('Hospital 5');
      expect(component.rdeForm.controls.HospitalName.value).toBe('Hospital 5');
      component.rdeForm.controls.Hospital.setValue(null);
      expect(component.hospitalName).toBe('');
      expect(component.rdeForm.controls.HospitalName.value).toBe('');
    }));

    it('Employee Health number search needs no ID type', fakeAsync(() => {
      boot();
      component.rdeForm.controls.formType.setValue('employee-health');
      component.rdeForm.controls.searchType.setValue('numberSearch');
      expect(component.rdeForm.controls.IDType.validator).toBeNull();
      expect(component.rdeForm.controls.IDType.errors).toBeNull();
    }));

    it('Risk number search requires the ID type when the form is opened from RDE', fakeAsync(() => {
      boot();
      rdeService.originalSource = 'RDE';
      component.rdeForm.controls.formType.setValue('risk');
      component.rdeForm.controls.searchType.setValue('numberSearch');
      expect(component.rdeForm.controls.IDType.validator).not.toBeNull();
    }));

    it('Risk number search leaves the ID type validators alone when the form is opened from an EMR', fakeAsync(() => {
      boot();
      rdeService.originalSource = 'EMR';
      component.rdeForm.controls.IDType.setValidators(null);
      component.rdeForm.controls.formType.setValue('risk');
      component.rdeForm.controls.searchType.setValue('numberSearch');
      expect(component.rdeForm.controls.IDType.validator).toBeNull();
    }));

    it('name search does not require names when the privacy profile sets no minimum length', fakeAsync(() => {
      user.PrivacyProfile = { MinCharsFirstName: 0, MinCharsLastName: 0 };
      boot();
      component.rdeForm.controls.formType.setValue('risk');
      component.rdeForm.controls.searchType.setValue('nameSearch');
      expect(component.rdeForm.controls.LastName.errors).toBeNull();
      expect(component.rdeForm.controls.FirstName.errors).toBeNull();
    }));

    it('name search requires the names when the privacy profile sets a minimum length', fakeAsync(() => {
      boot();
      component.rdeForm.controls.formType.setValue('risk');
      component.rdeForm.controls.searchType.setValue('nameSearch');
      expect(component.rdeForm.controls.LastName.validator).not.toBeNull();
      expect(component.rdeForm.controls.LastName.errors).toEqual(jasmine.objectContaining({ required: true }));
    }));
  });

  describe('form lists', () => {
    it('opens straight into the Employee Health form named by an EMR InternalID', fakeAsync(() => {
      emrLinkService.urlParameters.InternalID = '300';
      lists['RDEEHE'] = of({ Forms: [ehForm] });
      boot();
      expect(component.employeeHealthForms.length).toBe(1);
      expect(component.forms.length).toBe(1);
      expect(component.rdeForm.controls.formType.value).toBe('employee-health');
      expect(component.rdeForm.controls.selectedForm.value).toEqual(ehForm as any);
    }));

    it('logs and carries on when the Patient Relations or Employee Health list fails', fakeAsync(() => {
      spyOn(console, 'log');
      lists['PTRL'] = throwError(() => 'ptrl failed');
      lists['RDEEHE'] = throwError(() => 'eh failed');
      boot();
      expect(console.log).toHaveBeenCalledWith('ptrl failed');
      expect(console.log).toHaveBeenCalledWith('eh failed');
    }));

    it('shows only Employee Health as the active card when it is the only enabled section', fakeAsync(() => {
      rdeService.siteParameters = {
        RDERiskScreenActive: false,
        RDEPatRelScreenActive: false,
        RDEEmployeeScreenActive: true,
      } as any;
      boot();
      expect(component.isEmployeeHealthCardSelected).toBeTrue();
      expect(component.isRiskCardSelected).toBeFalse();
      expect(component.isPatientRelationsCardSelected).toBeFalse();
    }));

    it('selects the Employee Health card via setFormType and lists its forms', fakeAsync(() => {
      lists['RDEEHE'] = of({ Forms: [ehForm] });
      boot();
      component.setFormType('employee-health');
      expect(component.isEmployeeHealthCardSelected).toBeTrue();
      expect(component.isRiskCardSelected).toBeFalse();
      expect(component.isPatientRelationsCardSelected).toBeFalse();
      expect(component.forms).toBe(component.employeeHealthForms);
    }));
  });

  describe('persisted form state', () => {
    const state = (extra: any = {}): any => ({
      FacilityOID: 1,
      EventDate: '01/01/2026',
      FormOrigin: FocusDefnCriteriaOrigin.RiskManagement,
      FormOID: 100,
      ...extra,
    });

    it('uses the Risk forms carried in the state when none loaded yet', fakeAsync(() => {
      (location.getState as jasmine.Spy).and.returnValue(
        state({ RiskForms: [{ label: 'Risk Form', value: riskForm }] })
      );
      boot();
      expect(component.forms.length).toBe(1);
      expect(component.rdeForm.controls.selectedForm.value).toEqual(riskForm as any);
    }));

    it('uses the freshly loaded Risk forms when there are some', fakeAsync(() => {
      lists['RSK'] = of({ Forms: [riskForm] });
      (location.getState as jasmine.Spy).and.returnValue(state({ RiskForms: [] }));
      boot();
      expect(component.forms).toBe(component.riskForms);
    }));
  });

  describe('facility drop-down event', () => {
    it('sets the facility whose OID is in the event detail', fakeAsync(() => {
      boot();
      component['facilityEvent']({ detail: 2 });
      expect(component.rdeForm.controls.Facility.value.OID).toBe(2);
      component['facilityEvent']({ detail: 99 });
      expect(component.rdeForm.controls.Facility.value).toBeUndefined();
    }));
  });

  describe('privacy restrictions', () => {
    it('ignores a form type change when the user has no privacy profile', fakeAsync(() => {
      user.PrivacyProfile = undefined;
      boot();
      component.rdeForm.controls.formType.setValue('employee-health');
      expect(component.blockLookupByFacility).toBeFalse();
    }));

    it('disables the Hospital lookup for Employee Health when the profile blocks it', fakeAsync(() => {
      user.PrivacyProfile = { BlockEmpLookByName: true, BlockEmpLookByNumber: true, BlockEmpLookByFacility: true };
      boot();
      component.rdeForm.controls.formType.setValue('employee-health');
      expect(component.blockLookupByName).toBeTrue();
      expect(component.blockLookupByNumber).toBeTrue();
      expect(component.blockLookupByFacility).toBeTrue();
      expect(component.rdeForm.controls.Hospital.disabled).toBeTrue();
    }));

    it('keeps the Hospital lookup enabled for Employee Health when the profile allows it', fakeAsync(() => {
      user.PrivacyProfile = {};
      boot();
      component.rdeForm.controls.formType.setValue('employee-health');
      expect(component.blockLookupByName).toBeFalse();
      expect(component.blockLookupByNumber).toBeFalse();
      expect(component.blockLookupByFacility).toBeFalse();
      expect(component.rdeForm.controls.Hospital.enabled).toBeTrue();
    }));

    it('lifts the name/number restrictions for a guest RDE user whose EMR link passes lookup data', fakeAsync(() => {
      user.Code = 'RDEEHE';
      user.PrivacyProfile = { BlockLookupByName: true, BlockLookupByNumber: true };
      emrLinkService.urlParameters.LastName = 'DOE';
      boot();
      component.rdeForm.controls.formType.setValue('risk');
      expect(component.blockLookupByName).toBeFalse();
      expect(component.blockLookupByNumber).toBeFalse();
    }));

    it('keeps the restrictions for a guest RDE user when the EMR link passes no lookup data', fakeAsync(() => {
      user.Code = 'PRDE';
      user.PrivacyProfile = { BlockLookupByName: true, BlockLookupByNumber: true };
      boot();
      component.rdeForm.controls.formType.setValue('risk');
      expect(component.blockLookupByName).toBeTrue();
      expect(component.blockLookupByNumber).toBeTrue();
    }));
  });

  describe('navigation and headers for Employee Health', () => {
    beforeEach(fakeAsync(() => boot()));

    it('submitFormNavigation goes to the employee lookup', () => {
      component.rdeForm.controls.formType.setValue('employee-health');
      component['submitFormNavigation']();
      expect(component.showPatientLookup).toBeTrue();
      expect(rdeService.showFormHeader).toHaveBeenCalledWith(false);
    });

    it('updateFormHeaders titles the step "Select an Employee"', () => {
      component.rdeForm.controls.formType.setValue('employee-health');
      component.rdeForm.controls.selectedForm.setValue(ehForm);
      component.showPatientLookup = true;
      component.updateFormHeaders();
      expect(component.formTitle).toBe('Select an Employee');
      expect(rdeService.rdeFormName).toBe('EH Form');
    });

    it('resetForm lists the Employee Health forms', () => {
      component.employeeHealthForms = [{ label: 'EH Form', value: ehForm }];
      component.rdeForm.controls.formType.setValue('employee-health');
      component['resetForm']();
      expect(component.forms).toBe(component.employeeHealthForms);
    });
  });

  describe('search key handling', () => {
    beforeEach(fakeAsync(() => boot()));

    const enterKey = (key: string): KeyboardEvent => {
      const event = new KeyboardEvent('keydown', { key });
      spyOn(event, 'preventDefault');
      return event;
    };

    it('runs the lookup on Enter when the search is enabled', () => {
      spyOn(component as any, 'showPatientEncounterLookup');
      setSearch('risk', 'nameSearch');
      clearErrors('LastName', 'FirstName');
      const event = enterKey('Enter');
      component.onSearchFieldKeydown(event);
      expect(event.preventDefault).toHaveBeenCalled();
      expect(component['showPatientEncounterLookup']).toHaveBeenCalled();
    });

    it('ignores Enter when the search is not enabled', () => {
      spyOn(component as any, 'showPatientEncounterLookup');
      setSearch('risk', 'nameSearch');
      component.rdeForm.controls.LastName.setErrors({ required: true });
      component.onSearchFieldKeydown(enterKey('Enter'));
      expect(component['showPatientEncounterLookup']).not.toHaveBeenCalled();
    });

    it('ignores other keys', () => {
      spyOn(component as any, 'showPatientEncounterLookup');
      setSearch('risk', 'nameSearch');
      clearErrors('LastName', 'FirstName');
      component.onSearchFieldKeydown(enterKey('a'));
      expect(component['showPatientEncounterLookup']).not.toHaveBeenCalled();
    });
  });

  describe('employee lookup', () => {
    let employeeTable: { filterEmployeeResults: jasmine.Spy; selectedEmployee?: any };
    const employees = { Results: [] } as any;

    beforeEach(fakeAsync(() => {
      boot();
      employeeTable = { filterEmployeeResults: jasmine.createSpy('filterEmployeeResults') };
      (component as any).employeeTable = employeeTable;
      spyOn(rdeService, 'rdeEmployeeLookupByNumber').and.returnValue(of(employees));
      spyOn(rdeService, 'rdeEmployeeLookupByName').and.returnValue(of(employees));
      component.rdeForm.controls.formType.setValue('employee-health');
    }));

    it('showPatientEncounterLookup hands Employee Health over to the employee lookup', () => {
      spyOn(component as any, 'showEmployeeLookup');
      spyOn(component as any, 'patientEncounterLookup');
      component['showPatientEncounterLookup']();
      expect(component['showEmployeeLookup']).toHaveBeenCalled();
      expect(component['patientEncounterLookup']).not.toHaveBeenCalled();
    });

    it('searches by employee number within the chosen hospital', () => {
      component.rdeForm.controls.searchType.setValue('numberSearch');
      component.rdeForm.controls.IDNumber.setValue('E123');
      component.rdeForm.controls.Hospital.setValue({ OID: 7, Name: 'H7' });
      component['showEmployeeLookup']();
      expect(rdeService.rdeEmployeeLookupByNumber).toHaveBeenCalledWith(7, 'E123');
      expect(component.showEncounterTable).toBeTrue();
      expect(component.employeeResults).toBe(employees);
      expect(employeeTable.filterEmployeeResults).toHaveBeenCalledWith(employees);
    });

    it('searches by name with no hospital when none is chosen', () => {
      component.rdeForm.controls.searchType.setValue('nameSearch');
      component.rdeForm.controls.LastName.setValue('Doe');
      component.rdeForm.controls.FirstName.setValue('Jane');
      component.rdeForm.controls.Hospital.setValue(null);
      component['showEmployeeLookup']();
      expect(rdeService.rdeEmployeeLookupByName).toHaveBeenCalledWith(0, 'Doe', 'Jane');
    });

    it('sends blank names and number when the fields are empty', () => {
      component.rdeForm.controls.searchType.setValue('nameSearch');
      component['employeeLookup']();
      expect(rdeService.rdeEmployeeLookupByName).toHaveBeenCalledWith(0, '', '');
      component.rdeForm.controls.searchType.setValue('numberSearch');
      component['employeeLookup']();
      expect(rdeService.rdeEmployeeLookupByNumber).toHaveBeenCalledWith(0, '');
    });
  });

  describe('patient lookup defaults', () => {
    it('falls back to facility 0, a blank ID type and an empty event date', fakeAsync(() => {
      boot();
      const encounterTable = { filterPatientResults: jasmine.createSpy('filterPatientResults') };
      (component as any).encounterTable = encounterTable;
      const lookup = spyOn(patientService, 'rdeLookUpByName').and.returnValue(of({} as any));
      component.rdeForm.controls.searchType.setValue('nameSearch');
      component.rdeForm.controls.Facility.setValue({ OID: 0 });
      component.rdeForm.controls.eventDate.setValue('');
      component['patientEncounterLookup']();
      const [params, eventDate] = lookup.calls.mostRecent().args;
      expect(params.FacilityOID).toBe(0);
      expect((params as any).IDTypeOID).toBe(' ');
      expect(eventDate).toBe('');
      expect(encounterTable.filterPatientResults).toHaveBeenCalled();
    }));
  });

  describe('launchForm', () => {
    let navigate: jasmine.Spy;

    beforeEach(fakeAsync(() => {
      boot();
      navigate = spyOn(component as any, 'navigateToFormEntry');
      component.rdeForm.controls.selectedForm.setValue(ehForm);
      component.rdeForm.controls.eventDate.setValue('01/01/2026');
    }));

    it('opens an Employee Health form for the chosen employee and hospital', () => {
      component.rdeForm.controls.formType.setValue('employee-health');
      component.rdeForm.controls.Hospital.setValue({ OID: 9, Name: 'H9' });
      (component as any).employeeTable = { selectedEmployee: { OID: 55 } };
      component['launchForm']();
      expect(navigate).toHaveBeenCalledWith(300, 9, '01/01/2026', null, null, 55);
    });

    it('uses employee 0 and hospital 0 when none carries an OID', () => {
      component.rdeForm.controls.formType.setValue('employee-health');
      component.rdeForm.controls.Hospital.setValue(null);
      (component as any).employeeTable = { selectedEmployee: {} };
      component['launchForm']();
      expect(navigate).toHaveBeenCalledWith(300, 0, '01/01/2026', null, null, 0);
    });

    it('opens the form without a patient when the Employee Health table is not there', () => {
      component.rdeForm.controls.formType.setValue('employee-health');
      (component as any).employeeTable = undefined;
      component['launchForm']();
      expect(navigate).toHaveBeenCalledWith(300, 0, '01/01/2026');
    });

    it('uses blank patient and encounter ids when the selected encounter has none', () => {
      component.rdeForm.controls.formType.setValue('risk');
      component.rdeForm.controls.entryType.setValue('patient');
      component.rdeForm.controls.Facility.setValue(undefined);
      const encounter = { PatOID: 0, EncOID: 0 };
      (component as any).encounterTable = { selectedEncounter: encounter, encounterList: [encounter] };
      component['launchForm']();
      expect(navigate).toHaveBeenCalledWith(300, 0, '01/01/2026', 0, 0);
    });
  });

  describe('navigateToFormEntry / getRdeFormParameters', () => {
    beforeEach(fakeAsync(() => {
      boot();
      component.rdeForm.controls.selectedForm.setValue(ehForm);
    }));

    it('routes to the form entry page with the default patient, encounter and employee', () => {
      spyOn(coreService, 'requestUserFormInit').and.returnValue(of({ LockID: 3, WorkID: 4 } as any));
      const setParams = spyOn(rdeService, 'setFormStateParams');
      const navigate = spyOn(router, 'navigate');
      component['navigateToFormEntry'](300, 2, '01/01/2026');
      expect(setParams.calls.mostRecent().args[0]).toEqual(
        jasmine.objectContaining({ PatientOID: null, EncOID: null, EmployeeOID: null, LockID: 3, WorkOID: 4 })
      );
      expect(navigate).toHaveBeenCalledWith(['/rde/forms', 300], { replaceUrl: true });
    });

    it('shows the lock message instead of navigating when the record is locked', () => {
      spyOn(coreService, 'requestUserFormInit').and.returnValue(of({ LockMessage: 'Locked by X' } as any));
      const modalContent: any = {};
      spyOn(modalService, 'show').and.returnValue({ content: modalContent } as any);
      const navigate = spyOn(router, 'navigate');
      component['navigateToFormEntry'](300, 2, '01/01/2026');
      expect(modalContent.message).toBe('Locked by X');
      expect(navigate).not.toHaveBeenCalled();
    });

    it('defaults the lock id to 0', () => {
      const params = component['getRdeFormParameters'](1, 2, '01/01/2026', 3, undefined, 4);
      expect(params.LockID).toBe(0);
      expect(params.EmployeeOID).toBeNull();
      expect(params.EmployeeName).toBeUndefined();
    });

    it('adds the employee details for an Employee Health form', () => {
      (component as any).employeeTable = {
        selectedEmployee: { Name: 'Doe, Jane', Code: 'E1', JobTitle: 'RN', Department: 'ICU' },
      };
      const params = component['getRdeFormParameters'](null, null, '01/01/2026', 3, 5, 4, 55);
      expect(params).toEqual(
        jasmine.objectContaining({
          EmployeeOID: 55,
          EmployeeName: 'Doe, Jane',
          EmployeeCode: 'E1',
          EmployeeJobTitle: 'RN',
          EmployeeDepartment: 'ICU',
        })
      );
    });

    it('skips the employee details when there is no employee or no employee row', () => {
      (component as any).employeeTable = { selectedEmployee: { Name: 'Doe, Jane' } };
      expect(component['getRdeFormParameters'](1, 2, 'd', 3, 5, 4, 0).EmployeeName).toBeUndefined();
      (component as any).employeeTable = undefined;
      expect(component['getRdeFormParameters'](1, 2, 'd', 3, 5, 4, 55).EmployeeName).toBeUndefined();
    });

    it('sends blank search fields when the form has no search controls', () => {
      component.rdeForm = new UntypedFormGroup({
        selectedForm: new UntypedFormControl({ Name: 'EH Form', Origin: 'x', OID: 300 }),
      });
      const params = component['getRdeFormParameters'](1, 2, 'd', 3, 5, 4);
      expect(params.SearchType).toBe('');
      expect(params.LastNameSearch).toBe('');
      expect(params.FirstNameSearch).toBe('');
      expect(params.IDNumberSearch).toBe('');
      expect(params.IDTypeSearch).toBe('');
    });
  });
});
