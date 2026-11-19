import { Location } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormBuilder } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { BehaviorSubject, NEVER, Subject, of, throwError } from 'rxjs';
import { AccessLog, AccessLogAction, MidasFunctions } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { DictlookupSelectValueComponent } from 'src/cm-core/modal/dictlookup-select-value/dictlookup-select-value.component';
import { CrosstabFreeTextModalComponent } from './crosstab-free-text-modal/crosstab-free-text-modal.component';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import {
  AuthenticationService,
  CoreService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { IndicatorProfileDefnService } from 'src/cm-services/reporting/indicator-profile-defn.service';
import { IndicatorProfileEditorComponent } from './indicator-profile-editor.component';

describe('IndicatorProfileEditorComponent', () => {
  let component: IndicatorProfileEditorComponent;
  let fixture: ComponentFixture<IndicatorProfileEditorComponent>;

  const emptyTerm = () => ({ OID: 0, Name: '', Code: '' });

  // --- Route / Router -------------------------------------------------------
  const paramMapGet = jasmine.createSpy('get').and.returnValue(null);
  const routeMock = { snapshot: { paramMap: { get: paramMapGet } } };
  const routerMock = {
    navigate: jasmine.createSpy('navigate').and.returnValue(Promise.resolve(true)),
    navigateByUrl: jasmine.createSpy('navigateByUrl'),
    url: '/reporting/indicator-profile-definition/DINP/new-1',
    routeReuseStrategy: { shouldReuseRoute: null as ((...args: unknown[]) => boolean) | null },
    events: new Subject(),
    currentNavigation: () => null,
    parseUrl: jasmine.createSpy('parseUrl').and.returnValue({
      root: { children: { primary: { segments: [{ path: 'new-1' }] } } },
    }),
    serializeUrl: jasmine.createSpy('serializeUrl').and.returnValue('/reporting/indicator-profile-definition/DINP/55'),
  };

  // --- Core services ----------------------------------------------------------
  const authServiceMock = {
    isUserLoggedIn: jasmine.createSpy('isUserLoggedIn').and.returnValue(true),
    hasFunctionOrWorklistFunctionSecurity: jasmine.createSpy('hasFunctionOrWorklistFunctionSecurity').and.returnValue(false),
    loggedIn: true,
  };
  const patientServiceMock = { clearPatient: jasmine.createSpy('clearPatient') };
  const toastrMock = {};
  const modalServiceMock = {
    // The real `saveWarningRef?.hide()` cleanup call in ModuleComponent's ngOnDestroy needs a `hide` method
    // on whatever `show()` returns — it isn't a BsModalRef, just this spy's own stand-in for one.
    show: jasmine.createSpy('show').and.returnValue({ content: {}, hide: jasmine.createSpy('hide') }),
    onHide: new Subject<void>(),
    getModalsCount: jasmine.createSpy('getModalsCount').and.returnValue(0),
  };
  const openItemsServiceMock = {
    getItemList: jasmine.createSpy('getItemList').and.returnValue([{ route: '/home' }]),
    registerItem: jasmine.createSpy('registerItem').and.returnValue(1),
    setItemRoute: jasmine.createSpy('setItemRoute'),
    removeItem: jasmine.createSpy('removeItem'),
    getItemIndexByProp: jasmine.createSpy('getItemIndexByProp').and.returnValue(-1),
    selectItem: jasmine.createSpy('selectItem'),
    setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
    accessArray: [] as number[],
    pillCloseEvent: new Subject<{ id: number; closeDirtyForm?: boolean }>(),
    // OpenComponent's real getReturnRoute()/GetLastAccessedRoute() call these. getReturnRoute is spied per-test
    // below, but a subscription registered during one test (e.g. showBlockingMessage's onClose) can still fire
    // its real, unspied body later (Jasmine restores spies between tests) — these must exist regardless so that
    // path never throws, even though no test here asserts on its return value.
    getTraversalIndex: jasmine.createSpy('getTraversalIndex').and.returnValue(0),
    getItemProp: jasmine.createSpy('getItemProp').and.returnValue('/home'),
    getPreviousAvailablePill: jasmine.createSpy('getPreviousAvailablePill').and.returnValue(0),
  };
  const lockingServiceMock = {};
  const coreServiceMock = {
    getSecureComment: jasmine.createSpy('getSecureComment').and.returnValue(of({ Secured: false })),
  };
  const accessLogServiceMock = {
    setAccessLogAction: jasmine.createSpy('setAccessLogAction').and.returnValue({}),
    addAuditLog: jasmine.createSpy('addAuditLog').and.returnValue(of(1)),
  };
  const fieldRulesServiceMock = { showRules$: of(false) };
  const loaderServiceMock = { isLoading: of(false) };
  const rulesServiceMock = { getInterQualValue: jasmine.createSpy('getInterQualValue').and.returnValue(null) };
  const spinnerServiceMock = {
    show: jasmine.createSpy('show'),
    hide: jasmine.createSpy('hide'),
    // The real `<ngx-spinner>` in the template calls this itself on ngOnInit — its instance is created as part
    // of initial view creation, independent of fixture.detectChanges(), so this must be mocked even though no
    // test here interacts with the spinner's own subscription.
    // ngx-spinner's own NgxSpinnerComponent.initObservable() reads `spinner.show` directly off whatever this
    // emits (Object.assign(this.spinner, spinner); if (spinner.show) {...}) — a null emission throws
    // "Cannot read properties of null (reading 'show')" during the component's own lifecycle, not a null-safe read.
    getSpinner: jasmine.createSpy('getSpinner').and.returnValue(of({ show: false })),
  };
  const helpServiceMock = { loadHelpDocument: jasmine.createSpy('loadHelpDocument') };
  const toastServiceMock = { genericToast: jasmine.createSpy('genericToast') };
  const sidebarCommentServiceMock = {
    setCrossTabSidebarStatus: jasmine.createSpy('setCrossTabSidebarStatus'),
    getCrossTabSidebarStatus: jasmine.createSpy('getCrossTabSidebarStatus').and.returnValue(of(false)),
    crossTabCloseRequest$: new Subject<void>(),
    setCrossTabDetails: jasmine.createSpy('setCrossTabDetails'),
  };
  const locationMock = { go: jasmine.createSpy('go') };

  // --- The form's own service ---------------------------------------------
  const profileServiceMock = {
    get: jasmine.createSpy('get').and.returnValue(of(null)),
    copy: jasmine.createSpy('copy').and.returnValue(of(null)),
    reserveCode: jasmine.createSpy('reserveCode').and.returnValue(of('PROF-100')),
    set: jasmine.createSpy('set').and.returnValue(of(55)),
    delete: jasmine.createSpy('delete').and.returnValue(of(true)),
    releaseLock: jasmine.createSpy('releaseLock').and.returnValue(of(true)),
    cancelReservedCode: jasmine.createSpy('cancelReservedCode').and.returnValue(of('')),
    ctvGet: jasmine.createSpy('ctvGet').and.returnValue(of(null)),
    ctvModify: jasmine.createSpy('ctvModify').and.returnValue(of(0)),
    ctvClear: jasmine.createSpy('ctvClear').and.returnValue(of(true)),
    ctvValuesLookup: jasmine.createSpy('ctvValuesLookup').and.returnValue(of({ Dictionary: 1, LookupID: 'L1' })),
    listAvailableCrosstabVariables: jasmine.createSpy('listAvailableCrosstabVariables').and.returnValue(of([])),
    deletedIndicators: jasmine.createSpy('deletedIndicators').and.returnValue(of([])),
    nameDuplicate: jasmine.createSpy('nameDuplicate').and.returnValue(of('')),
    codeDuplicate: jasmine.createSpy('codeDuplicate').and.returnValue(of('')),
    notifyProfileChanged: jasmine.createSpy('notifyProfileChanged'),
    // `loadProfile`'s Duplicate branch calls this unconditionally (take-once semantics) to read the landing
    // row's name for `applyCopyFrom`'s "Copy of <source>" label, since `…Copy`'s own response has it blanked.
    takeDuplicateSourceName: jasmine.createSpy('takeDuplicateSourceName').and.returnValue(''),
    lastSavedProfileOID$: new BehaviorSubject<number>(0),
  };

  const resetAllSpies = (): void => {
    [
      paramMapGet,
      routerMock.navigate,
      routerMock.parseUrl,
      routerMock.serializeUrl,
      authServiceMock.isUserLoggedIn,
      authServiceMock.hasFunctionOrWorklistFunctionSecurity,
      patientServiceMock.clearPatient,
      modalServiceMock.show,
      modalServiceMock.getModalsCount,
      openItemsServiceMock.getItemIndexByProp,
      openItemsServiceMock.setItemIsDirty,
      coreServiceMock.getSecureComment,
      accessLogServiceMock.setAccessLogAction,
      accessLogServiceMock.addAuditLog,
      spinnerServiceMock.show,
      spinnerServiceMock.hide,
      helpServiceMock.loadHelpDocument,
      toastServiceMock.genericToast,
      sidebarCommentServiceMock.setCrossTabSidebarStatus,
      sidebarCommentServiceMock.getCrossTabSidebarStatus,
      sidebarCommentServiceMock.setCrossTabDetails,
      locationMock.go,
      profileServiceMock.get,
      profileServiceMock.copy,
      profileServiceMock.reserveCode,
      profileServiceMock.set,
      profileServiceMock.delete,
      profileServiceMock.releaseLock,
      profileServiceMock.cancelReservedCode,
      profileServiceMock.ctvGet,
      profileServiceMock.ctvModify,
      profileServiceMock.ctvClear,
      profileServiceMock.ctvValuesLookup,
      profileServiceMock.listAvailableCrosstabVariables,
      profileServiceMock.deletedIndicators,
      profileServiceMock.nameDuplicate,
      profileServiceMock.codeDuplicate,
      profileServiceMock.notifyProfileChanged,
      profileServiceMock.takeDuplicateSourceName,
    ].forEach((spy) => spy.calls.reset());

    paramMapGet.and.returnValue(null);
    modalServiceMock.show.and.returnValue({ content: {}, hide: jasmine.createSpy('hide') });
    modalServiceMock.getModalsCount.and.returnValue(0);
    openItemsServiceMock.getItemIndexByProp.and.returnValue(-1);
    coreServiceMock.getSecureComment.and.returnValue(of({ Secured: false }));
    profileServiceMock.get.and.returnValue(of(null));
    profileServiceMock.copy.and.returnValue(of(null));
    profileServiceMock.reserveCode.and.returnValue(of('PROF-100'));
    profileServiceMock.set.and.returnValue(of(55));
    profileServiceMock.delete.and.returnValue(of(true));
    profileServiceMock.releaseLock.and.returnValue(of(true));
    profileServiceMock.deletedIndicators.and.returnValue(of([]));
    profileServiceMock.takeDuplicateSourceName.and.returnValue('');
    // These three are overridden with non-default return values by individual tests further down (the
    // Crosstab Variables checklist describe block) and were never restored here — under randomized test
    // order, that override could leak into an unrelated earlier-defined test, making it fail only
    // depending on run order/seed.
    // order, that override could leak into an unrelated earlier-defined test (e.g. "should open the crosstab
    // panel once a variable is picked"), making it fail only depending on run order/seed.
    profileServiceMock.ctvGet.and.returnValue(of(null));
    profileServiceMock.ctvValuesLookup.and.returnValue(of({ Dictionary: 1, LookupID: 'L1' }));
    profileServiceMock.listAvailableCrosstabVariables.and.returnValue(of([]));
    // Same leakage risk as the three above: the onCodeBlur "in-flight" tests override this with NEVER
    // (never resolves), which would otherwise leak into any later test run before a resolving override.
    profileServiceMock.codeDuplicate.and.returnValue(of(''));
    // Same again: the "duplicate name check on Confirm" tests make this report a duplicate, which would leave
    // every later test's Confirm waiting on the Duplicate-name popup (never confirming).
    profileServiceMock.nameDuplicate.and.returnValue(of(''));

    // Fresh Subjects every test: these were previously module-scoped consts, so a `.next()` call in test N
    // could still fire a subscription a stale `fixture`/component from an EARLIER test had never torn down
    // (e.g. a leftover `showMessage` callback referencing that old test's component instance), corrupting
    // later, unrelated tests with errors like a stale `leavePage` call throwing on `getTraversalIndex`.
    modalServiceMock.onHide = new Subject<void>();
    openItemsServiceMock.pillCloseEvent = new Subject<{ id: number; closeDirtyForm?: boolean }>();
    sidebarCommentServiceMock.crossTabCloseRequest$ = new Subject<void>();
  };

  beforeEach(async () => {
    resetAllSpies();

    await TestBed.configureTestingModule({
      imports: [IndicatorProfileEditorComponent],
      providers: [
        { provide: AuthenticationService, useValue: authServiceMock },
        { provide: PatientService, useValue: patientServiceMock },
        UntypedFormBuilder,
        { provide: Router, useValue: routerMock },
        { provide: ActivatedRoute, useValue: routeMock },
        { provide: ToastrService, useValue: toastrMock },
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: OpenitemsService, useValue: openItemsServiceMock },
        CMValidators,
        { provide: LockingService, useValue: lockingServiceMock },
        { provide: CoreService, useValue: coreServiceMock },
        { provide: AccessLogService, useValue: accessLogServiceMock },
        { provide: FieldRulesService, useValue: fieldRulesServiceMock },
        { provide: LoaderService, useValue: loaderServiceMock },
        { provide: RulesService, useValue: rulesServiceMock },
        { provide: NgxSpinnerService, useValue: spinnerServiceMock },
        { provide: HelpService, useValue: helpServiceMock },
        { provide: ToastNotificationService, useValue: toastServiceMock },
        { provide: IndicatorProfileDefnService, useValue: profileServiceMock },
        { provide: Location, useValue: locationMock },
        { provide: SidebarCommentsService, useValue: sidebarCommentServiceMock },
        // ModuleComponent's own field initializer (`inject(DocumentService)`) runs eagerly on construction —
        // the real DocumentService needs the generated API client's CoreService/DocumentListService, which
        // this spec never provides, so it must be stubbed directly (nothing here calls its methods).
        { provide: DocumentService, useValue: {} },
        // The inline (unconfirmed) header's `<cm-dictionary>` (Copy From) is instantiated as part of initial
        // view creation. The real DictionaryService's own `CoreService` import is the generated API client's
        // token (`projects/cm-midas-api`), a different token than the app-level `CoreService` provided above —
        // stubbed directly rather than chasing its full dependency chain (AuthenticationService/FavoritesService/
        // the generated ApiDictionaryService). Nothing here calls its methods — all profile data access goes
        // through the mocked `IndicatorProfileDefnService` instead.
        { provide: DictionaryService, useValue: {} },
      ],
    })
      // CmCoreModule (imported by this standalone component) imports ngx-bootstrap's `ModalModule.forRoot()`,
      // which re-provides BsModalService as a plain NgModule provider in the component's own import tree — a
      // closer injector than the `providers:` array above, so the plain `{ provide: BsModalService, useValue }`
      // entry is shadowed by a REAL BsModalService instance. overrideProvider patches the class's own provider
      // definition instead of adding a competing one, so it wins regardless of which injector instantiates it.
      .overrideProvider(BsModalService, { useValue: modalServiceMock })
      .compileComponents();

    fixture = TestBed.createComponent(IndicatorProfileEditorComponent);
    component = fixture.componentInstance;

    // Isolate the subclass's own orchestration from the (very large) ModuleComponent/OpenComponent base class —
    // these are spied as safe no-ops by default; individual tests override where the return value matters.
    spyOn(component, 'getOrInitializePill').and.returnValue(false);
    spyOn(component, 'getStoredData').and.returnValue(null as never);
    spyOn(component, 'updateMyFooter');
    spyOn(component, 'accessLogAdd');
    spyOn(component, 'getReturnRoute').and.returnValue('/reporting/indicator-profile-definition/DINP');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    spyOn(component as any, 'beforeSave');
    spyOn(component, 'processInvalidSave');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    spyOn(component as any, 'afterAccessLoggedSave');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    spyOn(component as any, 'postAccessLogUpdate');
    spyOn(component, 'afterSuccessfulSave');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    spyOn(component as any, 'prepCommentForSave').and.callFake((c: unknown) => c);
    spyOn(component, 'cancelForm');
    spyOn(component, 'leavePage');
  });

  // ---------------------------------------------------------------------------
  // ngOnInit — route parsing (new / duplicate / existing) + headerConfirmed
  // ---------------------------------------------------------------------------
  describe('ngOnInit — route parsing', () => {
    // No FunctionCode param — defaults to DINP.
    it('should default functionCode to DINP when the route carries none', () => {
      paramMapGet.and.returnValue(null);
      component.ngOnInit();
      expect(component['functionCode']).toBe(MidasFunctions.DINP);
    });

    // "new-<nonce>" — a brand-new record: profileOID 0, isNewRecord true, header starts unconfirmed.
    it('should parse a "new-<nonce>" ProfileOID as a brand-new, unconfirmed record', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'new-7' : null));
      component.ngOnInit();
      expect(component['profileOID']).toBe(0);
      expect(component['isNewRecord']).toBeTrue();
      expect(component['headerConfirmed']()).toBeFalse();
    });

    // "dup-<src>-<nonce>" — a duplicate: profileOID 0, copyFromOID set to the source, unconfirmed.
    it('should parse a "dup-<src>-<nonce>" ProfileOID as a duplicate of the source, unconfirmed', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'dup-42-3' : null));
      component.ngOnInit();
      expect(component['profileOID']).toBe(0);
      expect(component['copyFromOID']).toBe(42);
      expect(component['isNewRecord']).toBeTrue();
      expect(component['headerConfirmed']()).toBeFalse();
    });

    // The grid row's own Duplicate button already fixed the source server-side — the inline header's Copy
    // From field must not let the user silently swap it for a different source.
    it('should disable the CopyFrom control when arriving via a "dup-<src>-<nonce>" route', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'dup-42-3' : null));
      component.ngOnInit();
      expect(component['theForm'].get('CopyFrom')?.disabled).toBeTrue();
    });

    // A plain Create has no fixed source — the user must still be able to pick one manually.
    it('should leave the CopyFrom control enabled for a "new-<nonce>" route', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'new-7' : null));
      component.ngOnInit();
      expect(component['theForm'].get('CopyFrom')?.disabled).toBeFalse();
    });

    // An existing record never shows the inline header/Copy From field at all, but the control itself must
    // not be left disabled from some other record's duplicate flow.
    it('should leave the CopyFrom control enabled for an existing numeric ProfileOID', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? '123' : null));
      component.ngOnInit();
      expect(component['theForm'].get('CopyFrom')?.disabled).toBeFalse();
    });

    // A real numeric OID — an existing record, confirmed from the start (no inline header gate).
    it('should parse a real numeric ProfileOID as an existing, confirmed record', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? '123' : null));
      component.ngOnInit();
      expect(component['profileOID']).toBe(123);
      expect(component['isNewRecord']).toBeFalse();
      expect(component['headerConfirmed']()).toBeTrue();
    });

    // CF-030: a non-patient Reporting screen must drop any patient a previous pill left behind.
    it('should clear patient context on initialization', () => {
      component.ngOnInit();
      expect(patientServiceMock.clearPatient).toHaveBeenCalled();
    });

    // A fresh (non-restored) pill loads the profile from the server.
    it('should load the profile when the pill is not restored from storage', () => {
      (component.getOrInitializePill as jasmine.Spy).and.returnValue(false);
      component.ngOnInit();
      expect(profileServiceMock.get).toHaveBeenCalled();
    });

    // A restored pill (loaded === true from storage) must NOT re-GET — that would re-take the lock.
    it('should not reload the profile when restored from storage with loaded=true', () => {
      (component.getOrInitializePill as jasmine.Spy).and.returnValue(true);
      (component.getStoredData as jasmine.Spy).and.returnValue({
        loaded: true,
        formValue: { Name: 'Restored', Indicator: [], CrosstabVariables: [], IndicatorRestrictions: [] },
        theData: { OID: 5 },
        isNewRecord: false,
        headerConfirmed: true,
      });
      component.ngOnInit();
      expect(profileServiceMock.get).not.toHaveBeenCalled();
    });

    // The pill "X" runs the same path as Cancel.
    it('should run cancelForm when its own pill close event fires', () => {
      component.ngOnInit();
      component['footerItemIndex'] = 1;
      openItemsServiceMock.pillCloseEvent.next({ id: 1 });
      expect(component.cancelForm).toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // Computed signals
  // ---------------------------------------------------------------------------
  describe('computed signals', () => {
    beforeEach(() => {
      paramMapGet.and.returnValue(null);
      component.ngOnInit();
    });

    it('headerTitle should fall back to newRecordLabel() when Name is blank', () => {
      component['theForm'].get('Name')?.setValue('');
      expect(component['headerTitle']()).toBe('New Profile');
    });

    it('headerTitle should reflect the trimmed Name once set', () => {
      component['theForm'].get('Name')?.setValue('  My Profile  ');
      expect(component['headerTitle']()).toBe('My Profile');
    });

    it('headerCode and headerProfileTitle should reflect the form values', () => {
      component['theForm'].get('Code')?.setValue('PROF-001');
      component['theForm'].get('ProfileTitle')?.setValue('A title');
      expect(component['headerCode']()).toBe('PROF-001');
      expect(component['headerProfileTitle']()).toBe('A title');
    });

    it('nameInvalid should be true when Name is empty and false once set', () => {
      component['theForm'].get('Name')?.setValue('');
      expect(component['nameInvalid']()).toBeTrue();
      component['theForm'].get('Name')?.setValue('Something');
      expect(component['nameInvalid']()).toBeFalse();
    });

    it('nameLength and profileTitleLength should reflect current control value lengths', () => {
      component['theForm'].get('Name')?.setValue('12345');
      component['theForm'].get('ProfileTitle')?.setValue('1234567');
      expect(component['nameLength']()).toBe(5);
      expect(component['profileTitleLength']()).toBe(7);
    });

    it('hasSettingsContent should be true when Comments has text', () => {
      expect(component['hasSettingsContent']()).toBeFalse();
      component['theForm'].get('Comments')?.setValue('A note');
      expect(component['hasSettingsContent']()).toBeTrue();
    });

    it('hasSettingsContent should be true when ShowConfidentialityStatement is true, even with empty Comments', () => {
      component['theForm'].get('ShowConfidentialityStatement')?.setValue(true);
      expect(component['hasSettingsContent']()).toBeTrue();
    });

    it('showDeleteButton should be false for a new (OID 0) record', () => {
      expect(component['showDeleteButton']()).toBeFalse();
    });

    // Delete is for any record that's actually persisted — Open starts with a real OID already in the route.
    it('showDeleteButton should be true for a profile opened by a real OID, and false when read-only', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? '10' : null));
      component.ngOnInit();
      expect(component['showDeleteButton']()).toBeTrue();
      component['readOnly'].set(true);
      expect(component['showDeleteButton']()).toBeFalse();
    });

    // AB#1783028: Create/Duplicate gain Delete the moment their first Save sets profileOIDSignal — showDeleteButton
    // reacts to the record existing now, not to how the page was originally entered.
    it('showDeleteButton should become true for a Create/Duplicate record once it is saved (OID > 0)', () => {
      component['profileOIDSignal'].set(10);
      expect(component['showDeleteButton']()).toBeTrue();
    });
  });

  // ---------------------------------------------------------------------------
  // loadProfile / handleLockInfo / applyCopyFrom (via ngOnInit)
  // ---------------------------------------------------------------------------
  describe('loadProfile', () => {
    // The Code is NOT reserved eagerly on load (D-20) — a blank "Create profile" page allocates nothing until
    // Description is actually provided (blur) or Confirm is clicked.
    it('should leave Code blank on load for a brand-new record, reserving only on Description blur', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'new-1' : null));
      profileServiceMock.get.and.returnValue(of(null));
      profileServiceMock.reserveCode.and.returnValue(of('PROF-200'));
      component.ngOnInit();
      expect(component['theForm'].get('Code')?.value).toBe('');
      expect(profileServiceMock.reserveCode).not.toHaveBeenCalled();
      component['theForm'].get('Name')?.setValue('My New Profile');
      component['onDescriptionBlur']();
      expect(component['theForm'].get('Code')?.value).toBe('PROF-200');
    });

    // Duplicate: the source's whole graph is merged in, with Name pre-filled "Copy of <source>" (D-14/D-31).
    // `…Copy`'s own response has Name/Code already blanked (the real server contract) — the source's name
    // comes from `takeDuplicateSourceName()` instead, stashed by the landing row's own Duplicate click.
    it('should merge the copy source in with a "Copy of <source>" Name on duplicate, and auto-reserve a Code immediately', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'dup-42-1' : null));
      profileServiceMock.get.and.returnValue(of(null));
      profileServiceMock.takeDuplicateSourceName.and.returnValue('Risk Indicator Profile');
      profileServiceMock.copy.and.returnValue(
        of({
          OID: 0,
          Name: '',
          Code: '',
          Indicator: [{ Indicator: { OID: 1, Name: 'Falls', Code: 'F' }, LinesToSkip: '0' }],
        })
      );
      component.ngOnInit();
      expect(component['theForm'].get('Name')?.value).toBe('Copy of Risk Indicator Profile');
      // AB#1783026: Duplicate's Description is already non-blank the instant this loads, so the
      // "reserve once a Description exists" rule (ensureCodeReserved) fires right away rather than
      // waiting for a blur/Confirm the user has no reason to trigger (Description is already correct).
      expect(profileServiceMock.reserveCode).toHaveBeenCalled();
      expect(component['theForm'].get('Code')?.value).toBe('PROF-100');
      expect(component['indicators'].length).toBe(1);
    });

    // Duplicate keeps the full "Copy of <source>" (it used to be cut to 50); the existing 50 limit then flags it.
    describe('Duplicate of a long-named profile', () => {
      const sourceName = 'DV AHRQ Inpatient Quality Indicators (v2020):AHRQ Inpatient Quality Indicators (v2020) - ACA';
      const fullName = `Copy of ${sourceName}`;

      beforeEach(() => {
        paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'dup-42-1' : null));
        profileServiceMock.get.and.returnValue(of(null));
        profileServiceMock.takeDuplicateSourceName.and.returnValue(sourceName);
        profileServiceMock.copy.and.returnValue(of({ OID: 0, Name: '', Code: '' }));
        component.ngOnInit();
      });

      it('should fill in the full "Copy of <source>" name, not just the first 50 characters', () => {
        expect(component['theForm'].get('Name')?.value).toBe(fullName);
        expect(fullName.length).toBeGreaterThan(50);
      });

      // The header's counter row shows "Cannot exceed 50 characters." when the Name has a maxlength error.
      it('should flag the over-long name with the 50-character limit', () => {
        expect(component['descriptionMaxLength']()).toBe(50);
        expect(component['theForm'].get('Name')?.hasError('maxlength')).toBeTrue();
      });

      it('should block Confirm until the name is 50 characters or less', () => {
        toastServiceMock.genericToast.calls.reset();
        component['confirmHeader']();
        expect(component['headerConfirmed']()).toBeFalse();
        expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Cannot Save Form', 'One or more problems found', 'error');

        component['theForm'].get('Name')?.setValue(fullName.slice(0, 50));
        component['confirmHeader']();
        expect(component['headerConfirmed']()).toBeTrue();
      });

      it('should block Save while the name is over 50 characters', () => {
        component['headerConfirmed'].set(true);
        toastServiceMock.genericToast.calls.reset();
        component.saveForm();
        expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Cannot Save Form', 'One or more problems found', 'error');
        expect(profileServiceMock.set).not.toHaveBeenCalled();
      });

      it('should hand the full name and the 50 limit to the profile detail popup', () => {
        component['openProfileDetail']();
        const options = modalServiceMock.show.calls.mostRecent().args[1] as {
          initialState: { name: string; nameMaxLength: number };
        };
        expect(options.initialState.name).toBe(fullName);
        expect(options.initialState.nameMaxLength).toBe(50);
      });
    });

    // Defensive fallback: if the landing's stashed name is somehow empty (e.g. a direct dup-route visit with
    // no Duplicate click in between) but the copy response itself still carries a Name, that is used instead
    // of leaving "Copy of " with nothing after it.
    it('should fall back to the copy response\'s own Name when nothing was stashed', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'dup-42-1' : null));
      profileServiceMock.get.and.returnValue(of(null));
      profileServiceMock.takeDuplicateSourceName.and.returnValue('');
      profileServiceMock.copy.and.returnValue(of({ OID: 0, Name: 'Fallback Name', Code: '' }));
      component.ngOnInit();
      expect(component['theForm'].get('Name')?.value).toBe('Copy of Fallback Name');
    });

    // Existing profile that no longer exists server-side — legacy dereferences and throws; this announces it.
    it('should show a blocking message when an existing profile no longer exists', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? '999' : null));
      profileServiceMock.get.and.returnValue(of(null));
      component.ngOnInit();
      expect(modalServiceMock.show).toHaveBeenCalled();
    });

    // Lock contention on an EXISTING record: converted to read-only, announced, loading proceeds.
    it('should set read-only and announce the lock on an existing profile held elsewhere', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? '7' : null));
      profileServiceMock.get.and.returnValue(of({ OID: 7, LockID: 99, LockMessage: 'Held by another user', Name: 'X' }));
      component.ngOnInit();
      expect(component['readOnly']()).toBeTrue();
      expect(modalServiceMock.show).toHaveBeenCalled();
    });

    // Lock contention on a NEW record: refused outright (a read-only blank form is useless). Code is only
    // released if one was actually reserved before the lock check ran (e.g. via a Description blur).
    it('should refuse and release an already-reserved code when a new record is locked', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'new-1' : null));
      component['reservedCode'] = 'PROF-999';
      profileServiceMock.get.and.returnValue(of({ OID: 0, LockID: 0, LockMessage: 'Blocked' }));
      component.ngOnInit();
      expect(profileServiceMock.cancelReservedCode).toHaveBeenCalledWith('PROF-999');
    });

    // Bug fix: a plain Open (no Duplicate) must also rebuild the session crosstab node, or
    // `availableCrosstabVariables` stays empty forever even though the saved rows patched in correctly.
    it('should rebuild the session crosstab node on a plain Open, not only on Duplicate', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? '7' : null));
      profileServiceMock.get.and.returnValue(
        of({
          OID: 7,
          LockID: 1,
          LockMessage: '',
          Name: 'X',
          Indicator: [{ Indicator: { OID: 5, Name: 'Falls', Code: 'F' }, LinesToSkip: '0' }],
        })
      );
      component.ngOnInit();
      expect(profileServiceMock.ctvClear).toHaveBeenCalled();
      expect(profileServiceMock.ctvModify).toHaveBeenCalledWith(0, 5);
      expect(profileServiceMock.listAvailableCrosstabVariables).toHaveBeenCalled();
    });

    // CRLF newlines returned by the server add extra chars (cm-comment counts \r\n as 2 chars but
    // textarea shows \n as 1). Strip \r on load.
    it('should strip \\r characters from Comments when patching a loaded profile', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? '7' : null));
      profileServiceMock.get.and.returnValue(
        of({ OID: 7, LockID: 1, LockMessage: '', Name: 'X', Comments: 'Line1\r\nLine2\r\nLine3' })
      );
      component.ngOnInit();
      expect(component['theForm'].get('Comments')?.value).toBe('Line1\nLine2\nLine3');
    });

    it('should strip a trailing newline from Comments so a 240-char comment reloads as 240', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? '7' : null));
      const text = 'a'.repeat(240);
      profileServiceMock.get.and.returnValue(
        of({ OID: 7, LockID: 1, LockMessage: '', Name: 'X', Comments: `${text}\r\n` })
      );
      component.ngOnInit();
      expect(component['theForm'].get('Comments')?.value).toBe(text);
      expect(component['theForm'].get('Comments')?.hasError('maxlength')).toBeFalse();
    });

    // IRIS prepends chr(4) to secure-comment values on load; stripping it on patch ensures the
    // character counter (cm-comment) and the maxlength validator agree on the length.
    it('should strip the leading chr(4) from Comments when patching a loaded profile', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? '7' : null));
      // Prepend chr(4) to simulate IRIS secure-comment encoding.
      const withChr4 = String.fromCharCode(4) + 'hello';
      profileServiceMock.get.and.returnValue(
        of({ OID: 7, LockID: 1, LockMessage: '', Name: 'X', Comments: withChr4 })
      );
      component.ngOnInit();
      const value: string = component['theForm'].get('Comments')?.value ?? '';
      // chr(4) must be stripped; use charCodeAt rather than .toBe so the JUnit reporter
      // never tries to XML-encode the control character in a failure message.
      expect(value.charCodeAt(0)).not.toBe(4);
      expect(value).toBe('hello');
    });

    // A failed load toasts an error.
    it('should toast an error when the load fails', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? '7' : null));
      profileServiceMock.get.and.returnValue(throwError(() => new Error('fail')));
      component.ngOnInit();
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'The profile could not be loaded',
        'Try again, or contact support.',
        'error'
      );
    });
  });

  // ---------------------------------------------------------------------------
  // Header confirm (inline unconfirmed header -> compact confirmed header)
  // ---------------------------------------------------------------------------
  describe('confirmHeader', () => {
    beforeEach(() => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'new-1' : null));
      component.ngOnInit();
    });

    // Empty Description blocks Confirm, flags the field invalid, and toasts — the inline "Required" line
    // under the field is the template's job, not asserted here.
    it('should block Confirm, mark Name touched, and toast when Description is empty', () => {
      component['theForm'].get('Name')?.setValue('');
      component['confirmHeader']();
      expect(component['headerConfirmed']()).toBeFalse();
      expect(component['theForm'].get('Name')?.touched).toBeTrue();
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'Cannot Save Form',
        'One or more problems found',
        'error'
      );
    });

    for (const field of ['Name', 'Code', 'ProfileTitle'] as const) {
      it(`should block Confirm and show the special-character message when ${field} contains ~`, () => {
        component['theForm'].get('Name')?.setValue('Valid');
        component['theForm'].get(field)?.setValue('bad~value');
        component['confirmHeader']();
        expect(component['headerConfirmed']()).toBeFalse();
        expect(component['submittedInvalid']).toBeTrue();
        expect(component['theForm'].get(field)?.touched).toBeTrue();
        expect(component['headerFieldError'](field)).toBe('Cannot contain ~');
      });
    }

    for (const field of ['Name', 'Code', 'ProfileTitle'] as const) {
      it(`should show the special-character error on ${field} while typing, before Confirm`, () => {
        component['theForm'].get(field)?.setValue('x\\y');
        expect(component['submittedInvalid']).toBeFalse();
        expect(component['showHeaderError'](field)).toBeTrue();
        expect(component['headerFieldError'](field)).toBe('Cannot contain \\');
      });
    }

    it('should not show Required on an empty Description until Confirm is clicked', () => {
      component['theForm'].get('Name')?.setValue('');
      expect(component['showHeaderError']('Name')).toBeFalse();
      component['confirmHeader']();
      expect(component['showHeaderError']('Name')).toBeTrue();
    });

    it('should mark all three header fields touched on a blocked Confirm', () => {
      component['theForm'].get('Name')?.setValue('a^b');
      component['confirmHeader']();
      for (const field of ['Name', 'Code', 'ProfileTitle']) {
        expect(component['theForm'].get(field)?.touched).toBeTrue();
      }
    });

    it('should return Required for an empty Description and nothing for a valid field', () => {
      component['theForm'].get('Name')?.setValue('');
      component['theForm'].get('ProfileTitle')?.setValue('Fine');
      expect(component['headerFieldError']('Name')).toBe('Required');
      expect(component['headerFieldError']('ProfileTitle')).toBe('');
    });

    // 50 max (D-13's corrected cap, down from the prototype's mismeasured 80).
    it('should reject a Description over 50 characters', () => {
      component['theForm'].get('Name')?.setValue('x'.repeat(51));
      expect(component['theForm'].get('Name')?.hasError('maxlength')).toBeTrue();
    });

    // A filled Description confirms the header and un-greys Indicators/Crosstab.
    it('should confirm the header when Description has content', () => {
      component['theForm'].get('Name')?.setValue('My New Profile');
      component['confirmHeader']();
      expect(component['headerConfirmed']()).toBeTrue();
    });

    // User edits Code after auto-assign: the manually-typed value must be preserved on Confirm (not overwritten
    // by a second auto-assign call, which happened when reservedCode was cleared by the valueChanges listener).
    it('should preserve a user-edited Code value on Confirm without requesting a new auto-assign', () => {
      component['theForm'].get('Name')?.setValue('My New Profile');
      component['reservedCode'] = 'PROF-100';
      component['theForm'].get('Code')?.setValue('PROF-100-EDIT');
      component['reservedCode'] = ''; // simulates what valueChanges listener does on edit
      component['confirmHeader']();
      // reserveCode must NOT be called — the form already has a Code value
      expect(profileServiceMock.reserveCode).not.toHaveBeenCalled();
      expect(component['headerConfirmed']()).toBeTrue();
      expect(component['theForm'].get('Code')?.value).toBe('PROF-100-EDIT');
    });

    // AB#1783026 follow-up: the exact scenario reported — a duplicate Code is typed and Confirm is
    // clicked directly, with NO prior manual blur of the Code field. confirmHeader's own explicit
    // re-check (nested inside ensureCodeReserved's callback) must still catch it.
    it('should block Confirm on a duplicate Code even when onCodeBlur never ran first', () => {
      profileServiceMock.codeDuplicate.and.returnValue(of('Some Other Profile'));
      component['theForm'].get('Name')?.setValue('My New Profile');
      component['theForm'].get('Code')?.setValue('PROF-99', { emitEvent: false });
      component['confirmHeader']();
      expect(profileServiceMock.codeDuplicate).toHaveBeenCalledWith('PROF-99', component['profileOID']);
      expect(component['headerConfirmed']()).toBeFalse();
      expect(component['theForm'].get('Code')?.touched).toBeTrue();
    });

    // The positive counterpart: a valid, non-duplicate Code typed with no prior blur still lets
    // Confirm succeed.
    it('should confirm the header on a non-duplicate Code even when onCodeBlur never ran first', () => {
      profileServiceMock.codeDuplicate.and.returnValue(of(''));
      component['theForm'].get('Name')?.setValue('My New Profile');
      component['theForm'].get('Code')?.setValue('PROF-UNIQUE', { emitEvent: false });
      component['confirmHeader']();
      expect(profileServiceMock.codeDuplicate).toHaveBeenCalledWith('PROF-UNIQUE', component['profileOID']);
      expect(component['headerConfirmed']()).toBeTrue();
    });

    // Code is required — if auto-assign returns an empty string (server failure edge-case), Confirm is blocked.
    it('should block Confirm, mark Code touched, and toast when auto-assign returns an empty code', () => {
      profileServiceMock.reserveCode.and.returnValue(of(''));
      component['theForm'].get('Name')?.setValue('My New Profile');
      component['confirmHeader']();
      expect(component['headerConfirmed']()).toBeFalse();
      expect(component['theForm'].get('Code')?.touched).toBeTrue();
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'Cannot Save Form',
        'One or more problems found',
        'error'
      );
    });

    // Code form control carries Validators.required — the raw control is invalid when empty.
    it('should have Code as a required form control', () => {
      component['theForm'].get('Code')?.setValue('');
      expect(component['theForm'].get('Code')?.hasError('required')).toBeTrue();
      component['theForm'].get('Code')?.setValue('PROF-01');
      expect(component['theForm'].get('Code')?.hasError('required')).toBeFalse();
    });

    // A Copy From picked in the inline header is applied only on Confirm, not on pick.
    it('should apply a picked Copy From on Confirm, after confirming', () => {
      component['theForm'].get('Name')?.setValue('My New Profile');
      component['onCopyFromDraftChange']({ OID: 42, Name: 'Source Profile', Code: 'SRC-042' });
      profileServiceMock.copy.and.returnValue(of({ OID: 0, Name: 'Source Profile', Code: '', Indicator: [] }));
      component['confirmHeader']();
      expect(component['headerConfirmed']()).toBeTrue();
      expect(profileServiceMock.copy).toHaveBeenCalledWith(42);
      expect(component['copyFromDraft']()).toBeNull();
    });

    // Picking, then clearing (OID 0) the Copy From field must not apply any copy on Confirm.
    it('should not apply a copy when the Copy From draft was cleared before Confirm', () => {
      component['theForm'].get('Name')?.setValue('My New Profile');
      component['onCopyFromDraftChange']({ OID: 42, Name: 'Source', Code: 'SRC' });
      component['onCopyFromDraftChange'](emptyTerm());
      component['confirmHeader']();
      expect(profileServiceMock.copy).not.toHaveBeenCalled();
    });

  });
  // ---------------------------------------------------------------------------
  // Description 50-char limit — AB#1806448: purely length-based, no Product/Code distinction. Create/Duplicate
  // always cap at 50; Open/Edit of an existing record raises the cap to the loaded name's own length whenever
  // that's already over 50, regardless of Product/Code (a profile tagged Product "MIDAS" included).
  // ---------------------------------------------------------------------------
  describe('Description max length (existing vs. new records)', () => {
    const longName = 'DV AHRQ Inpatient Quality Indicators (v2020):AHRQ Inpatient Quality Indicators (v2020) - ACA';
    const openWith = (product: string | undefined): void => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? '1305' : null));
      profileServiceMock.get.and.returnValue(
        of({ OID: 1305, LockID: 1, LockMessage: '', Name: longName, Code: 'DV-12-3-1', Product: product })
      );
      component.ngOnInit();
    };

    it('should cap Description at the loaded name length for an opened non-MIDAS profile (Product empty)', () => {
      openWith('');
      const name = component['theForm'].get('Name');
      expect(name?.value).toBe(longName);
      expect(name?.hasError('maxlength')).toBeFalse();
      expect(component['descriptionMaxLength']()).toBe(longName.length);
    });

    it('should cap Description at the loaded name length for any other Product', () => {
      openWith('DataVision');
      expect(component['descriptionMaxLength']()).toBe(longName.length);
      expect(component['theForm'].get('Name')?.hasError('maxlength')).toBeFalse();
    });

    for (const size of [55, 65]) {
      it(`should allow exactly ${size} characters for a non-MIDAS profile loaded with a ${size}-character name`, () => {
        const loaded = 'n'.repeat(size);
        paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? '1305' : null));
        profileServiceMock.get.and.returnValue(of({ OID: 1305, LockID: 1, LockMessage: '', Name: loaded, Code: 'DV-1', Product: '' }));
        component.ngOnInit();
        const name = component['theForm'].get('Name');
        expect(component['descriptionMaxLength']()).toBe(size);
        expect(name?.hasError('maxlength')).toBeFalse();
        name?.setValue('n'.repeat(size + 1));
        expect(name?.hasError('maxlength')).toBeTrue();
      });
    }

    // A stored name can carry trailing spaces the user never sees — they must not raise the limit
    // (55 shown + 8 hidden spaces used to allow 63).
    it('should cap at the TRIMMED loaded name length, ignoring trailing spaces', () => {
      const shown = 'n'.repeat(55);
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? '1305' : null));
      profileServiceMock.get.and.returnValue(
        of({ OID: 1305, LockID: 1, LockMessage: '', Name: `${shown}        `, Code: 'DV-1', Product: '' })
      );
      component.ngOnInit();
      expect(component['descriptionMaxLength']()).toBe(55);
      const name = component['theForm'].get('Name');
      name?.setValue(shown);
      expect(name?.hasError('maxlength')).toBeFalse();
      name?.setValue(`${shown}x`);
      expect(name?.hasError('maxlength')).toBeTrue();
    });

    it('should never go below 50 for a non-MIDAS profile with a short name', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? '1305' : null));
      profileServiceMock.get.and.returnValue(of({ OID: 1305, LockID: 1, LockMessage: '', Name: 'Short', Code: 'DV-1', Product: '' }));
      component.ngOnInit();
      expect(component['descriptionMaxLength']()).toBe(50);
    });

    it('should keep the limit at the LOADED name length while the user edits the name', () => {
      openWith('');
      component['theForm'].get('Name')?.setValue('Shorter now');
      component['applyDescriptionMaxLength']();
      expect(component['descriptionMaxLength']()).toBe(longName.length);
    });

    it('should ALSO raise the limit for an existing profile tagged Product "MIDAS" with an already-long name', () => {
      // AB#1806448: Product is not a reliable signal — real DataVision-coded profiles come back with
      // Product "MIDAS" too — so the limit is now purely the loaded name's own length, regardless of Product.
      openWith('MIDAS');
      expect(component['descriptionMaxLength']()).toBe(longName.length);
      expect(component['theForm'].get('Name')?.hasError('maxlength')).toBeFalse();
    });

    it('should still require Description and reject illegal characters on a non-MIDAS profile', () => {
      openWith('');
      const name = component['theForm'].get('Name');
      name?.setValue('');
      expect(name?.hasError('required')).toBeTrue();
      name?.setValue('a~b');
      expect(name?.hasError('invalidCacheCharacters')).toBeTrue();
    });

    for (const route of ['new-1', 'dup-42-1']) {
      it(`should keep the 50-character limit on ${route.startsWith('new') ? 'Create' : 'Duplicate'}`, () => {
        paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? route : null));
        component.ngOnInit();
        expect(component['descriptionMaxLength']()).toBe(50);
        component['theForm'].get('Name')?.setValue('x'.repeat(51));
        expect(component['theForm'].get('Name')?.hasError('maxlength')).toBeTrue();
      });
    }

    // The hidden case: on Edit there's no Description field, but Save still validates the form's Name.
    it('should let Save through on Edit for a non-MIDAS profile whose name is over 50 characters', () => {
      openWith('');
      component['addIndicatorRow']();
      component['indicators'].at(0).get('Indicator')?.setValue({ OID: 1, Name: 'Falls', Code: 'F' });
      toastServiceMock.genericToast.calls.reset();
      component.saveForm();
      expect(toastServiceMock.genericToast).not.toHaveBeenCalledWith('Cannot Save Form', 'One or more problems found', 'error');
    });

    it('should let Save through on Edit for a Product "MIDAS" profile whose name is over 50 characters too', () => {
      openWith('MIDAS');
      component['addIndicatorRow']();
      component['indicators'].at(0).get('Indicator')?.setValue({ OID: 1, Name: 'Falls', Code: 'F' });
      toastServiceMock.genericToast.calls.reset();
      component.saveForm();
      expect(toastServiceMock.genericToast).not.toHaveBeenCalledWith('Cannot Save Form', 'One or more problems found', 'error');
    });

    // Going Home and back restores the pill through patchForm — the non-MIDAS exemption must survive it.
    it('should keep the non-MIDAS exemption after a pill round trip', () => {
      openWith('');
      const stored = component['getDataToStore']();
      component['descriptionMaxLength'].set(50);
      component['assignDataFromStorage'](stored);
      expect(component['descriptionMaxLength']()).toBe(longName.length);
      expect(component['theForm'].get('Name')?.hasError('maxlength')).toBeFalse();
    });

    it('should pass the limit to the Indicator profile detail popup', () => {
      openWith('');
      component['openProfileDetail']();
      const options = modalServiceMock.show.calls.mostRecent().args[1] as { initialState: { nameMaxLength: unknown } };
      expect(options.initialState.nameMaxLength).toBe(longName.length);
    });

    // AB#1806448: the ceiling must only ever ratchet DOWN, and must stick — both when the user revisits the
    // "Indicator profile detail" modal in the same session, and across a module-navigation pill round trip.
    describe('ratchet persistence (AB#1806448)', () => {
      it('should ratchet the limit DOWN when applyProfileDetail applies a shortened Name, and reject retyping the original length', () => {
        openWith('');
        const shortened = longName.slice(0, -2); // 2 characters removed, matching the bug repro
        component['applyProfileDetail']({ name: shortened, code: 'DV-12-3-1', title: '' });
        const name = component['theForm'].get('Name');
        expect(name?.value).toBe(shortened);
        expect(component['descriptionMaxLength']()).toBe(shortened.length);
        name?.setValue(longName);
        expect(name?.hasError('maxlength')).toBeTrue();
      });

      it('should leave the ceiling at the loaded length when applyProfileDetail is given the name unchanged', () => {
        openWith('');
        component['applyProfileDetail']({ name: longName, code: 'DV-12-3-1', title: '' });
        expect(component['descriptionMaxLength']()).toBe(longName.length);
      });

      it('should include descriptionMaxLength in the stored pill entity', () => {
        openWith('');
        const stored = component['getDataToStore']();
        expect(stored.descriptionMaxLength).toBe(longName.length);
      });

      it('should keep a ratcheted-down limit after a pill round trip, not reset to the original loaded length', () => {
        openWith('');
        const shortened = longName.slice(0, -2);
        component['applyProfileDetail']({ name: shortened, code: 'DV-12-3-1', title: '' });
        const stored = component['getDataToStore']();
        expect(stored.descriptionMaxLength).toBe(shortened.length);

        // Simulate navigating away to another module and back — the pill restores from `stored`.
        component['assignDataFromStorage'](stored);
        expect(component['descriptionMaxLength']()).toBe(shortened.length);
        const name = component['theForm'].get('Name');
        expect(name?.value).toBe(shortened);
        name?.setValue(longName);
        expect(name?.hasError('maxlength')).toBeTrue();
      });
    });
  });


  // Duplicate name popup — on Confirm, not on Description tab-out (warn only, never block)
  // ---------------------------------------------------------------------------
  describe('duplicate name check on Confirm', () => {
    const DUP_TITLE = 'Duplicate name';
    const DUP_MESSAGE = 'A term already exists with this name.<br><br>Proceed?';
    type YesNo = (t: string, m: string, onYes: () => void, onNo?: () => void) => void;

    beforeEach(() => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'new-1' : null));
      component.ngOnInit();
      component['theForm'].get('Name')?.setValue('Taken Name');
      component['theForm'].get('Code')?.setValue('PROF-100');
    });

    it('should NOT check for a duplicate name on Description tab-out any more', () => {
      profileServiceMock.nameDuplicate.calls.reset();
      profileServiceMock.nameDuplicate.and.returnValue(of('PROF-099'));
      spyOn<any>(component, 'confirmYesNo');
      component['onDescriptionBlur']();
      expect(profileServiceMock.nameDuplicate).not.toHaveBeenCalled();
      expect(component['confirmYesNo']).not.toHaveBeenCalled();
    });

    it('should show the yes/no popup on Confirm when the name already exists, and not confirm yet', () => {
      profileServiceMock.nameDuplicate.and.returnValue(of('PROF-099'));
      spyOn<any>(component, 'confirmYesNo');
      component['confirmHeader']();
      expect(component['confirmYesNo']).toHaveBeenCalledWith(DUP_TITLE, DUP_MESSAGE, jasmine.any(Function), jasmine.any(Function));
      expect(component['headerConfirmed']()).toBeFalse();
    });

    it('should confirm the header when Yes is clicked, keeping the name', () => {
      profileServiceMock.nameDuplicate.and.returnValue(of('PROF-099'));
      spyOn<any>(component, 'confirmYesNo').and.callFake(((_t, _m, onYes) => onYes()) as YesNo);
      component['confirmHeader']();
      expect(component['headerConfirmed']()).toBeTrue();
      expect(component['theForm'].get('Name')?.value).toBe('Taken Name');
      expect(component['acceptedDuplicateName']).toBe('Taken Name');
    });

    it('should clear the Description and stay unconfirmed when No is clicked', () => {
      profileServiceMock.nameDuplicate.and.returnValue(of('PROF-099'));
      spyOn<any>(component, 'confirmYesNo').and.callFake(((_t, _m, _onYes, onNo) => onNo?.()) as YesNo);
      component['confirmHeader']();
      expect(component['headerConfirmed']()).toBeFalse();
      expect(component['theForm'].get('Name')?.value).toBe('');
    });

    // The real "No" button (and the X) closes the popup with no recorded answer.
    it('should treat closing the popup with no answer (No / X) as No', () => {
      profileServiceMock.nameDuplicate.and.returnValue(of('PROF-099'));
      spyOn<any>(component, 'showUserMessage').and.callFake(
        (_t: string, _m: string, _i: unknown, _b: unknown, cb: (v: string) => void) => cb('')
      );
      component['confirmHeader']();
      expect(component['headerConfirmed']()).toBeFalse();
      expect(component['theForm'].get('Name')?.value).toBe('');
    });

    it('should confirm straight away when the name is unique', () => {
      profileServiceMock.nameDuplicate.and.returnValue(of(''));
      spyOn<any>(component, 'confirmYesNo');
      component['confirmHeader']();
      expect(component['confirmYesNo']).not.toHaveBeenCalled();
      expect(component['headerConfirmed']()).toBeTrue();
    });

    it('should not ask again for a name the user already accepted', () => {
      component['acceptedDuplicateName'] = 'Taken Name';
      profileServiceMock.nameDuplicate.calls.reset();
      component['confirmHeader']();
      expect(profileServiceMock.nameDuplicate).not.toHaveBeenCalled();
      expect(component['headerConfirmed']()).toBeTrue();
    });

    it('should still confirm (warn-only) when the duplicate check fails', () => {
      profileServiceMock.nameDuplicate.and.returnValue(throwError(() => new Error('network')));
      component['confirmHeader']();
      expect(component['headerConfirmed']()).toBeTrue();
    });

    it('should still auto-assign the Code on Description tab-out', () => {
      component['theForm'].get('Code')?.setValue('');
      profileServiceMock.reserveCode.and.returnValue(of('PROF-321'));
      component['onDescriptionBlur']();
      expect(component['theForm'].get('Code')?.value).toBe('PROF-321');
    });

    it('should apply a picked Copy From only after Yes on the duplicate popup', () => {
      profileServiceMock.nameDuplicate.and.returnValue(of('PROF-099'));
      const confirmCopyFrom = spyOn<any>(component, 'confirmCopyFrom');
      let answerYes: (() => void) | undefined;
      spyOn<any>(component, 'confirmYesNo').and.callFake(((_t, _m, onYes) => (answerYes = onYes)) as YesNo);
      component['onCopyFromDraftChange']({ OID: 42, Name: 'Source profile', Code: 'SRC' });

      component['confirmHeader']();
      expect(confirmCopyFrom).not.toHaveBeenCalled(); // waiting on the popup

      answerYes?.();
      expect(confirmCopyFrom).toHaveBeenCalledWith(jasmine.objectContaining({ OID: 42 }));
      expect(component['headerConfirmed']()).toBeTrue();
    });

    it('should keep the Copy From pick (not apply it) when No is clicked', () => {
      profileServiceMock.nameDuplicate.and.returnValue(of('PROF-099'));
      const confirmCopyFrom = spyOn<any>(component, 'confirmCopyFrom');
      spyOn<any>(component, 'confirmYesNo').and.callFake(((_t, _m, _onYes, onNo) => onNo?.()) as YesNo);
      component['onCopyFromDraftChange']({ OID: 42, Name: 'Source profile', Code: 'SRC' });
      component['confirmHeader']();
      expect(confirmCopyFrom).not.toHaveBeenCalled();
      expect(component['copyFromDraft']()).toEqual(jasmine.objectContaining({ OID: 42 }));
    });

    it('should not run the duplicate check when Description has a special character', () => {
      component['theForm'].get('Name')?.setValue('Taken~Name');
      profileServiceMock.nameDuplicate.calls.reset();
      component['confirmHeader']();
      expect(profileServiceMock.nameDuplicate).not.toHaveBeenCalled();
      expect(component['headerFieldError']('Name')).toBe('Cannot contain ~');
    });

    it('should check the trimmed Description, once per Confirm', () => {
      component['theForm'].get('Name')?.setValue('  Taken Name  ');
      profileServiceMock.nameDuplicate.calls.reset();
      profileServiceMock.nameDuplicate.and.returnValue(of(''));
      component['confirmHeader']();
      expect(profileServiceMock.nameDuplicate).toHaveBeenCalledOnceWith('Taken Name', jasmine.any(Number));
    });

    it('should not run the duplicate check when Description is invalid (Required first)', () => {
      component['theForm'].get('Name')?.setValue('');
      profileServiceMock.nameDuplicate.calls.reset();
      component['confirmHeader']();
      expect(profileServiceMock.nameDuplicate).not.toHaveBeenCalled();
      expect(component['headerFieldError']('Name')).toBe('Required');
    });

    it('should route the popup No/Yes answers to the matching callbacks in confirmYesNo', () => {
      let answer = '';
      spyOn<any>(component, 'showUserMessage').and.callFake(
        (_t: string, _m: string, _i: unknown, _b: unknown, cb: (v: string) => void) => cb(answer)
      );
      const onYes = jasmine.createSpy('onYes');
      const onNo = jasmine.createSpy('onNo');
      answer = 'no';
      component['confirmYesNo']('T', 'M', onYes, onNo);
      expect(onNo).toHaveBeenCalledTimes(1);
      expect(onYes).not.toHaveBeenCalled();
      answer = 'yes';
      component['confirmYesNo']('T', 'M', onYes, onNo);
      expect(onYes).toHaveBeenCalledTimes(1);
      answer = '';
      component['confirmYesNo']('T', 'M', onYes, onNo);
      expect(onNo).toHaveBeenCalledTimes(2);
      expect(onYes).toHaveBeenCalledTimes(1);
      expect(() => component['confirmYesNo']('T', 'M', onYes)).not.toThrow();
    });

  });

  // ---------------------------------------------------------------------------
  // onCodeBlur / duplicateCodeValidator (AB#1783026 follow-up) — the inline (unconfirmed) header's own
  // Code field needs the same true inline duplicate check profile-detail-modal's own Code field got,
  // since it is editable (codeEditable()) the same way once a Description exists.
  // ---------------------------------------------------------------------------
  describe('onCodeBlur duplicate check', () => {
    beforeEach(() => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'new-1' : null));
      component.ngOnInit();
    });

    it('should do nothing when read-only', () => {
      component['readOnly'].set(true);
      component['theForm'].get('Code')?.setValue('PROF-99', { emitEvent: false });
      component['onCodeBlur']();
      expect(profileServiceMock.codeDuplicate).not.toHaveBeenCalled();
    });

    it('should do nothing when Code is empty', () => {
      component['theForm'].get('Code')?.setValue('', { emitEvent: false });
      component['onCodeBlur']();
      expect(profileServiceMock.codeDuplicate).not.toHaveBeenCalled();
    });

    it('should do nothing on a repeat blur of the same already-checked Code', () => {
      component['theForm'].get('Code')?.setValue('PROF-99', { emitEvent: false });
      component['onCodeBlur']();
      profileServiceMock.codeDuplicate.calls.reset();
      component['onCodeBlur']();
      expect(profileServiceMock.codeDuplicate).not.toHaveBeenCalled();
    });

    it('should call codeDuplicate with the trimmed Code and profileOID', () => {
      component['profileOID'] = 42;
      component['theForm'].get('Code')?.setValue('  PROF-99  ', { emitEvent: false });
      component['onCodeBlur']();
      expect(profileServiceMock.codeDuplicate).toHaveBeenCalledWith('PROF-99', 42);
    });

    it('should set the duplicateCode error on the Code control when a duplicate is found', () => {
      profileServiceMock.codeDuplicate.and.returnValue(of('Some Other Profile'));
      component['theForm'].get('Code')?.setValue('PROF-99', { emitEvent: false });
      component['onCodeBlur']();
      expect(component['codeDuplicateFound']()).toBeTrue();
      expect(component['theForm'].get('Code')?.hasError('duplicateCode')).toBeTrue();
      expect(component['codeInvalid']()).toBeTrue();
    });

    it('should not set the duplicateCode error when no duplicate is found', () => {
      profileServiceMock.codeDuplicate.and.returnValue(of(''));
      component['theForm'].get('Code')?.setValue('PROF-99', { emitEvent: false });
      component['onCodeBlur']();
      expect(component['codeDuplicateFound']()).toBeFalse();
      expect(component['theForm'].get('Code')?.hasError('duplicateCode')).toBeFalse();
    });

    it('should clear a previously-flagged duplicate as soon as the value is edited away from it', () => {
      profileServiceMock.codeDuplicate.and.returnValue(of('Some Other Profile'));
      component['theForm'].get('Code')?.setValue('PROF-99', { emitEvent: false });
      component['onCodeBlur']();
      expect(component['theForm'].get('Code')?.hasError('duplicateCode')).toBeTrue();

      component['theForm'].get('Code')?.setValue('PROF-100');
      expect(component['theForm'].get('Code')?.hasError('duplicateCode')).toBeFalse();
    });

    it('should favor the user (treat as not-a-duplicate) when the check errors', () => {
      profileServiceMock.codeDuplicate.and.returnValue(throwError(() => new Error('network')));
      component['theForm'].get('Code')?.setValue('PROF-99', { emitEvent: false });
      component['onCodeBlur']();
      expect(component['codeDuplicateFound']()).toBeFalse();
      expect(component['theForm'].get('Code')?.hasError('duplicateCode')).toBeFalse();
    });

    it('should block confirmHeader (via theForm.get("Code").invalid) while a duplicate Code is flagged', () => {
      profileServiceMock.codeDuplicate.and.returnValue(of('Some Other Profile'));
      component['theForm'].get('Name')?.setValue('A Profile');
      component['theForm'].get('Code')?.setValue('PROF-99', { emitEvent: false });
      component['onCodeBlur']();
      component['confirmHeader']();
      expect(component['headerConfirmed']()).toBeFalse();
    });

    // AB#1783026 follow-up: codeCheckInFlight() must be true synchronously, before the HTTP call
    // resolves — confirmHeader()'s own guard depends on this being set before any click can reach it,
    // not only once the response lands.
    it('should set codeCheckInFlight() synchronously, before the duplicate-check call resolves', () => {
      profileServiceMock.codeDuplicate.and.returnValue(NEVER);
      component['theForm'].get('Code')?.setValue('PROF-99', { emitEvent: false });
      component['onCodeBlur']();
      expect(component['codeCheckInFlight']()).toBeTrue();
    });

    // confirmHeader() checks codeCheckInFlight() itself — not only the Confirm button's [disabled]
    // binding — so a click reaching the handler before the async result lands still can't confirm the
    // header on stale (still-false) codeDuplicateFound data.
    it('should refuse confirmHeader while codeCheckInFlight() is true, even with a valid Name', () => {
      profileServiceMock.codeDuplicate.and.returnValue(NEVER);
      component['theForm'].get('Name')?.setValue('A Profile');
      component['theForm'].get('Code')?.setValue('PROF-99', { emitEvent: false });
      component['onCodeBlur']();
      component['confirmHeader']();
      expect(component['headerConfirmed']()).toBeFalse();
    });
  });

  // ---------------------------------------------------------------------------
  // codeEditable — Code is always editable except in read-only mode.
  // ---------------------------------------------------------------------------
  describe('codeEditable', () => {
    it('should be editable for a new record before any Description is entered', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'new-1' : null));
      component.ngOnInit();
      expect(component['codeEditable']()).toBeTrue();
    });

    it('should stay editable for a Duplicate launched from the route', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'dup-42-1' : null));
      component.ngOnInit();
      expect(component['codeEditable']()).toBeTrue();
    });

    it('should stay editable when an inline Copy From draft is picked', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'new-1' : null));
      component.ngOnInit();
      component['onCopyFromDraftChange']({ OID: 42, Name: 'Source', Code: 'SRC' });
      expect(component['codeEditable']()).toBeTrue();
    });

    it('should be locked while the form is read-only', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'new-1' : null));
      component.ngOnInit();
      component['theForm'].get('Name')?.setValue('My New Profile');
      component['readOnly'].set(true);
      expect(component['codeEditable']()).toBeFalse();
    });
  });

  // ---------------------------------------------------------------------------
  // Editing Code away from its auto-assigned reservation frees that reservation (`txtCode_Validated`).
  // ---------------------------------------------------------------------------
  describe('Code edited away from the reservation', () => {
    it('should cancel the stale reservation when the user types a different Code', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'new-1' : null));
      profileServiceMock.reserveCode.and.returnValue(of('PROF-100'));
      component.ngOnInit();
      // The Code is reserved on Description blur, not eagerly on load (D-20's deferred-reservation fix).
      component['theForm'].get('Name')?.setValue('My New Profile');
      component['onDescriptionBlur']();
      expect(component['theForm'].get('Code')?.value).toBe('PROF-100');
      component['theForm'].get('Code')?.setValue('PROF-999');
      expect(profileServiceMock.cancelReservedCode).toHaveBeenCalledWith('PROF-100');
      expect(component['reservedCode']).toBe('');
    });

    it('should not cancel anything when Code is set back to the same reserved value', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'new-1' : null));
      profileServiceMock.reserveCode.and.returnValue(of('PROF-100'));
      component.ngOnInit();
      component['theForm'].get('Name')?.setValue('My New Profile');
      component['onDescriptionBlur']();
      profileServiceMock.cancelReservedCode.calls.reset();
      component['theForm'].get('Code')?.setValue('PROF-100');
      expect(profileServiceMock.cancelReservedCode).not.toHaveBeenCalled();
    });

    // Full journey: auto-assign on blur → user edits → Confirm keeps user value, no second reserve call.
    it('should keep the user-edited Code through Confirm without requesting a second auto-assign', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'new-1' : null));
      profileServiceMock.reserveCode.and.returnValue(of('PROF-100'));
      component.ngOnInit();
      // Step 1: Name blur triggers auto-assign
      component['theForm'].get('Name')?.setValue('My New Profile');
      component['onDescriptionBlur']();
      expect(component['theForm'].get('Code')?.value).toBe('PROF-100');
      // Step 2: user appends to the auto-assigned code → reservation is cancelled
      component['theForm'].get('Code')?.setValue('PROF-100-CUSTOM');
      expect(component['reservedCode']).toBe('');
      profileServiceMock.reserveCode.calls.reset();
      // Step 3: Confirm must honour the user value, not overwrite it with a new reserve call
      component['confirmHeader']();
      expect(profileServiceMock.reserveCode).not.toHaveBeenCalled();
      expect(component['theForm'].get('Code')?.value).toBe('PROF-100-CUSTOM');
      expect(component['headerConfirmed']()).toBeTrue();
    });
  });

  // ---------------------------------------------------------------------------
  // applyProfileDetail — the "Indicator profile detail" modal's result, including the now-editable Code.
  // ---------------------------------------------------------------------------
  describe('applyProfileDetail', () => {
    beforeEach(() => {
      paramMapGet.and.returnValue(null);
      component.ngOnInit();
      component['theForm'].get('Code')?.setValue('PROF-001');
    });

    it('should apply an edited Code from the modal result and mark it dirty', () => {
      component['applyProfileDetail']({ name: 'A profile', code: 'PROF-777', title: '' });
      expect(component['theForm'].get('Code')?.value).toBe('PROF-777');
      expect(component['theForm'].get('Code')?.dirty).toBeTrue();
    });

    it('should leave Code untouched when the modal result repeats the current value', () => {
      component['theForm'].get('Code')?.markAsPristine();
      component['applyProfileDetail']({ name: 'A profile', code: 'PROF-001', title: '' });
      expect(component['theForm'].get('Code')?.dirty).toBeFalse();
    });

    it('should not apply anything while read-only', () => {
      component['readOnly'].set(true);
      component['applyProfileDetail']({ name: 'A profile', code: 'PROF-777', title: '' });
      expect(component['theForm'].get('Code')?.value).toBe('PROF-001');
    });

    // AB#1783026 follow-up: a Code the inline header flagged as a duplicate, then resolved via the
    // "Indicator profile detail" modal's own Apply (a different, valid Code), must not keep showing
    // "Code already exists" on the inline header — codeDuplicateFound() itself only updates on the
    // next blur, so the display must key off the control's current validity, not that raw signal.
    it('should clear codeHasDuplicateError() when the modal applies a different, non-duplicate Code', () => {
      profileServiceMock.codeDuplicate.and.returnValue(of('Some Other Profile'));
      component['theForm'].get('Code')?.setValue('PROF-99', { emitEvent: false });
      component['onCodeBlur']();
      expect(component['codeHasDuplicateError']()).toBeTrue();

      component['applyProfileDetail']({ name: 'A profile', code: 'PROF-UNIQUE', title: '' });
      expect(component['codeHasDuplicateError']()).toBeFalse();
      expect(component['theForm'].get('Code')?.hasError('duplicateCode')).toBeFalse();
    });
  });

  describe('openHelp', () => {
    it('should load the help topic', () => {
      component['openHelp']();
      expect(helpServiceMock.loadHelpDocument).toHaveBeenCalledWith(component.helpTopic);
    });
  });

  // ---------------------------------------------------------------------------
  // Indicators grid
  // ---------------------------------------------------------------------------
  describe('Indicators grid', () => {
    beforeEach(() => {
      paramMapGet.and.returnValue(null);
      component.ngOnInit();
    });

    it('should add an indicator row', () => {
      component['addIndicatorRow']();
      expect(component['indicators'].length).toBe(1);
    });

    it('should not add a row when read-only', () => {
      component['readOnly'].set(true);
      component['addIndicatorRow']();
      expect(component['indicators'].length).toBe(0);
    });

    it('should add a label row flagged __isLabel', () => {
      component['addLabelRow']();
      expect(component['indicators'].at(0).get('__isLabel')?.value).toBeTrue();
    });

    it('should remove an indicator row and rebuild the session crosstab node for a real indicator', () => {
      component['addIndicatorRow']();
      component['indicators'].at(0).get('Indicator')?.setValue({ OID: 5, Name: 'Falls', Code: 'F' });
      profileServiceMock.ctvModify.calls.reset();
      component['removeIndicatorRow'](0);
      expect(component['indicators'].length).toBe(0);
      expect(profileServiceMock.ctvModify).toHaveBeenCalledWith(5, 0);
    });

    it('should not remove a row when read-only', () => {
      component['addIndicatorRow']();
      component['readOnly'].set(true);
      component['removeIndicatorRow'](0);
      expect(component['indicators'].length).toBe(1);
    });
  });

  // ---------------------------------------------------------------------------
  // openAddIndicatorsPicker — legacy `grdIndicators.AllowMultipleSelectInLookup = True`: "Add indicator"
  // opens the dictionary picker in multi-select mode, not a blank row with an inline per-row lookup.
  // ---------------------------------------------------------------------------
  // Closing the lookup's Details popup must not close the whole lookup (Details sits right over its ×).
  describe('withNestedPopupCloseGuard', () => {
    const containers: HTMLElement[] = [];
    const addContainer = (): HTMLElement => {
      const el = document.createElement('modal-container');
      document.body.appendChild(el);
      containers.push(el);
      return el;
    };
    const closes = async (interceptor: () => Promise<void>): Promise<boolean> =>
      interceptor().then(
        () => true,
        () => false
      );

    afterEach(() => containers.splice(0).forEach((el) => el.remove()));

    it('should let the picker close when no nested popup is involved', async () => {
      addContainer(); // the picker itself
      const guard = component['withNestedPopupCloseGuard']({}, () => ({ selectedData: [] }));
      expect(await closes(guard.options.closeInterceptor!)).toBeTrue();
      guard.release();
    });

    it('should refuse to close while the Details popup is open on top of the picker', async () => {
      addContainer();
      addContainer(); // Details
      const guard = component['withNestedPopupCloseGuard']({}, () => ({ selectedData: [] }));
      expect(await closes(guard.options.closeInterceptor!)).toBeFalse();
      guard.release();
    });

    it('should refuse a late close right after Details closes, then allow it', async () => {
      let now = 1_000_000;
      spyOn(Date, 'now').and.callFake(() => now);
      addContainer();
      const details = addContainer();
      const guard = component['withNestedPopupCloseGuard']({}, () => ({ selectedData: [] }));
      details.remove();
      await Promise.resolve(); // let the MutationObserver deliver the removal
      now += 100;
      expect(await closes(guard.options.closeInterceptor!)).toBeFalse();
      now += 1000;
      expect(await closes(guard.options.closeInterceptor!)).toBeTrue();
      guard.release();
    });

    it('should always allow Done (something was picked), even right after Details closed', async () => {
      addContainer();
      addContainer();
      const guard = component['withNestedPopupCloseGuard']({}, () => ({ selectedData: [{ OID: 1 }] }));
      expect(await closes(guard.options.closeInterceptor!)).toBeTrue();
      guard.release();
    });

    it('should keep the original modal options', () => {
      const guard = component['withNestedPopupCloseGuard']({ class: 'x', animated: false }, () => undefined);
      expect(guard.options.class).toBe('x');
      expect(guard.options.animated).toBeFalse();
      guard.release();
    });
  });

  // The Indicators grid's per-row search opens the shared lookup itself (cm-dictionary); the editor covers it
  // through BsModalService's default options instead of changing the shared control.
  describe('guardDictionaryLookupsOnThisPage', () => {
    type Interceptor = (this: unknown) => Promise<void>;
    const serviceDefaults = (): { closeInterceptor?: Interceptor } | undefined =>
      (modalServiceMock as unknown as { modalDefaultOption?: { closeInterceptor?: Interceptor } }).modalDefaultOption;
    const containers: HTMLElement[] = [];
    const addContainer = (): HTMLElement => {
      const el = document.createElement('modal-container');
      document.body.appendChild(el);
      containers.push(el);
      return el;
    };
    const closes = (config: unknown): Promise<boolean> =>
      serviceDefaults()!.closeInterceptor!.call(config).then(
        () => true,
        () => false
      );
    const lookupConfig = { class: 'dictionary-lookup-modal', initialState: { dictionary: 'SmarTrackRules_136' } };
    const detailsConfig = { class: 'dictionary-lookup-modal', initialState: { indicatorName: 'X', oid: 1 } };

    beforeEach(() => {
      paramMapGet.and.returnValue(null);
      component.ngOnInit();
    });

    afterEach(() => containers.splice(0).forEach((el) => el.remove()));

    it('should install a close guard in the modal defaults while the editor is open', () => {
      expect(typeof serviceDefaults()?.closeInterceptor).toBe('function');
    });

    it('should keep a grid-search dictionary lookup open while Details is open over it', async () => {
      addContainer(); // the lookup
      addContainer(); // Details
      expect(await closes(lookupConfig)).toBeFalse();
    });

    it('should still close the Details popup itself, and non-lookup popups', async () => {
      addContainer();
      addContainer();
      expect(await closes(detailsConfig)).toBeTrue();
      expect(await closes({ initialState: { name: 'Profile detail' } })).toBeTrue();
    });

    it('should let the lookup close normally when no Details popup is involved', async () => {
      addContainer();
      expect(await closes(lookupConfig)).toBeTrue();
    });

    it('should restore the original modal defaults when the editor is destroyed', () => {
      component.ngOnDestroy();
      expect(serviceDefaults()?.closeInterceptor).toBeUndefined();
    });
  });

  describe('openAddIndicatorsPicker', () => {
    beforeEach(() => {
      paramMapGet.and.returnValue(null);
      component.ngOnInit();
    });

    it('should open the picker in multiple-selection mode against SmarTrackRules_136', () => {
      component['openAddIndicatorsPicker']();
      const options = modalServiceMock.show.calls.mostRecent().args[1] as { initialState: Record<string, unknown> };
      expect(options.initialState.dictionary).toBe('SmarTrackRules_136');
      expect(options.initialState.selectionMode).toBe('multiple');
    });

    // Opened like every other dictionary lookup (cm-dictionarymultr on the Indicator graph): not animated and no
    // own backdrop — an animated picker closed along with its non-animated Details popup.
    it('should open the picker non-animated with no own backdrop, like the Indicator graph lookup', () => {
      component['openAddIndicatorsPicker']();
      const options = modalServiceMock.show.calls.mostRecent().args[1] as { animated: boolean; backdrop: boolean };
      expect(options.animated).toBeFalse();
      expect(options.backdrop).toBeFalse();
    });

    it('should open the picker with the nested-popup close guard', () => {
      component['openAddIndicatorsPicker']();
      const options = modalServiceMock.show.calls.mostRecent().args[1] as { closeInterceptor?: unknown };
      expect(typeof options.closeInterceptor).toBe('function');
    });

    // Already-added real indicators are excluded from the picker's own results.
    it('should ignore already-added indicator OIDs, but not a label row (which has none)', () => {
      component['addIndicatorRow']();
      component['indicators'].at(0).get('Indicator')?.setValue({ OID: 5, Name: 'Falls', Code: 'F' });
      component['addLabelRow']();
      component['openAddIndicatorsPicker']();
      const options = modalServiceMock.show.calls.mostRecent().args[1] as { initialState: Record<string, unknown> };
      expect(options.initialState.ignoreList).toEqual([5]);
    });

    it('should push one row per picked term and mark the array dirty', () => {
      const picked = [
        { OID: 1, Name: 'Falls with Injury Count', Code: 'F1' },
        { OID: 2, Name: 'Pressure Injury Stage 2+ Count', Code: 'P2' },
      ];
      modalServiceMock.show.and.returnValue({ content: { selectedData: picked }, hide: jasmine.createSpy('hide') });
      component['openAddIndicatorsPicker']();
      modalServiceMock.onHide.next();
      expect(component['indicators'].length).toBe(2);
      expect(component['indicators'].at(0).get('Indicator')?.value).toEqual(picked[0]);
      expect(component['indicators'].at(1).get('Indicator')?.value).toEqual(picked[1]);
      expect(component['indicators'].dirty).toBeTrue();
    });

    // Details → close → pick → Done: the Details popup's own close fires the GLOBAL onHide first. The picker must
    // wait for ITS OWN close (ref.onHidden), or it reads an empty selection and the picked rows never appear.
    it('should add the picked indicators on Done even after a nested Details popup was opened and closed', () => {
      const ownHidden = new Subject<void>();
      const content: { selectedData: Array<{ OID: number; Name: string; Code: string }> } = { selectedData: [] };
      modalServiceMock.show.and.returnValue({ content, hide: jasmine.createSpy('hide'), onHidden: ownHidden });
      component['openAddIndicatorsPicker']();

      modalServiceMock.onHide.next(); // the Details popup closing
      expect(component['indicators'].length).toBe(0);

      content.selectedData = [{ OID: 7, Name: '002 Heart and/or lung transplant', Code: 'APR:1002V' }];
      ownHidden.next(); // the picker itself closing via Done
      expect(component['indicators'].length).toBe(1);
      expect(component['indicators'].at(0).get('Indicator')?.value).toEqual(content.selectedData[0]);
    });

    it('should handle the picker closing only once', () => {
      const ownHidden = new Subject<void>();
      const content = { selectedData: [{ OID: 7, Name: 'X', Code: 'X' }] };
      modalServiceMock.show.and.returnValue({ content, hide: jasmine.createSpy('hide'), onHidden: ownHidden });
      component['openAddIndicatorsPicker']();
      ownHidden.next();
      ownHidden.next();
      expect(component['indicators'].length).toBe(1);
    });

    // Bug fix: a row built here already carries its final term, so `buildIndicatorRow`'s own
    // `valueChanges`-driven CTVModify (which only fires on a LATER change) never runs on its own — the picker's
    // own onHide handler must call CTVModify once per picked term itself, or the session crosstab node (and so
    // the Crosstab Variables checklist) silently never grows when indicators are added this way.
    it('should call ctvModify for each picked term and refresh the available crosstab variables', () => {
      const picked = [
        { OID: 1, Name: 'Falls with Injury Count', Code: 'F1' },
        { OID: 2, Name: 'Pressure Injury Stage 2+ Count', Code: 'P2' },
      ];
      modalServiceMock.show.and.returnValue({ content: { selectedData: picked }, hide: jasmine.createSpy('hide') });
      profileServiceMock.listAvailableCrosstabVariables.calls.reset();
      component['openAddIndicatorsPicker']();
      modalServiceMock.onHide.next();
      expect(profileServiceMock.ctvModify).toHaveBeenCalledWith(0, 1);
      expect(profileServiceMock.ctvModify).toHaveBeenCalledWith(0, 2);
      expect(profileServiceMock.listAvailableCrosstabVariables).toHaveBeenCalled();
    });

    it('should not call ctvModify or refresh when the picker closes with no selection', () => {
      modalServiceMock.show.and.returnValue({ content: { selectedData: [] }, hide: jasmine.createSpy('hide') });
      profileServiceMock.ctvModify.calls.reset();
      profileServiceMock.listAvailableCrosstabVariables.calls.reset();
      component['openAddIndicatorsPicker']();
      modalServiceMock.onHide.next();
      expect(profileServiceMock.ctvModify).not.toHaveBeenCalled();
      expect(profileServiceMock.listAvailableCrosstabVariables).not.toHaveBeenCalled();
    });

    it('should add nothing when the picker closes with no selection', () => {
      modalServiceMock.show.and.returnValue({ content: { selectedData: [] }, hide: jasmine.createSpy('hide') });
      component['openAddIndicatorsPicker']();
      modalServiceMock.onHide.next();
      expect(component['indicators'].length).toBe(0);
    });

    it('should not open the picker when read-only', () => {
      component['readOnly'].set(true);
      modalServiceMock.show.calls.reset();
      component['openAddIndicatorsPicker']();
      expect(modalServiceMock.show).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // Crosstab Variables grid
  // ---------------------------------------------------------------------------
  describe('Crosstab Variables grid', () => {
    beforeEach(() => {
      paramMapGet.and.returnValue(null);
      component.ngOnInit();
    });

    it('should add a crosstab row', () => {
      component['addCrosstabRow']();
      expect(component['crosstabs'].length).toBe(1);
    });

    it('should not add a row when read-only', () => {
      component['readOnly'].set(true);
      component['addCrosstabRow']();
      expect(component['crosstabs'].length).toBe(0);
    });

    it('should remove a crosstab row', () => {
      component['addCrosstabRow']();
      component['removeCrosstabRow'](0);
      expect(component['crosstabs'].length).toBe(0);
    });

    it('should warn and not open the panel when no crosstab variable is picked', () => {
      component['addCrosstabRow']();
      component['openCrosstabPanel'](0);
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'Select a crosstab variable',
        'Pick a crosstab variable before its values.',
        'warning'
      );
      expect(component['openPanel']()).not.toBe('crosstab');
    });

    it('should open the crosstab panel once a variable is picked', () => {
      component['addCrosstabRow']();
      component['crosstabs'].at(0).get('CrosstabVariable')?.setValue({ OID: 9, Name: 'Risk:Location', Code: 'RL' });
      component['openCrosstabPanel'](0);
      expect(component['openPanel']()).toBe('crosstab');
      expect(component['crosstabTitle']()).toBe('Values for Location');
    });
  });

  // ---------------------------------------------------------------------------
  // Crosstab Variables checklist — the prototype's redesign: every variable valid for the profile's current
  // indicators is listed up front (checkbox + "Select values"), fetched via `listAvailableCrosstabVariables`,
  // rather than an "Add row" + per-row dictionary-lookup picker.
  // ---------------------------------------------------------------------------
  describe('Crosstab Variables checklist', () => {
    const term = { OID: 9, Name: 'Risk Management:Location', Code: 'RL' };

    beforeEach(() => {
      paramMapGet.and.returnValue(null);
      component.ngOnInit();
    });

    describe('crosstab variable types (button label before checking)', () => {
      it('should fetch each available variable type once and cache it', () => {
        profileServiceMock.ctvGet.calls.reset();
        profileServiceMock.ctvGet.and.callFake((oid: number) => of({ DictionaryNumber: oid === 9 ? 137 : 0 }));
        component['loadCrosstabVariableTypes']([term, { OID: 10, Name: 'Hourly Rate', Code: 'HR' }]);
        expect(component['crosstabVariableTypes']().get(9)).toBe(137);
        expect(component['crosstabVariableTypes']().get(10)).toBe(0);

        profileServiceMock.ctvGet.calls.reset();
        component['loadCrosstabVariableTypes']([term]);
        expect(profileServiceMock.ctvGet).not.toHaveBeenCalled();
      });

      it('should skip a variable whose type lookup fails, keeping the others', () => {
        profileServiceMock.ctvGet.and.callFake((oid: number) =>
          oid === 9 ? throwError(() => new Error('x')) : of({ DictionaryNumber: 5 })
        );
        component['loadCrosstabVariableTypes']([term, { OID: 10, Name: 'Other', Code: 'O' }]);
        expect(component['crosstabVariableTypes']().has(9)).toBeFalse();
        expect(component['crosstabVariableTypes']().get(10)).toBe(5);
      });

      it('should record the type fetched when a variable is checked', () => {
        profileServiceMock.ctvGet.and.returnValue(of({ DictionaryNumber: 137 }));
        component['onCrosstabVariableToggle'](term, true);
        expect(component['crosstabVariableTypes']().get(9)).toBe(137);
      });
    });

    describe('onCrosstabVariableToggle', () => {
      it('should push a row for the term and fetch its DictionaryNumber when checked', () => {
        profileServiceMock.ctvGet.and.returnValue(of({ DictionaryNumber: 137 }));
        component['onCrosstabVariableToggle'](term, true);
        expect(component['crosstabs'].length).toBe(1);
        expect(component['crosstabs'].at(0).get('CrosstabVariable')?.value).toEqual(term);
        expect(profileServiceMock.ctvGet).toHaveBeenCalledWith(9);
        expect(component['crosstabs'].at(0).get('DictionaryNumber')?.value).toBe(137);
        expect(component['crosstabs'].dirty).toBeTrue();
      });

      it('should not push a second row when the term is already included', () => {
        component['onCrosstabVariableToggle'](term, true);
        component['onCrosstabVariableToggle'](term, true);
        expect(component['crosstabs'].length).toBe(1);
      });

      it('should remove the matching row when unchecked', () => {
        component['onCrosstabVariableToggle'](term, true);
        component['onCrosstabVariableToggle'](term, false);
        expect(component['crosstabs'].length).toBe(0);
      });

      it('should do nothing when unchecking a term with no matching row', () => {
        component['onCrosstabVariableToggle'](term, false);
        expect(component['crosstabs'].length).toBe(0);
      });

      it('should do nothing while read-only', () => {
        component['readOnly'].set(true);
        component['onCrosstabVariableToggle'](term, true);
        expect(component['crosstabs'].length).toBe(0);
      });
    });

    describe('onSelectCrosstabValues', () => {
      it('should do nothing when the term has no matching row', () => {
        modalServiceMock.show.calls.reset();
        component['onSelectCrosstabValues'](term);
        expect(modalServiceMock.show).not.toHaveBeenCalled();
      });

      // DICT-type variable: `ctvValuesLookup` resolves a real Dictionary — open the value picker modal
      // directly (the prototype's one-click flow), bypassing the docked "Values for <x>" sub-panel.
      it('should open the dictionary value picker directly for a DICT-type variable', () => {
        profileServiceMock.ctvGet.and.returnValue(of({ DictionaryNumber: 137 }));
        component['onCrosstabVariableToggle'](term, true);
        profileServiceMock.ctvValuesLookup.and.returnValue(of({ Dictionary: 'IndicatorProfiles_137', LookupID: 'L9' }));
        modalServiceMock.show.and.returnValue({ content: {}, hide: jasmine.createSpy('hide') });
        component['onSelectCrosstabValues'](term);
        expect(profileServiceMock.ctvValuesLookup).toHaveBeenCalledWith(137, 9);
        expect(modalServiceMock.show).toHaveBeenCalledWith(DictlookupSelectValueComponent, jasmine.anything());
        expect(component['openPanel']()).not.toBe('crosstab');
      });

      // FTX (free-text) variable: no dictionary to look up — opens the dedicated free-text modal directly
      // (same one-click pattern as the DICT case), not the old docked "Values for <x>" sub-panel.
      it('should open the free-text modal directly for a free-text (FTX) variable', () => {
        profileServiceMock.ctvGet.and.returnValue(of({ DictionaryNumber: 0 }));
        component['onCrosstabVariableToggle'](term, true);
        profileServiceMock.ctvValuesLookup.and.returnValue(of({ Dictionary: undefined, LookupID: undefined }));
        modalServiceMock.show.calls.reset();
        component['onSelectCrosstabValues'](term);
        expect(component['openPanel']()).not.toBe('crosstab');
        expect(modalServiceMock.show).toHaveBeenCalledWith(CrosstabFreeTextModalComponent, jasmine.anything());
        expect(modalServiceMock.show).not.toHaveBeenCalledWith(DictlookupSelectValueComponent, jasmine.anything());
      });

      it('should toast an error when ctvValuesLookup fails', () => {
        component['onCrosstabVariableToggle'](term, true);
        profileServiceMock.ctvValuesLookup.and.returnValue(throwError(() => new Error('fail')));
        component['onSelectCrosstabValues'](term);
        expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
          'Values could not be loaded',
          'Try again, or contact support.',
          'error'
        );
      });

      // The modal's own result: merged straight onto the row's `DictionaryValues`, not routed back through the
      // docked panel's `crossTabsChange` — "Select values" shows the picker and applies the result in one step.
      it('should merge the modal\'s selectedData onto DictionaryValues when closed (not via the X button)', () => {
        component['onCrosstabVariableToggle'](term, true);
        profileServiceMock.ctvValuesLookup.and.returnValue(of({ Dictionary: 'IndicatorProfiles_137', LookupID: 'L9' }));
        const picked = [{ OID: 101, Name: 'East Wing', Code: 'EW' }];
        modalServiceMock.show.and.returnValue({
          content: { selectedData: picked, isClosedByXButton: false },
          hide: jasmine.createSpy('hide'),
        });
        component['onSelectCrosstabValues'](term);
        modalServiceMock.onHide.next();
        const values = (component['crosstabs'].at(0).get('DictionaryValues') as unknown as { getRawValue(): unknown }).getRawValue();
        expect(values).toEqual([{ DictionaryValue: picked[0] }]);
        expect(component['crosstabs'].dirty).toBeTrue();
      });

      it('should apply the picked values on Done even after a nested Details popup was opened and closed', () => {
        component['onCrosstabVariableToggle'](term, true);
        profileServiceMock.ctvValuesLookup.and.returnValue(of({ Dictionary: 'IndicatorProfiles_137', LookupID: 'L9' }));
        const ownHidden = new Subject<void>();
        const content: { selectedData: unknown[]; isClosedByXButton: boolean } = { selectedData: [], isClosedByXButton: false };
        modalServiceMock.show.and.returnValue({ content, hide: jasmine.createSpy('hide'), onHidden: ownHidden });
        component['onSelectCrosstabValues'](term);

        modalServiceMock.onHide.next(); // Details popup closing — must not consume the picker's result
        content.selectedData = [{ OID: 101, Name: 'East Wing', Code: 'EW' }];
        ownHidden.next();

        const values = (component['crosstabs'].at(0).get('DictionaryValues') as unknown as { getRawValue(): unknown }).getRawValue();
        expect(values).toEqual([{ DictionaryValue: { OID: 101, Name: 'East Wing', Code: 'EW' } }]);
      });

      it('should keep one value per OID when the picker hands back duplicates (string vs numeric OID)', () => {
        component['onCrosstabVariableToggle'](term, true);
        profileServiceMock.ctvValuesLookup.and.returnValue(of({ Dictionary: 'IndicatorProfiles_137', LookupID: 'L9' }));
        const picked = [
          { OID: '101', Name: 'East Wing', Code: 'EW' },
          { OID: 101, Name: 'East Wing', Code: 'EW' },
          { OID: 102, Name: 'West Wing', Code: 'WW' },
        ];
        modalServiceMock.show.and.returnValue({
          content: { selectedData: picked, isClosedByXButton: false },
          hide: jasmine.createSpy('hide'),
        });
        component['onSelectCrosstabValues'](term);
        modalServiceMock.onHide.next();
        const values = (component['crosstabs'].at(0).get('DictionaryValues') as unknown as {
          getRawValue(): Array<{ DictionaryValue: { OID: unknown } }>;
        }).getRawValue();
        expect(values.map((v) => Number(v.DictionaryValue.OID))).toEqual([101, 102]);
      });

      it('should replace the list with the picker result, so a deselected value is removed', () => {
        component['onCrosstabVariableToggle'](term, true);
        profileServiceMock.ctvValuesLookup.and.returnValue(of({ Dictionary: 'IndicatorProfiles_137', LookupID: 'L9' }));
        const valuesArray = component['crosstabs'].at(0).get('DictionaryValues') as unknown as {
          push(c: unknown): void;
          getRawValue(): Array<{ DictionaryValue: { OID: number } }>;
        };
        for (const oid of [101, 102, 103]) {
          valuesArray.push(component['fb'].group({ DictionaryValue: [{ OID: oid, Name: `V${oid}`, Code: '' }] }));
        }
        modalServiceMock.show.and.returnValue({
          content: { selectedData: [{ OID: 101, Name: 'V101', Code: '' }, { OID: 103, Name: 'V103', Code: '' }], isClosedByXButton: false },
          hide: jasmine.createSpy('hide'),
        });
        component['onSelectCrosstabValues'](term);
        modalServiceMock.onHide.next();
        expect(valuesArray.getRawValue().map((v) => v.DictionaryValue.OID)).toEqual([101, 103]);
      });

      it('should NOT merge anything when the modal was closed via its own X button', () => {
        component['onCrosstabVariableToggle'](term, true);
        profileServiceMock.ctvValuesLookup.and.returnValue(of({ Dictionary: 'IndicatorProfiles_137', LookupID: 'L9' }));
        const picked = [{ OID: 101, Name: 'East Wing', Code: 'EW' }];
        modalServiceMock.show.and.returnValue({
          content: { selectedData: picked, isClosedByXButton: true },
          hide: jasmine.createSpy('hide'),
        });
        component['onSelectCrosstabValues'](term);
        modalServiceMock.onHide.next();
        const values = (component['crosstabs'].at(0).get('DictionaryValues') as unknown as { getRawValue(): unknown }).getRawValue();
        expect(values).toEqual([]);
      });
    });

    describe('refreshAvailableCrosstabVariables (via rebuildCrosstabSession)', () => {
      it('should populate availableCrosstabVariables from listAvailableCrosstabVariables', () => {
        const terms = [term, { OID: 10, Name: 'Encounter:Unit', Code: 'EU' }];
        profileServiceMock.listAvailableCrosstabVariables.and.returnValue(of(terms));
        component['onCrosstabVariableToggle'](term, true);
        component['rebuildCrosstabSession']();
        expect(component['availableCrosstabVariables']()).toEqual(terms);
      });

      it('should drop an included row whose variable is no longer in the refreshed available set', () => {
        component['onCrosstabVariableToggle'](term, true);
        expect(component['crosstabs'].length).toBe(1);
        profileServiceMock.listAvailableCrosstabVariables.and.returnValue(of([]));
        component['rebuildCrosstabSession']();
        expect(component['crosstabs'].length).toBe(0);
      });

      it('should clear availableCrosstabVariables when the refresh call fails', () => {
        profileServiceMock.listAvailableCrosstabVariables.and.returnValue(throwError(() => new Error('fail')));
        component['rebuildCrosstabSession']();
        expect(component['availableCrosstabVariables']()).toEqual([]);
      });
    });
  });

  // ---------------------------------------------------------------------------
  // Profile Restrictions
  // ---------------------------------------------------------------------------
  describe('Profile Restrictions', () => {
    beforeEach(() => {
      paramMapGet.and.returnValue(null);
      component.ngOnInit();
    });

    it('should remove a restriction row', () => {
      component['restrictions'].push(
        component['buildRestrictionRow']({ IndicatorRestrictions: { OID: 1, Name: 'Risk Management', Code: 'RM' } })
      );
      component['removeRestrictionRow'](0);
      expect(component['restrictions'].length).toBe(0);
    });

    it('should not remove a row when read-only', () => {
      component['restrictions'].push(
        component['buildRestrictionRow']({ IndicatorRestrictions: { OID: 1, Name: 'Risk Management', Code: 'RM' } })
      );
      component['readOnly'].set(true);
      component['removeRestrictionRow'](0);
      expect(component['restrictions'].length).toBe(1);
    });

    // "Add" (Settings panel) opens the dictionary picker in multi-select mode, not a blank row with an
    // inline per-row lookup — same fix as "Add indicator"'s own `openAddIndicatorsPicker`.
    describe('openAddRestrictionsPicker', () => {
      it('should open the picker in multiple-selection mode against IndicatorRestriction_605', () => {
        component['openAddRestrictionsPicker']();
        const options = modalServiceMock.show.calls.mostRecent().args[1] as { initialState: Record<string, unknown> };
        expect(options.initialState.dictionary).toBe('IndicatorRestriction_605');
        expect(options.initialState.selectionMode).toBe('multiple');
      });

      it('should ignore already-added restriction OIDs', () => {
        component['restrictions'].push(
          component['buildRestrictionRow']({ IndicatorRestrictions: { OID: 7, Name: 'Risk Management', Code: 'RM' } })
        );
        component['openAddRestrictionsPicker']();
        const options = modalServiceMock.show.calls.mostRecent().args[1] as { initialState: Record<string, unknown> };
        expect(options.initialState.ignoreList).toEqual([7]);
      });

      it('should push one row per picked term and mark the array dirty', () => {
        const picked = [
          { OID: 1, Name: 'Risk Management', Code: 'RM' },
          { OID: 2, Name: 'Encounter', Code: 'ENC' },
        ];
        modalServiceMock.show.and.returnValue({ content: { selectedData: picked }, hide: jasmine.createSpy('hide') });
        component['openAddRestrictionsPicker']();
        modalServiceMock.onHide.next();
        expect(component['restrictions'].length).toBe(2);
        expect(component['restrictions'].at(0).get('IndicatorRestrictions')?.value).toEqual(picked[0]);
        expect(component['restrictions'].at(1).get('IndicatorRestrictions')?.value).toEqual(picked[1]);
        expect(component['restrictions'].dirty).toBeTrue();
      });

      it('should add nothing when the picker closes with no selection', () => {
        modalServiceMock.show.and.returnValue({ content: { selectedData: [] }, hide: jasmine.createSpy('hide') });
        component['openAddRestrictionsPicker']();
        modalServiceMock.onHide.next();
        expect(component['restrictions'].length).toBe(0);
      });

      it('should not open the picker when read-only', () => {
        component['readOnly'].set(true);
        modalServiceMock.show.calls.reset();
        component['openAddRestrictionsPicker']();
        expect(modalServiceMock.show).not.toHaveBeenCalled();
      });
    });
  });

  // ---------------------------------------------------------------------------
  // postIndicatorProfileAccessLog — bypasses the base class's shared, stateful `accessLogAdd()`/
  // `this.AccessLogID` tracking (which collapsed Access/Create/Modify into one shared row) by building a
  // fresh AccessLog and always forcing EntryLog=true/OID=0, matching
  // `change-encounter-facility-tab.component.ts`'s own `logModify()` technique.
  // ---------------------------------------------------------------------------
  describe('postIndicatorProfileAccessLog', () => {
    beforeEach(() => {
      paramMapGet.and.returnValue(null);
      component.ngOnInit();
      accessLogServiceMock.setAccessLogAction.calls.reset();
      accessLogServiceMock.addAuditLog.calls.reset();
      accessLogServiceMock.setAccessLogAction.and.callFake((action: AccessLogAction, oid: number, log: AccessLog) => ({
        ...log,
        Action: action,
      }));
    });

    it('should build a fresh AccessLog, never the shared this.accessLog, and pass OID=0', () => {
      component['postIndicatorProfileAccessLog'](AccessLogAction.Access, { profile: { Code: 'PROF-1' } } as never);
      const [action, oid, log] = accessLogServiceMock.setAccessLogAction.calls.mostRecent().args;
      expect(action).toBe(AccessLogAction.Access);
      expect(oid).toBe(0);
      expect(log).not.toBe(component['accessLog']);
    });

    it('should force EntryLog=true and OID=0 on the posted log regardless of action', () => {
      component['postIndicatorProfileAccessLog'](AccessLogAction.Modify, { profile: { Code: 'PROF-1' } } as never);
      const posted = accessLogServiceMock.addAuditLog.calls.mostRecent().args[0] as AccessLog;
      expect(posted.EntryLog).toBeTrue();
      expect(posted.OID).toBe(0);
    });

    it('should zero Patient/Encounter/Employee OIDs and set GenericID from the profile Code (DINP is non-patient)', () => {
      component['postIndicatorProfileAccessLog'](AccessLogAction.Create, { profile: { Code: 'PROF-99' } } as never);
      const posted = accessLogServiceMock.addAuditLog.calls.mostRecent().args[0] as AccessLog;
      expect(posted.GenericID).toBe('PROF-99');
      expect(posted.PatientOID).toBe(0);
      expect(posted.EncounterOID).toBe(0);
      expect(posted.EmployeeOID).toBe(0);
      expect(posted.NonPatientName).toBeNull();
    });

    it('should not post when the user is not logged in', () => {
      authServiceMock.isUserLoggedIn.and.returnValue(false);
      authServiceMock.loggedIn = false;
      component['postIndicatorProfileAccessLog'](AccessLogAction.Access, { profile: { Code: 'PROF-1' } } as never);
      expect(accessLogServiceMock.addAuditLog).not.toHaveBeenCalled();
      authServiceMock.loggedIn = true;
    });

    it('should not post when setAccessLogAction resolves a null Action', () => {
      accessLogServiceMock.setAccessLogAction.and.returnValue({ Action: null });
      component['postIndicatorProfileAccessLog'](AccessLogAction.Access, { profile: { Code: 'PROF-1' } } as never);
      expect(accessLogServiceMock.addAuditLog).not.toHaveBeenCalled();
    });

    // Integration — the three call sites that replaced the old shared accessLogAdd() calls.
    it('logAccessOnSave should post Create for a new record and Modify for an existing one', () => {
      component['isNewRecord'] = true;
      component['logAccessOnSave']({ profile: { Code: 'PROF-1' } } as never);
      expect(accessLogServiceMock.setAccessLogAction.calls.mostRecent().args[0]).toBe(AccessLogAction.Create);

      component['isNewRecord'] = false;
      component['logAccessOnSave']({ profile: { Code: 'PROF-1' } } as never);
      expect(accessLogServiceMock.setAccessLogAction.calls.mostRecent().args[0]).toBe(AccessLogAction.Modify);
    });

    it('ngOnInit should post Access on a fresh (non-restored) open of an existing profile', () => {
      accessLogServiceMock.setAccessLogAction.calls.reset();
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? '5' : null));
      (component['getOrInitializePill'] as jasmine.Spy).and.returnValue(false);
      component.ngOnInit();
      expect(accessLogServiceMock.setAccessLogAction).toHaveBeenCalledWith(AccessLogAction.Access, 0, jasmine.any(Object));
      paramMapGet.and.returnValue(null);
    });

    it('ngOnInit should NOT post Access when opening a new profile (AB#1778958 - its first save is the Create)', () => {
      accessLogServiceMock.setAccessLogAction.calls.reset();
      paramMapGet.and.returnValue(null);
      (component['getOrInitializePill'] as jasmine.Spy).and.returnValue(false);
      component.ngOnInit();
      expect(accessLogServiceMock.setAccessLogAction).not.toHaveBeenCalledWith(
        AccessLogAction.Access,
        jasmine.anything(),
        jasmine.anything()
      );
    });

    it('ngOnInit should NOT post Access when restored from a pill (fromStorage)', () => {
      (component['getOrInitializePill'] as jasmine.Spy).and.returnValue(true);
      (component.getStoredData as jasmine.Spy).and.returnValue(null as never);
      accessLogServiceMock.setAccessLogAction.calls.reset();
      component.ngOnInit();
      expect(accessLogServiceMock.setAccessLogAction).not.toHaveBeenCalledWith(
        AccessLogAction.Access,
        jasmine.any(Number),
        jasmine.any(Object)
      );
    });
  });

  // ---------------------------------------------------------------------------
  // Panels
  // ---------------------------------------------------------------------------
  describe('Panel toggling', () => {
    beforeEach(() => {
      paramMapGet.and.returnValue(null);
      component.ngOnInit();
    });

    // toggleSettings is a no-op until the header is confirmed (Settings is disabled pre-Confirm in the template).
    it('should open and close the Settings panel on toggle once the header is confirmed', () => {
      component['headerConfirmed'].set(true);
      component['toggleSettings']();
      expect(component['openPanel']()).toBe('settings');
      component['toggleSettings']();
      expect(component['openPanel']()).toBeNull();
    });

    it('should do nothing while the header is not yet confirmed', () => {
      component['headerConfirmed'].set(false);
      component['toggleSettings']();
      expect(component['openPanel']()).toBeNull();
    });

    it('should open Display properties for a row and close it on a second click of the same row', () => {
      component['addIndicatorRow']();
      component['openDisplayProperties'](0);
      expect(component['openPanel']()).toBe('properties');
      component['openDisplayProperties'](0);
      expect(component['openPanel']()).toBeNull();
    });

    // AB#1808354: switching to a DIFFERENT row must not abandon the currently open row's unresolved error.
    it('should not switch to a different row while the open Display properties panel has an unresolved error', () => {
      component['addIndicatorRow']();
      component['addIndicatorRow']();
      component['openDisplayProperties'](0);
      const openedRow = component['panelRow']();
      component['displayPropertiesPanel'] = { hasErrors: () => true } as never;

      component['openDisplayProperties'](1);

      expect(component['panelRow']()).toBe(openedRow);
      expect(component['openPanel']()).toBe('properties');
    });

    it('should switch to a different row once the open Display properties panel has no error', () => {
      component['addIndicatorRow']();
      component['addIndicatorRow']();
      component['openDisplayProperties'](0);
      component['displayPropertiesPanel'] = { hasErrors: () => false } as never;

      component['openDisplayProperties'](1);

      expect(component['panelRow']()).toBe(component['indicators'].at(1) as never);
      expect(component['openPanel']()).toBe('properties');
    });

    it('selectedIndicatorIndex/selectedCrosstabIndex should reflect only the matching open panel', () => {
      component['addIndicatorRow']();
      component['openDisplayProperties'](0);
      expect(component['selectedIndicatorIndex']()).toBe(0);
      expect(component['selectedCrosstabIndex']()).toBe(-1);
    });
  });

  // ---------------------------------------------------------------------------
  // closeCrosstabList — the Crosstab variables list panel's own X must not close over an unresolved error
  // (AB#1783045): the FormArray's own `duplicates` validator (variable picked twice) AND the child
  // CrosstabGridComponent's own local free-text error state (a case this form's validators can't see at all).
  // ---------------------------------------------------------------------------
  describe('indicator row required validation', () => {
    beforeEach(() => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'new-1' : null));
      component.ngOnInit();
    });

    it('should mark a cleared (null) indicator as required', () => {
      component['addIndicatorRow']();
      const control = component['indicators'].at(0).get('Indicator');
      control?.setValue({ OID: 1, Name: 'Falls', Code: 'F' });
      expect(control?.valid).toBeTrue();
      control?.setValue(null);
      expect(control?.hasError('required')).toBeTrue();
    });

    it('should still mark an empty term (OID 0) as required', () => {
      component['addIndicatorRow']();
      expect(component['indicators'].at(0).get('Indicator')?.hasError('required')).toBeTrue();
    });

    it('should cap a label row\'s text at 60 characters', () => {
      component['addLabelRow']();
      const control = component['indicators'].at(0).get('LabelText');
      control?.setValue('a'.repeat(60));
      expect(control?.hasError('maxlength')).toBeFalse();
      control?.setValue('a'.repeat(61));
      expect(control?.hasError('maxlength')).toBeTrue();
    });

    it('should never require an indicator on a label row', () => {
      component['addLabelRow']();
      const control = component['indicators'].at(0).get('Indicator');
      control?.setValue(null);
      expect(control?.hasError('required')).toBeFalse();
    });
  });

  describe('syncLabelText', () => {
    beforeEach(() => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'new-1' : null));
      component.ngOnInit();
    });

    it("should clear the grid row's label (marked dirty, so the grid shows Required) when the panel clears it", () => {
      component['addLabelRow']();
      const label = component['indicators'].at(0).get('LabelText');
      label?.setValue('erereerer');
      component['openDisplayProperties'](0);
      component['syncLabelText']('');
      expect(label?.value).toBe('');
      expect(label?.dirty).toBeTrue();
      expect(label?.hasError('required')).toBeTrue();
    });

    it('should copy typed panel text into the grid row', () => {
      component['addLabelRow']();
      component['openDisplayProperties'](0);
      component['syncLabelText']('New heading');
      expect(component['indicators'].at(0).get('LabelText')?.value).toBe('New heading');
    });

    it('should ignore indicator rows, read-only mode, and no open row', () => {
      component['syncLabelText']('x');
      component['addIndicatorRow']();
      component['openDisplayProperties'](0);
      component['syncLabelText']('x');
      expect(component['indicators'].at(0).get('LabelText')?.value).toBe('');

      component['addLabelRow']();
      component['openDisplayProperties'](1);
      component['readOnly'].set(true);
      component['syncLabelText']('x');
      expect(component['indicators'].at(1).get('LabelText')?.value).toBe('');
    });
  });

  describe('onIndicatorsReordered', () => {
    it('should recompute the indicators array and mark it dirty after a drag-reorder', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'new-1' : null));
      component.ngOnInit();
      component['addIndicatorRow']();
      component['addLabelRow']();
      component['indicators'].markAsPristine();
      const recompute = spyOn(component['indicators'], 'updateValueAndValidity').and.callThrough();
      component['onIndicatorsReordered']();
      expect(recompute).toHaveBeenCalled();
      expect(component['indicators'].dirty).toBeTrue();
    });
  });

  describe('closeCrosstabList', () => {
    beforeEach(() => {
      component['openPanel'].set('crosstab-list');
    });

    it('should close when crosstabs is valid and the grid reports no pending errors', () => {
      component['crosstabGrid'] = { hasPendingErrors: () => false } as never;
      component['closeCrosstabList']();
      expect(component['openPanel']()).toBeNull();
    });

    it('should close when the grid was never rendered (undefined) and crosstabs is valid', () => {
      component['crosstabGrid'] = undefined;
      component['closeCrosstabList']();
      expect(component['openPanel']()).toBeNull();
    });

    it('should stay open when crosstabs has a duplicates error', () => {
      component['crosstabs'].setErrors({ duplicates: true });
      component['crosstabGrid'] = { hasPendingErrors: () => false } as never;
      component['closeCrosstabList']();
      expect(component['openPanel']()).toBe('crosstab-list');
    });

    it('should stay open when the grid reports a pending free-text error', () => {
      component['crosstabGrid'] = { hasPendingErrors: () => true } as never;
      component['closeCrosstabList']();
      expect(component['openPanel']()).toBe('crosstab-list');
    });
  });

  // ---------------------------------------------------------------------------
  // applyFormat — Display properties' live-apply: writes straight onto the row and does NOT close the panel
  // (the panel has no Apply button; it only closes via its own header X).
  // ---------------------------------------------------------------------------
  describe('applyFormat', () => {
    beforeEach(() => {
      paramMapGet.and.returnValue(null);
      component.ngOnInit();
      component['addIndicatorRow']();
      component['openDisplayProperties'](0);
    });

    it('should write color/font members onto the row and keep the panel open', () => {
      component['applyFormat']({
        labelText: '',
        color: '#aabbcc',
        colorChanged: true,
        bold: true,
        size: 14,
        fontChanged: true,
      });
      const row = component['indicators'].at(0);
      expect(row.get('Color')?.value).toBe('&haabbcc');
      expect(row.get('FontStyle')?.value).toContain('Bold');
      expect(row.get('FontSize')?.value).toBe('14');
      expect(row.dirty).toBeTrue();
      expect(component['theForm'].dirty).toBeTrue();
      expect(component['openPanel']()).toBe('properties');
    });

    it('should leave Color/font members untouched when neither changed', () => {
      component['applyFormat']({
        labelText: '',
        color: '#000000',
        colorChanged: false,
        bold: false,
        size: 8.25,
        fontChanged: false,
      });
      const row = component['indicators'].at(0);
      expect(row.get('Color')?.value).toBe('');
      expect(row.get('FontStyle')?.value).toBe('');
    });

    // Opening Display properties on an untouched Open/Edit replays the row's own values — no draft icon.
    it('should not mark the row or the profile dirty for a no-op change (panel just opened)', () => {
      component['indicators'].markAsPristine();
      component['theForm'].markAsPristine();
      component['applyFormat']({ labelText: '', color: '#000000', colorChanged: false, bold: false, size: 8.25, fontChanged: false });
      expect(component['indicators'].at(0).dirty).toBeFalse();
      expect(component['theForm'].dirty).toBeFalse();
    });

    it("should not mark a label row dirty when the panel replays the label's own text", () => {
      component['addLabelRow']();
      component['indicators'].at(1).get('LabelText')?.setValue('Section A');
      component['openDisplayProperties'](1);
      component['theForm'].markAsPristine();
      component['applyFormat']({ labelText: 'Section A', color: '#000000', colorChanged: false, bold: false, size: 8.25, fontChanged: false });
      expect(component['theForm'].dirty).toBeFalse();
    });

    it('should mark dirty when only the label text actually changes', () => {
      component['addLabelRow']();
      component['openDisplayProperties'](1);
      component['theForm'].markAsPristine();
      component['applyFormat']({ labelText: 'New text', color: '#000000', colorChanged: false, bold: false, size: 8.25, fontChanged: false });
      expect(component['indicators'].at(1).get('LabelText')?.value).toBe('New text');
      expect(component['theForm'].dirty).toBeTrue();
    });

    it('should do nothing while read-only', () => {
      component['readOnly'].set(true);
      component['applyFormat']({ labelText: '', color: '#aabbcc', colorChanged: true, bold: false, size: 8.25, fontChanged: false });
      const row = component['indicators'].at(0);
      expect(row.get('Color')?.value).toBe('');
    });
  });

  // ---------------------------------------------------------------------------
  // saveForm — validation gate order
  // ---------------------------------------------------------------------------
  describe('saveForm', () => {
    beforeEach(() => {
      paramMapGet.and.returnValue(null);
      component.ngOnInit();
      component['theForm'].get('Name')?.setValue('A profile');
      component['theForm'].get('Code')?.setValue('PROF-100');
      // These tests exercise the post-Confirm save rules; the unconfirmed-header gate has its own tests below.
      component['headerConfirmed'].set(true);
    });

    describe('unconfirmed header (Create / Duplicate)', () => {
      for (const route of ['new-1', 'dup-42-1']) {
        for (const saveAndClose of [false, true]) {
          it(`should warn and not save when Description/Code are filled but not confirmed (${route}, ${saveAndClose ? 'Save & close' : 'Save'})`, () => {
            paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? route : null));
            component.ngOnInit();
            component['theForm'].get('Name')?.setValue('A profile');
            component['theForm'].get('Code')?.setValue('PROF-100');
            expect(component['headerConfirmed']()).toBeFalse();
            toastServiceMock.genericToast.calls.reset();

            component.saveForm(saveAndClose);

            expect(toastServiceMock.genericToast).toHaveBeenCalledOnceWith(
              'Cannot Save Form',
              'Confirm the Description and Code for this indicator profile',
              'warning'
            );
            expect(profileServiceMock.set).not.toHaveBeenCalled();
            expect(component['indicatorArrayError']()).toBe('');
          });
        }
      }

      it('should show the Required error toast (not the confirm warning) when Description/Code are empty', () => {
        paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'new-1' : null));
        component.ngOnInit();
        component['theForm'].get('Name')?.setValue('');
        component['theForm'].get('Code')?.setValue('');
        toastServiceMock.genericToast.calls.reset();
        component.saveForm();
        expect(toastServiceMock.genericToast).toHaveBeenCalledOnceWith('Cannot Save Form', 'One or more problems found', 'error');
      });

      it('should not warn once the header is confirmed', () => {
        paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'new-1' : null));
        component.ngOnInit();
        component['theForm'].get('Name')?.setValue('A profile');
        component['theForm'].get('Code')?.setValue('PROF-100');
        component['headerConfirmed'].set(true);
        toastServiceMock.genericToast.calls.reset();
        component.saveForm();
        expect(toastServiceMock.genericToast).not.toHaveBeenCalledWith(
          'Cannot Save Form',
          'Confirm the Description and Code for this indicator profile',
          'warning'
        );
      });
    });

    it('should refuse to save when read-only', () => {
      component['readOnly'].set(true);
      component.saveForm();
      expect(profileServiceMock.deletedIndicators).not.toHaveBeenCalled();
    });

    // AB#1808354: Save / Save & close must not persist, or close the Display properties panel, while it has
    // an unresolved inline error — the same gate AB#1783045 gives the panel's own header X and the row-click
    // toggle (openDisplayProperties, tested under 'Panel toggling').
    describe('Display properties panel gate (AB#1808354)', () => {
      beforeEach(() => {
        component['addIndicatorRow']();
        component['indicators'].at(0).get('Indicator')?.setValue({ OID: 1, Name: 'Falls', Code: 'F' });
        component['openDisplayProperties'](0);
      });

      it('should block Save and keep the panel open while it has an unresolved inline error', () => {
        component['displayPropertiesPanel'] = { hasErrors: () => true } as never;
        toastServiceMock.genericToast.calls.reset();

        component.saveForm();

        expect(component['openPanel']()).toBe('properties');
        expect(component['submittedInvalid']).toBeTrue();
        expect(toastServiceMock.genericToast).toHaveBeenCalledOnceWith('Cannot Save Form', 'One or more problems found', 'error');
        expect(profileServiceMock.set).not.toHaveBeenCalled();
      });

      it('should block Save & close too while the panel has an unresolved error', () => {
        component['displayPropertiesPanel'] = { hasErrors: () => true } as never;

        component.saveForm(true);

        expect(component['openPanel']()).toBe('properties');
        expect(profileServiceMock.set).not.toHaveBeenCalled();
      });

      it('should close the panel and continue saving once it has no error', () => {
        component['displayPropertiesPanel'] = { hasErrors: () => false } as never;

        component.saveForm(true);

        expect(component['openPanel']()).toBeNull();
        expect(profileServiceMock.set).toHaveBeenCalled();
      });

      it('should continue saving when the panel is open but its ViewChild is not yet resolved', () => {
        component['displayPropertiesPanel'] = undefined;

        component.saveForm(true);

        expect(component['openPanel']()).toBeNull();
        expect(profileServiceMock.set).toHaveBeenCalled();
      });
    });

    it('should block the save with no rows at all, showing only the inline message and no toast', () => {
      toastServiceMock.genericToast.calls.reset();
      component.saveForm();
      expect(component['indicatorArrayError']()).toBe('noIndicators');
      expect(toastServiceMock.genericToast).not.toHaveBeenCalled();
      expect(modalServiceMock.show).not.toHaveBeenCalled();
    });

    // Comments over the maxlength must block save with a descriptive toast.
    it('should block the save and toast when Comments exceeds the maximum length', () => {
      component['addIndicatorRow']();
      component['indicators'].at(0).get('Indicator')?.setValue({ OID: 1, Name: 'Falls', Code: 'F' });
      component['theForm'].get('Comments')?.setValue('x'.repeat(241));
      component.saveForm();
      expect(profileServiceMock.set).not.toHaveBeenCalled();
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'Cannot Save Form',
        'Comments exceeds the maximum allowed length.',
        'error'
      );
    });

    // No auto-popup of Profile detail — processInvalidSave's own toast is the only surfaced feedback; the
    // compact header shows its own inline "Required" line (template-level, not exercised here).
    it('should block the save with the error toast when Name is invalid, without reopening Profile detail', () => {
      component['addIndicatorRow']();
      component['indicators'].at(0).get('Indicator')?.setValue({ OID: 1, Name: 'Falls', Code: 'F' });
      component['theForm'].get('Name')?.setValue('');
      toastServiceMock.genericToast.calls.reset();
      component.saveForm();
      expect(toastServiceMock.genericToast).toHaveBeenCalledOnceWith('Cannot Save Form', 'One or more problems found', 'error');
      expect(profileServiceMock.set).not.toHaveBeenCalled();
      expect(modalServiceMock.show).not.toHaveBeenCalled();
    });

    // Description and Code empty + nothing in the grid: Save / Save & close must toast, like Confirm does.
    for (const saveAndClose of [false, true]) {
      it(`should toast and show Required when Description and Code are empty (${saveAndClose ? 'Save & close' : 'Save'})`, () => {
        component['theForm'].get('Name')?.setValue('');
        component['theForm'].get('Code')?.setValue('');
        toastServiceMock.genericToast.calls.reset();
        component.saveForm(saveAndClose);
        expect(toastServiceMock.genericToast).toHaveBeenCalledOnceWith('Cannot Save Form', 'One or more problems found', 'error');
        expect(component['submittedInvalid']).toBeTrue();
        expect(component['theForm'].get('Name')?.touched).toBeTrue();
        expect(component['theForm'].get('Code')?.touched).toBeTrue();
        expect(component['headerFieldError']('Name')).toBe('Required');
        expect(component['headerFieldError']('Code')).toBe('Required');
        expect(profileServiceMock.set).not.toHaveBeenCalled();
      });
    }

    it('should toast when only the Code is empty', () => {
      component['theForm'].get('Code')?.setValue('');
      toastServiceMock.genericToast.calls.reset();
      component.saveForm();
      expect(toastServiceMock.genericToast).toHaveBeenCalledOnceWith('Cannot Save Form', 'One or more problems found', 'error');
    });

    it('should toast when Profile title has a special character', () => {
      component['theForm'].get('ProfileTitle')?.setValue('a~b');
      toastServiceMock.genericToast.calls.reset();
      component.saveForm();
      expect(toastServiceMock.genericToast).toHaveBeenCalledOnceWith('Cannot Save Form', 'One or more problems found', 'error');
    });

    it('should block the save when only label rows exist (no real indicator)', () => {
      component['addLabelRow']();
      // The label needs real text to pass the earlier "at least one row has content" gate (rowHasContent) —
      // an empty label row would be caught by that gate first, reporting 'noIndicators' instead.
      component['indicators'].at(0).get('LabelText')?.setValue('Section heading');
      toastServiceMock.genericToast.calls.reset();
      component.saveForm();
      expect(component['indicatorArrayError']()).toBe('labelsOnly');
      expect(toastServiceMock.genericToast).toHaveBeenCalledOnceWith('Cannot Save Form', 'One or more problems found', 'error');
    });

    it('should clear the "no indicators" message once an indicator is added', () => {
      component.saveForm();
      expect(component['indicatorArrayError']()).toBe('noIndicators');
      component['indicators'].push(component['buildIndicatorRow']({ Indicator: { OID: 1, Name: 'Falls', Code: 'F' } }));
      expect(component['indicatorArrayError']()).toBe('');
    });

    it('should clear the "labels only" message once an indicator is added', () => {
      component['addLabelRow']();
      component['indicators'].at(0).get('LabelText')?.setValue('Section heading');
      component.saveForm();
      expect(component['indicatorArrayError']()).toBe('labelsOnly');
      component['indicators'].push(component['buildIndicatorRow']({ Indicator: { OID: 1, Name: 'Falls', Code: 'F' } }));
      expect(component['indicatorArrayError']()).toBe('');
    });

    it('should keep the message while only labels or empty rows are added', () => {
      component.saveForm();
      component['addLabelRow']();
      expect(component['indicatorArrayError']()).toBe('noIndicators');
    });

    it('should toast along with the inline error when an empty indicator is the only row', () => {
      component['addIndicatorRow']();
      toastServiceMock.genericToast.calls.reset();
      component.saveForm();
      expect(component['indicatorArrayError']()).toBe('noIndicators');
      expect(toastServiceMock.genericToast).toHaveBeenCalledOnceWith('Cannot Save Form', 'One or more problems found', 'error');
    });

    it('should toast along with the inline error when an empty label is the only row', () => {
      component['addLabelRow']();
      toastServiceMock.genericToast.calls.reset();
      component.saveForm();
      expect(component['indicatorArrayError']()).toBe('noIndicators');
      expect(toastServiceMock.genericToast).toHaveBeenCalledOnceWith('Cannot Save Form', 'One or more problems found', 'error');
    });

    it('should warn about an empty crosstab row before proceeding', () => {
      component['addIndicatorRow']();
      component['indicators'].at(0).get('Indicator')?.setValue({ OID: 1, Name: 'Falls', Code: 'F' });
      component['addCrosstabRow'](); // left empty (no CrosstabVariable picked)
      component.saveForm();
      expect(modalServiceMock.show).toHaveBeenCalled();
      expect(profileServiceMock.deletedIndicators).not.toHaveBeenCalled();
    });

    it('should run the referential check and persist when everything is valid', () => {
      component['addIndicatorRow']();
      component['indicators'].at(0).get('Indicator')?.setValue({ OID: 1, Name: 'Falls', Code: 'F' });
      component.saveForm(true);
      expect(profileServiceMock.deletedIndicators).toHaveBeenCalled();
      expect(profileServiceMock.set).toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // checkDeletedIndicators / persist / afterSave
  // ---------------------------------------------------------------------------
  describe('persist / afterSave', () => {
    beforeEach(() => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'new-1' : null));
      component.ngOnInit();
      component['theForm'].get('Name')?.setValue('A profile');
      component['theForm'].get('Code')?.setValue('PROF-100');
      component['addIndicatorRow']();
      component['indicators'].at(0).get('Indicator')?.setValue({ OID: 1, Name: 'Falls', Code: 'F' });
      // Save tests run post-Confirm; the unconfirmed-header gate is covered under saveForm.
      component['headerConfirmed'].set(true);
    });

    it('should rewrite the URL and mark the form pristine after a successful save', () => {
      profileServiceMock.set.and.returnValue(of(555));
      component.saveForm(false);
      expect(component['profileOID']).toBe(555);
      expect(component['isNewRecord']).toBeFalse();
      expect(locationMock.go).toHaveBeenCalled();
      expect(component['theForm'].pristine).toBeTrue();
    });

    it('should release the reserved code implicitly (clear it) after a successful save', () => {
      profileServiceMock.set.and.returnValue(of(555));
      component.saveForm(false);
      expect(component['reservedCode']).toBe('');
    });

    it('should zero the lock id on Save & close', () => {
      profileServiceMock.set.and.returnValue(of(555));
      component.saveForm(true);
      expect(component['lockId']).toBe(0);
    });

    it('should toast an error when the server refuses the save (returns 0)', () => {
      profileServiceMock.set.and.returnValue(of(0));
      component.saveForm(false);
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'Changes could not be saved',
        'The server refused the save. Your changes are still on the form — try again.',
        'error'
      );
    });

    it('should toast an error when the save call fails', () => {
      profileServiceMock.set.and.returnValue(throwError(() => new Error('fail')));
      component.saveForm(false);
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'Changes could not be saved',
        'Your changes are still on the form — try again.',
        'error'
      );
    });

    it('should surface deleted-indicator conflicts instead of saving', () => {
      profileServiceMock.deletedIndicators.and.returnValue(of([1]));
      component.saveForm(false);
      expect(profileServiceMock.set).not.toHaveBeenCalled();
      expect(modalServiceMock.show).toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // buildPayload (via saveForm's persist path)
  // ---------------------------------------------------------------------------
  describe('buildPayload', () => {
    beforeEach(() => {
      paramMapGet.and.returnValue(null);
      component.ngOnInit();
      component['theForm'].get('Name')?.setValue('  My Profile  ');
      component['theForm'].get('Code')?.setValue('PROF-100');
      component['headerConfirmed'].set(true);
    });

    it('should trim Name and only include crosstab/restriction rows with a real term', () => {
      component['addIndicatorRow']();
      component['indicators'].at(0).get('Indicator')?.setValue({ OID: 1, Name: 'Falls', Code: 'F' });
      component['addCrosstabRow'](); // left empty — must be dropped from the payload
      component['restrictions'].push(
        component['buildRestrictionRow']({ IndicatorRestrictions: { OID: 0, Name: '', Code: '' } })
      ); // left empty — must be dropped from the payload
      // An empty crosstab row gates the save behind the cascade-delete confirm (saveForm's own warning) —
      // drive it to "Yes" so the save actually reaches persist().
      modalServiceMock.show.and.returnValue({ content: { value: 'yes' }, hide: jasmine.createSpy('hide') });
      component.saveForm(false);
      modalServiceMock.onHide.next();
      const payload = profileServiceMock.set.calls.mostRecent().args[0];
      expect(payload.Name).toBe('My Profile');
      expect(payload.CrosstabVariables).toEqual([]);
      expect(payload.IndicatorRestrictions).toEqual([]);
    });

    it('should write a label row\'s text as both LabelText and the Indicator column', () => {
      component['addIndicatorRow']();
      component['indicators'].at(0).get('Indicator')?.setValue({ OID: 1, Name: 'Falls', Code: 'F' });
      component['addLabelRow']();
      component['indicators'].at(1).get('LabelText')?.setValue('Section Heading');
      component.saveForm(false);
      const payload = profileServiceMock.set.calls.mostRecent().args[0];
      const labelRow = payload.Indicator[1];
      expect(labelRow.LabelText).toBe('Section Heading');
      expect(labelRow.Indicator.Name).toBe('Section Heading');
    });
  });

  // ---------------------------------------------------------------------------
  // deleteProfile / runDelete
  // ---------------------------------------------------------------------------
  describe('deleteProfile', () => {
    beforeEach(() => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? '10' : null));
      profileServiceMock.get.and.returnValue(of({ OID: 10, LockID: 1, LockMessage: '', Name: 'X' }));
      component.ngOnInit();
    });

    it('should do nothing when showDeleteButton is false', () => {
      component['readOnly'].set(true);
      component['deleteProfile']();
      expect(modalServiceMock.show).not.toHaveBeenCalledWith(
        jasmine.anything(),
        jasmine.objectContaining({ initialState: jasmine.objectContaining({ title: 'Delete Indicator Profile' }) })
      );
    });

    it('should delete and navigate away on confirm', () => {
      modalServiceMock.show.and.returnValue({ content: { value: 'ok' }, hide: jasmine.createSpy('hide') });
      component['deleteProfile']();
      modalServiceMock.onHide.next();
      expect(profileServiceMock.delete).toHaveBeenCalledWith(10);
      expect(profileServiceMock.notifyProfileChanged).toHaveBeenCalledWith(10);
      expect(routerMock.navigate).toHaveBeenCalledWith(['/reporting/indicator-profile-definition/DINP']);
    });

    it('should not delete when the user cancels', () => {
      modalServiceMock.show.and.returnValue({ content: { value: 'cancel' }, hide: jasmine.createSpy('hide') });
      component['deleteProfile']();
      modalServiceMock.onHide.next();
      expect(profileServiceMock.delete).not.toHaveBeenCalled();
    });

    it('should toast an error when the delete call fails', () => {
      modalServiceMock.show.and.returnValue({ content: { value: 'ok' }, hide: jasmine.createSpy('hide') });
      profileServiceMock.delete.and.returnValue(throwError(() => new Error('fail')));
      component['deleteProfile']();
      modalServiceMock.onHide.next();
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'The profile could not be deleted',
        'Try again, or contact support.',
        'error'
      );
    });
  });

  // ---------------------------------------------------------------------------
  // Pill state round trip (getDataToStore / assignDataFromStorage)
  // ---------------------------------------------------------------------------
  describe('getDataToStore / assignDataFromStorage', () => {
    describe('inline row errors', () => {
      beforeEach(() => {
        paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'new-1' : null));
        component.ngOnInit();
        component['loaded'] = true;
      });

      it('should store the indexes of rows showing an error without a save attempt', () => {
        component['addIndicatorRow']();
        component['indicators'].at(0).get('Indicator')?.setValue({ OID: 1, Name: 'Falls', Code: 'F' });
        component['addLabelRow']();
        const label = component['indicators'].at(1).get('LabelText');
        label?.setValue('x');
        label?.setValue('');
        label?.markAsDirty();
        expect(component['getDataToStore']().errorRowIndexes).toEqual([1]);
      });

      it('should not store untouched new rows (their errors are not on screen yet)', () => {
        component['addLabelRow']();
        expect(component['getDataToStore']().errorRowIndexes).toEqual([]);
      });

      it('should re-show a cleared row error after a pill round trip', () => {
        component['addIndicatorRow']();
        component['indicators'].at(0).get('Indicator')?.setValue({ OID: 1, Name: 'Falls', Code: 'F' });
        component['addLabelRow']();
        component['indicators'].at(1).get('LabelText')?.markAsDirty();
        const stored = component['getDataToStore']();

        component['assignDataFromStorage'](stored);

        const restoredLabel = component['indicators'].at(1).get('LabelText');
        expect(restoredLabel?.hasError('required')).toBeTrue();
        expect(restoredLabel?.dirty).toBeTrue();
        expect(restoredLabel?.touched).toBeTrue();
        expect(component['indicators'].at(0).get('Indicator')?.dirty).toBeFalse();
      });

      it('should ignore out-of-range or malformed stored row indexes', () => {
        component['addLabelRow']();
        const stored = { ...component['getDataToStore'](), errorRowIndexes: [5, -1, 'x'] as never };
        expect(() => component['assignDataFromStorage'](stored)).not.toThrow();
        expect(component['indicators'].at(0).get('LabelText')?.dirty).toBeFalse();
      });

      it('should round-trip crosstabExpandedOIDs through a pill restore', () => {
        component['crosstabExpandedOIDs'] = [137, 42];
        const stored = component['getDataToStore']();
        expect(stored.crosstabExpandedOIDs).toEqual([137, 42]);

        component['crosstabExpandedOIDs'] = [];
        component['assignDataFromStorage'](stored);
        expect(component['crosstabExpandedOIDs']).toEqual([137, 42]);
      });

      it('should default crosstabExpandedOIDs to an empty array when stored data omits or malforms it', () => {
        const stored = { ...component['getDataToStore'](), crosstabExpandedOIDs: undefined } as never;
        component['assignDataFromStorage'](stored);
        expect(component['crosstabExpandedOIDs']).toEqual([]);
      });

      it('should store the open Display-properties draft and hand it back when the panel reopens', () => {
        component['addIndicatorRow']();
        component['indicators'].at(0).get('Indicator')?.setValue({ OID: 1, Name: 'Falls', Code: 'F' });
        component['openDisplayProperties'](0);
        const draft = { labelText: '', color: '#zz', fontSize: '99', bold: false };
        component['propertiesDraft'] = draft;
        const stored = component['getDataToStore']();
        expect(stored.propertiesDraft).toEqual(draft);

        component['closePanel']();
        component['assignDataFromStorage'](stored);
        component['restorePendingPanel']();
        expect(component['openPanel']()).toBe('properties');
        expect(component['propertiesDraftInput']()).toEqual(draft);
      });

      it('should drop a malformed stored draft', () => {
        component['addIndicatorRow']();
        component['openDisplayProperties'](0);
        const stored = { ...component['getDataToStore'](), propertiesDraft: { fontSize: 99 } as never };
        component['assignDataFromStorage'](stored);
        component['restorePendingPanel']();
        expect(component['propertiesDraftInput']()).toBeNull();
      });

      it('should clear the draft when another row is opened or the panel closes', () => {
        component['addIndicatorRow']();
        component['addLabelRow']();
        component['openDisplayProperties'](0);
        component['propertiesDraft'] = { labelText: '', color: '#zz', fontSize: '', bold: false };
        component['openDisplayProperties'](1);
        expect(component['propertiesDraft']).toBeNull();
        component['propertiesDraft'] = { labelText: '', color: '#zz', fontSize: '', bold: false };
        component['closePanel']();
        expect(component['propertiesDraft']).toBeNull();
      });

      it('should keep the draft captured in the destroy-time snapshot', () => {
        component['addIndicatorRow']();
        component['openDisplayProperties'](0);
        const draft = { labelText: '', color: '#zz', fontSize: '99', bold: false };
        component['propertiesDraft'] = draft;
        component['panelSnapshot'] = { panel: 'properties', index: 0, draft };
        component['propertiesDraft'] = null;
        expect(component['getDataToStore']().propertiesDraft).toEqual(draft);
      });

      it('should store and re-check a duplicate Code on restore', () => {
        component['codeDuplicateFound'].set(true);
        component['theForm'].get('Code')?.setValue('DUP1');
        const stored = component['getDataToStore']();
        expect(stored.codeDuplicate).toBeTrue();

        profileServiceMock.codeDuplicate.calls.reset();
        profileServiceMock.codeDuplicate.and.returnValue(of('Existing profile'));
        component['assignDataFromStorage'](stored);
        expect(profileServiceMock.codeDuplicate).toHaveBeenCalled();
        expect(component['theForm'].get('Code')?.hasError('duplicateCode')).toBeTrue();
      });
    });

    describe('Copy From draft', () => {
      beforeEach(() => {
        paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'new-1' : null));
        component.ngOnInit();
        component['loaded'] = true;
      });

      const pick = (term: { OID: number | string; Name: string; Code: string }): void => {
        // What the lookup does on a pick: writes its form control and emits (changed).
        component['theForm'].get('CopyFrom')?.setValue(term);
        component['onCopyFromDraftChange'](term as never);
      };

      it('should keep the picked (unconfirmed) Copy From term in the pill formValue and restore it', () => {
        const term = { OID: 42, Name: 'Source profile', Code: 'SRC' };
        pick(term);
        const stored = component['getDataToStore']();
        expect((stored.formValue as unknown as { CopyFrom: unknown }).CopyFrom).toEqual(term);

        component['theForm'].get('CopyFrom')?.setValue(null);
        component['onCopyFromDraftChange'](null);
        component['assignDataFromStorage'](stored);

        expect(component['theForm'].get('CopyFrom')?.value).toEqual(term);
        expect(component['copyFromDraft']()).toEqual(term);
      });

      it('should restore a term whose OID arrived as a numeric string', () => {
        pick({ OID: '42', Name: 'Source profile', Code: 'SRC' });
        const stored = component['getDataToStore']();
        component['theForm'].get('CopyFrom')?.setValue(null);
        component['onCopyFromDraftChange'](null);
        component['assignDataFromStorage'](stored);
        expect(component['copyFromDraft']()).toEqual({ OID: 42, Name: 'Source profile', Code: 'SRC' });
      });

      it('should clear the Copy From field once Confirm applies the pick', () => {
        component['theForm'].get('Name')?.setValue('A profile');
        component['theForm'].get('Code')?.setValue('PROF-100');
        pick({ OID: 42, Name: 'Source profile', Code: 'SRC' });
        component['confirmHeader']();
        expect(component['copyFromDraft']()).toBeNull();
        // cm-dictionary turns null into an empty term (OID 0) and writes it back — both mean "no pick".
        expect(Number(component['theForm'].get('CopyFrom')?.value?.OID ?? 0)).toBe(0);
      });

      it('should not restore the pick when the stored header was already confirmed', () => {
        pick({ OID: 42, Name: 'Source profile', Code: 'SRC' });
        const stored = { ...component['getDataToStore'](), headerConfirmed: true };
        component['theForm'].get('CopyFrom')?.setValue(null);
        component['onCopyFromDraftChange'](null);
        component['assignDataFromStorage'](stored);
        expect(component['copyFromDraft']()).toBeNull();
        // cm-dictionary turns null into an empty term (OID 0) and writes it back — both mean "no pick".
        expect(Number(component['theForm'].get('CopyFrom')?.value?.OID ?? 0)).toBe(0);
      });

      it('should never send CopyFrom to the server in the save payload', () => {
        component['theForm'].get('Name')?.setValue('A profile');
        component['theForm'].get('Code')?.setValue('PROF-100');
        pick({ OID: 42, Name: 'Source profile', Code: 'SRC' });
        const payload = component['buildPayload']() as unknown as Record<string, unknown>;
        expect('CopyFrom' in payload).toBeFalse();
      });

      it('should have no validators, so a pick (or none) never makes the form invalid', () => {
        const control = component['theForm'].get('CopyFrom');
        control?.setValue(null);
        expect(control?.valid).toBeTrue();
        control?.setValue({ OID: 42, Name: 'Source profile', Code: 'SRC' });
        expect(control?.valid).toBeTrue();
      });

      it('should disable the Copy From field along with the rest of the form when read-only', () => {
        component['setReadOnly'](true);
        expect(component['theForm'].get('CopyFrom')?.disabled).toBeTrue();
      });

      it('should ignore a malformed stored Copy From term', () => {
        for (const bad of [{ OID: 0, Name: 'x' }, { OID: 'x', Name: 'y' }, { OID: 5 }, 'junk']) {
          const stored = component['getDataToStore']();
          (stored.formValue as unknown as { CopyFrom: unknown }).CopyFrom = bad;
          component['onCopyFromDraftChange'](null);
          component['assignDataFromStorage'](stored);
          expect(component['copyFromDraft']()).toBeNull();
        }
      });
    });

    it('should round-trip headerConfirmed through storage', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'new-1' : null));
      component.ngOnInit();
      expect(component['getDataToStore']().headerConfirmed).toBe(false);
    });

    it('should restore headerConfirmed from a stored value', () => {
      paramMapGet.and.returnValue(null);
      component.ngOnInit();
      component['assignDataFromStorage']({
        headerConfirmed: false,
        loaded: false,
      } as never);
      expect(component['headerConfirmed']()).toBeFalse();
    });

    it('should store the indicator array error', () => {
      paramMapGet.and.returnValue(null);
      component.ngOnInit();
      component['indicatorArrayError'].set('noIndicators');
      expect(component['getDataToStore']().indicatorArrayError).toBe('noIndicators');
    });

    it('should restore a stored indicator array error', () => {
      paramMapGet.and.returnValue(null);
      component.ngOnInit();
      component['assignDataFromStorage']({ indicatorArrayError: 'labelsOnly', loaded: false } as never);
      expect(component['indicatorArrayError']()).toBe('labelsOnly');
    });

    it('should ignore an unknown stored indicator array error', () => {
      paramMapGet.and.returnValue(null);
      component.ngOnInit();
      component['assignDataFromStorage']({ indicatorArrayError: 'bogus', loaded: false } as never);
      expect(component['indicatorArrayError']()).toBe('');
    });

    it('should do nothing when assignDataFromStorage is given no stored data', () => {
      component['assignDataFromStorage'](null as never);
      // Must not throw and must leave defaults alone.
      expect(component['loaded']).toBeFalse();
    });
  });

  // ---------------------------------------------------------------------------
  // cleanupPage — every exit path releases the lock and any reserved code
  // ---------------------------------------------------------------------------
  describe('cleanupPage', () => {
    it('should release the lock and any reserved code', () => {
      paramMapGet.and.callFake((key: string) => (key === 'ProfileOID' ? 'new-1' : null));
      component.ngOnInit();
      component['reservedCode'] = 'PROF-100';
      component['lockId'] = 5;
      component.cleanupPage();
      expect(profileServiceMock.releaseLock).toHaveBeenCalledWith(5);
      expect(profileServiceMock.cancelReservedCode).toHaveBeenCalledWith('PROF-100');
    });
  });
});
