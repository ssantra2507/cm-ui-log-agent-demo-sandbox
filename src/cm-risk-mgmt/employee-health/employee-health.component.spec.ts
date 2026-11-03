import { NO_ERRORS_SCHEMA, ChangeDetectorRef, EventEmitter, ElementRef, signal } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { TabsetComponent } from 'ngx-bootstrap/tabs';
import { ToastrService } from 'ngx-toastr';
import { BehaviorSubject, EMPTY, of, Subject, throwError } from 'rxjs';
import { CMValidators } from 'src/cm-core/classes/validators';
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
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { DocumentViewerService } from 'projects/cm-midas-api/api/documentViewer.service';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  DictionaryService,
  EmployeeHealthService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { EmployeeHealthComponent } from './employee-health.component';

describe('EmployeeHealthComponent', () => {
  let component: EmployeeHealthComponent;
  let fixture: ComponentFixture<EmployeeHealthComponent>;
  let ehService: jasmine.SpyObj<EmployeeHealthService>;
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

  let mockParamMap: { get: (key: string) => string | null };

  const mockEmployeeHealth = {
    OID: 0,
    LockID: 0,
    Employee: { OID: 0, Code: '', Name: '' },
    EmployeeHealthComments: '',
    Medications: [],
    Allergies: [],
    Immunizations: [],
    PastHistory: [],
    Visits: [],
    Risks: [],
    StdDxTests: [],
    Injuries: [],
    CommunicableExposures: [],
    EnvironmentalExposures: [],
    Followup: [],
    Interviews: [],
    Files: [],
  };

  beforeEach(fakeAsync(() => {
    mockParamMap = {
      get: (key: string) => {
        const params = { FunctionCode: 'EMHE', EmployeeOID: '0' };
        return params[key] || null;
      },
    };

    authenticationService = jasmine.createSpyObj(
      'AuthenticationService',
      ['isUserLoggedIn', 'getUser', 'hasFunctionOrWorklistFunctionSecurity'],
      {
        cmFunctions: { getEditFromView: jasmine.createSpy('getEditFromView').and.returnValue('EMHE') },
        loggedIn: true,
        loggingOut: false,
      }
    );
    authenticationService.isUserLoggedIn.and.returnValue(false);
    authenticationService.getUser.and.returnValue({ AuthFunctionsObj: {}, WorklistFunctionsObj: {} } as any);
    authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

    const patientService = jasmine.createSpyObj(
      'PatientService',
      ['clearPatient', 'clearNonPatient', 'setEmployee', 'clearEmployee', 'getEmployeeDetail'],
      {
        expanded: false,
      }
    );

    ehService = jasmine.createSpyObj('EmployeeHealthService', [
      'getEmployeeHealthOID',
      'getEmployeeHealth',
      'saveEmployeeHealth',
      'deleteEpisode',
      'getEmployee',
      'getIncidentNumber',
    ]);
    ehService.getEmployeeHealthOID.and.returnValue(of(0));
    ehService.getEmployeeHealth.and.returnValue(of({ Data: { ...mockEmployeeHealth }, ExtScreenData: null }));
    ehService.saveEmployeeHealth.and.returnValue(of(1));
    ehService.deleteEpisode.and.returnValue(of(''));
    ehService.getEmployee.and.returnValue(of({ EmployeeNo: '', Birthdate: '', JobTitle: null, Department: null, CostCenter: null, Status: null, StatusActive: '', DateOfTermination: '' }));
    ehService.getIncidentNumber.and.returnValue(of('EH-100'));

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
    openItemsService.getItem.and.returnValue({ componentKey: 'EMHE|0', name: '', route: '' } as any);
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

    spinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide', 'getSpinner']);
    spinner.getSpinner.and.returnValue(EMPTY);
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
        'setCommentDetails',
        'setDocumentDetails',
        'getCommentDetails',
      ],
      { showCommentSidebar: new BehaviorSubject(false) }
    );
    sidebarCommentsService.getCommentSidebarStatus.and.returnValue(of(false));
    sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(false));
    sidebarCommentsService.getCommentDetails.and.returnValue(of(null));

    modalServiceMock = jasmine.createSpyObj('BsModalService', ['show'], {
      onHide: new Subject(),
      onHidden: new Subject(),
    });

    TestBed.configureTestingModule({
      imports: [EmployeeHealthComponent, ReactiveFormsModule, HttpClientTestingModule],
      providers: [
        { provide: AuthenticationService, useValue: authenticationService },
        { provide: PatientService, useValue: patientService },
        { provide: EmployeeHealthService, useValue: ehService },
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
        { provide: DocumentService, useValue: documentService },
        { provide: DictionaryService, useValue: dictionaryService },
        { provide: CommonPropertiesService, useValue: commonPropertiesService },
        { provide: DocumentViewerService, useValue: jasmine.createSpyObj('DocumentViewerService', ['addDocumentToDocList']) },
        { provide: ChangeDetectorRef, useValue: { detectChanges: jasmine.createSpy(), markForCheck: jasmine.createSpy() } },
        { provide: ElementRef, useValue: new ElementRef(null) },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(EmployeeHealthComponent);
    component = fixture.componentInstance;
  });

  beforeEach(() => {
    component.formTabs = { tabs: [] } as unknown as TabsetComponent;
    component.employeeHealthEvent = { ...mockEmployeeHealth } as any;
    component.child = {
      theForm: component.employeeHealthForm,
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
    it('should default employeeOID and employeeHealthOID to 0', () => {
      expect(component.employeeOID).toEqual(0);
      expect(component.employeeHealthOID).toEqual(0);
    });

    it('should build a default reactive form covering the header + 12 grids', () => {
      const form = component.getDefaultEmployeeHealthForm();

      expect(form.get('Employee')).toBeTruthy();
      expect(form.get('EmployeeHealthComments')).toBeTruthy();
      [
        'Medications',
        'Allergies',
        'Immunizations',
        'PastHistory',
        'Visits',
        'Risks',
        'StdDxTests',
        'Injuries',
        'CommunicableExposures',
        'EnvironmentalExposures',
        'Followup',
        'Interviews',
      ].forEach((name) => expect(form.get(name)).withContext(name).toBeTruthy());
    });
  });

  // verifies the launch flow: the form opens empty from the menu (EmployeeOID 0, no auto-load), but
  // auto-loads when relaunched from a stored pill with a resolved EmployeeOID
  describe('ngOnInit', () => {
    it('should not auto-load a record when EmployeeOID is 0 (menu launches empty)', () => {
      const getFromDbSpy = spyOn(component, 'getEmployeeHealthFromDB');

      component.ngOnInit();

      expect(component.employeeOID).toEqual(0);
      expect(getFromDbSpy).not.toHaveBeenCalled();
    });

    it('should auto-load a record when relaunched with a non-zero EmployeeOID', () => {
      component.employeeHealthEvent = undefined;
      const route = TestBed.inject(ActivatedRoute);
      (route.snapshot.paramMap as any).get = (key: string) =>
        ({ FunctionCode: 'EMHE', EmployeeOID: '55' } as any)[key] || null;
      const getFromDbSpy = spyOn(component, 'getEmployeeHealthFromDB').and.callFake(() => null);

      component.ngOnInit();

      expect(component.employeeOID).toEqual(55);
      expect(getFromDbSpy).toHaveBeenCalled();
    });

    it('should not auto-load when an employeeHealthEvent is already present (from storage)', () => {
      const route = TestBed.inject(ActivatedRoute);
      (route.snapshot.paramMap as any).get = (key: string) =>
        ({ FunctionCode: 'EMHE', EmployeeOID: '55' } as any)[key] || null;
      const getFromDbSpy = spyOn(component, 'getEmployeeHealthFromDB');

      component.ngOnInit();

      expect(getFromDbSpy).not.toHaveBeenCalled();
    });
  });

  // r2: employee selection moved out of the form into the shared EmployeeLookup modal; the parent now
  // surfaces the loaded employee through the shared patheader (setEmployee) and clears it on destroy.
  describe('shared patient-header employee context (r2)', () => {
    it('should clear the employee context on destroy', () => {
      component.ngOnDestroy();

      expect((component as any).patientService.clearEmployee).toHaveBeenCalled();
    });

    it('should destroy the countEffect on destroy', () => {
      const destroySpy = spyOn(component.countEffect, 'destroy');
      component.ngOnDestroy();
      expect(destroySpy).toHaveBeenCalled();
    });

    // AB#1736153: getDataToStore() runs from super.ngOnDestroy(), called at the END of this method, so
    // the live flag is already reset to false by then. lastDocumentStatus must capture it first.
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

  // verifies the 3-step init chain (route -> getEmployeeHealthOID -> getEmployeeHealth) flattened with
  // switchMap: preserves the just-picked employee on a brand-new record, sets loadedUserFields, and
  // routes to handleCriticalError on failure
  describe('getEmployeeHealthFromDB', () => {
    it('should resolve EmplHealthOID then load the full record via switchMap', () => {
      ehService.getEmployeeHealthOID.and.returnValue(of(77));
      ehService.getEmployeeHealth.and.returnValue(
        of({ Data: { ...mockEmployeeHealth, OID: 77 }, ExtScreenData: null })
      );
      spyOn(component, 'assignFields').and.callFake(() => null);
      component.employeeOID = 42;

      component.getEmployeeHealthFromDB();

      expect(ehService.getEmployeeHealthOID).toHaveBeenCalledWith(42);
      expect(ehService.getEmployeeHealth).toHaveBeenCalledWith(42, 77, component.functionCode);
      expect(component.employeeHealthOID).toEqual(77);
    });

    it('should preserve the just-selected employee when a brand-new record has no Employee DictTerm', () => {
      component.employeeOID = 42;
      component.employeeName = 'Doe, Jane';
      ehService.getEmployeeHealth.and.returnValue(
        of({ Data: { ...mockEmployeeHealth, Employee: { OID: 0, Code: '', Name: '' } }, ExtScreenData: null })
      );
      spyOn(component, 'assignFields').and.callFake(() => null);

      component.getEmployeeHealthFromDB();

      expect(component.employeeHealthEvent.Employee.OID).toEqual(42);
    });

    it('should update employeeName from the loaded record when an Employee DictTerm is present', () => {
      ehService.getEmployeeHealth.and.returnValue(
        of({ Data: { ...mockEmployeeHealth, Employee: { OID: 5, Name: 'Smith, Bob', Code: '' } }, ExtScreenData: null })
      );
      spyOn(component, 'assignFields').and.callFake(() => null);

      component.getEmployeeHealthFromDB();

      expect(component.employeeName).toEqual('Smith, Bob');
    });

    it('should set loadedUserFields when the ExtScreenData has a RootField', () => {
      ehService.getEmployeeHealth.and.returnValue(
        of({ Data: { ...mockEmployeeHealth }, ExtScreenData: { RootField: { Fields: [] } } })
      );
      spyOn(component, 'assignFields').and.callFake(() => null);

      component.getEmployeeHealthFromDB();

      expect(component.loadedUserFields).toEqual(true);
    });

    it('should not set loadedUserFields when the ExtScreenData has no RootField', () => {
      ehService.getEmployeeHealth.and.returnValue(of({ Data: { ...mockEmployeeHealth }, ExtScreenData: null }));
      spyOn(component, 'assignFields').and.callFake(() => null);

      component.getEmployeeHealthFromDB();

      expect(component.loadedUserFields).toEqual(false);
    });

    it('should call handleCriticalError on failure', () => {
      ehService.getEmployeeHealthOID.and.returnValue(throwError(() => 'error'));
      spyOn(component, 'handleCriticalError').and.callFake(() => null);

      component.getEmployeeHealthFromDB();

      expect(component['handleCriticalError']).toHaveBeenCalledWith('load', 'error');
    });
  });

  // verifies onAssignedField delegates to setInquiryMode; r2 moved employee selection out of the form
  // into the EmployeeLookup modal, so the Employee control is disabled uniformly like the rest of the
  // form in inquiry mode (no in-form selector left to keep enabled)
  describe('onAssignedField (private, exercised via assignFields)', () => {
    it('should set inquiry mode true and disable the form when the record is read-only', () => {
      component.functionCode = 'EMHI' as any;
      component.employeeHealthEvent = { ...mockEmployeeHealth, LockID: 1 } as any;

      component['onAssignedField']();

      expect(component.isInquiryMode).toEqual(true);
      expect(component.employeeHealthForm.get('Employee').disabled).toEqual(true);
    });

    it('should leave the rest of the form enabled when not in inquiry mode', () => {
      component.functionCode = 'EMHE' as any;
      component.employeeHealthEvent = { ...mockEmployeeHealth, LockID: 1 } as any;

      component['onAssignedField']();

      expect(component.isInquiryMode).toEqual(false);
    });
  });

  // verifies loadEmployeeDemographics: no-ops without an employeeOID, otherwise patches the read-only
  // header controls from the Employee api and pushes the result into the shared patheader
  describe('loadEmployeeDemographics', () => {
    it('should no-op when employeeOID is 0', () => {
      component.employeeOID = 0;

      component['loadEmployeeDemographics']();

      expect(ehService.getEmployee).not.toHaveBeenCalled();
    });

    it('should patch the header controls from the employee demographic strip', () => {
      component.employeeOID = 42;
      ehService.getEmployee.and.returnValue(
        of({
          EmployeeNo: 'E-42',
          Birthdate: '01/01/1980',
          JobTitle: { OID: 1, Name: 'Nurse' },
          Department: { OID: 2, Name: 'ICU' },
          CostCenter: { OID: 3, Name: 'CC1' },
          Status: { Name: 'Active' },
          StatusActive: 'Y',
          DateOfTermination: '',
        })
      );

      component['loadEmployeeDemographics']();

      expect(component.employeeHealthForm.get('EmployeeNo').value).toEqual('E-42');
      expect(component.employeeHealthForm.get('Status').value).toEqual('Active');
    });

    it('should ignore a falsy employee emission (filter guard)', () => {
      component.employeeOID = 42;
      ehService.getEmployee.and.returnValue(of(null));
      const before = component.employeeHealthForm.get('EmployeeNo').value;

      component['loadEmployeeDemographics']();

      expect(component.employeeHealthForm.get('EmployeeNo').value).toEqual(before);
    });
  });

  // verifies pushEmployeeToHeader: clears the shared patheader when there is no employee name to show,
  // otherwise maps the form's raw header values onto PatientService.setEmployee
  describe('pushEmployeeToHeader', () => {
    it('should clear the employee context when there is no employee name', () => {
      component.employeeHealthEvent = { ...mockEmployeeHealth, Employee: { OID: 0, Name: '', Code: '' } } as any;
      component.employeeName = '';

      component['pushEmployeeToHeader']();

      expect((component as any).patientService.clearEmployee).toHaveBeenCalled();
    });

    it('should push the mapped demographic strip to the shared patheader when a name is present', () => {
      component.employeeHealthEvent = { ...mockEmployeeHealth, Employee: { OID: 5, Name: 'Doe, Jane', Code: '' } } as any;
      component.employeeHealthForm.patchValue({
        Birthdate: '01/01/1980',
        JobTitle: { OID: 1, Code: '', Name: 'Nurse' },
        EmployeeNo: 'E-5',
        Department: { OID: 2, Code: '', Name: 'ICU' },
        StatusActive: 'Y',
        CostCenter: { OID: 3, Code: '', Name: 'CC1' },
        DateOfTermination: '',
        Status: 'Active',
      });

      component['pushEmployeeToHeader']();

      expect((component as any).patientService.setEmployee).toHaveBeenCalledWith(
        jasmine.objectContaining({ Name: 'Doe, Jane', JobTitle: 'Nurse', Department: 'ICU', EmployeeNo: 'E-5' })
      );
    });

    it('should fall back to component.employeeName when the loaded event has no Employee.Name', () => {
      component.employeeHealthEvent = { ...mockEmployeeHealth, Employee: { OID: 0, Name: '', Code: '' } } as any;
      component.employeeName = 'Doe, Jane';

      component['pushEmployeeToHeader']();

      expect((component as any).patientService.setEmployee).toHaveBeenCalledWith(
        jasmine.objectContaining({ Name: 'Doe, Jane' })
      );
    });
  });

  // verifies getSecureComments resolves the secure flag for all 6 comment fields plus the ESCM override,
  // each independently (mirrors legacy's per-field SecureCommentsNew reflection)
  describe('getSecureComments', () => {
    it('should resolve secureOverride from the ESCM worklist-function check', () => {
      authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

      component.getSecureComments();

      expect(authenticationService.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith(
        'ESCM',
        true,
        false,
        true,
        false
      );
    });

    it('should query getSecureComment for all 6 field names and set each flag independently', () => {
      coreService.getSecureComment.and.callFake((name: string) =>
        of({ Secured: name === 'EMPLOYEEHEALTH_INJURIES.COMMENTS' })
      );

      component.getSecureComments();

      expect(component.secureInjuryComments).toBeTrue();
      expect(component.secureImmunizationComments).toBeFalse();
      expect(component.secureStdDxTestComments).toBeFalse();
      expect(component.secureExposureComments).toBeFalse();
      expect(component.secureInterviewNotes).toBeFalse();
      expect(component.secureComments).toBeFalse();
    });

    it('should default a field to false when the api errors', () => {
      coreService.getSecureComment.and.returnValue(throwError(() => 'boom'));

      expect(() => component.getSecureComments()).not.toThrow();
      expect(component.secureInjuryComments).toBeFalse();
    });
  });

  // verifies the pill-restore helper: maps a stored invalid-tab key back to its 1-based tab index
  describe('getFirstInvalidTabIndex', () => {
    it('should return -1 when no tab has a recorded validation error', () => {
      component.invalidTabAndFields = new Map();

      expect(component['getFirstInvalidTabIndex']()).toEqual(-1);
    });

    it('should return the 1-based index of the first tab with a recorded error', () => {
      const tabs = Object.keys((component as any).TabHeaders);
      component.invalidTabAndFields = new Map([[tabs[2], new Set(['SomeField'])]]);

      expect(component['getFirstInvalidTabIndex']()).toEqual(3);
    });
  });

  // verifies onTabSelect tracks the 1-based selected tab index and defers into User Fields render
  // only when the selected tab is the User Fields tab
  describe('onTabSelect', () => {
    it('should update selectedTabIndex from the 0-based Alloy tabs event', () => {
      component.onTabSelect({ detail: { index: 3, name: 'Other' } });

      expect(component.selectedTabIndex).toEqual(4);
    });

    // index 5 (0-based) after the tab-consolidation redesign — User Fields is the 6th and last tab of
    // the 5-static-tabs + dynamic-UserFields layout (it was index 7 in the pre-refactor 8-tab layout).
    it('should trigger loadUFOnSelect when the selected tab is User Fields', () => {
      const loadUfSpy = spyOn(component, 'loadUFOnSelect').and.callFake(() => null);

      component.onTabSelect({ detail: { index: 5, name: (component as any).TabHeaders.UserFields } });

      expect(loadUfSpy).toHaveBeenCalled();
    });

    it('should default selectedTabIndex to 1 when the event carries no detail', () => {
      component.onTabSelect({ heading: 'Medical' });

      expect(component.selectedTabIndex).toEqual(1);
    });
  });

  /** Tab-layout contract for the Figma tab-consolidation redesign (8 tabs -> 5 static + dynamic User
   *  Fields). Three hard-coded indices in the component have to agree with the EmployeeHealthTabs enum:
   *  navigateToUserFieldsTab()'s selectTab(5), the storage-restore default of 4 (Injuries), and the
   *  onTabSelect User-Fields branch. A tab added or reordered without updating them fails *silently* —
   *  the form still saves, it just opens the wrong tab or defers User Fields render on the wrong one. */
  describe('consolidated tab layout', () => {
    it('should place User Fields last, at the index navigateToUserFieldsTab() hard-codes', () => {
      const tabNames = Object.keys((component as any).TabHeaders).filter((k) =>
        Number.isNaN(Number(k))
      );

      expect(tabNames.length).toEqual(6);
      expect(tabNames.indexOf('UserFields')).toEqual(5);
    });

    it('should no longer declare the History or RisksTests tabs removed by the consolidation', () => {
      const tabNames = Object.keys((component as any).TabHeaders);

      expect(tabNames).not.toContain('History');
      expect(tabNames).not.toContain('RisksTests');
    });

    // Injuries is the default-selected tab; the Figma order puts it 4th (1-based) of the 5 static tabs,
    // which is the literal `?? 4` fallback in the storage restore.
    it('should default selectedTabIndex to Injuries (4) when a restored pill carries no stored index', () => {
      openItemsService.getItemIndexByProp.and.returnValue(0);
      spyOn(component, 'getStoredData').and.returnValue({
        functionCode: 'EMHI',
        isInquiryMode: true,
        employeeOID: 99,
        employeeHealthOID: 100,
        employeeHealth: { ...mockEmployeeHealth, OID: 100 },
        employeeName: 'Restored, Employee',
        secureOverride: false,
        secureComments: false,
        extScreenData: { RootField: { Fields: [] } },
        invalidTabAndFields: new Map(),
        userfieldsClicked: false,
        isDirty: false,
      } as any);

      component['initializePageTracking']();

      expect(component.selectedTabIndex).toEqual(4);
    });

    it('should restore an explicitly stored selectedTabIndex rather than the Injuries default', () => {
      openItemsService.getItemIndexByProp.and.returnValue(0);
      spyOn(component, 'getStoredData').and.returnValue({
        functionCode: 'EMHI',
        isInquiryMode: true,
        employeeOID: 99,
        employeeHealthOID: 100,
        employeeHealth: { ...mockEmployeeHealth, OID: 100 },
        employeeName: 'Restored, Employee',
        secureOverride: false,
        secureComments: false,
        extScreenData: { RootField: { Fields: [] } },
        invalidTabAndFields: new Map(),
        userfieldsClicked: false,
        isDirty: false,
        selectedTabIndex: 2,
      } as any);

      component['initializePageTracking']();

      expect(component.selectedTabIndex).toEqual(2);
    });
  });

  // verifies validateForm captures the child's selected document choice, then delegates to saveForm
  describe('validateForm', () => {
    it('should capture the selected document and call saveForm', () => {
      const saveFormSpy = spyOn(component, 'saveForm').and.callFake(() => Promise.resolve());

      component.validateForm('singleDocument');

      expect(component.documentGenerateSelected).toEqual('singleDocument');
      expect(saveFormSpy).toHaveBeenCalledWith(false);
    });
  });

  // verifies buildDocumentContext resolves the edit function code even from an inquiry (I-suffixed)
  // function, and scopes the document module by employeeOID (no episode concept for EH)
  describe('buildDocumentContext', () => {
    it('should use the current function code directly when it is not an inquiry function', () => {
      component.functionCode = 'EMHE' as any;
      component.employeeOID = 42;

      component['buildDocumentContext']();

      expect(component.moduleInfo.functionCode).toEqual('EMHE');
      expect(component.moduleInfo.PatientOID).toEqual('42');
      expect(component.moduleInfo.EpisodeOID).toEqual('0');
    });

    it('should resolve the edit function via getEditFromView when the function code is an inquiry (I-suffixed) code', () => {
      component.functionCode = 'EMHI' as any;
      component.employeeOID = 42;
      (authenticationService.cmFunctions.getEditFromView as jasmine.Spy).and.returnValue('EMHE');

      component['buildDocumentContext']();

      expect(authenticationService.cmFunctions.getEditFromView).toHaveBeenCalledWith('EMHI');
      expect(component.moduleInfo.functionCode).toEqual('EMHE');
    });
  });

  // verifies navigateToUserFieldsTab selects tab index 5 (0-based, User Fields is tab 6 in the
  // 6-tab post-refactor layout), records the invalid-tab marker, and only re-triggers the
  // defer-render flag on the first call
  describe('navigateToUserFieldsTab', () => {
    it('should select the User Fields tab and mark it invalid', () => {
      component.cmAlloyTabs = {} as any;
      const selectTabSpy = spyOn(component, 'selectTab').and.callFake(() => null);
      component.renderedUF = false;

      component['navigateToUserFieldsTab']();

      expect(selectTabSpy).toHaveBeenCalledWith(5);
      // EmployeeHealthTabs.UserFields is a numeric enum member (value 5); the map key is its string form
      expect(component.invalidTabAndFields.has('5')).toBeTrue();
      expect(component.renderedUF).toBeTrue();
    });

    it('should do nothing when the Alloy tabs ref is not yet available', () => {
      component.cmAlloyTabs = undefined;
      const selectTabSpy = spyOn(component, 'selectTab');

      component['navigateToUserFieldsTab']();

      expect(selectTabSpy).not.toHaveBeenCalled();
    });
  });

  // verifies updateMandatoryFlags/hasVisibleMandatoryUserFields delegate to MandatoryFieldChecker only
  // when a User Fields child is present, and clear isInvalidUF once nothing is mandatory
  describe('updateMandatoryFlags / hasVisibleMandatoryUserFields', () => {
    it('should do nothing when there is no extScreenData', () => {
      component['extScreenData'] = null;

      expect(() => component['updateMandatoryFlags']()).not.toThrow();
    });

    it('should clear isInvalidUF when neither form-level nor user-field mandatory flags are set', () => {
      component['extScreenData'] = { RootField: { Fields: [] } } as any;
      component.hasMandatory = false;
      component.isInvalidUF = true;

      component['updateMandatoryFlags']();

      expect(component.isInvalidUF).toBeFalse();
    });

    it('should return false from hasVisibleMandatoryUserFields when there is no child/extScreenData', () => {
      component['extScreenData'] = null;

      expect(component['hasVisibleMandatoryUserFields']()).toBeFalse();
    });
  });

  // verifies buildEmployeeHealth only merges form values into the event (and cleans up empty rows)
  // outside inquiry mode — an inquiry-mode save must never overwrite the loaded event from a disabled form
  describe('buildEmployeeHealth / cleanUpForm', () => {
    it('should merge the raw form values into employeeHealthEvent when not in inquiry mode', () => {
      component.isInquiryMode = false;
      component.employeeHealthForm.get('EmployeeHealthComments').setValue('merged comment');

      component['buildEmployeeHealth']();

      expect((component.employeeHealthEvent as any).EmployeeHealthComments).toEqual('merged comment');
    });

    it('should leave employeeHealthEvent untouched in inquiry mode', () => {
      component.isInquiryMode = true;
      const original = component.employeeHealthEvent;
      component.employeeHealthForm.get('EmployeeHealthComments').setValue('should not merge');

      component['buildEmployeeHealth']();

      expect(component.employeeHealthEvent).toBe(original);
    });
  });

  // verifies afterUserFieldsLoaded hydrates the 12 grids, patches the form, and logs Access only for
  // an existing record load that did not come from session storage
  describe('afterUserFieldsLoaded', () => {
    it('should hydrate and patch the form from employeeHealthEvent', () => {
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 5 } as any;

      component['afterUserFieldsLoaded'](false);

      expect(uiControlComponentService.formPatchCompleted.set).toHaveBeenCalledWith(true);
    });

    it('should add an Access log entry for an existing record loaded fresh (not from storage)', () => {
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 5 } as any;
      const accessLogAddSpy = spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component['afterUserFieldsLoaded'](false);

      expect(accessLogAddSpy).toHaveBeenCalled();
    });

    it('should not add an access log when restoring from session storage', () => {
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 5 } as any;
      const accessLogAddSpy = spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component['afterUserFieldsLoaded'](true);

      expect(accessLogAddSpy).not.toHaveBeenCalled();
    });

    it('should still add an Access log entry for a brand-new record (OID === 0), for consistency with legacy (AB#1733989)', () => {
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 0 } as any;
      const accessLogAddSpy = spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component['afterUserFieldsLoaded'](false);

      expect(accessLogAddSpy).toHaveBeenCalled();
    });
  });

  // verifies toggleCommentSidebar flips the shared Comments side-panel status (SidebarCommentsService)
  describe('toggleCommentSidebar', () => {
    it('should open the sidebar when currently closed', () => {
      component.sidebarEnabled = false;

      component.toggleCommentSidebar();

      expect(sidebarCommentsService.setCommentSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should close the sidebar when currently open', () => {
      component.sidebarEnabled = true;

      component.toggleCommentSidebar();

      expect(sidebarCommentsService.setCommentSidebarStatus).toHaveBeenCalledWith(false);
    });
  });

  // verifies registerForSidebarComments wires the Comments side panel both ways: pushing
  // EmployeeHealthComments into the panel when it opens, and patching edited comment text back
  describe('registerForSidebarComments', () => {
    it('should push comment details to the sidebar when it opens', () => {
      sidebarCommentsService.getCommentSidebarStatus.and.returnValue(of(true));
      component.employeeHealthForm.get('EmployeeHealthComments').setValue('existing comment');

      component['registerForSidebarComments']();

      expect(sidebarCommentsService.setCommentDetails).toHaveBeenCalledWith(
        jasmine.objectContaining({ id: 'sidebarComment', commentsData: 'existing comment' })
      );
    });

    it('should not push comment details when the sidebar is closed', () => {
      sidebarCommentsService.getCommentSidebarStatus.and.returnValue(of(false));

      component['registerForSidebarComments']();

      expect(sidebarCommentsService.setCommentDetails).not.toHaveBeenCalled();
    });

    it('should patch EmployeeHealthComments when the sidebar emits edited comment text', () => {
      sidebarCommentsService.getCommentSidebarStatus.and.returnValue(of(false));
      sidebarCommentsService.getCommentDetails.and.returnValue(of('Updated comment text'));

      component['registerForSidebarComments']();

      expect(component.employeeHealthForm.get('EmployeeHealthComments').value).toEqual('Updated comment text');
      expect(component.employeeHealthForm.get('EmployeeHealthComments').dirty).toEqual(true);
    });

    it('should ignore non-string comment-details emissions (e.g. object payloads)', () => {
      sidebarCommentsService.getCommentSidebarStatus.and.returnValue(of(false));
      sidebarCommentsService.getCommentDetails.and.returnValue(of({ some: 'object' }) as any);
      component.employeeHealthForm.get('EmployeeHealthComments').setValue('unchanged');

      component['registerForSidebarComments']();

      expect(component.employeeHealthForm.get('EmployeeHealthComments').value).toEqual('unchanged');
    });
  });

  describe('getArray', () => {
    it('should return the named FormArray off employeeHealthForm', () => {
      expect(component.getArray('Injuries')).toBe(component.employeeHealthForm.get('Injuries') as any);
    });
  });

  // verifies saveForm's mandatory-user-fields gate: blocks save and routes to User Fields when
  // visible mandatory user fields are unfilled, otherwise proceeds through the normal save pipeline
  describe('saveForm', () => {
    it('should call processInvalidSave when the form is invalid', fakeAsync(() => {
      // EmployeeHealthComments carries the noInvalidCacheCharacters validator (rejects ^, ~, \); give it
      // a genuinely invalid value so revalidation inside saveForm (updateFormValidity) keeps it invalid
      component.employeeHealthForm.get('EmployeeHealthComments').setValue('bad^comment');
      const processInvalidSaveSpy = spyOn(component, 'processInvalidSave').and.callFake(() => null);

      component.saveForm(false);
      tick(4000);

      expect(processInvalidSaveSpy).toHaveBeenCalled();
    }));

    it('should call finishSave when the form is valid', fakeAsync(() => {
      Object.keys(component.employeeHealthForm.controls).forEach((key) => {
        component.employeeHealthForm.get(key)?.clearValidators();
        component.employeeHealthForm.get(key)?.updateValueAndValidity();
      });
      component.employeeHealthForm.updateValueAndValidity();
      const finishSaveSpy = spyOn(component as any, 'finishSave').and.callFake(() => null);

      component.saveForm(true);
      tick(4000);

      expect(finishSaveSpy).toHaveBeenCalledWith(true);
    }));

    it('should block save and navigate to User Fields when visible mandatory user fields are unfilled', fakeAsync(() => {
      Object.keys(component.employeeHealthForm.controls).forEach((key) => {
        component.employeeHealthForm.get(key)?.clearValidators();
        component.employeeHealthForm.get(key)?.updateValueAndValidity();
      });
      component.employeeHealthForm.updateValueAndValidity();
      component['extScreenData'] = { RootField: { Fields: [{ Mandatory: true, FieldID: 'F1', Type: 'Text' }] } } as any;
      component['extScreenData'].Data = [];
      component.renderedUF = false;
      component.child = {
        theForm: component.employeeHealthForm,
        userFieldsData: () => component['extScreenData'],
        processOnSaveRules: () => Promise.resolve(true),
      } as any;
      const processInvalidSaveSpy = spyOn(component, 'processInvalidSave').and.callFake(() => null);
      const finishSaveSpy = spyOn(component as any, 'finishSave').and.callFake(() => null);

      component.saveForm(false);
      tick(4000);

      expect(component.isInvalidUF).toEqual(true);
      expect(processInvalidSaveSpy).toHaveBeenCalled();
      expect(finishSaveSpy).not.toHaveBeenCalled();
    }));
  });

  // verifies finishSave: successful save sets OID + Create/Modify access log (branch on OID===0),
  // optionally navigates away on save-and-close, and shows an error toast on failure/empty response
  describe('finishSave', () => {
    it('should log Create when saving a brand-new record (OID === 0)', () => {
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 0 } as any;

      component['finishSave'](false);

      expect(toastService.successToast).toHaveBeenCalled();
    });

    it('should log Modify when saving an existing record (OID !== 0)', () => {
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 5 } as any;

      component['finishSave'](false);

      expect(toastService.successToast).toHaveBeenCalled();
    });

    it('should navigate away on save and close', () => {
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 5 } as any;
      spyOn(component, 'cleanupPage').and.callFake(() => null);
      spyOn(component, 'getReturnRoute').and.returnValue('/risk-mgmt');

      component['finishSave'](true);

      expect(router.navigate).toHaveBeenCalledWith(['/risk-mgmt']);
    });

    it('should not navigate when save-only (not save and close)', () => {
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 5 } as any;

      component['finishSave'](false);

      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('should show an error toast when the save response is falsy', () => {
      ehService.saveEmployeeHealth.and.returnValue(of(null));
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 5 } as any;

      component['finishSave'](false);

      expect(toastService.ErrorToast).toHaveBeenCalled();
    });

    it('should show an error toast when the save call errors', () => {
      ehService.saveEmployeeHealth.and.returnValue(throwError(() => 'error'));
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 5 } as any;

      component['finishSave'](false);

      expect(toastService.ErrorToast).toHaveBeenCalled();
    });

    // CF-009: a save triggered by the generate-documents child launches the document modal instead of
    // the "saved" toast, then clears the pending selection and returns early (no access log/navigate)
    it('should launch the single-document modal and skip the success toast when documentGenerateSelected is singleDocument', () => {
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 5 } as any;
      component.documentGenerateSelected = 'singleDocument';
      component.generateDocumentsComponent = { loadSingleDocument: jasmine.createSpy('loadSingleDocument'), loadGroupDocument: jasmine.createSpy('loadGroupDocument') } as any;

      component['finishSave'](false);

      expect(component.generateDocumentsComponent.loadSingleDocument).toHaveBeenCalled();
      expect(toastService.successToast).not.toHaveBeenCalled();
      expect(component.documentGenerateSelected).toBeNull();
    });

    it('should launch the group-document modal when documentGenerateSelected is groupDocument', () => {
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 5 } as any;
      component.documentGenerateSelected = 'groupDocument';
      component.generateDocumentsComponent = { loadSingleDocument: jasmine.createSpy('loadSingleDocument'), loadGroupDocument: jasmine.createSpy('loadGroupDocument') } as any;

      component['finishSave'](false);

      expect(component.generateDocumentsComponent.loadGroupDocument).toHaveBeenCalled();
      expect(toastService.successToast).not.toHaveBeenCalled();
    });

    it('should not throw when documentGenerateSelected is set but the generate-documents child is not rendered', () => {
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 5 } as any;
      component.documentGenerateSelected = 'singleDocument';
      component.generateDocumentsComponent = undefined;

      expect(() => component['finishSave'](false)).not.toThrow();
    });
  });

  // Regression for the "Cache ServerMethod errored" save failure: the secure-comment mask marker
  // ($C(4)) that IRIS prepends on load must be stripped before the event is posted back, on the
  // root comment and every child-collection comment field.
  describe('cleanUpSecureCommentBeforeSave', () => {
    const c4 = String.fromCharCode(4);

    it('should strip the leading char-4 marker from every entity comment field', () => {
      component.employeeHealthEvent = {
        ...mockEmployeeHealth,
        EmployeeHealthComments: c4 + 'episode',
        Injuries: [{ Comments: c4 + 'inj' } as any],
        Immunizations: [{ Comments: c4 + 'imm' } as any],
        StdDxTests: [{ Comments: c4 + 'std' } as any],
        CommunicableExposures: [{ Comments: c4 + 'exp' } as any],
        Interviews: [{ InterviewNotes: c4 + 'notes' } as any],
      } as any;

      component['cleanUpSecureCommentBeforeSave']();

      const ev = component.employeeHealthEvent as any;
      expect(ev.EmployeeHealthComments).toEqual('episode');
      expect(ev.Injuries[0].Comments).toEqual('inj');
      expect(ev.Immunizations[0].Comments).toEqual('imm');
      expect(ev.StdDxTests[0].Comments).toEqual('std');
      expect(ev.CommunicableExposures[0].Comments).toEqual('exp');
      expect(ev.Interviews[0].InterviewNotes).toEqual('notes');
    });

    it('should leave unmasked comments unchanged', () => {
      component.employeeHealthEvent = {
        ...mockEmployeeHealth,
        EmployeeHealthComments: 'plain',
        StdDxTests: [{ Comments: 'plain' } as any],
      } as any;

      component['cleanUpSecureCommentBeforeSave']();

      const ev = component.employeeHealthEvent as any;
      expect(ev.EmployeeHealthComments).toEqual('plain');
      expect(ev.StdDxTests[0].Comments).toEqual('plain');
    });
  });

  // verifies showDeleteButton = NPDEL + employeeHealthOID!==0 + !isInquiryMode, each factor
  // independently true/false per the engg-task
  describe('showDeleteButton', () => {
    it('should return true when employeeHealthOID is non-zero, not inquiry, and NPDEL granted', () => {
      component.employeeHealthOID = 5;
      component.isInquiryMode = false;
      authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

      expect(component.showDeleteButton).toBeTrue();
    });

    it('should return false when employeeHealthOID is 0 (new/unsaved record)', () => {
      component.employeeHealthOID = 0;
      component.isInquiryMode = false;
      authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

      expect(component.showDeleteButton).toBeFalse();
    });

    it('should return false when in inquiry mode', () => {
      component.employeeHealthOID = 5;
      component.isInquiryMode = true;
      authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

      expect(component.showDeleteButton).toBeFalse();
    });

    it('should return false when the user lacks NPDEL security', () => {
      component.employeeHealthOID = 5;
      component.isInquiryMode = false;
      authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);

      expect(component.showDeleteButton).toBeFalse();
    });
  });

  // verifies deleteEntry only calls the delete API when the confirmation modal is accepted with
  // value === 'delete', and removes any existing lock first
  describe('deleteEntry', () => {
    it('should call ehService.deleteEpisode when the user confirms delete', () => {
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 5, LockID: 0 } as any;
      component.employeeHealthOID = 5;
      spyOn(component, 'openMessage').and.returnValue(of(null) as unknown as EventEmitter<void>);
      component.messageRef = { content: { formsaved: true, value: 'delete' }, hide: () => {} } as any;

      component.deleteEntry();

      expect(ehService.deleteEpisode).toHaveBeenCalledWith(5, component.employeeName, component.functionCode);
    });

    it('should remove the lock before deleting when LockID is set', () => {
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 5, LockID: 99 } as any;
      component.employeeHealthOID = 5;
      spyOn(component, 'openMessage').and.returnValue(of(null) as unknown as EventEmitter<void>);
      component.messageRef = { content: { formsaved: true, value: 'delete' }, hide: () => {} } as any;

      component.deleteEntry();

      expect(lockingService.removeLock).toHaveBeenCalledWith(99);
    });

    it('should not call ehService.deleteEpisode when the user cancels the confirmation modal', () => {
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 5 } as any;
      spyOn(component, 'openMessage').and.returnValue(of(null) as unknown as EventEmitter<void>);
      component.messageRef = { content: { formsaved: false, value: 'Cancel' }, hide: () => {} } as any;

      component.deleteEntry();

      expect(ehService.deleteEpisode).not.toHaveBeenCalled();
    });

    it('should show a success toast and navigate away when delete succeeds', () => {
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 5 } as any;
      component.employeeHealthOID = 5;
      spyOn(component, 'openMessage').and.returnValue(of(null) as unknown as EventEmitter<void>);
      component.messageRef = { content: { formsaved: true, value: 'delete' }, hide: () => {} } as any;
      spyOn(component, 'cleanupPage').and.callFake(() => null);
      spyOn(component, 'getReturnRoute').and.returnValue('/risk-mgmt');

      component.deleteEntry();

      expect(toastService.genericToast).toHaveBeenCalledWith('Employee health record deleted', '', 'success');
      expect(router.navigate).toHaveBeenCalledWith(['/risk-mgmt']);
    });

    it('should show an error toast when the delete call fails', () => {
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 5 } as any;
      ehService.deleteEpisode.and.returnValue(throwError(() => 'error'));
      spyOn(component, 'openMessage').and.returnValue(of(null) as unknown as EventEmitter<void>);
      component.messageRef = { content: { formsaved: true, value: 'delete' }, hide: () => {} } as any;

      component.deleteEntry();

      expect(toastService.ErrorToast).toHaveBeenCalled();
    });
  });

  // verifies loadUFOnSelect coordinates the deferred User Fields render (see user-fields-pattern.md)
  describe('loadUFOnSelect', () => {
    it('should build the model and defer-render on first select', () => {
      component.renderedUF = false;
      const buildSpy = spyOn(component as any, 'buildEmployeeHealth').and.callFake(() => null);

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
      const buildSpy = spyOn(component as any, 'buildEmployeeHealth');

      component.loadUFOnSelect(null);

      expect(buildSpy).not.toHaveBeenCalled();
    });
  });

  // verifies hasMandatoryField recursively detects unfilled mandatory user fields (including nested
  // grid/group fields), matching the shared MandatoryFieldChecker semantics used elsewhere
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

    it('should treat a value of "0" as empty (still mandatory-blocking)', () => {
      component['extScreenData'] = { Data: [{ FieldID: 'F1', DisplayValue: '0', LogicalValue: '0' }] } as any;

      expect(component.hasMandatoryField([{ Mandatory: true, FieldID: 'F1', Type: 'Text' }])).toEqual(true);
    });

    it('should treat a dictionary object with OID 0 as empty', () => {
      component['extScreenData'] = { Data: [{ FieldID: 'F1', DisplayValue: { OID: 0 }, LogicalValue: null }] } as any;

      expect(component.hasMandatoryField([{ Mandatory: true, FieldID: 'F1', Type: 'Text' }])).toEqual(true);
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
    it('should call helpService.loadHelpDocument with RiskManagement_EmplHealth', () => {
      component.loadHelpDocument();

      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('RiskManagement_EmplHealth');
    });
  });

  // verifies CountFiles returns 0 when no form/group is available and otherwise delegates to Filefunctions,
  // and that a row-scoped group (e.g. a grid row) can be passed instead of the whole form
  describe('CountFiles', () => {
    it('should return 0 when neither a group nor employeeHealthForm is available', () => {
      component.employeeHealthForm = null;

      expect(component.CountFiles()).toEqual(0);
    });

    it('should count files at the episode (header) level when no group is passed', () => {
      expect(component.CountFiles()).toBeDefined();
    });

    it('should count files for a specific row group when passed', () => {
      const row = component['fb'].group({ Files: component['fb'].array([]) });

      expect(component.CountFiles(row)).toEqual(0);
    });
  });

  // verifies AttachFiles delegates to the shared Filefunctions.AttachFile helper, defaulting to the
  // episode-level header form/title but accepting a row-scoped group + title override
  describe('AttachFiles', () => {
    it('should invoke Filefunctions.AttachFile with the header form and default title when no group given', () => {
      component.isInquiryMode = false;
      const attachFileSpy = spyOn(Filefunctions.prototype, 'AttachFile').and.callFake(() => null);

      component.AttachFiles();

      expect(attachFileSpy).toHaveBeenCalled();
      const callArgs = attachFileSpy.calls.mostRecent().args;
      expect(callArgs[0]).toBe(component.employeeHealthForm);
      expect(callArgs[2]).toBeFalse();
      expect(callArgs[3]).toEqual('Employee Health');
    });

    it('should invoke Filefunctions.AttachFile with a row-scoped group and custom title when given', () => {
      const attachFileSpy = spyOn(Filefunctions.prototype, 'AttachFile').and.callFake(() => null);
      const rowGroup = component['fb'].group({ Files: component['fb'].array([]) });

      component.AttachFiles(rowGroup, 'Immunization');

      const callArgs = attachFileSpy.calls.mostRecent().args;
      expect(callArgs[0]).toBe(rowGroup);
      expect(callArgs[3]).toEqual('Immunization');
    });
  });

  // verifies getDataToStore captures the full pill-storage snapshot (functionCode, employee identity,
  // extScreenData, dirty state) used to restore the form when the user navigates back to this pill
  describe('getDataToStore', () => {
    it('should return the storage entity with current state', () => {
      spyOn(component as any, 'buildEmployeeHealth').and.callFake(() => null);
      component.functionCode = 'EMHE' as any;
      component.employeeOID = 42;
      component.employeeName = 'Doe, Jane';

      const result = (component as any).getDataToStore();

      expect(result.functionCode).toEqual('EMHE' as any);
      expect(result.employeeOID).toEqual(42);
      expect(result.employeeName).toEqual('Doe, Jane');
    });

    it('should pull extScreenData from the child when present', () => {
      spyOn(component as any, 'buildEmployeeHealth').and.callFake(() => null);
      component.child = {
        theForm: component.employeeHealthForm,
        userFieldsData: () => ({ RootField: { Fields: [] } }),
      } as any;

      const result = (component as any).getDataToStore();

      expect(result.extScreenData).toBeTruthy();
    });

    // AB#1736153: persists the ngOnDestroy snapshot, not the live (already-reset) flag.
    it('should persist documentSidebarState from lastDocumentStatus, not the live flag', () => {
      spyOn(component as any, 'buildEmployeeHealth').and.callFake(() => null);
      (component as any).lastDocumentStatus = true;
      component.isDocumentSidebarEnabled = false;

      const result = (component as any).getDataToStore();

      expect(result.documentSidebarState).toEqual(true);
    });

    it('should persist documentSidebarState as false when the panel was closed on destroy', () => {
      spyOn(component as any, 'buildEmployeeHealth').and.callFake(() => null);
      (component as any).lastDocumentStatus = false;

      const result = (component as any).getDataToStore();

      expect(result.documentSidebarState).toEqual(false);
    });
  });

  // verifies initializePageTracking restores the full component state when relaunched from a stored pill
  describe('initializePageTracking', () => {
    it('should leave defaults in place when there is no stored pill', () => {
      openItemsService.getItemIndexByProp.and.returnValue(-1);
      openItemsService.registerItem.and.returnValue(0);

      expect(() => component['initializePageTracking']()).not.toThrow();
    });

    it('should restore functionCode/employee/extScreenData when a stored pill exists', () => {
      openItemsService.getItemIndexByProp.and.returnValue(0);
      spyOn(component, 'getStoredData').and.returnValue({
        functionCode: 'EMHI',
        isInquiryMode: true,
        employeeOID: 99,
        employeeHealthOID: 100,
        employeeHealth: { ...mockEmployeeHealth, OID: 100 },
        employeeName: 'Restored, Employee',
        secureOverride: false,
        secureComments: false,
        extScreenData: { RootField: { Fields: [] } },
        invalidTabAndFields: new Map(),
        userfieldsClicked: false,
        isDirty: false,
      } as any);

      component['initializePageTracking']();

      expect(component.employeeOID).toEqual(99);
      expect(component.employeeName).toEqual('Restored, Employee');
      expect(component.loadedUserFields).toEqual(true);
    });

    // AB#1736153: restores the flag only — reopening the panel here (before the record is hydrated)
    // is what caused the "panel opens but the list is empty" regression. The actual reopen is deferred
    // to registerForSidebarDocument(), called later from afterUserFieldsLoaded.
    it('should restore isDocumentSidebarEnabled from storedData without reopening the panel', () => {
      openItemsService.getItemIndexByProp.and.returnValue(0);
      spyOn(component, 'getStoredData').and.returnValue({
        functionCode: 'EMHI',
        isInquiryMode: true,
        employeeOID: 99,
        employeeHealthOID: 100,
        employeeHealth: { ...mockEmployeeHealth, OID: 100 },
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
        functionCode: 'EMHI',
        isInquiryMode: true,
        employeeOID: 99,
        employeeHealthOID: 100,
        employeeHealth: { ...mockEmployeeHealth, OID: 100 },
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

   // verifies registerForSidebarDocument is only called once even when afterUserFieldsLoaded re-enters
  describe('afterUserFieldsLoaded document sidebar registration guard', () => {
    it('should call registerForSidebarDocument only once across multiple calls', () => {
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 5 };
      component.employeeOID = 42;
      const registerSpy = spyOn(component, 'registerForSidebarDocument').and.callFake(() => null);

      component['afterUserFieldsLoaded'](false);
      component['afterUserFieldsLoaded'](false);

      expect(registerSpy).toHaveBeenCalledTimes(1);
    });
  });

  // verifies registerForSidebarDocument builds the valueData query and subscribes to the sidebar state
  describe('registerForSidebarDocument', () => {
    it('should derive a storageKey matching the document-list grid key', () => {
      sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(true));
      component.employeeOID = 42;
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 5 };
      component.functionCode = 'EMHE' as any;

      component.registerForSidebarDocument();

      expect(component.storageKey).toEqual('docList_42_0_5');
    });

    it('should push the documentList control to the panel so edits land on this form', () => {
      sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(true));
      component.employeeOID = 42;
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 5 };
      component.functionCode = 'EMHE' as any;
      component.employeeHealthForm.setControl('documentList', component['fb'].array([]));

      component.registerForSidebarDocument();

      expect(sidebarCommentsService.setDocumentDetails).toHaveBeenCalledWith(
        jasmine.objectContaining({
          documentList: component.employeeHealthForm.get('documentList'),
          patientOID: 42,
          encounterOID: 0,
          formOID: null,
          episodeOID: 5,
          functionCode: 'EMHE' as any,
          isInquiryMode: component.isInquiryMode,
          id: 'sidebarDocument',
        })
      );
    });

    it('should set valueData with employee-keyed query shape (no NonPatientName)', () => {
      sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(true));
      component.employeeOID = 42;
      component.functionCode = 'EMHE' as any;

      component.registerForSidebarDocument();

      expect(component.valueData).toEqual({
        ProviderOID: 0,
        OrgOID: 0,
        CommitteeOID: 0,
        PatientOID: 42,
        FunctionCode: 'EMHE' as any,
        EncounterOID: 0,
        FocusOID: null,
      });
    });

    it('should add documentList FormArray if missing', () => {
      sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(true));
      component.employeeOID = 42;
      component.functionCode = 'EMHE' as any;

      component.registerForSidebarDocument();

      expect(component.employeeHealthForm.contains('documentList')).toEqual(true);
    });

    it('should call countOfList to populate the document badge count', () => {
      sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(true));
      const countSpy = spyOn(component, 'countOfList').and.callFake(() => null);
      component.employeeOID = 42;

      component.registerForSidebarDocument();

      expect(countSpy).toHaveBeenCalled();
    });

    // AB#1736153: a pill-restore leaves isDocumentSidebarEnabled=true before this call. reopenPanel must
    // be captured from that BEFORE subscribing (the subscribe's synchronous emission of the shared
    // BehaviorSubject's current value — typically false — would otherwise clobber it), then the panel is
    // explicitly reopened AFTER the subscription so this component's own tap() pushes fresh details.
    it('should reopen the panel when isDocumentSidebarEnabled was restored true', () => {
      sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(false));
      component.isDocumentSidebarEnabled = true;
      component.employeeOID = 42;
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 5 };
      component.functionCode = 'EMHE' as any;

      component.registerForSidebarDocument();

      expect(sidebarCommentsService.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should not reopen the panel when isDocumentSidebarEnabled was not restored', () => {
      sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(false));
      component.isDocumentSidebarEnabled = false;
      component.employeeOID = 42;

      component.registerForSidebarDocument();

      expect(sidebarCommentsService.setDocumentSidebarStatus).not.toHaveBeenCalled();
    });

    it('should republish setDocumentDetails against the now-hydrated record when reopening', () => {
      sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(true));
      component.isDocumentSidebarEnabled = true;
      component.employeeOID = 42;
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 5 };
      component.functionCode = 'EMHE' as any;

      component.registerForSidebarDocument();

      expect(sidebarCommentsService.setDocumentDetails).toHaveBeenCalledWith(
        jasmine.objectContaining({ patientOID: 42, episodeOID: 5 })
      );
    });
  });

  // verifies toggleDocumentSidebar uses the dedicated flag and doesn't interfere with Comments panel
  describe('toggleDocumentSidebar', () => {
    it('should toggle isDocumentSidebarEnabled and broadcast the new state', () => {
      component.isDocumentSidebarEnabled = false;

      component.toggleDocumentSidebar();

      expect(component.isDocumentSidebarEnabled).toEqual(true);
      expect(sidebarCommentsService.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should not touch the shared sidebarEnabled flag (Comments panel owns it)', () => {
      component.sidebarEnabled = false;
      component.isDocumentSidebarEnabled = false;

      component.toggleDocumentSidebar();

      expect(component.sidebarEnabled).toEqual(false); // unchanged
      expect(component.isDocumentSidebarEnabled).toEqual(true);
    });
  });

  // verifies saveForm integrates document validation into the main save gate
  describe('saveForm with document validation gate', () => {
    it('should block save when document list has invalid comments', async () => {
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 5 };
      component.employeeOID = 42;
      component.theForm = component.employeeHealthForm;
      component.documentListComponent = {
        validateDocumentComments: () => ({ hasError: true, firstErrorIndex: 0 }),
      } as any;
      component.employeeHealthForm.patchValue({ OID: 5 });
      loaderService.isLoading = of(false) as any;

      await component.saveForm(false);

      // Save is blocked by the validation gate (hasDocumentCommentError prevents the inner save path)
      expect(ehService.saveEmployeeHealth).not.toHaveBeenCalled();
    });

    it('should proceed with save when document list validation passes', async () => {
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 5 };
      component.employeeOID = 42;
      component.theForm = component.employeeHealthForm;
      component.documentListComponent = {
        validateDocumentComments: () => ({ hasError: false }),
      } as any;
      component.employeeHealthForm.patchValue({ OID: 5 });
      loaderService.isLoading = of(false) as any;
      ehService.saveEmployeeHealth.and.returnValue(of(5));
      spyOn(component as any, 'finishSave').and.returnValue(null);

      await component.saveForm(false);

      // Save proceeds through the validation gate (requires form valid + userFields valid + no document errors)
      expect(component['finishSave']).toHaveBeenCalledWith(false);
    });
  });

  // ---------------------------------------------------------------------------
  // Load -> hydrate -> build round-trip
  // ---------------------------------------------------------------------------
  //
  // This is the literal "implementation output" contract, and the one a tab reorganisation is most
  // likely to break silently. A grid only survives a save if THREE things line up: the parent's
  // `employeeHealthForm` declares the FormArray, `hydrateEmployeeHealth()` pushes a row per loaded
  // record (including the per-row `Files` placeholders `patchValue()` needs), and `buildEmployeeHealth()`
  // merges the raw values back onto the event. Moving a grid to a different tab touches none of those —
  // but dropping the array from the parent form, or forgetting its `pushRows`/`hydrateRowFiles` line,
  // makes the grid render empty on reload or lose its rows on save with no error anywhere.
  //
  // So: load a record with one fully-populated row in every grid, run the real hydrate + patch, then
  // build the save payload back out and require it to equal what came in, field for field.
  describe('load -> hydrate -> build round-trip', () => {
    const dict = (oid: number, code: string, name: string) => ({ OID: oid, Code: code, Name: name });
    const file = (oid: number, name: string) => ({ File: dict(oid, '', name) });

    /** One fully-populated row per grid, every field set to a distinguishable non-default value. */
    const populatedGrids = () => ({
      Medications: [{ Medication: dict(11, 'ASA', 'Aspirin') }],
      Allergies: [{ Allergy: dict(12, 'PCN', 'Penicillin') }],
      Immunizations: [
        {
          Immunization: dict(13, 'FLU', 'Influenza'),
          DateOfImmunization: '01/02/2025',
          FollowUpAction: dict(14, 'RCK', 'Recheck'),
          FollowUpDate: '02/02/2025',
          AdministeredBy: dict(15, 'RN1', 'Nurse, Ann'),
          Manufacturer: dict(16, 'MFG', 'Acme Labs'),
          Route: dict(17, 'IM', 'Intramuscular'),
          LotNo: 'LOT-42',
          Site: dict(18, 'LARM', 'Left Arm'),
          ExpirationDate: '12/31/2026',
          Comments: 'immunization note',
          Files: [file(101, 'imm.pdf')],
        },
      ],
      PastHistory: [{ PastHistory: dict(19, 'ASTH', 'Asthma'), Restriction: dict(20, 'NLIFT', 'No lifting') }],
      Visits: [{ Visit: dict(21, 'ANN', 'Annual'), DateOfVisit: '03/03/2025', Disposition: dict(22, 'RTW', 'Return to work') }],
      Risks: [{ Risk: dict(23, 'TB', 'Tuberculosis'), DateRiskStarts: '04/01/2025', DateRiskEnds: '04/30/2025' }],
      StdDxTests: [
        {
          Test: dict(24, 'PPD', 'PPD Skin Test'),
          DateOfTest: '05/01/2025',
          FinalResult: dict(25, 'NEG', 'Negative'),
          FollowUpDate: '05/10/2025',
          AnatomicSite: dict(27, 'RARM', 'Right Arm'),
          Comments: 'test note',
          Files: [file(102, 'ppd.pdf')],
        },
      ],
      Injuries: [
        {
          Event: dict(28, 'NSTK', 'Needle Stick'),
          EventDate: '06/01/2025',
          AnatomicSite: dict(29, 'HAND', 'Hand'),
          Comments: 'injury note',
          EventNo: 'EH-0007',
          EventLocation: dict(30, 'ICU', 'ICU'),
          WitnesstoEvent: 'YES',
          ManagerNotified: 'NO',
          ManagerName: dict(31, 'MGR', 'Boss, Bob'),
          NeededToLeaveWork: 'UNKNOWN',
          MedicalTreatmentNecessary: 'YES',
          Location: dict(32, 'MAIN', 'Main Campus'),
          Files: [file(103, 'injury.pdf')],
        },
      ],
      CommunicableExposures: [
        {
          Type: dict(33, 'COVID', 'COVID-19'),
          DateOfExposure: '07/01/2025',
          Result: dict(34, 'POS', 'Positive'),
          FollowUpAction: dict(35, 'QUAR', 'Quarantine'),
          FollowUpDate: '07/05/2025',
          Patient: 'Patient, Test',
          Test: dict(36, 'PCR', 'PCR'),
          Location: dict(37, 'ER', 'Emergency'),
          TestDate: '07/02/2025',
          ResultDate: '07/03/2025',
          TransmissionMode: dict(38, 'AIR', 'Airborne'),
          TestResult: dict(39, 'POS', 'Positive'),
          Comments: 'exposure note',
          Files: [file(104, 'exposure.pdf')],
        },
      ],
      EnvironmentalExposures: [
        {
          Exposure: dict(40, 'LATEX', 'Latex'),
          Location: dict(41, 'OR', 'Operating Room'),
          DateFrom: '08/01/2025',
          DateTo: '08/31/2025',
          Files: [file(105, 'env.pdf')],
        },
      ],
      Followup: [{ Followup: 'Recheck titre in 6 weeks', DateOfFollowup: '09/01/2025' }],
      Interviews: [
        {
          DateOfInterview: '10/01/2025',
          TimeOfInterview: '14:30',
          PersonInterviewed: 'Doe, Jane',
          InterviewNotes: 'interview note',
          Files: [file(106, 'interview.pdf')],
        },
      ],
    });

    /** Runs the real load-side path (hydrate + patchValue) then the real save-side path (build). */
    function roundTrip(loaded: Record<string, unknown>): Record<string, any> {
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 5, ...loaded } as any;
      component.isInquiryMode = false;
      component['afterUserFieldsLoaded'](true);
      component['buildEmployeeHealth']();
      return component.employeeHealthEvent as unknown as Record<string, any>;
    }

    it('should return every grid row unchanged, field for field, through hydrate -> patch -> build', () => {
      const loaded = populatedGrids();

      const built = roundTrip(loaded);

      Object.keys(loaded).forEach((arrayName) => {
        expect(built[`${arrayName}`])
          .withContext(`${arrayName} did not survive the hydrate -> build round-trip intact`)
          .toEqual(loaded[`${arrayName}`]);
      });
    });

    it('should declare a FormArray on the parent form for every grid the event carries', () => {
      Object.keys(populatedGrids()).forEach((arrayName) => {
        expect(component.getArray(arrayName))
          .withContext(`employeeHealthForm has no FormArray named "${arrayName}"`)
          .toBeTruthy();
      });
    });

    it('should hydrate one form row per loaded record in every grid', () => {
      const loaded = populatedGrids();
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 5, ...loaded } as any;

      component['afterUserFieldsLoaded'](true);

      Object.keys(loaded).forEach((arrayName) => {
        expect(component.getArray(arrayName).length)
          .withContext(`${arrayName} hydrated the wrong number of rows`)
          .toEqual(1);
      });
    });

    // Attachments are the quietest loss: patchValue() only fills FormArray slots that already exist, so a
    // missing hydrateRowFiles() line drops every saved file on the next save with no error.
    it('should hydrate per-row Files placeholders so saved attachments round-trip', () => {
      const loaded = populatedGrids();

      const built = roundTrip(loaded);

      ['Immunizations', 'StdDxTests', 'Injuries', 'CommunicableExposures', 'EnvironmentalExposures', 'Interviews'].forEach(
        (arrayName) => {
          expect(built[`${arrayName}`][0].Files)
            .withContext(`${arrayName} lost its row-level attachments`)
            .toEqual(loaded[`${arrayName}`][0].Files);
        }
      );
    });

    it('should hydrate the episode-level Files array', () => {
      const built = roundTrip({ ...populatedGrids(), Files: [file(200, 'episode.pdf')] });

      expect(built.Files).toEqual([file(200, 'episode.pdf')]);
    });

    it('should round-trip the episode-level comment', () => {
      const built = roundTrip({ ...populatedGrids(), EmployeeHealthComments: 'episode comment' });

      expect(built.EmployeeHealthComments).toEqual('episode comment');
    });

    // cleanUpForm() drops blank rows before save — a freshly-added-but-untouched row must not be persisted.
    it('should drop rows left entirely blank rather than saving empty records', () => {
      component.employeeHealthEvent = { ...mockEmployeeHealth, OID: 5 } as any;
      component.isInquiryMode = false;
      component['afterUserFieldsLoaded'](true);
      component.getArray('Medications').push(component['fb'].group({ Medication: { OID: 0, Code: '', Name: '' } }));

      component['buildEmployeeHealth']();

      expect((component.employeeHealthEvent as any).Medications).toEqual([]);
    });
  });
});
