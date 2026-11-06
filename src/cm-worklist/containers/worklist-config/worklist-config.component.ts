import { AfterViewInit, Component, OnInit, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { WorklistColumns } from 'src/cm-core/classes/worklist';
import { WorklistService, AuthenticationService } from 'src/cm-services/public-api';
import { Table } from 'primeng/table';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  DictTerm,
  SmarTrackWorklistColumn,
  SmarTrackWorklistColumnSettings,
  SmarTrackWorklistColumnType,
  SmarTrackWorklistSortSetting,
} from 'projects/cm-midas-api';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { DictionaryLocalComponent } from 'src/cm-core/controls/dictionarylocal/dictionarylocal.component';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
interface colOptions {
  Title?: string;
  ColumnType?: string;
}
/** component declaration for the Worklist Configuration Screen */
@Component({
  standalone: false,
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'worklist-config',
  templateUrl: './worklist-config.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./worklist-config.component.scss'],
})

/** worklist config component class declaration */
export class WorklistConfigComponent extends CleanUpComponent implements OnInit, AfterViewInit {
  /** Accessor to use enum in HTML */
  SmarTrackWorklistColumnType = SmarTrackWorklistColumnType;

  /** the title of the page */
  title = 'Configure Worklist';
  /** boolean to determine if options have been updated on the form */
  optionsupdated = false;
  /** shown indicates if the form is shown or hidden. */
  shown = false;

  /** View Child for the Add Field Dictionary control */
  @ViewChild('adddict') adddict: DictionaryLocalComponent;

  /** View Child for the Horizontal Prime NG table control */
  @ViewChild('hortable') hortable: Table;

  @ViewChild('verttable') verttable: Table;

  /** Worklist Column Dictionary contains all non-visible columns and is used for the Add Column list. */
  wlColumnDict: DictLookupAndLookupResults;

  /** filtered items include all dictionary items that are in the ColumnsToAdd list. */
  filtereditems: DictTerm[] = [];

  /** columnToAdd is the bound column to be added to the list. */
  columnToAdd: DictTerm;

  /** selected Columns holds the column object for any column being displayed. */
  selectedColumns: SmarTrackWorklistColumn[];

  /** ColumnSettings holds the entire return object from the getColumnSettings method. */
  columnSettings: SmarTrackWorklistColumnSettings;

  /** Sort holds the sorting settings which are copied from columnSettings and on save updated into columnSettings */
  sort: SmarTrackWorklistSortSetting[] = [
    { SortBy: SmarTrackWorklistColumnType.None, SortOrder: 0 },
    { SortBy: SmarTrackWorklistColumnType.None, SortOrder: 0 },
    { SortBy: SmarTrackWorklistColumnType.None, SortOrder: 0 },
  ];
  /** sort 0 is the first item in the sort array */
  sort0: SmarTrackWorklistSortSetting = { SortBy: SmarTrackWorklistColumnType.None, SortOrder: 0 };
  /** sort 1 is the second item in the sort array */
  sort1: SmarTrackWorklistSortSetting = { SortBy: SmarTrackWorklistColumnType.None, SortOrder: 0 };
  /** sort 2 is the third item in the sort array */
  sort2: SmarTrackWorklistSortSetting = { SortBy: SmarTrackWorklistColumnType.None, SortOrder: 0 };

  /** freezePoint is an integer indicating what position the Freeze Point indicator is at.  Can not find this in the Column Settings. */
  freezePoint = 1;

  /** touched tracks the state of the form. */
  touched = false;

  /** empty item list message for when no columns are selected. */
  emptyItemListMessage = 'Select and Add to your Columns\nUsing the Lookup Above\n\nReorder Items Using Drag-and-Drop.';

  /** constructor method for the Worklist Options form
   * @param modalRef is the modal object for this popup form
   * @param authenticationService is the authentication service, needs to be public for Unit Tests
   * @param worklistService is the worklist service
   * @param helpService is the instance of Help Service.
   * @param commonProperties is the instance of CommonPropertiesService
   */
  constructor(
    public modalRef: BsModalRef,
    private authenticationService: AuthenticationService,
    private worklistService: WorklistService,
    protected helpService: HelpService,
    private commonProperties: CommonPropertiesService
  ) {
    super();
  }

  /** ngOnInit loads the column settings. */
  ngOnInit() {
    if (this.authenticationService.getUser()) {
      let nFrozenCols = 1;
      const storedFrozenCols = this.commonProperties.getMidasCareManagementWLFP();
      if (storedFrozenCols) {
        nFrozenCols = storedFrozenCols;
      }
      this.freezePoint = nFrozenCols;

      this.subSink.sink = this.worklistService.getColumnSettings().subscribe(
        (response) => {
          this.updateColumnSettings(response);
        },
        (err) => console.log(err)
      );
    }
  }

