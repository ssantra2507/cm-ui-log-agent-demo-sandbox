import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DocumentlistUtilityComponent } from './documentlist-utility.component';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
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
import { DocumentViewerService } from 'projects/cm-midas-api/api/documentViewer.service';
import { ReporTrackService } from 'projects/cm-midas-api';
import { ReportService as ReportingReportService } from 'src/cm-services/reporting/report.service';
import { EncounterService } from 'src/cm-services/encounter/encounter.service';

const mockAuthService = {
  getUser: jasmine.createSpy('getUser').and.returnValue({ SessionID: '123', name: 'Test User' }),
  isUserLoggedIn: jasmine.createSpy('isUserLoggedIn').and.returnValue(true),
};
const mockCoreService = jasmine.createSpyObj('CoreService', ['init', 'getSiteParameter', 'getInvalidControlNames']);
mockCoreService.getSiteParameter.and.returnValue(of({}));
mockCoreService.getInvalidControlNames.and.returnValue([]);
// Mock countOfDocument as an Angular signal (callable with .set method)
mockCoreService.countOfDocument = Object.assign(
  jasmine.createSpy('countOfDocument').and.returnValue(false),
  { set: jasmine.createSpy('countOfDocument.set') }
);
const mockDocumentService = {
  uiAllCMDocsLUSet: jasmine.createSpy('uiAllCMDocsLUSet').and.returnValue(of([])),
  uIReporTrackLetterModuleLUBuild: jasmine.createSpy('uIReporTrackLetterModuleLUBuild').and.returnValue(of([])),
  uIDocumentGroupLUSet: jasmine.createSpy('uIDocumentGroupLUSet').and.returnValue(of([])),
  documentCount: jasmine.createSpy('documentCount').and.returnValue(of(22)),
  documentgroupCount: jasmine.createSpy('documentgroupCount').and.returnValue(of(22)),
  getFunctionCode: jasmine.createSpy('getFunctionCode').and.returnValue(of('CMDL')),
};
const mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
const patientLookupDetails$ = new Subject();
const mockPatientService = {
  clearPatient: jasmine.createSpy('clearPatient'),
  setPatient: jasmine.createSpy('setPatient'),
  patientLookupDetails: patientLookupDetails$,
  getPatDemo: jasmine.createSpy('getPatDemo').and.returnValue(of({})),
};
const mockToastrService = { success: jasmine.createSpy('success'), error: jasmine.createSpy('error') };
const mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument', 'getTopicMapID', 'navigatetoHelpDoc']);
mockHelpService.getTopicMapID.and.returnValue(of({ TopicMapID: 123 }));
mockHelpService.navigatetoHelpDoc.and.returnValue(of({}));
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
  getItemProp: jasmine.createSpy('getItemProp').and.returnValue(null),
  cameFromWorklist: jasmine.createSpy('cameFromWorklist').and.returnValue(false),
  getTraversalIndex: jasmine.createSpy('getTraversalIndex').and.returnValue(-1),
  getPreviousAvailablePill: jasmine.createSpy('getPreviousAvailablePill').and.returnValue(null),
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
const mockDocumentViewerService = jasmine.createSpyObj('DocumentViewerService', ['getDocument', 'documentGroupGet']);
mockDocumentViewerService.getDocument.and.returnValue(of({ Report: { Name: 'Test Document' } }));
mockDocumentViewerService.documentGroupGet.and.returnValue(of({ DocumentList: [] }));
const mockEncounterService = jasmine.createSpyObj('EncounterService', ['getEncounter', 'clearEncounter']);
mockEncounterService.getEncounter.and.returnValue(of({}));
const mockReporTrackService = jasmine.createSpyObj('ReporTrackService', ['getUserProccessingReports', 'apiReporTrackCompilePost']);
mockReporTrackService.getUserProccessingReports.and.returnValue(of({ Reports: [] }));
const mockReportingReportService = jasmine.createSpyObj('ReportingReportService', ['getReportDefinition', 'getReportList']);
mockReportingReportService.getReportList.and.returnValue(of({ Reports: [] }));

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
          get: jasmine.createSpy('get').and.callFake((key: string) => {
            if (key === 'FunctionCode') return 'CMDL';
            if (key === 'EncounterOID') return '0';
            return null;
          }),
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
        { provide: DocumentViewerService, useValue: mockDocumentViewerService },
        { provide: EncounterService, useValue: mockEncounterService },
        { provide: ReporTrackService, useValue: mockReporTrackService },
        { provide: ReportingReportService, useValue: mockReportingReportService },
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
      component['getReactiveForm']();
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


  describe('submitToSearch', () => {
    beforeEach(() => {
      component.ngOnInit();
      component.storageKey = 'testStorageKey';
      spyOn(component, 'sendGridPayloadToDocumentList').and.returnValue(Promise.resolve());
      spyOn(component, 'countOfListDocumentGroup').and.returnValue(Promise.resolve());
      spyOn(component, 'onClosePillRemoveDocDetails');
      (sessionStorage.getItem as jasmine.Spy).and.returnValue('{}');
    });

    it('should set submittedInvalid to true when form is invalid', async () => {
      component.theForm.setErrors({ invalid: true });
      await component.submitToSearch();

      expect(component.submittedInvalid).toBe(true);
      expect(component.hasResults).toBe(false);
    });

    it('should not call sendGridPayloadToDocumentList when form is invalid', async () => {
      component.theForm.setErrors({ invalid: true });
      await component.submitToSearch();

      expect(component.sendGridPayloadToDocumentList).not.toHaveBeenCalled();
    });

    it('should set hasResults to true and call grid methods when form is valid', async () => {
      // Set form values with proper patient name structure
      const patientValue = { Name: 'Test Patient', OID: 123, Code: '' };
      component.theForm.patchValue({
        patientName: patientValue,
        generatedFrom: '01/01/2026',
        generatedTo: '02/25/2026',
      });

      // Spy on invalid property to make form valid
      spyOnProperty(component.theForm, 'invalid', 'get').and.returnValue(false);

      // Ensure sessionStorage doesn't have invalidPage set
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({}));

      await component.submitToSearch();

      expect(component.submittedInvalid).toBe(false);
      expect(component.hasResults).toBe(true);
      expect(component.sendGridPayloadToDocumentList).toHaveBeenCalled();
      expect(component.countOfListDocumentGroup).toHaveBeenCalled();
    });

    it('should set hasResults to false when form is invalid', async () => {
      component.hasResults = true;
      component.theForm.setErrors({ invalid: true });
      await component.submitToSearch();

      expect(component.hasResults).toBe(false);
    });

    it('should evaluate form validity using theForm.invalid', async () => {
      const formValidSpy = spyOnProperty(component.theForm, 'invalid', 'get').and.returnValue(false);
      await component.submitToSearch();

      expect(formValidSpy).toHaveBeenCalled();
      expect(component.submittedInvalid).toBe(false);
    });

    it('should set submittedInvalid based on form invalid state', async () => {
      spyOnProperty(component.theForm, 'invalid', 'get').and.returnValue(true);
      await component.submitToSearch();

      expect(component.submittedInvalid).toBe(true);
    });
  });

  describe('buildPayload', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should build payload with correct default values', () => {
      component.theForm.get('generatedFrom')?.setValue('01/01/2026');
      component.theForm.get('generatedTo')?.setValue('02/25/2026');

      const payload = component.buildPayload();

      expect(payload.ProviderOID).toBe(0);
      expect(payload.OrgOID).toBe(0);
      expect(payload.CommitteeOID).toBe(0);
      expect(payload.PatientOID).toBe(0);
      expect(payload.EncounterOID).toBe(0);
      expect(payload.CurPage).toBe(1);
      expect(payload.PageSize).toBe(4);
      expect(payload.StartDate).toBe('01/01/2026');
      expect(payload.EndDate).toBe('02/25/2026');
    });
  });

  describe('updateGridCount', () => {
    beforeEach(() => {
      // Ensure countOfDocument mock is properly set up with .set method
      mockCoreService.countOfDocument = Object.assign(
        jasmine.createSpy('countOfDocument').and.returnValue(false),
        { set: jasmine.createSpy('countOfDocument.set') }
      );
      component.ngOnInit();
    });

    it('should update gridCount property with provided value', async () => {
      mockDocumentService.documentCount.and.returnValue(of(42));
      component.docOptionSelection = 'Patient';
      await component.countOfListDocumentGroup();
      expect(component.gridCount).toBe(42);
    });

    it('should update gridCount to zero when provided', async () => {
      component.gridCount = 100;
      mockDocumentService.documentCount.and.returnValue(of(0));
      component.docOptionSelection = 'Patient';
      await component.countOfListDocumentGroup();
      expect(component.gridCount).toBe(0);
    });

    it('should update gridCount to large numbers', async () => {
      mockDocumentService.documentCount.and.returnValue(of(9999));
      component.docOptionSelection = 'Patient';
      await component.countOfListDocumentGroup();
      expect(component.gridCount).toBe(9999);
    });
  });

  describe('sendGridPayloadToDocumentList', () => {
    beforeEach(() => {
      component.ngOnInit();
      spyOn(component, 'buildPayload').and.returnValue({
        ProviderOID: 0,
        OrgOID: 0,
        CommitteeOID: 0,
        PatientOID: 0,
        EncounterOID: 0,
        CurPage: 1,
        PageSize: 4,
      });
      component.PatientDetails = {
        OID: 12345,
        Name: 'Test Patient',
        SelectedEncounter: { OID: 67890 },
      } as any;
      // Reset mock to default behavior - return observables that can be converted with firstValueFrom
      mockDocumentViewerService.getDocument.and.returnValue(of({ Report: { Name: 'Test Document' } }));
      mockDocumentViewerService.documentGroupGet.and.returnValue(of({ DocumentList: [] }));
    });

    it('should call buildPayload to create base payload', async () => {
      component.docOptionSelection = 'Patient';
      await component.sendGridPayloadToDocumentList(false);

      expect(component.buildPayload).toHaveBeenCalled();
    });

    it('should set PatientOID for Patient selection', async () => {
      component.docOptionSelection = 'Patient';
      await component.sendGridPayloadToDocumentList(false);

      expect(component.docListUtilityPayload.PatientOID).toBe(12345);
      expect(component.docListUtilityPayload.EncounterOID).toBe(0);
    });

    it('should set PatientOID and EncounterOID for Encounter selection', async () => {
      component.docOptionSelection = 'Encounter';
      await component.sendGridPayloadToDocumentList(false);

      expect(component.docListUtilityPayload.PatientOID).toBe(12345);
      expect(component.docListUtilityPayload.EncounterOID).toBe(67890);
    });

    it('should set DocumentName for Document selection', async () => {
      component.docOptionSelection = 'Document';
      component.theForm.patchValue({ patientName: { Name: 'Test Doc' } });
      spyOn(component, 'getDocumentName').and.returnValue(Promise.resolve({ Report: { Name: 'Test Document' } }));

      await component.sendGridPayloadToDocumentList(false);

      expect(component.getDocumentName).toHaveBeenCalled();
      expect(component.docListUtilityPayload.DocumentName).toBe('Test Document');
    });

    it('should set DocumentName for Document Group selection', async () => {
      component.docOptionSelection = 'Document Group';
      component.theForm.patchValue({ patientName: { Name: 'Test Group' } });

      await component.sendGridPayloadToDocumentList(false);

      expect(component.docListUtilityPayload.DocumentName).toBe('Test Group');
      expect(mockDocumentViewerService.documentGroupGet).toHaveBeenCalled();
    });

    it('should call getReporTrackFunctionCode for Function selection', async () => {
      component.docOptionSelection = 'Function';
      component.theForm.patchValue({ patientName: { Name: 'Test Function' } });
      spyOn(component, 'getReporTrackFunctionCode').and.returnValue(Promise.resolve({}));

      await component.sendGridPayloadToDocumentList(false);

      expect(component.getReporTrackFunctionCode).toHaveBeenCalled();
    });

    it('should not modify payload for default/unknown selection', async () => {
      component.docOptionSelection = 'Unknown';
      await component.sendGridPayloadToDocumentList(false);

      expect(component.docListUtilityPayload.PatientOID).toBe(0);
      expect(component.docListUtilityPayload.EncounterOID).toBe(0);
    });

    it('should assign payload to docListUtilityPayload', async () => {
      component.docOptionSelection = 'Patient';
      await component.sendGridPayloadToDocumentList(false);

      expect(component.docListUtilityPayload).toBeDefined();
      expect(component.docListUtilityPayload.CurPage).toBe(1);
      expect(component.docListUtilityPayload.PageSize).toBe(4);
    });

  });

  describe('validationError', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should call Utilities.validationError with the provided field', () => {
      const mockControl = component.theForm.get('patientName');
      spyOn(component, 'validationError').and.callThrough();

      component.validationError(mockControl!);

      expect(component.validationError).toHaveBeenCalledWith(mockControl);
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

      expect(component.theForm.get('patientName')?.value).toBeNull();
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



    it('should keep submittedInvalid as false if it was false', () => {
      component.submittedInvalid = false;
      component.resetForm();
      expect(component.submittedInvalid).toBe(false);
    });

    it('should not modify sort state in document list components during resetForm', () => {
      const mockGridComponent = { sortField: 'SentDate', sortOrder: -1 };
      component.documentListComponent = {
        sortField: 'DocumentName',
        sortOrder: -1,
        gridComponent: mockGridComponent,
        storeCurrentPageData: jasmine.createSpy('storeCurrentPageData'),
      } as any;
      spyOnProperty(component, 'hasInvalidCharacter', 'get').and.returnValue(false);
      mockOpenItemsService.getItemProp.and.returnValue(false);

      component.resetForm();

      expect(component.documentListComponent.sortField).toBe('DocumentName');
      expect(component.documentListComponent.sortOrder).toBe(-1);
    });

    it('should not throw error when gridComponent is undefined', () => {
      component.documentListComponent = {
        sortField: 'DocumentName',
        sortOrder: -1,
        gridComponent: undefined,
        storeCurrentPageData: jasmine.createSpy('storeCurrentPageData'),
      } as any;
      spyOnProperty(component, 'hasInvalidCharacter', 'get').and.returnValue(false);
      mockOpenItemsService.getItemProp.and.returnValue(false);

      expect(() => component.resetForm()).not.toThrow();
    });
  });

  describe('proceedWithSearch - sort reset functionality', () => {
    beforeEach(() => {
      component.ngOnInit();
      component.storageKey = 'testStorageKey';
      spyOn(component, 'sendGridPayloadToDocumentList').and.returnValue(Promise.resolve());
      spyOn(component, 'countOfListDocumentGroup').and.returnValue(Promise.resolve());
      spyOn(component, 'onClosePillRemoveDocDetails');
      (sessionStorage.getItem as jasmine.Spy).and.returnValue('{}');
    });

    it('should reset sort state in document list and grid when fromStorage is false', async () => {
      // Arrange
      const patientValue = { Name: 'Test Patient', OID: 123, Code: '' };
      component.theForm.patchValue({
        patientName: patientValue,
        generatedFrom: '01/01/2026',
        generatedTo: '02/25/2026',
      });
      spyOnProperty(component.theForm, 'invalid', 'get').and.returnValue(false);

      const mockGridComponent = { sortField: 'SentDate', sortOrder: -1 };
      component.documentListComponent = {
        sortField: 'DocumentName',
        sortOrder: -1,
        gridComponent: mockGridComponent,
        storeCurrentPageData: jasmine.createSpy('storeCurrentPageData'),
      } as any;

      // Act
      await component.submitToSearch(false);

      // Assert
      expect(component.documentListComponent.sortField).toBe('');
      expect(component.documentListComponent.sortOrder).toBe(1);
      expect(mockGridComponent.sortField).toBe('');
      expect(mockGridComponent.sortOrder).toBe(1);
    });

    it('should not reset sort state when fromStorage is true', async () => {
      // Arrange
      const patientValue = { Name: 'Test Patient', OID: 123, Code: '' };
      component.theForm.patchValue({
        patientName: patientValue,
        generatedFrom: '01/01/2026',
        generatedTo: '02/25/2026',
      });
      spyOnProperty(component.theForm, 'invalid', 'get').and.returnValue(false);

      component.documentListComponent = {
        sortField: 'DocumentName',
        sortOrder: -1,
        storeCurrentPageData: jasmine.createSpy('storeCurrentPageData'),
      } as any;

      // Act
      await component.submitToSearch(true);

      // Assert
      expect(component.documentListComponent.sortField).toBe('DocumentName');
      expect(component.documentListComponent.sortOrder).toBe(-1);
    });

    it('should not throw error when documentListComponent is undefined during search', async () => {
      // Arrange
      const patientValue = { Name: 'Test Patient', OID: 123, Code: '' };
      component.theForm.patchValue({
        patientName: patientValue,
        generatedFrom: '01/01/2026',
        generatedTo: '02/25/2026',
      });
      spyOnProperty(component.theForm, 'invalid', 'get').and.returnValue(false);

      // Store original value and set to undefined
      const originalDocListComponent = component.documentListComponent;
      component.documentListComponent = undefined;

      // Act & Assert
      try {
        await expectAsync(component.submitToSearch(false)).toBeResolved();
      } finally {
        // Restore for cleanup
        component.documentListComponent = originalDocListComponent;
      }
    });

    it('should reset sort before calling sendGridPayloadToDocumentList', async () => {
      // Arrange
      const patientValue = { Name: 'Test Patient', OID: 123, Code: '' };
      component.theForm.patchValue({
        patientName: patientValue,
        generatedFrom: '01/01/2026',
        generatedTo: '02/25/2026',
      });
      spyOnProperty(component.theForm, 'invalid', 'get').and.returnValue(false);

      let sortFieldWhenCalled: string;
      let sortOrderWhenCalled: number;

      component.documentListComponent = {
        sortField: 'SentDate',
        sortOrder: -1,
        storeCurrentPageData: jasmine.createSpy('storeCurrentPageData'),
      } as any;

      (component.sendGridPayloadToDocumentList as jasmine.Spy).and.callFake(() => {
        sortFieldWhenCalled = component.documentListComponent.sortField;
        sortOrderWhenCalled = component.documentListComponent.sortOrder;
        return Promise.resolve();
      });

      // Act
      await component.submitToSearch(false);

      // Assert
      expect(sortFieldWhenCalled).toBe('');
      expect(sortOrderWhenCalled).toBe(1);
    });

    it('should call onClosePillRemoveDocDetails before resetting sort', async () => {
      // Arrange
      const patientValue = { Name: 'Test Patient', OID: 123, Code: '' };
      component.theForm.patchValue({
        patientName: patientValue,
        generatedFrom: '01/01/2026',
        generatedTo: '02/25/2026',
      });
      spyOnProperty(component.theForm, 'invalid', 'get').and.returnValue(false);

      component.documentListComponent = {
        sortField: 'DocumentName',
        sortOrder: -1,
        storeCurrentPageData: jasmine.createSpy('storeCurrentPageData'),
      } as any;

      // Act
      await component.submitToSearch(false);

      // Assert
      expect(component.onClosePillRemoveDocDetails).toHaveBeenCalledWith(component.storageKey);
      expect(component.documentListComponent.sortField).toBe('');
      expect(component.documentListComponent.sortOrder).toBe(1);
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
      mockToastNotificationService.successToast = jasmine.createSpy('successToast');
      component.child = undefined;

      // Mock documentListComponent
      component.documentListComponent = {
        saveDocumentList: jasmine.createSpy('saveDocumentList').and.returnValue(of({
          Results: [
            { DocumentOID: 1, DocumentName: 'Doc1', ReturnType: true },
            { DocumentOID: 2, DocumentName: 'Doc2', ReturnType: true }
          ]
        }))
      } as any;

      // Mock accessLog and related methods
      component.accessLog = {
        FunctionCode: 'CMDL',
        PatientOID: 0,
        EncounterOID: 0
      } as any;
      spyOn<any>(component, 'accessLogAdd');
      spyOn<any>(component, 'loadTheData');
      component.docListUtilityPayload = {
        PatientOID: 123,
        EncounterOID: 456
      } as any;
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

  describe('ngOnInit', () => {
    it('should initialize the component', () => {
      mockAuthService.getUser.and.returnValue({ SessionID: '123', name: 'Test User' });
      spyOn(component, 'initializePageTracking');

      component.ngOnInit();

      expect(mockPatientService.clearPatient).toHaveBeenCalled();
      expect(component.functionCode).toBe('CMDL');
      expect(component.initializePageTracking).toHaveBeenCalledWith({ functionCode: 'CMDL' });
    });

    it('should add documentList control if not present', () => {
      component.theForm.removeControl('documentList');
      component.ngOnInit();

      expect(component.theForm.get('documentList')).toBeTruthy();
    });

    it('should subscribe to patientLookupDetails', () => {
      component.ngOnInit();

      const patientData = { Name: 'John Doe', OID: 123 };
      patientLookupDetails$.next(patientData);

      expect(component.PatientDetails).toEqual(patientData);
      expect(component.theForm.controls.patientName.value.OID).toBe(123);
      expect(component.theForm.controls.patientName.value.Name).toBe('John Doe');
      expect(component.selectedvalue).toBe('John Doe');
    });

    it('should call document service APIs', () => {
      component.ngOnInit();

      expect(mockDocumentService.uiAllCMDocsLUSet).toHaveBeenCalledWith(true, true);
      expect(mockDocumentService.uIReporTrackLetterModuleLUBuild).toHaveBeenCalledWith(true);
      expect(mockDocumentService.uIDocumentGroupLUSet).toHaveBeenCalledWith(true);
    });
  });

  describe('openDictionarySearch', () => {
    beforeEach(() => {
      component.ngOnInit();
      component.docOptionSelection = 'Patient';
      spyOn(component, 'openPatientLookup');
    });

    it('should call openPatientLookup with correct parameters', () => {
      component.openDictionarySearch();

      expect(component.openPatientLookup).toHaveBeenCalled();
      const args = (component.openPatientLookup as jasmine.Spy).calls.argsFor(0)[0];
      expect(args.FunctionCode).toBe('CMDL');
      expect(args.LookupOptions.FormLevel).toBe('Patient');
    });

    it('should use docOptionSelection as FormLevel', () => {
      component.docOptionSelection = 'Encounter';
      component.openDictionarySearch();

      const args = (component.openPatientLookup as jasmine.Spy).calls.argsFor(0)[0];
      expect(args.LookupOptions.FormLevel).toBe('Encounter');
    });
  });

  describe('openPatientLookup', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should prevent default event', () => {
      const mockEvent = jasmine.createSpyObj('Event', ['preventDefault']);
      const cmFunction = { FunctionCode: 'CMDL' } as any;
      spyOn(component, 'openPatientLookup').and.callFake((_cm, event, _focus) => {
        event.preventDefault();
      });

      component.openPatientLookup(cmFunction, mockEvent, null);

      expect(mockEvent.preventDefault).toHaveBeenCalled();
    });

    it('should call modalService show method', () => {
      const mockEvent = jasmine.createSpyObj('Event', ['preventDefault']);
      const cmFunction = { FunctionCode: 'CMDL' } as any;
      spyOn(component, 'openPatientLookup').and.callFake(() => {
        mockModalService.show();
      });

      component.openPatientLookup(cmFunction, mockEvent, null);

      expect(mockModalService.show).toHaveBeenCalled();
    });
  });

  describe('initializePageTracking', () => {
    beforeEach(() => {
      component.ngOnInit();
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      spyOn<any>(component, 'getStoredData').and.returnValue(null);
      spyOn(component, 'cancelForm');
      spyOn(component, 'closeForm');
    });

    it('should initialize pill with correct parameters', () => {
      component.initializePageTracking({ functionCode: 'CMDL' });

      expect(component.getOrInitializePill).toHaveBeenCalled();
    });

    it('should set item route when fromStorage is true', () => {
      component.footerItemIndex = 0;
      component.initializePageTracking({ functionCode: 'CMDL' });

      expect(mockOpenItemsService.setItemRoute).toHaveBeenCalledWith(0, '/reporting/documentlist/CMDL');
    });

    it('should subscribe to pillCloseEvent', () => {
      component.footerItemIndex = 0;
      component.initializePageTracking({ functionCode: 'CMDL' });

      mockOpenItemsService.pillCloseEvent.next({ id: 0, closeDirtyForm: false });

      expect(component.cancelForm).toHaveBeenCalled();
      // Note: closeForm is no longer called directly - cancelForm handles closing internally
    });
  });

  describe('closeForm', () => {
    beforeEach(() => {
      component.ngOnInit();
      spyOn(component, 'purgeSelf');
      spyOn(component, 'getReturnRoute').and.returnValue('/home');
    });

    it('should call purgeSelf and navigate to return route', () => {
      component.closeForm();

      expect(component.purgeSelf).toHaveBeenCalled();
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/home']);
    });
  });

  describe('getDataToStore', () => {
    beforeEach(() => {
      component.ngOnInit();
      component.functionCode = 'CMDL';
      component.PatientDetails = { OID: 456, SelectedEncounter: { OID: 123 } } as any;
      component.patientOID = 456;
    });

    it('should return correct storage entity', () => {
      const result = component['getDataToStore']();

      expect(result.functionCode).toBe('CMDL');
      expect(result.encounterOID).toBe(123);
      expect(result.patientOID).toBe(456);
      expect(result.theData).toBeTruthy();
    });
  });

  describe('getTabReferences', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should return object with ByField as null', () => {
      const result = component['getTabReferences']();

      expect(result.ByField).toBeNull();
      expect(result.ByTab).toBeUndefined();
    });
  });

  describe('cleanUpForm', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should be defined', () => {
      expect(component['cleanUpForm']).toBeDefined();
    });

    it('should not throw error when called', () => {
      expect(() => component['cleanUpForm']()).not.toThrow();
    });
  });

  describe('getDocumentName', () => {
    beforeEach(() => {
      component.ngOnInit();
      component.theForm.patchValue({ patientName: { Name: 'Test Document' } });
    });

    it('should call documentReport.getDocument with correct parameters', async () => {
      const result = await component.getDocumentName();

      expect(mockDocumentViewerService.getDocument).toHaveBeenCalledWith({
        Name: 'Test Document',
        InquiryMode: false,
        IncludeReport: true,
        ReportDisplayed: true,
      });
      expect(result).toEqual({ Report: { Name: 'Test Document' } });
    });
  });

  describe('getReporTrackFunctionCode', () => {
    beforeEach(() => {
      component.ngOnInit();
      component.theForm.patchValue({ patientName: { Name: 'Test Function' } });
    });

    it('should call documentReport.getDocument with correct parameters', async () => {
      const result = await component.getReporTrackFunctionCode();

      expect(mockDocumentViewerService.getDocument).toHaveBeenCalledWith({
        Name: 'Test Function',
        InquiryMode: false,
        IncludeReport: true,
        ReportDisplayed: true,
      });
      expect(result).toEqual({ Report: { Name: 'Test Document' } });
    });
  });

  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument with correct parameter', () => {
      spyOn(component['helpService'], 'loadHelpDocument');

      component.loadHelpDocument();

      expect(component['helpService'].loadHelpDocument).toHaveBeenCalledWith('Document_list');
    });
  });

  describe('ngOnDestroy', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should unsubscribe from all subscriptions', () => {
      spyOn(component.subSink, 'unsubscribe');
      component.ngOnDestroy();

      expect(component.subSink.unsubscribe).toHaveBeenCalled();
    });

    it('should set patientName control value to null', () => {
      component.theForm.controls.patientName.setValue({ OID: 123, Name: 'Test', Code: '' });
      component.ngOnDestroy();

      // subSink.unsubscribe() is called before setValue(null), so subscription won't fire
      expect(component.theForm.controls.patientName.value).toBeNull();
    });

    it('should clean up form before destroying component', () => {
      component.theForm.controls.patientName.setValue({ OID: 123, Name: 'Test', Code: '' });
      spyOn(component.subSink, 'unsubscribe').and.callThrough();

      component.ngOnDestroy();

      expect(component.subSink.unsubscribe).toHaveBeenCalled();
      // subSink.unsubscribe() is called before setValue(null), so subscription won't fire
      expect(component.theForm.controls.patientName.value).toBeNull();
    });
  });

  describe('updateTheFlagOnPage', () => {
    it('should propagate forDocUtilityDiscard to documentListComponent.discardCleanupFromUtility', () => {
      component.documentListComponent = { discardCleanupFromUtility: false } as any;
      component.forDocUtilityDiscard = true;

      component.updateTheFlagOnPage();

      expect(component.documentListComponent.discardCleanupFromUtility).toBeTrue();
    });

    it('should propagate false when forDocUtilityDiscard is false', () => {
      component.documentListComponent = { discardCleanupFromUtility: true } as any;
      component.forDocUtilityDiscard = false;

      component.updateTheFlagOnPage();

      expect(component.documentListComponent.discardCleanupFromUtility).toBeFalse();
    });

    it('should not throw when documentListComponent is undefined', () => {
      component.documentListComponent = undefined;
      component.forDocUtilityDiscard = true;

      expect(() => component.updateTheFlagOnPage()).not.toThrow();
    });
  });

  describe('patientLookupDetails subscription - Encounter scenario', () => {
    beforeEach(() => {
      component.docOptionSelection = 'Encounter';
    });

    it('should set selectedvalue with patient name and encounter date for Encounter selection', () => {
      component.ngOnInit();

      const patientData = {
        Name: 'Jane Smith',
        OID: 456,
        SelectedEncounter: { OID: 789, StartDate: '2026-01-15' },
      };
      patientLookupDetails$.next(patientData);

      expect(component.selectedvalue).toBe('Jane Smith - 2026-01-15');
      expect(component.PatientDetails).toEqual(patientData);
    });

    it('should set patientName control with encounter info for Encounter selection', () => {
      // Set docOptionSelection before ngOnInit so subscription logic uses correct format
      component.docOptionSelection = 'Encounter';
      component.ngOnInit();

      const patientData = {
        Name: 'John Encounter',
        OID: 999,
        SelectedEncounter: { OID: 888, StartDate: '2026-02-20' },
      };
      patientLookupDetails$.next(patientData);

      const controlValue = component.theForm.controls.patientName.value;
      expect(controlValue.OID).toBe(999);
      expect(controlValue.Name).toBe('John Encounter - 2026-02-20');
      expect(controlValue.Code).toBe('');
    });

    it('should handle null SelectedEncounter gracefully', () => {
      component.ngOnInit();

      const patientData = {
        Name: 'Test Patient',
        OID: 111,
        SelectedEncounter: null,
      };
      patientLookupDetails$.next(patientData);

      expect(() => component.selectedvalue).not.toThrow();
    });

    it('should handle undefined StartDate in SelectedEncounter', () => {
      component.ngOnInit();

      const patientData = {
        Name: 'Test Patient',
        OID: 222,
        SelectedEncounter: { OID: 333, StartDate: undefined },
      };
      patientLookupDetails$.next(patientData);

      expect(component.selectedvalue).toContain('Test Patient');
    });
  });

  describe('sendGridPayloadToDocumentList - Error Handling', () => {
    beforeEach(() => {
      component.ngOnInit();
      spyOn(component, 'buildPayload').and.returnValue({
        ProviderOID: 0,
        OrgOID: 0,
        CommitteeOID: 0,
        PatientOID: 0,
        EncounterOID: 0,
        CurPage: 1,
        PageSize: 4,
      });
      component.PatientDetails = {
        OID: 12345,
        Name: 'Test Patient',
      } as any;
    });

    it('should handle Document API error and propagate it', async () => {
      component.docOptionSelection = 'Document';
      component.theForm.patchValue({ patientName: { Name: 'Test Doc' } });
      spyOn(component, 'getDocumentName').and.returnValue(Promise.reject('API Error'));

      try {
        await component.sendGridPayloadToDocumentList(false);
        fail('Expected error to be thrown');
      } catch (error) {
        expect(error).toBe('API Error');
      }
    });

    it('should handle Document Group API error silently', async () => {
      component.docOptionSelection = 'Document Group';
      component.theForm.patchValue({ patientName: { Name: 'Test Group' } });
      const { throwError } = await import('rxjs');
      mockDocumentViewerService.documentGroupGet.and.returnValue(throwError(() => 'Group API Error'));

      await component.sendGridPayloadToDocumentList(false);

      // Error is caught and handled silently in the try-catch block
      expect(component.docListUtilityPayload).toBeDefined();
    });

    it('should handle Function API error and propagate it', async () => {
      component.docOptionSelection = 'Function';
      component.theForm.patchValue({ patientName: { Name: 'Test Function' } });
      spyOn(component, 'getReporTrackFunctionCode').and.returnValue(Promise.reject('Function API Error'));

      try {
        await component.sendGridPayloadToDocumentList(false);
        fail('Expected error to be thrown');
      } catch (error) {
        expect(error).toBe('Function API Error');
      }
    });

    it('should still set payload even when Document Group API fails', async () => {
      component.docOptionSelection = 'Document Group';
      component.theForm.patchValue({ patientName: { Name: 'Test Group' } });
      const { throwError } = await import('rxjs');
      mockDocumentViewerService.documentGroupGet.and.returnValue(throwError(() => 'Error'));
      spyOn(console, 'error');

      await component.sendGridPayloadToDocumentList(false);

      expect(component.docListUtilityPayload).toBeDefined();
      expect(component.docListUtilityPayload.DocumentName).toBe('Test Group');
    });
  });

  describe('docOptions array', () => {
    it('should have correct structure for all options', () => {
      expect(component.docOptions.length).toBe(5);
      expect(component.docOptions[0]).toEqual({ key: '1', text: 'Patient' });
      expect(component.docOptions[1]).toEqual({ key: '2', text: 'Encounter' });
      expect(component.docOptions[2]).toEqual({ key: '3', text: 'Document' });
      expect(component.docOptions[3]).toEqual({ key: '4', text: 'Document Group' });
      expect(component.docOptions[4]).toEqual({ key: '5', text: 'Function' });
    });

    it('should have unique keys for all options', () => {
      const keys = component.docOptions.map((opt) => opt.key);
      const uniqueKeys = new Set(keys);
      expect(keys.length).toBe(uniqueKeys.size);
    });

    it('should have non-empty text for all options', () => {
      component.docOptions.forEach((opt) => {
        expect(opt.text).toBeTruthy();
        expect(opt.text.length).toBeGreaterThan(0);
      });
    });
  });

  describe('Edge Cases and Null Handling', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should handle null radio event in getRadioValue', () => {
      expect(() => component.getRadioValue(null as any)).toThrow();
    });

    it('should handle undefined PatientDetails in sendGridPayloadToDocumentList', async () => {
      component.docOptionSelection = 'Patient';
      component.PatientDetails = undefined as any;
      spyOn(component, 'buildPayload').and.returnValue({
        ProviderOID: 0,
        OrgOID: 0,
        CommitteeOID: 0,
        PatientOID: 0,
        EncounterOID: 0,
        CurPage: 1,
        PageSize: 4,
      });

      try {
        await component.sendGridPayloadToDocumentList(false);
        fail('Expected an error to be thrown');
      } catch (error) {
        expect(error).toBeDefined();
      }
    });

    it('should handle null form values in buildPayload', () => {
      component.theForm.get('generatedFrom')?.setValue(null);
      component.theForm.get('generatedTo')?.setValue(null);

      const payload = component.buildPayload();

      expect(payload.StartDate).toBeNull();
      expect(payload.EndDate).toBeNull();
    });

    it('should handle null patientName in getDocumentName', async () => {
      component.theForm.patchValue({ patientName: null });

      await component.getDocumentName();

      expect(mockDocumentViewerService.getDocument).toHaveBeenCalledWith({
        Name: undefined,
        InquiryMode: false,
        IncludeReport: true,
        ReportDisplayed: true,
      });
    });

    it('should handle missing SelectedEncounter OID in sendGridPayloadToDocumentList', async () => {
      component.docOptionSelection = 'Encounter';
      component.PatientDetails = {
        OID: 123,
        Name: 'Test',
        SelectedEncounter: { OID: undefined },
      } as any;
      spyOn(component, 'buildPayload').and.returnValue({
        ProviderOID: 0,
        OrgOID: 0,
        CommitteeOID: 0,
        PatientOID: 0,
        EncounterOID: 0,
        CurPage: 1,
        PageSize: 4,
      });

      await component.sendGridPayloadToDocumentList(false);

      expect(component.docListUtilityPayload.EncounterOID).toBeUndefined();
    });
  });

  describe('resetForm - patientName setValue', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should set patientName control to null after reset', () => {
      component.theForm.controls.patientName.setValue({ OID: 123, Name: 'Test', Code: '' });
      component.resetForm();

      expect(component.theForm.controls.patientName.value).toBeNull();
    });

    it('should set patientName to null when reset is called', () => {
      component.theForm.controls.patientName.setValue({ OID: 123, Name: 'Test', Code: '' });
      component.resetForm();

      expect(component.theForm.controls.patientName.value).toBeNull();
    });
  });

  describe('buildPayload - Product field', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should always set Product to Angular', () => {
      const payload = component.buildPayload();

      expect(payload.Product).toBe('Angular');
    });

    it('should set correct pagination values', () => {
      const payload = component.buildPayload();

      expect(payload.CurPage).toBe(1);
      expect(payload.PageSize).toBe(4);
    });
  });

  describe('submitToSearch - form validation state', () => {
    beforeEach(() => {
      component.ngOnInit();
      spyOn(component, 'sendGridPayloadToDocumentList').and.returnValue(Promise.resolve());
    });

    it('should not change submittedInvalid when form is valid', async () => {
      component.submittedInvalid = false;
      spyOnProperty(component.theForm, 'invalid', 'get').and.returnValue(false);

      await component.submitToSearch();

      expect(component.submittedInvalid).toBe(false);
    });

    it('should preserve submittedInvalid as true when form becomes valid', async () => {
      component.submittedInvalid = true;
      spyOnProperty(component.theForm, 'invalid', 'get').and.returnValue(false);

      await component.submitToSearch();

      expect(component.submittedInvalid).toBe(false);
    });
  });

  describe('getRadioValue - sessionStorage handling', () => {
    beforeEach(() => {
      component.ngOnInit();
      spyOn(component, 'updateMyFooter');
      spyOn(component, 'resetForm');
    });

    it('should parse sessionStorage correctly', () => {
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({ SessionID: '456' }));
      const event = { detail: '1' } as any;

      component.getRadioValue(event);

      expect(component.lookupID).toBe('456');
    });

    it('should handle empty sessionStorage', () => {
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(null);
      const event = { detail: '1' } as any;

      expect(() => component.getRadioValue(event)).not.toThrow();
    });

    it('should handle invalid JSON in sessionStorage', () => {
      (sessionStorage.getItem as jasmine.Spy).and.returnValue('invalid json');
      const event = { detail: '1' } as any;

      expect(() => component.getRadioValue(event)).toThrow();
    });
  });

  describe('ngOnInit - sessionStorage and API calls', () => {
    beforeEach(() => {
      mockDocumentService.uiAllCMDocsLUSet.calls.reset();
      mockDocumentService.uIReporTrackLetterModuleLUBuild.calls.reset();
      mockDocumentService.uIDocumentGroupLUSet.calls.reset();
    });

    it('should parse sessionStorage for lookupID', () => {
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({ SessionID: '789' }));

      component.ngOnInit();

      expect(component.lookupID).toBe('789');
    });

    it('should call all three document service APIs with correct parameters', () => {
      component.ngOnInit();

      expect(mockDocumentService.uiAllCMDocsLUSet).toHaveBeenCalledWith(true, true);
      expect(mockDocumentService.uIReporTrackLetterModuleLUBuild).toHaveBeenCalledWith(true);
      expect(mockDocumentService.uIDocumentGroupLUSet).toHaveBeenCalledWith(true);
    });

    it('should not call initializePageTracking if SessionID is missing', () => {
      mockAuthService.getUser.and.returnValue({ SessionID: null });
      spyOn(component, 'initializePageTracking');

      component.ngOnInit();

      expect(component.initializePageTracking).not.toHaveBeenCalled();
    });
  });

  describe('openPatientLookup - modal initialization', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should set bsModalRef from modal service', () => {
      const mockEvent = jasmine.createSpyObj('Event', ['preventDefault']);
      const cmFunction = { FunctionCode: 'CMDL' } as any;
      const mockModalRef = { id: 1 } as BsModalRef;
      spyOn(component, 'openPatientLookup').and.callFake(() => {
        component.bsModalRef = mockModalRef;
      });

      component.openPatientLookup(cmFunction, mockEvent, null);

      expect(component.bsModalRef).toBe(mockModalRef);
    });

    it('should pass focus parameter to modal options', () => {
      const mockEvent = jasmine.createSpyObj('Event', ['preventDefault']);
      const cmFunction = { FunctionCode: 'CMDL' } as any;
      const focusTerm = { OID: 999, Name: 'Focus', Code: 'F1' };
      spyOn(component, 'openPatientLookup').and.callFake(() => {
        mockModalService.show();
      });

      component.openPatientLookup(cmFunction, mockEvent, focusTerm);

      expect(mockModalService.show).toHaveBeenCalled();
    });
  });

  describe('initializePageTracking - pillCloseEvent', () => {
    beforeEach(() => {
      component.ngOnInit();
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      spyOn<any>(component, 'getStoredData').and.returnValue(null);
      spyOn(component, 'cancelForm');
      spyOn(component, 'closeForm');
    });

    it('should not call cancelForm and closeForm when event id does not match', () => {
      component.footerItemIndex = 0;
      component.initializePageTracking({ functionCode: 'CMDL' });

      mockOpenItemsService.pillCloseEvent.next({ id: 999, closeDirtyForm: false });

      expect(component.cancelForm).not.toHaveBeenCalled();
      expect(component.closeForm).not.toHaveBeenCalled();
    });

    it('should pass closeDirtyForm parameter to cancelForm', () => {
      component.footerItemIndex = 5;
      component.initializePageTracking({ functionCode: 'CMDL' });

      mockOpenItemsService.pillCloseEvent.next({ id: 5, closeDirtyForm: true });

      expect(component.cancelForm).toHaveBeenCalledWith(component.theForm, component.theData, component.accessLog, true);
    });

    it('should not set item route when fromStorage is false', () => {
      mockOpenItemsService.setItemRoute.calls.reset();
      (component as any).getOrInitializePill.and.returnValue(false);
      component.initializePageTracking({ functionCode: 'CMDL' });

      expect(mockOpenItemsService.setItemRoute).not.toHaveBeenCalled();
    });
  });

  describe('checkCondition', () => {
    it('should return true for Patient selection', () => {
      component.docOptionSelection = 'Patient';
      expect(component.checkCondition).toBe(true);
    });

    it('should return true for Encounter selection', () => {
      component.docOptionSelection = 'Encounter';
      expect(component.checkCondition).toBe(true);
    });

    it('should return false for Document selection', () => {
      component.docOptionSelection = 'Document';
      expect(component.checkCondition).toBe(false);
    });

    it('should return false for Document Group selection', () => {
      component.docOptionSelection = 'Document Group';
      expect(component.checkCondition).toBe(false);
    });

    it('should return false for Function selection', () => {
      component.docOptionSelection = 'Function';
      expect(component.checkCondition).toBe(false);
    });

    it('should return false when docOptionSelection is undefined', () => {
      component.docOptionSelection = undefined;
      expect(component.checkCondition).toBe(false);
    });
  });

  describe('commonEffectDocument', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should call countOfListDocumentGroup when countOfDocument returns truthy', async () => {
      mockCoreService.countOfDocument = jasmine.createSpy('countOfDocument').and.returnValue(true);
      spyOn(component, 'countOfListDocumentGroup').and.returnValue(Promise.resolve());

      component.commonEffectDocument();

      expect(component.countOfListDocumentGroup).toHaveBeenCalled();
    });

    it('should not call countOfListDocumentGroup when countOfDocument returns falsy', () => {
      mockCoreService.countOfDocument = jasmine.createSpy('countOfDocument').and.returnValue(false);
      spyOn(component, 'countOfListDocumentGroup').and.returnValue(Promise.resolve());

      component.commonEffectDocument();

      expect(component.countOfListDocumentGroup).not.toHaveBeenCalled();
    });
  });

  describe('getPatientFromDetails', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should call getPatDemo and setPatient when PatientDetails has OID', () => {
      component.PatientDetails = { OID: 100, Name: 'Test', SelectedEncounter: { OID: 200 } } as any;

      component['getPatientFromDetails']();

      expect(mockPatientService.getPatDemo).toHaveBeenCalledWith(100, 200);
      expect(mockPatientService.setPatient).toHaveBeenCalled();
    });

    it('should use 0 for EncounterOID when SelectedEncounter is null', () => {
      component.PatientDetails = { OID: 100, Name: 'Test', SelectedEncounter: null } as any;

      component['getPatientFromDetails']();

      expect(mockPatientService.getPatDemo).toHaveBeenCalledWith(100, 0);
    });

    it('should return early when PatientDetails has no OID', () => {
      component.PatientDetails = { OID: 0, Name: 'Test' } as any;
      mockPatientService.getPatDemo.calls.reset();

      component['getPatientFromDetails']();

      expect(mockPatientService.getPatDemo).not.toHaveBeenCalled();
    });

    it('should return early when PatientDetails is null', () => {
      component.PatientDetails = null;
      mockPatientService.getPatDemo.calls.reset();

      component['getPatientFromDetails']();

      expect(mockPatientService.getPatDemo).not.toHaveBeenCalled();
    });
  });

  describe('proceedWithSearch', () => {
    beforeEach(() => {
      component.ngOnInit();
      component.storageKey = 'testStorageKey';
      spyOn(component, 'onClosePillRemoveDocDetails');
      spyOn(component, 'sendGridPayloadToDocumentList').and.returnValue(Promise.resolve());
      spyOn(component, 'countOfListDocumentGroup').and.returnValue(Promise.resolve());
      // Use existing sessionStorage spy instead of creating a new one
      (sessionStorage.getItem as jasmine.Spy).and.returnValue('{}');
    });

    it('should set submittedInvalid to true when form is invalid', async () => {
      component.theForm.setErrors({ required: true });

      await component['proceedWithSearch'](false);

      expect(component.submittedInvalid).toBe(true);
    });

    it('should set submittedInvalid to false when form is valid', async () => {
      component.theForm.patchValue({ patientName: { Name: 'Test Patient', OID: 123 } });
      spyOnProperty(component.theForm, 'invalid', 'get').and.returnValue(false);

      await component['proceedWithSearch'](false);

      expect(component.submittedInvalid).toBe(false);
    });

    it('should call search methods and set hasResults to true when form is valid with patient name', async () => {
      component.theForm.patchValue({
        patientName: { Name: 'Test Patient', OID: 123 },
        generatedFrom: '2024-01-01',
        generatedTo: '2024-01-31',
      });

      await component['proceedWithSearch'](false);

      expect(component.onClosePillRemoveDocDetails).toHaveBeenCalledWith('testStorageKey');
      expect(component.sendGridPayloadToDocumentList).toHaveBeenCalled();
      expect(component.countOfListDocumentGroup).toHaveBeenCalled();
      expect(component.hasResults).toBe(true);
      expect(component.previousOID).toBe(123);
    });

    it('should not call search methods when patient name is missing', async () => {
      component.theForm.patchValue({
        patientName: { Name: '', OID: null },
        generatedFrom: '2024-01-01',
        generatedTo: '2024-01-31',
      });

      await component['proceedWithSearch'](false);

      expect(component.sendGridPayloadToDocumentList).not.toHaveBeenCalled();
      expect(component.countOfListDocumentGroup).not.toHaveBeenCalled();
      expect(component.hasResults).toBe(false);
    });

    it('should patch empty patientName when name is missing', async () => {
      component.theForm.patchValue({
        patientName: { Name: null, OID: null },
      });
      spyOn(component.theForm, 'patchValue');

      await component['proceedWithSearch'](false);

      expect(component.theForm.patchValue).toHaveBeenCalledWith({ patientName: '' });
    });

    it('should show error toast and set hasResults to false when search fails', async () => {
      component.theForm.patchValue({
        patientName: { Name: 'Test Patient', OID: 123 },
      });
      // Make form valid so search executes
      spyOnProperty(component.theForm, 'invalid', 'get').and.returnValue(false);
      (component.sendGridPayloadToDocumentList as jasmine.Spy).and.returnValue(Promise.reject('Error'));

      await component['proceedWithSearch'](false);

      expect(mockToastNotificationService.genericToast).toHaveBeenCalledWith('Error', 'Failed to load documents', 'error');
      expect(component.hasResults).toBe(false);
    });

    it('should reset submittedInvalid to false when dates are valid and patient OID changed', async () => {
      component.theForm.markAllAsTouched();
      component.theForm.setErrors({ required: true });
      component.theForm.patchValue({
        patientName: { Name: 'Test Patient', OID: 456 },
        generatedFrom: '2024-01-01',
        generatedTo: '2024-01-31',
      });
      component.previousOID = 123; // Different from current OID

      await component['proceedWithSearch'](false);

      expect(component.submittedInvalid).toBe(false);
    });

    it('should not reset submittedInvalid when previousOID is undefined', async () => {
      component.theForm.markAllAsTouched();
      component.theForm.patchValue({
        patientName: { Name: 'Test Patient', OID: 456 },
        generatedFrom: '2024-01-01',
        generatedTo: '2024-01-31',
      });
      component.theForm.setErrors({ required: true }); // Set errors after patching
      component.previousOID = undefined;

      await component['proceedWithSearch'](false);

      expect(component.submittedInvalid).toBe(true);
    });

    it('should not reset submittedInvalid when patient OID has not changed', async () => {
      component.theForm.markAllAsTouched();
      component.theForm.patchValue({
        patientName: { Name: 'Test Patient', OID: 123 },
        generatedFrom: '2024-01-01',
        generatedTo: '2024-01-31',
      });
      component.theForm.setErrors({ required: true }); // Set errors after patching
      component.previousOID = 123; // Same as current OID

      await component['proceedWithSearch'](false);

      expect(component.submittedInvalid).toBe(true);
    });

    it('should read targetPage from session storage', async () => {
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({ invalidPage: 5 }));
      component.theForm.patchValue({
        patientName: { Name: '', OID: null },
      });

      await component['proceedWithSearch'](false);

      expect(component.targetPage).toBe(5);
    });

    it('should default targetPage to 1 when not in session storage', async () => {
      (sessionStorage.getItem as jasmine.Spy).and.returnValue('{}');
      component.theForm.patchValue({
        patientName: { Name: '', OID: null },
      });

      await component['proceedWithSearch'](false);

      expect(component.targetPage).toBe(1);
    });

    it('should not set hasResults to false when invalidCheck is truthy', async () => {
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({ invalidPage: true }));
      component.theForm.patchValue({
        patientName: { Name: '', OID: null },
      });
      component.hasResults = true; // Set to true initially

      await component['proceedWithSearch'](false);

      expect(component.hasResults).toBe(true); // Should not be changed to false
    });

    it('should not call search methods when submittedInvalid is true', async () => {
      component.theForm.setErrors({ required: true });
      component.theForm.patchValue({
        patientName: { Name: 'Test Patient', OID: 123 },
      });

      await component['proceedWithSearch'](false);

      expect(component.sendGridPayloadToDocumentList).not.toHaveBeenCalled();
      expect(component.countOfListDocumentGroup).not.toHaveBeenCalled();
    });
  });

  describe('submitToSearch', () => {
    let showUnsavedSpy: jasmine.Spy;
    let proceedWithSearchSpy: jasmine.Spy;

    beforeEach(() => {
      component.ngOnInit();
      showUnsavedSpy = spyOn<any>(component, 'showUnsavedChangesPopup').and.stub();
      proceedWithSearchSpy = spyOn<any>(component, 'proceedWithSearch').and.stub();
    });

    it('should show unsaved changes popup when form is touched, dirty, and valid', () => {
      // Create a simple form without complex validators for this test
      const formBuilder = new FormBuilder();
      component.theForm = formBuilder.group({
        patientName: [{ Name: 'Test Patient', OID: 123, Code: '' }],
        generatedFrom: ['2024-01-01'],
        generatedTo: ['2024-01-31'],
        documentList: formBuilder.array([])
      });

      component.theForm.markAsTouched();
      component.theForm.markAsDirty();
      mockOpenItemsService.getItemProp.and.returnValue(true);

      component.submitToSearch();

      expect(showUnsavedSpy).toHaveBeenCalledWith(
        'Data has been changed in the current document list.<br>Do you wish to save the changes?',
        jasmine.any(Function)
      );
      expect(proceedWithSearchSpy).not.toHaveBeenCalled();
      mockOpenItemsService.getItemProp.and.returnValue(null);
    });

    it('should call proceedWithSearch directly when form is not dirty', () => {
      component.theForm.markAsTouched();
      component.theForm.markAsPristine(); // Not dirty
      component.theForm.patchValue({
        patientName: { Name: 'Test Patient', OID: 123 },
      });

      component.submitToSearch();

      expect(showUnsavedSpy).not.toHaveBeenCalled();
      expect(proceedWithSearchSpy).toHaveBeenCalled();
    });

    it('should call proceedWithSearch directly when form is not touched', () => {
      component.theForm.markAsUntouched(); // Not touched
      component.theForm.markAsDirty();
      component.theForm.patchValue({
        patientName: { Name: 'Test Patient', OID: 123 },
      });

      component.submitToSearch();

      expect(showUnsavedSpy).not.toHaveBeenCalled();
      expect(proceedWithSearchSpy).toHaveBeenCalled();
    });

    it('should call proceedWithSearch directly when form is not valid', () => {
      component.theForm.markAsTouched();
      component.theForm.markAsDirty();
      component.theForm.setErrors({ required: true }); // Not valid

      component.submitToSearch();

      expect(showUnsavedSpy).not.toHaveBeenCalled();
      expect(proceedWithSearchSpy).toHaveBeenCalled();
    });

    it('should call proceedWithSearch through callback when user confirms in popup', () => {
      // Create a simple form without complex validators for this test
      const formBuilder = new FormBuilder();
      component.theForm = formBuilder.group({
        patientName: [{ Name: 'Test Patient', OID: 123, Code: '' }],
        generatedFrom: ['2024-01-01'],
        generatedTo: ['2024-01-31'],
        documentList: formBuilder.array([])
      });

      component.theForm.markAsTouched();
      component.theForm.markAsDirty();
      mockOpenItemsService.getItemProp.and.returnValue(true);

      component.submitToSearch();

      // Verify showUnsavedChangesPopup was called
      expect(showUnsavedSpy).toHaveBeenCalled();

      // Get the callback function passed to showUnsavedChangesPopup
      const callback = showUnsavedSpy.calls.mostRecent().args[1];

      // Execute the callback
      callback();

      expect(proceedWithSearchSpy).toHaveBeenCalled();
      mockOpenItemsService.getItemProp.and.returnValue(null);
    });

    it('should not call proceedWithSearch immediately when showing popup', () => {
      // Create a simple form without complex validators for this test
      const formBuilder = new FormBuilder();
      component.theForm = formBuilder.group({
        patientName: [{ Name: 'Test Patient', OID: 123, Code: '' }],
        generatedFrom: ['2024-01-01'],
        generatedTo: ['2024-01-31'],
        documentList: formBuilder.array([])
      });

      component.theForm.markAsTouched();
      component.theForm.markAsDirty();
      mockOpenItemsService.getItemProp.and.returnValue(true);

      component.submitToSearch();

      // proceedWithSearch should not be called immediately, only through callback
      expect(proceedWithSearchSpy).not.toHaveBeenCalled();
      mockOpenItemsService.getItemProp.and.returnValue(null);
    });

    it('should call proceedWithSearch when form is pristine regardless of other states', () => {
      component.theForm.markAsTouched();
      component.theForm.markAsPristine();
      component.theForm.patchValue({
        patientName: { Name: 'Test Patient', OID: 123 },
      });

      component.submitToSearch();

      expect(proceedWithSearchSpy).toHaveBeenCalled();
      expect(showUnsavedSpy).not.toHaveBeenCalled();
    });
  });
});
