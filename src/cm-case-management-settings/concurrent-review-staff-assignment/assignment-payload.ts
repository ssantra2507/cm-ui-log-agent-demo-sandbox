import { DictTerm } from 'projects/cm-midas-api';

/** An option either screen offers, as much of it as building a term needs. */
interface TermOption {
  key: string | number;
  text: string;
}

/**
 * How the two Assignment Definition screens build the `DictTerm`s `HCMStaffAssignMethodSet` is given.
 *
 * Every term on an assignment record is written, including the ones the record is not using: the
 * endpoint reads all of `Facility`, `SingleAssignment`, `FirstAssignment` and `SecondAssignment` off
 * each entry, and a term left out or sent as null fails the write with a 500. An unused field is a zero
 * term instead, which is what the endpoint reads as "not set".
 */

/** The term for a field that is not in use — `{ OID: 0, Name: null }`, never null itself. */
export const emptyTerm = (): DictTerm => ({ OID: 0, Name: null });

/**
 * The facility a site-wide assignment is written against.
 *
 * The shared page defines one assignment for the whole site, so there is no facility to name: the
 * endpoint takes facility 1 with no name for it. The facility that came back with the stored method is
 * deliberately not written back — it is where the site's one assignment happens to be held, not a
 * facility the user chose.
 */
export const sharedAssignmentFacility = (): DictTerm => ({ OID: 1, Name: null });

/** The chosen field as a term, or the zero term when no field has been chosen. */
export const assignmentTerm = (options: TermOption[], oid: number | null): DictTerm => {
  const option = options.find((candidate) => Number(candidate.key) === Number(oid));
  return option ? { OID: Number(option.key), Name: option.text } : emptyTerm();
};
