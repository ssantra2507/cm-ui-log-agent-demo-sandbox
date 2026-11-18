import { Location } from '@angular/common';
import { ChangeDetectorRef, NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormBuilder } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { BehaviorSubject, of, Subject } from 'rxjs';
import { AccessLogAction, MidasFunctions } from 'projects/cm-midas-api';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api/api/core.service';
import { DocumentViewerService } from 'projects/cm-midas-api/api/documentViewer.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { CMValidators } from 'src/cm-core/classes/validators';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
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
import { RuleIndicatorProcessingService } from 'src/cm-services/system-management/rule-indicator-processing.service';
import {
  emptyDeleteState,
  emptyJobQueueState,
  emptyProcessState,
  RuleIndicatorProcessingStorageEntity,
  RuleIndicatorProcessingTabId,
} from './models/rule-indicator-processing-tab';
import { RuleIndicatorProcessingComponent } from './rule-indicator-processing.component';

/**
 * Logic-level shell spec, mirroring `patient-data-management.component.spec.ts`: same `ModuleComponent`
 * base, the template is overridden to '' so the tabs never render (and the `viewChild` queries stay empty —
 * exactly the "tab not yet mounted" case the sibling switch must also handle).
 */
describe('RuleIndicatorProcessingComponent (T6 shell)', () => {
  let fixture: ComponentFixture<RuleIndicatorProcessingComponent>;
  let component: RuleIndicatorProcessingComponent;
  let auth: jasmine.SpyObj<AuthenticationService>;
  let patientService: jasmine.SpyObj<PatientService>;
  let openItems: jasmine.SpyObj<OpenitemsService>;
  let accessLog: jasmine.SpyObj<AccessLogService>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let router: jasmine.SpyObj<Router>;
  let location: jasmine.SpyObj<Location>;
  let ripService: jasmine.SpyObj<RuleIndicatorProcessingService>;
  let helpService: jasmine.SpyObj<HelpService>;
  let pillCloseEvent: Subject<{ id: number; closeDirtyForm?: boolean }>;
  let pillTabSwitch: Subject<string>;
  let levels: Record<string, number | undefined>;
  let functionCode: MidasFunctions;

  // `afterAction` persists the pill to the real sessionStorage; keep tests independent of each other.
  afterEach(() => sessionStorage.clear());

  beforeEach(() => {
    sessionStorage.clear();
    levels = { STP: 0, STPW: 0 };
    functionCode = MidasFunctions.STP;
    patientService = jasmine.createSpyObj('PatientService', ['clearPatient', 'getPatDemo']);
    auth = jasmine.createSpyObj('AuthenticationService', ['isUserLoggedIn', 'getSubLevelSecurityLevelForFunction'], {
      loggedIn: true,
      loggingOut: false,
    });
    auth.isUserLoggedIn.and.returnValue(true);
    auth.getSubLevelSecurityLevelForFunction.and.callFake((code: MidasFunctions) => levels[code]);

    pillCloseEvent = new Subject();
    pillTabSwitch = new Subject();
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
        'setItemKey',
        'cameFromWorklist',
        'getTraversalIndex',
        'getPreviousAvailablePill',
        'markTraversal',
      ],
      { pillCloseEvent, pillTabSwitch, notifyPillEvent: new Subject(), accessArray: [], loadAction: null }
    );
    openItems.getItemList.and.returnValue([]);
    openItems.registerItem.and.returnValue(0);
    openItems.getItemIndexByProp.and.returnValue(-1);
    openItems.getTraversalIndex.and.returnValue(-1);
    openItems.getPreviousAvailablePill.and.returnValue(-1);
    openItems.getItemProp.and.returnValue(null);
    openItems.getItem.and.returnValue({ componentKey: 'STP' } as never);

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
    modalService.show.and.returnValue({ content: {}, hide: () => undefined, onHidden: new Subject() } as unknown as BsModalRef);

    router = jasmine.createSpyObj('Router', ['navigate', 'parseUrl', 'serializeUrl'], {
      events: new Subject(),
      routeReuseStrategy: { shouldReuseRoute: () => true },
      url: '/rule-indicator-processing/STP',
    });
    router.parseUrl.and.callFake(
      () => ({ root: { children: { primary: { segments: [{ path: 'rule-indicator-processing' }, { path: 'STP' }] } } } }) as never
    );
    // Matched parse/serialize pair so the URL rewrite genuinely round-trips (angular-test-runner memory).
    router.serializeUrl.and.callFake(((tree: { root: { children: { primary: { segments: { path: string }[] } } } }) =>
      `/${tree.root.children.primary.segments.map((s) => s.path).join('/')}`) as never);
    location = jasmine.createSpyObj('Location', ['replaceState']);

    ripService = jasmine.createSpyObj('RuleIndicatorProcessingService', ['lookupSet', 'loadMonthsToRefreshWeekly', 'clearCaches'], {
      monthsToRefreshWeekly: signal<string | null>('3'),
    });
    ripService.lookupSet.and.returnValue(of(true));
    ripService.loadMonthsToRefreshWeekly.and.returnValue(of('3'));
    helpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);

    const rulesService = jasmine.createSpyObj('RulesService', [
      'setValidationDisplayStatus',
      'setclikedsaveformStatus',
      'setclickedcancelformStatus',
      'getInterQualValue',
    ]);
    rulesService.getInterQualValue.and.returnValue(new Subject());

    TestBed.configureTestingModule({
      imports: [RuleIndicatorProcessingComponent],
      providers: [
        { provide: AuthenticationService, useValue: auth },
        { provide: PatientService, useValue: patientService },
        { provide: UntypedFormBuilder, useValue: new UntypedFormBuilder() },
        { provide: Router, useValue: router },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: (key: string) => (key === 'FunctionCode' ? functionCode : null) } } },
        },
        { provide: ToastrService, useValue: jasmine.createSpyObj('ToastrService', ['success', 'error']) },
        { provide: BsModalService, useValue: modalService },
        { provide: OpenitemsService, useValue: openItems },
        CMValidators,
        { provide: LockingService, useValue: jasmine.createSpyObj('LockingService', ['removeLock']) },
        {
          provide: CoreService,
          useValue: jasmine.createSpyObj('CoreService', ['getSecureComment'], {
            countOfDocument: signal(false),
            listOfDocument: signal(null),
          }),
        },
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
        { provide: HelpService, useValue: helpService },
        { provide: ToastNotificationService, useValue: jasmine.createSpyObj('ToastNotificationService', ['genericToast']) },
        { provide: RuleIndicatorProcessingService, useValue: ripService },
        { provide: Location, useValue: location },
        { provide: ChangeDetectorRef, useValue: { detectChanges: jasmine.createSpy(), markForCheck: jasmine.createSpy() } },
        { provide: ApiCoreService, useValue: jasmine.createSpyObj('ApiCoreService', ['addAccessLog', 'getSiteParameter']) },
        { provide: BsModalRef, useValue: { hide: jasmine.createSpy('hide') } },
        { provide: DictionaryService, useValue: jasmine.createSpyObj('DictionaryService', ['getDictionary']) },
        { provide: EncounterService, useValue: jasmine.createSpyObj('EncounterService', ['getEncounter']) },
        { provide: DocumentViewerService, useValue: jasmine.createSpyObj('DocumentViewerService', ['addDocumentToDocList']) },
        {
          provide: DocumentService,
          useValue: (() => {
            const documentService = jasmine.createSpyObj('DocumentService', ['documentCount', 'documentGenerateList']);
            documentService.documentCount.and.returnValue(of(0));
            documentService.documentGenerateList.and.returnValue(of({ Items: [] } as never));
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
          useValue: jasmine.createSpyObj('UIControlComponentService', ['clearUIControlList', 'addUIControl', 'getUIControlList']),
        },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    });
    TestBed.overrideComponent(RuleIndicatorProcessingComponent, { set: { template: '', imports: [], styles: [] } });
  });

  const create = (launch: MidasFunctions = MidasFunctions.STP) => {
    functionCode = launch;
    fixture = TestBed.createComponent(RuleIndicatorProcessingComponent);
    component = fixture.componentInstance;
    component.ngOnInit();
    return component;
  };

  const tabIds = () => component.accessibleTabs().map((t) => t.id);

  describe('init', () => {
    it('clears the patient context (CF-030) and reads the launch code from the route', () => {
      create(MidasFunctions.STPW);
      expect(patientService.clearPatient).toHaveBeenCalled();
      expect(component.functionCode).toBe(MidasFunctions.STPW);
    });

    it('preps the session lookups and reads the weekly site parameter', () => {
      create();
      expect(ripService.lookupSet).toHaveBeenCalled();
      expect(ripService.loadMonthsToRefreshWeekly).toHaveBeenCalled();
    });

    it('opens STP on Indicator Summaries and STPW on Worklists (D-26)', () => {
      create(MidasFunctions.STP);
      expect(component.launchProcess).toBe('IndicatorSummaries');
      expect(component.launchQueue).toBe('RunTonight');
      create(MidasFunctions.STPW);
      expect(component.launchProcess).toBe('Worklists');
      expect(component.activeTabId()).toBe(RuleIndicatorProcessingTabId.Process);
    });

    it('logs one entry Access on a fresh open, zeroing the patient fields', () => {
      create();
      expect(accessLog.addAuditLog).toHaveBeenCalledTimes(1);
      const log = accessLog.addAuditLog.calls.mostRecent().args[0];
      expect(log.Action).toBe(AccessLogAction.Access);
      expect(log.FunctionCode).toBe(MidasFunctions.STP);
      expect(log.GenericID).toBe(MidasFunctions.STP);
      expect(log.PatientOID).toBe(0);
      expect(log.EncounterOID).toBe(0);
      expect(component.AccessLogID).toBe(41);
    });

    it('does not log Access again on a pill restore', () => {
      openItems.getItemIndexByProp.and.returnValue(0);
      create();
      expect(accessLog.addAuditLog).not.toHaveBeenCalled();
    });
  });

  describe('access (T0.14)', () => {
    it('STPW only: WORKLIST RULES and Delete Entries', () => {
      levels = { STP: undefined, STPW: 0 };
      create(MidasFunctions.STPW);
      expect(component.visibleGroups()).toEqual(['WorklistRules']);
      expect(tabIds()).toContain(RuleIndicatorProcessingTabId.DeleteEntries);
    });

    it('STP only: INDICATORS and no Delete Entries', () => {
      levels = { STP: 0, STPW: undefined };
      create(MidasFunctions.STP);
      expect(component.visibleGroups()).toEqual(['Indicators']);
      expect(tabIds()).not.toContain(RuleIndicatorProcessingTabId.DeleteEntries);
      expect(component.launchProcess).toBe('IndicatorSummaries');
    });

    it('a non-full sub-level makes that group view-only; Start stays actionable while another code is full', () => {
      levels = { STP: 1, STPW: 0 };
      create();
      expect(component.readOnlyGroups()).toEqual(['Indicators']);
      expect(component.startReadOnly()).toBeFalse();
      levels = { STP: 1, STPW: 2 };
      create();
      expect(component.startReadOnly()).toBeTrue();
      expect(component.deleteReadOnly()).toBeTrue();
    });
  });

  describe('pill state', () => {
    it('round-trips getDataToStore → assignDataFromStorage', () => {
      create();
      const process = emptyProcessState('Focus');
      process.rowsByOption.Focus = [{ term: { OID: 2, Code: 'F', Name: 'F' }, start: '02/01/2026', end: '02/28/2026', monthsBack: '' }];
      component.onProcessStateChange(process);
      component.onStartStateChange({ jobType: 'W', monthsBack: '4', monthsBackSubmitted: false });
      const stored = (component as unknown as { getDataToStore(): RuleIndicatorProcessingStorageEntity }).getDataToStore();

      create();
      (component as unknown as { assignDataFromStorage(s: RuleIndicatorProcessingStorageEntity): void }).assignDataFromStorage(stored);
      expect(component.restoredProcessState.selectedOption).toBe('Focus');
      expect(component.restoredProcessState.rowsByOption.Focus.length).toBe(1);
      expect(component.restoredStartState).toEqual({ jobType: 'W', monthsBack: '4', monthsBackSubmitted: false });
    });

    it('rejects a stored tab the user cannot see (STP-only user, stored Delete Entries)', () => {
      levels = { STP: 0, STPW: undefined };
      create();
      (component as unknown as { assignDataFromStorage(s: Partial<RuleIndicatorProcessingStorageEntity>): void }).assignDataFromStorage({
        theData: { OID: 0 },
        activeTabId: RuleIndicatorProcessingTabId.DeleteEntries,
      });
      expect(component.activeTabId()).toBe(RuleIndicatorProcessingTabId.Process);
    });

    it('coerces tampered stored state', () => {
      create();
      (component as unknown as { assignDataFromStorage(s: unknown): void }).assignDataFromStorage({
        theData: { OID: 0, start: { jobType: 'Z', monthsBack: '77' }, deleteEntries: { selectedOption: 'Bad', rowsByOption: { Focus: [{ OID: 'x' }] } } },
        activeTabId: 'Nope',
      });
      expect(component.restoredStartState).toEqual({ jobType: 'D', monthsBack: '', monthsBackSubmitted: false });
      expect(component.restoredDeleteState.selectedOption).toBe('Worklists');
      // An unresolvable term no longer drops the whole row (AB — it used to silently discard rows whose
      // dictionary term was blanked, dates and all): it coerces to a safe blank-term placeholder instead.
      expect(component.restoredDeleteState.rowsByOption.Focus).toEqual([{ OID: 0, Code: '', Name: '' }]);
    });
  });

  describe('dirty union', () => {
    it('marks the pill dirty for drafts and explicitly clears it afterwards', () => {
      create();
      const process = emptyProcessState();
      process.rowsByOption.Worklists = [{ term: { OID: 1, Code: '', Name: 'W' }, start: '', end: '', monthsBack: '' }];
      component.onProcessStateChange(process);
      expect(openItems.setItemIsDirty).toHaveBeenCalledWith(0, true);
      component.onProcessStateChange(emptyProcessState());
      expect(openItems.setItemIsDirty).toHaveBeenCalledWith(0, false);
    });

    it('counts Modify edits and Delete rows but never the Start tab', () => {
      create();
      component.onStartStateChange({ jobType: 'W', monthsBack: '3', monthsBackSubmitted: false });
      expect(component.isDirty).toBeFalse();
      const queue = emptyJobQueueState();
      queue.editedOptions = ['Focus'];
      queue.draftsByOption.Focus = { primary: [{ term: { OID: 1, Code: '', Name: 'F' }, start: '', end: '', monthsBack: '' }], secondary: [] };
      component.onJobQueueStateChange(queue);
      expect(component.isDirty).toBeTrue();
      component.onJobQueueStateChange(emptyJobQueueState());
      const del = emptyDeleteState();
      del.rowsByOption.Focus = [{ OID: 3, Code: '', Name: 'F' }];
      component.onDeleteStateChange(del);
      expect(component.isDirty).toBeTrue();
    });
  });

  describe('actions and audit (T13, user feedback — a new, self-contained log pair per action, Create/Modify/Access by section)', () => {
    const lastLog = () => accessLog.addAuditLog.calls.mostRecent().args[0];
    // Every Create/Modify action is a self-contained pair (user feedback, mirroring
    // `IndicatorProfileDefinitionComponent.logDelete()`): an Access entry (OID 0) opens a fresh row, then
    // the real action closes that SAME pair's own row (OID = whatever the entry call returned) — never the
    // page's own `AccessLogID`, which was the "override" bug (every action updated that one shared row).
    const expectPair = (action: AccessLogAction, functionCode: MidasFunctions, callIndexOffset: number) => {
      const entryCall = accessLog.addAuditLog.calls.argsFor(callIndexOffset)[0];
      const exitCall = accessLog.addAuditLog.calls.argsFor(callIndexOffset + 1)[0];
      expect(entryCall.Action).toBe(AccessLogAction.Access);
      expect(entryCall.OID).toBe(0);
      expect(exitCall.Action).toBe(action);
      expect(exitCall.FunctionCode).toBe(functionCode);
      expect(exitCall.OID).toBe(41);
    };

    it('Process: posts a fresh Create pair under STPW for Worklist Rules and under STP for Indicators, every time — never just the first', () => {
      create();
      accessLog.addAuditLog.calls.reset();
      component.onProcessSucceeded('WorklistRules');
      expect(component.queueStale()).toBeTrue();
      expect(accessLog.addAuditLog).toHaveBeenCalledTimes(2);
      expectPair(AccessLogAction.Create, MidasFunctions.STPW, 0);

      component.onProcessSucceeded('Indicators');
      expect(accessLog.addAuditLog).toHaveBeenCalledTimes(4);
      expectPair(AccessLogAction.Create, MidasFunctions.STP, 2);

      component.onQueueLoaded();
      expect(component.queueStale()).toBeFalse();
    });

    it('Process failure also posts a fresh Create pair, same as success', () => {
      create();
      accessLog.addAuditLog.calls.reset();
      component.onProcessFailed('Indicators');
      expect(accessLog.addAuditLog).toHaveBeenCalledTimes(2);
      expectPair(AccessLogAction.Create, MidasFunctions.STP, 0);
    });

    it('Modify: posts a fresh Modify pair under the processed section\'s function code, success and failure alike', () => {
      create();
      accessLog.addAuditLog.calls.reset();
      component.onModifySucceeded('WorklistRules');
      expectPair(AccessLogAction.Modify, MidasFunctions.STPW, 0);
      component.onModifyFailed('Indicators');
      expect(accessLog.addAuditLog).toHaveBeenCalledTimes(4);
      expectPair(AccessLogAction.Modify, MidasFunctions.STP, 2);
    });

    it('Delete: always posts a fresh Modify pair (not Delete) under STPW, since it never touches Indicators', () => {
      create();
      accessLog.addAuditLog.calls.reset();
      component.onDeleteSucceeded();
      expectPair(AccessLogAction.Modify, MidasFunctions.STPW, 0);
      component.onDeleteFailed();
      expect(accessLog.addAuditLog).toHaveBeenCalledTimes(4);
      expectPair(AccessLogAction.Modify, MidasFunctions.STPW, 2);
    });

    it('Start Job: posts a fresh Create pair under the page\'s own launch function code, success and failure alike', () => {
      create(MidasFunctions.STPW);
      accessLog.addAuditLog.calls.reset();
      component.onJobStarted();
      expectPair(AccessLogAction.Create, MidasFunctions.STPW, 0);
      component.onJobStartFailed();
      expect(accessLog.addAuditLog).toHaveBeenCalledTimes(4);
      expectPair(AccessLogAction.Create, MidasFunctions.STPW, 2);
    });

    it('Stop Job: posts a fresh Modify pair under the page\'s own launch function code, success and failure alike', () => {
      create(MidasFunctions.STPW);
      accessLog.addAuditLog.calls.reset();
      component.onJobStopped();
      expectPair(AccessLogAction.Modify, MidasFunctions.STPW, 0);
      component.onJobStopFailed();
      expect(accessLog.addAuditLog).toHaveBeenCalledTimes(4);
      expectPair(AccessLogAction.Modify, MidasFunctions.STPW, 2);
    });

    it('two Process actions never share an OID with each other or with the page-open entry log', () => {
      create();
      accessLog.addAuditLog.calls.reset();
      accessLog.addAuditLog.and.returnValues(of(101), of(101), of(202), of(202));
      component.onProcessSucceeded('WorklistRules');
      component.onProcessSucceeded('Indicators');
      const exits = [accessLog.addAuditLog.calls.argsFor(1)[0], accessLog.addAuditLog.calls.argsFor(3)[0]];
      expect(exits[0].OID).toBe(101);
      expect(exits[1].OID).toBe(202);
      expect(exits[0].OID).not.toBe(exits[1].OID);
      accessLog.addAuditLog.and.returnValue(of(41));
    });

    it('a tab click posts its own Access row, closed straight away (AB#1778958), every time', () => {
      create();
      accessLog.addAuditLog.calls.reset();
      component.onTabSelect({ detail: { name: 'Modify Job Queue' } });
      // Entry (Access, OID 0), then the exit on the id it returned. The exit is built as `Cancel`, which the
      // real AccessLogService turns into an Access / Data Saved No exit; this spec's service is a stub.
      expect(accessLog.addAuditLog).toHaveBeenCalledTimes(2);
      expect(accessLog.addAuditLog.calls.argsFor(0)[0].Action).toBe(AccessLogAction.Access);
      expect(lastLog().Action).toBe(AccessLogAction.Cancel);
      expect(lastLog().OID).toBe(41);
      component.onTabSelect({ detail: { name: 'Process' } });
      expect(accessLog.addAuditLog).toHaveBeenCalledTimes(4);
      expect(accessLog.addAuditLog.calls.argsFor(2)[0].Action).toBe(AccessLogAction.Access);
      expect(lastLog().Action).toBe(AccessLogAction.Cancel);
    });

    it('cleanupPage clears the caches and purges the pill without releasing any lock (T0.13)', () => {
      create();
      component.cleanupPage();
      expect(ripService.clearCaches).toHaveBeenCalled();
      expect(openItems.removeItem).toHaveBeenCalledWith(0);
      expect(TestBed.inject(LockingService).removeLock).not.toHaveBeenCalled();
    });
  });

  describe('close gate', () => {
    it('closes with no prompt when nothing is dirty', () => {
      create();
      component.onCancel();
      expect(modalService.show).not.toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalled();
      expect(ripService.clearCaches).toHaveBeenCalled();
    });

    it('does not name the tab in the base Unsaved-Changes modal when only one tab is dirty (user feedback — the tab is already the one on screen)', () => {
      create();
      const process = emptyProcessState();
      process.indicatorRows = [{ term: { OID: 4, Code: '', Name: 'I' }, start: '', end: '', monthsBack: '' }];
      component.onProcessStateChange(process);
      component.onCancel();
      const options = modalService.show.calls.mostRecent().args[1] as { initialState: { message: string } };
      expect(options.initialState.message).not.toContain('Process');
      expect(options.initialState.message).not.toContain('You have unsaved changes.');
      expect(options.initialState.message).toContain('Would you like to save your changes before closing this page?');
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('raises the multi-tab warning naming every dirty tab, once', () => {
      create();
      const process = emptyProcessState();
      process.rowsByOption.Worklists = [{ term: { OID: 1, Code: '', Name: 'W' }, start: '', end: '', monthsBack: '' }];
      component.onProcessStateChange(process);
      const del = emptyDeleteState();
      del.rowsByOption.Focus = [{ OID: 3, Code: '', Name: 'F' }];
      component.onDeleteStateChange(del);
      component.onCancel();
      expect(modalService.show).toHaveBeenCalledTimes(1);
      const [type, options] = modalService.show.calls.mostRecent().args as [unknown, { initialState: { message: string } }];
      expect(type).toBe(MessageComponent);
      expect(options.initialState.message).toContain('Process');
      expect(options.initialState.message).toContain('Delete Entries');
      modalService.getModalsCount.and.returnValue(1);
      component.onCancel();
      expect(modalService.show).toHaveBeenCalledTimes(1);
    });

    it('the pill X runs the same gate (CF-005)', () => {
      create();
      pillCloseEvent.next({ id: 0 });
      expect(router.navigate).toHaveBeenCalled();
    });

    it('still shows the Unsaved-Changes modal when the dirty tab is already showing a warning (user feedback — focusTab() alone is a no-op on the already-active tab, so Cancel used to do nothing)', () => {
      create(); // defaults to the Process tab active (per the "tab/code mapping" suite below)
      spyOn(component as never, 'processTab').and.returnValue({
        hasValidationError: () => true,
        revealErrors: () => undefined,
      } as never);
      const process = emptyProcessState();
      process.rowsByOption.Worklists = [{ term: { OID: 1, Code: '', Name: 'W' }, start: '', end: '', monthsBack: '' }];
      component.onProcessStateChange(process);
      component.onCancel();
      expect(modalService.show).toHaveBeenCalled();
      const [type, options] = modalService.show.calls.mostRecent().args as [unknown, { initialState: { message: string } }];
      expect(type).toBe(MessageComponent);
      expect(options.initialState.message).not.toContain('Process');
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('Save Changes submits nothing and does not close the pill while a dirty tab is still invalid', () => {
      create();
      const submitDirect = jasmine.createSpy('submitDirect');
      spyOn(component as never, 'processTab').and.returnValue({
        hasValidationError: () => true,
        revealErrors: () => undefined,
        submitDirect,
      } as never);
      modalService.show.and.returnValue({
        content: { formsaved: true, value: 'save' },
        hide: () => undefined,
        onHidden: of(undefined),
      } as unknown as BsModalRef);
      const process = emptyProcessState();
      process.rowsByOption.Worklists = [{ term: { OID: 1, Code: '', Name: 'W' }, start: '', end: '', monthsBack: '' }];
      component.onProcessStateChange(process);
      component.onCancel();
      expect(submitDirect).not.toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
      expect(ripService.clearCaches).not.toHaveBeenCalled();
    });

    // AB (user feedback): Save Changes used to close the pill (leavePage → router.navigate) once every
    // dirty tab submitted successfully. It no longer does — the pill stays open on the page, same as a
    // plain footer-button Process/Modify/Delete leaves the pill open; each tab's own success toast is
    // the user's feedback that the submit happened.
    it('Save Changes submits every dirty tab and keeps the pill open once every dirty tab is valid', () => {
      create();
      const submitDirect = jasmine.createSpy('submitDirect').and.callFake(() => component.onTabSettled());
      spyOn(component as never, 'processTab').and.returnValue({
        hasValidationError: () => false,
        revealErrors: () => undefined,
        submitDirect,
      } as never);
      modalService.show.and.returnValue({
        content: { formsaved: true, value: 'save' },
        hide: () => undefined,
        onHidden: of(undefined),
      } as unknown as BsModalRef);
      const process = emptyProcessState();
      process.rowsByOption.Worklists = [{ term: { OID: 1, Code: '', Name: 'W' }, start: '', end: '', monthsBack: '' }];
      component.onProcessStateChange(process);
      component.onCancel();
      expect(submitDirect).toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
      expect(ripService.clearCaches).not.toHaveBeenCalled();
    });

    // AB: exercises the mid-sequence branch of onTabSettled()/advanceSequentialSave() directly — two
    // dirty tabs must both submit, one after another, and the pill still stays open once the queue
    // (not just a single tab) fully drains.
    it('Save Changes walks every dirty tab in sequence, then keeps the pill open once the whole queue drains', () => {
      create();
      const processSubmitDirect = jasmine.createSpy('processSubmitDirect').and.callFake(() => component.onTabSettled());
      const deleteSubmitDirect = jasmine.createSpy('deleteSubmitDirect').and.callFake(() => component.onTabSettled());
      spyOn(component as never, 'processTab').and.returnValue({
        hasValidationError: () => false,
        revealErrors: () => undefined,
        submitDirect: processSubmitDirect,
      } as never);
      spyOn(component as never, 'deleteTab').and.returnValue({
        hasValidationError: () => false,
        revealErrors: () => undefined,
        submitDirect: deleteSubmitDirect,
      } as never);
      modalService.show.and.returnValue({
        content: { formsaved: true, value: 'save' },
        hide: () => undefined,
        onHidden: of(undefined),
      } as unknown as BsModalRef);
      const process = emptyProcessState();
      process.rowsByOption.Worklists = [{ term: { OID: 1, Code: '', Name: 'W' }, start: '', end: '', monthsBack: '' }];
      component.onProcessStateChange(process);
      const del = emptyDeleteState();
      del.rowsByOption.Focus = [{ OID: 3, Code: '', Name: 'F' }];
      component.onDeleteStateChange(del);
      component.onCancel();
      expect(processSubmitDirect).toHaveBeenCalledTimes(1);
      expect(deleteSubmitDirect).toHaveBeenCalledTimes(1);
      expect(router.navigate).not.toHaveBeenCalled();
      expect(ripService.clearCaches).not.toHaveBeenCalled();
    });
  });

  describe('sibling code switch (CF-035)', () => {
    it('focuses Process on the STPW option and re-keys the pill instead of opening a second one', () => {
      create(MidasFunctions.STP);
      const registered = openItems.registerItem.calls.count();
      pillTabSwitch.next(MidasFunctions.STPW);
      expect(component.launchProcess).toBe('Worklists');
      expect(component.activeTabId()).toBe(RuleIndicatorProcessingTabId.Process);
      expect(component.functionCode).toBe(MidasFunctions.STPW);
      expect(openItems.setItemKey).toHaveBeenCalledWith(0, MidasFunctions.STPW);
      expect(location.replaceState).toHaveBeenCalledWith('/rule-indicator-processing/STPW');
      expect(openItems.registerItem.calls.count()).toBe(registered);
    });
  });

  describe('help (T0.19)', () => {
    it('picks the topic from the active option group', () => {
      create(MidasFunctions.STPW);
      component.onProcessStateChange(emptyProcessState('IndicatorSummaries'));
      component.onHelpRequested();
      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('Section 3:Indicator Processing');
      component.onProcessStateChange(emptyProcessState('Focus'));
      component.onHelpRequested();
      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('Section 3:Worklist/Rule Processing');
    });
  });
});
