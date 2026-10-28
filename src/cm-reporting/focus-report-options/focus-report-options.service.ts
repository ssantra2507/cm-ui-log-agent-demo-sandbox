import { Injectable } from '@angular/core';
import { FormGroup, UntypedFormArray } from '@angular/forms';
import {
  BaseField,
  DictTerm,
  FocusCriteriaDefn,
  FocusCriteriaDefnCriteria,
  FocusDefnType,
  FocusStdRpt,
  FocusStdRptType,
} from 'projects/cm-midas-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { SubReportField } from 'src/cm-services/reporting/report.service';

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
} as const;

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
  facilities?: DictTerm[];
  startDate?: string;
  endDate?: string;
  encTypes?: string;
  completedOnly?: boolean;
  includeDeact?: boolean;
  primaryFacility?: DictTerm | null;
  focusDefn?: FocusCriteriaDefn | null;
  sumBy1?: string;
  sumBy2?: string;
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
@Injectable({ providedIn: 'root' })
export class FocusReportOptionsService {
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
      },
      {
        ...blank(FOCUS_FIELD_ID.facility, 'SelectMultipleFromLookup', 'Facility:'),
        mandatory: true,
        dictionary: 'Facilities',
        filter: 'FacilitiesForUser',
        filterParameter: 'R',
      },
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
      },
      {
        ...blank(FOCUS_FIELD_ID.encTypes, 'TextSingle', 'Encounter Types to Include (I,O,E,S,P):'),
        validationCode: 'Enc Types',
        defaultValue: input.encTypes ?? 'I,O,E,S,P',
      },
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

    if (facilities.length) {
      set.multiDefaults[fkey(FOCUS_FIELD_ID.facility)] = facilities.map((f) => ({ Name: f, NameName: f.Name ?? '' }));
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

      const sumByItems = [{ key: '', text: '' }, ...sumByLabels.map((l) => ({ key: l, text: l }))];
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
      facilities: (readValue(form, FOCUS_FIELD_ID.facility) as DictTerm[]) ?? [],
      reportType: (readValue(form, FOCUS_FIELD_ID.rptType) as FocusStdRptType) || undefined,
      startDate: formatDate(readValue(form, FOCUS_FIELD_ID.startDate)) || undefined,
      endDate: formatDate(readValue(form, FOCUS_FIELD_ID.endDate)) || undefined,
      encTypes: String(readValue(form, FOCUS_FIELD_ID.encTypes) ?? '') || undefined,
      completedOnly: readValue(form, FOCUS_FIELD_ID.completedOnly) === true,
      includeDeact: readValue(form, FOCUS_FIELD_ID.inclDeact) === true,
      sumBy1: String(readValue(form, FOCUS_FIELD_ID.sumBy1) ?? ''),
      sumBy2: String(readValue(form, FOCUS_FIELD_ID.sumBy2) ?? ''),
    };
  }

  /** First mandatory field left blank, or null when the panel is complete. */
  firstMissingMandatory(form: FormGroup, set: FocusFieldSet): string | null {
    for (const field of set.fields) {
      if (!field.mandatory || field.fieldType === 'Literal') continue;
      const value = readValue(form, field.fieldId);
      const empty = Array.isArray(value) ? value.length === 0 : value == null || value === '';
      if (empty) return field.label;
    }
    return null;
  }

  /** Answered panel → FocusStdRpt (legacy FormDataSave, FocusRptOptions.vb:5800/6008/6196). */
  buildPayload(form: FormGroup, set: FocusFieldSet, input: FocusOptionsInput): FocusStdRpt {
    const reportType = (readValue(form, FOCUS_FIELD_ID.rptType) as FocusStdRptType) || input.reportType;
    const sumBy1 = String(readValue(form, FOCUS_FIELD_ID.sumBy1) ?? '');
    const sumBy2 = String(readValue(form, FOCUS_FIELD_ID.sumBy2) ?? '');

    return {
      CrystalReportName: this.crystalReportName(input.focusType, reportType),
      FocusType: input.focusType,
      ReportType: reportType,
      Focus: (readValue(form, FOCUS_FIELD_ID.focus) as DictTerm) ?? { OID: 0, Name: '', Code: '' },
      Facilities: (readValue(form, FOCUS_FIELD_ID.facility) as DictTerm[]) ?? [],
      FocusStartDate: formatDate(readValue(form, FOCUS_FIELD_ID.startDate)),
      FocusEndDate: formatDate(readValue(form, FOCUS_FIELD_ID.endDate)),
      EncounterTypes: String(readValue(form, FOCUS_FIELD_ID.encTypes) ?? ''),
      CompletedOnly: readValue(form, FOCUS_FIELD_ID.completedOnly) === true,
      IncludeDeacTerms: readValue(form, FOCUS_FIELD_ID.inclDeact) === true,
      PrimarySummaryBy: sumBy1,
      PrimaryLocToStore: set.sumByLocToStore[sumBy1] ?? '',
      SecondarySummaryBy: sumBy2,
      SecondaryLocToStore: set.sumByLocToStore[sumBy2] ?? '',
      UserFields: set.userFields.map((uf) => ({
        ...uf.baseField,
        Values: userFieldValues(uf.baseField, readValue(form, uf.fieldId)),
      })),
      UserOID: input.userOid,
    };
  }
}
