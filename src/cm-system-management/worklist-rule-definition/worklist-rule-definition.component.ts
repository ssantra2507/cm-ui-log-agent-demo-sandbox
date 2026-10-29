import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { AccessLogAction, DictFilter, MidasFunctions, SmarTrackEmail } from 'projects/cm-midas-api';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api/api/core.service';
import { firstValueFrom, Observable } from 'rxjs';
import { take } from 'rxjs/operators';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { FormFooterComponent, FormHeaderComponent } from 'src/cm-core/layout/public_api';
import { MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { RipNoteComponent } from 'src/cm-system-management/rule-indicator-processing/shared/note/note.component';
import {
  openIndicatorDetails,
  openRipDialog,
  showRipMessage,
} from 'src/cm-system-management/rule-indicator-processing/shared/rip-dialogs';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  AuthenticationService,
  CoreService,
  DictionaryService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import {
  SmarTrackRulesDetail,
  SmarTrackRulesSaveResponse,
  WorklistRuleDefinitionApiService,
} from 'src/cm-services/system-management/worklist-rule-definition-api.service';
import { ConditionEditorComponent } from './condition-editor/condition-editor.component';
import { InstructionsModalComponent } from './instructions-modal/instructions-modal.component';
import { ConditionNode, deriveLogicMode, flattenConditions, LogicMode, nestConditions } from './models/condition-tree';
import {
  AHRQ_PSO_ACUTE_CARE,
  EditableRuleType,
  FOLLOWUP_ATTRIBUTE_OPTIONS,
  MAX_LENGTH,
  MONITOR_KEYS,
  MonitorKey,
  NEW_RULE_MENU,
  RECIPIENT_EMAIL_OPTIONS,
  RULE_TYPE_FILTER_PARAMETER,
  RULE_TYPE_TITLE_SUFFIX,
  SECURE_INSTRUCTIONS_ID,
  SECURE_OVERRIDE_FUNCTION,
  SEND_EMAIL_OPTIONS,
  TARGET_TABLE_ENCOUNTER,
  TARGET_TABLE_REGISTRANT,
  WRD_DIALOG_TITLE,
  WRD_HELP_KEY,
  WRD_MESSAGES,
  WRD_PAGE_TITLE,
} from './models/worklist-rule-definition.constants';
import {
  buildRulePayload,
  copyAsNewBase,
  editableRuleType,
  resetRuleForMonitor,
  ruleToFormValue,
} from './models/worklist-rule-definition.mapper';
import {
  defaultModuleUiState,
  DictValue,
  emptyFieldTags,
  emptyRuleFormValue,
  FieldTags,
  hasTerm,
  ModuleUiState,
  RecipientRowGroup,
  RecipientRowValue,
  RuleFormControls,
  RuleFormGroup,
  RuleFormValue,
  WorklistRuleDefinitionEntity,
  WorklistRuleDefinitionStorageEntity,
  WorklistRuleDefinitionTabId,
} from './models/worklist-rule-definition.model';
import {
  appearMoreThanOnceChanged,
  dictionaryRequired,
  elapsedTimeError,
  focusCheckDue,
  focusCheckMonitor,
  followupDaysValidator,
  followupError,
  isFixedTargetMonitor,
  isReservedCode,
  monitorTableChanged,
  noPrimaryAssignee,
  sampleRateValidator,
  virtualWorklistCheckDue,
  when,
} from './models/worklist-rule-definition.validation';

/** The dictionaries whose `(changed)` handlers must only react to real user edits. */
type HandledTerm = 'Module' | 'AssignTo' | 'ProviderAssignTo' | 'VirtualWorklist' | 'CopyFrom';

/** Tab index → tab key for `processInvalidSave` (plus `-1` for the header card, as on User Definition). */
const TABS_ENUM: { [key: number]: string } = {
  [-1]: 'Header',
  0: WorklistRuleDefinitionTabId.General,
  1: WorklistRuleDefinitionTabId.Assignment,
};

const HEADER_FIELDS = ['Description', 'Code', 'CopyFrom', 'Title'];
const ASSIGNMENT_FIELDS = [
  'AssignTo',
  'SendEmail',
  'ProviderAssignTo',
  'SendProviderEmail',
  'VirtualWorklist',
  'AccessFunction',
  'AppearMoreThanOnce',
  'AutoComplete',
  'AllowRemove',
  'Recipients',
];

/**
 * System Management → System Management Utilities → **Worklist / Rule Definition** (14.4, `STDW`; legacy
 * `SmarTrackWorklists/WorklistRuleDefn.vb`).
 *
 * Structure per decision T0.17: the User Definition shell (`ModuleComponent`, header card above
 * `sympl-tabs`, `cm-form-footer` outside the scroll area), with tabs `General` and `Assignment`
 * (Assignment for Worklist rules only, legacy `TabPageRemove`).
 *
 * ### Lock (`^MIDIC(136)`, CF-024)
 * Choosing a rule calls the lock-taking `GET api/WorklistRuleDefinition/{oid}` (`SmarTrackDefnGet`). A
 * `LockMessage` means another session — or the legacy client — holds the rule: the legacy text plus
 * "Function will be converted to Inquiry mode." is shown in a modal **and** a persistent band, and the form
 * becomes read-only (announced, never silent). The lock is released through `api/Core/Unlock` (legacy
 * `LockRelease`) from {@link cleanupPage}, which every exit reaches (Cancel, Save & close, pill ✕, Delete,
 * the Unsaved-Changes Discard). A switched-away pill keeps its lock, like a legacy MDI child.
 *
 * ### Pill restore
 * A saved rule is re-read on restore (re-taking the lock; a previously held lock id that differs is
 * released) and the draft is overlaid only when the lock is still ours; an unsaved rule restores from
 * storage. A new rule's reserved code is cancelled (`cancelassignedcode`) on every exit that does not save.
 *
 * Patient-less: clears the patient context (CF-030) and wires the pill ✕ itself (CF-005).
 */
@Component({
  selector: 'cm-worklist-rule-definition',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    AlloyFormsModule,
    CmCoreModule,
    FormHeaderComponent,
    FormFooterComponent,
    RipNoteComponent,
    ConditionEditorComponent,
  ],
  templateUrl: './worklist-rule-definition.component.html',
  styleUrls: ['./worklist-rule-definition.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class WorklistRuleDefinitionComponent
  extends ModuleComponent<WorklistRuleDefinitionEntity, WorklistRuleDefinitionStorageEntity>
  implements OnInit, AfterViewInit, OnDestroy
{
  readonly TabId = WorklistRuleDefinitionTabId;
  readonly newRuleMenu = NEW_RULE_MENU.map((item) => ({ key: item.key, text: item.text }));
  readonly sendEmailOptions = SEND_EMAIL_OPTIONS;
  readonly recipientEmailOptions = RECIPIENT_EMAIL_OPTIONS;
  readonly followupAttributeOptions = FOLLOWUP_ATTRIBUTE_OPTIONS;
  readonly maxLength = MAX_LENGTH;

  private readonly destroyRef = inject(DestroyRef);
  private readonly api = inject(WorklistRuleDefinitionApiService);
  private readonly apiCore = inject(ApiCoreService);
  private readonly dictionaryService = inject(DictionaryService);

  /** The form's controls, typed (set in `ngOnInit`). */
  protected c: RuleFormControls;
  /** "Rule to Edit:" — outside the rule form, so picking a rule never dirties or saves anything. */
  readonly ruleToEditControl = new FormControl<DictValue>(null);

  readonly ruleOid = signal(0);
  readonly ruleType = signal<EditableRuleType | null>(null);
  readonly lockMessage = signal('');
  readonly readOnly = signal(false);
  readonly saveInFlight = signal(false);
  readonly loading = signal(false);
  readonly newRuleMenuVisible = signal(false);
  readonly conditions = signal<ConditionNode[]>([]);
  readonly logicMode = signal<LogicMode>('And');
  readonly instructions = signal('');
  readonly loadRevision = signal(0);
  readonly activeTabId = signal<WorklistRuleDefinitionTabId>(WorklistRuleDefinitionTabId.General);
  readonly moduleUi = signal<ModuleUiState>(defaultModuleUiState());
  readonly vwlEnabled = signal(false);
  readonly secureInstructions = signal(false);
  readonly hasBase = signal(false);
  /** Mirror of the form value — OnPush computeds cannot read the plain form (modulecomponent-subclass-facts). */
  readonly formValue = signal<RuleFormValue>(emptyRuleFormValue());

  /** `mSTRule`: the loaded or copied rule the save starts from. */
  private base: SmarTrackRulesDetail | null = null;
  /** `msAutoNo`: the code reserved for a new rule and not yet saved. */
  private autoCode = '';
  /** The rule lock this page holds (`LockID` of the GET). */
  private lockId = 0;
  private lockMessageShown = false;
  private tags: FieldTags = emptyFieldTags();
  private accessLogged = false;
  /** US318250 / BUG#358715: an existing Worklist rule loaded without an Access Function cannot be closed until one is set. */
  private accessFunctionMandatoryOnClose = false;
  private draftDirty = false;
  /**
   * The term each change-handled dictionary last had. `cm-dictionary` emits `(changed)` for programmatic
   * writes too (its value setter runs on `writeValue`, including the first binding when a tab renders), so a
   * handler acts only when the OID really moved — legacy ran these on `Validated`, i.e. on user edits only.
   */
  private readonly lastOid: Record<HandledTerm, number> = {
    Module: 0,
    AssignTo: 0,
    ProviderAssignTo: 0,
    VirtualWorklist: 0,
    CopyFrom: 0,
  };
  private readonly recipientOid = new WeakMap<RecipientRowGroup, number>();

  readonly editing = computed(() => this.ruleType() !== null);
  readonly isWorklist = computed(() => this.ruleType() === 'Worklist');
  readonly isFocus = computed(() => this.ruleType() === 'Focus');
  readonly isNewRule = computed(() => this.editing() && this.ruleOid() === 0);
  readonly pageTitle = computed(() => {
    const type = this.ruleType();
    return `${WRD_PAGE_TITLE}${type ? RULE_TYPE_TITLE_SUFFIX[type] : ''}`;
  });
  readonly monitor = computed(() => this.formValue().Monitor);
  readonly monitorOptions = computed(() =>
    MONITOR_KEYS.filter((key) => key !== 'Elapsed Time' || this.isWorklist()).map((key) => ({ key, text: key }))
  );
  readonly moduleVisible = computed(() => {
    const monitor = this.monitor();
    return monitor === 'Module' || monitor === 'Multiples' || monitor === 'Indicator' || monitor === 'Elapsed Time';
  });
  readonly moduleLabel = computed(() => {
    switch (this.monitor()) {
      case 'Multiples':
        return 'Multiple';
      case 'Indicator':
        return 'Indicator';
      default:
        return 'Module';
    }
  });
  /** `dicModule.Dictionary` / `DictFilter` / `FilterParameter` per Monitor (L2513-2562). */
  readonly moduleLookup = computed<{ dictionary: string; filter: DictFilter | null; parameter: string }>(() => {
    const type = this.ruleType();
    const parameter = type ? RULE_TYPE_FILTER_PARAMETER[type] : '';
    switch (this.monitor()) {
      case 'Multiples':
        return { dictionary: 'SmarTrackTables', filter: 'SmarTrackDefnMultiples', parameter };
      case 'Indicator':
        return { dictionary: 'IndicatorToMonitor', filter: null, parameter: '' };
      case 'Elapsed Time':
        return { dictionary: 'MonitorElapsedTimeMods', filter: null, parameter: '' };
      default:
        return { dictionary: 'SmarTrackTables', filter: 'SmarTrackDefnEpisodes', parameter };
    }
  });
  readonly hasModule = computed(() => hasTerm(this.formValue().Module));
  readonly indicatorInquiryVisible = computed(() => this.monitor() === 'Indicator' && this.hasModule());
  readonly conditionsVisible = computed(() => this.monitor() !== 'Indicator');
  readonly elapsedVisible = computed(() => this.isWorklist() && this.monitor() === 'Elapsed Time');
  readonly elapsedEnabled = computed(() => this.elapsedVisible() && this.hasModule() && !this.readOnly());
  readonly elapsedLookupId = computed(
    () => `${this.authenticationService?.getSessionId?.() ?? ''}..${Number(this.formValue().Module?.OID) || 0}`
  );
  readonly referenceDateVisible = computed(() => this.monitor() !== 'Indicator' && this.monitor() !== 'Elapsed Time');
  readonly followupVisible = computed(
    () => this.isWorklist() && this.monitor() !== 'Indicator' && this.monitor() !== 'Elapsed Time'
  );
  readonly focusFilterParameter = computed(() => `E,P^${this.authenticationService?.getUser?.()?.OID ?? ''}`);
  readonly copyFromParameter = computed(() => {
    const type = this.ruleType();
    return type ? RULE_TYPE_FILTER_PARAMETER[type] : '';
  });
  readonly copyFromReadonly = computed(() => this.readOnly() || this.hasBase() || !this.isNewRule());
  readonly assignToSet = computed(() => hasTerm(this.formValue().AssignTo));
  readonly providerSet = computed(() => hasTerm(this.formValue().ProviderAssignTo));
  readonly assignToReadonly = computed(() => this.readOnly() || this.providerSet());
  readonly providerReadonly = computed(() => this.readOnly() || this.assignToSet());
  readonly sendEmailDisabled = computed(() => this.readOnly() || this.monitor() === 'Indicator' || this.providerSet());
  readonly providerEmailDisabled = computed(() => this.readOnly() || this.assignToSet());
  readonly vwlReadonly = computed(() => this.readOnly() || !this.vwlEnabled() || this.monitor() === 'Indicator');
  readonly allowRemoveDisabled = computed(() => this.readOnly() || this.monitor() === 'Indicator');
  readonly appearMoreThanOnceDisabled = computed(
    () => this.readOnly() || isFixedTargetMonitor(this.formValue()) || this.moduleUi().appearMoreThanOnceLocked
  );
  readonly recipientsEditable = computed(() => !this.readOnly() && this.monitor() !== 'Indicator' && !this.providerSet());
  readonly showDeleteRule = computed(() => this.ruleOid() > 0 && !this.readOnly());
  readonly lockBand = computed(() =>
    this.lockMessage() ? `${this.lockMessage()} ${WRD_MESSAGES.lockInquirySuffix}` : ''
  );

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
    toastService: ToastNotificationService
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
    this.formName = WRD_PAGE_TITLE;
  }

  // ---------------------------------------------------------------------------------------------------------
  // Form
  // ---------------------------------------------------------------------------------------------------------

  /**
   * The rule form. Called by the base constructor (before subclass fields exist — the conditional
   * validators read signals through `?.()`, so they are inert then) and again from `ngOnInit`.
   */
  protected override getReactiveForm(): UntypedFormGroup {
    const cache = this.customValidators?.noInvalidCacheCharacters?.() ?? Validators.nullValidator;
    const worklist = (): boolean => this.ruleType?.() === 'Worklist';
    const moduleRequired = (): boolean => !!this.moduleVisible?.();
    const elapsedRequired = (): boolean => !!this.elapsedVisible?.() && !!this.hasModule?.();
    const focus = (): boolean => this.ruleType?.() === 'Focus';
    const form: RuleFormGroup = new FormGroup<RuleFormControls>({
      Description: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(MAX_LENGTH.description), cache] }),
      Code: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(MAX_LENGTH.code), cache] }),
      CopyFrom: new FormControl<DictValue>(null),
      Title: new FormControl('', {
        nonNullable: true,
        validators: [when(worklist, Validators.required), Validators.maxLength(MAX_LENGTH.title), cache],
      }),
      Monitor: new FormControl<MonitorKey | ''>('', { nonNullable: true, validators: [Validators.required] }),
      Module: new FormControl<DictValue>(null, { validators: [when(moduleRequired, dictionaryRequired)] }),
      ElapsedField: new FormControl<DictValue>(null, { validators: [when(elapsedRequired, dictionaryRequired)] }),
      ElapsedTime: new FormControl('', {
        nonNullable: true,
        validators: [when(elapsedRequired, Validators.required), Validators.maxLength(MAX_LENGTH.elapsedTime), cache],
      }),
      ReferenceDate: new FormControl<DictValue>(null),
      SampleRate: new FormControl('100', {
        nonNullable: true,
        validators: [Validators.required, sampleRateValidator, Validators.maxLength(MAX_LENGTH.sampleRate)],
      }),
      Focus: new FormControl<DictValue>(null, { validators: [when(focus, dictionaryRequired)] }),
      Active: new FormControl(true, { nonNullable: true }),
      FollowupDays: new FormControl('', { nonNullable: true, validators: [followupDaysValidator] }),
      FollowupAttribute: new FormControl('', { nonNullable: true }),
      AssignTo: new FormControl<DictValue>(null),
      SendEmail: new FormControl<SmarTrackEmail>('No', { nonNullable: true }),
      ProviderAssignTo: new FormControl<DictValue>(null),
      SendProviderEmail: new FormControl<SmarTrackEmail>('No', { nonNullable: true }),
      VirtualWorklist: new FormControl<DictValue>(null),
      AccessFunction: new FormControl<DictValue>(null, { validators: [when(worklist, dictionaryRequired)] }),
      AppearMoreThanOnce: new FormControl(false, { nonNullable: true }),
      AutoComplete: new FormControl(false, { nonNullable: true }),
      AllowRemove: new FormControl(true, { nonNullable: true }),
      Recipients: new FormArray<RecipientRowGroup>([]),
    });
    return form as unknown as UntypedFormGroup;
  }

  private get ruleForm(): RuleFormGroup {
    return this.theForm as unknown as RuleFormGroup;
  }

  private newRecipientRow(value?: Partial<RecipientRowValue>): RecipientRowGroup {
    const row: RecipientRowGroup = new FormGroup({
      Recipient: new FormControl<DictValue>(value?.Recipient ?? null, { validators: [dictionaryRequired] }),
      EmailOption: new FormControl<SmarTrackEmail | ''>(value?.EmailOption ?? 'Daily', {
        nonNullable: true,
        validators: [Validators.required],
      }),
    });
    this.recipientOid.set(row, Number(value?.Recipient?.OID) || 0);
    if (this.readOnly()) {
      row.disable({ emitEvent: false });
    }
    return row;
  }

  protected override getTabReferences(): { ByField; ByTab? } {
    const byField: Record<string, number> = {};
    Object.keys(this.theForm?.controls ?? {}).forEach((name) => {
      byField[name] = HEADER_FIELDS.includes(name) ? -1 : ASSIGNMENT_FIELDS.includes(name) ? 1 : 0;
    });
    return { ByField: byField };
  }

  protected cleanUpForm(): void {
    // The payload is composed explicitly by `buildRulePayload`; nothing to normalise in place.
  }

  /** Writes a rule form value, growing the recipients array first (CF-016). */
  private patchForm(value: RuleFormValue): void {
    (Object.keys(this.lastOid) as HandledTerm[]).forEach(
      (name) => (this.lastOid[name] = Number((value[name] as DictValue)?.OID) || 0)
    );
    const recipients = this.c.Recipients;
    recipients.clear({ emitEvent: false });
    (value.Recipients ?? []).forEach((row) => recipients.push(this.newRecipientRow(row), { emitEvent: false }));
    const scalars: Partial<RuleFormValue> = { ...value };
    delete scalars.Recipients;
    this.ruleForm.patchValue(scalars, { emitEvent: false });
    this.syncFormSignal();
  }

  private syncFormSignal(): void {
    this.formValue.set(this.ruleForm.getRawValue() as RuleFormValue);
  }

  /** `true` once per real change of a handled dictionary (see {@link lastOid}). */
  private termMoved(name: HandledTerm): boolean {
    const oid = Number((this.theForm.get(name)?.value as DictValue)?.OID) || 0;
    if (oid === this.lastOid[name]) {
      return false;
    }
    this.lastOid[name] = oid;
    return true;
  }

  /** Conditional validators depend on signals; re-run them after rule type / monitor / module changes. */
  private revalidate(): void {
    ['Title', 'Module', 'ElapsedField', 'ElapsedTime', 'Focus', 'AccessFunction'].forEach((name) =>
      this.theForm.get(name)?.updateValueAndValidity({ emitEvent: false })
    );
  }

  private markDraftDirty(): void {
    this.draftDirty = true;
    this.theForm.markAsDirty();
    this.openItemsService.setItemIsDirty(this.footerItemIndex, true);
  }

  // ---------------------------------------------------------------------------------------------------------
  // Lifecycle
  // ---------------------------------------------------------------------------------------------------------

  ngOnInit(): void {
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    this.functionCode = (this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions) ?? MidasFunctions.STDW;
    // CF-030: a system-level screen must drop any patient a previous pill left in the service.
    this.patientService.clearPatient();
    this.theData = this.theData ?? { OID: 0, LockID: 0 };
    this.theForm = this.getReactiveForm();
    this.c = this.ruleForm.controls;
    this.syncFormSignal();

    this.theForm.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.syncFormSignal();
      if (this.theForm.dirty) {
        this.openItemsService.setItemIsDirty(this.footerItemIndex, true);
      }
    });
    this.ruleToEditControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((term) => {
      if (hasTerm(term) && !this.editing()) {
        this.loadRule(Number(term.OID));
      }
    });

    // Legacy FormDataLoad (L3868-3869, L3896): prepare the session lookups once and read the VWL switch.
    this.api.sessionPrep().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ error: () => undefined });
    this.api
      .isVirtualWorklistEnabled()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (enabled) => this.vwlEnabled.set(!!enabled), error: () => this.vwlEnabled.set(false) });
    this.getSecureComments();

    this.initializePageTracking();
  }

  override ngAfterViewInit(): void {
    super.ngAfterViewInit();
    if (this.selectedTab) {
      this.setActiveTab();
    }
  }

  /**
   * A switched-away pill keeps its lock (`pageCleanup` false, user logged in), as a legacy MDI child does.
   * A logout releases it: nothing will come back for it.
   */
  override ngOnDestroy(): void {
    if (!this.pageCleanup && !this.authenticationService.isUserLoggedIn()) {
      this.releaseLocks();
    }
    super.ngOnDestroy();
  }

  protected initializePageTracking(): void {
    const componentKey = this.moduleFunction.GetPillKey(this.functionCode, 0, 0, 0);
    const fromStorage = this.getOrInitializePill({
      Name: WRD_PAGE_TITLE,
      Description: '',
      Route: this.router.url.split('?')[0].split('#')[0],
      componentKey,
    });
    this.updateMyFooter({ componentKey });

    if (fromStorage) {
      const stored = this.getStoredData();
      if (stored) {
        this.AccessLogID = stored.accessLogID;
        this.assignDataFromStorage(stored);
      }
    }

    // CF-005: the pill "X" runs the Cancel path.
    this.openItemsService.pillCloseEvent.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.closePage(!!event.closeDirtyForm);
      }
    });
  }

  // ---------------------------------------------------------------------------------------------------------
  // Secure comments (CF-006, T15e)
  // ---------------------------------------------------------------------------------------------------------

  private getSecureComments(): void {
    this.secureOverride =
      this.authenticationService?.hasFunctionOrWorklistFunctionSecurity?.(SECURE_OVERRIDE_FUNCTION, true, false, true, false) ??
      false;
    this.coreService
      ?.getSecureComment?.(SECURE_INSTRUCTIONS_ID)
      ?.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.secureInstructions.set(!!response?.Secured);
          this.secureComments = !!response?.Secured;
        },
        error: () => this.secureInstructions.set(false),
      });
  }

  // ---------------------------------------------------------------------------------------------------------
  // T15a — choosing a rule, New Rule, Copy From, lock
  // ---------------------------------------------------------------------------------------------------------

  toggleNewRuleMenu(): void {
    this.newRuleMenuVisible.set(!this.newRuleMenuVisible());
  }

  /** `mnuBuildNew_MenuClick` (L2428-2455): reserve a code and start an empty rule of that type. */
  onNewRuleSelected(event: CustomEvent<string> | Event): void {
    this.newRuleMenuVisible.set(false);
    const key = `${(event as CustomEvent<string>)?.detail ?? ''}` as EditableRuleType;
    if (!NEW_RULE_MENU.some((item) => item.key === key) || this.editing()) {
      return;
    }
    this.dictionaryService
      .getAutoAssignCode('SmarTrackRules_136')
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (code) => this.startNewRule(key, `${code ?? ''}`),
        error: () => this.startNewRule(key, ''),
      });
  }

  private startNewRule(type: EditableRuleType, code: string): void {
    this.autoCode = code;
    this.base = null;
    this.hasBase.set(false);
    this.ruleOid.set(0);
    this.ruleType.set(type);
    const value = emptyRuleFormValue();
    value.Code = code;
    this.patchForm(value);
    this.tags = { ...emptyFieldTags(), code };
    this.conditions.set([]);
    this.logicMode.set('And');
    this.instructions.set('');
    this.moduleUi.set(defaultModuleUiState());
    this.theData = { OID: 0, LockID: 0, Code: code, Name: '' };
    this.draftDirty = false;
    this.theForm.markAsPristine();
    this.revalidate();
    this.loadRevision.update((n) => n + 1);
    this.updateMyFooter({ description: `New ${RULE_TYPE_TITLE_SUFFIX[type].replace(' - ', '')}` });
    this.cd.markForCheck();
  }

  /**
   * `DisplayDefinition` (L4125-4158): the lock-taking read, then `HandleLockInfo`.
   *
   * On a pill restore `restored` carries the draft to overlay. When this page still holds the rule's lock
   * (`lockFree`), the rule is re-read through the lock-free endpoint and the held lock is kept: whether
   * `SmarTrackDefnGet` re-locks for the session that already holds `^MIDIC(136)` — and with which id — is
   * not verifiable here, and a wrong guess would either stack a second lock or announce our own lock as
   * contention and release it (executor decision). A page that was read-only (no lock) retries the lock.
   */
  private loadRule(oid: number, restored: WorklistRuleDefinitionStorageEntity | null = null, lockFree = false): void {
    this.loading.set(true);
    const read$ = lockFree ? this.api.getRuleReadOnly(oid) : this.api.getRule(oid);
    read$
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rule) => {
          this.loading.set(false);
          this.applyLoadedRule(oid, rule, restored, lockFree);
          this.cd.markForCheck();
        },
        error: () => {
          this.loading.set(false);
          this.toastService.genericToast('Rule could not be loaded', 'Try again, or contact support.', 'error');
          this.cd.markForCheck();
        },
      });
  }

  private applyLoadedRule(
    oid: number,
    rule: SmarTrackRulesDetail,
    restored: WorklistRuleDefinitionStorageEntity | null,
    lockFree = false
  ): void {
    if (!lockFree) {
      const previousLock = this.lockId;
      this.lockId = Number(rule?.LockID) || 0;
      if (previousLock > 0 && previousLock !== this.lockId && this.lockId > 0) {
        // A lock-taking read issued a new lock id while an old one was still held: drop the old one.
        this.releaseLockId(previousLock);
      }
    }
    const type = editableRuleType(rule);
    if (!type) {
      this.releaseLocks();
      this.toastService.genericToast('Rule could not be opened', 'It is not a Worklist, Focus or Patient Tracking List rule.', 'error');
      return;
    }
    const contention = lockFree ? '' : rule?.LockMessage ?? '';
    this.base = { ...rule, LockID: this.lockId, LockMessage: '' };
    this.hasBase.set(true);
    this.ruleOid.set(Number(rule.OID) || oid);
    this.ruleType.set(type);
    const value = ruleToFormValue(rule, type);
    this.patchForm(value);
    this.conditions.set(nestConditions(rule.QualifyingConditions));
    this.logicMode.set(deriveLogicMode(this.conditions()));
    this.instructions.set(rule.Instructions ?? '');
    this.tags = {
      description: value.Description,
      code: value.Code,
      title: value.Title,
      assignTo: value.AssignTo?.Name ?? '',
      providerAssignTo: value.ProviderAssignTo?.Name ?? '',
    };
    this.theData = { OID: this.ruleOid(), LockID: this.lockId, LockMessage: contention, Code: value.Code, Name: value.Description };
    this.lockMessage.set(contention);
    // A programmatic patch can echo through cm-dictionary's view-change path and mark controls dirty.
    this.draftDirty = false;
    this.theForm.markAsPristine();
    this.openItemsService.setItemIsDirty(this.footerItemIndex, false);

    if (!contention && restored?.draft) {
      this.overlayDraft(restored);
    } else if (contention && restored?.draftDirty) {
      this.toastService.genericToast('Changes discarded', WRD_MESSAGES.draftDiscardedLocked, 'warning');
    }
    if (!restored) {
      // BUG#358715 / US318250 (L2932-2935): a Worklist rule opened without an Access Function cannot be closed until one is set.
      this.accessFunctionMandatoryOnClose = type === 'Worklist' && !hasTerm(value.AccessFunction);
    }
    this.revalidate();
    this.loadRevision.update((n) => n + 1);
    this.updateMyFooter({ description: value.Description || WRD_PAGE_TITLE });

    if (!this.accessLogged) {
      this.accessLogged = true;
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.theData);
    }
    if (contention) {
      this.enterReadOnly(contention);
    } else {
      this.readOnly.set(false);
      this.isInquiryMode = false;
      this.theForm.enable({ emitEvent: false });
      this.applyModuleRules(false);
    }
  }

  /** `ModuleBaseForm.HandleLockInfo` / `HandleLockContention`: announce, then convert to read-only (CF-024). */
  private enterReadOnly(message: string): void {
    this.readOnly.set(true);
    this.isInquiryMode = true;
    this.theForm.disable({ emitEvent: false });
    this.lockMessage.set(message);
    this.updateMyFooter({ descriptionMod: 'Read-Only' });
    if (!this.lockMessageShown) {
      this.lockMessageShown = true;
      this.showMessage$(`${message}\n${WRD_MESSAGES.lockInquirySuffix}`).subscribe();
    }
  }

  private overlayDraft(stored: WorklistRuleDefinitionStorageEntity): void {
    if (stored.draft) {
      this.patchForm(stored.draft);
    }
    this.conditions.set(nestConditions(stored.conditions));
    this.logicMode.set(stored.logicMode ?? deriveLogicMode(this.conditions()));
    this.instructions.set(stored.instructions ?? '');
    this.tags = { ...emptyFieldTags(), ...(stored.tags ?? {}) };
    this.moduleUi.set({ ...defaultModuleUiState(), ...(stored.moduleUi ?? {}) });
    this.theData = { ...this.theData, Code: this.c.Code.value, Name: this.c.Description.value };
    if (stored.draftDirty) {
      this.markDraftDirty();
    }
  }

  /** `dicCopyRule_Validated` (L2942-3000): a copy as the new rule's base; Description and Code are kept. */
  onCopyFromChanged(): void {
    const term = this.c.CopyFrom.value;
    if (!this.termMoved('CopyFrom') || !hasTerm(term) || this.copyFromReadonly()) {
      return;
    }
    const description = this.c.Description.value;
    const code = this.c.Code.value;
    this.api
      .copyRule(Number(term.OID))
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (copy) => {
          const base = copyAsNewBase(copy);
          const type = editableRuleType(base) ?? this.ruleType();
          this.base = base;
          this.hasBase.set(true);
          this.ruleType.set(type);
          const value = ruleToFormValue(base, type);
          value.Description = description;
          value.Code = code;
          value.CopyFrom = term;
          this.patchForm(value);
          this.conditions.set(nestConditions(base.QualifyingConditions));
          this.logicMode.set(deriveLogicMode(this.conditions()));
          this.instructions.set('');
          this.tags = {
            ...this.tags,
            title: value.Title,
            assignTo: value.AssignTo?.Name ?? '',
            providerAssignTo: value.ProviderAssignTo?.Name ?? '',
          };
          this.revalidate();
          this.loadRevision.update((n) => n + 1);
          this.applyModuleRules(false);
          this.markDraftDirty();
          this.cd.markForCheck();
        },
        error: () => this.toastService.genericToast('Rule could not be copied', 'Try again, or contact support.', 'error'),
      });
  }

  // ---------------------------------------------------------------------------------------------------------
  // Header field checks (legacy `Validating` handlers)
  // ---------------------------------------------------------------------------------------------------------

  /** `txtDescription_Validating` (L2751-2787): soft duplicate warning; an empty code gets one assigned. */
  onDescriptionBlur(): void {
    this.checkDescription().subscribe();
  }

  private checkDescription(): Observable<boolean> {
    return new Observable<boolean>((subscriber) => {
      const control = this.c.Description;
      const text = (control.value ?? '').trim();
      if (text !== control.value) {
        control.setValue(text);
      }
      if (this.readOnly() || text === '' || text === this.tags.description) {
        if (text === '') {
          this.tags.description = '';
        }
        subscriber.next(true);
        subscriber.complete();
        return;
      }
      this.api
        .isNameDuplicate(text, this.ruleOid())
        .pipe(take(1))
        .subscribe({
          next: async (duplicate) => {
            if (duplicate) {
              const answer = await this.confirm(WRD_MESSAGES.nameDuplicate, true);
              if (answer !== 'yes') {
                control.setValue(this.tags.description);
                subscriber.next(false);
                subscriber.complete();
                return;
              }
            }
            this.tags.description = text;
            this.theData = { ...this.theData, Name: text };
            if (!this.c.Code.value) {
              await this.assignCodeIfEmpty();
            }
            subscriber.next(true);
            subscriber.complete();
          },
          error: () => {
            subscriber.next(true);
            subscriber.complete();
          },
        });
    });
  }

  private async assignCodeIfEmpty(): Promise<void> {
    if (!this.autoCode) {
      this.autoCode = `${(await firstValueFrom(this.dictionaryService.getAutoAssignCode('SmarTrackRules_136'))) ?? ''}`;
    }
    this.c.Code.setValue(this.autoCode);
    this.tags.code = this.autoCode;
    this.cd.markForCheck();
  }

  /**
   * `txtCode_Validating` (L2712-2749): a changed code releases the reserved one; a code held by another rule
   * or of the reserved `...:nnn...` system shape is refused and reverted.
   */
  onCodeBlur(): void {
    this.checkCode().subscribe();
  }

  private checkCode(): Observable<boolean> {
    return new Observable<boolean>((subscriber) => {
      const control = this.c.Code;
      const text = (control.value ?? '').trim();
      if (text !== control.value) {
        control.setValue(text);
      }
      const done = (ok: boolean): void => {
        subscriber.next(ok);
        subscriber.complete();
      };
      if (this.readOnly()) {
        done(true);
        return;
      }
      if (this.autoCode && this.autoCode !== text) {
        this.cancelReservedCode();
      }
      if (text === '') {
        this.tags.code = '';
        done(true);
        return;
      }
      if (text === this.autoCode || text === this.tags.code) {
        done(true);
        return;
      }
      this.api
        .checkCodeDuplicate(text, this.ruleOid())
        .pipe(take(1))
        .subscribe({
          next: async (holder) => {
            if (holder) {
              control.setValue(this.tags.code);
              await this.message(WRD_MESSAGES.codeDuplicate(holder));
              done(false);
              return;
            }
            if (isReservedCode(text)) {
              control.setValue(this.tags.code);
              await this.message(WRD_MESSAGES.codeReserved);
              done(false);
              return;
            }
            this.tags.code = text;
            this.theData = { ...this.theData, Code: text };
            done(true);
          },
          error: () => done(true),
        });
    });
  }

  /** `txtIDAs_Validating` (L2669-2692): duplicate worklist titles are refused and reverted. */
  onTitleBlur(): void {
    this.checkTitle().subscribe();
  }

  private checkTitle(): Observable<boolean> {
    return new Observable<boolean>((subscriber) => {
      const control = this.c.Title;
      const text = (control.value ?? '').trim();
      if (text !== control.value) {
        control.setValue(text);
      }
      const done = (ok: boolean): void => {
        subscriber.next(ok);
        subscriber.complete();
      };
      if (this.readOnly() || !this.isWorklist() || text === '' || text === this.tags.title) {
        if (text === '') {
          this.tags.title = '';
        }
        done(true);
        return;
      }
      this.api
        .isTitleDuplicate(text, this.ruleOid())
        .pipe(take(1))
        .subscribe({
          next: async (duplicate) => {
            if (duplicate) {
              control.setValue(this.tags.title);
              await this.message(WRD_MESSAGES.titleDuplicate, MessageIcon.info);
              done(false);
              return;
            }
            this.tags.title = text;
            done(true);
          },
          error: () => done(true),
        });
    });
  }

  // ---------------------------------------------------------------------------------------------------------
  // T15b — General tab
  // ---------------------------------------------------------------------------------------------------------

  /** `cboMonitor_SelectedIndexChanged` (L2457-2582). */
  onMonitorChanged(event: CustomEvent<string> | Event): void {
    const key = `${(event as CustomEvent<string>)?.detail ?? ''}` as MonitorKey;
    if (this.readOnly() || !MONITOR_KEYS.includes(key) || key === this.c.Monitor.value) {
      return;
    }
    this.c.Monitor.setValue(key, { emitEvent: false });
    this.lastOid.Module = 0;
    this.c.Module.setValue(null, { emitEvent: false });
    this.moduleUi.set(defaultModuleUiState());
    if (this.isWorklist()) {
      // L2492-2501: e-mail, VWL and the remove option are re-enabled, and Remove is checked again.
      this.c.AllowRemove.setValue(true, { emitEvent: false });
    }
    if (key === 'Registrant' || key === 'Encounter') {
      this.c.AppearMoreThanOnce.setValue(false, { emitEvent: false });
    }
    if (key === 'Indicator') {
      // L2528-2557: no conditions, no reference date / follow-up, no e-mail, no VWL, no remove, no recipients.
      this.conditions.set([]);
      this.logicMode.set('And');
      this.c.AllowRemove.setValue(false, { emitEvent: false });
      this.c.Recipients.clear({ emitEvent: false });
    }
    this.base = resetRuleForMonitor(this.base, key);
    this.syncFormSignal();
    this.revalidate();
    this.markDraftDirty();
  }

  /**
   * `dicModule_Validated` (L2364-2399, Worklist rules only) and `SetAppearMoreThanOnce` (L2345-2363).
   * Legacy reads the indicator rule with the lock-taking `SmarTrackDefnGet` and never releases it; the
   * lock-free read is used instead (executor decision).
   */
  onModuleChanged(): void {
    this.syncFormSignal();
    this.revalidate();
    if (this.termMoved('Module') && !this.readOnly()) {
      if (this.monitor() === 'Elapsed Time') {
        this.c.ElapsedField.setValue(null);
      }
      this.applyModuleRules(true);
    }
  }

  private applyModuleRules(userChange: boolean): void {
    if (!this.isWorklist()) {
      return;
    }
    const module = this.c.Module.value;
    const monitor = this.monitor();
    const state = defaultModuleUiState();
    if (!hasTerm(module)) {
      this.moduleUi.set(state);
      return;
    }
    if (monitor === 'Indicator') {
      this.api
        .getRuleReadOnly(Number(module.OID))
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (indicator) => {
            const target = Number(indicator?.TargetTable?.OID) || 0;
            const fixed = target === TARGET_TABLE_REGISTRANT || target === TARGET_TABLE_ENCOUNTER;
            if (fixed) {
              this.c.AppearMoreThanOnce.setValue(false);
            }
            this.moduleUi.set({ ...state, appearMoreThanOnceLocked: fixed });
            this.cd.markForCheck();
          },
          error: () => this.moduleUi.set(state),
        });
      return;
    }
    const name = module.Name ?? '';
    if (name.indexOf('EMPLOYEE HEALTH') > -1) {
      this.moduleUi.set({ appearMoreThanOnceLocked: monitor === 'Module', accessFunctionFilter: 'SmarTrackDefnEmpHealthFunctions' });
      if (monitor === 'Module' && userChange) {
        this.c.AppearMoreThanOnce.setValue(false);
      }
      return;
    }
    if (name.indexOf('WORKER\'S COMP') > -1) {
      this.moduleUi.set({ appearMoreThanOnceLocked: monitor === 'Module', accessFunctionFilter: 'SmarTrackDefnWorkersCompFunctions' });
      if (monitor === 'Module' && userChange) {
        this.c.AppearMoreThanOnce.setValue(false);
      }
      return;
    }
    this.moduleUi.set(state);
    if (name.toUpperCase().startsWith('FOCUS')) {
      this.api
        .isProcessFocus(Number(module.OID))
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (processFocus) => {
            if (processFocus) {
              this.moduleUi.set({ appearMoreThanOnceLocked: true, accessFunctionFilter: 'SmarTrackDefnProcessFocusFunctions' });
              this.c.AppearMoreThanOnce.setValue(true);
              this.cd.markForCheck();
            }
          },
          error: () => undefined,
        });
    }
  }

  onIndicatorInquiry(): void {
    const term = this.c.Module.value;
    if (hasTerm(term)) {
      openIndicatorDetails(this.modalService, { OID: Number(term.OID), Code: term.Code ?? '', Name: term.Name ?? '' });
    }
  }

  onDropdown(controlName: 'FollowupAttribute', event: CustomEvent<string> | Event): void {
    const value = `${(event as CustomEvent<string>)?.detail ?? ''}`;
    const control = this.theForm.get(controlName);
    if (!control || control.value === value || this.readOnly()) {
      return;
    }
    control.setValue(value);
    control.markAsDirty();
  }

  onConditionsEdited(): void {
    this.markDraftDirty();
  }

  // ---------------------------------------------------------------------------------------------------------
  // T15e — Instructions
  // ---------------------------------------------------------------------------------------------------------

  /** `btnWorklistInstruction_Click` (L2789-2808). */
  openInstructions(): void {
    const ref = this.modalService.show(InstructionsModalComponent, {
      initialState: {
        instructions: this.instructions(),
        captionSuffix: ' - Worklist',
        readOnly: this.readOnly(),
        secure: this.secureInstructions(),
        override: this.secureOverride,
      },
      class: 'modal-lg',
      ignoreBackdropClick: true,
    });
    const hidden$ = (ref?.onHidden ?? this.modalService.onHidden) as Observable<unknown>;
    hidden$.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      const content = ref?.content;
      if (content?.saved && content.value !== this.instructions()) {
        this.instructions.set(content.value ?? '');
        this.markDraftDirty();
        this.cd.markForCheck();
      }
    });
  }

  // ---------------------------------------------------------------------------------------------------------
  // T15d — Assignment tab
  // ---------------------------------------------------------------------------------------------------------

  /** `dicAssignTo_Validated` (L2302-2343). */
  async onAssignToChanged(): Promise<void> {
    this.syncFormSignal();
    if (!this.termMoved('AssignTo') || this.readOnly()) {
      return;
    }
    const term = this.c.AssignTo.value;
    const name = (term?.Name ?? '').trim();
    if (hasTerm(term)) {
      if (name !== this.tags.assignTo && this.c.SendEmail.value !== 'No') {
        const hasEmail = await this.employeeHasEmail(Number(term.OID));
        if (!hasEmail) {
          await this.message(WRD_MESSAGES.noEmailChangedToNo(name));
          this.c.SendEmail.setValue('No');
        }
      }
      this.tags.assignTo = name;
    } else {
      if (this.c.SendEmail.value !== 'No') {
        await this.message(WRD_MESSAGES.employeeRequiredChangedToNo);
        this.c.SendEmail.setValue('No');
      }
      this.tags.assignTo = '';
    }
    this.cd.markForCheck();
  }

  /** `cboSendEMail_SelectedIndexChanged` (L2644-2667): the value stays when no employee is assigned. */
  async onSendEmailChanged(event: CustomEvent<string> | Event): Promise<void> {
    const value = `${(event as CustomEvent<string>)?.detail ?? ''}` as SmarTrackEmail;
    if (this.readOnly() || value === this.c.SendEmail.value) {
      return;
    }
    this.c.SendEmail.setValue(value);
    this.c.SendEmail.markAsDirty();
    if (value === 'No') {
      return;
    }
    const term = this.c.AssignTo.value;
    if (!hasTerm(term)) {
      await this.message(WRD_MESSAGES.employeeRequiredEnterRecipient);
      return;
    }
    if (!(await this.employeeHasEmail(Number(term.OID)))) {
      await this.message(WRD_MESSAGES.noEmailChangedToNo(term.Name ?? ''));
      this.c.SendEmail.setValue('No');
    }
    this.cd.markForCheck();
  }

  /** `dicProviderAssignTo_Validated` (L3530-3575): a provider locks Assign to and clears the recipients. */
  async onProviderChanged(): Promise<void> {
    this.syncFormSignal();
    if (!this.termMoved('ProviderAssignTo') || this.readOnly()) {
      return;
    }
    const term = this.c.ProviderAssignTo.value;
    const name = (term?.Name ?? '').trim();
    if (hasTerm(term)) {
      if (name !== this.tags.providerAssignTo && this.c.SendProviderEmail.value !== 'No') {
        if (!(await this.providerHasEmail(Number(term.OID)))) {
          await this.message(WRD_MESSAGES.noEmailChangedToNo(name));
          this.c.SendProviderEmail.setValue('No');
        }
      }
      this.tags.providerAssignTo = name;
      this.c.Recipients.clear();
    } else {
      if (this.c.SendProviderEmail.value !== 'No') {
        await this.message(WRD_MESSAGES.providerRequiredChangedToNo);
        this.c.SendProviderEmail.setValue('No');
      }
      this.tags.providerAssignTo = '';
    }
    this.syncFormSignal();
    this.cd.markForCheck();
  }

  /** `cboSendEMailProvider_SelectedIndexChange` (L3577-3604): reset to No when no provider is assigned. */
  async onSendProviderEmailChanged(event: CustomEvent<string> | Event): Promise<void> {
    const value = `${(event as CustomEvent<string>)?.detail ?? ''}` as SmarTrackEmail;
    if (this.readOnly() || value === this.c.SendProviderEmail.value) {
      return;
    }
    this.c.SendProviderEmail.setValue(value);
    this.c.SendProviderEmail.markAsDirty();
    if (value === 'No') {
      return;
    }
    const term = this.c.ProviderAssignTo.value;
    if (!hasTerm(term)) {
      await this.message(WRD_MESSAGES.providerRequiredEnterRecipient);
      this.c.SendProviderEmail.setValue('No');
      this.cd.markForCheck();
      return;
    }
    if (!(await this.providerHasEmail(Number(term.OID)))) {
      await this.message(WRD_MESSAGES.noEmailChangedToNo(term.Name ?? ''));
      this.c.SendProviderEmail.setValue('No');
    }
    this.cd.markForCheck();
  }

  /** `dicVirtualWL_Validated` (L2185-2195). */
  onVirtualWorklistChanged(): void {
    this.syncFormSignal();
    if (this.termMoved('VirtualWorklist') && !this.readOnly() && this.c.VirtualWorklist.value?.Name === AHRQ_PSO_ACUTE_CARE && !this.c.AppearMoreThanOnce.value) {
      this.c.AppearMoreThanOnce.setValue(true);
    }
  }

  /** Add recipient (CF-021: the array must be valid first). New rows default to Daily (L3497-3505). */
  addRecipient(): void {
    if (!this.recipientsEditable() || this.c.Recipients.invalid) {
      return;
    }
    this.c.Recipients.push(this.newRecipientRow());
    this.markDraftDirty();
  }

  removeRecipient(index: number): void {
    if (!this.recipientsEditable()) {
      return;
    }
    this.c.Recipients.removeAt(index);
    this.markDraftDirty();
  }

  /** `grdOtherEmailRecipients_BeforeColUpdate` (L3477-3495): no recipient without an e-mail address. */
  async onRecipientChanged(index: number): Promise<void> {
    const row = this.c.Recipients.at(index);
    const term = row?.controls.Recipient.value;
    const oid = Number(term?.OID) || 0;
    if (!row || this.recipientOid.get(row) === oid) {
      return;
    }
    this.recipientOid.set(row, oid);
    if (!hasTerm(term) || this.readOnly()) {
      return;
    }
    if (!(await this.employeeHasEmail(Number(term.OID)))) {
      this.recipientOid.set(row, 0);
      row.controls.Recipient.setValue(null);
      await this.message(WRD_MESSAGES.recipientNoEmail(term.Name ?? ''));
    }
    this.cd.markForCheck();
  }

  onRecipientOptionChanged(index: number, event: CustomEvent<string> | Event): void {
    const value = `${(event as CustomEvent<string>)?.detail ?? ''}` as SmarTrackEmail;
    const control = this.c.Recipients.at(index)?.controls.EmailOption;
    if (!control || control.value === value || this.readOnly()) {
      return;
    }
    control.setValue(value);
    control.markAsDirty();
  }

  recipientOptionsFor(value: SmarTrackEmail | ''): { key: string; text: string }[] {
    return value === 'No' ? [{ key: 'No', text: 'No' }, ...RECIPIENT_EMAIL_OPTIONS] : RECIPIENT_EMAIL_OPTIONS;
  }

  private async employeeHasEmail(oid: number): Promise<boolean> {
    try {
      return !!(await firstValueFrom(this.api.employeeEmailCheck(oid)))?.HasEmail;
    } catch {
      return true;
    }
  }

  private async providerHasEmail(oid: number): Promise<boolean> {
    try {
      return !!(await firstValueFrom(this.api.providerEmailCheck(oid)))?.HasEmail;
    } catch {
      return true;
    }
  }

  // ---------------------------------------------------------------------------------------------------------
  // Tabs, help
  // ---------------------------------------------------------------------------------------------------------

  override onTabSelect(event): void {
    super.onTabSelect(event);
    const name: string = event?.detail?.name ?? '';
    const tab = name === WorklistRuleDefinitionTabId.Assignment ? WorklistRuleDefinitionTabId.Assignment : WorklistRuleDefinitionTabId.General;
    if (tab !== this.activeTabId()) {
      this.activeTabId.set(tab);
      this.selectedTab = tab;
    }
  }

  onHelpRequested(): void {
    this.helpService?.loadHelpDocument(WRD_HELP_KEY);
  }

  // ---------------------------------------------------------------------------------------------------------
  // T15f — Save
  // ---------------------------------------------------------------------------------------------------------

  onSave(saveAndClose: boolean | null): void {
    if (saveAndClose === null) {
      return;
    }
    this.saveForm(saveAndClose);
  }

  /**
   * Legacy `FormDataSave` (L3625-3865) in its order. A bare call (the Unsaved-Changes "Save Changes"
   * button) saves and closes, because the user was closing the page.
   */
  public saveForm(saveAndClose: boolean = this.closeEvent === 'Cancel'): void {
    if (this.readOnly() || this.saveInFlight() || !this.editing()) {
      return;
    }
    this.saveInFlight.set(true);
    this.runSave(!!saveAndClose)
      .catch(() =>
        this.toastService.genericToast('Changes could not be saved', 'Your changes are still on the form — try again.', 'error')
      )
      .finally(() => {
        this.saveInFlight.set(false);
        this.cd.markForCheck();
      });
  }

  private async runSave(saveAndClose: boolean): Promise<void> {
    // Pending `Validating` checks (a changed Description / Code / Title that was not left yet).
    if (!(await firstValueFrom(this.checkDescription()))) {
      return;
    }
    if (!(await firstValueFrom(this.checkCode()))) {
      return;
    }
    if (!(await firstValueFrom(this.checkTitle()))) {
      return;
    }

    // 1. Mandatory fields (`MandatoryValidator1.ValidateAll`).
    this.beforeSave();
    this.revalidate();
    if (this.theForm.invalid) {
      this.processInvalidSave(TABS_ENUM);
      this.cd.markForCheck();
      return;
    }
    this.submittedInvalid = false;
    const form = this.ruleForm.getRawValue() as RuleFormValue;
    const type = this.ruleType();

    // 2. Focus level (Focus rules not monitoring an indicator).
    if (focusCheckDue(type, form)) {
      const mismatch = await firstValueFrom(this.api.focusCheck(form.Focus?.Name ?? '', focusCheckMonitor(form)));
      if (mismatch) {
        await this.stopSave(WRD_MESSAGES.focusLevel);
        return;
      }
    }

    // 3. Worklist checks.
    if (type === 'Worklist') {
      if (monitorTableChanged(this.base, form) && (await this.confirm(WRD_MESSAGES.monitorTableChanged, false)) !== 'yes') {
        return;
      }
      if (appearMoreThanOnceChanged(this.base, form) && (await this.confirm(WRD_MESSAGES.appearMoreThanOnceChanged, false)) !== 'yes') {
        return;
      }
      if (form.Monitor === 'Elapsed Time') {
        const elapsed = elapsedTimeError(form.ElapsedTime);
        if (elapsed) {
          await this.message(elapsed);
          return;
        }
      }
      if (noPrimaryAssignee(form) && (await this.confirm(WRD_MESSAGES.noPrimaryAssignee, false)) !== 'yes') {
        this.selectTab(1);
        return;
      }
      const followup = followupError(form);
      if (followup) {
        await this.stopSave(followup);
        return;
      }
      await this.checkEmailsAtSave(form);
    }

    // 4. UpdateData.
    const current = this.ruleForm.getRawValue() as RuleFormValue;
    const payload = buildRulePayload({
      base: this.base,
      ruleType: type,
      form: current,
      conditions: flattenConditions(this.conditions()),
      instructions: this.prepCommentForSave(this.instructions()) ?? '',
    });

    // 5. Virtual worklist table check (not for Monitor = Indicator).
    if (virtualWorklistCheckDue(current)) {
      const vwlMessage = await firstValueFrom(
        this.api.checkVirtualWorklist(Number(payload.TargetTable?.OID) || 0, Number(payload.VirtualWorklistTarget?.OID) || 0)
      );
      if (vwlMessage) {
        await this.message(vwlMessage);
        return;
      }
    }
    // 6. AHRQ PSO forces Appear More Than Once.
    if (current.VirtualWorklist?.Name === AHRQ_PSO_ACUTE_CARE && !current.AppearMoreThanOnce) {
      await this.message(WRD_MESSAGES.ahrqPso);
      this.selectTab(1);
      return;
    }

    // 7. The server confirm loop. CF-034: the Create/Modify audit row goes out BEFORE the save call.
    this.theData = { ...this.theData, OID: this.ruleOid(), Code: current.Code, Name: current.Description };
    const action = this.logAccessOnSave(this.theData);
    let confirmed = false;
    let response: SmarTrackRulesSaveResponse;
    for (;;) {
      response = (await firstValueFrom(this.api.save(payload, confirmed))) ?? {};
      const text = response.ConfirmationMessage ?? '';
      if (response.CannotBeProcessed) {
        if (text) {
          await this.stopSave(text);
        }
        return;
      }
      if (response.NeedsConfirmation) {
        if (!text) {
          // Legacy would loop forever here; nothing to confirm, so stop (executor decision).
          this.toastService.genericToast('Changes could not be saved', 'The server asked for a confirmation without a message.', 'error');
          return;
        }
        if ((await this.confirm(text, true)) !== 'yes') {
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
    await this.afterSave(response, saveAndClose, action, current.Monitor === 'Indicator', payload);
  }

  /** E-mail presence checks at save (L3757-3799): a missing address resets Send E-mail to No and continues. */
  private async checkEmailsAtSave(form: RuleFormValue): Promise<void> {
    if (form.SendEmail !== 'No') {
      if (hasTerm(form.AssignTo)) {
        if (!(await this.employeeHasEmail(Number(form.AssignTo.OID)))) {
          await this.message(WRD_MESSAGES.noEmailChangedToNo(form.AssignTo.Name ?? ''));
          this.c.SendEmail.setValue('No');
        }
      } else {
        await this.message(WRD_MESSAGES.employeeRequiredChangedToNo);
        this.c.SendEmail.setValue('No');
      }
    }
    if (form.SendProviderEmail !== 'No') {
      if (hasTerm(form.ProviderAssignTo)) {
        if (!(await this.providerHasEmail(Number(form.ProviderAssignTo.OID)))) {
          await this.message(WRD_MESSAGES.noEmailChangedToNo(form.ProviderAssignTo.Name ?? ''));
          this.c.SendProviderEmail.setValue('No');
        }
      } else {
        await this.message(WRD_MESSAGES.providerRequiredChangedToNo);
        this.c.SendProviderEmail.setValue('No');
      }
    }
  }

  private async afterSave(
    response: SmarTrackRulesSaveResponse,
    saveAndClose: boolean,
    action: AccessLogAction,
    monitorsIndicator: boolean,
    payload: SmarTrackRulesDetail
  ): Promise<void> {
    this.afterAccessLoggedSave(action);
    const savedOid = Number(response?.OID) || this.ruleOid();
    // Same guard as User Definition: only when the Create never got an entry log to close.
    if (action === AccessLogAction.Create && savedOid > 0 && !this.AccessLogID) {
      this.postAccessLogUpdate(action, savedOid);
    }
    // The reserved code is now used by the saved rule — never cancel it.
    this.autoCode = '';
    this.ruleOid.set(savedOid);
    this.theData = { ...this.theData, OID: savedOid, LockID: this.lockId };
    this.draftDirty = false;
    this.accessFunctionMandatoryOnClose = false;
    this.theForm.markAsPristine();
    this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
    this.updateMyFooter({ description: this.c.Description.value });

    if (monitorsIndicator) {
      // T16 (Process Rule popup) is out of scope: tell the user where indicator rules are processed.
      await this.message(WRD_MESSAGES.indicatorNotProcessedNightly, MessageIcon.info);
    }
    if (saveAndClose) {
      // CF-004: the 4th argument must be null for the success toast. Access already logged (CF-034).
      this.afterSuccessfulSave(true, false, false, null);
      return;
    }
    this.afterSuccessfulSave(true, true, false, null);
    if (action === AccessLogAction.Create) {
      // A new rule held no lock: read it back with the lock so the page now owns it like any opened rule.
      this.loadRule(savedOid);
      return;
    }
    // An existing rule keeps the lock it already holds; the saved payload becomes the working rule (legacy
    // `UpdateData` mutated `mSTRule` in place and kept it).
    this.base = { ...payload, OID: savedOid, LockID: this.lockId };
    this.hasBase.set(true);
  }

  // ---------------------------------------------------------------------------------------------------------
  // T15f — Delete
  // ---------------------------------------------------------------------------------------------------------

  /**
   * Delete Rule (`btnDeleteRule_Click` L3424-3456): a confirm, then the server confirm loop, then close.
   * CF-008: a cancelled dialog resolves `null`, never `''`.
   */
  onDeleteRule(): void {
    if (!this.showDeleteRule() || this.saveInFlight()) {
      return;
    }
    this.saveInFlight.set(true);
    this.runDelete()
      .catch(() => this.toastService.genericToast('Rule could not be deleted', 'Try again, or contact support.', 'error'))
      .finally(() => {
        this.saveInFlight.set(false);
        this.cd.markForCheck();
      });
  }

  private async runDelete(): Promise<void> {
    const first = await firstValueFrom(
      openRipDialog(this.modalService, WRD_DIALOG_TITLE, WRD_MESSAGES.deleteConfirm, MessageIcon.warning, [
        { text: 'Cancel', value: 'cancel', role: 'cancel', type: MessageButtonType.secondary },
        { text: 'Delete', value: 'delete', role: 'confirm', type: MessageButtonType.primary },
      ])
    );
    if (first !== 'delete') {
      return;
    }
    const oid = this.ruleOid();
    let confirmed = false;
    for (;;) {
      const response = (await firstValueFrom(this.api.deleteRule(oid, confirmed))) ?? {};
      const text = response.ConfirmationMessage ?? '';
      if (response.CannotBeProcessed) {
        if (text) {
          await this.message(text);
        }
        return;
      }
      if (response.NeedsConfirmation) {
        if (!text || (await this.confirm(text, true)) !== 'yes') {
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
    // Audit first (CF-034), then leave: the delete is the record's last action.
    this.accessLogAdd(AccessLogAction.Delete, this.accessLog, this.functionCode, this.theData);
    this.AccessLogSaved = true;
    this.toastService.genericToast('Rule deleted', this.c.Description.value, 'success');
    this.autoCode = '';
    this.cleanupPage(this.lockId);
    this.router.navigate([this.getReturnRoute()]);
  }

  // ---------------------------------------------------------------------------------------------------------
  // Exits
  // ---------------------------------------------------------------------------------------------------------

  onCancel(): void {
    this.closePage(false);
  }

  /**
   * Cancel and the pill ✕. US318250 (`FormClose` L3606-3623): an existing Worklist rule that was opened
   * without an Access Function cannot be closed until one is entered.
   */
  private closePage(closeDirtyForm: boolean): void {
    if (
      this.accessFunctionMandatoryOnClose &&
      !this.readOnly() &&
      this.isWorklist() &&
      !hasTerm(this.c?.AccessFunction?.value) &&
      !this.authenticationService.loggingOut
    ) {
      this.submittedInvalid = true;
      this.c.AccessFunction.markAsTouched();
      this.c.AccessFunction.updateValueAndValidity();
      this.invalidTabAndFields.clear();
      this.processInvalidSave(TABS_ENUM);
      this.cd.markForCheck();
      return;
    }
    this.cancelForm(this.theForm, this.theData, this.accessLog, closeDirtyForm);
  }

  /**
   * Every exit lands here (Cancel / pill ✕ / Discard via `leavePage`, Save & close via
   * `afterSuccessfulSave`, Delete): release the rule lock and an unsaved reserved code, then let the base
   * purge the pill. `super.cleanupPage(0)` because the base would post `UnlockFunction`, a different server
   * routine from the `LockRelease` this lock needs (the User Definition precedent).
   */
  override cleanupPage(lockOID?: number): void {
    this.releaseLocks(lockOID);
    this.cancelReservedCode();
    super.cleanupPage(0);
  }

  /** Fire-and-forget, never on a subscription the destroy cancels (CF-034's race). */
  private releaseLocks(extra?: number): void {
    const ids = new Set<number>([this.lockId, Number(extra) || 0]);
    this.lockId = 0;
    ids.forEach((id) => this.releaseLockId(id));
  }

  private releaseLockId(id: number): void {
    if (id > 0) {
      this.apiCore.unlock(id).subscribe({ error: (err) => console.error(`Unable to release rule lock ${id}`, err) });
    }
  }

  /** `CodeAutoAssignCancel` (L3611-3614, L2716-2719). */
  private cancelReservedCode(): void {
    const code = this.autoCode;
    this.autoCode = '';
    if (code) {
      this.dictionaryService
        .cancelAutoAssignCode('SmarTrackRules_136', code)
        .subscribe({ error: (err) => console.error(`Unable to release reserved code ${code}`, err) });
    }
  }

  // ---------------------------------------------------------------------------------------------------------
  // Pill state
  // ---------------------------------------------------------------------------------------------------------

  protected override getDataToStore(): WorklistRuleDefinitionStorageEntity {
    return {
      functionCode: this.functionCode,
      ruleOid: this.ruleOid(),
      ruleType: this.ruleType(),
      autoCode: this.autoCode,
      lockId: this.lockId,
      lockMessage: this.lockMessage(),
      lockMessageShown: this.lockMessageShown,
      readOnly: this.readOnly(),
      baseRule: this.ruleOid() === 0 ? this.base : null,
      draft: this.editing() ? (this.ruleForm.getRawValue() as RuleFormValue) : null,
      conditions: flattenConditions(this.conditions()),
      logicMode: this.logicMode(),
      instructions: this.instructions(),
      tags: this.tags,
      moduleUi: this.moduleUi(),
      activeTabId: this.activeTabId(),
      accessLogged: this.accessLogged,
      accessFunctionMandatoryOnClose: this.accessFunctionMandatoryOnClose,
      draftDirty: this.draftDirty || !!this.theForm?.dirty,
      secureInstructions: this.secureInstructions(),
      selectedTab: this.selectedTab,
    };
  }

  /**
   * Restore. A saved rule is re-read (re-taking the lock) and the draft overlaid only when the lock is still
   * ours; an unsaved rule comes back from storage as it was.
   */
  protected override assignDataFromStorage(stored: WorklistRuleDefinitionStorageEntity): void {
    if (!stored) {
      return;
    }
    // Session storage is client-writable: only a positive integer can become a lock id we release.
    this.lockId = Number.isInteger(stored.lockId) && stored.lockId > 0 ? stored.lockId : 0;
    this.lockMessageShown = stored.lockMessageShown === true;
    this.accessLogged = stored.accessLogged === true;
    this.accessFunctionMandatoryOnClose = stored.accessFunctionMandatoryOnClose === true;
    this.autoCode = typeof stored.autoCode === 'string' ? stored.autoCode : '';
    this.secureInstructions.set(stored.secureInstructions === true);
    if (stored.activeTabId === WorklistRuleDefinitionTabId.Assignment) {
      this.activeTabId.set(WorklistRuleDefinitionTabId.Assignment);
    }
    this.selectedTab = stored.selectedTab ?? this.selectedTab;

    const type = stored.ruleType;
    if (Number(stored.ruleOid) > 0) {
      this.loadRule(Number(stored.ruleOid), stored, this.lockId > 0);
      return;
    }
    if (type === 'Worklist' || type === 'Focus' || type === 'PatientTrackingList') {
      this.base = stored.baseRule ?? null;
      this.hasBase.set(!!this.base);
      this.ruleOid.set(0);
      this.ruleType.set(type);
      this.overlayDraft(stored);
      this.theData = { OID: 0, LockID: 0, Code: this.c.Code.value, Name: this.c.Description.value };
      this.revalidate();
      this.loadRevision.update((n) => n + 1);
    }
  }

  // ---------------------------------------------------------------------------------------------------------
  // Dialog helpers (legacy MessageBox, caption "Midas")
  // ---------------------------------------------------------------------------------------------------------

  private showMessage$(text: string, icon: MessageIcon = MessageIcon.warning): Observable<void> {
    return showRipMessage(this.modalService, WRD_DIALOG_TITLE, text, icon).pipe(takeUntilDestroyed(this.destroyRef));
  }

  private message(text: string, icon: MessageIcon = MessageIcon.warning): Promise<void> {
    return firstValueFrom(showRipMessage(this.modalService, WRD_DIALOG_TITLE, text, icon), { defaultValue: undefined });
  }

  /** `ErrorMessageStopSaveDisplay`: the message plus "Any changes made to the data on this form were not saved." */
  private stopSave(text: string): Promise<void> {
    return this.message(`${text}\n${WRD_MESSAGES.stopSaveSuffix}`);
  }

  /**
   * Yes / No. `defaultNo` mirrors `MessageBoxDefaultButton.Button2`: the risky answer is not the primary
   * button. Resolves `'yes'`, or `null` for No / ✕ (CF-008).
   */
  private confirm(text: string, defaultNo: boolean): Promise<string | null> {
    return firstValueFrom(
      openRipDialog(this.modalService, WRD_DIALOG_TITLE, text, MessageIcon.warning, [
        { text: 'No', value: 'no', role: 'cancel', type: defaultNo ? MessageButtonType.primary : MessageButtonType.secondary },
        { text: 'Yes', value: 'yes', role: 'confirm', type: defaultNo ? MessageButtonType.secondary : MessageButtonType.primary },
      ]),
      { defaultValue: null }
    );
  }
}
