import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import {
  Configuration,
  DictLookupResults,
  UserDefinitionLookup as ApiUserDefinitionLookup,
  UserDefinitionService as UserDefinitionApiService,
  UserDefn,
} from 'projects/cm-midas-api';
import { UserDefnSystemSecurities } from 'projects/cm-midas-api/model/userDefnSystemSecurities';
import { UserDefnTreeNodeDefinitions } from 'projects/cm-midas-api/model/userDefnTreeNodeDefinitions';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import {
  DeactivateUserRequest,
  DictTermRef,
  SaveUserDefinitionRequest,
  SaveUserDefinitionResult,
  UserDefinitionLookup,
  UserDefinitionLookupItem,
  UserDefnRecord,
  UserDefnSystemSecuritiesResult,
  UserDefnTreeNodeDefinitionsResult,
} from 'src/cm-model/user-definition';

/**
 * Data access for System Management -> System/User Securities -> User Definition (legacy
 * `SystemManager/UserDefinition.vb` with `Context.User`, function code `DP`).
 *
 * Server side: `Midas.WebAPI/Controllers/UserDefinitionController.cs`.
 *
 * Wraps the generated `UserDefinitionService` client (`projects/cm-midas-api`, produced by
 * `projects/cm-midas-api/build.bat`) rather than exposing it directly, so this file's own public
 * surface — the one every component in this module imports — never has to change shape just because the
 * generated client was regenerated. `SessionId` on the save/deactivate commands is populated server-side
 * from the auth token (`UserDefinitionController.cs`); the client never sets it.
 *
 * One method per endpoint, no business logic. Deliberately **no `catchError` anywhere**: every call here
 * is either the record load, a write, or a pick list the screen is built around, and on each of them
 * "empty" and "the read failed" are different facts the caller has to be able to tell apart. Swallowing
 * a failed securities read in particular would render an empty security tree, which a user could then
 * save — revoking every permission the record had.
 */
@Injectable({
  providedIn: 'root',
})
export class UserDefinitionService {
  private api = inject(UserDefinitionApiService);
  private http = inject(HttpClient);
  private config = inject(Configuration);

  /**
   * Loads one user and **takes the record lock** — the lock rides the response as `LockID` /
   * `LockMessage`, exactly as legacy's `UserDefnGet` does (UserDefinition.vb:3257).
   *
   * `userOID = 0` is the new-record call, not an error, and it is legacy's own Add path (:3661-3672). The
   * underlying `UserDefnGet(0, ...)` does **not** allocate a blank record — it returns a real, populated
   * user row — so the server blanks it and returns only the lock, exactly as legacy discards the data and
   * keeps `LockID`/`LockMessage`. Anything arriving here for a 0 OID is therefore already empty; do not
   * re-add a "populate from the response" step. A non-empty `LockMessage` on that call is legacy's
   * abort-the-Add condition, so the caller must check it rather than assuming a 0 OID cannot contend.
   *
   * `Password` always arrives empty — the server scrubs it. Nothing here re-derives a placeholder; that
   * is presentation and belongs to the component.
   */
  getUser(userOID: number): Observable<UserDefnRecord> {
    return (this.api.getUserDefinition(userOID) as Observable<UserDefn>).pipe(
      map(response => this.normalizeUser(response))
    );
  }

  /**
   * Saves the record. A refusal comes back as `Saved: false` with one reason member populated — callers
   * branch on `Saved`, never on whether a message string is empty (CF-008).
   */
  saveUser(
    request: SaveUserDefinitionRequest
  ): Observable<SaveUserDefinitionResult> {
    return (this.api.saveUserDefinition({
      User: request?.User as unknown as UserDefn,
      NewPassword: request?.NewPassword,
      IsDeactivating: request?.IsDeactivating === true,
      ConfirmedNoSecurities: request?.ConfirmedNoSecurities === true,
      ConfirmedBlankAccess: request?.ConfirmedBlankAccess === true,
    }) as Observable<SaveUserDefinitionResult>).pipe(
      map(response => this.normalizeSaveResult(response))
    );
  }

  /**
   * Deactivates the user — the soft delete: `UserID` and `Password` are cleared on the **same OID** and
   * the row survives. `LockedOut` is not touched; it is an independent flag.
   *
   * Reactivation has no endpoint of its own: it is {@link saveUser} with a non-blank `UserID`, which is
   * exactly how legacy reactivates too.
   */
  deactivateUser(request: DeactivateUserRequest): Observable<SaveUserDefinitionResult> {
    return (
      this.api.deactivateUserDefinition({
        User: request?.User as unknown as UserDefn,
        DeleteReminderNotes: request?.DeleteReminderNotes === true,
      }) as Observable<SaveUserDefinitionResult>
    ).pipe(
      map(response => this.normalizeSaveResult(response))
    );
  }

