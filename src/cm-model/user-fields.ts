import { BaseFieldTypes } from 'projects/cm-midas-api/model/baseFieldTypes';

export type RadioControlDataType = { value: string; label: string };

export type ControlDataType = RadioControlDataType | string | boolean | number | { Name: string; OID: string };

export class UserFieldsModel {
  isVisible: Map<string, boolean>;
  isDisabled: Map<string, boolean>;
  isRequired: Map<string, boolean>;
  isReadOnly: Map<string, boolean>;
  isMandatory: Map<string, boolean>;
  isSecureComments: Map<string, boolean>;
  fieldType: Map<string, BaseFieldTypes>;
  categoricalFields: Map<string, { value: ControlDataType; label: string }>;
  isInquiry: boolean;
  tabList: string[];
  invalidGrids?: string[];
  invalidMultiDictControls?:string[];
  /** Mirrors `cm-tab-user-fields`' `deferInitialValidation` input for the field templates. */
  deferInitialValidation?: boolean;
}
