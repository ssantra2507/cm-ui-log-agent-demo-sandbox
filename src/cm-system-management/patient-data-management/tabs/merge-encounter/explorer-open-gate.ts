import { MidasFunctions } from 'projects/cm-midas-api';
import { CMComponent } from 'src/cm-model/core';

/**
 * **D-12 — the Patient-Explorer-open gate.**
 *
 * Legacy refuses to merge while its Navigator form is open on the patient, walking the WinForms
 * `FormsCollection` to find it (`PatEncMerge.vb` `NavigatorOpenForPatient`, ~:1604-1633) and then
 * offering to close it on the user's behalf. The web target keeps the *refusal* and drops the
 * auto-close: a pill can hold unsaved edits this tab knows nothing about, so the user is told which pill
 * to close and asked to do it.
 *
 * ## Why it matches on the pill key, never the title
 *
 * A pill's `description`/`name` is a **display string** — localisable, truncated, and rewritten whenever
 * the Explorer's header copy changes — so matching on it would be a silent, untestable coupling. The
 * `componentKey` is the identity: `CMFunctionsTree.PatientExplorer.GetPillKey` builds it as
 * `` `${functionCode}|${patientOID}` `` (`care-management-functions.ts:85-87`), which is exactly the
 * two-segment shape parsed below.
 *
 * The `isHidden === false` test comes from `OpenitemsService.isSameEncounter`
 * (`openitems.service.ts:288`) and is load-bearing for the same reason it is there: a closed pill is
 * *kept* in the list with `isHidden: true` rather than removed, so a key match alone would refuse the
 * merge forever after the user has visited the Explorer once and closed it.
 *
 * Pure and dependency-free on purpose: it takes the open-items array rather than `OpenitemsService`, so
 * the four cases that matter (no pill · a pill on another patient · a pill on this patient · the pill
 * this tab itself opened via *Open in Patient Explorer*) are unit-testable without the service, the
 * router or a TestBed.
 *
 * @param openItems the live `OpenitemsService.cmItemList.OpenItems` array (may be null/undefined)
 * @param patientOID the patient the merge is about to touch
 * @returns the offending pill, or `null` when nothing blocks the merge
 */
/**
 * **Gate 1 — any non-Explorer module open for this patient (client-side).**
 *
 * Legacy equivalent of `OpenFormsForPatientFind` (`PatEncMerge.vb:1665-1700`): checks whether any
 * pill OTHER than the Patient Explorer (NAV) or the Merge Encounter tab itself (MGENC) is visible
 * and references the same patient. Explorer is excluded because D-12 (`findOpenPatientExplorerPill`)
 * already catches it with a more specific message.
 *
 * Same matching rules as `findOpenPatientExplorerPill`: component key, `isHidden !== false`.
 */
export const findOtherOpenPillForPatient = (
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
    // Skip the Explorer (handled by D-12) and the Merge Encounter tab itself.
    if (functionCode === MidasFunctions.NAV || functionCode === MidasFunctions.MGENC) {
      continue;
    }
    if (Number(pillPatientOID) === patientOID) {
      return item;
    }
  }

  return null;
};

export const findOpenPatientExplorerPill = (
  openItems: readonly CMComponent[] | null | undefined,
  patientOID: number
): CMComponent | null => {
  // A zero/absent patient is never "blocked by an Explorer pill" — it is D-10's unresolved-patient
  // refusal instead, raised separately. Returning null here keeps the two refusals from masking each
  // other, and stops `NAV|0` from ever matching a real pill.
  if (!openItems?.length || !(patientOID > 0)) {
    return null;
  }

  for (const item of openItems) {
    if (!item || item.isHidden !== false) {
      continue;
    }
    // `split('|')` rather than a template comparison: a key with extra segments (a future Explorer
    // variant keyed on patient + encounter) must still match on its first two, exactly as
    // `isSameEncounter` destructures four segments from keys that carry them.
    const [functionCode, pillPatientOID] = `${item.componentKey ?? ''}`.split('|');
    if (functionCode === MidasFunctions.NAV && Number(pillPatientOID) === patientOID) {
      return item;
    }
  }

  return null;
};