  /** Releases the lock the GET acquired. Must run on every exit path or the next user is locked out. */
  releaseLock(lockId: number): Observable<boolean> {
    return (this.api.releaseUserDefinitionLock(lockId) as Observable<boolean>).pipe(
      map(response => response === true)
    );
  }

  /**
   * Checks if a User ID is already in use by another user. Used for inline validation to provide immediate
   * feedback rather than failing the save. Returns true if the User ID exists (is taken), false if available.
   *
   * @param userId The User ID to check (will be trimmed and upper-cased server-side to match legacy)
   * @param excludeOID The OID of the current user being edited (to exclude from the check). Pass 0 for new users.
   */
  checkUserIdExists(userId: string, excludeOID: number = 0): Observable<boolean> {
    const basePath = this.config.basePath || '';
    return this.http
      .get<{ exists: boolean; oid: number }>(
        `${basePath}/api/UserDefinition/check-userid`,
        {
          params: {
            userId: userId ?? '',
            excludeOID: excludeOID.toString()
          }
        }
      )
      .pipe(map(response => response?.exists === true));
  }

  /**
   * Checks if a Name is already in use by another user. Legacy: `dicDesc_Validating`
   * (UserDefinition.vb:3751) -> `MaintenanceBaseForm.dicDesc_Validating` (:363) ->
   * `Utilities.NameCheckDuplicate` (:920) against `Dictionary.UserDefn_2006`. Routed through the
   * generated client (`checkUserDefinitionNameExists`), not a raw `HttpClient` call — unlike
   * {@link checkUserIdExists}, whose endpoint predates the client's last regeneration.
   *
   * @param name The Name to check (trimmed server-side).
   * @param excludeOID The OID of the current user being edited (to exclude from the check). Pass 0 for new users.
   */
  checkNameExists(name: string, excludeOID: number = 0): Observable<boolean> {
    return (this.api.checkUserDefinitionNameExists(name, excludeOID) as Observable<boolean>).pipe(
      map(response => response === true)
    );
  }

  /** Every security the site defines, with each one's loaded `SubLevelSecurity`. */
  getSecurities(): Observable<UserDefnSystemSecuritiesResult> {
    return (this.api.getUserDefinitionSecurities() as Observable<UserDefnSystemSecurities>).pipe(
    map((response) => ({
      SystemSecurities: (response.SystemSecurities ?? []).map((security) => ({
          IndependentNode: security?.IndependentNode ?? '',
          Security: {
          Code: security?.Security?.Code ?? '',
          Name: security?.Security?.Name ?? '',
          OID: security?.Security?.OID ?? 0,
          },
          SecurityCode: security?.SecurityCode ?? '',
          SubLevelSecurity: security?.SubLevelSecurity ?? '',
        })),
      }))
    );
  }

  /** The parent/child edges that give the securities their tree shape. */
  getTreeDefinitions(): Observable<UserDefnTreeNodeDefinitionsResult> {
  return (
    this.api.getUserDefinitionTreeDefinitions() as Observable<UserDefnTreeNodeDefinitions>
  ).pipe(
    map((response) => ({
      TreeNodeDefinition: (response.TreeNodeDefinition ?? []).map((definition) => ({
        ActionContradictsLabel: definition?.ActionContradictsLabel ?? '',
        ChildName: definition?.ChildName ?? '',
        ChildOID: definition?.ChildOID ?? 0,
        IndependentNode: definition?.IndependentNode ?? '',
        Order: definition?.Order ?? 0,
        ParentName: definition?.ParentName ?? '',
        ParentOID: definition?.ParentOID ?? 0,
        TreeBranchOIDs: definition?.TreeBranchOIDs ?? [],
        UserSecurity: {
          IndependentNode: definition?.UserSecurity?.IndependentNode ?? '',
          Security: this.term(definition?.UserSecurity?.Security),
          SecurityCode: definition?.UserSecurity?.SecurityCode ?? '',
          SubLevelSecurity: definition?.UserSecurity?.SubLevelSecurity ?? '',
        },
      })),
      }))
    );
  }
  /**
   * True when the signed-in user may only reach PASSWORD CHANGE/RESET here. When true the security trees
   * are not shown **and** the edited user's existing securities must be preserved untouched on save
   * (legacy UserDefinition.vb:3447-3449) — a narrower permission than the `DP` function code itself.
   */
  hasPasswordSecurityOnly(): Observable<boolean> {
    return (this.api.getUserDefinitionHasPasswordSecurityOnly() as Observable<boolean>).pipe(
      map(response => response === true)
    );
  }

  /** Reminder-note count, for the Deactivate prompt. */
  getReminderNoteCount(userOID: number): Observable<number> {
    return this.api.getUserDefinitionReminderNoteCount(userOID) as Observable<number>;
  }


