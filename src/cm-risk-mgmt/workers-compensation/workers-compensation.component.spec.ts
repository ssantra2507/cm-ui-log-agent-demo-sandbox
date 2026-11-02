import { NO_ERRORS_SCHEMA, ChangeDetectorRef, EventEmitter, ElementRef, signal } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ReactiveFormsModule, UntypedFormArray } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { TabsetComponent } from 'ngx-bootstrap/tabs';
import { ToastrService } from 'ngx-toastr';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { UserFieldsComponent } from 'src/cm-core/tabcomponents/user-fields/user-fields.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { ClaimsMgmtService } from 'src/cm-services/claims-mgmt/claims-mgmt.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { DocumentViewerService, CoreService as ApiCoreService } from 'projects/cm-midas-api';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  DictionaryService,
  LockingService,
  OpenitemsService,
  PatientService,
  WorkersCompensationService,
} from 'src/cm-services/public-api';
import { WorkersCompensationComponent } from './workers-compensation.component';

describe('WorkersCompensationComponent', () => {
  let component: WorkersCompensationComponent;
  let fixture: ComponentFixture<WorkersCompensationComponent>;
  let patientService: jasmine.SpyObj<PatientService>;
  let wcService: jasmine.SpyObj<WorkersCompensationService>;
  let router: jasmine.SpyObj<Router>;
  let toastr: jasmine.SpyObj<ToastrService>;
  let coreService: jasmine.SpyObj<CoreService>;
  let rulesService: jasmine.SpyObj<RulesService>;
  let authenticationService: jasmine.SpyObj<AuthenticationService>;
  let openItemsService: jasmine.SpyObj<OpenitemsService>;
  let helpService: jasmine.SpyObj<HelpService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let documentService: jasmine.SpyObj<DocumentService>;
  let uiControlComponentService: jasmine.SpyObj<UIControlComponentService>;
  let loaderService: jasmine.SpyObj<LoaderService>;
  let modalServiceMock: jasmine.SpyObj<BsModalService>;
  let spinner: jasmine.SpyObj<NgxSpinnerService>;
  let accessLogService: jasmine.SpyObj<AccessLogService>;
  let lockingService: jasmine.SpyObj<LockingService>;
  let sidebarCommentsService: jasmine.SpyObj<SidebarCommentsService>;
  let claimsService: jasmine.SpyObj<ClaimsMgmtService>;

  let mockParamMap: { get: (key: string) => string | null };

  const mockWorkersComp = {
    OID: 0,
    LockID: 0,
    Employee: { OID: 0, Code: '', Name: '' },
    OSHAReport: false,
    InjuryType: { OID: 0, Code: '', Name: '' },
    Illness: { OID: 0, Code: '', Name: '' },
    Expenses: [],
    OffWork: [],
    Restriction: [],
    Files: [],
  };

  beforeEach(fakeAsync(() => {
    mockParamMap = {
      get: (key: string) => {
        const params = { FunctionCode: 'WKCPE', EmployeeOID: '0' };
        return params[key] || null;
      },
    };

    authenticationService = jasmine.createSpyObj(
      'AuthenticationService',
      ['isUserLoggedIn', 'getUser', 'hasFunctionOrWorklistFunctionSecurity'],
      {
        cmFunctions: { getEditFromView: jasmine.createSpy('getEditFromView').and.returnValue('WKCPE') },
        loggedIn: true,
        loggingOut: false,
      }
    );
    authenticationService.isUserLoggedIn.and.returnValue(false);
    authenticationService.getUser.and.returnValue({ AuthFunctionsObj: {}, WorklistFunctionsObj: {} } as any);
    authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

    patientService = jasmine.createSpyObj(
      'PatientService',
      ['clearPatient', 'clearNonPatient', 'setEmployee', 'clearEmployee', 'getEmployeeDetail'],
      { expanded: false }
    );

    wcService = jasmine.createSpyObj('WorkersCompensationService', [
      'getWorkersCompensation',
      'saveWorkersCompensation',
      'getIncidentNumber',
      'isIncidentNumberUnique',
      'deleteEpisode',
      'getEmployee',
    ]);
    wcService.getEmployee.and.returnValue(of(null));
    wcService.getWorkersCompensation.and.returnValue(of({ Data: { ...mockWorkersComp }, ExtScreenData: null }));
    wcService.saveWorkersCompensation.and.returnValue(of(1));
    wcService.getIncidentNumber.and.returnValue(of('WC-001'));
    wcService.isIncidentNumberUnique.and.returnValue(of(true));
    wcService.deleteEpisode.and.returnValue(of(''));

    router = jasmine.createSpyObj('Router', ['navigate', 'navigateByUrl', 'parseUrl', 'serializeUrl'], {
      events: new Subject(),
      routeReuseStrategy: { shouldReuseRoute: () => true },
      url: '',
    });

    toastr = jasmine.createSpyObj('ToastrService', ['success', 'error', 'warning']);

    coreService = jasmine.createSpyObj(
      'CoreService',
      ['cleanupSecureCommentsFrom', 'getSiteParameter', 'getSecureComment', 'extendedScreenAppVarsGet', 'getFunctionDefn'],
      { countOfDocument: signal(false), listOfDocument: signal(null) }
    );
    coreService.getSiteParameter.and.returnValue(of(['N'] as any));
    coreService.getSecureComment.and.returnValue(of({ Secured: false }));
    coreService.extendedScreenAppVarsGet.and.returnValue(of(null));
    coreService.getFunctionDefn.and.returnValue(of(null));

    rulesService = jasmine.createSpyObj('RulesService', [
      'setValidationDisplayStatus',
      'setclikedsaveformStatus',
      'getInterQualValue',
    ]);
    rulesService.getInterQualValue.and.returnValue(new Subject());

    openItemsService = jasmine.createSpyObj(
      'OpenitemsService',
      [
        'getOpenItems',
        'setItemIsDirty',
        'handleDirtyStatus',
        'getStoredData',
        'saveDataToSessionStorage',
        'setItemDescription',
        'removeItem',
        'getItem',
        'getItemIndexByProp',
        'getItemList',
        'getItemProp',
        'getPreviousAvailablePill',
        'getTraversalIndex',
        'registerItem',
        'selectItem',
        'setItemKey',
        'setItemName',
        'setItemRoute',
        'markTraversal',
        'cameFromWorklist',
      ],
      { pillCloseEvent: new Subject(), accessArray: [], cmItemList: { OpenItems: [] }, pendingCancelPillIndex: null }
    );
    openItemsService.getItem.and.returnValue({ componentKey: 'WKCPE|0', name: '', route: '' } as any);
    openItemsService.getItemList.and.returnValue([]);
    openItemsService.getItemProp.and.returnValue(null);
    openItemsService.getItemIndexByProp.and.returnValue(-1);
    openItemsService.registerItem.and.returnValue(0);
    openItemsService.cameFromWorklist.and.returnValue(false);
    openItemsService.getTraversalIndex.and.returnValue(-1);

    lockingService = jasmine.createSpyObj('LockingService', ['lockRecord', 'unlockRecord', 'removeLock']);

    accessLogService = jasmine.createSpyObj('AccessLogService', ['accessLogAdd', 'setAccessLogAction', 'addAuditLog']);
    accessLogService.setAccessLogAction.and.returnValue({ Action: null });
    accessLogService.addAuditLog.and.returnValue(of(null));

    spinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);
    helpService = jasmine.createSpyObj('HelpService', ['getHelpUrl', 'loadHelpDocument']);

    loaderService = jasmine.createSpyObj('LoaderService', [], { isLoading: new BehaviorSubject(false) });

    uiControlComponentService = jasmine.createSpyObj('UIControlComponentService', ['clearUIControlList'], {
      GenericUF: new BehaviorSubject(null),
      saveOrTabDeferGeneric: new Subject(),
      formPatchCompleted: { set: jasmine.createSpy('set') },
    });

    toastService = jasmine.createSpyObj('ToastNotificationService', [
      'showSuccess',
      'showError',
      'successToast',
      'ErrorToast',
      'genericToast',
    ]);

    documentService = jasmine.createSpyObj('DocumentService', ['documentCount']);
    documentService.documentCount.and.returnValue(of(0));

    // ClaimsMgmtService injects the generated RiskService, which has no test provider — mocking it
    // keeps the component's own injector resolvable.
    claimsService = jasmine.createSpyObj('ClaimsMgmtService', ['isSameAsLastUpdated']);
    claimsService.isSameAsLastUpdated.and.returnValue(of(false));

    const documentViewerService = jasmine.createSpyObj('DocumentViewerService', ['reportGenerate']);
    const dictionaryService = jasmine.createSpyObj('DictionaryService', ['getDictLookup', 'getDictionaries']);
    dictionaryService.getDictionaries.and.returnValue(of([]));
    const commonPropertiesService = jasmine.createSpyObj('CommonPropertiesService', [
      'getMidasUser',
      'getModuleCPTCopyrightNotice',
    ]);
    commonPropertiesService.getMidasUser.and.returnValue({ AuthFunctions: [] });
    commonPropertiesService.getModuleCPTCopyrightNotice.and.returnValue(of(''));

    sidebarCommentsService = jasmine.createSpyObj(
      'SidebarCommentsService',
      [
        'setCommentSidebarStatus',
        'setDocumentSidebarStatus',
        'getCommentSidebarStatus',
        'getDocumentSidebarStatus',
        'setDocumentDetails',
      ],
      { showCommentSidebar: new BehaviorSubject(false) }
    );
    sidebarCommentsService.getCommentSidebarStatus.and.returnValue(of(false));
    sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(false));

    modalServiceMock = jasmine.createSpyObj('BsModalService', ['show'], { onHide: new Subject(), onHidden: new Subject() });

    TestBed.configureTestingModule({
      imports: [WorkersCompensationComponent, ReactiveFormsModule, HttpClientTestingModule],
      providers: [
        { provide: AuthenticationService, useValue: authenticationService },
        { provide: PatientService, useValue: patientService },
        { provide: WorkersCompensationService, useValue: wcService },
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: mockParamMap } } },
        { provide: ToastrService, useValue: toastr },
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: OpenitemsService, useValue: openItemsService },
        CMValidators,
        { provide: LockingService, useValue: lockingService },
        { provide: CoreService, useValue: coreService },
        { provide: AccessLogService, useValue: accessLogService },
        { provide: NgxSpinnerService, useValue: spinner },
        { provide: HelpService, useValue: helpService },
        { provide: FieldRulesService, useValue: null },
        { provide: LoaderService, useValue: loaderService },
        { provide: RulesService, useValue: rulesService },
        { provide: UIControlComponentService, useValue: uiControlComponentService },
        { provide: ToastNotificationService, useValue: toastService },
        { provide: BsModalRef, useValue: { hide: jasmine.createSpy('hide') } },
        { provide: SidebarCommentsService, useValue: sidebarCommentsService },
        { provide: ClaimsMgmtService, useValue: claimsService },
        { provide: DocumentService, useValue: documentService },
        { provide: DocumentViewerService, useValue: documentViewerService },
        { provide: DictionaryService, useValue: dictionaryService },
        { provide: CommonPropertiesService, useValue: commonPropertiesService },
        ApiCoreService,
        { provide: ChangeDetectorRef, useValue: { detectChanges: jasmine.createSpy(), markForCheck: jasmine.createSpy() } },
        { provide: ElementRef, useValue: new ElementRef(null) },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(WorkersCompensationComponent);
    component = fixture.componentInstance;
  });

  beforeEach(() => {
    component.formTabs = { tabs: [] } as unknown as TabsetComponent;
    component.theForm = component.workersCompForm;
    component.workersCompEvent = { ...mockWorkersComp } as any;
    component.child = {
      theForm: component.workersCompForm,
      userFieldsData: () => null,
      isUserFieldsInvalid: () => false,
      processOnSaveRules: () => Promise.resolve(true),
    } as unknown as UserFieldsComponent;
  });

  afterEach(() => {
    spyOn(component, 'ngOnDestroy').and.callFake(() => {});
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should default employeeOID and workersCompOID to 0', () => {
      expect(component.employeeOID).toEqual(0);
      expect(component.workersCompOID).toEqual(0);
    });

    it('should default employeeName to empty string', () => {
      expect(component.employeeName).toEqual('');
    });

    // Legacy HasEpisodeAccessToClaims defaults to True (WorkersComp.vb:2867) — a record with no claim
    // yet is open to anyone holding WCXCLM — and is narrowed in resolveEpisodeAccessToClaims().
    it('should default the hasEpisodeAccessToClaims signal to true', () => {
      expect(component.hasEpisodeAccessToClaims()).toBeTrue();
    });

    it('should build a form with the expected controls', () => {
      const form = component.getDefaultWorkersCompForm();

      expect(form.get('Employee')).toBeTruthy();
      expect(form.get('DateOfInjuryIllness')).toBeTruthy();
      expect(form.get('FileNo')).toBeTruthy();
      expect(form.get('OffWork')).toBeTruthy();
      expect(form.get('Restriction')).toBeTruthy();
      expect(form.get('Expenses')).toBeTruthy();
      expect(form.get('ClaimStatus')).toBeTruthy();
      expect(form.get('TotalReserveAmount')).toBeTruthy();
    });

    it('should not mark the Employee control as required (r2: employee is chosen in the lookup modal)', () => {
      const form = component.getDefaultWorkersCompForm();

      form.get('Employee').setValue(null);

      expect(form.get('Employee').hasError('required')).toBeFalse();
    });
  });

  // verifies ngOnInit resolves route params and only auto-loads a record when a stored/relaunched EmployeeOID is present
  describe('ngOnInit', () => {
    it('should not auto-load a record when EmployeeOID is 0 (menu launches empty)', () => {
      const getFromDbSpy = spyOn(component, 'getWorkersCompFromDB');

      component.ngOnInit();

      expect(component.employeeOID).toEqual(0);
      expect(getFromDbSpy).not.toHaveBeenCalled();
    });

    it('should auto-load a record when relaunched with a non-zero EmployeeOID', () => {
      component.workersCompEvent = undefined;
      const route = TestBed.inject(ActivatedRoute);
      (route.snapshot.paramMap as any).get = (key: string) =>
        ({ FunctionCode: 'WKCPE', EmployeeOID: '55' } as any)[key] || null;
      const getFromDbSpy = spyOn(component, 'getWorkersCompFromDB').and.callFake(() => null);

      component.ngOnInit();

      expect(component.employeeOID).toEqual(55);
      expect(getFromDbSpy).toHaveBeenCalled();
    });

    it('should resolve the selected case (WorkersCompOID) from the route so the picked case loads', () => {
      component.workersCompEvent = undefined;
      const route = TestBed.inject(ActivatedRoute);
      (route.snapshot.paramMap as any).get = (key: string) =>
        ({ FunctionCode: 'WKCPE', EmployeeOID: '55', WorkersCompOID: '77' } as any)[key] || null;
      spyOn(component, 'getWorkersCompFromDB').and.callFake(() => null);

      component.ngOnInit();

      expect(component.employeeOID).toEqual(55);
      expect(component.workersCompOID).toEqual(77);
    });
  });

  // r2: the employee is chosen in the EmployeeLookup modal (not in-form) and rendered via the shared
  // patient header. After the record loads + patches the form, pushEmployeeToHeader surfaces the
  // employee detail via PatientService.setEmployee.
  describe('pushEmployeeToHeader', () => {
    it('should push the loaded employee detail into the shared patient header', () => {
      component.workersCompEvent = {
        ...mockWorkersComp,
        OID: 5,
        Employee: { OID: 42, Name: 'Doe, Jane', Code: '' },
        EmployeeNo: 'E-100',
      };
      component.employeeName = 'Doe, Jane';
      component.workersCompForm.patchValue({
        EmployeeNo: 'E-100',
        JobTitle: { OID: 1, Name: 'Nurse', Code: '' },
        Status: 'Active',
      });

      component['pushEmployeeToHeader']();

      expect(patientService.setEmployee).toHaveBeenCalled();
      const detail = patientService.setEmployee.calls.mostRecent().args[0];
      expect(detail?.Name).toEqual('Doe, Jane');
      expect(detail?.EmployeeNo).toEqual('E-100');
      expect(detail?.JobTitle).toEqual('Nurse');
      expect(detail?.Status).toEqual('Active');
    });

    // Form value wins, matching legacy (WorkersComp.vb:2724): display normally comes from the form
    // (patched by loadEmployeeDemographics from the Employee master). The episode's own EmployeeNo
    // snapshot is a fallback only, for the brief window before that patch lands.
    it('should prefer the form value over the episode snapshot when both are present', () => {
      component.workersCompEvent = {
        ...mockWorkersComp,
        OID: 5,
        Employee: { OID: 42, Name: 'Doe, Jane', Code: '' },
        EmployeeNo: 'stale-episode-value',
      };
      component.employeeName = 'Doe, Jane';
      component.workersCompForm.patchValue({ EmployeeNo: 'E-42' });

      component['pushEmployeeToHeader']();

      expect(patientService.setEmployee.calls.mostRecent().args[0]?.EmployeeNo).toEqual('E-42');
    });

    // The episode's own EmployeeNo snapshot is '' (not null) whenever ^MIDWCM piece 2 was never
    // captured, so `||` (not `??`) must fall back to it only when the form control is genuinely
    // empty — e.g. before loadEmployeeDemographics's patch has landed.
    it('should fall back to the episode snapshot when the form value is empty', () => {
      component.workersCompEvent = {
        ...mockWorkersComp,
        OID: 5,
        Employee: { OID: 42, Name: 'Doe, Jane', Code: '' },
        EmployeeNo: 'E-42',
      };
      component.employeeName = 'Doe, Jane';
      component.workersCompForm.patchValue({ EmployeeNo: '' });

      component['pushEmployeeToHeader']();

      expect(patientService.setEmployee.calls.mostRecent().args[0]?.EmployeeNo).toEqual('E-42');
    });

    it('should clear the employee context when no employee is resolved', () => {
      component.workersCompEvent = { ...mockWorkersComp, Employee: undefined };
      component.employeeName = '';

      component['pushEmployeeToHeader']();

      expect(patientService.clearEmployee).toHaveBeenCalled();
    });
  });

  // verifies getWorkersCompFromDB loads the record, preserves the just-picked employee on a brand-new record, and
  // routes to handleCriticalError on failure
  describe('getWorkersCompFromDB', () => {
    it('should load the record and update employeeName from the response', () => {
      wcService.getWorkersCompensation.and.returnValue(
        of({ Data: { ...mockWorkersComp, OID: 5, Employee: { OID: 42, Name: 'Doe, Jane', Code: '' } }, ExtScreenData: null })
      );
      spyOn(component, 'assignFields').and.callFake(() => null);

      component.getWorkersCompFromDB();

      expect(component.workersCompOID).toEqual(5);
      expect(component.employeeName).toEqual('Doe, Jane');
    });

    it('should preserve the just-selected employee when a brand-new record has no Employee DictTerm', () => {
      component.employeeOID = 42;
      component.employeeName = 'Doe, Jane';
      wcService.getWorkersCompensation.and.returnValue(
        of({ Data: { ...mockWorkersComp, Employee: { OID: 0, Code: '', Name: '' } }, ExtScreenData: null })
      );
      spyOn(component, 'assignFields').and.callFake(() => null);

      component.getWorkersCompFromDB();

      expect(component.workersCompEvent.Employee.OID).toEqual(42);
    });

    it('should set loadedUserFields when the ExtScreenData has a RootField', () => {
      wcService.getWorkersCompensation.and.returnValue(
        of({ Data: { ...mockWorkersComp }, ExtScreenData: { RootField: { Fields: [] } } })
      );
      spyOn(component, 'assignFields').and.callFake(() => null);

      component.getWorkersCompFromDB();

      expect(component.loadedUserFields).toEqual(true);
    });

    it('should call handleCriticalError on failure', () => {
      wcService.getWorkersCompensation.and.returnValue(throwError(() => 'error'));
      spyOn(component, 'handleCriticalError').and.callFake(() => null);

      component.getWorkersCompFromDB();

      expect(component['handleCriticalError']).toHaveBeenCalledWith('load', 'error');
    });
  });

  // verifies loadEmployeeDemographics: no-ops without an employeeOID, otherwise patches the read-only
  // header controls from the Employee api and refreshes the shared patheader
  describe('loadEmployeeDemographics', () => {
    it('should no-op when employeeOID is 0', () => {
      component.employeeOID = 0;

      component['loadEmployeeDemographics']();

      expect(wcService.getEmployee).not.toHaveBeenCalled();
    });

    it('should patch the header controls from the employee demographic strip', () => {
      component.employeeOID = 42;
      wcService.getEmployee.and.returnValue(
        of({ EmployeeNo: 'E-42', Birthdate: '01/01/1980', JobTitle: { OID: 1, Name: 'Nurse' }, Department: null, CostCenter: null, Status: { Name: 'Active' }, StatusActive: 'Y', DateOfTermination: '' })
      );

      component['loadEmployeeDemographics']();

      expect(component.workersCompForm.get('EmployeeNo').value).toEqual('E-42');
      expect(component.workersCompForm.get('Status').value).toEqual('Active');
    });

    // afterUserFieldsLoaded's patchValue(this.workersCompEvent) can fire after this resolves and would
    // stomp the resolved EmployeeNo back to the episode's own (possibly blank) snapshot unless the
    // event itself is kept in sync too.
    it('should write the resolved EmployeeNo back onto workersCompEvent, not just the form', () => {
      component.employeeOID = 42;
      component.workersCompEvent = { ...mockWorkersComp, EmployeeNo: '' };
      wcService.getEmployee.and.returnValue(
        of({ EmployeeNo: '1138', Birthdate: '', JobTitle: null, Department: null, CostCenter: null, Status: null, StatusActive: '', DateOfTermination: '' })
      );

      component['loadEmployeeDemographics']();

      expect(component.workersCompEvent.EmployeeNo).toEqual('1138');
    });

    it('should ignore a falsy employee emission', () => {
      component.employeeOID = 42;
      wcService.getEmployee.and.returnValue(of(null));
      const before = component.workersCompForm.get('EmployeeNo').value;

      component['loadEmployeeDemographics']();

      expect(component.workersCompForm.get('EmployeeNo').value).toEqual(before);
    });
  });

  // verifies getSecureComments resolves the secure flag for the 3 WC comment fields plus the ESCM override
  describe('getSecureComments', () => {
    it('should resolve secureOverride from the ESCM worklist-function check', () => {
      authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

      component.getSecureComments();

      expect(authenticationService.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith('ESCM', true, false, true, false);
    });

    it('should query getSecureComment for Description/Treatment/Comments independently', () => {
      coreService.getSecureComment.and.callFake((name: string) => of({ Secured: name === 'WORKERSCOMPENSATION.TREATMENT' }));

      component.getSecureComments();

      expect(component.secureTreatment).toBeTrue();
      expect(component.secureDescription).toBeFalse();
      expect(component.secureComments).toBeFalse();
    });

    it('should default a field to false when the api errors', () => {
      coreService.getSecureComment.and.returnValue(throwError(() => 'boom'));

      expect(() => component.getSecureComments()).not.toThrow();
      expect(component.secureTreatment).toBeFalse();
    });
  });

  // verifies resolveEpisodeAccessToClaims mirrors legacy WorkersComp.vb:2867-2895: no claim yet is
  // always allowed, Full/EntryOnly sub-levels are always allowed, other sub-levels are denied, and
  // EntryView is allowed only while this user is still the claim's last updater
  describe('resolveEpisodeAccessToClaims', () => {
    it('should default claimOID to 0 and grant access when there is no linked claim', () => {
      component.workersCompEvent = { ...mockWorkersComp, Claims: null } as any;

      component['resolveEpisodeAccessToClaims']();

      expect(component.claimOID()).toEqual(0);
      expect(component.hasEpisodeAccessToClaims()).toBeTrue();
    });

    it('should grant access when the sub-level is Full (0)', () => {
      component.workersCompEvent = { ...mockWorkersComp, Claims: { OID: 5 } } as any;
      authenticationService.getSubLevelSecurityLevelForFunction = jasmine.createSpy().and.returnValue(0);

      component['resolveEpisodeAccessToClaims']();

      expect(component.hasEpisodeAccessToClaims()).toBeTrue();
    });

    it('should grant access when the sub-level is EntryOnly (2)', () => {
      component.workersCompEvent = { ...mockWorkersComp, Claims: { OID: 5 } } as any;
      authenticationService.getSubLevelSecurityLevelForFunction = jasmine.createSpy().and.returnValue(2);

      component['resolveEpisodeAccessToClaims']();

      expect(component.hasEpisodeAccessToClaims()).toBeTrue();
    });

    it('should deny access for a sub-level that is neither Full, EntryOnly, nor EntryView', () => {
      component.workersCompEvent = { ...mockWorkersComp, Claims: { OID: 5 } } as any;
      authenticationService.getSubLevelSecurityLevelForFunction = jasmine.createSpy().and.returnValue(99);

      component['resolveEpisodeAccessToClaims']();

      expect(component.hasEpisodeAccessToClaims()).toBeFalse();
    });

    it('should grant EntryView access when this user is the claim last-updater', () => {
      component.workersCompEvent = { ...mockWorkersComp, Claims: { OID: 5 } } as any;
      authenticationService.getSubLevelSecurityLevelForFunction = jasmine.createSpy().and.returnValue(1);
      claimsService.isSameAsLastUpdated.and.returnValue(of(true));

      component['resolveEpisodeAccessToClaims']();

      expect(component.hasEpisodeAccessToClaims()).toBeTrue();
    });

    it('should deny EntryView access when this user is not the claim last-updater', () => {
      component.workersCompEvent = { ...mockWorkersComp, Claims: { OID: 5 } } as any;
      authenticationService.getSubLevelSecurityLevelForFunction = jasmine.createSpy().and.returnValue(1);
      claimsService.isSameAsLastUpdated.and.returnValue(of(false));

      component['resolveEpisodeAccessToClaims']();

      expect(component.hasEpisodeAccessToClaims()).toBeFalse();
    });

    it('should deny access when the EntryView last-updater check errors', () => {
      component.workersCompEvent = { ...mockWorkersComp, Claims: { OID: 5 } } as any;
      authenticationService.getSubLevelSecurityLevelForFunction = jasmine.createSpy().and.returnValue(1);
      claimsService.isSameAsLastUpdated.and.returnValue(throwError(() => 'boom'));

      component['resolveEpisodeAccessToClaims']();

      expect(component.hasEpisodeAccessToClaims()).toBeFalse();
    });
  });

  // verifies onAssignedField delegates to setInquiryMode then re-applies the read-only state
  describe('onAssignedField (private, exercised via assignFields)', () => {
    it('should disable the form (except Employee) in inquiry mode', () => {
      component.functionCode = 'WKCPI' as any;
      component.workersCompEvent = { ...mockWorkersComp, LockID: 1 } as any;

      component['onAssignedField']();

      // FormGroup.disabled reports false once any child (Employee) is re-enabled, so assert per-control
      expect(component.isInquiryMode).toBeTrue();
      expect(component.workersCompForm.get('FileNo').disabled).toBeTrue();
      expect(component.workersCompForm.get('Employee').disabled).toBeFalse();
    });

    it('should leave the form enabled when not in inquiry mode', () => {
      component.functionCode = 'WKCPE' as any;
      component.workersCompEvent = { ...mockWorkersComp, LockID: 1 } as any;

      component['onAssignedField']();

      expect(component.isInquiryMode).toBeFalse();
      expect(component.workersCompForm.disabled).toBeFalse();
    });
  });

  // verifies afterUserFieldsLoaded hydrates the grids, patches the form, registers the document sidebar
  // exactly once, resolves claim access, and logs Access only for a fresh non-storage load of an existing record
  describe('afterUserFieldsLoaded', () => {
    it('should hydrate/patch the form and mark formPatchCompleted', () => {
      component.workersCompEvent = { ...mockWorkersComp, OID: 5 } as any;

      component['afterUserFieldsLoaded'](false);

      expect(uiControlComponentService.formPatchCompleted.set).toHaveBeenCalledWith(true);
    });

    it('should register the document sidebar only once even if called again', () => {
      component.workersCompEvent = { ...mockWorkersComp, OID: 5 } as any;
      const registerSpy = spyOn(component, 'registerForSidebarDocument').and.callFake(() => null);

      component['afterUserFieldsLoaded'](false);
      component['afterUserFieldsLoaded'](false);

      expect(registerSpy).toHaveBeenCalledTimes(1);
    });

    it('should add an Access log entry for an existing record loaded fresh (not from storage)', () => {
      component.workersCompEvent = { ...mockWorkersComp, OID: 5 } as any;
      const accessLogAddSpy = spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component['afterUserFieldsLoaded'](false);

      expect(accessLogAddSpy).toHaveBeenCalled();
    });

    it('should not add an access log when restoring from session storage', () => {
      component.workersCompEvent = { ...mockWorkersComp, OID: 5 } as any;
      const accessLogAddSpy = spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component['afterUserFieldsLoaded'](true);

      expect(accessLogAddSpy).not.toHaveBeenCalled();
    });

    it('should still add an Access log entry for a brand-new record (OID === 0), for consistency with legacy (AB#1733989)', () => {
      component.workersCompEvent = { ...mockWorkersComp, OID: 0 } as any;
      const accessLogAddSpy = spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component['afterUserFieldsLoaded'](false);

      expect(accessLogAddSpy).toHaveBeenCalled();
    });
  });

  // verifies onTabSelect tracks the 1-based selected tab and defers User Fields render only for that tab
  describe('onTabSelect', () => {
    it('should update selectedTabIndex from the 0-based Alloy tabs event', () => {
      component.onTabSelect({ heading: 'x', detail: { index: 2, name: 'Other' } });

      expect(component.selectedTabIndex).toEqual(3);
    });

    it('should trigger loadUFOnSelect when the selected tab is User Fields', () => {
      const loadUfSpy = spyOn(component, 'loadUFOnSelect').and.callFake(() => null);

      component.onTabSelect({ heading: 'x', detail: { index: 4, name: (component as any).TabHeaders.UserFields } });

      expect(loadUfSpy).toHaveBeenCalled();
    });
  });

  // verifies the pill-restore helper maps a stored invalid-tab key back to its 1-based tab index
  describe('getFirstInvalidTabIndex', () => {
    it('should return -1 when no tab has a recorded validation error', () => {
      component.invalidTabAndFields = new Map();

      expect(component['getFirstInvalidTabIndex']()).toEqual(-1);
    });

    it('should return the 1-based index of the first tab with a recorded error', () => {
      // WorkersCompensationTabs[1] === 'Treatment'; the map key is the enum's string name, not its numeric value
      component.invalidTabAndFields = new Map([['Treatment', new Set(['x'])]]);

      expect(component['getFirstInvalidTabIndex']()).toEqual(2);
    });
  });

  // verifies claimButtonText/claimButtonIcon mirror legacy's three-way btnClaim label/icon
  describe('claimButtonText / claimButtonIcon', () => {
    it('should read "Review Claim" in inquiry mode', () => {
      component.isInquiryMode = true;

      expect(component.claimButtonText).toEqual('Review Claim');
    });

    it('should read "Add Claim" when not in inquiry mode and no claim is linked', () => {
      component.isInquiryMode = false;
      component.claimOID.set(0);

      expect(component.claimButtonText).toEqual('Add Claim');
    });

    it('should read "Edit Claim" when not in inquiry mode and a claim is linked', () => {
      component.isInquiryMode = false;
      component.claimOID.set(5);

      expect(component.claimButtonText).toEqual('Edit Claim');
    });

    it('should show the plus icon only for the add case (not inquiry, no claim)', () => {
      component.isInquiryMode = false;
      component.claimOID.set(0);

      expect(component.claimButtonIcon).toEqual('si-plus');
    });

    it('should show the document icon once a claim exists', () => {
      component.isInquiryMode = false;
      component.claimOID.set(5);

      expect(component.claimButtonIcon).toEqual('si-file-text');
    });

    it('should show the document icon in inquiry mode regardless of claimOID', () => {
      component.isInquiryMode = true;
      component.claimOID.set(0);

      expect(component.claimButtonIcon).toEqual('si-file-text');
    });
  });

  // verifies isOshaValid (private, exercised via saveForm) blocks save only when OSHAReport is set AND both an
  // Injury and Illness are entered; every other combination must pass
  describe('OSHA save validation (isOshaValid via saveForm)', () => {
    beforeEach(() => {
      spyOn(component as any, 'buildWorkersComp').and.callFake(() => null);
      spyOn(component as any, 'finishSave').and.callFake(() => null);
      spyOn(component, 'processInvalidSave').and.callFake(() => null);
    });

    it('should block save when OSHAReport is set and both Injury and Illness are entered', fakeAsync(() => {
      component.workersCompForm.patchValue({
        OSHAReport: true,
        InjuryType: { OID: 1, Code: '', Name: 'Sprain' },
        Illness: { OID: 2, Code: '', Name: 'Flu' },
      });

      component.saveForm(false);
      tick(4000);

      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Cannot Save Form',
        jasmine.any(String),
        'error'
      );
      expect(component['finishSave']).not.toHaveBeenCalled();
    }));

    it('should allow save when OSHAReport is set and only an Injury is entered', fakeAsync(() => {
      Object.keys(component.workersCompForm.controls).forEach((key) => {
        component.workersCompForm.get(key)?.clearValidators();
        component.workersCompForm.get(key)?.updateValueAndValidity();
      });
      component.workersCompForm.patchValue({
        OSHAReport: true,
        InjuryType: { OID: 1, Code: '', Name: 'Sprain' },
        Illness: { OID: 0, Code: '', Name: '' },
      });

      component.saveForm(false);
      tick(4000);

      expect(toastService.genericToast).not.toHaveBeenCalledWith(
        'Cannot Save Form',
        jasmine.any(String),
        'error'
      );
    }));

    it('should allow save when OSHAReport is set and only an Illness is entered', fakeAsync(() => {
      Object.keys(component.workersCompForm.controls).forEach((key) => {
        component.workersCompForm.get(key)?.clearValidators();
        component.workersCompForm.get(key)?.updateValueAndValidity();
      });
      component.workersCompForm.patchValue({
        OSHAReport: true,
        InjuryType: { OID: 0, Code: '', Name: '' },
        Illness: { OID: 2, Code: '', Name: 'Flu' },
      });

      component.saveForm(false);
      tick(4000);

      expect(toastService.genericToast).not.toHaveBeenCalledWith(
        'Cannot Save Form',
        jasmine.any(String),
        'error'
      );
    }));

    it('should allow save when OSHAReport is not set, regardless of Injury/Illness entries', fakeAsync(() => {
      Object.keys(component.workersCompForm.controls).forEach((key) => {
        component.workersCompForm.get(key)?.clearValidators();
        component.workersCompForm.get(key)?.updateValueAndValidity();
      });
      component.workersCompForm.patchValue({
        OSHAReport: false,
        InjuryType: { OID: 1, Code: '', Name: 'Sprain' },
        Illness: { OID: 2, Code: '', Name: 'Flu' },
      });

      component.saveForm(false);
      tick(4000);

      expect(toastService.genericToast).not.toHaveBeenCalledWith(
        'Cannot Save Form',
        jasmine.any(String),
        'error'
      );
    }));
  });

  describe('saveForm', () => {
    it('should call processInvalidSave when the form is invalid', fakeAsync(() => {
      spyOn(component as any, 'buildWorkersComp').and.callFake(() => null);
      const processInvalidSaveSpy = spyOn(component, 'processInvalidSave').and.callFake(() => null);

      component.saveForm(false);
      tick(4000);

      expect(processInvalidSaveSpy).toHaveBeenCalled();
    }));

    it('should call finishSave when the form is valid', fakeAsync(() => {
      Object.keys(component.workersCompForm.controls).forEach((key) => {
        component.workersCompForm.get(key)?.clearValidators();
        component.workersCompForm.get(key)?.updateValueAndValidity();
      });
      component.workersCompForm.updateValueAndValidity();
      spyOn(component as any, 'buildWorkersComp').and.callFake(() => null);
      const finishSaveSpy = spyOn(component as any, 'finishSave').and.callFake(() => null);

      component.saveForm(true);
      tick(4000);

      expect(finishSaveSpy).toHaveBeenCalledWith(true);
    }));
  });

  // verifies finishSave: successful save sets OID + Create/Modify access log (branch by OID===0) and optionally navigates away;
  // failure/empty response shows an error toast
  describe('finishSave', () => {
    it('should log Create when saving a brand-new record (OID === 0)', () => {
      component.workersCompEvent = { ...mockWorkersComp, OID: 0 } as any;
      component['finishSave'](false);

      expect(accessLogService.setAccessLogAction).toHaveBeenCalled();
      expect(toastService.successToast).toHaveBeenCalled();
    });

    it('should log Modify when saving an existing record (OID !== 0)', () => {
      component.workersCompEvent = { ...mockWorkersComp, OID: 5 } as any;
      component['finishSave'](false);

      expect(toastService.successToast).toHaveBeenCalled();
    });

    it('should navigate away on save and close', () => {
      component.workersCompEvent = { ...mockWorkersComp, OID: 5 } as any;
      spyOn(component, 'cleanupPage').and.callFake(() => null);
      spyOn(component, 'getReturnRoute').and.returnValue('/risk-mgmt');

      component['finishSave'](true);

      expect(router.navigate).toHaveBeenCalledWith(['/risk-mgmt']);
    });

    it('should not navigate when save-only (not save and close)', () => {
      component.workersCompEvent = { ...mockWorkersComp, OID: 5 } as any;

      component['finishSave'](false);

      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('should show an error toast when the save response is falsy', () => {
      wcService.saveWorkersCompensation.and.returnValue(of(null));
      component.workersCompEvent = { ...mockWorkersComp, OID: 5 } as any;

      component['finishSave'](false);

      expect(toastService.ErrorToast).toHaveBeenCalled();
    });

    it('should show an error toast when the save call errors', () => {
      wcService.saveWorkersCompensation.and.returnValue(throwError(() => 'error'));
      component.workersCompEvent = { ...mockWorkersComp, OID: 5 } as any;

      component['finishSave'](false);

      expect(toastService.ErrorToast).toHaveBeenCalled();
    });

    // The Documents side panel never posts a comment itself — it only writes to sessionStorage. The
    // host form must flush it, exactly as risk-event.component.ts:1087-1088 does. Without this a
    // "Save Changes" appeared to work (the panel re-reads sessionStorage on reopen) while the comment
    // never reached the API, and cancelForm's onClosePillRemoveDocDetails then purged the key.
    describe('document-list flush', () => {
      it('should flush both the stored-page and the live-FormArray document data before the entity save', () => {
        const sessionSpy = spyOn(component, 'sharedProcessSessionStorageData').and.callFake(() => null);
        const docSaveSpy = spyOn(component, 'sharedDocumentListSave').and.callFake(() => null);
        component.workersCompEvent = { ...mockWorkersComp, OID: 5 } as any;

        component['finishSave'](false);

        expect(sessionSpy).toHaveBeenCalled();
        expect(docSaveSpy).toHaveBeenCalled();
      });

      it('should flush the document data on Save & Close as well as on a plain Save', () => {
        const sessionSpy = spyOn(component, 'sharedProcessSessionStorageData').and.callFake(() => null);
        const docSaveSpy = spyOn(component, 'sharedDocumentListSave').and.callFake(() => null);
        spyOn(component, 'cleanupPage').and.callFake(() => null);
        spyOn(component, 'getReturnRoute').and.returnValue('/risk-mgmt');
        component.workersCompEvent = { ...mockWorkersComp, OID: 5 } as any;

        component['finishSave'](true);

        expect(sessionSpy).toHaveBeenCalled();
        expect(docSaveSpy).toHaveBeenCalled();
      });

      // Ordering matters: the flush must land before saveWorkersCompensation, since a Save & Close
      // tears the pill (and its sessionStorage slot) down in the save response handler.
      it('should flush the document data before calling saveWorkersCompensation', () => {
        const callOrder: string[] = [];
        spyOn(component, 'sharedProcessSessionStorageData').and.callFake(() => callOrder.push('session'));
        spyOn(component, 'sharedDocumentListSave').and.callFake(() => callOrder.push('docSave'));
        wcService.saveWorkersCompensation.and.callFake(() => {
          callOrder.push('save');
          return of(1);
        });
        component.workersCompEvent = { ...mockWorkersComp, OID: 5 } as any;

        component['finishSave'](false);

        expect(callOrder).toEqual(['session', 'docSave', 'save']);
      });

      // The flush reads theForm.get('documentList') on the base class, so it must not throw when the
      // user never opened the panel and the array is still empty.
      it('should not throw when the documentList array is empty (panel never opened)', () => {
        component.workersCompEvent = { ...mockWorkersComp, OID: 5 } as any;
        component.theForm = component.workersCompForm;
        component.storageKey = 'docList_42_0_5';
        sessionStorage.removeItem(component.storageKey);
        if (!component.workersCompForm.get('documentList')) {
          component.workersCompForm.addControl('documentList', component['fb'].array([]));
        }

        expect(() => component['finishSave'](false)).not.toThrow();
      });
    });
  });

  // Regression for the "Cache ServerMethod errored" save failure: the secure-comment mask marker
  // ($C(4)) that IRIS prepends on load must be stripped before the event is posted back.
  describe('cleanUpSecureCommentBeforeSave', () => {
    const c4 = String.fromCharCode(4);

    it('should strip the leading char-4 marker from Comments, Description and Treatment', () => {
      component.workersCompEvent = {
        ...mockWorkersComp,
        Comments: c4 + 'claim',
        Description: c4 + 'desc',
        Treatment: c4 + 'treat',
      } as any;

      component['cleanUpSecureCommentBeforeSave']();

      const ev = component.workersCompEvent as any;
      expect(ev.Comments).toEqual('claim');
      expect(ev.Description).toEqual('desc');
      expect(ev.Treatment).toEqual('treat');
    });

    it('should leave unmasked comments unchanged', () => {
      component.workersCompEvent = { ...mockWorkersComp, Comments: 'plain' } as any;

      component['cleanUpSecureCommentBeforeSave']();

      expect((component.workersCompEvent as any).Comments).toEqual('plain');
    });
  });

  // cm-comment commits its edit into the parent control on blur (CommentComponent.updateValues assigns
  // this.value, whose setter calls onChangeFn), so the typed text is already on workersCompForm and
  // workersCompEvent by the time the Unsaved Changes prompt appears. The base cancelForm Discard branch
  // only calls leavePage, which reverts nothing — hence the baseline + leavePage override.
  describe('comment discard baseline', () => {
    const seedLoaded = () => {
      component.workersCompEvent = {
        ...mockWorkersComp,
        Description: 'loaded desc',
        Treatment: 'loaded treat',
        Comments: 'loaded claim',
      } as any;
      component['captureCommentBaseline']();
    };

    const typeOverAll = () => {
      component.workersCompForm.get('Description').setValue('typed desc');
      component.workersCompForm.get('Treatment').setValue('typed treat');
      component.workersCompForm.get('Comments').setValue('typed claim');
      const ev = component.workersCompEvent as any;
      ev.Description = 'typed desc';
      ev.Treatment = 'typed treat';
      ev.Comments = 'typed claim';
    };

    beforeEach(() => {
      spyOn(component, 'cleanupPage').and.callFake(() => null);
      spyOn(component, 'getReturnRoute').and.returnValue('/risk-mgmt');
    });

    it('should snapshot the loaded comment text', () => {
      seedLoaded();

      expect(component['commentBaseline']).toEqual({
        Description: 'loaded desc',
        Treatment: 'loaded treat',
        Comments: 'loaded claim',
      });
    });

    it('should default missing comment fields to empty string rather than undefined', () => {
      component.workersCompEvent = { ...mockWorkersComp } as any;

      component['captureCommentBaseline']();

      expect(component['commentBaseline']).toEqual({ Description: '', Treatment: '', Comments: '' });
    });

    it('should put the loaded text back on both the form and the event when leaving without saving', () => {
      seedLoaded();
      typeOverAll();

      component.leavePage(component.workersCompEvent, component.accessLog);

      expect(component.workersCompForm.get('Description').value).toEqual('loaded desc');
      expect(component.workersCompForm.get('Treatment').value).toEqual('loaded treat');
      expect(component.workersCompForm.get('Comments').value).toEqual('loaded claim');
      const ev = component.workersCompEvent as any;
      expect(ev.Description).toEqual('loaded desc');
      expect(ev.Treatment).toEqual('loaded treat');
      expect(ev.Comments).toEqual('loaded claim');
    });

    // A dirty form is what makes ngOnDestroy write the pill back to session storage; leaving it dirty
    // after the revert would persist the discarded text on the way out.
    it('should mark the form pristine after reverting', () => {
      seedLoaded();
      typeOverAll();
      component.workersCompForm.markAsDirty();

      component.leavePage(component.workersCompEvent, component.accessLog);

      expect(component.workersCompForm.dirty).toBeFalse();
    });

    it('should still delegate to the base leavePage so the pill is torn down and the route restored', () => {
      seedLoaded();

      component.leavePage(component.workersCompEvent, component.accessLog);

      expect(component.cleanupPage).toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalledWith(['/risk-mgmt']);
    });

    it('should leave the comment fields alone when no baseline was ever captured', () => {
      component['commentBaseline'] = null;
      component.workersCompEvent = { ...mockWorkersComp } as any;
      component.workersCompForm.get('Description').setValue('typed desc');

      component.leavePage(component.workersCompEvent, component.accessLog);

      expect(component.workersCompForm.get('Description').value).toEqual('typed desc');
    });

    // createArray (comment.component.ts:689) prefers the stored IsEditMode/CommentText over the value it
    // is handed, so a surviving Old_* key replays the discarded edit even after the form value is reverted.
    it('should purge this function code\'s Old_* secure-comment session keys on leave', () => {
      component.functionCode = 'WKCPE' as any;
      sessionStorage.setItem('Old_Comment_WKCPE____0', JSON.stringify({ CommentText: 'typed', IsEditMode: true }));
      sessionStorage.setItem('Old_Comment_WKCPE____1', JSON.stringify({ CommentText: 'typed', IsEditMode: true }));
      sessionStorage.setItem('Old_Comment_RSKE____0', JSON.stringify({ CommentText: 'other form', IsEditMode: true }));
      seedLoaded();

      component.leavePage(component.workersCompEvent, component.accessLog);

      expect(sessionStorage.getItem('Old_Comment_WKCPE____0')).toBeNull();
      expect(sessionStorage.getItem('Old_Comment_WKCPE____1')).toBeNull();
      expect(sessionStorage.getItem('Old_Comment_RSKE____0')).not.toBeNull();
      sessionStorage.removeItem('Old_Comment_RSKE____0');
    });

    // After a plain Save the pill stays open; a later Discard must revert to what was just persisted,
    // not to what the record held when the pill was first opened.
    it('should re-baseline to the saved text after a successful save that keeps the pill open', () => {
      seedLoaded();
      typeOverAll();

      component['finishSave'](false);

      expect(component['commentBaseline']).toEqual({
        Description: 'typed desc',
        Treatment: 'typed treat',
        Comments: 'typed claim',
      });
    });

    it('should carry the baseline into the stored pill snapshot', () => {
      spyOn(component as any, 'buildWorkersComp').and.callFake(() => null);
      seedLoaded();

      const result = (component as any).getDataToStore();

      expect(result.commentBaseline).toEqual({
        Description: 'loaded desc',
        Treatment: 'loaded treat',
        Comments: 'loaded claim',
      });
    });
  });

  // verifies showDeleteButton = WCDEL + workersCompOID!==0 + !isInquiryMode, each factor tested true/false independently
  describe('showDeleteButton', () => {
    it('should return true when workersCompOID is non-zero, not inquiry, and WCDEL granted', () => {
      component.workersCompOID = 5;
      component.isInquiryMode = false;
      authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

      expect(component.showDeleteButton).toBeTrue();
    });

    it('should return false when workersCompOID is 0 (new/unsaved record)', () => {
      component.workersCompOID = 0;
      component.isInquiryMode = false;
      authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

      expect(component.showDeleteButton).toBeFalse();
    });

    it('should return false when in inquiry mode', () => {
      component.workersCompOID = 5;
      component.isInquiryMode = true;
      authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

      expect(component.showDeleteButton).toBeFalse();
    });

    it('should return false when the user lacks WCDEL security', () => {
      component.workersCompOID = 5;
      component.isInquiryMode = false;
      authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);

      expect(component.showDeleteButton).toBeFalse();
    });
  });

  // verifies showClaimButton = WCXCLM + hasEpisodeAccessToClaims, each factor tested true/false independently
  describe('showClaimButton', () => {
    it('should return true when WCXCLM is granted and the user has claim access', () => {
      authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      component.hasEpisodeAccessToClaims.set(true);

      expect(component.showClaimButton).toBeTrue();
    });

    it('should return false when WCXCLM is granted but the user lacks claim access', () => {
      authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      component.hasEpisodeAccessToClaims.set(false);

      expect(component.showClaimButton).toBeFalse();
    });

    it('should return false when the user lacks WCXCLM security, even with claim access', () => {
      authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      component.hasEpisodeAccessToClaims.set(true);

      expect(component.showClaimButton).toBeFalse();
    });

    // In inquiry mode legacy switches from the episode-access rule to a simple "does a claim exist" check
    it('should show the button in inquiry mode only when a claim is already linked', () => {
      authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      component.isInquiryMode = true;
      component.claimOID.set(5);

      expect(component.showClaimButton).toBeTrue();
    });

    it('should hide the button in inquiry mode when no claim is linked, even with claim access', () => {
      authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      component.isInquiryMode = true;
      component.claimOID.set(0);
      component.hasEpisodeAccessToClaims.set(true);

      expect(component.showClaimButton).toBeFalse();
    });
  });

  // verifies deleteEntry only calls the delete API when the confirmation modal is accepted, and only logs on empty ('') success
  describe('deleteEntry', () => {
    it('should call wcService.deleteEpisode when the user confirms delete', () => {
      component.workersCompEvent = { ...mockWorkersComp, OID: 5, LockID: 0 } as any;
      component.workersCompOID = 5;
      spyOn(component, 'openMessage').and.returnValue(of(null) as unknown as EventEmitter<void>);
      component.messageRef = { content: { formsaved: true, value: 'delete' }, hide: () => {} } as any;

      component.deleteEntry();

      expect(wcService.deleteEpisode).toHaveBeenCalled();
    });

    it('should remove the lock before deleting when LockID is set', () => {
      component.workersCompEvent = { ...mockWorkersComp, OID: 5, LockID: 99 } as any;
      component.workersCompOID = 5;
      spyOn(component, 'openMessage').and.returnValue(of(null) as unknown as EventEmitter<void>);
      component.messageRef = { content: { formsaved: true, value: 'delete' }, hide: () => {} } as any;

      component.deleteEntry();

      expect(lockingService.removeLock).toHaveBeenCalledWith(99);
    });

    it('should not call wcService.deleteEpisode when the user cancels', () => {
      component.workersCompEvent = { ...mockWorkersComp, OID: 5 } as any;
      spyOn(component, 'openMessage').and.returnValue(of(null) as unknown as EventEmitter<void>);
      component.messageRef = { content: { formsaved: false, value: 'Cancel' }, hide: () => {} } as any;

      component.deleteEntry();

      expect(wcService.deleteEpisode).not.toHaveBeenCalled();
    });

    it('should show a success toast and navigate away when delete succeeds', () => {
      component.workersCompEvent = { ...mockWorkersComp, OID: 5 } as any;
      spyOn(component, 'openMessage').and.returnValue(of(null) as unknown as EventEmitter<void>);
      component.messageRef = { content: { formsaved: true, value: 'delete' }, hide: () => {} } as any;
      spyOn(component, 'cleanupPage').and.callFake(() => null);
      spyOn(component, 'getReturnRoute').and.returnValue('/risk-mgmt');

      component.deleteEntry();

      expect(toastService.genericToast).toHaveBeenCalledWith('Workers compensation record deleted', '', 'success');
      expect(router.navigate).toHaveBeenCalledWith(['/risk-mgmt']);
    });

    it('should show an error toast when the delete call fails', () => {
      component.workersCompEvent = { ...mockWorkersComp, OID: 5 } as any;
      wcService.deleteEpisode.and.returnValue(throwError(() => 'error'));
      spyOn(component, 'openMessage').and.returnValue(of(null) as unknown as EventEmitter<void>);
      component.messageRef = { content: { formsaved: true, value: 'delete' }, hide: () => {} } as any;

      component.deleteEntry();

      expect(toastService.ErrorToast).toHaveBeenCalled();
    });
  });

  // verifies createEditClaim blocks navigation on a dirty unsaved form, otherwise navigates to the Claims Management route
  describe('createEditClaim', () => {
    it('should block navigation and show a warning when the form is dirty and not inquiry', () => {
      component.workersCompForm.markAsDirty();
      component.isInquiryMode = false;

      component.createEditClaim();

      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Save Required',
        jasmine.any(String),
        'warning'
      );
      expect(router.navigate).not.toHaveBeenCalled();
    });

    // A pristine form is not enough: an unsaved record (workersCompOID 0) is blocked too, because there
    // would be no persisted episode for Claims to link back to (WorkersComp.vb:3209-3247).
    it('should block navigation when the record has never been saved, even if the form is pristine', () => {
      component.workersCompForm.markAsPristine();
      component.isInquiryMode = false;
      component.workersCompOID = 0;

      component.createEditClaim();

      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('should navigate to the Claims Management route when the form is clean and saved', () => {
      component.workersCompForm.markAsPristine();
      component.isInquiryMode = false;
      component.workersCompOID = 7;
      component.employeeName = 'Doe, Jane';

      component.createEditClaim();

      expect(router.navigate).toHaveBeenCalledWith(['/risk-mgmt/claims', 'CME', 0, 0, 0, 'Doe, Jane'], {
        queryParams: { workersCompOID: 7 },
      });
    });

    it('should navigate even when dirty if the form is in inquiry mode', () => {
      component.workersCompForm.markAsDirty();
      component.isInquiryMode = true;

      component.createEditClaim();

      expect(router.navigate).toHaveBeenCalled();
    });
  });

  // verifies onInjuryDateChanged auto-generates the incident number only when a date is set AND No. is empty
  describe('onInjuryDateChanged', () => {
    it('should auto-generate the incident number when Date is set and No. is empty', () => {
      component.workersCompForm.get('DateOfInjuryIllness').setValue('01/01/2024');
      component.workersCompForm.get('FileNo').setValue('');

      component.onInjuryDateChanged();

      expect(wcService.getIncidentNumber).toHaveBeenCalledWith('01/01/2024');
      expect(component.workersCompForm.get('FileNo').value).toEqual('WC-001');
    });

    it('should not auto-generate when No. already has a value', () => {
      component.workersCompForm.get('DateOfInjuryIllness').setValue('01/01/2024');
      component.workersCompForm.get('FileNo').setValue('EXISTING-01');

      component.onInjuryDateChanged();

      expect(wcService.getIncidentNumber).not.toHaveBeenCalled();
    });

    it('should not auto-generate when Date is empty', () => {
      component.workersCompForm.get('DateOfInjuryIllness').setValue('');
      component.workersCompForm.get('FileNo').setValue('');

      component.onInjuryDateChanged();

      expect(wcService.getIncidentNumber).not.toHaveBeenCalled();
    });
  });

  // verifies onFileNoChanged uppercases the incident number and skips the uniqueness check when auto-generated or empty
  describe('onFileNoChanged', () => {
    it('should uppercase a lowercase incident number', () => {
      component.workersCompForm.get('FileNo').setValue('wc-002');
      component['autoGeneratedIncNo'] = false;

      component.onFileNoChanged();

      expect(component.workersCompForm.get('FileNo').value).toEqual('WC-002');
    });

    it('should call the uniqueness check when the number was manually entered', () => {
      component.workersCompForm.get('FileNo').setValue('WC-003');
      component['autoGeneratedIncNo'] = false;

      component.onFileNoChanged();

      expect(wcService.isIncidentNumberUnique).toHaveBeenCalledWith(component.workersCompOID, 'WC-003');
    });

    // Legacy gates txtNo_Validating on "an employee is loaded", not on "the number was auto-assigned"
    // (WorkersComp.vb:3369), so an edited auto-generated number is still checked.
    it('should still run the uniqueness check when the number was auto-generated', () => {
      component.workersCompForm.get('FileNo').setValue('WC-004');
      component['autoGeneratedIncNo'] = true;

      component.onFileNoChanged();

      expect(wcService.isIncidentNumberUnique).toHaveBeenCalledWith(component.workersCompOID, 'WC-004');
    });

    it('should skip the uniqueness check when the number is empty', () => {
      component.workersCompForm.get('FileNo').setValue('');
      component['autoGeneratedIncNo'] = false;

      component.onFileNoChanged();

      expect(wcService.isIncidentNumberUnique).not.toHaveBeenCalled();
    });

    it('should set a duplicate error with the legacy wording when the incident number is not unique', () => {
      wcService.isIncidentNumberUnique.and.returnValue(of(false));
      component.workersCompForm.get('FileNo').setValue('WC-005');
      component['autoGeneratedIncNo'] = false;

      component.onFileNoChanged();

      const fileNo = component.workersCompForm.get('FileNo');
      expect(fileNo.hasError('duplicate')).toBeTrue();
      expect(Utilities.validationError(fileNo, 'No.')).toEqual('Number already assigned');
    });
  });

  // verifies loadUFOnSelect coordinates the deferred User Fields render (see user-fields-pattern.md)
  describe('loadUFOnSelect', () => {
    it('should build the model and defer-render on first select', () => {
      component.renderedUF = false;
      const buildSpy = spyOn(component as any, 'buildWorkersComp').and.callFake(() => null);

      component.loadUFOnSelect({ heading: 'User Fields' });

      expect(buildSpy).toHaveBeenCalled();
      expect(component.renderedUF).toBeTrue();
    });

    it('should re-trigger generic defer when storedRenderedUf is true and already rendered', () => {
      component.renderedUF = true;
      component.storedRenderedUf = true;
      const nextSpy = spyOn(uiControlComponentService.saveOrTabDeferGeneric, 'next');

      component.loadUFOnSelect({ heading: 'User Fields' });

      expect(nextSpy).toHaveBeenCalledWith(true);
    });

    it('should do nothing when the event is falsy', () => {
      component.renderedUF = false;
      const buildSpy = spyOn(component as any, 'buildWorkersComp');

      component.loadUFOnSelect(null);

      expect(buildSpy).not.toHaveBeenCalled();
    });
  });

  // verifies hasMandatoryField recursively detects unfilled mandatory user fields (including nested grid/group fields)
  describe('hasMandatoryField', () => {
    it('should return false for null or empty fields', () => {
      expect(component.hasMandatoryField(null)).toEqual(false);
      expect(component.hasMandatoryField([])).toEqual(false);
    });

    it('should return true when a mandatory field has no matching data entry', () => {
      component['extScreenData'] = { Data: [] } as any;

      expect(component.hasMandatoryField([{ Mandatory: true, FieldID: 'F1', Type: 'Text' }])).toEqual(true);
    });

    it('should return false when a mandatory field has data', () => {
      component['extScreenData'] = { Data: [{ FieldID: 'F1', DisplayValue: 'Value', LogicalValue: 'Value' }] } as any;

      expect(component.hasMandatoryField([{ Mandatory: true, FieldID: 'F1', Type: 'Text' }])).toEqual(false);
    });

    it('should recurse into nested Fields', () => {
      component['extScreenData'] = { Data: [] } as any;

      expect(
        component.hasMandatoryField([
          { Mandatory: false, FieldID: 'P1', Type: 'Group', Fields: [{ Mandatory: true, FieldID: 'F1', Type: 'Text' }] },
        ])
      ).toEqual(true);
    });
  });

  // verifies loadHelpDocument passes the correct legacy form name to HelpService
  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument with RiskManagement_WorkersComp', () => {
      component.loadHelpDocument();

      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('RiskManagement_WorkersComp');
    });
  });

  // verifies validateForm captures the selected document type then delegates to saveForm
  describe('validateForm', () => {
    it('should set documentGenerateSelected and call saveForm', () => {
      const saveFormSpy = spyOn(component, 'saveForm').and.callFake(() => Promise.resolve());

      component.validateForm('singleDocument');

      expect(component.documentGenerateSelected).toEqual('singleDocument');
      expect(saveFormSpy).toHaveBeenCalledWith(false);
    });
  });

  // verifies CountFiles returns 0 when the form is not yet built, and otherwise delegates to Filefunctions
  describe('CountFiles', () => {
    it('should return 0 when workersCompForm is not set', () => {
      component.workersCompForm = null;

      expect(component.CountFiles()).toEqual(0);
    });

    it('should count files when workersCompForm exists', () => {
      expect(component.CountFiles()).toBeDefined();
    });
  });

  // verifies AttachFiles delegates to the shared Filefunctions.AttachFile helper with the WC-specific form title
  describe('AttachFiles', () => {
    it('should invoke Filefunctions.AttachFile with the workersCompForm, inquiry flag, and title', () => {
      component.isInquiryMode = false;
      const attachFileSpy = spyOn(Filefunctions.prototype, 'AttachFile').and.callFake(() => null);

      component.AttachFiles();

      expect(attachFileSpy).toHaveBeenCalled();
      const callArgs = attachFileSpy.calls.mostRecent().args;
      expect(callArgs[0]).toBe(component.workersCompForm);
      expect(callArgs[2]).toBeFalse();
      expect(callArgs[3]).toEqual("Worker's Compensation");
    });
  });

  // verifies getDataToStore captures the full pill-storage snapshot (functionCode, employee, extScreenData, dirty state)
  describe('getDataToStore', () => {
    it('should return the storage entity with current state', () => {
      spyOn(component as any, 'buildWorkersComp').and.callFake(() => null);
      component.functionCode = 'WKCPE' as any;
      component.employeeOID = 42;
      component.employeeName = 'Doe, Jane';

      const result = (component as any).getDataToStore();

      expect(result.functionCode).toEqual('WKCPE' as any);
      expect(result.employeeOID).toEqual(42);
      expect(result.employeeName).toEqual('Doe, Jane');
    });

    it('should pull extScreenData from the child when present', () => {
      spyOn(component as any, 'buildWorkersComp').and.callFake(() => null);
      component.child = { theForm: component.workersCompForm, userFieldsData: () => ({ RootField: { Fields: [] } }) } as any;

      const result = (component as any).getDataToStore();

      expect(result.extScreenData).toBeTruthy();
    });

    // documentList is a control on workersCompForm, so buildWorkersComp's getRawValue() spread carries
    // the panel's rows onto the event and getDataToStore persists them with the pill — that is what
    // hydrateDocumentListRows later reads back.
    it('should carry the documentList rows into the stored snapshot', () => {
      const docArray = component['fb'].array([
        component['fb'].group({ DocumentOID: [9], DocumentComment: ['typed but unsaved'] }),
      ]);
      component.workersCompForm.setControl('documentList', docArray);
      component.isInquiryMode = false;

      const result = (component as any).getDataToStore();

      expect((result.workersComp as any).documentList?.length).toEqual(1);
      expect((result.workersComp as any).documentList[0].DocumentComment).toEqual('typed but unsaved');
    });

    // AB#1736153: persists the ngOnDestroy snapshot, not the live (already-reset) flag — getDataToStore
    // is called from super.ngOnDestroy(), which runs AFTER this component's own ngOnDestroy body has
    // already reset isDocumentSidebarEnabled to false.
    it('should persist documentSidebarState from lastDocumentStatus, not the live flag', () => {
      spyOn(component as any, 'buildWorkersComp').and.callFake(() => null);
      (component as any).lastDocumentStatus = true;
      component.isDocumentSidebarEnabled = false;

      const result = (component as any).getDataToStore();

      expect(result.documentSidebarState).toEqual(true);
    });

    it('should persist documentSidebarState as false when the panel was closed on destroy', () => {
      spyOn(component as any, 'buildWorkersComp').and.callFake(() => null);
      (component as any).lastDocumentStatus = false;

      const result = (component as any).getDataToStore();

      expect(result.documentSidebarState).toEqual(false);
    });
  });

  // ngOnDestroy snapshots isDocumentSidebarEnabled into lastDocumentStatus BEFORE resetting the live
  // flag, so a pill switch-away-and-back restores the panel's open/closed state (AB#1736153).
  describe('ngOnDestroy document-sidebar snapshot', () => {
    it('should snapshot isDocumentSidebarEnabled into lastDocumentStatus before resetting it', () => {
      component.isDocumentSidebarEnabled = true;

      component.ngOnDestroy();

      expect((component as any).lastDocumentStatus).toEqual(true);
      expect(component.isDocumentSidebarEnabled).toEqual(false);
    });

    it('should snapshot a closed panel as false when the panel was never opened', () => {
      component.isDocumentSidebarEnabled = false;

      component.ngOnDestroy();

      expect((component as any).lastDocumentStatus).toEqual(false);
    });
  });

  // initializePageTracking's storedData-restore branch sets the flag only — reopening here (before the
  // record is hydrated) is what caused the "panel opens but the list is empty" regression. The actual
  // reopen is deferred to registerForSidebarDocument(), called later from afterUserFieldsLoaded.
  describe('initializePageTracking document-sidebar restore', () => {
    it('should restore isDocumentSidebarEnabled from storedData without reopening the panel', () => {
      openItemsService.getItemIndexByProp.and.returnValue(0);
      spyOn(component, 'getStoredData').and.returnValue({
        functionCode: 'WKCPI',
        isInquiryMode: true,
        employeeOID: 99,
        workersCompOID: 100,
        workersComp: { ...mockWorkersComp, OID: 100 },
        employeeName: 'Restored, Employee',
        secureOverride: false,
        secureComments: false,
        extScreenData: { RootField: { Fields: [] } },
        invalidTabAndFields: new Map(),
        userfieldsClicked: false,
        isDirty: false,
        documentSidebarState: true,
      } as any);

      component['initializePageTracking']();

      expect(component.isDocumentSidebarEnabled).toEqual(true);
      expect(sidebarCommentsService.setDocumentSidebarStatus).not.toHaveBeenCalled();
    });

    it('should default isDocumentSidebarEnabled to false when storedData has no documentSidebarState', () => {
      openItemsService.getItemIndexByProp.and.returnValue(0);
      spyOn(component, 'getStoredData').and.returnValue({
        functionCode: 'WKCPI',
        isInquiryMode: true,
        employeeOID: 99,
        workersCompOID: 100,
        workersComp: { ...mockWorkersComp, OID: 100 },
        employeeName: 'Restored, Employee',
        secureOverride: false,
        secureComments: false,
        extScreenData: { RootField: { Fields: [] } },
        invalidTabAndFields: new Map(),
        userfieldsClicked: false,
        isDirty: false,
      } as any);

      component['initializePageTracking']();

      expect(component.isDocumentSidebarEnabled).toEqual(false);
    });
  });

  // buildDocumentContext runs from ngOnInit *before* initializePageTracking, so it must never replace an
  // existing documentList array — re-assigning an empty one on a pill re-entry would discard rows the
  // Documents panel had already built (AB#1711053).
  describe('buildDocumentContext', () => {
    it('should add the documentList array when it is absent', () => {
      component.workersCompForm.removeControl('documentList');

      component['buildDocumentContext']();

      expect(component.workersCompForm.get('documentList')).toBeTruthy();
      expect((component.workersCompForm.get('documentList') as UntypedFormArray).length).toEqual(0);
    });

    it('should keep the existing documentList array and its rows on a re-entry', () => {
      const existing = component['fb'].array([component['fb'].group({ DocumentOID: [9] })]);
      component.workersCompForm.setControl('documentList', existing);

      component['buildDocumentContext']();

      expect(component.workersCompForm.get('documentList')).toBe(existing);
      expect((component.workersCompForm.get('documentList') as UntypedFormArray).length).toEqual(1);
    });

    // WKCPE is employee-keyed, not non-patient-keyed: the employee OID travels in PatientOID and no
    // NonPatientName is sent, or the count query matches nothing.
    it('should scope the count query by the employee OID in PatientOID with no NonPatientName', () => {
      component.employeeOID = 42;

      component['buildDocumentContext']();

      expect(component.valueData.PatientOID).toEqual(42);
      expect((component.valueData as any).NonPatientName).toBeUndefined();
      expect(documentService.documentCount).toHaveBeenCalled();
    });
  });

  // hydrateDocumentListRows seeds one row slot per stored row so afterUserFieldsLoaded's patchValue can
  // put the values back — patchValue only patches array items that already have a control, so without
  // the seed a typed-but-unsaved DocumentComment is silently dropped when the pill is relaunched.
  describe('hydrateDocumentListRows', () => {
    const docArray = (): UntypedFormArray => component.workersCompForm.get('documentList') as UntypedFormArray;

    beforeEach(() => {
      component.workersCompForm.setControl('documentList', component['fb'].array([]));
    });

    it('should seed one row per stored documentList row', () => {
      component.workersCompEvent = {
        ...mockWorkersComp,
        documentList: [{ DocumentOID: 9, DocumentComment: 'one' }, { DocumentOID: 10, DocumentComment: 'two' }],
      } as any;

      component['hydrateDocumentListRows']();

      expect(docArray().length).toEqual(2);
    });

    it('should seed rows patchValue can hydrate (the stored comment survives the relaunch)', () => {
      component.workersCompEvent = {
        ...mockWorkersComp,
        documentList: [{ DocumentOID: 9, DocumentComment: 'typed but unsaved' }],
      } as any;

      component['hydrateDocumentListRows']();
      component.workersCompForm.patchValue(component.workersCompEvent as any);

      expect(docArray().at(0).get('DocumentComment').value).toEqual('typed but unsaved');
      expect(docArray().at(0).get('DocumentOID').value).toEqual(9);
    });

    it('should push one Files placeholder per stored attachment on the row', () => {
      component.workersCompEvent = {
        ...mockWorkersComp,
        documentList: [{ DocumentOID: 9, Files: [{ File: { OID: 1, Name: 'a.pdf' } }, { File: { OID: 2, Name: 'b.pdf' } }] }],
      } as any;

      component['hydrateDocumentListRows']();

      expect((docArray().at(0).get('Files') as UntypedFormArray).length).toEqual(2);
    });

    it('should leave the Files array empty when the stored row carries no attachments', () => {
      component.workersCompEvent = { ...mockWorkersComp, documentList: [{ DocumentOID: 9 }] } as any;

      component['hydrateDocumentListRows']();

      expect((docArray().at(0).get('Files') as UntypedFormArray).length).toEqual(0);
    });

    // DocumentListComponent clears and repopulates this array from the API when the panel opens, then
    // replays sessionStorage over it — seeding on top of a populated array would double the row count.
    it('should not seed when the panel has already populated the array', () => {
      component.workersCompForm.setControl(
        'documentList',
        component['fb'].array([component['fb'].group({ DocumentOID: [9] })])
      );
      component.workersCompEvent = {
        ...mockWorkersComp,
        documentList: [{ DocumentOID: 9 }, { DocumentOID: 10 }],
      } as any;

      component['hydrateDocumentListRows']();

      expect(docArray().length).toEqual(1);
    });

    it('should do nothing when the stored event carries no documentList', () => {
      component.workersCompEvent = { ...mockWorkersComp } as any;

      component['hydrateDocumentListRows']();

      expect(docArray().length).toEqual(0);
    });

    it('should not throw when the documentList control is missing entirely', () => {
      component.workersCompForm.removeControl('documentList');
      component.workersCompEvent = { ...mockWorkersComp, documentList: [{ DocumentOID: 9 }] } as any;

      expect(() => component['hydrateDocumentListRows']()).not.toThrow();
    });

    it('should be invoked from hydrateWorkersComp so a relaunched pill hydrates its document rows', () => {
      const hydrateDocSpy = spyOn(component as any, 'hydrateDocumentListRows').and.callFake(() => null);
      component.workersCompEvent = { ...mockWorkersComp } as any;

      component['hydrateWorkersComp']();

      expect(hydrateDocSpy).toHaveBeenCalled();
    });
  });

  // The grid recomputes its own sessionStorage key from the ids emitted here
  // (document-list.component.ts:269), so the host key must match or the pill cleanup clears the wrong
  // slot and the flush in finishSave reads nothing.
  describe('registerForSidebarDocument', () => {
    it('should derive a storageKey matching the key the document-list grid computes', () => {
      sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(true));
      component.employeeOID = 42;
      component.workersCompForm.get('OID').setValue(5);

      component.registerForSidebarDocument();

      expect(component.storageKey).toEqual('docList_42_0_5');
    });

    it('should push the live documentList control to the panel so edits land on this form', () => {
      sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(true));
      component.employeeOID = 42;
      component.workersCompForm.get('OID').setValue(5);
      component.workersCompForm.setControl('documentList', component['fb'].array([]));

      component.registerForSidebarDocument();

      const details = sidebarCommentsService.setDocumentDetails.calls.mostRecent().args[0];
      expect(details.documentList).toBe(component.workersCompForm.get('documentList'));
      expect(details.patientOID).toEqual(42);
      expect(details.encounterOID).toEqual(0);
      expect(details.formOID).toBeNull();
    });
  });
});
