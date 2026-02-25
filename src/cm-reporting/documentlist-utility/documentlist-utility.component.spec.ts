import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DocumentlistUtilityComponent } from './documentlist-utility.component';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DocumentService } from 'src/cm-services/core/document.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { of, Subject } from 'rxjs';
import { CoreService } from 'src/cm-services/core/core.service';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { HelpService } from 'projects/cm-midas-api';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { ReactiveFormsModule, FormBuilder } from '@angular/forms';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { MenuService } from 'src/cm-services/core/menu.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { FavoritesService } from 'src/cm-services/app/favorites.service';
import { EMPTY } from 'rxjs';

const mockAuthService = {
  getUser: jasmine.createSpy('getUser').and.returnValue({ SessionID: '123', name: 'Test User' }),
  isUserLoggedIn: jasmine.createSpy('isUserLoggedIn').and.returnValue(true),
};
const mockCoreService = jasmine.createSpyObj('CoreService', ['init', 'getSiteParameter']);
mockCoreService.getSiteParameter.and.returnValue(of({}));
const mockDocumentService = {
  uiAllCMDocsLUSet: jasmine.createSpy('uiAllCMDocsLUSet').and.returnValue(of([])),
  uIReporTrackLetterModuleLUBuild: jasmine.createSpy('uIReporTrackLetterModuleLUBuild').and.returnValue(of([])),
  uIDocumentGroupLUSet: jasmine.createSpy('uIDocumentGroupLUSet').and.returnValue(of([])),
};
const mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
const patientLookupDetails$ = new Subject();
const mockPatientService = {
  clearPatient: jasmine.createSpy('clearPatient'),
  patientLookupDetails: patientLookupDetails$.asObservable(),
};
const mockToastrService = { success: jasmine.createSpy('success'), error: jasmine.createSpy('error') };
const mockHelpService = { loadHelpDocument: jasmine.createSpy('loadHelpDocument') };
const mockOpenItemsService = {
  pillCloseEvent: new Subject(),
  accessArray: [],
  setItemRoute: jasmine.createSpy('setItemRoute'),
  getItemList: jasmine.createSpy('getItemList').and.returnValue([{ route: '/home' }]),
  registerItem: jasmine.createSpy('registerItem').and.returnValue(0),
  removeItem: jasmine.createSpy('removeItem'),
  getItemIndexByProp: jasmine.createSpy('getItemIndexByProp').and.returnValue(-1),
  selectItem: jasmine.createSpy('selectItem'),
  setItemName: jasmine.createSpy('setItemName'),
  setItemDescription: jasmine.createSpy('setItemDescription'),
  setItemDescriptionMod: jasmine.createSpy('setItemDescriptionMod'),
  setItemDescriptionType: jasmine.createSpy('setItemDescriptionType'),
  setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
  setItemKey: jasmine.createSpy('setItemKey'),
};
const mockLockingService = jasmine.createSpyObj('LockingService', ['releaseLock']);
const mockAccessLogService = jasmine.createSpyObj('AccessLogService', [
  'logAccess',
  'setAccessLogAction',
  'addAuditLog',
]);
mockAccessLogService.setAccessLogAction.and.returnValue({
  GenericID: 0,
  EncounterOID: 0,
  PatientOID: 0,
  FunctionCode: '',
});
mockAccessLogService.addAuditLog.and.returnValue(of({}));
const mockFieldRulesService = jasmine.createSpyObj('FieldRulesService', ['getRules']);
mockFieldRulesService.showRules$ = of(false);
const mockLoaderService = jasmine.createSpyObj('LoaderService', ['show', 'hide']);
mockLoaderService.isLoading = of(false);
const mockRulesService = jasmine.createSpyObj('RulesService', ['applyRules', 'getInterQualValue']);
mockRulesService.getInterQualValue.and.returnValue(of({ data: { INTERQUALCRITERIACriteriaStatus: null } }));
const mockSpinnerService = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);
const mockToastNotificationService = jasmine.createSpyObj('ToastNotificationService', ['showSuccess', 'showError']);
const mockFieldTabService = jasmine.createSpyObj('FieldTabService', ['getFieldTabs']);
const mockMenuService = jasmine.createSpyObj('MenuService', ['getMenuItems']);
const mockChangeDetectorRef = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges', 'markForCheck']);
const mockCMValidators = {
  dictionaryRequiredValidator: jasmine.createSpy('dictionaryRequiredValidator').and.returnValue(() => null),
  dateSyntaxValidator: jasmine.createSpy('dateSyntaxValidator').and.returnValue(() => null),
  notAfterOtherDateValidator: jasmine.createSpy('notAfterOtherDateValidator').and.returnValue(() => null),
  notBeforeOtherDateValidator: jasmine.createSpy('notBeforeOtherDateValidator').and.returnValue(() => null),
};
const mockDictionaryService = jasmine.createSpyObj('DictionaryService', ['getDictionary', 'getfocusOutObs']);
const mockFavoritesService = jasmine.createSpyObj('FavoritesService', ['getFavorites']);