  /**
   * One dictionary-backed pick list, complete (the server asks for up to 9999 rows). Flattens
   * `DictLookupResults` to the three fields every caller needs.
   *
   * `DictLookupResults.Results` is a **`System.Data.DataSet`**, not an array (ServerClasses.vb:1150), so
   * the rows arrive under the table name — `Results.Dict` — and every cell is a **string**. This is the
   * same shape `dictlookup.component.ts:335` (`dictionaryResponse.Results.Dict`) reads, and reading
   * `Results` as a flat array is why the list rendered empty on a 200 response. The display column is
   * `Description` for most dictionaries and `Name` for a few — `logicalName()` in that component treats
   * the two as the same field, so both are accepted here.
   */
  getLookup(lookup: UserDefinitionLookup, search?: string): Observable<UserDefinitionLookupItem[]> {
    return (
      this.api.getUserDefinitionLookup(
        lookup as unknown as ApiUserDefinitionLookup,
        search
      ) as Observable<DictLookupResults>
    ).pipe(
      map(response => this.parseLookup(response))
    );
  }

  /**
   * Resolves lookup rows by **`ColumnHeaders`**, not by fixed key names. Every cell but `OID` is keyed by
   * the dictionary's own raw header, which differs per dictionary, so `row.Name` is empty for any
   * dictionary whose display column is called something else. Two naming quirks are absorbed here, both
   * the same ones `dictionary-maintenance.component.ts:2760-2771` and `dictlookup.component.ts:370`
   * absorb: **"Description" holds the term's name**, and a dictionary with no `Description` header puts
   * the name in its first column.
   */
  private parseLookup(response: DictLookupResults): UserDefinitionLookupItem[] {
    const headers: string[] = response?.ColumnHeaders ?? [];
    const rows = (response?.Results?.Dict ?? []) as unknown as Record<string, string>[];

    const nameIndex = headers.findIndex((header) => header?.toUpperCase() === 'DESCRIPTION');
    const nameHeader = headers[nameIndex >= 0 ? nameIndex : 0];
    const codeHeader = headers.find((header) => header?.toUpperCase() === 'CODE');

    return rows
      .map((row) => ({
        Code: codeHeader ? String(row?.[codeHeader] ?? '') : '',
        Name: String(row?.DisplayValue ?? (nameHeader ? row?.[nameHeader] ?? '' : '')).trim(),
        // Quoted in the DataSet JSON, so coerce rather than trusting a declared number type — a string
        // OID would reach the detail route and the copyFrom query param unparsed.
        OID: Number(row?.OID ?? 0) || 0,
      }))
      .filter((item) => item.OID > 0);
  }

  /**
   * Fills in every member so the component never has to null-guard the record. The WebAPI serialises with
   * `NullValueHandling.Ignore`, so a null string is ABSENT from the JSON and arrives as `undefined` — and
   * an undefined child collection posted back would be indistinguishable from a deliberately emptied one.
   */
  /** `DictTerm` (generated, every field optional) -> `DictTermRef` (app model, every field required). */
  private term(value: { OID?: number; Name?: string; Code?: string } | undefined): DictTermRef {
    return {
      Code: value?.Code ?? '',
      Name: value?.Name ?? '',
      OID: value?.OID ?? 0,
    };
  }

  /**
   * Re-keys an array of one-field `{ [key]: DictTerm }` wrappers (every generated child-collection
   * shape below) onto the app model's `{ [key]: DictTermRef }` counterpart.
   */
  private mapTermList<K extends string>(
    items: Array<Partial<Record<K, { OID?: number; Name?: string; Code?: string }>>> | undefined,
    key: K
  ): Array<Record<K, DictTermRef>> {
    return (items ?? []).map((item) => ({ [key]: this.term(item?.[key]) }) as Record<K, DictTermRef>);
  }

