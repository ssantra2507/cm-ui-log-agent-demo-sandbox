import { BaseFieldTypes } from 'projects/cm-midas-api';

export interface ReportSelectionCriteria {
  fieldId: string;
  fieldType: BaseFieldTypes;
  label: string;
  required: boolean;
  operator?: string;           // 'Between', 'EqualTo', 'InList', etc.
  dictionaryLookup?: string;   // Dictionary name for lookups
  options?: { key: string; text: string }[];  // For categorical/list
  defaultValue?: string | number | boolean | string[];
  validation?: {
    min?: number;
    max?: number;
    maxLength?: number;
    pattern?: string;
  };
}

export interface ReportCriteriaGroup {
  groupLabel?: string;
  fields: ReportSelectionCriteria[];
  logicalOperator?: 'AND' | 'OR';  // How fields are combined
}
