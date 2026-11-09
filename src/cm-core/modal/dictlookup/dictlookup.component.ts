import { AfterContentInit, AfterViewInit, Component, ElementRef, OnInit, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { from } from 'linq-to-typescript';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Table } from 'primeng/table';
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
import { DictionaryColumn, DictionaryEnum } from '../../classes/dictionaries';
import { TextComponent } from '../../controls/text/text.component';
import { IndicatordetailsComponent } from './indicatordetails/indicatordetails.component';
import { AddToDictionaryModalComponent } from './addToDictionary/addToDictionary.component';

/** A grid row. `RowKey` is the grid's `dataKey`: OID can't be, because synonym rows share their term's OID. */
type LookupRow = DictTerm & { OriginalName?: string; RowKey?: number };

/**
 * The dictionary Lookup component is used for all dictionary lookups across nearly every function in the application.
 * This is a generic tool designed to be embedded in a modal for both single and multi select dictionaries.
 */
@Component({
  standalone: false,
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'app-dictlookup',
  templateUrl: './dictlookup.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./dictlookup.component.scss'],
})

/**
 * The dictionary Lookup component is used for all dictionary lookups across nearly every function in the application.
 * This is a generic tool designed to be embedded in a modal for both single and multi select dictionaries.
 */
export class DictLookupComponent extends CleanUpComponent implements OnInit, AfterContentInit, AfterViewInit {
  /** seedValue */
  public seedValue: string;
  /** dictionary */
  public dictionary: Dictionary;
  /** title */
  public title: string;
  /** lookup title */
  public lookuptitle: string;
  /** Hides the "<title> Dictionary" subtitle under the modal title, for lookups that aren't a dictionary. */
  public hideSubtitle = false;
  /** Field Label text of the dictionary */
  public fieldLabelText: string;
  /** search Selectors */
  public searchSelectors: string[] = [];
  /** column Definitions used for data table */
  public columnDefs: DictionaryColumn[];
  /** row Data used for data Table */
  public rowData: LookupRow[];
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
  /** When the lookup is on `dictName` (SmarTrackRules), the grid adds an Actions column carrying the
   *  indicator-details button. That dictionary also backs non-indicator rules (SmarTrack worklist /
   *  patient-tracking rules), where the details overlay has nothing to show, so a consumer can opt the
   *  column out. Defaults to `true` so the indicator screens keep their existing column. */
  public showIndicatorDetails = true;
  /** Locally-sourced terms merged into the server results (those the server does not already return are
   * appended), filtered by the same Begins With / Contains search the grid uses. Opt-in and empty by
   * default. The Rules-tab `Field name` picker forwards its {@link CommonDictionaryComponent.extraLocalTerms}
   * here so a field added on the Fields tab this session — but not yet saved, and so absent from the
   * server-staged dictionary — is still selectable from the search modal, not only from the typeahead. */
  public extraLocalTerms: DictTerm[] = [];
  /** Terms pinned to the top / bottom of the server results: the leading ones on the first page, the trailing
   * ones on the last, both filtered by the current search; a server row with the same OID or Name is dropped
   * from every page. Forwarded from {@link CommonDictionaryComponent.leadingTerms} / `trailingTerms`. Empty by
   * default. */
  public leadingTerms: DictTerm[] = [];
  public trailingTerms: DictTerm[] = [];
  /** Opt-in client-side paging for {@link localDataSearch}: the page size, or 0 (default) for the existing
   * unpaged local behaviour. When set, the paging bar pages the filtered local rows, and a multi-select
   * selection survives paging and filtering. Server lookups are unaffected. */
  public localPageSize = 0;
  /** Opt-in: OIDs that open already selected (multiple mode). Combine with {@link ignoreList} to keep them
   * selected - `rowDisabled` then stops the user from unselecting them. Empty by default. */
  public preselectedKeys: Array<string | number> = [];
  /** The full filtered local rows when {@link localPageSize} pages them. */
  private localFilteredRows: DictTerm[] = [];
  /** {@link preselectedKeys} are applied once, on the first local load. */
  private preselectionApplied = false;
  /** reusable class from utils */
  public setStyleProperty = Utilities.setStyleProperty;

  public preferDisplayValue: boolean = false;

  /** Suppresses the `SmarTrackRules` Actions (Details) column — set by `cm-dictionary`'s `hideLookupActions`. */
  public hideActions: boolean = false;

