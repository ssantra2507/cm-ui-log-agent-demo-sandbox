import { PatExplorerDetailsRecord, PatExplorerNode } from 'projects/cm-midas-api';
import {
  DeleteScope,
  EpisodeSelection,
  NO_DELETE_SCOPE,
  RecordTreeSelection,
  checkAllowDelete,
  composeAuditDesc,
  describeDeleteScope,
  episodeSelectionFromRecord,
  isDischargeNode,
  isOmittedNode,
  resolveAuditGlobal,
  resolveDeleteScope,
  sanitizeDeleteScope,
  treeSelectionFromNode,
} from './delete-scope';
import {
  CONFIRM_SUFFIX,
  DISCHARGE_REFUSAL,
  HCM_CERTIFICATION_REFUSAL,
  MEDICAL_HISTORY_CONFIRM,
  NONE_SELECTED_MESSAGE,
  NOTHING_SELECTED_DESCRIPTION,
  QM_REVIEW_REFUSAL,
  SECURED_EPISODE_REFUSAL,
} from './record-delete.constants';

/**
 * Unit tests for the Record Delete scope resolver and refusal matrix.
 *
 * No `TestBed`, no component, no HTTP: `delete-scope.ts` is a deliberately framework-free module, and
 * these tests are the reason it is. What they cover is the one thing on this screen that cannot be
 * verified after the fact — which record an irreversible delete targets. Every case below is anchored
 * to a line of `SystemManager/PatDelete.vb`, so a future change that "tidies" one of the legacy
 * mechanics (the untrimmed globref comma, the string `EpInfo`, the source-independent Discharge check)
 * fails here rather than in production.
 */

// ---------------------------------------------------------------------------
// Builders
// ---------------------------------------------------------------------------

/** A deletable tree node. Override only what a test is actually about. */
function treeNode(overrides: Partial<RecordTreeSelection> = {}): RecordTreeSelection {
  return {
    description: 'Focus Studies',
    nodeText: 'Focus Studies',
    global: 'MIDFOC(70,',
    level: 'E',
    patientOID: 1234,
    encounterOID: 5678,
    encounterType: 'I',
    listOfEncounterOIDs: '',
    canDelete: true,
    isInquiryOnly: false,
    ...overrides,
  };
}

/** A deletable episode-list row. */
function episodeRow(overrides: Partial<EpisodeSelection> = {}): EpisodeSelection {
  return {
    rowText: '01/02/2026',
    columnZeroHeader: 'Date',
    global: 'MIDFOC(70,',
    level: 'E',
    functionCodeEntry: 'FEE',
    functionCodeInquiry: 'FEI',
    patientOID: 1234,
    encounterOID: 5678,
    episodeOID: 91011,
    focusOID: 70,
    canDelete: true,
    isSecured: false,
    isInquiryOnly: false,
    reviewDate: '',
    ...overrides,
  };
}

/**
 * The patient the tab loaded the tree for. Deliberately DIFFERENT from the fixtures' own `patientOID`
 * (1234) so a test can tell which of the two a scope actually used.
 */
const TAB_PATIENT_OID = 19268;

function scopeFromTree(overrides: Partial<RecordTreeSelection> = {}): DeleteScope {
  return resolveDeleteScope({ source: 'tree', node: treeNode(overrides), row: null, patientOID: TAB_PATIENT_OID });
}

function scopeFromList(rowOverrides: Partial<EpisodeSelection> = {}, node = treeNode()): DeleteScope {
  return resolveDeleteScope({
    source: 'list',
    node,
    row: episodeRow(rowOverrides),
    patientOID: TAB_PATIENT_OID,
  });
}

// ---------------------------------------------------------------------------
// resolveDeleteScope — which record the delete targets
// ---------------------------------------------------------------------------

