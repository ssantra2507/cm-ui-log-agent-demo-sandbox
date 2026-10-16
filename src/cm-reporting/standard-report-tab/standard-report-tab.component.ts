import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  effect,
  inject,
  input,
  OnInit,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  ReactiveFormsModule,
  FormBuilder,
  FormGroup,
  UntypedFormArray,
  UntypedFormGroup,
  UntypedFormControl,
} from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { CMValidators } from 'src/cm-core/classes/validators';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { FormlyFieldConfig, FormlyModule } from '@ngx-formly/core';
import { ExtendedFormlyFieldConfig } from 'src/cm-services/core/rules.service';
import {
  BaseField,
  BaseFieldTypes,
  BaseFormField,
  DictTerm,
  FocusDefnType,
  FocusStdRpt,
  FocusStdRptType,
  MidasFunctions,
  ReportChosenPatient,
  SchedReportParams,
  StdReport,
} from 'projects/cm-midas-api';
import {
  FOCUS_FIELD_ID,
  FocusFieldSet,
  FocusIdResolution,
  FocusOptionsInput,
  FocusReportOptionsService,
  SELECTED_BY,
} from 'src/cm-reporting/focus-report-options/focus-report-options.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { ReportService, SubReportField } from 'src/cm-services/reporting/report.service';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { ScheduleReportComponent } from 'src/cm-reporting/indicator-landing/schedule-report/schedule-report.component';
import { ScheduleReportState } from 'src/cm-model/indicatorStorageEntity';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';

type OrGroupUnit = { fieldId: string; fieldType: string }[];

interface OrGroupInfo {
  units: OrGroupUnit[];
}

export interface StandardReportCompilePayload {
  stdReport: StdReport;
  reportName: string;
  userReportName: string;
  output: 'gen' | 'pdf' | string;
  /** FOCUS SUMMARY (FRR) only — the bespoke focus payload the Crystal viewer sends to
   *  FocusStdRptGet instead of building a formula from stdReport.Fields. */
  focusStdRpt?: FocusStdRpt;
}

export interface StandardReportTabState {
  standardReportList: ISymplDropdownOption[];
  selectedReport: string | null;
  reportType: string | null;
  subReportList: ISymplDropdownOption[];
  selectedSubReport: string | null;
  criteriaModel: Record<string, unknown>;
  criteriaFormValues: Record<string, unknown>;
  outputValue: string | null;
  definitionLoaded: boolean;
  selectionCriteriaFields: ExtendedFormlyFieldConfig[];
  rawStdReport: StdReport | null;
  scheduleSidebarOpen: boolean;
  scheduleReportDefinition: StdReport | null;
  scheduleComponentState: ScheduleReportState | null;
  orGroupMembers?: [string, OrGroupInfo][];
}

/** Escapes text for safe insertion into a formly HTML template (typed Focus IDs end up in one). */
const escapeHtml = (text: string): string =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

