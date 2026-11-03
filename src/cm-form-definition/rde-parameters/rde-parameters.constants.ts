import { FormControl } from '@angular/forms';
import { RDEParameters } from 'projects/cm-midas-api';
import { IDEntity, PillEntity } from 'src/cm-model/public-api';

/**
 * Remote Data Entry Parameters (RDEP) — tab keys for validation and navigation.
 *
 * Numeric on purpose: `ModuleComponent.processInvalidSave` resolves a field's tab through
 * `tabsEnum[tabReference.ByField[field]]`, i.e. a reverse lookup from the numeric value to the member
 * name. A string enum has no reverse mapping, so `invalidTabAndFields` would never be populated and the
 * tab warning icon would never show. The member NAMES (`'Parameters'`, `'FieldHelp'`) are the keys
 * `isTabValid(...)` reads.
 */
export enum RdeParametersTabs {
  Parameters,
  FieldHelp,
}

/** Visible `sympl-tab` names (sentence case, divergence D-6). */
export const RDE_PARAMETERS_TAB_NAMES = {
  [RdeParametersTabs.Parameters]: 'Parameters',
  [RdeParametersTabs.FieldHelp]: 'Field help',
} as const;

/** Max length of an RDE section description (legacy `wpDetailsRisk/Patrel.MaxLength = 300`). */
export const RDE_SECTION_DESCRIPTION_MAX_LENGTH = 300;
/** Max length of a help text / the general instructions (legacy `WordProcessTextBoxNew` 32 500). */
export const RDE_HELP_TEXT_MAX_LENGTH = 32500;

/** Facility lookup style, fixed to Dictionary lookup (PO 2026-10-15: the option is retired, lookup is the
 * default). `FacilityIsDictionary` stays in the form and the payload because SaveParameters writes every
 * `RDE_Parameters` member and the RDE app still reads it to pick the Facility control. */
export const RDE_FACILITY_IS_DICTIONARY = true;

/** The record this page edits. `RDE_Parameters` is a singleton with no OID / LockID; the intersection with
 * `IDEntity` only satisfies `ModuleComponent<T extends IDEntity>` (all members optional). */
export type RdeParametersData = RDEParameters & IDEntity;

/** Typed reactive form — one control per persisted `RDE_Parameters` member (plus the Employee Health
 * description, divergence D-4). */
export interface RdeParametersForm {
  FacilityIsDictionary: FormControl<boolean>;
  RDERiskScreen: FormControl<boolean>;
  RDERiskDescription: FormControl<string>;
  RDEPatrelScreen: FormControl<boolean>;
  RDEPatrelDescription: FormControl<string>;
  RDEEmployeeScreen: FormControl<boolean>;
  RDEEmployeeDescription: FormControl<string>;
  FacilityHelpText: FormControl<string>;
  EventDateHelpText: FormControl<string>;
  OccurredOnHelpText: FormControl<string>;
  RDEGeneralInstructions: FormControl<string>;
}

/** Section checkbox → the description it gates (disabled, value kept, while unchecked — legacy read-only). */
export const RDE_SECTION_DESCRIPTION_PAIRS: ReadonlyArray<{
  screen: 'RDERiskScreen' | 'RDEPatrelScreen' | 'RDEEmployeeScreen';
  description: 'RDERiskDescription' | 'RDEPatrelDescription' | 'RDEEmployeeDescription';
}> = [
  { screen: 'RDERiskScreen', description: 'RDERiskDescription' },
  { screen: 'RDEPatrelScreen', description: 'RDEPatrelDescription' },
  { screen: 'RDEEmployeeScreen', description: 'RDEEmployeeDescription' },
];

/** Field → tab map consumed by `processInvalidSave` / `isTabValid`. Only validated fields are listed. */
export const getRdeParametersTabReference = (): { ByField: Record<string, RdeParametersTabs> } => ({
  ByField: {
    RDERiskDescription: RdeParametersTabs.Parameters,
    RDEPatrelDescription: RdeParametersTabs.Parameters,
    RDEEmployeeDescription: RdeParametersTabs.Parameters,
    FacilityHelpText: RdeParametersTabs.FieldHelp,
    EventDateHelpText: RdeParametersTabs.FieldHelp,
    OccurredOnHelpText: RdeParametersTabs.FieldHelp,
    RDEGeneralInstructions: RdeParametersTabs.FieldHelp,
  },
});

/** Pill state. `selectedTab` (the active `sympl-tab` name) and the validation flags come from `PillEntity`. */
export interface RdeParametersStorageEntity extends PillEntity {
  /** Raw form value (includes disabled descriptions) at the moment the pill was left. */
  formValue?: RdeParametersData;
}
