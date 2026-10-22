import {
  SqlccCollection,
  SqlccCollSummary,
  SqlccColumn,
  SqlccField,
  SqlccLookupTerm,
} from 'src/cm-services/reporting/reporting.service';

/**
 * Column Collection rules — legacy `SQLReporting/ColumnCollections.vb`.
 *
 * Pure functions only, so the name normalisation and validation can be tested without the modal.
 */

/** `dicCollectionName.maxLength = 26` (`ColumnCollections.vb:659`) — 26 + `_COL` fits a 30-char identifier. */
export const COLLECTION_NAME_MAX_LENGTH = 26;

/** The suffix every collection name carries. Appended by the CALLER, not the dialog (`FormulaLibrary.vb:1455-1456`). */
export const COLLECTION_NAME_SUFFIX = '_COL';

/** `dicCollectionName_Validating` (`ColumnCollections.vb:963`). Double space is legacy's, kept verbatim. */
export const COLLECTION_NAME_INVALID_MESSAGE = 'Invalid Name.  Entered name must begin with a letter.';

/** `MandatoryValidator.vb:243-246` applied to each label, minus the colon. */
export const COLLECTION_NAME_REQUIRED_MESSAGE =
  'You must make an entry in the Collection Name field before data can be saved.';
export const COLLECTION_PARENT_REQUIRED_MESSAGE =
  'You must make an entry in the Parent Table field before data can be saved.';
export const COLLECTION_CHILD_REQUIRED_MESSAGE =
  'You must make an entry in the Child Table field before data can be saved.';

/** `Utilities.DuplicateColumnValueCheck` (`Utilities.vb:819-837`), rendered for the "Data Column" column. */
export const duplicateColumnMessage = (value: string): string => {
  return `You may only enter one ${value} in the Data Column column.`;
}

/** New-collection warning, shown BEFORE the save because it rebuilds the SQL table (`ColumnCollections.vb:695-697`). */
export const collectionRebuildMessage = (name: string): string => {
  return `Adding new collection ${name}.  This may take a few minutes to rebuild the SQL table.`;
}

/** Save failure (`ColumnCollections.vb:707-710`). */
export const collectionSaveFailedMessage = (name: string, error: string): string => {
  return `${name} has not been saved.\n(${error})`;
}

/** Delete confirmation (`FormulaLibrary.vb:1331-1333`). Double space is legacy's. */
export const collectionDeleteMessage = (name: string): string => {
  return `${name} will be deleted.  Rebuilding the SQL Table may take a few minutes.`;
}

/**
 * Same gate a formula's delete already has (`canDeleteFormula`, `formula-rules.ts`) — legacy's own
 * collection delete branch has none (`FormulaLibrary.vb:1327-1348`, any in-use refusal comes from the
 * server), but disabling the row here keeps the two kinds consistent instead of only catching this one
 * after the fact.
 */
export const canDeleteCollection = (collection: SqlccCollSummary, usedByCurrentReport: boolean): boolean =>
  !usedByCurrentReport && !(collection?.CollectionUsedBy ?? '').trim();

/**
 * The characters legacy substitutes in a collection name (`dicCollectionName_BeforeLookup`,
 * `ColumnCollections.vb:580`).
 *
 * Legacy tests `IndexOf(sChar) > 0`, not `>= 0`, so the character at index 0 — the leading `~` — is NOT
 * substituted. That is a legacy defect, and it is NOT reproduced here: a `~` in a SQL identifier is the
 * thing the substitution exists to prevent, so letting it through would be carrying a bug forward for its
 * own sake. Everything else about the transform is faithful.
 */
const SUBSTITUTED_CHARACTERS = '~`@#$%^&*()-{};\':"/<>,.=|\\!?';

/**
 * Legacy's name transform: illegal characters and whitespace become `_`, then the whole thing is
 * upper-cased (`ColumnCollections.vb:574-592`, plus the second pass at `:782-795`).
 *
 * A leading `/` or `?` is exempt in legacy because those are the MIDAS+ lookup/help trigger characters in a
 * WinForms DictLookup. There is no such trigger here, so the exemption is dropped — it would only let an
 * illegal character through on a web form.
 */