  /** Hides the grid's Actions/Details column for this lookup instance even when `dictionary` matches
   * `dictName` (set by callers, e.g. Rule & Indicator Processing, that already surface their own
   * details affordance outside this modal). */
  public hideActionsColumn: boolean = false;

  /** The Actions (Details) column is only for `SmarTrackRules` lookups, and only when the caller has not opted out
   *  (via `showIndicatorDetails`, `hideActions` or `hideActionsColumn`). */
  public get showActionsColumn(): boolean {
    return this.dictionary === this.dictName && this.showIndicatorDetails && !this.hideActions && !this.hideActionsColumn;
  }

  /** lookup Grid view child used for the grid control */
  @ViewChild('lookupGrid') lookupGrid: Table;

  /** grid wrapper view child used for the div to wrap the grid in */
  @ViewChild('gridWrapper') gridWrapper: ElementRef;

  @ViewChild('containsSearch', { static: true }) containsSearch: TextComponent;
  @ViewChild('beginWithSearch', { static: true }) beginWithSearch: TextComponent;
  /** Boolean used to enable add To Dictionary feature.*/
  public addToDictionary = false;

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
          if (response?.Results && this.dictionary === DictionaryEnum.Favorites) {
            const fallbackTerm = this.dictionaryService.getFavoritesSearchFallbackTerm(this.dictContains);
            if (fallbackTerm) {
              const fallbackParameters: DictLookupParameters = { ...additionalParameters };
              fallbackParameters.Input = additionalParameters?.Input?.startsWith('[')
                ? `[${fallbackTerm}`
                : fallbackTerm;

              this.subSink.sink = this.dictionaryService
                .getDictionary(this.dictionary, fallbackParameters)
                .subscribe((fallbackResponse) => {
                  const merged = this.parseDictionary(response);
                  if (fallbackResponse?.Results) {
                    this.parseDictionary(fallbackResponse).forEach((item) => {
                      if (!merged.some((existing) => existing.Code === item.Code)) {
                        merged.push(item);
                      }
                    });
                  }
                  this.applyDictionaryResponse(response, merged);
                });
              return;
            }
            // Surface caller-supplied unsaved local terms (see `extraLocalTerms`) that the server didn't
            // return — filtered by the current search — so a live-added Fields-tab field appears here too.
            this.rowData = this.mergeExtraLocalTerms(this.rowData);
            this.rowData = this.pinTerms(this.rowData);
          }

