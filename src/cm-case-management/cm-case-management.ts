export interface customTable {
  tableHeader: {
    headerName: string; // column header name
    headerCssClass: string; // column header css class
    isSortEnabled?: boolean; // sorting option for the column header
    isMandatory?: boolean;
  };
  rowCssClass?: string; // styles for the particular data of a given column and row
  formControl?: string; // formControlName for the given column and row
  isHyperLink?: boolean;
  isFile?: boolean;
  isSearchable?: boolean;
  isFormArray?: boolean;
  formArray?: string;
  isMultyDictionary?: boolean;
  preferDisplayValue?: boolean; // show the dictionary value's DisplayValue instead of Name when collapsed
}

export interface customGridStateManagement {
  DepartmentAttribution: expandRowDetail;
  NonAttributedCauses: expandRowDetail;
  PhysicianAttribution: expandRowDetail;
  Appeals: expandRowDetail;
  Entry: expandRowDetail;
  ShippingInformation: expandRowDetail;
  Causes: expandRowDetail;
}

export interface dischargeGridStateManagement {
  currentAgency: expandRowDetail;
  patientdependents: expandRowDetail;
  patientcaretakers: expandRowDetail;
  SDOHTerms: expandRowDetail;
  Raceethnicity: expandRowDetail;
}

export interface pTableParameters {
  cssClass?: string; // CSS for the table
  id?: string; // table Id
  dataKey?: string | number;
  scrollHeight?: number; //ScrollHeight for the table
  columnResizeMode?: string;
  responsiveLayout?: string;
  scrollable?: boolean;
  lazy: boolean;
  selectionMode?: string;
  compareSelectionBy?: string;
  reorderableColumns?: boolean;
  editMode?: string;
  rowExpandMode?: string;
  expandableRows?: boolean;
  emptyGridMessage?: string; // Text to be displayed when no data is present for the table
  actionsRowFrozen?: boolean; // Action column need to be frozen
  addText?: string; // Layout header when new entry is made
  editText?: string; // Layout header when entry is being edited
  tableHeight?: string; // Max height for the table (remove scroll bar on Add/Edit/Expand)
  heightPro?: string; // height of the table (remove scroll bar on Add/Edit/Expand)
  deleteText?: string; // Text to be displayed in the delete pop-up modal
  headerConfigSort?: {
    field: string;
    dataType: 'string' | 'number' | 'date';
    isDictionary?: boolean;
    /** Sort a dictionary field by its `DisplayValue` (falling back to `Name`) instead of always `Name`,
     *  matching the collapsed cell's own `preferDisplayValue` precedence (`customTable.preferDisplayValue`). */
    preferDisplayValue?: boolean;
  }[];
  deleteTitle?: string;
  SelectionRequired?: boolean;
  isExpandInError?: boolean;
  searchData?: {
    searchLabel?: string;
    searchPlaceholder?: string;
    searchValue?: string;
  };
  actionsButton?: Boolean;
  pagination?: Boolean;
  tooltipEnable?: Boolean;
  /** Render the collapsed-row cell tooltip into <body> rather than inside the table, so it is not clipped by the
   * grid's scroll wrapper or by a host tab's overflow box.  Unlike tooltipEnable this changes *only* the tooltip's
   * container - it does not gate the tooltip on the text being ellipsized, and it does not alter the expansion
   * layout - so a grid whose columns size to their content can escape the clipping without losing the tooltip. */
  tooltipOnBody?: Boolean;
  expandViewGrid?: Boolean; // To avoid the expand view of the grid
  documentTotalCount?: number;
  currentPage?: number;
  documentLength?: number;
  documentList?: boolean;
  isPortrait?: boolean;
  isLoading?: boolean; // Flag to indicate data is being loaded
}
export interface expandRowDetail {
  ID: number;
  Status: boolean;
}