export const normalizeCollectionName = (value: string): string => {
  return Array.from(value ?? '')
    .map((character) => {
      const illegal = SUBSTITUTED_CHARACTERS.includes(character);
      const whitespace = character.trim() === '' && character !== '\t';
      return (illegal || whitespace ? '_' : character).toUpperCase();
    })
    .join('');
}

/** `Regex.IsMatch(sInput, "^[A-Za-z]")` (`ColumnCollections.vb:961`). Empty is allowed here; required-ness is separate. */
export const collectionNameStartsWithLetter = (value: string): boolean => {
  const trimmed = (value ?? '').trim();
  return !trimmed || /^[A-Za-z]/.test(trimmed);
}

/**
 * Does this data column carry indirect fields? Legacy shows the second grid only for a LINK column — name
 * ends with `...` for CSQL, `_LNK` for KB (`ColumnCollections.vb:822`).
 */
export const isLinkColumn = (name: string, reportSqlType: string): boolean => {
  const value = name ?? '';
  return value.endsWith('...') || (reportSqlType === 'KB' && value.endsWith('_LNK'));
}

/** The stem shown as the indirect grid's heading — the name before the link marker (`ColumnCollections.vb:828`). */
export const linkColumnStem = (name: string, reportSqlType: string): string => {
  const value = name ?? '';
  if (reportSqlType === 'KB' && value.endsWith('_LNK')) {
    return value.slice(0, -4);
  }
  return value.endsWith('...') ? value.slice(0, -3) : value;
}

/** Validation at save, in legacy's own order: mandatory fields first, then the grid. */
export const validateCollection = (draft: {
  name: string;
  parent: SqlccLookupTerm | null;
  child: SqlccLookupTerm | null;
}): string => {
  if (!draft.parent?.name) {
    return COLLECTION_PARENT_REQUIRED_MESSAGE;
  }
  // Mandatory only once a parent has been chosen (`ColumnCollections.vb:521` flips it on).
  if (!draft.child?.name) {
    return COLLECTION_CHILD_REQUIRED_MESSAGE;
  }
  const name = (draft.name ?? '').trim();
  if (!name) {
    return COLLECTION_NAME_REQUIRED_MESSAGE;
  }
  if (!collectionNameStartsWithLetter(name)) {
    return COLLECTION_NAME_INVALID_MESSAGE;
  }
  return '';
}

/**
 * Build the save payload exactly as legacy's `FormDataSave` does (`ColumnCollections.vb:671-739`).
 *
 * Two details that matter:
 *  - `Name` carries NO `_COL` suffix. The server applies it; legacy only patches its own in-memory copy
 *    afterwards, and does so AFTER the Set has already run (`FormulaLibrary.vb:1455-1456`).
 *  - For a non-KB report, `Fields` is stripped from every column that is not a link column
 *    (`ColumnCollections.vb:699-703`). Sending them would persist indirect fields against a column that
 *    cannot have any.
 */
export const buildCollectionPayload = (draft: {
  oid: number;
  name: string;
  parent: SqlccLookupTerm | null;
  child: SqlccLookupTerm | null;
  columns: { column: SqlccLookupTerm; fields: SqlccLookupTerm[] }[];
  lockId: number;
  reportSqlType: string;
}): SqlccCollection => {
  const columns: SqlccColumn[] = (draft.columns ?? [])
    .filter((entry) => !!entry.column?.name)
    .map((entry) => {
      const link = isLinkColumn(entry.column.name, draft.reportSqlType);
      const fields: SqlccField[] = (entry.fields ?? []).map((field) => ({
        Field: { OID: field.oid, Name: field.name },
      }));
      return {
        Column: { OID: entry.column.oid, Name: entry.column.name },
        // Non-KB: only a link column may carry fields. KB keeps whatever is there, as legacy does.
        Fields: draft.reportSqlType !== 'KB' && !link ? undefined : fields.length ? fields : undefined,
      };
    });

  return {
    OID: draft.oid ?? 0,
    Name: (draft.name ?? '').trim(),
    ParentTable: draft.parent ? { OID: draft.parent.oid, Name: draft.parent.name } : undefined,
    ChildTable: draft.child ? { OID: draft.child.oid, Name: draft.child.name } : undefined,
    ParentSourceData: draft.parent?.name ?? '',
    ChildSourceData: draft.child?.name ?? '',
    Columns: columns.length ? columns : undefined,
    LockID: draft.lockId ?? 0,
  };
}
