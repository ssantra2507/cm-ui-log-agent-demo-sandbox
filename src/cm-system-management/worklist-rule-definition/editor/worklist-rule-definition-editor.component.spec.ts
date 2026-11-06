/* eslint-disable @typescript-eslint/no-explicit-any */
import { Location } from '@angular/common';
import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { UntypedFormBuilder } from '@angular/forms';
import { ActivatedRoute, DefaultUrlSerializer, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { BehaviorSubject, EMPTY, firstValueFrom, of, Subject, throwError } from 'rxjs';

import { MidasFunctions, SmarTrackRules } from 'projects/cm-midas-api';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { SMARTRACK_CONDITION_SOURCE } from 'src/cm-core/controls/smartrack-condition-builder/smartrack-condition-source';
import { HelpService } from 'src/cm-help/service/help.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  AuthenticationService,
  CoreService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { SmarTrackDefinitionAccessLogService } from 'src/cm-services/smartrack/smartrack-definition-access-log.service';
import { WorklistRuleDefinitionApiService } from 'src/cm-services/system-management/worklist-rule-definition-api.service';
import { newRecipientRow } from '../assignee-tab/worklist-rule-assignee-tab.component';
import { WorklistRuleDetailsModalComponent } from '../details-modal/worklist-rule-details-modal.component';
import { WorklistRuleProcessModalComponent } from '../process-rule-modal/worklist-rule-process-modal.component';
import { stashWorklistRuleCopy, stashWorklistRulePreLoad } from '../landing/worklist-rule-definition-listing';
import { WRD_MESSAGES } from '../models/worklist-rule-definition.constants';
import { WorklistRuleDefinitionEditorComponent } from './worklist-rule-definition-editor.component';

/**
 * Worklist / Rule Definition editor (engg-task T3b-T3e): header checks (D-6, D-33), lock (CF-024), the
 * legacy save sequence with `saveOnly` (D-39), the payload (CF-018 / CF-027 / D-15 / D-19), the monitor reset
 * and the exits (CF-005 / CF-030). The template is stubbed — this pins the component's logic.
 */
describe('WorklistRuleDefinitionEditorComponent', () => {
  let component: WorklistRuleDefinitionEditorComponent;
  let fixture: ComponentFixture<WorklistRuleDefinitionEditorComponent>;
  let params: Record<string, string | null>;
  let answers: string[];
  let shown: Array<{ message: string }>;
  let api: Record<string, jasmine.Spy>;
  let patientService: { clearPatient: jasmine.Spy };
  let dictionaryService: { getAutoAssignCode: jasmine.Spy; cancelAutoAssignCode: jasmine.Spy };
  let lockingService: { removeLock: jasmine.Spy };
  let lockedPrompt: jasmine.Spy;
  let sessions: Record<string, jasmine.Spy>;
  let sidebarAction$: Subject<any>;
  let sidebarService: Record<string, any>;

  const c = (): any => component as any;
  const h = (name: string) => c().headerForm.get(name);
  const g = (name: string) => c().generalForm.get(name);
  const s = (name: string) => c().settingsForm.get(name);
  const a = (name: string) => c().assigneeForm.get(name);

  const create = (segment = 'new-Worklist-5'): void => {
    params = { FunctionCode: 'STDW', OID: segment };
    fixture = TestBed.createComponent(WorklistRuleDefinitionEditorComponent);
    component = fixture.componentInstance;
    spyOn(c(), 'getOrInitializePill').and.callFake(() => {
      component.footerItemIndex = 3;
      return false;
    });
    spyOn(c(), 'updateMyFooter');
    spyOn(c(), 'cancelForm');
    spyOn(c(), 'beforeSave').and.callFake(() => c().updateFormValidity(c().theForm));
    spyOn(c(), 'processInvalidSave');
    spyOn(c(), 'afterSuccessfulSave');
    spyOn(c(), 'saveDataToSessionStorage');
    lockedPrompt = spyOn(c(), 'showRecordLockedOnLoadMessage');
  };

  const init = (segment = 'new-Worklist-5'): void => {
    create(segment);
    component.ngOnInit();
  };

  /** A new Worklist rule with a confirmed, valid header and every mandatory field set. */
  const validWorklist = (): void => {
    init();
    h('Name').setValue('Falls follow-up');
    h('Title').setValue('Falls');
    c().onConfirmHeader();
    g('Monitor').setValue('Encounter');
    s('AccessFunction').setValue({ OID: 8, Name: 'Risk' });
    a('AssignTo').setValue({ OID: 21, Name: 'Adams, S' });
    c().syncSignals();
  };

  beforeEach(async () => {
    answers = [];
    shown = [];
    api = {
      getRule: jasmine.createSpy('getRule').and.returnValue(of(null)),
      getRuleReadOnly: jasmine.createSpy('getRuleReadOnly').and.returnValue(of(null)),
      save: jasmine.createSpy('save').and.returnValue(of({ OID: 42 })),
      deleteRule: jasmine.createSpy('deleteRule').and.returnValue(of({})),
      copyRule: jasmine.createSpy('copyRule').and.returnValue(of(null)),
      newCondition: jasmine.createSpy('newCondition').and.returnValue(of({})),
      validateCondition: jasmine.createSpy('validateCondition').and.returnValue(of({})),
      isTitleDuplicate: jasmine.createSpy('isTitleDuplicate').and.returnValue(of(false)),
      focusCheck: jasmine.createSpy('focusCheck').and.returnValue(of(false)),
      checkVirtualWorklist: jasmine.createSpy('checkVirtualWorklist').and.returnValue(of('')),
      isVirtualWorklistEnabled: jasmine.createSpy('isVirtualWorklistEnabled').and.returnValue(of(true)),
      isProcessFocus: jasmine.createSpy('isProcessFocus').and.returnValue(of(false)),
      sessionPrep: jasmine.createSpy('sessionPrep').and.returnValue(of(true)),
      checkCodeDuplicate: jasmine.createSpy('checkCodeDuplicate').and.returnValue(of('')),
      isNameDuplicate: jasmine.createSpy('isNameDuplicate').and.returnValue(of(false)),
      employeeEmailCheck: jasmine.createSpy('employeeEmailCheck').and.returnValue(of({ HasEmail: true })),
      providerEmailCheck: jasmine.createSpy('providerEmailCheck').and.returnValue(of({ HasEmail: true })),
    };
    patientService = { clearPatient: jasmine.createSpy('clearPatient') };
    dictionaryService = {
      getAutoAssignCode: jasmine.createSpy('getAutoAssignCode').and.returnValue(of('WL-104')),
      cancelAutoAssignCode: jasmine.createSpy('cancelAutoAssignCode').and.returnValue(of(null)),
    };
    lockingService = { removeLock: jasmine.createSpy('removeLock') };
    sessions = {
      open: jasmine
        .createSpy('open')
        .and.callFake((functionCode: MidasFunctions) => ({ functionCode, id: 1, closed: false, dataSaved: false })),
      restore: jasmine.createSpy('restore').and.returnValue(null),
      close: jasmine.createSpy('close'),
      attach: jasmine.createSpy('attach'),
      detach: jasmine.createSpy('detach'),
      handOff: jasmine.createSpy('handOff'),
      takeHandOff: jasmine.createSpy('takeHandOff').and.returnValue(null),
    };
    sidebarAction$ = new Subject<any>();
    sidebarService = {
      smartrackDefinitionAction$: sidebarAction$.asObservable(),
      setSmarTrackDefinitionDetails: jasmine.createSpy('setSmarTrackDefinitionDetails'),
      setSmarTrackDefinitionSidebarStatus: jasmine.createSpy('setSmarTrackDefinitionSidebarStatus'),
      setSmarTrackDefinitionCloseBlocked: jasmine.createSpy('setSmarTrackDefinitionCloseBlocked'),
    };
    const modalService = {
      show: jasmine.createSpy('show').and.callFake((_type: unknown, options: any) => {
        shown.push({ message: `${options?.initialState?.message ?? ''}` });
        return { content: { value: answers.shift() ?? '' }, onHidden: of(undefined), onHide: of(undefined) };
      }),
      onHide: new Subject<void>(),
      getModalsCount: () => 0,
    };

    await TestBed.configureTestingModule({
      teardown: { destroyAfterEach: true },
      imports: [WorklistRuleDefinitionEditorComponent],
      providers: [
        UntypedFormBuilder,
        CMValidators,
        {
          provide: Router,
          useValue: {
            url: '/worklist-rule-definition/STDW/new-Worklist-5',
            events: new Subject(),
            routeReuseStrategy: {},
            navigate: jasmine.createSpy('navigate').and.returnValue(Promise.resolve(true)),
            parseUrl: (url: string) => new DefaultUrlSerializer().parse(url),
            serializeUrl: (tree: any) => new DefaultUrlSerializer().serialize(tree),
          },
        },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: (key: string) => params[key] ?? null } } } },
        {
          provide: AuthenticationService,
          useValue: {
            isUserLoggedIn: () => true,
            getSideBarState: () => false,
            setSideBarState: jasmine.createSpy('setSideBarState'),
            getUser: () => ({ OID: 77 }),
            getSessionId: () => 123,
            hasFunctionOrWorklistFunctionSecurity: () => false,
          },
        },
        { provide: PatientService, useValue: patientService },
        {
          provide: OpenitemsService,
          useValue: {
            pillCloseEvent: new Subject<any>(),
            setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
            getItemProp: () => false,
            cameFromWorklist: () => false,
            loadAction: '',
          },
        },
        { provide: BsModalService, useValue: modalService },
        { provide: ToastrService, useValue: {} },
        { provide: LockingService, useValue: lockingService },
        {
          provide: CoreService,
          useValue: {
            listOfDocument: signal(false),
            countOfDocument: signal(0),
            getFunctionDefn: () => of({}),
            getSecureComment: jasmine.createSpy('getSecureComment').and.returnValue(of({ Secured: true })),
          },
        },
        {
          provide: AccessLogService,
          useValue: { setAccessLogAction: () => ({}), addAuditLog: () => of(1) },
        },
        { provide: SmarTrackDefinitionAccessLogService, useValue: sessions },
        { provide: FieldRulesService, useValue: { showRules$: new BehaviorSubject(false) } },
        { provide: LoaderService, useValue: { isLoading: new BehaviorSubject(false) } },
        { provide: RulesService, useValue: { getInterQualValue: () => EMPTY, setValidationDisplayStatus: () => undefined } },
        { provide: NgxSpinnerService, useValue: { show: () => undefined, hide: () => undefined } },
        { provide: HelpService, useValue: { loadHelpDocument: jasmine.createSpy('loadHelpDocument') } },
        {
          provide: ToastNotificationService,
          useValue: { genericToast: jasmine.createSpy('genericToast'), successToast: jasmine.createSpy('successToast') },
        },
        { provide: WorklistRuleDefinitionApiService, useValue: api },
        { provide: DictionaryService, useValue: dictionaryService },
        { provide: Location, useValue: { go: jasmine.createSpy('go') } },
        { provide: DocumentService, useValue: { countOfList: () => undefined } },
        { provide: SidebarCommentsService, useValue: sidebarService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(WorklistRuleDefinitionEditorComponent, {
        set: { imports: [], schemas: [NO_ERRORS_SCHEMA], template: '' },
      })
      .compileComponents();
  });

  afterEach(() => sessionStorage.clear());

  it('creates with an empty form from the base constructor', () => {
    create();
    expect(Object.keys(component.theForm.controls)).toEqual([]);
  });

  it('CF-002: routes the condition builder through the STDW endpoints', () => {
    create();
    const source = fixture.debugElement.injector.get(SMARTRACK_CONDITION_SOURCE);
    source.conditionNew(7);
    source.validateValue(7, 'abc');
    expect(api.newCondition).toHaveBeenCalledWith(7);
    expect(api.validateCondition).toHaveBeenCalledWith(7, 'abc');
  });

  describe('a new rule', () => {
    it('CF-030: clears the patient context', () => {
      init();
      expect(patientService.clearPatient).toHaveBeenCalled();
    });

    it('prepares the session lookups but reserves no code before a rule name is entered', () => {
      init();
      expect(api.sessionPrep).toHaveBeenCalled();
      expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
      expect(h('Code').value).toBeFalsy();
    });

    it('reserves the code once the rule name is accepted', async () => {
      init();
      h('Name').setValue('Falls');
      await firstValueFrom(c().headerChecks.checkName());
      expect(dictionaryService.getAutoAssignCode).toHaveBeenCalledTimes(1);
      expect(h('Code').value).toBe('WL-104');
    });

    it('does not replace a code the user typed before the name', async () => {
      init();
      h('Code').setValue('MYCODE');
      h('Name').setValue('Falls');
      await firstValueFrom(c().headerChecks.checkName());
      expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
      expect(h('Code').value).toBe('MYCODE');
    });

    it('a restored pill with an accepted name but no code asks for the code again', () => {
      create();
      spyOn(c(), 'initializePageTracking').and.callFake(() => {
        h('Name').setValue('Falls');
        c().headerChecks.restore({ lastName: 'Falls' });
        return true;
      });
      component.ngOnInit();
      expect(dictionaryService.getAutoAssignCode).toHaveBeenCalledTimes(1);
      expect(h('Code').value).toBe('WL-104');
    });

    it('a restored pill without a name reserves no code', () => {
      create();
      spyOn(c(), 'initializePageTracking').and.returnValue(true);
      component.ngOnInit();
      expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
    });

    it('fetches the Instructions secure-comment flag (CF-006)', () => {
      init();
      expect(TestBed.inject(CoreService).getSecureComment).toHaveBeenCalledWith('SMARTRACKRULES.INSTRUCTIONS');
      expect(c().secureInstructions()).toBeTrue();
    });

    it('defaults Monitor to unselected and required (PO-6), Sample rate 100, Remove checked', () => {
      init();
      expect(g('Monitor').value).toBe('');
      expect(g('Monitor').hasError('required')).toBeTrue();
      expect(s('SampleRate').value).toBe('100');
      expect(s('AllowRemove').value).toBeTrue();
    });

    it('requires the Worklist title for Worklist rules only', () => {
      init();
      h('Title').setValue('');
      h('Title').updateValueAndValidity();
      expect(h('Title').hasError('required')).toBeTrue();
      init('new-Focus-6');
      h('Title').updateValueAndValidity();
      expect(h('Title').hasError('required')).toBeFalse();
    });

    it('requires the Access function for Worklist rules only (L5394)', () => {
      init();
      c().revalidate();
      expect(s('AccessFunction').hasError('required')).toBeTrue();
      init('new-PatientTrackingList-7');
      c().revalidate();
      expect(s('AccessFunction').valid).toBeTrue();
    });
  });

  describe('pill description', () => {
    const duplicateSource = { TypeOfRule: 'Worklist', Name: 'Falls' } as SmarTrackRules;

    it('reads "New <type>" for a new rule', () => {
      init();
      expect(c().pageTitle()).toBe('New Worklist Rule');
    });

    it("reads \"Duplicate <type>\" for a rule opened from the landing's Duplicate", () => {
      stashWorklistRuleCopy(5, duplicateSource, { OID: 9, Name: 'Falls' });
      init();
      expect(c().duplicated()).toBeTrue();
      expect(c().pageTitle()).toBe('Duplicate Worklist Rule');
      expect(c().updateMyFooter).toHaveBeenCalledWith({ description: 'Duplicate Worklist Rule' });
    });

    it("keeps \"New <type>\" after the empty state's Copy from", fakeAsync(() => {
      api.copyRule.and.returnValue(of(duplicateSource));
      init();
      tick(); // endPatch releases `patching` on the next macrotask
      c().onCopyFromSelected({ OID: 9, Name: 'Falls' });
      tick();
      expect(c().copied()).toBeTrue();
      expect(c().pageTitle()).toBe('New Worklist Rule');
    }));

    it('still reads "Duplicate <type>" after a pill switch', () => {
      stashWorklistRuleCopy(5, duplicateSource, { OID: 9, Name: 'Falls' });
      init();
      const stored = c().getDataToStore();
      init();
      c().assignDataFromStorage(stored);
      expect(c().pageTitle()).toBe('Duplicate Worklist Rule');
    });

    it('reads the saved name once the duplicate is saved', () => {
      stashWorklistRuleCopy(5, duplicateSource, { OID: 9, Name: 'Falls' });
      init();
      c().savedName.set('Falls follow-up');
      expect(c().pageTitle()).toBe('Falls follow-up');
    });

    it('As Indicator Definition: "Copied from …" survives the save and a pill switch after it', async () => {
      const source = {
        ...duplicateSource,
        MonitorType: 'MonitorEncounters',
        TargetTable: { OID: 116 },
        SampleRate: '100',
        DefaultFunction: { OID: 8, Name: 'Risk' },
        Reviewer: { OID: 21, Name: 'Adams, S' },
      } as SmarTrackRules;
      stashWorklistRuleCopy(5, source, { OID: 9, Name: 'Falls' });
      api.getRule.and.returnValue(of({ OID: 42, LockID: 900 }));
      init();
      c().patching = false; // endPatch releases it on the next macrotask
      h('Name').setValue('Falls follow-up');
      h('Title').setValue('Falls');
      c().onConfirmHeader();
      c().syncSignals();
      await c().runSave(false);
      expect(c().isSaved()).toBeTrue();
      expect(c().copiedFrom()).toBe('Falls');
      const stored = c().getDataToStore();
      init();
      c().assignDataFromStorage(stored);
      expect(c().copiedFrom()).toBe('Falls');
      expect(c().canCopy()).toBeFalse();
    });
  });

  describe('dirty state of a new pill', () => {
    const duplicateSource = { TypeOfRule: 'Worklist', Name: 'Falls' } as SmarTrackRules;

    const open = (): void => {
      create();
      fixture.detectChanges();
      component.theForm.markAsDirty();
    };

    it("opens the landing's Duplicate pristine until a name or title is entered", fakeAsync(() => {
      stashWorklistRuleCopy(5, duplicateSource, { OID: 9, Name: 'Falls' });
      open();
      tick();
      expect(c().duplicated()).toBeTrue();
      expect(component.theForm.pristine).toBeTrue();
      expect(TestBed.inject(OpenitemsService).setItemIsDirty).toHaveBeenCalledWith(3, false);
    }));

    it('keeps the Duplicate dirty when a name is typed before the reset', fakeAsync(() => {
      stashWorklistRuleCopy(5, duplicateSource, { OID: 9, Name: 'Falls' });
      open();
      h('Name').setValue('Falls follow-up');
      tick();
      expect(c().duplicated()).toBeTrue();
      expect(component.theForm.dirty).toBeTrue();
    }));

    it("keeps the empty state's Copy from dirty", fakeAsync(() => {
      api.copyRule.and.returnValue(of(duplicateSource));
      open();
      tick();
      c().onCopyFromSelected({ OID: 9, Name: 'Falls' });
      tick();
      expect(c().copied()).toBeTrue();
      expect(c().duplicated()).toBeFalse();
      expect(component.theForm.dirty).toBeTrue();
    }));
  });

  describe('pill restore: active tab', () => {
    const restore = (activeTab: string, submittedInvalid: boolean, invalidTabs: string[]): void => {
      init();
      const stored = { ...c().getDataToStore(), activeTab, selectedTab: activeTab };
      init();
      c().submittedInvalid = submittedInvalid;
      c().invalidTabAndFields = new Map(invalidTabs.map((tab) => [tab, new Set(['Monitor'])]));
      c().assignDataFromStorage(stored);
    };

    it('lands on the tab it was left on', () => {
      restore('Assignee', false, []);
      expect(c().activeTab()).toBe('Assignee');
      expect(c().restoredTab).toBe('Assignee');
    });

    it('lands on the tab with errors when it was left on a valid tab after a blocked Save', () => {
      restore('Assignee', true, ['General']);
      expect(c().activeTab()).toBe('General');
      expect(c().selectedTab).toBe('General');
      expect(c().restoredTab).toBeNull();
    });

    it('selects the Assignee tab when only it has errors', () => {
      restore('General', true, ['Assignee']);
      expect(c().activeTab()).toBe('Assignee');
      expect(c().restoredTab).toBe('Assignee');
    });

    it('stays on the tab it was left on when that tab has errors too', () => {
      restore('Assignee', true, ['General', 'Assignee']);
      expect(c().activeTab()).toBe('Assignee');
    });
  });

  describe('pill restore: errors already shown stay shown', () => {
    const switchPill = (): void => {
      const stored = c().getDataToStore();
      init();
      c().assignDataFromStorage(stored);
    };

    it('keeps a duplicate Name error on a header that was never confirmed', async () => {
      init();
      api.isNameDuplicate.and.returnValue(of(true));
      h('Name').setValue('Falls');
      c().onNameBlur();
      expect(c().headerErrors().Name).toBe(WRD_MESSAGES.nameDuplicateBlock);
      switchPill();
      expect(c().headerConfirmed()).toBeFalse();
      expect(c().headerErrors().Name).toBe(WRD_MESSAGES.nameDuplicateBlock);
    });

    it('keeps the header errors of a blocked Save on a header that was never confirmed', async () => {
      init();
      api.isNameDuplicate.and.returnValue(of(true));
      h('Name').setValue('Falls');
      answers.push('no');
      await c().runSave(false);
      h('Name').markAsUntouched();
      expect(c().headerErrors().Name).toBe('Required');
      switchPill();
      expect(c().headerSubmitted).toBeTrue();
      expect(c().headerErrors().Name).toBe('Required');
    });

    it('keeps the touched state of General, Settings and recipient-row fields', () => {
      validWorklist();
      g('ElapsedTime').markAsTouched();
      s('Notes').markAsTouched();
      c().recipients.push(newRecipientRow());
      c().recipients.at(0).get('Recipient').markAsTouched();
      switchPill();
      expect(g('ElapsedTime').touched).toBeTrue();
      expect(s('Notes').touched).toBeTrue();
      expect(c().recipients.at(0).get('Recipient').touched).toBeTrue();
      expect(c().recipients.at(0).get('EmailOption').touched).toBeFalse();
      expect(g('Module').touched).toBeFalse();
    });

    it('puts the touched fields back after the base view init marks a pristine form untouched', () => {
      validWorklist();
      g('ElapsedTime').markAsTouched();
      c().theForm.markAsPristine();
      switchPill();
      spyOn(ModuleComponent.prototype, 'ngAfterViewInit').and.callFake(function (this: any) {
        this.theForm.markAsUntouched();
      });
      component.ngAfterViewInit();
      expect(g('ElapsedTime').touched).toBeTrue();
    });

    it("stores the condition builder's touched fields and hands them back", () => {
      validWorklist();
      c().conditionTouchedPaths.set(['Conditions.0.Field']);
      switchPill();
      expect(c().conditionTouchedPaths()).toEqual(['Conditions.0.Field']);
    });

    it("drops the condition builder's touched fields when the conditions are reset by a monitor change", async () => {
      validWorklist();
      c().conditionTouchedPaths.set(['Conditions.0.Field']);
      await c().onMonitorSelected('Registrant');
      expect(c().conditionTouchedPaths()).toEqual([]);
    });
  });

  describe('header checks', () => {
    it('a duplicate Name is flagged inline on blur, without a prompt', () => {
      init();
      api.isNameDuplicate.and.returnValue(of(true));
      h('Name').setValue('Falls');
      c().onNameBlur();
      expect(h('Name').errors).toEqual({ customPattern: WRD_MESSAGES.nameDuplicateBlock });
      expect(shown.length).toBe(0);
    });

    it('a duplicate Name asks to proceed on Confirm, and Yes keeps the name', async () => {
      init();
      api.isNameDuplicate.and.returnValue(of(true));
      h('Name').setValue('Falls');
      h('Title').setValue('Falls title');
      c().onNameBlur();
      answers.push('yes');
      expect(await firstValueFrom(c().confirmHeader())).toBeTrue();
      expect(shown.length).toBe(1);
      expect(shown[0].message).toContain('A term already exists with this name.');
      expect(c().headerConfirmed()).toBeTrue();
      expect(c().committedHeader().Name).toBe('Falls');
    });

    it('No on the duplicate Name prompt clears the name and does not confirm', async () => {
      init();
      api.isNameDuplicate.and.returnValue(of(true));
      h('Name').setValue('Falls');
      h('Title').setValue('Falls title');
      answers.push('no');
      expect(await firstValueFrom(c().confirmHeader())).toBeFalse();
      expect(c().headerConfirmed()).toBeFalse();
      expect(h('Name').value).toBe('');
    });

    it('confirms a clean header and enables the body', (done) => {
      init();
      h('Name').setValue('Falls');
      h('Title').setValue('Falls title');
      c()
        .confirmHeader()
        .subscribe((ok: boolean) => {
          expect(ok).toBeTrue();
          expect(c().headerConfirmed()).toBeTrue();
          expect(c().committedHeader().Name).toBe('Falls');
          done();
        });
    });

    describe('Rule details dialog', () => {
      let hidden: Subject<void>;
      let content: { saved: boolean };
      let initialState: any;

      beforeEach(async () => {
        init();
        h('Name').setValue('Falls');
        h('Title').setValue('Falls title');
        await firstValueFrom(c().confirmHeader());
        hidden = new Subject<void>();
        content = { saved: false };
        (TestBed.inject(BsModalService).show as jasmine.Spy).and.callFake((type: unknown, options: any) => {
          if (type !== WorklistRuleDetailsModalComponent) {
            shown.push({ message: `${options?.initialState?.message ?? ''}` });
            return { content: { value: answers.shift() ?? '' }, onHidden: of(undefined), onHide: of(undefined) };
          }
          initialState = options?.initialState;
          return { content, onHidden: hidden };
        });
      });

      it('opens the details modal on the confirmed header', () => {
        c().openDetails();
        expect(TestBed.inject(BsModalService).show).toHaveBeenCalledWith(WorklistRuleDetailsModalComponent, jasmine.anything());
        expect(initialState.form).toBe(c().headerForm);
        expect(initialState.showTitle).toBeTrue();
      });

      it('Cancel restores the header and leaves the heading untouched', () => {
        c().openDetails();
        h('Name').setValue('Changed');
        h('Name').markAsDirty();
        expect(c().committedHeader().Name).toBe('Falls');
        hidden.next();
        expect(h('Name').value).toBe('Falls');
        expect(c().committedHeader().Name).toBe('Falls');
        expect(c().headerForm.pristine).toBeTrue();
      });

      it('OK commits the header to the heading', async () => {
        c().openDetails();
        h('Name').setValue('Falls renamed');
        expect(await firstValueFrom(initialState.save())).toBeTrue();
        content.saved = true;
        hidden.next();
        expect(h('Name').value).toBe('Falls renamed');
        expect(c().committedHeader().Name).toBe('Falls renamed');
      });

      it('flags a duplicate name inline on blur in the modal, without a prompt', () => {
        c().openDetails();
        api.isNameDuplicate.and.returnValue(of(true));
        h('Name').setValue('Dup');
        initialState.nameBlur();
        expect(h('Name').errors).toEqual({ customPattern: WRD_MESSAGES.nameDuplicateBlock });
        expect(initialState.errorFor('Name', 'Rule name')).toBeTruthy();
        expect(shown.length).toBe(0);
      });

      it('Cancel drops a duplicate name flagged on blur in the modal', () => {
        c().openDetails();
        api.isNameDuplicate.and.returnValue(of(true));
        h('Name').setValue('Dup');
        initialState.nameBlur();
        hidden.next();
        expect(h('Name').value).toBe('Falls');
        expect(h('Name').valid).toBeTrue();
      });

      it('OK with a duplicate name asks to proceed, and Yes saves it', async () => {
        c().openDetails();
        api.isNameDuplicate.and.returnValue(of(true));
        h('Name').setValue('Dup');
        answers.push('yes');
        expect(await firstValueFrom(initialState.save())).toBeTrue();
        expect(shown.length).toBe(1);
        content.saved = true;
        hidden.next();
        expect(c().committedHeader().Name).toBe('Dup');
      });

      it('Cancel after No on the duplicate-name prompt leaves the restored name valid', async () => {
        c().openDetails();
        api.isNameDuplicate.and.returnValue(of(true));
        h('Name').setValue('Dup');
        answers.push('no');
        expect(await firstValueFrom(initialState.save())).toBeFalse();
        hidden.next();
        expect(h('Name').value).toBe('Falls');
        expect(h('Name').valid).toBeTrue();
        expect(c().committedHeader().Name).toBe('Falls');
      });

      it('opens only once at a time', () => {
        c().openDetails();
        c().openDetails();
        expect(TestBed.inject(BsModalService).show).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('lock (CF-024)', () => {
    it('announces contention from the Get instead of silently going read-only', () => {
      api.getRule.and.returnValue(of({ OID: 9, TypeOfRule: 'Worklist', LockID: 0, LockMessage: 'Locked by JDOE' }));
      init('9');
      expect(lockedPrompt).toHaveBeenCalled();
    });

    it('a Get with no lock and no message is announced, never silently editable', () => {
      api.getRule.and.returnValue(of({ OID: 9, TypeOfRule: 'Worklist', LockID: 0 }));
      init('9');
      expect(lockedPrompt).toHaveBeenCalled();
      expect(lockedPrompt.calls.mostRecent().args[0].LockMessage).toBe(WRD_MESSAGES.lockNotTaken);
    });

    it('consumes the landing pre-load and never takes a second lock', () => {
      stashWorklistRulePreLoad(9, { lockId: 55, rule: { OID: 9, TypeOfRule: 'Focus', Name: 'F1', Code: 'F1' }, readOnly: false });
      init('9');
      expect(api.getRule).not.toHaveBeenCalled();
      expect(c().theData.LockID).toBe(55);
      expect(c().headerConfirmed()).toBeTrue();
      expect(c().ruleType()).toBe('Focus');
    });

    it('opens read-only through the lock-free Get after Open as Read-Only', () => {
      stashWorklistRulePreLoad(9, { lockId: 0, rule: null, readOnly: true });
      api.getRuleReadOnly.and.returnValue(of({ OID: 9, TypeOfRule: 'Worklist', Name: 'W' }));
      init('9');
      expect(api.getRuleReadOnly).toHaveBeenCalledWith(9);
      expect(c().readOnly()).toBeTrue();
      expect(component.theForm.disabled).toBeTrue();
    });

    it('releases the lock with its id and the reserved code on every exit (cleanupPage)', async () => {
      init();
      h('Name').setValue('Falls');
      await firstValueFrom(c().headerChecks.checkName());
      c().theData.LockID = 77;
      const superCleanup = spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'cleanupPage');
      component.cleanupPage(77);
      expect(dictionaryService.cancelAutoAssignCode).toHaveBeenCalled();
      expect(superCleanup).toHaveBeenCalledWith(77);
    });
  });

  describe('payload (UpdateData)', () => {
    it('writes the derived TargetTable / MonitorType (CF-018), Note (D-15) and the explicit OID / LockID', () => {
      validWorklist();
      s('Notes').setValue('Reviewed quarterly');
      const payload: SmarTrackRules = c().buildPayload();
      expect(payload.MonitorType).toBe('MonitorEncounters');
      expect(payload.TargetTable).toEqual({ OID: 116 });
      expect(payload.Note).toBe('Reviewed quarterly');
      expect(payload.OID).toBe(0);
      expect(payload.LockID).toBe(0);
      expect(payload.WorklistText).toBe('Falls');
    });

    it('D-19: one primary assignee — a provider assignee writes the employee side as null', () => {
      validWorklist();
      a('AssignKind').setValue('Provider');
      a('ProviderAssignTo').setValue({ OID: 31, Name: 'Dr. Mark' });
      a('SendProviderEmail').setValue('Daily');
      const payload: SmarTrackRules = c().buildPayload();
      expect(payload.Reviewer).toBeNull();
      expect(payload.AssignedToProvider).toEqual({ OID: 31, Name: 'Dr. Mark' });
      expect(payload.SendProviderEmail).toBe('Daily');
      expect(payload.EMail).toBe('No');
    });
  });

  describe('save (FormDataSave)', () => {
    it('a new rule first Save sends saveOnly=0 (no unreleasable IRIS lock), then re-reads to take the one lock', async () => {
      validWorklist();
      api.getRule.and.returnValue(of({ OID: 42, LockID: 900 }));
      await c().runSave(false);
      expect(api.save.calls.mostRecent().args[2]).toBe(0);
      expect(c().afterSuccessfulSave).toHaveBeenCalledWith(true, true, false, null);
      expect(api.getRule).toHaveBeenCalledWith(42);
      expect(c().theData.LockID).toBe(900);
      expect(dictionaryService.cancelAutoAssignCode).not.toHaveBeenCalled();
    });

    it('D-39: Save on a saved rule sends saveOnly=1 and keeps the held lock', async () => {
      stashWorklistRulePreLoad(9, { lockId: 55, rule: { OID: 9, TypeOfRule: 'Focus', Name: 'F1', Code: 'F1', MonitorType: 'MonitorEncounters', SampleRate: '100', FocusFile: { OID: 3, Name: 'Falls focus' } }, readOnly: false });
      init('9');
      await c().runSave(false);
      expect(api.save.calls.mostRecent().args[2]).toBe(1);
      expect(api.save.calls.mostRecent().args[0].LockID).toBe(55);
      expect(api.getRule).not.toHaveBeenCalled();
    });

    it('a first Save whose re-read gets no lock is announced and goes read-only (CF-024)', async () => {
      validWorklist();
      api.getRule.and.returnValue(of({ OID: 42, LockID: 0, LockMessage: 'Locked by JDOE' }));
      await c().runSave(false);
      expect(c().readOnly()).toBeTrue();
      expect(shown.some((m) => m.message.includes('Locked by JDOE'))).toBeTrue();
    });

    it('D-39: Save & close sends saveOnly=0', async () => {
      validWorklist();
      await c().runSave(true);
      expect(api.save.calls.mostRecent().args[2]).toBe(0);
      expect(c().afterSuccessfulSave).toHaveBeenCalledWith(true, false, false, null);
    });

    it('asks the no-primary-assignee question and stops on No (L3723-3734)', async () => {
      validWorklist();
      a('AssignTo').setValue(null);
      answers.push('no');
      await c().runSave(false);
      expect(shown[0].message).toContain('There is no Primary Assignee');
      expect(api.save).not.toHaveBeenCalled();
    });

    it('runs the server confirm loop: NeedsConfirmation → Yes → confirmed=true', async () => {
      validWorklist();
      api.save.and.returnValues(of({ NeedsConfirmation: true, ConfirmationMessage: 'Sure?' }), of({ OID: 42 }));
      answers.push('yes');
      await c().runSave(true);
      expect(api.save.calls.count()).toBe(2);
      expect(api.save.calls.argsFor(1)[1]).toBeTrue();
    });

    it('stops on CannotBeProcessed with the server message', async () => {
      validWorklist();
      api.save.and.returnValue(of({ CannotBeProcessed: true, ConfirmationMessage: 'No.' }));
      await c().runSave(false);
      expect(c().afterSuccessfulSave).not.toHaveBeenCalled();
      expect(shown.some((m) => m.message.includes('No.'))).toBeTrue();
    });

    it('CF-001: a hidden field (Elapsed hours under another monitor) never blocks Save unseen', async () => {
      validWorklist();
      g('ElapsedTime').setValue('~~~~~~~~');
      await c().runSave(true);
      expect(api.save).toHaveBeenCalled();
    });

    it('legacy order (L3650-3720): the duplicate-entry warning comes before a recipient-row error', async () => {
      const rule = { OID: 9, TypeOfRule: 'Worklist', Name: 'W1', Code: 'W1', WorklistText: 'T', MonitorType: 'MonitorEncounters', TargetTable: { OID: 116 }, SampleRate: '100', DefaultFunction: { OID: 8, Name: 'Risk' }, Reviewer: { OID: 21, Name: 'A' } } as SmarTrackRules;
      stashWorklistRulePreLoad(9, { lockId: 55, rule, readOnly: false });
      init('9');
      g('Monitor').setValue('Registrant');
      c().recipients.push(newRecipientRow());
      c().syncSignals();
      answers.push('no');
      await c().runSave(false);
      expect(shown[0].message).toContain('Any change you make in the Monitor table');
      expect(c().processInvalidSave).not.toHaveBeenCalled();
      expect(api.save).not.toHaveBeenCalled();
    });

    it('the Focus check (L3629-3647) stops the save with the legacy stop-save message', async () => {
      init('new-Focus-6');
      h('Name').setValue('Focus rule');
      c().onConfirmHeader();
      g('Monitor').setValue('Encounter');
      g('Focus').setValue({ OID: 3, Name: 'F' });
      c().syncSignals();
      api.focusCheck.and.returnValue(of(true));
      await c().runSave(false);
      expect(api.focusCheck).toHaveBeenCalled();
      expect(shown.some((m) => m.message.includes('patient-level table'))).toBeTrue();
      expect(api.save).not.toHaveBeenCalled();
    });

    it('blocks an invalid form through processInvalidSave and never posts', async () => {
      validWorklist();
      s('AccessFunction').setValue(null);
      await c().runSave(false);
      expect(c().processInvalidSave).toHaveBeenCalled();
      expect(api.save).not.toHaveBeenCalled();
    });

    it('14.4a: a Monitor = Indicator save opens the Process Rule pop-up (no Remove on a first save)', async () => {
      validWorklist();
      g('Monitor').setValue('Indicator');
      g('Module').setValue({ OID: 3, Name: 'Falls rate' });
      c().syncSignals();
      await c().runSave(true);
      const show = TestBed.inject(BsModalService).show as jasmine.Spy;
      const call = show.calls.all().find((x) => x.args[0] === WorklistRuleProcessModalComponent);
      expect(call).toBeDefined();
      expect(call?.args[1]?.initialState).toEqual(jasmine.objectContaining({ showRemove: false }));
      expect(shown.some((m) => m.message.includes('To process this rule, use Rule'))).toBeFalse();
    });

    it('14.4a: a save that does not monitor an indicator opens no Process Rule pop-up', async () => {
      validWorklist();
      await c().runSave(true);
      const show = TestBed.inject(BsModalService).show as jasmine.Spy;
      expect(show.calls.all().some((x) => x.args[0] === WorklistRuleProcessModalComponent)).toBeFalse();
    });
  });

  describe('AHRQ PSO virtual worklist target (L2185-2195, L3809-3818)', () => {
    const pso = { OID: 5, Name: 'MIDAS+ AHRQ PSO ACUTE CARE', Code: 'PSO-AC' };

    const riskWorklist = (): void => {
      validWorklist();
      c().patching = false;
      g('Monitor').setValue('Module');
      g('Module').setValue({ OID: 12, Name: 'RISK MANAGEMENT', Code: 'RISK' });
      c().syncSignals();
    };

    it('picking the PSO target ticks Appear More Than Once and marks it dirty', () => {
      riskWorklist();
      c().onVirtualWorklistChanged(pso);
      expect(s('AppearMoreThanOnce').value).toBeTrue();
      expect(s('AppearMoreThanOnce').dirty).toBeTrue();
    });

    it('picking another target leaves Appear More Than Once unticked', () => {
      riskWorklist();
      c().onVirtualWorklistChanged({ OID: 4, Name: 'BEDREADY', Code: 'BDRD' });
      expect(s('AppearMoreThanOnce').value).toBeFalse();
    });

    it('a programmatic patch echoing the PSO target does not tick the box', () => {
      riskWorklist();
      c().patching = true;
      c().onVirtualWorklistChanged(pso);
      expect(s('AppearMoreThanOnce').value).toBeFalse();
    });

    ['Encounter', 'Registrant'].forEach((monitor) => {
      const fixedTargetWorklist = (): void => {
        validWorklist();
        c().patching = false;
        g('Monitor').setValue(monitor);
        c().syncSignals();
      };

      it(`Monitor = ${monitor}: picking the PSO target leaves the disabled box unticked`, () => {
        fixedTargetWorklist();
        c().onVirtualWorklistChanged(pso);
        expect(s('AppearMoreThanOnce').value).toBeFalse();
        expect(s('AppearMoreThanOnce').dirty).toBeFalse();
      });

      it(`Monitor = ${monitor}: the PSO target does not block the save`, async () => {
        fixedTargetWorklist();
        a('VirtualWorklist').setValue(pso);
        c().syncSignals();
        await c().runSave(false);
        expect(shown.some((m) => m.message.startsWith('Check "Create one entry per qualifying occurrence"'))).toBeFalse();
        expect(api.save).toHaveBeenCalled();
      });
    });

    const lastSettings = () =>
      sidebarService.setSmarTrackDefinitionDetails.calls.mostRecent().args[0].settings;

    const blockedSave = async (): Promise<void> => {
      riskWorklist();
      a('VirtualWorklist').setValue(pso);
      s('AppearMoreThanOnce').setValue(false);
      c().syncSignals();
      await c().runSave(false);
    };

    it('does not mark the box invalid before a blocked save', () => {
      riskWorklist();
      a('VirtualWorklist').setValue(pso);
      s('AppearMoreThanOnce').setValue(false);
      c().openSettings();
      expect(lastSettings().dupsInvalid).toBeFalse();
    });

    it('blocks the save while the box is unticked, opens Settings and marks the box invalid', async () => {
      await blockedSave();
      expect(shown.some((m) => m.message === 'Check "Create one entry per qualifying occurrence" when the Virtual Worklist Target is "MIDAS+ AHRQ PSO ACUTE CARE".')).toBeTrue();
      expect(c().settingsOpen()).toBeTrue();
      expect(lastSettings().dupsInvalid).toBeTrue();
      expect(lastSettings().revealTick).toBeGreaterThan(0);
      expect(api.save).not.toHaveBeenCalled();
    });

    it('marks the box invalid in an already open Settings panel', async () => {
      riskWorklist();
      c().openSettings();
      a('VirtualWorklist').setValue(pso);
      s('AppearMoreThanOnce').setValue(false);
      c().syncSignals();
      const tickBefore = lastSettings().revealTick;
      await c().runSave(false);
      expect(c().settingsOpen()).toBeTrue();
      expect(lastSettings().dupsInvalid).toBeTrue();
      expect(lastSettings().revealTick).toBeGreaterThan(tickBefore);
    });

    ['Encounter', 'Registrant'].forEach((monitor) => {
      it(`clears the blocked-save mark in the open Settings panel when the monitor changes to ${monitor}`, async () => {
        await blockedSave();
        expect(lastSettings().dupsInvalid).toBeTrue();
        answers.push('yes');
        await c().onMonitorSelected(monitor);
        expect(c().settingsOpen()).toBeTrue();
        expect(lastSettings().dupsDisabled).toBeTrue();
        expect(lastSettings().dupsInvalid).toBeFalse();
      });
    });

    it('clears the invalid mark once the box is ticked', async () => {
      await blockedSave();
      s('AppearMoreThanOnce').setValue(true);
      expect(lastSettings().dupsInvalid).toBeFalse();
    });

    it('shows the invalid mark again on an untick after a blocked save, as other fields do', async () => {
      await blockedSave();
      s('AppearMoreThanOnce').setValue(true);
      s('AppearMoreThanOnce').setValue(false);
      expect(lastSettings().dupsInvalid).toBeTrue();
    });

    it('does not mark the box invalid on an untick after the save got past the check', async () => {
      await blockedSave();
      s('AppearMoreThanOnce').setValue(true);
      await c().runSave(false);
      expect(api.save).toHaveBeenCalled();
      s('AppearMoreThanOnce').setValue(false);
      expect(lastSettings().dupsInvalid).toBeFalse();
    });

    it('clears the invalid mark once another target is picked', async () => {
      await blockedSave();
      a('VirtualWorklist').setValue({ OID: 4, Name: 'BEDREADY', Code: 'BDRD' });
      expect(lastSettings().dupsInvalid).toBeFalse();
    });

    it('saves once the box is ticked', async () => {
      riskWorklist();
      a('VirtualWorklist').setValue(pso);
      s('AppearMoreThanOnce').setValue(true);
      c().syncSignals();
      await c().runSave(false);
      expect(api.save).toHaveBeenCalled();
      expect(api.save.calls.mostRecent().args[0].WorklistDupsOK).toBeTrue();
    });
  });

  describe('monitor change (L2565-2576)', () => {
    it('resets the module and the conditions after a confirm on a rule that has them', async () => {
      validWorklist();
      g('Monitor').setValue('Module');
      g('Module').setValue({ OID: 4, Name: 'HCM REVIEW' });
      c().conditions.set([{ Variable: { OID: 1, Name: 'A' } }]);
      c().syncSignals();
      answers.push('yes');
      await c().onMonitorSelected('Registrant');
      expect(g('Monitor').value).toBe('Registrant');
      expect(g('Module').value).toBeNull();
      expect(c().conditions()).toEqual([]);
      expect(s('AppearMoreThanOnce').value).toBeFalse();
    });

    describe('the first pick on a new rule', () => {
      const withCondition = (): void => {
        init();
        c().conditions.set([{ Variable: { OID: 1, Name: 'A' } }]);
        c().syncSignals();
      };

      it('shows the conditions before a monitor is chosen', () => {
        init();
        expect(g('Monitor').value).toBe('');
        expect(c().matrix().conditionsVisible).toBeTrue();
      });

      it('keeps the conditions entered before it, without asking', async () => {
        withCondition();
        await c().onMonitorSelected('Registrant');
        expect(shown).toEqual([]);
        expect(g('Monitor').value).toBe('Registrant');
        expect(c().conditions().length).toBe(1);
      });

      it('asks before Indicator drops them, and clears them on Yes', async () => {
        withCondition();
        answers.push('yes');
        await c().onMonitorSelected('Indicator');
        expect(shown.some((m) => m.message.includes('Changing the monitor level clears'))).toBeTrue();
        expect(g('Monitor').value).toBe('Indicator');
        expect(c().conditions()).toEqual([]);
        expect(c().matrix().conditionsVisible).toBeFalse();
      });

      it('keeps them, with no monitor, on No', async () => {
        withCondition();
        answers.push('no');
        await c().onMonitorSelected('Indicator');
        expect(g('Monitor').value).toBe('');
        expect(c().conditions().length).toBe(1);
      });
    });

    it('keeps both Send email options when the monitor becomes Indicator (bug 1789066)', async () => {
      validWorklist();
      a('SendEmail').setValue('Daily');
      a('SendProviderEmail').setValue('MultipleTimes');
      await c().onMonitorSelected('Indicator');
      expect(g('Monitor').value).toBe('Indicator');
      expect(a('SendEmail').value).toBe('Daily');
      expect(a('SendProviderEmail').value).toBe('MultipleTimes');
    });

    it("clears the General tab's alert icon once the monitor left blank at a blocked Save is picked", async () => {
      init();
      c().invalidTabAndFields = new Map([['General', new Set(['Monitor'])]]);
      c().bump();
      expect(c().tabValid().General).toBeFalse();
      await c().onMonitorSelected('Registrant');
      expect(c().invalidTabAndFields.has('General')).toBeFalse();
      expect(c().tabValid().General).toBeTrue();
    });

    it('keeps the General tab flagged while another of its fields is still invalid', () => {
      init();
      c().invalidTabAndFields = new Map([['General', new Set(['Monitor', 'Module'])]]);
      g('Module').setErrors({ required: true });
      g('Monitor').setValue('Registrant');
      expect(c().invalidTabAndFields.get('General')).toEqual(new Set(['Module']));
      expect(c().tabValid().General).toBeFalse();
    });

    it('revives the pill-storage tab entries (Sets serialised as {}) so bump keeps working after a pill switch', () => {
      init();
      // `saveDataToSessionStorage` + `getStoredData`: Array.from(entries) → JSON → new Map, the Sets come back as {}.
      const restored = new Map(JSON.parse(JSON.stringify([['Header', new Set(['Name'])], ['General', new Set(['Monitor'])]])));
      const revived = c().reviveInvalidTabs(restored);
      expect(revived.get('Header')).toEqual(new Set(['Name', 'Code', 'Title']));
      expect(revived.get('General') instanceof Set).toBeTrue();
      c().invalidTabAndFields = revived;
      const before = c().revision();
      expect(() => c().bump()).not.toThrow();
      expect(c().revision()).toBe(before + 1);
    });

    it('treats a missing or non-Map stored value as no invalid tabs', () => {
      init();
      expect(c().reviveInvalidTabs(undefined).size).toBe(0);
      expect(c().reviveInvalidTabs({}).size).toBe(0);
    });
  });

  describe('conditions validity', () => {
    it('announces a fixed condition to the OnPush General tab (no stale "Correct the highlighted condition errors.")', () => {
      validWorklist();
      c().onConditionsValidity(false);
      expect(g('Conditions').invalid).toBeTrue();
      let events = 0;
      const sub = c().generalForm.events.subscribe(() => events++);
      c().onConditionsValidity(true);
      sub.unsubscribe();
      expect(g('Conditions').valid).toBeTrue();
      expect(events).toBeGreaterThan(0);
    });
  });

  it('Follow-up after shows one error at a time: Required, then "Cannot contain", then the elapsed checks', () => {
    validWorklist();
    g('Monitor').setValue('Elapsed Time');
    g('Module').setValue({ OID: 7, Name: 'Falls' });
    c().syncSignals();
    g('ElapsedTime').setValue('');
    expect(g('ElapsedTime').errors).toEqual({ required: true });
    g('ElapsedTime').setValue('2~');
    expect(g('ElapsedTime').errors).toEqual({ invalidCacheCharacters: '~' });
    g('ElapsedTime').setValue('0');
    expect(g('ElapsedTime').errors).toEqual({ customPattern: 'The Follow-up After must be greater than 0' });
  });

  describe('closing Settings while it has errors', () => {
    beforeEach(() => {
      validWorklist();
      s('AccessFunction').setValue(null);
      c().openSettings();
      expect(c().settingsInvalid()).toBeTrue();
    });

    it('closes when the errors are not yet showing', () => {
      c().toggleSettings();
      expect(c().settingsOpen()).toBeFalse();
      expect(sidebarService.setSmarTrackDefinitionDetails).toHaveBeenCalledWith(null);
    });

    it('stays open and reveals the first invalid field once errors are showing', () => {
      component.submittedInvalid = true;
      const tick = c().settingsRevealTick;
      c().toggleSettings();
      expect(c().settingsOpen()).toBeTrue();
      expect(c().settingsRevealTick).toBe(tick + 1);
      expect(sidebarService.setSmarTrackDefinitionDetails).not.toHaveBeenCalledWith(null);
    });

    it('stays open for a format error such as a backslash in Notes, even before any save', () => {
      s('Notes').setValue('\\');
      expect(component.submittedInvalid).toBeFalse();
      c().toggleSettings();
      expect(c().settingsOpen()).toBeTrue();
    });

    it('tells the service when an error is showing, so Favorites/Notifications are blocked too', () => {
      expect(sidebarService.setSmarTrackDefinitionCloseBlocked.calls.mostRecent().args[0]).toBeFalse();
      s('Notes').setValue('\\');
      expect(sidebarService.setSmarTrackDefinitionCloseBlocked.calls.mostRecent().args[0]).toBeTrue();
      s('Notes').setValue('ok');
      expect(sidebarService.setSmarTrackDefinitionCloseBlocked.calls.mostRecent().args[0]).toBeFalse();
      s('Notes').setValue('\\');
      c().hideSidebar();
      expect(sidebarService.setSmarTrackDefinitionCloseBlocked.calls.mostRecent().args[0]).toBeFalse();
    });

    it('blocks the toggle, the sidebar close action and the switch to Rule summary', () => {
      component.submittedInvalid = true;
      c().toggleSettings();
      expect(c().settingsOpen()).toBeTrue();
      sidebarAction$.next({ type: 'close' });
      expect(c().settingsOpen()).toBeTrue();
      c().toggleSummary();
      expect(c().settingsOpen()).toBeTrue();
      expect(c().summaryOpen()).toBeFalse();
    });

    it('closes and switches to Rule summary once the error is fixed', () => {
      component.submittedInvalid = true;
      s('AccessFunction').setValue({ OID: 8, Name: 'Risk' });
      c().toggleSummary();
      expect(c().settingsOpen()).toBeFalse();
      expect(c().summaryOpen()).toBeTrue();
    });
  });

  describe('Delete (D-35, legacy btnDeleteRule_Click L3424-3457)', () => {
    const savedRule = (): void => {
      const rule = { OID: 9, TypeOfRule: 'Worklist', Name: 'W1', Code: 'W1', WorklistText: 'T', MonitorType: 'MonitorEncounters', TargetTable: { OID: 116 }, SampleRate: '100' } as SmarTrackRules;
      stashWorklistRulePreLoad(9, { lockId: 55, rule, readOnly: false });
      init('9');
      spyOn(c(), 'purgeSelf');
    };
    const router = (): { navigate: jasmine.Spy } => TestBed.inject(Router) as unknown as { navigate: jasmine.Spy };

    it('is not offered, and does nothing, for an unsaved rule', async () => {
      validWorklist();
      expect(c().showDeleteButton()).toBeFalse();
      await c().onDelete();
      expect(shown.length).toBe(0);
      expect(api.deleteRule).not.toHaveBeenCalled();
    });

    it('Cancel on the confirm deletes nothing', async () => {
      savedRule();
      answers.push('cancel');
      await c().onDelete();
      expect(api.deleteRule).not.toHaveBeenCalled();
      expect(lockingService.removeLock).not.toHaveBeenCalled();
    });

    it('deletes, releases the lock with its id and returns to the landing', async () => {
      savedRule();
      answers.push('delete');
      await c().onDelete();
      expect(api.deleteRule).toHaveBeenCalledWith(9, false);
      expect(lockingService.removeLock).toHaveBeenCalledWith(55);
      expect(router().navigate).toHaveBeenCalledWith(['/worklist-rule-definition/STDW']);
      expect(c().saveInFlight()).toBeFalse();
    });

    it('runs the server confirm loop: NeedsConfirmation → Yes → confirmed=true', async () => {
      savedRule();
      api.deleteRule.and.returnValues(of({ NeedsConfirmation: true, ConfirmationMessage: 'Entries exist. Delete?' }), of({}));
      answers.push('delete', 'yes');
      await c().onDelete();
      expect(api.deleteRule.calls.argsFor(1)).toEqual([9, true]);
      expect(lockingService.removeLock).toHaveBeenCalledWith(55);
    });

    it('No on the server confirmation keeps the rule and the page', async () => {
      savedRule();
      api.deleteRule.and.returnValue(of({ NeedsConfirmation: true, ConfirmationMessage: 'Entries exist. Delete?' }));
      answers.push('delete', 'no');
      await c().onDelete();
      expect(api.deleteRule).toHaveBeenCalledTimes(1);
      expect(router().navigate).not.toHaveBeenCalled();
      expect(c().saveInFlight()).toBeFalse();
    });

    it('CannotBeProcessed shows the server message and keeps the page and its lock', async () => {
      savedRule();
      api.deleteRule.and.returnValue(of({ CannotBeProcessed: true, ConfirmationMessage: 'Rule is in use.' }));
      answers.push('delete');
      await c().onDelete();
      expect(shown.some((m) => m.message.includes('Rule is in use.'))).toBeTrue();
      expect(lockingService.removeLock).not.toHaveBeenCalled();
      expect(router().navigate).not.toHaveBeenCalled();
    });

    it('a failed request keeps the page and re-enables the tools', async () => {
      savedRule();
      api.deleteRule.and.returnValue(throwError(() => new Error('500')));
      answers.push('delete');
      await c().onDelete();
      expect(router().navigate).not.toHaveBeenCalled();
      expect(c().saveInFlight()).toBeFalse();
    });
  });

  it('CF-005: the pill X runs the Cancel path', () => {
    init();
    (TestBed.inject(OpenitemsService) as any).pillCloseEvent.next({ id: 3, closeDirtyForm: true });
    expect(c().cancelForm).toHaveBeenCalled();
  });
});
