import { MidasFunctions } from 'projects/cm-midas-api';
import { CMComponent } from 'src/cm-model/core';

import { findOpenPatientExplorerPill } from './explorer-open-gate';

/**
 * The four cases task 18.26b's Task 3 names for this gate: no pill, a pill on a different patient, a
 * pill on this patient, and the pill this tab itself opened via *Open in Patient Explorer* (which is the
 * same shape as the third case and must refuse identically — the gate cannot know who opened it, and
 * must not special-case itself, or the merge would proceed with a stale Explorer showing pre-merge data).
 */
describe('findOpenPatientExplorerPill', () => {
  const pill = (componentKey: string, isHidden = false): CMComponent =>
    ({ componentKey, isHidden, description: 'Patient Explorer' }) as CMComponent;

  it('returns null when there are no open items at all', () => {
    expect(findOpenPatientExplorerPill([], 1234)).toBeNull();
    expect(findOpenPatientExplorerPill(null, 1234)).toBeNull();
    expect(findOpenPatientExplorerPill(undefined, 1234)).toBeNull();
  });

  it('returns null when the only Patient Explorer pill is on a different patient', () => {
    const items = [pill(`${MidasFunctions.NAV}|9999`)];

    expect(findOpenPatientExplorerPill(items, 1234)).toBeNull();
  });

  it('returns the pill when Patient Explorer is open on this patient', () => {
    const target = pill(`${MidasFunctions.NAV}|1234`);
    const items = [pill('MVENC'), pill(`${MidasFunctions.NAV}|9999`), target];

    expect(findOpenPatientExplorerPill(items, 1234)).toBe(target);
  });

  it('still returns the pill this tab itself opened — the gate cannot and must not special-case itself', () => {
    const selfOpened = pill(`${MidasFunctions.NAV}|1234`);

    expect(findOpenPatientExplorerPill([selfOpened], 1234)).toBe(selfOpened);
  });

  it('ignores a hidden (closed) Explorer pill — closed pills stay in the list with isHidden true', () => {
    const items = [pill(`${MidasFunctions.NAV}|1234`, true)];

    expect(findOpenPatientExplorerPill(items, 1234)).toBeNull();
  });

  it('never matches when the patient OID is unresolved — that is D-10’s refusal, not this one', () => {
    const items = [pill(`${MidasFunctions.NAV}|0`)];

    expect(findOpenPatientExplorerPill(items, 0)).toBeNull();
  });

  it('matches on the pill key, not the pill title', () => {
    const misleading = { componentKey: 'MVENC|1234', isHidden: false, description: 'Patient Explorer' } as CMComponent;

    expect(findOpenPatientExplorerPill([misleading], 1234)).toBeNull();
  });
});
