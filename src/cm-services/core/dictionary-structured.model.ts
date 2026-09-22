/**
 * StructuredDictResponse is the shape shared by the "special maintenance" dictionaries' own extra GET
 * endpoint (legacy `DoRightClickSpecialMaintenance`) — Agency, Providers, PrivacyProfile,
 * HCMAssignMethodRules, CredAttendeesOthers, CredPractice, CredMajorPrivilege, CredIndividualPriv,
 * Payer, Facility, CredOrganization and CredContractType.
 *
 * The generic `BaseField[]` panel (`dictionary-maintenance.model.ts`) is still the primary source for
 * these dictionaries — a `Grid`-type `BaseField` is the one thing it cannot render on its own (no column
 * definition in the payload), so `injectStructuredGrids` reads this response only for the specific
 * top-level properties `DICT_GRID_FIELD_MAP` maps to those fields, not for everything it returns.
 */
export interface StructuredDictResponse {
  OID: number;
  LockID: number;
  LockMessage?: string;
  ReadOnly?: boolean;
  Code: string;
  Name: string;
  [key: string]: unknown;
}

/** One `{OID, Name, Code}` reference — every lookup in these structured responses points at a dictionary
 * term the same way. */
export interface DictTermRef {
  OID: number;
  Name: string;
  Code: string;
}

/** One version item on `PayerVersionsGet`'s response — the dictionary's version this payer maps to. */
export interface PayerVersionItem {
  Version: DictTermRef;
  StartDate?: string;
  EndDate?: string;
}

/** One dictionary Payer's "Dictionary Versions" tab versions this payer against — `PayerVersionsGet`'s
 * own row shape, confirmed from a real response. */
export interface PayerVersionData {
  Dictionary: DictTermRef;
  VersionItems: PayerVersionItem[];
  VersionMap: DictTermRef;
}

/**
 * `PayerVersionsGet`'s own response shape — Payer's "Dictionary Versions" tab, an entirely separate
 * endpoint from `maintPayerGet` (`StructuredDictResponse`): Payer is the one special-maintenance
 * dictionary with two independent structured sources feeding the same dynamic panel.
 */
export interface PayerVersionsResponse {
  Versions: PayerVersionData[];
}

/**
 * PayerVersionDataSet's own request shape — the save call paired with `PayerVersionsGet`. Named
 * "...DataSet" rather than "...Save" in the API itself. `Data.Versions` is confirmed live as the real
 * wrapper key — the generated Swagger model (`PayerVersionDataSetRequest`) only declares
 * `{ PayerOID?, Versions?: Array<any> }` with `[key: string]: any` alongside it, loose enough to miss
 * this: neither a flat body nor one wrapped under `obj` (both tried and confirmed live to silently save
 * nothing) actually reaches the server's own `Versions` — only `Data.Versions` does. `Versions` here is
 * the same nested per-dictionary shape `PayerVersionsGet` returns, not the flattened rows the panel
 * displays (`buildPayerVersionSavePayload` regroups them back).
 */
export interface PayerVersionSaveRequest {
  PayerOID: number;
  Data: { Versions: PayerVersionData[] };
}

/** PayerVersionDataSet's response — a bare success flag, not data. */
export interface PayerVersionSaveResponse {
  ReturnType: boolean;
}

/**
 * One node of `PrivacyProfTreeDefsGet`'s tree — every possible item on the "Block the following:" tree
 * (General tab), independent of any one term's checked state. Not strictly one-parent-per-node: a node
 * can legitimately appear more than once with the same `ChildOID` under a *different* `ParentOID` (the
 * real API does this — e.g. "Provider ID" is listed under both "Provider Header" and "Functions"), so
 * this is read as a flat list of occurrences rather than deduplicated by `ChildOID`.
 *
 * `TreeBranchOIDs` is the node's own ancestor chain, root-first-to-last or last-first — confirmed only as
 * far as "its last entry is the top-level root" (`buildPrivacyProfileTreeRows` relies on exactly that,
 * nothing more).
 */
export interface PrivacyProfTreeNode {
  ChildOID: number;
  ChildName: string;
  ParentOID: number;
  ParentName?: string;
  Order?: number;
  TreeBranchOIDs?: number[];
}

/**
 * `PrivacyProfTreeDefsGet`'s own response shape — real shape unconfirmed when this was written (only a
 * documentation-style XML rendering was available, not a captured network response); `TreeNodeDefinition`
 * here is the plain-array shape the equivalent `PayerVersionsGet` turned out to actually use once
 * confirmed, in preference to the XML rendering's nested `ReturnType.TreeNodeDefinition.
 * UserDefn_TreeNodeDefinition` wrapper. `buildPrivacyProfileTreeRows`' own normalizer tolerates either.
 */
export interface PrivacyProfTreeDefsResponse {
  TreeNodeDefinition: PrivacyProfTreeNode[];
}
