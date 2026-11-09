import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import { ReportAutoViewResults } from 'src/cm-services/reporting/reporting.service';
import { ReportItemType, SectionName } from './report-canvas-data';

/**
 * Export / Auto view / Compile rules (§6 Phase 12) — legacy `SQLReporting/ReporTrack.vb`, `Reporting/DelimiterAsk.vb`
 * and `SQLReporting/PageLayout.vb`, as pure functions. Legacy paths are relative to `grc-cm-application-midasplus`.
 */

/** The compile viewer's output keys → the compile pipeline's devices (the same map User Report Processing uses). */
export type CompileOutput = 'gen' | 'excel' | 'text';
export const COMPILE_OUTPUT_DEVICE: Readonly<Record<CompileOutput, string>> = {
  gen: 'Standard Window',
  excel: 'Excel',
  text: 'File',
};

// System-managed email/fax routing fields excluded from the Details field count (ReporTrack.vb:8588-8595).
const SYSTEM_FIELD_PREFIXES = [
  'EMailSend_', 'FaxSend_', 'FaxSendTo_',
  'SendFormat_', 'SendFormatEMail_', 'SendFormatFax_', 'SendFormatFaxTo_',
];

/** `CheckFields()` port (ReporTrack.vb:8584-8605): true when the Details section has at least one SqlDataField
 *  or FormulaField that is not a system routing field. */
export const hasDetailField = (report: ReporTrackReport): boolean => {
  const items = report?.ReportItems ?? [];
  const details = items.find(
    (i) => i.Type === ReportItemType.Section && i.SectionName === SectionName.Details
  );
  if (!details) return false;
  return items.some(
    (i) =>
      i.ContainerReportItemOID === details.OID &&
      (i.Type === ReportItemType.SqlDataField || i.Type === ReportItemType.FormulaField) &&
      !SYSTEM_FIELD_PREFIXES.some((pfx) => (i.DisplayName ?? '').startsWith(pfx))
  );
};

/**
 * R-10 — an unfiltered compile over a production table may not finish in useful time. A WARNING, never a block
 * (legacy does not block). Groups alone are not criteria.
 */
export const hasSelectionCriteria = (report: ReporTrackReport): boolean =>
  (report?.Parameters ?? []).some((p) => p?.ParameterType !== 'ParameterGroup');

export const NO_CRITERIA_WARNING =
  'This report has no record selection criteria, so it will read every record in its data sources and may take a long time to compile.\nDo you want to compile it anyway?';

/** Legacy "Export to File" delimiter choices (`DelimiterAsk.vb:112-168`, `:219-235`); Tab is the default. */
export const FILE_DELIMITERS = [
  { key: 'tab', text: 'Tab', value: '\t' },
  { key: 'semicolon', text: 'Semicolon', value: ';' },
  { key: 'comma', text: 'Comma', value: ',' },
  { key: 'space', text: 'Space', value: ' ' },
  { key: 'other', text: 'Other', value: '' },
] as const;
export type FileDelimiterKey = (typeof FILE_DELIMITERS)[number]['key'];
/** `txtOtherDelimiter.MaxLength = 3` (`DelimiterAsk.vb:121`). A number is a fixed column width (`Report_ReporTrack.vb:1918`). */
export const OTHER_DELIMITER_MAX_LENGTH = 3;

/** The delimiter legacy sends — "Other" is right-trimmed (`RTrim(txtOtherDelimiter.Text)`, `:231`). */
export const resolveDelimiter = (key: FileDelimiterKey, other: string): string =>
  key === 'other' ? (other ?? '').replace(/\s+$/, '') : (FILE_DELIMITERS.find((d) => d.key === key)?.value ?? '\t');

/** Preview entry count: legacy's sample size is 0 (no limit) or 2–1000; 1 alone is invalid
 *  (`PageLayout.vb:319`, `:328`, `:1532-1540` — "must be zero or a number greater than one"). */
