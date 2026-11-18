import { ChangeDetectorRef, Component, DoCheck, OnDestroy, OnInit, ViewEncapsulation, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, FormGroup, UntypedFormArray, UntypedFormGroup, Validators } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { Observable, of, tap } from 'rxjs';
import { from } from 'linq-to-typescript';
import {
  AccessLogAction,
  Dictionary,
  MedicalHistory,
  MedicalHistoryExtendedScreenTuple,
  MultipleDictLookupResults,
  UserFormForm,
} from 'projects/cm-midas-api';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DictLookupAndLookupResults, DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { isIOSDevice, withoutSecureCommentMarkers } from 'src/cm-core/classes/utilities';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import {
  MedicalHistoryGridState,
  MedicalHistoryStorageEntity,
  MedicalHistoryTabs,
  getMedicalHistoryTabReferences,
} from 'src/cm-model/patient-registration';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { RegistrationService } from 'src/cm-services/registration/registration.service';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  DictionaryService,
  LockingService,
  OpenitemsService,
  PatientService,
  closePillEventData,
} from 'src/cm-services/public-api';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { expandRowDetail } from 'src/cm-case-management/cm-case-management';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { MedicalHistoryTestIds } from './medical-history.testids';

/** Medical History screen - one component for both `PMHE` (entry) and `PMHI` (inquiry).
 *
 *  Legacy `MedHxEntry.vb` / `MedHxInquiry.vb` are two WinForms; that split is a legacy-architecture
 *  fact, not a target requirement. `setInquiryMode(...)` toggles the single component at runtime,
 *  matching `RegistrationComponent` (`REG`/`REGI`) and `EncounterComponent` (`EE`/`EI`).
 *
 *  Five owned collections round-trip through `MedHxSet`: `Allergies`, `Immunizations`,
 *  `PatientIdentifiedIllnesses`, `Medications`, `DiagnosticTests`. Every other `MedicalHistory` member
 *  (`MajorProblems`, `MinorProblems`, `LabTests`, `RadiologyTests`, `OtherTests`, `Problems`,
 *  `Diagnoses`, `Procedures`, `EncounterDxProcs`) is left untouched on `theData` so legacy `MHPLE`
 *  and the encounter forms keep what they wrote (`legacy-roundtrip-pattern.md` §5a).
 */
