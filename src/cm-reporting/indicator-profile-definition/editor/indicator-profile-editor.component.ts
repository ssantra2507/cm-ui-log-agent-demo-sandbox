import { CommonModule, Location } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  effect,
  signal,
  ChangeDetectionStrategy
} from '@angular/core';
import {
  AbstractControl,
  ReactiveFormsModule,
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormGroup,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalRef, BsModalService, ModalOptions } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { concat, forkJoin, from, of } from 'rxjs';
import { catchError, concatMap, map, toArray } from 'rxjs/operators';
import {
  AccessLog,
  AccessLogAction,
  DictFilter,
  DictTerm,
  Dictionary,
  IndicatorProfiles,
  IndicatorProfilesCrosstabVariables,
  IndicatorProfilesIndicator,
  IndicatorProfilesIndicatorRestrictions,
  MidasFunctions,
  SmarTrackCompileCrossTab,
} from 'projects/cm-midas-api';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { ModalResponseButton, Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { FormFooterComponent, FormHeaderComponent } from 'src/cm-core/layout/public_api';
import { DictlookupSelectValueComponent } from 'src/cm-core/modal/dictlookup-select-value/dictlookup-select-value.component';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { CrossTabFormData } from 'src/cm-model/crosstab-form';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import {
  IndicatorProfileDefinitionEntity,
  IndicatorProfileDefinitionStorageEntity,
  IndicatorProfilePanel,
} from 'src/cm-model/indicator-profile-definition';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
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
import { IndicatorProfileDefnService } from 'src/cm-services/reporting/indicator-profile-defn.service';
import { CrosstabSidebarComponent } from '../../indicator-landing/crosstab-sidebar/crosstab-sidebar.component';
import { CrosstabFreeTextModalComponent } from './crosstab-free-text-modal/crosstab-free-text-modal.component';
import { CrosstabGridComponent } from './crosstab-grid/crosstab-grid.component';
import { DisplayPropertiesPanelComponent } from './display-properties-panel/display-properties-panel.component';
import {
  DEFAULT_FONT_NAME,
  DEFAULT_FONT_SCRIPT,
  IndicatorFormatChange,
  IndicatorFormatDraft,
  encodeLegacyColor,
  formatFontSize,
  toIndicatorFormatDraft,
  valuesCaption,
  withBold,
} from './indicator-profile-format';
import { IndicatorsGridComponent } from './indicators-grid/indicators-grid.component';
import {
  ProfileDetailModalComponent,
  ProfileDetailResult,
} from './profile-detail-modal/profile-detail-modal.component';
import { SettingsPanelComponent } from './settings-panel/settings-panel.component';

/** Indicator row as the form holds it: the DTO members plus two UI-only members, stripped before save. */
type IndicatorRowValue = IndicatorProfilesIndicator & { __isLabel?: boolean; __prevOID?: number };

/** Free-text crosstab value cap — legacy `grdTextValues.MaxLength = 40` (`IndicatorProfileDefn.vb:555`). */
const TEXT_VALUE_MAX_LENGTH = 40;

/** The tab map `processInvalidSave` needs. This form has no tabs, so every field maps to one pseudo-tab. */
const PROFILE_TAB: { [key: number]: string } = { 0: 'Profile' };

/**
 * Legacy's shared duplicate-check handler (`IndicatorProfileDefn.vb:1519-1527` → `Utilities.vb:875-896`): a
 * dictionary column may hold each term once. Compared by OID, ignoring empty rows — the shared
 * `cv.noDuplicateValidator` counts every empty `{OID: 0}` row as a value, so two blank rows would read as a
 * duplicate of each other.
 */
const noDuplicateTerms =
  (key: string): ValidatorFn =>
  (control: AbstractControl): ValidationErrors | null => {
    const values = (control?.value ?? []) as Array<Record<string, { OID?: number }>>;
    const seen = new Set<number>();
    for (const row of values) {
      const oid = Number(row?.[key]?.OID ?? 0);
      if (oid > 0) {
        if (seen.has(oid)) {
          return { duplicates: true };
        }
        seen.add(oid);
      }
    }
    return null;
  };

const emptyTerm = (): DictTerm => ({ OID: 0, Name: '', Code: '' });

/** How long after a nested popup (Details) closes a picker's own close is still refused (withNestedPopupCloseGuard). */
const NESTED_POPUP_CLOSE_GUARD_MS = 500;

/** Description (`Name`) max length — raised to the loaded name's length for an opened non-MIDAS profile. */
const DESCRIPTION_MAX_LENGTH = 50;

/**
 * SmarTrack Reporting -> **Indicator Profile Definition** — the editor (`DINP`). Legacy:
 * `SmarTrackReporting/IndicatorProfileDefn.vb` on `Utilities/MaintenanceBaseForm.vb`.
 *
 * ### Shell
 * A full-width page (common-layout-pattern.md §8 Exception A) with no tabset: `cm-form-header` (title + tools —
 * Profile detail, Delete, Settings, Help) and `cm-form-footer` (Cancel → Save → Save & close), with three docked
 * side panels mounted at shell level as one flex sibling — Settings, Display properties and the reused
 * `cm-app-crosstab-sidebar` (`D-2`). One signal ({@link openPanel}) owns which panel is open, and only the
 * aggregate "a panel is open" is reported — one-directionally — into `SidebarCommentsService` through its existing
 * crosstab status pair, so `LayoutComponent` stays the single arbiter against Favorites (docked-sidebar-pattern,
 * CF-038: no `position: fixed`, no z-index).
 *
 * ### Pill & multi-record contract — copied from User/Role Definition
 * `:ProfileOID` is a real OID, or `new-<nonce>` (Create) / `dup-<src>-<nonce>` (Duplicate) riding the path
 * segment; the record key is appended to the pill key so each profile is its own pill; a successful save rewrites
 * the route so the pill stops being "new". See `user-definition.component.ts` for why each clause exists.
 *
 * ### The lock
 * `…Get` takes the lock and returns `LockID`/`LockMessage`. There is no inquiry code (`DINP` only), so contention
 * is handled **here**: an existing record is converted to read-only and the message is announced in a
 * one-per-session modal and a persistent bar; a new record is refused (`D-9`, legacy `HandleLockInfo`). Released on
 * every exit path through {@link cleanupPage} with `core/Unlock` (legacy's generic `LockRelease`).
 *
 * ### Round trip
 * The payload is spread over the record as loaded, so members this screen does not edit — `Product`, every
 * indicator's `SubHeading` (`D-27`) — reach IRIS unchanged; print formatting lives on the indicator rows' own
 * controls in legacy's encodings (CF-018); crosstab rows carry `DictionaryNumber` and their two nested value
 * lists explicitly (`D-28`, CF-016).
 */
@Component({
  selector: 'cm-app-indicator-profile-editor',
  standalone: true,
  templateUrl: './indicator-profile-editor.component.html',
  styleUrls: ['./indicator-profile-editor.component.scss'],
  imports: [
    CommonModule,
    ReactiveFormsModule,
    AlloyFormsModule,
    NgxSpinnerModule,
    CmCoreModule,
    FormHeaderComponent,
    FormFooterComponent,
    IndicatorsGridComponent,
    CrosstabGridComponent,
    SettingsPanelComponent,
    DisplayPropertiesPanelComponent,
    CrosstabSidebarComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class IndicatorProfileEditorComponent
  extends ModuleComponent<IndicatorProfileDefinitionEntity, IndicatorProfileDefinitionStorageEntity>
  implements OnInit, AfterViewInit, OnDestroy
{
  readonly helpTopic = 'Indicator_Profile_Definition';
  readonly textValueMaxLength = TEXT_VALUE_MAX_LENGTH;

  protected readonly openPanel = signal<IndicatorProfilePanel>(null);
  /** The row the open Display-properties / Crosstab panel describes — held by reference, so a reorder keeps it. */
  protected readonly panelRow = signal<UntypedFormGroup | null>(null);
  /** Latest invalid entry the Display-properties panel reported — saved with the pill. */
  protected propertiesDraft: IndicatorFormatDraft | null = null;
  /** A restored draft handed back to the panel when it reopens on pill restore. */
  protected readonly propertiesDraftInput = signal<IndicatorFormatDraft | null>(null);
  /** Crosstab Variable OIDs whose selected-values list is expanded — `CrosstabGridComponent`'s own local state,
   *  which would otherwise reset on every pill round-trip since that panel is torn down and recreated. */
  protected crosstabExpandedOIDs: number[] = [];
  protected readonly anyPanelOpen = computed(() => this.openPanel() !== null);

  /** Only present while `openPanel() === 'crosstab-list'` — used to check its local free-text error state on close. */
  @ViewChild(CrosstabGridComponent) private crosstabGrid?: CrosstabGridComponent;
  /** Only present while `openPanel() === 'settings'` — used to check its inline error state on toggle (AB#1783045). */
  @ViewChild(SettingsPanelComponent) private settingsPanel?: SettingsPanelComponent;
  /** Only present while `openPanel() === 'properties'` — used to check its inline error state on toggle (AB#1783045). */
  @ViewChild(DisplayPropertiesPanelComponent) private displayPropertiesPanel?: DisplayPropertiesPanelComponent;

  protected readonly readOnly = signal(false);
  /**
   * Matches the live prototype (`ux-research…/indicator-profile-definition`), not the originally-built
   * auto-popped "Profile detail" modal: a new/duplicate record shows Description/Code/Profile title/Copy from
   * **inline** in the header, with the Indicators/Crosstab cards greyed out, until Confirm. An existing record is
   * always confirmed. The modal (`openProfileDetail`) remains the way to re-edit these fields afterward.
   */
  protected readonly headerConfirmed = signal(true);
  /** Copy From picked in the *inline* (unconfirmed) header — applied on Confirm, not on pick. */
  protected readonly copyFromDraft = signal<DictTerm | null>(null);
  /** Code is always editable unless the form is read-only — its validators (required, characters, duplicate) guard it. */
  protected readonly codeEditable = computed(() => !this.readOnly());
  // `cm-dictionary`'s own `[dictionary]` input is the DictionaryEnum KEY name (CommonDictionaryComponent does
  // `dictionaryList[this.dictionary]`, i.e. `DictionaryEnum['IndicatorProfiles']`, to resolve the actual
  // `IndicatorProfiles_137` string the server needs) — passing `DictionaryEnum.IndicatorProfiles` itself hands
  // it that resolved VALUE as the key, which has no match and 500s. The literal key is what every other
  // dictionary field in this file (`indicators-grid`'s `dictionary = 'SmarTrackRules'`,
  // `profile-detail-modal`'s `dictionary = 'IndicatorProfiles'`) already uses.
  readonly copyFromDictionary = 'IndicatorProfiles';
  readonly copyFromFilter = DictFilter.IndicatorProfileDefnRuleType;
  protected readonly lockMessage = signal('');
  protected readonly saveInFlight = signal(false);
  protected readonly indicatorArrayError = signal<'' | 'noIndicators' | 'labelsOnly'>('');
  protected readonly profileOIDSignal = signal(0);
  /** Bumped on every form value change so the header/badge `computed()`s re-read the form. */
  private readonly formTick = signal(0);

  protected readonly crosstabTitle = signal('Values for');
  protected readonly crosstabLookupID = signal('');
  /** Every crosstab variable currently valid for the selected indicators — the checklist's full set. */
  protected readonly availableCrosstabVariables = signal<DictTerm[]>([]);
  /** Crosstab variable OID → DictionaryNumber (0 = free text), see loadCrosstabVariableTypes. */
  protected readonly crosstabVariableTypes = signal<ReadonlyMap<number, number>>(new Map());

  /**
   * Delete: record-loaded (a real, persisted OID) AND editable (`common-layout-pattern.md` §4 — a
   * `computed()`, invoked with parens). Not shown for an unsaved Create/Duplicate (`profileOIDSignal() === 0`,
   * matching legacy — AB#1783028 comment 1), but appears as soon as that record's first Save gives it a real
   * OID, same as a profile reached by Open. {@link profileOIDSignal} (not the load-time-only
   * `enteredViaOpen`) so this reacts to the save, not just the route the user arrived on.
   */
  protected readonly showDeleteButton = computed(() => this.profileOIDSignal() > 0 && !this.readOnly());

  protected readonly headerTitle = computed(() => {
    this.formTick();
    const name = `${this.theForm?.get('Name')?.value ?? ''}`.trim();
    return name || this.newRecordLabel();
  });

  protected readonly headerCode = computed(() => {
    this.formTick();
    return `${this.theForm?.get('Code')?.value ?? ''}`;
  });

  protected readonly headerProfileTitle = computed(() => {
    this.formTick();
    return `${this.theForm?.get('ProfileTitle')?.value ?? ''}`;
  });

  /** `D-19`: legacy's `Co&mments+` suffix (`:752-757`) becomes a dot on the Settings button. */
  protected readonly hasSettingsContent = computed(() => {
    this.formTick();
    const comments = `${this.theForm?.get('Comments')?.value ?? ''}`;
    return comments.replace(String.fromCharCode(4), '').trim() !== '' ||
      this.theForm?.get('ShowConfidentialityStatement')?.value === true;
  });

  protected readonly nameInvalid = computed(() => {
    this.formTick();
    return !!this.theForm?.get('Name')?.invalid;
  });

  protected readonly codeInvalid = computed(() => {
    this.formTick();
    return !!this.theForm?.get('Code')?.invalid;
  });
  protected readonly titleInvalid = computed(() => {
    this.formTick();
    return !!this.theForm?.get('ProfileTitle')?.invalid;
  });

  /** Special-character errors show while typing; Required still waits for a Confirm attempt. */
  protected showHeaderError(field: 'Name' | 'Code' | 'ProfileTitle'): boolean {
    this.formTick();
    const ctrl = this.theForm?.get(field);
    return !!ctrl?.hasError('invalidCacheCharacters') || (!!ctrl?.invalid && this.submittedInvalid);
  }

  protected headerFieldError(field: 'Name' | 'Code' | 'ProfileTitle'): string {
    const errors = this.theForm?.get(field)?.errors;
    if (errors?.required) {
      return 'Required';
    }
    if (errors?.invalidCacheCharacters) {
      return `Cannot contain ${errors.invalidCacheCharacters}`;
    }
    return '';
  }

  /**
   * AB#1783026: whether the Code control's *current* value is actually flagged as a duplicate —
   * distinct from the raw {@link codeDuplicateFound} signal, which stays `true` until the *next* blur
   * resolves even after the value changes out from under it. Without this, applying a different
   * (valid) Code from the "Indicator profile detail" modal (`applyProfileDetail`) left the inline
   * header still showing "Code already exists" for a value that was never actually re-checked as a
   * duplicate — `duplicateCodeValidator` itself already self-clears correctly on a value mismatch
   * (`theForm.get('Code')?.invalid` goes `false`), the template just wasn't reading that, it was
   * reading the raw signal directly. Reactive to `theForm` changes via `formTick`, matching
   * `codeInvalid`/`nameInvalid`.
   */
  protected readonly codeHasDuplicateError = computed(() => {
    this.formTick();
    return !!this.theForm?.get('Code')?.hasError('duplicateCode');
  });

  /** Name the duplicate warning was already accepted for — don't re-prompt for the same name. */
  private acceptedDuplicateName = '';

  /** Description max length — 50, or an opened non-MIDAS profile's loaded name length; see applyDescriptionMaxLength. */
  protected readonly descriptionMaxLength = signal<number>(DESCRIPTION_MAX_LENGTH);

  /** Character counters for the inline (unconfirmed) header — matches the prototype's `0/80`/`0/60` display. */
  protected readonly nameLength = computed(() => {
    this.formTick();
    return `${this.theForm?.get('Name')?.value ?? ''}`.length;
  });

  protected readonly profileTitleLength = computed(() => {
    this.formTick();
    return `${this.theForm?.get('ProfileTitle')?.value ?? ''}`.length;
  });

  private profileOID = 0;
  private copyFromOID = 0;
  private newNonce = 0;
  private dupNonce = 0;
  private isNewRecord = false;
  private lockId = 0;
  private lockMessageShown = false;
  private loaded = false;
  /** A Code reserved with `CodeAutoAssign` for a new record and not yet committed by a save. */
  private reservedCode = '';
  /** AB#1783026: same inline duplicate-Code check as `profile-detail-modal`'s own, applied here too —
   * the auto-generated Code from {@link ensureCodeReserved} is editable (`codeEditable()`) as soon as a
   * Description exists, and overwriting it with an existing profile's Code needs the same validation
   * whether that happens in this inline header or the re-edit modal. See `duplicateCodeValidator`'s own
   * doc for why this is a signal rather than a bare boolean. */
  protected readonly codeDuplicateFound = signal(false);
  /** The Code value {@link codeDuplicateFound} was computed for — see `duplicateCodeValidator`. */
  private lastCheckedCode = '';
  /**
   * True while `onCodeBlur`'s duplicate-check HTTP call is in flight. `confirmHeader` checks this
   * itself, not just the Confirm button's `[disabled]` binding — the button being visually disabled
   * doesn't stop a click that reaches the handler some other way (Enter-to-submit, a scripted/test
   * call, or simply a click dispatched before change detection has re-rendered `[disabled]`) from
   * confirming the header against stale (still-false) `codeDuplicateFound` data.
   */
  protected readonly codeCheckInFlight = signal(false);
  /** The record as loaded — the base every save payload is spread over. */
  private loadedProfile: IndicatorProfiles | null = null;
  private lastCrossTabStatus = false;
  /** CF-032: captured as the FIRST line of ngOnDestroy, before teardown closes the panel. */
  private panelSnapshot: { panel: IndicatorProfilePanel; index: number; draft?: IndicatorFormatDraft | null } = {
    panel: null,
    index: -1,
  };
  /** A panel a pill restore asked to reopen, applied once the rows exist. */
  private pendingPanel: { panel: IndicatorProfilePanel; index: number; propertiesDraft?: IndicatorFormatDraft | null } | null =
    null;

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
    private readonly profileService: IndicatorProfileDefnService,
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
      CMFunctionsTree.IndicatorProfileDefn,
      helpService,
      toastService
    );
    this.formName = 'Indicator Profile Definition';

    // One-directional (docked-sidebar-pattern): this form's panel state OUT, never Favorites state back in.
    // Must be in the constructor — effect() in ngOnInit throws NG0203.
    effect(() => this.sidebarCommentService.setCrossTabSidebarStatus(this.anyPanelOpen()));
  }

  // ---------------------------------------------------------------------------
  // Form construction
  // ---------------------------------------------------------------------------

  /**
   * Root controls + the three child collections. Called once from the base constructor (this method only uses
   * the base's `fb`/`customValidators`, which already exist then). Rules and their authority:
   * - `Name` (Description): required — legacy `SetMandatory(dicDesc, True)` (:81); 80 max — `MaintenanceBaseForm.vb:487`;
   *   IRIS-illegal characters — codebase standard (`D-30`).
   * - `Code`: required; `D-30` IRIS characters. Server auto-assigns on Confirm for new records via
   *   `ensureCodeReserved`; user may also type manually when `codeEditable()` is true. AB#1783026: also
   *   carries a true inline duplicate check (`duplicateCodeValidator`, checked on blur — `onCodeBlur`) —
   *   overwriting the auto-assigned Code with an existing one needs the same validation `profile-detail-
   *   modal`'s own Code field got, since this field is editable the same way once a Description exists.
   * - `ProfileTitle`: 60 max (:612); `Comments`: 240 max (:649); both + `D-30`.
   * - grids: see the row builders; array-level duplicates per legacy's shared handler (:1519-1527).
   */
  protected override getReactiveForm(): UntypedFormGroup {
    const cv = this.customValidators;
    return this.fb.group({
      Name: ['', [Validators.required, cv.noInvalidCacheCharacters(), Validators.maxLength(DESCRIPTION_MAX_LENGTH)]],
      Code: ['', [Validators.required, cv.noInvalidCacheCharacters(), Validators.maxLength(15), this.duplicateCodeValidator()]],
      ProfileTitle: ['', [cv.noInvalidCacheCharacters(), Validators.maxLength(60)]],
      // Custom maxlength validator strips the leading chr(4) that cm-comment prepends for secure
      // comments before counting, preventing false "over limit" errors on reopen.
      Comments: ['', [cv.noInvalidCacheCharacters(), (ctrl: AbstractControl) => {
        const raw = `${ctrl.value ?? ''}`;
        const len = (raw.charCodeAt(0) === 4 ? raw.substring(1) : raw).length;
        return len > 240 ? { maxlength: { requiredLength: 240, actualLength: len } } : null;
      }]],
      ShowConfidentialityStatement: [false],
      // Inline header's Copy From pick (applied on Confirm) — in the form, like Worklist Rule Definition's own
      // CopyFrom, so it rides the pill's formValue round trip. Not part of the save payload (built field by field).
      CopyFrom: [null as DictTerm | null],
      Indicator: this.fb.array([]),
      CrosstabVariables: this.fb.array([], [noDuplicateTerms('CrosstabVariable')]),
      IndicatorRestrictions: this.fb.array([], [noDuplicateTerms('IndicatorRestrictions')]),
    });
  }

  /** No tabs: every control maps to the one pseudo-tab, so `processInvalidSave` raises its toast. */
  protected override getTabReferences(): { ByField; ByTab? } {
    const byField: Record<string, number> = {};
    if (!this.theForm) {
      return { ByField: byField };
    }
    const names = new Set<string>(Object.keys(this.theForm.controls));
    ['Indicator', 'CrosstabVariables', 'IndicatorRestrictions'].forEach((arrayName) => {
      this.array(arrayName).controls.forEach((row) =>
        Object.keys((row as UntypedFormGroup).controls ?? {}).forEach((name) => names.add(name))
      );
    });
    names.forEach((name) => (byField[name] = 0));
    return { ByField: byField };
  }

  /** Required by `ModuleComponent`. The payload is composed explicitly ({@link buildPayload}); nothing to tidy. */
  protected cleanUpForm(): void {
    // Intentionally empty.
  }

  protected array(name: string): UntypedFormArray {
    return this.theForm?.get(name) as UntypedFormArray;
  }

  protected get indicators(): UntypedFormArray {
    return this.array('Indicator');
  }

  protected get crosstabs(): UntypedFormArray {
    return this.array('CrosstabVariables');
  }

  protected get restrictions(): UntypedFormArray {
    return this.array('IndicatorRestrictions');
  }

  /**
   * One Indicators row. Legacy's eight `DependentFields` (:906-913) plus `SubHeading`, which legacy's own form
   * never maps (`D-27`) and which is carried here only so it is echoed back unchanged. A **label row** has no
   * dictionary term (OID 0) — legacy writes its text to both column 0 and the hidden `LabelText` (:1263) and flips
   * the cell to free text (:1157); here the mandatory rule moves from the term to the text.
   */
  private buildIndicatorRow(value: IndicatorRowValue): UntypedFormGroup {
    const cv = this.customValidators;
    const oid = Number(value?.Indicator?.OID ?? 0) || 0;
    const isLabel =
      value?.__isLabel === true || (value?.__isLabel === undefined && oid === 0 && !!(value?.LabelText || value?.Indicator?.Name));
    const labelText = isLabel ? `${value?.LabelText || value?.Indicator?.Name || ''}` : `${value?.LabelText ?? ''}`;

    const row = this.fb.group({
      // Validators.required too: clearing the lookup sets null, which dictionaryRequiredValidator lets through.
      Indicator: [
        isLabel ? emptyTerm() : value?.Indicator ?? emptyTerm(),
        isLabel ? [] : [Validators.required, cv.dictionaryRequiredValidator()],
      ],
      // NonNegativeInteger + MaxLength 2 (resx col 1). A String on the wire, not a number (ServerClasses.vb:3438).
      LinesToSkip: [`${value?.LinesToSkip ?? ''}`, [cv.nonNegativeInteger(), Validators.maxLength(2)]],
      LabelText: [
        labelText,
        isLabel
          ? [Validators.required, cv.noInvalidCacheCharacters(), Validators.maxLength(60)]
          : [cv.noInvalidCacheCharacters()],
      ],
      // The five machine-written formatting columns: no validators — they must accept legacy's own values.
      FontName: [`${value?.FontName ?? ''}`],
      FontStyle: [`${value?.FontStyle ?? ''}`],
      FontSize: [`${value?.FontSize ?? ''}`],
      Color: [`${value?.Color ?? ''}`],
      FontScript: [`${value?.FontScript ?? ''}`],
      SubHeading: [`${value?.SubHeading ?? ''}`],
      __isLabel: [isLabel],
      __prevOID: [isLabel ? 0 : value?.__prevOID ?? oid],
    });

    if (!isLabel) {
      this.subSink.sink = row.get('Indicator').valueChanges.subscribe(() => this.onIndicatorChanged(row));
    }
    return row;
  }

  /**
   * One Crosstab Variables row: the master's term, its `DictionaryNumber` discriminator **carried explicitly**
   * (`D-28` — legacy writes it back only incidentally, :1221), and the two mutually exclusive detail lists as
   * nested `FormArray`s (CF-016) — reached in legacy only through the dependent-data engine.
   */
  private buildCrosstabRow(value: IndicatorProfilesCrosstabVariables): UntypedFormGroup {
    const cv = this.customValidators;
    const row = this.fb.group({
      CrosstabVariable: [value?.CrosstabVariable ?? emptyTerm()],
      DictionaryNumber: [Number(value?.DictionaryNumber ?? 0) || 0],
      DictionaryValues: this.fb.array(
        (value?.DictionaryValues ?? []).map((item) => this.fb.group({ DictionaryValue: [item?.DictionaryValue ?? emptyTerm()] }))
      ),
      TextValues: this.fb.array(
        (value?.TextValues ?? []).map((item) =>
          this.fb.group({
            TextValue: [`${item?.TextValue ?? ''}`, [cv.noInvalidCacheCharacters(), Validators.maxLength(TEXT_VALUE_MAX_LENGTH)]],
          })
        )
      ),
    });
    // Only a real change of variable resets the row: a control re-emitting the same term must not wipe its values.
    let lastOID = Number(value?.CrosstabVariable?.OID ?? 0) || 0;
    this.subSink.sink = row.get('CrosstabVariable').valueChanges.subscribe((term: DictTerm) => {
      const oid = Number(term?.OID ?? 0) || 0;
      if (oid === lastOID) {
        return;
      }
      lastOID = oid;
      this.onCrosstabVariableChanged(row);
    });
    return row;
  }

  private buildRestrictionRow(value: IndicatorProfilesIndicatorRestrictions): UntypedFormGroup {
    return this.fb.group({ IndicatorRestrictions: [value?.IndicatorRestrictions ?? emptyTerm()] });
  }

  /** Reflects a record (or a stored raw form value) onto the form, without emitting change events. */
  private patchForm(profile: IndicatorProfiles): void {
    this.theForm.patchValue(
      {
        Name: profile?.Name ?? '',
        Code: profile?.Code ?? '',
        ProfileTitle: profile?.ProfileTitle ?? '',
        // Strip \r (Windows CRLF → LF so maxlength counts match what the user sees), any trailing
        // newline returned on reload, and the
        // leading chr(4) IRIS prepends for secure comments — same operation as prepCommentForSave
        // on the save path, applied here on load so the counter and validator agree on length.
        Comments: ((s: string) => s.charCodeAt(0) === 4 ? s.substring(1) : s)(
          (profile?.Comments ?? '').replace(/\r/g, '').replace(/\n+$/, '')
        ),
        ShowConfidentialityStatement: profile?.ShowConfidentialityStatement === true,
      },
      { emitEvent: false }
    );
    this.replaceRows(this.indicators, (profile?.Indicator ?? []).map((row) => this.buildIndicatorRow(row)));
    this.replaceRows(this.crosstabs, (profile?.CrosstabVariables ?? []).map((row) => this.buildCrosstabRow(row)));
    this.replaceRows(
      this.restrictions,
      (profile?.IndicatorRestrictions ?? []).map((row) => this.buildRestrictionRow(row))
    );
    if (this.readOnly()) {
      // CF-014: rows are rebuilt after any earlier disable, so disable again now they exist.
      this.theForm.disable({ emitEvent: false });
    }
    this.applyDescriptionMaxLength();
    this.formTick.update((n) => n + 1);
  }

  /**
   * Description's max length: 50 for Create/Duplicate (`isNewRecord`) always. For Open/Edit of an existing
   * record, the limit is whatever is greater of 50 and the length of the name it actually loaded with
   * (55 → 55, 65 → 65), never below 50 — purely length-based, with no `Product`/`Code` distinction (AB#1806448:
   * an earlier version gated this on `Product === 'MIDAS'`/`Code` starting `DV-`, but the formal requirement is
   * simply "an existing profile's already-saved title", regardless of origin — and `Product` isn't a reliable
   * signal anyway: confirmed live against the FQA database that real DataVision-coded profiles come back with
   * `Product: "MIDAS"`). Taken from the loaded profile, not the form, so it doesn't shrink as the user edits.
   * Required and the IRIS-illegal-character check stay on regardless.
   */
  private applyDescriptionMaxLength(): void {
    // Trimmed: a stored name can carry trailing spaces the user never sees (cm-text trims them too), which would
    // otherwise leave room for that many extra characters (e.g. 55 shown, 63 allowed).
    const loadedNameLength = `${this.loadedProfile?.Name ?? ''}`.trim().length;
    const limit = this.isNewRecord ? DESCRIPTION_MAX_LENGTH : Math.max(DESCRIPTION_MAX_LENGTH, loadedNameLength);
    this.descriptionMaxLength.set(limit);
    const name = this.theForm.get('Name');
    name?.setValidators([Validators.required, this.customValidators.noInvalidCacheCharacters(), Validators.maxLength(limit)]);
    name?.updateValueAndValidity({ emitEvent: false });
  }

  /**
   * Ratchets the Description limit DOWN to match a shorter length — never up, and never below
   * DESCRIPTION_MAX_LENGTH. `candidate` may be a raw current-value length (from `applyProfileDetail`, after
   * the modal applies a shortened Name) or an already-computed limit being restored verbatim (from
   * `assignDataFromStorage`'s stored `descriptionMaxLength`) — `Math.max` makes both safe, since a real
   * limit is always already ≥ DESCRIPTION_MAX_LENGTH.
   *
   * Two callers, same reason: a value that's already been ratcheted down must not spring back up to the
   * original loaded length when something *else* recomputes the ceiling from scratch — `applyProfileDetail`
   * re-opening the "Indicator profile detail" modal (its own ratchet in `profile-detail-modal.component.ts`
   * only protects one continuous session inside that modal), and a pill round-trip across module navigation,
   * whose `patchForm` → `applyDescriptionMaxLength` recomputes from `loadedProfile` (the original, unratcheted
   * server value) with no idea a prior Apply already shortened it (AB#1806448, requirement 3c: "the user can
   * only retain or reduce the original title length, not increase it").
   */
  private ratchetDescriptionMaxLengthDown(candidate: number): void {
    const ratchetedLimit = Math.max(DESCRIPTION_MAX_LENGTH, candidate);
    if (ratchetedLimit < this.descriptionMaxLength()) {
      this.descriptionMaxLength.set(ratchetedLimit);
      const name = this.theForm.get('Name');
      name?.setValidators([
        Validators.required,
        this.customValidators.noInvalidCacheCharacters(),
        Validators.maxLength(ratchetedLimit),
      ]);
      name?.updateValueAndValidity({ emitEvent: false });
    }
  }

  private replaceRows(array: UntypedFormArray, rows: UntypedFormGroup[]): void {
    while (array.length) {
      array.removeAt(0, { emitEvent: false });
    }
    rows.forEach((row) => array.push(row, { emitEvent: false }));
    array.updateValueAndValidity({ emitEvent: false });
  }

  // ---------------------------------------------------------------------------
  // Lifecycle
  // ---------------------------------------------------------------------------

  ngOnInit(): void {
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    if (!this.restoreModalDefaults) {
      this.guardDictionaryLookupsOnThisPage();
    }
    this.functionCode = (this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions) ?? MidasFunctions.DINP;

    // `:ProfileOID` is a real OID, or a per-click nonce baked in by the landing page's Create/Duplicate
    // (`new-<nonce>` / `dup-<src>-<nonce>`) — a plain path segment, see the class doc.
    const raw = this.route.snapshot.paramMap.get('ProfileOID') ?? '0';
    const newMatch = /^new-(\d+)$/.exec(raw);
    const dupMatch = /^dup-(\d+)-(\d+)$/.exec(raw);
    this.profileOID = newMatch || dupMatch ? 0 : Number(raw) || 0;
    this.newNonce = newMatch ? Number(newMatch[1]) || 0 : 0;
    this.copyFromOID = dupMatch ? Number(dupMatch[1]) || 0 : 0;
    this.dupNonce = dupMatch ? Number(dupMatch[2]) || 0 : 0;
    if (this.copyFromOID > 0) {
      // Arrived via the grid row's own Duplicate button — that already fixed the source profile server-side
      // (`loadProfile`'s `…Copy` call below). The inline header's Copy From field is for manually picking a
      // source on a blank Create; here it would just let the user silently pick a *different* source out
      // from under an already-in-flight duplicate, so it stays locked (`setDisabledState` via `cm-dictionary`'s
      // `ControlValueAccessor`) showing the one source Duplicate already chose.
      this.theForm.get('CopyFrom')?.disable({ emitEvent: false });
    }
    this.isNewRecord = this.profileOID === 0;
    this.profileOIDSignal.set(this.profileOID);
    this.headerConfirmed.set(!this.isNewRecord);

    // CF-030: a non-patient screen must drop any patient a previous pill left in the service.
    this.patientService.clearPatient();

    // theData must exist before anything can prompt — the base cancelForm needs theForm AND theData.
    this.theData = this.theData ?? { OID: this.profileOID };

    this.initializePageTracking();

    this.subSink.sink = this.theForm.valueChanges.subscribe(() => {
      this.formTick.update((n) => n + 1);
      if (this.indicatorArrayError() && this.hasRealIndicator()) {
        this.indicatorArrayError.set('');
      }
    });

    // `txtCode_Validated` (`MaintenanceBaseForm.vb:542-554`): editing Code away from the auto-assigned value
    // frees that reservation server-side. Legacy's own comment calls repeated cancels harmless ("does not
    // decrement the value... multiple unassigns will therefore just do this several times"), so a plain
    // `valueChanges` (vs. legacy's blur/Validated timing) is a safe, simpler equivalent.
    this.subSink.sink = this.theForm.get('Code')?.valueChanges.subscribe((value) => {
      if (this.reservedCode && `${value ?? ''}` !== this.reservedCode) {
        const stale = this.reservedCode;
        this.reservedCode = '';
        this.profileService.cancelReservedCode(stale).subscribe({ error: () => undefined });
      }
    });

    // The crosstab panel's own X / close goes through the shared status — follow a true -> false transition
    // only (a subscription replays the current value, which must not close a panel a pill restore reopened).
    this.subSink.sink = this.sidebarCommentService.getCrossTabSidebarStatus().subscribe((status) => {
      if (this.lastCrossTabStatus && !status && this.openPanel() !== null) {
        this.closePanel();
      }
      this.lastCrossTabStatus = status;
    });

    // Favorites toggler while a panel is open: LayoutComponent turns the click into a close REQUEST. The
    // crosstab panel honours it itself (and then reports status false); the other two are this form's.
    this.subSink.sink = this.sidebarCommentService.crossTabCloseRequest$.subscribe(() => {
      if (this.openPanel() !== 'crosstab') {
        this.closePanel();
      }
    });

    this.loadSecureCommentSettings();

    if (!this.loaded) {
      this.loadProfile();
    } else {
      // A pill round-trip: the form came back from storage. The session crosstab node is per SESSION, not per
      // pill, so another profile's pill may have rebuilt it — rebuild it for this profile's indicators.
      this.rebuildCrosstabSession();
      this.restorePendingPanel();
    }
  }

  override ngAfterViewInit(): void {
    super.ngAfterViewInit();
  }

  /**
   * The lock is released only when the page is torn down for good (`pageCleanup`); a pill switch keeps it, the
   * way a legacy MDI child left in the background keeps its lock. A logout releases it.
   */
  override ngOnDestroy(): void {
    this.restoreModalDefaults?.();
    this.restoreModalDefaults = undefined;
    // CF-032: snapshot the open panel BEFORE anything below closes it.
    this.panelSnapshot = { panel: this.openPanel(), index: this.panelRowIndex(), draft: this.propertiesDraft };
    if (!this.pageCleanup && !this.authenticationService.isUserLoggedIn()) {
      this.releaseLock();
      this.releaseReservedCode();
    }
    // The crosstab status and details are root-level BehaviorSubjects shared with the Indicators screen;
    // leaving them set would carry this panel into whichever screen loads next.
    this.sidebarCommentService.setCrossTabSidebarStatus(false);
    this.sidebarCommentService.setCrossTabDetails(null);
    super.ngOnDestroy();
  }

  /**
   * Pill label before the copy source loads (`D-31`, reversed 2026-10-09 to match the live prototype): once
   * `…Copy` returns, `record.Name` is non-empty (`Copy of <source>`, see {@link applyCopyFrom}) and every
   * `record.Name || this.newRecordLabel()` fallback picks that up instead — this is only the brief placeholder.
   */
  private newRecordLabel(): string {
    return this.copyFromOID > 0 ? 'Duplicate Profile' : 'New Profile';
  }

  protected initializePageTracking(): void {
    // The record key is appended so this editor NEVER shares a componentKey with the landing pill (`DINP`).
    // A Favorites/mega-menu launch carries no nonce and resolves to the plain `new` key.
    const recordKey =
      this.profileOID > 0
        ? `${this.profileOID}`
        : this.copyFromOID > 0
        ? `new-copy-${this.copyFromOID}-${this.dupNonce}`
        : this.newNonce > 0
        ? `new-${this.newNonce}`
        : 'new';
    const componentKey = `${this.moduleFunction.GetPillKey(this.functionCode, 0, 0, 0)}|${recordKey}`;
    // The stripped router URL, not routeArr.join('/') — DefaultRoute ends in '/' and joining doubles the slash.
    const route = this.router.url.split('?')[0].split('#')[0];

    const fromStorage = this.getOrInitializePill({
      Name: this.formName,
      Description: this.profileOID > 0 ? '' : this.newRecordLabel(),
      Route: route,
      componentKey,
    });

    if (fromStorage) {
      const stored = this.getStoredData();
      if (stored) {
        this.AccessLogID = stored.accessLogID;
        this.isDirty = stored.isDirty;
        this.submittedInvalid = stored.submittedInvalid ?? false;
        this.invalidTabAndFields = stored.invalidTabAndFields ?? this.invalidTabAndFields;
        this.assignDataFromStorage(stored);
      }
    }

    this.updateMyFooter({
      componentKey,
      description: this.loadedProfile?.Name || (this.profileOID > 0 ? '' : this.newRecordLabel()),
    });

    // Access on first open only; a pill restore is not a new access. AB#1778958: a new profile writes no row on open
    // (and none on Cancel); its first save writes the Create.
    if (!fromStorage && !this.isNewRecord) {
      this.postIndicatorProfileAccessLog(AccessLogAction.Access, this.theData);
    }

    // CF-005: the pill "X" runs the same path as Cancel.
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.theForm, this.theData, this.accessLog, event.closeDirtyForm);
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Loading
  // ---------------------------------------------------------------------------

  /**
   * Loads the record and takes its lock. Create calls `…Get(0)` for its server-side side effect (it resets the
   * session crosstab node and returns null by design); Duplicate additionally fetches the source's whole graph
   * with `…Copy` (`D-14`) and merges it over the blank record ({@link applyCopyFrom}). The Code is deliberately
   * **not** reserved here — only once Description is actually provided and Confirm is clicked
   * ({@link confirmHeader}), not the moment a blank "Create profile" page loads.
   */
  private loadProfile(): void {
    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    const target = this.profileService.get(this.profileOID, this.functionCode);
    const source = this.copyFromOID > 0 ? this.profileService.copy(this.copyFromOID) : of(null as IndicatorProfiles | null);

    this.subSink.sink = forkJoin({ target, source }).subscribe({
      next: ({ target: profile, source: copy }) => {
        this.spinner?.hide();

        if (!this.handleLockInfo(profile)) {
          this.releaseReservedCode();
          return;
        }

        if (!this.isNewRecord && !profile) {
          // Legacy dereferences a missing profile and throws (:739-749); say so instead.
          this.showBlockingMessage('Indicator Profile', 'This profile no longer exists. It may have been deleted.', true);
          return;
        }

        const blank: IndicatorProfiles = profile ?? { OID: 0, LockID: this.lockId, LockMessage: '' };
        const record = copy ? this.applyCopyFrom(blank, copy, this.profileService.takeDuplicateSourceName()) : { ...blank };
        if (this.isNewRecord) {
          record.Code = this.reservedCode;
        }

        this.loadedProfile = record;
        this.theData = { OID: this.profileOID, LockID: this.lockId, profile: record };
        this.patchForm(record);
        this.theForm.markAsPristine();
        this.loaded = true;
        this.updateMyFooter({ description: record.Name || this.newRecordLabel() });

        // AB#1783026: Duplicate pre-fills Description ("Copy of <source>", applyCopyFrom above) before
        // the user touches anything — ensureCodeReserved's own "reserve once a Description exists"
        // rule is already satisfied the instant this loads, so reserve now rather than waiting for a
        // blur that may never happen (there's no reason to touch an already-correct Description) or
        // Confirm (which would otherwise be the first time Code shows anything at all). Scoped to the
        // copy branch specifically — a plain Create's Description is genuinely blank at this point, and
        // ensureCodeReserved itself has no Description-emptiness check of its own to fall back on.
        if (copy) {
          this.ensureCodeReserved();
        }

        // The session crosstab node is per-SESSION, not per-record — rebuild it for this profile's indicators
        // on every load (plain Open included), not only when `…Copy` ran. Without this, Open never populated
        // `availableCrosstabVariables`, so the checklist stayed empty even though the saved rows had patched in.
        this.rebuildCrosstabSession();
        this.cd?.detectChanges();
      },
      error: () => {
        this.spinner?.hide();
        this.releaseReservedCode();
        this.toastService.genericToast('The profile could not be loaded', 'Try again, or contact support.', 'error');
      },
    });
  }

  /**
   * Legacy's `HandleLockInfo` for this form (`D-9`). Contention converts an existing record to read-only **and
   * says so** — forcing read-only without surfacing `LockMessage` is CF-024's silent degrade — and refuses a new
   * record outright, because a read-only blank form is useless ("Data cannot be entered at this time.").
   * @returns false when the load must be abandoned.
   */
  private handleLockInfo(profile: IndicatorProfiles | null): boolean {
    this.lockId = profile?.LockID ?? 0;
    const message = `${profile?.LockMessage ?? ''}`;
    if (!message) {
      return true;
    }
    this.lockMessage.set(message);

    if (this.profileOID === 0) {
      this.showBlockingMessage('Record is Locked', `${message}\n\nData cannot be entered at this time.`, true);
      return false;
    }

    this.setReadOnly(true);
    if (!this.lockMessageShown) {
      this.lockMessageShown = true;
      this.showBlockingMessage('Record is Locked', `${message}\n\nFunction will be converted to Inquiry mode.`);
    }
    return true;
  }

  private setReadOnly(readOnly: boolean): void {
    this.isInquiryMode = readOnly;
    this.readOnly.set(readOnly);
    if (readOnly) {
      this.theForm?.disable({ emitEvent: false });
    }
  }

  /**
   * Legacy's Copy From contract (`dicCopyFrom_Validated`, :1449-1517): the source's whole graph, keeping this
   * record's own identity and lock. `…Copy` already returns `OID` 0 and blank `Name`/`Code`; `Code` stays blank
   * (server-allocated, `D-20`). `Name` is pre-filled `Copy of <source>` — matching the live prototype, not
   * legacy's blank Name — capped to the field's real (legacy-verified) 80-char max, not the prototype's
   * mismeasured 100 (`D-13`'s same pattern: the prototype's own lengths are not authoritative). Still editable
   * before Confirm, so the user can overwrite it. `DateLastUpdate`/`UpdateBy` are server-set on save and never
   * sent (legacy sends them empty).
   *
   * `sourceName` is the source's name from BEFORE the copy — `…Copy`'s own response has already blanked
   * `source.Name` by the time it gets here, so a caller that only has the (blanked) copy response must pass
   * the name in separately (`loadProfile`'s route-based Duplicate reads it off
   * `IndicatorProfileDefnService.takeDuplicateSourceName`; `runCopyFrom`'s inline Copy From field already has
   * the un-blanked `DictTerm.Name` to pass).
   */
  private applyCopyFrom(blank: IndicatorProfiles, source: IndicatorProfiles, sourceName: string = ''): IndicatorProfiles {
    return {
      ...source,
      OID: blank.OID ?? 0,
      LockID: blank.LockID ?? 0,
      LockMessage: blank.LockMessage ?? '',
      // The full "Copy of <source>" — not cut to 50. Over 50 shows the length error at once and blocks
      // Confirm / Save / the profile detail popup, so the user shortens it instead of losing characters silently.
      Name: `Copy of ${sourceName || source.Name || ''}`.trim(),
      Code: '',
      DateLastUpdate: undefined,
      UpdateBy: undefined,
      Product: source.Product,
    };
  }

  /** One `getSecureComment` + one `ESCM` check (CF-006). Derived id: `IndicatorProfiles.Comments`, uppercased. */
  private loadSecureCommentSettings(): void {
    this.secureOverride =
      this.authenticationService?.hasFunctionOrWorklistFunctionSecurity('ESCM', true, false, true, false) ?? false;
    this.subSink.sink = this.coreService?.getSecureComment('INDICATORPROFILES.COMMENTS').subscribe({
      next: (response) => (this.secureComments = response?.Secured ?? false),
      error: () => (this.secureComments = false),
    });
  }

  // ---------------------------------------------------------------------------
  // Indicators grid + the session crosstab node (legacy §8d)
  // ---------------------------------------------------------------------------

  protected addIndicatorRow(): void {
    if (this.readOnly()) {
      return;
    }
    this.indicators.push(this.buildIndicatorRow({ Indicator: emptyTerm() }));
    this.indicators.markAsDirty();
  }

  /**
   * Tracks nested popups (the lookup's Details) over a dictionary lookup. Details opens over the lookup at the same
   * size/position, so its × sits right on the lookup's ×; closing it can let a late click land on the lookup's ×
   * and close the whole lookup. `blocked()` is true while a nested popup is open, or for a moment after one
   * leaves the page (`modal-container` removed). Call `dispose()` when done.
   */
  private createNestedPopupTracker(): { blocked: () => boolean; dispose: () => void } {
    let nestedClosedAt = 0;
    const markNestedRemovals = (records: MutationRecord[]): void => {
      const nestedRemoved = records.some((record) =>
        Array.from(record.removedNodes).some((node) => node instanceof Element && node.tagName === 'MODAL-CONTAINER')
      );
      if (nestedRemoved) {
        nestedClosedAt = Date.now();
      }
    };
    const observer =
      typeof MutationObserver === 'undefined' ? null : new MutationObserver((records) => markNestedRemovals(records));
    observer?.observe(document.body, { childList: true });
    return {
      blocked: () => {
        // Observer callbacks run a moment later — pick up a removal that happened in this same tick.
        markNestedRemovals(observer?.takeRecords() ?? []);
        const nestedOpen = document.querySelectorAll('body > modal-container').length > 1;
        return nestedOpen || Date.now() - nestedClosedAt < NESTED_POPUP_CLOSE_GUARD_MS;
      },
      dispose: () => observer?.disconnect(),
    };
  }

  /**
   * Keeps a picker this editor opens itself open when only its nested Details popup is being closed — via
   * ngx-bootstrap's `closeInterceptor`, consulted before the picker hides. Done (something picked) always closes.
   * `release()` must be called once the picker has hidden.
   */
  private withNestedPopupCloseGuard<T>(
    options: ModalOptions<T>,
    content: () => unknown
  ): { options: ModalOptions<T>; release: () => void } {
    const tracker = this.createNestedPopupTracker();
    const closeInterceptor = (): Promise<void> => {
      const picked = (content() as { selectedData?: unknown[] } | undefined)?.selectedData;
      return !picked?.length && tracker.blocked() ? Promise.reject() : Promise.resolve();
    };
    return { options: { ...options, closeInterceptor }, release: tracker.dispose };
  }

  /** Undoes guardDictionaryLookupsOnThisPage — set while this editor has the page-wide guard installed. */
  private restoreModalDefaults?: () => void;

  /**
   * The same guard for dictionary lookups this editor doesn't open itself — the Indicators grid's per-row search
   * (`cm-dictionary` → `DictLookupComponent`). The shared controls stay untouched: while this editor is alive,
   * BsModalService's default options (merged into every modal it opens) carry a `closeInterceptor`. ngx-bootstrap
   * calls it with the closing modal's own options as `this`, so only dictionary lookups (`initialState.dictionary`)
   * are held open — Details and every other popup close as normal. Pickers with their own interceptor
   * (withNestedPopupCloseGuard) override it. Undone in ngOnDestroy.
   */
  private guardDictionaryLookupsOnThisPage(): void {
    const service = this.modalService as unknown as { modalDefaultOption?: ModalOptions };
    const previousDefaults = service.modalDefaultOption;
    const tracker = this.createNestedPopupTracker();
    const closeInterceptor = function (this: ModalOptions | undefined): Promise<void> {
      const initialState = (this?.initialState ?? {}) as Record<string, unknown>;
      const isDictionaryLookup = 'dictionary' in initialState;
      return isDictionaryLookup && tracker.blocked() ? Promise.reject() : Promise.resolve();
    };
    service.modalDefaultOption = { ...(previousDefaults ?? {}), closeInterceptor };
    this.restoreModalDefaults = () => {
      service.modalDefaultOption = previousDefaults;
      tracker.dispose();
    };
  }

  /**
   * "Add indicator" (legacy `grdIndicators.AllowMultipleSelectInLookup = True`, `:425`) — the grid's own Add
   * opens the dictionary picker in multi-select mode, not a blank row with an inline per-row lookup; one row is
   * pushed per term picked. `ignoreList` keeps an already-added indicator out of the picker's results.
   */
  protected openAddIndicatorsPicker(): void {
    if (this.readOnly()) {
      return;
    }
    const ignoreList = this.indicators.controls
      .filter((row) => row.get('__isLabel')?.value !== true)
      .map((row) => Number(row.get('Indicator')?.value?.OID ?? 0))
      .filter((oid) => oid > 0);
    // Declared before the guard: its callback reads the ref, which only exists once the modal has opened.
    let ref: BsModalRef | undefined;
    const guard = this.withNestedPopupCloseGuard(
      Utilities.getModalOptions<DictLookupComponent>(
        {
          // `DictLookupComponent.dictionary` (the modal) is the `Dictionary` string-literal type itself
          // (`'SmarTrackRules_136'`) — a different contract than `cm-dictionary`'s own `[dictionary]` input
          // (a `DictionaryEnum` KEY name, resolved internally), which is what `indicators-grid`'s inline
          // per-row picker and this form's own Copy From field use instead.
          dictionary: 'SmarTrackRules_136' as Dictionary,
          filter: DictFilter.IndicatorProfileDefnRuleType,
          selectionMode: 'multiple',
          lookuptitle: 'Indicators',
          fieldLabelText: 'Add indicators',
          functionCode: this.functionCode,
          ignoreList,
        },
        'dictionary-lookup-modal',
        // Not animated, the same as every other dictionary lookup (cm-dictionarymultr, the crosstab pickers).
        false
      ),
      () => ref?.content
    );
    ref = this.modalService.show(DictLookupComponent, guard.options);
    // This modal's own onHidden, not the global onHide: a nested modal (the lookup's Details popup) closing
    // first would otherwise fire it, read an empty selection, and unsubscribe before Done.
    const onHide = (ref?.onHidden ?? this.modalService.onHide).subscribe(() => {
      onHide.unsubscribe();
      guard.release();
      const picked = (ref?.content as DictLookupComponent)?.selectedData ?? [];
      if (picked.length) {
        picked.forEach((term) => this.indicators.push(this.buildIndicatorRow({ Indicator: term })));
        this.indicators.markAsDirty();
        // Each row's own CTVModify only fires on a LATER `Indicator` value change (`buildIndicatorRow`'s
        // `valueChanges` subscription) — a row built here already carries its final term, so that never fires.
        // Without this, picking indicators through this multi-select picker never rebuilt the session crosstab
        // node, and the Crosstab Variables checklist silently never grew.
        this.subSink.sink = from(picked)
          .pipe(
            concatMap((term) => this.profileService.ctvModify(0, Number(term?.OID ?? 0) || 0)),
            toArray()
          )
          .subscribe({
            next: () => this.refreshAvailableCrosstabVariables(),
            error: () => this.refreshAvailableCrosstabVariables(),
          });
      }
    });
  }

  /** "Insert Label" (legacy context menu, :1250-1266): a row with no term, only display text. */
  protected addLabelRow(): void {
    if (this.readOnly()) {
      return;
    }
    const row = this.buildIndicatorRow({ Indicator: emptyTerm(), LabelText: '', __isLabel: true });
    this.indicators.push(row);
    this.indicators.markAsDirty();
  }

  /** Row delete — legacy `AfterDelete` → `CTVModify(old, 0)` (:1364), then drops a crosstab variable that died. */
  protected removeIndicatorRow(index: number): void {
    if (this.readOnly()) {
      return;
    }
    const row = this.indicators.at(index) as UntypedFormGroup;
    const oid = row?.get('__isLabel')?.value ? 0 : Number(row?.get('Indicator')?.value?.OID ?? 0) || 0;
    if (this.panelRow() === row) {
      this.closePanel();
    }
    this.indicators.removeAt(index);
    this.indicators.markAsDirty();
    if (oid > 0) {
      this.subSink.sink = this.profileService.ctvModify(oid, 0).subscribe((invalidOID) => {
        this.removeCrosstabByOID(invalidOID);
        this.refreshAvailableCrosstabVariables();
      });
    }
  }

  /** Drag-reorder (`D-26`): PrimeNG reordered the controls array in place — recompute the array's value. */
  protected onIndicatorsReordered(): void {
    this.indicators.updateValueAndValidity();
    this.indicators.markAsDirty();
  }

  /**
   * An indicator changed — legacy `AfterColUpdate` → `CTVModify(old, new)` (:1421): the server rebuilds the
   * session crosstab node and returns a crosstab variable that is no longer valid, which is removed here
   * (:1426-1442). Without this the Crosstab Variable picker would offer variables for indicators no longer in
   * the profile.
   */
  private onIndicatorChanged(row: UntypedFormGroup): void {
    const newOID = Number(row.get('Indicator')?.value?.OID ?? 0) || 0;
    const oldOID = Number(row.get('__prevOID')?.value ?? 0) || 0;
    if (newOID === oldOID) {
      return;
    }
    row.get('__prevOID')?.setValue(newOID, { emitEvent: false });
    this.subSink.sink = this.profileService.ctvModify(oldOID, newOID).subscribe((invalidOID) => {
      this.removeCrosstabByOID(invalidOID);
      this.refreshAvailableCrosstabVariables();
    });
  }

  private removeCrosstabByOID(crosstabOID: number): void {
    if (!crosstabOID) {
      return;
    }
    const index = this.crosstabs.controls.findIndex(
      (row) => Number(row.get('CrosstabVariable')?.value?.OID ?? 0) === crosstabOID
    );
    if (index < 0) {
      return;
    }
    if (this.panelRow() === this.crosstabs.at(index)) {
      this.closePanel();
    }
    this.crosstabs.removeAt(index);
    this.crosstabs.markAsDirty();
  }

  /** Re-seeds the per-session crosstab node from this profile's indicators: clear, then add each one. */
  private rebuildCrosstabSession(): void {
    const oids = this.indicators.controls
      .filter((row) => row.get('__isLabel')?.value !== true)
      .map((row) => Number(row.get('Indicator')?.value?.OID ?? 0) || 0)
      .filter((oid) => oid > 0);
    this.subSink.sink = concat(
      this.profileService.ctvClear(),
      from(oids).pipe(concatMap((oid) => this.profileService.ctvModify(0, oid)))
    )
      .pipe(toArray())
      .subscribe({
        next: () => this.refreshAvailableCrosstabVariables(),
        error: () => this.refreshAvailableCrosstabVariables(),
      });
  }

  /** Re-fetches the checklist's full set and drops any included row that fell out of it (defensive — the
   *  single-OID removals above already cover the ordinary cases). */
  /**
   * Each available variable's type (its `DictionaryNumber`: non-zero = dictionary, 0 = free text), fetched once
   * per variable so the checklist shows "Select values" vs "Add value" correctly *before* it's checked too —
   * an unchecked variable has no row to read it from.
   */
  private loadCrosstabVariableTypes(terms: DictTerm[]): void {
    const known = this.crosstabVariableTypes();
    const missing = terms.map((term) => Number(term?.OID ?? 0) || 0).filter((oid) => oid > 0 && !known.has(oid));
    if (!missing.length) {
      return;
    }
    this.subSink.sink = forkJoin(
      missing.map((oid) =>
        this.profileService.ctvGet(oid).pipe(
          map((ctv) => [oid, Number(ctv?.DictionaryNumber ?? 0) || 0] as const),
          catchError(() => of(null))
        )
      )
    ).subscribe((results) => {
      const next = new Map(this.crosstabVariableTypes());
      results.forEach((entry) => entry && next.set(entry[0], entry[1]));
      this.crosstabVariableTypes.set(next);
    });
  }

  private refreshAvailableCrosstabVariables(): void {
    this.subSink.sink = this.profileService.listAvailableCrosstabVariables().subscribe({
      next: (terms) => {
        this.availableCrosstabVariables.set(terms);
        this.loadCrosstabVariableTypes(terms);
        const validOIDs = new Set(terms.map((term) => Number(term?.OID ?? 0) || 0));
        for (let index = this.crosstabs.length - 1; index >= 0; index--) {
          const oid = Number(this.crosstabs.at(index).get('CrosstabVariable')?.value?.OID ?? 0) || 0;
          if (oid && !validOIDs.has(oid)) {
            this.removeCrosstabByOID(oid);
          }
        }
      },
      error: () => this.availableCrosstabVariables.set([]),
    });
  }

  // ---------------------------------------------------------------------------
  // Crosstab Variables grid + the reused crosstab panel (D-2)
  // ---------------------------------------------------------------------------

  protected addCrosstabRow(): void {
    if (this.readOnly()) {
      return;
    }
    this.crosstabs.push(this.buildCrosstabRow({ CrosstabVariable: emptyTerm(), DictionaryNumber: 0 }));
    this.crosstabs.markAsDirty();
  }

  protected removeCrosstabRow(index: number): void {
    if (this.readOnly()) {
      return;
    }
    if (this.panelRow() === this.crosstabs.at(index)) {
      this.closePanel();
    }
    this.crosstabs.removeAt(index);
    this.crosstabs.markAsDirty();
  }

  /** Checklist checkbox toggled — checking adds a row for that variable, unchecking removes it. */
  protected onCrosstabVariableToggle(term: DictTerm, checked: boolean): void {
    if (this.readOnly()) {
      return;
    }
    const index = this.crosstabs.controls.findIndex(
      (row) => Number(row.get('CrosstabVariable')?.value?.OID ?? 0) === (Number(term?.OID ?? 0) || 0)
    );
    if (checked) {
      if (index >= 0) {
        return;
      }
      const row = this.buildCrosstabRow({ CrosstabVariable: term, DictionaryNumber: 0 });
      this.crosstabs.push(row);
      this.crosstabs.markAsDirty();
      // The row already carries its final term at construction, so `buildCrosstabRow`'s own valueChanges-driven
      // fetch (which only fires on a LATER change) never runs — fetch the DictionaryNumber here instead.
      this.onCrosstabVariableChanged(row);
    } else if (index >= 0) {
      this.removeCrosstabRow(index);
    }
  }

  /**
   * "Select values" clicked on an included checklist item — opens the value-picker modal directly (the
   * prototype's flow), rather than first opening the docked "Values for <x>" sub-panel and clicking its own
   * "Select values" button a second time. Free-text (FTX) variables have no dictionary to look up, so they get
   * their own one-shot free-text modal instead of the dictionary picker — same direct-popup pattern either way.
   */
  protected onSelectCrosstabValues(term: DictTerm): void {
    const index = this.crosstabs.controls.findIndex(
      (control) => Number(control.get('CrosstabVariable')?.value?.OID ?? 0) === (Number(term?.OID ?? 0) || 0)
    );
    if (index < 0) {
      return;
    }
    const row = this.crosstabs.at(index) as UntypedFormGroup;
    const dictionaryNumber = Number(row.get('DictionaryNumber')?.value ?? 0) || 0;
    this.subSink.sink = this.profileService.ctvValuesLookup(dictionaryNumber, term.OID).subscribe({
      next: (lookup) => {
        if (!lookup?.Dictionary) {
          this.openCrosstabFreeTextModal(row, term);
          return;
        }
        this.openCrosstabValuesModal(row, term, lookup.Dictionary, lookup.LookupID);
      },
      error: () =>
        this.toastService.genericToast('Values could not be loaded', 'Try again, or contact support.', 'error'),
    });
  }

  /** Shows the free-text entry modal and merges the result straight onto the row's `TextValues`. */
  private openCrosstabFreeTextModal(row: UntypedFormGroup, term: DictTerm): void {
    const valuesArray = row.get('TextValues') as UntypedFormArray;
    const existingValues = (valuesArray.getRawValue() as Array<{ TextValue: string }>)
      .map((v) => v?.TextValue)
      .filter((v): v is string => !!v);

    const modalOptions = Utilities.getModalOptions<CrosstabFreeTextModalComponent>(
      {
        variableName: term?.Name || '',
        initialValues: existingValues,
        maxLength: TEXT_VALUE_MAX_LENGTH,
        isInquiry: this.readOnly(),
      },
      'dictionary-lookup-modal',
      false
    );
    const ref = this.modalService.show(CrosstabFreeTextModalComponent, modalOptions);
    // This modal's own onHidden, not the global onHide: a nested modal (the lookup's Details popup) closing
    // first would otherwise fire it, read an empty selection, and unsubscribe before Done.
    const onHide = (ref?.onHidden ?? this.modalService.onHide).subscribe(() => {
      onHide.unsubscribe();
      const result = (ref?.content as CrosstabFreeTextModalComponent)?.result;
      if (result) {
        const cv = this.customValidators;
        valuesArray.clear();
        result.forEach((text) =>
          valuesArray.push(
            this.fb.group({
              TextValue: [text, [cv.noInvalidCacheCharacters(), Validators.maxLength(TEXT_VALUE_MAX_LENGTH)]],
            })
          )
        );
        this.crosstabs.markAsDirty();
        this.cd?.markForCheck();
      }
    });
  }

  /** Shows the dictionary value picker and merges the result straight onto the row's `DictionaryValues`. */
  private openCrosstabValuesModal(row: UntypedFormGroup, term: DictTerm, dictionary: Dictionary, lookupID?: string): void {
    const valuesArray = row.get('DictionaryValues') as UntypedFormArray;
    const existingValues = (valuesArray.getRawValue() as Array<{ DictionaryValue: DictTerm }>)
      .map((v) => v?.DictionaryValue)
      .filter((v): v is DictTerm => !!v?.OID);

    const modalOptions = Utilities.getModalOptions<DictlookupSelectValueComponent>(
      {
        dictionary,
        title: 'Select Crosstab Values',
        lookuptitle: term?.Name || '',
        fieldLabelText: 'Select Values',
        ignoreList: existingValues,
        selectionMode: 'multiple',
        searchSelectors: ['Code', 'Description'],
        ...(lookupID ? { addlParams: { LookupID: lookupID } } : {}),
      },
      'dictionary-lookup-modal',
      false
    );
    // Declared before the guard: its callback reads the ref, which only exists once the modal has opened.
    let ref: BsModalRef | undefined;
    const guard = this.withNestedPopupCloseGuard(modalOptions, () => ref?.content);
    ref = this.modalService.show(DictlookupSelectValueComponent, guard.options);
    // This modal's own onHidden, not the global onHide: a nested modal (the lookup's Details popup) closing
    // first would otherwise fire it, read an empty selection, and unsubscribe before Done.
    const onHide = (ref?.onHidden ?? this.modalService.onHide).subscribe(() => {
      onHide.unsubscribe();
      guard.release();
      const content = ref?.content as DictlookupSelectValueComponent;
      if (content?.isClosedByXButton !== true) {
        const selected = content?.selectedData ?? [];
        valuesArray.clear();
        // One entry per OID — the picker can hand the same term back twice (string vs numeric OID).
        const seen = new Set<number>();
        selected
          .filter((item) => {
            const oid = Number(item?.OID ?? 0);
            if (!oid || seen.has(oid)) {
              return false;
            }
            seen.add(oid);
            return true;
          })
          .forEach((item) => valuesArray.push(this.fb.group({ DictionaryValue: [item] })));
        this.crosstabs.markAsDirty();
        this.cd?.markForCheck();
      }
    });
  }

  /**
   * A crosstab variable was picked or cleared. Its `DictionaryNumber` decides which detail list applies, so it is
   * fetched (`…CTVGet`, legacy :1209) and written onto the row, and the previous variable's values are dropped —
   * they belong to a different variable.
   */
  private onCrosstabVariableChanged(row: UntypedFormGroup): void {
    const oid = Number(row.get('CrosstabVariable')?.value?.OID ?? 0) || 0;
    (row.get('DictionaryValues') as UntypedFormArray).clear();
    (row.get('TextValues') as UntypedFormArray).clear();
    if (this.panelRow() === row) {
      this.closePanel();
    }
    if (!oid) {
      row.get('DictionaryNumber')?.setValue(0);
      return;
    }
    this.subSink.sink = this.profileService.ctvGet(oid).subscribe({
      next: (ctv) => {
        const dictionaryNumber = Number(ctv?.DictionaryNumber ?? 0) || 0;
        row.get('DictionaryNumber')?.setValue(dictionaryNumber);
        this.crosstabVariableTypes.set(new Map(this.crosstabVariableTypes()).set(oid, dictionaryNumber));
      },
      error: () => row.get('DictionaryNumber')?.setValue(0),
    });
  }

  /** Row click on a crosstab variable — opens "Values for <x>" in the reused crosstab panel. */
  protected openCrosstabPanel(index: number): void {
    const row = this.crosstabs.at(index) as UntypedFormGroup;
    const variable = row?.get('CrosstabVariable')?.value as DictTerm;
    if (!variable?.OID) {
      this.toastService.genericToast('Select a crosstab variable', 'Pick a crosstab variable before its values.', 'warning');
      return;
    }
    const dictionaryNumber = Number(row.get('DictionaryNumber')?.value ?? 0) || 0;
    this.subSink.sink = this.profileService.ctvValuesLookup(dictionaryNumber, variable.OID).subscribe({
      next: (lookup) => {
        const caption = valuesCaption(variable.Name);
        this.crosstabTitle.set(caption);
        this.crosstabLookupID.set(lookup?.LookupID ?? '');
        this.sidebarCommentService.setCrossTabDetails({
          crossTabs: [this.toSidebarCrossTab(row, caption, lookup?.Dictionary)],
          profileOID: this.profileOID,
          profileName: `${this.theForm.get('Name')?.value ?? ''}`,
        });
        this.panelRow.set(row);
        this.openPanel.set('crosstab');
      },
      error: () =>
        this.toastService.genericToast('Values could not be loaded', 'Try again, or contact support.', 'error'),
    });
  }

  /** The row in the shape the reused panel reads. Free-text entries carry its own `=` prefix. */
  private toSidebarCrossTab(row: UntypedFormGroup, caption: string, dictionary?: Dictionary): SmarTrackCompileCrossTab {
    const isDictionary = Number(row.get('DictionaryNumber')?.value ?? 0) !== 0;
    const dictionaryValues = (row.get('DictionaryValues') as UntypedFormArray).getRawValue() as Array<{ DictionaryValue: DictTerm }>;
    const textValues = (row.get('TextValues') as UntypedFormArray).getRawValue() as Array<{ TextValue: string }>;
    return {
      CrossTabCount: '',
      CrossTabDict: { OID: 0, Name: caption, Code: '' },
      CrossTabDictNumber: isDictionary ? dictionary : undefined,
      CrossTabType: isDictionary ? 'DICT' : 'FTX',
      CrossTabVar: row.get('CrosstabVariable')?.value as DictTerm,
      CrossTabEntries: isDictionary
        ? dictionaryValues.filter((v) => v?.DictionaryValue?.OID).map((v) => ({ CrossTabDictEntry: v.DictionaryValue }))
        : textValues.filter((v) => v?.TextValue).map((v) => ({ CrossTabEntry: `=${v.TextValue}` })),
    };
  }

  /**
   * The panel's values, written back onto the open crosstab row's nested lists on **every** change — the
   * equivalent of legacy `ValidateDependentGrid`'s flush (§4d step 1): nothing typed in the detail panel can miss
   * the save, whether the panel is closed first or not.
   */
  protected onCrosstabValuesChange(crossTabs: Array<Omit<CrossTabFormData, 'isSelected'>>): void {
    const row = this.panelRow();
    if (!row || this.openPanel() !== 'crosstab' || this.readOnly()) {
      return;
    }
    const entries = crossTabs?.[0]?.CrossTabEntries ?? [];
    const isDictionary = Number(row.get('DictionaryNumber')?.value ?? 0) !== 0;
    const cv = this.customValidators;

    if (isDictionary) {
      const next = entries
        .filter((entry) => entry?.CrossTabDictEntry?.OID)
        .map((entry) => ({
          OID: Number(entry.CrossTabDictEntry.OID) || 0,
          Name: `${entry.CrossTabDictEntry.Name ?? ''}`,
          Code: `${entry.CrossTabDictEntry.Code ?? ''}`,
        }));
      const array = row.get('DictionaryValues') as UntypedFormArray;
      const current = (array.getRawValue() as Array<{ DictionaryValue: DictTerm }>).map((v) => v?.DictionaryValue?.OID);
      if (JSON.stringify(current) === JSON.stringify(next.map((v) => v.OID))) {
        return;
      }
      array.clear();
      next.forEach((term) => array.push(this.fb.group({ DictionaryValue: [term] })));
    } else {
      const next = entries
        .map((entry) => `${entry?.CrossTabEntry ?? ''}`.replace(/^=/, ''))
        .filter((text) => text !== '');
      const array = row.get('TextValues') as UntypedFormArray;
      const current = (array.getRawValue() as Array<{ TextValue: string }>).map((v) => v?.TextValue);
      if (JSON.stringify(current) === JSON.stringify(next)) {
        return;
      }
      array.clear();
      next.forEach((text) =>
        array.push(
          this.fb.group({
            TextValue: [text, [cv.noInvalidCacheCharacters(), Validators.maxLength(TEXT_VALUE_MAX_LENGTH)]],
          })
        )
      );
    }
    row.markAsDirty();
    this.theForm.markAsDirty();
  }

  // ---------------------------------------------------------------------------
  // Profile Restrictions (Settings panel)
  // ---------------------------------------------------------------------------

  /**
   * "Add" (prototype's Settings panel) opens the dictionary picker in multi-select mode, not a blank row
   * with an inline per-row lookup — matching "Add indicator"'s own fix (`openAddIndicatorsPicker`). One row
   * is pushed per term picked; `ignoreList` keeps an already-added restriction out of the picker's results.
   */
  protected openAddRestrictionsPicker(): void {
    if (this.readOnly()) {
      return;
    }
    const ignoreList = this.restrictions.controls
      .map((row) => Number(row.get('IndicatorRestrictions')?.value?.OID ?? 0))
      .filter((oid) => oid > 0);
    // Declared before the guard: its callback reads the ref, which only exists once the modal has opened.
    let ref: BsModalRef | undefined;
    const guard = this.withNestedPopupCloseGuard(
      Utilities.getModalOptions<DictLookupComponent>(
        {
          dictionary: 'IndicatorRestriction_605' as Dictionary,
          selectionMode: 'multiple',
          lookuptitle: 'Profile Restrictions',
          fieldLabelText: 'Add profile restrictions',
          functionCode: this.functionCode,
          ignoreList,
        },
        'dictionary-lookup-modal',
        // Not animated, the same as every other dictionary lookup (cm-dictionarymultr, the crosstab pickers).
        false
      ),
      () => ref?.content
    );
    ref = this.modalService.show(DictLookupComponent, guard.options);
    // This modal's own onHidden, not the global onHide: a nested modal (the lookup's Details popup) closing
    // first would otherwise fire it, read an empty selection, and unsubscribe before Done.
    const onHide = (ref?.onHidden ?? this.modalService.onHide).subscribe(() => {
      onHide.unsubscribe();
      guard.release();
      const picked = (ref?.content as DictLookupComponent)?.selectedData ?? [];
      if (picked.length) {
        picked.forEach((term) => this.restrictions.push(this.buildRestrictionRow({ IndicatorRestrictions: term })));
        this.restrictions.markAsDirty();
      }
    });
  }

  protected removeRestrictionRow(index: number): void {
    if (this.readOnly()) {
      return;
    }
    this.restrictions.removeAt(index);
    this.restrictions.markAsDirty();
  }

  // ---------------------------------------------------------------------------
  // Panels
  // ---------------------------------------------------------------------------

  /** The Settings toolbar button toggles the panel — but must not close it over an unresolved inline
   *  error (AB#1783045), same gate as the panel's own header X ({@link SettingsPanelComponent.onClose}). */
  protected toggleSettings(): void {
    if (!this.headerConfirmed()) {
      return;
    }
    if (this.openPanel() === 'settings') {
      if (this.settingsPanel?.hasErrors()) {
        return;
      }
      this.closePanel();
      return;
    }
    this.panelRow.set(null);
    this.openPanel.set('settings');
  }

  /** Row click on an indicator — opens its Display properties. Clicking the same row again closes it, and
   *  clicking a DIFFERENT row switches to it — neither is allowed while the open panel has an unresolved
   *  inline error (AB#1783045 / AB#1808354), same gate as the panel's own header X
   *  ({@link DisplayPropertiesPanelComponent.onClose}). */
  protected openDisplayProperties(index: number): void {
    const row = this.indicators.at(index) as UntypedFormGroup;
    if (!row) {
      return;
    }
    if (this.openPanel() === 'properties' && this.panelRow() === row) {
      if (this.displayPropertiesPanel?.hasErrors()) {
        return;
      }
      this.closePanel();
      return;
    }
    // Switching to a DIFFERENT row must not abandon this row's unresolved inline error either — same gate
    // as re-clicking the same row / the header X (AB#1783045), now applied to the row-switch path too.
    if (this.openPanel() === 'properties' && this.displayPropertiesPanel?.hasErrors()) {
      return;
    }
    // A draft belongs to the row it was typed on — opening any row starts clean.
    this.propertiesDraft = null;
    this.propertiesDraftInput.set(null);
    this.panelRow.set(row);
    this.openPanel.set('properties');
  }

  /**
   * The main content's "Crosstab variables" button (D-2) — the live prototype's checklist, built here from the
   * existing add/remove grid rather than rebuilt. Toggled, like Settings; closing it from a row's "Select
   * values" (`openCrosstabPanel`) exits to the main content, not back to this list — same single-level depth
   * the panel already had before this list existed.
   */
  protected openCrosstabVariablesList(): void {
    if (this.openPanel() === 'crosstab-list') {
      // Same gate as the panel's own header X ({@link closeCrosstabList}) — AB#1783045.
      this.closeCrosstabList();
      return;
    }
    this.panelRow.set(null);
    this.openPanel.set('crosstab-list');
  }

  protected closePanel(): void {
    this.openPanel.set(null);
    this.panelRow.set(null);
    this.propertiesDraft = null;
    this.propertiesDraftInput.set(null);
  }

  /**
   * The Crosstab variables list panel's own X — unlike {@link closePanel}'s other callers, this one is a direct
   * user dismiss action and must not succeed while the panel shows an unresolved error (AB#1783045). The
   * duplicate-*variable* check is this form's own `crosstabs` FormArray validator; the duplicate-*free-text-entry*
   * check lives one level deeper, in `CrosstabGridComponent`'s own local state, mirroring the gate
   * `crosstab-sidebar.component.ts:498-501` (`closeSidebar()`/`hasValidationErrors()`) already applies for the
   * sibling "Select values" panel.
   */
  protected closeCrosstabList(): void {
    if (this.crosstabs?.hasError('duplicates') || this.crosstabGrid?.hasPendingErrors()) {
      return;
    }
    this.closePanel();
  }

  protected selectedIndicatorIndex(): number {
    return this.openPanel() === 'properties' ? this.indicators.controls.indexOf(this.panelRow()) : -1;
  }

  protected selectedCrosstabIndex(): number {
    return this.openPanel() === 'crosstab' ? this.crosstabs.controls.indexOf(this.panelRow()) : -1;
  }

  private panelRowIndex(): number {
    const row = this.panelRow();
    if (!row) {
      return -1;
    }
    const array = this.openPanel() === 'crosstab' ? this.crosstabs : this.indicators;
    return array.controls.indexOf(row);
  }

  /**
   * Display properties → the row's hidden columns, in legacy's encodings (CF-018). Mirrors `ApplyFormat`
   * (:1036-1063): colour written only when it changed (named colours already stored are left verbatim); the four
   * font members written together only when the font changed, keeping the stored face and script.
   *
   * Fired on every valid edit (the panel has no Apply button) — the grid row must reflect color/weight/size
   * live, so the panel stays open and does **not** close itself here; only the header's X closes it.
   */
  /** The panel's label text, mirrored into the grid row as typed — blank included, so the row shows Required. */
  protected syncLabelText(text: string): void {
    const row = this.panelRow();
    const control = row?.get('LabelText');
    if (!row || this.readOnly() || row.get('__isLabel')?.value !== true || control?.value === text) {
      return;
    }
    control?.setValue(text);
    control?.markAsDirty();
    this.theForm.markAsDirty();
    this.cd?.markForCheck();
  }

  protected applyFormat(change: IndicatorFormatChange): void {
    const row = this.panelRow();
    if (!row || this.readOnly()) {
      return;
    }
    const isLabel = row.get('__isLabel')?.value === true;
    const labelChanged = isLabel && `${row.get('LabelText')?.value ?? ''}` !== change.labelText;
    // Just opening the panel replays the row's own values (its fields fire on first render) — a no-op change
    // must not mark the profile dirty (the pill's draft icon) on an untouched Open/Edit.
    if (!change.colorChanged && !change.fontChanged && !labelChanged) {
      return;
    }
    if (isLabel) {
      row.get('LabelText')?.setValue(change.labelText, { emitEvent: false });
    }
    if (change.colorChanged) {
      row.get('Color')?.setValue(encodeLegacyColor(change.color), { emitEvent: false });
    }
    if (change.fontChanged) {
      row.get('FontName')?.setValue(`${row.get('FontName')?.value || DEFAULT_FONT_NAME}`, { emitEvent: false });
      row.get('FontStyle')?.setValue(withBold(row.get('FontStyle')?.value as string, change.bold), { emitEvent: false });
      row.get('FontSize')?.setValue(formatFontSize(change.size), { emitEvent: false });
      row.get('FontScript')?.setValue(`${row.get('FontScript')?.value || DEFAULT_FONT_SCRIPT}`, { emitEvent: false });
    }
    row.updateValueAndValidity();
    row.markAsDirty();
    this.theForm.markAsDirty();
    this.cd?.markForCheck();
  }

  /** Settings → Apply: the controls are bound live, so Apply only validates and closes. */
  protected applySettings(): void {
    this.closePanel();
  }

  private restorePendingPanel(): void {
    const pending = this.pendingPanel;
    this.pendingPanel = null;
    if (!pending?.panel) {
      return;
    }
    // Restore only if the row still exists (docked-sidebar-pattern §Persistence).
    if (pending.panel === 'settings') {
      this.toggleSettings();
    } else if (pending.panel === 'properties' && pending.index >= 0 && pending.index < this.indicators.length) {
      this.openDisplayProperties(pending.index);
      // After opening (which clears drafts): hand the restored invalid entry back so its errors show again.
      if (pending.propertiesDraft) {
        this.propertiesDraft = pending.propertiesDraft;
        this.propertiesDraftInput.set(pending.propertiesDraft);
      }
    } else if (pending.panel === 'crosstab' && pending.index >= 0 && pending.index < this.crosstabs.length) {
      this.openCrosstabPanel(pending.index);
    } else if (pending.panel === 'crosstab-list') {
      this.openCrosstabVariablesList();
    }
  }

  // ---------------------------------------------------------------------------
  // Profile detail (Description / Code / Title / Copy from)
  // ---------------------------------------------------------------------------

  /** The inline (unconfirmed) header's Copy From pick — applied only on Confirm, matching the prototype. */
  protected onCopyFromDraftChange(term: DictTerm | null): void {
    this.copyFromDraft.set(term?.OID ? term : null);
  }

  /**
   * Confirm on the inline header: validates Description (the one required field — the error renders directly
   * under that field, `submittedInvalid` gating it the same way a save attempt does elsewhere), applies a
   * picked Copy From, then switches to the compact header and un-greys Indicators/Crosstab. Not a save —
   * Save/Save & close remain separate, in the footer. The Confirm button itself is never disabled on
   * `nameInvalid()` — this check is what surfaces the error instead of a button that's silently unclickable.
   *
   * Also where the Code gets reserved for a new/duplicated record (`D-20`) — deferred from page load to here,
   * so a blank "Create profile" page never allocates a Code the user may abandon.
   */
  protected confirmHeader(): void {
    // AB#1783026: refuse while the Code duplicate-check is still in flight — checked here, not just
    // via the Confirm button's [disabled] binding, so a click reaching this handler before that async
    // result lands can't confirm the header against stale (still-false) codeDuplicateFound data. A
    // silent no-op, same as the equivalent canApply()/checking() guard profile-detail-modal's own
    // onApply() takes — the button's own disabled state is what explains the no-op to the user.
    if (this.codeCheckInFlight()) {
      return;
    }
    const headerFields = ['Name', 'Code', 'ProfileTitle'].map((f) => this.theForm.get(f));
    const charsInvalid = headerFields.some((c) => c?.hasError('invalidCacheCharacters'));
    if (this.theForm.get('Name')?.invalid || this.titleInvalid() || charsInvalid) {
      headerFields.forEach((c) => c?.markAsTouched());
      this.submittedInvalid = true;
      this.toastService.genericToast('Cannot Save Form', 'One or more problems found', 'error');
      this.cd?.detectChanges();
      return;
    }
    this.submittedInvalid = false;
    this.confirmNameNotDuplicate(() => this.finishConfirmHeader());
  }

  /**
   * The "Duplicate name" warning — on Confirm (not on Description tab-out). Matches legacy's own
   * `NameCheckDuplicate` (`Utilities.vb:875-896`): warn, never block. Yes keeps the name and confirms; No
   * clears the Description and stays on the header. A name already accepted, or a failed check, confirms.
   */
  private confirmNameNotDuplicate(proceed: () => void): void {
    const name = `${this.theForm.get('Name')?.value ?? ''}`.trim();
    if (!name || name === this.acceptedDuplicateName) {
      proceed();
      return;
    }
    this.subSink.sink = this.profileService.nameDuplicate(name, this.profileOID).subscribe({
      next: (code) => {
        if (!code) {
          proceed();
          return;
        }
        this.confirmYesNo(
          'Duplicate name',
          'A term already exists with this name.<br><br>Proceed?',
          () => {
            this.acceptedDuplicateName = name;
            proceed();
          },
          () => {
            this.theForm.get('Name')?.setValue('');
            this.cd?.detectChanges();
          }
        );
      },
      error: () => proceed(),
    });
  }

  private finishConfirmHeader(): void {
    const copyFrom = this.copyFromDraft();
    this.copyFromDraft.set(null);
    this.theForm.get('CopyFrom')?.setValue(null, { emitEvent: false });

    this.ensureCodeReserved(() => {
      // AB#1783026 follow-up: re-verify the duplicate-Code check explicitly here too — must be
      // authoritative at Confirm time, not merely a blur convenience (onCodeBlur's own fast path
      // skips the round trip when the value is unchanged from the last check, so this is a no-op
      // whenever a prior blur already covered the current value).
      this.onCodeBlur(() => {
        if (this.theForm.get('Code')?.invalid) {
          this.theForm.get('Code')?.markAsTouched();
          this.submittedInvalid = true;
          this.toastService.genericToast('Cannot Save Form', 'One or more problems found', 'error');
          this.cd?.detectChanges();
          return;
        }
        this.headerConfirmed.set(true);
        if (copyFrom?.OID) {
          this.confirmCopyFrom(copyFrom);
        }
        this.cd?.detectChanges();
      });
    });
  }

  /**
   * Tab-out of Description — Code auto-populates right away rather than waiting for Confirm: a value typed
   * and left (blur) is enough, matching legacy's own "Code assigned as soon as Description is entered" feel.
   */
  protected onDescriptionBlur(): void {
    const name = `${this.theForm.get('Name')?.value ?? ''}`.trim();
    if (!name) {
      return;
    }
    // The "Duplicate name" warning runs on Confirm now (confirmNameNotDuplicate), not on tab-out.
    this.ensureCodeReserved();
  }

  /**
   * Reserves this new/duplicated record's Code (`D-20`) exactly once, the first time it's actually needed —
   * either on Description blur or (if that never fired, e.g. a pasted value with no blur) on Confirm — never
   * eagerly on page load. `then` runs either way: a reservation failure is a convenience lost, not a gate.
   *
   * If the user has already typed a Code manually (clearing the reservation), that value is kept as-is and
   * no new auto-assign is requested — preserving the user's edit.
   */
  private ensureCodeReserved(then?: () => void): void {
    const currentCode = `${this.theForm?.get('Code')?.value ?? ''}`.trim();
    if (!this.isNewRecord || this.reservedCode || currentCode) {
      then?.();
      return;
    }
    this.subSink.sink = this.profileService.reserveCode().subscribe({
      next: (reserved) => {
        this.reservedCode = reserved ?? '';
        this.theForm.get('Code')?.setValue(this.reservedCode, { emitEvent: false });
        this.cd?.detectChanges();
        then?.();
      },
      error: () => then?.(),
    });
  }

  /**
   * AB#1783026: on-blur duplicate-Code check for this inline header's own Code field — the same check
   * `profile-detail-modal`'s own `onCodeBlur` runs, reusing the same `profileService.codeDuplicate`
   * call. Not run on every keystroke (a server round trip per character would be wasteful); fired when
   * the user tabs away, matching `onDescriptionBlur`'s own on-blur convention for this header.
   *
   * Sets {@link codeCheckInFlight} synchronously before the call, cleared in both outcomes — see that
   * field's own doc for why `confirmHeader` reads it directly rather than trusting the Confirm
   * button's `[disabled]` binding alone to have kept a click from reaching the handler too early.
   *
   * Takes an optional `then`, mirroring `ensureCodeReserved(then?)` — `confirmHeader` calls this
   * explicitly (not only via the template's own `(onblur)` binding) so the check is authoritative at
   * Confirm time regardless of whether a blur already ran for the current value. `then` fires once the
   * current value's status is known either way: immediately, synchronously, when there's nothing to
   * (re)check (read-only, empty, or already checked); after the round trip otherwise.
   */
  protected onCodeBlur(then?: () => void): void {
    if (this.readOnly()) {
      then?.();
      return;
    }
    const code = `${this.theForm.get('Code')?.value ?? ''}`.trim();
    if (!code || code === this.lastCheckedCode) {
      then?.();
      return;
    }
    this.codeCheckInFlight.set(true);
    this.subSink.sink = this.profileService.codeDuplicate(code, this.profileOID).subscribe({
      next: (duplicateName) => {
        this.codeCheckInFlight.set(false);
        this.lastCheckedCode = code;
        this.codeDuplicateFound.set(!!duplicateName);
        this.theForm.get('Code')?.updateValueAndValidity();
        then?.();
      },
      // A blocking check that cannot run must not strand the user on a false error — the same stance
      // onDescriptionBlur's own nameDuplicate error handler already takes.
      error: () => {
        this.codeCheckInFlight.set(false);
        this.lastCheckedCode = code;
        this.codeDuplicateFound.set(false);
        this.theForm.get('Code')?.updateValueAndValidity();
        then?.();
      },
    });
  }

  /** Reports `duplicateCode` only while the control's live value still matches the exact code
   * {@link codeDuplicateFound} was computed for — editing away from a flagged value clears the error
   * immediately rather than waiting for the next blur. Mirrors `profile-detail-modal`'s own validator
   * of the same name. */
  private duplicateCodeValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null =>
      `${control.value ?? ''}`.trim() &&
      `${control.value ?? ''}`.trim() === this.lastCheckedCode &&
      this.codeDuplicateFound()
        ? { duplicateCode: true }
        : null;
  }

  /** The toolbar's own Help — same `HelpService` call `cm-form-header`'s built-in icon makes (`:onHelp`). */
  protected openHelp(): void {
    this.helpService?.loadHelpDocument(this.helpTopic);
  }

  protected openProfileDetail(): void {
    if (this.modalService.getModalsCount() > 0) {
      return;
    }
    const ref = this.modalService.show(
      ProfileDetailModalComponent,
      Utilities.getModalOptions<ProfileDetailModalComponent>(
        {
          name: `${this.theForm.get('Name')?.value ?? ''}`,
          code: `${this.theForm.get('Code')?.value ?? ''}`,
          title: `${this.theForm.get('ProfileTitle')?.value ?? ''}`,
          profileOID: this.profileOID,
          nameMaxLength: this.descriptionMaxLength(),
          isInquiry: this.readOnly(),
        },
        'indicator-profile-detail-modal'
      )
    );
    // This modal's own onHidden, not the global onHide: a nested modal (the lookup's Details popup) closing
    // first would otherwise fire it, read an empty selection, and unsubscribe before Done.
    const onHide = (ref?.onHidden ?? this.modalService.onHide).subscribe(() => {
      onHide.unsubscribe();
      const result = (ref?.content as ProfileDetailModalComponent)?.result;
      if (result) {
        this.applyProfileDetail(result);
      }
    });
  }

  private applyProfileDetail(result: ProfileDetailResult): void {
    if (this.readOnly()) {
      return;
    }
    if (result.name !== this.theForm.get('Name')?.value) {
      // The modal ran its own duplicate-name check for the changed name (and the user accepted any
      // warning there), so the inline header must not re-ask on the next Confirm click.
      this.acceptedDuplicateName = `${result.name ?? ''}`.trim();
      this.theForm.get('Name')?.setValue(result.name);
      this.theForm.get('Name')?.markAsDirty();
      this.ratchetDescriptionMaxLengthDown(`${result.name ?? ''}`.trim().length);
    }
    if (result.title !== this.theForm.get('ProfileTitle')?.value) {
      this.theForm.get('ProfileTitle')?.setValue(result.title);
      this.theForm.get('ProfileTitle')?.markAsDirty();
    }
    // The modal's own Code edit — `theForm.get('Code')`'s own valueChanges subscription (ngOnInit) frees any
    // stale reservation this triggers, same as an inline-header edit.
    if (result.code !== this.theForm.get('Code')?.value) {
      this.theForm.get('Code')?.setValue(result.code);
      this.theForm.get('Code')?.markAsDirty();
      // After setValue, so any older reservation is released first; the editor then owns the dialog's one.
      if (result.reservedCode) {
        this.reservedCode = result.reservedCode;
      }
    }
  }

  /**
   * Copy From on the editor (`D-3` lifts legacy's Add-path-only restriction). Legacy's copy replaces every grid
   * and keeps Description and Code (:1461-1474); because this also works on a profile that already has content,
   * it asks first.
   */
  private confirmCopyFrom(source: DictTerm): void {
    const hasContent = this.indicators.length > 0 || this.crosstabs.length > 0 || this.restrictions.length > 0;
    const run = (): void => this.runCopyFrom(source);
    if (!hasContent) {
      run();
      return;
    }
    this.confirmYesNo(
      'Copy From',
      `The indicators, crosstab variables, restrictions and comments of this profile will be replaced with those of ${source.Name}. Continue?`,
      run
    );
  }

  private runCopyFrom(source: DictTerm): void {
    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.subSink.sink = this.profileService.copy(source.OID).subscribe({
      next: (copy) => {
        this.spinner?.hide();
        if (!copy) {
          this.toastService.genericToast('Nothing to copy', `${source.Name} could not be read.`, 'warning');
          return;
        }
        const name = `${this.theForm.get('Name')?.value ?? ''}`;
        const code = `${this.theForm.get('Code')?.value ?? ''}`;
        const merged: IndicatorProfiles = {
          ...this.applyCopyFrom({ OID: this.profileOID, LockID: this.lockId, LockMessage: '' }, copy, source.Name),
          Name: name,
          Code: code,
        };
        // The copied children replace this record's; identity, lock, Product and the rest stay this record's.
        this.loadedProfile = {
          ...(this.loadedProfile ?? {}),
          Indicator: merged.Indicator,
          CrosstabVariables: merged.CrosstabVariables,
          IndicatorRestrictions: merged.IndicatorRestrictions,
        };
        this.closePanel();
        this.patchForm(merged);
        this.theForm.markAsDirty();
        this.rebuildCrosstabSession();
      },
      error: () => {
        this.spinner?.hide();
        this.toastService.genericToast('The profile could not be copied', 'Try again, or contact support.', 'error');
      },
    });
  }

  // ---------------------------------------------------------------------------
  // Save
  // ---------------------------------------------------------------------------

  /** CF-034 / audit matrix: Create vs. Modify comes from the route, not the (possibly allocated) OID. */
  protected override logAccessOnSave(theData: IndicatorProfileDefinitionEntity): AccessLogAction {
    const action = this.isNewRecord ? AccessLogAction.Create : AccessLogAction.Modify;
    this.postIndicatorProfileAccessLog(action, theData);
    return action;
  }

  /**
   * Posts this profile's audit-log entry directly, bypassing the base class's shared, stateful
   * `accessLogAdd()`/`this.AccessLogID` tracking — the same technique
   * `change-encounter-facility-tab.component.ts`'s own `logModify()` uses. That shared mechanism treats a
   * non-zero `AccessLogID` as "close this existing row" by default
   * (`AccessLogService.setAccessLogAction`'s `getCreateAccessLog`/`getModifyAccessLog` branches set
   * `EntryLog = false` whenever an OID is passed), and `accessLogAdd` remembers the FIRST row's ID for the
   * rest of the page's life — so Access, then Create, then Modify kept collapsing into that one shared row
   * instead of each becoming its own entry. Building a fresh `AccessLog` (never `this.accessLog`) and always
   * passing `OID = 0`/forcing `EntryLog = true` makes every post unconditionally a new row, for every action,
   * with no dependency on call order or prior state.
   */
  private postIndicatorProfileAccessLog(action: AccessLogAction, theData: IndicatorProfileDefinitionEntity): void {
    if (!(this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn)) {
      return;
    }
    const accessLog: AccessLog = this.accesslogService.setAccessLogAction(action, 0, GetDefaultAccessLog());
    // DINP is a non-patient dictionary-term record (modulecomponent.ts's own DINP branch, same zeroing).
    accessLog.FunctionCode = this.functionCode;
    accessLog.GenericID = theData?.profile?.Code ?? '';
    accessLog.EncounterOID = 0;
    accessLog.PatientOID = 0;
    accessLog.EmployeeOID = 0;
    accessLog.IncorrectPatientOID = 0;
    accessLog.NonPatientName = null;
    accessLog.EntryLog = true;
    accessLog.OID = 0;
    // AB#1778958: every row (the page's Access, each save / delete) is an entry row in the page's rows, open until the
    // page closes and then closed with the others (sharing the close time as Date/Time Out)
    accessLog.DataSaved = action !== AccessLogAction.Access;

    if (accessLog.Action === null) {
      return;
    }

    this.postSaveAccessRow(accessLog).subscribe({
      next: (logID: number) => {
        if (action === AccessLogAction.Access && !this.AccessLogID) {
          this.AccessLogID = logID;
        }
      },
      error: (err) => console.error('Error adding audit log', err),
    });
  }

  protected onSave(saveAndClose: boolean | null): void {
    if (saveAndClose === null) {
      return;
    }
    this.saveForm(saveAndClose);
  }

  /**
   * Save, in legacy's `FormDataSave` order (:792-887) — every refusal names its problem rather than disabling
   * the button (Save is never `[disabled]` for validity):
   * 1. at least one indicator row (:801-805, legacy's exact message);
   * 2. every field rule — `processInvalidSave` once for the grids (no toast) and once for the root (toast);
   * 3. not labels only (:855-860);
   * 4. empty crosstab rows — the cascade-warning Yes/No, default No (`ValidateDependentGrid`, `LoadFunctions.vb:1082`);
   * 5. the referential check — indicators deleted elsewhere since load (:813-853), in one server call.
   */
  public saveForm(saveAndClose: boolean = false): void {
    if (this.readOnly() || this.saveInFlight()) {
      return;
    }
    // AB#1808354: Save / Save & close must not persist, or close the Display properties panel, while it shows
    // an unresolved inline error — the same gate AB#1783045 already gives the panel's own header X and the
    // row-click toggle (openDisplayProperties); closePanelIfProperties below was the one closer that skipped it.
    if (this.openPanel() === 'properties' && this.displayPropertiesPanel?.hasErrors()) {
      this.submittedInvalid = true;
      this.toastService.genericToast('Cannot Save Form', 'One or more problems found', 'error');
      this.cd?.detectChanges();
      return;
    }
    this.closePanelIfProperties();
    this.indicatorArrayError.set('');
    this.beforeSave();

    // Same gate as Confirm: a missing/invalid Description or Code (header fields) blocks Save / Save & close
    // with the error toast and inline errors — checked first, so an empty indicator grid can't skip it.
    const headerFields = ['Name', 'Code', 'ProfileTitle'].map((f) => this.theForm.get(f));
    if (headerFields.some((c) => c?.invalid)) {
      headerFields.forEach((c) => c?.markAsTouched());
      this.submittedInvalid = true;
      this.toastService.genericToast('Cannot Save Form', 'One or more problems found', 'error');
      this.cd?.detectChanges();
      return;
    }

    // Create / Duplicate: a filled-in but unconfirmed header must be confirmed before the profile can save.
    if (!this.headerConfirmed()) {
      this.toastService.genericToast(
        'Cannot Save Form',
        'Confirm the Description and Code for this indicator profile',
        'warning'
      );
      return;
    }

    if (!this.indicators.controls.some((row) => this.rowHasContent(row))) {
      this.submittedInvalid = true;
      this.indicatorArrayError.set('noIndicators');
      // An empty grid gets only the inline message; added (but empty) rows also get the toast.
      if (this.indicators.length > 0) {
        this.toastService.genericToast('Cannot Save Form', 'One or more problems found', 'error');
      }
      return;
    }

    // Comments over the character limit must block the save with a clear message — the settings
    // panel may be closed, so processInvalidSave's generic toast would leave no visible field error.
    // Only fire this specific toast for the maxlength error; other errors (e.g. invalidCacheCharacters)
    // fall through to processInvalidSave's own "One or more problems found" toast.
    if (this.theForm.get('Comments')?.hasError('maxlength')) {
      this.submittedInvalid = true;
      this.toastService.genericToast(
        'Cannot Save Form',
        'Comments exceeds the maximum allowed length.',
        'error'
      );
      return;
    }

    if (!this.theForm.valid) {
      this.processInvalidSave(PROFILE_TAB, false, null, true);
      this.processInvalidSave(PROFILE_TAB, true);
      return;
    }

    if (!this.hasRealIndicator()) {
      this.submittedInvalid = true;
      this.indicatorArrayError.set('labelsOnly');
      this.toastService.genericToast('Cannot Save Form', 'One or more problems found', 'error');
      return;
    }

    const emptyCrosstabRows = this.crosstabs.controls.filter((row) => !Number(row.get('CrosstabVariable')?.value?.OID ?? 0));
    const proceed = (): void => this.checkDeletedIndicators(saveAndClose);
    if (emptyCrosstabRows.length) {
      this.confirmYesNo(
        'Midas',
        'An empty row has been detected in the Crosstab Variables grid.\nData associated with this row will be deleted if you continue.\nContinue saving?',
        () => {
          emptyCrosstabRows.forEach((row) => this.crosstabs.removeAt(this.crosstabs.controls.indexOf(row)));
          proceed();
        }
      );
      return;
    }
    proceed();
  }

  /**
   * The referential check. The record lock protects the profile, not the dictionary terms it references, so an
   * indicator deleted from SmarTrack Rules since load is only caught here. Legacy reloads (existing profile) or
   * silently wipes every grid (new profile); `D-15` lists the dead indicators and lets the user drop just those.
   */
  private checkDeletedIndicators(saveAndClose: boolean): void {
    const rows = this.indicators.controls.filter((row) => row.get('__isLabel')?.value !== true);
    const oids = rows.map((row) => Number(row.get('Indicator')?.value?.OID ?? 0) || 0);
    this.saveInFlight.set(true);
    this.subSink.sink = this.profileService.deletedIndicators(oids).subscribe({
      next: (deleted) => {
        this.saveInFlight.set(false);
        if (!deleted.length) {
          this.persist(saveAndClose);
          return;
        }
        const deadRows = rows.filter((row) => deleted.includes(Number(row.get('Indicator')?.value?.OID ?? 0)));
        const list = deadRows.map((row) => `  ${row.get('Indicator')?.value?.Name ?? ''}`).join('\n');
        const message =
          'This profile cannot be saved because its content has been altered\nfrom within another function. ' +
          `The following indicators have been deleted:\n${list}`;
        const buttons: ModalResponseButton[] = [
          { text: 'Cancel', value: 'cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
        ];
        if (this.profileOID > 0) {
          buttons.push({ text: 'Reload profile', value: 'reload', buttonType: MessageButtonType.secondary, action: MessageAction.save });
        }
        buttons.push({
          text: 'Remove deleted indicators',
          value: 'remove',
          buttonType: MessageButtonType.primary,
          action: MessageAction.save,
        });
        this.showUserMessage('Midas', message, MessageIcon.warning, buttons, (value) => {
          if (value === 'remove') {
            deadRows.forEach((row) => this.removeIndicatorRow(this.indicators.controls.indexOf(row)));
          } else if (value === 'reload') {
            this.reloadProfile();
          }
        });
      },
      error: () => {
        this.saveInFlight.set(false);
        this.toastService.genericToast('Changes could not be saved', 'Your changes are still on the form — try again.', 'error');
      },
    });
  }

  /** Legacy's existing-profile recovery (:851) — but the old lock is released first (legacy leaks it). */
  private reloadProfile(): void {
    const oldLock = this.lockId;
    this.lockId = 0;
    this.profileService.releaseLock(oldLock).subscribe({
      next: () => {
        this.loaded = false;
        this.closePanel();
        this.loadProfile();
      },
      error: () => this.loadProfile(),
    });
  }

  private persist(saveAndClose: boolean): void {
    this.saveInFlight.set(true);
    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    const payload = this.buildPayload();
    this.theData = { ...this.theData, OID: this.profileOID, LockID: this.lockId, profile: payload };

    // CF-034: the Create/Modify audit entry goes out BEFORE the save call, not from its response handler.
    const action = this.logAccessOnSave(this.theData);

    this.subSink.sink = this.profileService.set(payload).subscribe({
      next: (savedOID) => {
        this.spinner?.hide();
        this.saveInFlight.set(false);
        if (savedOID > 0) {
          this.afterSave(savedOID, saveAndClose, action, payload);
          return;
        }
        this.afterAccessLogSaveFailed();
        this.toastService.genericToast(
          'Changes could not be saved',
          'The server refused the save. Your changes are still on the form — try again.',
          'error'
        );
      },
      error: () => {
        this.spinner?.hide();
        this.saveInFlight.set(false);
        this.afterAccessLogSaveFailed();
        this.toastService.genericToast('Changes could not be saved', 'Your changes are still on the form — try again.', 'error');
      },
    });
  }

  private afterSave(savedOID: number, saveAndClose: boolean, action: AccessLogAction, payload: IndicatorProfiles): void {
    this.afterAccessLoggedSave(action);

    const wasNew = this.isNewRecord;
    // The server committed the reserved Code inside the save (CodeAutoAssignUpdate) — nothing left to cancel.
    this.reservedCode = '';
    this.isNewRecord = false;
    this.profileOID = savedOID;
    this.copyFromOID = 0;
    this.profileOIDSignal.set(savedOID);
    this.loadedProfile = { ...payload, OID: savedOID };
    this.rewriteURL();
    this.theData = { ...this.theData, OID: savedOID, profile: this.loadedProfile };
    this.submittedInvalid = false;
    this.theForm.markAsPristine();
    this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
    this.updateMyFooter({ description: `${this.theForm.get('Name')?.value ?? ''}` });
    this.profileService.notifyProfileChanged(savedOID);

    if (saveAndClose) {
      // Legacy deliberately does not release the lock after a save — the server releases it inside `…Set`
      // (ModuleBaseForm.vb:2227, `If Not Me.SaveBtnClicked`). Releasing that id again could free a recycled lock.
      this.lockId = 0;
      this.theData = { ...this.theData, LockID: 0 };
    } else if (wasNew) {
      // A first Save of a new profile keeps the form open on a record that now exists but was never locked.
      // Take its lock now (and pick up the server's view of the record).
      this.subSink.sink = this.profileService.get(savedOID, this.functionCode).subscribe({
        next: (profile) => {
          if (profile && this.handleLockInfo(profile)) {
            this.loadedProfile = { ...this.loadedProfile, ...profile, LockMessage: '' };
            this.theData = { ...this.theData, LockID: this.lockId, profile: this.loadedProfile };
          }
        },
        error: () => undefined,
      });
    }

    // noAccessLog: Create/Modify was posted before the call (CF-034). 4th arg null → the success toast (CF-004).
    this.afterSuccessfulSave(true, !saveAndClose, false, null);
    this.cd?.detectChanges();
  }

  /** Rewrites the `new-`/`dup-` segment to the saved OID so the pill stops being "new" (User Definition pattern). */
  private rewriteURL(): void {
    const tree = this.router.parseUrl(this.router.url);
    const segments = tree.root.children.primary?.segments;
    if (!segments?.length) {
      return;
    }
    segments[segments.length - 1].path = `${this.profileOID}`;
    const componentKey = `${this.moduleFunction.GetPillKey(this.functionCode, 0, 0, 0)}|${this.profileOID}`;
    const newUrl = this.router.serializeUrl(tree);
    this.updateMyFooter({ route: newUrl, componentKey });
    this.location.go(newUrl);
  }

  /**
   * The save payload, **spread over the record as loaded**, so members this screen never edits — `Product`, each
   * indicator's `SubHeading` (`D-27`) — reach IRIS unchanged rather than blanked (CF-027). `DateLastUpdate` and
   * `UpdateBy` are server-set and, as in legacy's own payload (a `New IndicatorProfiles`), not sent.
   */
  private buildPayload(): IndicatorProfiles {
    const raw = this.theForm.getRawValue() as {
      Name: string;
      Code: string;
      ProfileTitle: string;
      Comments: string;
      ShowConfidentialityStatement: boolean;
      Indicator: IndicatorRowValue[];
      CrosstabVariables: IndicatorProfilesCrosstabVariables[];
      IndicatorRestrictions: IndicatorProfilesIndicatorRestrictions[];
    };

    const indicators: IndicatorProfilesIndicator[] = (raw.Indicator ?? []).map((row) => {
      const isLabel = row.__isLabel === true;
      return {
        Color: row.Color ?? '',
        FontName: row.FontName ?? '',
        FontScript: row.FontScript ?? '',
        FontSize: row.FontSize ?? '',
        FontStyle: row.FontStyle ?? '',
        // A label row's text is also its column-0 text (legacy writes both, :1263).
        Indicator: isLabel ? { OID: 0, Name: row.LabelText ?? '', Code: '' } : row.Indicator,
        LabelText: row.LabelText ?? '',
        LinesToSkip: `${row.LinesToSkip ?? ''}`,
        SubHeading: row.SubHeading ?? '',
      };
    });

    const crosstabs: IndicatorProfilesCrosstabVariables[] = (raw.CrosstabVariables ?? [])
      .filter((row) => Number(row?.CrosstabVariable?.OID ?? 0) > 0)
      .map((row) => ({
        DictionaryNumber: Number(row.DictionaryNumber ?? 0) || 0,
        CrosstabVariable: row.CrosstabVariable,
        DictionaryValues: (row.DictionaryValues ?? []).filter((v) => Number(v?.DictionaryValue?.OID ?? 0) > 0),
        TextValues: (row.TextValues ?? []).filter((v) => `${v?.TextValue ?? ''}` !== ''),
      }));

    const restrictions: IndicatorProfilesIndicatorRestrictions[] = (raw.IndicatorRestrictions ?? []).filter(
      (row) => Number(row?.IndicatorRestrictions?.OID ?? 0) > 0
    );

    const payload: IndicatorProfiles = {
      ...(this.loadedProfile ?? {}),
      OID: this.profileOID,
      LockID: this.lockId,
      Name: `${raw.Name ?? ''}`.trim(),
      Code: `${raw.Code ?? ''}`,
      ProfileTitle: `${raw.ProfileTitle ?? ''}`,
      // Secure comments: strip the $C(4) mask IRIS prepends on load, or the Set routine errors (secure-comments §3).
      Comments: this.prepCommentForSave(`${raw.Comments ?? ''}`),
      ShowConfidentialityStatement: raw.ShowConfidentialityStatement === true,
      Indicator: indicators,
      CrosstabVariables: crosstabs,
      IndicatorRestrictions: restrictions,
    };
    delete payload.LockMessage;
    delete payload.DateLastUpdate;
    delete payload.UpdateBy;
    return payload;
  }

  /**
   * A stored Copy From term, or null. Session storage is client-writable, so the shape is checked — but a
   * dictionary term's OID may arrive as a numeric string ("42"), so it's coerced rather than type-checked.
   */
  private toCopyFromTerm(value: unknown): DictTerm | null {
    const term = value as { OID?: unknown; Name?: unknown; Code?: unknown } | null;
    const oid = Number(term?.OID);
    return term && Number.isInteger(oid) && oid > 0 && typeof term.Name === 'string'
      ? { OID: oid, Name: term.Name, Code: `${term.Code ?? ''}` }
      : null;
  }

  /** Invalid rows whose errors are showing without a save attempt (edited, or touched by a refused Add). */
  private visibleErrorRowIndexes(): number[] {
    return (this.indicators?.controls ?? [])
      .map((row, i) => (row.invalid && (row.dirty || row.touched) ? i : -1))
      .filter((i) => i >= 0);
  }

  /** Re-marks restored rows so their inline errors show again (patchForm rebuilds them pristine). */
  private restoreErrorRows(indexes: unknown): void {
    if (!Array.isArray(indexes)) {
      return;
    }
    indexes
      .filter((i): i is number => Number.isInteger(i) && i >= 0 && i < this.indicators.length)
      .forEach((i) => {
        const row = this.indicators.at(i) as UntypedFormGroup;
        Object.values(row.controls).forEach((control) => {
          if (control.invalid) {
            control.markAsDirty();
            control.markAsTouched();
          }
        });
        row.markAsTouched();
      });
  }

  private hasRealIndicator(): boolean {
    return (this.indicators?.controls ?? []).some(
      (row) => row.get('__isLabel')?.value !== true && Number(row.get('Indicator')?.value?.OID ?? 0) > 0
    );
  }

  private rowHasContent(row: AbstractControl): boolean {
    return row.get('__isLabel')?.value === true
      ? `${row.get('LabelText')?.value ?? ''}`.trim() !== ''
      : Number(row.get('Indicator')?.value?.OID ?? 0) > 0;
  }

  private closePanelIfProperties(): void {
    if (this.openPanel() === 'properties') {
      this.closePanel();
    }
  }

  // ---------------------------------------------------------------------------
  // Delete / Cancel / exit
  // ---------------------------------------------------------------------------

  protected onCancel(): void {
    this.cancelForm(this.theForm, this.theData, this.accessLog);
  }

  /**
   * Hard delete (`D-16`). Confirm defaults to **Cancel** (`MessageBoxDefaultButton.Button2`, :1105). After a delete
   * legacy relabels Cancel to Close so no unsaved-changes prompt appears (:1110); here the dirty flag is cleared and
   * the page left directly. The cancel branch resolves nothing — no shared `''` sentinel (CF-008).
   */
  protected deleteProfile(): void {
    if (!this.showDeleteButton()) {
      return;
    }
    const name = `${this.theForm.get('Name')?.value ?? ''}`;
    this.showUserMessage(
      'Delete Indicator Profile',
      `${name} will be deleted.`,
      MessageIcon.warning,
      [
        { text: 'Cancel', value: 'cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        { text: 'OK', value: 'ok', buttonType: MessageButtonType.primary, action: MessageAction.save },
      ],
      (value) => {
        if (value === 'ok') {
          this.runDelete();
        }
      }
    );
  }

  private runDelete(): void {
    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.subSink.sink = this.profileService.delete(this.profileOID).subscribe({
      next: () => {
        this.spinner?.hide();
        // Legacy: DataDeletedUsingFunction on the exit log.
        this.AccessLogSaved = true;
        this.postIndicatorProfileAccessLog(AccessLogAction.Delete, this.theData);
        this.profileService.notifyProfileChanged(this.profileOID);
        this.toastService.genericToast('Profile deleted', `${this.theForm.get('Name')?.value ?? ''} was deleted.`, 'success');
        this.theForm.markAsPristine();
        this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
        this.cleanupPage(this.lockId);
        void this.router.navigate([this.getReturnRoute()]);
      },
      error: () => {
        this.spinner?.hide();
        this.toastService.genericToast('The profile could not be deleted', 'Try again, or contact support.', 'error');
      },
    });
  }

  /**
   * Every exit path — Cancel, Save & close, pill X, delete, discard — reaches here: release this pill's own lock
   * (`core/Unlock`, legacy's generic `LockRelease`) and hand back an unused reserved Code (`CodeAutoAssignCancel`,
   * `MaintenanceBaseForm.vb:217`). `super.cleanupPage(0)`: the base's `removeLock` is `UnlockFunction`, a different
   * server routine.
   */
  override cleanupPage(lockOID?: number): void {
    this.releaseLock(lockOID);
    this.releaseReservedCode();
    super.cleanupPage(0);
  }

  /** Fire-and-forget, deliberately not on subSink: teardown would cancel it and leave the record locked. */
  private releaseLock(extraLockId?: number): void {
    const ids = new Set<number>([this.lockId, extraLockId ?? 0]);
    this.lockId = 0;
    ids.forEach((lockId) => {
      if (lockId > 0) {
        this.profileService.releaseLock(lockId).subscribe({ error: () => undefined });
      }
    });
  }

  private releaseReservedCode(): void {
    if (!this.reservedCode || !this.isNewRecord) {
      return;
    }
    const code = this.reservedCode;
    this.reservedCode = '';
    this.profileService.cancelReservedCode(code).subscribe({ error: () => undefined });
  }

  // ---------------------------------------------------------------------------
  // Messages
  // ---------------------------------------------------------------------------

  private showBlockingMessage(title: string, message: string, leaveOnOk: boolean = false): void {
    this.showUserMessage(
      title,
      message,
      MessageIcon.warning,
      [{ text: 'OK', value: 'ok', buttonType: MessageButtonType.primary, action: MessageAction.close }],
      () => {
        if (leaveOnOk) {
          this.leavePage(this.theData, this.accessLog);
        }
      }
    );
  }

  /** A Yes/No confirm. Left=No (secondary), Right=Yes (primary) per the modal button standard. */
  private confirmYesNo(title: string, message: string, onYes: () => void, onNo?: () => void): void {
    this.showUserMessage(
      title,
      message,
      MessageIcon.warning,
      [
        {
          text: 'No',
          value: 'no',
          buttonType: MessageButtonType.secondary,
          action: MessageAction.close,
        },
        {
          text: 'Yes',
          value: 'yes',
          buttonType: MessageButtonType.primary,
          action: MessageAction.save,
        },
      ],
      (value) => {
        // "No" closes without recording a value, so anything but an explicit Yes counts as No.
        if (value === 'yes') {
          onYes();
        } else {
          onNo?.();
        }
      }
    );
  }

  /** `showMessage` returns the service-wide `onHide` — unsubscribe on the first emission (User Definition). */
  private showUserMessage(
    title: string,
    message: string,
    icon: MessageIcon,
    buttons: ModalResponseButton[],
    onClose?: (value: string) => void
  ): void {
    const onHide = this.showMessage(title, message, icon, buttons);
    const subscription = onHide.subscribe(() => {
      subscription.unsubscribe();
      const value = `${(this.saveWarningRef?.content as { value?: string })?.value ?? ''}`;
      if (onClose) {
        onClose(value);
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Pill state
  // ---------------------------------------------------------------------------

  protected override getDataToStore(): IndicatorProfileDefinitionStorageEntity {
    const panel = this.panelSnapshot.panel ?? this.openPanel();
    const index = this.panelSnapshot.panel ? this.panelSnapshot.index : this.panelRowIndex();
    return {
      functionCode: this.functionCode,
      theData: { ...this.theData, profile: this.loadedProfile ?? undefined },
      // Raw, so the in-progress edit — including label flags and unsaved formatting — survives the round trip.
      formValue: this.theForm.getRawValue() as IndicatorProfiles,
      loaded: this.loaded,
      readOnly: this.readOnly(),
      lockMessage: this.lockMessage(),
      lockId: this.lockId,
      lockMessageShown: this.lockMessageShown,
      isNewRecord: this.isNewRecord,
      reservedCode: this.reservedCode,
      openPanel: panel,
      panelRowIndex: index,
      secureComments: this.secureComments,
      secureOverride: this.secureOverride,
      headerConfirmed: this.headerConfirmed(),
      indicatorArrayError: this.indicatorArrayError(),
      errorRowIndexes: this.visibleErrorRowIndexes(),
      codeDuplicate: this.codeDuplicateFound(),
      propertiesDraft:
        panel === 'properties' ? (this.panelSnapshot.panel ? this.panelSnapshot.draft ?? null : this.propertiesDraft) : null,
      crosstabExpandedOIDs: this.crosstabExpandedOIDs,
      descriptionMaxLength: this.descriptionMaxLength(),
    } as IndicatorProfileDefinitionStorageEntity;
  }

  /**
   * Restores the pill. `loaded` comes back first so the round trip does not re-GET — which would also take a
   * second lock on a record this session already holds. Session storage is client-writable, so the lock id is
   * treated as untrusted input.
   */
  protected override assignDataFromStorage(stored: IndicatorProfileDefinitionStorageEntity): void {
    if (!stored) {
      return;
    }
    this.theData = stored.theData ?? this.theData;
    this.loadedProfile = stored.theData?.profile ?? null;
    this.loaded = stored.loaded === true && !!stored.formValue;
    this.lockMessage.set(`${stored.lockMessage ?? ''}`);
    this.lockMessageShown = stored.lockMessageShown === true;
    this.lockId = Number.isInteger(stored.lockId) && stored.lockId > 0 ? stored.lockId : 0;
    this.isNewRecord = stored.isNewRecord === true;
    this.reservedCode = typeof stored.reservedCode === 'string' ? stored.reservedCode : '';
    this.secureComments = stored.secureComments === true;
    this.secureOverride = stored.secureOverride === true;
    this.crosstabExpandedOIDs = Array.isArray(stored.crosstabExpandedOIDs)
      ? stored.crosstabExpandedOIDs.map((oid) => Number(oid) || 0)
      : [];
    if (stored.readOnly === true) {
      this.setReadOnly(true);
    }
    if (typeof stored.headerConfirmed === 'boolean') {
      this.headerConfirmed.set(stored.headerConfirmed);
    }
    if (stored.indicatorArrayError === 'noIndicators' || stored.indicatorArrayError === 'labelsOnly') {
      this.indicatorArrayError.set(stored.indicatorArrayError);
    }
    if (this.loaded) {
      this.patchForm(stored.formValue);
      // AB#1806448: patchForm's own applyDescriptionMaxLength just recomputed the ceiling from
      // loadedProfile (the original, un-ratcheted server value) — reassert any reduction a prior Apply
      // already committed before this pill round-trip, so navigating away and back can't undo it.
      if (typeof stored.descriptionMaxLength === 'number' && stored.descriptionMaxLength > 0) {
        this.ratchetDescriptionMaxLengthDown(stored.descriptionMaxLength);
      }
      // The unconfirmed Copy From pick rides formValue (like Worklist Rule Definition's CopyFrom field).
      const copyFrom = this.toCopyFromTerm((stored.formValue as { CopyFrom?: unknown })?.CopyFrom);
      if (copyFrom && !this.headerConfirmed()) {
        this.theForm.get('CopyFrom')?.setValue(copyFrom, { emitEvent: false });
        this.copyFromDraft.set(copyFrom);
      }
      this.restoreErrorRows(stored.errorRowIndexes);
      if (stored.codeDuplicate === true) {
        this.onCodeBlur();
      }
    }
    this.pendingPanel = {
      panel: stored.openPanel ?? null,
      index: Number(stored.panelRowIndex ?? -1),
      propertiesDraft: toIndicatorFormatDraft(stored.propertiesDraft),
    };
  }
}
