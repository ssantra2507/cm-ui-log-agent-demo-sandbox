export interface customTable {
  tableHeader: {
    headerName: string;
    headerCssClass: string;
    isSortEnabled?: boolean;
  };
  rowCssClass?: string;
  formControl?: string;
  isHyperLink?: boolean;
  isComments?: boolean;
}

export interface customGridStateManagement {
  DepartmentAttribution: number;
  NonAttributedCauses: number;
  PhysicianAttribution: number;
  Appeals: number;
}

export interface pTableParameters {
  cssClass?: string;
  id?: string;
  dataKey?: string | number;
  scrollHeight?: number;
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
  emptyGridMessage?: string;
  actionsRowFrozen?: boolean;
  addText?: string;
  editEntry?: string;
  headerConfigSort?: { field: string; dataType: 'string' | 'number' | 'date'; isDictionary?: boolean }[];
}
