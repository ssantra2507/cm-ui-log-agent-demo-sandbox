export class FormDefinitionConstants {
  public static readonly FACILITY = 'Facility';
  public static readonly DROPDWON = 'DROP DOWN SINGLE SELECT';
  public static readonly keyPath = 'indexKey';
}

/**
 * User Fields definitions an RDE definition can reference (U-10 / D-14). Saving or deleting one of
 * these adds an RDE re-save reminder to the success toast. Legacy lists Risk + Patient Relations
 * (`UserFormDefinition.vb:5521`, `mExtendedRDEModules`); Employee Health was added by product.
 * Matched case-insensitively on the stored name, as legacy's `InStr` match does.
 */
export const RDE_LINKED_UF_DEFINITIONS: readonly string[] = [
  'EMPLOYEE HEALTH USER FIELDS',
  'PATIENT RELATIONS USER FIELDS',
  'RISK MANAGEMENT USER FIELDS',
];
