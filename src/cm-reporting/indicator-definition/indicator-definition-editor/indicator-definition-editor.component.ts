import { CommonModule, Location } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  inject,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
  ViewEncapsulation,
  ChangeDetectionStrategy
} from '@angular/core';
import {
  AbstractControl,
  FormsModule,
  ReactiveFormsModule,
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormGroup,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ISymplRadioGroupOption } from '@symplr-ux/alloy-components';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { EMPTY, Observable, of, timer } from 'rxjs';
import { catchError, map, switchMap, take } from 'rxjs/operators';

import {
  DictFilter,
  DictTerm,
  Dictionary,
  IndicatorDefinitionService,
  MidasFunctions,
  SmarTrackDisplayWhere,
  SmarTrackMonitorType,
  SmarTrackRules,
  SmarTrackRulesIndicatorRestrictions,
  SmarTrackRulesQualifyingConditions,
  SmarTrackRulesSaveResponse,
  SmarTrackRuleType,
  SPCGoodDirection,
} from 'projects/cm-midas-api';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { ModalResponseButton, Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictlookupSelectValueComponent } from 'src/cm-core/modal/dictlookup-select-value/dictlookup-select-value.component';
import { fromFlat, StElapsedDraft, summarizeTree } from 'src/cm-core/controls/smartrack-condition-builder/condition-adapter';
import { SmartrackConditionBuilderComponent } from 'src/cm-core/controls/smartrack-condition-builder/smartrack-condition-builder.component';
import { messageHtml } from 'src/cm-core/controls/smartrack-condition-builder/smartrack-condition-builder.messages';
import {
  SMARTRACK_CONDITION_SOURCE,
  SmarTrackConditionSource,
} from 'src/cm-core/controls/smartrack-condition-builder/smartrack-condition-source';
import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';
import { FormFooterComponent } from 'src/cm-core/layout/public_api';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import {
  INDICATOR_CREATE_TYPES,
  INDICATOR_DELETE_CONFIRM_MSG,
  INDICATOR_DELETE_RATE_CONFIRM_MSG,
  INDICATOR_REQUIRED_MSG,
  IndicatorDefinitionSidebarAction,
  IndicatorDefinitionSidebarDetails,
  IndicatorDefinitionStorageEntity,
  IndicatorGridRow,
  IndicatorHeaderValues,
  IndicatorSaveChange,
  IndicatorSettingsSidebarDetails,
  IndicatorStoredFormValue,
  indicatorTypeLabel,
  NEW_INDICATOR_SEGMENT,
} from 'src/cm-model/indicator-definition';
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
import { SmarTrackActiveModalComponent } from 'src/cm-core/modal/smartrack-active-modal/smartrack-active-modal.component';
import { SmarTrackDefinitionAccessLogService, SmarTrackDefinitionAccessSession } from 'src/cm-services/smartrack/smartrack-definition-access-log.service';
import { IndicatorDetailsModalComponent } from '../indicator-details-modal/indicator-details-modal.component';
import { IndicatorRateInfoModalComponent } from '../indicator-rate-info-modal/indicator-rate-info-modal.component';
import { takeIndicatorCopySource, takeIndicatorPreLoad } from '../indicator-definition-landing/indicator-definition-listing';
import { IndicatorDefinitionEditorTestIds } from './indicator-definition-editor.testids';

/** Registrant / Encounter target tables legacy writes as literals (`IndicatorRuleDefn.vb` `UpdateData`). */
const REGISTRANT_TABLE_OID = 103;
const ENCOUNTER_TABLE_OID = 116;

/** Legacy messages, verbatim (D-8). */
const MSG = {
  nameDuplicate: 'A term already exists with this name.\n\nProceed?',
  nameDuplicateHint: 'A term already exists with this name.',
  codeDuplicate: (holder: string) => `This code is already assigned to ${holder}.`,
  codeReserved: 'Codes of form "...:nnn..." are reserved for system rules. Use another pattern for your code.',
  titleDuplicate: 'This indicator title already exists. Duplicate indicator titles are not allowed.',
  displaySymbol: 'Display Symbol can have letters, a $ or a %.',
  operator: 'Entry must be a "+" or "-" .',
  noNumerator: 'You must make an entry in the Numerator field before data can be saved.',  per: 'Per must be a positive number.',
  decimal: 'Decimal places must be a single digit (0-9) or blank.',
  referenceDateRequired: INDICATOR_REQUIRED_MSG,
  conditionErrors: 'Correct the highlighted condition errors.',
  processNow: (type: string) =>
    `A "${type}" indicator has been defined or modified.\n\nProcess this indicator now?`,
  deleteConfirm: INDICATOR_DELETE_CONFIRM_MSG,
  deleteRateConfirm: INDICATOR_DELETE_RATE_CONFIRM_MSG,
  monitorRequired: INDICATOR_REQUIRED_MSG,
  saveBlockedTitle: 'Cannot Save Form',
  saveBlocked: 'One or more problems found',
  notSavedTitle: 'Changes could not be saved',
  notSavedRetry: 'Your changes are still on the form — try again.',
  notSavedRefused: 'The server refused the save. Your changes are still on the form — try again.',
  notSavedCannotProcess: 'Your changes are still on the form.',
};

const RESERVED_CODE = /^[A-Z0-9]*[:]\d{3}(.*)?$/;
const DISPLAY_SYMBOL = /^[A-Za-z]{0,}\${0,1}%{0,1}$/;

/** Body controls each rule type uses (legacy's per-type control visibility, `IndicatorRuleDefn.vb`). */
const TYPE_FIELDS: Record<string, readonly string[]> = {
  [SmarTrackRuleType.Count]: [
    'CopyFrom', 'MonitorType', 'TargetTable', 'Conditions', 'ReferenceDateVar', 'ReferenceProviderVar',
    'CrosstabulateVariable', 'DefaultFunction', 'DisplaySymbol', 'DisplaySymbolWhere', 'Notes', 'Active',
  ],
  [SmarTrackRuleType.Sum]: [
    'CopyFrom', 'SumVariable', 'Conditions', 'ReferenceDateVar', 'ReferenceProviderVar', 'CrosstabulateVariable',
    'DefaultFunction', 'DisplaySymbol', 'DisplaySymbolWhere', 'Notes', 'Active',
  ],
  [SmarTrackRuleType.DaysAtRisk]: [
    'CopyFrom', 'DaysAtRiskVariable', 'Conditions', 'ReferenceDateVar', 'ReferenceProviderVar',
    'CrosstabulateVariable', 'DefaultFunction', 'DisplaySymbol', 'DisplaySymbolWhere', 'Notes', 'Active',
  ],
  [SmarTrackRuleType.Rate]: [
    'CopyFrom', 'Numerator', 'Denominator', 'TargetValue', 'Factor', 'DecimalPlc', 'DefaultFunction',
    'DisplaySymbol', 'DisplaySymbolWhere', 'Notes',
  ],
};

/** Copy From's `SmarTrackDefnFilter` parameter per rule type (legacy `dicCopyFrom.FilterParameter`). */
const COPY_FROM_PARAM: Record<string, string> = {
  [SmarTrackRuleType.Count]: '1',
  [SmarTrackRuleType.Rate]: '2',
  [SmarTrackRuleType.Sum]: '3',
  [SmarTrackRuleType.DaysAtRisk]: '7',
};

const MONITOR_HELP: Record<string, string> = {
  [SmarTrackMonitorType.MonitorRegistrants]: 'Evaluates once per patient — de-duplicates automatically.',
  [SmarTrackMonitorType.MonitorEncounters]: 'Evaluates once per visit — de-duplicates automatically.',
  [SmarTrackMonitorType.MonitorModule]: 'Evaluates each event or form entry in the selected module.',
  [SmarTrackMonitorType.MonitorMultiple]: 'Evaluates each value in a multi-select field within the selected module.',
};

const SETTINGS_CONTROLS = [
  'DefaultFunction', 'ReferenceDateVar', 'ReferenceProviderVar', 'CrosstabulateVariable', 'DisplaySymbol',
  'DisplaySymbolWhere', 'Notes',
];

/** Header fields whose touched state rides the pill, so their inline errors survive a pill switch. */
const HEADER_CONTROLS = ['Name', 'Code', 'Title'];

const SHORT_REQUIRED_BODY = ['SumVariable', 'DaysAtRiskVariable'];

const BODY_CONTROLS = [
  'CopyFrom', 'MonitorType', 'TargetTable', 'SumVariable', 'DaysAtRiskVariable', 'Numerator', 'Denominator',
  'TargetValue', 'Factor', 'DecimalPlc', 'Conditions', 'ReferenceDateVar', 'ReferenceProviderVar',
  'CrosstabulateVariable', 'DefaultFunction', 'DisplaySymbol', 'DisplaySymbolWhere', 'Notes', 'Active',
];

/** `customPattern` is the error key `Utilities.validationError` renders verbatim. */
const patternValidator =
  (pattern: RegExp, message: string): ValidatorFn =>
  (control: AbstractControl): ValidationErrors | null => {
    const value = `${control.value ?? ''}`;
    return value === '' || pattern.test(value) ? null : { customPattern: message };
  };

/** A dictionary term is "entered" only with a real OID — cm-dictionary normalises blank to `{OID: 0}`. */
const termRequired: ValidatorFn = (control: AbstractControl): ValidationErrors | null =>
  (control.value?.OID ?? 0) > 0 ? null : { required: true };

const hasTerm = (term: DictTerm | null | undefined): boolean => (term?.OID ?? 0) > 0;

const toTerm = (term: DictTerm | null | undefined): DictTerm | null =>
  hasTerm(term) ? { OID: term.OID, Name: term.Name ?? '', Code: term.Code ?? '' } : null;

/**
 * SmarTrack → Indicator Definition (`STDF`) — the **create** editor for Count / Sum / Rate / Days At Risk
 * indicators. Legacy: `SmarTrackReporting/IndicatorRuleDefn.vb`. Manual Entry is not edited here: it is a
 * modal over the landing pill (`ManualIndicatorModalComponent`).
 *
 * ### Shape
 * One reactive form: a `Header` group (Name / Code / Title — legacy's top strip) and a `Body` group holding
 * every per-type control. {@link applyType} enables exactly the controls the rule type uses, so validators
 * follow visibility (a disabled control is never invalid, and `getRawValue()` still reads a disabled one —
 * which is how the server-derived DAR Reference Date reaches the payload, CF-018).
 *
 * ### Confirm step (D-2)
 * The body stays disabled until the header is confirmed. Confirm runs the legacy leave-checks (BL-2), then
 * enables the body. After Confirm the header fields stay editable in place and the same checks re-run on
 * blur. Save auto-confirms an unconfirmed header.
 *
 * ### Code lifecycle (BL-1)
 * A fresh open allocates a code (`CodeAutoAssign`). It is cancelled when the user replaces it, and on every
 * abandon exit through {@link releaseAutoCode}, which {@link cleanupPage} reaches from Cancel, the pill X,
 * the guard's discard and Save & close. A pill left open in the background keeps its code, exactly as a
 * legacy MDI child left open would.
 *
 * ### Lock
 * A new record has no lock (`LockID` 0) — legacy's Add path takes none either. `FeatureLevel.System` pins the
 * pre-navigation `lockCheckID` to `1`, so that check is not used. A saved indicator (15.10b) takes the lock in
 * its Get ({@link loadExisting}); `theData.LockID` is released by every exit through {@link cleanupPage}, and a
 * pill restore re-uses it. Contention is announced and can open read-only (no `IDView`: payload path).
 */
