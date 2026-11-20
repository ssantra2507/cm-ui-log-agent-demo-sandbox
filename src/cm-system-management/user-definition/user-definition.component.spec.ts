import { Location } from '@angular/common';
import { ChangeDetectorRef, NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { UntypedFormBuilder } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { AccessLogAction, MidasAuthType, MidasFunctions } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DocumentService } from 'src/cm-services/core/document.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { UserDefinitionService } from 'src/cm-services/system-management/user-definition.service';
import { UserDefinitionLookup, UserDefinitionLookupItem, UserDefinitionTabId, UserDefnRecord } from 'src/cm-model/user-definition';
import { UserDefinitionComponent } from './user-definition.component';

/**
 * Shell spec, PDM / Worklist Rule Definition / Rule & Indicator Processing pattern: the template is
 * overridden to '' so the logic runs without the Alloy components, and `fixture.detectChanges()` is
 * never called — everything is driven through direct method calls on the component instance.
 */
describe('UserDefinitionComponent (shell)', () => {
  let fixture: ComponentFixture<UserDefinitionComponent>;
  let component: UserDefinitionComponent;
  let auth: jasmine.SpyObj<AuthenticationService>;
  let patientService: jasmine.SpyObj<PatientService>;
  let openItems: jasmine.SpyObj<OpenitemsService>;
  let accessLog: jasmine.SpyObj<AccessLogService>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let router: jasmine.SpyObj<Router>;
  let userDefinitionService: jasmine.SpyObj<UserDefinitionService>;
  let dashboardService: jasmine.SpyObj<DashboardService>;
  let coreService: jasmine.SpyObj<CoreService>;
  let toast: jasmine.SpyObj<ToastNotificationService>;
  let sidebarCommentService: jasmine.SpyObj<SidebarCommentsService>;
  let routeParamMap: Record<string, string>;
  let pillCloseEvent: Subject<{ id: number; closeDirtyForm?: boolean }>;
  let answers: string[];
  let shownMessages: string[];

  const loadedUser = (patch: Partial<UserDefnRecord> = {}): UserDefnRecord =>
    ({
      OID: 10,
      Name: 'Doe,Jane',
      UserID: 'JDOE',
      LockID: 900,
      LockMessage: '',
      Employee: { OID: 0, Name: '', Code: '' },
      Provider: { OID: 0, Name: '', Code: '' },
      LockedOut: false,
      SSOLogin: '',
      EUMEmail: '',
      Comments: '',
      PrivacyProfile: { OID: 0, Name: '', Code: '' },
      EMailAddress: '',
      NetworkID: '',
      AllowUserToChangePassword: false,
      PatientLvlSecurity: false,
      Roles: [],
      RoleUsers: [],
      Dashboards: [],
      AllowEmergencyAccess: false,
      SystemSecurity: [],
      AllEntryFacilities: false,
      AllInquiryFacilities: false,
      AllReportingFacilities: false,
      EntryFacilities: [],
      InquiryFacilities: [],
      ReportingFacilities: [],
      AllEntryPayers: false,
      AllInquiryPayers: false,
      EntryPayers: [],
      InquiryPayers: [],
      IndicatorRestrictions: [],
      FocusRestrictions: [],
      WorklistAdditionalFunctions: [],
      WorklistReviewerRestrictions: [],
      PasswordGroups: [],
      Context: 'U',
      PrimaryFacility: { OID: 0, Name: '', Code: '' },
      PrimaryCredOrg: { OID: 0, Name: '', Code: '' },
      Password: '',
      SSOID: '',
      ...patch,
    } as UserDefnRecord);

  afterEach(() => sessionStorage.clear());

  beforeEach(() => {
    sessionStorage.clear();
    answers = [];
    shownMessages = [];
    routeParamMap = { FunctionCode: MidasFunctions.DP };

    patientService = jasmine.createSpyObj('PatientService', ['clearPatient', 'getPatDemo']);

    auth = jasmine.createSpyObj(
      'AuthenticationService',
      ['isUserLoggedIn', 'hasFunctionOrWorklistFunctionSecurity', 'getSessionId', 'getUser', 'getAuthType', 'getPasswordInfo'],
      { loggedIn: true, loggingOut: false }
    );
    auth.isUserLoggedIn.and.returnValue(true);
    auth.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
    auth.getSessionId.and.returnValue(4711);
    auth.getUser.and.returnValue({ OID: 12 } as never);
    auth.getAuthType.and.returnValue(of('Standard' as MidasAuthType));
    auth.getPasswordInfo.and.returnValue(of({ MinNumberChars: '6', MaxNumberChars: '64' } as never));

    pillCloseEvent = new Subject();
    openItems = jasmine.createSpyObj(
      'OpenitemsService',
      [
        'getItemList',
        'registerItem',
        'setItemRoute',
        'removeItem',
        'getItemIndexByProp',
        'selectItem',
        'getItem',
        'getItemProp',
        'setItemIsDirty',
        'setItemName',
        'setItemDescription',
        'setItemDescriptionMod',
        'setItemKey',
        'getTraversalIndex',
        'getPreviousAvailablePill',
        'markTraversal',
        'cameFromWorklist',
      ],
      { pillCloseEvent, pillTabSwitch: new Subject(), accessArray: [] }
    );
    openItems.getItemList.and.returnValue([]);
    openItems.registerItem.and.returnValue(0);
    openItems.getItemIndexByProp.and.returnValue(-1);
    openItems.cameFromWorklist.and.returnValue(false);
    openItems.getTraversalIndex.and.returnValue(-1);
    openItems.getPreviousAvailablePill.and.returnValue(-1);
    openItems.getItemProp.and.returnValue(null);

    accessLog = jasmine.createSpyObj('AccessLogService', ['setAccessLogAction', 'addAuditLog']);
    accessLog.setAccessLogAction.and.callFake(
      (action: AccessLogAction, oid: number, base: Record<string, unknown>) => ({ ...base, Action: action, OID: oid }) as never
    );
    accessLog.addAuditLog.and.returnValue(of(41));

    modalService = jasmine.createSpyObj('BsModalService', ['show', 'getModalsCount', 'hide'], {
      onHide: new Subject(),
      onHidden: new Subject(),
    });
    modalService.getModalsCount.and.returnValue(0);
    modalService.show.and.callFake(((_type: unknown, options: { initialState?: { message?: string } }) => {
      shownMessages.push(`${options?.initialState?.message ?? ''}`);
      const value = answers.length ? answers.shift() : 'ok';
      const confirmed = value !== 'no' && value !== 'cancel';
      return { content: { formsaved: confirmed, value: confirmed ? value : '' }, hide: () => undefined, onHidden: of(undefined) } as unknown as BsModalRef;
    }) as never);

    router = jasmine.createSpyObj('Router', ['navigate', 'parseUrl', 'serializeUrl'], {
      events: new Subject(),
      routeReuseStrategy: { shouldReuseRoute: () => true },
      url: '/user-definition/DP/10',
    });
    // afterSave()->rewriteURL() runs on every successful save path, so parseUrl/serializeUrl need a safe
    // default here even in tests that don't care about the URL rewrite itself.
    router.parseUrl.and.returnValue({ root: { children: { primary: { segments: [{ path: '10' }] } } } } as never);
    router.serializeUrl.and.returnValue('/user-definition/DP/10');

    userDefinitionService = jasmine.createSpyObj('UserDefinitionService', [
      'getUser',
      'saveUser',
      'deactivateUser',
      'releaseLock',
      'checkUserIdExists',
      'checkNameExists',
      'checkEUMEmailDuplicate',
      'getSecurities',
      'getTreeDefinitions',
      'hasPasswordSecurityOnly',
      'getReminderNoteCount',
      'getLookup',
      'primeNetworkUsersCache',
    ]);
    userDefinitionService.getUser.and.callFake((oid: number) => of(loadedUser({ OID: oid })));
    userDefinitionService.saveUser.and.returnValue(of({ Saved: true, UserOID: 10 } as never));
    userDefinitionService.deactivateUser.and.returnValue(of({ Saved: true, UserOID: 10 } as never));
    userDefinitionService.releaseLock.and.returnValue(of(true));
    userDefinitionService.checkUserIdExists.and.returnValue(of(false));
    userDefinitionService.checkNameExists.and.returnValue(of(false));
    // '' = no duplicate; the specs that want one override this
    userDefinitionService.checkEUMEmailDuplicate.and.returnValue(of(''));
    userDefinitionService.getSecurities.and.returnValue(of({ SystemSecurities: [] } as never));
    userDefinitionService.getTreeDefinitions.and.returnValue(of({ TreeNodeDefinition: [] } as never));
    userDefinitionService.hasPasswordSecurityOnly.and.returnValue(of(false));
    userDefinitionService.getReminderNoteCount.and.returnValue(of(0));
    userDefinitionService.getLookup.and.returnValue(of([]));
    userDefinitionService.primeNetworkUsersCache.and.returnValue(of(undefined));

    dashboardService = jasmine.createSpyObj('DashboardService', ['buildDashboardLookup'], { dashboards: [] });
    dashboardService.buildDashboardLookup.and.returnValue(of(true));

    coreService = jasmine.createSpyObj('CoreService', ['getSecureComment'], {
      countOfDocument: signal(false),
      listOfDocument: signal(null),
    });
    coreService.getSecureComment.and.returnValue(of({ Secured: false }) as never);

    toast = jasmine.createSpyObj('ToastNotificationService', ['genericToast', 'successToast']);

    sidebarCommentService = jasmine.createSpyObj('SidebarCommentsService', [
      'getDocumentSidebarStatus',
      'getCommentSidebarStatus',
      'getCommentDetails',
      'setCommentSidebarStatus',
      'setDocumentSidebarStatus',
      'setCommentDetails',
      'setDocumentDetails',
    ]);
    sidebarCommentService.getDocumentSidebarStatus.and.returnValue(of(false));
    sidebarCommentService.getCommentSidebarStatus.and.returnValue(of(false));
    sidebarCommentService.getCommentDetails.and.returnValue(of(null));

    const rulesService = jasmine.createSpyObj('RulesService', [
      'getInterQualValue',
      'setValidationDisplayStatus',
      'setclickedcancelformStatus',
    ]);
    rulesService.getInterQualValue.and.returnValue(new Subject());

    TestBed.configureTestingModule({
      imports: [UserDefinitionComponent],
      providers: [
        { provide: AuthenticationService, useValue: auth },
        { provide: PatientService, useValue: patientService },
        { provide: UntypedFormBuilder, useValue: new UntypedFormBuilder() },
        { provide: Router, useValue: router },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: (key: string) => routeParamMap[key] ?? null } } },
        },
        { provide: ToastrService, useValue: jasmine.createSpyObj('ToastrService', ['success', 'error']) },
        { provide: BsModalService, useValue: modalService },
        { provide: OpenitemsService, useValue: openItems },
        CMValidators,
        { provide: LockingService, useValue: jasmine.createSpyObj('LockingService', ['removeLock']) },
        { provide: CoreService, useValue: coreService },
        { provide: AccessLogService, useValue: accessLog },
        {
          provide: FieldRulesService,
          useValue: jasmine.createSpyObj('FieldRulesService', ['getFieldRules', 'setShowRules'], {
            showRules$: new BehaviorSubject(false),
            userFieldLoaded$: new BehaviorSubject(false),
          }),
        },
        { provide: LoaderService, useValue: { isLoading: new BehaviorSubject(false) } },
        { provide: RulesService, useValue: rulesService },
        { provide: NgxSpinnerService, useValue: jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']) },
        { provide: HelpService, useValue: jasmine.createSpyObj('HelpService', ['getFieldHelp', 'loadHelpDocument']) },
        { provide: ToastNotificationService, useValue: toast },
        { provide: UserDefinitionService, useValue: userDefinitionService },
        { provide: DashboardService, useValue: dashboardService },
        { provide: Location, useValue: jasmine.createSpyObj('Location', ['go', 'replaceState']) },
        { provide: ChangeDetectorRef, useValue: { detectChanges: jasmine.createSpy(), markForCheck: jasmine.createSpy() } },
        { provide: BsModalRef, useValue: { hide: jasmine.createSpy('hide') } },
        { provide: DocumentService, useValue: jasmine.createSpyObj('DocumentService', ['documentCount', 'documentGenerateList']) },
        { provide: SidebarCommentsService, useValue: sidebarCommentService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    });
    TestBed.overrideComponent(UserDefinitionComponent, { set: { template: '', imports: [], styles: [] } });
  });

  const create = (): UserDefinitionComponent => {
    fixture = TestBed.createComponent(UserDefinitionComponent);
    component = fixture.componentInstance;
    component.ngOnInit();
    return component;
  };

  describe('ngOnInit — route parsing', () => {
    // plain numeric OID, User context
    it('should parse an existing OID and resolve context "U" for function code DP', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '42' };
      create();
      expect(component['userOID']).toBe(42);
      expect(component['context']()).toBe('U');
    });

    // Role Definition function code resolves context "R"
    it('should resolve context "R" for function code ROLEDF', () => {
      routeParamMap = { FunctionCode: MidasFunctions.ROLEDF, UserOID: '0' };
      create();
      expect(component['context']()).toBe('R');
      expect(component['formName']).toBe('Role Definition');
    });

    // new-<nonce> path segment resolves to OID 0, a new record, with the nonce captured
    it('should resolve a new-<nonce> segment to OID 0 and capture the nonce', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: 'new-7' };
      create();
      expect(component['userOID']).toBe(0);
      expect(component['newNonce']).toBe(7);
      expect(component['isNewRecord']).toBeTrue();
    });

    // dup-<copyFromOID>-<nonce> segment resolves to OID 0, with copyFromOID and nonce captured
    it('should resolve a dup-<copyFromOID>-<nonce> segment to OID 0 and capture both numbers', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: 'dup-99-3' };
      create();
      expect(component['userOID']).toBe(0);
      expect(component['copyFromOID']).toBe(99);
      expect(component['dupNonce']).toBe(3);
    });

    // missing UserOID param defaults to 0
    it('should default to OID 0 when the route has no UserOID', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP };
      create();
      expect(component['userOID']).toBe(0);
    });

    // clears any patient context left by a previous pill (CF-030)
    it('should clear patient context', () => {
      create();
      expect(patientService.clearPatient).toHaveBeenCalled();
    });

    // kicks off the user load for a fresh pill
    it('should load the user record for a fresh pill', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
      expect(userDefinitionService.getUser).toHaveBeenCalledWith(10);
    });
  });

  describe('ngOnInit — loadUser / patchForm', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
    });

    // a successful load patches the form and flips isDeactivated based on UserID
    it('should patch the form and leave isDeactivated false for an active user', () => {
      userDefinitionService.getUser.and.returnValue(of(loadedUser({ UserID: 'JDOE' })));
      create();
      expect(component['isDeactivated']()).toBeFalse();
      expect(component['headerForm'].get('Password').value).toBe('\u0001XXXXXXXXXXXXXX');
    });

    // a blank UserID on load marks the record deactivated and leaves Password blank
    it('should mark isDeactivated true and leave Password blank for a blank UserID', () => {
      userDefinitionService.getUser.and.returnValue(of(loadedUser({ UserID: '' })));
      create();
      expect(component['isDeactivated']()).toBeTrue();
      expect(component['headerForm'].get('Password').value).toBe('');
    });

    // a lock message on an existing record converts the form to read-only rather than refusing the load
    it('should convert to inquiry mode (not refuse the load) when an existing record is locked', () => {
      userDefinitionService.getUser.and.returnValue(of(loadedUser({ LockMessage: 'Locked by Bob' })));
      create();
      expect(component.isInquiryMode).toBeTrue();
      expect(component['lockMessage']()).toBe('Locked by Bob');
    });

    // a lock message on a brand-new record refuses the load entirely
    it('should refuse the load for a brand-new record that cannot acquire its lock', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: 'new-1' };
      userDefinitionService.getUser.and.returnValue(of(loadedUser({ OID: 0, LockMessage: 'In use' })));
      create();
      expect(component.isInquiryMode).toBeFalse();
      expect(shownMessages.some((m) => m.includes('Data cannot be entered at this time.'))).toBeTrue();
    });

    // a load failure announces rather than silently leaving an empty form
    it('should announce a failed load', () => {
      userDefinitionService.getUser.and.returnValue(throwError(() => new Error('boom')));
      create();
      expect(toast.genericToast).toHaveBeenCalledWith('User could not be loaded', jasmine.any(String), 'error');
    });
  });

  describe('getTabReferences', () => {
    // header controls map to the -1 sentinel, tab controls map to their tab index
    it('should map header fields to -1 and tab fields to their tab index', () => {
      create();
      const refs = component['getTabReferences']();
      expect(refs.ByField['Name']).toBe(-1);
      expect(refs.ByField['UserID']).toBe(-1);
      expect(refs.ByField['SecurityOIDs']).toBe(1);
      // EntryOIDs is a control name shared by the Facilities (2) and Payers (3) tabs; the later tab
      // in iteration order wins, since both groups use the same byField map.
      expect(refs.ByField['EntryOIDs']).toBe(3);
    });
  });

  describe('computed signals', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
    });

    // showDeactivate: hidden for a brand-new record
    it('should hide Deactivate for a brand-new record', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: 'new-1' };
      userDefinitionService.getUser.and.returnValue(of(loadedUser({ OID: 0 })));
      create();
      expect(component['showDeactivate']()).toBeFalse();
    });

    // showDeactivate: shown for an existing, non-inquiry, non-SSO record
    it('should show Deactivate for an existing record outside inquiry/SSO', () => {
      create();
      expect(component['showDeactivate']()).toBeTrue();
    });

    // showDeactivate: hidden under inquiry mode
    it('should hide Deactivate under inquiry mode', () => {
      userDefinitionService.getUser.and.returnValue(of(loadedUser({ LockMessage: 'Locked' })));
      create();
      expect(component['showDeactivate']()).toBeFalse();
    });

    // isDistributedEARole: false in User context even if the record somehow carries the flag —
    // the lock is Role-context-only (UserDefinition.vb:3321 gates on FunctionCode = "ROLEDF")
    it('should be false in User context even when RoleDefinesEmergencyAccess is true', () => {
      userDefinitionService.getUser.and.returnValue(of(loadedUser({ RoleDefinesEmergencyAccess: true })));
      create();
      expect(component['isDistributedEARole']()).toBeFalse();
    });

    // isDistributedEARole: false in Role context for an ordinary role
    it('should be false in Role context for an ordinary role', () => {
      routeParamMap = { FunctionCode: MidasFunctions.ROLEDF, UserOID: '50' };
      userDefinitionService.getUser.and.returnValue(of(loadedUser({ OID: 50, RoleDefinesEmergencyAccess: false })));
      create();
      expect(component['isDistributedEARole']()).toBeFalse();
    });

    // isDistributedEARole: true in Role context for the distributed "Midas+ Emergency Access" role
    it('should be true in Role context for the distributed EA Role', () => {
      routeParamMap = { FunctionCode: MidasFunctions.ROLEDF, UserOID: '232' };
      userDefinitionService.getUser.and.returnValue(of(loadedUser({ OID: 232, RoleDefinesEmergencyAccess: true })));
      create();
      expect(component['isDistributedEARole']()).toBeTrue();
    });

    // deactivateButtonText is context-aware
    it('should label the Deactivate button per context', () => {
      create();
      expect(component['deactivateButtonText']()).toBe('Deactivate user');
    });

    // pageTitle shows Create/Edit per userOID, and User/Role per context
    it('should show "Create User Definition" for a brand-new User record', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: 'new-1' };
      userDefinitionService.getUser.and.returnValue(of(loadedUser({ OID: 0 })));
      create();
      expect(component['pageTitle']()).toBe('Create User Definition');
    });

    it('should show "Edit User Definition" for an existing User record', () => {
      create();
      expect(component['pageTitle']()).toBe('Edit User Definition');
    });

    it('should show "Edit Role Definition" for an existing Role record', () => {
      routeParamMap = { FunctionCode: MidasFunctions.ROLEDF, UserOID: '10' };
      userDefinitionService.getUser.and.returnValue(of(loadedUser({ Context: 'R' })));
      create();
      expect(component['pageTitle']()).toBe('Edit Role Definition');
    });

    // isPasswordRequired: mandatory on create
    it('should require Password on create', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: 'new-1' };
      userDefinitionService.getUser.and.returnValue(of(loadedUser({ OID: 0 })));
      create();
      expect(component['isPasswordRequired']()).toBeTrue();
    });

    // isPasswordRequired: mandatory on edit by default (standard auth)
    it('should require Password on edit under standard auth', () => {
      create();
      expect(component['isPasswordRequired']()).toBeTrue();
    });

    // isPasswordRequired: relaxed under AD/CWUC auth with a NetworkID
    it('should not require Password on edit under AD auth with a NetworkID set', () => {
      auth.getAuthType.and.returnValue(of(MidasAuthType.AD));
      userDefinitionService.getUser.and.returnValue(of(loadedUser({ NetworkID: 'DOMAIN\\jdoe' })));
      create();
      expect(component['isPasswordRequired']()).toBeFalse();
    });

    // isPasswordRequired: never required under SSO
    it('should never require Password under SSO', () => {
      auth.getAuthType.and.returnValue(of(MidasAuthType.SSO));
      create();
      expect(component['isPasswordRequired']()).toBeFalse();
    });

    // isPasswordRequired: deactivating an existing record exempts it
    it('should not require Password on an already-deactivated record', () => {
      userDefinitionService.getUser.and.returnValue(of(loadedUser({ UserID: '' })));
      create();
      expect(component['isPasswordRequired']()).toBeFalse();
    });
  });

  describe('applyCopyFrom', () => {
    // the exclusion list is left blank on the new record; everything else is copied
    it('should blank the excluded fields and copy everything else from the source', () => {
      create();
      const blank = loadedUser({ OID: 0, LockID: 0, LockMessage: '' });
      const source = loadedUser({
        OID: 55,
        Name: 'Source,User',
        UserID: 'SRC',
        LockedOut: true,
        EMailAddress: 'src@x.com',
        Comments: 'old comment',
        Employee: { OID: 1, Name: 'Emp', Code: 'E' },
        NetworkID: 'NET',
        Provider: { OID: 2, Name: 'Prov', Code: 'P' },
        SSOLogin: 'sso',
        EUMEmail: 'src@eum.com',
        AllowUserToChangePassword: true,
        PrivacyProfile: { OID: 3, Name: 'Priv', Code: 'PR' },
      });
      const result = component['applyCopyFrom'](blank, source);

      expect(result.Name).toBe('');
      expect(result.UserID).toBe('');
      expect(result.LockedOut).toBeFalse();
      expect(result.RoleUsers).toEqual([]);
      expect(result.EMailAddress).toBe('');
      expect(result.Comments).toBe('');
      expect(result.Employee).toEqual({ OID: 0, Name: '', Code: '' });
      expect(result.NetworkID).toBe('');
      expect(result.Provider).toEqual({ OID: 0, Name: '', Code: '' });
      expect(result.SSOLogin).toBe('');
      expect(result.EUMEmail).toBe('');
      expect(result.Password).toBe('');

      // copied through
      expect(result.AllowUserToChangePassword).toBeTrue();
      expect(result.PrivacyProfile).toEqual({ OID: 3, Name: 'Priv', Code: 'PR' });

      // identity/lock come from the blank target, never the source
      expect(result.OID).toBe(0);
      expect(result.LockID).toBe(0);
    });
  });

  describe('onPasswordChanged / password blur / password errors', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
    });

    // retyping the placeholder is treated as untouched
    it('should treat the unchanged placeholder as "not retyped"', () => {
      component['headerForm'].get('Password').setValue('\u0001XXXXXXXXXXXXXX');
      component['onPasswordChanged']();
      expect(component['newPassword']).toBeNull();
    });

    // any other value is captured as the new plaintext password
    it('should capture a genuinely new password value', () => {
      component['headerForm'].get('Password').setValue('S3cret123');
      component['onPasswordChanged']();
      expect(component['newPassword']).toBe('S3cret123');
    });

    // blur sets the touched flag used to gate the length error
    it('should mark Password touched and set passwordBlurred on blur', () => {
      component['onPasswordBlur']();
      expect(component['headerForm'].get('Password').touched).toBeTrue();
      expect(component['passwordBlurred']).toBeTrue();
    });

    // the length error is suppressed until the field has been blurred
    it('should suppress the length error until Password has been blurred', () => {
      component['headerForm'].get('Password').setErrors({ lengthRange: { min: 6, max: 64 } });
      expect(component['passwordHasError']()).toBeFalse();
      component['passwordBlurred'] = true;
      expect(component['passwordHasError']()).toBeTrue();
      expect(component['passwordValidationError']()).toBe('Password must be between 6 and 64 characters in length');
    });
  });

  describe('onNameBlur', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
    });

    // an untouched (not dirty) field never fires the duplicate check
    it('should not check for a duplicate when the Name control is not dirty', () => {
      component['onNameBlur']();
      expect(userDefinitionService.checkNameExists).not.toHaveBeenCalled();
      expect(component['headerForm'].get('Name').touched).toBeTrue();
    });

    // a dirty, unchanged-from-last-accepted value is skipped too
    it('should not re-check a value already accepted this session', () => {
      component['lastAcceptedName'] = 'Doe,Jane';
      component['headerForm'].get('Name').setValue('Doe,Jane');
      component['headerForm'].get('Name').markAsDirty();
      component['onNameBlur']();
      expect(userDefinitionService.checkNameExists).not.toHaveBeenCalled();
    });

    // a genuinely changed, non-empty value is checked; no duplicate -> accepted silently
    it('should accept a changed name with no duplicate', () => {
      component['headerForm'].get('Name').setValue('Smith,John');
      component['headerForm'].get('Name').markAsDirty();
      userDefinitionService.checkNameExists.and.returnValue(of(false));
      component['onNameBlur']();
      expect(userDefinitionService.checkNameExists).toHaveBeenCalledWith('Smith,John', 10);
      expect(component['nameDuplicateConfirmed']).toBeFalse();
      expect(component['lastAcceptedName']).toBe('Smith,John');
    });

    // a duplicate hit flags nameDuplicateConfirmed without blocking or reverting the value
    it('should flag nameDuplicateConfirmed on a duplicate hit, keeping the typed value', () => {
      component['headerForm'].get('Name').setValue('Smith,John');
      component['headerForm'].get('Name').markAsDirty();
      userDefinitionService.checkNameExists.and.returnValue(of(true));
      component['onNameBlur']();
      expect(component['nameDuplicateConfirmed']).toBeTrue();
      expect(component['headerForm'].get('Name').value).toBe('Smith,John');
    });

    // a blanked-out name is accepted as its own "last accepted" value, no API call
    it('should accept an emptied Name without calling the API', () => {
      component['headerForm'].get('Name').setValue('');
      component['headerForm'].get('Name').markAsDirty();
      component['onNameBlur']();
      expect(userDefinitionService.checkNameExists).not.toHaveBeenCalled();
      expect(component['lastAcceptedName']).toBe('');
    });
  });

  describe('onUserIdBlur', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
    });

    // upper-cases the typed value
    it('should upper-case the UserID on blur', () => {
      component['headerForm'].get('UserID').setValue('jdoe');
      component['onUserIdBlur']();
      expect(component['headerForm'].get('UserID').value).toBe('JDOE');
    });

    // an already-uppercase value is left alone (no redundant setValue)
    it('should not re-set an already-uppercase value', () => {
      component['headerForm'].get('UserID').setValue('JDOE');
      const control = component['headerForm'].get('UserID');
      spyOn(control, 'setValue');
      component['onUserIdBlur']();
      expect(control.setValue).not.toHaveBeenCalled();
    });
  });

  describe('logAccessOnSave', () => {
    // a new record logs Create
    it('should log Create for a new record', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: 'new-1' };
      userDefinitionService.getUser.and.returnValue(of(loadedUser({ OID: 0 })));
      create();
      const action = component['logAccessOnSave'](component.theData);
      expect(action).toBe(AccessLogAction.Create);
    });

    // an existing record logs Modify
    it('should log Modify for an existing record', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
      const action = component['logAccessOnSave'](component.theData);
      expect(action).toBe(AccessLogAction.Modify);
    });
  });

  describe('saveForm guards', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
    });

    // inquiry mode blocks save entirely
    it('should do nothing in inquiry mode', () => {
      component.isInquiryMode = true;
      component.saveForm(false);
      expect(userDefinitionService.saveUser).not.toHaveBeenCalled();
    });

    // a save already in flight blocks a second concurrent save
    it('should do nothing while a save is already in flight', () => {
      component['saveInFlight'].set(true);
      component.saveForm(false);
      expect(userDefinitionService.saveUser).not.toHaveBeenCalled();
    });

    // a whitespace-only UserID resolves the async uniqueness validator synchronously (the trimmed-blank
    // short-circuit returns of(null) with no server round trip), so theForm never goes PENDING and
    // completeSave runs synchronously instead of waiting on statusChanges.
    it('should save synchronously when no control is left PENDING after beforeSave', () => {
      component['headerForm'].get('UserID').setValue(' ');
      component.saveForm(false);
      expect(userDefinitionService.saveUser).toHaveBeenCalledTimes(1);
    });

    // onSave(null) is a no-op guard (e.g. a cancelled confirm)
    it('should treat onSave(null) as a no-op', () => {
      component['onSave'](null);
      expect(userDefinitionService.saveUser).not.toHaveBeenCalled();
    });
  });

  describe('buildPayload', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
    });

    // the Password member is always empty — plaintext travels via NewPassword, not the record
    it('should always post an empty Password on the record', () => {
      component['headerForm'].get('Password').setValue('whatever');
      const payload = component['buildPayload']();
      expect(payload.Password).toBe('');
    });

    // OID-filtering drops non-positive OIDs from a selection array
    it('should drop non-positive OIDs from a selected list', () => {
      component['tabForm'](UserDefinitionTabId.Facilities).patchValue({ EntryOIDs: [0, -1, 5] });
      const payload = component['buildPayload']();
      expect(payload.EntryFacilities.length).toBe(1);
    });

    // Role context never carries Roles/EMailAddress/NetworkID edits from the User tab fields
    it('should source Roles/EMailAddress/NetworkID from the loaded record under Role context', () => {
      routeParamMap = { FunctionCode: MidasFunctions.ROLEDF, UserOID: '10' };
      userDefinitionService.getUser.and.returnValue(of(loadedUser({ Context: 'R', EMailAddress: 'kept@x.com' })));
      create();
      const payload = component['buildPayload']();
      expect(payload.AllowUserToChangePassword).toBeFalse();
      expect(payload.EMailAddress).toBe('kept@x.com');
    });
  });

  describe('buildSystemSecurity', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
    });

    // a password-only administrator's save preserves the loaded securities untouched
    it('should preserve the loaded securities untouched for a password-only administrator', () => {
      userDefinitionService.hasPasswordSecurityOnly.and.returnValue(of(true));
      const loaded = loadedUser({ SystemSecurity: [{ Security: { OID: 20, Name: 'Reg', Code: '' }, SecurityCode: '', IndependentNode: '', SubLevelSecurity: '' }] });
      userDefinitionService.getUser.and.returnValue(of(loaded));
      create();
      const result = component['buildSystemSecurity']({ SystemManager: false, SecurityOIDs: [] });
      expect(result).toEqual(loaded.SystemSecurity);
    });

    // System Manager checked -> the single OID-1 security, never the tree selection
    it('should return the single SYSTEM MANAGER security when System Manager is checked', () => {
      create();
      const result = component['buildSystemSecurity']({ SystemManager: true, SecurityOIDs: [20, 21] });
      expect(result.length).toBe(1);
      expect(result[0].Security.OID).toBe(1);
    });

    // System Manager unchecked -> walks the tree's selected OIDs instead
    it('should walk the selected OIDs when System Manager is unchecked', () => {
      create();
      const result = component['buildSystemSecurity']({ SystemManager: false, SecurityOIDs: [20] });
      expect(result.map((s) => s.Security.OID)).toEqual([20]);
    });
  });

  describe('onDeactivate', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
    });

    // already-deactivated record guards against a redundant deactivate
    it('should do nothing when the record is already deactivated', () => {
      userDefinitionService.getUser.and.returnValue(of(loadedUser({ UserID: '' })));
      create();
      component['onDeactivate']();
      expect(userDefinitionService.getReminderNoteCount).not.toHaveBeenCalled();
    });

    // the distributed EA Role's Deactivate is locked too (UserDefinition.vb:3326
    // MakeButtonReadOnly(btnAddActDeact, True)) — guarded the same way as isDeactivated() above
    it('should do nothing when the record is the distributed EA Role', () => {
      routeParamMap = { FunctionCode: MidasFunctions.ROLEDF, UserOID: '232' };
      userDefinitionService.getUser.and.returnValue(of(loadedUser({ OID: 232, RoleDefinesEmergencyAccess: true })));
      create();
      component['onDeactivate']();
      expect(userDefinitionService.getReminderNoteCount).not.toHaveBeenCalled();
    });

    // no reminder notes -> deactivates straight away
    it('should deactivate immediately when there are no reminder notes', () => {
      create();
      userDefinitionService.getReminderNoteCount.and.returnValue(of(0));
      component['onDeactivate']();
      expect(userDefinitionService.deactivateUser).toHaveBeenCalled();
    });

    // reminder notes present -> prompts before deactivating
    it('should prompt before deactivating when reminder notes exist', () => {
      create();
      userDefinitionService.getReminderNoteCount.and.returnValue(of(3));
      answers.push('yes');
      component['onDeactivate']();
      expect(shownMessages.some((m) => m.includes('reminder notes'))).toBeTrue();
      // the modal's close is announced on the shared `onHide` emitter, not the local ref returned by `show`
      (modalService.onHide as Subject<void>).next();
      expect(userDefinitionService.deactivateUser).toHaveBeenCalledWith({ User: jasmine.any(Object), DeleteReminderNotes: true });
    });

    // a successful deactivate clears UserID and Password, leaves LockedOut untouched
    it('should clear UserID and Password on a successful deactivate, leaving LockedOut untouched', () => {
      userDefinitionService.getUser.and.returnValue(of(loadedUser({ LockedOut: true })));
      create();
      userDefinitionService.getReminderNoteCount.and.returnValue(of(0));
      component['onDeactivate']();
      expect(component['headerForm'].get('UserID').value).toBe('');
      expect(component['headerForm'].get('Password').value).toBe('');
      expect(component['headerForm'].get('LockedOut').value).toBeTrue();
      expect(component['isDeactivated']()).toBeTrue();
    });
  });

  describe('onTreeBuildIncomplete', () => {
    it('should show the corrected (typo-free) incomplete-tree message', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
      component['onTreeBuildIncomplete']('Some Node');
      expect(shownMessages.some((m) => m.includes('Some Node') && m.includes('Please contact Midas+ Support.'))).toBeTrue();
    });
  });

  describe('getDataToStore / assignDataFromStorage round trip', () => {
    it('should restore loaded flags and reference data from a prior pill', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
      const stored = component['getDataToStore']();
      expect(stored.theData.user.OID).toBe(10);

      const fresh = TestBed.createComponent(UserDefinitionComponent).componentInstance;
      fresh['assignDataFromStorage'](stored);
      expect(fresh['loaded']).toBeTrue();
      expect(fresh['loadedUser']?.OID).toBe(10);
    });

    // a null stored payload is a safe no-op
    it('should do nothing when there is no stored payload', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
      expect(() => component['assignDataFromStorage'](null)).not.toThrow();
    });

    // AB#1778217 — getDataToStore must carry the pristine rolesCatalog alongside the EA-merged roles(),
    // so a pill restored later can diff against the catalog rather than the already-merged list
    it('should include rolesCatalog in referenceData', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
      (component as any).rolesCatalog = [{ OID: 1, Name: 'Admin', Code: '' }];
      const stored = component['getDataToStore']();
      expect(stored.referenceData.rolesCatalog).toEqual([{ OID: 1, Name: 'Admin', Code: '' }]);
    });
  });

  describe('getDataToStore / assignDataFromStorage — System/Worklist tree expand positions (AB#1809346)', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
    });

    // the two plain fields (deliberately not signals — see their own doc comment on the loop risk)
    // round-trip through the storage payload under the `V2` key
    it('should write the current systemTreeExpandedPositions/worklistTreeExpandedPositions under the V2 key', () => {
      (component as any).systemTreeExpandedPositions = ['0>10'];
      (component as any).worklistTreeExpandedPositions = [];
      const stored = component['getDataToStore']();
      expect(stored.referenceData.systemTreeExpandedPositionsV2).toEqual(['0>10']);
      expect(stored.referenceData.worklistTreeExpandedPositionsV2).toEqual([]);
    });

    // `null` (never rendered / never restored) must serialise as `undefined`, not `null` — a stored
    // `[]` means something different ("genuinely nothing expanded") from "nothing known at all"
    it('should write undefined, not null, when a field has never been populated', () => {
      (component as any).systemTreeExpandedPositions = null;
      (component as any).worklistTreeExpandedPositions = null;
      const stored = component['getDataToStore']();
      expect(stored.referenceData.systemTreeExpandedPositionsV2).toBeUndefined();
      expect(stored.referenceData.worklistTreeExpandedPositionsV2).toBeUndefined();
    });

    // restoring a stored V2 snapshot assigns it straight onto the plain fields
    it('should restore systemTreeExpandedPositions/worklistTreeExpandedPositions from the V2 key', () => {
      component['assignDataFromStorage']({
        theData: { OID: 10 },
        loaded: true,
        referenceData: {
          roles: [],
          users: [],
          dashboards: [],
          facilities: [],
          payers: [],
          indicators: [],
          focusStudies: [],
          emailGroups: [],
          reviewers: [],
          securities: [],
          treeDefinitions: [],
          hasPasswordSecurityOnly: false,
          systemTreeExpandedPositionsV2: ['0>10', '10>20'],
          worklistTreeExpandedPositionsV2: [],
        },
      } as never);

      expect((component as any).systemTreeExpandedPositions).toEqual(['0>10', '10>20']);
      expect((component as any).worklistTreeExpandedPositions).toEqual([]);
    });

    // no V2 key in the stored referenceData — either an older pre-rename pill, or one written by an
    // earlier, now-invalidated revision of this same fix (AB#1809346) — must fall back to `null`, not
    // `undefined` or a stale value, so the tree's own first-build default applies rather than
    // reproducing a corrupted collapse
    it('should fall back to null when the stored referenceData has no V2 key', () => {
      (component as any).systemTreeExpandedPositions = ['stale'];
      (component as any).worklistTreeExpandedPositions = ['stale'];

      component['assignDataFromStorage']({
        theData: { OID: 10 },
        loaded: true,
        referenceData: {
          roles: [],
          users: [],
          dashboards: [],
          facilities: [],
          payers: [],
          indicators: [],
          focusStudies: [],
          emailGroups: [],
          reviewers: [],
          securities: [],
          treeDefinitions: [],
          hasPasswordSecurityOnly: false,
        },
      } as never);

      expect((component as any).systemTreeExpandedPositions).toBeNull();
      expect((component as any).worklistTreeExpandedPositions).toBeNull();
    });
  });

  describe('persist (saveForm success path and server-warning retries)', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
    });

    // a clean save completes the flow through to afterSave (pristine form, footer updated)
    // fakeAsync/tick: beforeSave() re-triggers UserID's debounced (400ms) async uniqueness validator,
    // which leaves theForm PENDING until it resolves — saveForm() itself waits on statusChanges for this.
    it('should save and settle the form to pristine on a successful save', fakeAsync(() => {
      userDefinitionService.saveUser.and.returnValue(of({ Saved: true, UserOID: 10 } as never));
      component.saveForm(false);
      tick(400);
      expect(userDefinitionService.saveUser).toHaveBeenCalledTimes(1);
      expect(component['theForm'].pristine).toBeTrue();
      expect(openItems.setItemIsDirty).toHaveBeenCalledWith(0, false);
    }));

    // a password-rule rejection surfaces as a blocking message, not a generic toast
    it('should show a blocking message when the server rejects the password rule', fakeAsync(() => {
      userDefinitionService.saveUser.and.returnValue(of({ Saved: false, PasswordRuleMessage: 'Too short' } as never));
      component.saveForm(false);
      tick(400);
      expect(shownMessages.some((m) => m.includes('Too short'))).toBeTrue();
      expect(toast.genericToast).not.toHaveBeenCalled();
    }));

    // a duplicate SSO login ID surfaces as a blocking message naming the other user
    it('should show a blocking message naming the other user on a duplicate SSO login', fakeAsync(() => {
      userDefinitionService.saveUser.and.returnValue(of({ Saved: false, DuplicateSSOLoginUserName: 'Smith,John' } as never));
      component.saveForm(false);
      tick(400);
      expect(shownMessages.some((m) => m.includes('Smith,John'))).toBeTrue();
    }));

    // no securities assigned -> confirm-and-retry re-posts with ConfirmedNoSecurities true
    it('should confirm and retry with ConfirmedNoSecurities when the server requires it', fakeAsync(() => {
      userDefinitionService.saveUser.and.returnValues(
        of({ Saved: false, RequiresNoSecuritiesConfirmation: true } as never),
        of({ Saved: true, UserOID: 10 } as never)
      );
      answers.push('yes');
      component.saveForm(false);
      tick(400);
      // the confirm callback is wired through the shared modalService.onHide emitter
      (modalService.onHide as Subject<void>).next();
      expect(shownMessages.some((m) => m.includes('does not have any securities'))).toBeTrue();
      expect(userDefinitionService.saveUser).toHaveBeenCalledTimes(2);
      expect((userDefinitionService.saveUser.calls.mostRecent().args[0] as { ConfirmedNoSecurities: boolean }).ConfirmedNoSecurities).toBeTrue();
    }));

    // blank facilities/payers -> confirm-and-retry re-posts with ConfirmedBlankAccess true
    it('should confirm and retry with ConfirmedBlankAccess when the server requires it', fakeAsync(() => {
      userDefinitionService.saveUser.and.returnValues(
        of({ Saved: false, RequiresBlankAccessConfirmation: true } as never),
        of({ Saved: true, UserOID: 10 } as never)
      );
      answers.push('yes');
      component.saveForm(false);
      tick(400);
      (modalService.onHide as Subject<void>).next();
      expect(shownMessages.some((m) => m.includes('blank facilities or payers'))).toBeTrue();
      expect(userDefinitionService.saveUser).toHaveBeenCalledTimes(2);
      expect((userDefinitionService.saveUser.calls.mostRecent().args[0] as { ConfirmedBlankAccess: boolean }).ConfirmedBlankAccess).toBeTrue();
    }));

    // declining the confirm prompt does not retry the save
    it('should not retry the save when the confirm prompt is declined', fakeAsync(() => {
      userDefinitionService.saveUser.and.returnValue(of({ Saved: false, RequiresNoSecuritiesConfirmation: true } as never));
      answers.push('no');
      component.saveForm(false);
      tick(400);
      expect(userDefinitionService.saveUser).toHaveBeenCalledTimes(1);
    }));

    // a refusal carrying none of the known flags falls back to a generic toast
    it('should show a generic toast when the server refuses without a known reason', fakeAsync(() => {
      userDefinitionService.saveUser.and.returnValue(of({ Saved: false } as never));
      component.saveForm(false);
      tick(400);
      expect(toast.genericToast).toHaveBeenCalledWith('Changes could not be saved', jasmine.any(String), 'error');
    }));

    // a transport/server error also surfaces as a generic toast and clears saveInFlight
    it('should show a generic toast and clear saveInFlight on a request error', fakeAsync(() => {
      userDefinitionService.saveUser.and.returnValue(throwError(() => new Error('boom')));
      component.saveForm(false);
      tick(400);
      expect(toast.genericToast).toHaveBeenCalledWith('Changes could not be saved', jasmine.any(String), 'error');
      expect(component['saveInFlight']()).toBeFalse();
    }));
  });

  describe('finishSaveWithDashboardRetry', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: 'new-1' };
      userDefinitionService.getUser.and.returnValue(of(loadedUser({ OID: 0 })));
      create();
    });

    // an update (not a Create) never re-posts, regardless of Dashboards selection
    it('should go straight to afterSave for an existing record, without a second saveUser call', () => {
      component['tabForm'](component['allTabs']()[0].id).get('DashboardOIDs')?.setValue([5]);
      component['finishSaveWithDashboardRetry'](10, false, false, false, false, AccessLogAction.Modify);
      expect(userDefinitionService.saveUser).not.toHaveBeenCalled();
      expect(component['theForm'].pristine).toBeTrue();
    });

    // a Create with no Dashboards selected never re-posts
    it('should go straight to afterSave for a Create with no Dashboards selected', () => {
      component['tabForm'](component['allTabs']()[0].id).get('DashboardOIDs')?.setValue([]);
      component['finishSaveWithDashboardRetry'](10, true, false, false, false, AccessLogAction.Create);
      expect(userDefinitionService.saveUser).not.toHaveBeenCalled();
    });

    // a Create with Dashboards selected re-posts as an Update, with NewPassword null
    it('should re-post as an Update with a null NewPassword when a Create selected Dashboards', () => {
      component['tabForm'](component['allTabs']()[0].id).get('DashboardOIDs')?.setValue([7]);
      component['finishSaveWithDashboardRetry'](10, true, false, false, false, AccessLogAction.Create);
      expect(userDefinitionService.saveUser).toHaveBeenCalledTimes(1);
      expect((userDefinitionService.saveUser.calls.mostRecent().args[0] as { NewPassword: string | null }).NewPassword).toBeNull();
      expect(component['userOID']).toBe(10);
    });

    // the retry failing is swallowed — afterSave still runs rather than blocking the rest of the save flow
    it('should still reach afterSave when the Dashboards retry errors', () => {
      userDefinitionService.saveUser.and.returnValue(throwError(() => new Error('boom')));
      component['tabForm'](component['allTabs']()[0].id).get('DashboardOIDs')?.setValue([7]);
      component['finishSaveWithDashboardRetry'](10, true, false, false, false, AccessLogAction.Create);
      expect(component['theForm'].pristine).toBeTrue();
    });
  });

  describe('rewriteURL', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
    });

    // rewrites the trailing path segment to the saved OID and pushes it via Location.go (no reload)
    it('should rewrite the last path segment to the saved OID and update the footer', () => {
      const segments = [{ path: 'user-definition' }, { path: 'DP' }, { path: '0' }];
      router.parseUrl.and.returnValue({ root: { children: { primary: { segments } } } } as never);
      router.serializeUrl.and.returnValue('/user-definition/DP/10');
      component['userOID'] = 10;

      component['rewriteURL']();

      expect(segments[2].path).toBe('10');
      expect(router.serializeUrl).toHaveBeenCalled();
      const location = TestBed.inject(Location) as jasmine.SpyObj<Location>;
      expect(location.go).toHaveBeenCalledWith('/user-definition/DP/10');
    });

    // no primary segments on the current URL -> safe no-op, no history rewrite
    it('should do nothing when the current URL has no primary segments', () => {
      router.parseUrl.and.returnValue({ root: { children: {} } } as never);
      const location = TestBed.inject(Location) as jasmine.SpyObj<Location>;
      (location.go as jasmine.Spy).calls.reset();

      expect(() => component['rewriteURL']()).not.toThrow();
      expect(location.go).not.toHaveBeenCalled();
    });
  });

  describe('prefetchRemainingTabs', () => {
    // loadReferenceData (called from ngOnInit) fires prefetchRemainingTabs once critical-path data loads
    it('should populate every remaining tab and flip its loaded flag', () => {
      userDefinitionService.getSecurities.and.returnValue(of({ SystemSecurities: [{ Security: { OID: 1, Name: 'Reg', Code: '' }, SecurityCode: '', IndependentNode: '', SubLevelSecurity: '' }] } as never));
      userDefinitionService.getTreeDefinitions.and.returnValue(of({ TreeNodeDefinition: [{ OID: 2 } as never] } as never));
      userDefinitionService.hasPasswordSecurityOnly.and.returnValue(of(true));
      userDefinitionService.getLookup.and.callFake((which: unknown) => of([{ OID: 1, Name: `${which}`, Code: '' } as never]));

      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();

      expect((component as any).securities().length).toBe(1);
      expect((component as any).treeDefinitions().length).toBe(1);
      expect((component as any).hasPasswordSecurityOnly()).toBeTrue();
      expect((component as any).facilities().length).toBe(1);
      expect((component as any).payers().length).toBe(1);
      expect((component as any).indicators().length).toBe(1);
      expect((component as any).focusStudies().length).toBe(1);
      expect((component as any).reviewers().length).toBe(1);
      expect((component as any).emailGroups().length).toBe(1);

      expect((component as any)['systemTabDataLoaded']()).toBeTrue();
      expect((component as any)['worklistTabDataLoaded']()).toBeTrue();
      expect((component as any)['facilitiesTabDataLoaded']()).toBeTrue();
      expect((component as any)['payersTabDataLoaded']()).toBeTrue();
      expect((component as any)['indicatorsTabDataLoaded']()).toBeTrue();
      expect((component as any)['emailGroupsTabDataLoaded']()).toBeTrue();
    });

    // the System tab's fetch failing is swallowed (logged) rather than thrown, and leaves its flag false
    it('should swallow a System tab prefetch failure without throwing', () => {
      userDefinitionService.getSecurities.and.returnValue(throwError(() => new Error('boom')));
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      expect(() => create()).not.toThrow();
      expect((component as any)['systemTabDataLoaded']()).toBeFalse();
    });

    // the per-lookup catchError means a single tab's fetch erroring still resolves to an empty list rather
    // than blocking that tab (or any other tab) from flipping its loaded flag
    it('should resolve a failed lookup to an empty list rather than blocking that tab or the others', () => {
      userDefinitionService.getLookup.and.callFake((which: unknown) =>
        which === UserDefinitionLookup.Facilities ? throwError(() => new Error('boom')) : of([{ OID: 1, Name: '', Code: '' } as never])
      );
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
      expect((component as any).facilities()).toEqual([]);
      expect((component as any)['facilitiesTabDataLoaded']()).toBeTrue();
      expect((component as any).payers().length).toBe(1);
      expect((component as any)['payersTabDataLoaded']()).toBeTrue();
    });
  });

  describe('critical-path rolesOrUsers load — rolesCatalog', () => {
    // AB#1778217 — rolesCatalog must track the pristine Roles lookup (User context) so later diffs
    // against it (sortCheckboxListsBySelection) aren't fooled by roles() once it's been merged with
    // the EA role.
    it('should set rolesCatalog from the Roles lookup for User context', () => {
      userDefinitionService.getLookup.and.callFake((which: unknown) =>
        which === UserDefinitionLookup.Roles ? of([{ OID: 1, Name: 'Admin', Code: '' }]) : of([])
      );
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();

      expect((component as any).roles()).toEqual([{ OID: 1, Name: 'Admin', Code: '' }]);
      expect((component as any).rolesCatalog).toEqual([{ OID: 1, Name: 'Admin', Code: '' }]);
    });

    // Role context loads Users instead, and must not populate rolesCatalog at all
    it('should leave rolesCatalog empty for Role context and populate users instead', () => {
      userDefinitionService.getUser.and.returnValue(of(loadedUser({ Context: 'R' })));
      userDefinitionService.getLookup.and.callFake((which: unknown) =>
        which === UserDefinitionLookup.Users ? of([{ OID: 5, Name: 'Jo', Code: '' }]) : of([])
      );
      routeParamMap = { FunctionCode: MidasFunctions.ROLEDF, UserOID: '10' };
      create();

      expect((component as any).users()).toEqual([{ OID: 5, Name: 'Jo', Code: '' }]);
      expect((component as any).rolesCatalog).toEqual([]);
    });
  });

  describe('onCancel', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
    });

    // a pristine form leaves immediately, with no confirm modal
    it('should leave the page directly when the form is pristine', () => {
      spyOn(component, 'leavePage');
      component['onCancel']();
      expect(component.leavePage).toHaveBeenCalledWith(component.theData, component['accessLog']);
      expect(shownMessages.length).toBe(0);
    });

    // a dirty form prompts, and "Discard Changes" leaves the page without saving
    it('should leave the page on Discard Changes without calling saveForm', () => {
      spyOn(component, 'leavePage');
      spyOn(component, 'saveForm');
      component['theForm'].markAsDirty();
      answers.push('Discard');
      component['onCancel']();
      expect(shownMessages.some((m) => m.includes('save your changes'))).toBeTrue();
      (modalService.onHide as Subject<void>).next();
      expect(component.leavePage).toHaveBeenCalled();
      expect(component.saveForm).not.toHaveBeenCalled();
    });

    // a dirty form prompts, and "Cancel" in the modal leaves the page open
    it('should stay on the page when Cancel is chosen in the unsaved-changes modal', () => {
      spyOn(component, 'leavePage');
      component['theForm'].markAsDirty();
      answers.push('cancel');
      component['onCancel']();
      (modalService.onHide as Subject<void>).next();
      expect(component.leavePage).not.toHaveBeenCalled();
    });
  });

  describe('sortCheckboxListsBySelection', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
    });

    // selected roles move to the front of the Roles list, unselected roles keep their relative order
    it('should move the selected roles to the front of the list', () => {
      (component as any).roles.set([
        { OID: 1, Name: 'A', Code: '' },
        { OID: 2, Name: 'B', Code: '' },
        { OID: 3, Name: 'C', Code: '' },
      ]);
      (component as any).rolesCatalog = [
        { OID: 1, Name: 'A', Code: '' },
        { OID: 2, Name: 'B', Code: '' },
        { OID: 3, Name: 'C', Code: '' },
      ];
      component['sortCheckboxListsBySelection'](
        loadedUser({ Roles: [{ Role: { OID: 2, Name: 'B', Code: '' } }] })
      );
      expect((component as any).roles().map((r: UserDefinitionLookupItem) => r.OID)).toEqual([2, 1, 3]);
    });

    // selected dashboards move to the front, independent of the Roles list
    it('should move the selected dashboards to the front of the list', () => {
      (component as any).dashboards.set([
        { OID: 1, Name: 'A', Code: '' },
        { OID: 2, Name: 'B', Code: '' },
      ]);
      component['sortCheckboxListsBySelection'](
        loadedUser({ Dashboards: [{ Dashboard: { OID: 2, Name: 'B' } }] })
      );
      expect((component as any).dashboards().map((d: UserDefinitionLookupItem) => d.OID)).toEqual([2, 1]);
    });

    // no selection on a given collection leaves that list untouched (no needless re-sort/signal write)
    it('should leave a list untouched when the record carries no selection for it', () => {
      const original = [
        { OID: 1, Name: 'A', Code: '' },
        { OID: 2, Name: 'B', Code: '' },
      ];
      (component as any).reviewers.set(original);
      component['sortCheckboxListsBySelection'](loadedUser({ WorklistReviewerRestrictions: [] }));
      expect((component as any).reviewers()).toBe(original);
    });

    // AB#1778217 — the distributed EA Role is excluded from the pickable catalog but still present on
    // the record; it must be appended to the grid's items and flagged in disabledRoleOIDs so the row
    // renders checked and locked instead of disappearing.
    it('should append a selected role missing from the catalog and flag it in disabledRoleOIDs', () => {
      (component as any).roles.set([{ OID: 1, Name: 'A', Code: '' }]);
      (component as any).rolesCatalog = [{ OID: 1, Name: 'A', Code: '' }];
      component['sortCheckboxListsBySelection'](
        loadedUser({ Roles: [{ Role: { OID: 99, Name: 'Midas+ Emergency Access', Code: '' } }] })
      );
      expect((component as any).roles().map((r: UserDefinitionLookupItem) => r.OID)).toEqual([99, 1]);
      expect((component as any).disabledRoleOIDs()).toEqual([99]);
    });

    // every selected role already in the catalog -> disabledRoleOIDs stays empty
    it('should leave disabledRoleOIDs empty when every selected role is already in the catalog', () => {
      (component as any).roles.set([{ OID: 1, Name: 'A', Code: '' }]);
      (component as any).rolesCatalog = [{ OID: 1, Name: 'A', Code: '' }];
      component['sortCheckboxListsBySelection'](loadedUser({ Roles: [{ Role: { OID: 1, Name: 'A', Code: '' } }] }));
      expect((component as any).disabledRoleOIDs()).toEqual([]);
    });

    // the idempotency bug this diff fixes: sortCheckboxListsBySelection may run twice (e.g. form
    // patch + a later re-sort) — once roles() already contains the merged-in EA role, a diff against
    // roles() itself would see it as "not missing" and silently drop disabledRoleOIDs. Diffing against
    // the untouched rolesCatalog instead keeps the missing role (and its locked state) stable.
    it('should keep a missing role flagged in disabledRoleOIDs across a second, idempotent call', () => {
      (component as any).roles.set([{ OID: 1, Name: 'A', Code: '' }]);
      (component as any).rolesCatalog = [{ OID: 1, Name: 'A', Code: '' }];
      const user = loadedUser({ Roles: [{ Role: { OID: 99, Name: 'Midas+ Emergency Access', Code: '' } }] });

      component['sortCheckboxListsBySelection'](user);
      expect((component as any).disabledRoleOIDs()).toEqual([99]);

      // roles() now already contains OID 99 merged in; re-running must not lose the flag
      component['sortCheckboxListsBySelection'](user);
      expect((component as any).roles().map((r: UserDefinitionLookupItem) => r.OID)).toEqual([99, 1]);
      expect((component as any).disabledRoleOIDs()).toEqual([99]);
    });

    // AB#1778217 — stale EA role retained bug: once a missing role (e.g. EA) is merged into roles(),
    // a later call with NO roles selected (roleOIDs empty) must still reset roles() back to the pristine
    // catalog instead of leaving the earlier merge in place, since roles.set(...) used to be skipped
    // entirely whenever roleOIDs was empty.
    it('should reset roles() to the pristine catalog when a later call has no selected roles', () => {
      (component as any).roles.set([{ OID: 1, Name: 'A', Code: '' }]);
      (component as any).rolesCatalog = [{ OID: 1, Name: 'A', Code: '' }];
      component['sortCheckboxListsBySelection'](
        loadedUser({ Roles: [{ Role: { OID: 99, Name: 'Midas+ Emergency Access', Code: '' } }] })
      );
      expect((component as any).roles().map((r: UserDefinitionLookupItem) => r.OID)).toEqual([99, 1]);
      expect((component as any).disabledRoleOIDs()).toEqual([99]);

      component['sortCheckboxListsBySelection'](loadedUser({ Roles: [] }));
      expect((component as any).roles().map((r: UserDefinitionLookupItem) => r.OID)).toEqual([1]);
      expect((component as any).disabledRoleOIDs()).toEqual([]);
    });
  });

  describe('showLockModal (via handleLockInfo)', () => {
    // a lock on a brand-new record is fatal: OK on the modal leaves the page
    it('should leave the page when OK is clicked on a brand-new record\'s lock message', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: 'new-1' };
      userDefinitionService.getUser.and.returnValue(of(loadedUser({ OID: 0, LockMessage: 'In use' })));
      create();
      spyOn(component, 'leavePage');
      answers.push('ok');
      (modalService.onHide as Subject<void>).next();
      expect(shownMessages.some((m) => m.includes('cannot be entered at this time'))).toBeTrue();
      expect(component.leavePage).toHaveBeenCalled();
    });

    // a lock on an existing record just converts to Inquiry mode: OK dismisses without leaving
    it('should stay on the page (Inquiry mode) when OK is clicked on an existing locked record', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      userDefinitionService.getUser.and.returnValue(of(loadedUser({ LockMessage: 'Locked by Bob' })));
      create();
      spyOn(component, 'leavePage');
      answers.push('ok');
      (modalService.onHide as Subject<void>).next();
      expect(shownMessages.some((m) => m.includes('converted to Inquiry mode'))).toBeTrue();
      expect(component.leavePage).not.toHaveBeenCalled();
    });
  });

  describe('sidebar comments (loadSecureCommentSettings / registerForSidebarComments / toggleCommentSidebar)', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
    });

    // the secured flag comes from CoreService's lookup, keyed off the legacy field id
    it('should set secureComments from the server response', () => {
      coreService.getSecureComment.and.returnValue(of({ Secured: true }) as never);
      create();
      expect(coreService.getSecureComment).toHaveBeenCalledWith('UserDefn.Comments');
      expect(component['secureComments']).toBeTrue();
    });

    // a failed secure-comment lookup defaults to not-secured rather than blocking the form
    it('should default secureComments to false when the lookup errors', () => {
      coreService.getSecureComment.and.returnValue(throwError(() => new Error('boom')) as never);
      expect(() => create()).not.toThrow();
      expect(component['secureComments']).toBeFalse();
    });

    // toggling flips the sidebar service's status to the opposite of its current state
    it('should toggle the comment sidebar to the opposite of its current state', () => {
      create();
      component['sidebarEnabled'] = false;
      component['toggleCommentSidebar']();
      expect(sidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(true);
    });

    // while the sidebar is open, its status pushes the live Comments field value
    it('should push the current Comments value when the sidebar is open', () => {
      create();
      component['sidebarEnabled'] = true;
      component['headerForm'].get('Comments').setValue('note text');
      component['pushSidebarCommentDetails']();
      expect(sidebarCommentService.setCommentDetails).toHaveBeenCalledWith(
        jasmine.objectContaining({ id: 'sidebarComment', commentsData: 'note text' })
      );
    });

    // while the sidebar is closed, nothing is pushed
    it('should push nothing while the sidebar is closed', () => {
      create();
      component['sidebarEnabled'] = false;
      (sidebarCommentService.setCommentDetails as jasmine.Spy).calls.reset();
      component['pushSidebarCommentDetails']();
      expect(sidebarCommentService.setCommentDetails).not.toHaveBeenCalled();
    });

    // a status change from the sidebar service flips sidebarEnabled and re-pushes the panel's details
    it('should flip sidebarEnabled and push details when the sidebar status changes', () => {
      const status = new BehaviorSubject(false);
      sidebarCommentService.getCommentSidebarStatus.and.returnValue(status);
      create();
      (sidebarCommentService.setCommentDetails as jasmine.Spy).calls.reset();
      status.next(true);
      expect(component['sidebarEnabled']).toBeTrue();
      expect(sidebarCommentService.setCommentDetails).toHaveBeenCalled();
    });

    // a comment typed from the sidebar panel patches the Comments control and marks it dirty
    it('should patch Comments from a sidebar-typed comment and mark it dirty', () => {
      const details = new BehaviorSubject<unknown>(null);
      sidebarCommentService.getCommentDetails.and.returnValue(details as never);
      create();
      details.next('typed from sidebar');
      expect(component['headerForm'].get('Comments').value).toBe('typed from sidebar');
      expect(component['headerForm'].get('Comments').dirty).toBeTrue();
    });
  });

  describe('password length rule (passwordLengthValidator / loadPasswordSecurityDefn)', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
    });

    // a password shorter than the server's configured minimum is flagged
    it('should flag a password shorter than the configured minimum', () => {
      auth.getPasswordInfo.and.returnValue(of({ MinNumberChars: '8', MaxNumberChars: '20' } as never));
      create();
      component['headerForm'].get('Password').setValue('short');
      expect(component['headerForm'].get('Password').hasError('lengthRange')).toBeTrue();
    });

    // a password within range passes
    it('should accept a password within the configured range', () => {
      auth.getPasswordInfo.and.returnValue(of({ MinNumberChars: '4', MaxNumberChars: '20' } as never));
      create();
      component['headerForm'].get('Password').setValue('longenough');
      expect(component['headerForm'].get('Password').hasError('lengthRange')).toBeFalse();
    });

    // the untouched placeholder is never flagged, regardless of its own length vs. the configured range
    it('should never flag the unchanged password placeholder', () => {
      auth.getPasswordInfo.and.returnValue(of({ MinNumberChars: '20', MaxNumberChars: '30' } as never));
      create();
      expect(component['headerForm'].get('Password').hasError('lengthRange')).toBeFalse();
    });

    // a failed lookup of the security definition leaves the field unvalidated rather than blocking save
    it('should leave the length rule unvalidated when the security-defn lookup errors', () => {
      auth.getPasswordInfo.and.returnValue(throwError(() => new Error('boom')) as never);
      expect(() => create()).not.toThrow();
      component['headerForm'].get('Password').setValue('x');
      expect(component['headerForm'].get('Password').hasError('lengthRange')).toBeFalse();
    });
  });

  describe('buildPayload lookup helpers (lookupTerm / lookupDashboard / securityTerm / loadedWorklistSubLevel / term)', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      userDefinitionService.getUser.and.returnValue(
        of(
          loadedUser({
            Employee: { OID: 5, Name: 'Dr. Smith', Code: 'DS' },
            WorklistAdditionalFunctions: [
              { WorklistAdditionalFunctions: { OID: 30, Name: '', Code: '' }, SubLevelSecurity: 'R' },
            ],
          })
        )
      );
      userDefinitionService.getLookup.and.returnValue(of([{ OID: 40, Name: 'Facility A', Code: 'FA' }]));
      userDefinitionService.getSecurities.and.returnValue(
        of({ SystemSecurities: [{ Security: { OID: 30, Name: 'Worklist Sec', Code: '' }, SecurityCode: '', IndependentNode: '', SubLevelSecurity: '' }] } as never)
      );
      create();
    });

    // Employee round-trips through `term()` with its loaded Name/Code preserved
    it('should preserve the loaded Employee term', () => {
      const payload = component['buildPayload']();
      expect(payload.Employee).toEqual({ OID: 5, Name: 'Dr. Smith', Code: 'DS' });
    });

    // a selected facility OID resolves its Name/Code from the facilities lookup via lookupTerm
    it('should resolve a selected facility OID to its lookup Name/Code', () => {
      component['tabForm'](UserDefinitionTabId.Facilities).patchValue({ EntryOIDs: [40] });
      const payload = component['buildPayload']();
      expect(payload.EntryFacilities).toEqual([{ EntryFacilities: { OID: 40, Name: 'Facility A', Code: 'FA' } }]);
    });

    // a worklist grant carries its loaded SubLevelSecurity forward instead of defaulting to blank
    it('should read the loaded SubLevelSecurity back for a worklist grant', () => {
      component['tabForm'](UserDefinitionTabId.Worklist).patchValue({ WorklistOIDs: [30] });
      const payload = component['buildPayload']();
      expect(payload.WorklistAdditionalFunctions).toEqual([
        { SubLevelSecurity: 'R', WorklistAdditionalFunctions: { OID: 30, Name: 'Worklist Sec', Code: '' } },
      ]);
    });

    // a selected dashboard OID resolves through lookupDashboard, which carries no Code member
    it('should resolve a selected dashboard OID with only OID/Name, no Code', () => {
      (component as any).dashboards.set([{ OID: 60, Name: 'Ops Dashboard', Code: '' }]);
      component['tabForm'](component['allTabs']()[0].id).get('DashboardOIDs')?.setValue([60]);
      const payload = component['buildPayload']();
      expect(payload.Dashboards).toEqual([{ Dashboard: { OID: 60, Name: 'Ops Dashboard' } }]);
    });
  });

  describe('field-level hasError/validationError getters (nameHasError / userIdHasError / ssoLoginHasError)', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
    });

    // a blank-on-blur Name shows immediately via its own touched+required check, ahead of submittedInvalid
    it('should flag a required Name error once touched, independent of submittedInvalid', () => {
      const field = component['headerForm'].get('Name');
      field.setValue('');
      field.markAsTouched();
      expect(component['nameHasError']()).toBeTrue();
      expect(component['nameValidationError']()).toBe('Name is required');
    });

    // untouched, the same blank value is not yet flagged
    it('should not flag Name before it has been touched', () => {
      const field = component['headerForm'].get('Name');
      field.setValue('');
      expect(component['nameHasError']()).toBeFalse();
    });

    // UserID's async-validator result is suppressed while the control is disabled (locked/read-only form)
    it('should suppress a stale userIdTaken error while UserID is disabled', () => {
      const field = component['headerForm'].get('UserID');
      field.setErrors({ userIdTaken: true });
      field.disable();
      expect(component['userIdHasError']()).toBeFalse();
    });

    // the same error surfaces normally once the control is enabled
    it('should surface userIdTaken once UserID is enabled', () => {
      const field = component['headerForm'].get('UserID');
      field.setErrors({ userIdTaken: true });
      expect(component['userIdHasError']()).toBeTrue();
      expect(component['validationError'](field)).toBe('ID is already in use');
    });

    // SSOLogin has no disabled gating of its own — it is a plain passthrough to the shared hasError
    it('should surface a non-required SSOLogin error unconditionally', () => {
      const field = component['headerForm'].get('SSOLogin');
      field.setErrors({ noInvalidCacheCharacters: true });
      expect(component['ssoLoginHasError']()).toBeTrue();
    });

    // EUMEmail is the same plain passthrough as SSOLogin
    it('should surface a non-required EUMEmail error unconditionally', () => {
      const field = component['headerForm'].get('EUMEmail');
      field.setErrors({ noInvalidCacheCharacters: true });
      expect(component['eumLoginHasError']()).toBeTrue();
    });
  });

  describe('cleanUpForm', () => {
    // intentionally empty override — only needs to not throw when the base calls it
    it('should be a safe no-op', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
      expect(() => component['cleanUpForm']()).not.toThrow();
    });
  });

  describe('subscribeToFormChanges', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
    });

    // User tab checkbox edits keep the selectedRoleOIDs/selectedUserOIDs/selectedDashboardOIDs signals
    // in sync for the OnPush access-grid children
    it('should sync selectedRoleOIDs when RoleOIDs changes', () => {
      component['tabForm'](UserDefinitionTabId.User).get('RoleOIDs')?.setValue([1, 2]);
      expect(component['selectedRoleOIDs']()).toEqual([1, 2]);
    });

    it('should sync selectedUserOIDs when UserOIDs changes', () => {
      component['tabForm'](UserDefinitionTabId.User).get('UserOIDs')?.setValue([3]);
      expect(component['selectedUserOIDs']()).toEqual([3]);
    });

    it('should sync selectedDashboardOIDs when DashboardOIDs changes', () => {
      component['tabForm'](UserDefinitionTabId.User).get('DashboardOIDs')?.setValue([4, 5]);
      expect(component['selectedDashboardOIDs']()).toEqual([4, 5]);
    });
  });

  describe('releaseLock', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
    });

    // the held lock ID is released and cleared
    it('should release the current lock ID and reset it to 0', () => {
      component['lockId'] = 900;
      component['releaseLock']();
      expect(userDefinitionService.releaseLock).toHaveBeenCalledWith(900);
      expect(component['lockId']).toBe(0);
    });

    // a zero lock ID is never sent to the server
    it('should not call the server when there is no lock to release', () => {
      component['lockId'] = 0;
      component['releaseLock']();
      expect(userDefinitionService.releaseLock).not.toHaveBeenCalled();
    });

    // the current lock and an extra lock (e.g. a copy-from source) are both released, deduplicated if equal
    it('should release both the current and an extra lock ID, deduplicated when equal', () => {
      component['lockId'] = 900;
      component['releaseLock'](900);
      expect(userDefinitionService.releaseLock).toHaveBeenCalledTimes(1);

      userDefinitionService.releaseLock.calls.reset();
      component['lockId'] = 900;
      component['releaseLock'](901);
      expect(userDefinitionService.releaseLock).toHaveBeenCalledTimes(2);
      expect(userDefinitionService.releaseLock).toHaveBeenCalledWith(900);
      expect(userDefinitionService.releaseLock).toHaveBeenCalledWith(901);
    });

    // a release failure is logged, not thrown — the page must still be able to tear down
    it('should not throw when the release call errors', () => {
      userDefinitionService.releaseLock.and.returnValue(throwError(() => new Error('boom')));
      component['lockId'] = 900;
      expect(() => component['releaseLock']()).not.toThrow();
    });
  });

  // loadReferenceData's forkJoin error branch (the "Reference data could not be loaded" toast) is not
  // covered: both forkJoin members are structured so neither can actually emit an error — `lookup()`
  // catches its own errors internally, and `dashboards$` is a plain `of(...)` wrapping a synchronous
  // array map, so a throw there propagates synchronously out of loadReferenceData (and ngOnInit) rather
  // than surfacing as an observable error. Confirmed experimentally; left undocumented in code as it is
  // effectively dead defensive code under the current implementation.

  describe('onTabSelect', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
    });

    // selecting a different tab by its label updates both activeTabId and selectedTab
    it('should switch activeTabId/selectedTab when a different tab is selected', () => {
      component.onTabSelect({ heading: 'System', detail: { name: 'System' } });
      expect(component['activeTabId']()).toBe(UserDefinitionTabId.System);
      expect(component['selectedTab']).toBe('System');
    });

    // re-selecting the already-active tab is a no-op
    it('should do nothing when the already-active tab is re-selected', () => {
      const before = component['activeTabId']();
      component.onTabSelect({ heading: 'User', detail: { name: 'User' } });
      expect(component['activeTabId']()).toBe(before);
    });

    // an unrecognized tab name (e.g. a stale event) is ignored rather than clearing the active tab
    it('should ignore an event naming an unknown tab', () => {
      const before = component['activeTabId']();
      component.onTabSelect({ heading: 'Nope', detail: { name: 'Nope' } });
      expect(component['activeTabId']()).toBe(before);
    });
  });

  describe('validationError override (invalidName / commaNotAllowed)', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
    });

    it('should explain invalidName as the LastName,FirstName format', () => {
      const field = component['headerForm'].get('Name');
      field.setErrors({ invalidName: true });
      expect(component.validationError(field)).toBe('Enter in LastName,FirstName format');
    });

    it('should explain commaNotAllowed for a Role name', () => {
      const field = component['headerForm'].get('Name');
      field.setErrors({ commaNotAllowed: true });
      expect(component.validationError(field)).toBe('Role names cannot contain a comma');
    });
  });

  describe('ngOnDestroy', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
    });

    // a logout with the pill still open releases the record's lock
    it('should release the lock on logout when the page was not already cleaned up', () => {
      auth.isUserLoggedIn.and.returnValue(false);
      component['pageCleanup'] = false;
      component['lockId'] = 900;
      component.ngOnDestroy();
      expect(userDefinitionService.releaseLock).toHaveBeenCalledWith(900);
    });

    // a normal close already ran cleanupPage (pageCleanup=true) — never double-release here
    it('should not release the lock when the page was already cleaned up', () => {
      auth.isUserLoggedIn.and.returnValue(false);
      component['pageCleanup'] = true;
      component['lockId'] = 900;
      component.ngOnDestroy();
      expect(userDefinitionService.releaseLock).not.toHaveBeenCalled();
    });

    // the pill staying open (still logged in) must not release a lock the user still holds
    it('should not release the lock while the user remains logged in', () => {
      auth.isUserLoggedIn.and.returnValue(true);
      component['pageCleanup'] = false;
      component['lockId'] = 900;
      component.ngOnDestroy();
      expect(userDefinitionService.releaseLock).not.toHaveBeenCalled();
    });

    // the comments sidebar is always closed app-wide on teardown, and its prior state is latched first
    it('should capture lastCommentStatus before closing the shared comment sidebar', () => {
      component['sidebarEnabled'] = true;
      component.ngOnDestroy();
      expect(component['lastCommentStatus']).toBeTrue();
      expect(sidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(false);
    });
  });

  describe('ngAfterViewInit', () => {
    // a pill restored with the comments panel open re-opens it one turn later
    it('should re-open the comments sidebar when a restored pill had it open', fakeAsync(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
      component['lastCommentStatus'] = true;
      (sidebarCommentService.setCommentSidebarStatus as jasmine.Spy).calls.reset();
      component.ngAfterViewInit();
      tick();
      expect(sidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(true);
    }));

    // nothing is re-opened when the restored pill never had the panel open
    it('should not touch the comments sidebar when it was not previously open', fakeAsync(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
      component['lastCommentStatus'] = false;
      (sidebarCommentService.setCommentSidebarStatus as jasmine.Spy).calls.reset();
      component.ngAfterViewInit();
      tick();
      expect(sidebarCommentService.setCommentSidebarStatus).not.toHaveBeenCalled();
    }));
  });

  describe('assignDataFromStorage — referenceData restore branch', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
    });

    // a stored referenceData block repopulates every lookup signal and marks every tab pre-loaded,
    // so a pill restore never re-fetches from the API
    it('should repopulate every reference-data signal and mark every tab loaded', () => {
      component['assignDataFromStorage']({
        theData: { OID: 10 },
        loaded: true,
        referenceData: {
          roles: [{ OID: 1, Name: 'Admin', Code: '' }],
          users: [],
          dashboards: [{ OID: 2, Name: 'Ops', Code: '' }],
          facilities: [{ OID: 3, Name: 'Main', Code: '' }],
          payers: [{ OID: 4, Name: 'Medicare', Code: '' }],
          indicators: [{ OID: 5, Name: 'Ind', Code: '' }],
          focusStudies: [{ OID: 6, Name: 'Focus', Code: '' }],
          emailGroups: [{ OID: 7, Name: 'Group', Code: '' }],
          reviewers: [{ OID: 8, Name: 'Rev', Code: '' }],
          securities: [{ Security: { OID: 9, Name: 'Sec', Code: '' }, SecurityCode: '', IndependentNode: '', SubLevelSecurity: '' }],
          treeDefinitions: [{ OID: 10 } as never],
          hasPasswordSecurityOnly: true,
        },
      } as never);

      expect((component as any).roles()).toEqual([{ OID: 1, Name: 'Admin', Code: '' }]);
      expect((component as any).dashboards()).toEqual([{ OID: 2, Name: 'Ops', Code: '' }]);
      expect((component as any).facilities()).toEqual([{ OID: 3, Name: 'Main', Code: '' }]);
      expect((component as any).payers()).toEqual([{ OID: 4, Name: 'Medicare', Code: '' }]);
      expect((component as any).indicators()).toEqual([{ OID: 5, Name: 'Ind', Code: '' }]);
      expect((component as any).focusStudies()).toEqual([{ OID: 6, Name: 'Focus', Code: '' }]);
      expect((component as any).emailGroups()).toEqual([{ OID: 7, Name: 'Group', Code: '' }]);
      expect((component as any).reviewers()).toEqual([{ OID: 8, Name: 'Rev', Code: '' }]);
      expect((component as any).hasPasswordSecurityOnly()).toBeTrue();
      expect((component as any)['referenceDataLoaded']()).toBeTrue();
      expect((component as any)['criticalDataLoaded']()).toBeTrue();
      expect((component as any)['systemTabDataLoaded']()).toBeTrue();
      expect((component as any)['facilitiesTabDataLoaded']()).toBeTrue();
      expect((component as any)['payersTabDataLoaded']()).toBeTrue();
      expect((component as any)['indicatorsTabDataLoaded']()).toBeTrue();
      expect((component as any)['worklistTabDataLoaded']()).toBeTrue();
      expect((component as any)['emailGroupsTabDataLoaded']()).toBeTrue();
      // older stored pills predate rolesCatalog — falls back to the merged roles list
      expect((component as any).rolesCatalog).toEqual([{ OID: 1, Name: 'Admin', Code: '' }]);
    });

    // AB#1778217 — a pill stored after this fix carries the pristine catalog separately from the
    // EA-merged roles list; restore must take rolesCatalog itself, not fall back to roles
    it('should restore rolesCatalog from referenceData.rolesCatalog when present, not just roles', () => {
      component['assignDataFromStorage']({
        theData: { OID: 10 },
        loaded: true,
        referenceData: {
          roles: [{ OID: 99, Name: 'Midas+ Emergency Access', Code: '' }, { OID: 1, Name: 'Admin', Code: '' }],
          rolesCatalog: [{ OID: 1, Name: 'Admin', Code: '' }],
          users: [],
          dashboards: [],
          facilities: [],
          payers: [],
          indicators: [],
          focusStudies: [],
          emailGroups: [],
          reviewers: [],
          securities: [],
          treeDefinitions: [],
          hasPasswordSecurityOnly: false,
        },
      } as never);

      expect((component as any).rolesCatalog).toEqual([{ OID: 1, Name: 'Admin', Code: '' }]);
    });

    // with no referenceData block at all, none of those signals/flags are forced — a genuinely fresh
    // pill still goes through the real loadReferenceData() fetch
    it('should leave the reference-data signals and loaded flags untouched when referenceData is absent', () => {
      (component as any).roles.set([]);
      (component as any)['referenceDataLoaded'].set(false);
      component['assignDataFromStorage']({ theData: { OID: 10 }, loaded: true } as never);
      expect((component as any).roles()).toEqual([]);
      expect((component as any)['referenceDataLoaded']()).toBeFalse();
    });
  });

  describe('assignDataFromStorage — password/name survives patchForm', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
    });

    // a typed-but-unsaved password, its blurred state, and the Name-duplicate info line must all survive
    // patchForm()'s own unconditional reset of those same fields
    it('should restore the in-progress password/name edit state onto the freshly patched form', () => {
      component['assignDataFromStorage']({
        theData: { OID: 10, user: loadedUser({ OID: 10, UserID: 'JDOE' }) },
        loaded: true,
        newPassword: 'Typed1234',
        passwordBlurred: true,
        nameDuplicateConfirmed: true,
        lastAcceptedName: 'Doe,Jane',
      } as never);

      expect(component['newPassword']).toBe('Typed1234');
      expect(component['passwordBlurred']).toBeTrue();
      expect(component['nameDuplicateConfirmed']).toBeTrue();
      expect(component['lastAcceptedName']).toBe('Doe,Jane');
      expect(component['headerForm'].get('Password').value).toBe('Typed1234');
      expect(component['headerForm'].get('Password').touched).toBeTrue();
    });

    // with no in-progress password typed, the restored value stays null and the control is left alone
    it('should leave the Password control alone when there is no in-progress password to restore', () => {
      component['assignDataFromStorage']({
        theData: { OID: 10, user: loadedUser({ OID: 10, UserID: 'JDOE' }) },
        loaded: true,
        newPassword: null,
      } as never);
      expect(component['newPassword']).toBeNull();
      expect(component['headerForm'].get('Password').touched).toBeFalse();
    });

    // a client-writable, non-positive/non-integer lock id is untrusted and must never become a lock this
    // screen later tries to release
    it('should reject a non-positive or non-integer stored lock id', () => {
      component['assignDataFromStorage']({ theData: { OID: 10 }, loaded: true, lockId: -5 } as never);
      expect(component['lockId']).toBe(0);
      component['assignDataFromStorage']({ theData: { OID: 10 }, loaded: true, lockId: 1.5 } as never);
      expect(component['lockId']).toBe(0);
    });
  });

  describe('ngOnInit re-entry on the same pill (restore branches)', () => {
    // same OID, already loaded, and reference data was already restored — the "instant" branch must not
    // re-fetch anything from the server
    it('should restore selected OIDs from already-loaded reference data without re-fetching', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
      userDefinitionService.getLookup.calls.reset();
      userDefinitionService.getSecurities.calls.reset();

      (component as any).roles.set([{ OID: 1, Name: 'Admin', Code: '' }]);
      component['loadedUser'] = loadedUser({ OID: 10, Roles: [{ Role: { OID: 1, Name: 'Admin', Code: '' } }] });
      spyOn(component as any, 'sortCheckboxListsBySelection');

      component.ngOnInit();

      expect(component['selectedRoleOIDs']()).toEqual([1]);
      expect(component['sortCheckboxListsBySelection']).toHaveBeenCalledWith(component['loadedUser']);
      expect(userDefinitionService.getLookup).not.toHaveBeenCalled();
      expect(userDefinitionService.getSecurities).not.toHaveBeenCalled();
    });

    // same OID, already loaded, but no restored reference data (e.g. it was never stored) — the fallback
    // branch must still fetch it, unlike the instant-restore branch above
    it('should fall back to fetching reference data when none was restored', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
      userDefinitionService.getLookup.calls.reset();

      (component as any).roles.set([]);
      component['loadedUser'] = loadedUser({ OID: 10, Roles: [{ Role: { OID: 1, Name: 'Admin', Code: '' } }] });

      component.ngOnInit();

      expect(component['selectedRoleOIDs']()).toEqual([1]);
      expect(userDefinitionService.getLookup).toHaveBeenCalled();
    });
  });

  describe('isActiveTabLoading', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
    });

    // the User tab is always covered by the full-page spinner, never its own tab spinner
    it('should always report false for the User tab', () => {
      component['activeTabId'].set(UserDefinitionTabId.User);
      expect(component['isActiveTabLoading']()).toBeFalse();
    });

    it('should reflect systemTabDataLoaded for the System tab', () => {
      component['activeTabId'].set(UserDefinitionTabId.System);
      (component as any)['systemTabDataLoaded'].set(false);
      expect(component['isActiveTabLoading']()).toBeTrue();
      (component as any)['systemTabDataLoaded'].set(true);
      expect(component['isActiveTabLoading']()).toBeFalse();
    });

    it('should reflect facilitiesTabDataLoaded for the Facilities tab', () => {
      component['activeTabId'].set(UserDefinitionTabId.Facilities);
      (component as any)['facilitiesTabDataLoaded'].set(false);
      expect(component['isActiveTabLoading']()).toBeTrue();
    });

    it('should reflect payersTabDataLoaded for the Payers tab', () => {
      component['activeTabId'].set(UserDefinitionTabId.Payers);
      (component as any)['payersTabDataLoaded'].set(false);
      expect(component['isActiveTabLoading']()).toBeTrue();
    });

    it('should reflect indicatorsTabDataLoaded for the Indicators tab', () => {
      component['activeTabId'].set(UserDefinitionTabId.Indicators);
      (component as any)['indicatorsTabDataLoaded'].set(false);
      expect(component['isActiveTabLoading']()).toBeTrue();
    });

    it('should reflect worklistTabDataLoaded for the Worklist tab', () => {
      component['activeTabId'].set(UserDefinitionTabId.Worklist);
      (component as any)['worklistTabDataLoaded'].set(false);
      expect(component['isActiveTabLoading']()).toBeTrue();
    });

    it('should reflect emailGroupsTabDataLoaded for the Email Groups tab', () => {
      component['activeTabId'].set(UserDefinitionTabId.EmailGroups);
      (component as any)['emailGroupsTabDataLoaded'].set(false);
      expect(component['isActiveTabLoading']()).toBeTrue();
    });

    // an unrecognized tab id falls through to the default, never-loading case
    it('should default to false for an unrecognized tab id', () => {
      component['activeTabId'].set('Nope' as UserDefinitionTabId);
      expect(component['isActiveTabLoading']()).toBeFalse();
    });
  });

  describe('activeTabDescriptor', () => {
    it('should resolve the descriptor matching the active tab id', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
      component['activeTabId'].set(UserDefinitionTabId.System);
      expect(component['activeTabDescriptor']()?.id).toBe(UserDefinitionTabId.System);
    });
  });

  describe('ngAfterViewInit — setActiveTab', () => {
    it('should call setActiveTab when a selectedTab was restored', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
      component.selectedTab = 'System';
      spyOn(component as any, 'setActiveTab');
      component.ngAfterViewInit();
      expect((component as any).setActiveTab).toHaveBeenCalled();
    });

    it('should not call setActiveTab when there is no restored selectedTab', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
      component.selectedTab = '';
      spyOn(component as any, 'setActiveTab');
      component.ngAfterViewInit();
      expect((component as any).setActiveTab).not.toHaveBeenCalled();
    });
  });

  describe('pillCloseEvent (wired in initializePageTracking)', () => {
    it('should cancel the form when the pill close event matches this footer item', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
      spyOn(component, 'cancelForm');
      pillCloseEvent.next({ id: component['footerItemIndex'], closeDirtyForm: true });
      expect(component.cancelForm).toHaveBeenCalledWith(component['theForm'], component.theData, component['accessLog'], true);
    });

    it('should ignore a pill close event for a different footer item', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
      spyOn(component, 'cancelForm');
      pillCloseEvent.next({ id: component['footerItemIndex'] + 1 });
      expect(component.cancelForm).not.toHaveBeenCalled();
    });
  });

  describe('loadReferenceData — dashboards / buildDashboardLookup', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
    });

    // the cached app-startup dashboard list is mapped into lookup items
    it('should map the cached dashboard list into lookup items', () => {
      Object.defineProperty(dashboardService, 'dashboards', { value: [{ ID: 60, Name: 'Ops Dashboard' }], configurable: true });
      create();
      expect((component as any).dashboards()).toEqual([{ OID: 60, Code: 'Ops Dashboard', Name: 'Ops Dashboard' }]);
    });

    // DashboardBuildLU is fire-and-forget; a failure there must not block the form load
    it('should not throw when buildDashboardLookup errors', () => {
      dashboardService.buildDashboardLookup.and.returnValue(throwError(() => new Error('boom')));
      expect(() => create()).not.toThrow();
      expect((component as any)['referenceDataLoaded']()).toBeTrue();
    });
  });

  describe('prefetchRemainingTabs — hasPasswordSecurityOnly error', () => {
    // wrapped in its own catchError, so a failure here still resolves the System tab's forkJoin member
    it('should resolve hasPasswordSecurityOnly to false when the lookup errors', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      userDefinitionService.hasPasswordSecurityOnly.and.returnValue(throwError(() => new Error('boom')));
      create();
      expect((component as any).hasPasswordSecurityOnly()).toBeFalse();
      expect((component as any)['systemTabDataLoaded']()).toBeTrue();
    });
  });

  describe('patchForm — remaining per-tab OID collections', () => {
    it('should patch every remaining OID collection from the loaded record', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      userDefinitionService.getUser.and.returnValue(
        of(
          loadedUser({
            Roles: [{ Role: { OID: 1, Name: 'Admin', Code: '' } }],
            Dashboards: [{ Dashboard: { OID: 60, Name: 'Ops' } }],
            EntryFacilities: [{ EntryFacilities: { OID: 10, Name: '', Code: '' } }],
            InquiryFacilities: [{ InquiryFacilities: { OID: 11, Name: '', Code: '' } }],
            ReportingFacilities: [{ ReportingFacilities: { OID: 12, Name: '', Code: '' } }],
            EntryPayers: [{ EntryPayers: { OID: 20, Name: '', Code: '' } }],
            InquiryPayers: [{ InquiryPayers: { OID: 21, Name: '', Code: '' } }],
            IndicatorRestrictions: [{ IndicatorRestrictions: { OID: 30, Name: '', Code: '' } }],
            FocusRestrictions: [{ FocusRestrictions: { OID: 31, Name: '', Code: '' } }],
            WorklistReviewerRestrictions: [{ WorklistReviewerRestrictions: { OID: 40, Name: '', Code: '' } }],
            PasswordGroups: [{ PasswordGroups: { OID: 50, Name: '', Code: '' } }],
          })
        )
      );
      create();

      expect(component['tabForm'](UserDefinitionTabId.User).get('RoleOIDs')?.value).toEqual([1]);
      expect(component['tabForm'](UserDefinitionTabId.Facilities).get('InquiryOIDs')?.value).toEqual([11]);
      expect(component['tabForm'](UserDefinitionTabId.Facilities).get('ReportingOIDs')?.value).toEqual([12]);
      expect(component['tabForm'](UserDefinitionTabId.Payers).get('EntryOIDs')?.value).toEqual([20]);
      expect(component['tabForm'](UserDefinitionTabId.Payers).get('InquiryOIDs')?.value).toEqual([21]);
      expect(component['tabForm'](UserDefinitionTabId.Indicators).get('IndicatorOIDs')?.value).toEqual([30]);
      expect(component['tabForm'](UserDefinitionTabId.Indicators).get('FocusOIDs')?.value).toEqual([31]);
      expect(component['tabForm'](UserDefinitionTabId.Worklist).get('ReviewerOIDs')?.value).toEqual([40]);
      expect(component['tabForm'](UserDefinitionTabId.EmailGroups).get('EmailGroupOIDs')?.value).toEqual([50]);
      expect(component['tabForm'](UserDefinitionTabId.User).get('DashboardOIDs')?.value).toEqual([60]);
    });

    it('should patch UserOIDs from RoleUsers under Role context', () => {
      routeParamMap = { FunctionCode: MidasFunctions.ROLEDF, UserOID: '10' };
      userDefinitionService.getUser.and.returnValue(
        of(loadedUser({ Context: 'R', RoleUsers: [{ User: { OID: 5, Name: 'Jo', Code: '' } }] }))
      );
      create();
      expect(component['tabForm'](UserDefinitionTabId.User).get('UserOIDs')?.value).toEqual([5]);
    });
  });

  describe('sortCheckboxListsBySelection — remaining collections', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.ROLEDF, UserOID: '10' };
      create();
    });

    it('should move the selected users (Role context) to the front of the list', () => {
      (component as any).users.set([
        { OID: 1, Name: 'A', Code: '' },
        { OID: 2, Name: 'B', Code: '' },
      ]);
      component['sortCheckboxListsBySelection'](loadedUser({ RoleUsers: [{ User: { OID: 2, Name: 'B', Code: '' } }] }));
      expect((component as any).users().map((u: UserDefinitionLookupItem) => u.OID)).toEqual([2, 1]);
    });

    it('should move the selected indicators to the front of the list', () => {
      (component as any).indicators.set([
        { OID: 1, Name: 'A', Code: '' },
        { OID: 2, Name: 'B', Code: '' },
      ]);
      component['sortCheckboxListsBySelection'](
        loadedUser({ IndicatorRestrictions: [{ IndicatorRestrictions: { OID: 2, Name: 'B', Code: '' } }] })
      );
      expect((component as any).indicators().map((i: UserDefinitionLookupItem) => i.OID)).toEqual([2, 1]);
    });

    it('should move the selected focus studies to the front of the list', () => {
      (component as any).focusStudies.set([
        { OID: 1, Name: 'A', Code: '' },
        { OID: 2, Name: 'B', Code: '' },
      ]);
      component['sortCheckboxListsBySelection'](
        loadedUser({ FocusRestrictions: [{ FocusRestrictions: { OID: 2, Name: 'B', Code: '' } }] })
      );
      expect((component as any).focusStudies().map((f: UserDefinitionLookupItem) => f.OID)).toEqual([2, 1]);
    });

    it('should move the selected worklist reviewers to the front of the list', () => {
      (component as any).reviewers.set([
        { OID: 1, Name: 'A', Code: '' },
        { OID: 2, Name: 'B', Code: '' },
      ]);
      component['sortCheckboxListsBySelection'](
        loadedUser({ WorklistReviewerRestrictions: [{ WorklistReviewerRestrictions: { OID: 2, Name: 'B', Code: '' } }] })
      );
      expect((component as any).reviewers().map((r: UserDefinitionLookupItem) => r.OID)).toEqual([2, 1]);
    });

    it('should move the selected email groups to the front of the list', () => {
      (component as any).emailGroups.set([
        { OID: 1, Name: 'A', Code: '' },
        { OID: 2, Name: 'B', Code: '' },
      ]);
      component['sortCheckboxListsBySelection'](
        loadedUser({ PasswordGroups: [{ PasswordGroups: { OID: 2, Name: 'B', Code: '' } }] })
      );
      expect((component as any).emailGroups().map((e: UserDefinitionLookupItem) => e.OID)).toEqual([2, 1]);
    });
  });

  describe('loadMidasAuthType — error path', () => {
    it('should fall back to no SSO/network auth when the lookup errors', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      auth.getAuthType.and.returnValue(throwError(() => new Error('boom')));
      expect(() => create()).not.toThrow();
      expect(component['isSSOEnabled']()).toBeFalse();
      expect(component['isEUMEnabled']()).toBeFalse();
      expect(component['isNetworkAuthEnabled']()).toBeFalse();
    });
  });

  describe('loadMidasAuthType — EUM LoginId', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
    });

    it('should show the EUM LoginId on an EUM site without mandating it, leaving SSO alone', () => {
      auth.getAuthType.and.returnValue(of(MidasAuthType.EUM));
      create();
      expect(component['isEUMEnabled']()).toBeTrue();
      expect(component['isSSOEnabled']()).toBeFalse();
      expect(component['headerForm'].get('EUMEmail').hasError('required')).toBeFalse();
      expect(component['headerForm'].get('SSOLogin').hasError('required')).toBeFalse();
    });

    it('should stay valid with an empty EUM LoginId on an EUM site', () => {
      auth.getAuthType.and.returnValue(of(MidasAuthType.EUM));
      create();
      const field = component['headerForm'].get('EUMEmail');

      field.setValue('');
      expect(field.valid).toBeTrue();
      expect(component['buildPayload']().EUMEmail).toBe('');
    });

    // The header must look exactly like an SSO site's: no Password, no Locked Out, no Deactivate.
    it('should hide the Password and Deactivate on an EUM site, as SSO does', () => {
      auth.getAuthType.and.returnValue(of(MidasAuthType.EUM));
      create();
      expect(component['isExternalAuthEnabled']()).toBeTrue();
      expect(component['isPasswordRequired']()).toBeFalse();
      expect(component['showDeactivate']()).toBeFalse();
      expect(component['headerForm'].get('Password').hasError('required')).toBeFalse();
    });

    it('should not show the EUM LoginId on a SAML SSO site', () => {
      auth.getAuthType.and.returnValue(of(MidasAuthType.SSO));
      create();
      expect(component['isEUMEnabled']()).toBeFalse();
      expect(component['isSSOEnabled']()).toBeTrue();
      expect(component['headerForm'].get('EUMEmail').hasError('required')).toBeFalse();
      expect(component['headerForm'].get('SSOLogin').hasError('required')).toBeTrue();
    });

    it('should patch EUMEmail from the record and post it back', () => {
      auth.getAuthType.and.returnValue(of(MidasAuthType.EUM));
      create();
      component['patchForm'](loadedUser({ OID: 10, EUMEmail: 'old@eum.com' }));
      expect(component['headerForm'].get('EUMEmail').value).toBe('old@eum.com');

      component['headerForm'].get('EUMEmail').setValue('new@eum.com');
      expect(component['buildPayload']().EUMEmail).toBe('new@eum.com');
    });

    // Optional, but still format-checked once something is typed.
    it('should reject a malformed EUM LoginId and accept a well-formed one', () => {
      auth.getAuthType.and.returnValue(of(MidasAuthType.EUM));
      create();
      const field = component['headerForm'].get('EUMEmail');

      field.setValue('not-an-email');
      expect(field.hasError('invalidEmail')).toBeTrue();
      expect(component['validationError'](field, 'EUM Login ID')).toBe('Enter a valid Email');

      field.setValue('user@eum.com');
      // Not `field.valid`: the duplicate check leaves the control PENDING for its debounce, so validity
      // only settles asynchronously (covered in the createEUMEmailUniqueValidator specs).
      expect(field.hasError('invalidEmail')).toBeFalse();
    });
  });

  describe('createUserIdUniqueValidator — edge branches', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
    });

    it('should not call the server for a whitespace-only User ID', () => {
      // a value of " " passes the sync `required` validator (non-empty string), so the async validator
      // itself is reached — unlike "", which `required` already flags, short-circuiting async validation.
      component['headerForm'].get('UserID').setValue(' ');
      expect(userDefinitionService.checkUserIdExists).not.toHaveBeenCalled();
    });

    it('should not call the server while initial data is still loading', () => {
      component['loaded'] = false;
      component['headerForm'].get('UserID').setValue('NEWONE');
      expect(userDefinitionService.checkUserIdExists).not.toHaveBeenCalled();
    });

    it('should not block the form when the uniqueness check errors', fakeAsync(() => {
      userDefinitionService.checkUserIdExists.and.returnValue(throwError(() => new Error('boom')));
      component['headerForm'].get('UserID').setValue('NEWONE');
      tick(400);
      expect(component['headerForm'].get('UserID').hasError('userIdTaken')).toBeFalse();
    }));
  });

  describe('createEUMEmailUniqueValidator', () => {
    /**
     * `create()` runs here rather than inside each `fakeAsync` body — the same split the `persist` specs
     * above use. Creating inside `fakeAsync` leaves the record load's own async work in the fake queue, so
     * the first `tick()` finishes `ngOnInit` and **replaces `theForm`**, detaching any control captured
     * before it; the duplicate error then lands on the old control while the assertions read the new one.
     * For the same reason every spec below re-reads the control through {@link eumField} instead of
     * holding onto it.
     */
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      auth.getAuthType.and.returnValue(of(MidasAuthType.EUM));
      create();
    });

    const eumField = () => component['headerForm'].get('EUMEmail');

    // the duplicate speaks inline under the field, and says only "Already in use." — it does not name the
    // colliding user, unlike the server's own Save-time refusal
    it('should flag the field with the inline "Already in use." message when the address is taken', fakeAsync(() => {
      userDefinitionService.checkEUMEmailDuplicate.and.returnValue(of('allien,kumar'));

      eumField().setValue('cgouda@symplr.com');
      tick(400);

      expect(userDefinitionService.checkEUMEmailDuplicate).toHaveBeenCalledWith('cgouda@symplr.com', 10);
      expect(eumField().hasError('eumEmailTaken')).toBeTrue();
      expect(component['eumLoginHasError']()).toBeTrue();
      expect(component.validationError(eumField(), 'EUM Login ID')).toBe('Already in use.');
    }));

    // a format error still wins the one inline slot, since the duplicate check skips a malformed address
    it('should keep the inline format message for a malformed address', fakeAsync(() => {
      eumField().setValue('not-an-email');
      tick(400);

      expect(component.validationError(eumField(), 'EUM Login ID')).toBe('Enter a valid Email');
    }));

    // the whole point of the feature: the duplicate never reaches UserDefnSet
    it('should refuse the save while the address is taken', fakeAsync(() => {
      userDefinitionService.checkEUMEmailDuplicate.and.returnValue(of('allien,kumar'));
      eumField().setValue('cgouda@symplr.com');
      tick(400);

      component.saveForm();
      tick(400);

      expect(userDefinitionService.saveUser).not.toHaveBeenCalled();
      // the inline message is the whole notification — no dialog of its own
      expect(shownMessages.some((m) => m.includes('EUM LoginId'))).toBeFalse();
    }));

    // and it re-asks on the Save itself, so a value that went stale on an open form is still caught
    it('should re-check the address on every save attempt', fakeAsync(() => {
      eumField().setValue('cgouda@symplr.com');
      tick(400);
      expect(userDefinitionService.checkEUMEmailDuplicate).toHaveBeenCalledTimes(1);

      userDefinitionService.checkEUMEmailDuplicate.and.returnValue(of('allien,kumar'));
      component.saveForm();
      tick(400);

      expect(userDefinitionService.checkEUMEmailDuplicate).toHaveBeenCalledTimes(2);
      expect(userDefinitionService.saveUser).not.toHaveBeenCalled();
    }));

    it('should let the save through once the address is free', fakeAsync(() => {
      eumField().setValue('cgouda@symplr.com');
      tick(400);

      expect(eumField().hasError('eumEmailTaken')).toBeFalse();
      component.saveForm();
      tick(400);

      expect(userDefinitionService.saveUser).toHaveBeenCalled();
    }));

    it('should not call the server for a blank address — the field is optional', fakeAsync(() => {
      eumField().setValue('   ');
      tick(400);

      expect(userDefinitionService.checkEUMEmailDuplicate).not.toHaveBeenCalled();
      expect(eumField().hasError('eumEmailTaken')).toBeFalse();
    }));

    // a malformed address is already refused by emailValidator, which also stops async validation running
    it('should not call the server for a malformed address', fakeAsync(() => {
      eumField().setValue('not-an-email');
      tick(400);

      expect(userDefinitionService.checkEUMEmailDuplicate).not.toHaveBeenCalled();
      expect(eumField().hasError('invalidEmail')).toBeTrue();
    }));

    it('should not call the server while the record is still loading', fakeAsync(() => {
      component['loaded'] = false;

      eumField().setValue('cgouda@symplr.com');
      tick(400);

      expect(userDefinitionService.checkEUMEmailDuplicate).not.toHaveBeenCalled();
    }));

    it('should not block the form when the duplicate check errors', fakeAsync(() => {
      userDefinitionService.checkEUMEmailDuplicate.and.returnValue(throwError(() => new Error('boom')));

      eumField().setValue('cgouda@symplr.com');
      tick(400);

      expect(eumField().hasError('eumEmailTaken')).toBeFalse();
      expect(eumField().valid).toBeTrue();
    }));

    it('should suppress a stale eumEmailTaken error while the field is disabled', () => {
      eumField().setErrors({ eumEmailTaken: true });
      eumField().disable();

      expect(component['eumLoginHasError']()).toBeFalse();
    });

    describe('on a new user', () => {
      beforeEach(() => {
        routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '0' };
        auth.getAuthType.and.returnValue(of(MidasAuthType.EUM));
        create();
      });

      // 0 is ValEUMEmail's documented new-user UsrLFN, not a missing argument
      it('should pass 0 as the excluded OID', fakeAsync(() => {
        eumField().setValue('cgouda@symplr.com');
        tick(400);

        expect(userDefinitionService.checkEUMEmailDuplicate).toHaveBeenCalledWith('cgouda@symplr.com', 0);
      }));
    });

    describe('on a SAML SSO site', () => {
      beforeEach(() => {
        routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
        auth.getAuthType.and.returnValue(of(MidasAuthType.SSO));
        create();
      });

      // the field is not even rendered here, and a stored value must stay savable
      it('should not call the server', fakeAsync(() => {
        eumField().setValue('cgouda@symplr.com');
        tick(400);

        expect(userDefinitionService.checkEUMEmailDuplicate).not.toHaveBeenCalled();
      }));
    });
  });

  describe('onNameBlur — checkNameExists error', () => {
    it('should warn via toast when the duplicate-name check errors', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
      component['headerForm'].get('Name').setValue('Smith,John');
      component['headerForm'].get('Name').markAsDirty();
      userDefinitionService.checkNameExists.and.returnValue(throwError(() => new Error('boom')));
      component['onNameBlur']();
      expect(toast.genericToast).toHaveBeenCalledWith('Unable to check for a duplicate name', jasmine.any(String), 'warning');
    });
  });

  describe('validationError / nameValidationError / passwordValidationError fallbacks', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
    });

    it('should fall back to the base validationError for an error this override does not special-case', () => {
      const field = component['headerForm'].get('Name');
      field.setErrors({ whitespace: true });
      expect(component.validationError(field)).toBe('Please enter valid data');
    });

    it('should fall back to the shared validationError for a non-required Name error', () => {
      const field = component['headerForm'].get('Name');
      field.setErrors({ invalidName: true });
      expect(component['nameValidationError']()).toBe('Enter in LastName,FirstName format');
    });

    it('should fall back to the shared validationError for a Password error other than lengthRange', () => {
      const field = component['headerForm'].get('Password');
      field.setErrors({ whitespace: true });
      expect(component['passwordValidationError']()).toBe('Please enter valid data');
    });
  });

  describe('onHelp', () => {
    it('should look up dynamic field help for this form', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
      const helpService = TestBed.inject(HelpService) as jasmine.SpyObj<HelpService>;
      component['onHelp']();
      expect(helpService.getFieldHelp).toHaveBeenCalledWith('User Definition', 'UserDefinition', 'CareMgmt');
    });
  });

  describe('onSave', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
    });

    it('should delegate to saveForm when saveAndClose is a boolean', () => {
      spyOn(component, 'saveForm');
      component['onSave'](false);
      expect(component.saveForm).toHaveBeenCalledWith(false);

      component['onSave'](true);
      expect(component.saveForm).toHaveBeenCalledWith(true);
    });
  });

  describe('completeSave — invalid form', () => {
    it('should process the invalid save and focus the first invalid field instead of persisting', fakeAsync(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
      component['headerForm'].get('Name').setValue('');
      spyOn(component as any, 'processInvalidSave');

      component.saveForm(false);
      tick(400);

      expect((component as any).processInvalidSave).toHaveBeenCalled();
      expect(component['focusInvalidField']).toBeTrue();
      expect(component['saveInFlight']()).toBeFalse();
      expect(userDefinitionService.saveUser).not.toHaveBeenCalled();
    }));
  });

  describe('afterSave — no postAccessLogUpdate fallback (AB#1778958)', () => {
    it('should not post a second Create for a Create whose entry log never landed — the save row is its own', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
      component['isNewRecord'] = true;
      (component as any).AccessLogID = 0;
      // addAuditLog never resolving keeps AccessLogID at 0 through logAccessOnSave's own accessLogAdd call.
      accessLog.addAuditLog.and.returnValue(new Subject());
      spyOn(component as any, 'postAccessLogUpdate');

      // Calling completeSave directly (bypassing saveForm's async-validator debounce, already covered by
      // the "persist" describe block above) isolates this branch from the UserID uniqueness check timing.
      component['completeSave'](false);

      expect((component as any).postAccessLogUpdate).not.toHaveBeenCalled();
      // keepOpen (2nd arg): the save row stays open and is closed with the page's other rows
      expect(accessLog.addAuditLog).toHaveBeenCalledWith(
        jasmine.objectContaining({ Action: AccessLogAction.Create, EntryLog: true, DataSaved: true }),
        true
      );
    });
  });

  describe('buildSystemSecurity — tree selection matched against loaded securities', () => {
    it('should return the loaded security merged with the current SubLevelSecurity when the OID is found', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      userDefinitionService.getSecurities.and.returnValue(
        of({
          SystemSecurities: [
            { Security: { OID: 20, Name: 'Registration', Code: 'REG' }, SecurityCode: '', IndependentNode: '', SubLevelSecurity: '' },
          ],
        } as never)
      );
      create();
      const result = component['buildSystemSecurity']({ SystemManager: false, SecurityOIDs: [20] });
      expect(result).toEqual([
        { Security: { OID: 20, Name: 'Registration', Code: 'REG' }, SecurityCode: '', IndependentNode: '', SubLevelSecurity: '' },
      ]);
    });
  });

  describe('buildPayload — remaining per-tab OID collections', () => {
    it('should map every remaining selected OID list through its lookup', () => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      userDefinitionService.getLookup.and.returnValue(of([{ OID: 99, Name: 'Item', Code: 'IT' }]));
      create();

      component['tabForm'](UserDefinitionTabId.Facilities).patchValue({ InquiryOIDs: [99], ReportingOIDs: [99] });
      component['tabForm'](UserDefinitionTabId.Payers).patchValue({ EntryOIDs: [99], InquiryOIDs: [99] });
      component['tabForm'](UserDefinitionTabId.Indicators).patchValue({ IndicatorOIDs: [99], FocusOIDs: [99] });
      component['tabForm'](UserDefinitionTabId.Worklist).patchValue({ ReviewerOIDs: [99] });
      component['tabForm'](UserDefinitionTabId.EmailGroups).patchValue({ EmailGroupOIDs: [99] });

      const payload = component['buildPayload']();

      expect(payload.InquiryFacilities).toEqual([{ InquiryFacilities: { OID: 99, Name: 'Item', Code: 'IT' } }]);
      expect(payload.ReportingFacilities).toEqual([{ ReportingFacilities: { OID: 99, Name: 'Item', Code: 'IT' } }]);
      expect(payload.EntryPayers).toEqual([{ EntryPayers: { OID: 99, Name: 'Item', Code: 'IT' } }]);
      expect(payload.InquiryPayers).toEqual([{ InquiryPayers: { OID: 99, Name: 'Item', Code: 'IT' } }]);
      expect(payload.IndicatorRestrictions).toEqual([{ IndicatorRestrictions: { OID: 99, Name: 'Item', Code: 'IT' } }]);
      expect(payload.FocusRestrictions).toEqual([{ FocusRestrictions: { OID: 99, Name: 'Item', Code: 'IT' } }]);
      expect(payload.WorklistReviewerRestrictions).toEqual([{ WorklistReviewerRestrictions: { OID: 99, Name: 'Item', Code: 'IT' } }]);
      expect(payload.PasswordGroups).toEqual([{ PasswordGroups: { OID: 99, Name: 'Item', Code: 'IT' } }]);
    });
  });

  describe('onDeactivate — error and failure branches', () => {
    beforeEach(() => {
      routeParamMap = { FunctionCode: MidasFunctions.DP, UserOID: '10' };
      create();
    });

    it('should deactivate anyway and warn via toast when the reminder-note count check errors', () => {
      userDefinitionService.getReminderNoteCount.and.returnValue(throwError(() => new Error('boom')));
      component['onDeactivate']();
      expect(toast.genericToast).toHaveBeenCalledWith('Reminder notes could not be checked', jasmine.any(String), 'warning');
      expect(userDefinitionService.deactivateUser).toHaveBeenCalledWith({ User: jasmine.any(Object), DeleteReminderNotes: false });
    });

    it('should not delete reminder notes when the confirm prompt is declined', () => {
      userDefinitionService.getReminderNoteCount.and.returnValue(of(3));
      answers.push('no');
      component['onDeactivate']();
      (modalService.onHide as Subject<void>).next();
      expect(userDefinitionService.deactivateUser).toHaveBeenCalledWith({ User: jasmine.any(Object), DeleteReminderNotes: false });
    });

    it('should show a toast when the server reports the deactivate was not saved', () => {
      userDefinitionService.getReminderNoteCount.and.returnValue(of(0));
      userDefinitionService.deactivateUser.and.returnValue(of({ Saved: false } as never));
      component['onDeactivate']();
      expect(toast.genericToast).toHaveBeenCalledWith('User could not be deactivated', jasmine.any(String), 'error');
    });

    it('should show a toast when the deactivate request errors', () => {
      userDefinitionService.getReminderNoteCount.and.returnValue(of(0));
      userDefinitionService.deactivateUser.and.returnValue(throwError(() => new Error('boom')));
      component['onDeactivate']();
      expect(toast.genericToast).toHaveBeenCalledWith('User could not be deactivated', jasmine.any(String), 'error');
    });

    it('should not post a second Create when a Create deactivates before its entry log ever landed (AB#1778958)', () => {
      component['isNewRecord'] = true;
      (component as any).AccessLogID = 0;
      accessLog.addAuditLog.and.returnValue(new Subject());
      spyOn(component as any, 'postAccessLogUpdate');
      userDefinitionService.getReminderNoteCount.and.returnValue(of(0));
      userDefinitionService.deactivateUser.and.returnValue(of({ Saved: true, UserOID: 10 } as never));
      component['onDeactivate']();
      expect((component as any).postAccessLogUpdate).not.toHaveBeenCalled();
      // keepOpen (2nd arg): the save row stays open and is closed with the page's other rows
      expect(accessLog.addAuditLog).toHaveBeenCalledWith(
        jasmine.objectContaining({ Action: AccessLogAction.Create, EntryLog: true, DataSaved: true }),
        true
      );
    });
  });
});