@Component({
  selector: 'cm-medical-history',
  standalone: false,
  /* Exception A shell convention (`avoidable-denied`, `certification`, `discharge-planning`): the shell's
   * own layout rules have to reach the projected header / footer / `cm-app-grid` children, all of which are
   * separate components. With emulated encapsulation `.padding-content` and the footer overrides never
   * applied to them, so the header/footer sat at a different inset than the tab card. */
  encapsulation: ViewEncapsulation.None,
  templateUrl: './medical-history.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './medical-history.component.scss',
})
export class MedicalHistoryComponent
  extends ModuleComponent<MedicalHistory, MedicalHistoryStorageEntity>
  implements OnInit, OnDestroy, DoCheck
{
  readonly testIds: Readonly<Record<string, string>> = MedicalHistoryTestIds;


  /* `cptCopyright$` is inherited from `ModuleComponent` - re-declaring it here shadowed the base field
   * with one initialized before this subclass's own `commonPropertiesService` parameter property was
   * assigned, which is the other half of why the CPT notice was always empty. */

  /** Container for the extended-screen (User Fields) form. */
  public extScreenData: UserFormForm = {};

  /** Alloy tab index (1-based, matching how `selectedTabWithInfo` reports it). */
  public selectedTabIndex: number = 1;

  /** True on iPad-sized viewports - swaps `padding-content` for `px-3`, per the Exception A shell. */
  public isTabDevice: boolean;

  /** true while a save is in flight, so the footer buttons cannot be double-fired. */
  public saveBtnDisabledStatus: boolean;

  /** true when the user pressed Save & close rather than Save. */
  public saveAndCloseStatus: boolean = false;

  /** Drives the focus-first-invalid directive after a blocked save. */
  public focusInvalidField: boolean = false;

  /** `SaveOnly` flag on the save payload: 1 = stay on the screen, null = redirect. */
  public saveOnly: number;

  /** Per-grid expansion state, restored from the pill. Held locally rather than in
   *  `CmCaseManagementService.customGridState`, whose seven keys are a fixed set that all alias one
   *  object literal - writing Medical History state there would corrupt the HCM screens. */
  public gridState: MedicalHistoryGridState = {
    Allergies: { ID: -1, Status: false },
    Immunizations: { ID: -1, Status: false },
    PatientIdentifiedIllnesses: { ID: -1, Status: false },
    Medications: { ID: -1, Status: false },
    DiagnosticTests: { ID: -1, Status: false },
  };

  /** Allergy dictionary (`Allergies_218`). */
  public allergyDict: DictLookupAndLookupResults;

  /** Reaction dictionary (`MedicationReaction_46`). */
  public reactionDict: DictLookupAndLookupResults;

  /** Immunization dictionary (`Immunization_510`). */
  public immunizationDict: DictLookupAndLookupResults;

  /** Medication dictionary (`Formulary_47`). */
  public medicationDict: DictLookupAndLookupResults;

  /** Medication frequency dictionary (`MedicationFrequency_49`). */
  public frequencyDict: DictLookupAndLookupResults;

  /** Diagnostic test dictionary (`DiagnosticTest_511`). */
  public diagnosticTestDict: DictLookupAndLookupResults;

  /** The Route dictionary actually bound to the Medications grid - mode-based (CF-015, divergence
   *  row 9): `MedicationRoute_509` in entry, `DrugRouteOfAdmin_48` in inquiry, exactly as legacy
   *  `MedHxEntry` / `MedHxInquiry` did on the same DTO member. Resolved in `resolveRouteDictionary()`
   *  rather than computed in the template, per the repo rule against logic-bearing template getters. */
  public routeDict: DictLookupAndLookupResults;

  /** CF-021 - the message shown when a grid affordance was refused because a row has unresolved errors. */
  public blockedRowMessage: string = null;

  /** `MedicalHistoryTabs` for the template's tab-validity icons. */
  public tabs = MedicalHistoryTabs;

  public PhysicianLookup: string | number;
  private medicationRouteDict: DictLookupAndLookupResults;
  private drugRouteOfAdminDict: DictLookupAndLookupResults;
  public UserOID: string | number;

  constructor(
    authenticationService: AuthenticationService,
    patientService: PatientService,
    fb: FormBuilder,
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
    protected toastService: ToastNotificationService,
    private registrationService: RegistrationService,
    private dictionaryService: DictionaryService,
    private cmcasemanagement: CmCaseManagementService,
    /* Must be injected *and* forwarded to `super(...)`: `ModuleComponent.cptCopyright$` is a field
     * initializer over `this.commonPropertiesService`, which is only set by the base constructor's
     * parameter property. Declaring it here without passing it through left the base field undefined,
     * so the CPT/AMA notice never rendered (divergence row 14). */
    public commonPropertiesService: CommonPropertiesService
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
      CMFunctionsTree.MedicalHistory,
      helpService,
      toastService,
      commonPropertiesService
    );
    this.formName = 'Medical History';
    this.isTabDevice = isIOSDevice();
  }

  public async ngOnInit(): Promise<void> {
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    await this.beforeOnInit();
    this.rulesService.setValidationDisplayStatus(this.submittedInvalid);
    this.rulesService.setclikedsaveformStatus(false);
    this.rulesService.setValidationDisplayStatus(false);
    this.PhysicianLookup = this.authenticationService.getSessionId();
    this.UserOID = this.authenticationService.getUser().OID;
    this.addNewEntry();
  }

  public ngOnDestroy(): void {
    super.ngOnDestroy();
  }

  /** Loads the five local dictionaries the grids need, plus both Route vocabularies. */
  protected loadLocalDictionaries(): void {
    this.subSink.sink = this.dictionaryService
      .getDictionaries([
        DictionaryEnum.Allergies,
        DictionaryEnum.MedicationReaction,
        DictionaryEnum.Immunization,
        DictionaryEnum.Formulary,
        DictionaryEnum.MedicationFrequency,
        DictionaryEnum.MedicationRoute,
        DictionaryEnum.DrugRouteOfAdmin,
        DictionaryEnum.DiagnosticTest,
      ] as Dictionary[])
      .pipe(
        tap((response: MultipleDictLookupResults[]) => {
          const lookup = from(response);
          this.allergyDict = lookup
            .where((r) => r.DictNum === DictionaryEnum.Allergies)
            .first() as DictLookupAndLookupResults;
          this.reactionDict = lookup
            .where((r) => r.DictNum === DictionaryEnum.MedicationReaction)
            .first() as DictLookupAndLookupResults;
          this.immunizationDict = lookup
            .where((r) => r.DictNum === DictionaryEnum.Immunization)
            .first() as DictLookupAndLookupResults;
          this.medicationDict = lookup
            .where((r) => r.DictNum === DictionaryEnum.Formulary)
            .first() as DictLookupAndLookupResults;
          this.frequencyDict = lookup
            .where((r) => r.DictNum === DictionaryEnum.MedicationFrequency)
            .first() as DictLookupAndLookupResults;
          this.medicationRouteDict = lookup
            .where((r) => r.DictNum === DictionaryEnum.MedicationRoute)
            .first() as DictLookupAndLookupResults;
          this.drugRouteOfAdminDict = lookup
            .where((r) => r.DictNum === DictionaryEnum.DrugRouteOfAdmin)
            .first() as DictLookupAndLookupResults;
          this.diagnosticTestDict = lookup
            .where((r) => r.DictNum === DictionaryEnum.DiagnosticTest)
            .first() as DictLookupAndLookupResults;
          this.resolveRouteDictionary();
        })
      )
      .subscribe();
  }

  /** Picks the Route vocabulary for the current mode (CF-015 / divergence row 9). */
  private resolveRouteDictionary(): void {
    this.routeDict = this.isInquiryMode ? this.drugRouteOfAdminDict : this.medicationRouteDict;
  }

  /* Form model - one FormArray per owned collection. Nothing else is bound, so every unowned
   * `MedicalHistory` member survives the `{ ...theData, ...formValue }` merge untouched. */
  protected getReactiveForm(): FormGroup {
    return this.fb.group({
      Allergies: this.fb.array([]),
      Immunizations: this.fb.array([]),
      PatientIdentifiedIllnesses: this.fb.array([]),
      Medications: this.fb.array([]),
      DiagnosticTests: this.fb.array([]),
    });
  }

  /** Row factory - `Allergies`. Method name must equal the grid's `pTableParam.id`. */
  private Allergies(data?, index?): FormGroup {
    return this.fb.group({
      isNew: [data?.isNew ?? false],
      FieldID: [index ?? ''],
      Allergy: [
        data?.Allergy ?? this.emptyDictEntry,
        [Validators.required, this.customValidators.dictionaryRequiredValidator()],
      ],
      DateOfReaction: [data?.DateOfReaction ?? '', this.customValidators.dateSyntaxValidator()],
      Reaction: [data?.Reaction ?? this.emptyDictEntry],
    });
  }

  /** Row factory - `Immunizations`. */
  private Immunizations(data?, index?): FormGroup {
    return this.fb.group({
      isNew: [data?.isNew ?? false],
      FieldID: [index ?? ''],
      Immunization: [
        data?.Immunization ?? this.emptyDictEntry,
        [Validators.required, this.customValidators.dictionaryRequiredValidator()],
      ],
      DateOfImmunization: [data?.DateOfImmunization ?? '', this.customValidators.dateSyntaxValidator()],
    });
  }

  /** Row factory - `PatientIdentifiedIllnesses`.
   *  `StatusOfIllness` has no UI on this screen - it is owned by the legacy `MHPLE` form, which is
   *  still live. The control exists so the value round-trips instead of being nulled on save. */
  private PatientIdentifiedIllnesses(data?, index?): FormGroup {
    return this.fb.group({
      isNew: [data?.isNew ?? false],
      FieldID: [index ?? ''],
      PatientIdentifiedIllness: [
        data?.PatientIdentifiedIllness ?? '',
        [Validators.required, Validators.maxLength(100), this.customValidators.noInvalidCacheCharacters()],
      ],
      DateOfIllness: [data?.DateOfIllness ?? '', this.customValidators.dateSyntaxValidator()],
      StatusOfIllness: [data?.StatusOfIllness ?? this.emptyDictEntry],
    });
  }

  /** Row factory - `Medications`. The date pair replaces legacy's keystroke-cancelling MessageBox
   *  (`MedHxEntry.vb:906-921`) with a reactive validator pair - same rule, different moment
   *  (divergence row 3). */
  private Medications(data?, index?): FormGroup {
    return this.fb.group({
      isNew: [data?.isNew ?? false],
      FieldID: [index ?? ''],
      Medications: [
        data?.Medications ?? this.emptyDictEntry,
        [Validators.required, this.customValidators.dictionaryRequiredValidator()],
      ],
      Dose: [data?.Dose ?? '', [Validators.maxLength(20), this.customValidators.noInvalidCacheCharacters()]],
      Frequency: [data?.Frequency ?? this.emptyDictEntry],
      Route: [data?.Route ?? this.emptyDictEntry],
      DateOfMedStart: [
        data?.DateOfMedStart ?? '',
        [
          this.customValidators.dateSyntaxValidator(),
          this.customValidators.notAfterOtherDateValidator('DateOfMedStop', 'End date'),
        ],
      ],
      DateOfMedStop: [
        data?.DateOfMedStop ?? '',
        [
          this.customValidators.dateSyntaxValidator(),
          this.customValidators.notBeforeOtherDateValidator('DateOfMedStart', 'Start date'),
        ],
      ],
      OrderingPhysician: [data?.OrderingPhysician ?? this.emptyDictEntry],
    });
  }

  /** Row factory - `DiagnosticTests`. */
  private DiagnosticTests(data?, index?): FormGroup {
    return this.fb.group({
      isNew: [data?.isNew ?? false],
      FieldID: [index ?? ''],
      DiagnosticTest: [
        data?.DiagnosticTest ?? this.emptyDictEntry,
        [Validators.required, this.customValidators.dictionaryRequiredValidator()],
      ],
      DateOfTest: [data?.DateOfTest ?? '', this.customValidators.dateSyntaxValidator()],
      TestResult: [
        data?.TestResult ?? '',
        [Validators.maxLength(100), this.customValidators.noInvalidCacheCharacters()],
      ],
    });
  }

  protected getTabReferences(): { ByField; ByTab? } {
    return getMedicalHistoryTabReferences();
  }

  /** Fetches the record. `PMHI` passes `inquiryMode = true`, which is what selects legacy's
   *  inquiry-side vocabulary on the server. */
  public loadTheData(): void {
    this.subSink.sink = this.registrationService.getMedicalHistory(this.patientOID).subscribe({
      next: (response: MedicalHistoryExtendedScreenTuple) => {
        this.theData = response?.Data ?? {};
        this.extScreenData = response?.ExtScreenData;
        /* `MedHxGet` returns OID 0 for a patient with no Medical History yet; the save contract is
         * `OID = PatientOID`, so the route's patient id is authoritative. */
        if (this.patientOID && !this.theData.PatientOID) {
          this.theData.PatientOID = this.patientOID;
        }
        this.addAdditionalControls();
        this.logEntryAccess();
        this.assignFields(false);
        this.spinner?.hide();
      },
      error: () => {
        this.spinner?.hide();
        this.toastService.ErrorToast();
      },
    });
  }

  /** Pushes one row FormGroup per persisted row. Never expands a row (CF-021: auto-expanding on load
   *  steals focus and fights pill restore). */
  public addAdditionalControls(): void {
    this.pushRows('Allergies', this.theData?.Allergies);
    this.pushRows('Immunizations', this.theData?.Immunizations);
    this.pushRows('PatientIdentifiedIllnesses', this.theData?.PatientIdentifiedIllnesses);
    this.pushRows('Medications', this.theData?.Medications);
    this.pushRows('DiagnosticTests', this.theData?.DiagnosticTests);
  }

  /** Rebuilds one FormArray from its persisted rows.
   * @param name is the FormArray / row-factory name
   * @param rows are the persisted rows, possibly undefined
   */
  private pushRows(name: string, rows: unknown[]): void {
    const formArray = this.theForm?.get(name) as UntypedFormArray;
    if (!formArray) {
      return;
    }
    formArray.clear();
    rows?.forEach((row, i) => formArray.push(this[name](row, i) as FormGroup));
  }

  /** Access log on open - Access for an existing Medical History. AB#1778958: a patient with no Medical History yet
   *  (New) writes no row on open; its first save writes the Create. `PMHI` writes no log at all, matching
   *  `MedHxInquiry`. formState is set first so the base class's new-record check sees it. */
  private logEntryAccess(): void {
    this.formState = this.getFormNewState();
    this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.theData);
  }

  /** True when the screen was launched with the inquiry function code. Distinct from `isInquiryMode`,
   *  which is also true when the record was locked and the user chose read-only - a forced-read-only
   *  `PMHE` still writes its entry access log (see the audit matrix). */
  private isInquiryModeCode(): boolean {
    return this.functionCode === CMFunctionsTree.MedicalHistory.IDView;
  }

  /** Toggles read-only and rewrites the pill title. Also re-resolves the Route vocabulary, since it
   *  depends on the mode this call establishes.
   *
   *  No `gridData` argument: unlike `discharge.component.ts`, this screen must NOT re-enable its grids
   *  after `theForm.disable()` — `enableDependantGrids` cascades Angular's forms-disabled state to every
   *  child control (`cm-date`/`cm-text` implement `setDisabledState`), making them editable again and
   *  defeating `[disabled]="isInquiry"` on the template. Matching `certifications-tab.component.ts` /
   *  `entries.component.ts`, row expand/collapse never needs the form re-enabled - `GridComponent.rowExpand`
   *  only checks `theForm.status !== 'PENDING'`, which a `DISABLED` form still satisfies. */
  protected onAssignedField(): void {
    this.setInquiryMode(this.theData, 'PMHI', 'PMHE', this.theForm, 'Medical History - Read-Only');
    this.resolveRouteDictionary();
  }

  ngDoCheck(): void {
    if (this.isInquiryMode) {
      return;
    }
    super.ngDoCheck();
  }

  public getDataToStore(): MedicalHistoryStorageEntity {
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
    }
    /* `theForm.value` omits a disabled control, so an inquiry-mode snapshot would blank every grid.
     * `getRawValue()` is the disabled-safe read. */
    this.theData = { ...this.theData, ...(this.theForm as UntypedFormGroup).getRawValue() };
    /* Capture the expanded row's stable `FieldID` *before* cleanup splices blank rows out - the grid
     * addresses rows by array index, so removing a row ahead of the open one would otherwise leave the
     * stored index pointing at the wrong row (or past the end) on restore. */
    const expandedFieldIDs = this.captureExpandedFieldIDs();
    this.captureTouchedState();
    /* Deliberately NOT `cleanUpForm()`: a session snapshot is an in-progress edit, not a save. Dropping
     * the open-but-still-blank row here is what made "expand a new row, leave the module, come back"
     * lose both the row and its expansion state - there was nothing left in `theData` to restore. The
     * *save* path still runs the unconditional `cleanUpForm()` via `updateModelFromForm()`, so a blank
     * row is never persisted. */
    this.cleanUpFormPreservingExpandedRows();
    this.remapGridStateByFieldID(expandedFieldIDs);
    return {
      theData: this.theData,
      patient: this.patient,
      extScreenData: this.extScreenData,
      selectedTabIndex: this.selectedTabIndex,
      customGridState: this.gridState,
      formState: this.formState,
      submittedInvalid: this.submittedInvalid,
    } as MedicalHistoryStorageEntity;
  }

  protected assignDataFromStorage(storedData: MedicalHistoryStorageEntity): void {
    /* CF-005 - the pill's own close button must reach `cancelForm`, which releases the lock. The base
     * class subscribes on the fresh-load path only, so the restore path re-subscribes here. */
    this.subSink.sink = this.openItemsService?.pillCloseEvent?.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.theForm, this.theData, this.accessLog, event.closeDirtyForm);
      }
    });
    if (storedData) {
      this.theData = storedData.theData;
      this.extScreenData = storedData.extScreenData;
      this.patient = storedData.patient;
      this.selectedTabIndex = storedData.selectedTabIndex ?? 1;
      this.gridState = storedData.customGridState ?? this.gridState;
      this.formState = storedData.formState;
      this.submittedInvalid = storedData?.submittedInvalid;
    }
    /* FormArrays are rebuilt first, then the restored indices are clamped against them - the template
     * re-binds `[expandedRowIndex]="gridState.X"` on the next change-detection pass, so the index must
     * already be valid for the array the grid is about to render. */
    this.addAdditionalControls();
    this.clampGridStateToRows();
    this.restoreTouchedState();
    this.spinner?.hide();
  }

  /** Collapses any grid whose restored index no longer addresses a row (a payload stored before the
   *  `FieldID` remap, or rows removed in another session). Cheaper than restoring the wrong row. */
  private clampGridStateToRows(): void {
    MedicalHistoryComponent.gridNames.forEach((name) => {
      const state = this.gridState?.[name];
      const length = (this.theForm?.get(name) as UntypedFormArray)?.length ?? 0;
      if (state && (state.ID < 0 || state.ID >= length)) {
        this.gridState[name] = { ID: -1, Status: false };
      }
    });
  }

  /** Records whether the user had already interacted with each grid's open row, so the restored row comes
   *  back showing the same inline errors. The templates gate every error on `invalid && touched`, and a
   *  rebuilt FormArray is pristine/untouched - without this, a row the user had edited into an invalid
   *  state would restore looking clean. Only ever set from the *user's* own touched state, so a freshly
   *  added row the user never touched still restores without red. */
  private captureTouchedState(): void {
    MedicalHistoryComponent.gridNames.forEach((name) => {
      const state = this.gridState?.[name];
      if (!state?.Status || !(state.ID >= 0)) {
        return;
      }
      const row = (this.theForm?.get(name) as UntypedFormArray)?.at?.(state.ID);
      this.gridState[name] = { ...state, Touched: !!row?.touched };
    });
  }

  /** Re-marks the restored open row as touched when the user had touched it before leaving, so its
   *  `invalid && touched` inline errors are visible again on the row the grid re-opens. */
  private restoreTouchedState(): void {
    MedicalHistoryComponent.gridNames.forEach((name) => {
      const state = this.gridState?.[name];
      if (!state?.Status || !state?.Touched || !(state.ID >= 0)) {
        return;
      }
      (this.theForm?.get(name) as UntypedFormArray)?.at?.(state.ID)?.markAllAsTouched();
    });
  }

  /** Session-snapshot cleanup: drops blank rows exactly as `cleanUpForm()` does, except for the row a grid
   *  currently has open. An open blank row is an edit in progress - splicing it out is what lost both the
   *  row and the grid's expansion state across a pill round-trip. The save path is unaffected.
   */
  private cleanUpFormPreservingExpandedRows(): void {
    MedicalHistoryComponent.gridNames.forEach((name) => {
      const rows = this.theData?.[name] as { FieldID?: number }[];
      const state = this.gridState?.[name];
      const keptRow = state?.Status && state?.ID >= 0 ? rows?.[state.ID] : null;
      this.clearEmpty(rows);
      /* `clearEmpty` splices in place, so a kept row that was blank has to be re-inserted at its index. */
      if (keptRow && rows && !rows.includes(keptRow)) {
        rows.splice(Math.min(state.ID, rows.length), 0, keptRow);
      }
    });
  }

  /** The five grid / FormArray names, in the order the DTO carries them. */
  private static readonly gridNames: (keyof MedicalHistoryGridState)[] = [
    'Allergies',
    'Immunizations',
    'PatientIdentifiedIllnesses',
    'Medications',
    'DiagnosticTests',
  ];

  /** Reads the `FieldID` of each grid's currently expanded row, before `cleanUpForm()` can renumber the
   *  arrays. `gridState` stores an array *index*, which is only meaningful against the array it was
   *  captured from.
   * @returns the expanded row's `FieldID` per grid, or null where nothing is expanded
   */
  private captureExpandedFieldIDs(): Record<string, number> {
    const captured: Record<string, number> = {};
    MedicalHistoryComponent.gridNames.forEach((name) => {
      const state = this.gridState?.[name];
      const rows = this.theData?.[name] as { FieldID?: number }[];
      captured[name] = state?.Status && state?.ID >= 0 && rows?.[state.ID] ? rows[state.ID].FieldID ?? null : null;
    });
    return captured;
  }

  /** Rewrites each grid's stored index so it still addresses the same row after `cleanUpForm()` spliced
   *  blank rows out. A row that was itself dropped collapses the grid rather than restoring a neighbour.
   * @param expandedFieldIDs the per-grid `FieldID` captured before cleanup
   */
  private remapGridStateByFieldID(expandedFieldIDs: Record<string, number>): void {
    MedicalHistoryComponent.gridNames.forEach((name) => {
      const fieldID = expandedFieldIDs?.[name];
      if (fieldID === null || fieldID === undefined) {
        return;
      }
      const rows = (this.theData?.[name] ?? []) as { FieldID?: number }[];
      const newIndex = rows.findIndex((row) => row?.FieldID === fieldID);
      /* `Touched` must survive the remap - it is what makes the restored row show its errors again. */
      const touched = this.gridState?.[name]?.Touched;
      this.gridState[name] =
        newIndex >= 0 ? { ID: newIndex, Status: true, Touched: touched } : { ID: -1, Status: false };
    });
  }

  /** Drops rows the user added and left completely blank, so an empty trailing row is not persisted. */
  protected cleanUpForm(): void {
    this.clearEmpty(this.theData?.Allergies);
    this.clearEmpty(this.theData?.Immunizations);
    this.clearEmpty(this.theData?.PatientIdentifiedIllnesses);
    this.clearEmpty(this.theData?.Medications);
    this.clearEmpty(this.theData?.DiagnosticTests);
  }

  /** Save. `saveAndClose` false = Save (stay, keep the lock); true = Save & close (redirect, release).
   * @param saveAndClose true when the user pressed Save & close
   */
  public async saveForm(saveAndClose: boolean = false): Promise<void> {
    this.saveAndCloseStatus = saveAndClose;
    this.beforeSave();
    this.updateModelFromForm();
    this.theForm.markAllAsTouched();
    this.rulesService.setclikedsaveformStatus(true);
    this.rulesService.setValidationDisplayStatus(true);

    const userFieldsValid = await this.isUserFieldsValid();
    if (this.theForm.valid && userFieldsValid && !this.isLoading) {
      /* The save contract is `OID = PatientOID` - Medical History has no OID of its own. */
      this.theData.PatientOID = this.theData.PatientOID || this.patientOID;
      this.theData.OID = this.theData.PatientOID;
      this.stripRowMetadata();
      this.saveData(saveAndClose);
      this.submittedInvalid = false;
    } else {
      this.submittedInvalid = true;
      this.processInvalidSave(MedicalHistoryTabs, true, null, true);
      this.focusInvalidField = true;
      this.spinner?.hide();
    }
  }

  /** Clears the `isNew` flag so a saved row stops being treated as freshly added. */
  private markRowsPersisted(): void {
    ['Allergies', 'Immunizations', 'PatientIdentifiedIllnesses', 'Medications', 'DiagnosticTests'].forEach((name) => {
      (this.theForm?.get(name) as UntypedFormArray)?.controls?.forEach((row) =>
        (row as UntypedFormGroup).get('isNew')?.setValue(false, { emitEvent: false })
      );
    });
  }

  /** Removes the UI-only row keys so the payload matches `ServerClasses.MedicalHistory` exactly. */
  private stripRowMetadata(): void {
    this.theData.Allergies = this.clearEmptyArrays(this.theData.Allergies, ['isNew', 'FieldID']) as never;
    this.theData.Immunizations = this.clearEmptyArrays(this.theData.Immunizations, ['isNew', 'FieldID']) as never;
    this.theData.PatientIdentifiedIllnesses = this.clearEmptyArrays(this.theData.PatientIdentifiedIllnesses, [
      'isNew',
      'FieldID',
    ]) as never;
    this.theData.Medications = this.clearEmptyArrays(this.theData.Medications, ['isNew', 'FieldID']) as never;
    this.theData.DiagnosticTests = this.clearEmptyArrays(this.theData.DiagnosticTests, ['isNew', 'FieldID']) as never;
  }

  /** Posts to `MedHxSet`. A negative return is a failure, not a success with no id - legacy surfaces
   *  its own message and keeps the form open (`MedHxEntry.vb:861-864`).
   * @param saveAndClose true when the user pressed Save & close
   */
  public saveData(saveAndClose?: boolean): void {
    this.saveOnly = !saveAndClose ? 1 : null;
    this.saveBtnDisabledStatus = true;
    this.subSink.sink = this.registrationService
      .saveMedicalHistory(this.theData, withoutSecureCommentMarkers(this.extScreenData), this.saveOnly)
      .subscribe({
        next: (response: number) => {
          this.saveBtnDisabledStatus = false;
          if (response !== undefined && response !== null && response < 0) {
            this.showSaveFailed();
            return;
          }

          this.markRowsPersisted();
          /* CF-004 - the 4th argument must be an explicit `null`, or `afterSuccessfulSave` suppresses
           * the success toast (`undefined !== null`). */
          this.afterSuccessfulSave(true, !this.saveAndCloseStatus, null, null);
          this.logSaveModify().subscribe({
            next: () => {
              if (!this.saveAndCloseStatus) {
                this.submittedInvalid = false;
                this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
                this.theForm?.markAsPristine();
                this.child?.theForm?.markAsPristine();
              }
            },
            error: (err) => {
              console.error('Audit log failed', err);
            },
          });
        },
        error: () => {
          this.saveBtnDisabledStatus = false;
          this.showSaveFailed();
        },
      });
  }

  /** Surfaces legacy's own save-failure wording rather than a generic toast. */
  private showSaveFailed(): void {
    this.openMessage('Save failed', 'There was a problem with the save.  Data was not saved.', MessageIcon.warning, [
      { text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.close },
    ]).subscribe(() => this.spinner?.hide());
  }

  /** Audit trail on a successful save. `afterSuccessfulSave` is called with `noAccessLog = true` so
   *  the Modify entry is written once, here, with the record's own id. */

  private logSaveModify(): Observable<number> {
    this.accessLog.Action = this.formState === 'New' ? AccessLogAction.Create : AccessLogAction.Modify;
    this.accessLog.DataSaved = true;
    // AB#1778958: its own entry row, open until the page closes (closed with the page's other rows) - never an exit
    // against the record OID
    this.accessLog.EntryLog = true;
    this.accessLog.OID = this.theData?.OID ?? null;
    if (this.formState === 'New' && this.getFormNewState() === 'New') {
      this.formState = 'New';
      return of(null);
    }
    this.formState = 'Modify';
    return this.postSaveAccessRow(this.accessLog);
  }

  /**Get Form New State */
  private getFormNewState(): string {
    const isEmptyRecord = !(
      this.theData?.Allergies?.length ||
      this.theData?.Immunizations?.length ||
      this.theData?.PatientIdentifiedIllnesses?.length ||
      this.theData?.Medications?.length ||
      this.theData?.DiagnosticTests?.length
    );

    return isEmptyRecord ? 'New' : 'Modify';
  }

  /** Subscribes the grids' shared Add-row channel. Each grid's `pTableParam.id` names both the
   *  FormArray and the row-factory method, so one handler serves all five. */
  private addNewEntry(): void {
    this.subSink.sink = this.cmcasemanagement.getNewRow().subscribe((value: { pTableId?: string; length?: number }) => {
      const name = value?.pTableId;
      if (!name || !this.theForm?.get(name)) {
        return;
      }
      const formArray = this.theForm.get(name) as UntypedFormArray;
      formArray.push(this[name]({ isNew: true }, this.nextFieldID(formArray)) as FormGroup);
    });
  }

  /** Next unused `FieldID` for a FormArray - the grid's `dataKey` is `value.FieldID`, so ids must be
   *  unique per array even after deletions.
   * @param formArray is the array being appended to
   * @returns the next id
   */
  private nextFieldID(formArray: UntypedFormArray): number {
    const ids = (formArray?.value as { FieldID?: number }[])?.map((row) => Number(row?.FieldID) || 0) ?? [];
    return ids.length ? Math.max(...ids) + 1 : 0;
  }

  /** Records the Alloy tab change so the User Fields tab knows when it is visible and the pill can
   *  restore the same tab.
   * @param event is the Alloy `selectedTabWithInfo` payload
   */
  public selectedTabWithInfo(event): void {
    this.selectedTabIndex = Number(event?.detail?.index ?? 0) + 1;
    this.activeTabHeading = event?.detail?.name as string;
  }

  /** Mirrors a grid's expansion state so it survives a pill round-trip.
   * @param name is the grid / FormArray name
   * @param state is the row id + expanded flag
   */
  public setGridState(name: keyof MedicalHistoryGridState, state: expandRowDetail): void {
    this.gridState[name] = state;
  }

  /** CF-021 - records why a grid affordance was refused, so a disabled Add is explainable.
   * @param message is the blocked-row message, or null once the row validates
   */
  public onBlockedRowErrors(message: string): void {
    this.blockedRowMessage = message;
  }
}