          this.applyDictionaryResponse(response, response?.Results ? this.parseDictionary(response) : null);
        });
    }
  }

  /**
   * AB#1777995 (reopened). Finishes a dictionary lookup response — shared by the direct path and
   * the `UserFunctions` legacy-caption-fallback-merge path above, so neither duplicates the
   * title/columns/paging/relabel handling. `parsedRows` is `null` only for a response with no
   * `Results` at all (the existing empty-grid case).
   */
  private applyDictionaryResponse(response: DictLookupResults, parsedRows: DictTerm[] | null): void {
    if (response) {
      this.title = response.Title;
      this.columnDefs = this.columnDefs ?? this.buildColumns(response.ColumnHeaders, response.ColumnWidths);

      if (parsedRows) {
        this.rowData = parsedRows;
        /** Update/Filter Favorites Lookup to combine modular Entry/Inquiry items */
        if (this.filter === 'ManageFavoritesFunction') {
          this.rowData = this.dictionaryService.updateFavoriteList(this.rowData, 'Code', 'Name');
        }
        if (this.dictionary === DictionaryEnum.CareManagementDocFunctions) {
          this.rowData = this.rowData.map((row) => ({
            ...row,
            OriginalName: row.Name,
            Name: row.Name?.replace(/\s+(Entry|Inquiry)$/i, '').trim(),
          }));
        }
              this.rowData = this.withRowKeys(this.rowData);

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
    if (this.searchSelectors.length > 0 && this.dictionary === DictionaryEnum.UserDefn) {
      this.searchSelectors = ['Description'];
    }
    if (this.searchSelectors.length > 0 && this.dictionary === DictionaryEnum.UserReportDefnCrystalReports) {
      this.searchSelectors = ['Description'];
    }
    if (
      this.searchSelectors.length > 0 &&
      (this.dictionary === DictionaryEnum.ReporTrackReportsOnly ||
        this.dictionary === DictionaryEnum.ReporTrackDocumentsOnly)
    ) {
      this.searchSelectors = ['Description'];
    }

    this.isLoaded = true;
    this.updateGridHeight();
  }

  /** getLocalData - Called if localDataSearch is true to parse the results from the data object passed into control */
  private loadLocalData(): void {
    this.title = this.data.Title;

    this.columnDefs = this.buildColumns(this.data.ColumnHeaders, this.data.ColumnWidths);

    const filteredData = this.filterData(this.data.Results?.Dict ? this.parseDictionary(this.data) : this.data.Results);

    if (this.localPageSize > 0) {
      // Keyed by OID, not index: the selection spans pages and filters, so the key must stay stable.
      // Unkeyed rows all share `RowKey` undefined, and clicking one selects every row.
      this.localFilteredRows = (filteredData ?? []).map((row): LookupRow => ({ ...row, RowKey: Number(row.OID) }));
      const totalBatches = Math.ceil(this.localFilteredRows.length / this.localPageSize);
      this.paging = {
        TotalBatches: totalBatches,
        TotalCases: this.localFilteredRows.length,
        WorkID: null,
        BatchNumber: 1,
        SelectedBatch: 1,
      };
      this.currentPageView = 1;
      this.rowData = this.localFilteredRows.slice(0, this.localPageSize);
    } else {
      this.rowData = this.withRowKeys(filteredData ?? []);
    }
    this.applyPreselection();

    this.isLoaded = true;
    this.updateGridHeight();
  }

  /** applyPreselection - Seeds {@link preselectedKeys} into the grid selection once. A no-op by default. */
  private applyPreselection(): void {
    if (this.preselectionApplied || !this.preselectedKeys?.length || !this.lookupGrid) {
      return;
    }
    this.preselectionApplied = true;
    const keys = new Set(this.preselectedKeys.map((key) => String(key)));
    const source: DictTerm[] = this.localPageSize > 0 ? this.localFilteredRows : this.rowData ?? [];
    const rows = source.filter((row) => keys.has(String(row?.OID)));
    this.lookupGrid.selectionKeys = this.lookupGrid.selectionKeys ?? {};
    keys.forEach((key) => (this.lookupGrid.selectionKeys[key] = 1));
    this.lookupGrid.selection = [...(this.lookupGrid.selection ?? []), ...rows];
    this.selectedRows = this.lookupGrid.selection;
  }

  /** filterData - Called if localDataSearch is true to filter loca results using dictBeginsWith and dictContains controls
   * @param results - Results to filter client side because it is local data
   * @return filteredResults - The results filtered by the lookup queries
   */
  private filterData(results: DictTerm[]): DictTerm[] {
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

  /** mergeExtraLocalTerms - Appends the caller-supplied {@link extraLocalTerms} that the server results
   * don't already contain, filtered by the same Begins With / Contains search the grid applies to local
   * data ({@link filterData}) and de-duplicated by OID or Name so a server row always wins. A no-op when
   * no extra terms are supplied. Mirrors `CommonDictionaryComponent.mergeExtraLocalTerms` so the
   * search-modal path surfaces the same live-added terms as the typeahead.
   * @param results - The parsed server results to append onto
   * @return the server results plus any qualifying local additions
   */
  private mergeExtraLocalTerms(results: DictTerm[]): DictTerm[] {
    const extras = this.extraLocalTerms ?? [];
    if (!extras.length) {
      return results ?? [];
    }
    const serverOids = new Set((results ?? []).map((r) => Number(r?.OID)).filter(Boolean));
    const serverNames = new Set(
      (results ?? []).map((r) => (r?.Name ?? '').trim().toLocaleUpperCase()).filter(Boolean)
    );
    const additions = extras.filter((term) => {
      if (!this.matchesLocalSearch(term)) {
        return false;
      }
      if (Number(term?.OID) && serverOids.has(Number(term.OID))) {
        return false;
      }
      return !serverNames.has((term?.Name ?? '').trim().toLocaleUpperCase());
    });
    return [...(results ?? []), ...additions];
  }

  /** Whether a caller-supplied local term passes the grid's current Begins With / Contains search. These
   * pickers search by Description (→ `Name`) or Code, so the local term is filtered on the same field. */
  private matchesLocalSearch(term: DictTerm): boolean {
    const searchByCode = this.logicalName(this.dictSearchBy) === 'Code';
    const beginsWith = this.dictBeginsWith?.trim().toLocaleUpperCase() ?? '';
    const contains = this.dictContains?.trim().toLocaleUpperCase() ?? '';
    // `||`, not `??`: a term with an empty Code (e.g. a Begin/End term built with `Code: ''`) falls back to its
    // Name, as a term with no Code does, instead of reading as blank and dropping out under Search by Code.
    const display = String((searchByCode ? term?.Code : term?.Name) || term?.Name || '')
      .trim()
      .toLocaleUpperCase();
    if (!display) {
      return false;
    }
    if (beginsWith && !display.startsWith(beginsWith)) {
      return false;
    }
    return !contains || display.indexOf(contains) >= 0;
  }

  /** pinTerms - Puts {@link leadingTerms} at the top of the first page and {@link trailingTerms} at the bottom
   * of the last page, filtered by the current search, and drops any server row with the same OID or Name so
   * each pinned term shows once. A no-op when neither list is supplied.
   * @param results - The parsed server results for the current page
   * @return the page with the pinned terms placed
   */
  private pinTerms(results: DictTerm[]): DictTerm[] {
    const leading = this.leadingTerms ?? [];
    const trailing = this.trailingTerms ?? [];
    if (!leading.length && !trailing.length) {
      return results ?? [];
    }
    const nameOf = (t: DictTerm) => (t?.Name ?? '').trim().toLocaleUpperCase();
    const pinned = [...leading, ...trailing];
    const pinnedOids = new Set(pinned.map((t) => Number(t?.OID)).filter(Boolean));
    const pinnedNames = new Set(pinned.map(nameOf).filter(Boolean));
    const middle = (results ?? []).filter(
      (r) => !(Number(r?.OID) && pinnedOids.has(Number(r.OID))) && !pinnedNames.has(nameOf(r))
    );
    const page = Number(this.paging?.BatchNumber) || 1;
    const lastPage = Number(this.paging?.TotalBatches) || 1;
    const leadingNames = new Set(leading.map(nameOf));
    const top = page <= 1 ? leading.filter((t) => this.matchesLocalSearch(t)) : [];
    const bottom =
      page >= lastPage ? trailing.filter((t) => this.matchesLocalSearch(t) && !leadingNames.has(nameOf(t))) : [];
    return [...top, ...middle, ...bottom];
  }

  /** parseDictionary - Takes the dictionary response and parses it out into a valid dictionary object.
   * @param dictionaryResponse is the dictionary response being parsed
   * @return an array object which represents the array of dictionary entries from the response object
   */
  private parseDictionary(dictionaryResponse: DictLookupResults): DictTerm[] {
    const result: DictTerm[] = [];
    for (const entry of dictionaryResponse.Results.Dict) {
      result.push(this.parseRowForDisplay(entry, dictionaryResponse.ColumnHeaders));
    }
    return result;
  }

  /** parseRowForDisplay - Parses a data row for use in the lookup grid.  Part of this is refactoring special characters in the display.
   * @param dictRow as an object which represents the row.
   * @param dictHeaders as an object which represents the header.
   * @return JSON representation of the dictionary row
   */
  private parseRowForDisplay(dictRow, dictHeaders: string[]): DictTerm_Ext {
    // Seed Name from DisplayValue as a fallback; a real Description/Name header later overwrites it.
    let displayEntry =
      '{"OID":"' + dictRow.OID + '","Name":"' + String(dictRow.DisplayValue ?? '').replace(/"/g, '') + '"';
    for (let header of dictHeaders) {
      displayEntry += ',';
      const dictHeader = JSON.stringify(this.logicalName(header).replace(/[^A-Za-z0-9_]/g, ''));
      // ReporTrack-group dictionaries' "Report Name" column raw value is the OID; DisplayValue is the real name.
      const cellValue = header === 'Report Name' ? dictRow.DisplayValue : dictRow[header];
      displayEntry =
        cellValue && cellValue.indexOf('"') !== -1
          ? displayEntry.concat(dictHeader, ':', JSON.stringify(cellValue))
          : (displayEntry = displayEntry.concat(dictHeader, ':"', cellValue.replace(/\"/g, ''), '"'));
    }
    if (this.preferDisplayValue) {
      displayEntry += ',"DisplayValue":"' + dictRow.DisplayValue.replace(/\"/g, '') + '"';
    }
    displayEntry += '}';
    // JT 2020-04-14 remove non-printable characters from displayEntry.
    return JSON.parse(displayEntry.replace(/[^\x20-\x7E]+/g, '')) as DictTerm_Ext;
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
    const searchQuery = this.buildSearchQuery(additionalParameters);

    // Only send SearchColumn when there is actual input — an empty Code search returns no results on
    // dictionaries that don't default-match on Code (e.g. ReporTrackReportsOnly). With no input the
    // backend default returns all records, which is the expected empty-state behaviour.
    if (this.dictSearchBy && additionalParameters.SearchColumn == null && searchQuery) {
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
    // `TypeName` is only the default: a caller that passes its own `DisplayFields` in `addlParams` keeps it
    // (the Fields tab's "Copy fields from" asks for `Name`, as legacy's `dicCopyFrom` does).
    if (this.dictionary === DictionaryEnum.FocusCriteriaDefn) {
      additionalParameters.DisplayFields ??= DictDisplayFields.TypeName;
    }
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
    const hasExplicitSearch = !!this.dictBeginsWith?.trim() || !!this.dictContains?.trim();

    // The caller's seed `Input` (e.g. the Focus rules-tab staged-dictionary "?" that loads every term on
    // open, `logic-block.component.html` `dictInput="?"`) is the UNFILTERED-view fallback only. It must NOT
    // be prepended to a Begins With / Contains query: doing so sent the server "?[abc" instead of "[abc",
    // which matched nothing, so a Contains search on the field/value dictionaries came back empty. When the
    // user has typed a filter, the query is built purely from that filter.
    if (!hasExplicitSearch) {
      if (
        additionalParameters !== null &&
        additionalParameters?.Input !== '' &&
        additionalParameters?.Input !== undefined
      ) {
        searchQuery = additionalParameters.Input;
      }
      return searchQuery;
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
    if (this.localDataSearch && this.localPageSize > 0) {
      this.loadLocalBatch(batchNumber);
      return;
    }
    if (batchNumber && batchNumber !== this.currentPageView) {
      // Deselect all entries and reset selection keys
      this.deselectAll();
      this.lookupGrid.selectionKeys = {};
      this.subSink.sink = this.dictionaryService
        .getBatch(action, this.paging.WorkID, batchNumber)
        .subscribe((response) => {
          if (response) {
            this.rowData = this.parseDictionary(response);
            /** Update/Filter Favorites Lookup to combine modular Entry/Inquiry items */
            if (this.filter === 'ManageFavoritesFunction') {
              this.rowData = this.dictionaryService.updateFavoriteList(this.rowData, 'Code', 'Name');
            }
            this.rowData = this.withRowKeys(this.rowData);
          } else {
            this.rowData = [];
          }
          this.paging.BatchNumber = response.CurrentPage;
          this.currentPageView = this.paging.BatchNumber;
        });
    }
  }

  /** loadLocalBatch - Shows one page of the paged local rows ({@link localPageSize}). The selection is kept
   * across pages, so it is not reset here.
   * @param batchNumber - The 1-based page to show
   */
  private loadLocalBatch(batchNumber: number): void {
    const page = Math.min(Math.max(Number(batchNumber) || 1, 1), Math.max(this.paging.TotalBatches || 1, 1));
    if (page === this.currentPageView) {
      return;
    }
    const start = (page - 1) * this.localPageSize;
    this.rowData = this.localFilteredRows.slice(start, start + this.localPageSize);
    this.paging.BatchNumber = page;
    this.paging.SelectedBatch = page;
    this.currentPageView = page;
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
        // PrimeNG range selections (shift-click, Ctrl+A) pick up rows `rowDisabled` greys out; enforce it on every selection.
        this.dropUnselectableRows();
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

  /** dropUnselectableRows - Removes ignored rows, and all but the first row per OID, from a multiple selection.
   * Range selections (shift-click, Ctrl+A) pick up every row, including ones `rowDisabled` greys out.
   */
  private dropUnselectableRows(): void {
    const seenOids = new Set<string>();
    const kept: LookupRow[] = [];
    for (const row of (this.lookupGrid.selection ?? []) as LookupRow[]) {
      const oid = String(row.OID);
      if (!this.isIgnored(row.OID) && !seenOids.has(oid)) {
        seenOids.add(oid);
        kept.push(row);
      }
    }
    this.lookupGrid.selection = kept;
    this.lookupGrid.selectionKeys = {};
    for (const row of kept) {
      this.lookupGrid.selectionKeys[this.rowKey(row)] = 1;
    }
  }

  /** isIgnored - Checks an OID against the ignore list (OIDs already used by the host control).
   * @param oid - The OID to check.
   * @return boolean - Whether the OID is in the ignore list.
   */
  private isIgnored(oid: number | string): boolean {
    // OID is a number, and we have a string, so ignoring triple-equals rule intentionally
    return (
      !!this.ignoreList &&
      this.ignoreList[0] !== null &&
      // Ignoring === rule
      // eslint-disable-next-line eqeqeq
      this.ignoreList.findIndex((obj) => obj == oid || obj?.OID == oid) >= 0
    );
  }

  /** rowDisabled - Determines if a row should not be selectable: its OID is on the ignore list, or (multiple mode)
   * another row with the same OID, such as a synonym of the same term, is already selected.
   * @param rowIndex - The index in the grid for the method to pull the OID value of the row.
   * @return boolean - Whether or not the row should be disabled.
   */
  public rowDisabled(rowIndex: number): boolean {
    // primeNG table is 1-based, TypeScript Arrays are 0-based
    const row = this.lookupGrid.value[rowIndex] as LookupRow;
    if (!row) {
      return false;
    }
    if (this.isIgnored(row.OID)) {
      return true;
    }
    if (this.selectionMode === 'multiple' && Array.isArray(this.lookupGrid.selection)) {
      const key = this.rowKey(row);
      // eslint-disable-next-line eqeqeq
      return this.lookupGrid.selection.some((selected: LookupRow) => selected.OID == row.OID && this.rowKey(selected) !== key);
    }
    return false;
  }

  /** withRowKeys - Copies the rows, giving each a unique `RowKey` for the grid's `dataKey`.
   * @param rows - The rows for the grid.
   * @return the keyed copies.
   */
  private withRowKeys(rows: DictTerm[]): LookupRow[] {
    return rows.map((row, index): LookupRow => ({ ...row, RowKey: index }));
  }

  /** rowKey - The grid selection key of a row; OID for rows that were never keyed.
   * @param row - The row.
   * @return the key.
   */
  private rowKey(row: LookupRow): string {
    return String(row.RowKey ?? row.OID);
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

  public pageTotalBatchNUllorOne(): boolean {
    return this.paging.TotalBatches == null || this.paging.TotalBatches <= 1;
  }

  get batchNumber(): number {
    return this.pageTotalBatchNUllorOne() ? 1 : this.paging.BatchNumber;
  }

  set batchNumber(value: number) {
    if (!this.pageTotalBatchNUllorOne()) {
      this.paging.BatchNumber = value;
    }
  }

  /** rowsSelected - returns count of rows selected by lookupGrid.selectionKeys object.
   * @returns number of rows selected on current page
   */
  public rowsSelected(): number {
    return this.lookupGrid?.selectionKeys ? Object.keys(this.lookupGrid?.selectionKeys).length : 0;
  }

  /** save - Saves the form */
  public save(): void {
    // bug: when multiple selection occurs, the selectionKeys are updated, but the selectedRows are not.
    if (this.selectionMode === 'multiple') {
      const selected = [];
      // Paged local rows: the selection spans every page and filter, so read it from the full local set.
      const source = this.localDataSearch && this.localPageSize > 0 ? this.localRows() : this.rowData;
      for (let data of source) {
        if (data.OID) {
          if (this.lookupGrid.selectionKeys[this.rowKey(data)]) {
            selected.push(data);
          }
        }
      }
      this.selectedRows = selected;
    }

    this.selectedData = this.selectedRows.map((row: LookupRow): DictTerm => {
      const term: LookupRow = row.OriginalName ? { ...row, Name: row.OriginalName } : { ...row };
      // RowKey is grid-only; hosts get the term as the dictionary returned it.
      delete term.RowKey;
      return term;
    });

    this.close();
  }

  /** localRows - Every local row, unfiltered (used by a paged multi-select save). */
  private localRows(): DictTerm[] {
    const results = this.data?.Results?.Dict ? this.parseDictionary(this.data) : this.data?.Results;
    return Array.isArray(results) ? (results as DictTerm[]) : [];
  }

  /** close - Closes the form */
  public close(): void {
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
        value = 'calc(100vh - 18.75rem)';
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
    // this.close();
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

export interface DictTerm_Ext extends DictTerm {
  DisplayValue?: string;
}
