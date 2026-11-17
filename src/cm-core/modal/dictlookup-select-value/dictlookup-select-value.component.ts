import {
  AfterContentInit,
  AfterViewInit,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  OnInit,
  ViewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { from } from 'linq-to-typescript';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { Table, TableModule } from 'primeng/table';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  DictDisplayFields,
  DictFilter,
  Dictionary,
  DictLookupParameters,
  DictLookupResults,
  DictTerm,
  MidasFunctions,
} from 'projects/cm-midas-api';
import { Paging } from 'src/cm-model/public-api';
import { DictionaryService } from 'src/cm-services/public-api';
import { fromEvent } from 'rxjs';
import { debounceTime, distinctUntilChanged, filter, take, tap } from 'rxjs/operators';
import { DeviceDetectorService } from 'ngx-device-detector';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DictTermItem } from 'src/cm-core/controls/commondictionary.component';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { NgSelectModule } from '@ng-select/ng-select';
import { DictionaryColumn, DictionaryEnum } from '../../classes/dictionaries';
import { TextComponent } from '../../controls/text/text.component';
import { IndicatordetailsComponent } from '../dictlookup/indicatordetails/indicatordetails.component';
import { AddToDictionaryModalComponent } from '../dictlookup/addToDictionary/addToDictionary.component';

/** Extended DictTerm with selection capability */
export interface DictTermWithSelection extends DictTerm {
  selected?: boolean;
}

/**
 * The dictionary Lookup component is used for all dictionary lookups across nearly every function in the application.
 * This is a generic tool designed to be embedded in a modal for both single and multi select dictionaries.
 */
@Component({
  selector: 'cm-app-dictlookup-select-value',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CommonModule, FormsModule, CmCoreModule, TableModule, NgSelectModule, TooltipModule],
  templateUrl: './dictlookup-select-value.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './dictlookup-select-value.component.scss',
})

/**
 * The dictionary Lookup component is used for all dictionary lookups across nearly every function in the application.
 * This is a generic tool designed to be embedded in a modal for both single and multi select dictionaries.
 */
