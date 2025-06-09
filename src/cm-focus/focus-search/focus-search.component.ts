import { CUSTOM_ELEMENTS_SCHEMA, Component, ViewChild, OnInit, ChangeDetectorRef, AfterViewInit, ElementRef } from '@angular/core';
import { NgxSpinnerService } from 'ngx-spinner';
import { DictFilter, Dictionary, DictLookupParameters, DictLookupResults, DictTerm } from 'projects/cm-midas-api';
import { take } from 'rxjs/operators';
import { ISymplrBreadCrumb } from 'src/cm-model/breadCrumb.model';
import { Table } from 'primeng/table';
import { TableModule } from 'primeng/table';
import { DictionaryService, OpenitemsService } from 'src/cm-services/public-api';
import { CommonModule } from '@angular/common';
import { SubSink } from 'subsink';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { FormsModule } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { HelpService } from 'src/cm-help/service/help.service';
import { ActivatedRoute, Router } from '@angular/router';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { PillEntity } from 'src/cm-model/core';
import { SymplPaginationEvent } from '@symplr-ux/alloy-components';
import { Paging } from 'src/cm-model/public-api';
@Component({
  selector: 'cm-app-focus-search',
  standalone: true,
  imports: [TableModule, CommonModule, TooltipModule, FormsModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './focus-search.component.html',
  styleUrl: './focus-search.component.scss',
})
export class FocusSearchComponent extends OpenComponent<FocusSearch> implements OnInit, AfterViewInit {
  @ViewChild('focuSearchTable') focuSearchTable: Table;
  @ViewChild('containsSearch') containsSearch: ElementRef;
  protected breadCrumbData: ISymplrBreadCrumb[] = [
    { key: 'Focus Studies', text: 'Focus Studies' },
    { key: 'Create a new focus study', text: 'Create a new focus study' },
  ]; // Default values need to set
  subSink = new SubSink();
  /** dictionary */
  public dictionary: Dictionary;
  /** addlParams object is the default additional parameters object which can include things like contextdate and payer */
  public addlParams: DictLookupParameters = {};
  /* eslint-disable  @typescript-eslint/no-explicit-any */
  rowDatas: any;
  /** filter name */
  public filter: DictFilter;
  /**  Facility: Used as a search parameter  */
  focus: DictTerm = null;
  /** filter parameter */
  public filterParameter: string;
  /** dictionary contains search string */
  public dictContains: string;
  currentPage: number;
  pageSize: number;
  startPage: number;
  public paging = {} as Paging;
  constructor(
    protected router: Router,
    private route: ActivatedRoute,
    protected cd: ChangeDetectorRef,
    public modalRef: BsModalRef,
    protected spinner: NgxSpinnerService,
    private dictService: DictionaryService,
    protected modalService: BsModalService,
    protected helpService: HelpService,
    protected openItemsService: OpenitemsService,
    protected sessionStorage: SessionStorageService = new SessionStorageService()
  ) {
    super(openItemsService, modalService, router, null, sessionStorage);
  }
  ngAfterViewInit(): void {}

  ngOnInit(): void {
    this.initializePageTracking({
      FunctionCode: this.route.snapshot.paramMap.get('FunctionCode'),
      EncounterOID: this.route.snapshot.paramMap.get('EncounterOID'),
      PatientOID: this.route.snapshot.paramMap.get('PatientOID'),
      FormOID: this.route.snapshot.paramMap.get('FormOID'),
      EpisodeOID: this.route.snapshot.paramMap.get('EpisodeOID'),
    });
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.addlParams = {
      DictNum: Dictionary?.FocusCriteriaDefn27,
      DisplayFields: 'TypeName',
      SortColumnDirection: 'Ascending',
      MaxToReturn: 1000,
      SortColumn: 0,
      Input: this.dictContains,
      SearchColumn: 'Description',
      EncounterOID: 0,
      Filter: 'FocusLookup',
      FilterParameter: 'E,P,PR,^1669',
      PageSize: 10,
    };
    this.loadDictionaryData(this.addlParams);
  }

  /** initializePageTracking is used to update open items tabs, gather data from session, and set up local variables
   * @params parameters - JSON object of parameters from URL.
   */
  initializePageTracking(parameters) {
    const route = '/focusstudy/' + parameters.FunctionCode;
    const pillParams = {
      Name: 'Focus Study',
      Description: '',
      Route: route,
      componentKey: parameters.functionCode + '|',
    };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.rowDatas = storedData.rowDatas;
      }
    } else {
      this.openItemsService.setItemRoute(this.footerItemIndex, route);
    }
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.closeForm();
      }
    });
  }
  closeForm() {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }
  protected getDataToStore(): string | FocusSearch {
    return;
    //rowDatas: this.rowDatas;
  }

  isPageSizeValid(): number {
    return isNaN(this.pageSize) ? 10 : this.pageSize;
  }

  public loadDictionaryData(additionalParameters?: DictLookupParameters) {
    let addlParameters = {
      ...additionalParameters,
      ...{ PageSize: additionalParameters.PageSize, FromFocusList: true },
    };
    this.subSink.sink = this.dictService
      .getDictionary(this.dictionary, addlParameters)
      .pipe(take(1))
      .subscribe((response) => {
        if (response) {
          this.rowDatas = response.Results.Dict;
          this.paging = {
            TotalBatches: response.PageCount,
            TotalCases: response.NumResults,
            WorkID: response.WorkID,
            BatchNumber: response.CurrentPage,
            SelectedBatch: response.CurrentPage,
          };
        }
      });
  }

  searchDictionary(pageSize, event?: any) {
    const additionalParameters = this.addlParams;
    const searchQuery = this.buildSearchQuery(additionalParameters, event ?? this.containsSearch.nativeElement.value);
    let addlParameters = {
      ...additionalParameters,
      ...{ PageSize: pageSize ?? 10, Input: searchQuery },
    };
    setTimeout(() => {
      this.loadDictionaryData(addlParameters);
    }, 0);
  }

  private buildSearchQuery(additionalParameters: any, dictContains: any): string {
    let searchQuery = '';
    if (
      additionalParameters !== null &&
      additionalParameters?.Input !== '' &&
      additionalParameters?.Input !== undefined
    ) {
      searchQuery = additionalParameters.Input;
    }
    if (dictContains) {
      if (!dictContains.startsWith('[')) {
        searchQuery += '[';
      }
      searchQuery += dictContains.trim();
    }

    return searchQuery;
  }

  /**
   * Loads Help Documentation
   */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('Functions_FocusEntry');
  }

  onPageChange(event?: CustomEvent<SymplPaginationEvent>): void {
    const detail = event.detail;
    this.pageSize = detail.pageSize;
    this.startPage = detail.page * detail.pageSize - detail.pageSize;
    this.currentPage = detail.page;
    if (detail.pageSize !== detail.previous.pageSize) {
      this.searchDictionary(this.pageSize);
    } else {
      this.subSink.sink = this.dictService.getBatch('page', this.paging.WorkID, detail.page).subscribe((response) => {
        if (response) {
          this.rowDatas = this.parseDictionary(response);
          /** Update/Filter Favorites Lookup to combine modular Entry/Inquiry items */
          if (this.filter === 'ManageFavoritesFunction') {
            this.rowDatas = this.dictService.updateFavoriteList(this.rowDatas, 'Code', 'Name');
          }
        } else {
          this.rowDatas = [];
        }
      });
    }
  }

  private parseDictionary(dictionaryResponse: DictLookupResults): DictTerm[] {
    const result: DictTerm[] = [];
    for (const entry of dictionaryResponse.Results.Dict) {
      result.push(this.parseRowForDisplay(entry, dictionaryResponse.ColumnHeaders));
    }
    return result;
  }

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
  private logicalName(logicalString: string): string {
    return logicalString === 'Description' ? 'Name' : logicalString;
  }
}
export interface FocusSearch extends PillEntity {
  rowDatas: string;
}
