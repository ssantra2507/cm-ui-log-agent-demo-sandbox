import { MidasFunctions } from 'projects/cm-midas-api';
import { CMComponent } from 'src/cm-model/core';

/**
 * The "other windows referencing this patient" gate for the Merge Patient tab.
 *
 * Legacy's own "Close the other windows that are referencing Patient: {name}" refusal
 * (`PatEncMerge.vb`) is a walk of the WinForms `FormsCollection`, not a server-side lock — it fires the
 * instant ANY other form in the same desktop session has the patient open, whether or not that form has
 * taken a record lock yet. The web target's equivalent is a session's own open pills: this checks
 * `OpenitemsService.cmItemList.OpenItems` for any OTHER pill (Registration, an Encounter, another Merge
 * Patient/Encounter tab, etc.) referencing the given patient, client-side, before any request — the same
 * "before any request" shape as `explorer-open-gate.ts`.
 *
 * **Patient Explorer is deliberately excluded.** That pill has its own dedicated Yes/No gate
 * (`merge-patient-tab.component.ts` `checkExplorerOpen()`, offering to close it and proceed) — if this
 * function matched it too, that gate would never be reached, because this one runs first and refuses
 * outright with no way to proceed.
 *
 * Matches on the pill's `componentKey` (`` `${FunctionCode}|${PatientOID}|...` ``, the pill-identity
 * convention every module function builds its key from — see `CMFunctionsTree.*.GetPillKey`), never a
 * display string, for the same reason `explorer-open-gate.ts` does: a name is localisable/truncated/
 * rewritten independently of identity. `isHidden === false` is load-bearing for the same reason too — a
 * closed pill is *kept* in the list with `isHidden: true` rather than removed.
 *
 * @param openItems the live `OpenitemsService.cmItemList.OpenItems` array (may be null/undefined)
 * @param patientOID the patient the merge is about to touch
 * @returns the offending pill, or `null` when nothing else references this patient
 */
export const findOtherPillReferencingPatient = (
  openItems: readonly CMComponent[] | null | undefined,
  patientOID: number
): CMComponent | null => {
  if (!openItems?.length || !(patientOID > 0)) {
    return null;
  }

  for (const item of openItems) {
    if (!item || item.isHidden !== false) {
      continue;
    }

    const [functionCode, pillPatientOID] = `${item.componentKey ?? ''}`.split('|');
    if (functionCode === MidasFunctions.NAV) {
      continue;
    }
    if (Number(pillPatientOID) === patientOID) {
      return item;
    }
  }

  return null;
};
