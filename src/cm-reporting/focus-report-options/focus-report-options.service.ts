import { Injectable, inject } from '@angular/core';
import { FormGroup, UntypedFormArray } from '@angular/forms';
import { forkJoin, map, Observable, of } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import {
  BaseField,
  DictTerm,
  FocusCriteriaDefn,
  FocusCriteriaDefnCriteria,
  FocusDefnType,
  FocusLookupByIDAllTypesResult,
  FocusStdRpt,
  FocusStdRptType,
  PatDemographics,
} from 'projects/cm-midas-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { SubReportField } from 'src/cm-services/reporting/report.service';
import { FocusService } from 'src/cm-services/core/focus.service';
import { PatientService } from 'src/cm-services/core/patient.service';

/** Buckets a resolved Focus ID's OIDs fall into on FocusStdRpt — which one(s) apply
 *  depends on the focus's subject and is unverified against the legacy M routine. */
export type FocusIdBucket = 'Patients' | 'Encounters' | 'Episodes' | 'Providers';

export interface FocusIdResolution {
  resolved: Partial<Record<FocusIdBucket, number[]>> & { Organizations?: DictTerm[] };
  notFound: string[];
}

/** Field ids for the fixed part of the panel — legacy FocusRptOptions has named controls, not
 *  BaseFields, so these ids exist only to key the formly controls. */
export const FOCUS_FIELD_ID = {
  focus: '9001',
  rptType: '9002',
  facility: '9003',
  startDate: '9004',
  endDate: '9005',
  encTypes: '9006',
  completedOnly: '9007',
  inclDeact: '9008',
  sumBy1: '9009',
  sumBy2: '9010',
  focusIds: '9011',
  selectedBy: '9012',
  patients: '9013',
  encounterIds: '9014',
  blankResp: '9015',
  printPatName: '9016',
  inclMRN: '9017',
} as const;

/** "Selected By" dropdown values — which of the two Entry-report filters is active.
 *  Encounter/Entry offers Encounter/FocusID; Patient/Entry offers Patient/FocusID;
 *  Process/Entry has no toggle at all (Focus ID is always the only filter). */
export const SELECTED_BY = { Patient: 'Patient', Encounter: 'Encounter', FocusID: 'FocusID' } as const;

const USER_FIELD_ID_BASE = 9100;

/** One user-defined criterion rendered in the panel: what to show, and the BaseField the M
 *  engine expects back (legacy FieldType + Tag = LocationToStore, FieldID always 0). */
interface FocusUserField {
  fieldId: string;
  baseField: BaseField;
}

export interface FocusFieldSet {
  /** Rendered through StandardReportTabComponent.applyFields. */
  fields: SubReportField[];
  userFields: FocusUserField[];
  /** Summarize By label → LocationToStore (legacy mhtLocToStore). */
  sumByLocToStore: Record<string, string>;
  /** Pre-selected rows for cm-formly-dictionarymultr controls, keyed by form key. */
  multiDefaults: Record<string, { Name: DictTerm; NameName: string }[]>;
}

export interface FocusOptionsInput {
  userOid: number;
  focusType: FocusDefnType;
  reportType: FocusStdRptType;
  /** Current values, kept across a rebuild (legacy keeps its static controls). */
  focus?: DictTerm | null;
  /** Encounter type only — legacy FocusRptOptions.vb shows a Facility grid for Encounter's
   *  Summary/Detail/Entry panels, not for Patient or Process. */
  facilities?: DictTerm[];
  primaryFacility?: DictTerm | null;
  startDate?: string;
  endDate?: string;
  encTypes?: string;
  completedOnly?: boolean;
  includeDeact?: boolean;
  /** Detail/Entry only. Undefined = legacy default (blank responses off, name/MRN on). */
  includeBlankFields?: boolean;
  printPatientName?: boolean;
  printMRN?: boolean;
  focusDefn?: FocusCriteriaDefn | null;
  sumBy1?: string;
  sumBy2?: string;
  /** Entry reports only — current "Selected By" / Encounter·Patient·Focus-ID answers, kept
   *  across a rebuild the same way focus/facilities already are. */
  selectedBy?: string;
  encounterIds?: unknown[];
  patients?: unknown[];
  focusIdRows?: unknown[];
}

/** Summarize By is offered for these CriteriaCode prefixes only (FocusRptOptions.vb:5208). */
const SUM_BY_CODES = new Set(['CT', 'CK', 'CM', 'DT', 'DS', 'ED', 'NU', 'RG', 'SS', 'TX', 'YB', 'YA', 'YN', 'YU']);

const YES_NO_OPTIONS: Record<string, { key: string; text: string }[]> = {
  YesNo: [
    { key: 'Y', text: 'Yes' },
    { key: 'N', text: 'No' },
  ],
  YesNoBlank: [
    { key: 'Y', text: 'Yes' },
    { key: 'N', text: 'No' },
    { key: '<blank>', text: '<blank>' },
  ],
  YesNoNABlank: [
    { key: 'Y', text: 'Yes' },
    { key: 'N', text: 'No' },
    { key: 'NA', text: 'NA' },
    { key: '<blank>', text: '<blank>' },
  ],
  YesNoUnknownBlank: [
    { key: 'Y', text: 'Yes' },
    { key: 'N', text: 'No' },
    { key: 'Unknown', text: 'Unknown' },
    { key: '<blank>', text: '<blank>' },
  ],
};

