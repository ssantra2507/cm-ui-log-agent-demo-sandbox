import { CPMSMapper, CPMSMapperGroup, CPMSMapperGroupStandardTerm, MidasFunctions } from 'projects/cm-midas-api';
import { PillEntity } from 'src/cm-model/public-api';

/** A standard-term node in the left-pane tree view model (derived, recompute-on-read). */
export interface CpmsTreeTermVM {
  /** The live model object from the loaded graph — the save payload reads this same reference. */
  term: CPMSMapperGroupStandardTerm;
  name: string;
  /** MappedTerms.length — the "🔗 N links" badge; hidden when 0. */
  linkCount: number;
}

/** A dictionary-group node in the left-pane tree view model. */
export interface CpmsTreeGroupVM {
  /** The live model object from the loaded graph. */
  group: CPMSMapperGroup;
  /** Index of the group in the loaded graph's Groups[] — stable across the search filter. */
  index: number;
  name: string;
  /** Count of standard terms with ≥1 mapping — the "N/M mapped" badge numerator. */
  mappedCount: number;
  /** Total standard terms — the badge denominator. */
  totalCount: number;
  terms: CpmsTreeTermVM[];
}

/**
 * Pill/session-storage entity for the CPMS Mapping form. Carries the whole loaded graph so a pill
 * restore re-shows exactly what the user had, plus which tree node was selected/expanded.
 */
export interface CpmsMappingStorageEntity extends PillEntity {
  functionCode?: MidasFunctions;
  /** The whole facility mapping graph, mutated in place — this IS the save payload. */
  theData?: CPMSMapper;
  /** Selected group's index in Groups[] (-1 = none). */
  selectedGroupIndex?: number;
  /** Selected standard term's index in the group's StandardTerms[] (-1 = none). */
  selectedTermIndex?: number;
  /** Expanded group indices. */
  expandedGroups?: number[];
}