export const PREVIEW_COUNT_MIN = 0;
export const PREVIEW_COUNT_MAX = 1000;
export const PREVIEW_COUNT_DEFAULT = 10;

export const isPreviewCountValid = (value: number): boolean =>
  Number.isInteger(value) && value !== 1 && value >= PREVIEW_COUNT_MIN && value <= PREVIEW_COUNT_MAX;

export const previewCountError = (value: number): string =>
  isPreviewCountValid(value)
    ? ''
    : `Enter 0 (no limit) or a whole number from 2 to ${PREVIEW_COUNT_MAX}.`;

/** The name-length rule behind legacy's `btnView.Enabled` (`ReporTrack.vb:7512-7520`, `:8512-8517`). */
export const autoViewNameTooLong = (name: string): boolean => {
  const value = name ?? '';
  return value.endsWith('_VIEW') ? value.length > 25 : value.length > 20;
};

/**
 * Why Auto view is unavailable, or `''` — the design's three reasons (only Report definitions reach this editor)
 * plus legacy's own name-length rule. The view is built from the SAVED record (`ReporTrackViewBuild(mobjReport.OID)`),
 * so unsaved changes would not be in it.
 */
export const autoViewBlockReason = (report: ReporTrackReport, dirty: boolean): string => {
  if (!((report?.OID ?? 0) > 0)) {
    return 'Save the report first';
  }
  if (dirty) {
    return 'Save your changes to enable';
  }
  if (autoViewNameTooLong(report?.Name ?? '')) {
    return 'The report name is too long for an auto view (20 characters, or 25 when it ends in _VIEW)';
  }
  return '';
};

/**
 * Legacy's result message (`btnView_Click`, `ReporTrack.vb:6293-6336`), composed verbatim from the per-status
 * results — including legacy's overwrite (not append) of the SQL and associated-name messages, and the list of
 * data fields whose column label is empty.
 */
export const autoViewMessage = (results: ReportAutoViewResults, report: ReporTrackReport): { message: string; isError: boolean } => {
  let success = '';
  let alias = '';
  let sql = '';
  let assoc = '';
  let errors = 0;
  const items = report?.ReportItems ?? [];
  (results?.ViewResult ?? []).forEach((result) => {
    switch (result?.BuildViewStatus) {
      case 'Success':
        success = result.Message ?? '';
        break;
      case 'AssociatedViewName_Error':
        assoc = `${result.Message ?? ''}\nContact your System Manager.`;
        errors += 1;
        break;
      case 'SQL_Error':
        sql = `${result.Message ?? ''}\n\nContact your System Manager.\n`;
        errors += 1;
        break;
      case 'Empty': {
        const empty = items
          .filter((i) => i.Type === ReportItemType.Label && ['', ' ', '_'].includes(i.DisplayName ?? ''))
          .map((label) => items.find((d) => d.OID === label.AssociatedReportItemOID)?.DisplayName ?? '')
          .map((name) => `     ${name}\n`)
          .join('');
        alias = `${alias}\n${result.Message ?? ''}\n${empty}\n`;
        errors += 1;
        break;
      }
      case 'Duplicate':
      case 'Length':
        alias = `${alias}${result.Message ?? ''}\n`;
        errors += 1;
        break;
      default:
        break;
    }
  });
  if (errors > 0) {
    return { message: `The following problem(s) occurred: \n${alias}${sql}${assoc}`, isError: true };
  }
  return { message: success, isError: false };
};

/** A definition file's download name — the server's name without the transport `.gz`. */
export const definitionFileName = (fileName: string, reportName: string, mode: 0 | 1): string => {
  const name = (fileName ?? '').replace(/\.gz$/i, '');
  return name || `${reportName || 'Report'}_${mode === 0 ? 'Basic' : 'Extended'}_Definition.txt`;
};

/** Base64 → bytes (E10 `Content`). */
export const base64ToBytes = (base64: string): Uint8Array<ArrayBuffer> => {
  const binary = atob(base64 ?? '');
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};