describe('DocumentlistUtilityComponent', () => {
  let component: DocumentlistUtilityComponent;
  let fixture: ComponentFixture<DocumentlistUtilityComponent>;
  let mockRouter: any;
  let mockActivatedRoute: any;
  let routerEventsSubject: Subject<any>;

  beforeEach(async () => {
    routerEventsSubject = new Subject();
    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    mockRouter.url = '/test-route';
    mockRouter.events = routerEventsSubject.asObservable();

    mockActivatedRoute = {
      snapshot: {
        paramMap: {
          get: jasmine.createSpy('get').and.returnValue('CMDL'),
        },
      },
    };

    // Spy on window methods to prevent errors during cleanup
    spyOn(window, 'addEventListener');
    spyOn(window, 'removeEventListener');

    await TestBed.configureTestingModule({
      imports: [DocumentlistUtilityComponent, ReactiveFormsModule],
      providers: [
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: CoreService, useValue: mockCoreService },
        { provide: Router, useValue: mockRouter },
        { provide: DocumentService, useValue: mockDocumentService },
        { provide: BsModalService, useValue: mockModalService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
        { provide: ToastrService, useValue: mockToastrService },
        { provide: HelpService, useValue: mockHelpService },
        { provide: CMValidators, useValue: mockCMValidators },
        { provide: OpenitemsService, useValue: mockOpenItemsService },
        { provide: LockingService, useValue: mockLockingService },
        { provide: AccessLogService, useValue: mockAccessLogService },
        { provide: FieldRulesService, useValue: mockFieldRulesService },
        { provide: LoaderService, useValue: mockLoaderService },
        { provide: RulesService, useValue: mockRulesService },
        { provide: NgxSpinnerService, useValue: mockSpinnerService },
        { provide: ToastNotificationService, useValue: mockToastNotificationService },
        { provide: FieldTabService, useValue: mockFieldTabService },
        { provide: MenuService, useValue: mockMenuService },
        { provide: ChangeDetectorRef, useValue: mockChangeDetectorRef },
        { provide: DictionaryService, useValue: mockDictionaryService },
        { provide: FavoritesService, useValue: mockFavoritesService },
        FormBuilder,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    // Mock sessionStorage
    spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify({ SessionID: '123' }));

    fixture = TestBed.createComponent(DocumentlistUtilityComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // describe('ngOnInit', () => {
  //   it('should initialize form with documentList control if not present', () => {
  //     component.ngOnInit();
  //     expect(component.theForm.get('documentList')).toBeTruthy();
  //   });

  //   it('should clear patient on initialization', () => {
  //     component.ngOnInit();
  //     expect(mockPatientService.clearPatient).toHaveBeenCalled();
  //   });

  //   it('should call initializePageTracking when user has SessionID', () => {
  //     spyOn(component, 'initializePageTracking');
  //     component.ngOnInit();
  //     expect(component.initializePageTracking).toHaveBeenCalledWith({ functionCode: 'CMDL' });
  //   });

  //   it('should set patientName when patientLookupDetails emits', () => {
  //     component.ngOnInit();
  //     patientLookupDetails$.next({ Name: 'John Doe' });
  //     expect(component.theForm.get('patientName')?.value).toBe('John Doe');
  //     expect(component.selectedvalue).toBe('John Doe');
  //   });

  //   it('should call document service methods on initialization', () => {
  //     component.ngOnInit();
  //     expect(mockDocumentService.uiAllCMDocsLUSet).toHaveBeenCalledWith(true);
  //     expect(mockDocumentService.uIReporTrackLetterModuleLUBuild).toHaveBeenCalled();
  //     expect(mockDocumentService.uIDocumentGroupLUSet).toHaveBeenCalled();
  //   });
  // });

  describe('getReactiveForm', () => {
    it('should create form with correct controls', () => {
      const form = component['getReactiveForm']();
      expect(form.get('patientName')).toBeTruthy();
      expect(form.get('generatedFrom')).toBeTruthy();
      expect(form.get('generatedTo')).toBeTruthy();
      expect(form.get('documentList')).toBeTruthy();
    });

    it('should apply validators to form controls', () => {
      const form = component['getReactiveForm']();
      expect(mockCMValidators.dictionaryRequiredValidator).toHaveBeenCalled();
      expect(mockCMValidators.dateSyntaxValidator).toHaveBeenCalled();
      expect(mockCMValidators.notAfterOtherDateValidator).toHaveBeenCalled();
      expect(mockCMValidators.notBeforeOtherDateValidator).toHaveBeenCalled();
    });
  });

  // describe('docUtilSelected', () => {
  //   it('should return correct text for valid radio key', () => {
  //     expect(component.docUtilSelected('1')).toBe('Patient');
  //     expect(component.docUtilSelected('2')).toBe('Encounter');
  //     expect(component.docUtilSelected('3')).toBe('Document');
  //     expect(component.docUtilSelected('4')).toBe('Document Group');
  //     expect(component.docUtilSelected('5')).toBe('Function');
  //   });

  //   it('should return undefined for unknown radio key', () => {
  //     expect(component.docUtilSelected('999')).toBeUndefined();
  //   });
  // });

  // describe('getRadioValue', () => {
  //   beforeEach(() => {
  //     component.ngOnInit();
  //     spyOn(component, 'updateMyFooter');
  //     spyOn(component, 'resetForm');
  //   });

  //   it('should set radioSelected and docOptionSelection for Document', () => {
  //     const event = { detail: '3' } as any;
  //     component.getRadioValue(event);

  //     expect(component.radioSelected).toBe('3');
  //     expect(component.docOptionSelection).toBe('Document');
  //     expect(component.selectedDictionary).toBe('AllCareManagementDocuments');
  //     expect(component.lookupID).toBe('123');
  //   });

  //   it('should set selectedDictionary for Document Group', () => {
  //     const event = { detail: '4' } as any;
  //     component.getRadioValue(event);

  //     expect(component.docOptionSelection).toBe('Document Group');
  //     expect(component.selectedDictionary).toBe('ReporTrackGroupsByProduct');
  //   });

  //   it('should set selectedDictionary for Function', () => {
  //     const event = { detail: '5' } as any;
  //     component.getRadioValue(event);

  //     expect(component.docOptionSelection).toBe('Function');
  //     expect(component.selectedDictionary).toBe('CareManagementDocFunctions');
  //   });

  //   it('should default to first option if detail is null', () => {
  //     const event = { detail: null } as any;
  //     component.getRadioValue(event);

  //     expect(component.radioSelected).toBe('1');
  //     expect(component.docOptionSelection).toBe('Patient');
  //   });

  //   it('should update footer with correct description', () => {
  //     const event = { detail: '1' } as any;
  //     component.getRadioValue(event);

  //     expect(component.updateMyFooter).toHaveBeenCalledWith({ description: 'Patient search' });
  //   });

  //   it('should reset form if form is touched and dirty', () => {
  //     component.theForm.markAsTouched();
  //     component.theForm.markAsDirty();
  //     const event = { detail: '2' } as any;
  //     component.getRadioValue(event);

  //     expect(component.resetForm).toHaveBeenCalled();
  //   });
  // });

  // describe('loadHelpDocument', () => {
  //   it('should call helpService.loadHelpDocument with correct parameter', () => {
  //     component.loadHelpDocument();
  //     expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('Document_list');
  //   });
  // });

  // describe('submitToSearch', () => {
  //   beforeEach(() => {
  //     component.ngOnInit();
  //     spyOn(component, 'getGridCount');
  //     spyOn(component, 'sendGridPayloadToDocumentList');
  //   });

  //   it('should set submittedInvalid to true when form is invalid', () => {
  //     component.theForm.setErrors({ invalid: true });
  //     component.submitToSearch();

  //     expect(component.submittedInvalid).toBe(true);
  //     expect(component.hasResults).toBe(false);
  //     expect(component.getGridCount).not.toHaveBeenCalled();
  //   });

  //   it('should set hasResults to true and call grid methods when form is valid', () => {
  //     // Make form valid
  //     component.theForm.get('patientName')?.setValue({ DictTerm: 'Test', Value: '123' });
  //     component.theForm.get('generatedFrom')?.setValue('01/01/2026');
  //     component.theForm.get('generatedTo')?.setValue('02/25/2026');
  //     component.theForm.setErrors(null);

  //     component.submitToSearch();

  //     expect(component.submittedInvalid).toBe(false);
  //     expect(component.hasResults).toBe(true);
  //     expect(component.getGridCount).toHaveBeenCalled();
  //     expect(component.sendGridPayloadToDocumentList).toHaveBeenCalled();
  //   });
  // });

  describe('buildPayload', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should build payload with correct default values', () => {
      const payload = component.buildPayload();

      expect(payload.OrgOID).toBe(0);
      expect(payload.CommitteeOID).toBe(0);
      expect(payload.CurPage).toBe(1);
      expect(payload.PageSize).toBe(4);
      expect(payload.Product).toBe('Angular');
      expect(payload.ProviderOID).toBe(0);
      expect(payload.PatientOID).toBe(0);
      expect(payload.EncounterOID).toBe(0);
      expect(payload.FocusOID).toBe(0);
      expect(payload.FunctionCode).toBe('CMDL');
    });
  });

  describe('getGridCount', () => {
    it('should set gridCount to 22', () => {
      component.getGridCount();
      expect(component.gridCount).toBe(22);
    });
  });

  // describe('sendGridPayloadToDocumentList', () => {
  //   beforeEach(() => {
  //     component.ngOnInit();
  //     spyOn(component, 'buildPayload').and.returnValue({
  //       OrgOID: 0,
  //       CommitteeOID: 0,
  //       CurPage: 1,
  //       PageSize: 4,
  //       Product: 'Angular',
  //       ProviderOID: 0,
  //       PatientOID: 0,
  //       EncounterOID: 0,
  //       FocusOID: 0,
  //       FunctionCode: 'CMDL',
  //     });
  //   });

  //   it('should set PatientOID for Patient selection', () => {
  //     component.docOptionSelection = 'Patient';
  //     component.sendGridPayloadToDocumentList();

  //     expect(component.docListUtilityPayload.PatientOID).toBe(18591);
  //   });

  //   it('should set EncounterOID for Encounter selection', () => {
  //     component.docOptionSelection = 'Encounter';
  //     component.sendGridPayloadToDocumentList();

  //     expect(component.docListUtilityPayload.EncounterOID).toBe(123);
  //   });

  //   it('should set EncounterOID for Document selection', () => {
  //     component.docOptionSelection = 'Document';
  //     component.sendGridPayloadToDocumentList();

  //     expect(component.docListUtilityPayload.EncounterOID).toBe(856);
  //   });

  //   it('should set EncounterOID for Document Group selection', () => {
  //     component.docOptionSelection = 'Document Group';
  //     component.sendGridPayloadToDocumentList();

  //     expect(component.docListUtilityPayload.EncounterOID).toBe(12);
  //   });

  //   it('should set FunctionCode for Function selection', () => {
  //     component.docOptionSelection = 'Function';
  //     component.sendGridPayloadToDocumentList();

  //     expect(component.docListUtilityPayload.FunctionCode).toBe('FPE');
  //   });
  // });

  // describe('validationError', () => {
  //   it('should call Utilities.validationError with field', () => {
  //     const mockControl = component.theForm.get('patientName');
  //     spyOn(component, 'validationError').and.callThrough();

  //     component.validationError(mockControl!);

  //     expect(component.validationError).toHaveBeenCalledWith(mockControl);
  //   });
  // });

  // describe('openDictionarySearch', () => {
  //   beforeEach(() => {
  //     component.ngOnInit();
  //     spyOn(component, 'openPatientLookup');
  //   });

  //   it('should call openPatientLookup with correct arguments', () => {
  //     const mockEvent = new Event('click');
  //     component.openDictionarySearch();

  //     expect(component.openPatientLookup).toHaveBeenCalledWith(
  //       jasmine.objectContaining({
  //         ButtonText: 'Document List Utility',
  //         ClickAction: 'openPatientLookup',
  //         DisplayCode: 'E',
  //         DisplayName: 'Document List Utility',
  //         FunctionCode: 'CMDL',
  //         FunctionMenuText: 'Document List Utility',
  //         FunctionOID: 492,
  //         SubreportOID: 0,
  //       }),
  //       event,
  //       null
  //     );
  //   });
  // });

  // describe('openPatientLookup', () => {
  //   it('should open modal with correct options', () => {
  //     const mockCMFunction = {
  //       ButtonText: 'Document List Utility',
  //       ClickAction: 'openPatientLookup',
  //       DisplayCode: 'E',
  //       DisplayName: 'Document List Utility',
  //       FunctionCode: 'CMDL',
  //       FunctionMenuText: 'Document List Utility',
  //       FunctionOID: 492,
  //       SubreportOID: 0,
  //     };
  //     const mockEvent = { preventDefault: jasmine.createSpy('preventDefault') };
  //     const mockBsModalRef = {} as BsModalRef;
  //     mockModalService.show.and.returnValue(mockBsModalRef);

  //     component.openPatientLookup(mockCMFunction as any, mockEvent, null);

  //     expect(mockEvent.preventDefault).toHaveBeenCalled();
  //     expect(mockModalService.show).toHaveBeenCalled();
  //     expect(component.bsModalRef).toBe(mockBsModalRef);
  //   });
  // });

  // describe('validationOfDate', () => {
  //   beforeEach(() => {
  //     component.ngOnInit();
  //   });

  //   it('should update validity of generatedFrom and generatedTo', () => {
  //     const generatedFromSpy = spyOn(component.theForm.get('generatedFrom')!, 'updateValueAndValidity');
  //     const generatedToSpy = spyOn(component.theForm.get('generatedTo')!, 'updateValueAndValidity');

  //     component.validationOfDate();

  //     expect(generatedFromSpy).toHaveBeenCalled();
  //     expect(generatedToSpy).toHaveBeenCalled();
  //   });
  // });

  // describe('resetForm', () => {
  //   beforeEach(() => {
  //     component.ngOnInit();
  //     component.hasResults = true;
  //     component.submittedInvalid = false;
  //   });

  //   it('should reset hasResults to false', () => {
  //     component.resetForm();
  //     expect(component.hasResults).toBe(false);
  //   });

  //   it('should reset form values', () => {
  //     component.theForm.get('patientName')?.setValue('Test Patient');
  //     component.theForm.get('generatedFrom')?.setValue('01/01/2026');
  //     component.theForm.get('generatedTo')?.setValue('02/25/2026');

  //     component.resetForm();

  //     expect(component.theForm.get('patientName')?.value).toBe('');
  //     expect(component.theForm.get('generatedFrom')?.value).toBe('');
  //     expect(component.theForm.get('generatedTo')?.value).toBe('');
  //   });

  //   it('should mark form as touched and update validity', () => {
  //     spyOn(component.theForm, 'markAllAsTouched');
  //     spyOn(component.theForm, 'updateValueAndValidity');

  //     component.resetForm();

  //     expect(component.theForm.markAllAsTouched).toHaveBeenCalled();
  //     expect(component.theForm.updateValueAndValidity).toHaveBeenCalled();
  //   });

  //   it('should keep submittedInvalid as true if it was true', () => {
  //     component.submittedInvalid = true;
  //     component.resetForm();
  //     expect(component.submittedInvalid).toBe(true);
  //   });
  // });

  // describe('initializePageTracking', () => {
  //   beforeEach(() => {
  //     component.ngOnInit();
  //     spyOn(component, 'getOrInitializePill').and.returnValue(true);
  //   });

  //   it('should call getOrInitializePill with correct parameters', () => {
  //     const parameters = { FunctionCode: 'CMDL' };
  //     component.initializePageTracking(parameters);

  //     expect(component.getOrInitializePill).toHaveBeenCalledWith(
  //       jasmine.objectContaining({
  //         Name: 'Document List',
  //         Description: '',
  //         Route: '/test-route',
  //         componentKey: 'CMDL|',
  //       })
  //     );
  //   });

  //   it('should set item route when fromStorage is true', () => {
  //     const parameters = { FunctionCode: 'CMDL' };
  //     component.initializePageTracking(parameters);

  //     expect(mockOpenItemsService.setItemRoute).toHaveBeenCalled();
  //   });
  // });

  // describe('closeForm', () => {
  //   beforeEach(() => {
  //     component.ngOnInit();
  //     spyOn(component, 'purgeSelf');
  //     spyOn(component, 'getReturnRoute').and.returnValue('/home');
  //   });

  //   it('should call purgeSelf and navigate to return route', () => {
  //     component.closeForm();

  //     expect(component.purgeSelf).toHaveBeenCalled();
  //     expect(mockRouter.navigate).toHaveBeenCalledWith(['/home']);
  //   });
  // });

  // describe('getDataToStore', () => {
  //   beforeEach(() => {
  //     component.ngOnInit();
  //     component.functionCode = 'CMDL' as any;
  //     component.encounterOID = 123;
  //     component.patientOID = 456;
  //     component.patient = { Name: 'Test Patient' } as any;
  //     component.theData = { test: 'data' } as any;
  //   });

  //   it('should return correct data structure', () => {
  //     const result = component['getDataToStore']();

  //     expect(result.functionCode).toBe('CMDL');
  //     expect(result.encounterOID).toBe(123);
  //     expect(result.patientOID).toBe(456);
  //     expect(result.patient).toBeTruthy();
  //     expect(result.theData).toBeTruthy();
  //   });
  // });

  // describe('getTabReferences', () => {
  //   it('should return ByField as null', () => {
  //     const result = component['getTabReferences']();
  //     expect(result.ByField).toBeNull();
  //   });
  // });

  // describe('cleanUpForm', () => {
  //   it('should execute without errors', () => {
  //     expect(() => component['cleanUpForm']()).not.toThrow();
  //   });
  // });

  // describe('saveForm', () => {
  //   it('should execute without errors', async () => {
  //     await expectAsync(component.saveForm()).toBeResolved();
  //   });
  // });

  // describe('docOptions', () => {
  //   it('should have 5 radio options defined', () => {
  //     expect(component.docOptions.length).toBe(5);
  //   });

  //   it('should have correct option keys and text', () => {
  //     expect(component.docOptions[0]).toEqual({ key: '1', text: 'Patient' });
  //     expect(component.docOptions[1]).toEqual({ key: '2', text: 'Encounter' });
  //     expect(component.docOptions[2]).toEqual({ key: '3', text: 'Document' });
  //     expect(component.docOptions[3]).toEqual({ key: '4', text: 'Document Group' });
  //     expect(component.docOptions[4]).toEqual({ key: '5', text: 'Function' });
  //   });
  // });
});