@Component({
  selector: 'cm-standard-report-tab',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, FormlyModule, ScheduleReportComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './standard-report-tab.component.html',
  styleUrl: './standard-report-tab.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StandardReportTabComponent implements OnInit {
  private reportService = inject(ReportService);
  private authService = inject(AuthenticationService);
  private sidebarService = inject(SidebarCommentsService);
  private toastService = inject(ToastNotificationService);
  private modalService = inject(BsModalService);
  private destroyRef = inject(DestroyRef);
  private fb = inject(FormBuilder);
  private cdr = inject(ChangeDetectorRef);
  private customValidators = inject(CMValidators);
  private focusOptionsService = inject(FocusReportOptionsService);
  private formDefinitionService = inject(FormDefinitionService);

  readonly userOid = this.authService.getUser()?.OID ?? 0;

  private readonly dictFilterMap: Record<string, { filter: string; filterParameter: string }> = {
    Facilities: { filter: 'FacilitiesForUser', filterParameter: 'R' },
  };

  readonly active = input<boolean>(false);

  readonly compile = output<StandardReportCompilePayload>();
  readonly schedule = output<void>();
  readonly stateChanged = output<StandardReportTabState>();

  /** Raw StdReport payload from the last getStandardReportDefinition / getSubReportDefinitionRaw
   *  call. Used to rebuild the compile payload with user-entered field values. */
  private rawStdReport: StdReport | null = null;

  /** FOCUS SUMMARY (FRR): the criteria panel is generated from the selected focus definition, not
   *  from StdReport.Fields — legacy opens the bespoke FocusRptOptions dialog and never loads
   *  fields (StdReports.vb:2332). Both null for every other report. */
  private focusInput: FocusOptionsInput | null = null;
  private focusSet: FocusFieldSet | null = null;
  private focusWatch: Subscription | null = null;
  /** Focus IDs already validated against the Focus dictionary this panel instance — avoids
   *  re-querying rows the user hasn't touched every time the multitext array re-emits in full.
   *  Cleared on every panel rebuild (applyFocusFields) since a ID valid under one Focus/report
   *  type isn't necessarily valid under another. */
  private validatedFocusIds = new Set<string>();
  /** Typed Focus IDs that failed validation (not found, or not in the selected Focus) — shown as
   *  an inline error under the Focus ID field. Only ids still present in the grid are shown, so
   *  deleting or retyping a row clears its error. Cleared on every panel rebuild. */
  private invalidFocusIds = signal<string[]>([]);

  standardReportList = signal<ISymplDropdownOption[]>([]);
  selectedReport = signal<string | null>(null);
  reportType = signal<string | null>(null);
  subReportList = signal<ISymplDropdownOption[]>([]);
  selectedSubReport = signal<string | null>(null);
  private helpReportName = signal<string | null>(null);
  private helpSubReportName = signal<string | null>(null);
  private formatHelpTopic(name: string): string {
    return name
      .replace(/\s*\/\s*/g, '_or_')
      .replace(/\s*&\s*/g, '_and_')
      .replace(/\s*([^a-zA-Z0-9\s_])\s*/g, '$1')
      .replace(/\s+/g, '_');
  }
  /** Help topic for the current selection — read by parent to route help. */
  readonly helpTopic = computed<string>(() => {
    const sub = this.helpSubReportName();
    if (sub) return `${this.formatHelpTopic(sub)}_Sub-Report`;
    const rpt = this.helpReportName();
    if (rpt) return this.formatHelpTopic(rpt);
    return 'Standard_reports';
  });
  selectionCriteriaFields = signal<ExtendedFormlyFieldConfig[]>([]);
  criteriaModel: Record<string, unknown> = {};
  // Fields under a mandatory section-header Literal (e.g. "Diagnosis:") where none of the
  // individual fields is itself Mandatory — legacy requires at least one *unit* filled in,
  // where consecutive same-type fields (From/To, like a date range) form a single unit that
  // must be filled together. Keyed by the header field's id. Populated in applyFields, read by
  // validateMandatoryFields / isOrGroupEmpty.
  private orGroupMembers = new Map<string, OrGroupInfo>();
  private readonly OR_GROUP_MEMBER_TYPES = new Set(['TextSingle', 'TextMultiple', 'DateField', 'MonthField']);
  // Subset of OR_GROUP_MEMBER_TYPES that pairs into a single From/To-style unit when two
  // consecutive members share the same type — TextMultiple (e.g. "Is Like") never pairs.
  private readonly OR_GROUP_PAIRABLE_TYPES = new Set(['TextSingle', 'DateField', 'MonthField']);
  isLoading = signal<boolean>(false);
  isLoadingDefinition = signal<boolean>(false);
  compileAttempted = signal<boolean>(false);
  definitionLoaded = signal<boolean>(false);
  formKey = signal<number>(0);
  showScheduleSidebar = signal<boolean>(false);
  scheduleReportDefinition = signal<StdReport | null>(null);
  /** Crystal only — the SchedReportParams row the schedule request must carry. */
  crystalSchedParams = signal<SchedReportParams | null>(null);
  scheduleRestoredState: ScheduleReportState | null = null;
  selectedReportName = computed(() => {
    const key = this.selectedReport();
    if (!key) return '';
    return this.standardReportList().find((r) => r.key === key)?.text ?? '';
  });

  canScheduleReport = computed(() => {
    const reportName = this.selectedReportName();
    if (!reportName) return false;
    // Report has sub-reports but none is picked yet — nothing to schedule.
    if (this.subReportList().length > 0 && !this.selectedSubReport()) return false;
    // Exclude specific reports that cannot be scheduled (from StdReports.vb line 2403, 3696)
    const excludedReports = ['CORE JOB PROCESSING', 'CORE HARVEST FILE UTILITY', 'CORE MEASURE SUMMARY'];
    if (excludedReports.includes(reportName)) return false;
    // Exclude reports with "DEFINITION LIST" in name (wildcard match)
    if (reportName.includes('DEFINITION LIST')) return false;
    return true;
  });

  private scheduleReportRef = viewChild<ScheduleReportComponent>('stdScheduleReport');
  private sidebarWasOpen = false;
  private savedComponentState: ScheduleReportState | null = null;

  constructor() {
    effect(() => {
      const isActive = this.active();
      const sidebarOpen = untracked(() => this.showScheduleSidebar());
      if (!isActive && sidebarOpen) {
        this.sidebarWasOpen = true;
        this.savedComponentState = untracked(() => this.scheduleReportRef()?.getStateForStorage() ?? null);
        this.showScheduleSidebar.set(false);
        document.body.classList.remove('timeline-sidebar-open');
        this.sidebarService.setScheduleSidebarStatus(false);
      } else if (isActive && this.sidebarWasOpen) {
        this.sidebarWasOpen = false;
        this.scheduleRestoredState = this.savedComponentState;
        this.savedComponentState = null;
        this.showScheduleSidebar.set(true);
        document.body.classList.add('timeline-sidebar-open');
        this.sidebarService.setScheduleSidebarStatus(true);
      }
    });

    this.sidebarService.scheduleCloseRequest$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (this.showScheduleSidebar()) {
        this.closeScheduleSidebar();
      }
    });

    this.destroyRef.onDestroy(() => {
      document.body.classList.remove('timeline-sidebar-open');
    });
  }

  // Crystal reports render in the viewer, so only "generate" applies — no PDF download.
  readonly outputOptions = computed<ISymplDropdownOption[]>(() => {
    const options: ISymplDropdownOption[] = [{ key: 'gen', text: 'Generate report' }];
    if (this.reportType()?.trim().toLowerCase() !== 'crystal') {
      options.push({ key: 'pdf', text: 'Save as PDF' });
    }
    return options;
  });

  criteriaForm: FormGroup = this.fb.group({ output: [null] });

  // AB#1724262: sympl-dropdown's own callout never scrolls to the selected item when reopened —
  // it always renders the full unfiltered list from the top (see sympl-dropdown.js: select()
  // clears filterString but nothing scrolls .sympl-dropdown-item-selected into view). No shadow
  // root on this component, so a plain light-DOM query works. Bound to (click) rather than the
  // dropdown's symplFocus event because select() never blurs the input — on reopen without an
  // intervening blur, native focus wouldn't refire, so symplFocus would silently miss the repro.
  scrollSelectedIntoView(dropdownEl: HTMLElement): void {
    setTimeout(() => {
      const selected = dropdownEl.querySelector('.sympl-dropdown-item-selected');
      if (selected) {
        selected.scrollIntoView({ block: 'nearest' });
        return;
      }
      // No selection (e.g. value was cleared) — the list keeps whatever scroll position it had
      // from before, so without this it can reopen scrolled partway down with nothing selected.
      const content = dropdownEl.querySelector('.sympl-callout__content');
      if (content) content.scrollTop = 0;
    });
  }

  getDictFilter(dictionary: string): string | null {
    return this.dictFilterMap[dictionary]?.filter ?? null;
  }

  getDictFilterParameter(dictionary: string): string | null {
    return this.dictFilterMap[dictionary]?.filterParameter ?? null;
  }

  getDictNeedsUserOid(dictionary: string): boolean {
    return dictionary in this.dictFilterMap;
  }

  ngOnInit(): void {
    this.loadStandardReportList();
  }

  onReportSelect(key: string): void {
    if (key === this.selectedReport()) return;
    if (this.showScheduleSidebar()) {
      this.closeScheduleSidebar();
    }
    this.selectedReport.set(key);
    this.reportType.set(null);
    this.subReportList.set([]);
    this.selectedSubReport.set(null);
    this.helpReportName.set(null);
    this.helpSubReportName.set(null);
    this.selectionCriteriaFields.set([]);
    this.criteriaModel = {};
    this.orGroupMembers.clear();
    this.definitionLoaded.set(false);
    this.compileAttempted.set(false);
    this.rawStdReport = null;
    this.formKey.update((k) => k + 1);
    this.criteriaForm = this.fb.group({ output: [null] });
    this.focusInput = null;
    this.focusSet = null;
    this.focusWatch?.unsubscribe();
    this.focusWatch = null;
    this.emitStateChanged();
    this.loadSubStandardReports(key);
  }

  onSubReportSelect(key: string): void {
    if (key === this.selectedSubReport()) return;
    // Changing/removing the sub-report invalidates the schedule definition, so close
    // the schedule side panel if it is open (mirrors onReportSelect / onClear).
    if (this.showScheduleSidebar()) {
      this.closeScheduleSidebar();
    }
    this.selectedSubReport.set(key);
    const subName = this.subReportList().find((s) => s.key === key)?.text ?? null;
    this.helpSubReportName.set(subName);
    this.selectionCriteriaFields.set([]);
    this.criteriaModel = {};
    this.orGroupMembers.clear();
    this.definitionLoaded.set(false);
    this.compileAttempted.set(false);
    this.criteriaForm = this.fb.group({ output: [null] });
    this.focusInput = null;
    this.focusSet = null;
    this.focusWatch?.unsubscribe();
    this.focusWatch = null;
    this.emitStateChanged();
    const reportOid = this.selectedReport();
    if (reportOid) {
      this.loadSelectionCriteria(reportOid, key);
    }
  }

  onOutputChange(value: string): void {
    this.criteriaForm.get('output')?.setValue(value);
    this.emitStateChanged();
  }

  onClear(): void {
    if (this.showScheduleSidebar()) {
      this.closeScheduleSidebar();
    }
    this.selectedReport.set(null);
    this.reportType.set(null);
    this.subReportList.set([]);
    this.selectedSubReport.set(null);
    this.helpReportName.set(null);
    this.helpSubReportName.set(null);
    this.selectionCriteriaFields.set([]);
    this.criteriaModel = {};
    this.orGroupMembers.clear();
    this.definitionLoaded.set(false);
    this.compileAttempted.set(false);
    this.rawStdReport = null;
    this.formKey.update((k) => k + 1);
    this.criteriaForm = this.fb.group({ output: [null] });
    this.focusInput = null;
    this.focusSet = null;
    this.focusWatch?.unsubscribe();
    this.focusWatch = null;
    this.emitStateChanged();
  }

  onCompile(): void {
    this.compileAttempted.set(true);
    this.autoFillBlankEncounterTypesFields();
    this.criteriaForm.markAllAsTouched();
    this.cdr.detectChanges();
    if (this.focusSet) {
      this.compileFocusReport();
      return;
    }
    if (!this.selectedReport() || !this.definitionLoaded()) {
      this.toastService.ErrorToast('Please fill all required fields');
      return;
    }

    const outputVal = this.criteriaForm.get('output')?.value as string | null;
    if (!outputVal) {
      this.toastService.ErrorToast('Please fill all required fields');
      return;
    }

    if (!this.validateMandatoryFields() || !this.validateDateFields()) {
      this.toastService.ErrorToast('Please fill all required fields');
      return;
    }

    if (!this.validateNoDuplicateEntries()) {
      return;
    }

    if (!this.validateEncounterTypesFields()) {
      this.toastService.ErrorToast('Please fix all invalid fields');
      return;
    }

    const payload = this.buildCompilePayload(outputVal);
    console.log('StandardReportTabComponent: compile payload', payload);
    if (!payload) return;
    this.compile.emit(payload);
  }

  /** Returns false if any Encounter Types field fails its allowed-codes validation. */
  private validateEncounterTypesFields(): boolean {
    const group = this.criteriaForm;
    for (const key of Object.keys(group.controls)) {
      if (group.get(key)?.errors?.encounterTypes) return false;
    }
    return true;
  }

  /** Mirrors legacy StdReports.vb FetchEncTypesDefault: a blank Encounter Types field is
   *  silently filled with the report's default allowed-codes list rather than blocking compile. */
  private autoFillBlankEncounterTypesFields(): void {
    const raw = this.rawStdReport;
    if (!raw?.Fields) return;
    for (const f of raw.Fields) {
      if (f.ValidationCode !== 'Enc Types') continue;
      this.autoFillEncounterTypesField(this.fkey(String(f.FieldID)), f.Values?.[0]?.Name?.trim());
    }
  }

  /** Fills a single Encounter Types control with the default codes if it is left blank on blur. */
  private autoFillEncounterTypesField(key: string, defaultValue: string): void {
    const ctrl = this.criteriaForm.get(key);
    if (ctrl && !ctrl.value?.toString().trim() && defaultValue) {
      ctrl.setValue(defaultValue);
      ctrl.updateValueAndValidity();
    }
  }

  private hasDictTermValue(term: DictTerm): boolean {
    return Number(term.OID ?? 0) !== 0 || !!term.Name?.trim() || !!term.Code?.trim();
  }
  /** Checks that all mandatory fields have a value. Returns true when valid. */
  private validateMandatoryFields(): boolean {
    const raw = this.rawStdReport;
    if (!raw?.Fields) return true;
    for (let i = 0; i < raw.Fields.length; i++) {
      const f = raw.Fields[i];
      // A "Begin/End" Literal (e.g. "File Numbers: Begin End") carries the mandatory flag,
      // but the actual value lives on the TextSingle pair that follows it — the Literal
      // itself never has a form control. See parseBeginEndLiteral / toFormlyField('TextSingle').
      const label = f.Label ?? '';
      const lower = label.toLowerCase();
      const isBeginEndLiteral =
        (f.FieldType as string) === 'Literal' && lower.includes('begin') && lower.includes('end');
      if (isBeginEndLiteral) {
        const beginField = raw.Fields[i + 1];
        const endField = raw.Fields[i + 2];
        // Only treat as Begin/End pair if followed by two TextSingle fields; otherwise treat as regular Literal
        const hasProperPair =
          beginField &&
          (beginField.FieldType as string) === 'TextSingle' &&
          endField &&
          (endField.FieldType as string) === 'TextSingle';
        if (hasProperPair) {
          // `continue` still runs the loop's own i++, so add 2 (not 3) to land past endField.
          if (!f.Mandatory) {
            i += 2;
            continue;
          }
          if (this.collectFieldValues(beginField).length === 0 || this.collectFieldValues(endField).length === 0) {
            return false;
          }
          i += 2;
          continue;
        }
        // Not a proper Begin/End pair — treat as regular Literal (skip it)
        continue;
      }
      if (!f.Mandatory) continue;
      if ((f.FieldType as string) === 'Literal') continue;
      if (this.collectFieldValues(f).length === 0) return false;
    }
    for (const [groupKey] of this.orGroupMembers) {
      if (this.isOrGroupEmpty(groupKey)) return false;
    }
    return true;
  }

  /** True when no unit in the given OR-group (see orGroupMembers) is fully filled — a unit is
   *  either a single field or a paired From/To-style range, and either counts on its own. */
  private isOrGroupEmpty(groupKey: string): boolean {
    const group = this.orGroupMembers.get(groupKey);
    if (!group) return false;
    return !group.units.some((unit) => this.isUnitFilled(unit));
  }

  private isUnitFilled(unit: OrGroupUnit): boolean {
    return unit.every((m) => !this.isFieldValueEmpty(this.fkey(m.fieldId), m.fieldType));
  }

  /** Star visibility for one OR-group member: stays on a field's own unit (even once that unit
   *  is fully filled) and only drops once some *other* unit in the group is satisfied — so
   *  filling From/To keeps the star on From/To and clears it from Is-Like, and vice versa. */
  private shouldShowOrGroupStar(groupKey: string, fieldId: string): boolean {
    const group = this.orGroupMembers.get(groupKey);
    if (!group) return false;
    const ownUnit = group.units.find((unit) => unit.some((m) => m.fieldId === fieldId));
    const otherUnitSatisfied = group.units.some((unit) => unit !== ownUnit && this.isUnitFilled(unit));
    return !otherUnitSatisfied;
  }

  /** A mandatory plain-Literal section header (not a Begin/End title, which is always forced
   *  non-mandatory — see the Begin/End preprocessing above) means "at least one of the units
   *  below is required," not "every field is required." Collects the run of input fields
   *  following such a header, stopping at the first lookup/select/checkbox field or the next
   *  section header, and pairs consecutive same-type fields (e.g. From/To) into one unit that
   *  must be filled together — mirrors the date-range pairing used for row layout. */
  private detectOrGroups(fields: SubReportField[]): { headerId: string; units: OrGroupUnit[] }[] {
    const groups: { headerId: string; units: OrGroupUnit[] }[] = [];
    for (let i = 0; i < fields.length; i++) {
      const header = fields[i];
      if (header.fieldType !== 'Literal' || !header.mandatory) continue;
      const units: OrGroupUnit[] = [];
      let j = i + 1;
      while (j < fields.length) {
        const f = fields[j];
        if (f.fieldType === 'Literal') {
          if (f.mandatory) break;
          j++;
          continue;
        }
        if (!this.OR_GROUP_MEMBER_TYPES.has(f.fieldType)) break;
        const lastUnit = units[units.length - 1];
        const pairsWithPrev =
          lastUnit?.length === 1 &&
          this.OR_GROUP_PAIRABLE_TYPES.has(f.fieldType) &&
          lastUnit[0].fieldType === f.fieldType;
        if (pairsWithPrev) {
          lastUnit.push({ fieldId: f.fieldId, fieldType: f.fieldType });
        } else {
          units.push([{ fieldId: f.fieldId, fieldType: f.fieldType }]);
        }
        j++;
      }
      if (units.length > 0) {
        groups.push({ headerId: header.fieldId, units });
      }
    }
    return groups;
  }

  /** Returns expressions that red-border a field's wrapper once compile was attempted and its
   *  whole OR-group (see detectOrGroups) is still empty. */
  private orGroupErrorClassExpressions(groupKey: string, baseClass: string): FormlyFieldConfig['expressions'] {
    const holder = { colClass: baseClass };
    const expressions: FormlyFieldConfig['expressions'] & { _colHolder?: { colClass: string } } = {
      className: () =>
        `${holder.colClass}${this.compileAttempted() && this.isOrGroupEmpty(groupKey) ? ' is-invalid' : ''}`,
    };
    expressions._colHolder = holder;
    return expressions;
  }

  /** Per-field 'Required' message for an OR-group member — visible under the same condition as
   *  its star (see orGroupLabelTemplate): no unit in the group is fully filled yet. */
  private orGroupErrorTemplate(groupKey: string): ExtendedFormlyFieldConfig {
    return {
      template: '<div class="invalid-feedback d-block">Required</div>',
      hide: true,
      expressions: {
        hide: () => !this.compileAttempted() || !this.isOrGroupEmpty(groupKey),
      },
    } as ExtendedFormlyFieldConfig;
  }

  /** Label for an OR-group member with a live star — stays on a field's own unit (From/To, or
   *  Is-Like) even once that unit is filled, and only clears once some *other* unit in the
   *  group is satisfied (see shouldShowOrGroupStar). Unlike labelTemplate's star, this reacts
   *  on every value change, not just after compile is attempted. */
  private orGroupLabelTemplate(label: string, groupKey: string, fieldId: string): ExtendedFormlyFieldConfig {
    const render = () =>
      `<label class="form-label mb-1">${label}${
        this.shouldShowOrGroupStar(groupKey, fieldId) ? ' <span class="text-danger">*</span>' : ''
      }</label>`;
    return {
      template: render(),
      expressions: { template: () => render() },
    } as ExtendedFormlyFieldConfig;
  }

  /** Returns false if any SelectMultipleFromLookup field has duplicate selected entries. */
  private validateNoDuplicateEntries(): boolean {
    const raw = this.rawStdReport;
    if (!raw?.Fields) return true;
    for (const f of raw.Fields) {
      if ((f.FieldType as string) !== 'SelectMultipleFromLookup') continue;
      if (this.hasDuplicateEntries(this.fkey(String(f.FieldID)))) return false;
    }
    return true;
  }

  /** Returns false if any date field has a syntax, range, or cross-field error. */
  private validateDateFields(): boolean {
    const group = this.criteriaForm;
    for (const key of Object.keys(group.controls)) {
      const ctrl = group.get(key);
      if (!ctrl) continue;
      if (
        ctrl.errors?.dateSyntax ||
        ctrl.errors?.yearTooHigh ||
        ctrl.errors?.dateBeforeEvent ||
        ctrl.errors?.dateAfterEvent
      ) {
        return false;
      }
    }
    return true;
  }

  /** Rebuilds the StdReport payload for the compile endpoint from the raw definition
   *  and the user-entered form values. Mirrors legacy Report_M.FieldsGet. */
  private buildCompilePayload(outputVal: string): StandardReportCompilePayload | null {
    const raw = this.rawStdReport;
    if (!raw) return null;

    const fields: BaseField[] = (raw.Fields ?? []).map((field) => {
      let values = this.collectFieldValues(field);

      const originalValues = (field.Values ?? [])
        .map((value) => ({
          OID: value.OID ?? 0,
          Name: value.Name ?? '',
          Code: value.Code ?? '',
        }))
        .filter((value) => this.hasDictTermValue(value));

      if (values.length === 0 && originalValues.length > 0) {
        values = originalValues;
      }

      // A SelectSingleFromList can display its first option without writing it
      // to the form control. Preserve that displayed value in the payload.
      if (values.length === 0 && field.SelectItems?.length) {
        const firstItem = field.SelectItems[0];
        const firstValue = firstItem.InternalValue ?? firstItem.ExternalValue ?? '';

        if (firstValue) {
          values = [{ OID: 0, Name: firstValue, Code: '' }];
        }
      }

      const isPatientField = this.isPatientOrEncounterField(field);
      if (isPatientField) {
        values = values.map((value) => ({
          OID: 0,
          Name: value.Name ?? '',
          Code: value.Code ?? '',
        }));
      }

      const chosenPatients = isPatientField ? this.collectChosenPatients(field) : field.ChosenPatients ?? [];

      // Legacy FieldsGet always emits a single DictTerm for single-value field types, even when empty.
      if (values.length === 0 && !isPatientField && this.isSingleValueField(field)) {
        values = [{ OID: 0, Name: '', Code: '' }];
      }

      return { ...field, Values: values, ChosenPatients: chosenPatients };
    });

    const stdReport: StdReport = { ...raw, Fields: fields, OutputDevice: 'Standard Window' };

    return {
      stdReport,
      reportName: raw.Name ?? '',
      userReportName: raw.Name ?? '',
      output: outputVal,
    };
  }
  private isPatientOrEncounterField(field: BaseField): boolean {
    const fieldType = field.FieldType as unknown;

    return fieldType === 'Encounter' || fieldType === 'Patient';
  }
  /** Returns true if the field is a single-value type (DateField, MonthField, TimeField, TextSingle, CheckBox, SelectSingleFromList, SelectSingleFromLookup). */
  private isSingleValueField(field: BaseField): boolean {
    const singleValueTypes = new Set([
      'DateField',
      'MonthField',
      'TimeField',
      'TextSingle',
      'CheckBox',
      'SelectSingleFromList',
      'SelectSingleFromLookup',
    ]);
    return singleValueTypes.has(field.FieldType as unknown as string);
  }
  /** Extracts the DictTerm[] value list for a single field from its form control.
   *  formly registers each field's control under fkey(fieldId); the multi-select
   *  dictionary registers a FormArray under the same key (see toFormlyField). */
  private collectFieldValues(field: BaseField): DictTerm[] {
    const key = this.fkey(String(field.FieldID));
    const ctrl = this.criteriaForm.get(key);

    if (!ctrl) return [];

    const value = ctrl.value;

    // Legacy FieldsGet always emits a single DictTerm for single-value field types, even when empty.
    if ((field.FieldType as string) === 'CheckBox') {
      return [{ OID: 0, Name: value === true || value === 'Y' ? 'Y' : 'N', Code: '' }];
    }

    if (value == null || value === '') {
      return [];
    }

    if (Array.isArray(value)) {
      return value
        .map((item: unknown) => this.unwrapMultiDictRow(item))
        .filter((candidate): candidate is DictTerm => candidate !== null && this.hasDictTermValue(candidate));
    }

    // ng-select's SelectSingleFromList control stores the whole option ({ label, value }),
    // not a DictTerm — map its selected `value` into the Name slot before validating.
    if (
      (field.FieldType as string) === 'SelectSingleFromList' &&
      typeof value === 'object' &&
      value !== null &&
      'value' in value
    ) {
      const opt = value as { value?: unknown; label?: unknown };
      const optValue = opt.value != null ? String(opt.value).trim() : '';
      return optValue ? [{ OID: 0, Name: optValue, Code: '' }] : [];
    }

    // CheckBox control stores a boolean — the M engine expects the legacy "Y" sentinel,
    // matching the defaultValue === 'Y' convention used when building the field.
    if ((field.FieldType as string) === 'CheckBox') {
      return value === true ? [{ OID: 0, Name: 'Y', Code: '' }] : [];
    }

    const singleTerm = this.toDictTerm(value);

    return this.hasDictTermValue(singleTerm) ? [singleTerm] : [];
  }
  /** For Encounter/Patient fields, pulls the Report_ChosenPatient stashed on the control
   *  value by FormlyEncounterLookupComponent. Returns an empty array if the field was left
   *  blank — matches legacy behavior for an unselected patient field. */
  private collectChosenPatients(field: BaseField): ReportChosenPatient[] {
    const key = this.fkey(String(field.FieldID));
    const ctrl = this.criteriaForm.get(key);
    const v = ctrl?.value as { _chosenPatient?: ReportChosenPatient } | null;
    if (!v || typeof v !== 'object' || !v._chosenPatient) return [];
    return [v._chosenPatient];
  }

  /** Unwraps a cm-dictionarymultr FormArray row ({ Name: DictTerm, NameName: string }) to its
   *  DictTerm, or returns null for the empty trailing row / unselected entries. */
  private unwrapMultiDictRow(item: unknown): DictTerm | null {
    if (!item || typeof item !== 'object') return null;
    const row = item as { Name?: unknown };
    const inner = row.Name;
    if (inner == null || inner === '') return null;
    const term = this.toDictTerm(inner);
    return term.OID || term.Name ? term : null;
  }

  private toDictTerm(value: unknown): DictTerm {
    if (value && typeof value === 'object') {
      const rec = value as { OID?: unknown; Name?: unknown; valueName?: unknown; Code?: unknown };
      // OID can arrive as a numeric string from some dictionary lookups — coerce rather
      // than requiring typeof === 'number', or a valid selection silently becomes OID:0
      // and gets dropped server-side (StdReports.vb FieldsGet only keeps rows with OID<>0).
      const oidNum = typeof rec.OID === 'number' ? rec.OID : Number(rec.OID);
      return {
        OID: Number.isFinite(oidNum) ? oidNum : 0,
        Name: (rec.Name as string) ?? (rec.valueName as string) ?? '',
        Code: (rec.Code as string) ?? '',
      };
    }
    const s = String(value);
    return { OID: 0, Name: s, Code: '' };
  }

  /** True when the selected standard report renders through Crystal. M pads ReportType, so trim. */
  private isCrystal(): boolean {
    return (this.reportType() ?? '').trim() === 'Crystal';
  }

  /**
   *  Builds the SchedReportParams row the Crystal schedule endpoint expects, from the raw
   */
  private buildCrystalSchedParams(std: StdReport): SchedReportParams {
    const answers: BaseFormField[] = [];
    (std.Fields ?? []).forEach((field, i) => {
      answers.push({
        FieldID: 1,
        FieldOID: i,
        // The legacy FieldsGet payload always emits a FieldType ordinal, not the string name.
        FieldType: this.fieldTypeOrdinal(field.FieldType),
        Label: field.Label ?? '',
        NewLine: field.NewLine ?? false,
        SQLColumn: field.SQLColumn ?? '',
        SQLTableOrView: field.SQLTableOrView ?? '',
        // The legacy FieldsGet payload always emits a boolean, not null.
        DatesRelative: field.DatesRelative ?? false,
        Monthly: field.Monthly ?? false,
        Values: field.Values ?? [],
        SelectItems: field.SelectItems ?? [],
      });
    });

    // FieldID 4 — one row per CrystalReportName (StdReports.vb:2089-2095). The reader dispatches on Label alone into mReport.CrystalReportNames, and the .rpt is read from
    // FocusStdRpt.CrystalReportName (RunningSchedReport.vb:189-192). The schedule endpoint
    // ignores any FieldID 4 rows when a FocusStdRpt is present, so FRR needs no FieldID 4 row.
    (std.CrystalReportNames ?? []).forEach((rpt, i) => {
      answers.push({
        FieldID: 4,
        FieldOID: i,
        Label: 'CrystalReportName',
        Values: [{ OID: 0, Name: rpt.CrystalReportName ?? '' }],
      });
    });

    // FieldID 7 — legacy forces the device to File at schedule time (StdReports.vb:3392),
    // whatever was picked for a live compile.
    answers.push({
      FieldID: 7,
      FieldOID: answers.length,
      Label: 'OutputDevice',
      Values: [{ OID: 0, Name: 'File' }],
    });

    // FieldID 2 — the FocusStdRpt row, if present. The reader dispatches on Label alone into
    const focus = std.FocusStdRpt;
    if (focus) {
      const row = (Label: string, Values: DictTerm[], extra: Partial<BaseFormField> = {}): void => {
        answers.push({ FieldID: 2, FieldOID: answers.length, Label, SQLTableOrView: 'FocusStdRpt', Values, ...extra });
      };
      const text = (label: string, value: string | undefined): void => {
        if (value) row(label, [{ OID: 0, Name: value }]);
      };
      // Booleans are written only when true, exactly as legacy does (`If Not x = Nothing`); the
      // reader leaves the property False when the row is absent.
      const flag = (label: string, value: boolean | undefined): void => {
        if (value) row(label, [{ OID: 1, Name: '1' }]);
      };
      // Enums travel as the VB ordinal in Values(0).OID — the reader CTypes it back
      // (RunningSchedReport.vb:477/481). Declaration order matches the generated const objects.
      const ordinal = (e: object, v: unknown): number => Object.keys(e).indexOf(String(v));

      text('CrystalReportName', focus.CrystalReportName);
      row('FocusType', [{ OID: ordinal(FocusDefnType, focus.FocusType), Name: String(focus.FocusType ?? '') }]);
      row('ReportType', [{ OID: ordinal(FocusStdRptType, focus.ReportType), Name: String(focus.ReportType ?? '') }]);
      if (focus.Focus?.OID) row('Focus', [{ OID: focus.Focus.OID, Name: focus.Focus.Name ?? '' }]);
      // Array rows only when non-empty: the reader ReDims to Values.Length - 1, so an empty row
      // would ReDim(-1) and abort the whole read (RunningSchedReport.vb:362).
      if (focus.Facilities?.length) row('Facilities', focus.Facilities);
      const dateRow: Partial<BaseFormField> = {
        FieldType: this.fieldTypeOrdinal(BaseFieldTypes.DateField),
        // ponytail: absolute dates, same ceiling as the FieldID 1 rows above — M would roll these
        // per occurrence if DatesRelative were set (mmSchedReport.MAC:241).
        DatesRelative: false,
        Monthly: false,
      };
      if (focus.FocusStartDate) row('FocusStartDate', [{ OID: 0, Name: focus.FocusStartDate }], dateRow);
      if (focus.FocusEndDate) row('FocusEndDate', [{ OID: 0, Name: focus.FocusEndDate }], dateRow);
      text('EncounterTypes', focus.EncounterTypes);
      flag('CompletedOnly', focus.CompletedOnly);
      flag('IncludeDeacTerms', focus.IncludeDeacTerms);
      flag('IncludeBlankFields', focus.IncludeBlankFields);
      flag('PrintPatientName', focus.PrintPatientName);
      flag('PrintMRN', focus.PrintMRN);
      text('PrimarySummaryBy', focus.PrimarySummaryBy);
      text('PrimaryLocToStore', focus.PrimaryLocToStore);
      text('SecondarySummaryBy', focus.SecondarySummaryBy);
      text('SecondaryLocToStore', focus.SecondaryLocToStore);
      if (focus.UserOID) row('UserOID', [{ OID: focus.UserOID, Name: 'UserOID' }]);
    }
    return {
      // M overwrites the recurrence's report name with this one (mmRecurrencePattern.MAC:105).
      ReportName: std.Name ?? '',
      Code: std.Code ?? '',
      OID: std.OID ?? 0,
      ProductAccess: std.ProductAccess?.toString() ?? '',
      ReportType: 'Crystal',
      ReportSQLType: std.ReportSQLType ?? '',
      SubOID: std.SubOID ?? 0,
      SessionID: this.authService.getSessionId(),
      UserOID: this.authService.getUser()?.OID ?? 0,
      PatientOID: 0,
      EncounterOID: 0,
      EpisodeOID: 0,
      // Not 'GRPT' — that switch picks the user-report render path (RunningSchedReport.vb:149).
      // 'SR' is what the interactive standard Crystal compile already sends.
      FuncCode: 'SR' as MidasFunctions,
      Answers: answers,
    };
  }

  /** BaseFieldTypes name -> its VB enum ordinal (Categorical = 0, declaration order). */
  private fieldTypeOrdinal(type: BaseFieldTypes | undefined): number {
    // indexOf's -1 for an unknown type is deliberate: it must not silently become Categorical.
    return Object.keys(BaseFieldTypes).indexOf(String(type));
  }

  onSchedule(): void {
    // FOCUS SUMMARY (FRR) answers the bespoke focus panel, not StdReport.Fields, so it needs its
    // own validation and its own params shape (FieldID 2 rows).
    if (this.focusSet) {
      this.scheduleFocusReport();
      return;
    }
    this.compileAttempted.set(true);
    this.autoFillBlankEncounterTypesFields();
    this.criteriaForm.markAllAsTouched();
    this.cdr.detectChanges();
    if (!this.selectedReport() || !this.definitionLoaded()) {
      this.toastService.ErrorToast('Please fill all required fields');
      return;
    }

    const outputVal = this.criteriaForm.get('output')?.value as string | null;
    if (!outputVal) {
      this.toastService.ErrorToast('Please fill all required fields');
      return;
    }

    if (!this.validateMandatoryFields() || !this.validateDateFields()) {
      this.toastService.ErrorToast('Please fill all required fields');
      return;
    }

    if (!this.validateNoDuplicateEntries()) {
      return;
    }

    if (!this.validateEncounterTypesFields()) {
      this.toastService.ErrorToast('Please fix all invalid fields');
      return;
    }

    const payload = this.buildCompilePayload(outputVal);
    if (!payload) return;

    this.openScheduleSidebarFor(payload.stdReport);
  }

  /**
   * Schedule path for FOCUS SUMMARY (FRR) — the panel validation of compileFocusReport, but the
   * report definition carries the FocusStdRpt (and legacy's Name = the .rpt, StdReports.vb:2332)
   * so buildCrystalSchedParams emits the FieldID 2 rows the service reads back.
   */
  private scheduleFocusReport(): void {
    const focusInput = this.focusInput;
    const set = this.focusSet;
    const raw = this.rawStdReport;
    if (!focusInput || !set || !raw) return;
    this.compileAttempted.set(true);
    this.criteriaForm.markAllAsTouched();
    this.cdr.detectChanges();
    if (this.focusOptionsService.firstMissingMandatory(this.criteriaForm, set)) {
      this.toastService.ErrorToast('Please fill all required fields');
      return;
    }
    if (!this.validateEncounterTypesFields()) {
      this.toastService.ErrorToast('Please fix all invalid fields');
      return;
    }
    const focusStdRpt = this.focusOptionsService.buildPayload(this.criteriaForm, set, focusInput);
    if (!focusStdRpt.CrystalReportName) {
      this.toastService.ErrorToast('This focus report type is not supported yet');
      return;
    }
    if (!focusStdRpt.Focus?.OID) {
      this.toastService.ErrorToast('Please fill all required fields');
      return;
    }
    if (focusStdRpt.UserFields?.some((uf) => uf.Values?.length)) {
      this.toastService.ErrorToast('Remove the user field criteria to schedule this report, or compile it now.');
      return;
    }
    this.openScheduleSidebarFor({
      ...raw,
      Name: focusStdRpt.CrystalReportName,
      OutputDevice: 'File',
      FocusStdRpt: focusStdRpt,
    });
  }

  private openScheduleSidebarFor(std: StdReport): void {
    this.scheduleReportDefinition.set(std);
    this.crystalSchedParams.set(this.isCrystal() ? this.buildCrystalSchedParams(std) : null);
    this.showScheduleSidebar.set(true);
    document.body.classList.add('timeline-sidebar-open');
    this.sidebarService.setScheduleSidebarStatus(true);
    this.schedule.emit();
    this.emitStateChanged();
    this.cdr.markForCheck();
  }

  closeScheduleSidebar(): void {
    this.showScheduleSidebar.set(false);
    this.scheduleReportDefinition.set(null);
    this.crystalSchedParams.set(null);
    this.scheduleRestoredState = null;
    this.savedComponentState = null;
    document.body.classList.remove('timeline-sidebar-open');
    this.sidebarService.setScheduleSidebarStatus(false);
    this.emitStateChanged();
  }

  private emitStateChanged(): void {
    this.stateChanged.emit(this.getStateForStorage());
  }

  getStateForStorage(): StandardReportTabState {
    const raw = this.criteriaForm.getRawValue() as Record<string, unknown>;
    const fieldValues: Record<string, unknown> = {};
    for (const key of Object.keys(raw)) {
      if (key === 'output') continue;
      const val = raw[key];
      if (Array.isArray(val)) {
        // Strip empty trailing rows that the multiselect control always appends
        fieldValues[key] = val.filter(
          (row: unknown) => row && typeof row === 'object' && !!(row as { Name?: unknown }).Name
        );
      } else {
        fieldValues[key] = val;
      }
    }
    return {
      standardReportList: this.standardReportList(),
      selectedReport: this.selectedReport(),
      reportType: this.reportType(),
      subReportList: this.subReportList(),
      selectedSubReport: this.selectedSubReport(),
      criteriaModel: { ...this.criteriaModel },
      criteriaFormValues: fieldValues,
      outputValue: this.criteriaForm.get('output')?.value ?? null,
      definitionLoaded: this.definitionLoaded(),
      selectionCriteriaFields: this.selectionCriteriaFields(),
      rawStdReport: this.rawStdReport,
      scheduleSidebarOpen: this.showScheduleSidebar(),
      scheduleReportDefinition: this.scheduleReportDefinition(),
      scheduleComponentState: this.scheduleReportRef()?.getStateForStorage() ?? this.savedComponentState,
      orGroupMembers: Array.from(this.orGroupMembers.entries()),
    };
  }

  restoreState(state: StandardReportTabState | null | undefined): void {
    if (!state) return;

    this.standardReportList.set(state.standardReportList);
    this.isLoading.set(false);
    this.selectedReport.set(state.selectedReport);
    this.reportType.set(state.reportType);
    this.subReportList.set(state.subReportList);
    this.selectedSubReport.set(state.selectedSubReport);
    this.criteriaModel = { ...state.criteriaModel };
    this.selectionCriteriaFields.set(state.selectionCriteriaFields);
    this.rawStdReport = state.rawStdReport ?? null;
    this.orGroupMembers = new Map(state.orGroupMembers ?? []);
    this.definitionLoaded.set(state.definitionLoaded);
    this.formKey.update((k) => k + 1);

    this.criteriaForm = this.fb.group({ output: [state.outputValue ?? null] });
    const clonedFields = this.cloneFieldsWithoutHooks(state.selectionCriteriaFields);
    this.selectionCriteriaFields.set(clonedFields);
    this.attachMultiselectRestoreHooks(clonedFields, state.criteriaFormValues ?? {});

    if (state.scheduleSidebarOpen) {
      this.scheduleReportDefinition.set(state.scheduleReportDefinition);
      // Rebuilt rather than persisted — it is derived purely from the stored definition.
      const def = state.scheduleReportDefinition;
      this.crystalSchedParams.set(def && this.isCrystal() ? this.buildCrystalSchedParams(def) : null);
      this.scheduleRestoredState = state.scheduleComponentState ?? null;
      this.showScheduleSidebar.set(true);
      document.body.classList.add('timeline-sidebar-open');
      this.sidebarService.setScheduleSidebarStatus(true);
    }

    this.cdr.markForCheck();
  }

  /** Prefix fieldId so it's always a valid CSS selector (cm-dictionarymultr uses querySelector) */
  fkey(fieldId: string): string {
    return 'f_' + fieldId;
  }

  private cloneFieldsWithoutHooks(fields: ExtendedFormlyFieldConfig[]): ExtendedFormlyFieldConfig[] {
    return fields.map((field) => {
      const clone: ExtendedFormlyFieldConfig = { ...field };
      delete clone.hooks;
      if (clone.fieldGroup?.length) {
        clone.fieldGroup = this.cloneFieldsWithoutHooks(clone.fieldGroup as ExtendedFormlyFieldConfig[]);
      }
      return clone;
    });
  }

  private attachMultiselectRestoreHooks(
    fields: ExtendedFormlyFieldConfig[],
    savedValues: Record<string, unknown>
  ): void {
    const visit = (field: ExtendedFormlyFieldConfig) => {
      if (field.fieldGroup?.length) {
        field.fieldGroup.forEach((f) => visit(f as ExtendedFormlyFieldConfig));
        return;
      }
      if (field.type !== 'cm-formly-dictionarymultr') return;
      const key = field.key as string | undefined;
      if (!key) return;
      const rows = savedValues[key];
      if (!Array.isArray(rows) || rows.length === 0) return;

      field.hooks = {
        ...field.hooks,
        afterViewInit: (f: FormlyFieldConfig) => {
          const fa = f?.form?.get(key) as UntypedFormArray | null;
          if (!fa) return;
          // dictionarymultr always leaves one empty trailing row — clear it first
          while (fa.length > 0) fa.removeAt(0);
          for (const row of rows) {
            const group = new UntypedFormGroup({
              Name: new UntypedFormControl((row as { Name?: unknown })?.Name ?? ''),
              NameName: new UntypedFormControl((row as { NameName?: unknown })?.NameName ?? ''),
            });
            fa.push(group);
          }
          // add the mandatory trailing empty row
          fa.push(new UntypedFormGroup({ Name: new UntypedFormControl(''), NameName: new UntypedFormControl('') }));
          fa.updateValueAndValidity();
        },
      };
    };
    fields.forEach((f) => visit(f));
  }

  private buildFormlyFields(rows: SubReportField[][]): ExtendedFormlyFieldConfig[] {
    return rows.map((row, i) => {
      const fieldConfigs = row.map((field) => this.toFormlyField(field));

      // Wire cross-field validators for adjacent date pairs (From / To).
      const datePairTypes = new Set(['DateField', 'MonthField']);
      const dateFieldIndices = row.map((f, idx) => ({ f, idx })).filter(({ f }) => datePairTypes.has(f.fieldType));
      if (dateFieldIndices.length === 2) {
        const fromIdx = dateFieldIndices[0].idx;
        const toIdx = dateFieldIndices[1].idx;
        const fromKey = this.fkey(row[fromIdx].fieldId);
        const toKey = this.fkey(row[toIdx].fieldId);
        this.applyDatePairValidators(fieldConfigs[fromIdx], fieldConfigs[toIdx], fromKey, toKey);
      }

      // Fields with fixed-width classes (col-12, col-auto) are excluded from redistribution.
      // All other fields share the row equally so together they fill the full row width.
      // Exception: when all fields on a row are col-12 (e.g. multiple literals) they split evenly.
      const distributable = fieldConfigs.filter(
        (f) => f.className && f.className !== 'col-12' && f.className !== 'col-auto'
      );
      if (distributable.length > 0) {
        const colClass = this.computeColClass(distributable.length);
        distributable.forEach((f) => {
          f.className = colClass;
          const holder = (f.expressions as { _colHolder?: { colClass: string } })?._colHolder;
          if (holder) holder.colClass = colClass;
        });
      } else if (fieldConfigs.length > 1 && fieldConfigs.every((f) => f.className === 'col-12')) {
        const colClass = this.computeColClass(fieldConfigs.length);
        fieldConfigs.forEach((f) => {
          f.className = colClass;
          const holder = (f.expressions as { _colHolder?: { colClass: string } })?._colHolder;
          if (holder) holder.colClass = colClass;
        });
      }

      const isLiteralRow = row.every((f) => f.fieldType === 'Literal');
      const nextRow = i + 1 < rows.length ? rows[i + 1] : null;
      const prevRow = i > 0 ? rows[i - 1] : null;
      const isSectionHeader = isLiteralRow && !!nextRow && nextRow.some((f) => f.fieldType !== 'Literal');
      const isBeginEndTitle = row.length === 1 && row[0].isBeginEndTitle;
      const prevRowHasControls = !!prevRow && prevRow.some((f) => f.fieldType !== 'Literal');
      const prevRowHasNonCheckboxControls =
        !!prevRow && prevRow.some((f) => f.fieldType !== 'Literal' && f.fieldType !== 'CheckBox');
      const literalAfterControls = isLiteralRow && !isBeginEndTitle && !isSectionHeader && prevRowHasControls;
      const sectionHeaderAfterControls = isSectionHeader && prevRowHasNonCheckboxControls;
      const rowHasSpacerAbove = row[0]?.spacerAbove === true;
      const isCheckboxRow = row.some((f) => f.fieldType === 'CheckBox');
      const prevRowIsCheckbox = !!prevRow && prevRow.some((f) => f.fieldType === 'CheckBox');
      const firstCheckboxInRun = isCheckboxRow && !prevRowIsCheckbox;
      const firstAfterCheckboxRun = !isCheckboxRow && !isLiteralRow && prevRowIsCheckbox;
      const prevRowIsSectionHeader =
        !!prevRow && prevRow.every((f) => f.fieldType === 'Literal') && !prevRow[0]?.isBeginEndTitle;
      const RANGE_TYPES = new Set(['DateField', 'MonthField', 'TimeField', 'TextSingle']);
      const nextRowIsRange = !!nextRow && nextRow.some((f) => RANGE_TYPES.has(f.fieldType));
      const spacing = isBeginEndTitle
        ? 'mt-2'
        : literalAfterControls || (rowHasSpacerAbove && !isSectionHeader)
        ? 'mb-2'
        : sectionHeaderAfterControls
        ? nextRowIsRange
          ? 'mt-1 mb-0'
          : 'mt-2 mb-0'
        : firstCheckboxInRun
        ? prevRowIsSectionHeader
          ? 'mb-1'
          : 'mt-2 mb-2'
        : firstAfterCheckboxRun
        ? 'mb-2'
        : isSectionHeader
        ? 'mb-0'
        : 'mb-2';
      const gutter = prevRowIsSectionHeader ? 'gy-1 gx-3' : 'g-3';
      const alignment = distributable.length > 1 ? 'align-items-start' : 'align-items-end';

      return {
        fieldGroupClassName: `row ${gutter} ${spacing} ${alignment}`.trim(),
        fieldGroup: fieldConfigs,
      };
    });
  }

  /** Parses a date value that may be a Date object, MM/DD/YYYY, or MM/YYYY string. */
  private parseDateValue(val: unknown): Date | null {
    if (!val) return null;
    if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
    const s = String(val);
    const mmYyyy = s.match(/^(\d{1,2})\/(\d{4})$/);
    if (mmYyyy) {
      const parsed = new Date(+mmYyyy[2], +mmYyyy[1] - 1, 1);
      return isNaN(parsed.getTime()) ? null : parsed;
    }
    const dateObj = new Date(s);
    return isNaN(dateObj.getTime()) ? null : dateObj;
  }

  /** Adds From>To / To<From cross-validators to a date pair (fieldGroup index 1 is the input). */
  private applyDatePairValidators(
    fromConfig: ExtendedFormlyFieldConfig,
    toConfig: ExtendedFormlyFieldConfig,
    fromKey: string,
    toKey: string
  ): void {
    const fromInput = fromConfig.fieldGroup?.[1];
    const toInput = toConfig.fieldGroup?.[1];
    if (!fromInput || !toInput) return;

    const origFromHooks = fromInput.hooks ?? {};
    fromInput.hooks = {
      ...origFromHooks,
      onInit: (f) => {
        origFromHooks.onInit?.(f);
        const toCtrl = () => this.criteriaForm.get(toKey);
        f.formControl.addValidators([
          (ctrl) => {
            const fromDate = this.parseDateValue(ctrl.value);
            const toDate = this.parseDateValue(toCtrl()?.value);
            if (!fromDate || !toDate) return null;
            return fromDate > toDate ? { dateAfterEvent: 'to date', fieldDisplayName: undefined } : null;
          },
        ]);
        f.formControl.updateValueAndValidity({ emitEvent: false });
        f.formControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
          this.criteriaForm.get(toKey)?.updateValueAndValidity({ emitEvent: false });
        });
      },
    };

    const origToHooks = toInput.hooks ?? {};
    toInput.hooks = {
      ...origToHooks,
      onInit: (f) => {
        origToHooks.onInit?.(f);
        const fromCtrl = () => this.criteriaForm.get(fromKey);
        f.formControl.addValidators([
          (ctrl) => {
            const toDate = this.parseDateValue(ctrl.value);
            const fromDate = this.parseDateValue(fromCtrl()?.value);
            if (!toDate || !fromDate) return null;
            return toDate < fromDate ? { dateBeforeEvent: 'from date', fieldDisplayName: undefined } : null;
          },
        ]);
        f.formControl.updateValueAndValidity({ emitEvent: false });
        f.formControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
          this.criteriaForm.get(fromKey)?.updateValueAndValidity({ emitEvent: false });
        });
      },
    };
  }

  private computeColClass(count: number): string {
    const colMap: Record<number, string> = { 1: 'col-6', 2: 'col-3', 3: 'col-2', 4: 'col-2' };
    return colMap[count] ?? 'col-2';
  }

  /** Returns expressions that append an error CSS class to the outer fieldGroup wrapper
   *  when compile was attempted and the field is empty. The baseClass is the redistributed
   *  col class; expressions.className runs after buildFormlyFields sets it. */
  private errorClassExpressions(
    key: string,
    fieldType: string,
    baseClass: string,
    mandatory = true
  ): FormlyFieldConfig['expressions'] {
    const errorClass =
      fieldType === 'DateField' || fieldType === 'MonthField' || fieldType === 'TimeField'
        ? 'date-error'
        : fieldType === 'SelectSingleFromLookup' || fieldType === 'SelectMultipleFromLookup'
        ? 'dict-error'
        : 'is-invalid';
    // holder.colClass is updated by buildFormlyFields after redistribution
    const holder = { colClass: baseClass };
    const expressions: FormlyFieldConfig['expressions'] & { _colHolder?: { colClass: string } } = {
      className: () =>
        `${holder.colClass}${
          (mandatory && this.compileAttempted() && this.isFieldValueEmpty(key, fieldType)) ||
          this.hasDuplicateEntries(key)
            ? ` ${errorClass}`
            : ''
        }`,
    };
    expressions._colHolder = holder;
    return expressions;
  }

  private labelTemplate(label: string, mandatory: boolean, displayStar?: boolean): ExtendedFormlyFieldConfig {
    const star = mandatory || displayStar ? ' <span class="text-danger">*</span>' : '';
    return { template: `<label class="form-label mb-1">${label}${star}</label>` } as ExtendedFormlyFieldConfig;
  }

  private inputField(config: ExtendedFormlyFieldConfig): FormlyFieldConfig {
    return config as FormlyFieldConfig;
  }

  private isFieldValueEmpty(key: string, fieldType: string): boolean {
    const ctrl = this.criteriaForm.get(key);
    const value = ctrl?.value;
    if (value == null || value === '') return true;
    if (fieldType === 'SelectMultipleFromLookup') {
      if (Array.isArray(value)) {
        const filled = value.filter((row: unknown) => this.unwrapMultiDictRow(row) !== null);
        return filled.length === 0;
      }
      return true;
    }
    if (fieldType === 'SelectSingleFromLookup' || fieldType === 'Encounter') {
      if (typeof value === 'object' && value !== null) {
        const term = value as { OID?: unknown; Name?: string; Code?: string };
        return !Number(term.OID ?? 0) && !term.Name?.trim() && !term.Code?.trim();
      }
      return !value;
    }
    if (fieldType === 'SelectSingleFromList') {
      if (typeof value === 'object' && value !== null && 'value' in value) {
        const opt = value as { value?: unknown };
        return opt.value == null || String(opt.value).trim() === '';
      }
      return !value;
    }
    if (fieldType === 'TextMultiple') {
      // cm-multitext (see formly-multitext.component.ts) stores rows as { value: string }
      // objects, not plain strings — check both shapes.
      if (Array.isArray(value)) {
        return (
          value.filter((v: unknown) => {
            if (typeof v === 'string') return v.trim().length > 0;
            if (v && typeof v === 'object') return !!String((v as { value?: unknown }).value ?? '').trim();
            return false;
          }).length === 0
        );
      }
      return true;
    }
    return false;
  }

  private requiredErrorTemplate(key: string, fieldType: string): ExtendedFormlyFieldConfig {
    return {
      template: '<div class="invalid-feedback d-block">Required</div>',
      hide: true,
      expressions: {
        hide: () => !this.compileAttempted() || !this.isFieldValueEmpty(key, fieldType),
      },
    } as ExtendedFormlyFieldConfig;
  }

  /** Inline error under the Focus ID field listing every invalid id still in the grid, one
   *  legacy "Focus ID - <id> does not exist in <Focus> focus." line per id. */
  private focusIdInvalidErrorTemplate(): ExtendedFormlyFieldConfig {
    return {
      template: '',
      hide: true,
      expressions: {
        hide: () => this.currentInvalidFocusIds().length === 0,
        template: () => {
          const focusName = this.focusInput?.focus?.Name;
          const focusType = this.focusInput?.focusType ?? FocusDefnType.Encounter;
          const lines = this.currentInvalidFocusIds().map((id) =>
            escapeHtml(this.focusOptionsService.focusIdNotFoundMessage(id, focusName, focusType))
          );
          return `<div class="invalid-feedback d-block">${lines.join('<br>')}</div>`;
        },
      },
    } as ExtendedFormlyFieldConfig;
  }

  /** Invalid Focus IDs that are still typed in the grid (a deleted or retyped row drops out). */
  private currentInvalidFocusIds(): string[] {
    const invalid = this.invalidFocusIds();
    if (!invalid.length) return [];
    const present = new Set(this.focusOptionsService.readFocusIds(this.criteriaForm));
    return invalid.filter((id) => present.has(id));
  }

  /** Flags only the grid rows holding an invalid Focus ID (focusIdNotFound error on the row's
   *  value control), so cm-multitext's own per-row 'form-icon-field-invalid' border marks those
   *  rows and not the blank/valid ones. The error is dropped automatically when a row is edited
   *  (the control re-validates); this re-syncs it after every validation and row update. */
  private applyInvalidFocusIdRowErrors(): void {
    const rows = this.criteriaForm.get(this.fkey(FOCUS_FIELD_ID.focusIds));
    if (!(rows instanceof UntypedFormArray)) return;
    const invalid = new Set(this.currentInvalidFocusIds());
    rows.controls.forEach((row) => {
      const valueCtrl = row.get('value');
      if (!valueCtrl) return;
      const text = valueCtrl.value as string;
      const id = text ? this.focusOptionsService.extractFocusId(text) : '';
      const { focusIdNotFound, ...otherErrors } = valueCtrl.errors ?? {};
      const errors = id && invalid.has(id) ? { ...otherErrors, focusIdNotFound: true } : otherErrors;
      if (!!focusIdNotFound !== !!errors.focusIdNotFound) {
        valueCtrl.setErrors(Object.keys(errors).length ? errors : null);
      }
    });
  }

  /** Marks ids invalid (`invalid`) and/or valid again (`valid`) and refreshes the inline error. */
  private updateInvalidFocusIds(invalid: string[], valid: string[] = []): void {
    this.invalidFocusIds.update((current) => {
      const next = current.filter((id) => !valid.includes(id));
      invalid.forEach((id) => {
        if (!next.includes(id)) next.push(id);
      });
      return next;
    });
    this.applyInvalidFocusIdRowErrors();
    this.cdr.markForCheck();
  }

  /** Returns expressions that append 'is-invalid' to the outer fieldGroup wrapper once the
   *  Encounter Types field has been touched and fails the report's allowed-codes list (or is empty). */
  private encounterTypesErrorClassExpressions(key: string, baseClass: string): FormlyFieldConfig['expressions'] {
    const holder = { colClass: baseClass };
    const expressions: FormlyFieldConfig['expressions'] & { _colHolder?: { colClass: string } } = {
      className: () => `${holder.colClass}${this.isEncounterTypesInvalid(key) ? ' is-invalid' : ''}`,
    };
    expressions._colHolder = holder;
    return expressions;
  }

  private isEncounterTypesInvalid(key: string): boolean {
    const ctrl = this.criteriaForm.get(key);
    if (!ctrl) return false;
    return (ctrl.dirty || ctrl.touched || this.compileAttempted()) && ctrl.hasError('encounterTypes');
  }

  private encounterTypesErrorTemplate(key: string): ExtendedFormlyFieldConfig {
    return {
      template: '',
      hide: true,
      expressions: {
        hide: () => !this.isEncounterTypesInvalid(key),
        template: () => {
          const message = (this.criteriaForm.get(key)?.errors?.encounterTypes as { message?: string })?.message ?? '';
          return `<div class="invalid-feedback d-block mt-n2">${message}</div>`;
        },
      },
    } as ExtendedFormlyFieldConfig;
  }

  private duplicateErrorTemplate(key: string): ExtendedFormlyFieldConfig {
    return {
      template: '<div class="invalid-feedback d-block">Duplicate entries found</div>',
      hide: true,
      expressions: {
        hide: () => !this.hasDuplicateEntries(key),
      },
    } as ExtendedFormlyFieldConfig;
  }

  /** cm-dictionarymultr swaps in its own FormArray directly on the parent form,
   *  bypassing formly's control-level validator registration — so duplicate
   *  detection has to read the live array value instead of control.hasError(). */
  private hasDuplicateEntries(key: string): boolean {
    const value = this.criteriaForm.get(key)?.value;
    if (!Array.isArray(value)) return false;
    const seen = new Set<number>();
    for (const row of value) {
      const oid = Number((row as { Name?: { OID?: unknown } })?.Name?.OID ?? 0);
      if (!oid) continue;
      if (seen.has(oid)) return true;
      seen.add(oid);
    }
    return false;
  }

  private toFormlyField(field: SubReportField): ExtendedFormlyFieldConfig {
    const key = this.fkey(field.fieldId);
    const label = field.label?.replace(/:\s*$/, '') ?? '';
    switch (field.fieldType) {
      case 'Literal':
        return {
          template: `<span class="fw-semibold">${label}</span>`,
          className: 'col-12',
        };

      case 'DateField': {
        // cm-date is a text control (its value is an MM/DD/YYYY string) — never hand it a Date.
        const rawDate = field.defaultValue ? new Date(field.defaultValue) : null;
        const dateDefault =
          rawDate && !isNaN(rawDate.getTime())
            ? `${String(rawDate.getMonth() + 1).padStart(2, '0')}/${String(rawDate.getDate()).padStart(
                2,
                '0'
              )}/${rawDate.getFullYear()}`
            : null;
        return {
          className: 'col-lg-3 col-md-4',
          expressions: field.orGroupKey
            ? this.orGroupErrorClassExpressions(field.orGroupKey, 'col-lg-3 col-md-4')
            : field.mandatory
            ? this.errorClassExpressions(key, 'DateField', 'col-lg-3 col-md-4')
            : undefined,
          fieldGroup: [
            field.orGroupKey
              ? this.orGroupLabelTemplate(label, field.orGroupKey, field.fieldId)
              : this.labelTemplate(label, field.mandatory, field.displayStar),
            this.inputField({
              key,
              type: 'cm-formly-date',
              defaultValue: dateDefault,
              props: { label, required: false },
              hooks: {
                onInit: (f) => {
                  f.formControl.addValidators([this.customValidators.dateSyntaxValidator(field.label)]);
                  f.formControl.updateValueAndValidity({ emitEvent: false });
                },
              },
              data: {
                fieldID: key,
                fieldType: 'DateField',
                inGrid: false,
                fieldWidth: '100%',
                field: null,
                model: null,
              },
            }),
            ...(field.orGroupKey
              ? [this.orGroupErrorTemplate(field.orGroupKey)]
              : field.mandatory
              ? [this.requiredErrorTemplate(key, 'DateField')]
              : []),
          ],
        };
      }

      case 'MonthField':
        return {
          className: 'col-lg-3 col-md-4',
          expressions: field.orGroupKey
            ? this.orGroupErrorClassExpressions(field.orGroupKey, 'col-lg-3 col-md-4')
            : field.mandatory
            ? this.errorClassExpressions(key, 'MonthField', 'col-lg-3 col-md-4')
            : undefined,
          fieldGroup: [
            field.orGroupKey
              ? this.orGroupLabelTemplate(label, field.orGroupKey, field.fieldId)
              : this.labelTemplate(label, field.mandatory, field.displayStar),
            this.inputField({
              key,
              type: 'cm-formly-date',
              props: { label, required: false, dpConfig: { minMode: 'month', dateInputFormat: 'MM/YYYY' } },
              hooks: {
                onInit: (f) => {
                  f.formControl.addValidators([
                    (ctrl) => {
                      const val = ctrl.value;
                      if (!val) return null;
                      let d: Date;
                      if (val instanceof Date) {
                        d = val;
                      } else {
                        const mmYyyy = String(val).match(/^(\d{1,2})\/(\d{4})$/);
                        d = mmYyyy ? new Date(+mmYyyy[2], +mmYyyy[1] - 1, 1) : new Date(val);
                      }
                      if (isNaN(d.getTime())) return { dateSyntax: true };
                      const year = d.getFullYear();
                      if (year >= 2700) return { yearTooHigh: true };
                      if (year < 1800) return { dateSyntax: true };
                      return null;
                    },
                  ]);
                  f.formControl.updateValueAndValidity({ emitEvent: false });
                },
              },
              data: {
                fieldID: key,
                fieldType: 'DateField',
                inGrid: false,
                fieldWidth: '100%',
                field: null,
                model: null,
              },
            }),
            ...(field.orGroupKey
              ? [this.orGroupErrorTemplate(field.orGroupKey)]
              : field.mandatory
              ? [this.requiredErrorTemplate(key, 'MonthField')]
              : []),
          ],
        };

      case 'TimeField':
        return {
          className: 'col-lg-3 col-md-4',
          expressions: field.mandatory ? this.errorClassExpressions(key, 'TimeField', 'col-lg-3 col-md-4') : undefined,
          fieldGroup: [
            this.labelTemplate(label, field.mandatory, field.displayStar),
            this.inputField({
              key,
              type: 'cm-formly-time',
              props: { label, required: field.mandatory },
              data: {
                fieldID: key,
                fieldType: 'TimeField',
                inGrid: false,
                fieldWidth: 'auto',
                field: null,
                model: null,
              },
            }),
            ...(field.mandatory ? [this.requiredErrorTemplate(key, 'TimeField')] : []),
          ],
        };

      case 'TextSingle': {
        const needsValidation = field.mandatory || field.displayStar;
        const isEncounterTypes = field.validationCode === 'Enc Types';
        return {
          className: 'col-lg-4 col-md-4',
          expressions: isEncounterTypes
            ? this.encounterTypesErrorClassExpressions(key, 'col-lg-4 col-md-4')
            : field.orGroupKey
            ? this.orGroupErrorClassExpressions(field.orGroupKey, 'col-lg-4 col-md-4')
            : needsValidation
            ? this.errorClassExpressions(key, 'TextSingle', 'col-lg-4 col-md-4')
            : undefined,
          fieldGroup: [
            field.orGroupKey
              ? this.orGroupLabelTemplate(label, field.orGroupKey, field.fieldId)
              : this.labelTemplate(label, field.mandatory, field.displayStar),
            this.inputField({
              key,
              type: 'cm-formly-text',
              defaultValue: field.defaultValue ?? null,
              props: { label, required: field.mandatory, type: 'text' },
              hooks: isEncounterTypes
                ? {
                    onInit: (f) => {
                      f.formControl.addValidators([
                        this.customValidators.encounterTypesValidator(field.defaultValue ?? ''),
                      ]);
                      f.formControl.updateValueAndValidity({ emitEvent: false });
                    },
                  }
                : undefined,
              data: {
                fieldID: key,
                fieldType: 'TextSingle',
                inGrid: false,
                fieldWidth: '100%',
                field: null,
                model: null,
                onBlur: isEncounterTypes ? () => this.autoFillEncounterTypesField(key, field.defaultValue) : undefined,
              },
            }),
            ...(isEncounterTypes
              ? [this.encounterTypesErrorTemplate(key)]
              : field.orGroupKey
              ? [this.orGroupErrorTemplate(field.orGroupKey)]
              : needsValidation
              ? [this.requiredErrorTemplate(key, 'TextSingle')]
              : []),
          ],
        };
      }

      case 'CheckBox': {
        return {
          className: 'col-auto',
          fieldGroupClassName: 'd-flex align-items-center pb-2 gap-2',
          fieldGroup: [
            this.inputField({
              key,
              type: 'cm-formly-checkbox',
              defaultValue: field.defaultValue === 'Y',
              props: { label, required: field.mandatory, indeterminate: false },
              data: {
                fieldID: key,
                fieldType: 'CheckBox',
                inGrid: false,
                fieldWidth: 'auto',
                field: null,
                model: null,
              },
            }),
            { template: `<label class="form-check-label">${label}</label>` },
          ],
        };
      }

      case 'Encounter':
        return {
          className: 'col-lg-4 col-md-6',
          expressions: field.mandatory ? this.errorClassExpressions(key, 'Encounter', 'col-lg-4 col-md-6') : undefined,
          fieldGroup: [
            this.labelTemplate(label, field.mandatory, field.displayStar),
            this.inputField({
              key,
              type: 'cm-formly-encounter-lookup',
              props: {
                label,
                required: field.mandatory,
                lookupType: 'Encounter',
                // The worksheetLookupCode is used to determine which worksheet to use for the encounter lookup.
                worksheetLookupCode: this.reportService.getWorksheetLookupCode(this.rawStdReport?.Code) ?? undefined,
              },
              data: {
                fieldID: key,
                fieldType: 'Encounter',
                inGrid: false,
                fieldWidth: 'auto',
                field: null,
                model: null,
              },
            }),
            ...(field.mandatory ? [this.requiredErrorTemplate(key, 'Encounter')] : []),
          ],
        };

      case 'TextMultiple':
        return {
          className: 'col-lg-6 col-md-6',
          expressions: field.orGroupKey
            ? this.orGroupErrorClassExpressions(field.orGroupKey, 'col-lg-6 col-md-6')
            : field.mandatory
            ? this.errorClassExpressions(key, 'TextMultiple', 'col-lg-6 col-md-6')
            : undefined,
          fieldGroup: [
            field.orGroupKey
              ? this.orGroupLabelTemplate(label, field.orGroupKey, field.fieldId)
              : this.labelTemplate(label, field.mandatory, field.displayStar),
            this.inputField({
              key,
              type: 'cm-formly-multitext',
              defaultValue: field.defaultRows ?? [],
              props: { label, required: field.mandatory, hideIcons: true },
              data: {
                fieldID: key,
                fieldType: 'TextMultiple',
                inGrid: false,
                fieldWidth: '100%',
                field: null,
                model: null,
                // Focus ID (Encounter/Patient Entry panel) validates against the Focus dictionary
                // once the field loses focus — mirrors legacy's grdFocusIDEE_BeforeColUpdate
                // (FocusRptOptions.vb:5147-5153), not just a Compile-time check. Deliberately
                // onBlur, not onChange — onChange fires on every keystroke (cm-multitext's
                // (input) handler), which would call the lookup/demographics APIs on every key
                // press. Scoped to this one field id so no other TextMultiple consumer is affected.
                onBlur: field.fieldId === FOCUS_FIELD_ID.focusIds ? () => this.validateFocusIdOnBlur() : undefined,
              },
            }),
            ...(field.orGroupKey
              ? [this.orGroupErrorTemplate(field.orGroupKey)]
              : field.mandatory
              ? [this.requiredErrorTemplate(key, 'TextMultiple')]
              : []),
            ...(field.fieldId === FOCUS_FIELD_ID.focusIds ? [this.focusIdInvalidErrorTemplate()] : []),
          ],
        };

      case 'SelectSingleFromList': {
        const rawField = this.rawStdReport?.Fields?.find((item) => String(item.FieldID) === String(field.fieldId));

        // Focus-report fields are generated, not from StdReport.Fields — fall back to the
        // SubReportField default so they keep their value across a panel rebuild.
        const defaultValue = rawField?.Values?.[0]?.Name?.trim() || field.defaultValue || null;

        return {
          className: 'col-lg-6 col-md-6',
          expressions: field.mandatory
            ? this.errorClassExpressions(key, 'SelectSingleFromList', 'col-lg-6 col-md-6')
            : undefined,
          fieldGroup: [
            this.labelTemplate(label, field.mandatory, field.displayStar),
            this.inputField({
              key,
              type: 'cm-formly-select-from-list',
              defaultValue,
              props: {
                label,
                required: field.mandatory,
                multiple: false,
                hideIcons: true,
                clearable: false,
                options: field.selectItems.map((item) => ({
                  label: item.text,
                  value: item.key,
                })),
              },
              data: {
                fieldID: key,
                fieldType: 'SelectSingleFromList',
                inGrid: false,
                fieldWidth: '100%',
                field: null,
                model: null,
              },
            }),
            ...(field.mandatory ? [this.requiredErrorTemplate(key, 'SelectSingleFromList')] : []),
          ],
        };
      }

      case 'SelectSingleFromLookup':
        return {
          className: 'col-lg-6 col-md-6',
          expressions: field.mandatory
            ? this.errorClassExpressions(key, 'SelectSingleFromLookup', 'col-lg-6 col-md-6')
            : undefined,
          fieldGroup: [
            this.labelTemplate(label, field.mandatory, field.displayStar),
            this.inputField({
              key,
              type: 'cm-formly-dictionary',
              defaultValue: field.defaultTerm ?? null,
              props: {
                label,
                required: field.mandatory,
                dictionary: field.dictionary,
                multiple: false,
                filter: field.filter ?? this.getDictFilter(field.dictionary) ?? undefined,
                filterParameter: field.filterParameter ?? this.getDictFilterParameter(field.dictionary) ?? undefined,
                dictUserOID: this.userOid,
                dictLookupID: field.dictLookupId ?? undefined,
                functionCode: field.lookupFunctionCode || 'SR',
                searchIndices: field.dictSearchIndices ?? undefined,
                sortColumnDirection: field.dictSortColumnDirection ?? undefined,
              },
              data: {
                fieldID: key,
                fieldType: 'SelectSingleFromLookup',
                inGrid: false,
                fieldWidth: 'auto',
                field: null,
                model: null,
              },
            }),
            ...(field.mandatory ? [this.requiredErrorTemplate(key, 'SelectSingleFromLookup')] : []),
          ],
        };

      case 'SelectMultipleFromLookup':
        return {
          className: 'col-lg-6 col-md-6',
          expressions: this.errorClassExpressions(
            key,
            'SelectMultipleFromLookup',
            'col-lg-6 col-md-6',
            field.mandatory
          ),
          fieldGroup: [
            this.labelTemplate(label, field.mandatory, field.displayStar),
            this.inputField({
              key,
              type: 'cm-formly-dictionarymultr',
              props: {
                label,
                required: field.mandatory,
                dictionary: field.dictionary,
                filter: field.filter ?? this.getDictFilter(field.dictionary) ?? undefined,
                filterParameter: field.filterParameter ?? this.getDictFilterParameter(field.dictionary) ?? undefined,
                dictUserOID: this.userOid,
                dictLookupID: field.dictLookupId ?? undefined,
                functionCode: field.lookupFunctionCode || 'SR',
                searchIndices: field.dictSearchIndices ?? undefined,
                sortColumnDirection: field.dictSortColumnDirection ?? undefined,
              },
              data: {
                fieldID: key,
                fieldType: 'SelectMultipleFromLookup',
                inGrid: false,
                fieldWidth: 'auto',
                field: null,
                model: null,
              },
            }),
            ...(field.mandatory ? [this.requiredErrorTemplate(key, 'SelectMultipleFromLookup')] : []),
            ...(field.mandatory ? [this.duplicateErrorTemplate(key)] : []),
          ],
        };

      // Process Focus entries (legacy Focus ID grid, Process focus type) — searched via the
      // dedicated FocusService.getProcessFocusLookup API (same call cm-core-processlookup makes),
      // not the generic dictionary lookup endpoint, so this gets its own formly type.
      case 'ProcessFocusLookup':
        return {
          className: 'col-lg-6 col-md-6',
          expressions: field.mandatory
            ? this.errorClassExpressions(key, 'SelectMultipleFromLookup', 'col-lg-6 col-md-6')
            : undefined,
          fieldGroup: [
            this.labelTemplate(label, field.mandatory, field.displayStar),
            this.inputField({
              key,
              type: 'cm-formly-process-focus-multiselect',
              defaultValue: field.defaultRows ?? [],
              props: { label, required: field.mandatory },
              data: {
                fieldID: key,
                fieldType: 'ProcessFocusLookup',
                inGrid: false,
                fieldWidth: '100%',
                field: null,
                model: null,
                getFocusOID: () => {
                  const raw = this.criteriaForm.get(this.fkey(FOCUS_FIELD_ID.focus))?.value;
                  return raw && typeof raw === 'object' && 'OID' in raw ? Number((raw as { OID: unknown }).OID) || 0 : 0;
                },
                // For the "Focus ID - <id> does not exist in <FocusName> process." message
                // (ProcessFocusEpisodeLookup.vb:2631) when a typed id doesn't resolve.
                getFocusName: () => {
                  const raw = this.criteriaForm.get(this.fkey(FOCUS_FIELD_ID.focus))?.value;
                  return raw && typeof raw === 'object' && 'Name' in raw ? String((raw as { Name: unknown }).Name ?? '') : '';
                },
              },
            }),
            ...(field.mandatory ? [this.requiredErrorTemplate(key, 'SelectMultipleFromLookup')] : []),
          ],
        };

      // Encounter ID / Patient (legacy Focus ID grid, Encounter/Patient focus types) — reuse the
      // app's existing "Patient lookup" modal (cm-core-patientlookup) in its multi-select mode
      // rather than the generic dictionary lookup, matching Process's ProcessFocusLookup case.
      case 'EncounterMultiselect':
      case 'PatientMultiselect':
        return {
          className: 'col-lg-6 col-md-6',
          expressions: field.mandatory
            ? this.errorClassExpressions(key, 'SelectMultipleFromLookup', 'col-lg-6 col-md-6')
            : undefined,
          fieldGroup: [
            this.labelTemplate(label, field.mandatory, field.displayStar),
            this.inputField({
              key,
              type: 'cm-formly-patient-encounter-multiselect',
              defaultValue: field.defaultRows ?? [],
              props: { label, required: field.mandatory },
              data: {
                fieldID: key,
                fieldType: field.fieldType,
                inGrid: false,
                fieldWidth: '100%',
                field: null,
                model: null,
                lookupType: field.fieldType === 'EncounterMultiselect' ? 'Encounter' : 'Patient',
              },
            }),
            ...(field.mandatory ? [this.requiredErrorTemplate(key, 'SelectMultipleFromLookup')] : []),
          ],
        };

      default:
        return {};
    }
  }

  private loadStandardReportList(): void {
    this.isLoading.set(true);
    this.reportService
      .getStandardReportList()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (reports) => {
          this.standardReportList.set(reports);
          this.isLoading.set(false);
        },
        error: () => {
          this.isLoading.set(false);
        },
      });
  }

  private loadSubStandardReports(reportOid: string): void {
    this.isLoadingDefinition.set(true);
    this.reportService
      .getStandardReportDefinition(reportOid)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (def) => {
          this.reportType.set(def.reportType);
          this.isLoadingDefinition.set(false);
          this.helpReportName.set(def.raw?.Name ?? null);
          if (!def.subReports.length) {
            // No sub-types: use the Fields already returned by this call
            this.selectedSubReport.set(reportOid);
            this.rawStdReport = def.raw ?? null;
            this.applyFields(def.fields);
          } else {
            // Has sub-types: show the sub-report dropdown; fields load on sub-report select
            this.subReportList.set(def.subReports);
          }
        },
        error: () => {
          this.isLoadingDefinition.set(false);
        },
      });
  }

  private loadSelectionCriteria(reportOid: string, subOid: string): void {
    this.reportService
      .getSubReportDefinitionRaw(reportOid, subOid)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          if (!res) return;
          this.rawStdReport = res.raw;
          const focusType = this.focusTypeForSubReport(res.raw);
          if (focusType) {
            this.startFocusPanel(focusType);
            return;
          }
          this.applyFields(res.fields);
        },
      });
  }

  /** Detects a Literal whose label contains both "Begin" and "End" (case-insensitive),
   *  e.g. "File Numbers:    Begin           End".
   *  Returns { title, mandatory } when matched, null otherwise. */
  private parseBeginEndLiteral(field: SubReportField): { title: string; mandatory: boolean } | null {
    if (field.fieldType !== 'Literal') return null;
    const label = field.label ?? '';
    const lower = label.toLowerCase();
    if (!lower.includes('begin') || !lower.includes('end')) return null;
    // Extract title = everything before "Begin" (trimmed)
    const beginIdx = lower.indexOf('begin');
    const title = label.substring(0, beginIdx).trim();
    return { title, mandatory: !!field.mandatory };
  }

  private applyFields(fields: SubReportField[]): void {
    this.criteriaForm = this.fb.group({ output: [null] });
    this.criteriaModel = {};

    // Pre-process: fix TextSingle fields whose label embeds a section title, e.g. "Procedure: From Code:"
    // The API should emit a separate Literal but doesn't. Split into a Literal + plain-labeled TextSingle.
    // Pattern 1: "Title: From Something:" — colon-separated prefix
    const INLINE_SECTION_RE = /^(.+?):\s*(from\b.*|to\b.*|begin\b.*|end\b.*|start\b.*)/i;
    // Pattern 2: "Title From:" or "Title To:" — label ends with the keyword (no colon before keyword)
    const TRAILING_FROM_TO_RE = /^(.+?)\s+(from|to):?\s*$/i;
    const normalized: SubReportField[] = [];
    for (const field of fields) {
      if (field.fieldType === 'TextSingle') {
        const trimmedLabel = field.label?.trim() ?? '';
        const match = trimmedLabel.match(INLINE_SECTION_RE) ?? trimmedLabel.match(TRAILING_FROM_TO_RE);
        if (match) {
          const title = match[1].replace(/:$/, '').trim() + ':';
          const fieldLabel = (match[2].endsWith(':') ? match[2] : match[2] + ':').trim();
          const prevNorm = normalized[normalized.length - 1];
          const prevIsThisTitle = prevNorm?.fieldType === 'Literal' && prevNorm.label?.trim() === title;
          if (!prevIsThisTitle) {
            normalized.push({ ...field, fieldType: 'Literal', label: title, mandatory: false, newLine: true });
          }
          normalized.push({ ...field, label: fieldLabel, newLine: prevIsThisTitle ? field.newLine : false });
          continue;
        }
      }
      // Merge trailing Literal unit suffix into preceding TextSingle label.
      // e.g. TextSingle "Readmissions within:" + Literal "days" → "Readmissions within (days):"
      if (
        field.fieldType === 'Literal' &&
        field.label?.trim() &&
        normalized.length > 0 &&
        normalized[normalized.length - 1].fieldType === 'TextSingle' &&
        !normalized[normalized.length - 1].newLine
      ) {
        const prev = normalized[normalized.length - 1];
        const suffix = field.label.trim();
        const baseLabel = prev.label?.replace(/:?\s*$/, '') ?? '';
        normalized[normalized.length - 1] = {
          ...prev,
          label: `${baseLabel} (${suffix}):`,
          newLine: field.newLine,
        };
        continue;
      }
      normalized.push(field);
    }
    const fields2 = normalized;

    // Pre-process: replace Begin/End Literal + following whitespace-label TextSingle pairs
    // with a title Literal + Begin/End-labeled TextSingle fields.
    const processed: SubReportField[] = [];
    for (let i = 0; i < fields2.length; i++) {
      const field = fields2[i];
      const beginEnd = this.parseBeginEndLiteral(field);
      if (beginEnd) {
        // Emit title literal (section header)
        processed.push({
          ...field,
          label: beginEnd.title,
          mandatory: false,
          fieldType: 'Literal',
          newLine: true,
          isBeginEndTitle: true,
        });
        // Consume following TextSingle pairs (each pair = newLine:false + newLine:true)
        let j = i + 1;
        let isFirstPair = true;
        while (j < fields2.length) {
          // Skip whitespace-only / empty Literals between pairs
          if (fields2[j].fieldType === 'Literal' && !fields2[j].label?.trim()) {
            j++;
            continue;
          }
          if (fields2[j].fieldType !== 'TextSingle') break;
          const beginField = fields2[j];
          const endField = fields2[j + 1]?.fieldType === 'TextSingle' ? fields2[j + 1] : null;
          if (!endField) break;
          const beginLabel = isFirstPair ? 'Begin' : '';
          const endLabel = isFirstPair ? 'End' : '';
          const showStar = isFirstPair && beginEnd.mandatory;
          processed.push({ ...beginField, label: beginLabel, displayStar: showStar, newLine: false });
          processed.push({ ...endField, label: endLabel, displayStar: showStar, newLine: true });
          isFirstPair = false;
          j += 2;
        }
        i = j - 1;
        continue;
      }
      processed.push(field);
    }

    this.orGroupMembers.clear();
    const orGroups = this.detectOrGroups(processed);
    for (const group of orGroups) {
      this.orGroupMembers.set(group.headerId, { units: group.units });
      const allMemberIds = group.units.flat().map((m) => m.fieldId);
      for (let i = 0; i < processed.length; i++) {
        if (!allMemberIds.includes(processed[i].fieldId)) continue;
        processed[i] = { ...processed[i], orGroupKey: group.headerId };
      }
    }

    // Row grouping rules:
    // - Skip empty/whitespace-only Literal that is the leading field; elsewhere propagate its newLine to the next field
    // - Labeled Literal: starts a new row unless the previous was also a labeled literal with newLine=false
    //   (consecutive instruction lines share a row). A labeled literal with newLine=false still forces
    //   any subsequent non-literal onto a new row.
    // - Same-type PAIRABLE_TYPES pairs (From/To): always stay on the same row
    // - All others: newLine=true → new row, newLine=false → append to current row
    const rows: SubReportField[][] = [];
    let firstRendered = false;
    let forceNewRow = false;
    let prevWasLabeledLiteralNoNewLine = false;

    for (let i = 0; i < processed.length; i++) {
      const field = processed[i];
      const isEmptyLiteral = field.fieldType === 'Literal' && !field.label?.trim();

      if (isEmptyLiteral && !firstRendered) continue;

      if (isEmptyLiteral) {
        if (processed[i + 1]) {
          processed[i + 1] = {
            ...processed[i + 1],
            newLine: field.newLine || processed[i + 1].newLine,
            spacerAbove: true,
          };
        }
        continue;
      }

      const isLabeledLiteral = field.fieldType === 'Literal' && !!field.label?.trim();
      const prevField = rows.length ? rows[rows.length - 1][rows[rows.length - 1].length - 1] : null;
      const PAIRABLE_TYPES = new Set(['DateField', 'MonthField', 'TextSingle', 'TimeField']);
      // isSamePair only applies when neither the current field nor the previous one forced a row break
      const isSamePair =
        PAIRABLE_TYPES.has(field.fieldType) &&
        prevField?.fieldType === field.fieldType &&
        !forceNewRow &&
        !prevWasLabeledLiteralNoNewLine;

      if (!firstRendered) {
        rows.push([field]);
        firstRendered = true;
      } else if (isSamePair) {
        // Keep From/To pairs on the same row (only when no forced break)
        rows[rows.length - 1].push(field);
      } else if (isLabeledLiteral && prevWasLabeledLiteralNoNewLine) {
        // Consecutive labeled literals where prev had newLine=false → share the row
        rows[rows.length - 1].push(field);
      } else if (isLabeledLiteral || forceNewRow || prevWasLabeledLiteralNoNewLine) {
        rows.push([field]);
      } else {
        rows[rows.length - 1].push(field);
      }

      prevWasLabeledLiteralNoNewLine = isLabeledLiteral && !field.newLine;
      forceNewRow = field.newLine;
    }

    this.selectionCriteriaFields.set(this.buildFormlyFields(rows));
    this.definitionLoaded.set(true);
    this.emitStateChanged();
    this.cdr.markForCheck();
  }

  /** FocusDefnType for a FOCUS SUMMARY sub-report ("Encounter", "Patient", "Process"), or null
   *  when this isn't a focus report. Mirrors the name→type mapping in StdReports.vb:2332.
   */
  private focusTypeForSubReport(raw: StdReport | null): FocusDefnType | null {
    if (!raw || raw.Code?.trim().toUpperCase() !== 'FRR') return null;
    const name = (this.helpSubReportName() ?? '').toUpperCase();
    if (name.includes('PROCESS')) return FocusDefnType.Process;
    if (name.includes('PATIENT')) return FocusDefnType.Patient;
    // Default to Encounter for any FRR sub-report not otherwise matched.
    return FocusDefnType.Encounter;
  }

  private startFocusPanel(focusType: FocusDefnType): void {
    this.focusInput = {
      userOid: this.userOid,
      focusType,
      reportType: FocusStdRptType.Summary,
      // Only Encounter's panel renders a Facility grid (see buildFields); harmless to set for
      // Patient/Process since they never read it.
      primaryFacility: this.authService.getUser()?.PrimaryFacility ?? null,
    };
    this.applyFocusFields();
  }

  /** (Re)builds the focus criteria panel from focusInput. Called again when the focus or the
   *  "Include Deactivated Terms" flag changes — legacy re-lays the panel too (GetPanels /
   *  SortCriteria), since both change the user-field and Summarize By lists. */
  private applyFocusFields(): void {
    const focusInput = this.focusInput;
    if (!focusInput) return;
    this.validatedFocusIds.clear();
    this.invalidFocusIds.set([]);
    const set = this.focusOptionsService.buildFields(focusInput);
    this.focusSet = set;
    this.applyFields(set.fields);
    this.attachMultiselectRestoreHooks(this.selectionCriteriaFields(), set.multiDefaults);
    this.attachSelectedByToggle();
    this.criteriaForm.get('output')?.setValue('gen');
    this.watchFocusPanel();
  }

  /** Encounter/Patient Entry reports offer two mutually exclusive filters — their own subject
   *  (Encounter ID / Patient) or Focus ID. Only the one picked in "Selected By" is shown; the
   *  other stays hidden until picked. Process/Entry has no "Selected By" field at all — its
   *  Focus ID list is always visible, so there is nothing to gate. */
  private attachSelectedByToggle(): void {
    const rows = this.selectionCriteriaFields();
    if (!this.findFieldWrapper(rows, this.fkey(FOCUS_FIELD_ID.selectedBy))) return;

    const patientWrapper = this.findFieldWrapper(rows, this.fkey(FOCUS_FIELD_ID.patients));
    const encounterIdWrapper = this.findFieldWrapper(rows, this.fkey(FOCUS_FIELD_ID.encounterIds));
    const focusIdWrapper = this.findFieldWrapper(rows, this.fkey(FOCUS_FIELD_ID.focusIds));
    if (patientWrapper) this.gateOnSelectedBy(patientWrapper, SELECTED_BY.Patient);
    if (encounterIdWrapper) this.gateOnSelectedBy(encounterIdWrapper, SELECTED_BY.Encounter);
    if (focusIdWrapper) this.gateOnSelectedBy(focusIdWrapper, SELECTED_BY.FocusID);
  }

  private gateOnSelectedBy(wrapper: FormlyFieldConfig, activeWhen: string): void {
    wrapper.hide = true;
    wrapper.expressions = { ...wrapper.expressions, hide: () => this.selectedByValue() !== activeWhen };
  }

  /** Finds the per-field wrapper (the object toFormlyField returns) whose input node has `key`. */
  private findFieldWrapper(rows: FormlyFieldConfig[], key: string): FormlyFieldConfig | undefined {
    for (const row of rows) {
      for (const fieldWrapper of row.fieldGroup ?? []) {
        if ((fieldWrapper.fieldGroup ?? []).some((node) => node.key === key)) return fieldWrapper;
      }
    }
    return undefined;
  }

  private selectedByValue(): string {
    return this.focusOptionsService.readSelectedBy(this.criteriaForm);
  }

  private watchFocusPanel(): void {
    // Every rebuild makes a new form; drop the previous watcher instead of stacking one per rebuild.
    this.focusWatch?.unsubscribe();
    const form = this.criteriaForm;
    let lastFocusOid = this.focusInput?.focus?.OID ?? 0;
    let lastDeact = !!this.focusInput?.includeDeact;
    let lastRptType = this.focusInput?.reportType;
    let lastSelectedBy = '';
    this.focusWatch = form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      // A rebuild replaces criteriaForm; the old form keeps emitting while it is torn down.
      if (this.criteriaForm !== form || !this.focusInput) return;
      // formly registers the controls one by one — snapshotting before they all exist reads the
      // fixed answers as blank and ping-pongs the panel through a rebuild per registration.
      if (!form.get(this.fkey(FOCUS_FIELD_ID.focus)) || !form.get(this.fkey(FOCUS_FIELD_ID.rptType))) return;

      // Clear whichever of Encounter ID/Patient/Focus ID isn't the current "Selected By" answer,
      // so a stale pick from before a toggle never silently rides along into the compiled
      // payload. Process/Entry has no "Selected By" control, so this is a no-op there.
      if (form.get(this.fkey(FOCUS_FIELD_ID.selectedBy))) {
        const selectedBy = this.selectedByValue();
        if (selectedBy !== lastSelectedBy) {
          lastSelectedBy = selectedBy;
          if (selectedBy !== SELECTED_BY.Patient) form.get(this.fkey(FOCUS_FIELD_ID.patients))?.setValue([], { emitEvent: false });
          if (selectedBy !== SELECTED_BY.Encounter)
            form.get(this.fkey(FOCUS_FIELD_ID.encounterIds))?.setValue([], { emitEvent: false });
          if (selectedBy !== SELECTED_BY.FocusID) form.get(this.fkey(FOCUS_FIELD_ID.focusIds))?.setValue([], { emitEvent: false });
        }
      }

      const snap = this.focusOptionsService.snapshot(form);
      this.focusInput = { ...this.focusInput, ...snap };
      const focusOid = snap.focus?.OID ?? 0;
      const deact = !!snap.includeDeact;
      const rptType = snap.reportType;
      if (focusOid === lastFocusOid && deact === lastDeact && rptType === lastRptType) return;
      // Legacy ChoosePanel (run on report-type and focus changes, FocusRptOptions.vb:4239/4254) re-checks
      // name/MRN; Blank Responses is a separate control per panel, so it only resets with the report type.
      // A deact toggle only re-sorts criteria (FocusRptOptions.vb:7488) and keeps all three.
      if (rptType !== lastRptType || focusOid !== lastFocusOid) {
        this.focusInput = { ...this.focusInput, printPatientName: undefined, printMRN: undefined };
      }
      if (rptType !== lastRptType) {
        this.focusInput = { ...this.focusInput, includeBlankFields: undefined };
      }
      lastFocusOid = focusOid;
      lastDeact = deact;
      lastRptType = rptType;
      if (!focusOid) {
        this.focusInput = { ...this.focusInput, focusDefn: null };
        this.applyFocusFields();
        return;
      }
      this.formDefinitionService
        .getRdeUserFormData(focusOid)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (defn) => {
            if (!this.focusInput) return;
            this.focusInput = { ...this.focusInput, focusDefn: defn };
            this.applyFocusFields();
          },
        });
    });
  }

  /** Validates each newly-entered Focus ID against the Focus dictionary as soon as its row
   *  commits (the multitext `(change)` → formly `onChange` hook fires on native blur-after-edit)
   *  — mirrors legacy's grdFocusIDEE_BeforeColUpdate → GetPatientEncounterFromFocusID
   *  (FocusRptOptions.vb:5147-5153, 4899-4978): FocusLookupByID to resolve the id, then
   *  PatDemographicsGet for the subject's demographics so the same "<Date>/<MRN> <Name>
   *  (<FocusID>)" confirmation legacy writes into the grid cell can be shown here too (as a
   *  row's text with the resolved subject the way legacy does — `grd.CurrentText(0, nRow) = sPat`,
   *  FocusRptOptions.vb:4958). Only runs for Encounter/Patient — Process's Focus ID is a
   *  lookup-only pick (ProcessFocusLookup), never free-typed, so there is nothing to validate
   *  there. */
  private validateFocusIdOnBlur(): void {
    const focusIds = this.focusOptionsService.readFocusIds(this.criteriaForm);
    const newIds = focusIds.filter((id) => !this.validatedFocusIds.has(id));
    if (!newIds.length) return;
    const focusType = this.focusInput?.focusType ?? FocusDefnType.Encounter;
    const chosenFacilityOIDs = (this.focusInput?.facilities ?? [])
      .map((f) => f.OID)
      .filter((oid): oid is number => !!oid);
    this.focusOptionsService
      .validateFocusIdsWithDemographics(newIds, focusType, chosenFacilityOIDs, this.focusInput?.focus?.OID)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((results) => {
        this.updateInvalidFocusIds(
          results.filter((result) => !result.found).map((result) => result.id),
          results.filter((result) => result.found).map((result) => result.id)
        );
        results.forEach(({ id, found, displayLabel, facilityWarning }) => {
          if (!found) return;
          this.validatedFocusIds.add(id);
          if (facilityWarning) {
            this.confirmFocusIdFacilityWarning(id, facilityWarning.facilityName, displayLabel);
            return;
          }
          if (displayLabel) {
            this.updateFocusIdRowDisplay(id, displayLabel);
          }
        });
      });
  }

  /** Legacy's Yes/No "Facility (...) ... is not a chosen facility. ... Continue?" confirm
   *  (FocusRptOptions.vb:4928-4934, `MessageBox.Show(..., MessageBoxButtons.YesNo, ...)`). "No"
   *  removes the just-typed id (mirrors legacy's `Return False` → `CancelAction = True` rejecting
   *  the cell commit, before legacy ever reaches its own CurrentText update); "Yes" enriches the
   *  row's display text, same as the no-warning path. */
  private confirmFocusIdFacilityWarning(id: string, facilityName: string, displayLabel?: string): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Midas',
        message: this.focusOptionsService.focusIdFacilityWarningMessage(id, facilityName),
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    const messageRef = this.modalService.show(MessageComponent, modalOptions);
    let sub: Subscription | undefined;
    sub = messageRef.onHidden?.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      sub?.unsubscribe();
      if (messageRef.content?.value !== 'Yes') {
        this.removeFocusIdRow(id);
      } else if (displayLabel) {
        this.updateFocusIdRowDisplay(id, displayLabel);
      }
    });
  }

  /** Replaces a Focus ID row's typed text with its resolved, demographics-enriched label —
   *  legacy's `grd.CurrentText(0, nRow) = sPat` (FocusRptOptions.vb:4958). Matched by the raw id
   *  via `extractFocusId()`, since on a re-validated row the row already holds the enriched text,
   *  not the bare id, by the time this runs again. */
  private updateFocusIdRowDisplay(id: string, label: string): void {
    const ctrl = this.criteriaForm.get(this.fkey(FOCUS_FIELD_ID.focusIds));
    const rows = (ctrl?.value as { value?: string }[]) ?? [];
    const updated = rows.map((row) =>
      row?.value && this.focusOptionsService.extractFocusId(row.value) === id ? { value: label } : row
    );
    ctrl?.setValue(updated);
    this.applyInvalidFocusIdRowErrors();
  }

  /** Blanks a specific typed Focus ID row's value — mirrors legacy's cell-commit rejection when
   *  the user declines the facility warning (or, defensively, if a not-found id was somehow left
   *  behind). Maps in place rather than filtering the row out: `FormArray.setValue()` requires
   *  the replacement array to be the exact same length as the array it currently holds, so
   *  shrinking it here would throw — `updateFocusIdRowDisplay()` above has the same constraint. */
  private removeFocusIdRow(id: string): void {
    this.validatedFocusIds.delete(id);
    const ctrl = this.criteriaForm.get(this.fkey(FOCUS_FIELD_ID.focusIds));
    const rows = (ctrl?.value as { value?: string }[]) ?? [];
    const updated = rows.map((row) =>
      row?.value && this.focusOptionsService.extractFocusId(row.value) === id ? { value: '' } : row
    );
    ctrl?.setValue(updated);
    this.applyInvalidFocusIdRowErrors();
  }

  /** Compile path for FOCUS SUMMARY — validates the generated panel and emits the FocusStdRpt
   *  payload instead of a Fields-based one (legacy ProcessCompileFocus). Entry reports with
   *  Focus ID grid entries resolve those IDs to OIDs first (async) before emitting. */
  private compileFocusReport(): void {
    const focusInput = this.focusInput;
    const set = this.focusSet;
    const raw = this.rawStdReport;
    if (!focusInput || !set || !raw) return;

    // Patient/Encounter ID picks are already resolved OIDs (no lookup needed) — only Focus ID
    // needs the async resolve-then-compile path. Process/Entry has no "Selected By" toggle, so
    // its Focus ID list is always the active filter there.
    const isEntry = focusInput.reportType === FocusStdRptType.Entry;
    const selectedBy = isEntry ? this.focusOptionsService.readSelectedBy(this.criteriaForm) : '';
    const focusIdActive = isEntry && (focusInput.focusType === FocusDefnType.Process || selectedBy === SELECTED_BY.FocusID);

    // For Process Focus, check if there's unvalidated text in the blank input field BEFORE checking mandatory
    if (focusIdActive && focusInput.focusType === FocusDefnType.Process) {
      const inputs = document.querySelectorAll('.process-focus-multiselect .row-input');
      if (inputs.length) {
        const blankInput = inputs[inputs.length - 1] as HTMLInputElement;
        const pendingValue = blankInput?.value?.trim();
        if (pendingValue) {
          this.toastService.ErrorToast('Focus ID not found: ' + pendingValue);
          return;
        }
      }
    }

    const missing = this.focusOptionsService.firstMissingMandatory(this.criteriaForm, set);
    if (missing) {
      this.toastService.ErrorToast('Please fill all required fields');
      return;
    }
    if (!this.validateEncounterTypesFields()) {
      this.toastService.ErrorToast('Please fix all invalid fields');
      return;
    }

    if (!focusIdActive) {
      this.emitFocusCompile(focusInput, set, raw);
      return;
    }

    const focusIds = this.focusOptionsService.readFocusIds(this.criteriaForm);
    if (!focusIds.length) {
      this.emitFocusCompile(focusInput, set, raw);
      return;
    }
    this.focusOptionsService
      .resolveFocusIds(focusIds, focusInput.focusType, focusInput.focus?.OID)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(({ resolved, notFound }) => {
        // Every typed id was just re-checked, so this replaces the inline error list outright
        this.invalidFocusIds.set(notFound);
        this.applyInvalidFocusIdRowErrors();
        this.cdr.markForCheck();
        if (notFound.length) {
          this.toastService.ErrorToast('Please fix all invalid fields');
          return;
        }
        this.emitFocusCompile(focusInput, set, raw, resolved);
      });
  }

  private emitFocusCompile(
    focusInput: FocusOptionsInput,
    set: FocusFieldSet,
    raw: StdReport,
    resolvedFocusIds?: FocusIdResolution['resolved']
  ): void {
    const focusStdRpt = this.focusOptionsService.buildPayload(this.criteriaForm, set, focusInput, resolvedFocusIds);
    if (!focusStdRpt.CrystalReportName) {
      this.toastService.ErrorToast('This focus report type is not supported yet');
      return;
    }
    this.compile.emit({
      stdReport: { ...raw, OutputDevice: 'Standard Window' },
      reportName: focusStdRpt.CrystalReportName,
      userReportName: raw.Name ?? '',
      output: 'gen',
      focusStdRpt,
    });
  }
}
