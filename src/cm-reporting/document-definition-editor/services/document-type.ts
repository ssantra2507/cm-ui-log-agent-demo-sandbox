/** `ReporTrack_ReportType` for documents, by NUMBER (`Globals/ServerClasses.vb:13472-13479`). */
export enum DocumentStyle {
  WordDocument = 2,
  WordEnvelope = 3,
  WordLabels = 4,
  WordListing = 5,
}

/** Name-gate radio options; key is the stringified `ReportStyle` (`ReportName.vb:124`, `:131`). */
export const DOCUMENT_TYPE_OPTIONS: readonly { key: string; text: string }[] = [
  { key: '2', text: 'Word Document' },
  { key: '3', text: 'Envelope' },
  { key: '4', text: 'Labels' },
  { key: '5', text: 'Word listing (directory)' },
];

/** Type chip text per style. */
export const DOCUMENT_TYPE_LABEL: Readonly<Record<DocumentStyle, string>> = {
  [DocumentStyle.WordDocument]: 'Word Document',
  [DocumentStyle.WordEnvelope]: 'Envelope',
  [DocumentStyle.WordLabels]: 'Labels',
  [DocumentStyle.WordListing]: 'Word listing (directory)',
};

/** `ReportDefinitionType` numbering (`Reporting/Report_ReporTrack.vb:119-127`) — NOT the ReportStyle numbering. */
export const DEFINITION_MODE: Readonly<Record<DocumentStyle, number>> = {
  [DocumentStyle.WordDocument]: 3,
  [DocumentStyle.WordEnvelope]: 5,
  [DocumentStyle.WordLabels]: 4,
  [DocumentStyle.WordListing]: 6,
};

/** True for the four document styles (2-5). */
export const isDocumentStyle = (style: number): style is DocumentStyle => style >= 2 && style <= 5;

/** Generate ▾ item texts per type (user directive, spec §9.11). */
export const GENERATE_LABELS: Readonly<Record<DocumentStyle, { generate: string; definition: string }>> = {
  [DocumentStyle.WordDocument]: { generate: 'Word Document', definition: 'Word Document definition' },
  [DocumentStyle.WordEnvelope]: { generate: 'Envelope', definition: 'Envelope definition' },
  [DocumentStyle.WordLabels]: { generate: 'Labels', definition: 'Labels definition' },
  [DocumentStyle.WordListing]: { generate: 'Listing', definition: 'Listing definition' },
};

/** Legacy guard noun per type (`ReporTrack.vb:8057-8066`). */
export const FIELD_GUARD_NOUN: Readonly<Record<DocumentStyle, string>> = {
  [DocumentStyle.WordDocument]: 'document',
  [DocumentStyle.WordEnvelope]: 'envelope',
  [DocumentStyle.WordLabels]: 'label',
  [DocumentStyle.WordListing]: 'listing',
};

/** Per-type visibility (spec §9.28; `ReporTrack.vb:6957`, `:6978-7012`). */
export interface DocumentTypeVisibility {
  displayFields: boolean;
  headerFooter: boolean;
  labelOptions: boolean;
  envelopeOptions: boolean;
  /** Data / formula fields refused while the cursor is in a header or footer (U-6). */
  rejectDataInHeaderFooter: boolean;
  /** `_COL` fields refused (U-7, listing only). */
  refuseCollections: boolean;
  /** `_COL` fields allowed with the WinForms warning (U-7). */
  warnCollections: boolean;
  /** DevExpress Page Layout tab removed (U-10). */
  hidePageLayout: boolean;
}

export const documentTypeVisibility = (style: number): DocumentTypeVisibility => ({
  displayFields: style === DocumentStyle.WordDocument,
  headerFooter: style === DocumentStyle.WordDocument || style === DocumentStyle.WordListing,
  labelOptions: style === DocumentStyle.WordLabels,
  envelopeOptions: style === DocumentStyle.WordEnvelope,
  rejectDataInHeaderFooter: style === DocumentStyle.WordListing,
  refuseCollections: style === DocumentStyle.WordListing,
  warnCollections: style === DocumentStyle.WordEnvelope || style === DocumentStyle.WordLabels,
  hidePageLayout: style === DocumentStyle.WordEnvelope || style === DocumentStyle.WordLabels,
});

/** Legacy refusal texts (`ReporTrack.vb:4234-4239`, `:3957-3960`) and the narrowed U-7 listing text (Q-17). */
export const DATA_FIELD_HEADER_REFUSAL = 'Data fields cannot be placed in headers or footers of listing documents.';
export const FORMULA_FIELD_HEADER_REFUSAL = 'Formula fields cannot be placed in headers or footers of listing documents.';
export const COLLECTION_LISTING_REFUSAL = 'Collection or comment fields can\'t be placed on listings.';
export const COLLECTION_WINFORMS_WARNING =
  'This document contains collection or comment fields. It will generate correctly here, but the MIDAS+ desktop client cannot generate it correctly.';