const formatDate = (value: unknown): string => {
  if (!value) return '';
  let d: Date;
  if (value instanceof Date) {
    d = value;
  } else {
    const s = String(value);
    // ISO date-only strings (YYYY-MM-DD) must be treated as local, not UTC.
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    d = iso ? new Date(+iso[1], +iso[2] - 1, +iso[3]) : new Date(s);
  }
  if (isNaN(d.getTime())) return String(value);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${mm}/${dd}/${d.getFullYear()}`;
};

const isoDaysFromToday = (days: number): string => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return formatDate(d);
};

const fkey = (fieldId: string): string => 'f_' + fieldId;

/** Current value of an array-valued control (EncounterMultiselect/PatientMultiselect/
 *  TextMultiple/ProcessFocusLookup), guarded against a present-but-non-array value — those
 *  controls assume an array (e.g. *ngFor over the rows) and would throw on anything else. */
const rawRows = (form: FormGroup, fieldId: string): unknown[] => {
  const value = form.get(fkey(fieldId))?.value;
  return Array.isArray(value) ? value : [];
};

/** FOCUS_FIELD_ID.focusIds is shared across focus types that render it with different row
 *  shapes — TextMultiple (Encounter/Patient, `{ value }`) vs ProcessFocusLookup (Process,
 *  `{ Name, NameName }`). Filters out rows of the wrong shape so a stale snapshot can never
 *  hand the wrong shape to the other control type as its default. */
const rowsMatchingShape = (rows: unknown[], key: 'value' | 'Name'): unknown[] =>
  rows.filter((row) => row != null && typeof row === 'object' && key in row);

const blank = (fieldId: string, fieldType: string, label: string): SubReportField => ({
  fieldId,
  fieldType,
  label,
  mandatory: false,
  newLine: true,
  dictionary: '',
  selectItems: [],
});

/** Resolves an API Dictionary value ('Facility_501') to its DictionaryEnum key ('Facilities'),
 *  which is what the cm-dictionary controls expect. Returns null for system dictionaries. */
const dictKey = (raw: string | undefined): string | null => {
  if (!raw || raw === 'None' || raw === 'NotDefinedInEnum') return null;
  const keys = Object.keys(DictionaryEnum) as (keyof typeof DictionaryEnum)[];
  return keys.find((k) => DictionaryEnum[k] === raw) ?? null;
};

/** OID can arrive as a numeric string from the dictionary lookups — coerce it or the term is
 *  dropped server-side (M keeps only rows with OID<>0). */
const toDictTerm = (value: object): DictTerm => {
  const rec = value as { OID?: unknown; Name?: unknown; Code?: unknown };
  const oid = Number(rec.OID);
  return { OID: Number.isFinite(oid) ? oid : 0, Name: (rec.Name as string) ?? '', Code: (rec.Code as string) ?? '' };
};

/** Raw control value for a panel field. Handles the three shapes the cm-formly controls use:
 *  a dictionarymultr FormArray of rows, an ng-select option object, or a plain value. */
const readValue = (form: FormGroup, fieldId: string): unknown => {
  const ctrl = form.get(fkey(fieldId));
  if (!ctrl) return null;
  const value = ctrl.value;
  if (ctrl instanceof UntypedFormArray || Array.isArray(value)) {
    return (Array.isArray(value) ? value : [])
      .map((row: unknown) => (row && typeof row === 'object' && 'Name' in row ? (row as { Name: unknown }).Name : row))
      .map((term) => (term && typeof term === 'object' ? toDictTerm(term) : null))
      .filter((term): term is DictTerm => !!term?.OID);
  }
  if (value && typeof value === 'object' && 'value' in value && !('OID' in value)) {
    return (value as { value: unknown }).value;
  }
  if (value && typeof value === 'object' && 'OID' in value) {
    return toDictTerm(value);
  }
  return value;
};

/** Checkbox state, or undefined when the panel has no such control. */
const readFlag = (form: FormGroup, fieldId: string): boolean | undefined =>
  form.get(fkey(fieldId)) ? readValue(form, fieldId) === true : undefined;

/** DictTerm[] for one user field, matching legacy FieldsGet (FieldProcessingBaseForm.vb:1756). */
const userFieldValues = (baseField: BaseField, value: unknown): DictTerm[] => {
  const type = baseField.FieldType as string;
  if (type === 'CheckBox') {
    return [{ OID: 0, Name: value === true ? 'Y' : 'N', Code: '' }];
  }
  if (Array.isArray(value)) {
    return value as DictTerm[];
  }
  if (value == null || value === '') return [];
  if (type === 'DateField' || type === 'TimeField') {
    return [{ OID: 0, Name: type === 'DateField' ? formatDate(value) : String(value), Code: '' }];
  }
  if (value instanceof Object) {
    const term = value as DictTerm;
    return [{ OID: term.OID ?? 0, Name: term.Name ?? '', Code: term.Code ?? '' }];
  }
  return [{ OID: 0, Name: String(value), Code: '' }];
};

/**
 * Port of the legacy Focus Report Options dialog (11.1-legacy/StandardReporting/FocusRptOptions.vb)
 * for FOCUS SUMMARY - Care Management (report code FRR), Encounter × Summary.
 *
 * Builds the panel description (SubReportField[], rendered by the existing standard-report-tab
 * formly machinery) and turns the answered form back into the FocusStdRpt payload the Crystal
 * viewer hands to $$FocusStdRptGet^mmFocusStdRpt.
 */
/** One typed Focus ID's on-blur validation outcome — mirrors legacy's
 *  GetPatientEncounterFromFocusID (FocusRptOptions.vb:4899-4978): FocusLookupByID to find it,
 *  then PatDemographicsGet to build the confirmation label from the subject's demographics. */
export interface FocusIdValidation {
  id: string;
  found: boolean;
  /** Set only when found and demographics resolved — "<Date> <Name> (<FocusID>)" (Encounter) or
   *  "<PatientID2> <Name> (<FocusID>)" (Patient), matching FocusRptOptions.vb:4949-4958. */
  displayLabel?: string;
  /** Encounter only — set when the resolved encounter's facility isn't one of the chosen
   *  Facilities (legacy's FacilityOK() check, FocusRptOptions.vb:4925-4936). The caller still
   *  decides Continue/Cancel; this is informational, not a hard failure. */
  facilityWarning?: { facilityName: string };
}

@Injectable({ providedIn: 'root' })
export class FocusReportOptionsService {
  private readonly focusService = inject(FocusService);
  private readonly patientService = inject(PatientService);

  /** True when a Focus ID lookup result is an entry of the selected Focus. The lookup searches
   *  every focus, so an id that exists in a different focus still comes back with a FocusOID;
   *  passing it on to the report fails server-side (<UNDEFINED>GETDATA+1^mmFocStdRptPE).
   *  `FocusOID` on the result is the focus (form) definition the entry belongs to — the same
   *  value the Focus lookup modal opens as FormOID. With no selected focus, any FocusOID counts. */
  isInSelectedFocus(result: FocusLookupByIDAllTypesResult | null | undefined, focusOID?: number): boolean {
    if (!result?.FocusOID) return false;
    return !focusOID || result.FocusOID === focusOID;
  }

  /** FocusEncSummary.rpt etc. — legacy derives 15 names from FocusType × ReportType
   *  (FocusRptOptions.vb:6008+); only the Care Management Encounter ones are wired up. */
  crystalReportName(focusType: FocusDefnType, reportType: FocusStdRptType): string {
    const focus: Partial<Record<FocusDefnType, string>> = { Encounter: 'Enc', Patient: 'Pat', Process: 'Proc' };
    const prefix = focus[focusType];
    return prefix ? `Focus${prefix}${reportType}.rpt` : '';
  }

  /** Lookup filter parameter for the Focus dictionary (FocusRptOptions.vb:4008). */
  focusFilterParameter(focusType: FocusDefnType, userOid: number): string {
    const type: Partial<Record<FocusDefnType, string>> = { Encounter: 'E', Patient: 'P', Process: 'PR' };
    return `${type[focusType] ?? 'E'}^${userOid}^F`;
  }

  buildFields(input: FocusOptionsInput): FocusFieldSet {
    const set: FocusFieldSet = { fields: [], userFields: [], sumByLocToStore: {}, multiDefaults: {} };
    const facilities = input.facilities?.length
      ? input.facilities
      : input.primaryFacility?.OID
      ? [input.primaryFacility]
      : [];

    set.fields.push(
      {
        ...blank(FOCUS_FIELD_ID.focus, 'SelectSingleFromLookup', 'Focus:'),
        mandatory: true,
        // Keeps the picked focus across the rebuild the pick itself triggers.
        defaultTerm: input.focus?.OID ? input.focus : undefined,
        dictionary: 'FocusCriteriaDefn',
        filter: 'FocusLookup',
        filterParameter: this.focusFilterParameter(input.focusType, input.userOid),
      },
      {
        ...blank(FOCUS_FIELD_ID.rptType, 'SelectSingleFromList', 'Report Type:'),
        mandatory: true,
        selectItems: [
          { key: FocusStdRptType.Summary, text: 'Summary' },
          { key: FocusStdRptType.Detail, text: 'Detail' },
          { key: FocusStdRptType.Entry, text: 'Entry' },
        ],
        defaultValue: input.reportType,
      }
    );

    // Encounter only, all three report types — legacy's Facility grid (FocusRptOptions.vb);
    // Patient and Process never show it.
    if (input.focusType === FocusDefnType.Encounter) {
      set.fields.push({
        ...blank(FOCUS_FIELD_ID.facility, 'SelectMultipleFromLookup', 'Facility:'),
        mandatory: true,
        dictionary: 'Facilities',
        filter: 'FacilitiesForUser',
        filterParameter: 'R',
      });
      if (facilities.length) {
        set.multiDefaults[fkey(FOCUS_FIELD_ID.facility)] = facilities.map((f) => ({ Name: f, NameName: f.Name ?? '' }));
      }
    }

    // Entry reports let the user narrow the report to specific, already-known records instead
    // of a date range (legacy FocusRptOptions.vb). What that looks like depends on the focus
    // type: Encounter/Patient offer a "Selected By" toggle between their own subject (Encounter
    // ID / Patient — a dictionary multi-select) and Focus ID (typed, resolved via
    // resolveFocusIds — no browsable dictionary of individual focus entries exists for these two
    // types); Process has no toggle at all — its Focus ID is always visible, searched via the
    // dedicated FocusService.getProcessFocusLookup API (ProcessFocusLookup field type, rendered
    // by cm-formly-process-focus-multiselect) — Process entries ARE browsable this way, but only
    // through that dedicated endpoint, not the generic dictionary lookup (confirmed against a
    // live QA server: a "ProcessFocusLookup" filter on /api/Core/dictionarylookup 500s).
    // See StandardReportTabComponent.attachSelectedByToggle for the show/hide wiring.
    if (input.reportType === FocusStdRptType.Entry) {
      if (input.focusType === FocusDefnType.Process) {
        // Process/Entry has no "Selected By" toggle, so Focus ID is the only filter and legacy requires it.
        set.fields.push({
          ...blank(FOCUS_FIELD_ID.focusIds, 'ProcessFocusLookup', 'Focus ID:'),
          mandatory: true,
          defaultRows: rowsMatchingShape(input.focusIdRows ?? [], 'Name'),
        });
      } else if (input.focusType === FocusDefnType.Encounter) {
        set.fields.push(
          {
            ...blank(FOCUS_FIELD_ID.selectedBy, 'SelectSingleFromList', 'Selected By:'),
            mandatory: false,
            selectItems: [
              { key: SELECTED_BY.Encounter, text: 'Encounter' },
              { key: SELECTED_BY.FocusID, text: 'Focus ID' },
            ],
            // Legacy defaults this to Encounter (not blank), so it's required immediately.
            // Preserves the user's answer across a rebuild (e.g. the deactivated-terms toggle).
            defaultValue: input.selectedBy || SELECTED_BY.Encounter,
          },
          // Mutually exclusive with Focus ID (attachSelectedByToggle hides the unpicked one); firstMissingMandatory enforces only whichever is active.
          {
            ...blank(FOCUS_FIELD_ID.encounterIds, 'EncounterMultiselect', 'Encounter ID:'),
            mandatory: true,
            defaultRows: input.encounterIds ?? [],
          },
          {
            ...blank(FOCUS_FIELD_ID.focusIds, 'TextMultiple', 'Focus ID:'),
            mandatory: true,
            defaultRows: rowsMatchingShape(input.focusIdRows ?? [], 'value'),
          }
        );
      } else if (input.focusType === FocusDefnType.Patient) {
        set.fields.push(
          {
            ...blank(FOCUS_FIELD_ID.selectedBy, 'SelectSingleFromList', 'Selected By:'),
            mandatory: false,
            selectItems: [
              { key: SELECTED_BY.Patient, text: 'Patient' },
              { key: SELECTED_BY.FocusID, text: 'Focus ID' },
            ],
            // Legacy defaults this to Patient (not blank), so it's required immediately.
            // Preserves the user's answer across a rebuild (e.g. the deactivated-terms toggle).
            defaultValue: input.selectedBy || SELECTED_BY.Patient,
          },
          // Mutually exclusive with Focus ID — see the Encounter branch above.
          {
            ...blank(FOCUS_FIELD_ID.patients, 'PatientMultiselect', 'Patient:'),
            mandatory: true,
            defaultRows: input.patients ?? [],
          },
          {
            ...blank(FOCUS_FIELD_ID.focusIds, 'TextMultiple', 'Focus ID:'),
            mandatory: true,
            defaultRows: rowsMatchingShape(input.focusIdRows ?? [], 'value'),
          }
        );
      }
    }

    // Legacy (FocusRptOptions.vb) never renders the date range for Entry reports — Entry narrows
    // by specific known records (Encounter/Patient/Focus ID) instead, for every focus type.
    if (input.reportType !== FocusStdRptType.Entry) {
      set.fields.push(
        { ...blank('9098', 'Literal', 'Focus Date Range:') },
        {
          ...blank(FOCUS_FIELD_ID.startDate, 'DateField', 'From:'),
          mandatory: true,
          newLine: false,
          defaultValue: input.startDate ?? isoDaysFromToday(-30),
        },
        {
          ...blank(FOCUS_FIELD_ID.endDate, 'DateField', 'To:'),
          mandatory: true,
          defaultValue: input.endDate ?? isoDaysFromToday(0),
        }
      );
    }

    // Legacy (FocusRptOptions.vb) only renders this filter for Encounter's Summary/Detail
    // panels — Encounter/Entry and every Patient/Process panel never show it.
    if (input.focusType === FocusDefnType.Encounter && input.reportType !== FocusStdRptType.Entry) {
      set.fields.push({
        ...blank(FOCUS_FIELD_ID.encTypes, 'TextSingle', 'Encounter Types to Include (I,O,E,S,P):'),
        validationCode: 'Enc Types',
        defaultValue: input.encTypes ?? 'I,O,E,S,P',
      });
    }

    set.fields.push(
      {
        ...blank(FOCUS_FIELD_ID.completedOnly, 'CheckBox', 'Completed Only'),
        newLine: false,
        defaultValue: input.completedOnly ? 'Y' : '',
      },
      {
        ...blank(FOCUS_FIELD_ID.inclDeact, 'CheckBox', 'Include Deactivated Terms'),
        defaultValue: input.includeDeact ? 'Y' : '',
      }
    );

    // Detail/Entry panels only (legacy chkBlankResp*, FocusRptOptions.vb:5884/6032/6140).
    if (input.reportType !== FocusStdRptType.Summary) {
      set.fields.push({
        ...blank(FOCUS_FIELD_ID.blankResp, 'CheckBox', 'Include Criteria with Blank Responses'),
        defaultValue: input.includeBlankFields ? 'Y' : '',
      });
      // Encounter/Patient only; Process never had them. Legacy pre-checks both on every panel
      // switch (FocusRptOptions.vb:4343/4363/4405/4422).
      if (input.focusType === FocusDefnType.Encounter || input.focusType === FocusDefnType.Patient) {
        set.fields.push(
          {
            ...blank(FOCUS_FIELD_ID.printPatName, 'CheckBox', 'Print Patient Name'),
            defaultValue: (input.printPatientName ?? true) ? 'Y' : '',
          },
          {
            ...blank(FOCUS_FIELD_ID.inclMRN, 'CheckBox', 'Include MRN'),
            defaultValue: (input.printMRN ?? true) ? 'Y' : '',
          }
        );
      }
    }

    // User-defined fields + Summarize By come from the selected focus definition
    // (FocusRptOptions.vb:5172 UserFieldsPnlSetup). Entry reports have neither.
    if (input.focusDefn && input.reportType !== FocusStdRptType.Entry) {
      const sumByLabels: string[] = [];
      let nextId = USER_FIELD_ID_BASE;
      for (const crit of input.focusDefn.Criteria ?? []) {
        const label = crit.Criteria ?? '';
        const isDeact = label.includes('deact - ');
        if (!isDeact || input.includeDeact) {
          const code = (crit.CriteriaCode ?? '').substring(0, 2);
          if (SUM_BY_CODES.has(code)) {
            sumByLabels.push(label);
            set.sumByLocToStore[label] = crit.LocationToStore ?? '';
          }
        }
        if (isDeact && !input.includeDeact) continue;
        if (!crit.PatientExplorerDisplayField && !crit.ProcessFocusLookUpField) continue;
        nextId = this.pushUserField(set, crit, nextId, input);
      }

      const sumByItems = [...sumByLabels.map((l) => ({ key: l, text: l }))];
      set.fields.push(
        {
          ...blank(FOCUS_FIELD_ID.sumBy1, 'SelectSingleFromList', 'Primary Sort:'),
          selectItems: sumByItems,
          defaultValue: input.sumBy1 ?? '',
        },
        {
          ...blank(FOCUS_FIELD_ID.sumBy2, 'SelectSingleFromList', 'Secondary Sort:'),
          selectItems: sumByItems,
          defaultValue: input.sumBy2 ?? '',
        }
      );
    }

    return set;
  }

  /** One criterion → rendered field(s) + the BaseField(s) sent back to M.
   *  Faithful to FocusRptOptions.vb:5269-5509. Returns the next free field id. */
  private pushUserField(
    set: FocusFieldSet,
    crit: FocusCriteriaDefnCriteria,
    nextId: number,
    input: FocusOptionsInput
  ): number {
    const label = crit.Criteria ?? '';
    const tag = crit.LocationToStore ?? '';
    const validation = crit.ResponseValidation?.Name ?? '';

    const add = (fieldType: string, fieldLabel: string, baseType: string, newLine: boolean, extra: Partial<SubReportField> = {}) => {
      const id = String(nextId++);
      set.fields.push({ ...blank(id, fieldType, fieldLabel), newLine, ...extra });
      set.userFields.push({
        fieldId: id,
        baseField: { FieldID: 0, FieldType: baseType as BaseField['FieldType'], Label: fieldLabel, NewLine: newLine, Tag: tag },
      });
    };

    // NUMERIC / DATE / TIME are ranges: a label literal, then a From/To pair.
    const range = (renderType: string, baseType: string) => {
      set.fields.push({ ...blank(String(nextId++), 'Literal', label), newLine: false });
      add(renderType, 'From:', baseType, false);
      add(renderType, 'To:', baseType, true);
    };

    switch (validation) {
      case 'NUMERIC':
        // ponytail: rendered as text (legacy Numeric control) — no numeric-only validator yet.
        range('TextSingle', 'Numeric');
        break;
      case 'DATE':
        range('DateField', 'DateField');
        break;
      case 'TIME':
        range('TimeField', 'TimeField');
        break;
      case 'TEXT':
        add('TextMultiple', label, 'TextMultiple', true);
        break;
      case 'SELECT SINGLE':
      case 'DROP DOWN SINGLE SELECT': {
        // A single-select criterion is entered in a grid so more than one term can be picked.
        const dict = dictKey(crit.DictionaryNumber as string | undefined);
        const lookupId = dict ? undefined : this.dictLookupId(crit, input);
        add('SelectMultipleFromLookup', label, 'SelectMultipleFromLookup', true, {
          dictionary: dict ?? '',
          dictLookupId: lookupId,
          filter: crit.DictLUFilter || undefined,
        });
        const uf = set.userFields[set.userFields.length - 1];
        uf.baseField.Dictionary = (crit.DictionaryNumber as BaseField['Dictionary']) ?? undefined;
        uf.baseField.DictLookupID = lookupId;
        if (crit.DictLUFilter) uf.baseField.DictFilter = crit.DictLUFilter;
        break;
      }
      case 'YES/NO':
      case 'YES/NO/BLANK':
      case 'YES/NO/NA/BLANK':
      case 'YES/NO/UNKNOWN/BLANK': {
        const baseType = {
          'YES/NO': 'YesNo',
          'YES/NO/BLANK': 'YesNoBlank',
          'YES/NO/NA/BLANK': 'YesNoNABlank',
          'YES/NO/UNKNOWN/BLANK': 'YesNoUnknownBlank',
        }[validation] as string;
        add('SelectSingleFromList', label, baseType, true, { selectItems: YES_NO_OPTIONS[baseType] });
        break;
      }
      case 'RADIO GROUP': {
        const groups = crit.RadioGroups ?? [];
        add('SelectSingleFromList', label, 'RadioGroup', true, {
          selectItems: groups.map((g) => ({
            key: g.RadioButtonValue ?? '',
            text: g.RadioButtonLabel || g.RadioButtonValue || '',
          })),
        });
        set.userFields[set.userFields.length - 1].baseField.RadioGroups = groups;
        break;
      }
      case 'CHECKBOX':
        // Legacy builds a TrueFalseBlank and converts it to CheckBox before compile
        // (FocusRptOptions.vb:5804) — emit CheckBox directly.
        add('CheckBox', label, 'CheckBox', true);
        break;
      default:
        break;
    }
    return nextId;
  }

  /** System dictionaries have no enum entry — legacy composes a DictLookupID from the
   *  dictionary number, criteria code, focus OID and sub-criteria (FocusRptOptions.vb:5390). */
  private dictLookupId(crit: FocusCriteriaDefnCriteria, input: FocusOptionsInput): string {
    const dictNo = String(crit.DictionaryNo ?? '');
    const subs = crit.SubCriteria ?? [];
    if (subs.length > 0) {
      const oids = subs.map((s) => String(s.SubCriteria?.OID ?? '')).join('~');
      return `${dictNo}.${crit.CriteriaCode ?? ''}${input.focus?.OID ?? 0}.${oids}`;
    }
    return dictNo;
  }

  /** Current answers to the fixed part of the panel, so a rebuild (focus change, deactivated-terms
   *  toggle) can keep them. User-field answers are dropped — their criteria list just changed. */
  snapshot(form: FormGroup): Partial<FocusOptionsInput> {
    return {
      focus: (readValue(form, FOCUS_FIELD_ID.focus) as DictTerm) ?? null,
      // No-op for Patient/Process — their form has no Facility control, so readValue() returns null.
      facilities: (readValue(form, FOCUS_FIELD_ID.facility) as DictTerm[]) ?? [],
      reportType: (readValue(form, FOCUS_FIELD_ID.rptType) as FocusStdRptType) || undefined,
      startDate: formatDate(readValue(form, FOCUS_FIELD_ID.startDate)) || undefined,
      endDate: formatDate(readValue(form, FOCUS_FIELD_ID.endDate)) || undefined,
      encTypes: String(readValue(form, FOCUS_FIELD_ID.encTypes) ?? '') || undefined,
      completedOnly: readValue(form, FOCUS_FIELD_ID.completedOnly) === true,
      includeDeact: readValue(form, FOCUS_FIELD_ID.inclDeact) === true,
      // Undefined when the current panel has no such control, so the next one gets the legacy default.
      includeBlankFields: readFlag(form, FOCUS_FIELD_ID.blankResp),
      printPatientName: readFlag(form, FOCUS_FIELD_ID.printPatName),
      printMRN: readFlag(form, FOCUS_FIELD_ID.inclMRN),
      sumBy1: String(readValue(form, FOCUS_FIELD_ID.sumBy1) ?? ''),
      sumBy2: String(readValue(form, FOCUS_FIELD_ID.sumBy2) ?? ''),
      // Raw control values (not run through readValue()) — these controls already store the
      // exact row shape their formly type expects as a defaultValue, so round-tripping through
      // readValue()'s DictTerm coercion would just have to be undone again in buildFields().
      // Array.isArray guards against a present-but-non-array control value flowing through
      // unchecked into another field's defaultValue (the multiselect/multitext controls assume
      // an array and would throw, e.g. from *ngFor, on anything else).
      selectedBy: this.readSelectedBy(form) || undefined,
      encounterIds: rawRows(form, FOCUS_FIELD_ID.encounterIds),
      patients: rawRows(form, FOCUS_FIELD_ID.patients),
      focusIdRows: rawRows(form, FOCUS_FIELD_ID.focusIds),
    };
  }

  /** "Selected By" answer ('Patient' | 'FocusID' | ''). Entry reports only. */
  readSelectedBy(form: FormGroup): string {
    return String(readValue(form, FOCUS_FIELD_ID.selectedBy) ?? '');
  }

  /** First mandatory field left blank, or null when the panel is complete — see isFieldRequired for how Encounter/Patient/Focus ID become dynamically required based on "Selected By". */
  firstMissingMandatory(form: FormGroup, set: FocusFieldSet): string | null {
    const hasSelectedBy = set.fields.some((f) => f.fieldId === FOCUS_FIELD_ID.selectedBy);
    const selectedBy = hasSelectedBy ? this.readSelectedBy(form) : null;
    for (const field of set.fields) {
      if (field.fieldType === 'Literal') continue;
      if (!this.isFieldRequired(field, selectedBy)) continue;
      if (this.isFieldAnswerEmpty(form, field)) return field.label;
    }
    return null;
  }

  private isFieldRequired(field: SubReportField, selectedBy: string | null): boolean {
    if (selectedBy === null) return !!field.mandatory;
    switch (field.fieldId) {
      case FOCUS_FIELD_ID.patients:
        return selectedBy === SELECTED_BY.Patient;
      case FOCUS_FIELD_ID.encounterIds:
        return selectedBy === SELECTED_BY.Encounter;
      case FOCUS_FIELD_ID.focusIds:
        return selectedBy === SELECTED_BY.FocusID;
      default:
        return !!field.mandatory;
    }
  }

  /** TextMultiple rows are { value: string }, a shape readValue() can't unwrap — delegate to readFocusIds() instead. */
  private isFieldAnswerEmpty(form: FormGroup, field: SubReportField): boolean {
    if (field.fieldId === FOCUS_FIELD_ID.focusIds && field.fieldType === 'TextMultiple') {
      return this.readFocusIds(form).length === 0;
    }
    const value = readValue(form, field.fieldId);
    return Array.isArray(value) ? value.length === 0 : value == null || value === '';
  }

  /** Answered panel → FocusStdRpt (legacy FormDataSave, FocusRptOptions.vb:5800/6008/6196).
   *  `resolvedFocusIds` — OIDs resolved from the Entry-report Focus ID grid via resolveFocusIds(),
   *  merged in as a best-effort filter. Facilities only ever comes from Encounter's Facility grid. */
  buildPayload(
    form: FormGroup,
    set: FocusFieldSet,
    input: FocusOptionsInput,
    resolvedFocusIds?: FocusIdResolution['resolved']
  ): FocusStdRpt {
    const reportType = (readValue(form, FOCUS_FIELD_ID.rptType) as FocusStdRptType) || input.reportType;
    const sumBy1 = String(readValue(form, FOCUS_FIELD_ID.sumBy1) ?? '');
    const sumBy2 = String(readValue(form, FOCUS_FIELD_ID.sumBy2) ?? '');
    // Directly-picked patients/encounters (Selected By = Patient/Encounter) merge with any
    // Patients/Encounters resolved from the Focus ID list (Selected By = FocusID) — only one of
    // the two fields is answered at a time per focus type.
    const directPatients = ((readValue(form, FOCUS_FIELD_ID.patients) as DictTerm[]) ?? [])
      .map((p) => p.OID)
      .filter((oid): oid is number => !!oid);
    const patients = [...new Set([...(resolvedFocusIds?.Patients ?? []), ...directPatients])];
    const directEncounters = ((readValue(form, FOCUS_FIELD_ID.encounterIds) as DictTerm[]) ?? [])
      .map((e) => e.OID)
      .filter((oid): oid is number => !!oid);
    const encounters = [...new Set([...(resolvedFocusIds?.Encounters ?? []), ...directEncounters])];
    // Process/Entry's Focus ID is a ProcessFocusLookup multi-select (its own dedicated search
    // API, no async OID-resolve step) — its picks land here directly, keyed by Episode OID
    // (cm-core-processlookup's own openFocus() flow keys off the same EpisodeOID). Encounter and
    // Patient's Focus ID field is the typed TextMultiple list instead, whose rows have no OID,
    // so this reads as empty for them — harmless.
    const directFocusEntries = ((readValue(form, FOCUS_FIELD_ID.focusIds) as DictTerm[]) ?? [])
      .map((f) => f.OID)
      .filter((oid): oid is number => !!oid);
    const episodes = [...new Set([...(resolvedFocusIds?.Episodes ?? []), ...directFocusEntries])];

    return {
      CrystalReportName: this.crystalReportName(input.focusType, reportType),
      FocusType: input.focusType,
      ReportType: reportType,
      Focus: (readValue(form, FOCUS_FIELD_ID.focus) as DictTerm) ?? { OID: 0, Name: '', Code: '' },
      // No-op for Patient/Process — their form has no Facility control, so readValue() returns null.
      Facilities: (readValue(form, FOCUS_FIELD_ID.facility) as DictTerm[]) ?? [],
      FocusStartDate: formatDate(readValue(form, FOCUS_FIELD_ID.startDate)),
      FocusEndDate: formatDate(readValue(form, FOCUS_FIELD_ID.endDate)),
      EncounterTypes: String(readValue(form, FOCUS_FIELD_ID.encTypes) ?? ''),
      CompletedOnly: readValue(form, FOCUS_FIELD_ID.completedOnly) === true,
      IncludeDeacTerms: readValue(form, FOCUS_FIELD_ID.inclDeact) === true,
      // False on panels without the control — legacy leaves them unset there too.
      IncludeBlankFields: readValue(form, FOCUS_FIELD_ID.blankResp) === true,
      PrintPatientName: readValue(form, FOCUS_FIELD_ID.printPatName) === true,
      PrintMRN: readValue(form, FOCUS_FIELD_ID.inclMRN) === true,
      PrimarySummaryBy: sumBy1,
      PrimaryLocToStore: set.sumByLocToStore[sumBy1] ?? '',
      SecondarySummaryBy: sumBy2,
      SecondaryLocToStore: set.sumByLocToStore[sumBy2] ?? '',
      UserFields: set.userFields.map((uf) => ({
        ...uf.baseField,
        Values: userFieldValues(uf.baseField, readValue(form, uf.fieldId)),
      })),
      UserOID: input.userOid,
      Patients: patients,
      Encounters: encounters,
      Episodes: episodes,
      Providers: resolvedFocusIds?.Providers ?? [],
      Organizations: resolvedFocusIds?.Organizations ?? [],
    };
  }

  /** Legacy's two-variant "not found" message (FocusRptOptions.vb:4962-4970,
   *  GetPatientEncounterFromFocusID) — "does not exist in <FocusName> focus." when a specific
   *  Focus is selected, or the generic "does not match any <level> focus." when it isn't
   *  (defensive only — Focus is mandatory before the Angular Focus ID field is reachable, so
   *  focusName is expected to always be set here). */
  focusIdNotFoundMessage(id: string, focusName: string | undefined, focusType: FocusDefnType): string {
    if (focusName) {
      return `Focus ID - ${id} does not exist in ${focusName} focus.`;
    }
    const level = focusType === FocusDefnType.Patient ? 'patient level' : 'encounter level';
    return `Focus ID - ${id} does not match any ${level} focus.`;
  }

  /** Process's own "not found" message — a distinct string from focusIdNotFoundMessage() above
   *  (note "process." not "focus."). Legacy's Process Focus ID doesn't go through
   *  GetPatientEncounterFromFocusID at all: a typed id that doesn't resolve directly falls
   *  through to the ProcessFocusEpisodeLookup dialog, whose own FindItemWithID is where this
   *  exact text lives (ProcessFocusEpisodeLookup.vb:2623/2631 — the FocusOID>0 branches; Focus is
   *  mandatory before Angular's Process Focus ID field is reachable, so the FocusOID=0 variant at
   *  :2629, "Focus ID - <id> does not exist.", is dead code here and intentionally not ported). */
  processFocusIdNotFoundMessage(id: string, focusName: string): string {
    if (focusName) {
      return `Focus ID - ${id} does not exist in ${focusName} process.`;
    }
    return `Focus ID - ${id} does not exist.`;
  }

  /** Extracts the raw Focus ID from a row's current text — either the bare typed id, or, once a
   *  successful validation has enriched the row to match legacy's `grd.CurrentText(0, nRow) =
   *  sPat` (FocusRptOptions.vb:4958), the trailing "(<FocusID>)" that label always ends with
   *  (`composeFocusIdLabel()`). There is no hidden per-row OID slot the way legacy's grid has, so
   *  re-deriving the id from the visible text is how re-validation/Compile keep working after
   *  the display has been enriched. */
  extractFocusId(value: string): string {
    const trimmed = value?.trim() ?? '';
    const match = trimmed.match(/\(([^()]+)\)\s*$/);
    return (match ? match[1].trim() : trimmed) || trimmed;
  }

  /** Non-empty, trimmed row values typed into the Entry-report Focus ID grid — see
   *  extractFocusId() for why a row that's already been display-enriched still yields its raw id.
   *  cm-formly-multitext stores rows as { value: string }[] (see standard-report-tab.component.ts). */
  readFocusIds(form: FormGroup): string[] {
    const ctrl = form.get(fkey(FOCUS_FIELD_ID.focusIds));
    const rows = (ctrl?.value as { value?: string }[]) ?? [];
    return rows
      .map((row) => (row?.value ? this.extractFocusId(row.value) : ''))
      .filter((value): value is string => !!value);
  }

  /** Resolves typed Focus IDs (e.g. "26-531") to OIDs via the same lookup the "Focus lookup"
   *  modal uses (focusLookupByIDAllTypes), validate-only. Which FocusStdRpt bucket(s) each
   *  resolved OID belongs in is unverified against the legacy M routine — every non-zero OID
   *  on the result is added to its matching bucket rather than guessing a single one.
   *  `focusType` (the selected sub-report) is sent as FocusType so the lookup only resolves ids
   *  of that focus type; an id of another type comes back unresolved and is reported as not found.
   *  `focusOID` (the selected Focus) additionally rejects ids that belong to a different focus. */
  resolveFocusIds(ids: string[], focusType?: FocusDefnType, focusOID?: number): Observable<FocusIdResolution> {
    if (!ids.length) return of({ resolved: {}, notFound: [] });
    return forkJoin(
      ids.map((id) =>
        this.focusService.findFocusID(id, true, true, focusType).pipe(
          map((result) => ({ id, result })),
          catchError(() => of({ id, result: null as FocusLookupByIDAllTypesResult | null }))
        )
      )
    ).pipe(
      map((entries) => {
        const resolution: FocusIdResolution = { resolved: {}, notFound: [] };
        const buckets: { bucket: FocusIdBucket; key: keyof FocusLookupByIDAllTypesResult }[] = [
          { bucket: 'Patients', key: 'PatientOID' },
          { bucket: 'Encounters', key: 'EncounterOID' },
          { bucket: 'Episodes', key: 'EpisodeOID' },
          { bucket: 'Providers', key: 'ProviderOID' },
        ];
        for (const { id, result } of entries) {
          if (!this.isInSelectedFocus(result, focusOID)) {
            resolution.notFound.push(id);
            continue;
          }
          for (const { bucket, key } of buckets) {
            const oid = result[key] as number | undefined;
            if (!oid) continue;
            const list = (resolution.resolved[bucket] ??= []);
            if (!list.includes(oid)) list.push(oid);
          }
          if (result.OrganizationOID && result.OrganizationName) {
            const orgs = (resolution.resolved.Organizations ??= []);
            if (!orgs.some((o) => o.OID === result.OrganizationOID)) orgs.push(result.OrganizationName);
          }
        }
        return resolution;
      })
    );
  }

  /** On-change validation for one or more typed Focus IDs — the same call sequence legacy's
   *  GetPatientEncounterFromFocusID runs (FocusRptOptions.vb:4899-4978): FocusLookupByID
   *  (`findFocusID`) to resolve the id, then — only when it resolves to a patient subject —
   *  PatDemographicsGet (`patientService.getPatDemo`) both to build the confirmation label legacy
   *  writes back into the grid cell (`sPat`, `:4949-4958`) and, for Encounter, to run the
   *  Facility-chosen check against the resolved encounter's facility (`FacilityOK`, `:4925-4936`)
   *  — `chosenFacilityOIDs` is the Encounter panel's own Facility grid answer. Unlike
   *  `resolveFocusIds()`, this keeps the per-id association instead of bucketing OIDs, since the
   *  demographics call and the label/warning it produces are per-id. */
  validateFocusIdsWithDemographics(
    ids: string[],
    focusType: FocusDefnType,
    chosenFacilityOIDs: number[] = [],
    focusOID?: number
  ): Observable<FocusIdValidation[]> {
    if (!ids.length) return of<FocusIdValidation[]>([]);
    return forkJoin(
      ids.map((id) =>
        this.focusService.findFocusID(id, true, true, focusType).pipe(
          switchMap((result) => {
            if (!this.isInSelectedFocus(result, focusOID)) return of<FocusIdValidation>({ id, found: false });
            const patientOID = result.PatientOID ?? 0;
            if (!patientOID) return of<FocusIdValidation>({ id, found: true });
            return this.patientService.getPatDemo(patientOID, result.EncounterOID ?? 0).pipe(
              map((demo) => {
                const displayLabel = this.composeFocusIdLabel(id, result, demo, focusType);
                const facility = demo?.Info?.EncFacility;
                const facilityWarning =
                  focusType === FocusDefnType.Encounter && facility?.OID && !chosenFacilityOIDs.includes(facility.OID)
                    ? { facilityName: facility.Name ?? '' }
                    : undefined;
                return { id, found: true, displayLabel, facilityWarning };
              }),
              catchError(() => of<FocusIdValidation>({ id, found: true }))
            );
          }),
          catchError(() => of<FocusIdValidation>({ id, found: false }))
        )
      )
    );
  }

  /** Legacy's Facility-not-chosen confirmation text verbatim (FocusRptOptions.vb:4929-4931). */
  focusIdFacilityWarningMessage(id: string, facilityName: string): string {
    return (
      `Facility (${facilityName}) for encounter in focus data referenced by Focus ID - ${id} is not a chosen facility.` +
      `<br>Focus data for these encounters will not appear on report.<br><br>Continue?`
    );
  }

  /** "<Date> <Name> (<FocusID>)" for Encounter, "<PatientID2> <Name> (<FocusID>)" for Patient —
   *  FocusRptOptions.vb:4949-4958. `result.FocusID` stands in for legacy's `lu.Number`
   *  (the WebAPI result carries no separate "Number" field); falls back to the typed id. */
  private composeFocusIdLabel(
    id: string,
    result: FocusLookupByIDAllTypesResult,
    demo: PatDemographics,
    focusType: FocusDefnType
  ): string {
    const info = demo?.Info;
    const focusNumber = result.FocusID || id;
    let label = `${info?.Name ?? ''} (${focusNumber})`.trim();
    if (focusType === FocusDefnType.Encounter && info?.EncStartDate) {
      label = `${info.EncStartDate} ${label}`;
    } else if (focusType === FocusDefnType.Patient && info?.PatientID2) {
      label = `${info.PatientID2} ${label}`;
    }
    return label.trim();
  }
}