describe('resolveDeleteScope', () => {
  it('returns the empty scope when nothing is selected', () => {
    expect(
      resolveDeleteScope({ source: 'none', node: null, row: null, patientOID: TAB_PATIENT_OID })
    ).toBe(NO_DELETE_SCOPE);
  });

  it('returns the empty scope when the source pane has no selection', () => {
    // A stale `source` with a cleared selection must not resolve to the *other* pane's selection —
    // that is exactly the mis-target D-3 exists to make visible.
    expect(
      resolveDeleteScope({ source: 'tree', node: null, row: episodeRow(), patientOID: TAB_PATIENT_OID })
    ).toBe(NO_DELETE_SCOPE);
    expect(
      resolveDeleteScope({ source: 'list', node: treeNode(), row: null, patientOID: TAB_PATIENT_OID })
    ).toBe(NO_DELETE_SCOPE);
  });

  // -------------------------------------------------------------------------
  // The patient OID a delete is actually aimed at (CF-024 / D-10)
  // -------------------------------------------------------------------------

  describe('patOID — the OID that reaches PatMergeLock and every PatDel* routine', () => {
    it('prefers the selection`s own OID when it has one', () => {
      // Nothing about the fallback may override a real value carried by the record.
      expect(scopeFromTree({ patientOID: 1234 }).patOID).toBe(1234);
      expect(scopeFromList({ patientOID: 1234 }).patOID).toBe(1234);
    });

    it('falls back to the tab`s patient when the node carries no OID', () => {
      // `PatExplorerGet` leaves `PatientOID` unset on the folder nodes and on nodes below the top
      // level, which is exactly where a user clicks. Sending 0 produced an empty right pane (the
      // details handler returns null for `PatOID <= 0`) and would have failed the D-10 `iPtOID > 0`
      // guard on the delete itself — a valid delete refused because of a zeroed OID (CF-024).
      expect(scopeFromTree({ patientOID: 0 }).patOID).toBe(TAB_PATIENT_OID);
      expect(scopeFromList({ patientOID: 0 }).patOID).toBe(TAB_PATIENT_OID);
    });

    it('stays 0 when neither the selection nor the tab has a patient', () => {
      // No invented OID. 0 here is honest and the D-10 guard refuses it, which is the correct outcome
      // for a genuinely unknown patient — the bug was a 0 that stood for a patient we DID know.
      expect(resolveDeleteScope({ source: 'tree', node: treeNode({ patientOID: 0 }), row: null, patientOID: 0 }).patOID).toBe(0);
    });
  });

  describe('the globref split (PatDelete.vb:203-207)', () => {
    it('keeps the trailing comma, because the globref has no closing paren', () => {
      // `MIDFOC(70,` -> name `MIDFOC`, EpInfo `70,`. Trimming the comma would change the subscript the
      // server resolves; see the module header.
      const scope = scopeFromTree({ global: 'MIDFOC(70,' });
      expect(scope.globalName).toBe('MIDFOC');
      expect(scope.epInfo).toBe('70,');
    });

    it('preserves a composite subscript verbatim as a string', () => {
      const scope = scopeFromTree({ global: 'MCM(67,1,2,' });
      expect(scope.globalName).toBe('MCM');
      expect(scope.epInfo).toBe('67,1,2,');
      // The regression this guards: Number('67,1,2,') truncation deleting record 67.
      expect(typeof scope.epInfo).toBe('string');
    });

    it('leaves globalName empty when the globref carries no subscript', () => {
      const scope = scopeFromTree({ global: 'MMHX' });
      expect(scope.globalName).toBe('');
    });

    it('sends the full unsplit globref as `global`', () => {
      expect(scopeFromTree({ global: 'MIDFOC(70,' }).global).toBe('MIDFOC(70,');
    });
  });

  describe('the routine mapping (PatDelete.vb:259-277)', () => {
    it('maps MPT to the whole-patient delete', () => {
      expect(scopeFromTree({ global: 'MPT(1234,' }).kind).toBe('patient');
    });

    it('maps MENC to the encounter delete', () => {
      expect(scopeFromTree({ global: 'MENC(5678,' }).kind).toBe('encounter');
    });

    it('maps any other global with no episode OID to the all-episodes delete', () => {
      // A tree node never carries an episode OID, so a tree selection is always the plural routine.
      const scope = scopeFromTree({ global: 'MIDFOC(70,' });
      expect(scope.epOID).toBe(0);
      expect(scope.kind).toBe('episodes');
    });

    it('maps any other global with an episode OID to the single-episode delete', () => {
      expect(scopeFromList({ episodeOID: 91011 }).kind).toBe('episode');
    });

    it('falls through to the episode branches when there is no global name at all', () => {
      expect(scopeFromList({ global: '', episodeOID: 91011 }).kind).toBe('episode');
      expect(scopeFromList({ global: '', episodeOID: 0 }).kind).toBe('episodes');
    });
  });

  describe('list-source seeding (PatDelete.vb:180)', () => {
    it('seeds epInfo from the episode OID when the globref has no subscript', () => {
      expect(scopeFromList({ global: 'MMHX', episodeOID: 91011 }).epInfo).toBe('91011');
    });

    it('lets a subscript override the seeded episode OID, as legacy does', () => {
      // `:180` assigns sEpInfo, then `:203-207` overwrites it. The overwrite is legacy's behaviour.
      expect(scopeFromList({ global: 'MIDFOC(70,', episodeOID: 91011 }).epInfo).toBe('70,');
    });
  });

  it('carries the tree caption even when the list is the source (PatDelete.vb:395)', () => {
    // Legacy reads `SelectedNode.Text` without consulting `mbTreeHasFocus`, which is what makes the
    // Discharge refusal fire on a list selection too.
    const scope = scopeFromList({}, treeNode({ nodeText: 'Discharge' }));
    expect(scope.source).toBe('list');
    expect(scope.nodeText).toBe('Discharge');
  });

  it('does not read episode-only fields from a tree selection', () => {
    const scope = scopeFromTree();
    expect(scope.epOID).toBe(0);
    expect(scope.functionCode).toBe('');
    expect(scope.rowText).toBe('');
    expect(scope.columnZeroHeader).toBe('');
    // A tree node has no IsSecured of its own (PatExplorerNode does not carry the flag).
    expect(scope.isSecured).toBe(false);
  });

  it('populates a description on every resolved scope', () => {
    expect(scopeFromTree().description).toBeTruthy();
    expect(scopeFromList().description).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// checkAllowDelete — the refusal matrix
// ---------------------------------------------------------------------------

describe('checkAllowDelete', () => {
  it('aborts when nothing is selected', () => {
    const verdict = checkAllowDelete(NO_DELETE_SCOPE);
    expect(verdict.outcome).toBe('abort');
    expect(verdict.message).toBe(NONE_SELECTED_MESSAGE);
  });

  it('refuses a node the server marked non-deletable (PatDelete.vb:194-201)', () => {
    const verdict = checkAllowDelete(scopeFromTree({ canDelete: false }));
    expect(verdict.outcome).toBe('refuse');
    expect(verdict.message).toBe(SECURED_EPISODE_REFUSAL);
  });

  it('checks canDelete before anything else, so a non-deletable MIDQR still reports the security reason', () => {
    const verdict = checkAllowDelete(scopeFromTree({ canDelete: false, global: 'MIDQR(1,' }));
    expect(verdict.message).toBe(SECURED_EPISODE_REFUSAL);
  });

  describe('the Discharge refusal (PatDelete.vb:395-400)', () => {
    it('refuses a Discharge tree node', () => {
      const verdict = checkAllowDelete(scopeFromTree({ nodeText: 'Discharge' }));
      expect(verdict.outcome).toBe('refuse');
      expect(verdict.message).toBe(DISCHARGE_REFUSAL);
    });

    it('matches case-insensitively', () => {
      expect(checkAllowDelete(scopeFromTree({ nodeText: 'DISCHARGE' })).message).toBe(DISCHARGE_REFUSAL);
      expect(checkAllowDelete(scopeFromTree({ nodeText: 'discharge' })).message).toBe(DISCHARGE_REFUSAL);
    });

    it('refuses on a list selection too, because the check is source-independent', () => {
      const verdict = checkAllowDelete(scopeFromList({}, treeNode({ nodeText: 'Discharge' })));
      expect(verdict.outcome).toBe('refuse');
      expect(verdict.message).toBe(DISCHARGE_REFUSAL);
    });

    it('does not match a caption that merely contains the word', () => {
      // The comparison is exact — `Discharge Planning` is a different, deletable node.
      expect(checkAllowDelete(scopeFromTree({ nodeText: 'Discharge Planning' })).outcome).toBe('confirm');
    });
  });

  describe('global-specific rules (PatDelete.vb:403-470)', () => {
    it('refuses MIDQR', () => {
      const verdict = checkAllowDelete(scopeFromTree({ global: 'MIDQR(1,' }));
      expect(verdict.outcome).toBe('refuse');
      expect(verdict.message).toBe(QM_REVIEW_REFUSAL);
    });

    it('refuses MPAY', () => {
      const verdict = checkAllowDelete(scopeFromTree({ global: 'MPAY(1,' }));
      expect(verdict.outcome).toBe('refuse');
      expect(verdict.message).toBe(HCM_CERTIFICATION_REFUSAL);
    });

    it('confirms MMHX with its own two-line wording, not the generic suffix', () => {
      const verdict = checkAllowDelete(scopeFromTree({ global: 'MMHX(1,' }));
      expect(verdict.outcome).toBe('confirm');
      expect(verdict.message).toBe(MEDICAL_HISTORY_CONFIRM);
    });

    it('refuses MCM interventions (CMGRE) with the Intervention wording', () => {
      const verdict = checkAllowDelete(scopeFromList({ global: 'MCM(67,', functionCodeEntry: 'CMGRE' }));
      expect(verdict.outcome).toBe('refuse');
      expect(verdict.message).toContain('Case Management Intervention deletion is not allowed');
      expect(verdict.message).toContain('The interventions are deleted');
    });

    it('refuses MCM problems (CMGPE) with the Problem wording', () => {
      const verdict = checkAllowDelete(scopeFromList({ global: 'MCM(67,', functionCodeEntry: 'CMGPE' }));
      expect(verdict.outcome).toBe('refuse');
      expect(verdict.message).toContain('Case Management Problem deletion is not allowed');
      expect(verdict.message).toContain('The problems are deleted');
    });

    it('allows an MCM episode that is neither an intervention nor a problem', () => {
      expect(checkAllowDelete(scopeFromList({ global: 'MCM(67,', functionCodeEntry: 'CMGCE' })).outcome).toBe(
        'confirm'
      );
    });
  });

  describe('confirmation wording', () => {
    it('names the node on a tree selection', () => {
      const verdict = checkAllowDelete(scopeFromTree({ nodeText: 'Focus Studies' }));
      expect(verdict.message).toBe(`All Focus Studies episodes will be permanently deleted.\n${CONFIRM_SUFFIX}`);
    });

    it('rewrites the Encounters caption so the sentence reads correctly (PatDelete.vb:455-457)', () => {
      const verdict = checkAllowDelete(scopeFromTree({ nodeText: 'Encounters', global: 'MENC(0,' }));
      expect(verdict.message).toContain('All Encounters and their episodes will be permanently deleted.');
    });

    it('does not apply the Encounters rewrite under MCM, where legacy omits it', () => {
      // PatDelete.vb:438-440 interpolates the caption unrewritten; the rewrite lives only on the
      // `Case Else` branch at :455-457. Same caption, same source, different branch, different text.
      const verdict = checkAllowDelete(scopeFromTree({ global: 'MCM(67,', nodeText: 'Encounters' }));
      expect(verdict.message).toContain('All Encounters episodes will be permanently deleted.');
      expect(verdict.message).not.toContain('and their');
    });

    it('names the episode on a list selection', () => {
      const verdict = checkAllowDelete(scopeFromList({ rowText: '01/02/2026', global: 'MIDFOC(70,' }));
      expect(verdict.message).toBe(`Episode: 01/02/2026 will be permanently deleted.\n${CONFIRM_SUFFIX}`);
    });

    it('reproduces legacy’s missing first line for a single MCM episode, minus the stray blank line', () => {
      // PatDelete.vb:438-440 assigns the first line only under `If mbTreeHasFocus`. Supplying one here
      // would be inventing a confirmation legacy never showed; the leading vbLf is presentation and is
      // dropped. See `confirmMessage`.
      const verdict = checkAllowDelete(scopeFromList({ global: 'MCM(67,', functionCodeEntry: 'CMGCE' }));
      expect(verdict.message).toBe(CONFIRM_SUFFIX);
    });
  });
});

// ---------------------------------------------------------------------------
// Audit values — client-composed, server-persisted
// ---------------------------------------------------------------------------

describe('composeAuditDesc', () => {
  it('joins the column-zero header and the row text exactly as PatDelete.vb:273-274 does', () => {
    expect(composeAuditDesc('Date', '01/02/2026')).toBe('Date: 01/02/2026');
  });

  it('still produces the separator when either half is missing', () => {
    // The server cannot re-derive this string, so an undefined half must not produce `undefined` in a
    // permanent audit record.
    expect(composeAuditDesc('', '')).toBe(': ');
    expect(composeAuditDesc(undefined as unknown as string, undefined as unknown as string)).toBe(': ');
  });
});

describe('resolveAuditGlobal', () => {
  it('sends the full globref for MIDFOC, which needs the specific node', () => {
    expect(resolveAuditGlobal(scopeFromTree({ global: 'MIDFOC(70,' }))).toBe('MIDFOC(70,');
  });

  it('sends only the bare global name for everything else', () => {
    expect(resolveAuditGlobal(scopeFromTree({ global: 'MIDQR(1,' }))).toBe('MIDQR');
    expect(resolveAuditGlobal(scopeFromTree({ global: 'MPT(1234,' }))).toBe('MPT');
  });

  it('is an audit value only — the delete calls still receive the unsplit globref', () => {
    // The task file's round-trip table claims this conditional applies to the delete calls' `Global`
    // argument. It does not (PatDelete.vb:270, :275 pass sGlobal unconditionally), and wiring it there
    // would send 'MIDQR' where the server expects 'MIDQR(123,'.
    const scope = scopeFromTree({ global: 'MIDQR(123,' });
    expect(resolveAuditGlobal(scope)).toBe('MIDQR');
    expect(scope.global).toBe('MIDQR(123,');
  });
});

// ---------------------------------------------------------------------------
// Node predicates
// ---------------------------------------------------------------------------

describe('isDischargeNode', () => {
  it('matches the exact caption case-insensitively', () => {
    expect(isDischargeNode('Discharge')).toBe(true);
    expect(isDischargeNode('DISCHARGE')).toBe(true);
  });

  it('does not match anything else, including a null caption', () => {
    expect(isDischargeNode('Discharge Planning')).toBe(false);
    expect(isDischargeNode('')).toBe(false);
    expect(isDischargeNode(null as unknown as string)).toBe(false);
  });
});

describe('isOmittedNode', () => {
  it('removes Microbiology History case-insensitively, as PatExplorer.vb does', () => {
    expect(isOmittedNode('Microbiology History')).toBe(true);
    expect(isOmittedNode('MICROBIOLOGY HISTORY')).toBe(true);
  });

  it('removes nothing else — product R27 forbids hiding empty folders', () => {
    // If this ever starts returning true for a folder, an empty Discharge folder stops rendering and
    // the refusal it is supposed to raise becomes unreachable.
    expect(isOmittedNode('Discharge')).toBe(false);
    expect(isOmittedNode('Laboratory History')).toBe(false);
    expect(isOmittedNode('')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Mapping from the generated API models
// ---------------------------------------------------------------------------

describe('treeSelectionFromNode', () => {
  it('defaults canDelete to false when the server omits the flag', () => {
    // Omission must never make a node deletable — both failure modes of this flag are silent.
    const mapped = treeSelectionFromNode({ Description: 'Focus Studies' } as PatExplorerNode);
    expect(mapped.canDelete).toBe(false);
  });

  it('treats only a literal true as deletable', () => {
    expect(treeSelectionFromNode({ CanDelete: true } as PatExplorerNode).canDelete).toBe(true);
    expect(treeSelectionFromNode({ CanDelete: 'Y' as unknown as boolean } as PatExplorerNode).canDelete).toBe(false);
  });

  it('defaults the rendered caption to Description but lets the renderer pass its own', () => {
    expect(treeSelectionFromNode({ Description: 'Focus Studies' } as PatExplorerNode).nodeText).toBe('Focus Studies');
    expect(treeSelectionFromNode({ Description: 'Focus Studies' } as PatExplorerNode, 'Focus Studies (3)').nodeText).toBe(
      'Focus Studies (3)'
    );
  });

  it('normalises absent OIDs to 0 rather than NaN', () => {
    const mapped = treeSelectionFromNode({} as PatExplorerNode);
    expect(mapped.patientOID).toBe(0);
    expect(mapped.encounterOID).toBe(0);
    expect(mapped.global).toBe('');
  });
});

describe('episodeSelectionFromRecord', () => {
  it('reads the row text from Fields[0] and the audit header from ColumnHeaders[0]', () => {
    const mapped = episodeSelectionFromRecord(
      { Fields: ['01/02/2026', 'Study A'] } as PatExplorerDetailsRecord,
      ['Date', 'Study']
    );
    expect(mapped.rowText).toBe('01/02/2026');
    expect(mapped.columnZeroHeader).toBe('Date');
  });

  it('carries IsSecured through the mapping (launch-paths-pattern.md §4, CF-025)', () => {
    // Dropping this flag here is how a secured row renders as an ordinary, apparently deletable one.
    expect(episodeSelectionFromRecord({ IsSecured: true } as PatExplorerDetailsRecord, []).isSecured).toBe(true);
    expect(episodeSelectionFromRecord({ IsSecured: false } as PatExplorerDetailsRecord, []).isSecured).toBe(false);
    expect(episodeSelectionFromRecord({} as PatExplorerDetailsRecord, []).isSecured).toBe(false);
  });

  it('defaults canDelete to false when the server omits the flag', () => {
    expect(episodeSelectionFromRecord({} as PatExplorerDetailsRecord, []).canDelete).toBe(false);
  });

  it('survives a missing Fields array and missing headers', () => {
    const mapped = episodeSelectionFromRecord({} as PatExplorerDetailsRecord, undefined);
    expect(mapped.rowText).toBe('');
    expect(mapped.columnZeroHeader).toBe('');
    expect(mapped.episodeOID).toBe(0);
  });

  it('carries FunctionCodeInquiry through, for the Open affordance\'s module routing', () => {
    const mapped = episodeSelectionFromRecord(
      { FunctionCodeEntry: 'FEE', FunctionCodeInquiry: 'FEI' } as PatExplorerDetailsRecord,
      []
    );
    expect(mapped.functionCodeEntry).toBe('FEE');
    expect(mapped.functionCodeInquiry).toBe('FEI');
    expect(episodeSelectionFromRecord({} as PatExplorerDetailsRecord, []).functionCodeInquiry).toBe('');
  });
});

// ---------------------------------------------------------------------------
// describeDeleteScope — the D-3 scope line
// ---------------------------------------------------------------------------

describe('describeDeleteScope', () => {
  it('says the patient and everything beneath them for a whole-patient delete', () => {
    expect(scopeFromTree({ global: 'MPT(1234,', nodeText: 'SMITH, JOHN' }).description).toBe(
      'SMITH, JOHN — the patient and every record beneath them'
    );
  });

  it('distinguishes all encounters from one encounter, which legacy leaves invisible', () => {
    const allEncounters = scopeFromTree({ global: 'MENC(0,', encounterOID: 0, nodeText: 'Encounters' });
    const oneEncounter = scopeFromTree({ global: 'MENC(5678,', encounterOID: 5678, nodeText: 'Inpatient 01/02/2026' });
    expect(allEncounters.description).toContain('all encounters and their episodes');
    expect(oneEncounter.description).toContain('this encounter and its episodes');
    expect(allEncounters.description).not.toBe(oneEncounter.description);
  });

  it('says all episodes under this item for a tree selection', () => {
    expect(scopeFromTree({ nodeText: 'Focus Studies' }).description).toBe(
      'Focus Studies — all episodes under this item'
    );
  });

  it('names the single episode for a list selection', () => {
    expect(scopeFromList({ rowText: '01/02/2026' }).description).toBe('Episode: 01/02/2026');
  });

  it('falls back to the nothing-selected text', () => {
    expect(describeDeleteScope(NO_DELETE_SCOPE)).toBe(NOTHING_SELECTED_DESCRIPTION);
    expect(NO_DELETE_SCOPE.description).toBe(NOTHING_SELECTED_DESCRIPTION);
  });
});

// ---------------------------------------------------------------------------
// sanitizeDeleteScope — the restore path's untrusted input
// ---------------------------------------------------------------------------

/**
 * The scope that comes back from session storage is client-writable, and on this screen it *is* the
 * delete target. These cases are written from the attacker's side: each one hands
 * `sanitizeDeleteScope` a snapshot that a hand-edit could produce, and asserts the result is inert or
 * restrictive rather than merely well-typed. Before this function existed the tab assigned the parsed
 * object straight onto `restoredScope`, so every one of these inputs reached `checkAllowDelete` with
 * its claims intact.
 */
describe('sanitizeDeleteScope', () => {
  /** A snapshot shaped like the real thing, which each case then tampers with. */
  const snapshot = (overrides: Partial<DeleteScope> = {}): DeleteScope =>
    ({
      source: 'list',
      kind: 'episode',
      patOID: 1234,
      encOID: 5678,
      epOID: 67,
      epInfo: '67,1,2,',
      global: 'MIDFOC(70,',
      globalName: 'MIDFOC',
      level: '2',
      functionCode: 'FS',
      canDelete: true,
      isSecured: false,
      nodeText: 'Focus Studies',
      rowText: '01/02/2026',
      columnZeroHeader: 'Date',
      description: 'Episode: 01/02/2026',
      ...overrides,
    }) as DeleteScope;

  it('returns null for a missing snapshot rather than an empty scope', () => {
    // `null` and `NO_DELETE_SCOPE` are different states to the tab: the first means "nothing was
    // restored", the second means "something was restored and it is unusable".
    expect(sanitizeDeleteScope(null)).toBeNull();
    expect(sanitizeDeleteScope(undefined)).toBeNull();
  });

  it('passes an untampered snapshot through unchanged', () => {
    expect(sanitizeDeleteScope(snapshot())).toEqual(snapshot());
  });

  it('coerces a truthy-but-not-true canDelete to false', () => {
    // The whole point. `'true'`, `1` and `{}` are all truthy, and `canDelete` is the field the secured
    // refusal turns on — a `=== true` test is what makes the type claim irrelevant.
    expect(sanitizeDeleteScope(snapshot({ canDelete: 'true' as unknown as boolean })).canDelete).toBeFalse();
    expect(sanitizeDeleteScope(snapshot({ canDelete: 1 as unknown as boolean })).canDelete).toBeFalse();
    expect(sanitizeDeleteScope(snapshot({ canDelete: undefined as unknown as boolean })).canDelete).toBeFalse();
  });

  it('raises a missing or non-false isSecured to true', () => {
    // Opposite direction to `canDelete`, deliberately: a lost flag must present as secured.
    expect(sanitizeDeleteScope(snapshot({ isSecured: undefined as unknown as boolean })).isSecured).toBeTrue();
    expect(sanitizeDeleteScope(snapshot({ isSecured: 'false' as unknown as boolean })).isSecured).toBeTrue();
    expect(sanitizeDeleteScope(snapshot({ isSecured: 0 as unknown as boolean })).isSecured).toBeTrue();
    // ...and an explicit `false` still survives, or every restored selection would be unusable.
    expect(sanitizeDeleteScope(snapshot({ isSecured: false })).isSecured).toBeFalse();
  });

  it('is enough on its own to make a tampered snapshot refuse in the matrix', () => {
    // End-to-end within this module: a snapshot claiming `canDelete: true` for a secured episode is
    // refused after sanitising, and was confirmed-and-deleted before it.
    const tampered = snapshot({ canDelete: 'true' as unknown as boolean, isSecured: true });
    expect(checkAllowDelete(tampered).outcome).toBe('confirm');
    expect(checkAllowDelete(sanitizeDeleteScope(tampered)).outcome).toBe('refuse');
    expect(checkAllowDelete(sanitizeDeleteScope(tampered)).message).toBe(SECURED_EPISODE_REFUSAL);
  });

  it('makes an unrecognised kind or source inert instead of guessing', () => {
    const alien = sanitizeDeleteScope(
      snapshot({ kind: 'everything' as unknown as DeleteScope['kind'], source: 'api' as unknown as DeleteScope['source'] })
    );
    expect(alien.kind).toBe('none');
    expect(alien.source).toBe('none');
    // `'none'` is what `checkAllowDelete` aborts on, so an unknown kind cannot reach a routine.
    expect(checkAllowDelete(alien).outcome).toBe('abort');
    expect(checkAllowDelete(alien).message).toBe(NONE_SELECTED_MESSAGE);
  });

  it('keeps every known kind and source', () => {
    (['patient', 'encounter', 'episodes', 'episode', 'none'] as DeleteScope['kind'][]).forEach((kind) => {
      expect(sanitizeDeleteScope(snapshot({ kind })).kind).toBe(kind);
    });
    (['tree', 'list', 'none'] as DeleteScope['source'][]).forEach((source) => {
      expect(sanitizeDeleteScope(snapshot({ source })).source).toBe(source);
    });
  });

  it('does NOT coerce epInfo to a number, however numeric it looks', () => {
    // `'67,1,2,'` is a composite subscript. `Number()` makes it `67`, which is a different, existing
    // record — the one irreversible mistake this module exists to prevent.
    expect(sanitizeDeleteScope(snapshot({ epInfo: '67,1,2,' })).epInfo).toBe('67,1,2,');
    expect(sanitizeDeleteScope(snapshot({ epInfo: '0067' })).epInfo).toBe('0067');
    expect(sanitizeDeleteScope(snapshot({ epInfo: 67 as unknown as string })).epInfo).toBe('67');
  });

  it('floors negative and non-numeric OIDs to 0 and never stringifies them', () => {
    const coerced = sanitizeDeleteScope(
      snapshot({
        patOID: -1 as unknown as number,
        encOID: 'abc' as unknown as number,
        epOID: null as unknown as number,
      })
    );
    expect(coerced.patOID).toBe(0);
    expect(coerced.encOID).toBe(0);
    expect(coerced.epOID).toBe(0);
  });

  it('keeps the globref verbatim, including its trailing comma', () => {
    // `'MIDFOC(70,'` is what every `PatDel*` routine receives; trimming the comma changes the subscript.
    expect(sanitizeDeleteScope(snapshot({ global: 'MIDFOC(70,' })).global).toBe('MIDFOC(70,');
  });

  it('replaces a lost description with the nothing-selected text, so the D-3 line is never blank', () => {
    expect(sanitizeDeleteScope(snapshot({ description: '' })).description).toBe(NOTHING_SELECTED_DESCRIPTION);
    expect(sanitizeDeleteScope(snapshot({ description: undefined as unknown as string })).description).toBe(
      NOTHING_SELECTED_DESCRIPTION
    );
  });

  it('turns null string fields into empty strings rather than the text "null"', () => {
    const coerced = sanitizeDeleteScope(
      snapshot({
        global: null as unknown as string,
        level: undefined as unknown as string,
        nodeText: null as unknown as string,
      })
    );
    expect(coerced.global).toBe('');
    expect(coerced.level).toBe('');
    expect(coerced.nodeText).toBe('');
  });
});