@Component({
  selector: 'cm-indicator-definition-editor',
  standalone: true,
  // None, as the sibling SmarTrack screens use; the scss is scoped by the `.indicator-definition-editor` root class
  encapsulation: ViewEncapsulation.None,
  templateUrl: './indicator-definition-editor.component.html',
  styleUrls: ['./indicator-definition-editor.component.scss'],
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    AlloyFormsModule,
    NgxSpinnerModule,
    CmCoreModule,
    FormFooterComponent,
    SelectFirstInvalidDirective,
    SmartrackConditionBuilderComponent,
  ],
  providers: [
    {
      // CF-002: the builder's server calls go through this screen's STDF-gated controller.
      provide: SMARTRACK_CONDITION_SOURCE,
      useFactory: (service: IndicatorDefinitionService): SmarTrackConditionSource => ({
        conditionNew: (variableOID: number) => service.indicatorDefnConditionNew(variableOID),
        validateValue: (variableOID: number, value: string) => service.indicatorDefnValidate(variableOID, value),
      }),
      deps: [IndicatorDefinitionService],
    },
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class IndicatorDefinitionEditorComponent
  extends ModuleComponent<SmarTrackRules, IndicatorDefinitionStorageEntity>
  implements OnInit, OnDestroy
{
  readonly RuleType = SmarTrackRuleType;
  readonly MonitorType = SmarTrackMonitorType;
  readonly helpKey = 'SmarTrackReporting_IndicatorRuleDefn';
  /** Test IDs for e2e testing */
  public readonly testIds = IndicatorDefinitionEditorTestIds;

  readonly monitorOptions: ISymplRadioGroupOption[] = [
    { key: SmarTrackMonitorType.MonitorRegistrants, text: 'Registrant' },
    { key: SmarTrackMonitorType.MonitorEncounters, text: 'Encounter' },
    { key: SmarTrackMonitorType.MonitorModule, text: 'Module' },
    { key: SmarTrackMonitorType.MonitorMultiple, text: 'Multiples' },
  ];
  readonly displayWhereOptions: ISymplRadioGroupOption[] = [
    { key: SmarTrackDisplayWhere.After, text: 'After' },
    { key: SmarTrackDisplayWhere.Before, text: 'Before' },
  ];

  protected readonly ruleType = signal<SmarTrackRuleType>(SmarTrackRuleType.Count);
  protected readonly headerConfirmed = signal(false);
  protected readonly committedHeader = signal<IndicatorHeaderValues>({ Name: '', Code: '', Title: '' });
  protected readonly savedName = signal('');
  protected readonly saveInFlight = signal(false);
  protected readonly monitor = signal<SmarTrackMonitorType | null>(null);
  protected readonly displayWhere = signal<SmarTrackDisplayWhere>(SmarTrackDisplayWhere.After);
  protected readonly defaultFunctionFilter = signal<DictFilter>(DictFilter.SmarTrackDefnAnyFunctions);
  protected readonly conditions = signal<SmarTrackRulesQualifyingConditions[]>([]);
  protected readonly conditionDrafts = signal<Array<StElapsedDraft | null>>([]);
  /** Copy From is one-shot: legacy locks the lookup once a source has been copied (`:4567-4572`). */
  protected readonly copied = signal(false);
  protected readonly restrictions = signal<SmarTrackRulesIndicatorRestrictions[]>([]);
  /** Bumped whenever a header check settles, so the template re-reads plain-field state. */
  protected readonly headerRevision = signal(0);
  protected readonly settingsOpen = signal(false);
  protected readonly summaryOpen = signal(false);

  protected readonly typeLabel = computed(() => indicatorTypeLabel(this.ruleType()));
  protected readonly pageTitle = computed(
    () =>
      this.savedName() || `${this.copied() ? 'Duplicate' : 'New'} ${this.typeLabel()} Indicator`
  );
  protected readonly fields = computed(() => new Set(TYPE_FIELDS[this.ruleType()] ?? []));
  protected readonly copyFromParam = computed(() => COPY_FROM_PARAM[this.ruleType()] ?? '');
  protected readonly isModuleMonitor = computed(
    () =>
      this.monitor() === SmarTrackMonitorType.MonitorModule || this.monitor() === SmarTrackMonitorType.MonitorMultiple
  );
  protected readonly moduleLabel = computed(() =>
    this.monitor() === SmarTrackMonitorType.MonitorMultiple ? 'Multiple' : 'Module'
  );
  protected readonly moduleFilter = computed<DictFilter>(() =>
    this.monitor() === SmarTrackMonitorType.MonitorMultiple
      ? DictFilter.SmarTrackDefnMultiples
      : DictFilter.SmarTrackDefnEpisodes
  );
  protected readonly monitorHelp = computed(() => MONITOR_HELP[this.monitor() ?? ''] ?? '');
  protected readonly ruleSummary = computed(() => summarizeTree(fromFlat(this.conditions())));
  protected readonly settingsHasDisplay = computed(
    () => this.shows('DisplaySymbol') && this.ruleType() !== SmarTrackRuleType.ManualIndicator
  );

  /** Focus trigger for `[(appSelectFirstInvalid)]`. */
  protected focusInvalidField = false;
  /** Header required errors show once Confirm (or Save) has been attempted. */
  protected headerSubmitted = false;
  protected conditionsValid = true;
  private readonly conditionBuilder = viewChild(SmartrackConditionBuilderComponent);
  private settingsRevealTick = 0;
  private refDateDaysOid = 0;
  private sidebarShown = false;
  private detailsOpen = false;

  private oid = 0;

  /** DictTerm array containing only the current indicator — used to exclude it from numerator/denominator lookups. */
  protected get selfIgnoreList(): { OID: number; Name: string; Code: string }[] {
    if (!this.oid) return [];
    return [{ OID: this.oid, Name: this.header('Name')?.value || '', Code: '' }];
  }
  protected isNewRecord = true;
  private nonce = 0;
  private pendingAutoCode = '';
  private baseRecord: SmarTrackRules = {};
  /** Last header values a check accepted (legacy `msDescText` & co.) — a revert target and a re-check guard. */
  private lastName = '';
  /** The name an inline "already exists" note was raised for on blur; the note drops as soon as the name changes. */
  private duplicateName = '';
  private lastCode = '';
  private lastTitle = '';
  private codeServerError = '';
  private titleServerError = '';
  /** Suppresses the user-change side effects while the form is patched programmatically. */
  private patching = false;
  private readonly indicatorAccessLog = inject(SmarTrackDefinitionAccessLogService);
  private accessSession: SmarTrackDefinitionAccessSession | null = null;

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
    private readonly indicatorService: IndicatorDefinitionService,
    private readonly dictionaryService: DictionaryService,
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
      CMFunctionsTree.IndicatorDefinition,
      helpService,
      toastService
    );
    this.formName = 'Indicator Definition';
  }

  // ---------------------------------------------------------------------------
  // Form construction
  // ---------------------------------------------------------------------------

  /**
   * Called twice: the base constructor runs it before this class's fields exist (`fb` is set, but the
   * validators below close over `this`), so the first call returns an empty group.
   */
  protected override getReactiveForm(): UntypedFormGroup {
    if (!this.ruleType) {
      return this.fb.group({});
    }
    const cv = this.customValidators;
    return this.fb.group({
      Header: this.fb.group({
        Name: [
          '',
          [
            Validators.required,
            Validators.maxLength(65),
            cv.noInvalidCacheCharacters(),
            (control) =>
              this.duplicateName && `${control.value ?? ''}`.trim() === this.duplicateName
                ? { customPattern: MSG.nameDuplicateHint }
                : null,
          ],
        ],
        Code: [
          '',
          [
            Validators.required,
            Validators.maxLength(15),
            cv.noInvalidCacheCharacters(),
            patternValidator(/^(?![A-Z0-9]*[:]\d{3}).*$/, MSG.codeReserved),
            () => (this.codeServerError ? { customPattern: this.codeServerError } : null),
          ],
        ],
        Title: [
          '',
          [
            Validators.maxLength(60),
            cv.noInvalidCacheCharacters(),
            () => (this.titleServerError ? { customPattern: this.titleServerError } : null),
          ],
        ],
      }),
      Body: this.fb.group({
        CopyFrom: [null],
        MonitorType: [null, [Validators.required]],
        TargetTable: [null, [termRequired]],
        SumVariable: [null, [termRequired]],
        DaysAtRiskVariable: [null, [termRequired]],
        Numerator: this.fb.array([], [this.numeratorValidator()]),
        Denominator: this.fb.array([]),
        TargetValue: ['', [Validators.maxLength(10), cv.noInvalidCacheCharacters()]],
        Factor: ['100', [Validators.required, Validators.maxLength(5), this.positiveNumber()]],
        DecimalPlc: ['0', [Validators.maxLength(1), patternValidator(/^[0-9]?$/, MSG.decimal)]],
        Conditions: [[], [this.conditionsValidator()]],
        ReferenceDateVar: [null, [termRequired]],
        ReferenceProviderVar: [null],
        CrosstabulateVariable: [null],
        DefaultFunction: [null],
        DisplaySymbol: ['', [Validators.maxLength(5), patternValidator(DISPLAY_SYMBOL, MSG.displaySymbol)]],
        DisplaySymbolWhere: [SmarTrackDisplayWhere.After],
        Notes: ['', [cv.noInvalidCacheCharacters()]],
        Active: [true],
      }),
    });
  }

  /** Every control maps to the `-1` sentinel: this form has no tabs (see {@link tabsEnum}). */
  protected override getTabReferences(): { ByField; ByTab? } {
    const byField: Record<string, number> = {};
    if (!this.theForm) {
      return { ByField: byField };
    }
    for (const group of ['Header', 'Body']) {
      for (const name of Object.keys((this.theForm.get(group) as UntypedFormGroup)?.controls ?? {})) {
        byField[name] = -1;
      }
    }
    return { ByField: byField };
  }

  private get tabsEnum(): { [key: number]: string } {
    return { [-1]: 'Header' };
  }

  /** Nothing to normalise: {@link buildPayload} composes the record explicitly. */
  protected cleanUpForm(): void {
    // Intentionally empty.
  }

  protected get headerForm(): UntypedFormGroup {
    return this.theForm?.get('Header') as UntypedFormGroup;
  }

  protected get bodyForm(): UntypedFormGroup {
    return this.theForm?.get('Body') as UntypedFormGroup;
  }

  protected get numeratorRows(): UntypedFormArray {
    return this.bodyForm?.get('Numerator') as UntypedFormArray;
  }

  protected get denominatorRows(): UntypedFormArray {
    return this.bodyForm?.get('Denominator') as UntypedFormArray;
  }

  protected body(name: string): AbstractControl {
    return this.bodyForm?.get(name);
  }

  protected header(name: string): AbstractControl {
    return this.headerForm?.get(name);
  }

  protected shows(name: string): boolean {
    return this.fields().has(name);
  }

  private positiveNumber(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const value = `${control.value ?? ''}`.trim();
      if (value === '') {
        return null;
      }
      return /^\d*\.?\d+$/.test(value) && Number(value) > 0 ? null : { customPattern: MSG.per };
    };
  }


  /** Rate numerator must have at least one valid indicator. */
  private numeratorValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const array = control as UntypedFormArray;
      const hasValidTerm = array.controls.some((row) => hasTerm(row.get('term')?.value));
      return hasValidTerm ? null : { customPattern: MSG.noNumerator };
    };
  }

  /** Conditions are optional (PO, bug 1783009 — supersedes D-19); only the builder's own row validity can block Save. */
  private conditionsValidator(): ValidatorFn {
    return (): ValidationErrors | null =>
      this.conditionsValid === false ? { customPattern: MSG.conditionErrors } : null;
  }

  private newGridRow(op: string = '+', term: DictTerm | null = null): UntypedFormGroup {
    return this.fb.group({
      op: [op || '+', [patternValidator(/^[+-]$/, MSG.operator)]],
      term: [term, [termRequired]],
    });
  }

  // ---------------------------------------------------------------------------
  // Lifecycle
  // ---------------------------------------------------------------------------

  ngOnInit(): void {
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    this.functionCode = (this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions) ?? MidasFunctions.STDF;

    const segment = this.route.snapshot.paramMap.get('OID') ?? '';
    const newMatch = NEW_INDICATOR_SEGMENT.exec(segment);
    const requestedType = newMatch
      ? INDICATOR_CREATE_TYPES.find((t) => `${t.key}`.toLowerCase() === newMatch[1].toLowerCase())?.key
      : undefined;
    this.nonce = newMatch ? Number(newMatch[2]) || 0 : 0;
    this.oid = newMatch ? 0 : Number(segment) || 0;
    this.isNewRecord = this.oid === 0;
    if (requestedType) {
      this.ruleType.set(requestedType);
    }

    // CF-030: a system-level screen must drop any patient a previous pill left in the service.
    this.patientService.clearPatient();

    this.theData = { OID: this.oid };
    this.theForm = this.getReactiveForm();
    this.bodyForm.disable({ emitEvent: false });
    if (requestedType === SmarTrackRuleType.ManualIndicator) {
      // Manual Entry is a modal over the landing pill, not an editor pill.
      void this.router.navigate([`${this.moduleFunction.DefaultRoute}${this.functionCode}`]);
      return;
    }
    this.subSink.sink = this.sidebarCommentService.smartrackDefinitionAction$.subscribe((action) =>
      this.onSidebarAction(action)
    );
    this.subSink.sink = this.theForm.valueChanges.subscribe(() => this.refreshSidebar());

    const restored = this.initializePageTracking();
    this.accessSession = restored
      ? this.indicatorAccessLog.restore(this.footerItemIndex, this.functionCode, this.AccessLogID)
      : (this.indicatorAccessLog.takeHandOff(this.functionCode) ?? this.indicatorAccessLog.open(this.functionCode));
    this.indicatorAccessLog.attach(this.footerItemIndex, this.accessSession);
    if (restored) {
      if (this.isInquiryMode) {
        // An Open-as-Read-Only pill comes back read-only, and holds no lock.
        this.theForm.disable({ emitEvent: false });
      }
      if (this.settingsOpen() || this.summaryOpen()) {
        this.showSidebar();
      }
      // The pill was switched away from before the code allocation came back: ask again (only if name already entered).
      if (
        this.isNewRecord &&
        `${this.header('Name')?.value ?? ''}`.trim() &&
        !`${this.header('Code')?.value ?? ''}`.trim() &&
        !this.pendingAutoCode
      ) {
        this.allocateAutoCode();
      }
      return;
    }

    if (!requestedType) {
      if (this.oid > 0) {
        // 15.10b: consume the pre-navigation lock the landing took (§6.2), if present. This
        // avoids a second SmarTrackDefnGet that would take a duplicate lock on the same record.
        const preLoad = takeIndicatorPreLoad(this.oid);
        if (preLoad) {
          if (preLoad.readOnly) {
            // Another session held the lock; user chose "Open as Read-Only" from the listing.
            this.loadExisting(true);
          } else if (preLoad.rule) {
            // We already hold the pre-taken lock — apply the record directly.
            this.applyExisting(preLoad.rule, false);
          } else {
            this.loadExisting(false);
          }
          return;
        }
        // No stash (direct URL, deep link, browser back) — Get takes the record lock.
        this.loadExisting(false);
        return;
      }
      // Without a type or an OID there is nothing to show; say so rather than render an empty record.
      this.toastService.genericToast('Indicator Definition', 'Choose an indicator type from Create.', 'warning');
      this.handBackAccess();
      this.cleanupPage(0);
      this.router.navigate([`${this.moduleFunction.DefaultRoute}${this.functionCode}`]);
      return;
    }

    // 15.10b: the listing's row Copy opens a new pill with the copy source handed over by nonce (BL-4).
    // Code is auto-assigned only after the indicator name is entered (via checkName → allocateAutoCode).
    const copy = takeIndicatorCopySource(this.nonce);
    if (copy?.source) {
      this.applyCopy(copy.source, copy.from);
    }
    // An untouched new indicator is not dirty, so Cancel / the pill X leave without the Unsaved Changes prompt.
    this.resetPristine();
  }

  /**
   * The cm-text controls report their programmatic writes (initial blank, auto code) as user edits, and do so
   * after the view renders — so the reset is deferred a tick. It only applies while nothing has been typed.
   */
  private resetPristine(): void {
    this.subSink.sink = timer(0).subscribe(() => {
      const typed = ['Name', 'Title'].some((name) => `${this.header(name)?.value ?? ''}`.trim() !== '');
      if (typed || this.headerConfirmed() || !this.theForm) {
        return;
      }
      this.theForm.markAsPristine();
      this.theForm.markAsUntouched();
      this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
    });
  }

  // ---------------------------------------------------------------------------
  // Edit-open with record lock (15.10b)
  // ---------------------------------------------------------------------------

  /**
   * Loads a saved indicator. `SmarTrackDefnGet` takes the record lock (`^MIDIC(136,OID)` — the lock legacy's
   * `DisplayDefinition` takes, `IndicatorRuleDefn.vb:3157-3161`), so contention from another session, another
   * app or the legacy client comes back as `LockID` 0 with a `LockMessage`. That is **announced** (CF-024
   * mechanism 3): "Record is Locked" with the server's message verbatim, Cancel / Open as Read-Only.
   *
   * `STDF` has no `IDView`, so read-only cannot be a relaunch under an inquiry code; it is the payload path
   * (engg-task D-8): Open as Read-Only re-fetches through `SmarTrackDefnGetReadOnly` (no lock) and renders the
   * form disabled under a `… - Read-Only` pill. Cancel leaves through `leavePage`, which releases nothing
   * because nothing was taken.
   */
  private loadExisting(readOnly: boolean): void {
    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.subSink.sink = this.indicatorService.indicatorDefnGet(this.oid, readOnly).subscribe({
      next: (rule) => {
        this.spinner?.hide();
        if (!rule || !TYPE_FIELDS[rule.TypeOfRule] || rule.TypeOfRule === SmarTrackRuleType.ManualIndicator) {
          // Manual Entry is edited in the landing's modal; any other type is not an Indicator Definition record.
          this.releaseLoadedLock(rule, readOnly);
          this.toastService.genericToast('Indicator Definition', 'The indicator could not be opened here.', 'warning');
          this.handBackAccess();
          this.cleanupPage(0);
          void this.router.navigate([`${this.moduleFunction.DefaultRoute}${this.functionCode}`]);
          return;
        }
        if (!readOnly && !((rule.LockID ?? 0) > 0) && `${rule.LockMessage ?? ''}`.trim()) {
          this.theData = { ...this.theData, OID: this.oid, LockID: 0 };
          this.showRecordLockedOnLoadMessage({ ...rule, OID: this.oid, LockID: 0 }, () => this.loadExisting(true));
          return;
        }
        this.applyExisting(rule, readOnly);
      },
      error: () => {
        this.spinner?.hide();
        this.toastService.genericToast('Indicator Definition', 'The indicator could not be opened.', 'error');
        this.handBackAccess();
        this.cleanupPage(0);
        void this.router.navigate([`${this.moduleFunction.DefaultRoute}${this.functionCode}`]);
      },
    });
  }

  private releaseLoadedLock(rule: SmarTrackRules | null | undefined, readOnly: boolean): void {
    const lockId = readOnly ? 0 : (rule?.LockID ?? 0);
    if (lockId > 0) {
      this.lockingService.removeLock(lockId);
    }
  }

  /** Renders a loaded record: header confirmed and accepted as saved, body patched, lock kept on `theData`. */
  private applyExisting(rule: SmarTrackRules, readOnly: boolean): void {
    this.isNewRecord = false;
    this.theData = {
      ...this.theData,
      OID: this.oid,
      LockID: readOnly ? 0 : (rule.LockID ?? 0),
      LockMessage: rule.LockMessage ?? '',
    };
    const name = `${rule.Name ?? ''}`;
    const code = `${rule.Code ?? ''}`;
    const title = `${rule.IndicatorIdentifier ?? ''}`;
    this.patching = true;
    try {
      this.headerForm.patchValue({ Name: name, Code: code, Title: title }, { emitEvent: false });
    } finally {
      this.patching = false;
    }
    // The saved header is accepted as-is; the leave-checks re-run (with this OID) only when it changes.
    this.lastName = name;
    this.lastCode = code;
    this.lastTitle = title;
    this.savedName.set(name);
    this.headerConfirmed.set(true);
    this.headerSubmitted = true;
    this.commitHeader();
    this.applyRecord(rule, false);
    if (readOnly) {
      this.isInquiryMode = true;
      this.theForm.disable({ emitEvent: false });
      this.updateMyFooter({ name: `${this.formName} - Read-Only`, description: this.pageTitle() });
    } else {
      this.updateMyFooter({ description: this.pageTitle() });
    }
    this.theForm.markAsPristine();
    this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
    this.refreshSidebar();
    this.cd?.detectChanges();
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
        this.invalidTabAndFields = stored.invalidTabAndFields ?? this.invalidTabAndFields;
        this.assignDataFromStorage(stored);
        restored = true;
      }
    }

    this.updateMyFooter({ componentKey, description: this.pageTitle() });

    // CF-005: the pill "X" runs the same path as Cancel.
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.theForm, this.theData, this.accessLog, event.closeDirtyForm);
      }
    });
    return restored;
  }

  /**
   * A logout tears the page down without {@link cleanupPage}; nothing will come back for the allocated
   * code, so it is cancelled here. A pill merely left in the background keeps it.
   */
  override ngOnDestroy(): void {
    if (!this.pageCleanup && !this.authenticationService.isUserLoggedIn()) {
      this.releaseAutoCode();
    }
    this.hideSidebar();
    this.indicatorAccessLog.detach(this.footerItemIndex);
    super.ngOnDestroy();
  }

  /**
   * Every exit path (Cancel, pill X, guard discard, Save & close, post-delete close) reaches this. Callers pass
   * `theData.LockID` (`leavePage`, `afterSuccessfulSave`, {@link afterDelete}), so a saved indicator's record lock
   * is released by `super.cleanupPage`.
   */
  override cleanupPage(lockOID?: number): void {
    this.releaseAutoCode();
    this.indicatorAccessLog.close(this.accessSession, false);
    this.accessSession = null;
    // AB#1778958: the session row is closed above - the base class must not post a second exit on AccessLogID
    this.accessLogEntryClosed = true;
    super.cleanupPage(lockOID ?? 0);
  }

  private handBackAccess(): void {
    this.indicatorAccessLog.handOff(this.functionCode, this.accessSession);
    this.accessSession = null;
  }

  protected override getTheDataToStore(): IndicatorDefinitionStorageEntity | string {
    const result = super.getTheDataToStore();
    if (typeof result !== 'string') {
      result.accessLogID = this.accessSession?.id ?? 0;
    }
    return result;
  }

  // ---------------------------------------------------------------------------
  // Code auto-assign (BL-1)
  // ---------------------------------------------------------------------------

  private allocateAutoCode(): void {
    if (this.oid > 0) {
      return;
    }
    this.subSink.sink = this.dictionaryService
      .getAutoAssignCode(Dictionary.SmarTrackRules136)
      .pipe(catchError(() => of('')))
      .subscribe((code) => {
        const value = `${code ?? ''}`.trim();
        if (!value) {
          return;
        }
        this.pendingAutoCode = value;
        this.header('Code')?.setValue(value);
        this.lastCode = '';
        this.cd?.detectChanges();
        this.resetPristine();
      });
  }

  /**
   * Idempotent, fire-and-forget: not routed through `subSink`, because this runs while the page is being
   * torn down and `subSink.unsubscribe()` would cancel the request, leaking the code.
   */
  private releaseAutoCode(): void {
    const code = this.pendingAutoCode;
    this.pendingAutoCode = '';
    if (code) {
      this.dictionaryService
        .cancelAutoAssignCode(Dictionary.SmarTrackRules136, code)
        .subscribe({ error: () => undefined }); // best effort: the code is reclaimed server-side
    }
  }

  // ---------------------------------------------------------------------------
  // Header checks (BL-2) and Confirm (D-2)
  // ---------------------------------------------------------------------------

  protected onNameBlur(): void {
    this.subSink.sink = this.checkName(false).subscribe(() => this.afterHeaderCheck());
  }

  protected onCodeBlur(): void {
    this.subSink.sink = this.checkCode().subscribe(() => this.afterHeaderCheck());
  }

  protected onTitleBlur(): void {
    this.subSink.sink = this.checkTitle().subscribe(() => this.afterHeaderCheck());
  }

  protected onConfirmHeader(): void {
    this.subSink.sink = this.confirmHeader().subscribe();
  }

  /** Runs the outstanding header checks; enables the body when the header is valid. */
  private confirmHeader(): Observable<boolean> {
    this.headerSubmitted = true;
    this.headerForm.markAllAsTouched();
    return this.checkName().pipe(
      switchMap((nameOk) => (nameOk ? this.checkCode() : of(false))),
      switchMap((codeOk) => (codeOk ? this.checkTitle() : of(false))),
      map((checksOk) => {
        this.headerForm.updateValueAndValidity();
        // A declined check (No on the duplicate-name prompt) stops here even if the reverted header is valid.
        const ok = checksOk && this.headerForm.valid;
        if (ok && !this.headerConfirmed()) {
          this.headerConfirmed.set(true);
          this.applyType();
        }
        if (ok) {
          this.commitHeader();
        }
        this.afterHeaderCheck();
        return ok;
      })
    );
  }

  private afterHeaderCheck(): void {
    this.headerRevision.update((v) => v + 1);
    this.refreshSidebar();
    this.cd?.detectChanges();
  }

  /**
   * Name: soft duplicate — Yes/No, No clears the name (legacy `dicDesc_Validating`). The popup is only raised when
   * `prompt` is true (Confirm / Save); on blur a duplicate is just flagged inline.
   */
  private checkName(prompt = true): Observable<boolean> {
    const control = this.header('Name');
    const name = `${control?.value ?? ''}`.trim();
    if (name !== `${control?.value ?? ''}`) {
      control.setValue(name);
    }
    // Drop the previous duplicate flag first so it can't mask the other validators or block the Confirm prompt.
    this.duplicateName = '';
    control.updateValueAndValidity();
    if (!name || control.invalid) {
      return of(false);
    }
    if (name === this.lastName) {
      return of(true);
    }
    return this.indicatorService.indicatorDefnNameCheck(name, this.oid).pipe(
      catchError(() => of('')),
      switchMap((duplicate) => {
        if (!`${duplicate ?? ''}`) {
          return of(true);
        }
        if (!prompt) {
          // blur: show it as a regular field error; the popup waits for Confirm
          this.duplicateName = name;
          control.updateValueAndValidity();
          control.markAsTouched();
          return of(null);
        }
        return this.askYesNo(MSG.nameDuplicate);
      }),
      map((accepted) => {
        if (accepted === null) {
          return false;
        }
        if (accepted) {
          this.lastName = name;
          if (!`${this.header('Code')?.value ?? ''}`.trim() && !this.pendingAutoCode) {
            this.allocateAutoCode();
          }
        } else {
          // No clears the name (header or Details popup) so the duplicate can't go through.
          this.lastName = '';
          control.setValue('');
        }
        return accepted && !!this.lastName;
      })
    );
  }

  /** Code: reserved pattern + duplicate are hard blocks; replacing the auto code cancels it. */
  private checkCode(): Observable<boolean> {
    const control = this.header('Code');
    const code = `${control?.value ?? ''}`.trim();
    if (code !== `${control?.value ?? ''}`) {
      control.setValue(code);
    }
    if (this.pendingAutoCode && code !== this.pendingAutoCode) {
      this.releaseAutoCode();
    }
    if (code === this.lastCode) {
      return of(control.valid);
    }
    this.codeServerError = '';
    control.updateValueAndValidity();
    if (!code || control.invalid || RESERVED_CODE.test(code)) {
      this.lastCode = code;
      return of(false);
    }
    return this.indicatorService.indicatorDefnCodeCheck(code, this.oid).pipe(
      catchError(() => of('')),
      map((holder) => {
        this.codeServerError = `${holder ?? ''}` ? MSG.codeDuplicate(`${holder}`) : '';
        this.lastCode = code;
        control.updateValueAndValidity();
        control.markAsTouched();
        return control.valid;
      })
    );
  }

  /** Title: duplicate is a hard block. Blank is allowed. */
  private checkTitle(): Observable<boolean> {
    const control = this.header('Title');
    const title = `${control?.value ?? ''}`.trim();
    if (title !== `${control?.value ?? ''}`) {
      control.setValue(title);
    }
    if (title === this.lastTitle) {
      return of(control.valid);
    }
    this.titleServerError = '';
    control.updateValueAndValidity();
    if (!title || control.invalid) {
      this.lastTitle = title;
      return of(control.valid);
    }
    return this.indicatorService.indicatorDefnTitleCheck(title, this.oid).pipe(
      catchError(() => of(false)),
      map((duplicate) => {
        this.titleServerError = duplicate === true ? MSG.titleDuplicate : '';
        this.lastTitle = title;
        control.updateValueAndValidity();
        control.markAsTouched();
        return control.valid;
      })
    );
  }

  protected headerError(name: string, label: string): string {
    this.headerRevision();
    const control = this.header(name);
    if (!control || control.valid) {
      return '';
    }
    // Confirm is the header's own submit (and Save auto-confirms), so it counts as a Save attempt here.
    if (!this.showsError(control, this.headerSubmitted || this.submittedInvalid)) {
      return '';
    }
    return control.hasError('required') ? INDICATOR_REQUIRED_MSG : `${Utilities.validationError(control, label, true) || ''}`;
  }

  /**
   * A lone `required` error waits for a Save attempt — it never shows while the user is still entering
   * or editing the field (a plain focus-then-blur touches it). Any other error (format, duplicate, …)
   * still shows as soon as the control is touched.
   */
  private showsError(control: AbstractControl, submitted: boolean): boolean {
    const requiredOnly = control.hasError('required') && Object.keys(control.errors ?? {}).length === 1;
    return requiredOnly ? submitted : control.touched || submitted;
  }

  /** BL-3: Indicator Restrictions is available once Name is valid. */
  protected get canEditRestrictions(): boolean {
    const name = `${this.header('Name')?.value ?? ''}`.trim();
    return !!name && !!this.header('Name')?.valid && name === this.lastName;
  }

  // ---------------------------------------------------------------------------
  // Per-type behaviour
  // ---------------------------------------------------------------------------

  /** Enables exactly the controls this type (and Monitor choice) uses; everything else is disabled. */
  private applyType(): void {
    if (!this.headerConfirmed()) {
      this.bodyForm.disable({ emitEvent: false });
      return;
    }
    const fields = this.fields();
    for (const name of BODY_CONTROLS) {
      const control = this.body(name);
      let enabled = fields.has(name);
      if (name === 'TargetTable') {
        enabled = enabled && this.isModuleMonitor();
      }
      if (name === 'ReferenceDateVar' && this.ruleType() === SmarTrackRuleType.DaysAtRisk) {
        // DAR's Reference Date is server-derived and read-only (CF-018: still read via getRawValue).
        enabled = false;
      }
      if (enabled) {
        control.enable({ emitEvent: false });
      } else {
        control.disable({ emitEvent: false });
      }
    }
    this.conditionsControlSync();
  }

  protected onMonitorChange(value: SmarTrackMonitorType | null): void {
    if (!value || value === this.monitor()) {
      return;
    }
    this.monitor.set(value);
    this.body('MonitorType').setValue(value);
    this.body('MonitorType').markAsDirty();
    // Changing the monitor clears Module (legacy `cboMonitor_SelectedIndexChanged`).
    this.body('TargetTable').setValue(null);
    this.applyType();
  }

  protected onDisplayWhereChange(event: Event): void {
    this.setDisplayWhere((event as CustomEvent<string>)?.detail as SmarTrackDisplayWhere);
  }

  private setDisplayWhere(next: SmarTrackDisplayWhere): void {
    const value = next || SmarTrackDisplayWhere.After;
    if (value === this.body('DisplaySymbolWhere').value) {
      return;
    }
    this.displayWhere.set(value);
    this.body('DisplaySymbolWhere').setValue(value);
    this.body('DisplaySymbolWhere').markAsDirty();
    this.refreshSidebar();
  }

  /** Module change: Default/EH/WC filter, no clearing (legacy `dicModule_Changed`). */
  protected onModuleChange(term: DictTerm): void {
    if (this.patching) {
      return;
    }
    this.defaultFunctionFilter.set(this.functionFilterFor(term));
    this.refreshSidebar();
  }

  /** Sum Field change: Default/EH/WC filter, clearing an incompatible Access Function. */
  protected onSumChange(term: DictTerm): void {
    if (this.patching) {
      return;
    }
    this.switchFunctionFilter(this.functionFilterFor(term));
  }

  /** Days change: derive the Reference Date (CF-018) and switch the Access Function filter. */
  protected onDaysChange(term: DictTerm): void {
    const oid = hasTerm(term) ? Number(term.OID) : 0;
    if (this.patching || (oid && oid === this.refDateDaysOid)) {
      return;
    }
    this.refDateDaysOid = oid;
    this.switchFunctionFilter(this.functionFilterFor(term));
    const refDate = this.body('ReferenceDateVar');
    if (!hasTerm(term)) {
      refDate.setValue(null);
      return;
    }
    this.subSink.sink = this.indicatorService
      .indicatorDefnReferenceDate(term.OID)
      // Legacy keeps the prior Ref. Date when the derivation fails
      .pipe(catchError(() => EMPTY))
      .subscribe((derived) => {
        refDate.setValue(toTerm(derived));
        refDate.markAsDirty();
        this.cd?.detectChanges();
      });
  }

  private functionFilterFor(term: DictTerm | null): DictFilter {
    const name = `${term?.Name ?? ''}`.toUpperCase();
    if (name.includes('EMPLOYEE HEALTH')) {
      return DictFilter.SmarTrackDefnEmpHealthFunctions;
    }
    if (name.includes('WORKER\'S COMP')) {
      return DictFilter.SmarTrackDefnWorkersCompFunctions;
    }
    return DictFilter.SmarTrackDefnDefaultFunctions;
  }

  private switchFunctionFilter(next: DictFilter): void {
    if (next !== this.defaultFunctionFilter()) {
      this.defaultFunctionFilter.set(next);
      if (hasTerm(this.body('DefaultFunction').value)) {
        this.body('DefaultFunction').setValue(null);
      }
      this.refreshSidebar();
    }
  }

  /** Copy From: patch the body from the source, keeping Name and Code and clearing Title. */
  protected onCopyFromChange(term: DictTerm): void {
    if (this.patching || this.copied() || !hasTerm(term)) {
      return;
    }
    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.subSink.sink = this.indicatorService.indicatorDefnCopy(term.OID).subscribe({
      next: (source) => {
        this.spinner?.hide();
        if (!source) {
          return;
        }
        this.applyCopy(source);
      },
      error: () => {
        this.spinner?.hide();
        this.toastService.genericToast('Copy From', 'The selected indicator could not be copied.', 'error');
      },
    });
  }

  /**
   * Applies a `SmarTrackDefnCopy` source to this new record — shared by the in-editor Copy From and the
   * listing's row Copy (15.10b). Legacy `:2825-2853`: the body is copied, Name and Code stay as typed, Title
   * ("duplicates not allowed") is cleared, and Copy From is then locked.
   */
  private applyCopy(source: SmarTrackRules, from: DictTerm | null = null): void {
    this.applyRecord({ ...source, OID: 0, LockID: 0, LockMessage: '' }, true);
    if (hasTerm(from)) {
      // The listing's Duplicate has no Copy From box to pick in, so it shows the source there, as legacy does after a pick.
      this.patching = true;
      try {
        this.body('CopyFrom').setValue(toTerm(from), { emitEvent: false });
      } finally {
        this.patching = false;
      }
    }
    this.copied.set(true);
    this.updateMyFooter({ description: this.pageTitle() });
    this.header('Title').setValue('');
    this.lastTitle = '';
    this.titleServerError = '';
    this.header('Title').updateValueAndValidity();
    this.theForm.markAsDirty();
    this.cd?.detectChanges();
  }

  /** Patches the body (and type) from a record. The header is left as the user typed it. */
  private applyRecord(record: SmarTrackRules, keepCopyFrom: boolean): void {
    this.patching = true;
    try {
      this.baseRecord = { ...record };
      this.refDateDaysOid = hasTerm(record.DaysAtRiskVariable) ? Number(record.DaysAtRiskVariable.OID) : 0;
      if (record.TypeOfRule && TYPE_FIELDS[record.TypeOfRule]) {
        this.ruleType.set(record.TypeOfRule);
      }
      const monitor = record.MonitorType ?? null;
      this.monitor.set(monitor);
      this.displayWhere.set(record.DisplaySymbolWhere ?? SmarTrackDisplayWhere.After);

      this.rebuildGrid(
        this.numeratorRows,
        [
          ...(hasTerm(record.Numerator) ? [{ op: '+', term: record.Numerator }] : []),
          ...(record.NumeratorOtherVars ?? []).map((r) => ({ op: r.OperatorForNumOth, term: r.NumeratorOtherVars })),
        ]
      );
      this.rebuildGrid(
        this.denominatorRows,
        [
          ...(hasTerm(record.Denominator) ? [{ op: '+', term: record.Denominator }] : []),
          ...(record.DenominatorOtherVars ?? []).map((r) => ({ op: r.OperatorForDenOth, term: r.DenominatorOtherVars })),
        ]
      );

      const isModule =
        monitor === SmarTrackMonitorType.MonitorModule || monitor === SmarTrackMonitorType.MonitorMultiple;
      this.bodyForm.patchValue(
        {
          CopyFrom: keepCopyFrom ? this.body('CopyFrom').value : null,
          MonitorType: monitor,
          TargetTable: isModule ? toTerm(record.TargetTable) : null,
          SumVariable: toTerm(record.SumVariable),
          DaysAtRiskVariable: toTerm(record.DaysAtRiskVariable),
          TargetValue: record.TargetValue ?? '',
          Factor: record.Factor ?? '100',
          DecimalPlc: record.DecimalPlc ?? '0',
          ReferenceDateVar: toTerm(record.ReferenceDateVar),
          ReferenceProviderVar: toTerm(record.ReferenceProviderVar),
          CrosstabulateVariable: toTerm(record.CrosstabulateVariable),
          DefaultFunction: toTerm(record.DefaultFunction),
          DisplaySymbol: record.DisplaySymbol ?? '',
          DisplaySymbolWhere: record.DisplaySymbolWhere ?? SmarTrackDisplayWhere.After,
          Notes: record.Note ?? '',
          Active: record.Active ?? true,
        },
        { emitEvent: false }
      );
      this.conditions.set([...(record.QualifyingConditions ?? [])]);
      if (!keepCopyFrom) {
        // Copy From keeps the user's own restrictions, as legacy does (`:3164`, `:3520`)
        this.restrictions.set([...(record.IndicatorRestrictions ?? [])]);
      }
      this.defaultFunctionFilter.set(this.initialFunctionFilter(record));
      this.applyType();
      this.refreshSidebar();
    } finally {
      this.patching = false;
    }
  }

  private initialFunctionFilter(record: SmarTrackRules): DictFilter {
    switch (record.TypeOfRule) {
      case SmarTrackRuleType.Sum:
        return this.functionFilterFor(record.SumVariable);
      case SmarTrackRuleType.DaysAtRisk:
        return this.functionFilterFor(record.DaysAtRiskVariable);
      case SmarTrackRuleType.Count:
        return hasTerm(record.TargetTable)
          ? this.functionFilterFor(record.TargetTable)
          : DictFilter.SmarTrackDefnAnyFunctions;
      default:
        return DictFilter.SmarTrackDefnAnyFunctions;
    }
  }

  private rebuildGrid(array: UntypedFormArray, rows: Partial<IndicatorGridRow>[]): void {
    array.clear({ emitEvent: false });
    rows.forEach((row) => array.push(this.newGridRow(row.op, toTerm(row.term)), { emitEvent: false }));
  }

  // ---------------------------------------------------------------------------
  // Rate grids
  // ---------------------------------------------------------------------------

  /** CF-021 (flat grid, Add-only half): a new row only once the last one holds a valid term. */
  protected canAddGridRow(array: UntypedFormArray): boolean {
    if (this.isInquiryMode) {
      return false;
    }
    const last = array.length ? array.at(array.length - 1) : null;
    return !last || (!!last.get('term')?.value && !last.invalid && !last.pending);
  }

  protected addGridRow(array: UntypedFormArray): void {
    if (!this.canAddGridRow(array)) {
      return;
    }
    array.push(this.newGridRow());
    array.updateValueAndValidity();
    this.theForm.markAsDirty();
  }

  /**
   * Opens the multi-select indicator search modal matching the prototype "Add indicators" popup. Indicators
   * already in the grid open pre-checked; on OK the grid is synced to the selection — unchecked ones are
   * removed (keeping their row's +/- for the rest), newly checked ones are appended.
   */
  protected openIndicatorSearch(array: UntypedFormArray, label: string): void {
    if (this.isInquiryMode) return;

    const selfOids = new Set(this.selfIgnoreList.map((item) => Number(item.OID)));
    const existingIndicators = array.controls
      .map((row) => row.get('term')?.value as DictTerm | null)
      .filter((term): term is DictTerm => hasTerm(term) && !selfOids.has(Number(term.OID)))
      .map((term) => ({ OID: Number(term.OID), Name: term.Name || '', Code: term.Code || '' }));

    const modalOptions = Utilities.getModalOptions<DictlookupSelectValueComponent>(
      {
        dictionary: DictionaryEnum.SmarTrackRules as Dictionary,
        lookuptitle: label,
        fieldLabelText: `Add indicators — ${label}`,
        selectionMode: 'multiple' as 'single' | 'multiple',
        searchSelectors: ['Code', 'Description'],
        dictSearchBy: 'Description',
        // The lookup pre-checks ignoreList entries; the current indicator is filtered out on OK instead.
        ignoreList: existingIndicators,
        filter: 'IndicatorCountSumDaysManual' as DictFilter,
        functionCode: this.functionCode as MidasFunctions,
      },
      'dictionary-lookup-modal',
      false,
    );

    const ref = this.modalService.show(DictlookupSelectValueComponent, modalOptions);

    ref.onHide?.pipe(take(1)).subscribe(() => {
      if (!ref.content || ref.content.isClosedByXButton) {
        return;
      }
      // Lookup rows carry string OIDs; grid terms carry numbers.
      const selected = (ref.content.selectedData ?? []).filter(
        (term) => term?.OID != null && !selfOids.has(Number(term.OID)),
      );
      const selectedOids = new Set(selected.map((term) => Number(term.OID)));
      let changed = false;

      for (let i = array.length - 1; i >= 0; i--) {
        const term = array.at(i).get('term')?.value as DictTerm | null;
        if (hasTerm(term) && !selectedOids.has(Number(term.OID))) {
          array.removeAt(i);
          changed = true;
        }
      }

      const remainingOids = new Set(
        array.controls
          .map((row) => (row.get('term')?.value as DictTerm | null)?.OID)
          .filter((oid) => oid != null)
          .map(Number),
      );
      for (const term of selected) {
        if (!remainingOids.has(Number(term.OID))) {
          array.push(this.newGridRow('+', { ...toTerm(term), OID: Number(term.OID) }));
          remainingOids.add(Number(term.OID));
          changed = true;
        }
      }

      if (changed) {
        array.updateValueAndValidity();
        this.theForm.markAsDirty();
      }
    });
  }

  protected removeGridRow(array: UntypedFormArray, index: number): void {
    array.removeAt(index);
    array.updateValueAndValidity();
    this.theForm.markAsDirty();
  }

  protected setGridOp(row: AbstractControl, op: string): void {
    const control = row?.get('op');
    if (!control || control.disabled || control.value === op) {
      return;
    }
    control.setValue(op);
    control.markAsDirty();
    this.theForm.markAsDirty();
  }


  protected gridRowError(row: AbstractControl, name: 'op' | 'term', label: string): string {
    const control = row?.get(name);
    if (!control || control.valid || control.disabled) {
      return '';
    }
    return this.showsError(control, this.submittedInvalid)
      ? `${Utilities.validationError(control, label, true) || ''}`
      : '';
  }

  protected termHasValue(term: DictTerm | null | undefined): boolean {
    return hasTerm(term);
  }

  protected openRateIndicatorDetails(term: DictTerm | null | undefined): void {
    if (!hasTerm(term)) {
      return;
    }
    const name = term.Name ?? '';
    const code = term.Code ?? '';
    this.indicatorService.indicatorDefnCopy(term.OID).pipe(
      take(1),
      catchError(() => of(null)),
    ).subscribe((data) => {
      const modalOptions = Utilities.getModalOptions<IndicatorRateInfoModalComponent>(
        {
          indicatorName: name,
          indicatorCode: code,
          indicatorData: data ?? null,
          functionCode: this.functionCode,
        },
        'modal-dialog-centered rate-info-dialog'
      );
      this.modalService.show(IndicatorRateInfoModalComponent, modalOptions);
    });
  }

  protected bodyError(name: string, label: string): string {
    const control = this.body(name);
    if (!control || control.valid || control.disabled) {
      return '';
    }
    if (!this.showsError(control, this.submittedInvalid)) {
      return '';
    }
    if (SHORT_REQUIRED_BODY.includes(name) && control.hasError('required')) {
      return INDICATOR_REQUIRED_MSG;
    }
    return `${Utilities.validationError(control, label, true) || ''}`;
  }

  protected get numeratorError(): string {
    const control = this.numeratorRows;
    if (!control || control.valid || control.disabled) {
      return '';
    }
    // Show error after form submission attempt
    if (this.submittedInvalid && control.hasError('customPattern')) {
      return control.getError('customPattern') as string;
    }
    return '';
  }

  // ---------------------------------------------------------------------------
  // Conditions
  // ---------------------------------------------------------------------------

  protected onConditionsChange(rows: SmarTrackRulesQualifyingConditions[]): void {
    this.conditions.set(rows ?? []);
    this.conditionsControlSync();
    this.refreshSidebar();
  }

  protected onConditionsValidity(valid: boolean): void {
    this.conditionsValid = valid;
    this.conditionsControlSync();
  }

  protected onConditionsEdited(): void {
    this.body('Conditions')?.markAsDirty();
    this.theForm?.markAsDirty();
  }

  private conditionsControlSync(): void {
    const control = this.body('Conditions');
    if (control) {
      control.setValue(this.conditions(), { emitEvent: false });
    }
  }

  protected get monitorError(): string {
    return this.bodyError('MonitorType', 'Monitor/count level') ? MSG.monitorRequired : '';
  }

  protected get conditionsError(): string {
    return this.bodyError('Conditions', 'Conditions');
  }

  // ---------------------------------------------------------------------------
  // Restrictions multi-select handler
  // ---------------------------------------------------------------------------

  protected onRestrictionsChanged(restrictions: SmarTrackRulesIndicatorRestrictions[]): void {
    this.restrictions.set(restrictions);
    this.theForm.markAsDirty();
    // markAsDirty doesn't emit valueChanges, so push the new list to the Settings panel explicitly.
    this.refreshSidebar();
    this.cd?.detectChanges();
  }

  // ---------------------------------------------------------------------------
  // Indicator details modal
  // ---------------------------------------------------------------------------

  protected get isSaved(): boolean {
    return !this.isNewRecord;
  }

  protected get headerName(): string {
    return this.committedHeader().Name;
  }

  protected get headerCode(): string {
    return this.committedHeader().Code;
  }

  protected get headerTitle(): string {
    return this.committedHeader().Title;
  }

  private commitHeader(): void {
    const value = this.headerForm.getRawValue();
    this.committedHeader.set({
      Name: `${value.Name ?? ''}`,
      Code: `${value.Code ?? ''}`,
      Title: `${value.Title ?? ''}`,
    });
  }

  protected openDetails(): void {
    if (!this.headerConfirmed() || this.detailsOpen) {
      return;
    }
    this.detailsOpen = true;
    const snapshot = {
      values: this.headerForm.getRawValue(),
      lastName: this.lastName,
      lastCode: this.lastCode,
      lastTitle: this.lastTitle,
      codeServerError: this.codeServerError,
      titleServerError: this.titleServerError,
      pendingAutoCode: this.pendingAutoCode,
    };
    const modalRef = this.modalService.show(
      IndicatorDetailsModalComponent,
      Utilities.getModalOptions<IndicatorDetailsModalComponent>(
        {
          form: this.headerForm,
          typeLabel: this.typeLabel(),
          readOnly: this.isInquiryMode,
          errorFor: (name: string, label: string) => this.headerError(name, label),
          nameBlur: () => this.onNameBlur(),
          save: () => this.confirmHeader(),
        },
        'modal-dialog-centered indicator-details-dialog'
      )
    );
    this.subSink.sink = modalRef.onHidden.pipe(take(1)).subscribe(() => {
      this.detailsOpen = false;
      if (!modalRef.content?.saved) {
        this.headerForm.patchValue(snapshot.values);
        this.duplicateName = '';
        this.lastName = snapshot.lastName;
        this.lastCode = snapshot.pendingAutoCode && !this.pendingAutoCode ? '' : snapshot.lastCode;
        this.lastTitle = snapshot.lastTitle;
        this.codeServerError = snapshot.codeServerError;
        this.titleServerError = snapshot.titleServerError;
        this.headerForm.updateValueAndValidity();
      }
      this.afterHeaderCheck();
    });
  }

  // ---------------------------------------------------------------------------
  // Header tools, Settings and Summary panels
  // ---------------------------------------------------------------------------

  protected fieldLength(name: string): number {
    return `${this.header(name)?.value ?? ''}`.length;
  }

  protected get canConfirm(): boolean {
    return !this.isInquiryMode && !!`${this.header('Name')?.value ?? ''}`.trim();
  }

  protected get isActive(): boolean {
    return this.body('Active')?.value === true;
  }

  protected openHelp(): void {
    this.helpService?.loadHelpDocument(this.helpKey);
  }

  /** Not legacy (a bare checkbox there): the header tool confirms first; Cancel leaves Active unchanged. */
  protected toggleActive(): void {
    const control = this.body('Active');
    if (!control || control.disabled || this.isInquiryMode) {
      return;
    }
    const activate = !this.isActive;
    const modalRef = this.modalService.show(
      SmarTrackActiveModalComponent,
      Utilities.getModalOptions<SmarTrackActiveModalComponent>(
        { activate },
        'modal-dialog-centered smartrack-active-dialog'
      )
    );
    this.subSink.sink = modalRef.onHidden.pipe(take(1)).subscribe(() => {
      if (!modalRef.content?.confirmed) {
        return;
      }
      control.setValue(activate);
      control.markAsDirty();
      this.theForm.markAsDirty();
      this.cd?.detectChanges();
    });
  }

  protected get copiedFromName(): string {
    return this.copied() ? `${this.body('CopyFrom')?.value?.Name ?? ''}` : '';
  }

  protected get settingsInvalid(): boolean {
    return SETTINGS_CONTROLS.some((name) => {
      const control = this.body(name);
      return !!control && control.enabled && control.invalid;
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
    if (!this.headerConfirmed() || this.settingsOpen()) {
      return;
    }
    this.summaryOpen.set(false);
    this.settingsOpen.set(true);
    this.showSidebar();
  }

  protected closeSettingsPanel(): void {
    if (this.settingsCloseBlocked()) {
      return;
    }
    this.hideSettings();
  }

  /**
   * Settings can't be dismissed while its own errors are showing (same rule the panel uses to render them:
   * format errors always, required errors only after a failed save); pull focus to the first one instead.
   */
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
      const control = this.body(name);
      return !!control && control.enabled && !!Utilities.hasError(control, this.submittedInvalid);
    });
  }

  protected toggleSummary(): void {
    if (this.settingsOpen()) {
      if (this.settingsCloseBlocked()) {
        return;
      }
      this.settingsOpen.set(false);
      this.settingsRevealTick = 0;
      this.summaryOpen.set(true);
      this.refreshSidebar();
      return;
    }
    if (this.summaryOpen()) {
      this.closeSummary();
      return;
    }
    this.summaryOpen.set(true);
    this.showSidebar();
  }

  private closeSummary(): void {
    this.summaryOpen.set(false);
    this.hideSidebar();
  }

  private monitorLevelLabel(): string {
    if (this.isModuleMonitor()) {
      const module = this.body('TargetTable')?.value as DictTerm | null;
      if (hasTerm(module)) {
        return module?.Name ?? '';
      }
    }
    return this.monitorOptions.find((o) => o.key === this.monitor())?.text ?? '';
  }

  private rateSummary(array: UntypedFormArray): string[] {
    return (array?.getRawValue() as IndicatorGridRow[])
      .filter((row) => hasTerm(row.term))
      .map((row) => `${row.op || '+'} ${row.term.Name ?? ''}`);
  }

  private hideSettings(): void {
    this.settingsOpen.set(false);
    this.settingsRevealTick = 0;
    this.hideSidebar();
  }

  private revealSettingsIfInvalid(): void {
    if (!this.settingsInvalid || !this.headerConfirmed()) {
      this.refreshSidebar();
      return;
    }
    SETTINGS_CONTROLS.forEach((name) => this.body(name)?.markAsTouched());
    this.openSettings();
    if (!this.pageInvalid) {
      this.settingsRevealTick++;
    }
    this.showSidebar();
  }

  /** The page's own first error takes the focus; the panel's only gets it once the page is clean. */
  private get pageInvalid(): boolean {
    return (
      this.headerForm.invalid ||
      Object.entries(this.bodyForm.controls).some(
        ([name, control]) => !SETTINGS_CONTROLS.includes(name) && control.enabled && control.invalid
      )
    );
  }

  private onSidebarAction(action: IndicatorDefinitionSidebarAction): void {
    if (!this.sidebarShown) {
      return;
    }
    switch (action.type) {
      case 'close':
        if (this.settingsOpen()) {
          this.closeSettingsPanel();
        } else {
          this.closeSummary();
        }
        break;
      case 'restrictions':
        this.openRestrictions();
        break;
      case 'displayWhere':
        this.setDisplayWhere(action.value as SmarTrackDisplayWhere);
        break;
      case 'navigate':
        this.conditionBuilder()?.reveal(action.index);
        break;
      case 'restrictionsChanged':
        this.onRestrictionsChanged(action.value as SmarTrackRulesIndicatorRestrictions[]);
        break;
    }
  }

  /** Opens the Settings panel to show restrictions. */
  protected openRestrictions(): void {
    if (!this.settingsOpen()) {
      this.openSettings();
    }
  }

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

  private settingsDetails(): IndicatorDefinitionSidebarDetails {
    const daysAtRisk = this.ruleType() === SmarTrackRuleType.DaysAtRisk;
    const settings: IndicatorSettingsSidebarDetails = {
      form: this.bodyForm,
      functionCode: this.functionCode,
      readOnly: this.isInquiryMode,
      showErrors: this.submittedInvalid,
      revealTick: this.settingsRevealTick,
      showAccessFunction: this.shows('DefaultFunction'),
      showReferenceDate: this.shows('ReferenceDateVar'),
      showCrosstab: this.shows('CrosstabulateVariable'),
      showProvider: this.shows('ReferenceProviderVar'),
      showDisplay: this.settingsHasDisplay(),
      showNotes: this.shows('Notes'),
      defaultFunctionFilter: this.defaultFunctionFilter(),
      referenceDateRequired: !daysAtRisk,
      referenceDateReadOnly: daysAtRisk,
      referenceDateRequiredMessage: MSG.referenceDateRequired,
      displayWhereOptions: this.displayWhereOptions,
      displayWhere: this.displayWhere(),
      restrictions: this.restrictions().map((r) => `${r?.IndicatorRestrictions?.Name ?? ''}`),
      restrictionsData: this.restrictions(),
      canEditRestrictions: this.canEditRestrictions,
    };
    return { view: 'settings', title: 'Settings', settings };
  }

  private summaryDetails(): IndicatorDefinitionSidebarDetails {
    if (this.ruleType() !== SmarTrackRuleType.Rate) {
      return { view: 'rule', title: 'Rule summary', fieldPrefix: this.monitorLevelLabel(), summary: this.ruleSummary() };
    }
    const targetValue = this.body('TargetValue')?.value || '—';
    const factor = this.body('Factor')?.value || '—';
    const decimalPlc = this.body('DecimalPlc')?.value || '—';
    const decimalText = `${decimalPlc} decimal place${String(decimalPlc) === '1' ? '' : 's'}`;
    const benchmarkLine = `${targetValue} per ${factor} cases · ${decimalText}`;
    return {
      view: 'summary',
      title: 'Rate summary',
      dividedAfter: 0,
      sections: [
        { heading: 'Numerator', lines: this.rateSummary(this.numeratorRows), emptyText: 'No numerator selected.' },
        { heading: 'Denominator', lines: this.rateSummary(this.denominatorRows), emptyText: 'No denominator selected.' },
        { heading: 'Benchmark', lines: [benchmarkLine], emptyText: '' },
      ],
    };
  }


  // ---------------------------------------------------------------------------
  // Save
  // ---------------------------------------------------------------------------

  protected onSave(saveAndClose: boolean | null): void {
    if (saveAndClose === null) {
      return;
    }
    this.saveForm(saveAndClose);
  }

  public saveForm(saveAndClose: boolean = false): void {
    if (this.isInquiryMode || this.saveInFlight()) {
      return;
    }
    this.saveInFlight.set(true);
    // Save auto-confirms an unconfirmed header (D-2), and re-runs any outstanding header check.
    this.subSink.sink = this.confirmHeader().subscribe((headerOk) => {
      if (!headerOk) {
        this.saveInFlight.set(false);
        this.beforeSave();
        this.processInvalidSave(this.tabsEnum, false);
        this.toastSaveBlocked();
        this.conditionBuilder()?.revealErrors();
        if (this.headerConfirmed()) {
          this.openDetails();
        } else {
          this.focusInvalidField = true;
        }
        return;
      }
      void this.completeSave(saveAndClose);
    });
  }

  private async completeSave(saveAndClose: boolean): Promise<void> {
    const builder = this.conditionBuilder();
    if (builder) {
      this.conditionsValid = await builder.settled();
      this.conditionsControlSync();
    }

    this.beforeSave();

    // Mark numerator array as touched for Rate indicators to show validation errors
    if (this.ruleType() === SmarTrackRuleType.Rate) {
      this.numeratorRows.markAsTouched();
      this.numeratorRows.updateValueAndValidity();
    }

    if (!this.theForm.valid) {
      this.saveInFlight.set(false);
      this.submittedInvalid = true;
      this.processInvalidSave(this.tabsEnum, false);
      this.toastSaveBlocked();
      builder?.revealErrors();
      this.revealSettingsIfInvalid();
      this.focusInvalidField = true;
      this.cd?.detectChanges();
      return;
    }
    this.submittedInvalid = false;
    this.persist(saveAndClose, false);
  }

  /** `SmarTrackDefnSet` handshake: CannotBeProcessed stops, NeedsConfirmation re-posts on OK. */
  private persist(saveAndClose: boolean, confirmed: boolean): void {
    this.saveInFlight.set(true);
    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    const payload = this.buildPayload();
    if (!confirmed) {
      // Captured before the save resets the form: legacy `bSignificant` / `bActiveChanged` (`:3035-3042`).
      this.saveChange = this.readSaveChange();
    }

    // SaveOnly (mirrors infection-ctrl.finishSave): 1 keeps the record lock (Save), 0 releases it (Save & close).
    const saveOnly = saveAndClose ? 0 : 1;
    this.subSink.sink = this.indicatorService.indicatorDefnSet(payload, confirmed, saveOnly).subscribe({
      next: (result: SmarTrackRulesSaveResponse) => {
        this.spinner?.hide();
        if (result?.CannotBeProcessed) {
          this.saveInFlight.set(false);
          this.toastNotSaved(MSG.notSavedCannotProcess);
          if (result.ConfirmationMessage) {
            this.showOk('Indicator Definition', result.ConfirmationMessage, MessageIcon.warning);
          }
          return;
        }
        if (result?.NeedsConfirmation) {
          this.saveInFlight.set(false);
          if (!result.ConfirmationMessage) {
            this.persist(saveAndClose, true);
            return;
          }
          this.askOkCancel(result.ConfirmationMessage).subscribe((ok) => {
            if (ok) {
              this.persist(saveAndClose, true);
            }
          });
          return;
        }
        if (!(result?.OID > 0)) {
          this.saveInFlight.set(false);
          this.toastNotSaved(MSG.notSavedRefused);
          return;
        }
        this.afterSave(result, payload, saveAndClose);
      },
      error: () => {
        this.spinner?.hide();
        this.saveInFlight.set(false);
        this.toastNotSaved(MSG.notSavedRetry);
      },
    });
  }

  private toastSaveBlocked(): void {
    this.toastService.genericToast(MSG.saveBlockedTitle, MSG.saveBlocked, 'error');
  }

  private toastNotSaved(message: string): void {
    this.toastService.genericToast(MSG.notSavedTitle, message, 'error');
  }

  private afterSave(result: SmarTrackRulesSaveResponse, payload: SmarTrackRules, saveAndClose: boolean): void {
    this.indicatorAccessLog.close(this.accessSession, true);
    this.accessSession = saveAndClose ? null : this.indicatorAccessLog.open(this.functionCode);
    this.indicatorAccessLog.attach(this.footerItemIndex, this.accessSession);

    // The code now belongs to the saved term; it must never be cancelled afterwards.
    this.pendingAutoCode = '';
    const wasNewRecord = !(this.oid > 0);
    this.oid = result.OID;
    this.isNewRecord = false;
    this.baseRecord = { ...payload, OID: result.OID };
    this.theData = { ...this.theData, OID: result.OID };
    this.savedName.set(`${payload.Name ?? ''}`);
    if (!saveAndClose) {
      this.rewriteURL();
      if (wasNewRecord) {
        this.acquireLockAfterFirstSave();
      }
    }
    this.theForm.markAsPristine();
    this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
    this.updateMyFooter({ description: this.pageTitle() });

    const finish = (): void => {
      this.saveInFlight.set(false);
      this.afterSuccessfulSave(true, !saveAndClose, false, null);
      this.cd?.detectChanges();
    };

    this.promptProcessNow(payload, finish);
  }

  /**
   * A new record is saved without a lock (legacy's Add path takes none), so a pill left open after its first
   * Save would edit the record unlocked. Mirrors infection-ctrl.refreshCurrentResult(): re-run the locking Get
   * and keep only its `LockID` — the form already shows what was just saved. Outside subSink so a pill closed
   * before the response still releases the lock it was granted.
   */
  private acquireLockAfterFirstSave(): void {
    const oid = this.oid;
    this.indicatorService.indicatorDefnGet(oid, false).subscribe({
      next: (rule) => {
        const lockId = rule?.LockID ?? 0;
        if (!(lockId > 0)) {
          return;
        }
        if (this.pageCleanup || this.oid !== oid) {
          this.lockingService.removeLock(lockId);
          return;
        }
        this.theData = { ...this.theData, LockID: lockId };
      },
      // The save itself succeeded; failing to take the lock must not make it look like it failed.
      error: () => undefined,
    });
  }

  /** Which kind of edit this save carries. A new record, or any body field besides Active, is significant. */
  private saveChange: IndicatorSaveChange = { significant: true, activeChanged: false };

  private readSaveChange(): IndicatorSaveChange {
    const controls = this.bodyForm.controls;
    const activeChanged = !!controls.Active?.dirty;
    const significant =
      !(this.oid > 0) || Object.keys(controls).some((name) => name !== 'Active' && !!controls[name].dirty);
    return { significant, activeChanged };
  }

  /**
   * Legacy `:3035-3049`: nothing is offered unless the edit was significant or Active changed; an
   * insignificant edit of an inactive indicator offers nothing. Count / Sum / DAR then offer to process now.
   */
  private promptProcessNow(payload: SmarTrackRules, done: () => void): void {
    const { significant, activeChanged } = this.saveChange;
    const processable = [SmarTrackRuleType.Count, SmarTrackRuleType.Sum, SmarTrackRuleType.DaysAtRisk].includes(
      payload.TypeOfRule
    );
    if ((!significant && !activeChanged) || (!significant && payload.Active !== true) || !processable) {
      done();
      return;
    }
    const oid = this.oid;
    this.askYesNo(MSG.processNow(indicatorTypeLabel(payload.TypeOfRule))).subscribe((yes) => {
      if (yes) {
        // Fire-and-forget, outside subSink: Save & close tears the page down straight after.
        this.indicatorService.indicatorDefnProcessNow(oid).subscribe({
          error: () => this.toastService.genericToast('Process indicator', 'The indicator could not be queued for processing.', 'error'),
        });
      }
      done();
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

  /**
   * The `SmarTrackRules` payload, per the task's Round-trip table (legacy `UpdateData`, `:3510-3600`).
   * Spread over {@link baseRecord} so a Copy From source's members the form does not render survive.
   */
  buildPayload(): SmarTrackRules {
    const header = this.headerForm.getRawValue();
    const body = this.bodyForm.getRawValue();
    const type = this.ruleType();
    const fields = this.fields();
    const pick = (name: string): DictTerm | null => (fields.has(name) ? toTerm(body[name]) : null);

    const payload: SmarTrackRules = {
      ...this.baseRecord,
      OID: this.oid,
      // Legacy passes the fetched `mSTRule` (lock id included) back to `SmarTrackDefnSet`; a new record has none.
      LockID: this.oid > 0 ? (this.theData?.LockID ?? 0) : 0,
      LockMessage: '',
      TypeOfRule: type,
      Name: `${header.Name ?? ''}`.trim(),
      Code: `${header.Code ?? ''}`.trim(),
      IndicatorIdentifier: `${header.Title ?? ''}`,
      IndicatorRestrictions: this.restrictions().map((r) => ({
        IndicatorRestrictions: toTerm(r?.IndicatorRestrictions),
      })),
      // D-17: SPC is out of scope — the values legacy writes for an untouched record.
      ChartType: null,
      TargetDirection: SPCGoodDirection.Neutral,
      SumVariable: pick('SumVariable'),
      DaysAtRiskVariable: pick('DaysAtRiskVariable'),
      ReferenceDateVar: pick('ReferenceDateVar'),
      ReferenceProviderVar: pick('ReferenceProviderVar'),
      CrosstabulateVariable: pick('CrosstabulateVariable'),
      DefaultFunction: pick('DefaultFunction'),
      QualifyingConditions: fields.has('Conditions') ? [...this.conditions()] : [],
      Note: `${body.Notes ?? ''}`,
    };

    if (type === SmarTrackRuleType.Count) {
      const monitor = body.MonitorType as SmarTrackMonitorType;
      payload.MonitorType = monitor;
      payload.TargetTable =
        monitor === SmarTrackMonitorType.MonitorRegistrants
          ? { OID: REGISTRANT_TABLE_OID }
          : monitor === SmarTrackMonitorType.MonitorEncounters
          ? { OID: ENCOUNTER_TABLE_OID }
          : toTerm(body.TargetTable);
    }

    if (type === SmarTrackRuleType.Rate) {
      // As legacy `UpdateData` (`:3530-3569`): row 1 is the primary Numerator / Denominator, which has no
      // operator, so its +/- is not sent; rows 2+ carry theirs.
      const rows = (array: UntypedFormArray): IndicatorGridRow[] =>
        (array.getRawValue() as IndicatorGridRow[])
          .filter((r) => hasTerm(r.term))
          .map((r) => ({ op: `${r.op ?? ''}`.trim() || '+', term: toTerm(r.term) }));
      const numerator = rows(this.numeratorRows);
      const denominator = rows(this.denominatorRows);
      payload.Numerator = numerator[0]?.term ?? null;
      payload.NumeratorOtherVars = numerator
        .slice(1)
        .map((r) => ({ NumeratorOtherVars: r.term, OperatorForNumOth: r.op }));
      payload.Denominator = denominator[0]?.term ?? null;
      payload.DenominatorOtherVars = denominator
        .slice(1)
        .map((r) => ({ DenominatorOtherVars: r.term, OperatorForDenOth: r.op }));
      payload.TargetValue = `${body.TargetValue ?? ''}`;
      payload.Factor = `${body.Factor ?? ''}`;
      // BL-8: sent as typed; blank means 3 places in reporting. Never coerced.
      payload.DecimalPlc = `${body.DecimalPlc ?? ''}`.trim();
    }

    const symbol = `${body.DisplaySymbol ?? ''}`.trim();
    payload.DisplaySymbol = symbol;
    if (symbol) {
      payload.DisplaySymbolWhere = (body.DisplaySymbolWhere as SmarTrackDisplayWhere) ?? SmarTrackDisplayWhere.After;
    } else {
      delete payload.DisplaySymbolWhere;
    }

    if (fields.has('Active')) {
      payload.Active = body.Active === true;
    } else {
      // Legacy never writes Active for a Rate or Manual indicator — omit rather than send false.
      delete payload.Active;
    }
    return payload;
  }

  // ---------------------------------------------------------------------------
  // Delete Ind.
  // ---------------------------------------------------------------------------

  /** Only a saved indicator can be deleted; a new one shows Delete disabled (legacy `btnDeleteRule.Enabled`). */
  protected get canDelete(): boolean {
    return this.oid > 0 && !this.isInquiryMode && !this.saveInFlight();
  }

  protected onDelete(): void {
    // A disabled Alloy button can still raise `click`.
    if (!this.canDelete) {
      return;
    }
    if (this.ruleType() !== SmarTrackRuleType.Rate) {
      this.deleteIndicator(false);
      return;
    }
    this.subSink.sink = this.askYesNo(MSG.deleteRateConfirm).subscribe((yes) => {
      if (yes) {
        this.deleteIndicator(false);
      }
    });
  }

  /**
   * `SmarTrackDefnDelete` handshake (legacy `btnDeleteRule_Click`, `:2483-2516`): CannotBeProcessed stops,
   * NeedsConfirmation re-posts on Yes. The server decides which types confirm (a Rate does not), and that a
   * deleted Sum takes the Rates using it along.
   */
  private deleteIndicator(confirmed: boolean): void {
    this.saveInFlight.set(true);
    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.subSink.sink = this.indicatorService.indicatorDefnDelete(this.oid, confirmed).subscribe({
      next: (result: SmarTrackRulesSaveResponse) => {
        this.spinner?.hide();
        this.saveInFlight.set(false);
        if (result?.CannotBeProcessed) {
          if (result.ConfirmationMessage) {
            this.showOk('Indicator Definition', result.ConfirmationMessage, MessageIcon.warning);
          }
          return;
        }
        if (result?.NeedsConfirmation) {
          this.subSink.sink = this.askYesNo(result.ConfirmationMessage || MSG.deleteConfirm).subscribe((yes) => {
            if (yes) {
              this.deleteIndicator(true);
            }
          });
          return;
        }
        this.afterDelete(`${result?.ConfirmationMessage ?? ''}`);
      },
      error: () => {
        this.spinner?.hide();
        this.saveInFlight.set(false);
        this.toastService.genericToast('Indicator could not be deleted', 'Try again.', 'error');
      },
    });
  }

  /** Legacy closes the form once the indicator is gone, after showing any message the server returned. */
  private afterDelete(message: string): void {
    this.indicatorAccessLog.close(this.accessSession, true);
    const close = (): void => {
      this.toastService.genericToast('Indicator deleted', '', 'success');
      this.theForm.markAsPristine();
      // The record is gone, but the lock row its Get took is not — release it with the id.
      this.cleanupPage(this.theData?.LockID);
      void this.router.navigate([`${this.moduleFunction.DefaultRoute}${this.functionCode}`]);
    };
    if (!message) {
      close();
      return;
    }
    this.showUserMessage(
      'Indicator Definition',
      message,
      MessageIcon.warning,
      [{ text: 'OK', value: 'ok', buttonType: MessageButtonType.primary, action: MessageAction.close }],
      close
    );
  }

  // ---------------------------------------------------------------------------
  // Cancel and messages
  // ---------------------------------------------------------------------------

  protected onCancel(): void {
    this.cancelForm(this.theForm, this.theData, this.accessLog);
  }

  private showOk(title: string, message: string, icon: MessageIcon): void {
    this.showUserMessage(title, message, icon, [
      { text: 'OK', value: 'ok', buttonType: MessageButtonType.primary, action: MessageAction.close },
    ]);
  }

  /** Yes/No. `defaultNo` styles No as the primary button (legacy `MessageBoxDefaultButton.Button2`). */
  private askYesNo(message: string, defaultNo: boolean = true): Observable<boolean> {
    return new Observable<boolean>((subscriber) => {
      this.showUserMessage(
        'Midas',
        message,
        MessageIcon.warning,
        [
          {
            text: 'Yes',
            value: 'yes',
            buttonType: defaultNo ? MessageButtonType.secondary : MessageButtonType.primary,
            action: MessageAction.save,
          },
          {
            text: 'No',
            value: 'no',
            buttonType: defaultNo ? MessageButtonType.primary : MessageButtonType.secondary,
            action: MessageAction.close,
          },
        ],
        (value) => {
          subscriber.next(value === 'yes');
          subscriber.complete();
        }
      );
    });
  }

  private askOkCancel(message: string): Observable<boolean> {
    return new Observable<boolean>((subscriber) => {
      this.showUserMessage(
        'Indicator Definition',
        message,
        MessageIcon.warning,
        [
          // Legacy `MessageBoxDefaultButton.Button2` (`:3021`): Cancel is the default button.
          { text: 'Cancel', value: 'cancel', buttonType: MessageButtonType.primary, action: MessageAction.close },
          { text: 'OK', value: 'ok', buttonType: MessageButtonType.secondary, action: MessageAction.save },
        ],
        (value) => {
          subscriber.next(value === 'ok');
          subscriber.complete();
        }
      );
    });
  }

  /** `showMessage` returns the service-wide `onHide`; unsubscribe on the first emission. */
  private showUserMessage(
    title: string,
    message: string,
    icon: MessageIcon,
    buttons: ModalResponseButton[],
    onClose?: (value: string) => void
  ): void {
    const onHide = this.showMessage(title, messageHtml(message), icon, buttons);
    const subscription = onHide.subscribe(() => {
      subscription.unsubscribe();
      const value = `${(this.saveWarningRef?.content as { value?: string })?.value ?? ''}`;
      onClose?.(value);
    });
  }

  // ---------------------------------------------------------------------------
  // Pill state
  // ---------------------------------------------------------------------------

  protected override getDataToStore(): IndicatorDefinitionStorageEntity {
    return {
      ruleType: this.ruleType(),
      oid: this.oid,
      isNewRecord: this.isNewRecord,
      headerConfirmed: this.headerConfirmed(),
      pendingAutoCode: this.pendingAutoCode,
      baseRecord: this.baseRecord,
      formValue: this.theForm?.getRawValue(),
      conditions: this.conditions(),
      conditionDrafts: this.conditionDrafts(),
      restrictions: this.restrictions(),
      lastName: this.lastName,
      lastCode: this.lastCode,
      lastTitle: this.lastTitle,
      codeServerError: this.codeServerError,
      titleServerError: this.titleServerError,
      duplicateName: this.duplicateName,
      headerSubmitted: this.headerSubmitted,
      headerTouched: HEADER_CONTROLS.filter((name) => !!this.header(name)?.touched),
      copied: this.copied(),
      settingsOpen: this.settingsOpen(),
      summaryOpen: this.summaryOpen(),
      settingsTouched: SETTINGS_CONTROLS.filter((name) => !!this.body(name)?.touched),
      settingsDirty: SETTINGS_CONTROLS.filter((name) => !!this.body(name)?.dirty),
      readOnly: this.isInquiryMode,
    };
  }

  protected override assignDataFromStorage(stored: IndicatorDefinitionStorageEntity): void {
    if (!stored) {
      return;
    }
    if (stored.ruleType && TYPE_FIELDS[stored.ruleType]) {
      this.ruleType.set(stored.ruleType);
    }
    this.oid = Number.isInteger(stored.oid) && stored.oid > 0 ? stored.oid : 0;
    this.isNewRecord = stored.isNewRecord !== false;
    // 15.10b: a restored pill re-uses the lock it holds (`DataLockID`, written by saveDataToSessionStorage)
    // rather than calling the locking Get again, which would take a second lock.
    this.isInquiryMode = stored.readOnly === true;
    this.theData = {
      ...this.theData,
      OID: this.oid,
      LockID: this.isInquiryMode || !(this.oid > 0) ? 0 : (stored.DataLockID ?? 0),
    };
    this.pendingAutoCode = typeof stored.pendingAutoCode === 'string' ? stored.pendingAutoCode : '';
    this.lastName = stored.lastName ?? '';
    this.lastCode = stored.lastCode ?? '';
    this.lastTitle = stored.lastTitle ?? '';
    this.codeServerError = stored.codeServerError ?? '';
    this.titleServerError = stored.titleServerError ?? '';
    if (!this.isNewRecord) {
      this.savedName.set(stored.baseRecord?.Name ?? '');
    }

    const value = (stored.formValue ?? {}) as IndicatorStoredFormValue;
    // The blur-time duplicate flag only applies to the name it was raised for; drop it if the stored Name moved on.
    const storedName = `${value.Header?.Name ?? ''}`.trim();
    this.duplicateName = stored.duplicateName && stored.duplicateName === storedName ? stored.duplicateName : '';
    const body = (value.Body ?? {}) as Record<string, unknown>;
    this.patching = true;
    try {
      this.baseRecord = { ...(stored.baseRecord ?? {}) };
      this.monitor.set((body.MonitorType as SmarTrackMonitorType) ?? null);
      this.displayWhere.set((body.DisplaySymbolWhere as SmarTrackDisplayWhere) ?? SmarTrackDisplayWhere.After);
      this.rebuildGrid(this.numeratorRows, (body.Numerator as IndicatorGridRow[]) ?? []);
      this.rebuildGrid(this.denominatorRows, (body.Denominator as IndicatorGridRow[]) ?? []);
      this.headerForm.patchValue(value.Header ?? {}, { emitEvent: false });
      const rest = { ...body };
      delete rest.Numerator;
      delete rest.Denominator;
      this.bodyForm.patchValue(rest, { emitEvent: false });
      const days = body.DaysAtRiskVariable as DictTerm;
      this.refDateDaysOid = hasTerm(days) ? Number(days.OID) : 0;
      // Drafts first: the builder reads them when the restored conditions rebuild its tree
      this.conditionDrafts.set(stored.conditionDrafts ?? []);
      this.conditions.set(stored.conditions ?? []);
      this.restrictions.set(stored.restrictions ?? []);
      this.defaultFunctionFilter.set(
        this.initialFunctionFilter({
          TypeOfRule: this.ruleType(),
          SumVariable: body.SumVariable as DictTerm,
          DaysAtRiskVariable: body.DaysAtRiskVariable as DictTerm,
          TargetTable: body.TargetTable as DictTerm,
        })
      );
      this.headerConfirmed.set(stored.headerConfirmed === true);
      this.headerSubmitted = this.headerConfirmed() || stored.headerSubmitted === true;
      this.copied.set(stored.copied === true);
      // Settings needs a confirmed header (openSettings); the ngOnInit restore branch shows the sidebar.
      const settingsOpen = stored.settingsOpen === true && this.headerConfirmed();
      this.settingsOpen.set(settingsOpen);
      this.summaryOpen.set(!settingsOpen && stored.summaryOpen === true);
      this.applyType();
      this.headerForm.updateValueAndValidity({ emitEvent: false });
      this.commitHeader();
      (stored.headerTouched ?? []).forEach((name) => this.header(name)?.markAsTouched());
      (stored.settingsTouched ?? []).forEach((name) => this.body(name)?.markAsTouched());
      (stored.settingsDirty ?? []).forEach((name) => this.body(name)?.markAsDirty());
    } finally {
      // Defer resetting `patching` so that cm-dictionary `changed` events fired during the first
      // render cycle (when `@if (headerConfirmed())` creates new component instances and Angular
      // calls `writeValue` on each ControlValueAccessor) are suppressed. Without this, handlers
      // like `onCopyFromChange` / `onDaysChange` would fire spuriously, re-triggering HTTP calls
      // and clearing the restored Title.
      setTimeout(() => { this.patching = false; });
    }
  }
}
