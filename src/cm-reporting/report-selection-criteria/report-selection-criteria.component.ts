import {
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  ChangeDetectionStrategy
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { filter, skip, take, takeUntil } from 'rxjs';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { FormlyFieldConfig, FormlyModule } from '@ngx-formly/core';
import { FormlyBootstrapModule } from '@ngx-formly/bootstrap';
import {
  DictTerm,
  MidasFunctions,
  ReporTrackReport,
  ReporTrackReportParameter,
  UserReportDefnUserQuestions,
} from 'projects/cm-midas-api';
import { ReporTrackDocumentFunction } from 'projects/cm-midas-api/model/reporTrackDocumentFunction';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { CareManagementFunctions } from 'src/cm-model/classes/care-management-functions';
import { PatientLookupDetails } from 'src/cm-model/patient';
import { CoreService } from 'src/cm-services/core/core.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { indicatorPromptValues, monthValue } from 'src/cm-services/reporting/month-format';
import { ParameterProcessorService } from 'src/cm-services/reporting/parameter-processor.service';
import {
  episodeLabelFor,
  ReportLookupHost,
  reportLookupFunction,
  reportLookupLevel,
} from 'src/cm-services/reporting/report-lookup';
import { ExtendedFormlyFieldConfig, RulesService } from 'src/cm-services/core/rules.service';

export interface SelectionCriteriaEpisode {
  patientName: string;
  patientOID: number;
  encounterOID?: number;
  encounterStartDate?: string;
  episodeOID?: number;
  isNonPatient?: boolean;
  nonPatientName?: string;
}

/** A lookup result as a chosen entry; non-patients read "Name (Non-Patient)" as legacy (`LetterEpisodes.vb:1212-1213`). */
export const toSelectionCriteriaEpisode = (details: PatientLookupDetails): SelectionCriteriaEpisode => ({
  patientName: details.IsNonPatient ? `${details.NonPatientName} (Non-Patient)` : details.Name,
  patientOID: details.OID,
  encounterOID: details.SelectedEncounter?.OID,
  encounterStartDate: details.SelectedEncounter?.StartDate,
  episodeOID: details.SelectedEpisodeOID ?? 0,
  ...(details.IsNonPatient && { isNonPatient: true, nonPatientName: details.NonPatientName }),
});

/** Same chosen entry (legacy `CheckForEpisodeDuplicate`, plus the non-patient name). */
export const isSameEpisode = (a: SelectionCriteriaEpisode, b: SelectionCriteriaEpisode): boolean =>
  a.patientOID === b.patientOID &&
  a.encounterOID === b.encounterOID &&
  a.episodeOID === b.episodeOID &&
  (a.nonPatientName ?? '') === (b.nonPatientName ?? '');

export interface GroupItemDefinition {
  reportOID: number;
  reportName: string;
  functionCode?: string;
  parameters: ReporTrackReportParameter[];
  reportDefinition?: ReporTrackReport;
}
export interface GroupItemSnapshot {
  reportOID: number;
  selectionCriteriaModel?: Record<string, unknown>;
  multiTextEntries?: Record<string, string[]>;
  multiDictEntries?: Record<string, DictTerm[]>;
  allFacilitiesMap?: Record<string, boolean>;
}

export interface GroupItemPayload {
  reportOID: number;
  reportName: string;
  parameters: ReporTrackReportParameter[];
  predefined: ReporTrackReportParameter[];
}

export interface SelectionCriteriaPayload {
  parameters: ReporTrackReportParameter[];
  predefined: ReporTrackReportParameter[];
  groupItems?: GroupItemPayload[];
  selectedEpisodes?: SelectionCriteriaEpisode[];
  documentFunction?: string;
  recordSelection?: boolean;
}

export interface SelectionCriteriaSnapshot {
  documentFunction?: string;
  recordSelection?: boolean;
  selectedEpisodes?: SelectionCriteriaEpisode[];
  selectionCriteriaModel?: Record<string, unknown>;
  multiTextEntries?: Record<string, string[]>;
  multiDictEntries?: Record<string, DictTerm[]>;
  allFacilitiesMap?: Record<string, boolean>;
  groupRecordSelection?: boolean;
  groupSelectedEpisodes?: SelectionCriteriaEpisode[];
  groupFunctionCode?: string;
  groupItems?: GroupItemSnapshot[];
}

interface GroupItemRuntime {
  reportOID: number;
  reportName: string;
  functionCode?: string;
  currentParameters: ReporTrackReportParameter[];
  predefinedSelectionCriteria: ReporTrackReportParameter[];
  selectionCriteriaFields: FormlyFieldConfig[];
  selectionCriteriaModel: Record<string, unknown>;
  multiTextEntries: Record<string, string[]>;
  multiDictEntries: Record<string, DictTerm[]>;
  allFacilitiesMap: Record<string, boolean>;
  resolvedDictionaryKeys: Set<string>;
  showSelectionCriteria: boolean;
}

/**
 * Shared selection-criteria UI for ReporTrack reports. Renders prompt-for-values
 * parameter fields plus, for ReporTrack Document/Group reports, the function dropdown,
 * episode picker, and "Use Record Selection Parameters" gate.
 *
 * Two modes driven by `reportType`:
 *   - Single (ReporTrack Report or ReporTrack Document): driven by `parameters` input.
 *   - Group (ReporTrack Group): driven by `groupItemDefinitions` input; per-item
 *     criteria render under "Report Name: <name>" headers.
 *
 * State is owned internally — `initialSnapshot` pre-fills once on construction
 * (effect with `untracked` to avoid feedback loops); subsequent edits do not propagate
 * back to the snapshot source. The shared `criteriaForm` FormGroup uses raw field keys
 * for the single-report path and a `group_<reportOID>_` prefix for group-item controls.
 *
 * Consumers call `buildPayload()` and `isValid()` synchronously when persisting.
 */
@Component({
  selector: 'cm-report-selection-criteria',
  standalone: true,
  imports: [ReactiveFormsModule, FormlyModule, FormlyBootstrapModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  providers: [CMValidators],
  templateUrl: './report-selection-criteria.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './report-selection-criteria.component.scss',
})
export class ReportSelectionCriteriaComponent {
  private parameterProcessor = inject(ParameterProcessorService);
  private patientService = inject(PatientService);
  private coreService = inject(CoreService);
  private modalService = inject(BsModalService);
  private destroyRef = inject(DestroyRef);
  private customValidators = inject(CMValidators);
  private rulesService = inject(RulesService);
  private readonly dateSyntax = this.customValidators.dateSyntaxValidator();
  private readonly monthSyntax = this.customValidators.monthYearSyntaxValidator();

  public parameters = input<ReporTrackReportParameter[]>([]);
  // Crystal user reports have no ReporTrack Parameters — their criteria are UserQuestions.
  // When set, these replace `parameters` as the source of the rendered criteria panel.
  public questions = input<UserReportDefnUserQuestions[]>([]);
  public reportType = input<string>('');
  public functionList = input<ISymplDropdownOption[]>([]);
  public hasDocumentSelectionCriteria = input<boolean>(false);
  public groupItemDefinitions = input<GroupItemDefinition[]>([]);
  public initialSnapshot = input<SelectionCriteriaSnapshot | null>(null);
  public compileAttempted = input<boolean>(false);
  /** Screen named in the lookup titles ("Episode lookup - ReporTrack"). */
  public lookupHost = input<ReportLookupHost>('ReporTrack');
  /** The document's linked functions — supplies the focus name for the episode label. */
  public functionDetails = input<ReporTrackDocumentFunction[]>([]);

  public validityChanged = output<boolean>();

  public criteriaForm = new FormGroup({});
  public documentFunction = signal<string>('');
  public selectedEpisodes = signal<SelectionCriteriaEpisode[]>([]);
  public recordSelection = signal<boolean>(false);

  // Group-level
  public groupRecordSelection = signal<boolean>(false);
  public groupSelectedEpisodes = signal<SelectionCriteriaEpisode[]>([]);
  public groupFunctionCode = signal<string>('');
  public groupItems = signal<GroupItemRuntime[]>([]);

  public selectionCriteriaFields = signal<FormlyFieldConfig[]>([]);
  public selectionCriteriaModel: Record<string, unknown> = {};
  public showSelectionCriteria = signal(false);

  public multiTextEntries: Record<string, string[]> = {};
  public multiDictEntries: Record<string, DictTerm[]> = {};
  /** Indicator param key → "All facilities" checked. */
  public allFacilitiesMap: Record<string, boolean> = {};

  private resolvedDictionaryKeys = new Set<string>();
  private currentParameters: ReporTrackReportParameter[] = [];
  private predefinedSelectionCriteria: ReporTrackReportParameter[] = [];
  private lookupFieldActive: string | null = null;
  private cmFunctions = new CareManagementFunctions();
  private snapshotApplied = false;

  // Derived from reportType — pure data, no side effects.
  public isDocumentReport = computed(() => this.reportType() === 'ReporTrack Document');
  public isGroupReport = computed(() => this.reportType() === 'ReporTrack Group');
  /**
   * `reportType` is `'ReporTrack Document'`/`'ReporTrack Report'` ONLY for the Report & Document Definition
   * editors (`document-definition-editor`, `report-definition-editor`, and their own episode/runtime-criteria
   * modals) — every other caller (User Report Definition, schedule, standard-report-tab) passes some other,
   * dynamic value. Gates the "Selection criteria" header color to Report & Document Definition only.
   */
  public isReportDocumentDefinition = computed(
    () => this.reportType() === 'ReporTrack Document' || this.reportType() === 'ReporTrack Report'
  );

  public groupHasFunction = signal<boolean>(false);
  public visibleGroupItems = signal<GroupItemRuntime[]>([]);

  /** Legacy "Choose <function> Episodes" label, following the chosen function (`LetterEpisodes.vb:196`, `:1260`). */
  public episodeLabel = computed(() =>
    episodeLabelFor(
      this.documentFunction() || this.functionList()[0]?.key?.toString() || '',
      this.functionList(),
      this.functionDetails()
    )
  );
  public groupEpisodeLabel = computed(() => episodeLabelFor(this.groupFunctionCode()));

  constructor() {
    // `cm-formly-date` (date.component.ts:25) hides its syntax/range error whenever the app-wide
    // RulesService.formsaveclickedStatus flag is true — a leftover from whichever EHR edit form
    // (encounter, risk event, etc.) the user was on before opening Reporting; that flag is never
    // reset for this module otherwise, so date criteria here could look valid while invalid.
    this.rulesService.setclikedsaveformStatus(false);
    // Side-effect: process top-level parameters when they change (single-report path).
    // untracked() blocks signals written by loadFromParameters from re-triggering the
    // effect; without it, emitValidity() reads inside loadFromParameters create a
    // feedback loop and the page hangs.
    effect(() => {
      const params = this.parameters();
      const questions = this.questions();
      const isGroup = this.isGroupReport();
      untracked(() => {
        if (isGroup) return;
        if (questions.length) {
          this.loadFromQuestions(questions);
        } else {
          this.loadFromParameters(params);
        }
      });
    });

    // Side-effect: build per-item runtimes when group definitions arrive (group path).
    effect(() => {
      const defs = this.groupItemDefinitions();
      const isGroup = this.isGroupReport();
      untracked(() => {
        if (isGroup && defs.length) {
          this.loadGroupDefinitions(defs);
        }
      });
    });

    // One-shot pre-fill from the parent's snapshot. Guarded by snapshotApplied so a
    // later snapshot input change does not overwrite the user's in-flight edits.
    effect(() => {
      const snap = this.initialSnapshot();
      untracked(() => {
        if (snap && !this.snapshotApplied) {
          this.applySnapshot(snap);
          this.snapshotApplied = true;
        }
      });
    });
  }

  public buildPayload(): SelectionCriteriaPayload {
    if (this.isGroupReport()) {
      const items = this.groupItems().map((g) => ({
        reportOID: g.reportOID,
        reportName: g.reportName,
        parameters: this.buildGroupItemPayload(g).Parameters,
        predefined: [...g.predefinedSelectionCriteria],
      }));
      return {
        parameters: [],
        predefined: [],
        groupItems: items,
        selectedEpisodes: this.groupSelectedEpisodes(),
        documentFunction: this.groupFunctionCode(),
        recordSelection: this.groupRecordSelection(),
      };
    }
    return {
      parameters: this.buildSelectionCriteriaPayload().Parameters,
      predefined: [...this.predefinedSelectionCriteria],
      selectedEpisodes: this.selectedEpisodes(),
      documentFunction: this.documentFunction(),
      recordSelection: this.recordSelection(),
    };
  }

  public buildSnapshot(): SelectionCriteriaSnapshot {
    return {
      documentFunction: this.documentFunction(),
      recordSelection: this.recordSelection(),
      selectedEpisodes: this.selectedEpisodes().map((e) => ({ ...e })),
      selectionCriteriaModel: { ...this.selectionCriteriaModel },
      multiTextEntries: Object.fromEntries(Object.entries(this.multiTextEntries).map(([k, v]) => [k, [...v]])),
      multiDictEntries: Object.fromEntries(
        Object.entries(this.multiDictEntries).map(([k, v]) => [k, v.map((d) => ({ ...d }))])
      ),
      allFacilitiesMap: { ...this.allFacilitiesMap },
      groupRecordSelection: this.groupRecordSelection(),
      groupSelectedEpisodes: this.groupSelectedEpisodes().map((e) => ({ ...e })),
      groupFunctionCode: this.groupFunctionCode(),
      groupItems: this.groupItems().map((g) => ({
        reportOID: g.reportOID,
        selectionCriteriaModel: { ...g.selectionCriteriaModel },
        multiTextEntries: Object.fromEntries(Object.entries(g.multiTextEntries).map(([k, v]) => [k, [...v]])),
        multiDictEntries: Object.fromEntries(
          Object.entries(g.multiDictEntries).map(([k, v]) => [k, v.map((d) => ({ ...d }))])
        ),
        allFacilitiesMap: { ...g.allFacilitiesMap },
      })),
    };
  }

  public isValid(): boolean {
    if (this.isGroupReport()) {
      if (this.groupHasFunction() && !this.groupRecordSelection() && !this.groupSelectedEpisodes().length) return false;
      if (
        this.groupCriteriaVisible() &&
        this.visibleGroupItems().some((g) => this.hasInvalidNumber(g.selectionCriteriaFields, `group_${g.reportOID}_`))
      ) {
        return false;
      }
      return !this.hasEmptyGroupItemSelectionCriteria();
    }
    if (this.isDocumentReport() && this.functionList().length > 0 && !this.recordSelection()) {
      if (!this.selectedEpisodes().length) return false;
    }
    if (this.criteriaFieldsVisible() && this.hasInvalidNumber(this.selectionCriteriaFields())) return false;
    if (this.questions().length) return !this.hasEmptyRequiredQuestionCriteria();
    return !this.hasEmptyRequiredSelectionCriteria();
  }

  /**
   * Mandatory check for the Crystal questions path. hasEmptyRequiredSelectionCriteria() drives
   * its checks off currentParameters (ReporTrack), which a Crystal report never has, so it would
   * pass however empty the panel is. Legacy marks DATE questions and DICT\501 mandatory
   * (UserRptProcessing.vb:2238/2246).
   */
  private hasEmptyRequiredQuestionCriteria(): boolean {
    if (this.hasInvalidDate(this.selectionCriteriaFields())) return true;
    return this.selectionCriteriaFields().some((field) => {
      if (this.isDateField(field) || this.isDateRangeField(field)) return this.isDateFieldEmpty(field);
      if (field.type === 'cm-formly-dictionary' && field.props?.mandatory) {
        const key = field.key?.toString();
        return field.props?.multiple ? !this.multiDictEntries[key]?.length : !this.selectionCriteriaModel[key];
      }
      return false;
    });
  }

  /** Error text for a numeric criteria control holding a non-number, or '' when valid / untouched. */
  public numberError(controlKey: string): string {
    const control = this.criteriaForm.get(controlKey);
    if (!control?.touched) return '';
    if (control.hasError('integer')) return 'Enter an integer';
    if (control.hasError('invalidNumber')) return 'Enter a number';
    return '';
  }

  /** Error text for a multi-date entry buffer rejected on Add, or '' when valid / untouched. */
  public dateEntryError(controlKey: string): string {
    const control = this.criteriaForm.get(controlKey);
    if (!control?.touched) return '';
    if (control.hasError('yearTooLow')) return 'Date cannot be before 1/1/1800.';
    if (control.hasError('yearTooHigh')) return 'Must be before 2700';
    if (control.hasError('dateSyntax')) return 'Invalid date';
    return '';
  }

  /** Multi-date controls are only an entry buffer, so the date syntax check runs on Add (as rejectInvalidNumber). */
  private rejectInvalidDate(control: AbstractControl): boolean {
    if (typeof control.value !== 'string') return false;
    const errors = this.dateSyntax(control);
    if (!errors) return false;
    control.setErrors(errors);
    control.markAsTouched();
    return true;
  }

  /**
   * Checks only the given fields' controls, so stale controls from another report path can't block Run.
   * Formly-rendered fields own `field.formControl` (keyed without the group prefix); multi-numeric
   * inputs bind the prefixed control directly.
   */
  private hasInvalidNumber(fields: FormlyFieldConfig[], prefix = ''): boolean {
    return fields.some((field) => {
      if (field.fieldGroup?.length) return this.hasInvalidNumber(field.fieldGroup, prefix);
      const control = field.formControl ?? (field.key ? this.criteriaForm.get(prefix + field.key.toString()) : null);
      return !!control && (control.hasError('integer') || control.hasError('invalidNumber'));
    });
  }

  /**
   * Multi-numeric controls are only an entry buffer (their model holds the added array), so the
   * field's validator runs on Add rather than on the control. Errors clear on the next keystroke.
   */
  private rejectInvalidNumber(fields: FormlyFieldConfig[], fieldKey: string, control: AbstractControl): boolean {
    const field = fields.find((f) => f.key?.toString() === fieldKey);
    const validators = ((field?.validators?.validation ?? []) as unknown[]).filter(
      (v): v is ValidatorFn => typeof v === 'function'
    );
    const errors = Validators.compose(validators)?.(control);
    if (!errors) return false;
    control.setErrors(errors);
    control.markAsTouched();
    return true;
  }

  public criteriaFieldsVisible(): boolean {
    if (!this.showSelectionCriteria()) return false;
    if (!this.isDocumentReport()) return true;
    if (this.functionList().length === 0) return true;
    return this.recordSelection();
  }

  public showFunctionAndEpisodeBlock(): boolean {
    return this.isDocumentReport() && this.functionList().length > 0 && !this.recordSelection();
  }

  public groupCriteriaVisible(): boolean {
    return this.groupRecordSelection() || !this.groupHasFunction();
  }

  public onDocumentFunctionChange(value: string): void {
    // Ignore no-op emits — the sympl-dropdown fires (symplvalue) when its [value] is set
    // programmatically (e.g. while restoring the snapshot from the main screen). Without
    // this guard that restore would wipe the episodes we just applied from the snapshot.
    if (value === this.documentFunction()) return;
    this.documentFunction.set(value);
    this.selectedEpisodes.set([]);
    this.emitValidity();
  }

  public onRecordSelectionChange(checked: boolean): void {
    this.recordSelection.set(checked);
    this.emitValidity();
  }

  public removeEpisode(index: number): void {
    this.selectedEpisodes.update((list) => list.filter((_, i) => i !== index));
    this.emitValidity();
  }

  public openEpisodeLookup(): void {
    const selectedFunction = this.documentFunction() || this.initialSnapshot()?.documentFunction || '';
    this.runPatientLookup(selectedFunction, (entry) => {
      const isDuplicate = this.selectedEpisodes().some((e) => isSameEpisode(e, entry));

      if (!isDuplicate) this.selectedEpisodes.update((list) => [...list, entry]);
      this.emitValidity();
    });
  }

  openGroupEpisodeLookup(): void {
    if (this.lookupFieldActive) return;
    const functionCode = (this.groupFunctionCode() || 'CMDL') as MidasFunctions;
    const featureLevel = this.cmFunctions.getFunctionFromFunctionCode(functionCode)?.FeatureLevel;
    this.lookupFieldActive = '__group__';
    reportLookupLevel(this.coreService, functionCode, featureLevel)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe(({ isEpisodeLevel, isPatientLevel }) => {
        this.lookupFieldActive = null;
        this.showGroupEpisodeLookup(functionCode, isEpisodeLevel, isPatientLevel);
      });
  }

  private showGroupEpisodeLookup(functionCode: MidasFunctions, isEpisodeLevel: boolean, isPatientLevel: boolean): void {
    const cmFunction = reportLookupFunction({
      functionCode,
      isEpisodeLevel,
      isPatientLevel,
      host: this.lookupHost(),
      allowNonPatient: true,
    });
    const modalOptions = Utilities.getModalOptions<PatientlookupComponent>(
      { cmFunction, disabledSelections: this.groupSelectedEpisodes() },
      'patient-lookup-modal'
    );

    this.lookupFieldActive = '__group__';
    const modalRef = this.modalService.show(PatientlookupComponent, modalOptions);

    // Resets the guard once the modal we opened (not any other lookup's modal) closes.
    // modalRef.onHidden is this modal's own event emitter, distinct from the service-wide
    // modalService.onHidden that every open lookup shares.
    const hideSub = modalRef.onHidden.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      hideSub.unsubscribe();
      this.lookupFieldActive = null;
    });

    let sub: { unsubscribe(): void } | null = null;
    sub = this.patientService.patientLookupDetails
      .pipe(skip(1), takeUntilDestroyed(this.destroyRef))
      .subscribe((details) => {
        if (!details?.OID && !details?.Name) return;
        sub?.unsubscribe();
        const entry = toSelectionCriteriaEpisode(details);
        const isDuplicate = this.groupSelectedEpisodes().some((e) => isSameEpisode(e, entry));
        if (!isDuplicate) {
          this.groupSelectedEpisodes.update((episodes) => [...episodes, entry]);
        }
        this.emitValidity();
      });
  }

  public removeGroupEpisode(index: number): void {
    this.groupSelectedEpisodes.update((list) => list.filter((_, i) => i !== index));
    this.emitValidity();
  }

  public onGroupRecordSelectionChange(checked: boolean): void {
    this.groupRecordSelection.set(checked);
    this.refreshVisibleGroupItems();
    this.emitValidity();
  }

  private runPatientLookup(functionCodeStr: string, onResult: (entry: SelectionCriteriaEpisode) => void): void {
    if (this.lookupFieldActive) return;
    const functionCode = (functionCodeStr || 'CMDL') as MidasFunctions;
    const featureLevel = this.cmFunctions.getFunctionFromFunctionCode(functionCode)?.FeatureLevel;
    this.lookupFieldActive = '__episode__';
    reportLookupLevel(this.coreService, functionCode, featureLevel)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe(({ isEpisodeLevel, isPatientLevel }) => {
        this.lookupFieldActive = null;
        this.openPatientLookup(functionCode, isEpisodeLevel, isPatientLevel, onResult);
      });
  }

  private openPatientLookup(
    functionCode: MidasFunctions,
    isEpisodeLevel: boolean,
    isPatientLevel: boolean,
    onResult: (entry: SelectionCriteriaEpisode) => void
  ): void {
    const cmFunction = reportLookupFunction({
      functionCode,
      isEpisodeLevel,
      isPatientLevel,
      host: this.lookupHost(),
      allowNonPatient: true,
    });
    this.lookupFieldActive = '__episode__';
    const modalOptions = Utilities.getModalOptions<PatientlookupComponent>(
      { cmFunction, disabledSelections: this.selectedEpisodes() },
      'patient-lookup-modal'
    );
    const modalRef = this.modalService.show(PatientlookupComponent, modalOptions);

    // Resets the guard once the modal we opened (not any other lookup's modal) closes.
    // modalRef.onHidden is this modal's own event emitter, distinct from the service-wide
    // modalService.onHidden that every open lookup shares.
    const hideSub = modalRef.onHidden.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      hideSub.unsubscribe();
      this.lookupFieldActive = null;
    });

    let sub: { unsubscribe(): void } | null = null;
    sub = this.patientService.patientLookupDetails
      .pipe(skip(1), takeUntilDestroyed(this.destroyRef))
      .subscribe((details) => {
        if (!details?.OID && !details?.Name) return;
        sub?.unsubscribe();
        onResult(toSelectionCriteriaEpisode(details));
      });
  }

  private applySnapshot(snap: SelectionCriteriaSnapshot): void {
    if (snap.recordSelection !== undefined) this.recordSelection.set(!!snap.recordSelection);
    if (snap.selectedEpisodes) this.selectedEpisodes.set(snap.selectedEpisodes.map((e) => ({ ...e })));
    if (snap.selectionCriteriaModel) this.selectionCriteriaModel = { ...snap.selectionCriteriaModel };
    if (snap.multiTextEntries) {
      this.multiTextEntries = Object.fromEntries(Object.entries(snap.multiTextEntries).map(([k, v]) => [k, [...v]]));
    }
    if (snap.multiDictEntries) {
      this.multiDictEntries = Object.fromEntries(
        Object.entries(snap.multiDictEntries).map(([k, v]) => [k, v.map((d) => ({ ...d }))])
      );
    }
    if (snap.allFacilitiesMap) this.allFacilitiesMap = { ...snap.allFacilitiesMap };
    Object.keys(this.criteriaForm.controls).forEach((key) => {
      const val = this.selectionCriteriaModel[key];
      if (val !== undefined && val !== null) {
        this.criteriaForm.get(key)?.setValue(val, { emitEvent: false });
      }
    });

    if (snap.groupRecordSelection !== undefined) this.groupRecordSelection.set(!!snap.groupRecordSelection);
    if (snap.groupFunctionCode !== undefined) this.groupFunctionCode.set(snap.groupFunctionCode);
    if (snap.groupSelectedEpisodes) {
      this.groupSelectedEpisodes.set(snap.groupSelectedEpisodes.map((e) => ({ ...e })));
    }

    if (snap.documentFunction !== undefined) {
      this.documentFunction.set(snap.documentFunction);
    }
    this.emitValidity();
  }

  private loadFromParameters(parameters: ReporTrackReportParameter[]): void {
    this.clearSelectionCriteria();
    if (!parameters?.length) return;

    const promptParams = parameters.filter((param) => !!param.PromptForValues);
    this.predefinedSelectionCriteria = parameters.filter(
      (param) => !param.PromptForValues && param.PredicateValues?.length > 0
    );

    if (!promptParams.length) {
      this.emitValidity();
      return;
    }

    this.currentParameters = promptParams;

    this.parameterProcessor
      .processParameters(promptParams)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (fields) => this.applyFields(fields),
        error: (error) => {
          console.error('Failed to process selection criteria:', error);
          this.clearSelectionCriteria();
        },
      });
  }

  /** Crystal path: criteria come from the report's UserQuestions, not ReporTrack Parameters. */
  private loadFromQuestions(questions: UserReportDefnUserQuestions[]): void {
    this.clearSelectionCriteria();
    if (!questions?.length) return;

    this.parameterProcessor
      .processQuestions(questions)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (fields) => this.applyFields(fields),
        error: (error) => {
          console.error('Failed to process selection criteria:', error);
          this.clearSelectionCriteria();
        },
      });
  }

  private applyFields(fields: ExtendedFormlyFieldConfig[]): void {
    this.showSelectionCriteria.set(true);
    this.selectionCriteriaFields.set(fields);
    this.resolvedDictionaryKeys = new Set(
      fields.filter((f) => f.type === 'cm-formly-dictionary').map((f) => f.key as string)
    );
    fields
      .filter((f) => f.type === 'cm-formly-dictionary')
      .forEach((f) => {
        if (f.props?.multiple || f.templateOptions?.multiple) {
          f.hooks = {
            onInit: (field) => {
              field.formControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((val) => {
                if (val?.OID || val?.Name) {
                  this.addDictEntryFromField(field);
                }
              });
            },
          };
        }
      });
    this.attachDateValidators(fields);
    this.attachIndicatorMonthValidators(fields);
    this.addSelectionCriteriaControls();
    const snap = this.initialSnapshot();
    if (snap?.allFacilitiesMap) this.allFacilitiesMap = { ...snap.allFacilitiesMap };
    this.syncIndicatorFacilityDisabled(fields, this.allFacilitiesMap);
    if (snap?.selectionCriteriaModel) {
      this.selectionCriteriaModel = { ...this.selectionCriteriaModel, ...snap.selectionCriteriaModel };
      Object.keys(this.criteriaForm.controls).forEach((key) => {
        const val = this.selectionCriteriaModel[key];
        if (val !== undefined && val !== null) {
          this.criteriaForm.get(key)?.setValue(val, { emitEvent: false });
        }
      });
    }
    this.emitValidity();
  }

  private loadGroupDefinitions(defs: GroupItemDefinition[]): void {
    const sharedFunctionCode = defs[0]?.functionCode || '';
    this.groupFunctionCode.set(sharedFunctionCode);
    this.groupHasFunction.set(!!sharedFunctionCode);

    const runtimes: GroupItemRuntime[] = defs.map((d) => ({
      reportOID: d.reportOID,
      reportName: d.reportName,
      functionCode: d.functionCode,
      currentParameters: (d.parameters || []).filter((p) => p.PromptForValues),
      predefinedSelectionCriteria: (d.parameters || []).filter(
        (p) => !p.PromptForValues && p.PredicateValues?.length > 0
      ),
      selectionCriteriaFields: [],
      selectionCriteriaModel: {},
      multiTextEntries: {},
      multiDictEntries: {},
      allFacilitiesMap: {},
      resolvedDictionaryKeys: new Set<string>(),
      showSelectionCriteria: false,
    }));
    this.groupItems.set(runtimes);
    this.refreshVisibleGroupItems();

    runtimes.forEach((g) => {
      if (g.currentParameters.length) {
        this.processGroupItem(g);
      }
    });
  }

  private processGroupItem(g: GroupItemRuntime): void {
    this.parameterProcessor
      .processParameters(g.currentParameters)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (fields) => {
          const resolvedDictionaryKeys = new Set<string>(
            fields.filter((f) => f.type === 'cm-formly-dictionary').map((f) => f.key as string)
          );
          fields
            .filter((f) => f.type === 'cm-formly-dictionary')
            .forEach((f) => {
              if (f.props?.multiple || f.templateOptions?.multiple) {
                f.hooks = {
                  onInit: (field) => {
                    field.formControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((val) => {
                      if (val?.OID || val?.Name) {
                        this.addGroupItemDictEntry(g, field);
                      }
                    });
                  },
                };
              }
            });
          this.attachDateValidators(fields);
          this.attachIndicatorMonthValidators(fields);
          this.groupItems.update((items) =>
            items.map((item) =>
              item.reportOID === g.reportOID
                ? { ...item, selectionCriteriaFields: fields, resolvedDictionaryKeys, showSelectionCriteria: true }
                : item
            )
          );
          this.refreshVisibleGroupItems();
          const updated = this.groupItems().find((i) => i.reportOID === g.reportOID);
          if (updated) {
            this.addGroupItemControls(updated);
            this.applyGroupItemSnapshot(updated);
            // applyGroupItemSnapshot replaces the runtime in groupItems() with the snapshot
            // model; refresh visibleGroupItems so the template's [model] binding shows it.
            this.refreshVisibleGroupItems();
          }
          this.emitValidity();
        },
        error: (error) => {
          console.error('Failed to process group item selection criteria:', error);
        },
      });
  }

  private applyGroupItemSnapshot(g: GroupItemRuntime): void {
    const snap = this.initialSnapshot()?.groupItems?.find((s) => s.reportOID === g.reportOID);
    if (!snap) return;
    this.groupItems.update((items) =>
      items.map((item) => {
        if (item.reportOID !== g.reportOID) return item;
        return {
          ...item,
          selectionCriteriaModel: snap.selectionCriteriaModel
            ? { ...snap.selectionCriteriaModel }
            : item.selectionCriteriaModel,
          multiTextEntries: snap.multiTextEntries
            ? Object.fromEntries(Object.entries(snap.multiTextEntries).map(([k, v]) => [k, [...v]]))
            : item.multiTextEntries,
          multiDictEntries: snap.multiDictEntries
            ? Object.fromEntries(Object.entries(snap.multiDictEntries).map(([k, v]) => [k, v.map((d) => ({ ...d }))]))
            : item.multiDictEntries,
          allFacilitiesMap: snap.allFacilitiesMap ? { ...snap.allFacilitiesMap } : item.allFacilitiesMap,
        };
      })
    );
    if (snap.allFacilitiesMap) this.syncIndicatorFacilityDisabled(g.selectionCriteriaFields, snap.allFacilitiesMap);
    if (snap.selectionCriteriaModel) {
      const prefix = `group_${g.reportOID}_`;
      Object.entries(snap.selectionCriteriaModel).forEach(([key, val]) => {
        if (val !== undefined && val !== null) {
          this.criteriaForm.get(prefix + key)?.setValue(val, { emitEvent: false });
        }
      });
    }
  }

  private addGroupItemControls(g: GroupItemRuntime): void {
    const prefix = `group_${g.reportOID}_`;
    g.selectionCriteriaFields.forEach((field) => {
      if (field.key) {
        const controlKey = prefix + field.key.toString();
        const isRequired = field.props?.required || field.templateOptions?.required;
        if (!this.criteriaForm.contains(controlKey)) {
          this.criteriaForm.addControl(controlKey, new FormControl(null, isRequired ? [Validators.required] : []));
        }
      }
    });
  }

  private refreshVisibleGroupItems(): void {
    const items = this.groupItems().filter((g) => g.showSelectionCriteria);
    this.visibleGroupItems.set(items);
  }

  private clearSelectionCriteria(): void {
    this.showSelectionCriteria.set(false);
    this.selectionCriteriaFields.set([]);
    this.selectionCriteriaModel = {};
    this.multiTextEntries = {};
    this.multiDictEntries = {};
    this.allFacilitiesMap = {};
    this.currentParameters = [];
    this.predefinedSelectionCriteria = [];
    this.resolvedDictionaryKeys.clear();
    this.removeSelectionCriteriaControls();
  }

  private addSelectionCriteriaControls(): void {
    this.removeSelectionCriteriaControls();

    const addControl = (field: FormlyFieldConfig) => {
      if (field.key) {
        const isRequired = field.props?.required || field.templateOptions?.required;
        this.criteriaForm.addControl(
          field.key.toString(),
          new FormControl(null, isRequired ? [Validators.required] : [])
        );
      }
      if (field.fieldGroup?.length) {
        field.fieldGroup.forEach((child) => addControl(child));
      }
      const rangeConfig = this.getIndicatorRangeConfig(field);
      if (rangeConfig) addControl(rangeConfig);
    };

    this.selectionCriteriaFields().forEach((field) => addControl(field));
  }

  private removeSelectionCriteriaControls(): void {
    Object.keys(this.criteriaForm.controls).forEach((key) => {
      if (!key.startsWith('group_')) this.criteriaForm.removeControl(key);
    });
  }

  public isMultiTextField(field: FormlyFieldConfig): boolean {
    return (field as FormlyFieldConfig & { data?: { fieldType?: string } }).data?.fieldType === 'MultiText';
  }

  public isMultiDateField(field: FormlyFieldConfig): boolean {
    return (field as FormlyFieldConfig & { data?: { fieldType?: string } }).data?.fieldType === 'MultiDate';
  }

  public isMultiNumericField(field: FormlyFieldConfig): boolean {
    return (field as FormlyFieldConfig & { data?: { fieldType?: string } }).data?.fieldType === 'MultiNumeric';
  }

  public isNoInputField(field: FormlyFieldConfig): boolean {
    return (field as FormlyFieldConfig & { data?: { fieldType?: string } }).data?.fieldType === 'NoInput';
  }

  public addMultiTextEntry(fieldKey: string): void {
    const control = this.criteriaForm.get(fieldKey);
    const value = control?.value?.trim();
    if (!value) return;
    if (!this.multiTextEntries[fieldKey]) this.multiTextEntries[fieldKey] = [];
    if (this.multiTextEntries[fieldKey].includes(value)) return;
    this.multiTextEntries[fieldKey] = [...this.multiTextEntries[fieldKey], value];
    control.setValue('');
    this.selectionCriteriaModel[fieldKey] = this.multiTextEntries[fieldKey];
    this.emitValidity();
  }

  public removeMultiTextEntry(fieldKey: string, index: number): void {
    this.multiTextEntries[fieldKey] = this.multiTextEntries[fieldKey].filter((_, i) => i !== index);
    this.selectionCriteriaModel[fieldKey] = this.multiTextEntries[fieldKey];
    this.emitValidity();
  }

  public addMultiDateEntry(fieldKey: string): void {
    const control = this.criteriaForm.get(fieldKey);
    const value = control?.value;
    if (!value) return;
    if (this.rejectInvalidDate(control)) return;
    if (!this.multiTextEntries[fieldKey]) this.multiTextEntries[fieldKey] = [];
    const dateStr = typeof value === 'string' ? value : value.toISOString?.() || value.toString();
    if (this.multiTextEntries[fieldKey].includes(dateStr)) return;
    this.multiTextEntries[fieldKey] = [...this.multiTextEntries[fieldKey], dateStr];
    control.setValue(null);
    this.selectionCriteriaModel[fieldKey] = this.multiTextEntries[fieldKey];
    this.emitValidity();
  }

  public removeMultiDateEntry(fieldKey: string, index: number): void {
    this.multiTextEntries[fieldKey] = this.multiTextEntries[fieldKey].filter((_, i) => i !== index);
    this.selectionCriteriaModel[fieldKey] = this.multiTextEntries[fieldKey];
    this.emitValidity();
  }

  public addMultiNumericEntry(fieldKey: string): void {
    const control = this.criteriaForm.get(fieldKey);
    const value = control?.value;
    if (value === null || value === undefined || value === '') return;
    if (this.rejectInvalidNumber(this.selectionCriteriaFields(), fieldKey, control)) return;
    if (!this.multiTextEntries[fieldKey]) this.multiTextEntries[fieldKey] = [];
    const numStr = value.toString();
    if (this.multiTextEntries[fieldKey].includes(numStr)) return;
    this.multiTextEntries[fieldKey] = [...this.multiTextEntries[fieldKey], numStr];
    control.setValue(null);
    this.selectionCriteriaModel[fieldKey] = this.multiTextEntries[fieldKey];
    this.emitValidity();
  }

  public removeMultiNumericEntry(fieldKey: string, index: number): void {
    this.multiTextEntries[fieldKey] = this.multiTextEntries[fieldKey].filter((_, i) => i !== index);
    this.selectionCriteriaModel[fieldKey] = this.multiTextEntries[fieldKey];
    this.emitValidity();
  }

  public addGroupItemMultiTextEntry(g: GroupItemRuntime, fieldKey: string): void {
    const prefix = `group_${g.reportOID}_`;
    const control = this.criteriaForm.get(prefix + fieldKey);
    const value = control?.value?.trim();
    if (!value) return;
    const existing = g.multiTextEntries[fieldKey] || [];
    if (existing.includes(value)) return;
    const updated = [...existing, value];
    control.setValue('');
    this.groupItems.update((items) =>
      items.map((item) =>
        item.reportOID === g.reportOID
          ? {
              ...item,
              multiTextEntries: { ...item.multiTextEntries, [fieldKey]: updated },
              selectionCriteriaModel: { ...item.selectionCriteriaModel, [fieldKey]: updated },
            }
          : item
      )
    );
    this.refreshVisibleGroupItems();
    this.emitValidity();
  }

  public removeGroupItemMultiTextEntry(g: GroupItemRuntime, fieldKey: string, index: number): void {
    const updated = (g.multiTextEntries[fieldKey] || []).filter((_, i) => i !== index);
    this.groupItems.update((items) =>
      items.map((item) =>
        item.reportOID === g.reportOID
          ? {
              ...item,
              multiTextEntries: { ...item.multiTextEntries, [fieldKey]: updated },
              selectionCriteriaModel: { ...item.selectionCriteriaModel, [fieldKey]: updated },
            }
          : item
      )
    );
    this.refreshVisibleGroupItems();
    this.emitValidity();
  }

  public addGroupItemMultiDateEntry(g: GroupItemRuntime, fieldKey: string): void {
    const prefix = `group_${g.reportOID}_`;
    const control = this.criteriaForm.get(prefix + fieldKey);
    const value = control?.value;
    if (!value) return;
    if (this.rejectInvalidDate(control)) return;
    const existing = g.multiTextEntries[fieldKey] || [];
    const dateStr = typeof value === 'string' ? value : value.toISOString?.() || value.toString();
    if (existing.includes(dateStr)) return;
    const updated = [...existing, dateStr];
    control.setValue(null);
    this.groupItems.update((items) =>
      items.map((item) =>
        item.reportOID === g.reportOID
          ? {
              ...item,
              multiTextEntries: { ...item.multiTextEntries, [fieldKey]: updated },
              selectionCriteriaModel: { ...item.selectionCriteriaModel, [fieldKey]: updated },
            }
          : item
      )
    );
    this.refreshVisibleGroupItems();
    this.emitValidity();
  }

  public removeGroupItemMultiDateEntry(g: GroupItemRuntime, fieldKey: string, index: number): void {
    const updated = (g.multiTextEntries[fieldKey] || []).filter((_, i) => i !== index);
    this.groupItems.update((items) =>
      items.map((item) =>
        item.reportOID === g.reportOID
          ? {
              ...item,
              multiTextEntries: { ...item.multiTextEntries, [fieldKey]: updated },
              selectionCriteriaModel: { ...item.selectionCriteriaModel, [fieldKey]: updated },
            }
          : item
      )
    );
    this.refreshVisibleGroupItems();
    this.emitValidity();
  }

  public addGroupItemMultiNumericEntry(g: GroupItemRuntime, fieldKey: string): void {
    const prefix = `group_${g.reportOID}_`;
    const control = this.criteriaForm.get(prefix + fieldKey);
    const value = control?.value;
    if (value === null || value === undefined || value === '') return;
    if (this.rejectInvalidNumber(g.selectionCriteriaFields, fieldKey, control)) return;
    const existing = g.multiTextEntries[fieldKey] || [];
    const numStr = value.toString();
    if (existing.includes(numStr)) return;
    const updated = [...existing, numStr];
    control.setValue(null);
    this.groupItems.update((items) =>
      items.map((item) =>
        item.reportOID === g.reportOID
          ? {
              ...item,
              multiTextEntries: { ...item.multiTextEntries, [fieldKey]: updated },
              selectionCriteriaModel: { ...item.selectionCriteriaModel, [fieldKey]: updated },
            }
          : item
      )
    );
    this.refreshVisibleGroupItems();
    this.emitValidity();
  }

  public removeGroupItemMultiNumericEntry(g: GroupItemRuntime, fieldKey: string, index: number): void {
    const updated = (g.multiTextEntries[fieldKey] || []).filter((_, i) => i !== index);
    this.groupItems.update((items) =>
      items.map((item) =>
        item.reportOID === g.reportOID
          ? {
              ...item,
              multiTextEntries: { ...item.multiTextEntries, [fieldKey]: updated },
              selectionCriteriaModel: { ...item.selectionCriteriaModel, [fieldKey]: updated },
            }
          : item
      )
    );
    this.refreshVisibleGroupItems();
    this.emitValidity();
  }

  public addGroupItemDictEntry(g: GroupItemRuntime, field: FormlyFieldConfig): void {
    const fieldKey = field.key.toString();
    const value: DictTerm = field.formControl.value;
    if (!value?.OID && !value?.Name) return;
    const currentItem = this.groupItems().find((i) => i.reportOID === g.reportOID);
    if (!currentItem) return;
    const existing = currentItem.multiDictEntries[fieldKey] || [];
    if (existing.some((e) => e.OID === value.OID)) return;
    const updated = [...existing, value];
    field.formControl.setValue({ OID: 0, Name: '', Code: '' }, { emitEvent: false });
    this.groupItems.update((items) =>
      items.map((item) =>
        item.reportOID === g.reportOID
          ? {
              ...item,
              multiDictEntries: { ...item.multiDictEntries, [fieldKey]: updated },
              selectionCriteriaModel: { ...item.selectionCriteriaModel, [fieldKey]: updated },
            }
          : item
      )
    );
    this.refreshVisibleGroupItems();
    this.emitValidity();
  }

  public removeGroupItemDictEntry(g: GroupItemRuntime, fieldKey: string, index: number): void {
    const updated = (g.multiDictEntries[fieldKey] || []).filter((_, i) => i !== index);
    this.groupItems.update((items) =>
      items.map((item) =>
        item.reportOID === g.reportOID
          ? {
              ...item,
              multiDictEntries: { ...item.multiDictEntries, [fieldKey]: updated },
              selectionCriteriaModel: { ...item.selectionCriteriaModel, [fieldKey]: updated },
            }
          : item
      )
    );
    this.refreshVisibleGroupItems();
    this.emitValidity();
  }

  public getGroupItemLookupDisplayValue(g: GroupItemRuntime, fieldKey: string): string {
    const val = g.selectionCriteriaModel[fieldKey];
    if (!val) return '';
    if (typeof val === 'object' && (val as Record<string, unknown>).displayName) {
      return (val as Record<string, unknown>).displayName as string;
    }
    return '';
  }

  public openGroupItemSelectionCriteriaLookup(g: GroupItemRuntime, field: FormlyFieldConfig): void {
    if (this.lookupFieldActive) return;
    const lookupType = (field as ExtendedFormlyFieldConfig).data?.lookupType as string;
    const fieldKey = field.key?.toString();
    if (!fieldKey || !lookupType) return;
    if (lookupType !== 'Patient' && lookupType !== 'Encounter') return;

    this.lookupFieldActive = `group_${g.reportOID}_${fieldKey}`;
    const isEncounterLookup = lookupType === 'Encounter';
    const cmFunction = reportLookupFunction({
      functionCode: 'CMDL' as MidasFunctions,
      isEpisodeLevel: false,
      isPatientLevel: !isEncounterLookup,
      host: this.lookupHost(),
    });
    const modalOptions = Utilities.getModalOptions<PatientlookupComponent>({ cmFunction }, 'patient-lookup-modal');
    this.modalService.show(PatientlookupComponent, modalOptions);

    const hideSub = this.modalService.onHide.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      hideSub.unsubscribe();
      this.lookupFieldActive = null;
    });

    this.patientService.patientLookupDetails
      .pipe(
        skip(1),
        filter((d) => !!(d?.OID || d?.Name)),
        takeUntil(this.modalService.onHidden),
        take(1),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((details) => {
        if (!details?.OID && !details?.Name) return;
        const newVal = {
          id: details.OID,
          displayName: details.Name,
          encounterOID: isEncounterLookup ? details.SelectedEncounter?.OID || 0 : 0,
        };
        this.groupItems.update((items) =>
          items.map((item) =>
            item.reportOID === g.reportOID
              ? { ...item, selectionCriteriaModel: { ...item.selectionCriteriaModel, [fieldKey]: newVal } }
              : item
          )
        );
        this.refreshVisibleGroupItems();
        const prefix = `group_${g.reportOID}_`;
        this.criteriaForm.get(prefix + fieldKey)?.setValue({ OID: details.OID, Name: details.Name, Code: '' });
        this.emitValidity();
      });
  }

  public isDictionaryField(field: FormlyFieldConfig): boolean {
    return field.type === 'cm-formly-dictionary';
  }

  public isLookupField(field: FormlyFieldConfig): boolean {
    return (field as ExtendedFormlyFieldConfig).data?.fieldType === 'LookupField';
  }

  public getLookupDisplayValue(fieldKey: string): string {
    const val = this.selectionCriteriaModel[fieldKey];
    if (!val) return '';
    if (typeof val === 'object' && (val as Record<string, unknown>).displayName) {
      return (val as Record<string, unknown>).displayName as string;
    }
    return val?.toString() || '';
  }

  public openSelectionCriteriaLookup(field: FormlyFieldConfig): void {
    if (this.lookupFieldActive) return;
    const lookupType = (field as ExtendedFormlyFieldConfig).data?.lookupType as string;
    const fieldKey = field.key?.toString();
    if (!fieldKey || !lookupType) return;
    if (lookupType !== 'Patient' && lookupType !== 'Encounter') return;

    this.lookupFieldActive = fieldKey;
    const isEncounterLookup = lookupType === 'Encounter';
    const cmFunction = reportLookupFunction({
      functionCode: 'CMDL' as MidasFunctions,
      isEpisodeLevel: false,
      isPatientLevel: !isEncounterLookup,
      host: this.lookupHost(),
    });
    const modalOptions = Utilities.getModalOptions<PatientlookupComponent>({ cmFunction }, 'patient-lookup-modal');
    this.modalService.show(PatientlookupComponent, modalOptions);

    const hideSub = this.modalService.onHide.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      hideSub.unsubscribe();
      this.lookupFieldActive = null;
    });

    this.patientService.patientLookupDetails
      .pipe(
        skip(1),
        filter((d) => !!(d?.OID || d?.Name)),
        takeUntil(this.modalService.onHidden),
        take(1),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((details) => {
        if (!details?.OID && !details?.Name) return;
        this.selectionCriteriaModel = {
          ...this.selectionCriteriaModel,
          [fieldKey]: {
            id: details.OID,
            displayName: details.Name,
            encounterOID: isEncounterLookup ? details.SelectedEncounter?.OID || 0 : 0,
          },
        };
        this.criteriaForm.get(fieldKey)?.setValue({ OID: details.OID, Name: details.Name, Code: '' });
        this.emitValidity();
      });
  }

  public clearLookupField(fieldKey: string): void {
    this.selectionCriteriaModel = { ...this.selectionCriteriaModel, [fieldKey]: null };
    this.criteriaForm.get(fieldKey)?.setValue(null);
    this.emitValidity();
  }

  public isDictFieldEmpty(field: FormlyFieldConfig, entries?: Record<string, DictTerm[]>): boolean {
    if (!field.props?.mandatory) return false;
    const key = field.key?.toString();
    const dict = entries || this.multiDictEntries;
    return !dict[key] || dict[key].length === 0;
  }

  public isIndicatorField(field: FormlyFieldConfig): boolean {
    return (field as ExtendedFormlyFieldConfig).data?.fieldType === 'IndicatorFacilities';
  }

  public getIndicatorRangeConfig(field: FormlyFieldConfig): FormlyFieldConfig | null {
    return ((field as ExtendedFormlyFieldConfig).data?.rangeConfig as FormlyFieldConfig) || null;
  }

  public getIndicatorName(field: FormlyFieldConfig): string {
    return (field as ExtendedFormlyFieldConfig).data?.indicatorName || ((field.props?.label as string) ?? '');
  }

  /**
   * Start/End month error for an indicator prompt, or '' — the full check, so the compile/Run gate
   * refuses anything either display half below can show. Messages as the design-time indicator
   * criterion (`indicator-criterion-modal.component.ts`, legacy `ReportDataTsfrBaseForm.vb:400-449`).
   */
  public indicatorRangeError(field: FormlyFieldConfig, model?: Record<string, unknown>): string {
    if (!this.getIndicatorRangeConfig(field)) return '';
    const required = this.indicatorRangeRequiredError(field, model);
    if (required) return required;
    const start = this.readIndicatorMonth(field, 'start', model);
    const end = this.readIndicatorMonth(field, 'end', model);
    // Year bounds 1800-2699 as the design-time indicator criterion (`indicator-criterion-modal.component.ts:123`).
    const startErrors = this.monthSyntax(new FormControl(start));
    const endErrors = this.monthSyntax(new FormControl(end));
    if (startErrors && 'yearTooLow' in startErrors) return 'Date cannot be before 1/1/1800.';
    if (endErrors && 'yearTooLow' in endErrors) return 'Date cannot be before 1/1/1800.';
    if (startErrors || endErrors) return 'Invalid date';
    if (monthValue(start) === null || monthValue(end) === null) return 'Invalid date';
    return this.indicatorRangeOrderError(field, model);
  }

  /**
   * The emptiness half of the fieldset message, held back for the compile attempt as every other
   * "is required" message on this panel is.
   */
  public indicatorRangeRequiredError(field: FormlyFieldConfig, model?: Record<string, unknown>): string {
    if (!this.getIndicatorRangeConfig(field)) return '';
    if (!this.readIndicatorMonth(field, 'start', model)) return 'Start month is required';
    if (!this.readIndicatorMonth(field, 'end', model)) return 'End month is required';
    return '';
  }

  /**
   * The ordering half, shown the moment both months are present and individually valid rather than
   * waiting for the compile attempt — matching the Indicators landing page, which reports a reversed
   * range as soon as it is entered (`profile-tab.component.html:64`, same wording). Borders both
   * months, since neither one on its own is the wrong value.
   *
   * Per-month syntax is excluded here and from the required half alike: each month field renders its
   * own message now (see attachIndicatorMonthValidators), and one message under the pair could not
   * say which of the two is at fault.
   */
  public indicatorRangeOrderError(field: FormlyFieldConfig, model?: Record<string, unknown>): string {
    if (!this.getIndicatorRangeConfig(field)) return '';
    const start = this.readIndicatorMonth(field, 'start', model);
    const end = this.readIndicatorMonth(field, 'end', model);
    if (!start || !end) return '';
    if (this.monthSyntax(new FormControl(start)) || this.monthSyntax(new FormControl(end))) return '';
    const startValue = monthValue(start);
    const endValue = monthValue(end);
    if (startValue === null || endValue === null) return '';
    return endValue < startValue ? 'End month cannot be earlier than Start month.' : '';
  }

  private readIndicatorMonth(field: FormlyFieldConfig, suffix: string, model?: Record<string, unknown>): string {
    const key = `${field.key?.toString()}_${suffix}`;
    const value = model ? model[key] : (this.criteriaForm.get(key)?.value ?? this.selectionCriteriaModel[key]);
    return ((value as string) ?? '').toString().trim();
  }

  /** Facility error for an indicator prompt, or '' — at least one facility unless "All facilities". */
  public indicatorFacilityError(
    field: FormlyFieldConfig,
    allFacilitiesMap?: Record<string, boolean>,
    entries?: Record<string, DictTerm[]>
  ): string {
    const key = field.key?.toString();
    if ((allFacilitiesMap || this.allFacilitiesMap)[key]) return '';
    const picked = (entries || this.multiDictEntries)[key];
    return picked?.length ? '' : 'You must select at least one Facility or All Facilities to continue.';
  }

  public toggleAllFacilities(fieldKey: string, checked: boolean, field: FormlyFieldConfig): void {
    this.allFacilitiesMap = { ...this.allFacilitiesMap, [fieldKey]: checked };
    if (field.props) field.props.disabled = checked;
    if (checked) {
      this.multiDictEntries[fieldKey] = [];
      this.selectionCriteriaModel[fieldKey] = [];
      this.criteriaForm.get(fieldKey)?.setValue({ OID: 0, Name: '', Code: '' }, { emitEvent: false });
    }
    this.emitValidity();
  }

  public toggleGroupItemAllFacilities(g: GroupItemRuntime, fieldKey: string, checked: boolean, field: FormlyFieldConfig): void {
    if (field.props) field.props.disabled = checked;
    this.groupItems.update((items) =>
      items.map((item) =>
        item.reportOID === g.reportOID
          ? {
              ...item,
              allFacilitiesMap: { ...item.allFacilitiesMap, [fieldKey]: checked },
              multiDictEntries: checked ? { ...item.multiDictEntries, [fieldKey]: [] } : item.multiDictEntries,
              selectionCriteriaModel: checked
                ? { ...item.selectionCriteriaModel, [fieldKey]: [] }
                : item.selectionCriteriaModel,
            }
          : item
      )
    );
    this.refreshVisibleGroupItems();
    this.emitValidity();
  }

  /** Facilities are locked while "All facilities" is checked (restored snapshot or toggle). */
  private syncIndicatorFacilityDisabled(fields: FormlyFieldConfig[], allFacilitiesMap: Record<string, boolean>): void {
    fields
      .filter((f) => this.isIndicatorField(f))
      .forEach((f) => {
        if (f.props) f.props.disabled = !!allFacilitiesMap[f.key?.toString()];
      });
  }

  public isDateField(field: FormlyFieldConfig): boolean {
    return field.type === 'cm-formly-date';
  }

  public isDateRangeField(field: FormlyFieldConfig): boolean {
    return field.fieldGroup?.some((f) => f.type === 'cm-formly-date') || false;
  }

  public getDateFieldLabel(field: FormlyFieldConfig): string {
    let label = '';
    if (field.type === 'cm-formly-date') {
      label = (field.props?.label || field.templateOptions?.label || '') as string;
    } else if (field.fieldGroup) {
      const labelField = field.fieldGroup.find((f) => f.template);
      if (labelField?.template) {
        const match = labelField.template.match(/>([^<]+)</);
        label = match?.[1]?.trim() || '';
      }
    }
    return label.replace(
      /\s+is\s+(Between|NotBetween|EqualTo|NotEqualTo|GreaterThan|NotGreaterThan|LessThan|NotLessThan|IsLike|IsNotLike|InList|NotInList)$/i,
      ''
    );
  }

  public isDateFieldEmpty(field: FormlyFieldConfig, model?: Record<string, unknown>): boolean {
    const m = model || this.selectionCriteriaModel;
    if (field.type === 'cm-formly-date') {
      const key = field.key?.toString();
      const val = model ? m[key] : this.criteriaForm.get(key)?.value ?? m[key];
      return !val;
    }
    if (field.fieldGroup) {
      return field.fieldGroup
        .filter((f) => f.type === 'cm-formly-date')
        .some((f) => {
          const key = f.key?.toString();
          const val = model ? m[key] : this.criteriaForm.get(key)?.value ?? m[key];
          return !val;
        });
    }
    return false;
  }

  /** Date syntax/bounds as standard-report-tab.component.ts:808-811; cm-formly-date shows it once the value commits (tab-out). */
  private attachDateValidators(fields: FormlyFieldConfig[]): void {
    this.dateSubFields(fields).forEach((f) => {
      // Also declared on the config: formly's registerControl clears a control's validators and re-installs only the
      // config ones, so an onInit-only add was lost on the live Generate dialog (Bug 1792114).
      const validation = (f.validators?.validation ?? []) as ValidatorFn[];
      if (!validation.includes(this.dateSyntax)) f.validators = { ...f.validators, validation: [...validation, this.dateSyntax] };
      const onInit = f.hooks?.onInit;
      f.hooks = {
        ...f.hooks,
        onInit: (field) => {
          onInit?.(field);
          if (!field.formControl.hasValidator(this.dateSyntax)) field.formControl.addValidators(this.dateSyntax);
          field.formControl.updateValueAndValidity({ emitEvent: false });
          field.formControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.emitValidity());
        },
      };
    });
  }

  /**
   * cm-formly-date fields, including range children. Moment is syntax-checked like Date (legacy
   * `ParameterAsk.vb:348-372` gives both a DateField); only Date is mandatory (`:215`).
   */
  private dateSubFields(fields: FormlyFieldConfig[]): FormlyFieldConfig[] {
    return fields.flatMap((f) => [f, ...(f.fieldGroup ?? [])]).filter((f) => f.type === 'cm-formly-date');
  }

  /**
   * Month syntax/bounds for an indicator Start/End month, reported under the two keys cm-formly-date
   * already renders text for (`Utilities.validationError`). `monthYearSyntaxValidator`'s own
   * `invalidDate` key has no message registered there, so reporting it verbatim would give the field
   * a red border and no text.
   */
  private readonly indicatorMonthSyntax: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
    const errors = this.monthSyntax(control);
    if (!errors) return null;
    if ('yearTooHigh' in errors) return { yearTooHigh: true };
    if ('yearTooLow' in errors) return { dateSyntax: true, yearTooLow: true };
    return { dateSyntax: true };
  };

  /**
   * The indicator Start/End month controls, which attachDateValidators cannot reach: they hang off
   * `field.data.rangeConfig.fieldGroup`, not `field.fieldGroup`, so dateSubFields never walks them.
   * Without a validator the pair carried no per-field border or message at all, which left the
   * fieldset-level range message as the only signal — and that one cannot say which of the two
   * months is wrong. The generic `dateSyntax` validator is deliberately NOT reused here: it rejects
   * a perfectly good MM/YYYY month such as 01/2026.
   */
  private attachIndicatorMonthValidators(fields: FormlyFieldConfig[]): void {
    fields.forEach((field) => {
      (this.getIndicatorRangeConfig(field)?.fieldGroup ?? [])
        .filter((f) => f.type === 'cm-formly-date')
        .forEach((f) => {
          // Declared on the config as well as in onInit, as attachDateValidators explains (Bug 1792114).
          const validation = (f.validators?.validation ?? []) as ValidatorFn[];
          if (!validation.includes(this.indicatorMonthSyntax)) {
            f.validators = { ...f.validators, validation: [...validation, this.indicatorMonthSyntax] };
          }
          const onInit = f.hooks?.onInit;
          f.hooks = {
            ...f.hooks,
            onInit: (sub) => {
              onInit?.(sub);
              if (!sub.formControl.hasValidator(this.indicatorMonthSyntax)) {
                sub.formControl.addValidators(this.indicatorMonthSyntax);
              }
              sub.formControl.updateValueAndValidity({ emitEvent: false });
              sub.formControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.emitValidity());
            },
          };
        });
    });
  }

  /**
   * The live control is not enough on its own: the validator's low-year branch never reaches it (the
   * same asymmetry invalidDateSubFields exists for), so a date like 11/16/1100 showed its "Invalid
   * date" message while still passing this gate and letting Schedule settings through.
   */
  private hasInvalidDate(fields: FormlyFieldConfig[], model?: Record<string, unknown>): boolean {
    return this.dateSubFields(fields).some(
      (f) => (f.formControl?.invalid && !!f.formControl.value) || this.invalidDateSubFields(f, model).length > 0
    );
  }

  /**
   * cm-formly-date sub-fields of `field` whose current value fails the date syntax/bounds check.
   *
   * Pure-function calls against throwaway controls — `f.formControl?.hasError('dateSyntax')` does
   * not reliably reflect the validator's low-year branch on the live, formly-managed control, even
   * though the identical mechanism works for yearTooHigh.
   */
  private invalidDateSubFields(field: FormlyFieldConfig, model?: Record<string, unknown>): FormlyFieldConfig[] {
    const subFields = field.type === 'cm-formly-date' ? [field] : (field.fieldGroup ?? []).filter((f) => f.type === 'cm-formly-date');
    return subFields.filter((f) => {
      const key = f.key?.toString();
      // Live control first — it is the freshest value and, for a formly-rendered field, the very
      // control criteriaForm holds. The model is the fallback a group item needs, since its values
      // live on its own model rather than under a plain key in criteriaForm (as isDateFieldEmpty reads them).
      const raw = (f.formControl?.value ??
        (key ? (this.criteriaForm.get(key)?.value ?? (model ?? this.selectionCriteriaModel)[key]) : undefined)) as string;
      if (!raw) return false;
      const errors = this.dateSyntax(new FormControl(raw));
      return !!errors && 'dateSyntax' in errors;
    });
  }

  /**
   * Returns true when any cm-formly-date sub-field has a `dateSyntax` error — used for the
   * red `date-error` border on the wrapper div. The error message itself is rendered by Formly's
   * registered `dateSyntax` validation message (cm-core.module.ts:197), except in the low-year
   * case — see dateSyntaxMessage. AB#1795674: the previous implementation rendered a manual
   * "Invalid date" span alongside Formly's own message unconditionally, producing a duplicate.
   */
  public hasDateSyntaxError(field: FormlyFieldConfig, model?: Record<string, unknown>): boolean {
    return this.invalidDateSubFields(field, model).length > 0;
  }

  /**
   * Error message for date syntax errors that cm-formly-date never renders itself: it drives its own
   * message span off the live control, and the validator's low-year branch does not reach that
   * control (yearTooHigh does, and renders normally). Stays empty whenever the sub-field's live
   * control is already invalid, so the field's own message is never duplicated.
   *
   * Returns "Date cannot be before 1/1/1800." for low-year dates (< 1800) to maintain consistency
   * with the error message shown in other parts of the application (AB#1795674 consistency requirement).
   */
  public dateSyntaxMessage(field: FormlyFieldConfig, model?: Record<string, unknown>): string {
    const invalidFields = this.invalidDateSubFields(field, model).filter((f) => !f.formControl?.invalid);
    if (invalidFields.length === 0) return '';

    // Check if any invalid field has a year < 1800 by re-running the validator
    for (const f of invalidFields) {
      const key = f.key?.toString();
      const raw = (f.formControl?.value ??
        (key ? (this.criteriaForm.get(key)?.value ?? (model ?? this.selectionCriteriaModel)[key]) : undefined)) as string;
      if (raw) {
        const errors = this.dateSyntax(new FormControl(raw));
        if (errors && 'yearTooLow' in errors) {
          return 'Date cannot be before 1/1/1800.';
        }
      }
    }

    return 'Invalid date';
  }

  public addDictEntryFromField(field: FormlyFieldConfig): void {
    const fieldKey = field.key.toString();
    const value: DictTerm = field.formControl.value;
    if (!value?.OID && !value?.Name) return;
    if (!this.multiDictEntries[fieldKey]) this.multiDictEntries[fieldKey] = [];
    if (this.multiDictEntries[fieldKey].some((e) => e.OID === value.OID)) return;
    this.multiDictEntries[fieldKey] = [...this.multiDictEntries[fieldKey], value];
    field.formControl.setValue({ OID: 0, Name: '', Code: '' }, { emitEvent: false });
    this.selectionCriteriaModel[fieldKey] = this.multiDictEntries[fieldKey];
    this.emitValidity();
  }

  public removeDictEntry(fieldKey: string, index: number): void {
    this.multiDictEntries[fieldKey] = this.multiDictEntries[fieldKey].filter((_, i) => i !== index);
    this.selectionCriteriaModel[fieldKey] = this.multiDictEntries[fieldKey];
    this.emitValidity();
  }

  private hasEmptyRequiredSelectionCriteria(): boolean {
    if (!this.criteriaFieldsVisible()) return false;
    if (this.hasInvalidDate(this.selectionCriteriaFields())) return true;
    for (const field of this.selectionCriteriaFields()) {
      if (this.isIndicatorField(field) && (this.indicatorRangeError(field) || this.indicatorFacilityError(field))) {
        return true;
      }
    }
    const dateParams = this.currentParameters.filter((p) => p.DataType === 'Date');
    for (const param of dateParams) {
      const paramKey = param.OID?.toString() || param.DisplayName;
      if (param.Operator === 'Between' || param.Operator === 'NotBetween') {
        const startVal =
          this.criteriaForm.get(`${paramKey}_start`)?.value ?? this.selectionCriteriaModel[`${paramKey}_start`];
        const endVal =
          this.criteriaForm.get(`${paramKey}_end`)?.value ?? this.selectionCriteriaModel[`${paramKey}_end`];
        if (!startVal || !endVal) return true;
      } else {
        const val = this.criteriaForm.get(paramKey)?.value ?? this.selectionCriteriaModel[paramKey];
        if (!val) return true;
      }
    }
    for (const field of this.selectionCriteriaFields()) {
      if (field.type === 'cm-formly-dictionary' && field.props?.mandatory && !field.props?.indicatorParam) {
        const key = field.key?.toString();
        const entries = this.multiDictEntries[key];
        if (!entries || entries.length === 0) return true;
      }
    }
    return false;
  }

  private hasEmptyGroupItemSelectionCriteria(): boolean {
    if (!this.groupCriteriaVisible()) return false;
    for (const g of this.groupItems()) {
      if (!g.showSelectionCriteria) continue;
      if (this.hasInvalidDate(g.selectionCriteriaFields, g.selectionCriteriaModel)) return true;
      for (const field of g.selectionCriteriaFields) {
        if (this.isIndicatorField(field)) {
          if (
            this.indicatorRangeError(field, g.selectionCriteriaModel) ||
            this.indicatorFacilityError(field, g.allFacilitiesMap, g.multiDictEntries)
          ) {
            return true;
          }
          continue;
        }
        if (this.isDateField(field) || this.isDateRangeField(field)) {
          if (this.isDateFieldEmpty(field, g.selectionCriteriaModel)) return true;
        }
        if (field.type === 'cm-formly-dictionary' && field.props?.mandatory) {
          const key = field.key?.toString();
          const entries = g.multiDictEntries[key];
          if (!entries || entries.length === 0) return true;
        }
      }
    }
    return false;
  }

  private buildSelectionCriteriaPayload(): { Parameters: ReporTrackReportParameter[] } {
    return {
      Parameters: this.buildPayloadFromState(
        this.currentParameters,
        this.resolvedDictionaryKeys,
        this.selectionCriteriaModel,
        this.multiTextEntries,
        this.multiDictEntries,
        this.allFacilitiesMap
      ),
    };
  }

  private buildGroupItemPayload(g: GroupItemRuntime): { Parameters: ReporTrackReportParameter[] } {
    return {
      Parameters: this.buildPayloadFromState(
        g.currentParameters,
        g.resolvedDictionaryKeys,
        g.selectionCriteriaModel,
        g.multiTextEntries,
        g.multiDictEntries,
        g.allFacilitiesMap
      ),
    };
  }

  private buildPayloadFromState(
    currentParameters: ReporTrackReportParameter[],
    resolvedDictionaryKeys: Set<string>,
    selectionCriteriaModel: Record<string, unknown>,
    multiTextEntries: Record<string, string[]>,
    multiDictEntries: Record<string, DictTerm[]>,
    allFacilitiesMap: Record<string, boolean> = {}
  ): ReporTrackReportParameter[] {
    return currentParameters
      .map((param) => {
        const paramKey = param.OID?.toString() || param.DisplayName;
        const { PredicateValues, ...rest } = param;

        // Indicator — legacy M/yyyy months plus the facility scope; the facilities are never posted as values.
        if (this.parameterProcessor.isIndicatorParam(param)) {
          return {
            ...rest,
            ...indicatorPromptValues(param, selectionCriteriaModel, multiDictEntries[paramKey], !!allFacilitiesMap[paramKey]),
          };
        }

        if (resolvedDictionaryKeys.has(paramKey)) {
          const multiEntries = multiDictEntries[paramKey];
          if (multiEntries?.length) {
            return {
              ...rest,
              PredicateValues: multiEntries.map((v) => ({ OID: v.OID ?? 0, Name: v.Name ?? '', Code: v.Code ?? '' })),
            };
          }
          const dictValue = selectionCriteriaModel[paramKey];
          if (!dictValue) return null;
          const dictValues = Array.isArray(dictValue) ? dictValue : [dictValue];
          const predicateValues: DictTerm[] = dictValues.map((v: DictTerm) => ({
            OID: v.OID ?? 0,
            Name: v.Name ?? '',
            Code: v.Code ?? '',
          }));
          return { ...rest, PredicateValues: predicateValues };
        }

        if (param.Operator === 'Between' || param.Operator === 'NotBetween') {
          const startVal = (selectionCriteriaModel[`${paramKey}_start`] as string) || '';
          const endVal = (selectionCriteriaModel[`${paramKey}_end`] as string) || '';
          if (!startVal && !endVal) return null;
          return {
            ...rest,
            PredicateValues: [
              { OID: 0, Name: startVal },
              { OID: 0, Name: endVal },
            ],
          };
        }

        if ((param.Operator === 'InList' || param.Operator === 'NotInList') && PredicateValues?.length) {
          const selectValue = selectionCriteriaModel[paramKey];
          if (!selectValue) return null;
          const selectedOIDs: number[] = Array.isArray(selectValue) ? selectValue : [selectValue];
          const predicateValues: DictTerm[] = selectedOIDs.map((oid) => {
            const match = PredicateValues.find((pv) => pv.OID === oid);
            return { OID: match?.OID ?? oid, Name: match?.Name ?? '' };
          });
          return { ...rest, PredicateValues: predicateValues };
        }

        if (this.parameterProcessor.isMultiTextParam(param)) {
          const entries = multiTextEntries[paramKey] || [];
          if (!entries.length) return null;
          return { ...rest, PredicateValues: entries.map((entry) => ({ OID: 0, Name: entry })) };
        }

        const modelValue = selectionCriteriaModel[paramKey];
        if (!modelValue) return null;

        if (typeof modelValue === 'object' && 'id' in (modelValue as object)) {
          const lookupVal = modelValue as { id: number; displayName: string; encounterOID?: number };
          if (!lookupVal.id) return null;
          return {
            ...rest,
            PredicateValues: [{ OID: 0, Name: lookupVal.displayName || '' }],
            ChosenPatients: [{ PatientOID: lookupVal.id, EncounterOID: lookupVal.encounterOID || 0, EpisodeOID: 0 }],
          };
        }

        return { ...rest, PredicateValues: [{ OID: 0, Name: String(modelValue) }] };
      })
      .filter(Boolean) as ReporTrackReportParameter[];
  }

  private emitValidity(): void {
    this.validityChanged.emit(this.isValid());
  }
}