export class DictlookupSelectValueComponent
  extends CleanUpComponent
  implements OnInit, AfterContentInit, AfterViewInit
{
  /** seedValue */
  public seedValue: string;
  /** dictionary */
  public dictionary: Dictionary;
  /** title */
  public title: string;
  /** lookup title */
  public lookuptitle: string;
  /** Field Label text of the dictionary */
  public fieldLabelText: string;
  /** search Selectors */
  public searchSelectors: string[] = [];
  /** column Definitions used for data table */
  public columnDefs: DictionaryColumn[];
  /** row Data used for data Table */
  public rowData: DictTermWithSelection[];
  /** paging used for the paging controls */
  public paging = {} as Paging;
  /** string for list of OIDs present in current multiple array (multiple only) */
  public ignoreList: DictTermItem[] | number[];
  /** Wrapper Height */
  public wrapperHeight = 0;
  /** grid height */
  public gridHeight = '0px';
  /** grid selection mode */
  public selectionMode: 'single' | 'multiple';
  /** dictionary contains search string */
  public dictContains: string;
  /** dictionary begins with search string */
  public dictBeginsWith: string;
  /** dictionary search by */
  public dictSearchBy = 'Description';
  /** currentPageView indicates which page of a batch is being viewed */
  private currentPageView: number;
  /** selected data array which is used to indicate what data is selected to return to the host */
  public selectedData: DictTerm[] = [];
  /** selected rows array which is used to indicate which rows as selected */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private selectedRows: any[] = [];
  /** Map to track selections across all pages, keyed by numeric OID (grid rows parse OIDs as strings) */
  private allPageSelections: Map<number, DictTermWithSelection> = new Map();
  /** can adjust height boolean */
  private canAdjustHeight = false;
  /** add Terms boolean - controls if the user can add dictionary terms or not. */
  public addTerms = false;
  /** filter name */
  public filter: DictFilter;
  /** filter parameter */
  public filterParameter: string;
  public showDeactivate: boolean = false;
  /** functionCode parameter */
  public functionCode: MidasFunctions;
  /** localDataSearch boolean to tell control to look at local data instead of database data */
  public localDataSearch: boolean;
  /** false for lists that have no codes (e.g. a set of codes), so the Code column is not an empty gap */
  public showCodeColumn: boolean = true;
  /** when using local data, this JSON object is passed into the control with title and result attributes */
  public data: DictLookupResults;
  /** addlParams object is the default additional parameters object which can include things like contextdate and payer */
  public addlParams: DictLookupParameters = {};
  /** isLoaded is set to true once getData has run once or getLocalData has run once */
  public isLoaded = false;
  /**To check the user is giving  dictionary input  */
  public isDatainput = false;
  /**To pass custom Data to the dictionary  */
  public dataInput: DictTerm[];
  /** dictionary name of the table */
  public dictName: string;

  public isClosedByXButton = true;
  /** reusable class from utils */
  public setStyleProperty = Utilities.setStyleProperty;

  /** lookup Grid view child used for the grid control */
  @ViewChild('lookupGrid') lookupGrid: Table;

  /** grid wrapper view child used for the div to wrap the grid in */
  @ViewChild('gridWrapper') gridWrapper: ElementRef;

  @ViewChild('containsSearch', { static: true }) containsSearch: TextComponent;
  @ViewChild('beginWithSearch', { static: true }) beginWithSearch: TextComponent;
  /** Boolean used to enable add To Dictionary feature.*/
  public addToDictionary = false;
  /** Flag to exclude ignoreList items from being pre-selected (fix for indicator rate duplicate issue) */
  public excludeIgnoreListFromSelection = false;

  /** constructor method for the Dictionary Lookup component
   * @param dictionaryService is the REST service to lookup dictionary items
   * @param dictLookupRef is the modal dialog reference object for this component
   *  @param helpService is the instance of Help Service.
   *
   */
  constructor(
    private dictionaryService: DictionaryService,
    public dictLookupRef: BsModalRef,
    protected helpService: HelpService,
    public utils: Utilities,
    public deviceService: DeviceDetectorService,
    private modalService: BsModalService,
    protected modalRef: BsModalRef
  ) {
    super();
  }

  ngAfterViewInit() {
    this.subSink.sink = fromEvent(this.containsSearch.inp.nativeElement, 'keyup')
      .pipe(
        filter(Boolean),
        debounceTime(150),
        distinctUntilChanged(),
        tap(() => this.searchDictionary())
      )
      .subscribe();

    this.subSink.sink = fromEvent(this.beginWithSearch.inp.nativeElement, 'keyup')
      .pipe(
        filter(Boolean),
        debounceTime(150),
        distinctUntilChanged(),
        tap(() => this.searchDictionary())
      )
      .subscribe();
  }

  /** ngOnInit - Configures data table and sets the dictionary Contains search */
  ngOnInit() {
    this.isClosedByXButton = true;
    this.dictContains = this.seedValue;
    this.dictName = DictionaryEnum.SmarTrackRules;
    if (this.selectionMode === 'multiple') {
      this.setStyleProperty('0px', '--dictionary-bottom');
    } else {
      this.setStyleProperty('15px', '--dictionary-bottom');
    }
  }

  /**
   * ngAfterContentInit - runs after the content is added
   */
  ngAfterContentInit() {
    // Call searchDictionary, which builds all the necessary additional parameters and executes getData.
    this.searchDictionary();
    this.canAdjustHeight = true;
    this.updateGridHeight();
  }

  /** initializeFields - Initializes the fields if they are not properly set. */
  private initializeFields() {
    if (!this.title) {
      this.title = 'Unknown';
    }
    if (this.searchSelectors.length === 0) {
      this.searchSelectors = ['Description', 'Code'];
    }
  }

  /** buildColumns - Builds the column definitions for use in display grid
   * @param columns - Array of the columns to populate table
   * @param widths - Optional array of widths for columns parameter
   */
  private buildColumns(columns: string[], widths?: number[]): DictionaryColumn[] {
    const cols: DictionaryColumn[] = [];
    let totalWidth = 0;
    let columnsNoWidth = 0;
    for (let i = 0; i < columns.length; i++) {
      // I really do not like this hardcoded presumption.
      // Field Name cannot have punctuation.
      const fieldname = this.logicalName(columns[i].replace(/[^A-Za-z0-9_]/g, ''));
      if (widths?.length === columns.length && widths[i] < 9999) {
        cols.push({ header: columns[i], field: fieldname, width: widths[i] });
        totalWidth += widths[i];
      } else {
        cols.push({ header: columns[i], field: fieldname });
        columnsNoWidth++;
      }
    }

    if (columnsNoWidth) {
      for (let column of cols) {
        if (!column.width) {
          column.width =
            Math.round((this.gridWrapper.nativeElement.parentElement.clientWidth - totalWidth - 64) / columnsNoWidth) ??
            null;
        }
      }
    }

    return cols;
  }

  /** loadDictionaryData - Gets the data for the lookup grid which includes a dictionary search
   * @param additionalParameters - Optional JSON object of additional parameters to send to dictionary REST call.
   */
  public loadDictionaryData(additionalParameters?: DictLookupParameters): void {
    if (this.localDataSearch) {
      this.loadLocalData();
    } else {
      this.subSink.sink = this.dictionaryService
        .getDictionary(this.dictionary, additionalParameters)
        .subscribe((response) => {
          if (response) {
            this.title = response.Title;
            this.columnDefs = this.columnDefs ?? this.buildColumns(response.ColumnHeaders, response.ColumnWidths);

            if (response.Results) {
              this.rowData = this.parseDictionary(response);

              // Restore selection state from cross-page Map
              this.restorePageSelections();

              /** Update/Filter Favorites Lookup to combine modular Entry/Inquiry items */
              if (this.filter === 'ManageFavoritesFunction') {
                this.rowData = this.dictionaryService.updateFavoriteList(
                  this.rowData,
                  'Code',
                  'Name'
                ) as DictTermWithSelection[];
              }
              /** Special case for favorites: Paging will be off for now since we filter results */
              this.paging = {
                TotalBatches: response.PageCount,
                TotalCases: response.NumResults,
                WorkID: response.WorkID,
                BatchNumber: response.CurrentPage,
                SelectedBatch: response.CurrentPage,
              };
              this.currentPageView = this.paging.BatchNumber;
            } else {
              this.rowData = [];
              this.paging = { TotalBatches: 0, TotalCases: 0, WorkID: null, BatchNumber: null, SelectedBatch: null };
              this.currentPageView = 0;
            }
          }
          this.initializeFields();
          // This is a Special Case for Focus Lookup (Entry/Inquiry) functionality where  the Dictionary FocusCriteriaDefn
          // is not a true dictionary in Cache, but a global ^MIDPFC (Focus Criteria Definition) and Code is not property for this and Search by Code is Not applicable
          // Refer to the Bug 368865: UI / UX Angular: In Focus Entry and Inquiry Search by Code Option does not work
          if (this.searchSelectors.length > 0 && this.dictionary === DictionaryEnum.FocusCriteriaDefn) {
            this.searchSelectors = ['Description'];
          }

          this.isLoaded = true;
          this.updateGridHeight();
        });
    }
  }

  /** getLocalData - Called if localDataSearch is true to parse the results from the data object passed into control */
  private loadLocalData(): void {
    this.title = this.data.Title;

    this.columnDefs = this.buildColumns(this.data.ColumnHeaders, this.data.ColumnWidths);

    let dataWithSelection: DictTermWithSelection[];
    if (this.data.Results?.Dict) {
      dataWithSelection = this.parseDictionary(this.data);
    } else {
      dataWithSelection = (this.data.Results || []).map((item: DictTerm) => ({ ...item, selected: false }));
    }

    const filteredData = this.filterData(dataWithSelection);

    this.rowData = filteredData ?? [];

    // Restore selection state from cross-page Map
    this.restorePageSelections();

    this.isLoaded = true;
    this.updateGridHeight();
  }

  /** filterData - Called if localDataSearch is true to filter loca results using dictBeginsWith and dictContains controls
   * @param results - Results to filter client side because it is local data
   * @return filteredResults - The results filtered by the lookup queries
   */
  private filterData(results: DictTermWithSelection[]): DictTermWithSelection[] {
    let filteredResults = from(results);

    if (this.dictBeginsWith?.trim()) {
      filteredResults = filteredResults.where(
        (record) =>
          record[this.logicalName(this.dictSearchBy)] &&
          String(record[this.logicalName(this.dictSearchBy)])
            .toLocaleUpperCase()
            .startsWith(this.dictBeginsWith.toLocaleUpperCase().trim())
      );
    }

    if (this.dictContains?.trim()) {
      filteredResults = filteredResults.where(
        (record) =>
          record[this.logicalName(this.dictSearchBy)] &&
          String(record[this.logicalName(this.dictSearchBy)])
            .toLocaleUpperCase()
            .indexOf(this.dictContains.toLocaleUpperCase().trim()) >= 0
      );
    }

    return filteredResults.toArray();
  }

  /** parseDictionary - Takes the dictionary response and parses it out into a valid dictionary object.
   * Duplicate OIDs are dropped (AB#1786837): when the server returns the same term more than once (e.g. a
   * dictionary joined without a narrowing FunctionCode), `saveCurrentPageSelections()` iterates `rowData` in
   * order and `delete()`s an OID from `allPageSelections` whenever it sees an *unselected* row for that OID —
   * so a duplicate, never-checked copy of a row the user just checked silently erases that selection before
   * `save()` reads it back out.
   * @param dictionaryResponse is the dictionary response being parsed
   * @return an array object which represents the array of dictionary entries from the response object
   */
  private parseDictionary(dictionaryResponse: DictLookupResults): DictTermWithSelection[] {
    const result: DictTermWithSelection[] = [];
    const seenOids = new Set<string>();
    for (const entry of dictionaryResponse.Results.Dict) {
      const row = this.parseRowForDisplay(entry, dictionaryResponse.ColumnHeaders);
      const oidKey = String(row.OID);
      if (seenOids.has(oidKey)) {
        continue;
      }
      seenOids.add(oidKey);
      result.push({ ...row, selected: this.setSelectedFromSeedValue(row.OID) });
    }
    return result;
  }

  private setSelectedFromSeedValue(lookupVal): boolean {
    // When excludeIgnoreListFromSelection is true, don't pre-select items from ignoreList
    if (this.excludeIgnoreListFromSelection) {
      return false;
    }

    if (
      this.ignoreList[0] !== null &&
      this.ignoreList.findIndex((obj) => obj === parseInt(lookupVal) || parseInt(obj?.OID) === parseInt(lookupVal)) >= 0
    ) {
      return true;
    }
    return false;
  }

  /** parseRowForDisplay - Parses a data row for use in the lookup grid.  Part of this is refactoring special characters in the display.
   * @param dictRow as an object which represents the row.
   * @param dictHeaders as an object which represents the header.
   * @return JSON representation of the dictionary row
   */
  private parseRowForDisplay(dictRow, dictHeaders: string[]): DictTerm {
    // The OID is always the first piece of the row.
    let displayEntry = '{"OID":"' + dictRow.OID + '"';
    for (let header of dictHeaders) {
      displayEntry += ',';
      const dictHeader = JSON.stringify(this.logicalName(header).replace(/[^A-Za-z0-9_]/g, ''));
      displayEntry =
        dictRow[header] && dictRow[header].indexOf('"') !== -1
          ? displayEntry.concat(dictHeader, ':', JSON.stringify(dictRow[header]))
          : (displayEntry = displayEntry.concat(dictHeader, ':"', dictRow[header].replace(/\"/g, ''), '"'));
    }
    displayEntry += '}';
    // JT 2020-04-14 remove non-printable characters from displayEntry.
    return JSON.parse(displayEntry.replace(/[^\x20-\x7E]+/g, '')) as DictTerm;
  }

  /** logicalName - Takes a string and returns its logical name back.
   * @param logicalString a the column header to be transposed
   * @return the logical name for the header
   */
  private logicalName(logicalString: string): string {
    return logicalString === 'Description' ? 'Name' : logicalString;
  }

  /** searchTimer - Manages for text on a timer by running getData after 500ms of paused typing
   * @param text is the text to be searched
   * @param delay optional parameter to adjust search timer delay. Defaults to 500 ms.
   */
  public searchDictionary(): void {
    const additionalParameters: DictLookupParameters = { ...this.addlParams };

    if (this.dictSearchBy && additionalParameters.SearchColumn == null) {
      additionalParameters.SearchColumn = this.dictSearchBy;
    }

    if (this.functionCode) {
      additionalParameters.FunctionCode = this.functionCode;
    }
    if (this.filter) {
      additionalParameters.Filter = this.filter;
    }
    if (this.filterParameter) {
      additionalParameters.FilterParameter = this.filterParameter;
    }
    if (this.showDeactivate) {
      additionalParameters.ShowDeactivatedTerms = this.showDeactivate;
    }
    // This is a Special Case for Focus Lookup (Entry/Inquiry) functionality where  the Dictionary FocusCriteriaDefn
    // is not a true dictionary in Cache, but a global ^MIDPFC (Focus Criteria Definition) and Code is not property for this and Search by Code
    // is Not applicable. So "Code" column should not be displayed in the Dictionary results. Passing this additional parameter
    // DisplayFields as "Name"(instead of DefaultValue) to the DictLookupExecute will return only "Description" Column
    // Refer to the Bug 368865: UI / UX Angular: In Focus Entry and Inquiry Search by Code Option does not work
    if (this.dictionary === DictionaryEnum.FocusCriteriaDefn) {
      additionalParameters.DisplayFields = DictDisplayFields.TypeName;
    }
    const searchQuery = this.buildSearchQuery(additionalParameters);
    if (searchQuery) {
      additionalParameters.Input = searchQuery;
    }

    setTimeout(() => {
      this.loadDictionaryData(additionalParameters);
    }, 0);
  }

  /** buildSearchQuery - Builds out the search query
   * @return a string for the search query
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private buildSearchQuery(additionalParameters: any): string {
    let searchQuery = '';
    if (
      additionalParameters !== null &&
      additionalParameters?.Input !== '' &&
      additionalParameters?.Input !== undefined
    ) {
      searchQuery = additionalParameters.Input;
    }

    if (this.dictBeginsWith) {
      searchQuery += this.dictBeginsWith.trim();
    }
    if (this.dictContains) {
      if (!this.dictContains.startsWith('[')) {
        searchQuery += '[';
      }
      searchQuery += this.dictContains.trim();
    }

    return searchQuery;
  }

  /** loadBatch - Loads pages of results, depending on the paging action.
   * @param action - A value from the enum PagingAction ('src/cm-core/classes/dictionaries')
   * @param batchNumber - The workID for the paging selection
   */
  public loadBatch(action: 'next' | 'previous' | 'page', batchNumber: number): void {
    // Don't update without a batch number, user could be inputting data
    if (batchNumber && batchNumber !== this.currentPageView) {
      // Save current page selections before loading new batch
      this.saveCurrentPageSelections();

      // Deselect all entries and reset selection keys for PrimeNG compatibility
      this.deselectAll();
      this.lookupGrid.selectionKeys = {};
      this.subSink.sink = this.dictionaryService
        .getBatch(action, this.paging.WorkID, batchNumber)
        .subscribe((response) => {
          if (response) {
            this.rowData = this.parseDictionary(response);

            // Restore selection state from cross-page Map
            this.restorePageSelections();

            /** Update/Filter Favorites Lookup to combine modular Entry/Inquiry items */
            if (this.filter === 'ManageFavoritesFunction') {
              this.rowData = this.dictionaryService.updateFavoriteList(
                this.rowData,
                'Code',
                'Name'
              ) as DictTermWithSelection[];
            }
          } else {
            this.rowData = [];
          }
          this.paging.BatchNumber = response.CurrentPage;
          this.currentPageView = this.paging.BatchNumber;
          this.updateGridHeight();

          // Update selectedRows to reflect all selections across pages
          this.updateSelectedRows();
        });
    }
  }

  /** onCheckboxChange - Fires when a checkbox is changed */
  public onCheckboxChange(event?: Event, dict?: DictTermWithSelection): void {
    const isChecked = (event.target as HTMLInputElement).checked;
    if (this.ignoreList.length > 0 && dict && dict.OID && !isChecked) {
      //eslint-disable-next-line eqeqeq
      let index = this.ignoreList.findIndex((obj) => obj == dict.OID || obj?.OID == dict.OID);
      if (index >= 0) {
        this.ignoreList.splice(index, 1);
      }
    }
    this.updateSelectedRows();
    this.saveCurrentPageSelections();

    // Blur the checkbox to return it to original unfocused state
    if (event?.target) {
      (event.target as HTMLInputElement).blur();
    }
  }

  /** updateSelectedRows - Updates the selected rows based on checkbox selections */
  private updateSelectedRows(): void {
    this.selectedRows = this.rowData?.filter((item) => item.selected) || [];
  }

  /** saveCurrentPageSelections - Saves current page selections to cross-page Map */
  private saveCurrentPageSelections(): void {
    if (this.rowData) {
      this.rowData.forEach((item) => {
        if (item.selected) {
          // Add to cross-page selections
          // Numeric key everywhere: OIDs can arrive as strings ("42"), and save() keys preserved items by Number.
          this.allPageSelections.set(Number(item.OID), item);
        } else {
          // Remove from cross-page selections if unchecked
          this.allPageSelections.delete(Number(item.OID));
        }
      });
    }
  }

  /** restorePageSelections - Restores selection state from cross-page Map */
  private restorePageSelections(): void {
    if (this.rowData) {
      this.rowData.forEach((item) => {
        // Check if this item was previously selected
        if (this.allPageSelections.has(Number(item.OID))) {
          item.selected = true;
        }
      });
    }
  }

  /** onRowSelect - Fires when a row is clicked on. Pushes row selection to internal tracking Array
   * @param event - The click or key event to select an entry
   */
  public onRowSelect(event): void {
    switch (this.selectionMode) {
      case 'single': {
        this.selectedRows = [this.lookupGrid.selection];
        this.save();
        break;
      }
      case 'multiple': {
        if (!event.originalEvent.ctrlKey && !event.originalEvent.shiftKey) {
          this.deselectAll();
          this.lookupGrid.selection = [event.data];
        }
        if (event.originalEvent.shiftKey) {
          // There is a bug in PrimeNG where selecting a group (with shift key) selects entries that are otherwise unselectable. This resolves.
          if (this.ignoreList && this.ignoreList.indexOf(event.data.OID) >= 0) {
            this.lookupGrid.selection.pop();
            delete this.lookupGrid.selectionKeys[event.data.OID];
          }
        }
        this.selectedRows = this.lookupGrid.selection;
        // Doubleclick works like a click in single selectMode.
        if (event.originalEvent.type === 'dblclick') {
          this.save();
        }
        break;
      }
    }
  }

  /** onRowUnselect - Fires when a row is clicked on that was previously selected. Updates selected rows.
   */
  public onRowUnselect(): void {
    if (this.selectionMode === 'multiple') {
      this.selectedRows = this.lookupGrid.selection;
    }
  }

  /** rowDisabled - Checks against ignore list to determine if a row should not be selectable.
   * @param rowIndex - The index in the grid for the method to pull the OID value of the row.
   * @return boolean - Whether or not the row should be disabled.
   */
  public rowDisabled(rowIndex: number): boolean {
    // primeNG table is 1-based, TypeScript Arrays are 0-based
    if (this.lookupGrid.value[rowIndex]) {
      const lookupVal = this.lookupGrid.value[rowIndex].OID;
      if (this.ignoreList) {
        // OID is a number, and we have a string, so ignoring triple-equals rule intentionally
        if (
          this.ignoreList[0] !== null &&
          // Ignoring === rule
          // eslint-disable-next-line eqeqeq
          this.ignoreList.findIndex((obj) => obj == lookupVal || obj?.OID == lookupVal) >= 0
        ) {
          return true;
        }
      }
    }
    return false;
  }

  /** updateGridHeight - Updates heights in the modal DOM element
   */
  public updateGridHeight(): void {
    if (this.gridWrapper && this.canAdjustHeight) {
      if (this.gridWrapper.nativeElement.parentElement.parentElement) {
        this.wrapperHeight =
          this.gridWrapper.nativeElement.parentElement.parentElement.getClientRects()[0].height - 155;
        if (this.selectionMode === 'multiple') {
          this.wrapperHeight -= 40;
        }
        if (this.paging.TotalBatches > 1) {
          this.wrapperHeight -= 38;
        }
      }
    }
    let gh = 0;
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    this.selectionMode === 'multiple' ? (gh = this.wrapperHeight - 45) : (gh = this.wrapperHeight - 30);
    this.gridHeight = gh + 'px';
  }

  /** deselectAll - deselects any entries in the lookup grid. Used primarily during pagination. */
  public deselectAll(): void {
    this.selectedRows = [];
    this.lookupGrid.selection = null;
  }

  /** rowsSelected - returns count of rows selected across all pages.
   * @returns total number of rows selected across all pages
   */
  public rowsSelected(): number {
    // Save current page selections first
    this.saveCurrentPageSelections();
    return this.allPageSelections.size;
  }

  /** save - Saves the form */
  public save(): void {
    // Save current page selections before closing
    this.saveCurrentPageSelections();

    // Preserve ignoreList items from unvisited pages (still in ignoreList = never unchecked)
    // Skip this behavior when excludeIgnoreListFromSelection is true (indicator rate fix)
    if (!this.excludeIgnoreListFromSelection && this.ignoreList?.length > 0 && this.ignoreList[0] != null) {
      this.ignoreList.forEach((item: DictTermItem | number) => {
        const oid = typeof item === 'number' ? item : item?.OID;
        if (oid != null && !this.allPageSelections.has(Number(oid))) {
          this.allPageSelections.set(Number(oid), { OID: Number(oid), Name: (item as DictTermItem)?.Name, Code: (item as DictTermItem)?.Code, selected: true } as DictTermWithSelection);
        }
      });
    }

    // Get all selected items from cross-page Map
    this.selectedRows = Array.from(this.allPageSelections.values());
    this.selectedData = this.selectedRows;

    this.close(false);
  }

  /** close - Closes the form */
  public close(isClosedByXButton: boolean): void {
    this.isClosedByXButton = isClosedByXButton;
    this.dictLookupRef.hide();
  }

  /**
   * Get scrollable grid height
   * @returns string scrollable div height
   */
  public getScrollHeight(): string {
    let value = '';
    const ispaging = !(this.paging?.TotalBatches <= 1 || this.paging?.TotalBatches == null);
    if (this.deviceService.isTablet()) {
      if (this.selectionMode === 'multiple') {
        value = 'calc(100vh - 23.438rem)';
      } else if (ispaging) {
        value = 'calc(100vh - 20.938rem)';
      } else {
        value = 'calc(100vh - 18.75rem)';
      }
    } else {
      if (this.selectionMode === 'multiple') {
        value = 'calc(100vh - 23.75rem)';
      } else if (ispaging) {
        value = 'calc(100vh - 16.25rem)';
      } else {
        value = 'calc(100vh - 15.313rem)';
      }
    }
    return value;
  }
  identify(selector: string) {
    return selector;
  }

  /** Modal for indicator details */
  getIndicatorsDetails(indicatorData) {
    const modalOptions = Utilities.getModalOptions<IndicatordetailsComponent>(
      {
        indicatorName: indicatorData?.Name,
        code: indicatorData?.Code,
        oid: indicatorData?.OID,
      },
      'dictionary-lookup-modal',
      false
    );
    this.modalRef = this.modalService.show(IndicatordetailsComponent, modalOptions);
  }

  addToDictionaryModal() {
    const modalOptions = Utilities.getModalOptions(
      {
        title: 'Add To Dictionary',
        selectedDictionaryEntry: {
          desc: '',
          code: '',
          OID: 0,
        },
        dictionaryType: this.dictionary,
        dictionaryName: 'FocusSubcriteria',
      },
      'focus-restriction-inner-modal modal-dialog-centered center'
    );
    modalOptions.ignoreBackdropClick = true;
    this.modalRef = this.modalService.show<AddToDictionaryModalComponent>(AddToDictionaryModalComponent, modalOptions);
    this.subSink.sink = this.modalService.onHidden.pipe(take(1)).subscribe(() => {
      if (this.modalRef?.content?.formSaved) {
        this.rowData.concat(this.modalRef?.content?.updateDictionaryItem);
      }
    });
  }

  editDictionayEntry() {
    const modalOptions = Utilities.getModalOptions(
      {
        title: 'Edit Dictionary Term',
        selectedDictionaryEntry: {
          desc: this.selectedRows[0]?.Name,
          code: this.selectedRows[0]?.Code,
          OID: this.selectedRows[0]?.OID,
        },
        inEditMode: true,
        dictionaryType: this.dictionary,
        dictionaryName: 'FocusSubcriteria',
      },
      'focus-restriction-inner-modal modal-dialog-centered center'
    );

    modalOptions.ignoreBackdropClick = true;
    this.modalRef = this.modalService.show<AddToDictionaryModalComponent>(AddToDictionaryModalComponent, modalOptions);
    this.subSink.sink = this.modalService.onHidden.subscribe();
  }
}