  private normalizeUser(response: UserDefn): UserDefnRecord {
    const term = (value: { OID?: number; Name?: string; Code?: string } | undefined) => this.term(value);

    return {
      Active: response?.Active === true,
      AllEntryFacilities: response?.AllEntryFacilities === true,
      AllEntryOrganizations: response?.AllEntryOrganizations === true,
      AllEntryPayers: response?.AllEntryPayers === true,
      AllInquiryFacilities: response?.AllInquiryFacilities === true,
      AllInquiryOrganizations: response?.AllInquiryOrganizations === true,
      AllInquiryPayers: response?.AllInquiryPayers === true,
      AllowEmergencyAccess: response?.AllowEmergencyAccess === true,
      AllowUserToChangePassword: response?.AllowUserToChangePassword === true,
      AllReportingFacilities: response?.AllReportingFacilities === true,
      AllReportingOrganizations: response?.AllReportingOrganizations === true,
      CommCaseMgmtRestrictions: this.mapTermList(response?.CommCaseMgmtRestrictions, 'CommCaseMgmtRestriction'),
      Comments: response?.Comments ?? '',
      // Wire `Context` is the generated string enum ('User'|'Role'); the app model keeps the legacy
      // `ServerClasses.Context` ordinal (User=0, Role=1, unvalued VB Enum) it has always used.
      Context: response?.Context === 'Role' ? 1 : 0,
      Dashboards: this.mapTermList(response?.Dashboards, 'Dashboard'),
      DateCopyrightLastDisplayed: response?.DateCopyrightLastDisplayed ?? '',
      EMailAddress: response?.EMailAddress ?? '',
      Employee: term(response?.Employee),
      EntryFacilities: this.mapTermList(response?.EntryFacilities, 'EntryFacilities'),
      EntryOrganizations: this.mapTermList(response?.EntryOrganizations, 'EntryOrganizations'),
      EntryPayers: this.mapTermList(response?.EntryPayers, 'EntryPayers'),
      FailedLoginAttempts: response?.FailedLoginAttempts ?? '',
      FocusRestrictions: this.mapTermList(response?.FocusRestrictions, 'FocusRestrictions'),
      GraceLoginsUsed: response?.GraceLoginsUsed ?? '',
      IndicatorRestrictions: this.mapTermList(response?.IndicatorRestrictions, 'IndicatorRestrictions'),
      InquiryFacilities: this.mapTermList(response?.InquiryFacilities, 'InquiryFacilities'),
      InquiryOrganizations: this.mapTermList(response?.InquiryOrganizations, 'InquiryOrganizations'),
      InquiryPayers: this.mapTermList(response?.InquiryPayers, 'InquiryPayers'),
      InterqualSQLServerLoginID: response?.InterqualSQLServerLoginID ?? '',
      InterqualSQLServerPassword: response?.InterqualSQLServerPassword ?? '',
      LastLoginDate: response?.LastLoginDate ?? '',
      LastLoginTime: response?.LastLoginTime ?? '',
      LockedOut: response?.LockedOut === true,
      LockID: response?.LockID ?? 0,
      LockMessage: response?.LockMessage ?? '',
      Name: response?.Name ?? '',
      NetworkID: response?.NetworkID ?? '',
      OID: response?.OID ?? 0,
      Password: '',
      PasswordBirthdate: response?.PasswordBirthdate ?? '',
      PasswordGroups: this.mapTermList(response?.PasswordGroups, 'PasswordGroups'),
      PatientLvlSecurity: response?.PatientLvlSecurity === true,
      PrimaryCredOrg: term(response?.PrimaryCredOrg),
      PrimaryFacility: term(response?.PrimaryFacility),
      PrivacyProfile: term(response?.PrivacyProfile),
      Product: response?.Product ?? '',
      Provider: term(response?.Provider),
      RDESystemPassword: response?.RDESystemPassword === true,
      ReportingFacilities: this.mapTermList(response?.ReportingFacilities, 'ReportingFacilities'),
      ReportingOrganizations: this.mapTermList(response?.ReportingOrganizations, 'ReportingOrganizations'),
      RoleDefinesEmergencyAccess: response?.RoleDefinesEmergencyAccess === true,
      Roles: this.mapTermList(response?.Roles, 'Role'),
      RoleUsers: this.mapTermList(response?.RoleUsers, 'User'),
      SSOID: response?.SSOID ?? '',
      SSOLogin: response?.SSOLogin ?? '',
      SystemSecurity: (response?.SystemSecurity ?? []).map((security) => ({
        IndependentNode: security?.IndependentNode ?? '',
        Security: term(security?.Security),
        SecurityCode: security?.SecurityCode ?? '',
        SubLevelSecurity: security?.SubLevelSecurity ?? '',
      })),
      UserID: response?.UserID ?? '',
      WorklistAdditionalFunctions: (response?.WorklistAdditionalFunctions ?? []).map((entry) => ({
        SubLevelSecurity: entry?.SubLevelSecurity ?? '',
        WorklistAdditionalFunctions: term(entry?.WorklistAdditionalFunctions),
      })),
      WorklistReviewerRestrictions: this.mapTermList(response?.WorklistReviewerRestrictions, 'WorklistReviewerRestrictions'),
    };
  }

  private normalizeSaveResult(response: SaveUserDefinitionResult): SaveUserDefinitionResult {
    return {
      DuplicateSSOLoginUserName: response?.DuplicateSSOLoginUserName ?? '',
      PasswordRuleMessage: response?.PasswordRuleMessage ?? '',
      RequiresBlankAccessConfirmation: response?.RequiresBlankAccessConfirmation === true,
      RequiresNoSecuritiesConfirmation: response?.RequiresNoSecuritiesConfirmation === true,
      Saved: response?.Saved === true,
      UserOID: response?.UserOID ?? 0,
    };
  }
}
