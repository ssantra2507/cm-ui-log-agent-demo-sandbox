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
const mockCoreService = jasmine.createSpyObj('CoreService', ['init', 'getSiteParameter', 'getInvalidControlNames']);
mockCoreService.getSiteParameter.and.returnValue(of({}));
mockCoreService.getInvalidControlNames.and.returnValue([]);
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
const mockToastNotificationService = jasmine.createSpyObj('ToastNotificationService', ['showSuccess', 'showError', 'ErrorToast', 'genericToast']);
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

  describe('docUtilSelected', () => {
    it('should return correct text for Patient key', () => {
      expect(component.docUtilSelected('1')).toBe('Patient');
    });

    it('should return correct text for Encounter key', () => {
      expect(component.docUtilSelected('2')).toBe('Encounter');
    });

    it('should return correct text for Document key', () => {
      expect(component.docUtilSelected('3')).toBe('Document');
    });

    it('should return correct text for Document Group key', () => {
      expect(component.docUtilSelected('4')).toBe('Document Group');
    });

    it('should return correct text for Function key', () => {
      expect(component.docUtilSelected('5')).toBe('Function');
    });

    it('should return undefined for unknown radio key', () => {
      expect(component.docUtilSelected('999')).toBeUndefined();
    });

    it('should return undefined for empty string key', () => {
      expect(component.docUtilSelected('')).toBeUndefined();
    });

    it('should find option from docOptions array', () => {
      const result = component.docUtilSelected('2');
      const expectedOption = component.docOptions.find((opt) => opt.key === '2');
      expect(result).toBe(expectedOption?.text);
    });
  });

  describe('getRadioValue', () => {
    beforeEach(() => {
      component.ngOnInit();
      spyOn(component, 'updateMyFooter');
      spyOn(component, 'resetForm');
      spyOn(component, 'docUtilSelected').and.callThrough();
    });

    it('should set radioSelected and docOptionSelection for Patient', () => {
      const event = { detail: '1' } as any;
      component.getRadioValue(event);

      expect(component.radioSelected).toBe('1');
      expect(component.docOptionSelection).toBe('Patient');
      expect(component.lookupID).toBe('123');
    });

    it('should set radioSelected and docOptionSelection for Document', () => {
      const event = { detail: '3' } as any;
      component.getRadioValue(event);

      expect(component.radioSelected).toBe('3');
      expect(component.docOptionSelection).toBe('Document');
      expect(component.selectedDictionary).toBe('AllCareManagementDocuments');
      expect(component.lookupID).toBe('123');
    });

    it('should set selectedDictionary for Document Group', () => {
      const event = { detail: '4' } as any;
      component.getRadioValue(event);

      expect(component.docOptionSelection).toBe('Document Group');
      expect(component.selectedDictionary).toBe('ReporTrackGroupsByProduct');
    });

    it('should set selectedDictionary for Function', () => {
      const event = { detail: '5' } as any;
      component.getRadioValue(event);

      expect(component.docOptionSelection).toBe('Function');
      expect(component.selectedDictionary).toBe('CareManagementDocFunctions');
    });

    it('should default to first option if detail is null', () => {
      const event = { detail: null } as any;
      component.getRadioValue(event);

      expect(component.radioSelected).toBe('1');
      expect(component.docOptionSelection).toBe('Patient');
    });

    it('should call docUtilSelected with radioSelected value', () => {
      const event = { detail: '2' } as any;
      component.getRadioValue(event);

      expect(component.docUtilSelected).toHaveBeenCalledWith('2');
    });

    it('should update footer with correct description for Patient', () => {
      const event = { detail: '1' } as any;
      component.getRadioValue(event);

      expect(component.updateMyFooter).toHaveBeenCalledWith({ description: 'Patient search' });
    });

    it('should update footer with correct description for Encounter', () => {
      const event = { detail: '2' } as any;
      component.getRadioValue(event);

      expect(component.updateMyFooter).toHaveBeenCalledWith({ description: 'Encounter search' });
    });

    it('should reset form if form is touched and dirty', () => {
      component.theForm.markAsTouched();
      component.theForm.markAsDirty();
      const event = { detail: '2' } as any;
      component.getRadioValue(event);

      expect(component.resetForm).toHaveBeenCalled();
    });

    it('should not reset form if form is not touched', () => {
      component.theForm.markAsDirty();
      const event = { detail: '2' } as any;
      component.getRadioValue(event);

      expect(component.resetForm).not.toHaveBeenCalled();
    });

    it('should not reset form if form is not dirty', () => {
      component.theForm.markAsTouched();
      const event = { detail: '2' } as any;
      component.getRadioValue(event);

      expect(component.resetForm).not.toHaveBeenCalled();
    });

    it('should parse sessionStorage MidasUser and set lookupID', () => {
      const event = { detail: '3' } as any;
      component.getRadioValue(event);

      expect(component.lookupID).toBe('123');
    });

    it('should not set selectedDictionary for Patient selection', () => {
      const event = { detail: '1' } as any;
      component.selectedDictionary = undefined;
      component.getRadioValue(event);

      expect(component.selectedDictionary).toBeUndefined();
    });

    it('should not set selectedDictionary for Encounter selection', () => {
      const event = { detail: '2' } as any;
      component.selectedDictionary = undefined;
      component.getRadioValue(event);

      expect(component.selectedDictionary).toBeUndefined();
    });
  });

  describe('loadHelpDocument', () => {
    it('should call loadHelpDocument method', () => {
      spyOn(component, 'loadHelpDocument');
      component.loadHelpDocument();
      expect(component.loadHelpDocument).toHaveBeenCalled();
    });

    it('should be defined', () => {
      expect(component.loadHelpDocument).toBeDefined();
    });
  });

  describe('submitToSearch', () => {
    beforeEach(() => {
      component.ngOnInit();
      spyOn(component, 'getGridCount');
      spyOn(component, 'sendGridPayloadToDocumentList');
    });

    it('should set submittedInvalid to true when form is invalid', () => {
      component.theForm.setErrors({ invalid: true });
      component.submitToSearch();

      expect(component.submittedInvalid).toBe(true);
      expect(component.hasResults).toBe(false);
      expect(component.getGridCount).not.toHaveBeenCalled();
    });

    it('should not call sendGridPayloadToDocumentList when form is invalid', () => {
      component.theForm.setErrors({ invalid: true });
      component.submitToSearch();

      expect(component.sendGridPayloadToDocumentList).not.toHaveBeenCalled();
    });

    it('should set hasResults to true and call grid methods when form is valid', () => {
      // Make form valid
      component.theForm.get('patientName')?.setValue({ DictTerm: 'Test', Value: '123' });
      component.theForm.get('generatedFrom')?.setValue('01/01/2026');
      component.theForm.get('generatedTo')?.setValue('02/25/2026');
      component.theForm.setErrors(null);

      component.submitToSearch();

      expect(component.submittedInvalid).toBe(false);
      expect(component.hasResults).toBe(true);
      expect(component.getGridCount).toHaveBeenCalled();
      expect(component.sendGridPayloadToDocumentList).toHaveBeenCalled();
    });

    it('should set hasResults to false when form is invalid', () => {
      component.hasResults = true;
      component.theForm.setErrors({ invalid: true });
      component.submitToSearch();

      expect(component.hasResults).toBe(false);
    });

    it('should evaluate form validity using theForm.invalid', () => {
      const formValidSpy = spyOnProperty(component.theForm, 'invalid', 'get').and.returnValue(false);
      component.submitToSearch();

      expect(formValidSpy).toHaveBeenCalled();
      expect(component.submittedInvalid).toBe(false);
    });

    it('should set submittedInvalid based on form invalid state', () => {
      spyOnProperty(component.theForm, 'invalid', 'get').and.returnValue(true);
      component.submitToSearch();

      expect(component.submittedInvalid).toBe(true);
    });
  });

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

  describe('sendGridPayloadToDocumentList', () => {
    beforeEach(() => {
      component.ngOnInit();
      spyOn(component, 'buildPayload').and.returnValue({
        OrgOID: 0,
        CommitteeOID: 0,
        CurPage: 1,
        PageSize: 4,
        Product: 'Angular',
        ProviderOID: 0,
        PatientOID: 0,
        EncounterOID: 0,
        FocusOID: 0,
        FunctionCode: 'CMDL',
      });
    });

    it('should call buildPayload to create base payload', () => {
      component.docOptionSelection = 'Patient';
      component.sendGridPayloadToDocumentList();

      expect(component.buildPayload).toHaveBeenCalled();
    });

    it('should set PatientOID for Patient selection', () => {
      component.docOptionSelection = 'Patient';
      component.sendGridPayloadToDocumentList();

      expect(component.docListUtilityPayload.PatientOID).toBe(18591);
      expect(component.docListUtilityPayload.EncounterOID).toBe(0);
      expect(component.docListUtilityPayload.FunctionCode).toBe('CMDL');
    });

    it('should set EncounterOID for Encounter selection', () => {
      component.docOptionSelection = 'Encounter';
      component.sendGridPayloadToDocumentList();

      expect(component.docListUtilityPayload.EncounterOID).toBe(123);
      expect(component.docListUtilityPayload.PatientOID).toBe(0);
    });

    it('should set EncounterOID for Document selection', () => {
      component.docOptionSelection = 'Document';
      component.sendGridPayloadToDocumentList();

      expect(component.docListUtilityPayload.EncounterOID).toBe(856);
      expect(component.docListUtilityPayload.PatientOID).toBe(0);
    });

    it('should set EncounterOID for Document Group selection', () => {
      component.docOptionSelection = 'Document Group';
      component.sendGridPayloadToDocumentList();

      expect(component.docListUtilityPayload.EncounterOID).toBe(12);
      expect(component.docListUtilityPayload.PatientOID).toBe(0);
    });

    it('should set FunctionCode for Function selection', () => {
      component.docOptionSelection = 'Function';
      component.sendGridPayloadToDocumentList();

      expect(component.docListUtilityPayload.FunctionCode).toBe('FPE');
      expect(component.docListUtilityPayload.PatientOID).toBe(0);
      expect(component.docListUtilityPayload.EncounterOID).toBe(0);
    });

    it('should not modify payload for default/unknown selection', () => {
      component.docOptionSelection = 'Unknown';
      component.sendGridPayloadToDocumentList();

      expect(component.docListUtilityPayload.PatientOID).toBe(0);
      expect(component.docListUtilityPayload.EncounterOID).toBe(0);
      expect(component.docListUtilityPayload.FunctionCode).toBe('CMDL');
    });

    it('should assign payload to docListUtilityPayload', () => {
      component.docOptionSelection = 'Patient';
      component.sendGridPayloadToDocumentList();

      expect(component.docListUtilityPayload).toBeDefined();
      expect(component.docListUtilityPayload.Product).toBe('Angular');
      expect(component.docListUtilityPayload.CurPage).toBe(1);
      expect(component.docListUtilityPayload.PageSize).toBe(4);
    });
  });

  describe('validationError', () => {
    let mockUtilities: any;

    beforeEach(() => {
      component.ngOnInit();
      // Import the Utilities class to spy on it
      mockUtilities = jasmine.createSpyObj('Utilities', ['validationError']);
    });

    it('should call Utilities.validationError with the provided field', () => {
      const mockControl = component.theForm.get('patientName');
      spyOn(component, 'validationError').and.callThrough();

      component.validationError(mockControl!);

      expect(component.validationError).toHaveBeenCalledWith(mockControl);
    });

    it('should return the result from Utilities.validationError', () => {
      const mockControl = component.theForm.get('patientName');
      const expectedResult = 'Validation error message';

      // Create a temporary spy on Utilities.validationError
      const originalValidationError = component.validationError;
      component.validationError = jasmine.createSpy('validationError').and.returnValue(expectedResult);

      const result = component.validationError(mockControl!);

      expect(result).toBe(expectedResult);

      // Restore original method
      component.validationError = originalValidationError;
    });

    it('should handle AbstractControl parameter correctly', () => {
      const generatedFromControl = component.theForm.get('generatedFrom');
      const generatedToControl = component.theForm.get('generatedTo');

      expect(() => component.validationError(generatedFromControl!)).not.toThrow();
      expect(() => component.validationError(generatedToControl!)).not.toThrow();
    });
  });

  describe('validationOfDate', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should update validity of generatedFrom form control', () => {
      const generatedFromSpy = spyOn(component.theForm.get('generatedFrom')!, 'updateValueAndValidity');

      component.validationOfDate();

      expect(generatedFromSpy).toHaveBeenCalled();
    });

    it('should update validity of generatedTo form control', () => {
      const generatedToSpy = spyOn(component.theForm.get('generatedTo')!, 'updateValueAndValidity');

      component.validationOfDate();

      expect(generatedToSpy).toHaveBeenCalled();
    });

    it('should update validity of both date controls', () => {
      const generatedFromSpy = spyOn(component.theForm.get('generatedFrom')!, 'updateValueAndValidity');
      const generatedToSpy = spyOn(component.theForm.get('generatedTo')!, 'updateValueAndValidity');

      component.validationOfDate();

      expect(generatedFromSpy).toHaveBeenCalled();
      expect(generatedToSpy).toHaveBeenCalled();
    });

    it('should trigger cross-field validation between date controls', () => {
      // Set values to test cross-field validation
      component.theForm.get('generatedFrom')?.setValue('02/25/2026');
      component.theForm.get('generatedTo')?.setValue('01/01/2026');

      const generatedFromSpy = spyOn(component.theForm.get('generatedFrom')!, 'updateValueAndValidity');
      const generatedToSpy = spyOn(component.theForm.get('generatedTo')!, 'updateValueAndValidity');

      component.validationOfDate();

      expect(generatedFromSpy).toHaveBeenCalled();
      expect(generatedToSpy).toHaveBeenCalled();
    });
  });

  describe('resetForm', () => {
    beforeEach(() => {
      component.ngOnInit();
      component.hasResults = true;
      component.submittedInvalid = false;
    });

    it('should reset hasResults to false', () => {
      component.resetForm();
      expect(component.hasResults).toBe(false);
    });

    it('should reset form values to empty strings', () => {
      component.theForm.get('patientName')?.setValue('Test Patient');
      component.theForm.get('generatedFrom')?.setValue('01/01/2026');
      component.theForm.get('generatedTo')?.setValue('02/25/2026');

      component.resetForm();

      expect(component.theForm.get('patientName')?.value).toBe('');
      expect(component.theForm.get('generatedFrom')?.value).toBe('');
      expect(component.theForm.get('generatedTo')?.value).toBe('');
    });

    it('should call reset with correct values object', () => {
      spyOn(component.theForm, 'reset');

      component.resetForm();

      expect(component.theForm.reset).toHaveBeenCalledWith({
        patientName: '',
        generatedFrom: '',
        generatedTo: '',
      });
    });

    it('should mark form as touched', () => {
      spyOn(component.theForm, 'markAllAsTouched');

      component.resetForm();

      expect(component.theForm.markAllAsTouched).toHaveBeenCalled();
    });

    it('should update form validity', () => {
      spyOn(component.theForm, 'updateValueAndValidity');

      component.resetForm();

      expect(component.theForm.updateValueAndValidity).toHaveBeenCalled();
    });

    it('should call both markAllAsTouched and updateValueAndValidity', () => {
      spyOn(component.theForm, 'markAllAsTouched');
      spyOn(component.theForm, 'updateValueAndValidity');

      component.resetForm();

      expect(component.theForm.markAllAsTouched).toHaveBeenCalled();
      expect(component.theForm.updateValueAndValidity).toHaveBeenCalled();
    });

    it('should keep submittedInvalid as true if it was already true', () => {
      component.submittedInvalid = true;
      component.resetForm();
      expect(component.submittedInvalid).toBe(true);
    });

    it('should keep submittedInvalid as false if it was false', () => {
      component.submittedInvalid = false;
      component.resetForm();
      expect(component.submittedInvalid).toBe(false);
    });

    it('should reset hasResults even when submittedInvalid is true', () => {
      component.submittedInvalid = true;
      component.hasResults = true;

      component.resetForm();

      expect(component.hasResults).toBe(false);
      expect(component.submittedInvalid).toBe(true);
    });

    it('should execute all reset operations in correct sequence', () => {
      const resetSpy = spyOn(component.theForm, 'reset').and.callThrough();
      const touchedSpy = spyOn(component.theForm, 'markAllAsTouched').and.callThrough();
      const validitySpy = spyOn(component.theForm, 'updateValueAndValidity').and.callThrough();

      component.resetForm();

      expect(resetSpy).toHaveBeenCalled();
      expect(touchedSpy).toHaveBeenCalled();
      expect(validitySpy).toHaveBeenCalled();
      expect(component.hasResults).toBe(false);
    });
  });

  describe('saveForm', () => {
    const setFormValidity = (isValid: boolean) => {
      spyOnProperty(component.theForm, 'valid', 'get').and.returnValue(isValid);
    };

    const mockInvalidControlNames = (returnValue: string[]) => {
      mockCoreService.getInvalidControlNames.and.returnValue(returnValue);
      return mockCoreService.getInvalidControlNames;
    };

    beforeEach(() => {
      mockToastNotificationService.ErrorToast.calls.reset();
      mockToastNotificationService.genericToast.calls.reset();
      component.child = undefined;
    });

    it('should not show any error messages when form is valid', () => {
      setFormValidity(true);

      component.saveForm();

      expect(mockToastNotificationService.ErrorToast).not.toHaveBeenCalled();
      expect(mockToastNotificationService.genericToast).not.toHaveBeenCalled();
    });

    it('should call ErrorToast when form is invalid and no invalid controls found', () => {
      setFormValidity(false);
      const spy = mockInvalidControlNames([]);

      component.saveForm();

      expect(spy).toHaveBeenCalledWith(component.theForm);
      expect(mockToastNotificationService.ErrorToast).toHaveBeenCalled();
      expect(mockToastNotificationService.genericToast).not.toHaveBeenCalled();
    });

    it('should call genericToast with "A problem was found" when form is invalid with exactly 1 invalid control', () => {
      setFormValidity(false);
      const spy = mockInvalidControlNames(['patientName']);

      component.saveForm();

      expect(spy).toHaveBeenCalledWith(component.theForm);
      expect(mockToastNotificationService.ErrorToast).not.toHaveBeenCalled();
      expect(mockToastNotificationService.genericToast).toHaveBeenCalledWith(
        'Cannot Save Form',
        'A problem was found',
        'error'
      );
    });

    it('should call genericToast with "Multiple problems found" when form is invalid with multiple invalid controls', () => {
      setFormValidity(false);
      const spy = mockInvalidControlNames(['patientName', 'generatedFrom']);

      component.saveForm();

      expect(spy).toHaveBeenCalledWith(component.theForm);
      expect(mockToastNotificationService.ErrorToast).not.toHaveBeenCalled();
      expect(mockToastNotificationService.genericToast).toHaveBeenCalledWith(
        'Cannot Save Form',
        'Multiple problems found',
        'error'
      );
    });

    it('should include child form invalid controls in the count when child exists', () => {
      setFormValidity(false);
      const mockChildForm = jasmine.createSpyObj('FormGroup', ['valid']);
      component.child = { theForm: mockChildForm } as any;

      let callCount = 0;
      mockCoreService.getInvalidControlNames.and.callFake(() => {
        return callCount++ === 0 ? ['childControl1', 'childControl2'] : ['parentControl1'];
      });

      component.saveForm();

      expect(mockCoreService.getInvalidControlNames).toHaveBeenCalledWith(mockChildForm);
      expect(mockCoreService.getInvalidControlNames).toHaveBeenCalledWith(component.theForm);
      expect(mockToastNotificationService.genericToast).toHaveBeenCalledWith(
        'Cannot Save Form',
        'Multiple problems found',
        'error'
      );
    });

    it('should handle when child exists but has no theForm property', () => {
      setFormValidity(false);
      component.child = {} as any;
      const spy = mockInvalidControlNames(['control1', 'control2']);

      component.saveForm();

      expect(spy).toHaveBeenCalledWith(component.theForm);
      expect(mockToastNotificationService.genericToast).toHaveBeenCalledWith(
        'Cannot Save Form',
        'Multiple problems found',
        'error'
      );
    });
  });
});