  ngAfterViewInit() {
    this.verttable.el.nativeElement?.childNodes[0]?.classList?.forEach((classValue) => {
      this.verttable?.el?.nativeElement?.childNodes[0]?.classList?.remove(classValue);
    });
  }

  /** updateColumnSettings is used to update the page column settings from either the Restore Defaults or the page initialization
   * @param response is the object returned from the successful REST call to retrieve the column settings.
   */
  updateColumnSettings(colSettings: SmarTrackWorklistColumnSettings) {
    if (colSettings) {
      // over-write default worklist sort settings array, if applicable
      if (colSettings.SortSettings) {
        for (let i = 0; i < colSettings.SortSettings.length; i++) {
          this.sort[i] = colSettings.SortSettings[i];
        }
      }
      this.updateSorts();
      /** Worklist Column list */
      const wlColumns = new WorklistColumns();
      colSettings.Columns = wlColumns.FilterColumnsForSecurity(colSettings.Columns, this.authenticationService);
      let cntSelectedColumns = 0;
      for (const column of colSettings.Columns) {
        if (column.Visible) {
          cntSelectedColumns++;
        }
      }
      if (this.freezePoint > cntSelectedColumns - 2) {
        this.freezePoint = cntSelectedColumns - 2;
      }
      if (this.freezePoint < 1) {
        this.freezePoint = 1;
      }

      this.columnSettings = colSettings;
      this.selectedColumns = [];
      this.wlColumnDict = {};
      this.wlColumnDict.Results = { Title: 'Columns', Results: [], ColumnHeaders: ['Name'] };
      for (let i = 0; i < colSettings.Columns.length; i++) {
        this.wlColumnDict.Results.Results.push({
          OID: i,
          Name: colSettings.Columns[i].Title,
          Code: colSettings.Columns[i].ColumnType,
        });

        if (colSettings.Columns[i].Visible) {
          this.selectedColumns.push(colSettings.Columns[i]);
          this.filtereditems.push({
            OID: i,
            Name: colSettings.Columns[i].Title,
            Code: colSettings.Columns[i].ColumnType,
          });
          if (this.selectedColumns.length === this.freezePoint) {
            const freezeCol: SmarTrackWorklistColumn = {
              ColumnType: SmarTrackWorklistColumnType.None,
              Title: 'Freeze Columns Above',
              Position: 2,
              Visible: true,
              Width: 0,
            };
            this.selectedColumns.push(freezeCol);
          }
        }
      }
    } else {
      console.log('No Column Settings Available.');
    }
  }
  /** method will split out the sort array into 3 elements in order to ensure that the data is bound at a single item level.
   * @param reset flag to reset (remove) all sort settings [default = false]
   */
  updateSorts(reset: boolean = false) {
    if (reset) {
      this.sort = [
        { SortBy: SmarTrackWorklistColumnType.None, SortOrder: 0 },
        { SortBy: SmarTrackWorklistColumnType.None, SortOrder: 0 },
        { SortBy: SmarTrackWorklistColumnType.None, SortOrder: 0 },
      ];
    }
    this.sort0 = this.sort[0];
    this.sort1 = this.sort[1];
    this.sort2 = this.sort[2];
  }
  /** method will split out the sort array into 3 elements in order to ensure that the data is bound at a single item level. */
  updateFromSort() {
    this.sort[0] = this.sort0;
    this.sort[1] = this.sort1;
    this.sort[2] = this.sort2;
  }

  /** closes the form without saving */
  close() {
    this.shown = false;
    this.modalRef.hide();
  }

  /** saves the worklist configuration and then closes the form */
  save() {
    // Construct object
    const saveCols: SmarTrackWorklistColumnSettings = Object.assign({}, this.columnSettings);
    // Add Columns
    for (const column of saveCols.Columns) {
      column.Visible = false;
    }
    for (let i = 0; i < this.selectedColumns.length; i++) {
      const col = saveCols.Columns.find((obj) => obj.ColumnType === this.selectedColumns[i].ColumnType);
      if (col) {
        col.Visible = true;
        col.Width = this.selectedColumns[i].Width;
        col.Position = i + 1;
      }
    }
    // Add IncompleteWorklistsOnly (default)
    saveCols.IncompleteWorklistsOnly = false;
    // Add SortSettings
    this.updateFromSort();
    saveCols.SortSettings = this.sort;
    // Save the frozen column position to local storage.
    const selCol = this.selectedColumns.findIndex((obj) => obj.ColumnType === SmarTrackWorklistColumnType.None);
    this.freezePoint = selCol;
    this.commonProperties.setMidasCareManagementWLFP(this.freezePoint);

    if (this.authenticationService.getSessionId()) {
      this.subSink.sink = this.worklistService.saveColumnSettings(saveCols).subscribe(
        (successful) => {
          if (successful) {
            this.optionsupdated = true;
            this.close();
          } else {
            // what to do when we fail to save?
            console.log('Failed to save Worklist Configuration');
          }
        },
        (err) => console.log(err)
      );
    }
  }

