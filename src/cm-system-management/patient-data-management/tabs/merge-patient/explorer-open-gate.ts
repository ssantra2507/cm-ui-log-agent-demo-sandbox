import { MidasFunctions } from 'projects/cm-midas-api';
import { CMComponent } from 'src/cm-model/core';

/**
 * The Patient-Explorer-open lookup for the Merge Patient tab.
 *
 * Named identically to the Merge Encounter sibling's own `explorer-open-gate.ts` helper, but the two tabs
 * now make DIFFERENT product decisions on what to do with the result: Merge Encounter refuses outright
 * (its own D-12); Merge Patient instead offers Yes/No to close the pill and proceed, matching legacy
 * `PatEncMerge.vb`'s `NavigatorOpenForPatient` prompt (~:1604-1633) — see `merge-patient-tab.component.ts`
 * `checkExplorerOpen()` for the auto-close-on-Yes flow. The lookup itself is duplicated here (rather than
 * imported across tabs) purely so each tab's folder stays independently readable and refactorable,
 * matching this repo's existing per-tab `constants.ts`/`testids.ts` convention.
 *
 * Matches on the pill's `componentKey` (`` `${MidasFunctions.NAV}|${patientOID}` ``, built by
 * `CMFunctionsTree.PatientExplorer.GetPillKey`), never its display name — a display string is
 * localisable/truncated/rewritten independently of identity. `isHidden === false` is load-bearing: a
 * closed pill is *kept* in the list with `isHidden: true` rather than removed, so a key match alone would
 * refuse the merge forever after the user has visited the Explorer once and closed it.
 *
 * @param openItems the live `OpenitemsService.cmItemList.OpenItems` array (may be null/undefined)
 * @param patientOID the patient the merge is about to touch
 * @returns the offending pill, or `null` when nothing blocks the merge
 */
export const findOpenPatientExplorerPill = (
  openItems: readonly CMComponent[] | null | undefined,
  patientOID: number
): CMComponent | null => {
  // A zero/absent patient is never "blocked by an Explorer pill" — that is a different refusal
  // (no patient selected), raised separately, and this stops `NAV|0` from ever matching a real pill.
  if (!openItems?.length || !(patientOID > 0)) {
    return null;
  }

  for (const item of openItems) {
    if (!item || item.isHidden !== false) {
      continue;
    }
    const [functionCode, pillPatientOID] = `${item.componentKey ?? ''}`.split('|');
    if (functionCode === MidasFunctions.NAV && Number(pillPatientOID) === patientOID) {
      return item;
    }
  }

  return null;
};
