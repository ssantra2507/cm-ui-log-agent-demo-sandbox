import { Location } from '@angular/common';
import { ChangeDetectorRef, NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { ComponentFixture, fakeAsync, flush, TestBed, tick } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { DocumentViewerService } from 'projects/cm-midas-api/api/documentViewer.service';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api/api/core.service';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { BehaviorSubject, EMPTY, of, Subject, throwError } from 'rxjs';

import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  DictionaryService,
  EncounterService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { DocumentService } from 'src/cm-services/core/document.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SystemSecurityService } from 'src/cm-services/system-security/system-security.service';

import { AccessLogAction } from 'projects/cm-midas-api';

import { SystemSecurityComponent } from './system-security.component';
import { SYSTEM_SECURITY_TABS, SystemSecurityTabId } from './models/system-security-tab';
import { SECURITY_DEFINITION_CONTROLS } from './tabs/security-definition/security-definition.validators';
import { SECURE_COMMENTS_CONTROL } from './tabs/secure-comments/secure-comments.component';
import { CONFIDENTIALITY_STATEMENT_CONTROL } from './tabs/confidentiality-statement/confidentiality-statement.component';

/**
 * Logic-level tests for the System Security shell. The template is never rendered
 * (`fixture.detectChanges()` is deliberately not called and NO_ERRORS_SCHEMA is used) because the
 * behaviour under test — per-tab lazy loading, per-tab read-only, the dirty-driven save fan-out and the
 * lock release — is all in the class, and rendering Alloy's <sympl-tabs> in ChromeHeadless adds nothing
 * but flake.
 */
describe('SystemSecurityComponent', () => {
  let component: SystemSecurityComponent;
  let fixture: ComponentFixture<SystemSecurityComponent>;
  let systemSecurity: jasmine.SpyObj<SystemSecurityService>;
  let authenticationService: jasmine.SpyObj<AuthenticationService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let openItemsService: jasmine.SpyObj<OpenitemsService>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let coreService: jasmine.SpyObj<CoreService>;
  let patientService: jasmine.SpyObj<PatientService>;
  let accessLogService: jasmine.SpyObj<AccessLogService>;
  let onHide: Subject<void>;
  let functionCode = 'SD';

  const securityDefn = {
    MinNumberChars: '6',
    MaxNumberChars: '10',
    DaysUntilPasswordCanChange: '0',
    DaysUntilPasswordExpires: '-1',
    NumberPasswordsInHistory: '5',
    NumberGraceLogins: '3',
    NumberPasswordAttempts: '3',
    RequireComplexPasswords: true,
    DisplayDateLastSuccessfulLogin: false,
  };

  const secureCommentTree = {
    Code: '',
    Name: 'All Comments',
    Product: 'CM',
    Secured: false,
    LockID: 55,
    ChildComments: [{ Code: 'RISKEVENT.ABSTRACT', Name: 'Abstract', Product: 'CM', Secured: true }],
  };

  const confidentialityStatement = {
    LockID: 77,
    Facilities: [{ Facility: { OID: 0, Code: '', Name: 'SERVER' }, ConfidentialityStatement: 'Existing text' }],
  };

  /**
   * Drives the Alloy tab event shape the component listens for, addressing the tab by **id**.
   *
   * `onTabSelect` resolves the tab by its *visible label* and silently returns when no accessible tab
   * matches, so a hard-coded label string here degrades into a no-op the moment a label is reworded —
   * every downstream assertion then fails as "the GET was never called" with nothing pointing at the
   * cause. Reading the label off the descriptor makes a rename a compile-checked move, and the throw
   * below turns a missing descriptor into an immediate, self-describing failure.
   */
  const selectTab = (tabId: SystemSecurityTabId) => {
    const index = SYSTEM_SECURITY_TABS.findIndex((candidate) => candidate.id === tabId);
    if (index < 0) {
      throw new Error(`No tab descriptor for id "${tabId}" in SYSTEM_SECURITY_TABS.`);
    }
    component.onTabSelect({ detail: { name: SYSTEM_SECURITY_TABS[index].label, index } });
  };

  /** Resolves the currently open message modal with the given button value. */
  const resolveModal = (value: string) => {
    // `hide` is part of the fake because the base's ngOnDestroy calls `messageRef?.hide()`; a bare
    // `{ content }` object makes every modal-opening spec fail in TestBed cleanup rather than in the
    // assertion.
    component.messageRef = { content: { value }, hide: () => undefined } as unknown as BsModalRef;
    onHide.next();
  };

  beforeEach(() => {
    // `AccessLogRowsService` (providedIn: 'root', not mocked here) persists its open-row ledger to
    // real browser `sessionStorage` (`AccessLogOpenRows`) and reloads it in its constructor
    // (`restoreOpenRows`) — storage Karma never clears between specs or even between test files in the
    // same run. Without this, a row any earlier test opened (via `ngOnInit`/`persist`) and never
    // explicitly closed (most of the specs below only assert on `addAuditLog` calls and never reach
    // `cleanupPage`) is restored into THIS test's freshly-injected service instance and gets closed
    // alongside its own rows the next time something here calls `closeScope` — inflating the exit
    // count with every prior test's leftovers instead of just this test's own.
    sessionStorage.removeItem('AccessLogOpenRows');
    onHide = new Subject<void>();

    patientService = jasmine.createSpyObj('PatientService', ['clearPatient', 'getPatDemo'], { expanded: false });

    systemSecurity = jasmine.createSpyObj('SystemSecurityService', [
      'getSecurityDefinition',
      'saveSecurityDefinition',
      'getSecureComments',
      'saveSecureComments',
      'getConfidentialityStatement',
      'saveConfidentialityStatement',
      'releaseLock',
    ]);
    systemSecurity.getSecurityDefinition.and.returnValue(of({ ...securityDefn }));
    // SecurityDefnSet / ConfidentialityStatementSet: 1 is success, any other value (including 0) is
    // a failure — the opposite of the more common "0 is success" convention used elsewhere.
    systemSecurity.saveSecurityDefinition.and.returnValue(of(1));
    systemSecurity.getSecureComments.and.returnValue(of(JSON.parse(JSON.stringify(secureCommentTree))));
    systemSecurity.saveSecureComments.and.returnValue(of(true));
    systemSecurity.getConfidentialityStatement.and.returnValue(
      of(JSON.parse(JSON.stringify(confidentialityStatement)))
    );
    systemSecurity.saveConfidentialityStatement.and.returnValue(of(1));
    systemSecurity.releaseLock.and.returnValue(of(true));

    authenticationService = jasmine.createSpyObj(
      'AuthenticationService',
      [
        'isUserLoggedIn',
        'getUser',
        'hasFunctionOrWorklistFunctionSecurity',
        'getSubLevelSecurityLevelForFunction',
        'isSiteSSO',
      ],
      { loggedIn: true, loggingOut: false, cmFunctions: { getEditFromView: () => '' } }
    );
    authenticationService.isUserLoggedIn.and.returnValue(true);
    authenticationService.getUser.and.returnValue({ AuthFunctions: [], Preferences: {} } as any);
    authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
    authenticationService.getSubLevelSecurityLevelForFunction.and.returnValue(0);
    // AB#1780622: Security Definition is visible by default in these specs (SSO off); the SSO-specific
    // hide behavior gets its own describe block below.
    authenticationService.isSiteSSO.and.returnValue(false);

    coreService = jasmine.createSpyObj('CoreService', ['getSecureComment'], {
      countOfDocument: signal(false),
      listOfDocument: signal(null),
    });
    coreService.getSecureComment.and.returnValue(of({ Secured: true } as any));

    openItemsService = jasmine.createSpyObj(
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
        'setItemDescriptionType',
        'setItemKey',
        'cameFromWorklist',
        // Both reached by `getReturnRoute` on the close path (`leavePage` -> `router.navigate`); with
        // either one missing the close specs die inside the base rather than at their assertion.
        'getTraversalIndex',
        'getPreviousAvailablePill',
      ],
      { pillCloseEvent: new Subject(), pillTabSwitch: new Subject(), notifyPillEvent: new Subject(), accessArray: [], loadAction: null }
    );
    openItemsService.getItemList.and.returnValue([]);
    openItemsService.registerItem.and.returnValue(0);
    openItemsService.getItemIndexByProp.and.returnValue(-1);
    // Exercised by `getReturnRoute()` on a fully successful Save & close (`OpenComponent`,
    // opencomponent.ts:127-144) — a -1 traversal index falls through to `GetLastAccessedRoute()`,
    // which needs `getPreviousAvailablePill` stubbed too.
    openItemsService.getTraversalIndex.and.returnValue(-1);
    openItemsService.getPreviousAvailablePill.and.returnValue(-1);
    openItemsService.getItem.and.returnValue({ componentKey: 'SystemSecurity' } as any);
    openItemsService.getItemProp.and.returnValue(null);
    openItemsService.cameFromWorklist.and.returnValue(false);
    // No traversal pill and no previous pill, so `getReturnRoute` falls through to the home route the
    // pill-less launch (mega menu / Favorite) actually returns to.
    openItemsService.getTraversalIndex.and.returnValue(-1);
    openItemsService.getPreviousAvailablePill.and.returnValue(-1);

    modalService = jasmine.createSpyObj('BsModalService', ['show', 'getModalsCount', 'hide'], {
      onHide,
      onHidden: new Subject(),
    });
    modalService.getModalsCount.and.returnValue(0);
    modalService.show.and.returnValue({ content: {}, hide: () => undefined } as unknown as BsModalRef);

    toastService = jasmine.createSpyObj('ToastNotificationService', ['successToast', 'ErrorToast', 'genericToast']);

    accessLogService = jasmine.createSpyObj('AccessLogService', ['setAccessLogAction', 'addAuditLog']);
    accessLogService.setAccessLogAction.and.returnValue({ Action: null } as any);
    accessLogService.addAuditLog.and.returnValue(of(1));

    const spinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide', 'getSpinner']);
    spinner.getSpinner.and.returnValue(EMPTY);

    const rulesService = jasmine.createSpyObj('RulesService', [
      'setValidationDisplayStatus',
      'setclikedsaveformStatus',
      // Called by the base's `cancelForm` on both the Discard and the Cancel branch of the
      // Unsaved-Changes modal; omitting it makes every close-with-changes spec die in the base
      // rather than at its assertion.
      'setclickedcancelformStatus',
      'getInterQualValue',
    ]);
    rulesService.getInterQualValue.and.returnValue(new Subject());

    TestBed.configureTestingModule({
      imports: [ReactiveFormsModule, SystemSecurityComponent],
      providers: [
        { provide: AuthenticationService, useValue: authenticationService },
        {
          provide: PatientService,
          useValue: patientService,
        },
        {
          provide: Router,
          useValue: jasmine.createSpyObj(
            'Router',
            ['navigate', 'currentNavigation', 'parseUrl', 'serializeUrl'],
            {
              events: new Subject(),
              routeReuseStrategy: { shouldReuseRoute: () => true },
              url: '/system-security/SD',
            }
          ),
        },
        { provide: Location, useValue: jasmine.createSpyObj('Location', ['replaceState']) },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: { get: (key: string) => (key === 'FunctionCode' ? functionCode : null) } },
          },
        },
        { provide: ToastrService, useValue: jasmine.createSpyObj('ToastrService', ['success', 'error']) },
        { provide: BsModalService, useValue: modalService },
        { provide: OpenitemsService, useValue: openItemsService },
        CMValidators,
        { provide: LockingService, useValue: jasmine.createSpyObj('LockingService', ['removeLock']) },
        { provide: CoreService, useValue: coreService },
        { provide: AccessLogService, useValue: accessLogService },
        {
          provide: FieldRulesService,
          useValue: jasmine.createSpyObj('FieldRulesService', ['getFieldRules'], {
            showRules$: new BehaviorSubject(false),
            userFieldLoaded$: new BehaviorSubject(false),
          }),
        },
        { provide: LoaderService, useValue: { isLoading: new BehaviorSubject(false) } },
        { provide: RulesService, useValue: rulesService },
        { provide: NgxSpinnerService, useValue: spinner },
        { provide: HelpService, useValue: jasmine.createSpyObj('HelpService', ['loadHelpDocument']) },
        { provide: ToastNotificationService, useValue: toastService },
        { provide: SystemSecurityService, useValue: systemSecurity },
        { provide: DictionaryService, useValue: jasmine.createSpyObj('DictionaryService', ['getDictionary']) },
        { provide: EncounterService, useValue: jasmine.createSpyObj('EncounterService', ['getEncounter']) },
        {
          provide: DocumentViewerService,
          useValue: jasmine.createSpyObj('DocumentViewerService', ['addDocumentToDocList']),
        },
        {
          provide: ApiCoreService,
          useValue: (() => {
            const apiCoreService = jasmine.createSpyObj('ApiCoreService', ['addAccessLog', 'getSiteParameter']);
            apiCoreService.getSiteParameter.and.returnValue(of(''));
            return apiCoreService;
          })(),
        },
        {
          provide: DocumentService,
          useValue: (() => {
            const documentService = jasmine.createSpyObj('DocumentService', ['documentCount', 'documentGenerateList']);
            documentService.documentCount.and.returnValue(of(0));
            documentService.documentGenerateList.and.returnValue(of({ Items: [] } as any));
            return documentService;
          })(),
        },
        {
          provide: SidebarCommentsService,
          useValue: (() => {
            const sidebar = jasmine.createSpyObj('SidebarCommentsService', [
              'getDocumentSidebarStatus',
              'getCommentSidebarStatus',
              'getCommentDetails',
              'setCommentSidebarStatus',
              'setDocumentSidebarStatus',
              'setCommentDetails',
              'setDocumentDetails',
            ]);
            sidebar.getDocumentSidebarStatus.and.returnValue(of(false));
            sidebar.getCommentSidebarStatus.and.returnValue(of(false));
            sidebar.getCommentDetails.and.returnValue(of(null));
            return sidebar;
          })(),
        },
        {
          provide: UIControlComponentService,
          useValue: jasmine.createSpyObj('UIControlComponentService', [
            'clearUIControlList',
            'addUIControl',
            'getUIControlList',
          ]),
        },
        { provide: BsModalRef, useValue: { hide: jasmine.createSpy('hide') } },
        {
          provide: ChangeDetectorRef,
          useValue: { detectChanges: jasmine.createSpy(), markForCheck: jasmine.createSpy() },
        },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    });

    // The template is replaced with an empty one on purpose. The component calls `cd.detectChanges()`
    // itself after every tab load, which renders the real child tabs and Alloy's <sympl-*> elements —
    // `cm-comment`'s own ngOnInit then fails under ChromeHeadless and takes the whole karma run down
    // with it. Everything asserted here is class logic, so the view would add only flake.
    TestBed.overrideComponent(SystemSecurityComponent, { set: { template: '', imports: [], styles: [] } });
  });

  // Mirrors the `beforeEach` cleanup — leaving this file's own open rows in `sessionStorage` would
  // otherwise leak into whichever spec file Karma happens to run next.
  afterEach(() => {
    sessionStorage.removeItem('AccessLogOpenRows');
  });

  const create = (launchCode = 'SD') => {
    functionCode = launchCode;
    fixture = TestBed.createComponent(SystemSecurityComponent);
    component = fixture.componentInstance;
    return component;
  };

  /** Convenience: the child group for a tab. */
  const group = (tab: SystemSecurityTabId) => component.tabForm(tab);

  describe('construction', () => {
    it('survives the base constructor, which calls getReactiveForm before this class has fields', () => {
      expect(() => create()).not.toThrow();
      expect(component.theForm).toBeTruthy();
    });

    it('clears any patient context left over from the previous screen (CF-030)', () => {
      // System Security is patient-less. Without this, the patient banner of whatever screen the user
      // came from stays on the header, implying these system-wide settings belong to that patient.
      // Asserted rather than merely stubbed because an unasserted spy is exactly how CF-030 shipped.
      create();
      component.ngOnInit();

      expect(patientService.clearPatient).toHaveBeenCalled();
    });
  });

  describe('tab access and default tab', () => {
    it('renders all three tabs, in the fixed order, when the user has every code', () => {
      create();
      component.ngOnInit();

      expect(component.accessibleTabs.map((tab) => tab.id)).toEqual([
        SystemSecurityTabId.SecurityDefinition,
        SystemSecurityTabId.SecureComments,
        SystemSecurityTabId.ConfidentialityStatement,
      ]);
    });

    it('defaults to the first accessible tab in the fixed order, not the first alphabetically', () => {
      authenticationService.getSubLevelSecurityLevelForFunction.and.callFake((code: any) =>
        code === 'SCM' || code === 'CS' ? 0 : -1
      );
      create();
      component.ngOnInit();

      expect(component.accessibleTabs.map((tab) => tab.id)).toEqual([
        SystemSecurityTabId.SecureComments,
        SystemSecurityTabId.ConfidentialityStatement,
      ]);
      expect(component.activeTabId()).toBe(SystemSecurityTabId.SecureComments);
    });

    it('opens the tab named by the launching function code, so a Favorite on CS lands on tab 3', () => {
      create('CS');
      component.ngOnInit();

      expect(component.activeTabId()).toBe(SystemSecurityTabId.ConfidentialityStatement);
      expect(systemSecurity.getConfidentialityStatement).toHaveBeenCalledTimes(1);
      expect(systemSecurity.getSecurityDefinition).not.toHaveBeenCalled();
    });

    it("moves the pill's own componentKey to follow the active tab on a click, so a later Favorite on the tab that originally launched this pill is not silently treated as already-open-and-unchanged", () => {
      create('SD');
      component.ngOnInit();

      selectTab(SystemSecurityTabId.SecureComments);

      // Reproduces the reported bug: without this, componentKey stays 'SD' forever, so a later
      // Favorite click on SD finds Navigation.renavigate's openPill lookup matching the (stale, still
      // 'SD') componentKey against a URL that also never changed, and the navigation silently no-ops
      // instead of switching back to Security Parameters.
      expect(openItemsService.setItemKey).toHaveBeenCalledWith(component.footerItemIndex, 'SCM');
    });

    it("also moves the pill's componentKey when a sibling Favorite/mega-menu click switches tabs (not just an in-page click)", () => {
      create('SD');
      component.ngOnInit();
      openItemsService.setItemKey.calls.reset();

      openItemsService.pillTabSwitch.next('SCM' as any);

      expect(component.activeTabId()).toBe(SystemSecurityTabId.SecureComments);
      expect(openItemsService.setItemKey).toHaveBeenCalledWith(component.footerItemIndex, 'SCM');
    });

    it('registers the pill with the path-only router URL, stripping query params, so pill matching is not broken by transient URL extras', () => {
      create('SD');
      component.ngOnInit();

      // routeArr.join('/') would produce '/system-security//SD' (double slash from trailing slash
      // in DefaultRoute). After the fix, Route uses this.router.url.split('?')[0].split('#')[0],
      // which the router stub exposes as '/system-security/SD' — the clean, canonical path that
      // syncPillToTab will also store, so getOrInitializePill's route lookup succeeds on re-entry.
      // Query params and fragment are stripped so transient URL extras are never baked into the route.
      expect(openItemsService.registerItem).toHaveBeenCalledWith(
        jasmine.any(String),
        jasmine.any(String),
        '/system-security/SD',
        jasmine.any(String)
      );
    });

    it('leaves componentKey at the switch-to tab when not-mounted sibling navigation replays its function code', () => {
      // Simulate: Nav.renavigate re-navigated to the existing pill's route carrying CS in nav state
      // because the shell was not mounted. The base captures this as requestedSiblingFunctionCode.
      (TestBed.inject(Router) as jasmine.SpyObj<any>).currentNavigation.and.returnValue({
        extras: { state: { navParams: { pillTabSwitchFunctionCode: 'CS' } } },
      });

      create('SD');
      component.ngOnInit();

      // listenForSiblingTabSwitch synchronously fires → syncPillToTab('CS') → setItemKey(idx, 'CS').
      // updateMyFooter({ componentKey: 'SD' }) runs BEFORE listenForSiblingTabSwitch (after
      // assignDataFromStorage), so it is not re-run afterward and does not overwrite 'CS' to 'SD'.
      const allKeyCalls = openItemsService.setItemKey.calls.all();
      expect(allKeyCalls[allKeyCalls.length - 1].args[1]).toBe('CS');
    });

    it('contributes no form group for a tab the user cannot see', () => {
      authenticationService.getSubLevelSecurityLevelForFunction.and.callFake((code: any) => (code === 'SD' ? 0 : -1));
      create();
      component.ngOnInit();

      expect(group(SystemSecurityTabId.SecurityDefinition)).toBeTruthy();
      expect(group(SystemSecurityTabId.SecureComments)).toBeFalsy();
      expect(group(SystemSecurityTabId.ConfidentialityStatement)).toBeFalsy();
    });

    // `onTabSelect` matches on the visible label and silently returns on a miss, so the label is a
    // load-bearing contract, not cosmetic text: reword one without updating the tab event source and
    // that tab simply stops opening — no error anywhere. This pins every accessible tab as reachable
    // through its own descriptor label in one place.
    it('activates every accessible tab through the label its descriptor advertises', () => {
      create();
      component.ngOnInit();

      component.accessibleTabs.forEach((tab) => {
        component.onTabSelect({ detail: { name: tab.label, index: 0 } });

        expect(component.activeTabId())
          .withContext(`selecting by label "${tab.label}" did not activate ${tab.id}`)
          .toBe(tab.id);
      });
    });

    it('reports no accessible tab when the user holds none of the three codes', () => {
      authenticationService.getSubLevelSecurityLevelForFunction.and.returnValue(-1);
      create();
      component.ngOnInit();

      expect(component.hasNoAccessibleTab).toBeTrue();
    });

    // AB#1780622: Security Definition sets the local-Midas-password policy, meaningless once the site
    // authenticates via SSO — so it is pulled site-wide regardless of which function codes the current
    // user otherwise holds.
    describe('SSO site auth mode (AB#1780622)', () => {
      it('excludes Security Definition when the site is SSO, even though the user holds SD', () => {
        authenticationService.isSiteSSO.and.returnValue(true);
        create();
        component.ngOnInit();

        expect(component.accessibleTabs.map((tab) => tab.id)).toEqual([
          SystemSecurityTabId.SecureComments,
          SystemSecurityTabId.ConfidentialityStatement,
        ]);
        expect(group(SystemSecurityTabId.SecurityDefinition)).toBeFalsy();
      });

      it('still shows Secure Comment Maintenance and Confidentiality Statement under SSO — only Security Definition is SSO-specific', () => {
        authenticationService.isSiteSSO.and.returnValue(true);
        create();
        component.ngOnInit();

        expect(group(SystemSecurityTabId.SecureComments)).toBeTruthy();
        expect(group(SystemSecurityTabId.ConfidentialityStatement)).toBeTruthy();
        expect(component.hasNoAccessibleTab).toBeFalse();
      });

      it('falls back to the next accessible tab as the default when SSO excludes what would otherwise be the first tab', () => {
        authenticationService.isSiteSSO.and.returnValue(true);
        create();
        component.ngOnInit();

        expect(component.activeTabId()).toBe(SystemSecurityTabId.SecureComments);
      });

      it('reports no accessible tab when SSO excludes SD and the user holds only SD', () => {
        authenticationService.getSubLevelSecurityLevelForFunction.and.callFake((code: any) => (code === 'SD' ? 0 : -1));
        authenticationService.isSiteSSO.and.returnValue(true);
        create();
        component.ngOnInit();

        expect(component.hasNoAccessibleTab).toBeTrue();
      });

      it('includes Security Definition when the site is not SSO (default)', () => {
        create();
        component.ngOnInit();

        expect(component.accessibleTabs.map((tab) => tab.id)).toContain(SystemSecurityTabId.SecurityDefinition);
      });
    });
  });

  describe('lazy per-tab loading', () => {
    beforeEach(() => {
      create();
      component.ngOnInit();
    });

    it('fetches only the tab it opened on', () => {
      expect(systemSecurity.getSecurityDefinition).toHaveBeenCalledTimes(1);
      expect(systemSecurity.getSecureComments).not.toHaveBeenCalled();
      expect(systemSecurity.getConfidentialityStatement).not.toHaveBeenCalled();
    });

    it('fetches a tab on its first activation only — re-activating never re-GETs or re-locks', () => {
      selectTab(SystemSecurityTabId.SecureComments);
      expect(systemSecurity.getSecureComments).toHaveBeenCalledTimes(1);

      selectTab(SystemSecurityTabId.SecurityDefinition);
      selectTab(SystemSecurityTabId.SecureComments);
      expect(systemSecurity.getSecureComments).toHaveBeenCalledTimes(1);
    });

    it('enables a tab group only once its data has arrived', () => {
      expect(group(SystemSecurityTabId.SecurityDefinition).enabled).toBeTrue();
      expect(group(SystemSecurityTabId.ConfidentialityStatement).disabled).toBeTrue();

      selectTab(SystemSecurityTabId.ConfidentialityStatement);
      expect(group(SystemSecurityTabId.ConfidentialityStatement).enabled).toBeTrue();
    });

    it('leaves a tab disabled and unloaded when its GET fails, so defaults cannot be saved over the record', () => {
      systemSecurity.getConfidentialityStatement.and.returnValue(throwError(() => new Error('boom')));

      selectTab(SystemSecurityTabId.ConfidentialityStatement);

      expect(group(SystemSecurityTabId.ConfidentialityStatement).disabled).toBeTrue();
      expect(toastService.ErrorToast).toHaveBeenCalled();
    });

    it('patches the statement from Facilities[0] onto the control the save payload reads', () => {
      selectTab(SystemSecurityTabId.ConfidentialityStatement);

      expect(group(SystemSecurityTabId.ConfidentialityStatement).get(CONFIDENTIALITY_STATEMENT_CONTROL).value).toBe(
        'Existing text'
      );
    });

    it('strips \\r\\n line endings and trailing newlines from the loaded statement', () => {
      systemSecurity.getConfidentialityStatement.and.returnValue(
        of({ ...confidentialityStatement, Facilities: [{ Facility: { OID: 0, Code: '', Name: 'SERVER' }, ConfidentialityStatement: 'Line one\r\nLine two\r\n' }] })
      );

      selectTab(SystemSecurityTabId.ConfidentialityStatement);

      expect(group(SystemSecurityTabId.ConfidentialityStatement).get(CONFIDENTIALITY_STATEMENT_CONTROL).value).toBe(
        'Line one\nLine two'
      );
    });

    it('strips the charCode(4) staging prefix and its header line from the loaded statement', () => {
      systemSecurity.getConfidentialityStatement.and.returnValue(
        of({ ...confidentialityStatement, Facilities: [{ Facility: { OID: 0, Code: '', Name: 'SERVER' }, ConfidentialityStatement: '\x04 User 2025-01-01\nActual statement text' }] })
      );

      selectTab(SystemSecurityTabId.ConfidentialityStatement);

      expect(group(SystemSecurityTabId.ConfidentialityStatement).get(CONFIDENTIALITY_STATEMENT_CONTROL).value).toBe(
        'Actual statement text'
      );
    });

    it('switching tabs never saves', () => {
      group(SystemSecurityTabId.SecurityDefinition).markAsDirty();

      selectTab(SystemSecurityTabId.SecureComments);

      expect(systemSecurity.saveSecurityDefinition).not.toHaveBeenCalled();
    });
  });

  describe('audit / access log', () => {
    // The default beforeEach stubs setAccessLogAction to `{ Action: null }`, which every other
    // describe block relies on to make addAuditLog a silent no-op. Here the fakes are made
    // realistic instead, so the per-tab Access-on-load / Modify-on-save behaviour is actually
    // observable.
    let nextLogId: number;

    beforeEach(() => {
      nextLogId = 100;
      accessLogService.setAccessLogAction.and.callFake(
        (action: AccessLogAction, oid: number, log: any) => ({ ...log, Action: action, OID: oid } as any)
      );
      accessLogService.addAuditLog.and.callFake(() => of(nextLogId++));
    });

    it('logs Access once, scoped to the tab the user lands on', () => {
      create('SD');
      component.ngOnInit();

      expect(accessLogService.addAuditLog).toHaveBeenCalledTimes(1);
      const posted = accessLogService.addAuditLog.calls.mostRecent().args[0];
      expect(posted.Action).toBe(AccessLogAction.Access);
      expect(posted.FunctionCode).toBe('SD');
      expect(posted.GenericID).toBe('SD');
      expect(posted.PatientOID).toBe(0);
      expect(posted.EncounterOID).toBe(0);
    });

    it('logs Access on first click to an unopened tab, scoped to that tab, but never again on re-activation', () => {
      create('SD');
      component.ngOnInit();
      accessLogService.addAuditLog.calls.reset();

      selectTab(SystemSecurityTabId.SecureComments);
      expect(accessLogService.addAuditLog).toHaveBeenCalledTimes(1);
      expect(accessLogService.addAuditLog.calls.mostRecent().args[0].FunctionCode).toBe('SCM');
      expect(accessLogService.addAuditLog.calls.mostRecent().args[0].Action).toBe(AccessLogAction.Access);

      accessLogService.addAuditLog.calls.reset();
      selectTab(SystemSecurityTabId.SecurityDefinition);
      selectTab(SystemSecurityTabId.SecureComments);

      expect(accessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    it("logs Modify on save scoped to each dirty tab, against that tab's own AccessLogID", () => {
      create('SD');
      component.ngOnInit();
      selectTab(SystemSecurityTabId.SecureComments);

      // Deterministic given call order: the SD landing tab's Access is posted first (id 100), the
      // SCM tab's on first click second (id 101) — see the `nextLogId` fake above.
      const sdAccessLogId = 100;
      const scmAccessLogId = 101;
      accessLogService.setAccessLogAction.calls.reset();
      accessLogService.addAuditLog.calls.reset();

      group(SystemSecurityTabId.SecurityDefinition).markAsDirty();
      group(SystemSecurityTabId.SecureComments)?.markAsDirty();
      component.saveForm(false);
      resolveModal('Continue'); // two tabs dirty -> the multi-tab confirmation gate fires first

      expect(accessLogService.addAuditLog).toHaveBeenCalledTimes(2);
      // `persist()` builds its calls from `dirtyTabs`, filtered out of `accessibleTabs` in the
      // fixed SD -> SCM -> CS order — so `setAccessLogAction`/`addAuditLog` fire SD, then SCM,
      // regardless of the order the two groups above were marked dirty in.
      const postedActions = accessLogService.addAuditLog.calls.all().map((call) => call.args[0]);
      expect(postedActions[0].FunctionCode).toBe('SD');
      expect(postedActions[0].Action).toBe(AccessLogAction.Modify);
      expect(postedActions[1].FunctionCode).toBe('SCM');
      expect(postedActions[1].Action).toBe(AccessLogAction.Modify);

      // Each tab's Modify must resolve against *its own* earlier Access entry, not the other
      // tab's — this is exactly the bug the per-tab AccessLogID map exists to prevent.
      const postedOids = accessLogService.setAccessLogAction.calls.all().map((call) => call.args[1]);
      expect(postedOids[0]).toBe(sdAccessLogId);
      expect(postedOids[1]).toBe(scmAccessLogId);
    });

    it('does not post a false Modify entry for a tab whose plain Save failed', () => {
      create('SD');
      component.ngOnInit();
      selectTab(SystemSecurityTabId.ConfidentialityStatement);
      accessLogService.addAuditLog.calls.reset();

      systemSecurity.saveConfidentialityStatement.and.returnValue(throwError(() => new Error('nope')));
      group(SystemSecurityTabId.SecurityDefinition).markAsDirty();
      group(SystemSecurityTabId.ConfidentialityStatement).markAsDirty();

      component.saveForm(false); // plain Save never navigates, so it can wait for confirmed success
      resolveModal('Continue');

      // Only the tab that actually persisted gets a Modify entry; the failed tab gets none — not
      // even a bogus one that would misrepresent an unsaved record as modified in the audit trail.
      expect(accessLogService.addAuditLog).toHaveBeenCalledTimes(1);
      const posted = accessLogService.addAuditLog.calls.mostRecent().args[0];
      expect(posted.FunctionCode).toBe('SD');
      expect(posted.Action).toBe(AccessLogAction.Modify);
    });

    it('logs Modify on Save & close too, but only after the save actually succeeds', () => {
      create('SD');
      component.ngOnInit();
      accessLogService.addAuditLog.calls.reset();

      group(SystemSecurityTabId.SecurityDefinition).markAsDirty();
      component.saveForm(true);

      // The Modify, then (AB#1778958) the close's exits: a Save & close ends every row the tab holds open
      // (its Access row and the Modify row), each exit re-sending its own row's Action with EntryLog false.
      expect(accessLogService.addAuditLog).toHaveBeenCalledTimes(3);
      expect(accessLogService.addAuditLog.calls.argsFor(0)[0].Action).toBe(AccessLogAction.Modify);
      const exits = [1, 2].map((i) => accessLogService.addAuditLog.calls.argsFor(i)[0]);
      exits.forEach((exit) => {
        expect(exit.EntryLog).toBeFalse();
        expect(exit.FunctionCode).toBe('SD');
      });
      expect(exits.map((exit) => exit.Action).sort()).toEqual([AccessLogAction.Access, AccessLogAction.Modify].sort());
    });

    it('logs Modify for only the one tab the user accessed, when a no-op save has nothing dirty', () => {
      create('SD');
      component.ngOnInit(); // logs Access for SD, the landing tab — no other tab is ever opened
      accessLogService.addAuditLog.calls.reset();

      component.saveForm(false); // nothing dirty: no save endpoint runs

      expect(accessLogService.addAuditLog).toHaveBeenCalledTimes(1);
      const posted = accessLogService.addAuditLog.calls.mostRecent().args[0];
      expect(posted.FunctionCode).toBe('SD');
      expect(posted.Action).toBe(AccessLogAction.Modify);
    });

    it('logs Modify for exactly the two tabs the user accessed, when a no-op save has nothing dirty', () => {
      create('SD');
      component.ngOnInit(); // logs Access for SD
      selectTab(SystemSecurityTabId.SecureComments); // logs Access for SCM
      accessLogService.addAuditLog.calls.reset();

      component.saveForm(false); // nothing dirty: no save endpoint runs

      expect(accessLogService.addAuditLog).toHaveBeenCalledTimes(2);
      const postedActions = accessLogService.addAuditLog.calls.all().map((call) => call.args[0]);
      expect(postedActions.map((posted) => posted.FunctionCode)).toEqual(['SD', 'SCM']);
      expect(postedActions.every((posted) => posted.Action === AccessLogAction.Modify)).toBeTrue();
    });

    it('does not log Modify for a tab the user accessed but that is locked/read-only, on a no-op save', () => {
      systemSecurity.getSecureComments.and.returnValue(
        of({ ...JSON.parse(JSON.stringify(secureCommentTree)), LockID: 0, LockMessage: 'Locked by SMITH.' })
      );
      create('SD');
      component.ngOnInit(); // logs Access for SD
      selectTab(SystemSecurityTabId.SecureComments); // logs Access for SCM, but SCM comes back locked/read-only
      accessLogService.addAuditLog.calls.reset();

      component.saveForm(false); // nothing dirty: no save endpoint runs

      expect(accessLogService.addAuditLog).toHaveBeenCalledTimes(1);
      const posted = accessLogService.addAuditLog.calls.mostRecent().args[0];
      expect(posted.FunctionCode).toBe('SD');
      expect(posted.Action).toBe(AccessLogAction.Modify);
    });

    it('logs Modify for all three tabs, when the user accessed all three and a no-op save has nothing dirty', () => {
      create('SD');
      component.ngOnInit(); // logs Access for SD
      selectTab(SystemSecurityTabId.SecureComments); // logs Access for SCM
      selectTab(SystemSecurityTabId.ConfidentialityStatement); // logs Access for CS
      accessLogService.addAuditLog.calls.reset();

      component.saveForm(false); // nothing dirty: no save endpoint runs

      expect(accessLogService.addAuditLog).toHaveBeenCalledTimes(3);
      const postedActions = accessLogService.addAuditLog.calls.all().map((call) => call.args[0]);
      expect(postedActions.map((posted) => posted.FunctionCode)).toEqual(['SD', 'SCM', 'CS']);
      expect(postedActions.every((posted) => posted.Action === AccessLogAction.Modify)).toBeTrue();
    });

    it('does not post a false Modify entry for a tab whose Save & close failed', () => {
      create('SD');
      component.ngOnInit();
      accessLogService.addAuditLog.calls.reset();

      systemSecurity.saveSecurityDefinition.and.returnValue(throwError(() => new Error('nope')));
      group(SystemSecurityTabId.SecurityDefinition).markAsDirty();
      component.saveForm(true);

      // A failed Save & close stays on the form (persist() never navigates on any failure) and must
      // not log a Modify it never earned, exactly like the plain-Save case above.
      expect(accessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    it('strips \\r\\n and trailing newlines from the statement when restoring from pill storage', () => {
      create('SD');
      component.ngOnInit();
      selectTab(SystemSecurityTabId.ConfidentialityStatement);
      const stored = (component as any).getDataToStore();

      // Inject bad line endings directly into the stored entity (simulating data written before the
      // fix, when \r\n was persisted verbatim); getDataToStore already ran so buildPayload cannot
      // silently overwrite this with the clean form-control value.
      stored.theData.ConfidentialityStatement.Facilities[0].ConfidentialityStatement = 'Line one\r\nLine two\r\n';

      const restored = create('SD');
      restored.ngOnInit();
      (restored as any).assignDataFromStorage(stored);
      component = restored;

      expect(group(SystemSecurityTabId.ConfidentialityStatement).get(CONFIDENTIALITY_STATEMENT_CONTROL).value).toBe(
        'Line one\nLine two'
      );
    });

    it('does not log Access again for a tab restored from pill storage — a restore is not a new access', () => {
      create('SD');
      component.ngOnInit();
      selectTab(SystemSecurityTabId.SecureComments);
      const stored = (component as any).getDataToStore();

      const restored = create('SD');
      restored.ngOnInit();
      accessLogService.addAuditLog.calls.reset();
      (restored as any).assignDataFromStorage(stored);

      // Re-activating a tab that was already loaded (and therefore already Access-logged) before
      // the restore must not log Access a second time.
      component = restored;
      selectTab(SystemSecurityTabId.SecureComments);

      expect(accessLogService.addAuditLog).not.toHaveBeenCalled();
    });
  });

  describe('per-tab read-only and the lock message', () => {
    beforeEach(() => {
      systemSecurity.getSecureComments.and.returnValue(
        of({ ...JSON.parse(JSON.stringify(secureCommentTree)), LockID: 0, LockMessage: 'Locked by SMITH.' })
      );
      create();
      component.ngOnInit();
    });

    it('makes only the locked tab read-only, leaving the others editable', () => {
      selectTab(SystemSecurityTabId.SecureComments);

      expect(component.isTabInquiry(SystemSecurityTabId.SecureComments)).toBeTrue();
      expect(component.isTabInquiry(SystemSecurityTabId.SecurityDefinition)).toBeFalse();
      expect(component.isInquiryMode).toBeFalse();
    });

    it('shows the lock modal once per session per tab and keeps the message bar afterwards', () => {
      selectTab(SystemSecurityTabId.SecureComments);
      expect(modalService.show).toHaveBeenCalledTimes(1);

      selectTab(SystemSecurityTabId.SecurityDefinition);
      selectTab(SystemSecurityTabId.SecureComments);

      expect(modalService.show).toHaveBeenCalledTimes(1);
      expect(component.lockMessageFor(SystemSecurityTabId.SecureComments)).toContain('Locked by SMITH.');
    });

    it('never counts a read-only tab as dirty-saveable', () => {
      selectTab(SystemSecurityTabId.SecureComments);
      group(SystemSecurityTabId.SecureComments)?.markAsDirty();

      component.saveForm(false);

      expect(systemSecurity.saveSecureComments).not.toHaveBeenCalled();
    });
  });

  describe('save gating', () => {
    beforeEach(() => {
      create();
      component.ngOnInit();
    });

    it('calls no save endpoint and toasts success when nothing is dirty', () => {
      component.saveForm(false);

      expect(systemSecurity.saveSecurityDefinition).not.toHaveBeenCalled();
      expect(systemSecurity.saveSecureComments).not.toHaveBeenCalled();
      expect(systemSecurity.saveConfidentialityStatement).not.toHaveBeenCalled();
      expect(toastService.successToast).toHaveBeenCalled();
    });

    it('saves exactly the one dirty tab', () => {
      group(SystemSecurityTabId.SecurityDefinition).markAsDirty();

      component.saveForm(false);

      expect(systemSecurity.saveSecurityDefinition).toHaveBeenCalledTimes(1);
      expect(systemSecurity.saveSecureComments).not.toHaveBeenCalled();
    });

    it('confirms first, then saves both, when two tabs are dirty', () => {
      selectTab(SystemSecurityTabId.ConfidentialityStatement);
      group(SystemSecurityTabId.SecurityDefinition).markAsDirty();
      group(SystemSecurityTabId.ConfidentialityStatement).markAsDirty();

      component.saveForm(false);
      expect(systemSecurity.saveSecurityDefinition).not.toHaveBeenCalled();

      // The first sentence is specified verbatim by the task (§3.7 step 3) and asserted as such: a
      // paraphrase would still pass a "modal was shown" assertion.
      const shown = modalService.show.calls.mostRecent().args[1]?.initialState as {
        message: string;
        responseButtons: { text: string }[];
      };
      expect(shown.message).toContain('You have changes in multiple tabs. Do you want to save all changes?');
      expect(shown.message).toContain('Security Parameters, Confidentiality Statement Definition');
      expect(shown.responseButtons.map((button) => button.text)).toEqual(['Cancel', 'Continue']);

      resolveModal('Continue');

      expect(systemSecurity.saveSecurityDefinition).toHaveBeenCalledTimes(1);
      expect(systemSecurity.saveConfidentialityStatement).toHaveBeenCalledTimes(1);
    });

    it('saves nothing when the multi-tab confirmation is cancelled', () => {
      selectTab(SystemSecurityTabId.ConfidentialityStatement);
      group(SystemSecurityTabId.SecurityDefinition).markAsDirty();
      group(SystemSecurityTabId.ConfidentialityStatement).markAsDirty();

      component.saveForm(false);
      resolveModal('Cancel');

      expect(systemSecurity.saveSecurityDefinition).not.toHaveBeenCalled();
      expect(systemSecurity.saveConfidentialityStatement).not.toHaveBeenCalled();
    });

    it('blocks the save and switches to the offending tab when a field is invalid', () => {
      const processInvalidSave = spyOn<any>(component, 'processInvalidSave').and.callThrough();
      group(SystemSecurityTabId.SecurityDefinition).get(SECURITY_DEFINITION_CONTROLS.minNumberChars).setValue('');
      group(SystemSecurityTabId.SecurityDefinition).markAsDirty();

      component.saveForm(false);

      expect(processInvalidSave).toHaveBeenCalled();
      expect(systemSecurity.saveSecurityDefinition).not.toHaveBeenCalled();
      expect(component.submittedInvalid).toBeTrue();
    });

    it('flags the tab for a cross-field rule, which has no invalid control of its own', () => {
      const definition = group(SystemSecurityTabId.SecurityDefinition);
      definition.get(SECURITY_DEFINITION_CONTROLS.minNumberChars).setValue('9');
      definition.get(SECURITY_DEFINITION_CONTROLS.maxNumberChars).setValue('8');
      definition.markAsDirty();

      component.saveForm(false);

      expect(definition.errors?.minMaxChars).toBeTruthy();
      expect(component.isTabValid(SystemSecurityTabId.SecurityDefinition)).toBeFalse();
      expect(systemSecurity.saveSecurityDefinition).not.toHaveBeenCalled();
    });

    it('lands on the leftmost invalid tab when a cross-field-only error and a field-level error coexist on different tabs (AC 5a)', () => {
      // Security Definition's error here is GROUP-level only (V1, no individual control invalid) —
      // the exact combination that used to bypass the leftmost-tab selection, because the old
      // `switchToDefinition` guard only forced Security Definition when processInvalidSave found
      // NO field-level error anywhere, which isn't true once Confidentiality Statement's field-level
      // error registers first.
      selectTab(SystemSecurityTabId.ConfidentialityStatement);
      const definition = group(SystemSecurityTabId.SecurityDefinition);
      definition.get(SECURITY_DEFINITION_CONTROLS.minNumberChars).setValue('9');
      definition.get(SECURITY_DEFINITION_CONTROLS.maxNumberChars).setValue('8');
      definition.markAsDirty();
      const statement = group(SystemSecurityTabId.ConfidentialityStatement);
      statement.get(CONFIDENTIALITY_STATEMENT_CONTROL).setValue('Do not disclose ^ ever');
      statement.markAsDirty();

      component.saveForm(false);

      expect(systemSecurity.saveSecurityDefinition).not.toHaveBeenCalled();
      expect(systemSecurity.saveConfidentialityStatement).not.toHaveBeenCalled();
      // Leftmost invalid tab (Security Definition), never the tab the user was on (Confidentiality
      // Statement), and never whichever tab a naive field-level-only scan would have picked.
      expect(component.activeTabId()).toBe(SystemSecurityTabId.SecurityDefinition);
      // Confidentiality Statement is still flagged invalid — landing elsewhere must not hide it.
      expect(component.isTabValid(SystemSecurityTabId.ConfidentialityStatement)).toBeFalse();
    });

    it('does not block on an unvisited tab: its group is disabled, so it is neither validated nor saved', () => {
      expect(group(SystemSecurityTabId.SecureComments).disabled).toBeTrue();
      group(SystemSecurityTabId.SecurityDefinition).markAsDirty();

      component.saveForm(false);

      expect(systemSecurity.saveSecurityDefinition).toHaveBeenCalledTimes(1);
      expect(systemSecurity.saveSecureComments).not.toHaveBeenCalled();
    });
  });

  describe('save results', () => {
    beforeEach(() => {
      create();
      component.ngOnInit();
      selectTab(SystemSecurityTabId.ConfidentialityStatement);
    });

    it('marks the saved tab pristine and toasts once on full success', () => {
      group(SystemSecurityTabId.SecurityDefinition).markAsDirty();

      component.saveForm(false);

      expect(group(SystemSecurityTabId.SecurityDefinition).pristine).toBeTrue();
      expect(toastService.genericToast).not.toHaveBeenCalledWith(
        'Some changes could not be saved',
        jasmine.any(String),
        'error'
      );
    });

    it('names the saved and the failed tabs separately on a partial failure, and stays on the form', () => {
      systemSecurity.saveConfidentialityStatement.and.returnValue(throwError(() => new Error('nope')));
      group(SystemSecurityTabId.SecurityDefinition).markAsDirty();
      group(SystemSecurityTabId.ConfidentialityStatement).markAsDirty();

      component.saveForm(true);
      resolveModal('Continue');

      expect(toastService.genericToast).toHaveBeenCalledWith('Changes saved', 'Saved: Security Parameters.', 'success');
      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Some changes could not be saved',
        jasmine.stringMatching('Confidentiality Statement Definition'),
        'error'
      );
      // The failed tab stays dirty so the user can retry and the Unsaved-Changes modal still guards it.
      expect(group(SystemSecurityTabId.ConfidentialityStatement).dirty).toBeTrue();
      expect(group(SystemSecurityTabId.SecurityDefinition).pristine).toBeTrue();
    });

    it('treats any result other than 1 as a failure — 0 is not success on this setter', () => {
      // The one convention worth its own regression test: SecurityDefnSet / ConfidentialityStatementSet
      // report success as 1, not 0, unlike most other setters in this app. A `=== 0` success check here
      // would silently swallow every real failure and toast success for it.
      systemSecurity.saveSecurityDefinition.and.returnValue(of(0));
      group(SystemSecurityTabId.SecurityDefinition).markAsDirty();

      component.saveForm(false);

      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Some changes could not be saved',
        jasmine.stringMatching('Security Parameters'),
        'error'
      );
    });
  });

  describe('payloads', () => {
    beforeEach(() => {
      create();
      component.ngOnInit();
      selectTab(SystemSecurityTabId.ConfidentialityStatement);
    });

    it('sends the seven numerics as untouched strings, keeping the -1 and 0 sentinels intact', () => {
      const definition = group(SystemSecurityTabId.SecurityDefinition);
      definition.get(SECURITY_DEFINITION_CONTROLS.daysUntilPasswordExpires).setValue('-1');
      definition.get(SECURITY_DEFINITION_CONTROLS.daysUntilPasswordCanChange).setValue('0');
      definition.markAsDirty();

      component.saveForm(false);

      const payload = systemSecurity.saveSecurityDefinition.calls.mostRecent().args[0];
      expect(payload.DaysUntilPasswordExpires).toBe('-1');
      expect(payload.DaysUntilPasswordCanChange).toBe('0');
      expect(payload.RequireComplexPasswords).toBeTrue();
    });

    it('writes the statement into Facilities[0] and preserves its Facility term and the LockID', () => {
      const statement = group(SystemSecurityTabId.ConfidentialityStatement);
      statement.get(CONFIDENTIALITY_STATEMENT_CONTROL).setValue('New text');
      statement.markAsDirty();

      component.saveForm(false);

      const payload = systemSecurity.saveConfidentialityStatement.calls.mostRecent().args[0];
      expect(payload.Facilities.length).toBe(1);
      expect(payload.Facilities[0].ConfidentialityStatement).toBe('New text');
      expect(payload.Facilities[0].Facility.Name).toBe('SERVER');
      expect(payload.LockID).toBe(77);
    });

    it('strips \\r\\n and trailing newlines from the statement before saving', () => {
      const statement = group(SystemSecurityTabId.ConfidentialityStatement);
      statement.get(CONFIDENTIALITY_STATEMENT_CONTROL).setValue('Line one\r\nLine two\r\n');
      statement.markAsDirty();

      component.saveForm(false);

      const payload = systemSecurity.saveConfidentialityStatement.calls.mostRecent().args[0];
      expect(payload.Facilities[0].ConfidentialityStatement).toBe('Line one\nLine two');
    });

    it('strips the charCode(4) staging prefix from the statement before saving', () => {
      const statement = group(SystemSecurityTabId.ConfidentialityStatement);
      statement.get(CONFIDENTIALITY_STATEMENT_CONTROL).setValue('\x04 User 2025-01-01\nActual statement text');
      statement.markAsDirty();

      component.saveForm(false);

      const payload = systemSecurity.saveConfidentialityStatement.calls.mostRecent().args[0];
      expect(payload.Facilities[0].ConfidentialityStatement).toBe('Actual statement text');
    });

    it('forces Facility.Name to SERVER even when the GET echoed a blank name, as legacy does', () => {
      component.theData.ConfidentialityStatement.Facilities[0].Facility.Name = '';
      const statement = group(SystemSecurityTabId.ConfidentialityStatement);
      statement.get(CONFIDENTIALITY_STATEMENT_CONTROL).setValue('New text');
      statement.markAsDirty();

      component.saveForm(false);

      const payload = systemSecurity.saveConfidentialityStatement.calls.mostRecent().args[0];
      expect(payload.Facilities[0].Facility.Name).toBe('SERVER');
    });

    it('refuses to save a statement containing a Cache delimiter, which legacy rejected too', () => {
      const statement = group(SystemSecurityTabId.ConfidentialityStatement);
      statement.get(CONFIDENTIALITY_STATEMENT_CONTROL).setValue('Do not disclose ^ ever');
      statement.markAsDirty();

      component.saveForm(false);

      expect(systemSecurity.saveConfidentialityStatement).not.toHaveBeenCalled();
    });

    it('sends the whole secure-comment tree as loaded, so untouched nodes keep their Code and flag', () => {
      selectTab(SystemSecurityTabId.SecureComments);
      group(SystemSecurityTabId.SecureComments).get(SECURE_COMMENTS_CONTROL).markAsDirty();

      component.saveForm(false);

      const payload = systemSecurity.saveSecureComments.calls.mostRecent().args[0];
      expect(payload.ChildComments[0].Code).toBe('RISKEVENT.ABSTRACT');
      expect(payload.ChildComments[0].Secured).toBeTrue();
    });
  });

  describe('locks', () => {
    beforeEach(() => {
      create();
      component.ngOnInit();
      selectTab(SystemSecurityTabId.SecureComments);
      selectTab(SystemSecurityTabId.ConfidentialityStatement);
    });

    it('releases every lock the screen holds, not just theData.LockID', () => {
      component.cleanupPage();

      expect(systemSecurity.releaseLock).toHaveBeenCalledWith(55);
      expect(systemSecurity.releaseLock).toHaveBeenCalledWith(77);
    });

    it('releases each lock only once, so a second exit path is a no-op', () => {
      component.cleanupPage();
      component.cleanupPage();

      expect(systemSecurity.releaseLock).toHaveBeenCalledTimes(2);
    });

    it('keeps the locks when the pill stays open, and releases them on logout', () => {
      component.ngOnDestroy();
      expect(systemSecurity.releaseLock).not.toHaveBeenCalled();
    });
  });

  describe('pill storage', () => {
    it('stores the loaded, read-only and lock state so a restore does not re-GET or re-lock', () => {
      create();
      component.ngOnInit();
      selectTab(SystemSecurityTabId.SecureComments);

      const stored = (component as any).getDataToStore();

      // functionCode follows the active tab (SCM here), not the code that originally launched the
      // pill — this is what keeps Navigation.renavigate's componentKey lookup correct after an
      // in-page tab switch (see syncPillToTab).
      expect(stored.functionCode).toBe('SCM');
      expect(stored.loadedTabIds).toContain(SystemSecurityTabId.SecureComments);
      expect(stored.lockIds[SystemSecurityTabId.SecureComments]).toBe(55);
      expect(stored.activeTabId).toBe(SystemSecurityTabId.SecureComments);
    });

    it('getDataToStore() records only the tab(s) actually dirty right now, not every loaded tab', () => {
      create();
      component.ngOnInit(); // auto-loads Security Parameters
      selectTab(SystemSecurityTabId.SecureComments);
      selectTab(SystemSecurityTabId.ConfidentialityStatement); // loaded, but never edited
      group(SystemSecurityTabId.SecureComments)?.markAsDirty();

      const stored = (component as any).getDataToStore();

      expect(stored.dirtyTabIds).toEqual([SystemSecurityTabId.SecureComments]);
    });

    it("assignDataFromStorage() re-dirties only the tabs stored.dirtyTabIds names, even when other tabs were also loaded", () => {
      create();
      component.ngOnInit();
      selectTab(SystemSecurityTabId.SecureComments);
      selectTab(SystemSecurityTabId.ConfidentialityStatement);
      group(SystemSecurityTabId.SecureComments)?.markAsDirty();
      const stored = (component as any).getDataToStore();

      const restored = create();
      restored.ngOnInit();
      (restored as any).assignDataFromStorage(stored);

      expect(group(SystemSecurityTabId.SecureComments)?.dirty).toBeTrue();
      expect(group(SystemSecurityTabId.SecurityDefinition).dirty).toBeFalse();
      expect(group(SystemSecurityTabId.ConfidentialityStatement).dirty).toBeFalse();
    });

    it('drops a tampered dirtyTabIds entry naming a tab id the restore does not otherwise recognise', () => {
      create();
      component.ngOnInit();
      const stored = (component as any).getDataToStore();
      stored.dirtyTabIds = ['NotARealTab'];

      const restored = create();
      restored.ngOnInit();
      expect(() => (restored as any).assignDataFromStorage(stored)).not.toThrow();
      expect(group(SystemSecurityTabId.SecurityDefinition).dirty).toBeFalse();
    });

    it('never leaves the root form dirty when every dirtyTabIds entry fails its own eligibility check', () => {
      // A real, accessible tab id that the restoring instance never actually loaded — e.g. tampered
      // session storage where dirtyTabIds and loadedTabIds have drifted apart. Before the fix,
      // `theForm.markAsDirty()` ran unconditionally whenever `dirtyTabIds` was non-empty, so the root
      // group ended up dirty even though no child group ever did — a false "Unsaved Changes" prompt
      // on Cancel with nothing for Save to actually act on.
      create();
      component.ngOnInit();
      const stored = (component as any).getDataToStore();
      stored.dirtyTabIds = [SystemSecurityTabId.SecureComments];
      stored.loadedTabIds = [];

      const restored = create();
      restored.ngOnInit();
      (restored as any).assignDataFromStorage(stored);

      expect(restored.theForm.dirty).toBeFalse();
      expect(group(SystemSecurityTabId.SecureComments)?.dirty).toBeFalse();
    });

    it(
      'AB#1764018 — Save reports only the tab actually edited after a leave-and-return round trip, ' +
        'not every tab that was merely loaded',
      () => {
        create();
        component.ngOnInit(); // auto-loads Security Parameters
        selectTab(SystemSecurityTabId.SecureComments);
        group(SystemSecurityTabId.SecureComments)?.markAsDirty(); // the only tab actually edited
        selectTab(SystemSecurityTabId.ConfidentialityStatement); // merely visited — loads it, never edits it

        // Simulates "leave the pill (Home) and come back": a fresh instance restored from the exact
        // entity `getDataToStore()` wrote for the live one above.
        const stored = (component as any).getDataToStore();
        const restored = create();
        restored.ngOnInit();
        (restored as any).assignDataFromStorage(stored);

        restored.saveForm(false);

        // Before the fix, `stored.isDirty` (one whole-form bit) re-dirtied every loaded tab on
        // restore, so this Save would have opened the "Save changes on multiple tabs" modal naming
        // Security Parameters, Comments Security Maintenance AND Confidentiality Statement Definition,
        // and gone on to persist all three. Only Comments Security Maintenance was ever edited.
        expect(modalService.show).not.toHaveBeenCalled();
        expect(systemSecurity.saveSecureComments).toHaveBeenCalled();
        expect(systemSecurity.saveSecurityDefinition).not.toHaveBeenCalled();
        expect(systemSecurity.saveConfidentialityStatement).not.toHaveBeenCalled();
      }
    );

    it('re-hydrates a restored tab without calling its GET again', () => {
      create();
      component.ngOnInit();
      selectTab(SystemSecurityTabId.ConfidentialityStatement);
      const stored = (component as any).getDataToStore();

      // A fresh instance standing in for the pill round trip.
      const restored = create();
      restored.ngOnInit();
      systemSecurity.getConfidentialityStatement.calls.reset();
      (restored as any).assignDataFromStorage(stored);

      expect(systemSecurity.getConfidentialityStatement).not.toHaveBeenCalled();
      expect(
        restored.tabForm(SystemSecurityTabId.ConfidentialityStatement).get(CONFIDENTIALITY_STATEMENT_CONTROL).value
      ).toBe('Existing text');
      // Re-activating the restored tab still does not re-GET. `create()` rebound `component` to
      // `restored`, so the helper drives the instance under test here.
      expect(component).toBe(restored);
      selectTab(SystemSecurityTabId.ConfidentialityStatement);
      expect(systemSecurity.getConfidentialityStatement).not.toHaveBeenCalled();
    });

    it("round-trips tab 2's tree expand/collapse snapshot, so a restore keeps the user's own choices", () => {
      create();
      component.ngOnInit();
      // Simulates the child's `(expandedStateChange)` binding pushing a snapshot up, e.g. after the
      // user collapsed one branch.
      component.secureCommentsExpandedState = { '0-0': true, '0-0-1': false };

      const stored = (component as any).getDataToStore();
      expect(stored.secureCommentsExpandedState).toEqual({ '0-0': true, '0-0-1': false });

      const restored = create();
      restored.ngOnInit();
      (restored as any).assignDataFromStorage(stored);

      expect(restored.secureCommentsExpandedState).toEqual({ '0-0': true, '0-0-1': false });
    });

    it('drops a non-boolean entry from a tampered expand/collapse snapshot on restore', () => {
      create();
      component.ngOnInit();
      const stored = (component as any).getDataToStore();
      stored.secureCommentsExpandedState = { '0-0': true, '0-1': 'not-a-boolean' };

      const restored = create();
      restored.ngOnInit();
      (restored as any).assignDataFromStorage(stored);

      expect(restored.secureCommentsExpandedState).toEqual({ '0-0': true });
    });

    it('shows the favorites-requested tab rather than the session-stored tab on not-mounted sibling re-entry', () => {
      // Scenario: SS pill was open on SD; user navigated away; user clicked CS in favourites while
      // on a different module. Nav.renavigate (not-mounted path) re-navigated to the existing SD
      // pill's route, putting pillTabSwitchFunctionCode=CS in nav state. The shell remounts at the
      // SD route (functionCode='SD') so getOrInitializePill finds the existing pill (fromStorage=true)
      // and assignDataFromStorage restores the session-stored SD tab. Before the fix,
      // listenForSiblingTabSwitch had already synchronously replayed CS before assignDataFromStorage
      // ran, so the restore overwrote it and the user saw SD instead of CS. After the fix,
      // listenForSiblingTabSwitch runs after assignDataFromStorage and wins.
      (TestBed.inject(Router) as jasmine.SpyObj<any>).currentNavigation.and.returnValue({
        extras: { state: { navParams: { pillTabSwitchFunctionCode: 'CS' } } },
      });
      openItemsService.getItemIndexByProp.and.returnValue(0); // existing pill found → fromStorage=true

      const remounted = create('SD');
      // Return a stored entity that has SD as the active tab (what the session recorded when the
      // user left). assignDataFromStorage reads activeTabId and would restore SD; the fix ensures
      // the subsequent listenForSiblingTabSwitch replay overrides that with CS.
      spyOn(remounted as any, 'getStoredData').and.returnValue({
        activeTabId: SystemSecurityTabId.SecurityDefinition,
        loadedTabIds: [SystemSecurityTabId.SecurityDefinition],
        isDirty: false,
        submittedInvalid: false,
        secureComments: false,
        secureOverride: false,
        accessLogID: null,
        invalidTabAndFields: null,
      });
      remounted.ngOnInit();
      component = remounted;

      expect(component.activeTabId()).toBe(SystemSecurityTabId.ConfidentialityStatement);
    });
  });

  /**
   * Explicit form close — footer Cancel and pill close.
   *
   * This screen deliberately has **no `canDeactivate` guard** (stated in
   * `system-security-routing.module.ts`): ordinary router navigation by mega menu or Favorite is never
   * intercepted, matching every other `ModuleComponent` screen. The unsaved-changes prompt and the
   * lock release therefore hang off `onCancel` -> the base's `cancelForm` -> `leavePage` ->
   * `cleanupPage`, which is what these tests drive.
   *
   * The cancel flow uses `saveWarningRef` and keys off `content.formsaved` *and* `content.value`,
   * which is a different modal contract from the multi-tab save confirmation's `messageRef` /
   * `content.value` — hence its own resolver below rather than reusing `resolveModal`.
   */
  describe('explicit form close', () => {
    beforeEach(() => {
      create();
      component.ngOnInit();
    });

    /**
     * Resolves the open Unsaved-Changes modal.
     * @param value the button's value — 'Save' or 'Discard'; ignored when `formsaved` is false.
     * @param formsaved the base's own flag: false is how the modal reports the Cancel button, and it
     *   short-circuits before `value` is ever read.
     */
    const resolveCancelModal = (value: string, formsaved = true) => {
      component.saveWarningRef = {
        content: { value, formsaved },
        hide: () => undefined,
      } as unknown as BsModalRef;
      onHide.next();
    };

    it('closes a clean form straight away, with no prompt, and releases every held lock', () => {
      selectTab(SystemSecurityTabId.SecureComments);
      selectTab(SystemSecurityTabId.ConfidentialityStatement);

      component.onCancel();

      expect(modalService.show).not.toHaveBeenCalled();
      expect(systemSecurity.releaseLock).toHaveBeenCalledWith(55);
      expect(systemSecurity.releaseLock).toHaveBeenCalledWith(77);
    });

    // The root group is dirty whenever any child group is, so the base's modal spans all three tabs
    // without any cm-core change — that is the claim in `onCancel`'s docblock, asserted here by
    // dirtying one tab and closing from another.
    it('prompts once with all three choices when any tab is dirty', () => {
      selectTab(SystemSecurityTabId.SecureComments);
      group(SystemSecurityTabId.SecurityDefinition).markAsDirty();

      component.onCancel();

      expect(modalService.show).toHaveBeenCalledTimes(1);
      const shown = modalService.show.calls.mostRecent().args[1]?.initialState as {
        title: string;
        responseButtons: { text: string }[];
      };
      expect(shown.title).toBe('Unsaved Changes');
      expect(shown.responseButtons.map((button) => button.text)).toEqual(['Cancel', 'Discard Changes', 'Save Changes']);
    });

    // `unsavedChangesMessage()` names the dirty tab(s) via `cancelForm`'s `customMessage` override, so
    // the user knows which tab to look at without opening every one.
    it('names the single dirty tab, on its own line, in the unsaved-changes message', () => {
      group(SystemSecurityTabId.SecurityDefinition).markAsDirty();

      component.onCancel();

      const shown = modalService.show.calls.mostRecent().args[1]?.initialState as { message: string };
      expect(shown.message).toBe(
        'You have unsaved changes in the following tab:<br>Security Parameters<br>Would you like to save your changes before closing this page?'
      );
    });

    it('names every dirty tab, each on its own line, when more than one tab is dirty', () => {
      selectTab(SystemSecurityTabId.SecureComments);
      group(SystemSecurityTabId.SecurityDefinition).markAsDirty();
      group(SystemSecurityTabId.SecureComments).markAsDirty();

      component.onCancel();

      const shown = modalService.show.calls.mostRecent().args[1]?.initialState as { message: string };
      expect(shown.message).toBe(
        'You have unsaved changes in the following tabs:<br>Security Parameters<br>Comments Security Maintenance<br>Would you like to save your changes before closing this page?'
      );
    });

    // CF-005: the pill "X" close runs through the same `cancelForm` call, with the same tab-naming —
    // asserted separately here since it is a different subscription path (`pillCloseEvent`) than
    // `onCancel`'s direct call.
    it('names the dirty tab in the unsaved-changes message shown from the pill close path', () => {
      group(SystemSecurityTabId.SecurityDefinition).markAsDirty();

      (openItemsService.pillCloseEvent as Subject<unknown>).next({ id: component.footerItemIndex, closeDirtyForm: false });

      expect(modalService.show).toHaveBeenCalledTimes(1);
      const shown = modalService.show.calls.mostRecent().args[1]?.initialState as { message: string };
      expect(shown.message).toBe(
        'You have unsaved changes in the following tab:<br>Security Parameters<br>Would you like to save your changes before closing this page?'
      );
    });

    // The footer "X" on an *inactive* pill (navigated away from, not mounted) remounts this screen
    // and leaves `pendingCancelPillIndex` set instead of emitting on `pillCloseEvent` — a third path
    // into the same modal, via the base's `ngAfterViewInit` -> `checkPendingCancel()`.
    it('names the dirty tab in the unsaved-changes message shown when an inactive pill is closed and remounted', () => {
      group(SystemSecurityTabId.SecurityDefinition).markAsDirty();
      // `ngAfterViewInit` -> the base's `setFormStatus()` runs *before* `checkPendingCancel()` and
      // re-syncs `theForm`'s dirty/pristine state from `this.isDirty` (the field a real pill-restore
      // would have populated from session storage) — without this, `markAsPristine()` wipes the
      // `markAsDirty()` above right back out before `cancelForm`'s own `theForm.dirty` gate ever runs.
      component.isDirty = true;
      openItemsService.pendingCancelPillIndex = component.footerItemIndex;

      component.ngAfterViewInit();

      expect(modalService.show).toHaveBeenCalledTimes(1);
      const shown = modalService.show.calls.mostRecent().args[1]?.initialState as { message: string };
      expect(shown.message).toBe(
        'You have unsaved changes in the following tab:<br>Security Parameters<br>Would you like to save your changes before closing this page?'
      );
      expect(openItemsService.pendingCancelPillIndex).toBeNull();
    });

    it('releases every held lock when the user discards', () => {
      selectTab(SystemSecurityTabId.SecureComments);
      selectTab(SystemSecurityTabId.ConfidentialityStatement);
      group(SystemSecurityTabId.SecurityDefinition).markAsDirty();

      component.onCancel();
      resolveCancelModal('Discard');

      expect(systemSecurity.releaseLock).toHaveBeenCalledWith(55);
      expect(systemSecurity.releaseLock).toHaveBeenCalledWith(77);
    });

    // Backing out of the prompt must not be a partial exit: the locks the user still holds have to
    // survive, or the record is unlocked underneath a screen that is still open and still editable.
    it('keeps the locks and stays on the form when the user backs out', () => {
      selectTab(SystemSecurityTabId.SecureComments);
      group(SystemSecurityTabId.SecurityDefinition).markAsDirty();

      component.onCancel();
      resolveCancelModal('Cancel', false);

      expect(systemSecurity.releaseLock).not.toHaveBeenCalled();
      expect(component.closeEvent).toBeNull();
    });

    // Save Changes routes through the base's 10ms `delay` before `saveForm` runs, so the timer has to
    // be wound forward before the save can be asserted; `flush` then drains the base's trailing
    // `setTimeout(…, 0)` so no timer is left in the queue.
    it('saves the dirty tab when the user chooses Save Changes', fakeAsync(() => {
      group(SystemSecurityTabId.SecurityDefinition).markAsDirty();

      component.onCancel();
      resolveCancelModal('Save');
      tick(10);

      expect(systemSecurity.saveSecurityDefinition).toHaveBeenCalledTimes(1);

      flush();
    }));
  });

  describe('help', () => {
    it('exposes one help key that follows the active tab', () => {
      create();
      component.ngOnInit();

      const first = component.activeTabHelpKey();
      selectTab(SystemSecurityTabId.SecureComments);

      expect(component.activeTabHelpKey()).toBe(component.allTabs[1].helpDocumentKey);
      expect(first).toBe(component.allTabs[0].helpDocumentKey);
    });
  });
});
