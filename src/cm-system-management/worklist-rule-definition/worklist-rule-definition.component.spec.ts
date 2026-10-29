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
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { DocumentService } from 'src/cm-services/core/document.service';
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
import {
  SmarTrackRulesDetail,
  WorklistRuleDefinitionApiService,
} from 'src/cm-services/system-management/worklist-rule-definition-api.service';
import { nestConditions } from './models/condition-tree';
import { WRD_MESSAGES } from './models/worklist-rule-definition.constants';
import { WorklistRuleDefinitionStorageEntity } from './models/worklist-rule-definition.model';
import { WorklistRuleDefinitionComponent } from './worklist-rule-definition.component';

/**
 * Shell spec (T15g), PDM / User Definition / Rule & Indicator Processing pattern: the template is
 * overridden to '' so the logic runs without the Alloy components. Dialogs are answered from a queue: each
 * `modalService.show` takes the next answer (`'ok'` when the queue is empty); `'no'` / `'cancel'` close the
 * dialog without a confirm (CF-008 `null`).
 */
describe('WorklistRuleDefinitionComponent (T15 shell)', () => {
  let fixture: ComponentFixture<WorklistRuleDefinitionComponent>;
  let component: WorklistRuleDefinitionComponent;
  let auth: jasmine.SpyObj<AuthenticationService>;
  let patientService: jasmine.SpyObj<PatientService>;
  let openItems: jasmine.SpyObj<OpenitemsService>;
  let accessLog: jasmine.SpyObj<AccessLogService>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let router: jasmine.SpyObj<Router>;
  let api: jasmine.SpyObj<WorklistRuleDefinitionApiService>;
  let apiCore: jasmine.SpyObj<ApiCoreService>;
  let dictionaryService: jasmine.SpyObj<DictionaryService>;
  let coreService: jasmine.SpyObj<CoreService>;
  let toast: jasmine.SpyObj<ToastNotificationService>;
  let pillCloseEvent: Subject<{ id: number; closeDirtyForm?: boolean }>;
  let answers: string[];
  let shownMessages: string[];
  let stored: WorklistRuleDefinitionStorageEntity | null;

  const loadedRule = (patch: Partial<SmarTrackRulesDetail> = {}): SmarTrackRulesDetail => ({
    OID: 5,
    Name: 'Readmits',
    Code: 'READM',
    TypeOfRule: 'Worklist',
    MonitorType: 'MonitorEncounters',
    TargetTable: { OID: 116 },
    SampleRate: '100',
    Active: true,
    WorklistText: 'Readmissions',
    DefaultFunction: { OID: 8, Name: 'HCM' },
    Reviewer: { OID: 3, Name: 'Reviewer' },
    LockID: 900,
    LockMessage: '',
    QualifyingConditions: [{ Variable: { OID: 1, Name: 'A' }, LogicalOperator: 'And' }],
    ...patch,
  });

  afterEach(() => sessionStorage.clear());

  beforeEach(() => {
    sessionStorage.clear();
    answers = [];
    shownMessages = [];
    stored = null;
    patientService = jasmine.createSpyObj('PatientService', ['clearPatient', 'getPatDemo']);
    auth = jasmine.createSpyObj(
      'AuthenticationService',
      ['isUserLoggedIn', 'hasFunctionOrWorklistFunctionSecurity', 'getSessionId', 'getUser'],
      { loggedIn: true, loggingOut: false }
    );
    auth.isUserLoggedIn.and.returnValue(true);
    auth.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
    auth.getSessionId.and.returnValue(4711);
    auth.getUser.and.returnValue({ OID: 12 } as never);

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
        'cameFromWorklist',
        'getTraversalIndex',
        'getPreviousAvailablePill',
        'markTraversal',
      ],
      { pillCloseEvent, pillTabSwitch: new Subject(), notifyPillEvent: new Subject(), accessArray: [], loadAction: null }
    );
    openItems.getItemList.and.returnValue([]);
    openItems.registerItem.and.returnValue(0);
    openItems.getItemIndexByProp.and.returnValue(-1);
    openItems.getTraversalIndex.and.returnValue(-1);
    openItems.getPreviousAvailablePill.and.returnValue(-1);
    openItems.getItemProp.and.returnValue(null);
    openItems.getItem.and.returnValue({ componentKey: 'STDW' } as never);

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
      url: '/worklist-rule-definition/STDW',
    });

    api = jasmine.createSpyObj('WorklistRuleDefinitionApiService', [
      'getRule',
      'getRuleReadOnly',
      'save',
      'deleteRule',
      'copyRule',
      'newCondition',
      'validateCondition',
      'isTitleDuplicate',
      'focusCheck',
      'checkVirtualWorklist',
      'isVirtualWorklistEnabled',
      'isProcessFocus',
      'sessionPrep',
      'checkCodeDuplicate',
      'isNameDuplicate',
      'employeeEmailCheck',
      'providerEmailCheck',
    ]);
    api.sessionPrep.and.returnValue(of(true));
    api.isVirtualWorklistEnabled.and.returnValue(of(true));
    api.getRule.and.returnValue(of(loadedRule()));
    api.getRuleReadOnly.and.returnValue(of(loadedRule({ LockID: 0 })));
    api.isNameDuplicate.and.returnValue(of(false));
    api.isTitleDuplicate.and.returnValue(of(false));
    api.checkCodeDuplicate.and.returnValue(of(''));
    api.checkVirtualWorklist.and.returnValue(of(''));
    api.focusCheck.and.returnValue(of(false));
    api.employeeEmailCheck.and.returnValue(of({ HasEmail: true }));
    api.providerEmailCheck.and.returnValue(of({ HasEmail: true }));
    api.save.and.returnValue(of({ OID: 5 }));
    api.deleteRule.and.returnValue(of({}));

    apiCore = jasmine.createSpyObj('ApiCoreService', ['unlock', 'addAccessLog', 'getSiteParameter']);
    apiCore.unlock.and.returnValue(of(true) as never);
    dictionaryService = jasmine.createSpyObj('DictionaryService', ['getAutoAssignCode', 'cancelAutoAssignCode', 'getDictionary']);
    dictionaryService.getAutoAssignCode.and.returnValue(of('NEW01'));
    dictionaryService.cancelAutoAssignCode.and.returnValue(of(''));
    coreService = jasmine.createSpyObj('CoreService', ['getSecureComment'], {
      countOfDocument: signal(false),
      listOfDocument: signal(null),
    });
    coreService.getSecureComment.and.returnValue(of({ Secured: true }) as never);
    toast = jasmine.createSpyObj('ToastNotificationService', ['genericToast', 'successToast']);

    const rulesService = jasmine.createSpyObj('RulesService', [
      'setValidationDisplayStatus',
      'setclikedsaveformStatus',
      'setclickedcancelformStatus',
      'getInterQualValue',
    ]);
    rulesService.getInterQualValue.and.returnValue(new Subject());

    TestBed.configureTestingModule({
      imports: [WorklistRuleDefinitionComponent],
      providers: [
        { provide: AuthenticationService, useValue: auth },
        { provide: PatientService, useValue: patientService },
        { provide: UntypedFormBuilder, useValue: new UntypedFormBuilder() },
        { provide: Router, useValue: router },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: (key: string) => (key === 'FunctionCode' ? MidasFunctions.STDW : null) } } },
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
        { provide: HelpService, useValue: jasmine.createSpyObj('HelpService', ['loadHelpDocument']) },
        { provide: ToastNotificationService, useValue: toast },
        { provide: WorklistRuleDefinitionApiService, useValue: api },
        { provide: Location, useValue: jasmine.createSpyObj('Location', ['replaceState']) },
        { provide: ChangeDetectorRef, useValue: { detectChanges: jasmine.createSpy(), markForCheck: jasmine.createSpy() } },
        { provide: ApiCoreService, useValue: apiCore },
        { provide: BsModalRef, useValue: { hide: jasmine.createSpy('hide') } },
        { provide: DictionaryService, useValue: dictionaryService },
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
    TestBed.overrideComponent(WorklistRuleDefinitionComponent, { set: { template: '', imports: [], styles: [] } });
  });

  const create = (): WorklistRuleDefinitionComponent => {
    fixture = TestBed.createComponent(WorklistRuleDefinitionComponent);
    component = fixture.componentInstance;
    if (stored) {
      openItems.getItemIndexByProp.and.returnValue(0);
      spyOn(component, 'getStoredData').and.returnValue(stored);
    }
    component.ngOnInit();
    return component;
  };

  const c = () => component['c'];
  const openRule = (rule: SmarTrackRulesDetail = loadedRule()) => {
    api.getRule.and.returnValue(of(rule));
    component.ruleToEditControl.setValue({ OID: rule.OID, Name: rule.Name, Code: '' });
  };
  const newWorklist = () => {
    component.onNewRuleSelected({ detail: 'Worklist' } as CustomEvent<string>);
    c().Description.setValue('My rule');
    c().Title.setValue('My title');
    c().Monitor.setValue('Encounter');
    c().AccessFunction.setValue({ OID: 8, Name: 'HCM', Code: '' });
    c().AssignTo.setValue({ OID: 3, Name: 'Reviewer', Code: '' });
    component['syncFormSignal']();
  };

  describe('T15a — init, lock, pill', () => {
    it('clears the patient (CF-030), preps the session lookups, reads the VWL switch and the secure-comment flag', () => {
      create();
      expect(patientService.clearPatient).toHaveBeenCalled();
      expect(api.sessionPrep).toHaveBeenCalledTimes(1);
      expect(api.isVirtualWorklistEnabled).toHaveBeenCalled();
      expect(component.vwlEnabled()).toBeTrue();
      expect(coreService.getSecureComment).toHaveBeenCalledWith('SMARTRACKRULES.INSTRUCTIONS');
      expect(component.secureInstructions()).toBeTrue();
      expect(component.secureOverride).toBeTrue();
      expect(component.functionCode).toBe(MidasFunctions.STDW);
      expect(accessLog.addAuditLog).not.toHaveBeenCalled();
      expect(component.editing()).toBeFalse();
    });

    it('New Rule reserves a code through getassignedcode and starts a Worklist rule', () => {
      create();
      component.onNewRuleSelected({ detail: 'Worklist' } as CustomEvent<string>);
      expect(dictionaryService.getAutoAssignCode).toHaveBeenCalledWith('SmarTrackRules_136');
      expect(component.ruleType()).toBe('Worklist');
      expect(c().Code.value).toBe('NEW01');
      expect(c().SampleRate.value).toBe('100');
      expect(c().Active.value).toBeTrue();
      expect(component.pageTitle()).toBe('Worklist / Rule Definition - Worklist');
      expect(accessLog.addAuditLog).not.toHaveBeenCalled();
    });

    it('Rule to Edit takes the lock with GET {oid}, logs Access once with the rule Code', () => {
      create();
      openRule();
      expect(api.getRule).toHaveBeenCalledWith(5);
      expect(component.ruleOid()).toBe(5);
      expect(component.theData.LockID).toBe(900);
      expect(component.readOnly()).toBeFalse();
      expect(c().Title.value).toBe('Readmissions');
      expect(component.conditions().length).toBe(1);
      expect(accessLog.addAuditLog).toHaveBeenCalledTimes(1);
      const log = accessLog.addAuditLog.calls.mostRecent().args[0];
      expect(log.Action).toBe(AccessLogAction.Access);
      expect(log.GenericID).toBe('READM');
      expect(log.EncounterOID).toBe(0);
    });

    it('Given the rule is open elsewhere, shows the lock message + "Function will be converted to Inquiry mode." and goes read-only', () => {
      create();
      openRule(loadedRule({ LockID: 0, LockMessage: 'Locked by JDOE' }));
      expect(component.readOnly()).toBeTrue();
      expect(component.isInquiryMode).toBeTrue();
      expect(component.theForm.disabled).toBeTrue();
      expect(shownMessages.some((m) => m.includes('Locked by JDOE') && m.includes('Function will be converted to Inquiry mode.'))).toBeTrue();
      expect(component.lockBand()).toContain('Function will be converted to Inquiry mode.');
      expect(component.showDeleteRule()).toBeFalse();
    });

    it('every exit releases the rule lock (api/Core/Unlock) and cancels an unsaved reserved code', () => {
      create();
      openRule();
      component.cleanupPage(component.theData.LockID);
      expect(apiCore.unlock).toHaveBeenCalledWith(900);

      create();
      component.onNewRuleSelected({ detail: 'Focus' } as CustomEvent<string>);
      component.cleanupPage(0);
      expect(dictionaryService.cancelAutoAssignCode).toHaveBeenCalledWith('SmarTrackRules_136', 'NEW01');
    });

    it('the pill ✕ runs the Cancel path (CF-005)', () => {
      create();
      const cancel = spyOn(component, 'cancelForm');
      pillCloseEvent.next({ id: 0, closeDirtyForm: true });
      expect(cancel).toHaveBeenCalledWith(component.theForm, component.theData, component.accessLog, true);
    });

    it('US318250: an existing Worklist rule opened without an Access Function cannot be closed until one is set', () => {
      create();
      openRule(loadedRule({ DefaultFunction: undefined }));
      const cancel = spyOn(component, 'cancelForm');
      component.onCancel();
      expect(cancel).not.toHaveBeenCalled();
      c().AccessFunction.setValue({ OID: 8, Name: 'HCM', Code: '' });
      component.onCancel();
      expect(cancel).toHaveBeenCalled();
    });

    it('stores the draft and restores a held rule through the lock-free read, keeping the lock', () => {
      create();
      openRule();
      c().Description.setValue('Edited');
      c().Description.markAsDirty();
      const data = component['getDataToStore']();
      expect(data.ruleOid).toBe(5);
      expect(data.lockId).toBe(900);
      expect(data.draft.Description).toBe('Edited');
      expect(data.conditions.length).toBe(1);
      expect(data.baseRule).toBeNull();

      stored = { ...data, draftDirty: true };
      api.getRule.calls.reset();
      create();
      expect(api.getRule).not.toHaveBeenCalled();
      expect(api.getRuleReadOnly).toHaveBeenCalledWith(5);
      expect(c().Description.value).toBe('Edited');
      expect(component.theData.LockID).toBe(900);
      expect(apiCore.unlock).not.toHaveBeenCalled();
      expect(accessLog.addAuditLog).toHaveBeenCalledTimes(1); // only the first open
    });
  });

  describe('T15b / T15d — monitor and assignment rules', () => {
    it('Monitor = Indicator hides the conditions, reference date and follow-up, and clears Remove / recipients', () => {
      create();
      newWorklist();
      component.conditions.set(nestConditions([{ Variable: { OID: 1, Name: 'A' } }]));
      c().Recipients.push(component['newRecipientRow']({ Recipient: { OID: 9, Name: 'R', Code: '' } }));
      component.onMonitorChanged({ detail: 'Indicator' } as CustomEvent<string>);
      expect(component.conditionsVisible()).toBeFalse();
      expect(component.referenceDateVisible()).toBeFalse();
      expect(component.followupVisible()).toBeFalse();
      expect(component.conditions().length).toBe(0);
      expect(c().AllowRemove.value).toBeFalse();
      expect(c().Recipients.length).toBe(0);
      expect(component.moduleLabel()).toBe('Indicator');
      expect(component.sendEmailDisabled()).toBeTrue();
    });

    it('Elapsed Time is offered for Worklist rules only', () => {
      create();
      component.onNewRuleSelected({ detail: 'Focus' } as CustomEvent<string>);
      expect(component.monitorOptions().map((o) => o.key)).not.toContain('Elapsed Time');
    });

    it('a programmatic load does not run the user-change handlers (cm-dictionary emits changed on writeValue)', async () => {
      create();
      openRule(loadedRule({ EMail: 'Daily', Reviewer: { OID: 3, Name: 'Reviewer' } }));
      api.employeeEmailCheck.and.returnValue(of({ HasEmail: false }));
      await component.onAssignToChanged();
      expect(api.employeeEmailCheck).not.toHaveBeenCalled();
      expect(c().SendEmail.value).toBe('Daily');
      expect(component.theForm.dirty).toBeFalse();
    });

    it('a provider assignee locks Assign to and clears the recipients', async () => {
      create();
      newWorklist();
      c().AssignTo.setValue(null);
      c().Recipients.push(component['newRecipientRow']({ Recipient: { OID: 9, Name: 'R', Code: '' } }));
      c().ProviderAssignTo.setValue({ OID: 21, Name: 'Dr X', Code: '' });
      await component.onProviderChanged();
      expect(component.assignToReadonly()).toBeTrue();
      expect(c().Recipients.length).toBe(0);
    });

    it('Send E-mail falls back to No when the assignee has no e-mail address', async () => {
      create();
      newWorklist();
      api.employeeEmailCheck.and.returnValue(of({ HasEmail: false }));
      await component.onSendEmailChanged({ detail: 'Daily' } as CustomEvent<string>);
      expect(c().SendEmail.value).toBe('No');
      expect(shownMessages).toContain(WRD_MESSAGES.noEmailChangedToNo('Reviewer').replace(/"/g, '&quot;'));
    });

    it('a recipient without an e-mail address is refused', async () => {
      create();
      newWorklist();
      api.employeeEmailCheck.and.returnValue(of({ HasEmail: false }));
      component.addRecipient();
      c().Recipients.at(0).controls.Recipient.setValue({ OID: 9, Name: 'Nomail', Code: '' });
      await component.onRecipientChanged(0);
      expect(c().Recipients.at(0).controls.Recipient.value).toBeNull();
      expect(c().Recipients.at(0).controls.EmailOption.value).toBe('Daily');
    });
  });

  describe('T15f — save', () => {
    it('Given Sample Rate 0, the save is refused before any server call', async () => {
      create();
      newWorklist();
      c().SampleRate.setValue('0');
      const invalid = spyOn(component, 'processInvalidSave').and.callThrough();
      await component['runSave'](false);
      expect(invalid).toHaveBeenCalled();
      expect(api.save).not.toHaveBeenCalled();
      expect(component.validationError(c().SampleRate, 'Sample Rate')).toBe('Sample rate must be greater than 0 and not greater than 100.');
    });

    it('Given no primary assignee, asks the legacy question; No stops the save', async () => {
      create();
      newWorklist();
      c().AssignTo.setValue(null);
      answers = ['no'];
      await component['runSave'](false);
      expect(shownMessages.some((m) => m.includes('There is no Primary Assignee'))).toBeTrue();
      expect(api.save).not.toHaveBeenCalled();
    });

    it('runs the confirm loop: NeedsConfirmation → Yes → re-post with confirmed=true, then afterSuccessfulSave(…, null)', async () => {
      create();
      newWorklist();
      api.save.and.returnValues(of({ NeedsConfirmation: true, ConfirmationMessage: 'Really?' }), of({ OID: 77 }));
      const order: string[] = [];
      accessLog.addAuditLog.and.callFake(() => {
        order.push('audit');
        return of(41);
      });
      api.save.and.callFake(((_rule: unknown, confirmed: boolean) => {
        order.push(`save:${confirmed}`);
        return confirmed ? of({ OID: 77 }) : of({ NeedsConfirmation: true, ConfirmationMessage: 'Really?' });
      }) as never);
      const success = spyOn(component, 'afterSuccessfulSave');
      answers = ['yes'];
      await component['runSave'](true);
      expect(order).toEqual(['audit', 'save:false', 'save:true']);
      const payload = api.save.calls.first().args[0];
      expect(payload.TargetTable).toEqual({ OID: 116 });
      expect(payload.MonitorType).toBe('MonitorEncounters');
      expect(payload.Code).toBe('NEW01');
      expect(payload.TypeOfRule).toBe('Worklist');
      expect(success).toHaveBeenCalledWith(true, false, false, null);
      expect(component.ruleOid()).toBe(77);
      expect(accessLog.addAuditLog.calls.first().args[0].Action).toBe(AccessLogAction.Create);
      // The reserved code was used: an exit after the save must not cancel it.
      component.cleanupPage(0);
      expect(dictionaryService.cancelAutoAssignCode).not.toHaveBeenCalled();
    });

    it('CannotBeProcessed stops with the stop-save suffix', async () => {
      create();
      newWorklist();
      api.save.and.returnValue(of({ CannotBeProcessed: true, ConfirmationMessage: 'No way' }));
      const success = spyOn(component, 'afterSuccessfulSave');
      await component['runSave'](false);
      expect(success).not.toHaveBeenCalled();
      expect(shownMessages.some((m) => m.includes('No way') && m.includes(WRD_MESSAGES.stopSaveSuffix))).toBeTrue();
    });

    it('a non-empty virtual-worklist check stops the save', async () => {
      create();
      newWorklist();
      api.checkVirtualWorklist.and.returnValue(of('Table mismatch'));
      await component['runSave'](false);
      expect(api.checkVirtualWorklist).toHaveBeenCalledWith(116, 0);
      expect(api.save).not.toHaveBeenCalled();
    });

    it('a saved Monitor = Indicator rule shows the "not processed nightly" note instead of the T16 popup', async () => {
      create();
      newWorklist();
      component.onMonitorChanged({ detail: 'Indicator' } as CustomEvent<string>);
      c().Module.setValue({ OID: 12, Name: 'IND', Code: '' });
      spyOn(component, 'afterSuccessfulSave');
      await component['runSave'](true);
      expect(api.checkVirtualWorklist).not.toHaveBeenCalled();
      expect(shownMessages.some((m) => m.includes('Rules that monitor indicators are not processed nightly.'))).toBeTrue();
      expect(api.save.calls.first().args[0].IndicatorToMonitor).toEqual({ OID: 12, Name: 'IND' });
    });

    it('a Focus rule with a mismatching focus level stops with the legacy message', async () => {
      create();
      component.onNewRuleSelected({ detail: 'Focus' } as CustomEvent<string>);
      c().Description.setValue('F');
      c().Monitor.setValue('Registrant');
      c().Focus.setValue({ OID: 4, Name: 'ENC FOCUS', Code: '' });
      api.focusCheck.and.returnValue(of(true));
      await component['runSave'](false);
      expect(api.focusCheck).toHaveBeenCalledWith('ENC FOCUS', 'Patient');
      expect(api.save).not.toHaveBeenCalled();
    });

    it('a changed monitor table on a loaded Worklist rule asks first (L3655-3678); No stops', async () => {
      create();
      openRule(loadedRule({ TargetTable: { OID: 103 } }));
      answers = ['no'];
      await component['runSave'](false);
      expect(shownMessages.some((m) => m.includes('Any change you make in the Monitor table'))).toBeTrue();
      expect(api.save).not.toHaveBeenCalled();
    });

    it('Save (stay) on an existing rule keeps its lock and does not re-read it', async () => {
      create();
      openRule();
      api.getRule.calls.reset();
      spyOn(component, 'afterSuccessfulSave');
      await component['runSave'](false);
      expect(api.save).toHaveBeenCalled();
      expect(api.getRule).not.toHaveBeenCalled();
      expect(component.theData.LockID).toBe(900);
    });
  });

  describe('T15f — delete', () => {
    it('confirm, then the server loop, then Delete audit + unlock + close', async () => {
      create();
      openRule();
      api.deleteRule.and.callFake(((_oid: number, confirmed: boolean) =>
        confirmed ? of({}) : of({ NeedsConfirmation: true, ConfirmationMessage: 'Entries exist. Delete?' })) as never);
      answers = ['delete', 'yes'];
      await component['runDelete']();
      expect(api.deleteRule.calls.allArgs()).toEqual([
        [5, false],
        [5, true],
      ]);
      expect(accessLog.addAuditLog.calls.mostRecent().args[0].Action).toBe(AccessLogAction.Delete);
      expect(apiCore.unlock).toHaveBeenCalledWith(900);
      expect(router.navigate).toHaveBeenCalled();
    });

    it('Cancel on the confirm does nothing (CF-008)', async () => {
      create();
      openRule();
      answers = ['cancel'];
      await component['runDelete']();
      expect(api.deleteRule).not.toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
    });
  });
});
