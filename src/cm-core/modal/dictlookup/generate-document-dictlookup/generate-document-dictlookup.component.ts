import { AfterContentInit, Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, OnInit, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { from } from 'linq-to-typescript';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Table } from 'primeng/table';
import { HelpService } from 'src/cm-help/service/help.service';
import { CommonModule } from '@angular/common';
import {
  CoreService,
  DictDisplayFields,
  DictFilter,
  Dictionary,
  DictLookupParameters,
  DictLookupResults,
  DictTerm,
  DocumentGroupGetRequest,
  DocumentViewerService,
  GetDocumentRequest,
  MidasFunctions,
  ReporTrackDocument,
  ReporTrackService,
} from 'projects/cm-midas-api';
import { Paging } from 'src/cm-model/public-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { SortEvent } from 'primeng/api';
import { FormsModule } from '@angular/forms';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { AuthenticationService, DictionaryService } from 'src/cm-services/public-api';
import { DeviceDetectorService } from 'ngx-device-detector';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DictTermItem } from 'src/cm-core/controls/commondictionary.component';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { DictionaryColumn, DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { TextComponent } from 'src/cm-core/controls/text/text.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { MessageAction, MessageButtonType, MessageComponent } from 'src/cm-core/modal/message/message.component';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { isIOSDevice } from 'src/cm-core/classes/utilities';
import { EnvironmentService } from 'src/cm-services/core/environment.service';
import { AddToDictionaryModalComponent } from '../addToDictionary/addToDictionary.component';
import { DocumentDetailsComponent } from '../document-details/document-details.component';

export enum ReportType {
  Tabular = 0,
  Worksheet = 1,
  WordDocument = 2,
  WordEnvelope = 3,
  WordLabels = 4,
  WordListing = 5,
}
/**
 * The dictionary Lookup component is used for all dictionary lookups across nearly every function in the application.
 * This is a generic tool designed to be embedded in a modal for both single and multi select dictionaries.
 */

@Component({
  selector: 'cm-app-generate-document-dictlookup',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, TooltipModule, FormsModule, CmCoreModule],
  templateUrl: './generate-document-dictlookup.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './generate-document-dictlookup.component.scss',
})
export class GenerateDocumentDictlookupComponent extends CleanUpComponent implements OnInit, AfterContentInit {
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
  public rowData: extDictTerm[];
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
  public patientOID;
  public encounterOID;
  public episodeOID;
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
  /** reusable class from utils */
  public setStyleProperty = Utilities.setStyleProperty;
  public sortField: string | null = null;
  public sortOrder: number | null = null;
  // Single selection mode
  public SelectedRow = null;
  public SelectedRowGroup = null;
  isSingle: boolean = false;
  isInquiry: boolean = false;
  /** lookup Grid view child used for the grid control */
  @ViewChild('lookupGrid') lookupGrid: Table;

  /** grid wrapper view child used for the div to wrap the grid in */
  @ViewChild('gridWrapper') gridWrapper: ElementRef;

