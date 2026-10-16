/**
 * A term read from a dictionary for the Assignment Definition tab. `key` is the term's OID — the value
 * written to a `HCMStaffAssignMethodAssignment` field for the assignment dropdowns, and the facility
 * being configured for the facility grid.
 *
 * The assignment method itself is `HCMStaffAssignMethod` in the generated API client — this is only the
 * option shape the screen and its sidebar drawer pass between each other.
 */
export interface AssignmentFieldOption {
  key: number;
  text: string;
  /** The term's dictionary code, carried so a saved `DictTerm` can be written back whole. */
  code?: string;
}
