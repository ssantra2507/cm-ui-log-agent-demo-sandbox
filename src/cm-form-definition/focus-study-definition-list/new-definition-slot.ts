import { CMComponent } from 'src/cm-model/core';

/**
 * Allocates the next unused **negative** `FormOID` slot for an unsaved new definition (spec-02 §6.3).
 *
 * Every `Create Focus Study` click must open a *new* pill, but `GetPillKey` for
 * `FocusDefinitionDef` yields `FD|0|0|0|0` for every unsaved definition, so `Navigation` would
 * route the second Create into the first pill. A synthetic negative slot makes the keys distinct
 * (`FD|0|0|-1|0`, `FD|0|0|-2|0`, …) without changing `GetPillKey` or `Navigation`.
 *
 * The state lives in `OpenitemsService`'s open items — deliberately not in the listing component,
 * which dies with its own pill. A slot is therefore *reused* as soon as its pill saves (the
 * editor's `rewriteURL` rewrites the key with the real OID) or closes.
 *
 * @param openItems the current open-item (pill) list
 * @param functionCode the function code the pill keys start with — `FD` for Focus Definition. RDE passes
 *   `RDED` **and** the three per-type codes: a new RDE pill opens under `RDED` and is rekeyed to the chosen
 *   type's code by the create modal, so a slot must be unused under all four or two pills could share a key.
 * @returns the first negative slot not present in any open pill key: -1, then -2, …
 */
export const allocateNewDefinitionSlot = (
  openItems: CMComponent[],
  functionCode: string | readonly string[] = 'FD'
): number => {
  const codes: readonly string[] = typeof functionCode === 'string' ? [functionCode] : functionCode;
  const used = new Set<number>();
  (openItems ?? []).forEach((item) => {
    const parts = item?.componentKey?.split('|') ?? [];
    if (!codes.includes(parts[0])) {
      return;
    }
    // GetPillKey: <fc>|<patientOID>|<encounterOID>|<formOID>|<episodeOID>
    const formOID = Number(parts[3]);
    if (Number.isFinite(formOID) && formOID < 0) {
      used.add(formOID);
    }
  });

  let slot = -1;
  while (used.has(slot)) {
    slot -= 1;
  }
  return slot;
};
