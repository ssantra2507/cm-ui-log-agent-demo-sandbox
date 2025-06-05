import { CUSTOM_ELEMENTS_SCHEMA, Component, ViewChild, OnInit, ChangeDetectorRef, AfterViewInit } from '@angular/core';
import { NgxSpinnerService } from 'ngx-spinner';
import { DictFilter, Dictionary, DictLookupParameters, DictTerm } from 'projects/cm-midas-api';
import { take } from 'rxjs/operators';
import { ISymplrBreadCrumb } from 'src/cm-model/breadCrumb.model';
import { Table } from 'primeng/table';
import { TableModule } from 'primeng/table';
import { AuthenticationService, DictionaryService, OpenitemsService } from 'src/cm-services/public-api';
import { CommonModule } from '@angular/common';
import { SubSink } from 'subsink';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { FormsModule } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { ActivatedRoute, Router } from '@angular/router';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { PillEntity } from 'src/cm-model/core';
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
  constructor(
    protected router: Router,
    protected route: ActivatedRoute,
    protected cd: ChangeDetectorRef,
    public modalRef: BsModalRef,
    protected spinner: NgxSpinnerService,
    private dictService: DictionaryService,
    public authservice: AuthenticationService,
    protected modalService: BsModalService,
    protected toastService: ToastNotificationService,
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

  public loadDictionaryData(additionalParameters?: DictLookupParameters) {
    this.subSink.sink = this.dictService
      .getDictionary(this.dictionary, additionalParameters)
      .pipe(take(1))
      .subscribe((response) => {
        if (response) {
          this.rowDatas = response.Results.Dict;
        }
      });
  }
  searchDictionary(event) {
    this.dictContains = event;
    const additionalParameters = this.addlParams;
    additionalParameters.Input = this.dictContains;
    setTimeout(() => {
      this.loadDictionaryData(additionalParameters);
    }, 0);
  }
  /**
   * Loads Help Documentation
   */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('Lookup_FocusLookup');
  }
}
export interface FocusSearch extends PillEntity {
  rowDatas: string;
}
