import { CommonModule, Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  effect,
  inject,
  OnDestroy,
  OnInit,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormArray,
  ReactiveFormsModule,
  UntypedFormBuilder,
  UntypedFormGroup,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { firstValueFrom, Observable, of, timer } from 'rxjs';
import { catchError, map, take } from 'rxjs/operators';

import {
  DictFilter,
  DictTerm,
  MidasFunctions,
  SmarTrackRules,
  SmarTrackRulesQualifyingConditions,
  SmarTrackRulesSaveResponse,
} from 'projects/cm-midas-api';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { SmarTrackDefinitionHeaderChecks } from 'src/cm-core/classes/smartrack-definition-header-checks';
import { askSmarTrackMessage } from 'src/cm-core/classes/smartrack-definition-listing';
import {
  markControlPathsTouched,
  ModalResponseButton,
  touchedControlPaths,
  Utilities,
} from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { fromFlat, StElapsedDraft, summarizeTree } from 'src/cm-core/controls/smartrack-condition-builder/condition-adapter';
import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';
import { FormFooterComponent } from 'src/cm-core/layout/public_api';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { SmarTrackActiveModalComponent } from 'src/cm-core/modal/smartrack-active-modal/smartrack-active-modal.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import {
  SmarTrackDefinitionSidebarAction,
  SmarTrackDefinitionSidebarDetails,
  WorklistSettingsSidebarDetails,
} from 'src/cm-model/smartrack-definition';
import { NEW_WORKLIST_RULE_SEGMENT, WorklistRuleDefinitionStorageEntity } from 'src/cm-model/worklist-rule-definition';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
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
import {
  SmarTrackDefinitionAccessLogService,
  SmarTrackDefinitionAccessSession,
} from 'src/cm-services/smartrack/smartrack-definition-access-log.service';
import { WorklistRuleDefinitionApiService } from 'src/cm-services/system-management/worklist-rule-definition-api.service';
import { WorklistRuleAssigneeTabComponent, newRecipientRow } from '../assignee-tab/worklist-rule-assignee-tab.component';
import { WorklistRuleDetailsModalComponent } from '../details-modal/worklist-rule-details-modal.component';
import { WorklistRuleProcessModalComponent } from '../process-rule-modal/worklist-rule-process-modal.component';
import { WorklistRuleGeneralTabComponent } from '../general-tab/worklist-rule-general-tab.component';
import { takeWorklistRuleCopy, takeWorklistRulePreLoad } from '../landing/worklist-rule-definition-listing';
import {
  EditableRuleType,
  FOLLOWUP_ATTRIBUTE_OPTIONS,
  INSTRUCTIONS_MAX_LENGTH,
  isEditableRuleType,
  MAX_LENGTH,
  MONITOR_KEYS,
  MonitorKey,
  NOTES_MAX_LENGTH,
  RULE_TYPE_FILTER_PARAMETER,
  RULE_TYPE_LABEL,
  SECURE_INSTRUCTIONS_ID,
  SECURE_OVERRIDE_FUNCTION,
  TARGET_TABLE_ENCOUNTER,
  TARGET_TABLE_REGISTRANT,
  WRD_DIALOG_TITLE,
  WRD_FORM_NAME,
  WRD_HELP_KEY,
  WRD_MESSAGES,
} from '../models/worklist-rule-definition.constants';
import { inlineError } from '../models/worklist-rule-definition.form-state';
import {
  buildRulePayload,
  copyAsNewBase,
  editableRuleType,
  resetRuleForMonitor,
  ruleToFormValue,
} from '../models/worklist-rule-definition.mapper';
import { ruleMatrix } from '../models/worklist-rule-definition.matrix';
import {
  AssignKind,
  defaultModuleUiState,
  DictValue,
  hasTerm,
  ModuleUiState,
  RuleFormValue,
  termOf,
  WorklistRuleDefinitionTab,
} from '../models/worklist-rule-definition.model';
import {
  appearMoreThanOnceChanged,
  elapsedTimeError,
  focusCheckDue,
  focusCheckMonitor,
  followupDaysValidator,
  followupError,
  hasInvalidCacheCharacters,
  isAhrqPsoTarget,
  monitorTableChanged,
  noPrimaryAssignee,
  sampleRateValidator,
  virtualWorklistCheckDue,
  when,
} from '../models/worklist-rule-definition.validation';
import { WORKLIST_RULE_CONDITION_SOURCE_PROVIDER } from './worklist-rule-condition-source';
import { WorklistRuleDefinitionEditorTestIds } from './worklist-rule-definition-editor.testids';

const GENERAL_CONTROLS = ['Monitor', 'Module', 'Focus', 'ElapsedField', 'ElapsedTime', 'Conditions', 'Active'];
const SETTINGS_CONTROLS = [
  'AccessFunction',
  'ReferenceDate',
  'FollowupDays',
  'FollowupAttribute',
  'SampleRate',
  'AllowRemove',
  'AppearMoreThanOnce',
  'AutoComplete',
  'Instructions',
  'Notes',
];
const ASSIGNEE_CONTROLS = ['AssignKind', 'AssignTo', 'SendEmail', 'ProviderAssignTo', 'SendProviderEmail', 'VirtualWorklist', 'Recipients', 'Recipient', 'EmailOption'];

/** `processInvalidSave`'s tab map (`getTabReferences`): Header and the Settings sidebar are not tabs. */
const TABS_ENUM: { [key: number]: string } = {
  [-1]: 'Header',
  0: WorklistRuleDefinitionTab.General,
  1: WorklistRuleDefinitionTab.Assignee,
};

/** `customPattern` is the error key `Utilities.validationError` renders verbatim. */
const pattern = (message: string | null): ValidationErrors | null => (message ? { customPattern: message } : null);

/**
 * SmarTrack → **Worklist / Rule Definition** (`STDW`) — the per-rule editor for Worklist rules, Focus rules
 * and Patient Tracking Lists. Legacy: `SmarTrackWorklists/WorklistRuleDefn.vb`.
 *
 * **Built from Indicator Definition's editor** (`indicator-definition-editor.component.ts`, the reference
 * form): the inline-edit header with Confirm (D-2, D-33), the shared header checks / active modal / access-log
 * session (promoted to shared code, T3.0), the Settings + Rule summary panel in the global sidebar (live edit,
 * no Apply/Cancel — D-38), the lock-in-the-GET contract, `cm-st-condition-builder` and `cm-form-footer`.
 * Worklist-specific: the General / Assignee tabs (`sympl-tabs`, CF-031), the type × monitor matrix and the
 * legacy save sequence (`FormDataSave` L3625-3865) in its order.
 *
 * ### Shape
 * One reactive form: `Header` (Name / Code / Title, from the shared header checks), `General`, `Settings`
 * (rendered in the sidebar against this same group) and `Assignee`. Conditional mandatory fields follow the
 * rule matrix through `when(...)` validators, re-run by {@link revalidate} whenever the type or monitor
 * changes. `buildRulePayload` (carried legacy `UpdateData`) writes every persisted member, derived ones
 * included (`MonitorType` / `TargetTable`, CF-018).
 *
 * ### Lock
 * A saved rule's `^MIDIC(136)` lock is taken by `SmarTrackDefnGet` — on the landing (handed over via the
 * pre-load stash) or here on a direct URL. Contention is announced (CF-024) and can open read-only through
 * `SmarTrackDefnGetReadOnly`. Save keeps the lock (`saveOnly=1`, IRIS re-locks); Save & close releases it
 * (`saveOnly=0`); every other exit releases it through {@link cleanupPage} with the id. A new rule holds no
 * lock until its first Save, then re-reads to take one ({@link acquireLockAfterFirstSave}).
 */