  /** add a column to the display list. */
  addColumn() {
    if (this.columnToAdd?.OID > 0) {
      const col = this.columnSettings.Columns.find((obj) => obj.ColumnType === this.columnToAdd.Code);
      if (col) {
        this.selectedColumns.push(col);
      }
      this.filtereditems.push(this.columnToAdd);
      this.filtereditems = this.filtereditems.splice(0); // trigger update for filtereditems

      // force the typeahead dictionary control to be empty.
      this.columnToAdd = null;
      this.adddict.value = null;
    }
    this.touched = true;
  }

  /** removeColumn removes a column from the list. selected column list
   * @param item is the item being removed.
   */
  removeColumn(item: SmarTrackWorklistColumn) {
    const selCol = this.selectedColumns.findIndex((obj) => obj.ColumnType === item.ColumnType);
    if (selCol >= 0) {
      const filteritem = this.filtereditems.findIndex((obj) => obj.Code === this.selectedColumns[selCol].ColumnType);
      this.filtereditems.splice(filteritem, 1);
      this.filtereditems = this.filtereditems.splice(0); // trigger update.
      this.selectedColumns.splice(selCol, 1);
    }
    this.touched = true;
  }

  /** restoreDefaults reloads the default column settings from the server */
  restoreDefaults() {
    this.subSink.sink = this.worklistService.getDefaultColumnSettings().subscribe(
      (response) => {
        this.freezePoint = 1;
        this.updateColumnSettings(response);
        this.touched = true;
      },
      (err) => console.log(err)
    );
    // restores sort settings
    this.updateSorts(true);
  }

  /** trackColResize saves the updated column sizes to the selectedColumns array */
  trackColResize() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let st: any = {};
    this.hortable.saveColumnWidths(st);
    st = st.columnWidths.split(',');
    for (let i = 0; i < st.length; i++) {
      this.selectedColumns[i].Width = st[i];
    }
    this.touched = true;
  }

  /** trackColReOrder ensures that the Name field does not move away from position 1. */
  trackColReOrder() {
    if (this.selectedColumns[0].ColumnType !== SmarTrackWorklistColumnType.Patient) {
      for (let i = 0; i < this.selectedColumns.length; i++) {
        if (this.selectedColumns[i].ColumnType === SmarTrackWorklistColumnType.Patient) {
          const patRow = this.selectedColumns.splice(i, 1);
          this.selectedColumns = patRow.concat(this.selectedColumns);
          break;
        }
      }
    }

    const foundpoint = this.selectedColumns.findIndex((obj) => obj.ColumnType === SmarTrackWorklistColumnType.None);
    // if the freeze point is at the end, then move it up to the desired position.
    if (foundpoint >= this.selectedColumns.length - 2) {
      let insertpoint = this.selectedColumns.length - 3;
      if (insertpoint < 1) {
        insertpoint = 1;
      }
      const tCol = this.selectedColumns.splice(foundpoint, 1);
      this.selectedColumns.splice(insertpoint, 0, tCol[0]);
    }

    this.touched = true;
  }

  /** trackRowReOrder ensures that the Name field does not move away from position 1. */
  trackRowReOrder() {
    if (this.selectedColumns[0].ColumnType !== SmarTrackWorklistColumnType.Patient) {
      for (let i = 0; i < this.selectedColumns.length; i++) {
        if (this.selectedColumns[i].ColumnType === SmarTrackWorklistColumnType.Patient) {
          const patRow = this.selectedColumns.splice(i, 1);
          this.selectedColumns = patRow.concat(this.selectedColumns);
          break;
        }
      }
    }

    const foundpoint = this.selectedColumns.findIndex((obj) => obj.ColumnType === SmarTrackWorklistColumnType.None);
    // if the freeze point is at the end, then move it up to the desired position.
    if (foundpoint >= this.selectedColumns.length - 2) {
      let insertpoint = this.selectedColumns.length - 3;
      if (insertpoint < 1) {
        insertpoint = 1;
      }
      const tCol = this.selectedColumns.splice(foundpoint, 1);
      this.selectedColumns.splice(insertpoint, 0, tCol[0]);
    }
    this.touched = true;
  }

  /** validateSorts will set the value to secondary / tertiary to None when the previous field is set to None. */
  validateSorts() {
    if (this.sort0.SortBy === SmarTrackWorklistColumnType.None) {
      this.sort1.SortBy = SmarTrackWorklistColumnType.None;
    }
    if (this.sort1.SortBy === SmarTrackWorklistColumnType.None) {
      this.sort2.SortBy = SmarTrackWorklistColumnType.None;
    }
    this.touched = true;
  }

  /**
   * Loads Help Documentation
   */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('Worklist_DisplayOptions');
  }
  identify(col: colOptions) {
    return col?.Title;
  }
}
