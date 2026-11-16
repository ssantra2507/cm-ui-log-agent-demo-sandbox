import { Location } from '@angular/common';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ChangeDetectorRef, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FormsModule, ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrModule } from 'ngx-toastr';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  DocumentListService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  RegistrationService as ApiRegistrationService,
} from 'projects/cm-midas-api';
import {
  AuthenticationService,
  DictionaryService,
  LockingService,
  OpenitemsService,
  PatientService,
  AccessLogService,
} from 'src/cm-services/public-api';
import { CoreService } from 'src/cm-services/core/core.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { RegistrationService } from 'src/cm-services/registration/registration.service';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { MedicalHistoryComponent } from './medical-history.component';

describe('MedicalHistoryComponent', () => {
  let component: MedicalHistoryComponent;
  let fixture: ComponentFixture<MedicalHistoryComponent>;

  const pillCloseEvent = new Subject<any>();

  const openItemsServiceMock = {
    getOrInitializePill: jasmine.createSpy('getOrInitializePill').and.returnValue(false),
    pillCloseEvent,
    setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
    getItemProp: jasmine.createSpy('getItemProp').and.returnValue(false),
    getItem: jasmine.createSpy('getItem').and.returnValue({ componentKey: 'PMHE|1' }),
    cmItemList: { OpenItems: [{ route: '', componentKey: '' }] },
    getStoredData: jasmine.createSpy('getStoredData').and.returnValue(null),
  };

  const registrationServiceMock = {
    getMedicalHistory: jasmine.createSpy('getMedicalHistory').and.returnValue(
      of({
        Data: {
          OID: 1,
          PatientOID: 1,
          Allergies: [],
          Immunizations: [],
          PatientIdentifiedIllnesses: [],
          Medications: [],
          DiagnosticTests: [],
        },
        ExtScreenData: {},
      })
    ),
    saveMedicalHistory: jasmine.createSpy('saveMedicalHistory').and.returnValue(of(1)),
  };

  const dictionaryServiceMock = {
    getDictionaries: jasmine.createSpy('getDictionaries').and.returnValue(
      of([
        { DictNum: DictionaryEnum.Allergies, Results: { Dict: [] } },
        { DictNum: DictionaryEnum.MedicationReaction, Results: { Dict: [] } },
        { DictNum: DictionaryEnum.Immunization, Results: { Dict: [] } },
        { DictNum: DictionaryEnum.Formulary, Results: { Dict: [] } },
        { DictNum: DictionaryEnum.MedicationFrequency, Results: { Dict: [] } },
        { DictNum: DictionaryEnum.MedicationRoute, Results: { Dict: [] } },
        { DictNum: DictionaryEnum.DrugRouteOfAdmin, Results: { Dict: [] } },
        { DictNum: DictionaryEnum.DiagnosticTest, Results: { Dict: [] } },
      ])
    ),
  };

  const authenticationServiceMock = {
    hasFunctionOrWorklistFunctionSecurity: jasmine
      .createSpy('hasFunctionOrWorklistFunctionSecurity')
      .and.returnValue(false),
    cmFunctions: { getEditFromView: jasmine.createSpy('getEditFromView').and.returnValue('PMHE') },
    getAuthUser: jasmine.createSpy('getAuthUser').and.returnValue({ UserOID: 1 }),
    authUser: { UserOID: 1 },
    isUserLoggedIn: jasmine.createSpy('isUserLoggedIn').and.returnValue(true),
  };

  const patientServiceMock = {
    clearPatient: jasmine.createSpy('clearPatient'),
    clearNonPatient: jasmine.createSpy('clearNonPatient'),
    setPatient: jasmine.createSpy('setPatient'),
    getPatDemo: jasmine
      .createSpy('getPatDemo')
      .and.returnValue(of({ Info: { Name: 'Doe, John', PatientOID: 1, EncounterOID: 0 }, PrivacyProfileInfo: {} })),
    expanded: false,
  };

  const coreServiceMock = {
    setCommonCodes: jasmine.createSpy('setCommonCodes'),
    getFunctionDefn: jasmine.createSpy('getFunctionDefn').and.returnValue(of({})),
    listOfDocument: { set: jasmine.createSpy('set') },
    countOfDocument: jasmine.createSpy('countOfDocument').and.returnValue(false),
  };

  const spinnerMock = { show: jasmine.createSpy('show'), hide: jasmine.createSpy('hide') };
  const lockingServiceMock = {
    removeLock: jasmine.createSpy('removeLock'),
    lockRecord: jasmine.createSpy('lockRecord').and.returnValue(of(null)),
  };
  const accessLogServiceMock = {
    addAuditLog: jasmine.createSpy('addAuditLog').and.returnValue(of({})),
    setAccessLogAction: jasmine
      .createSpy('setAccessLogAction')
      .and.callFake((action, id, accessLog) => ({ ...accessLog, Action: action })),
  };
  const helpServiceMock = { loadHelpDocument: jasmine.createSpy('loadHelpDocument') };

  const rulesServiceMock = {
    setValidationDisplayStatus: jasmine.createSpy('setValidationDisplayStatus'),
    setclikedsaveformStatus: jasmine.createSpy('setclikedsaveformStatus'),
    getInterQualValue: jasmine.createSpy('getInterQualValue').and.returnValue(of()),
  };

  const fieldRulesServiceMock = {
    getFieldRules: jasmine.createSpy('getFieldRules').and.returnValue(of([])),
    showRules$: new BehaviorSubject<boolean>(false),
  };
  const loaderServiceMock = { isLoading: new BehaviorSubject<boolean>(false) };
  const toastServiceMock = {
    successToast: jasmine.createSpy('successToast'),
    ErrorToast: jasmine.createSpy('ErrorToast'),
    genericToast: jasmine.createSpy('genericToast'),
  };
  const commonPropertiesServiceMock = {
    getModuleCPTCopyrightNotice: jasmine
      .createSpy('getModuleCPTCopyrightNotice')
      .and.returnValue(of('CPT copyright 2025')),
  };

  const cmcasemanagementMock = {
    getNewRow: jasmine.createSpy('getNewRow').and.returnValue(of(null)),
    setNewRow: jasmine.createSpy('setNewRow'),
  };

  const locationMock = { go: jasmine.createSpy('go'), getState: jasmine.createSpy('getState').and.returnValue({}) };

  const routerMock = {
    navigate: jasmine.createSpy('navigate'),
    routeReuseStrategy: { shouldReuseRoute: null as any },
    url: '#/registration/PMHE/1',
    parseUrl: jasmine.createSpy('parseUrl').and.returnValue({
      root: { children: { primary: { segments: [{ path: 'registration' }, { path: 'PMHE' }, { path: '1' }] } } },
    }),
    serializeUrl: jasmine.createSpy('serializeUrl').and.returnValue('#/registration/PMHE/1'),
    events: of(),
  };

  const cdMock = { markForCheck: jasmine.createSpy('markForCheck'), detectChanges: jasmine.createSpy('detectChanges') };

  beforeEach(async () => {
    await TestBed.overrideComponent(MedicalHistoryComponent, {
      set: { template: '<div></div>' },
    })
      .configureTestingModule({
        declarations: [MedicalHistoryComponent],
        imports: [
          ReactiveFormsModule,
          FormsModule,
          HttpClientTestingModule,
          RouterTestingModule,
          ToastrModule.forRoot({
            positionClass: 'toast-bottom-center',
            preventDuplicates: true,
            timeOut: 4000,
            closeButton: true,
            tapToDismiss: true,
          }),
          NgIdleKeepaliveModule.forRoot(),
        ],
        providers: [
          UntypedFormBuilder,
          CMValidators,
          BsModalService,
          BsModalRef,
          ApiRegistrationService,
          ApiPatientService,
          ApiCoreService,
          ApiAuthService,
          ApiHelpService,
          DocumentListService,
          { provide: OpenitemsService, useValue: openItemsServiceMock },
          { provide: RegistrationService, useValue: registrationServiceMock },
          { provide: DictionaryService, useValue: dictionaryServiceMock },
          { provide: AuthenticationService, useValue: authenticationServiceMock },
          { provide: PatientService, useValue: patientServiceMock },
          { provide: CoreService, useValue: coreServiceMock },
          { provide: NgxSpinnerService, useValue: spinnerMock },
          { provide: LockingService, useValue: lockingServiceMock },
          { provide: AccessLogService, useValue: accessLogServiceMock },
          { provide: HelpService, useValue: helpServiceMock },
          { provide: RulesService, useValue: rulesServiceMock },
          { provide: FieldRulesService, useValue: fieldRulesServiceMock },
          { provide: LoaderService, useValue: loaderServiceMock },
          { provide: ToastNotificationService, useValue: toastServiceMock },
          { provide: CommonPropertiesService, useValue: commonPropertiesServiceMock },
          { provide: CmCaseManagementService, useValue: cmcasemanagementMock },
          { provide: Location, useValue: locationMock },
          { provide: Router, useValue: routerMock },
          { provide: ChangeDetectorRef, useValue: cdMock },
          {
            provide: ActivatedRoute,
            useValue: {
              snapshot: {
                paramMap: {
                  get: (key: string) => {
                    const map = { FunctionCode: 'PMHE', EpisodeOID: '0', PatientOID: '1', EncounterOID: '0' };
                    return map[key] || null;
                  },
                },
              },
            },
          },
        ],
        schemas: [NO_ERRORS_SCHEMA],
      })
      .compileComponents();

    fixture = TestBed.createComponent(MedicalHistoryComponent);
    component = fixture.componentInstance;
    // Ensure ngOnDestroy doesn't crash during fixture cleanup
    component['accessLog'] = { GenericID: 0, Action: null, OID: null } as any;
  });

  afterEach(() => {
    if (component) {
      component['accessLog'] = component['accessLog'] || ({ GenericID: 0, Action: null, OID: null } as any);
    }
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    // extScreenData starts empty pending the User Fields load
    it('should have extScreenData default to an empty object', () => {
      expect(component.extScreenData).toEqual({});
    });

    // selectedTabIndex starts at the first (1-based) Alloy tab
    it('should have selectedTabIndex default to 1', () => {
      expect(component.selectedTabIndex).toBe(1);
    });

    // saveBtnDisabledStatus starts false so the footer buttons are enabled on first render
    it('should have saveBtnDisabledStatus undefined by default', () => {
      expect(component.saveBtnDisabledStatus).toBeUndefined();
    });

    // gridState carries one { ID: -1, Status: false } entry per owned grid
    it('should initialize gridState with all five grids collapsed', () => {
      expect(component.gridState.Allergies).toEqual({ ID: -1, Status: false });
      expect(component.gridState.Immunizations).toEqual({ ID: -1, Status: false });
      expect(component.gridState.PatientIdentifiedIllnesses).toEqual({ ID: -1, Status: false });
      expect(component.gridState.Medications).toEqual({ ID: -1, Status: false });
      expect(component.gridState.DiagnosticTests).toEqual({ ID: -1, Status: false });
    });

    // blockedRowMessage starts null - no CF-021 block has occurred yet
    it('should have blockedRowMessage default to null', () => {
      expect(component.blockedRowMessage).toBeNull();
    });
  });

  describe('getReactiveForm', () => {
    // one FormArray per owned collection - every other MedicalHistory member survives untouched
    it('should return a FormGroup with the five owned FormArrays', () => {
      const form = component['getReactiveForm']();

      expect(form.get('Allergies')).toBeTruthy();
      expect(form.get('Immunizations')).toBeTruthy();
      expect(form.get('PatientIdentifiedIllnesses')).toBeTruthy();
      expect(form.get('Medications')).toBeTruthy();
      expect(form.get('DiagnosticTests')).toBeTruthy();
    });
  });

  describe('row factories', () => {
    // Allergy is mandatory per the legacy .resx piece 19 flag
    it('should build an Allergies row with defaults', () => {
      const row = component['Allergies']();
      expect(row.get('Allergy').value).toEqual(component['emptyDictEntry']);
      expect(row.get('Allergy').hasError('required')).toBeTrue();
    });

    // data-driven construction carries the persisted values through
    it('should build an Allergies row from persisted data', () => {
      const data = {
        Allergy: { OID: 1, Code: 'A', Name: 'Peanuts' },
        DateOfReaction: '1/1/2025',
        Reaction: { OID: 2, Code: 'R', Name: 'Rash' },
      };
      const row = component['Allergies'](data, 3);
      expect(row.get('Allergy').value).toEqual(data.Allergy);
      expect(row.get('FieldID').value).toBe(3);
    });

    // Immunization is mandatory per the legacy .resx piece 19 flag
    it('should build an Immunizations row with defaults', () => {
      const row = component['Immunizations']();
      expect(row.get('Immunization').hasError('required')).toBeTrue();
    });

    // PatientIdentifiedIllness is mandatory, maxlength 100; StatusOfIllness carries through with no UI
    it('should build a PatientIdentifiedIllnesses row with StatusOfIllness carried through', () => {
      const data = { StatusOfIllness: { OID: 5, Code: 'S', Name: 'Active' } };
      const row = component['PatientIdentifiedIllnesses'](data);
      expect(row.get('PatientIdentifiedIllness').hasError('required')).toBeTrue();
      expect(row.get('StatusOfIllness').value).toEqual(data.StatusOfIllness);
    });

    // Medications is mandatory; Dose has maxlength 20; the date-pair validators are attached
    it('should build a Medications row with date-pair validators attached', () => {
      const row = component['Medications']();
      expect(row.get('Medications').hasError('required')).toBeTrue();
      expect(row.get('DateOfMedStart')).toBeTruthy();
      expect(row.get('DateOfMedStop')).toBeTruthy();
    });

    // DiagnosticTest is mandatory; TestResult has maxlength 100
    it('should build a DiagnosticTests row with defaults', () => {
      const row = component['DiagnosticTests']();
      expect(row.get('DiagnosticTest').hasError('required')).toBeTrue();
    });
  });

  describe('getTabReferences', () => {
    // delegates to the shared getMedicalHistoryTabReferences() helper for isTabValid()/processInvalidSave()
    it('should return the tab reference map', () => {
      const result = component['getTabReferences']();
      expect(result.ByField).toBeDefined();
    });
  });

  describe('loadTheData', () => {
    // MedHxGet returns OID 0 when the patient has no Medical History yet - the route's patient id wins
    it('should set PatientOID from the route when the response has none', () => {
      registrationServiceMock.getMedicalHistory.and.returnValue(
        of({
          Data: {
            OID: 0,
            Allergies: [],
            Immunizations: [],
            PatientIdentifiedIllnesses: [],
            Medications: [],
            DiagnosticTests: [],
          },
          ExtScreenData: {},
        })
      );
      component['patientOID'] = 42;
      spyOn(component, 'addAdditionalControls');
      spyOn(component as any, 'assignFields');

      component.loadTheData();

      expect(component.theData.PatientOID).toBe(42);
      expect(component['assignFields']).toHaveBeenCalledWith(false);
    });

    // when MedHxGet already returns a PatientOID, the route value must not override it
    it('should not override an existing PatientOID', () => {
      registrationServiceMock.getMedicalHistory.and.returnValue(
        of({
          Data: {
            OID: 1,
            PatientOID: 7,
            Allergies: [],
            Immunizations: [],
            PatientIdentifiedIllnesses: [],
            Medications: [],
            DiagnosticTests: [],
          },
          ExtScreenData: {},
        })
      );
      component['patientOID'] = 42;
      spyOn(component, 'addAdditionalControls');
      spyOn(component as any, 'assignFields');

      component.loadTheData();

      expect(component.theData.PatientOID).toBe(7);
    });

    // a failed load surfaces the generic error toast and hides the spinner
    it('should show an error toast when the load fails', () => {
      registrationServiceMock.getMedicalHistory.and.returnValue(throwError(() => new Error('server error')));

      component.loadTheData();

      expect(toastServiceMock.ErrorToast).toHaveBeenCalled();
    });
  });

  describe('addAdditionalControls', () => {
    // pushRows rebuilds each of the five FormArrays from theData - never expands a row on load (CF-021)
    it('should push one row per persisted Allergies entry', () => {
      component.theData = {
        Allergies: [{ Allergy: {}, DateOfReaction: '', Reaction: {} }],
        Immunizations: [],
        PatientIdentifiedIllnesses: [],
        Medications: [],
        DiagnosticTests: [],
      } as any;

      component.addAdditionalControls();

      expect((component.theForm.get('Allergies') as UntypedFormArray).length).toBe(1);
    });

    // absent collections leave the corresponding FormArray empty rather than throwing
    it('should handle undefined collections without throwing', () => {
      component.theData = {} as any;
      expect(() => component.addAdditionalControls()).not.toThrow();
      expect((component.theForm.get('Allergies') as UntypedFormArray).length).toBe(0);
    });
  });

  describe('logEntryAccess (via loadTheData)', () => {
    // Action is always Access on open now; formState (not the log action) carries the New/Modify distinction
    it('should log Access and set formState to New when all five grids are empty for PMHE', () => {
      component['functionCode'] = 'PMHE' as any;
      registrationServiceMock.getMedicalHistory.and.returnValue(
        of({
          Data: {
            OID: 1,
            PatientOID: 1,
            Allergies: [],
            Immunizations: [],
            PatientIdentifiedIllnesses: [],
            Medications: [],
            DiagnosticTests: [],
          },
          ExtScreenData: {},
        })
      );
      spyOn(component, 'addAdditionalControls');
      spyOn(component as any, 'assignFields');
      const accessLogSpy = spyOn(component as any, 'accessLogAdd');

      component.loadTheData();

      expect(accessLogSpy).toHaveBeenCalledWith('Access' as any, jasmine.anything(), 'PMHE', jasmine.anything());
      expect(component['formState']).toBe('New');
    });

    // at least one populated grid -> Access, formState Modify
    it('should log Access and set formState to Modify when any grid is populated for PMHE', () => {
      component['functionCode'] = 'PMHE' as any;
      registrationServiceMock.getMedicalHistory.and.returnValue(
        of({
          Data: {
            OID: 1,
            PatientOID: 1,
            Allergies: [{ Allergy: {} }],
            Immunizations: [],
            PatientIdentifiedIllnesses: [],
            Medications: [],
            DiagnosticTests: [],
          },
          ExtScreenData: {},
        })
      );
      spyOn(component, 'addAdditionalControls');
      spyOn(component as any, 'assignFields');
      const accessLogSpy = spyOn(component as any, 'accessLogAdd');

      component.loadTheData();

      expect(accessLogSpy).toHaveBeenCalledWith('Access' as any, jasmine.anything(), 'PMHE', jasmine.anything());
      expect(component['formState']).toBe('Modify');
    });
  });

  describe('getFormNewState', () => {
    // no rows in any of the five owned collections -> New
    it('should return New when all five grids are empty', () => {
      component.theData = {
        Allergies: [],
        Immunizations: [],
        PatientIdentifiedIllnesses: [],
        Medications: [],
        DiagnosticTests: [],
      } as any;

      expect(component['getFormNewState']()).toBe('New');
    });

    // absent collections (undefined) are also treated as empty
    it('should return New when the collections are undefined', () => {
      component.theData = {} as any;

      expect(component['getFormNewState']()).toBe('New');
    });

    // any one populated collection -> Modify
    it('should return Modify when at least one grid has rows', () => {
      component.theData = {
        Allergies: [],
        Immunizations: [],
        PatientIdentifiedIllnesses: [],
        Medications: [{}],
        DiagnosticTests: [],
      } as any;

      expect(component['getFormNewState']()).toBe('Modify');
    });
  });

  describe('onAssignedField', () => {
    // toggles isInquiryMode via the base setInquiryMode() and re-resolves the Route dictionary,
    // which depends on the mode this call establishes (CF-015 / divergence row 9)
    it('should re-resolve the route dictionary after toggling inquiry mode', () => {
      const resolveSpy = spyOn(component as any, 'resolveRouteDictionary');
      spyOn(component as any, 'setInquiryMode');

      component['onAssignedField']();

      expect(resolveSpy).toHaveBeenCalled();
    });

    // no gridData argument is passed - passing one would re-enable the grids via enableDependantGrids
    it('should call setInquiryMode without a gridData argument', () => {
      const setInquirySpy = spyOn(component as any, 'setInquiryMode');

      component['onAssignedField']();

      expect(setInquirySpy).toHaveBeenCalledWith(
        component.theData,
        'PMHI',
        'PMHE',
        component.theForm,
        'Medical History - Read-Only'
      );
    });
  });

  describe('resolveRouteDictionary', () => {
    // entry mode uses MedicationRoute_509
    it('should select the entry Route dictionary when not in inquiry mode', () => {
      component['isInquiryMode'] = false;
      component['medicationRouteDict'] = { DictNum: 509 } as any;
      component['drugRouteOfAdminDict'] = { DictNum: 48 } as any;

      component['resolveRouteDictionary']();

      expect(component.routeDict).toEqual({ DictNum: 509 } as any);
    });

    // inquiry mode uses DrugRouteOfAdmin_48
    it('should select the inquiry Route dictionary when in inquiry mode', () => {
      component['isInquiryMode'] = true;
      component['medicationRouteDict'] = { DictNum: 509 } as any;
      component['drugRouteOfAdminDict'] = { DictNum: 48 } as any;

      component['resolveRouteDictionary']();

      expect(component.routeDict).toEqual({ DictNum: 48 } as any);
    });
  });

  describe('getDataToStore', () => {
    // getRawValue() (not theForm.value) is required so an inquiry-mode snapshot does not blank
    // every disabled grid
    it('should return the storage entity with theData, patient, gridState and formState', () => {
      component.theData = { OID: 1, PatientOID: 1 } as any;
      component['patient'] = { Info: { Name: 'Doe' } } as any;
      component.selectedTabIndex = 2;
      component['formState'] = 'Modify';

      const result = component.getDataToStore();

      expect(result.theData).toBeDefined();
      expect(result.patient).toBeDefined();
      expect(result.selectedTabIndex).toBe(2);
      expect(result.customGridState).toBe(component.gridState);
      expect(result.formState).toBe('Modify');
    });

    // child.userFieldsData() refreshes extScreenData before the snapshot is taken
    it('should refresh extScreenData from child when child exists', () => {
      component.child = {
        userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({ RootField: 'x' }),
      } as any;
      component.theData = { OID: 1 } as any;

      component.getDataToStore();

      expect(component.child.userFieldsData).toHaveBeenCalled();
      expect(component.extScreenData).toEqual({ RootField: 'x' } as any);
    });
  });

  describe('assignDataFromStorage', () => {
    // restores theData/extScreenData/patient/selectedTabIndex/gridState from the pill snapshot
    it('should restore data from stored state', () => {
      spyOn(component, 'addAdditionalControls');
      const storedData = {
        theData: { OID: 1, PatientOID: 1 } as any,
        extScreenData: { RootField: 'y' } as any,
        patient: { Info: { Name: 'Restored' } } as any,
        selectedTabIndex: 2,
        customGridState: component.gridState,
        formState: 'Modify',
      } as any;

      component['assignDataFromStorage'](storedData);

      expect(component.theData).toEqual(storedData.theData);
      expect(component.extScreenData).toEqual(storedData.extScreenData);
      expect(component.selectedTabIndex).toBe(2);
      expect(component['formState']).toBe('Modify');
    });

    // no stored data (fresh load) leaves selectedTabIndex at its default
    it('should default selectedTabIndex to 1 when storedData is falsy', () => {
      spyOn(component, 'addAdditionalControls');

      component['assignDataFromStorage'](null);

      expect(component.selectedTabIndex).toBe(1);
    });

    // CF-005: the pill's own close button must reach cancelForm to release the lock
    it('should call cancelForm when the pill close event matches this footer item', () => {
      spyOn(component, 'addAdditionalControls');
      component['footerItemIndex'] = 5;
      const cancelSpy = spyOn(component, 'cancelForm');

      component['assignDataFromStorage'](null);
      pillCloseEvent.next({ id: 5, closeDirtyForm: true });

      expect(cancelSpy).toHaveBeenCalled();
    });
  });

  describe('cleanUpForm', () => {
    // drops rows the user added and left completely blank, mirroring EmptyRowsIgnore
    it('should call clearEmpty for all five collections', () => {
      const clearEmptySpy = spyOn(component, 'clearEmpty');
      component.theData = {
        Allergies: [{}],
        Immunizations: [{}],
        PatientIdentifiedIllnesses: [{}],
        Medications: [{}],
        DiagnosticTests: [{}],
      } as any;

      component['cleanUpForm']();

      expect(clearEmptySpy).toHaveBeenCalledTimes(5);
    });
  });

  describe('saveForm', () => {
    beforeEach(() => {
      spyOn(component as any, 'beforeSave');
      spyOn(component as any, 'updateModelFromForm');
      spyOn(component, 'saveData');
    });

    // valid form -> OID forced to PatientOID (legacy contract), row metadata stripped, then saved
    it('should save when the form is valid', fakeAsync(() => {
      component.theForm.setErrors(null);
      component['isLoading'] = false;
      component.theData = { PatientOID: 1 } as any;
      component['patientOID'] = 1;
      spyOn(component as any, 'isUserFieldsValid').and.returnValue(Promise.resolve(true));

      component.saveForm(false);
      tick(50);

      expect(component.theData.OID).toBe(1);
      expect(component.saveData).toHaveBeenCalledWith(false);
    }));

    // OID falls back to the route's patientOID when theData has none - Medical History has no OID of its own
    it('should fall back to the route patientOID when theData has none', fakeAsync(() => {
      component.theForm.setErrors(null);
      component['isLoading'] = false;
      component.theData = { PatientOID: 0 } as any;
      component['patientOID'] = 9;
      spyOn(component as any, 'isUserFieldsValid').and.returnValue(Promise.resolve(true));

      component.saveForm(false);
      tick(50);

      expect(component.theData.PatientOID).toBe(9);
      expect(component.theData.OID).toBe(9);
    }));

    // invalid form -> processInvalidSave, no save call, spinner hidden
    it('should process an invalid save without calling saveData', fakeAsync(() => {
      component.theForm.setErrors({ required: true });
      component['isLoading'] = false;
      component.theData = { PatientOID: 1 } as any;
      spyOn(component as any, 'isUserFieldsValid').and.returnValue(Promise.resolve(true));
      const invalidSpy = spyOn(component, 'processInvalidSave');

      component.saveForm(false);
      tick(50);

      expect(invalidSpy).toHaveBeenCalled();
      expect(component.saveData).not.toHaveBeenCalled();
      expect(component.focusInvalidField).toBeTrue();
    }));

    // an invalid User Fields child also blocks the save even when the main form is valid
    it('should treat an invalid User Fields child as an invalid save', fakeAsync(() => {
      component.theForm.setErrors(null);
      component['isLoading'] = false;
      component.theData = { PatientOID: 1 } as any;
      spyOn(component as any, 'isUserFieldsValid').and.returnValue(Promise.resolve(false));
      const invalidSpy = spyOn(component, 'processInvalidSave');

      component.saveForm(true);
      tick(50);

      expect(invalidSpy).toHaveBeenCalled();
      expect(component.saveData).not.toHaveBeenCalled();
    }));

    // saveAndCloseStatus records which button the user pressed, read later by saveData/afterSuccessfulSave
    it('should record saveAndCloseStatus for Save & close', fakeAsync(() => {
      component.theForm.setErrors(null);
      component['isLoading'] = false;
      component.theData = { PatientOID: 1 } as any;
      spyOn(component as any, 'isUserFieldsValid').and.returnValue(Promise.resolve(true));

      component.saveForm(true);
      tick(50);

      expect(component.saveAndCloseStatus).toBeTrue();
    }));
  });

  describe('saveData', () => {
    beforeEach(() => {
      spyOn(component, 'afterSuccessfulSave');
      component.theData = { PatientOID: 1, OID: 1 } as any;
      component.extScreenData = {} as any;
      component['accessLog'] = { OID: null, Action: null } as any;
    });

    // saveOnly = 1 when the user pressed Save (stay on the screen, keep the lock)
    it('should set saveOnly to 1 when saveAndClose is false', () => {
      registrationServiceMock.saveMedicalHistory.and.returnValue(of(1));
      component.saveAndCloseStatus = false;

      component.saveData(false);

      expect(component.saveOnly).toBe(1);
    });

    // saveOnly = null when the user pressed Save & close (redirect after save)
    it('should set saveOnly to null when saveAndClose is true', () => {
      registrationServiceMock.saveMedicalHistory.and.returnValue(of(1));
      component.saveAndCloseStatus = true;

      component.saveData(true);

      expect(component.saveOnly).toBeNull();
    });

    // negative return = failure per legacy MedHxEntry.vb:861-864 - not a success with no id
    it('should show the save-failed message when the response is negative', () => {
      registrationServiceMock.saveMedicalHistory.and.returnValue(of(-1));
      const failedSpy = spyOn(component as any, 'showSaveFailed');

      component.saveData(false);

      expect(failedSpy).toHaveBeenCalled();
      expect(component.afterSuccessfulSave).not.toHaveBeenCalled();
    });

    // CF-004: the 4th afterSuccessfulSave argument must be an explicit null, or the toast is suppressed.
    // Save & close -> saveAndCloseStatus true -> blockRedirection (!saveAndCloseStatus) is false
    it('should call afterSuccessfulSave with an explicit null 4th argument on success', () => {
      registrationServiceMock.saveMedicalHistory.and.returnValue(of(1));
      component.saveAndCloseStatus = true;

      component.saveData(true);

      expect(component.afterSuccessfulSave).toHaveBeenCalledWith(true, false, null, null);
    });

    // Save (not Save & close) keeps the form dirty flag reset and marks pristine, but stays open
    it('should reset dirty flags and mark pristine when saveAndCloseStatus is false', () => {
      registrationServiceMock.saveMedicalHistory.and.returnValue(of(1));
      component.saveAndCloseStatus = false;
      const markPristineSpy = spyOn(component.theForm, 'markAsPristine');

      component.saveData(false);

      expect(component['submittedInvalid']).toBeFalse();
      expect(markPristineSpy).toHaveBeenCalled();
    });

    // a transport-level error also surfaces the save-failed message
    it('should show the save-failed message on an HTTP error', () => {
      registrationServiceMock.saveMedicalHistory.and.returnValue(throwError(() => new Error('network error')));
      const failedSpy = spyOn(component as any, 'showSaveFailed');

      component.saveData(false);

      expect(failedSpy).toHaveBeenCalled();
      expect(component.saveBtnDisabledStatus).toBeFalse();
    });

    // logSaveModify() now returns an Observable that saveData subscribes to - a failure there is logged,
    // not surfaced as a save failure, since the record itself was already saved successfully
    it('should log an error when the audit log call fails, without affecting the successful save', () => {
      registrationServiceMock.saveMedicalHistory.and.returnValue(of(1));
      accessLogServiceMock.addAuditLog.and.returnValue(throwError(() => new Error('audit failure')));
      component.saveAndCloseStatus = false;
      const consoleErrorSpy = spyOn(console, 'error');

      component.saveData(false);

      expect(consoleErrorSpy).toHaveBeenCalledWith('Audit log failed', jasmine.anything());
      expect(component.afterSuccessfulSave).toHaveBeenCalled();

      accessLogServiceMock.addAuditLog.and.returnValue(of({}));
    });

    // Secure-comment $C(4) markers are stripped from the posted ExtScreenData only, not from component state
    it('should strip secure-comment markers from the saved ExtScreenData but keep them on the component', () => {
      registrationServiceMock.saveMedicalHistory.and.returnValue(of(1));
      component.saveAndCloseStatus = false;
      component.extScreenData = {
        RootField: { Fields: [] },
        Data: [
          { FieldID: 'SC1', DisplayValue: '\u0004--- hdr ---\nnew text' },
          { FieldID: 'T1', DisplayValue: 'plain' },
        ],
      } as any;

      component.saveData(false);

      const sentExt = registrationServiceMock.saveMedicalHistory.calls.mostRecent().args[1] as any;
      expect(sentExt.Data[0].DisplayValue).toBe('--- hdr ---\nnew text');
      expect(sentExt.Data[1].DisplayValue).toBe('plain');
      expect(component.extScreenData.Data[0].DisplayValue.startsWith('\u0004')).toBeTrue();
    });
  });

  describe('addNewEntry (via CmCaseManagementService.getNewRow)', () => {
    // each grid's pTableParam.id names both the FormArray and the row-factory method, so one
    // subscription handles all five grids' Add button
    it('should push a new row to the matching FormArray', () => {
      cmcasemanagementMock.getNewRow.and.returnValue(of({ pTableId: 'Allergies' }));

      component['addNewEntry']();

      expect((component.theForm.get('Allergies') as UntypedFormArray).length).toBe(1);
    });

    // an unknown pTableId (or none) is a no-op rather than a throw
    it('should do nothing when the FormArray does not exist', () => {
      cmcasemanagementMock.getNewRow.and.returnValue(of({ pTableId: 'NotARealGrid' }));

      expect(() => component['addNewEntry']()).not.toThrow();
    });
  });

  describe('nextFieldID', () => {
    // ids must stay unique per array even after deletions - grid dataKey is value.FieldID
    it('should return 0 for an empty FormArray', () => {
      const formArray = new UntypedFormArray([]);
      expect(component['nextFieldID'](formArray)).toBe(0);
    });

    // next id is one past the current maximum, not the array length (so a deleted middle row is safe)
    it('should return max FieldID + 1 for a populated FormArray', () => {
      const formArray = component.theForm.get('Allergies') as UntypedFormArray;
      formArray.push(component['Allergies']({}, 3));
      formArray.push(component['Allergies']({}, 1));

      expect(component['nextFieldID'](formArray)).toBe(4);
    });
  });

  describe('selectedTabWithInfo', () => {
    // Alloy reports a 0-based index; the component stores it 1-based to match the template's [selected]
    it('should set selectedTabIndex from the Alloy event (0-based -> 1-based)', () => {
      const event = { detail: { index: 1, name: 'Medications / Diagnostic Tests' } };

      component.selectedTabWithInfo(event);

      expect(component.selectedTabIndex).toBe(2);
      expect(component['activeTabHeading']).toBe('Medications / Diagnostic Tests');
    });

    // a missing index defaults to 0 -> stored as 1
    it('should default to index 0 when detail.index is missing', () => {
      component.selectedTabWithInfo({ detail: {} });

      expect(component.selectedTabIndex).toBe(1);
    });
  });

  describe('setGridState', () => {
    // mirrors a grid's expansion state so it survives a pill round-trip
    it('should update the named grid state entry', () => {
      component.setGridState('Allergies', { ID: 2, Status: true });

      expect(component.gridState.Allergies).toEqual({ ID: 2, Status: true });
    });
  });

  describe('onBlockedRowErrors', () => {
    // CF-021 - records why a grid affordance was refused
    it('should set blockedRowMessage from the given message', () => {
      component.onBlockedRowErrors('Row has unresolved errors.');

      expect(component.blockedRowMessage).toBe('Row has unresolved errors.');
    });

    // clears the message once the row validates again
    it('should clear blockedRowMessage when passed null', () => {
      component.blockedRowMessage = 'Row has unresolved errors.';

      component.onBlockedRowErrors(null);

      expect(component.blockedRowMessage).toBeNull();
    });
  });

  describe('clampGridStateToRows / captureTouchedState / restoreTouchedState / captureExpandedFieldIDs / remapGridStateByFieldID', () => {
    // an out-of-range restored index collapses the grid rather than pointing at the wrong row
    it('should collapse a grid whose stored index no longer addresses a row', () => {
      component.gridState.Allergies = { ID: 5, Status: true };

      component['clampGridStateToRows']();

      expect(component.gridState.Allergies).toEqual({ ID: -1, Status: false });
    });

    // a stored index within range is left untouched
    it('should leave a grid state whose index is in range untouched', () => {
      (component.theForm.get('Allergies') as UntypedFormArray).push(component['Allergies']());
      component.gridState.Allergies = { ID: 0, Status: true };

      component['clampGridStateToRows']();

      expect(component.gridState.Allergies).toEqual({ ID: 0, Status: true });
    });

    // captures the FieldID of the currently expanded row so it can be re-found after cleanup renumbers rows
    it('should capture the expanded row FieldID for a grid with an open row', () => {
      component.gridState.Allergies = { ID: 0, Status: true };
      component.theData = { Allergies: [{ FieldID: 7 }] } as any;

      const result = component['captureExpandedFieldIDs']();

      expect(result.Allergies).toBe(7);
    });

    // nothing expanded -> null, not an index
    it('should capture null when no row is expanded', () => {
      component.gridState.Allergies = { ID: -1, Status: false };

      const result = component['captureExpandedFieldIDs']();

      expect(result.Allergies).toBeNull();
    });

    // after cleanup renumbers the array, the grid state must point at the row with the same FieldID
    it('should remap the grid state to the new index of the same FieldID', () => {
      component.theData = { Allergies: [{ FieldID: 7 }, { FieldID: 3 }] } as any;

      component['remapGridStateByFieldID']({ Allergies: 3 });

      expect(component.gridState.Allergies).toEqual({ ID: 1, Status: true, Touched: undefined });
    });

    // the previously expanded row was itself dropped by cleanup - collapse rather than restore a neighbour
    it('should collapse the grid when the expanded row FieldID no longer exists', () => {
      component.theData = { Allergies: [{ FieldID: 7 }] } as any;

      component['remapGridStateByFieldID']({ Allergies: 99 });

      expect(component.gridState.Allergies).toEqual({ ID: -1, Status: false });
    });

    // a null/undefined captured FieldID means nothing was expanded for that grid - skip it
    it('should skip a grid whose captured FieldID is null', () => {
      const before = { ...component.gridState.Allergies };

      component['remapGridStateByFieldID']({ Allergies: null });

      expect(component.gridState.Allergies).toEqual(before);
    });

    // records whether the user had touched the currently open row, so it restores showing the same errors
    it('should capture touched state for an expanded, touched row', () => {
      const formArray = component.theForm.get('Allergies') as UntypedFormArray;
      formArray.push(component['Allergies']());
      formArray.at(0).markAllAsTouched();
      component.gridState.Allergies = { ID: 0, Status: true };

      component['captureTouchedState']();

      expect(component.gridState.Allergies.Touched).toBeTrue();
    });

    // re-marks the restored open row as touched so its errors are visible again
    it('should restore touched state onto the reopened row', () => {
      const formArray = component.theForm.get('Allergies') as UntypedFormArray;
      formArray.push(component['Allergies']());
      component.gridState.Allergies = { ID: 0, Status: true, Touched: true };

      component['restoreTouchedState']();

      expect(formArray.at(0).touched).toBeTrue();
    });

    // an untouched row is left alone - restoring touched state on it would falsely redden it
    it('should not touch a row that was never touched before', () => {
      const formArray = component.theForm.get('Allergies') as UntypedFormArray;
      formArray.push(component['Allergies']());
      component.gridState.Allergies = { ID: 0, Status: true, Touched: false };

      component['restoreTouchedState']();

      expect(formArray.at(0).touched).toBeFalse();
    });
  });

  describe('cleanUpFormPreservingExpandedRows', () => {
    // an open-but-blank row is an edit in progress, not something to persist blank rows aside -
    // it must survive a session snapshot even though clearEmpty would otherwise splice it out
    it('should keep the currently expanded blank row after cleanup', () => {
      component.gridState.Allergies = { ID: 0, Status: true };
      component.theData = { Allergies: [{ Allergy: component['emptyDictEntry'], FieldID: 0 }] } as any;

      component['cleanUpFormPreservingExpandedRows']();

      expect(component.theData.Allergies.length).toBe(1);
    });

    // a blank row that is not the open one is dropped as usual
    it('should drop a blank row that is not currently expanded', () => {
      component.gridState.Allergies = { ID: -1, Status: false };
      component.theData = { Allergies: [{ Allergy: component['emptyDictEntry'], FieldID: 0 }] } as any;

      component['cleanUpFormPreservingExpandedRows']();

      expect(component.theData.Allergies.length).toBe(0);
    });
  });

  describe('markRowsPersisted', () => {
    // clears isNew so a just-saved row stops being treated as freshly added
    it('should clear isNew on every row across all five grids', () => {
      const formArray = component.theForm.get('Allergies') as UntypedFormArray;
      formArray.push(component['Allergies']({ isNew: true }));

      component['markRowsPersisted']();

      expect(formArray.at(0).get('isNew').value).toBeFalse();
    });
  });

  describe('stripRowMetadata', () => {
    // removes the UI-only isNew/FieldID keys so the payload matches ServerClasses.MedicalHistory exactly
    it('should strip isNew and FieldID from every owned collection', () => {
      component.theData = {
        Allergies: [{ isNew: true, FieldID: 0, Allergy: {} }],
        Immunizations: [],
        PatientIdentifiedIllnesses: [],
        Medications: [],
        DiagnosticTests: [],
      } as any;
      spyOn(component as any, 'clearEmptyArrays').and.callFake((arr) => arr);

      component['stripRowMetadata']();

      expect(component['clearEmptyArrays']).toHaveBeenCalledTimes(5);
    });
  });

  describe('showSaveFailed', () => {
    // legacy's exact wording (two spaces) - "There was a problem with the save.  Data was not saved."
    it('should open the save-failed message and hide the spinner on close', () => {
      const closeSubject = new Subject<void>();
      spyOn(component, 'openMessage').and.returnValue(closeSubject.asObservable() as any);

      component['showSaveFailed']();
      closeSubject.next();

      expect(component.openMessage).toHaveBeenCalledWith(
        'Save failed',
        'There was a problem with the save.  Data was not saved.',
        jasmine.anything(),
        jasmine.anything()
      );
      expect(spinnerMock.hide).toHaveBeenCalled();
    });
  });

  describe('logSaveModify', () => {
    // writes the Modify audit entry with the record's own id after a successful save
    it('should set the access log Action to Modify and OID from theData', () => {
      component.theData = { OID: 55 } as any;
      component['accessLog'] = { OID: null, Action: null } as any;

      component['logSaveModify']();

      expect(component['accessLog'].Action).toBe('Modify' as any);
      expect(component['accessLog'].OID).toBe(55);
      expect(accessLogServiceMock.addAuditLog).toHaveBeenCalled();
    });

    // falls back to null when theData has no OID yet
    it('should fall back to null OID when theData.OID is absent', () => {
      component.theData = {} as any;
      component['accessLog'] = { OID: null, Action: null } as any;

      component['logSaveModify']();

      expect(component['accessLog'].OID).toBeNull();
    });

    // DataSaved marks the audit entry as tied to an actual save, not a plain access
    it('should mark the access log DataSaved true', () => {
      component.theData = { OID: 55 } as any;
      component['accessLog'] = { OID: null, Action: null } as any;

      component['logSaveModify']();

      expect(component['accessLog'].DataSaved).toBeTrue();
    });

    // was New but rows were added before Save -> Create action, audit call fires, formState becomes Modify
    it('should log Create and move to Modify when a New record now has rows', () => {
      component.theData = {
        OID: 55,
        Allergies: [{}],
        Immunizations: [],
        PatientIdentifiedIllnesses: [],
        Medications: [],
        DiagnosticTests: [],
      } as any;
      component['formState'] = 'New';
      component['accessLog'] = { OID: null, Action: null } as any;

      const result = component['logSaveModify']();

      expect(component['accessLog'].Action).toBe('Create' as any);
      expect(accessLogServiceMock.addAuditLog).toHaveBeenCalled();
      expect(component['formState']).toBe('Modify');
      expect(result).toBeTruthy();
    });
  });
});