  @ViewChild('containsSearch', { static: true }) containsSearch: TextComponent;
  @ViewChild('beginWithSearch', { static: true }) beginWithSearch: TextComponent;
  /** Boolean used to enable add To Dictionary feature.*/
  public addToDictionary = false;
  public documentDetails: ReporTrackDocument;
  jobID: string;
  isTabDevice: boolean;
  type: string;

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
    protected modalRef: BsModalRef,
    private documentReport: DocumentViewerService,
    protected toastService: ToastNotificationService,
    protected reporTrackService: ReporTrackService,
    private authenticationService: AuthenticationService,
    private environmentService: EnvironmentService,
    private coreService: CoreService
  ) {
    super();
    this.isTabDevice = isIOSDevice();
  }

  /** ngOnInit - Configures data table and sets the dictionary Contains search */
  ngOnInit() {
    this.dictContains = this.seedValue;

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
      // this.loadLocalData();
    } else {
      this.subSink.sink = this.dictionaryService
        .getDictionary(this.dictionary, additionalParameters)
        .subscribe((response) => {
          if (response) {
            this.title = response.Title;
            this.columnDefs = this.columnDefs ?? this.buildColumns(['Description'], [9999]);
            if (!this.isSingle && !this.columnDefs.some((headers) => headers.field === 'docCount')) {
              this.columnDefs.push({ header: 'Documents in this group', field: 'docCount', width: 96 });
            }
            if (response.Results) {
              this.rowData = this.parseDictionary(response);
              this.updateLookupData();
              /** Update/Filter Favorites Lookup to combine modular Entry/Inquiry items */
              if (this.filter === 'ManageFavoritesFunction') {
                this.rowData = this.dictionaryService.updateFavoriteList(this.rowData, 'Code', 'Name');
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
          this.resetSort();
          this.updateGridHeight();
        });
    }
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
    const parsedRow = JSON.parse(displayEntry.replace(/[^\x20-\x7E]+/g, '')) as extDictTerm;
    // Keep DisplayValue, which is not one of the ColumnHeaders (it is added ahead of them by
    // ServerFactory.DictLookupExecute) and so is dropped by the loop above. It always carries the
    // term itself, which is the only fallback when the lookup returns no Description column - see
    // updateLookupData.
    if (dictRow.DisplayValue !== null && dictRow.DisplayValue !== undefined) {
      parsedRow.DisplayValue = String(dictRow.DisplayValue).replace(/[^\x20-\x7E]+/g, '');
    }
    return parsedRow;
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
    this.deselectAll();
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
      // Deselect all entries and reset selection keys
      this.deselectAll();
      this.lookupGrid.selectionKeys = {};
      this.subSink.sink = this.dictionaryService
        .getBatch(action, this.paging.WorkID, batchNumber)
        .subscribe((response) => {
          if (response) {
            this.rowData = this.parseDictionary(response);
            this.updateLookupData();
            /** Update/Filter Favorites Lookup to combine modular Entry/Inquiry items */
            if (this.filter === 'ManageFavoritesFunction') {
              this.rowData = this.dictionaryService.updateFavoriteList(this.rowData, 'Code', 'Name');
            }
          } else {
            this.rowData = [];
          }
          this.resetSort();
          this.paging.BatchNumber = response.CurrentPage;
          this.currentPageView = this.paging.BatchNumber;
        });
    }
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

  /** save - Saves the form */
  public save(): void {
    // bug: when multiple selection occurs, the selectionKeys are updated, but the selectedRows are not.
    if (this.selectionMode === 'multiple') {
      const selected = [];
      for (let data of this.rowData) {
        if (data.OID) {
          if (this.lookupGrid.selectionKeys[data.OID]) {
            selected.push(data);
          }
        }
      }
      this.selectedRows = selected;
    }

    this.selectedData = this.selectedRows;

    this.close();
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

  onDocument(type: string) {
    this.close();
    this.type = type;
    this.coreService.getSiteParameter('REPORT TEMP PATH').subscribe((path) => {
      if (path) {
        if (type === 'single') {
          this.documentReport
            .getDocument({
              Name: this.SelectedRow.Name,
              InquiryMode: this.isInquiry,
              IncludeReport: true,
              ReportDisplayed: false,
            })
            .subscribe((document) => {
              if (document && document.Report?.ReportStyle !== ReportType.WordDocument) {
                const documentName = this.SelectedRow.Name;
                const modalMessage = `Envelopes, Labels, and Listings are generated as downloadable files. Do you want to proceed with the download?`;

                const confirmRef = this.modalService.show(
                  MessageComponent,
                  Utilities.getModalOptions<MessageComponent>(
                    {
                      title: 'Download Document',
                      message: modalMessage,
                      iconDisplay: false,
                      responseButtons: [
                        {
                          text: 'Yes',
                          value: 'Yes',
                          buttonType: MessageButtonType.primary,
                          action: MessageAction.save,
                        },
                        {
                          text: 'No',
                          value: 'No',
                          buttonType: MessageButtonType.secondary,
                          action: MessageAction.close,
                        },
                      ],
                    },
                    'message-dialog'
                  )
                );
                const sub = confirmRef.onHidden.subscribe(() => {
                  sub.unsubscribe();
                  if (confirmRef.content.value === 'Yes') {
                    const downloadId = `doc-download-${Date.now()}`;
                    const channel = new BroadcastChannel(downloadId);
                    channel.onmessage = (event) => {
                      if (event.data === 'success') {
                        this.toastService.genericToast(`${documentName} downloaded successfully`, '', 'success');
                        channel.close();
                      }
                    };
                    window.open(this.generateRDEURL(this.SelectedRow.Name, downloadId), '_blank');
                  }
                });
              } else {
                window.open(this.generateRDEURL(this.SelectedRow.Name), '_blank');
              }
            });
        } else {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-return
          const Items = (this.SelectedRowGroup?.expandedData?.Items || []).filter((item) => item?.ReportName);
          const docChecks = Items.map((item) =>
            this.documentReport.getDocument({
              Name: item.ReportName,
              InquiryMode: this.isInquiry,
              IncludeReport: true,
              ReportDisplayed: false,
            })
          );

          forkJoin(docChecks).subscribe((documents: ReporTrackDocument[]) => {
            const wordItems = [];
            const nonWordItems = [];

            documents.forEach((doc, index) => {
              if (doc && doc.Report?.ReportStyle !== ReportType.WordDocument) {
                nonWordItems.push(Items[index]);
              } else {
                wordItems.push(Items[index]);
              }
            });

            // Show download popup only if there are non-word documents
            if (nonWordItems.length > 0) {
              const groupName = this.SelectedRowGroup?.Name || 'document group';
              const confirmRef = this.modalService.show(
                MessageComponent,
                Utilities.getModalOptions<MessageComponent>(
                  {
                    title: 'Download Document Group',
                    message: `Envelopes, Labels, and Listings are generated as downloadable files. Do you want to proceed with the download?`,
                    iconDisplay: false,
                    responseButtons: [
                      { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
                      { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
                    ],
                  },
                  'message-dialog'
                )
              );
              const groupSub = confirmRef.onHidden.subscribe(() => {
                groupSub.unsubscribe();
                // Always open word document tabs regardless of user choice
                if (this.isTabDevice) {
                  wordItems.forEach((item, i) => {
                    setTimeout(() => {
                      window.open(this.generateRDEURL(item.ReportName), '_blank', 'noopener,noreferrer');
                    }, 1000 * (i + 1));
                  });
                } else {
                  for (const item of wordItems) {
                    window.open(this.generateRDEURL(item.ReportName), '_blank');
                  }
                }

                // Only open non-word document tabs if user clicked Yes
                if (confirmRef.content.value === 'Yes') {
                  const downloadId = `doc-download-${Date.now()}`;
                  const channel = new BroadcastChannel(downloadId);
                  channel.onmessage = (event) => {
                    if (event.data === 'success') {
                      this.toastService.genericToast(`${groupName} downloaded successfully`, '', 'success');
                      channel.close();
                    }
                  };
                  if (this.isTabDevice) {
                    // Offset delays so non-word tabs open after all word tabs
                    const wordOffset = wordItems.length;
                    nonWordItems.forEach((item, i) => {
                      setTimeout(() => {
                        window.open(this.generateRDEURL(item.ReportName, downloadId), '_blank', 'noopener,noreferrer');
                      }, 1000 * (wordOffset + i + 1));
                    });
                  } else {
                    for (const item of nonWordItems) {
                      window.open(this.generateRDEURL(item.ReportName, downloadId), '_blank');
                    }
                  }
                }
              });
            } else {
              // No non-word documents, open word docs directly
              if (this.isTabDevice) {
                this.openGroupDocumentIpad();
              } else {
                for (const item of wordItems) {
                  window.open(this.generateRDEURL(item.ReportName), '_blank');
                }
              }
            }
          });
        }
      } else {
        this.toastService.ErrorToast(
          'Something went wrong',
          'The temporary folder for storing reporting files is either not specified or lacks read/write permissions. Please reach out to your system administrator.'
        );
      }
    });
  }

  openGroupDocumentIpad() {
    const urls: string[] = [];
    const Items = this.SelectedRowGroup?.expandedData?.Items || [];
    for (const item of Items) {
      if (item?.ReportName) {
        urls.push(this.generateRDEURL(item.ReportName));
      }
    }
    urls.forEach((url) =>
      setTimeout(() => {
        window.open(url, '_blank', 'noopener,noreferrer');
      }, 1000)
    );
  }

  private generateRDEURL(name: string, downloadId?: string): string {
    let baseHref = window.location.href.substring(0, window.location.href.indexOf('#'));
    const userId = this.authenticationService.getUser().OID.toString();
    const sessionID = this.authenticationService.getSessionId().toString();
    const type = this.type;
    const params = new URLSearchParams({
      name,
      functionCode: this.functionCode === 'DC' ? 'EE' : this.functionCode,
      patientOID: this.patientOID,
      encounterOID: this.encounterOID,
      userId,
      sessionID,
      type,
    });
    if (this.episodeOID) {
      params.set('episodeOID', this.episodeOID);
    }
    if (downloadId) {
      params.set('downloadId', downloadId);
    }
    return `${baseHref}#/document-viewer?${params.toString()}`;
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

  /** deselectAll - deselects any entries in the lookup grid. Used primarily during pagination. */
  public deselectAll(): void {
    this.selectedRows = [];
    if (this.lookupGrid) {
      this.lookupGrid.expandedRowKeys = {};
      this.lookupGrid.selection = null;
    }
    this.SelectedRowGroup = null;
    this.SelectedRow = null;
  }
  private updateLookupData(): void {
    if (this.isSingle) {
      return;
    }
    const rowsMissingCount: extDictTerm[] = [];
    this.rowData.forEach((row) => {
      const extractedData = this.extractAndTrim(row.Name);
      if (extractedData) {
        row.docCount = extractedData.count;
        row.Name = extractedData.name;
        return;
      }
      // No "<count>~<name>" pair on the row. The ReporTrack Document Groups lookups
      // (ReporTrackGroups, ReporTrackGroupsByProduct, AllReporTrackGroups) return
      // Report Name / Function Name / Report Count columns, so there is no Description
      // column for the group name to arrive in and no count prefixed to it. DisplayValue
      // still carries the group name; the count is fetched per row by loadDocumentCounts.
      row.Name = row.Name || row.DisplayValue || '';
      row.docCount = 0;
      rowsMissingCount.push(row);
    });
    this.loadDocumentCounts(rowsMissingCount);
  }

  /** loadDocumentCounts - Fills in "Documents in this group" for rows whose lookup row carried no count.
   * One documentGroupGet per row; ReturnFriendly is false because only Items.length is read.
   * @param rows - the rows still missing a document count
   */
  private loadDocumentCounts(rows: extDictTerm[]): void {
    const groupRows = rows.filter((row) => !!row.Name);
    if (!groupRows.length) {
      return;
    }
    this.subSink.sink = forkJoin(
      groupRows.map((row) =>
        this.documentReport
          .documentGroupGet({
            GroupName: row.Name,
            ReturnFriendly: false,
            BWordDocumentsOnly: false,
          } as DocumentGroupGetRequest)
          // One unreadable group must not blank the counts of every other row.
          .pipe(catchError(() => of(null)))
      )
    ).subscribe((groups) => {
      groups.forEach((group, index) => {
        groupRows[index].docCount = group?.Items?.length ?? 0;
      });
    });
  }
  public onSortChange(event: SortEvent) {
    this.sortField = event.field; // which column is sorted
    this.sortOrder = event.order; // 1 = asc, -1 = desc
  }
  public collapseAndDeselect(row: unknown): void {
    this.lookupGrid.toggleRow(row);
    this.SelectedRowGroup = null; // keep for other cases, e.g. row close button
  }
  onBeginWithInput(event: Event) {
    this.dictBeginsWith = (event.target as HTMLInputElement).value;
    this.searchDictionary();
  }

  onContainsInput(event: Event) {
    this.dictContains = (event.target as HTMLInputElement).value;
    this.searchDictionary();
  }

  private toggleRowWithSelection(row): void {
    // Always toggle the row first
    this.lookupGrid.toggleRow(row);

    setTimeout(() => {
      this.lookupGrid.selection = row;
      this.SelectedRowGroup = row;
    }, 0);
  }

  public onIconClick(row, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.toggleRowWithSelection(row);
  }
  onrowpress() {
    this.lookupGrid.expandedRowKeys = {};
  }

  /** extractAndTrim - Splits a "<count>~<name>" lookup value into its document count and name.
   * @param input the raw value of the lookup's name column
   * @return the count and name, or null when the value is not in that format - which is now an
   * expected shape, not an error: the ReporTrack Document Groups lookups no longer return it.
   */
  private extractAndTrim(input: string): { count: number; name: string } | null {
    const match = input?.match(/^(\d+)~/);

    if (match) {
      const count = parseInt(match[1], 10);
      const name = input.replace(/^(\d+~)/, '');
      return { count, name };
    }

    return null;
  }

  expandEnabled = true;
  expandedRows: { [key: string]: boolean } = {};
  loadingRow: { [key: string]: boolean } = {};

  onRowExpand(event) {
    const row = event.data;
    const oid = row.OID;
    if (!row.expandedData) {
      this.loadingRow[oid] = true;

      const groupDocumentRequest: DocumentGroupGetRequest = {
        GroupName: event.data.Name,
        ReturnFriendly: true,
        BWordDocumentsOnly: false,
      };
      this.subSink.sink = this.documentReport.documentGroupGet(groupDocumentRequest).subscribe((documentList) => {
        if (documentList) {
          row.expandedData = documentList;
          this.loadingRow[oid] = false;
        } else {
          this.toastService.ErrorToast('No details found!');
          row.expandedData = { error: 'Failed to load data' };
          this.loadingRow[oid] = false;
        }
      });
    }
  }
  getDocumentDetails(documentName, isSingle: boolean): void {
    // This method is used to fetch document details data.
    const documentRequest: GetDocumentRequest = {
      Name: documentName,
      InquiryMode: this.isInquiry,
      IncludeReport: true,
      ReportDisplayed: false,
    };
    this.subSink.sink = this.documentReport.getDocument(documentRequest).subscribe((document) => {
      if (document) {
        this.documentDetails = document; // Store the document details
        this.loadDocDetail(this.documentDetails, isSingle);
      } else {
        this.toastService.ErrorToast('No details found!');
      }
    });
  }

  public loadDocDetail(documentDetails: extReporTrackDocument, doctype: boolean): void {
    documentDetails.ReportType = this.getReportTypeName(documentDetails.Report.ReportStyle);
    const modalOptions = Utilities.getModalOptions<DocumentDetailsComponent>(
      {
        lookuptitle: 'Single Document List',
        fieldLabelText: 'Document details',
        data: documentDetails,
        reportType: doctype,
        functionCode: this.functionCode,
        patientOID: this.patientOID,
        encounterOID: this.encounterOID,
        episodeOID: this.episodeOID,
      },
      'dictionary-lookup-modal document-details',
      false
    );

    this.modalRef = this.modalService.show(DocumentDetailsComponent, modalOptions);
    const finishedSubscriber = this.modalService.onHide.subscribe(() => {
      finishedSubscriber.unsubscribe();
    });
  }

  getReportTypeName(reportType: ReportType): string {
    switch (reportType) {
      case ReportType.Tabular:
        return 'Tabular';
      case ReportType.Worksheet:
        return 'Work Sheet';
      case ReportType.WordDocument:
        return 'Word Document';
      case ReportType.WordEnvelope:
        return 'Word Envelope';
      case ReportType.WordLabels:
        return 'Word Label';
      case ReportType.WordListing:
        return 'Word Listing (Directory)';
      default:
        return 'Unknown';
    }
  }

  private resetSort() {
    this.sortField = 'Name';
    this.sortOrder = 1;
    this.lookupGrid.sortOrder = 1;
    this.lookupGrid.sortField = 'Name';
    this.lookupGrid.sortSingle();
  }
}
export interface extDictTerm extends DictTerm {
  docCount?: number;
  /** The lookup term itself, returned alongside the ColumnHeaders columns by DictLookupExecute. */
  DisplayValue?: string;
}
export interface extReporTrackDocument extends ReporTrackDocument {
  ReportType?: string;
}
