import { Provider } from '@angular/core';

import { CriteriaFieldRegistry } from './criteria-field-registry.service';
import { CRITERIA_FIELD_TYPES, CriteriaFieldTypeDef } from './criteria-grid.types';

/** Adds response types. These resolve BEFORE the built-ins, so a consumer can also override one. */
export const provideCriteriaFieldType = (...types: Array<CriteriaFieldTypeDef>): Array<Provider> =>
  types.map((type) => ({ provide: CRITERIA_FIELD_TYPES, useValue: type, multi: true }));

/**
 * Goes on the HOST component that owns the form, not on the grid: the grid renders through the registry
 * while the host saves through it, and both must resolve a criterion the same way. `CMValidators` is
 * feature-module-provided, so the registry cannot be `providedIn: 'root'`.
 */
export const provideCriteriaGrid = (...types: Array<CriteriaFieldTypeDef>): Array<Provider> => [
  CriteriaFieldRegistry,
  ...provideCriteriaFieldType(...types),
];
