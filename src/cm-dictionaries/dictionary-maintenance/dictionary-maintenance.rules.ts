import { Dictionary } from 'projects/cm-midas-api';
import { Observable, forkJoin, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { DictMaintRenderField, isVersionsEndDateField } from './dictionary-maintenance.model';

/**
 * Dictionary Maintenance — the two rule sets that need a service to answer, shared by the two
 * surfaces that edit a term: Screen C's full form and Screen B's Edit Term drawer.
 *
 * They live here rather than on either component because the two have to agree. A field the cascade
 * makes mandatory on one screen and not the other is a term that saves from one and not the other,
 * and a comment field that fails closed on one and open on the other is a masking bug — so both
 * answers come from one place, and the collaborators arrive as parameters the way `CMValidators` does
 * for `buildTermForm`.
 */

/** The secured state of every comment field on a term, plus the user's override. */
export interface SecureCommentState {
  /** Secured flag per **absolute** Fields index — comment fields on one term can differ. */
  flags: Record<number, boolean>;
  /** Whether this user holds the 'ESCM' override. */
  override: boolean;
}

/**
 * resolveSecureComments resolves the secured state of each comment field on the term.
 *
 * The id is *derived* — `<SQLTableOrView>.<SQLColumn>` uppercased. A field whose lookup genuinely
 * *fails* (network/server error) fails closed to secured, because a wrong answer of `Secured: false`
 * there is indistinguishable from "not configured" and the answer is cached for the session (CF-006).
 *
 * A field with **no** `SQLTableOrView`/`SQLColumn` at all is different, not merely unresolved: every
 * special-maintenance dictionary's own `dictMaintGet` response sends both as empty strings for every
 * field (confirmed live, CredIndividualPriv_126's own "Description from notes"), so there is no
 * `<table>.<column>` identity that could ever have been assigned a secure-comment definition in the
 * first place — treating it as secured anyway is not a safe default, it actively breaks the save: the
 * legacy secure-comment format `cm-comment` then writes (a leading control character plus a
 * "--- date by user ---" header) is meaningless to a plain `Comments` column, and the structured SET
 * call (`maintIndividualPrivilegeSet`, confirmed live) 500s on it.
 *
 * Emits once, with every flag resolved: the panel reads the map per field, so a partially-filled map
 * would render some comments as secured purely because their lookup had not landed yet.
 * @param renderFields the dynamic panel descriptors
 * @param coreService supplies the secure-comment definition
 * @param authenticationService supplies the 'ESCM' override
 */
export const resolveSecureComments = (
  renderFields: DictMaintRenderField[],
  coreService: CoreService,
  authenticationService: AuthenticationService
): Observable<SecureCommentState> => {
  const commentFields = (renderFields ?? []).filter((renderField) => renderField.kind === 'comment');
  if (!commentFields.length) {
    return of({ flags: {}, override: false });
  }

  const override = !!authenticationService?.hasFunctionOrWorklistFunctionSecurity('ESCM', true, false, true, false);
  const flags: Record<number, boolean> = {};

  const lookups = commentFields.map((renderField) => {
    const table = renderField.field?.SQLTableOrView ?? '';
    const column = renderField.field?.SQLColumn ?? '';

    if (!table || !column) {
      flags[renderField.index] = false;
      return of(null as void);
    }

    return coreService.getSecureComment(`${table}.${column}`.toUpperCase()).pipe(
      map((info) => {
        flags[renderField.index] = !!info?.Secured;
        return null as void;
      }),
      catchError((error) => {
        console.log(error);
        flags[renderField.index] = true;
        return of(null as void);
      })
    );
  });

  return forkJoin(lookups).pipe(map(() => ({ flags, override })));
};

/** valueOf reads a dynamic field's current string value by dynamic index. */
const valueOf = (renderFields: DictMaintRenderField[], dynamicIndex: number): string =>
  renderFields[dynamicIndex]?.field?.Values?.[0]?.Name ?? '';

const setFieldMandatory = (renderFields: DictMaintRenderField[], dynamicIndex: number): void => {
  const field = renderFields[dynamicIndex]?.field;
  if (field) {
    field.Mandatory = true;
  }
};

const setFieldReadOnly = (renderFields: DictMaintRenderField[], dynamicIndex: number): void => {
  const field = renderFields[dynamicIndex]?.field;
  if (field) {
    field.ReadOnly = true;
  }
};

/**
 * setFieldReadOnlyWhere is `setFieldReadOnly`'s own predicate-matched counterpart, for a field whose
 * position cannot be trusted. Screen B's sidebar runs `injectSpecialDictSections` before this cascade,
 * which inserts a synthetic `Group` heading field ahead of Payer's own "Facility (Primary)" — shifting
 * it (and everything after it) one index later than Screen C's unsectioned `renderFields`, where dynamic
 * index 0 really is that field. Matching by a predicate instead keeps both screens' Facility (Primary)
 * read-only together regardless of where it lands.
 */
const setFieldReadOnlyWhere = (
  renderFields: DictMaintRenderField[],
  predicate: (renderField: DictMaintRenderField) => boolean
): void => {
  const field = renderFields.find(predicate)?.field;
  if (field) {
    field.ReadOnly = true;
  }
};

/**
 * isFacilityPrimaryField identifies Payer's own "Facility (Primary)" field two ways, since neither alone
 * covers both screens: `structuredKey` is the stable identifier `attachMissingFieldMetadata` tags it
 * with (`DICT_EXISTING_FIELD_STRUCTURED_MAP.Payer_31`), but that only runs in Screen B's sidebar pipeline
 * (`dictionary-maintenance.component.ts`) — Screen C's term-edit form (`term-edit.component.ts`) builds
 * `renderFields` straight off `buildRenderFields`, with no `structuredKey` ever attached. The label
 * pattern — the same one `SPECIAL_DICT_SECTION_PATTERNS.Payer_31` already sections on — is what still
 * catches it there.
 */
const isFacilityPrimaryField = (renderField: DictMaintRenderField): boolean =>
  renderField.structuredKey === 'FacilityPrimary' || /facility\s*\(primary\)/i.test(renderField.field?.Label ?? '');

/** Facility_501's three chained rules, from legacy `LoadFields`. */
const applyFacilityCascade = (renderFields: DictMaintRenderField[]): void => {
  if (valueOf(renderFields, 0) === 'Y') {
    // "Health Plan?" = Y makes both auth-interface fields mandatory.
    setFieldMandatory(renderFields, 1);
    setFieldMandatory(renderFields, 2);
  }

  if (valueOf(renderFields, 1) === 'Y' || valueOf(renderFields, 2) === 'Y') {
    setFieldMandatory(renderFields, 3);
  }

  if (valueOf(renderFields, 13) === 'Y') {
    // "Block DX in all functions" = Y clears "Functions To Block" and locks it.
    const target = renderFields[14];
    if (target?.field) {
      target.field.Values = [];
      target.field.ReadOnly = true;
    }
  }
};

/**
 * applyDictionaryCascades reproduces the per-dictionary conditionals in legacy `LoadFields`. Dynamic
 * index i is `Fields[i + 2]`, which is `renderFields[i]` here.
 *
 * It **mutates** the BaseFields behind `renderFields` (Mandatory / ReadOnly / Values) and the render
 * descriptors' option lists, so it has to complete before the form is built — a validator added after
 * the control exists is not in the control's initial validity state. Several branches read a site
 * parameter, which is why this returns an Observable even though some of them are synchronous.
 *
 * Not carried over, deliberately:
 *  - `CredCommitteeDept_66`'s group box around dynamic fields 2..5 — presentation only, and the
 *    panel has no grouping primitive; the fields still render, in order.
 *  - `Employees_7`'s `FieldTypeConstants.NameAllowUNKNOWN` description format check — the target
 *    CMValidators has no name-format validator, so inventing one would add a rule legacy users never
 *    see on any other screen. The save-time status cross-check *is* implemented, on Screen C.
 *  - `Versions_514` — the whole versioned path; the `isVersioned` flag refuses the save instead. Only
 *    Dictionary Number and End Date are made read-only here.
 * @param dictionary the dictionary being maintained
 * @param renderFields the dynamic panel descriptors, mutated in place
 * @param coreService supplies the two site parameters
 */
export const applyDictionaryCascades = (
  dictionary: Dictionary,
  renderFields: DictMaintRenderField[],
  coreService: CoreService
): Observable<void> => {
  const fields = renderFields ?? [];

  switch (dictionary) {
    case Dictionary.Facility501:
      applyFacilityCascade(fields);
      // Legacy FacilityMaintenance.vb: `If SiteParameterGet("SSO - BASE URL").Trim = String.Empty Then
      // chkMidasLive.Visible = False` — the Midas Live checkbox (a synthesized, structuredKey-only
      // field; see DICT_MISSING_FIELD_MAP.Facility_501) only appears once SSO is actually configured.
      return coreService.getSiteParameter('SSO - BASE URL').pipe(
        map((parameter) => {
          if (!parameter?.trim()) {
            const midasLive = fields.find((f) => f.structuredKey === 'MidasLive');
            if (midasLive) {
              midasLive.hidden = true;
            }
          }
          return null as void;
        })
      );

    case Dictionary.Payer31:
      return coreService.getSiteParameter('DE ENTER PAYOR FACILITY?').pipe(
        map((parameter) => {
          if (parameter !== 'Y') {
            setFieldReadOnlyWhere(fields, isFacilityPrimaryField);
          }
          return null as void;
        })
      );

    case Dictionary.HCMStatusCause123:
      return coreService.getSiteParameter('MCAP?').pipe(
        map((parameter) => {
          if (parameter !== 'Y') {
            setFieldReadOnly(fields, 0);
            setFieldReadOnly(fields, 1);
          }
          return null as void;
        })
      );

    case Dictionary.HCMTypeOfDays170:
      return coreService.getSiteParameter('MCAP?').pipe(
        map((parameter) => {
          if (parameter !== 'Y') {
            setFieldReadOnly(fields, 1);
          }
          return null as void;
        })
      );

    case Dictionary.Versions514:
      // A version's master dictionary and End Date are not user-editable. Matched on the server's own
      // label, not `renderField.label`, which `applyLabelOverrides` may already have renamed.
      setFieldReadOnlyWhere(fields, (renderField) => /^dictionary\s*number:?$/i.test(renderField.field?.Label?.trim() ?? ''));
      setFieldReadOnlyWhere(fields, isVersionsEndDateField);
      return of(null);

    case Dictionary.URLs701:
      setFieldMandatory(fields, 0);
      // Legacy removes the '<blank>' entry from dynamic field 1's combo.
      if (fields[1]) {
        fields[1].options = fields[1].options.filter((option) => option.text !== '<blank>');
      }
      return of(null);

    default:
      return of(null);
  }
};
