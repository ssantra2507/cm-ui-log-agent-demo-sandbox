import {
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  OnDestroy,
  ViewChild,
  OnInit,
  ChangeDetectorRef,
  ElementRef,
  ChangeDetectionStrategy
} from '@angular/core';
import { NgxSpinnerService } from 'ngx-spinner';
import {
  DictFilter,
  Dictionary,
  DictLookupParameters,
  DictLookupResults,
  DictTerm,
  FocusDefnType,
  FunctionLevel,
  MidasFunctions,
  PatLUResultsPatient,
} from 'projects/cm-midas-api';
import { take } from 'rxjs/operators';
import { Table } from 'primeng/table';
import { TableModule } from 'primeng/table';
import {
  AuthenticationService,
  CoreService,
  DictionaryService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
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
import { ISymplBreadcrumbItem, SymplPaginationEvent } from '@symplr-ux/alloy-components';
import { Paging } from 'src/cm-model/public-api';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { Utilities } from 'src/cm-core/classes/utilities';
import { PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { ProcesslookupComponent } from 'src/cm-core/modal/processlookup/processlookup.component';
import { SelectfocusComponent } from 'src/cm-core/modal/selectfocus/selectfocus.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { Navigation } from 'src/cm-core/classes/navigation';
import { Location } from '@angular/common';
import { MidasUser } from 'src/cm-model/user';
type InitParams = {
  PatientOID: number;
  EncounterOID: number;
  FormOID: number;
  EpisodeOID: number;
};
import { SortEvent } from 'primeng/api';
@Component({
  selector: 'cm-app-focus-search',
  standalone: true,
  imports: [TableModule, CommonModule, TooltipModule, FormsModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './focus-search.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './focus-search.component.scss',
})
export class FocusSearchComponent extends OpenComponent<FocusSearch> implements OnInit, OnDestroy {
  @ViewChild('focuSearchTable') focuSearchTable: Table;
  @ViewChild('containsSearch') containsSearch: ElementRef;
  public breadCrumbData: ISymplBreadcrumbItem[] = [
    { key: 'Focus Studies', text: 'Focus Studies' },
    { key: 'Create new focus study', text: 'Create new focus study' },
  ]; // Default values need to set
  subSink = new SubSink();
  /** object containing user information and preferences */
  midasUser: MidasUser;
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
  currentPage: number = 1;
  pageSize: number;
  startPage: number;
  public paging = {} as Paging;
  /** UI Function Code (CM Focus combines multiple database Function Codes in new UI) */
  uiFunctionCode: string;
  /** DB Function Code is the database function code */
  dbFunctionCode: MidasFunctions;
  cmFunction: CMFunction;
  /** selectedPatient - When coming to focus lookup from worklist, a patient may be selected */
  selectedPatient: PatLUResultsPatient;
  /** object containing Lookup ref */
  lookupRef: BsModalRef;
  /** selectedEncounter - When coming to focus lookup from worklist, an encounter may be selected */
  selectedEncounter: {};
  /** episodeSelectRef is the object used for any focus instance or episode selections */
  episodeSelectRef: BsModalRef;
  /** Parameters to pass though navigation */
  navParams = {};
  /** nv - navigation Variable for navigating to other features */
  nv: Navigation;
  /** object containing message panel */
  messageRef: BsModalRef;
  /** Boolean going to form */
  goingToForm = false;
  functionCode: string;
  searchId = '';
  pageEvent: SymplPaginationEvent;
  sortField: string = '';
  sortOrder: number = 1;
  pageWorkId: number;
  userFocusPermissions = '';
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
    private coreService: CoreService,
    public authservice: AuthenticationService,
    protected toastService: ToastNotificationService,
    private location: Location,
    protected patientService: PatientService,
    protected sessionStorage: SessionStorageService = new SessionStorageService()
  ) {
    super(openItemsService, modalService, router, null, sessionStorage);
  }

  ngOnInit(): void {
    this.midasUser = this.authservice.getUser();
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode');
    this.handlePermissions();
    // The below line of code is added to the userFocusPermissions which is a FilterParameter to the Focus
    this.userFocusPermissions = `${this.userFocusPermissions}^${this.midasUser.OID}`;
    // clear patient
    this.patientService.clearPatient();
    // Set up to properly call initializePageTracking
    if (this.midasUser?.SessionID) {
      this.initializePageTracking({
        FunctionCode: this.route.snapshot.paramMap.get('FunctionCode'),
        EncounterOID: this.route.snapshot.paramMap.get('EncounterOID'),
        PatientOID: this.route.snapshot.paramMap.get('PatientOID'),
        FormOID: this.route.snapshot.paramMap.get('FormOID'),
        EpisodeOID: this.route.snapshot.paramMap.get('EpisodeOID'),
      });
    }
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.addlParams = {
      DictNum: Dictionary?.FocusCriteriaDefn27,
      DisplayFields: 'TypeName',
      SortColumnDirection: 'Ascending',
      MaxToReturn: 1000,
      SortColumn: 0,
      Input: this.searchId,
      SearchColumn: 'Description',
      EncounterOID: 0,
      Filter: 'FocusLookup',
      FilterParameter: 'E,P,PR,^1669',
      PageSize: 10,
    };
    if (!this.addlParams?.Input && this.addlParams.PageSize === 10 && !this.pageWorkId) {
      this.loadDictionaryData(this.addlParams);
    } else if (this.currentPage === 1 && (this.pageSize || this.searchId)) {
      this.searchDictionary(this.pageSize ?? this.addlParams.PageSize, this.searchId);
    } else {
      this.currentPage = this.currentPage ? this.currentPage : 1;
      setTimeout(() => {
        this.currentPage = this.currentPage ? this.currentPage : 1;
        this.subSink.sink = this.dictService
          .getBatch('page', this.pageWorkId, this.currentPage)
          .subscribe((response) => {
            if (response) {
              this.rowDatas = this.parseDictionary(response);
              this.paging = {
                TotalBatches: response.PageCount,
                TotalCases: response.NumResults,
                WorkID: response.WorkID,
                BatchNumber: response.CurrentPage,
                SelectedBatch: response.CurrentPage,
              };
              /** Update/Filter Favorites Lookup to combine modular Entry/Inquiry items */
              if (this.filter === 'ManageFavoritesFunction') {
                this.rowDatas = this.dictService.updateFavoriteList(this.rowDatas, 'Code', 'Name');
              }
            } else {
              this.rowDatas = [];
            }
          });
      }, 0);
    }
    this.coreService.closePill.subscribe((closePill) => {
      if (closePill) {
        this.purgeSelf();
        this.coreService.closePill.next(false);
      }
    });
  }
  /** ngOnDestroy - Destroy current instance */
  ngOnDestroy() {
    // Store data in session to restore when coming back to this page, unless logging out.
    if (this.authservice.getUser()) {
      this.saveDataToSessionStorage();
    }

    // Remove patient from patient service
    this.patientService.clearPatient();

    // Hide Modals
    this.closeAllModals();
    this.spinner?.hide();

    super.ngOnDestroy();
  }
  /** initializePageTracking is used to update open items tabs, gather data from session, and set up local variables
   * @params parameters - JSON object of parameters from URL.
   */
  initializePageTracking(parameters) {
    const route = this.router.url;
    const pillParams = {
      Name: 'Focus Study',
      Description: '',
      Route: route,
      componentKey: parameters.FunctionCode + '|',
    };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.searchId = storedData.searchId;
        this.rowDatas = storedData.rowDatas;
        this.pageSize = storedData.pageSize;
        this.currentPage = storedData.currentPage;
        this.pageWorkId = storedData.pageWorkId;
      }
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
  public handlePermissions(): void {
    const functionCode = this.functionCode; // Assuming `functionCode` is available in the component

    if (functionCode === 'ANGFE') {
      // Check for FEE (Focus Encounter)
      if (this.authservice.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.FEE, true, false)) {
        if (!this.userFocusPermissions.includes('E,')) {
          this.userFocusPermissions += 'E,';
        }
      }

      // Check for FPE (Focus Patient)
      if (this.authservice.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.FPE, true, false)) {
        if (!this.userFocusPermissions.includes('P,')) {
          this.userFocusPermissions += 'P,';
        }
      }
      // If FPE not available, check for FCI and add both P and E permissions
      else if (this.authservice.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.FCI, true, false, false)) {
        if (!this.userFocusPermissions.includes('P,')) {
          this.userFocusPermissions += 'P,';
        }
        if (!this.userFocusPermissions.includes('E,')) {
          this.userFocusPermissions += 'E,';
        }
      }

      // Check for FPRE (Focus Process)
      if (this.authservice.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.FPRE, true, false)) {
        if (!this.userFocusPermissions.includes('PR,')) {
          this.userFocusPermissions += 'PR,';
        }
      }
      // If FPRE not available, check for FPRI (Focus Process Inquiry)
      else if (this.authservice.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.FPRI, true, false, false)) {
        if (!this.userFocusPermissions.includes('PR,')) {
          this.userFocusPermissions += 'PR,';
        }
      }
    } else if (functionCode === 'ANGFI') {
      // Check for FCI (Focus Encounter / Patient Type)
      if (this.authservice.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.FCI, true, false, false)) {
        if (!this.userFocusPermissions.includes('P,')) {
          this.userFocusPermissions += 'P,';
        }
        if (!this.userFocusPermissions.includes('E,')) {
          this.userFocusPermissions += 'E,';
        }
      }

      // Check for FPRI (Focus Process Inquiry)
      if (this.authservice.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.FPRI, true, false, false)) {
        if (!this.userFocusPermissions.includes('PR,')) {
          this.userFocusPermissions += 'PR,';
        }
      }
    }
  }
  protected getDataToStore(): string | FocusSearch {
    return {
      searchId: this.searchId,
      rowDatas: this.rowDatas,
      pageSize: this.pageSize,
      currentPage: this.currentPage,
      pageWorkId: this.paging.WorkID,
    };
  }

  isPageSizeValid(): number {
    return isNaN(this.pageSize) ? 10 : this.pageSize;
  }

  headerConfig: { field: string; dataType: 'string' | 'number' | 'date'; isDictionary?: boolean }[] = [
    { field: 'Name', dataType: 'string', isDictionary: true },
  ];

  customSort(event: SortEvent) {
    this.sortField = event.field;
    this.sortOrder = this.sortOrder === -1 ? 1 : -1;
    event.order = this.sortOrder;
    return Utilities.customSort(event, this.rowDatas, this.headerConfig) as unknown;
  }

  public loadDictionaryData(additionalParameters?: DictLookupParameters) {
    let addlParameters = {
      ...additionalParameters,
      ...{ PageSize: additionalParameters.PageSize, FromFocusList: true },
    };
    addlParameters.FilterParameter = this.userFocusPermissions;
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
    if (!event) {
      this.addlParams.Input = '';
    }
    this.currentPage = 1;
    const additionalParameters = this.addlParams;
    const searchQuery = this.buildSearchQuery(additionalParameters, event ?? this.containsSearch?.nativeElement?.value);
    this.sortOrder = !(event || this.containsSearch?.nativeElement?.value) ? null : this.sortOrder;
    let addlParameters = {
      ...additionalParameters,
      ...{ PageSize: pageSize ?? 10, Input: searchQuery },
    };
    this.loadDictionaryData(addlParameters);
  }

  private buildSearchQuery(additionalParameters: any, dictContains: any): string {
    let searchQuery = '';
    this.searchId = dictContains;
    if (
      additionalParameters !== null &&
      additionalParameters?.Input !== '' &&
      additionalParameters?.Input !== undefined
    ) {
      searchQuery = '[' + additionalParameters.Input;
    } else {
      if (dictContains) {
        if (!dictContains.startsWith('[')) {
          searchQuery += '[';
        }
        searchQuery += dictContains.trim();
      }
    }
    return searchQuery;
  }

  /**
   * Loads Help Documentation
   */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('FocusStudy_SelectingFocus');
  }

  onPageChange(event?: CustomEvent<SymplPaginationEvent>): void {
    this.pageEvent = event.detail;
    this.pageSize = this.pageEvent.pageSize;
    this.startPage = this.pageEvent.page * this.pageEvent.pageSize - this.pageEvent.pageSize;
    this.currentPage = this.pageEvent.page || 1;
    if (this.pageEvent.pageSize !== this.pageEvent.previous.pageSize) {
      this.searchDictionary(this.pageSize);
    } else {
      this.sortOrder = 1;
      this.subSink.sink = this.dictService
        .getBatch('page', this.paging.WorkID, this.pageEvent.page)
        .subscribe((response) => {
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

  public parseDictionary(dictionaryResponse: DictLookupResults): DictTerm[] {
    const result: DictTerm[] = [];
    for (const entry of dictionaryResponse.Results.Dict) {
      result.push(this.parseRowForDisplay(entry, dictionaryResponse.ColumnHeaders));
    }
    return result;
  }

  public parseRowForDisplay(dictRow, dictHeaders: string[]): DictTerm {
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
  public logicalName(logicalString: string): string {
    return logicalString === 'Description' ? 'Name' : logicalString;
  }
  goNext(event) {
    this.focus = event;
    if (this.focus.OID !== 0) {
      const getParams = {
        BasicInfoOnly: true,
        FormOID: this.focus.OID,
      };

      this.subSink.sink = this.coreService.requestUserFormGet(getParams).subscribe((response) => {
        this.modalRef.hide();
        if (this.uiFunctionCode === 'ANGFI') {
          this.dbFunctionCode = this.getFunctionCode(response.Type, this.uiFunctionCode);
        } else {
          this.dbFunctionCode = this.getFunctionCodeFromFocusType(response.Type);
        }
        let copiedFunction = Object.assign({}, this.cmFunction);
        copiedFunction.FunctionCode = this.dbFunctionCode;
        const modalOptions = Utilities.getModalOptions<PatientlookupComponent | ProcesslookupComponent>(
          {
            functioncode: this.dbFunctionCode,
            focusDefn: this.focus,
            focusType: response.Type as FunctionLevel,
            enteringPatientOID: this.selectedPatient?.OID,
            cmFunction: copiedFunction,
          },
          this.dbFunctionCode !== 'FEE' ? 'patient-lookup-modal' : 'encounter-lookup-modal'
        );
        this.lookupRef = undefined;
        if (!this.lookupRef) {
          switch (this.dbFunctionCode) {
            case MidasFunctions.FPRE:
            case MidasFunctions.FPRI:
              this.lookupRef = this.modalService.show<PatientlookupComponent | ProcesslookupComponent>(
                ProcesslookupComponent,
                modalOptions
              );
              break;
            case MidasFunctions.FEE:
              if (this.selectedPatient) {
                if (this.selectedEncounter) {
                  this.openFocusForm(
                    {
                      functioncode: this.dbFunctionCode,
                      focusDefn: this.focus,
                      focusType: response.Type as FunctionLevel,
                    },
                    this.selectedPatient,
                    this.selectedEncounter
                  );
                } else {
                  // Need to go into patient lookup to establish encounter
                  this.lookupRef = this.modalService.show(PatientlookupComponent, modalOptions);
                }
              } else {
                this.lookupRef = this.modalService.show(PatientlookupComponent, modalOptions);
              }
              break;
            case MidasFunctions.FPE:
            case MidasFunctions.FCI:
              if (this.selectedPatient) {
                this.openFocusForm(
                  {
                    functioncode: this.dbFunctionCode,
                    focusDefn: this.focus,
                    focusType: response.Type as FunctionLevel,
                  },
                  this.selectedPatient
                );
              } else {
                this.lookupRef = this.modalService.show(PatientlookupComponent, modalOptions);
              }
          }
        }
      });
    }
  }
  getFunctionCode(featureCode: FocusDefnType, accessType: string) {
    if (accessType === 'ANGFI') {
      return featureCode === FocusDefnType.Process ? 'FPRI' : 'FCI';
    } else {
      switch (featureCode) {
        case FocusDefnType.Encounter:
          return 'FEE';
        case FocusDefnType.Patient:
          return 'FPE';
        case FocusDefnType.Process:
          return 'FPRE';
      }
    }
  }
  /** The purpose of this function is to check if the User has access to the Selected Focus Type and return the appropriate functionCode
   *  As part of Mega Menu feature, We are combining all the Focus Study Functionality to one Menu and
   * we need to open the selected Focus type either in Entry or /Inquiry mode based on the Security Permissiosn
   */
  getFunctionCodeFromFocusType(focusType: FocusDefnType): MidasFunctions {
    switch (focusType) {
      case FocusDefnType.Encounter:
        if (this.authservice.hasFunctionOrWorklistFunctionSecurity('FEE', true, true, false)) return MidasFunctions.FEE;
        else if (this.authservice.hasFunctionOrWorklistFunctionSecurity('FCI', true, true, false))
          return MidasFunctions.FCI;
      case FocusDefnType.Patient:
        if (this.authservice.hasFunctionOrWorklistFunctionSecurity('FPE', true, true, false)) return MidasFunctions.FPE;
        else if (this.authservice.hasFunctionOrWorklistFunctionSecurity('FCI', true, true, false))
          return MidasFunctions.FCI;
      case FocusDefnType.Process:
        if (this.authservice.hasFunctionOrWorklistFunctionSecurity('FPRE', true, false, false, false))
          return MidasFunctions.FPRE;
        else if (this.authservice.hasFunctionOrWorklistFunctionSecurity('FPRI', true, false, false, false))
          return MidasFunctions.FPRI;
    }
  }
  /** openFocusForm gathers the episodes together and potentially opens a focus form.
   * @param focusParams - { functioncode; focusDefn; focusType } - Composite Focus Data, Function Code, Focus Defn, Focus Type
   * @param patientOID - number - patient OID
   * @param encounterOID - number - encounter OID if present, otherwise zero
   */
  openFocusForm(
    focusParams: { functioncode: MidasFunctions; focusDefn; focusType: FunctionLevel },
    selectedPatient: PatLUResultsPatient,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    selectedEncounter: any = {}
  ) {
    const UserOID = this.authservice.getUser().OID;
    const addlParams = {
      MatchString: '',
      Level: focusParams.focusType,
      InquiryMode: focusParams.functioncode === 'FCI',
    };

    return this.coreService
      .getEpisodes(
        focusParams.functioncode,
        selectedEncounter?.OID || 0,
        selectedPatient?.OID,
        UserOID,
        focusParams.focusDefn.OID,
        false,
        addlParams
      )
      .subscribe(
        (response) => {
          if (response.Episodes) {
            // direct user to appropriate episode select modal if any episodes are available, given sub-level securities
            //  otherwise, skip selection screen and open form
            const episodes = response.Episodes;
            if (episodes.length >= 0) {
              const modalOptions = Utilities.getModalOptions<SelectfocusComponent>(
                {
                  functioncode: focusParams.functioncode,
                  focusDefn: focusParams.focusDefn,
                  focusResults: response,
                  selectedPatient: selectedPatient ? selectedPatient : this.selectedPatient,
                  selectedEncounter:
                    focusParams.functioncode !== 'FEE'
                      ? null
                      : selectedEncounter
                      ? selectedEncounter
                      : this.selectedEncounter,
                },
                'select-focus-modal'
              );
              setTimeout(() => {
                this.episodeSelectRef = this.modalService.show(SelectfocusComponent, modalOptions);
                const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
                  finishedSubscriber.unsubscribe();
                  if (this.episodeSelectRef.content.formResult) {
                    this.navParams = this.episodeSelectRef.content.formResult;
                    this.nv.navigate(
                      focusParams.functioncode,
                      selectedPatient?.OID ?? 0,
                      selectedEncounter?.OID ?? 0,
                      this.episodeSelectRef.content.episodeOID,
                      '',
                      this.messageRef,
                      this.modalRef,
                      this.navParams,
                      focusParams.focusDefn.OID
                    );
                    this.close();
                  }
                });
              }, 1000); // Necessary because modals are opening modals.
            } else {
              const initParams = {
                PatientOID: selectedPatient?.OID,
                EncounterOID: selectedEncounter?.OID,
                FormOID: focusParams.focusDefn.OID,
                EpisodeOID: 0,
              };
              this.goToForm(focusParams.functioncode, initParams);
            }
          } else {
            if (focusParams.functioncode === 'FCI') {
              this.toastService.genericToast(
                'No Items to Display',
                `No focuses for the Patient found for ${focusParams.focusDefn.Name}`,
                'warning'
              );
            } else {
              const initParams = {
                PatientOID: selectedPatient?.OID,
                EncounterOID: selectedEncounter?.OID,
                FormOID: focusParams.focusDefn.OID,
                EpisodeOID: 0,
              };
              this.goToForm(focusParams.functioncode, initParams);
            }
          }
        },
        () => {
          this.toastService.genericToast('Unable to get episode information.', '', 'warning');
        }
      );
  }
  /**
   * goToForm - Performs actual Focus Form navigation
   * @param functionCode - string - Function Code determining what kind of focus form it is
   * @param initParams - {} - JSON object containing initial parameters for navigation.
   */
  goToForm(functionCode: MidasFunctions, initParams: InitParams) {
    const fixedParams = {
      ProviderOID: 0,
      OrganizationOID: 0,
      WorkID: 0,
      InquiryMode: this.cmFunction?.LookupOptions?.ReadOnly,
    };
    initParams = { ...initParams, ...fixedParams };
    this.subSink.sink = this.coreService.requestUserFormInit(initParams).subscribe((initResponse) => {
      if (initResponse) {
        this.navParams = { initParams, initResponse };
        this.nv.navigate(
          functionCode,
          initResponse.PatientOID || 0,
          initResponse.EncounterOID || 0,
          initResponse.EpisodeOID,
          '',
          this.messageRef,
          this.modalRef,
          this.navParams,
          initParams.FormOID
        );
        this.goingToForm = false;
        this.modalRef.hide();
      }
    });
  }

  /**  close - closes the modal  */
  close() {
    this.modalRef.hide();
  }
}

export interface FocusSearch extends PillEntity {
  rowDatas: string;
  searchId: string;
  pageSize: number;
  currentPage: number;
  pageWorkId: number;
}