@Component({
  selector: 'cm-app-worklist-rule-definition-editor',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './worklist-rule-definition-editor.component.html',
  styleUrls: ['./worklist-rule-definition-editor.component.scss'],
  imports: [
    CommonModule,
    ReactiveFormsModule,
    AlloyFormsModule,
    NgxSpinnerModule,
    CmCoreModule,
    FormFooterComponent,
    SelectFirstInvalidDirective,
    WorklistRuleGeneralTabComponent,
    WorklistRuleAssigneeTabComponent,
  ],
  // CF-002: the condition builder's server calls go through this screen's STDW-gated controller.
  providers: [WORKLIST_RULE_CONDITION_SOURCE_PROVIDER],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class WorklistRuleDefinitionEditorComponent
  extends ModuleComponent<SmarTrackRules, WorklistRuleDefinitionStorageEntity>
  implements OnInit, OnDestroy
{
  /** Test IDs for e2e testing */
  public readonly testIds = WorklistRuleDefinitionEditorTestIds;
  protected readonly maxLength = MAX_LENGTH;
  protected readonly Tab = WorklistRuleDefinitionTab;

  protected readonly ruleType = signal<EditableRuleType | null>(null);
  protected readonly headerConfirmed = signal(false);
  protected readonly committedHeader = signal({ Name: '', Code: '', Title: '' });
  protected readonly savedName = signal('');
  protected readonly saveInFlight = signal(false);
  protected readonly isSaved = signal(false);
  protected readonly active = signal(true);
  protected readonly readOnly = signal(false);
  protected readonly monitor = signal<MonitorKey | ''>('');
  protected readonly moduleOid = signal(0);
  protected readonly conditions = signal<SmarTrackRulesQualifyingConditions[]>([]);
  protected readonly conditionDrafts = signal<Array<StElapsedDraft | null>>([]);
  /** The condition fields the user touched (the builder's `touched`), so their errors survive a pill switch. */
  protected readonly conditionTouchedPaths = signal<string[]>([]);
  protected readonly copied = signal(false);
  protected readonly copiedFrom = signal('');
  /** Opened by the landing's Duplicate (not the empty state's Copy from) — the pill reads "Duplicate <type>". */
  protected readonly duplicated = signal(false);
  protected readonly settingsOpen = signal(false);
  protected readonly summaryOpen = signal(false);
  protected readonly activeTab = signal<WorklistRuleDefinitionTab>(WorklistRuleDefinitionTab.General);
  protected readonly vwlEnabled = signal(false);
  protected readonly moduleUi = signal<ModuleUiState>(defaultModuleUiState());
  protected readonly secureInstructions = signal(false);
  protected readonly secureOverrideFlag = signal(false);
  protected readonly submitted = signal(false);
  /** Bumped whenever validity or a plain-field state may have changed; the OnPush tabs re-read on it. */
  protected readonly revision = signal(0);

  protected readonly matrix = computed(() => ruleMatrix(this.ruleType(), this.monitor(), this.moduleOid() > 0));
  protected readonly isWorklist = computed(() => this.ruleType() === 'Worklist');
  protected readonly typeLabel = computed(() => {
    const type = this.ruleType();
    return type ? RULE_TYPE_LABEL[type] : '';
  });
  protected readonly pageTitle = computed(
    () => this.savedName() || `${this.duplicated() ? 'Duplicate' : 'New'} ${this.typeLabel()}`
  );
  /** Delete: a saved rule that is not read-only (engg-task tools table; legacy `btnDeleteRule.Enabled`). */
  protected readonly showDeleteButton = computed(() => this.isSaved() && !this.readOnly());
  protected readonly canDelete = computed(() => this.showDeleteButton() && !this.saveInFlight());
  protected readonly copyFromParameter = computed(() => {
    const type = this.ruleType();
    return type ? RULE_TYPE_FILTER_PARAMETER[type] : '';
  });
  protected readonly canCopy = computed(() => !this.isSaved() && !this.copied() && !this.readOnly());
  protected readonly focusFilterParameter = computed(() => `E,P^${this.authenticationService?.getUser?.()?.OID ?? ''}`);
  protected readonly elapsedLookupId = computed(
    () => `${this.authenticationService?.getSessionId?.() ?? ''}..${this.moduleOid() || 0}`
  );
  /** Settings tool flagged after a blocked Save when a Settings control is invalid (CF-001 / CF-038 row). */
  protected readonly settingsInvalid = computed(() => {
    this.revision();
    return SETTINGS_CONTROLS.some((name) => {
      const control = this.settingsForm?.get(name);
      return !!control && control.enabled && control.invalid;
    });
  });

  /** Focus trigger for `[(appSelectFirstInvalid)]`. */
  protected focusInvalidField = false;
  protected headerSubmitted = false;

  private readonly generalTab = viewChild(WorklistRuleGeneralTabComponent);
  private readonly assigneeTab = viewChild(WorklistRuleAssigneeTabComponent);
  private readonly destroyRef = inject(DestroyRef);
  private readonly api = inject(WorklistRuleDefinitionApiService);
  private readonly accessLogSessions = inject(SmarTrackDefinitionAccessLogService);
  private accessSession: SmarTrackDefinitionAccessSession | null = null;
  private conditionsValid = true;
  private oid = 0;
  private nonce = 0;
  /** The rule the payload is spread over (legacy `mSTRule`: the loaded, copied or last saved rule). */
  private baseRecord: SmarTrackRules | null = null;
  /** Suppresses user-change side effects while the form is patched programmatically. */
  private patching = false;
  private lastModuleOid = 0;
  /**
   * The conditions exactly as loaded (or last saved) and whether the user has edited them since. Legacy keeps each
   * untouched node's original `Tag` and re-encodes values only when a node is edited (`UpdateConditionValues`), so an
   * untouched rule saves its loaded rows verbatim; the builder's `toFlat` would otherwise re-encode every row
   * (strips interior `=`, re-maps SetOfCodes, forces Unless off on Is Like rows).
   */
  private loadedConditions: SmarTrackRulesQualifyingConditions[] = [];
  private conditionsTouched = false;
  private sidebarShown = false;
  private detailsOpen = false;
  private settingsRevealTick = 0;
  private ahrqPsoBlocked = false;
  private restoredTab: string | null = null;
  /** The touched control paths a restored pill brought back, re-applied after the base view init. */
  private restoredTouched: string[] | null = null;

  /**
   * The shared header checks (T3.0), Worklist configuration: a duplicate Name asks to proceed on Confirm / Save, Title is
   * mandatory and unique for Worklist rules only (L5393, L2678-2693), and the reserved `…:nnn` code pattern and
   * code duplicate are hard blocks (L2728-2738). Lengths 65 / 15 / 60 (D-4, D-5).
   */
  private readonly headerChecks = new SmarTrackDefinitionHeaderChecks({
    header: () => this.headerForm,
    oid: () => this.oid,
    checkName: (name: string, oid: number) =>
      this.api.isNameDuplicate(name, oid).pipe(map((duplicate) => (duplicate ? name : ''))),
    checkCode: (code: string, oid: number) => this.api.checkCodeDuplicate(code, oid),
    checkTitle: (title: string, oid: number) => (this.isWorklist() ? this.api.isTitleDuplicate(title, oid) : of(false)),
    dictionaryService: inject(DictionaryService),
    askYesNo: (message: string) => this.askYesNo(message),
    messages: WRD_MESSAGES,
    changed: () => this.bump(),
  });

  constructor(
    authenticationService: AuthenticationService,
    patientService: PatientService,
    fb: UntypedFormBuilder,
    router: Router,
    route: ActivatedRoute,
    toastr: ToastrService,
    modalService: BsModalService,
    openItemsService: OpenitemsService,
    customValidators: CMValidators,
    lockingService: LockingService,
    cd: ChangeDetectorRef,
    coreService: CoreService,
    accesslogService: AccessLogService,
    fieldRulesService: FieldRulesService,
    loaderService: LoaderService,
    rulesService: RulesService,
    spinner: NgxSpinnerService,
    helpService: HelpService,
    toastService: ToastNotificationService,
    private readonly location: Location
  ) {
    super(
      authenticationService,
      patientService,
      fb,
      router,
      route,
      toastr,
      modalService,
      openItemsService,
      customValidators,
      lockingService,
      cd,
      coreService,
      accesslogService,
      fieldRulesService,
      loaderService,
      rulesService,
      spinner,
      CMFunctionsTree.WorklistRuleDefinition,
      helpService,
      toastService
    );
    this.formName = WRD_FORM_NAME;
    // The matrix-disabled Behavior check boxes (legacy `chkAllowRemove` / `chkAppearMoreThanOnce` .Enabled): reactive
    // forms disable through the control, never a `[disabled]` binding next to `formControlName`.
    effect(() => {
      const m = this.matrix();
      const locked = this.moduleUi().appearMoreThanOnceLocked;
      const readOnly = this.readOnly();
      untracked(() => this.applyControlStates(m.removeDisabled, m.fixedTargetMonitor || locked, readOnly));
    });
  }

  private applyControlStates(removeDisabled: boolean, dupsDisabled: boolean, readOnly: boolean): void {
    const settings = this.settingsForm;
    if (!settings || readOnly) {
      return;
    }
    const toggle = (name: string, disabled: boolean): void => {
      const control = settings.get(name);
      if (control && disabled !== control.disabled) {
        if (disabled) {
          control.disable({ emitEvent: false });
        } else {
          control.enable({ emitEvent: false });
        }
      }
    };
    toggle('AllowRemove', removeDisabled);
    toggle('AppearMoreThanOnce', dupsDisabled);
  }

  // ---------------------------------------------------------------------------
  // Form construction
  // ---------------------------------------------------------------------------

  /**
   * Called twice: the base constructor runs it before this class's fields exist (the validators close over
   * `this`), so the first call returns an empty group.
   */
  protected override getReactiveForm(): UntypedFormGroup {
    if (!this.headerChecks) {
      return this.fb.group({});
    }
    const cv = this.customValidators;
    const dictionaryRequired = Validators.compose([Validators.required, cv.dictionaryRequiredValidator()]);
    const m = (): ReturnType<typeof ruleMatrix> => this.matrix();
    return this.fb.group({
      Header: this.headerChecks.buildHeader(this.fb, cv, {
        nameMax: MAX_LENGTH.description,
        codeMax: MAX_LENGTH.code,
        titleMax: MAX_LENGTH.title,
        titleRequired: () => this.isWorklist(),
      }),
      General: this.fb.group({
        // D-7 / PO-6: no default; required (legacy bold label L970).
        Monitor: ['', [Validators.required]],
        Module: [null, [when(() => m().moduleVisible, dictionaryRequired)]],
        Focus: [null, [when(() => m().isFocus, dictionaryRequired)]],
        ElapsedField: [null, [when(() => m().elapsedVisible, dictionaryRequired)]],
        ElapsedTime: [
          '',
          [
            // CF-001: every validator gated on visibility, so a hidden field can never block Save unseen.
            when(() => m().elapsedVisible, Validators.required),
            when(() => m().elapsedVisible, Validators.maxLength(MAX_LENGTH.elapsedTime)),
            when(() => m().elapsedVisible, cv.noInvalidCacheCharacters()),
            // D-36: > 0 and at most two decimals (legacy L3703-3715), shown inline as well as at save.
            when(
              () => m().elapsedVisible,
              (control: AbstractControl) =>
                `${control.value ?? ''}` === '' || hasInvalidCacheCharacters(`${control.value ?? ''}`)
                  ? null
                  : pattern(elapsedTimeError(`${control.value ?? ''}`))
            ),
          ],
        ],
        // Only while the builder is rendered (not for Monitor = Indicator).
        Conditions: [
          [],
          [
            when(
              () => m().conditionsVisible,
              (): ValidationErrors | null =>
                this.conditionsValid ? null : pattern('Correct the highlighted condition errors.')
            ),
          ],
        ],
        Active: [true],
      }),
      Settings: this.fb.group({
        // L5394: mandatory for Worklist rules (and the D-30 warning bar).
        AccessFunction: [null, [when(() => m().accessFunctionRequired, dictionaryRequired)]],
        ReferenceDate: [null, [this.followupValidator('ReferenceDate')]],
        FollowupDays: [
          '',
          [
            when(() => m().followupVisible, Validators.maxLength(MAX_LENGTH.followupDays)),
            when(() => m().followupVisible, cv.noInvalidCacheCharacters()),
            when(() => m().followupVisible, followupDaysValidator),
            this.followupValidator('FollowupDays'),
          ],
        ],
        FollowupAttribute: ['', [this.followupValidator('FollowupAttribute')]],
        // L1421-1422: mandatory, 5 characters, 1-100; default 100 (L5307).
        SampleRate: ['100', [Validators.required, Validators.maxLength(MAX_LENGTH.sampleRate), cv.noInvalidCacheCharacters(), sampleRateValidator]],
        AllowRemove: [true],
        AppearMoreThanOnce: [false],
        AutoComplete: [false],
        Instructions: [
          '',
          [
            when(() => m().instructionsVisible, Validators.maxLength(INSTRUCTIONS_MAX_LENGTH)),
            when(() => m().instructionsVisible, cv.noInvalidCacheCharacters()),
          ],
        ],
        Notes: ['', [Validators.maxLength(NOTES_MAX_LENGTH), cv.noInvalidCacheCharacters()]],
      }),
      Assignee: this.fb.group({
        AssignKind: ['Employee'],
        AssignTo: [null],
        SendEmail: ['No'],
        ProviderAssignTo: [null],
        SendProviderEmail: ['No'],
        VirtualWorklist: [null],
        Recipients: new FormArray([]),
      }),
    });
  }

  /**
   * Follow-up (legacy `FormDataSave` L3740-3756) as field validators, so the error lands on the field the user
   * must fix, in the Settings panel: a Reference date is required once days or an attribute is set, and with a
   * Reference date the days and the attribute go together. Only for the rules that show Follow-up.
   */
  private followupValidator(field: 'ReferenceDate' | 'FollowupDays' | 'FollowupAttribute'): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const group = control.parent;
      if (!group || !this.matrix?.().followupVisible) {
        return null;
      }
      const message = followupError({
        FollowupDays: `${group.get('FollowupDays')?.value ?? ''}`,
        FollowupAttribute: `${group.get('FollowupAttribute')?.value ?? ''}`,
        ReferenceDate: group.get('ReferenceDate')?.value as DictValue,
      });
      if (message === WRD_MESSAGES.followupNoReferenceDate) {
        return field === 'ReferenceDate' ? pattern(message) : null;
      }
      if (message === WRD_MESSAGES.followupDaysMissing) {
        return field === 'FollowupDays' ? pattern(message) : null;
      }
      if (message === WRD_MESSAGES.followupAttributeMissing) {
        return field === 'FollowupAttribute' ? pattern(message) : null;
      }
      return null;
    };
  }

  protected override getTabReferences(): { ByField; ByTab? } {
    const byField: Record<string, number> = {};
    ['Name', 'Code', 'Title', ...SETTINGS_CONTROLS].forEach((name) => (byField[name] = -1));
    GENERAL_CONTROLS.forEach((name) => (byField[name] = 0));
    ASSIGNEE_CONTROLS.forEach((name) => (byField[name] = 1));
    return { ByField: byField };
  }

  /** Nothing to normalise: {@link buildPayload} composes the record explicitly. */
  protected cleanUpForm(): void {
    // Intentionally empty.
  }

  protected get headerForm(): UntypedFormGroup {
    return this.theForm?.get('Header') as UntypedFormGroup;
  }

  protected get generalForm(): UntypedFormGroup {
    return this.theForm?.get('General') as UntypedFormGroup;
  }

  protected get settingsForm(): UntypedFormGroup {
    return this.theForm?.get('Settings') as UntypedFormGroup;
  }

  protected get assigneeForm(): UntypedFormGroup {
    return this.theForm?.get('Assignee') as UntypedFormGroup;
  }

  private get recipients(): FormArray {
    return this.assigneeForm?.get('Recipients') as FormArray;
  }

  // ---------------------------------------------------------------------------
  // Lifecycle
  // ---------------------------------------------------------------------------

  ngOnInit(): void {
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    this.functionCode = (this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions) ?? MidasFunctions.STDW;

    const segment = this.route.snapshot.paramMap.get('OID') ?? '';
    const newMatch = NEW_WORKLIST_RULE_SEGMENT.exec(segment);
    const requestedType = newMatch && isEditableRuleType(newMatch[1]) ? newMatch[1] : null;
    this.nonce = newMatch ? Number(newMatch[2]) || 0 : 0;
    this.oid = newMatch ? 0 : Number(segment) || 0;
    this.ruleType.set(requestedType);

    // CF-030: a system-level screen drops any patient a previous pill left in the service.
    this.patientService.clearPatient();

    this.theData = { OID: this.oid, LockID: 0 };
    this.theForm = this.getReactiveForm();
    this.wireForm();
    this.loadSessionSupport();

    this.sidebarCommentService.smartrackDefinitionAction$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((action) => this.onSidebarAction(action));

    const restored = this.initializePageTracking();
    this.accessSession = restored
      ? this.accessLogSessions.restore(this.footerItemIndex, this.functionCode, this.AccessLogID)
      : (this.accessLogSessions.takeHandOff(this.functionCode) ?? this.accessLogSessions.open(this.functionCode));
    this.accessLogSessions.attach(this.footerItemIndex, this.accessSession);
    if (restored) {
      if (this.readOnly()) {
        // An Open-as-Read-Only pill comes back read-only, and holds no lock.
        this.theForm.disable({ emitEvent: false });
      }
      if (this.settingsOpen() || this.summaryOpen()) {
        this.showSidebar();
      }
      if (
        this.headerChecks.nameAccepted &&
        !`${this.headerForm.get('Code')?.value ?? ''}`.trim() &&
        !this.headerChecks.snapshot().pendingAutoCode
      ) {
        this.headerChecks.allocateAutoCode();
      }
      return;
    }

    if (this.oid > 0) {
      // Consume the lock the landing took before navigating, so the editor never takes a second one.
      const preLoad = takeWorklistRulePreLoad(this.oid);
      if (preLoad?.readOnly) {
        this.loadExisting(true);
      } else if (preLoad?.rule) {
        // The stashed lock id is the one the landing took; it wins over whatever the record carries.
        this.applyExisting({ ...preLoad.rule, LockID: preLoad.lockId }, false);
      } else {
        // Direct URL, deep link, browser back: the Get takes the record lock.
        this.loadExisting(false);
      }
      return;
    }
    if (!requestedType) {
      // Without a type or an OID there is nothing to show; say so rather than render an empty record.
      this.toastService.genericToast(WRD_FORM_NAME, 'Choose a rule type from Create.', 'warning');
      this.handBackAccess();
      this.cleanupPage(0);
      void this.router.navigate([`/${this.moduleFunction.DefaultRoute}${this.functionCode}`]);
      return;
    }

    // Code is auto-assigned only after the rule name is accepted (checkName → allocateAutoCode), as Indicator Definition.
    const copy = takeWorklistRuleCopy(this.nonce);
    if (copy?.source) {
      this.duplicated.set(true);
      this.applyCopy(copy.source, copy.from);
      this.updateMyFooter({ description: this.pageTitle() });
    } else {
      this.applyRecord(null);
    }
    this.resetPristine();
  }

  override ngAfterViewInit(): void {
    super.ngAfterViewInit();
    // The base `setFormStatus` marks a pristine form untouched (every control): put the restored touched fields back.
    if (this.restoredTouched?.length) {
      markControlPathsTouched(this.theForm, this.restoredTouched);
      this.cd?.detectChanges();
    }
    this.restoredTouched = null;
    if (this.restoredTab) {
      // CF-031: a restored pill lands back on the tab it was left on (sympl-tabs + the base setActiveTab).
      timer(0)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => {
          this.selectedTab = this.restoredTab;
          this.setActiveTab();
        });
    }
  }

  /** A logout tears the page down without {@link cleanupPage}; the reserved code is cancelled here. */
  override ngOnDestroy(): void {
    if (!this.pageCleanup && !this.authenticationService.isUserLoggedIn()) {
      this.headerChecks.releaseAutoCode();
    }
    this.hideSidebar();
    this.accessLogSessions.detach(this.footerItemIndex);
    this.headerChecks.dispose();
    super.ngOnDestroy();
  }

  /**
   * Every exit path (Cancel, pill X, the unsaved-changes Discard, Save & close, after Delete) reaches this with
   * `theData.LockID`, so a saved rule's lock is released by `super.cleanupPage`; an unsaved reserved code is
   * cancelled (`CodeAutoAssignCancel`, L3611-3614).
   */
  override cleanupPage(lockOID?: number): void {
    this.headerChecks.releaseAutoCode();
    this.accessLogSessions.close(this.accessSession, false);
    this.accessSession = null;
    // AB#1778958: the session row is closed above - the base class must not post a second exit on AccessLogID
    this.accessLogEntryClosed = true;
    super.cleanupPage(lockOID ?? 0);
  }

  private handBackAccess(): void {
    this.accessLogSessions.handOff(this.functionCode, this.accessSession);
    this.accessSession = null;
  }

  /** Keeps the signal mirrors and the conditional validators in step with the form. */
  private wireForm(): void {
    this.theForm.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.syncSignals();
      this.refreshSidebar();
    });
    // Every value / status / touched / pristine event re-derives the computed view state (OnPush).
    this.theForm.events.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.bump());
    // Follow-up's three fields validate against each other (L3740-3756).
    this.settingsForm.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      ['ReferenceDate', 'FollowupDays', 'FollowupAttribute'].forEach((name) =>
        this.settingsForm.get(name)?.updateValueAndValidity({ emitEvent: false })
      );
    });
  }

  private syncSignals(): void {
    const general = this.generalForm?.getRawValue() ?? {};
    this.monitor.set((general.Monitor as MonitorKey) || '');
    this.moduleOid.set(Number((general.Module as DictValue)?.OID) || 0);
    this.active.set(general.Active !== false);
    this.bump();
  }

  /**
   * `invalidTabAndFields` is a snapshot taken by `processInvalidSave`; drop the fields the user has since fixed
   * so a tab's alert icon clears once its last invalid field is valid (new errors still wait for the next Save).
   */
  private pruneInvalidTabs(): void {
    if (!(this.invalidTabAndFields instanceof Map) || !this.theForm) {
      return;
    }
    const groups: Record<string, UntypedFormGroup> = {
      [WorklistRuleDefinitionTab.General]: this.generalForm,
      [WorklistRuleDefinitionTab.Assignee]: this.assigneeForm,
    };
    Object.entries(groups).forEach(([tab, group]) => {
      const fields = this.invalidTabAndFields.get(tab);
      if (!(fields instanceof Set)) {
        return;
      }
      fields.forEach((name) => {
        if (!group?.get(name)?.invalid) {
          fields.delete(name);
        }
      });
      if (!fields.size) {
        this.invalidTabAndFields.delete(tab);
      }
    });
  }

  private bump(): void {
    this.pruneInvalidTabs();
    this.revision.update((v) => v + 1);
  }

  /** Re-runs every validator after the type or monitor changed (the `when(...)` conditions moved). */
  private revalidate(): void {
    this.updateFormValidity(this.theForm);
    this.bump();
  }

  /** Session lookups (L3868-3869), the VWL switch (L3896-3899) and the Instructions secure-comment flag (CF-006). */
  private loadSessionSupport(): void {
    // Prepares IndicatorToMonitor / MonitorElapsedTimeMods for this session; legacy ignores the result too.
    this.api
      .sessionPrep()
      .pipe(catchError(() => of(false)), takeUntilDestroyed(this.destroyRef))
      .subscribe();
    this.api
      .isVirtualWorklistEnabled()
      .pipe(catchError(() => of(false)), takeUntilDestroyed(this.destroyRef))
      .subscribe((enabled) => this.vwlEnabled.set(!!enabled));
    this.secureOverrideFlag.set(
      !!this.authenticationService.hasFunctionOrWorklistFunctionSecurity(SECURE_OVERRIDE_FUNCTION, true, false, true, false)
    );
    this.secureOverride = this.secureOverrideFlag();
    this.coreService
      .getSecureComment(SECURE_INSTRUCTIONS_ID)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response: { Secured?: boolean }) => {
          this.secureInstructions.set(!!response?.Secured);
          this.refreshSidebar();
        },
        error: (err) => console.error(err),
      });
  }

  /**
   * The cm-text / cm-dictionary controls report their first programmatic writes as edits, after the view
   * renders — so the reset is deferred a tick, and only applies while nothing has been typed.
   */
  private resetPristine(): void {
    timer(0)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        const typed = ['Name', 'Title'].some((name) => `${this.headerForm?.get(name)?.value ?? ''}`.trim() !== '');
        if (typed || this.headerConfirmed() || (this.copied() && !this.duplicated()) || !this.theForm) {
          return;
        }
        this.theForm.markAsPristine();
        this.theForm.markAsUntouched();
        this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
      });
  }

  /** Ends a programmatic patch on the next tick, so the dictionaries' echoed `(changed)` events are ignored. */
  private endPatch(): void {
    timer(0)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.patching = false;
        this.assigneeTab()?.primeLoadedValues();
      });
  }

  // ---------------------------------------------------------------------------
  // Load (lock in the GET) and pill tracking
  // ---------------------------------------------------------------------------

  /**
   * Loads a saved rule. `SmarTrackDefnGet` takes the record lock (legacy `WorklistRuleDefn.vb` L4132 →
   * `ModuleBaseForm.HandleLockInfo` L2276-2316), so contention from another session, another app or the legacy
   * client comes back as `LockID` 0 with a `LockMessage` — announced, with Cancel / Open as Read-Only.
   * `STDW` has no `IDView`, so read-only is the payload path (`SmarTrackDefnGetReadOnly`, no lock).
   */
  private loadExisting(readOnly: boolean): void {
    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    (readOnly ? this.api.getRuleReadOnly(this.oid) : this.api.getRule(this.oid))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rule) => {
          this.spinner?.hide();
          if (!rule || !editableRuleType(rule)) {
            // An Indicator (or unknown) rule is not edited here.
            const lockId = readOnly ? 0 : (rule?.LockID ?? 0);
            if (lockId > 0) {
              this.lockingService.removeLock(lockId);
            }
            this.leaveWithMessage('The rule could not be opened here.', 'warning');
            return;
          }
          if (!readOnly && !((rule.LockID ?? 0) > 0) && `${rule.LockMessage ?? ''}`.trim()) {
            this.theData = { ...this.theData, OID: this.oid, LockID: 0 };
            this.showRecordLockedOnLoadMessage({ ...rule, OID: this.oid, LockID: 0 }, () => this.loadExisting(true));
            return;
          }
          if (!readOnly && !((rule.LockID ?? 0) > 0)) {
            // No lock and no message (mmLock places none in some non-contention cases): the edit would be unprotected,
            // so announce it and offer read-only, the same Cancel / Open as Read-Only choice (launch-paths §3e).
            this.theData = { ...this.theData, OID: this.oid, LockID: 0 };
            this.showRecordLockedOnLoadMessage(
              { ...rule, OID: this.oid, LockID: 0, LockMessage: WRD_MESSAGES.lockNotTaken },
              () => this.loadExisting(true)
            );
            return;
          }
          this.applyExisting(rule, readOnly);
        },
        error: () => {
          this.spinner?.hide();
          this.leaveWithMessage('The rule could not be opened.', 'error');
        },
      });
  }

  private leaveWithMessage(message: string, kind: 'warning' | 'error'): void {
    this.toastService.genericToast(WRD_FORM_NAME, message, kind);
    this.handBackAccess();
    this.cleanupPage(0);
    void this.router.navigate([`/${this.moduleFunction.DefaultRoute}${this.functionCode}`]);
  }

  /** Renders a loaded record: header confirmed and accepted as saved, the lock kept on `theData`. */
  private applyExisting(rule: SmarTrackRules, readOnly: boolean): void {
    this.isSaved.set(true);
    this.ruleType.set(editableRuleType(rule));
    this.theData = {
      ...this.theData,
      OID: this.oid,
      Code: rule.Code ?? '',
      Name: rule.Name ?? '',
      LockID: readOnly ? 0 : (rule.LockID ?? 0),
      LockMessage: rule.LockMessage ?? '',
    };
    this.applyRecord(rule);
    // The saved header is accepted as-is; the checks re-run (with this OID) only when it changes.
    this.headerChecks.restore({
      lastName: `${rule.Name ?? ''}`,
      lastCode: `${rule.Code ?? ''}`,
      lastTitle: `${rule.WorklistText ?? ''}`,
    });
    this.savedName.set(`${rule.Name ?? ''}`);
    this.headerConfirmed.set(true);
    this.headerSubmitted = true;
    this.commitHeader();
    if (readOnly) {
      this.enterReadOnly();
    } else {
      this.updateMyFooter({ description: this.pageTitle() });
    }
    this.theForm.markAsPristine();
    this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
    this.refreshSidebar();
    this.cd?.detectChanges();
  }

  private enterReadOnly(): void {
    this.isInquiryMode = true;
    this.readOnly.set(true);
    this.theForm.disable({ emitEvent: false });
    this.updateMyFooter({ name: `${this.formName} - Read-Only`, description: this.pageTitle() });
  }

  /** Returns true when the pill was restored from session storage. */
  protected initializePageTracking(): boolean {
    const recordKey = this.oid > 0 ? `${this.oid}` : `new-${this.ruleType()}-${this.nonce}`;
    const componentKey = `${this.moduleFunction.GetPillKey(this.functionCode, this.oid, 0, 0)}|${recordKey}`;
    const route = this.router.url.split('?')[0].split('#')[0];
    const fromStorage = this.getOrInitializePill({
      Name: this.formName,
      Description: this.pageTitle(),
      Route: route,
      componentKey,
    });

    let restored = false;
    if (fromStorage) {
      const stored = this.getStoredData();
      if (stored) {
        this.AccessLogID = stored.accessLogID;
        this.isDirty = stored.isDirty;
        this.submittedInvalid = stored.submittedInvalid ?? false;
        this.submitted.set(this.submittedInvalid);
        this.invalidTabAndFields = this.reviveInvalidTabs(stored.invalidTabAndFields);
        this.assignDataFromStorage(stored);
        restored = true;
      }
    }

    this.updateMyFooter({ componentKey, description: this.pageTitle() });

    // CF-005: the pill "X" runs the same path as Cancel.
    this.openItemsService.pillCloseEvent.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.theForm, this.theData, this.accessLog, event.closeDirtyForm);
      }
    });
    return restored;
  }

  /**
   * The pill storage keeps `invalidTabAndFields` as `Array.from(map.entries())`, and a `Set` JSON-stringifies to
   * `{}` — so a restored tab's field set comes back as a plain object, and {@link pruneInvalidTabs}' `forEach`
   * would throw on every {@link bump} (stale errors, a dead Confirm, and an unwired pill X). Each tab is revived
   * with all of its controls; the next prune drops the ones that are valid.
   */
  private reviveInvalidTabs(stored: unknown): Map<string, Set<string>> {
    const revived = new Map<string, Set<string>>();
    if (!(stored instanceof Map)) {
      return revived;
    }
    const controlsByTab: Record<string, string[]> = {
      [TABS_ENUM[-1]]: ['Name', 'Code', 'Title'],
      [WorklistRuleDefinitionTab.General]: GENERAL_CONTROLS,
      [WorklistRuleDefinitionTab.Assignee]: ASSIGNEE_CONTROLS,
    };
    stored.forEach((fields: unknown, tab: string) => {
      if (fields instanceof Set) {
        revived.set(tab, fields as Set<string>);
      } else if (Array.isArray(fields)) {
        revived.set(tab, new Set(fields as string[]));
      } else {
        revived.set(tab, new Set(controlsByTab[tab] ?? []));
      }
    });
    return revived;
  }

  protected override getTheDataToStore(): WorklistRuleDefinitionStorageEntity | string {
    const result = super.getTheDataToStore();
    if (typeof result !== 'string') {
      result.accessLogID = this.accessSession?.id ?? 0;
    }
    return result;
  }

  // ---------------------------------------------------------------------------
  // Record ↔ form (the carried `LoadRule` / `UpdateData` mapper)
  // ---------------------------------------------------------------------------

  /** Patches every group from a record (`null` = the new-rule defaults, L5306-5308). */
  private applyRecord(record: SmarTrackRules | null): void {
    const type = this.ruleType() ?? 'Worklist';
    const value = ruleToFormValue(record, type);
    this.patching = true;
    this.ahrqPsoBlocked = false;
    this.baseRecord = record ? { ...record } : null;
    this.headerForm.patchValue({ Name: value.Description, Code: value.Code, Title: value.Title }, { emitEvent: false });
    this.generalForm.patchValue(
      {
        Monitor: value.Monitor,
        Module: value.Module,
        Focus: value.Focus,
        ElapsedField: value.ElapsedField,
        ElapsedTime: value.ElapsedTime,
        Active: value.Active,
      },
      { emitEvent: false }
    );
    this.settingsForm.patchValue(
      {
        AccessFunction: value.AccessFunction,
        ReferenceDate: value.ReferenceDate,
        FollowupDays: value.FollowupDays,
        FollowupAttribute: value.FollowupAttribute,
        SampleRate: value.SampleRate,
        AllowRemove: value.AllowRemove,
        AppearMoreThanOnce: value.AppearMoreThanOnce,
        AutoComplete: value.AutoComplete,
        Instructions: `${record?.Instructions ?? ''}`,
        Notes: value.Notes,
      },
      { emitEvent: false }
    );
    const kind: AssignKind = hasTerm(value.ProviderAssignTo) && !hasTerm(value.AssignTo) ? 'Provider' : 'Employee';
    this.assigneeForm.patchValue(
      {
        AssignKind: kind,
        AssignTo: value.AssignTo,
        SendEmail: value.SendEmail,
        ProviderAssignTo: value.ProviderAssignTo,
        SendProviderEmail: value.SendProviderEmail,
        VirtualWorklist: value.VirtualWorklist,
      },
      { emitEvent: false }
    );
    this.recipients.clear({ emitEvent: false });
    value.Recipients.forEach((row) =>
      this.recipients.push(newRecipientRow(row.Recipient, row.EmailOption), { emitEvent: false })
    );
    this.conditionTouchedPaths.set([]);
    this.conditions.set([...(record?.QualifyingConditions ?? [])]);
    this.loadedConditions = JSON.parse(JSON.stringify(record?.QualifyingConditions ?? [])) as SmarTrackRulesQualifyingConditions[];
    this.conditionsTouched = false;
    this.conditionsControlSync();
    this.lastModuleOid = Number(value.Module?.OID) || 0;
    this.syncSignals();
    this.applyModuleRules(false);
    this.revalidate();
    if (this.readOnly()) {
      // CF-014: rows pushed after the disable are enabled by default — re-disable after hydration.
      this.theForm.disable({ emitEvent: false });
    }
    this.endPatch();
  }

  /**
   * A `SmarTrackDefnCopy` source applied to this new rule — the landing's Duplicate and the empty state's Copy
   * from (D-23). Legacy `dicCopyRule_Validated` (L2942-3001) clears `WorklistText` and `Instructions`; the code
   * stays the newly reserved one and the name stays as typed.
   */
  private applyCopy(source: SmarTrackRules, from: DictTerm | null = null): void {
    const keepName = `${this.headerForm.get('Name')?.value ?? ''}`;
    const keepCode = `${this.headerForm.get('Code')?.value ?? ''}`;
    const base = copyAsNewBase({ ...source, OID: 0, LockID: 0, LockMessage: '' });
    const type = editableRuleType(base);
    if (type) {
      this.ruleType.set(type);
    }
    this.applyRecord(base);
    // As Indicator Definition: the name stays as typed (blank for the landing's Duplicate), never "Copy of …".
    this.headerForm.patchValue({ Name: keepName, Code: keepCode, Title: '' });
    this.headerChecks.resetTitle();
    this.copied.set(true);
    this.copiedFrom.set(`${from?.Name ?? ''}`);
    this.theForm.markAsDirty();
    this.cd?.detectChanges();
  }

  /** Form → `RuleFormValue` (the carried mapper's input). */
  private formValue(): RuleFormValue {
    const header = this.headerForm.getRawValue();
    const general = this.generalForm.getRawValue();
    const settings = this.settingsForm.getRawValue();
    const assignee = this.assigneeForm.getRawValue();
    const provider = assignee.AssignKind === 'Provider';
    return {
      Description: `${header.Name ?? ''}`.trim(),
      Code: `${header.Code ?? ''}`.trim(),
      Title: this.isWorklist() ? `${header.Title ?? ''}`.trim() : '',
      Monitor: general.Monitor ?? '',
      Module: this.matrix().moduleVisible ? termOf(general.Module) : null,
      ElapsedField: this.matrix().elapsedVisible ? termOf(general.ElapsedField) : null,
      ElapsedTime: this.matrix().elapsedVisible ? `${general.ElapsedTime ?? ''}` : '',
      // Legacy `UpdateData` writes the (hidden) controls as they stand (L4207-4245): kept, not blanked.
      ReferenceDate: termOf(settings.ReferenceDate),
      SampleRate: `${settings.SampleRate ?? ''}`.trim(),
      Focus: this.matrix().isFocus ? termOf(general.Focus) : null,
      Active: general.Active !== false,
      FollowupDays: `${settings.FollowupDays ?? ''}`.trim(),
      FollowupAttribute: `${settings.FollowupAttribute ?? ''}`,
      // D-19: one primary assignee — the other side is always written as null.
      AssignTo: provider ? null : termOf(assignee.AssignTo),
      SendEmail: provider ? 'No' : (assignee.SendEmail ?? 'No'),
      ProviderAssignTo: provider ? termOf(assignee.ProviderAssignTo) : null,
      SendProviderEmail: provider ? (assignee.SendProviderEmail ?? 'No') : 'No',
      VirtualWorklist: termOf(assignee.VirtualWorklist),
      AccessFunction: termOf(settings.AccessFunction),
      AppearMoreThanOnce: !!settings.AppearMoreThanOnce,
      AutoComplete: !!settings.AutoComplete,
      AllowRemove: !!settings.AllowRemove,
      Recipients: provider || !this.matrix().recipientsAllowed ? [] : (assignee.Recipients ?? []),
      Notes: `${this.prepCommentForSave(settings.Notes ?? '') ?? ''}`,
    };
  }

  /**
   * The `SmarTrackRules` payload — the carried `buildRulePayload` (legacy `UpdateData` L4160-4330) over
   * {@link baseRecord}, so members the form does not render survive. `OID` / `LockID` are set explicitly: legacy
   * passes the fetched `mSTRule` (lock id included) back to `SmarTrackDefnSet`; a new rule has none.
   */
  buildPayload(): SmarTrackRules {
    const type = this.ruleType() ?? 'Worklist';
    const payload = buildRulePayload({
      base: this.baseRecord,
      ruleType: type,
      form: this.formValue(),
      // `.QualifyingConditions = ConditionsGet()` for every monitor (L4308); a change to Indicator clears them first.
      conditions: this.conditionsTouched ? this.conditions() : this.loadedConditions,
      // CF-006 save side: strip the secure-comment `$C(4)` mask before the POST.
      // `.Instructions = mInstructions` for every rule type (L4207): the loaded value round-trips for Focus / PTL.
      instructions: `${this.prepCommentForSave(this.settingsForm.get('Instructions')?.value ?? '') ?? ''}`,
    });
    payload.OID = this.oid;
    payload.LockID = this.oid > 0 ? (this.theData?.LockID ?? 0) : 0;
    payload.LockMessage = '';
    return payload;
  }

  // ---------------------------------------------------------------------------
  // Header (inline edit, Confirm — D-2, D-6, D-33)
  // ---------------------------------------------------------------------------

  protected onNameBlur(): void {
    this.headerChecks.checkName(false).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => this.bump());
  }

  protected onCodeBlur(): void {
    this.headerChecks.checkCode().pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => this.bump());
  }

  protected onTitleBlur(): void {
    this.headerChecks.checkTitle().pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => this.bump());
  }

  protected onConfirmHeader(): void {
    this.confirmHeader().pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  /** Runs the three header checks (name / code + reserved pattern / title); any hit blocks the Confirm. */
  private confirmHeader(): Observable<boolean> {
    this.headerSubmitted = true;
    this.headerForm.markAllAsTouched();
    return this.headerChecks.checkAll().pipe(
      map((ok) => {
        if (ok) {
          this.headerConfirmed.set(true);
          this.commitHeader();
          this.updateMyFooter({ description: this.pageTitle() });
        }
        this.bump();
        this.refreshSidebar();
        this.cd?.detectChanges();
        return ok;
      })
    );
  }

  /** Rule details (✎), as the reference editor's Indicator details: only OK commits the header. */
  protected openDetails(): void {
    if (!this.headerConfirmed() || this.detailsOpen) {
      return;
    }
    this.detailsOpen = true;
    const snapshot = {
      values: this.headerForm.getRawValue(),
      pristine: this.headerForm.pristine,
      checks: this.headerChecks.snapshot(),
    };
    const modalRef = this.modalService.show(
      WorklistRuleDetailsModalComponent,
      Utilities.getModalOptions<WorklistRuleDetailsModalComponent>(
        {
          form: this.headerForm,
          typeLabel: this.typeLabel(),
          showTitle: this.isWorklist(),
          readOnly: this.readOnly(),
          errorFor: (name: string, label: string) => this.headerError(name, label),
          nameBlur: () => this.onNameBlur(),
          save: () => this.confirmHeader(),
        },
        'modal-dialog-centered worklist-rule-details-dialog'
      )
    );
    modalRef.onHidden.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.detailsOpen = false;
      if (modalRef.content?.saved) {
        return;
      }
      const released = !!snapshot.checks.pendingAutoCode && !this.headerChecks.snapshot().pendingAutoCode;
      this.headerChecks.restore({
        ...snapshot.checks,
        pendingAutoCode: this.headerChecks.snapshot().pendingAutoCode,
        lastCode: released ? '' : snapshot.checks.lastCode,
      });
      this.headerForm.patchValue(snapshot.values);
      this.headerForm.updateValueAndValidity();
      if (snapshot.pristine) {
        this.headerForm.markAsPristine();
      }
      this.bump();
      this.cd?.detectChanges();
    });
  }

  private commitHeader(): void {
    const value = this.headerForm.getRawValue();
    this.committedHeader.set({ Name: `${value.Name ?? ''}`, Code: `${value.Code ?? ''}`, Title: `${value.Title ?? ''}` });
  }

  private headerError(name: string, label: string): string {
    return inlineError(this.headerForm?.get(name), label, this.headerSubmitted || this.submittedInvalid);
  }

  /** The header's inline errors, re-derived on every form event / plain-state change (`revision`). */
  protected readonly headerErrors = computed(() => {
    this.revision();
    return {
      Name: this.headerError('Name', 'Rule name'),
      Code: this.headerError('Code', 'Code'),
      Title: this.headerError('Title', 'Worklist title'),
    };
  });

  protected readonly canConfirm = computed(() => {
    this.revision();
    return !this.readOnly() && !!`${this.headerForm?.get('Name')?.value ?? ''}`.trim();
  });

  /** Tab validity flags (`invalidTabAndFields`, filled by `processInvalidSave`) for the `sympl-tab` icons. */
  protected readonly tabValid = computed(() => {
    this.revision();
    return {
      General: this.isTabValid(WorklistRuleDefinitionTab.General),
      Assignee: this.isTabValid(WorklistRuleDefinitionTab.Assignee),
    };
  });

  // ---------------------------------------------------------------------------
  // General tab events
  // ---------------------------------------------------------------------------

  /**
   * Monitor level (legacy `cboMonitor_SelectedIndexChanged` L2565-2576): a change resets the module and the
   * conditions; on a rule that already has either, the user confirms first (D-7). The first pick keeps the
   * conditions entered before it, unless it is Indicator (no conditions).
   */
  protected async onMonitorSelected(key: MonitorKey): Promise<void> {
    if (this.readOnly() || !MONITOR_KEYS.includes(key) || key === this.monitor()) {
      return;
    }
    const keepConditions = !this.monitor() && key !== 'Indicator';
    const hasContent = this.moduleOid() > 0 || (!keepConditions && this.conditions().length > 0);
    if (hasContent && !(await firstValueFrom(this.askYesNo(WRD_MESSAGES.monitorChangeConfirm, false)))) {
      this.bump();
      return;
    }
    const general = this.generalForm;
    general.get('Monitor')?.setValue(key);
    general.get('Monitor')?.markAsDirty();
    general.get('Module')?.setValue(null);
    general.get('ElapsedField')?.setValue(null);
    // Legacy resets the elapsed-time pair with the monitor; a stale hours value must not travel with another monitor.
    general.get('ElapsedTime')?.setValue('');
    this.lastModuleOid = 0;
    this.ahrqPsoBlocked = false;
    this.moduleUi.set(defaultModuleUiState());
    if (this.isWorklist()) {
      // L2492-2501: e-mail, VWL and Remove are re-enabled, and Remove is checked again.
      this.settingsForm.get('AllowRemove')?.setValue(true);
    }
    if (key === 'Registrant' || key === 'Encounter') {
      this.settingsForm.get('AppearMoreThanOnce')?.setValue(false);
    }
    if (key === 'Indicator') {
      // L2528-2557: no conditions, no reference date / follow-up, no VWL, no remove, no recipients.
      this.settingsForm.get('AllowRemove')?.setValue(false);
      this.assigneeForm.get('VirtualWorklist')?.setValue(null);
      this.recipients.clear();
    }
    if (!keepConditions) {
      this.conditions.set([]);
      this.conditionDrafts.set([]);
      this.conditionTouchedPaths.set([]);
      this.conditionsTouched = true;
      // The builder is rebuilt (or gone, for Indicator): its last validity report no longer applies.
      this.conditionsValid = true;
      this.conditionsControlSync();
    }
    this.baseRecord = resetRuleForMonitor(this.baseRecord, key);
    this.syncSignals();
    this.revalidate();
    this.theForm.markAsDirty();
    this.refreshSidebar();
  }

  /** Module change (`dicModule_Validated` L2364-2399): the Elapsed Date/Time is cleared, then the module rules. */
  protected onModuleChanged(term: DictTerm | null): void {
    const oid = Number(term?.OID) || 0;
    this.syncSignals();
    if (this.patching || this.readOnly() || oid === this.lastModuleOid) {
      return;
    }
    this.lastModuleOid = oid;
    if (this.monitor() === 'Elapsed Time') {
      this.generalForm.get('ElapsedField')?.setValue(null);
    }
    this.applyModuleRules(true);
    this.revalidate();
  }

  /**
   * `dicModule_Validated` (L2364-2399, Worklist rules) and `SetAppearMoreThanOnce` (L2345-2363): the Access
   * Function filter and the Appear More Than Once lock follow the module. Legacy reads an indicator rule with the
   * lock-taking `SmarTrackDefnGet` and never releases it; the lock-free read is used instead (WRD carry-over).
   */
  private applyModuleRules(userChange: boolean): void {
    const state = defaultModuleUiState();
    const module = this.generalForm.get('Module')?.value as DictValue;
    const monitor = this.monitor();
    if (!this.isWorklist() || !hasTerm(module)) {
      this.moduleUi.set(state);
      this.refreshSidebar();
      return;
    }
    const dups = this.settingsForm.get('AppearMoreThanOnce');
    if (monitor === 'Indicator') {
      this.api
        .getRuleReadOnly(Number(module.OID))
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (indicator) => {
            const target = Number(indicator?.TargetTable?.OID) || 0;
            const fixed = target === TARGET_TABLE_REGISTRANT || target === TARGET_TABLE_ENCOUNTER;
            if (fixed) {
              dups?.setValue(false);
            }
            this.moduleUi.set({ ...state, appearMoreThanOnceLocked: fixed });
            this.refreshSidebar();
          },
          error: () => this.moduleUi.set(state),
        });
      return;
    }
    const name = `${module.Name ?? ''}`;
    const setFilter = (filter: DictFilter, locked: boolean): void => {
      const previous = this.moduleUi().accessFunctionFilter;
      this.moduleUi.set({ appearMoreThanOnceLocked: locked, accessFunctionFilter: filter });
      // A changed filter clears an Access Function picked under the old one (as the reference editor's switchFunctionFilter).
      if (userChange && previous !== filter && hasTerm(this.settingsForm.get('AccessFunction')?.value as DictValue)) {
        this.settingsForm.get('AccessFunction')?.setValue(null);
      }
    };
    if (name.indexOf('EMPLOYEE HEALTH') > -1) {
      setFilter(DictFilter.SmarTrackDefnEmpHealthFunctions, monitor === 'Module');
      if (monitor === 'Module' && userChange) {
        dups?.setValue(false);
      }
    } else if (name.indexOf('WORKER\'S COMP') > -1) {
      setFilter(DictFilter.SmarTrackDefnWorkersCompFunctions, monitor === 'Module');
      if (monitor === 'Module' && userChange) {
        dups?.setValue(false);
      }
    } else {
      setFilter(DictFilter.SmarTrackDefnDefaultFunctions, false);
      if (name.toUpperCase().startsWith('FOCUS')) {
        this.api
          .isProcessFocus(Number(module.OID))
          .pipe(take(1), takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: (processFocus) => {
              if (processFocus) {
                this.moduleUi.set({
                  appearMoreThanOnceLocked: true,
                  accessFunctionFilter: DictFilter.SmarTrackDefnProcessFocusFunctions,
                });
                dups?.setValue(true);
                this.refreshSidebar();
              }
            },
            error: () => undefined,
          });
      }
    }
    this.refreshSidebar();
  }

  /** Empty-state "Copy from existing rule" (D-23). */
  protected onCopyFromSelected(term: DictTerm): void {
    if (this.patching || !this.canCopy()) {
      return;
    }
    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.api
      .copyRule(Number(term.OID))
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (source) => {
          this.spinner?.hide();
          if (source) {
            this.applyCopy({ ...source, TypeOfRule: this.ruleType() ?? source.TypeOfRule }, term);
          }
        },
        error: () => {
          this.spinner?.hide();
          this.toastService.genericToast('Copy from', 'The selected rule could not be copied.', 'error');
        },
      });
  }

  protected onConditionsChange(rows: SmarTrackRulesQualifyingConditions[]): void {
    // A row added or removed is an edit even if the builder raised no `edited` (e.g. the toolbar buttons).
    if ((rows ?? []).length !== this.loadedConditions.length) {
      this.conditionsTouched = true;
    }
    this.conditions.set(rows ?? []);
    this.conditionsControlSync();
    this.refreshSidebar();
  }

  protected onConditionsValidity(valid: boolean): void {
    this.conditionsValid = valid;
    this.conditionsControlSync();
    // The silent sync raises no form event, so the OnPush General tab would keep a fixed rule's
    // "Correct the highlighted condition errors." until some other field changed: announce the status.
    this.generalForm?.get('Conditions')?.updateValueAndValidity();
    this.bump();
  }

  protected onConditionsEdited(): void {
    this.conditionsTouched = true;
    this.generalForm.get('Conditions')?.markAsDirty();
    this.theForm.markAsDirty();
  }

  private conditionsControlSync(): void {
    const control = this.generalForm?.get('Conditions');
    control?.setValue(this.conditions(), { emitEvent: false });
    control?.updateValueAndValidity({ emitEvent: false });
  }

  // ---------------------------------------------------------------------------
  // Assignee tab events
  // ---------------------------------------------------------------------------

  /** `dicVirtualWL_Validated` (L2185-2195): the AHRQ PSO target forces Appear More Than Once. */
  protected onVirtualWorklistChanged(term: DictTerm | null): void {
    const dups = this.settingsForm.get('AppearMoreThanOnce');
    if (!this.patching && !this.matrix().fixedTargetMonitor && isAhrqPsoTarget(term) && !dups?.value) {
      dups?.setValue(true);
      dups?.markAsDirty();
    }
    this.refreshSidebar();
  }

  protected onAssigneeEdited(): void {
    // The tab's lookups echo a programmatic patch as `(changed)` on render — not a user edit.
    if (this.patching) {
      return;
    }
    this.theForm.markAsDirty();
    this.bump();
  }

  protected onTabChanged(event: Event): void {
    const name = `${(event as CustomEvent<{ name?: string }>)?.detail?.name ?? ''}`;
    this.activeTab.set(name === WorklistRuleDefinitionTab.Assignee ? WorklistRuleDefinitionTab.Assignee : WorklistRuleDefinitionTab.General);
    this.selectedTab = this.activeTab();
  }

  // ---------------------------------------------------------------------------
  // Header tools, Settings and Rule summary (the shared SmarTrack definition sidebar)
  // ---------------------------------------------------------------------------

  protected openHelp(): void {
    this.helpService?.loadHelpDocument(WRD_HELP_KEY);
  }

  /** D-17 / PO-3 (as Indicator Definition): the shared active modal confirms, Save persists. */
  protected toggleActive(): void {
    const control = this.generalForm.get('Active');
    if (!control || this.readOnly()) {
      return;
    }
    const activate = control.value !== true;
    const modalRef = this.modalService.show(
      SmarTrackActiveModalComponent,
      Utilities.getModalOptions<SmarTrackActiveModalComponent>({ activate }, 'modal-dialog-centered smartrack-active-dialog')
    );
    modalRef.onHidden.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (!modalRef.content?.confirmed) {
        return;
      }
      control.setValue(activate);
      control.markAsDirty();
      this.theForm.markAsDirty();
      this.cd?.detectChanges();
    });
  }

  protected toggleSettings(): void {
    if (this.settingsOpen()) {
      this.closeSettingsPanel();
      return;
    }
    this.openSettings();
  }

  protected openSettings(): void {
    if (!this.headerConfirmed()) {
      return;
    }
    this.summaryOpen.set(false);
    this.settingsOpen.set(true);
    this.showSidebar();
  }

  private closeSettingsPanel(): void {
    if (this.settingsCloseBlocked()) {
      return;
    }
    this.hideSettings();
  }

  private settingsCloseBlocked(): boolean {
    if (!this.settingsShowingError()) {
      return false;
    }
    this.settingsRevealTick++;
    this.refreshSidebar();
    return true;
  }

  private settingsShowingError(): boolean {
    return SETTINGS_CONTROLS.some((name) => {
      const control = this.settingsForm?.get(name);
      return !!control && control.enabled && !!Utilities.hasError(control, this.submittedInvalid);
    });
  }

  protected toggleSummary(): void {
    if (this.summaryOpen()) {
      this.summaryOpen.set(false);
      this.hideSidebar();
      return;
    }
    if (this.settingsOpen() && this.settingsCloseBlocked()) {
      return;
    }
    this.settingsOpen.set(false);
    this.settingsRevealTick = 0;
    this.summaryOpen.set(true);
    this.showSidebar();
  }

  private hideSettings(): void {
    this.settingsOpen.set(false);
    this.settingsRevealTick = 0;
    this.hideSidebar();
  }

  private onSidebarAction(action: SmarTrackDefinitionSidebarAction): void {
    if (!this.sidebarShown) {
      return;
    }
    switch (action.type) {
      case 'close':
        if (this.settingsOpen()) {
          this.closeSettingsPanel();
        } else {
          this.summaryOpen.set(false);
          this.hideSidebar();
        }
        break;
      case 'followupAttribute': {
        const control = this.settingsForm.get('FollowupAttribute');
        if (!this.readOnly() && control && control.value !== action.value) {
          control.setValue(action.value);
          control.markAsDirty();
          this.theForm.markAsDirty();
        }
        break;
      }
      case 'navigate':
        this.generalTab()?.builder()?.reveal(action.index);
        break;
    }
  }

  /** CF-038: the panel docks in the global sidebar column (no fixed overlay), as the reference editor's. */
  private showSidebar(): void {
    if (!this.authenticationService.getSideBarState()) {
      this.authenticationService.setSideBarState(true, false);
    }
    this.sidebarShown = true;
    this.refreshSidebar();
    this.sidebarCommentService.setSmarTrackDefinitionSidebarStatus(true);
  }

  private hideSidebar(): void {
    if (!this.sidebarShown) {
      return;
    }
    this.sidebarShown = false;
    this.sidebarCommentService.setSmarTrackDefinitionCloseBlocked(false);
    this.sidebarCommentService.setSmarTrackDefinitionDetails(null);
    this.sidebarCommentService.setSmarTrackDefinitionSidebarStatus(false);
  }

  private refreshSidebar(): void {
    if (!this.sidebarShown) {
      return;
    }
    this.sidebarCommentService.setSmarTrackDefinitionCloseBlocked(this.settingsOpen() && this.settingsShowingError());
    this.sidebarCommentService.setSmarTrackDefinitionDetails(
      this.settingsOpen() ? this.settingsDetails() : this.summaryDetails()
    );
  }

  private settingsDetails(): SmarTrackDefinitionSidebarDetails {
    const m = this.matrix();
    const settings: WorklistSettingsSidebarDetails = {
      form: this.settingsForm,
      functionCode: this.functionCode,
      readOnly: this.readOnly(),
      showErrors: this.submittedInvalid,
      revealTick: this.settingsRevealTick,
      showAccessFunction: m.isWorklist,
      accessFunctionRequired: m.accessFunctionRequired,
      defaultFunctionFilter: this.moduleUi().accessFunctionFilter,
      showReferenceDate: m.referenceDateVisible,
      showFollowup: m.followupVisible,
      followupAttributeOptions: FOLLOWUP_ATTRIBUTE_OPTIONS,
      followupAttribute: `${this.settingsForm.get('FollowupAttribute')?.value ?? ''}`,
      removeDisabled: m.removeDisabled,
      dupsDisabled: m.fixedTargetMonitor || this.moduleUi().appearMoreThanOnceLocked,
      dupsInvalid:
        this.ahrqPsoBlocked &&
        isAhrqPsoTarget(this.assigneeForm.get('VirtualWorklist')?.value as DictValue) &&
        !this.settingsForm.get('AppearMoreThanOnce')?.value,
      showAutoComplete: m.isWorklist,
      showInstructions: m.instructionsVisible,
      secureInstructions: this.secureInstructions(),
      secureOverride: this.secureOverrideFlag(),
      notesMaxLength: NOTES_MAX_LENGTH,
      instructionsMaxLength: INSTRUCTIONS_MAX_LENGTH,
    };
    return { view: 'worklist-settings', title: 'Settings', settings };
  }

  private summaryDetails(): SmarTrackDefinitionSidebarDetails {
    const module = this.generalForm.get('Module')?.value as DictValue;
    const prefix = this.matrix().moduleVisible && hasTerm(module) ? `${module.Name ?? ''}` : this.monitor();
    return { view: 'rule', title: 'Rule summary', fieldPrefix: prefix, summary: summarizeTree(fromFlat(this.conditions())) };
  }

  /** A blocked Save with an invalid Settings field opens the panel and flags the tool (CF-001). */
  private revealSettingsIfInvalid(firstInvalidInSettings: boolean): void {
    if (!this.settingsInvalid() || !this.headerConfirmed()) {
      this.refreshSidebar();
      return;
    }
    SETTINGS_CONTROLS.forEach((name) => this.settingsForm.get(name)?.markAsTouched());
    this.openSettings();
    if (firstInvalidInSettings) {
      this.settingsRevealTick++;
    }
    this.refreshSidebar();
  }

  // ---------------------------------------------------------------------------
  // Save (legacy `FormDataSave` L3625-3865, in its order)
  // ---------------------------------------------------------------------------

  protected onSave(saveAndClose: boolean | null): void {
    if (saveAndClose === null) {
      return;
    }
    this.saveForm(saveAndClose);
  }

  /** A bare call (the Unsaved-Changes "Save Changes" button) saves and closes, because the user was closing. */
  public saveForm(saveAndClose: boolean = this.closeEvent === 'Cancel'): void {
    if (this.readOnly() || this.saveInFlight()) {
      return;
    }
    this.saveInFlight.set(true);
    this.runSave(!!saveAndClose)
      .catch(() => this.toastService.genericToast('Changes could not be saved', 'Your changes are still on the form — try again.', 'error'))
      .finally(() => {
        this.saveInFlight.set(false);
        this.bump();
        this.cd?.detectChanges();
      });
  }

  private async runSave(saveAndClose: boolean): Promise<void> {
    // 0. Save auto-confirms the header (D-33): the name / code / title checks re-run.
    if (!(await firstValueFrom(this.confirmHeader()))) {
      this.beforeSave();
      this.processInvalidSave(TABS_ENUM, false);
      this.bump();
      this.markSubmitted();
      this.toastService.genericToast('Cannot Save Form', 'One or more problems found', 'error');
      if (this.headerConfirmed()) {
        this.openDetails();
      } else {
        this.focusInvalidField = true;
      }
      return;
    }

    // 1. Mandatory fields (`MandatoryValidator1.ValidateAll`, L3629): every validator runs (updateFormValidity),
    //    but only the legacy-mandatory / always-checked errors block here. The format checks legacy runs LATER in
    //    FormDataSave — the elapsed hours (L3701-3716), the recipients grid (L3720) and Follow-up (L3740-3756) —
    //    are held back until after the Focus check and the two duplicate-entry warnings, as in legacy.
    const builder = this.generalTab()?.builder();
    // No builder rendered (Indicator monitor, or no monitor yet) means no condition rows to be invalid.
    this.conditionsValid = builder ? await builder.settled() : true;
    this.conditionsControlSync();
    this.beforeSave();
    if (this.invalidLeaves().some((leaf) => !this.isLateCheck(leaf))) {
      this.blockInvalidSave();
      return;
    }
    const type = this.ruleType() ?? 'Worklist';
    let form = this.formValue();

    // 2. Focus level (Focus rules not monitoring an indicator, L3629-3647).
    if (focusCheckDue(type, form)) {
      const mismatch = await firstValueFrom(this.api.focusCheck(form.Focus?.Name ?? '', focusCheckMonitor(form)));
      if (mismatch) {
        await this.stopSave(WRD_MESSAGES.focusLevel);
        return;
      }
    }

    // 3. Worklist checks on a previously saved rule (L3650-3693).
    if (type === 'Worklist' && this.isSaved()) {
      if (monitorTableChanged(this.baseRecord, form) && !(await firstValueFrom(this.askYesNo(WRD_MESSAGES.monitorTableChanged, false)))) {
        return;
      }
      if (appearMoreThanOnceChanged(this.baseRecord, form) && !(await firstValueFrom(this.askYesNo(WRD_MESSAGES.appearMoreThanOnceChanged, false)))) {
        return;
      }
    }

    // 4. The later legacy checks — elapsed hours, recipient rows, follow-up — surface inline on their fields.
    if (this.theForm.invalid) {
      this.blockInvalidSave();
      return;
    }
    this.submittedInvalid = false;
    this.submitted.set(false);

    // 5. No primary assignee (L3723-3734), then the e-mail presence checks (L3757-3799).
    if (type === 'Worklist') {
      if (noPrimaryAssignee(form) && !(await firstValueFrom(this.askYesNo(WRD_MESSAGES.noPrimaryAssignee, false)))) {
        this.selectTab(1);
        return;
      }
      await this.checkEmailsAtSave(form);
      form = this.formValue();
    }

    // 6. UpdateData.
    const payload = this.buildPayload();

    // 7. Virtual worklist table check (not for Monitor = Indicator, L3800-3807).
    if (type === 'Worklist' && virtualWorklistCheckDue(form)) {
      const vwlMessage = await firstValueFrom(
        this.api.checkVirtualWorklist(Number(payload.TargetTable?.OID) || 0, Number(payload.VirtualWorklistTarget?.OID) || 0)
      );
      if (vwlMessage) {
        await this.message(vwlMessage);
        return;
      }
    }
    // 8. AHRQ PSO forces Appear More Than Once (L3809-3818).
    if (!this.matrix().fixedTargetMonitor && isAhrqPsoTarget(form.VirtualWorklist) && !form.AppearMoreThanOnce) {
      await this.message(WRD_MESSAGES.ahrqPso(form.VirtualWorklist.Name ?? ''));
      this.ahrqPsoBlocked = true;
      this.settingsRevealTick++;
      this.openSettings();
      return;
    }
    this.ahrqPsoBlocked = false;

    // 9. The server confirm loop (L3819-3840). D-39: Save keeps the lock (saveOnly=1), Save & close releases it.
    //    A new rule holds no lock yet, and `SaveOnly=1` would make IRIS take one whose id the save response does not
    //    return (an unreleasable lock). So a first save is `saveOnly=0`; the Get in acquireLockAfterFirstSave then
    //    takes the one lock this page owns, with its id.
    const saveOnly: 0 | 1 = saveAndClose || !(this.oid > 0) ? 0 : 1;
    let confirmed = false;
    let response: SmarTrackRulesSaveResponse = {};
    for (;;) {
      this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
      try {
        response = (await firstValueFrom(this.api.save(payload, confirmed, saveOnly))) ?? {};
      } finally {
        this.spinner?.hide();
      }
      const text = `${response.ConfirmationMessage ?? ''}`;
      if (response.CannotBeProcessed) {
        if (text) {
          await this.stopSave(text);
        }
        return;
      }
      if (response.NeedsConfirmation) {
        if (!text) {
          // Legacy would loop forever here; nothing to confirm, so stop (WRD carry-over decision).
          this.toastService.genericToast('Changes could not be saved', 'The server asked for a confirmation without a message.', 'error');
          return;
        }
        // Yes/No with No as the default (legacy `MessageBoxDefaultButton.Button2`).
        if (!(await firstValueFrom(this.askYesNo(text, true)))) {
          return;
        }
        confirmed = true;
        continue;
      }
      if (text) {
        await this.message(text);
      }
      break;
    }
    if (!(Number(response.OID) > 0) && !(this.oid > 0)) {
      this.toastService.genericToast('Changes could not be saved', 'The server refused the save. Your changes are still on the form — try again.', 'error');
      return;
    }
    await this.afterSave(response, payload, saveAndClose, form.Monitor === 'Indicator');
  }

  /** The invalid leaf controls of the whole form (recipient rows report their own column names). */
  private invalidLeaves(): Array<{ name: string; control: AbstractControl }> {
    const result: Array<{ name: string; control: AbstractControl }> = [];
    const walk = (control: AbstractControl, name: string): void => {
      const children = (control as UntypedFormGroup).controls;
      if (children && typeof children === 'object') {
        Object.entries(children).forEach(([child, value]) => walk(value as AbstractControl, Number.isNaN(Number(child)) ? child : name));
        return;
      }
      if (control.enabled && control.invalid) {
        result.push({ name, control });
      }
    };
    walk(this.theForm, '');
    return result;
  }

  /**
   * Checks legacy runs after the Focus check and the duplicate-entry warnings in `FormDataSave`: the elapsed
   * hours format (L3701-3716; its blank is `SetMandatory`, so `required` stays in the first gate), the recipients
   * grid columns (L3720) and Follow-up (L3740-3756).
   */
  private isLateCheck(leaf: { name: string; control: AbstractControl }): boolean {
    if (leaf.name === 'ElapsedTime') {
      return !leaf.control.hasError('required');
    }
    return ['Recipient', 'EmailOption', 'FollowupDays', 'FollowupAttribute', 'ReferenceDate'].includes(leaf.name);
  }

  /** A blocked Save: route to the first invalid field, flag tabs / the Settings tool, toast once (CF-001). */
  private blockInvalidSave(): void {
    this.markSubmitted();
    this.processInvalidSave(TABS_ENUM, false);
    this.bump();
    this.toastService.genericToast('Cannot Save Form', 'One or more problems found', 'error');
    this.generalTab()?.builder()?.revealErrors();
    this.recipients?.controls.forEach((row) => row.markAllAsTouched());
    const pageInvalid = this.generalForm.invalid || this.assigneeForm.invalid || this.headerForm.invalid;
    this.revealSettingsIfInvalid(!pageInvalid);
    this.focusInvalidField = true;
  }

  private markSubmitted(): void {
    this.submittedInvalid = true;
    this.submitted.set(true);
    this.bump();
  }

  /** E-mail presence checks at save (L3757-3799): a missing address resets Send E-mail to No and continues. */
  private async checkEmailsAtSave(form: RuleFormValue): Promise<void> {
    const assignee = this.assigneeForm;
    if (form.SendEmail !== 'No') {
      if (hasTerm(form.AssignTo)) {
        if (!(await this.hasEmail('employee', Number(form.AssignTo.OID)))) {
          await this.message(WRD_MESSAGES.noEmailChangedToNo(form.AssignTo.Name ?? ''));
          assignee.get('SendEmail')?.setValue('No');
        }
      } else {
        await this.message(WRD_MESSAGES.employeeRequiredChangedToNo);
        assignee.get('SendEmail')?.setValue('No');
      }
    }
    if (form.SendProviderEmail !== 'No') {
      if (hasTerm(form.ProviderAssignTo)) {
        if (!(await this.hasEmail('provider', Number(form.ProviderAssignTo.OID)))) {
          await this.message(WRD_MESSAGES.noEmailChangedToNo(form.ProviderAssignTo.Name ?? ''));
          assignee.get('SendProviderEmail')?.setValue('No');
        }
      } else {
        await this.message(WRD_MESSAGES.providerRequiredChangedToNo);
        assignee.get('SendProviderEmail')?.setValue('No');
      }
    }
  }

  private async hasEmail(kind: 'employee' | 'provider', oid: number): Promise<boolean> {
    try {
      const result = await firstValueFrom(kind === 'employee' ? this.api.employeeEmailCheck(oid) : this.api.providerEmailCheck(oid));
      return !!result?.HasEmail;
    } catch {
      return true;
    }
  }

  private async afterSave(
    result: SmarTrackRulesSaveResponse,
    payload: SmarTrackRules,
    saveAndClose: boolean,
    monitorsIndicator: boolean
  ): Promise<void> {
    // The access row closes as saved (DataSaved → the Modify / Create exit entry) before any navigation (CF-034).
    this.accessLogSessions.close(this.accessSession, true);
    this.accessSession = saveAndClose ? null : this.accessLogSessions.open(this.functionCode);
    this.accessLogSessions.attach(this.footerItemIndex, this.accessSession);

    // The code now belongs to the saved rule; it must never be cancelled afterwards.
    this.headerChecks.commitAutoCode();
    const wasNew = !(this.oid > 0);
    this.oid = Number(result.OID) || this.oid;
    this.isSaved.set(true);
    this.baseRecord = { ...payload, OID: this.oid };
    this.loadedConditions = JSON.parse(JSON.stringify(payload.QualifyingConditions ?? [])) as SmarTrackRulesQualifyingConditions[];
    this.conditionsTouched = false;
    this.theData = { ...this.theData, OID: this.oid, Code: payload.Code, Name: payload.Name };
    this.savedName.set(`${payload.Name ?? ''}`);
    // As Indicator Definition: `copied` outlives the save, so "Copied from …" stays — across pill switches too —
    // until the rule is reopened from the landing.
    if (!saveAndClose) {
      this.rewriteURL();
      if (wasNew) {
        this.acquireLockAfterFirstSave();
      }
    }
    this.theForm.markAsPristine();
    this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
    this.updateMyFooter({ description: this.pageTitle() });

    if (monitorsIndicator) {
      // 14.4a: the Process Rule pop-up (legacy L3841-3855), awaited so Save & close navigates only after it.
      await this.openProcessRule(`${payload.Name ?? ''}`, this.ruleType() === 'Worklist' && !wasNew);
    }
    // CF-004: the 4th argument must be null for the success toast. Access is logged by the session (above).
    this.afterSuccessfulSave(true, !saveAndClose, false, null);
  }

  /**
   * Opens the Process Rule pop-up for the rule just saved and resolves when it closes, processed or not. Legacy
   * hides "Remove Existing Worklist Entries" for non-Worklist rules and on a rule's first save (`showRemove`).
   */
  private openProcessRule(ruleName: string, showRemove: boolean): Promise<void> {
    const options = Utilities.getModalOptions<WorklistRuleProcessModalComponent>(
      { ruleOid: this.oid, ruleName, showRemove },
      'modal-dialog-centered worklist-rule-process-dialog'
    );
    options.ignoreBackdropClick = true;
    // Esc goes through the pop-up's own close(), which ignores it while a Process call is running.
    options.keyboard = false;
    const modalRef = this.modalService.show(WorklistRuleProcessModalComponent, options);
    return firstValueFrom(modalRef.onHidden.pipe(take(1)), { defaultValue: undefined }).then(() => undefined);
  }

  /**
   * A new rule is saved without a lock, so a pill left open after its first Save would edit it unlocked: re-run
   * the locking Get and keep only its `LockID` (the reference editor's `acquireLockAfterFirstSave`). Outside the
   * destroy-bound subscriptions so a pill closed before the response still releases the lock it was granted.
   */
  private acquireLockAfterFirstSave(): void {
    const oid = this.oid;
    this.api.getRule(oid).subscribe({
      next: (rule) => {
        const lockId = rule?.LockID ?? 0;
        if (!(lockId > 0)) {
          // Someone else (another session, app or the legacy client) took the rule between the save and this Get:
          // announced and read-only, never a silently unlocked editable page (CF-024).
          if (!this.pageCleanup && this.oid === oid) {
            void this.message(`${rule?.LockMessage || WRD_MESSAGES.lockNotTaken}`);
            this.enterReadOnly();
          }
          return;
        }
        if (this.pageCleanup || this.oid !== oid) {
          this.lockingService.removeLock(lockId);
          return;
        }
        this.theData = { ...this.theData, LockID: lockId };
      },
      error: () => undefined,
    });
  }

  /** Replaces `new-<Type>-<nonce>` with the saved OID, in the address bar and on the pill. */
  private rewriteURL(): void {
    const tree = this.router.parseUrl(this.router.url);
    const segments = tree.root.children.primary?.segments;
    if (!segments?.length) {
      return;
    }
    segments[segments.length - 1].path = `${this.oid}`;
    const componentKey = `${this.moduleFunction.GetPillKey(this.functionCode, this.oid, 0, 0)}|${this.oid}`;
    const newUrl = this.router.serializeUrl(tree);
    this.updateMyFooter({ route: newUrl, componentKey });
    this.location.go(newUrl);
  }

  // ---------------------------------------------------------------------------
  // Delete (header tool, D-35)
  // ---------------------------------------------------------------------------

  protected async onDelete(): Promise<void> {
    // A disabled Alloy button can still raise `click`.
    if (!this.canDelete()) {
      return;
    }
    const answer = await firstValueFrom(
      this.ask(WRD_DIALOG_TITLE, WRD_MESSAGES.deleteConfirm, [
        { text: 'Cancel', value: 'cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        { text: 'Delete', value: 'delete', buttonType: MessageButtonType.primary, action: MessageAction.save },
      ])
    );
    if (answer !== 'delete') {
      return;
    }
    this.saveInFlight.set(true);
    try {
      let confirmed = false;
      for (;;) {
        const result = (await firstValueFrom(this.api.deleteRule(this.oid, confirmed))) ?? {};
        const text = `${result.ConfirmationMessage ?? ''}`;
        if (result.CannotBeProcessed) {
          if (text) {
            await this.message(text);
          }
          return;
        }
        if (result.NeedsConfirmation) {
          if (!(await firstValueFrom(this.askYesNo(text || WRD_MESSAGES.deleteConfirm, true)))) {
            return;
          }
          confirmed = true;
          continue;
        }
        if (text) {
          await this.message(text);
        }
        break;
      }
      this.afterDelete();
    } catch {
      this.toastService.genericToast('Rule could not be deleted', 'Try again.', 'error');
    } finally {
      this.saveInFlight.set(false);
    }
  }

  /** Legacy closes the form once the rule is gone; the pill closes and the landing refreshes on its next init. */
  private afterDelete(): void {
    this.accessLogSessions.close(this.accessSession, true);
    this.accessSession = null;
    this.toastService.genericToast('Rule deleted', '', 'success');
    this.theForm.markAsPristine();
    // The record is gone, but the lock row its Get took is not — release it with the id.
    this.cleanupPage(this.theData?.LockID);
    void this.router.navigate([`/${this.moduleFunction.DefaultRoute}${this.functionCode}`]);
  }

  // ---------------------------------------------------------------------------
  // Cancel and messages
  // ---------------------------------------------------------------------------

  protected onCancel(): void {
    this.cancelForm(this.theForm, this.theData, this.accessLog);
  }

  private ask(title: string, text: string, buttons: ModalResponseButton[], icon: MessageIcon = MessageIcon.warning): Observable<string> {
    return askSmarTrackMessage(this.modalService, title, text, buttons, icon);
  }

  private message(text: string, icon: MessageIcon = MessageIcon.warning): Promise<string> {
    return firstValueFrom(
      this.ask(WRD_DIALOG_TITLE, text, [{ text: 'OK', value: 'ok', buttonType: MessageButtonType.primary, action: MessageAction.close }], icon),
      { defaultValue: '' }
    );
  }

  /** `ErrorMessageStopSaveDisplay`: the message plus "Any changes made to the data on this form were not saved." */
  private stopSave(text: string): Promise<string> {
    return this.message(`${text}\n${WRD_MESSAGES.stopSaveSuffix}`);
  }

  /** Yes / No. `defaultNo` styles No as the primary button (legacy `MessageBoxDefaultButton.Button2`). CF-008: No → false. */
  private askYesNo(text: string, defaultNo: boolean = true): Observable<boolean> {
    return this.ask(WRD_DIALOG_TITLE, text, [
      { text: 'Yes', value: 'yes', buttonType: defaultNo ? MessageButtonType.secondary : MessageButtonType.primary, action: MessageAction.save },
      { text: 'No', value: 'no', buttonType: defaultNo ? MessageButtonType.primary : MessageButtonType.secondary, action: MessageAction.close },
    ]).pipe(map((value) => value === 'yes'));
  }

  // ---------------------------------------------------------------------------
  // Pill state
  // ---------------------------------------------------------------------------

  protected override getDataToStore(): WorklistRuleDefinitionStorageEntity {
    return {
      ruleType: this.ruleType() ?? '',
      oid: this.oid,
      isNewRecord: !this.isSaved(),
      headerConfirmed: this.headerConfirmed(),
      baseRecord: this.baseRecord,
      formValue: this.theForm?.getRawValue(),
      conditions: this.conditions(),
      conditionDrafts: this.conditionDrafts(),
      loadedConditions: this.loadedConditions,
      conditionsTouched: this.conditionsTouched,
      headerState: this.headerChecks.snapshot() as Record<string, unknown>,
      copied: this.copied(),
      copiedFrom: this.copiedFrom(),
      duplicated: this.duplicated(),
      settingsOpen: this.settingsOpen(),
      summaryOpen: this.summaryOpen(),
      // Every touched / edited field, so an inline error already shown is still shown when the pill comes back.
      touchedControls: touchedControlPaths(this.theForm),
      settingsDirty: SETTINGS_CONTROLS.filter((name) => !!this.settingsForm?.get(name)?.dirty),
      conditionTouchedPaths: this.conditionTouchedPaths(),
      headerSubmitted: this.headerSubmitted,
      activeTab: this.activeTab(),
      moduleUi: this.moduleUi(),
      secureInstructions: this.secureInstructions(),
      secureOverride: this.secureOverrideFlag(),
      readOnly: this.readOnly(),
      selectedTab: this.activeTab(),
    };
  }

  /**
   * Restore. A restored pill re-uses the lock it holds (`DataLockID`, written by `saveDataToSessionStorage`)
   * rather than calling the locking Get again, which would take a second lock.
   */
  protected override assignDataFromStorage(stored: WorklistRuleDefinitionStorageEntity): void {
    if (!stored) {
      return;
    }
    if (isEditableRuleType(stored.ruleType)) {
      this.ruleType.set(stored.ruleType);
    }
    this.oid = Number.isInteger(stored.oid) && stored.oid > 0 ? stored.oid : 0;
    this.isSaved.set(stored.isNewRecord === false && this.oid > 0);
    const readOnly = stored.readOnly === true;
    this.isInquiryMode = readOnly;
    this.readOnly.set(readOnly);
    this.theData = {
      ...this.theData,
      OID: this.oid,
      LockID: readOnly || !(this.oid > 0) ? 0 : (stored.DataLockID ?? 0),
    };
    this.headerChecks.restore((stored.headerState ?? {}) as Record<string, string>);
    this.baseRecord = stored.baseRecord ?? null;
    if (this.isSaved()) {
      this.savedName.set(`${stored.baseRecord?.Name ?? ''}`);
    }
    this.moduleUi.set({
      appearMoreThanOnceLocked: stored.moduleUi?.appearMoreThanOnceLocked === true,
      accessFunctionFilter: (stored.moduleUi?.accessFunctionFilter as DictFilter) ?? DictFilter.SmarTrackDefnDefaultFunctions,
    });
    this.secureInstructions.set(stored.secureInstructions === true);

    const value = (stored.formValue ?? {}) as Record<string, Record<string, unknown>>;
    this.patching = true;
    this.headerForm.patchValue(value.Header ?? {}, { emitEvent: false });
    this.generalForm.patchValue(value.General ?? {}, { emitEvent: false });
    this.settingsForm.patchValue(value.Settings ?? {}, { emitEvent: false });
    const assignee = { ...(value.Assignee ?? {}) };
    const rows = (assignee.Recipients as Array<{ Recipient: DictValue; EmailOption: string }>) ?? [];
    delete assignee.Recipients;
    this.assigneeForm.patchValue(assignee, { emitEvent: false });
    this.recipients.clear({ emitEvent: false });
    rows.forEach((row) =>
      this.recipients.push(newRecipientRow(row.Recipient, (row.EmailOption as RuleFormValue['SendEmail']) ?? ''), { emitEvent: false })
    );
    // Drafts and touched fields first: the builder reads them when the restored conditions rebuild its tree.
    this.conditionDrafts.set(stored.conditionDrafts ?? []);
    this.conditionTouchedPaths.set(stored.conditionTouchedPaths ?? []);
    this.loadedConditions = stored.loadedConditions ?? [];
    this.conditionsTouched = stored.conditionsTouched === true;
    this.conditions.set(stored.conditions ?? []);
    this.conditionsControlSync();
    this.lastModuleOid = Number((value.General?.Module as DictValue)?.OID) || 0;
    this.headerConfirmed.set(stored.headerConfirmed === true);
    // A blocked Confirm / Save on a header that never got confirmed still shows its errors.
    this.headerSubmitted = stored.headerSubmitted === true || this.headerConfirmed();
    this.copied.set(stored.copied === true);
    this.copiedFrom.set(this.copied() ? `${stored.copiedFrom ?? ''}` : '');
    this.duplicated.set(stored.duplicated === true);
    const settingsOpen = stored.settingsOpen === true && this.headerConfirmed();
    this.settingsOpen.set(settingsOpen);
    this.summaryOpen.set(!settingsOpen && stored.summaryOpen === true);
    const tab = this.tabToRestore(stored);
    this.restoredTab = tab === WorklistRuleDefinitionTab.Assignee ? WorklistRuleDefinitionTab.Assignee : null;
    this.activeTab.set(tab);
    this.selectedTab = tab;
    this.syncSignals();
    this.updateFormValidity(this.theForm);
    this.commitHeader();
    this.restoredTouched = stored.touchedControls ?? [];
    markControlPathsTouched(this.theForm, this.restoredTouched);
    (stored.settingsDirty ?? []).forEach((name) => this.settingsForm.get(name)?.markAsDirty());
    this.endPatch();
  }

  /**
   * The tab a restored pill lands on: the one it was left on, unless a blocked Save left errors only on another
   * tab — then the first tab with errors (`invalidTabAndFields`, restored before this runs), as `processInvalidSave`.
   */
  private tabToRestore(stored: WorklistRuleDefinitionStorageEntity): WorklistRuleDefinitionTab {
    const left = stored.activeTab === WorklistRuleDefinitionTab.Assignee ? WorklistRuleDefinitionTab.Assignee : WorklistRuleDefinitionTab.General;
    if (!this.submittedInvalid || !this.isTabValid(left)) {
      return left;
    }
    return [WorklistRuleDefinitionTab.General, WorklistRuleDefinitionTab.Assignee].find((tab) => !this.isTabValid(tab)) ?? left;
  }
}
