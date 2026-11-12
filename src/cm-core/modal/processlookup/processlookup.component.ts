import { AfterViewInit, Component, ElementRef, EventEmitter, NgZone, OnDestroy, OnInit, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { UntypedFormBuilder, UntypedFormControl } from '@angular/forms';
import { Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ActiveToast, ToastrService } from 'ngx-toastr';
import { Table } from 'primeng/table';
import { Navigation } from 'src/cm-core/classes/navigation';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  Dictionary,
  DictTerm,
  EpisodeLUResultsEpisode,
  MidasFunctions,
  ProcessFocusLUParams,
  ProcessFocusLUResults,
  ProcessFocusUserLookupFields,
  UserFormField,
  UserFormForm,
} from 'projects/cm-midas-api';
import { BaseFieldTypes } from 'projects/cm-midas-api/model/baseFieldTypes';
import { FocusService } from 'src/cm-services/core/focus.service';
import {
  AuthenticationService,
  CoreService,
  EncounterService,
  LockingService,
  OpenitemsService,
} from 'src/cm-services/public-api';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { fieldMarkupText, Utilities } from '../../classes/utilities';
import { CMValidators } from '../../classes/validators';

/**
 * Process Lookup component represents the page that allows the user to search
 * for a certain form instance once a focus process form has been selected.
 */
@Component({
  standalone: false,
  selector: 'cm-core-processlookup',
  templateUrl: './processlookup.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./processlookup.component.scss'],
})
/**
 * ProcesslookupComponent serves as the main class for the Process Lookup Component.
 */
export class ProcesslookupComponent extends CleanUpComponent implements OnInit, OnDestroy, AfterViewInit {
  /** Focus Entry Form */
  lookupForm = this.getLookupForm();
  /** the title of the form */
  title = 'Process Lookup';
  /** the subtitle of the form. Focus name */
  subtitle = '';
  /** function code is an input parameter used to identify what form we connect to.  */
  functioncode: MidasFunctions;
  /** focusExtDefn is the extended definition of this focus form with all fields */
  focusExtDefn: UserFormForm;
  /** focusDefn is the focus definition */
  focusDefn: DictTerm;
  // Data Variables for Search
  /** customFieldsResult - Used to capture the custom fields for the focus form */
  customFieldsResult: ProcessFocusUserLookupFields[] = [];
  /** customField1 - Used to hold the first custom field for the lookup form */
  customField1: UserFormField;
  /** customField1Context - Custom field context variable to hold data from database for this field */
  customField1Context: {};
  /** customField1ControlRow is the row in the lookup where the custom field control will appear  */
  customField1ControlRow = 0;
  /** customField2 - Used to hold the second custom field for the lookup form */
  customField2: UserFormField;
  /** customField2Context - Custom field context variable to hold data from database for this field */
  customField2Context: {};
  /** customField2ControlRow is the row in the lookup where the custom field control will appear  */
  customField2ControlRow = 0;
  /** customField3 - Used to hold the third custom field for the lookup form */
  customField3: UserFormField;
  /** customField3Context - Custom field context variable to hold data from database for this field */
  customField3Context: {};
  /** customField3ControlRow is the row in the lookup where the custom field control will appear  */
  customField3ControlRow = 0;
  /** searchButtonControlRow is the row in the lookup where the search button control will appear  */
  searchButtonControlRow = 1;
  /**  Search Results: the JSON object returned from the Focus Process Search call  */
  results: ProcessFocusLUResults = {};
  /** customFieldsPresent shows custom fields when true */
  customFieldsPresent = false;
  /** search status message. There is no happy text - There would be a grid. */
  searchStatusMessage = '';
  /** Error Message Text for when date has invalid format */
  dateFromErrorText = '';
  /** Error Message Text for when date has invalid format or is before From Date */
  dateToErrorText = '';
  /** object containing message panel */
  messageRef: BsModalRef;
  /** Empty Dictionary Entry */
  emptyDictEntry = { OID: 0, Code: '', Name: '' };
  /** episode from search result */
  episodeOID = null as number;
  /** flag to show new process button */
  showButtonNewProcess = false;
  /** flag for whether process search has been clicked or not */
  processSearchClicked = false;
  /** selected Focus Process Form */
  selectedFocus: EpisodeLUResultsEpisode;
  /** validationToast is the toast object used when we fail validation on the process search */
  validationToast: ActiveToast<null> = null;
  /** Parameters to pass though navigation */
  navParams = {};
  /** Boolean if opening the focus */
  openingFocus = false;

  /** When true, the results table lets the caller pick several episodes and return them via
   *  multiSelectDone instead of navigating into the single selected one — used by report
   *  criteria pickers (e.g. Focus Summary's Process/Entry Focus ID field). Set via
   *  BsModalService initialState, same as focusDefn/functioncode above. Existing single-select
   *  callers are unaffected since this defaults to false. */
  multiSelect = false;
  /** Emits the checked rows when the caller closes the dialog with OK in multi-select mode. */
  multiSelectDone = new EventEmitter<EpisodeLUResultsEpisode[]>();
  /** Selected rows in multi-select mode (parallel to selectedFocus, which single-select keeps using). */
  selectedFocusMulti: EpisodeLUResultsEpisode[] = [];

  /** fieldMarkupText function to be local so that template can use it */
  fieldMarkupText = fieldMarkupText;

  /** reusable class from utils */
  public dictionaryDropdownLeftAlignment = Utilities.dictionaryDropdownLeftAlignment;

  private originalTopPosition: number;

  /** grid wrapper view child used for the div to wrap the grid in */
  @ViewChild('episodes') episodesTableWrapper: Table;
  @ViewChild('processFocusForm') container: ElementRef;

  public paginationTableHeight: number;
  compStatusOptionList = [
    { key: 'Yes', text: 'Yes' },
    { key: 'No', text: 'No' },
  ];
  /** class constructor
   * @param modalRef - Modal Object Reference which is the NGX-Bootstrap object for this modal.
   * @param toastr - Toaster Service
   * @param fb is the form builder
   * @param router - Router
   * @param authservice - authentication service - needs to be public for unit tests.
   * @param modalService - Modal Service
   * @param openitemsService - Open Items Service
   * @param customValidators is the class that contains custom Care Management Validators for reference by the Form Builder
   * @param lockingService - Locking Service to pass into parent
   * @param encounterService - Encounter Service to pass into parent
   * @param helpService is the instance of Help Service.
   * @param coreService - Core Service for Focus Lookup
   * @param focusService - Focus Service for Focus Lookup
   */
  constructor(
    public modalRef: BsModalRef,
    private toastr: ToastrService,
    protected fb: UntypedFormBuilder,
    private router: Router,
    public authservice: AuthenticationService,
    private modalService: BsModalService,
    private openitemsService: OpenitemsService,
    protected customValidators: CMValidators,
    private lockingService: LockingService,
    private encounterService: EncounterService,
    protected helpService: HelpService,
    private coreService: CoreService,
    private focusService: FocusService,
    private readonly zone: NgZone,
    protected toastService: ToastNotificationService
  ) {
    super();
  }

  ngAfterViewInit(): void {
    this.lookupTabScrollHeight();
  }

  /** ngOnInit - initializes the form   */
  ngOnInit() {
    this.title = 'Focus Process Lookup';
    this.subtitle = this.focusDefn ? this.focusDefn.Name : '';
    switch (this.functioncode) {
      case 'FPRE':
        this.showButtonNewProcess = true;
        break;
      case 'FPRI':
        break;
      default:
        // We should never get here!
        setTimeout(() => this.close(), 100);
        this.toastService.genericToast(
          'Model for Focus Process Lookup not implemented: ' + this.functioncode,
          '',
          'error'
        );
        this.close();
    }
    if (this.focusDefn) {
      this.initializeLookup();
    } else {
      // Critical Error
      console.log('No Focus Definition Loaded');
      // TODO Correct Path this.router.navigate(['/SecurityError'], { queryParams: { error: 'load' || '' } });
    }
  }

  /** ngOnDestroy - Destroy method clears anything that needs to go away when the page closes */
  ngOnDestroy() {
    if (this.messageRef) {
      this.messageRef.hide();
    }
    super.ngOnDestroy();
  }

  /** getLookupForm - Returns the default form
   * @return Returns the lookup form
   */
  getLookupForm() {
    return this.fb.group({
      dateFrom: new UntypedFormControl('', {
        updateOn: 'blur',
        validators: this.customValidators.dateSyntaxValidator(),
      }),
      dateTo: new UntypedFormControl('', {
        updateOn: 'blur',
        validators: [
          this.customValidators.dateSyntaxValidator(),
          this.customValidators.notBeforeOtherDateValidator('dateFrom'),
        ],
      }),
      completed: new UntypedFormControl(''),
      lastUpdatedBy: new UntypedFormControl(this.emptyDictEntry),
      customField1: new UntypedFormControl(''),
      customField1F1: new UntypedFormControl(''),
      customField1F2: new UntypedFormControl(''),
      customField1T1: new UntypedFormControl(''),
      customField1T2: new UntypedFormControl(''),
      customField2: new UntypedFormControl(''),
      customField2F1: new UntypedFormControl(''),
      customField2F2: new UntypedFormControl(''),
      customField2T1: new UntypedFormControl(''),
      customField2T2: new UntypedFormControl(''),
      customField3: new UntypedFormControl(''),
      customField3F1: new UntypedFormControl(''),
      customField3F2: new UntypedFormControl(''),
      customField3T1: new UntypedFormControl(''),
      customField3T2: new UntypedFormControl(''),
    });
  }

  /** Close - closes the form without saving  */
  close() {
    this.modalRef.hide();
  }

  /** initializeLookup sets up all of the fields for performing additional lookups */
  initializeLookup() {
    return this.focusService.getProcessFocusLookupFields(this.focusDefn.OID).subscribe((response) => {
      if (response) {
        this.focusExtDefn = response;
        // Loop through rootfield where the custom fields are and create them on the page. Different US
        if (this.focusExtDefn?.RootField?.Fields) {
          this.customField1 = this.focusExtDefn.RootField.Fields[0] || null;
          if (this.customField1) {
            this.customField1Context = this.initializeCustomField(this.customField1, 'customField1');
          }
          this.customField2 = this.focusExtDefn.RootField.Fields[1] || null;
          if (this.customField2) {
            this.customField2Context = this.initializeCustomField(this.customField2, 'customField2');
          }
          this.customField3 = this.focusExtDefn.RootField.Fields[2] || null;
          if (this.customField3) {
            this.customField3Context = this.initializeCustomField(this.customField3, 'customField3');
          }
          this.calcCustomControlLocations();
        }
        this.focusSearch();
      }
    });
  }

  /** calcCustomControlLocations - Calculates which row each of the custom fields and the search button will appear on  */
  calcCustomControlLocations() {
    const f1Len = this.customField1 ? this.getControlWidth(this.customField1.Type) : 0;
    const f2Len = this.customField2 ? this.getControlWidth(this.customField2.Type) : 0;
    const f3Len = this.customField3 ? this.getControlWidth(this.customField3.Type) : 0;

    // First control is always on the first line
    if (f1Len > 0) {
      this.customField1ControlRow = 1;
    }
    // Second control is on second line if it cannot fit next to the first control, otherwise it is on first line.
    if (f2Len > 0) {
      this.customField2ControlRow = f1Len + f2Len > 12 ? 2 : 1;
    }
    // If second control is on line one, that line is full and go to line two.
    // If second control is on second line, third control is on third line if it cannot fit next to the second control,
    // otherwise it is on second line.
    if (f3Len > 0) {
      if (this.customField2ControlRow === 1) {
        this.customField3ControlRow = 2;
      } else {
        this.customField3ControlRow = f2Len + f3Len > 12 ? 3 : 2;
      }
    }

    if (f1Len + f2Len + f3Len === 0) {
      // Simplest case. If there are no custom fields, search button is on top row.
      this.searchButtonControlRow = 1;
    } else if (f2Len + f3Len === 0) {
      // There is one custom field. If it is full width search control button is on second row, else top row
      this.searchButtonControlRow = f1Len === 12 ? 2 : 1;
    } else if (f3Len === 0) {
      // There are two custom fields. If second is full width search control button is on third row, else second row.
      this.searchButtonControlRow = f2Len === 12 ? 3 : 2;
    } else {
      // We have three custom fields. Third custom field must be second or third row.
      if (this.customField3ControlRow === 2) {
        if (this.customField2ControlRow === 2) {
          // Row is full.
          this.searchButtonControlRow = 3;
        } else {
          this.searchButtonControlRow = f3Len < 12 ? 2 : 3;
        }
      } else {
        // custom field 3 control row must be 3.
        this.searchButtonControlRow = f3Len < 12 ? 3 : 4;
      }
    }
  }

  /** focusSearch - performs the focus search */
  focusSearch() {
    this.processSearchClicked = true;

    // Update User Lookup Fields
    this.resetCustomLookupFields();
    if (this.focusExtDefn.RootField?.Fields) {
      for (let i = 0; i < this.focusExtDefn.RootField.Fields.length; i++) {
        if (this.focusExtDefn.RootField.Fields[i]) {
          this.setLookupFieldValue('customField' + (i + 1), i);
        }
      }
    }

    const params: ProcessFocusLUParams = {
      Completed: this.lookupForm.get('completed').value,
      EndDate: this.lookupForm.get('dateTo').value,
      // FocusID is not an available search term in this UI.
      FocusID: '',
      FocusOID: this.focusDefn.OID,
      LastUpdatedBy: this.lookupForm.get('lastUpdatedBy').value?.OID,
      SortColumn: 1,
      SortDirection: -1,
      StartDate: this.lookupForm.get('dateFrom').value,
      UserLookupField: this.customFieldsResult,
      WorkID: this.focusExtDefn.WorkID,
    };

    this.searchStatusMessage = 'Search underway, please wait...';
    // Reset selected items
    this.selectedFocus = null;

    return this.focusService.getProcessFocusLookup(params).subscribe(
      (response) => {
        this.results = this.cleanFocusProcessResults(response);
        this.lookupTabScrollHeight();
        if (this.results?.Episodes) {
          this.selectFirstFocus();
        } else {
          this.searchStatusMessage = 'No Focus Studies to display.';
        }
      },
      () => {
        this.searchStatusMessage = 'Error encountered while searching.';
      }
    );
  }

  /** Select first episode in list that is not secured by sub-level security */
  private selectFirstFocus(): void {
    this.selectedFocus = this.results.Episodes?.find((e) => !e.IsSecured);
  }

  /**  fieldHasContent - checks if there is content in a field (null and empty)
   * @param item - the field to be checked
   * @return true if there is content in the string
   */
  fieldHasContent(controlName: string) {
    if (this.lookupForm) {
      const fieldValue = this.lookupForm.get(controlName).value;
      if (fieldValue) {
        return fieldValue.OID ? true : fieldValue.length > 0;
      }
    }
    return false;
  }

  /** hasPatientSearch - has a patient search been performed or the new patient button enabled by default
   * @returns bool
   */
  newProcessButtonEnabled() {
    return this.showButtonNewProcess && this.authservice.hasFunctionOrWorklistFunctionSecurity('FPRE');
  }

  /** getSearchStatusClass - get search status class
   * @return string - either happy text or unhappy text based on the message.
   */
  getSearchStatusClass() {
    // Need to maintain this for the async search status message
    return this.searchStatusMessage === 'No Focus Studies to display.' ||
      this.searchStatusMessage === 'Error encountered while searching.'
      ? 'unhappy-text'
      : 'happy-text';
  }

  /** Load a previous batch of focus forms */
  loadPreviousFocusForms() {
    if (!this.results || !this.results.PreviousExists) {
      return false;
    }

    // Reset selected items
    this.selectedFocus = null;

    return this.focusService.getProcessFocusLookupPrevious().subscribe(
      (response) => {
        this.results = this.cleanFocusProcessResults(response);
        if (this.results?.Episodes) {
          this.selectFirstFocus();
        }
      },
      (err) => console.log(err)
    );
  }

  /** Load the next batch of focus forms */
  loadNextFocusForms() {
    if (!this.results || !this.results.NextExists) {
      return false;
    }

    // Reset selected items
    this.selectedFocus = null;

    return this.focusService.getProcessFocusLookupNext().subscribe((response) => {
      this.results = this.cleanFocusProcessResults(response);
      if (this.results?.Episodes) {
        this.selectFirstFocus();
      }
    });
  }

  /** cleanPatientResults adds a unique identifier to each process record for the purpose of tracking the process. */
  cleanFocusProcessResults(results: ProcessFocusLUResults) {
    if (results?.Episodes) {
      // Synthetically create an ID field to key off of for the selection.
      for (let i = 0; i < results.Episodes.length; i++) {
        // Cannot type correctly due to synthetic ID.
        // (results.Episodes[i] as EpisodeLUResultsEpisode).ID = i;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (results.Episodes[i] as any).ID = i;
      }
    }
    return results;
  }

  /** search on enter will run the search function if the form is ready to be searched.
   * @param event is a keyboard event from a keyup event.
   */
  searchOnEnter(event) {
    if (event.key === 'Enter') {
      this.focusSearch();
    }
  }

  /** Reset Search resets all search fields and turns off the More function if it is enabled. */
  resetSearch() {
    this.processSearchClicked = false;
    const controlArray = Object.keys(this.lookupForm.controls);
    for (const item of controlArray) {
      this.lookupForm.get(item).setValue('');
    }
    // One example that needs to be an empty dictionary, not a null field.
    this.lookupForm.get('lastUpdatedBy').setValue(this.emptyDictEntry);
    this.selectedFocus = null;
    this.results = {};
    this.searchStatusMessage = '';
    this.dateFromErrorText = '';
    this.dateToErrorText = '';
    this.resetCustomLookupFields();
    this.lookupForm.markAsPristine();
    this.focusSearch();
  }

  /** Routes the results table's selection to whichever selection model is active. */
  onSelectionChange(value: EpisodeLUResultsEpisode | EpisodeLUResultsEpisode[]): void {
    if (this.multiSelect) {
      this.selectedFocusMulti = (value as EpisodeLUResultsEpisode[]) ?? [];
    } else {
      this.selectedFocus = value as EpisodeLUResultsEpisode;
    }
  }

  /** Footer OK button: emits the picked rows in multi-select mode, otherwise navigates as before. */
  onOkClick(): void {
    if (this.multiSelect) {
      this.multiSelectDone.emit(this.selectedFocusMulti);
      this.close();
      return;
    }
    this.openFocus();
    this.openingFocus = true;
  }

  /** Open Focus Form */
  openFocus(episodeOID?) {
    this.openingFocus = true;
    const selectedFocusOID = this.selectedFocus?.OID || 0;
    // // 0 is falsy, so the === check is needed.
    this.episodeOID = episodeOID || episodeOID === 0 ? episodeOID : selectedFocusOID;

    // Need to initialize Focus Form prior to navigation.
    const initParams = {
      PatientOID: 0,
      EncounterOID: 0,
      FormOID: this.focusDefn.OID,
      EpisodeOID: Number(this.episodeOID),
      ProviderOID: 0,
      OrganizationOID: 0,
      WorkID: 0,
      InquiryMode: this.functioncode === 'FPRI',
    };

    this.subSink.sink = this.coreService.requestUserFormInit(initParams).subscribe((initResponse) => {
      if (initResponse) {
        const nv = new Navigation(
          this.toastr,
          this.toastService,
          this.router,
          this.authservice,
          this.modalService,
          this.openitemsService,
          this.lockingService,
          this.encounterService
        );

        this.navParams = { initParams, initResponse };

        nv.navigate(
          this.functioncode,
          0,
          0,
          this.episodeOID,
          '',
          this.messageRef,
          this.modalRef,
          this.navParams,
          this.focusDefn.OID
        );

        this.openingFocus = false;
      }
    });
  }

  /** Determine whether there is an error message to be shown for the dateTo
   *  Sets dateToErrorText to either '' (when there is no error)
   *  or to a string that indicates the nature of the error
   */
  dateValidation() {
    // Only to requires an explicit call as it can update depending on from field.
    this.lookupForm.get('dateTo').updateValueAndValidity();
    if (this.lookupForm.value === '') {
      this.dateFromErrorText = this.dateToErrorText = '';
    } else {
      const dateFrom = this.lookupForm.get('dateFrom');
      this.dateFromErrorText = dateFrom?.hasError('yearTooLow')
        ? 'Date cannot be before 1/1/1800.'
        : dateFrom?.hasError('dateSyntax')
        ? 'Invalid date'
        : '';

      const dateTo = this.lookupForm.get('dateTo');
      this.dateToErrorText = dateTo?.hasError('dateBeforeEvent')
        ? 'Must be after From date'
        : dateTo?.hasError('yearTooLow')
        ? 'Date cannot be before 1/1/1800.'
        : dateTo?.hasError('dateSyntax')
        ? 'Invalid date'
        : '';
    }
  }

  /** Loads Help Documentation */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('FocusProcess_ProcessFocusEpisodeLookup');
  }

  /** Returns the control type needed to service a provided focus control
   * @param dbControlType - string: The control type from the Cache DB
   * @returns string - Control Type to render in UI.
   */
  getControlType(dbControlType: string): string {
    return this.focusService.getProcessFocusLookupControlType(dbControlType);
  }

  /** Returns the control type needed to service a provided focus control
   * @param dbControlType - string: The control type from the Cache DB
   * @returns string - Control Type to render in UI.
   */
  getControlWidth(dbControlType: string): number {
    return dbControlType ? this.focusService.getProcessFocusLookupControlWidth(dbControlType) : 0;
  }

  /** setLookupFieldValue - Used to get values from form controls and load custom field results array for querying database
   * @param fieldName - string - The custom field name (customFieldx)
   * @param fieldIndex - number - The number of the index of custom the field array. One less than the x of the fieldName
   */
  setLookupFieldValue(fieldName: string, fieldIndex: number) {
    if (this.focusExtDefn.RootField.Fields[fieldIndex]) {
      switch (this.focusExtDefn.RootField.Fields[fieldIndex].Type) {
        // 4 FIELD RANGE
        case BaseFieldTypes.CombinedDateTime:
          this.customFieldsResult[fieldIndex].StartDate = this.lookupForm.get(fieldName + 'F1').value || null;
          this.customFieldsResult[fieldIndex].StartTime = this.lookupForm.get(fieldName + 'F2').value || null;
          this.customFieldsResult[fieldIndex].EndDate = this.lookupForm.get(fieldName + 'T1').value || null;
          this.customFieldsResult[fieldIndex].EndTime = this.lookupForm.get(fieldName + 'T2').value || null;
          break;
        case BaseFieldTypes.ElapsedCombinedDateTime:
          this.customFieldsResult[fieldIndex].StartNum =
            this.lookupForm.get(fieldName + 'F1').value || this.lookupForm.get(fieldName + 'F2').value
              ? this.elapsedTimeCalc(fieldName + 'F', 1440, 60)
              : null;
          this.customFieldsResult[fieldIndex].EndNum =
            this.lookupForm.get(fieldName + 'T1').value || this.lookupForm.get(fieldName + 'T2').value
              ? this.elapsedTimeCalc(fieldName + 'T', 1440, 60)
              : null;
          break;
        case BaseFieldTypes.ElapsedTime:
          this.customFieldsResult[fieldIndex].StartNum =
            this.lookupForm.get(fieldName + 'F1').value || this.lookupForm.get(fieldName + 'F2').value
              ? this.elapsedTimeCalc(fieldName + 'F', 60, 1)
              : null;
          this.customFieldsResult[fieldIndex].EndNum =
            this.lookupForm.get(fieldName + 'T1').value || this.lookupForm.get(fieldName + 'T2').value
              ? this.elapsedTimeCalc(fieldName + 'T', 60, 1)
              : null;
          break;
        // 2 FIELD RANGE DATE
        case BaseFieldTypes.DateField:
          this.customFieldsResult[fieldIndex].StartDate = this.lookupForm.get(fieldName + 'F1').value || null;
          this.customFieldsResult[fieldIndex].EndDate = this.lookupForm.get(fieldName + 'T1').value || null;
          break;
        // 2 FIELD RANGE
        case BaseFieldTypes.ElapsedDays:
        case BaseFieldTypes.Computed:
        case BaseFieldTypes.Numeric:
          this.customFieldsResult[fieldIndex].StartNum = this.lookupForm.get(fieldName + 'F1').value || null;
          this.customFieldsResult[fieldIndex].EndNum = this.lookupForm.get(fieldName + 'T1').value || null;
          break;
        case BaseFieldTypes.TimeField:
          this.customFieldsResult[fieldIndex].StartTime = this.lookupForm.get(fieldName + 'F1').value || null;
          this.customFieldsResult[fieldIndex].EndTime = this.lookupForm.get(fieldName + 'T1').value || null;
          break;
        // TEXTBOX
        case BaseFieldTypes.TextSingle:
        // DDL
        case BaseFieldTypes.Categorical:
        case BaseFieldTypes.CheckBox:
        case BaseFieldTypes.RadioGroup:
        case BaseFieldTypes.YesNo:
        case BaseFieldTypes.YesNoBlank:
        case BaseFieldTypes.YesNoNABlank:
        case BaseFieldTypes.YesNoUnknown:
        case BaseFieldTypes.YesNoUnknownBlank:
          this.customFieldsResult[fieldIndex].TextToMatch = this.lookupForm.get(fieldName).value || null;
          break;
        // DICT
        case BaseFieldTypes.SelectSingleFromLookup:
        case BaseFieldTypes.SelectSingleFromList:
          this.customFieldsResult[fieldIndex].DictOID = this.lookupForm.get(fieldName).value?.OID || null;
          break;
      }
    }
  }

  /** elapsedTimeCalc - Calculates the elapsed time in minutes for two values.
   * @param fieldName - string - The name of the control field to calculate the elapsed time on.
   * @param multiplier1 - number - The multiplier for the first field to convert the input time into minutes
   * @param multiplier2 - number - The multiplier for the second field to convert the input time into minutes
   * @returns string - The elapsed number of minutes as a string
   */
  elapsedTimeCalc(fieldName: string, multiplier1: number, multiplier2: number): string {
    let elapsedReturnValue = 0;

    if (this.lookupForm.get(fieldName + '1').value) {
      elapsedReturnValue += this.lookupForm.get(fieldName + '1').value * multiplier1;
    }
    if (this.lookupForm.get(fieldName + '2').value) {
      elapsedReturnValue += this.lookupForm.get(fieldName + '2').value * multiplier2;
    }
    return elapsedReturnValue + '';
  }

  /** resetCustomLookupFields resets the array that contains custom field lookups */
  resetCustomLookupFields() {
    this.customFieldsResult = [];
    if (this.customField1) {
      this.pushDefaultField(this.customField1);
    }
    if (this.customField2) {
      this.pushDefaultField(this.customField2);
    }
    if (this.customField3) {
      this.pushDefaultField(this.customField3);
    }
  }

  /** initializeCustomField initializes the custom field provided in the function call.
   * @param field - FocusFormField - reference to the particular custom field being initialized
   * @param fieldControlName - string - name of formcontrol for field.
   * @returns JSON object containing the context of the custom field
   */
  initializeCustomField(field: UserFormField, fieldControlName: string): {} {
    // Clean prompt for display
    if (field.Prompt && field.Prompt.endsWith(':')) {
      field.Prompt = field.Prompt.substr(0, field.Prompt.length - 1);
    }
    if (field.ProcessFocusColumnHeader && field.ProcessFocusColumnHeader.endsWith(':')) {
      field.ProcessFocusColumnHeader = field.ProcessFocusColumnHeader.substr(
        0,
        field.ProcessFocusColumnHeader.length - 1
      );
    }
    if (field.Dictionary) {
      field.Dictionary = this.coreService.getDictKeyByValue(field.Dictionary) as Dictionary;
    }
    let fieldContext = {};
    if (this.getControlType(field.Type) === 'DDL') {
      fieldContext = {
        customField: field,
        customFieldName: fieldControlName,
        options: this.getSelectValues(field),
      };
    } else {
      fieldContext = {
        customField: field,
        customFieldName: fieldControlName,
      };
    }
    this.pushDefaultField(field);
    return fieldContext;
  }

  /** pushDefaultField pushes a default entry for field into the custom field lookup array
   * @param field - Any - A JSON object that contains the appropriate data to configure a default custom lookup entry
   */
  private pushDefaultField(field: UserFormField): void {
    this.customFieldsResult.push({
      DictOID: 0,
      FieldID: field.FieldID,
      FieldType: field.Type,
      ProcessFocusColumnHeader: field.ProcessFocusColumnHeader,
    });
  }

  /** getSelectValues provides a JSON array of select options for a select control in the custom lookup entries
   * @param field - any: the custom field to interrogate
   * @returns JSON array of JSON option objects
   */
  getSelectValues(field): {} {
    const returnVal = [{ key: '', text: '' }];
    if (field.Type === BaseFieldTypes.Categorical) {
      for (const _field of field.Fields) {
        returnVal.push({ key: _field.Prompt, text: _field.Prompt });
      }
    } else if (field.Type === BaseFieldTypes.RadioGroup) {
      for (const _field of field.Fields) {
        returnVal.push({ key: _field.RadioButtonValue, text: _field.Prompt });
      }
    } else if (field.Type === BaseFieldTypes.CheckBox) {
      returnVal.push({ key: 'Y', text: 'True' });
      returnVal.push({ key: 'N', text: 'False' });
    } else {
      returnVal.push({ key: 'Y', text: 'Yes' });
      returnVal.push({ key: 'N', text: 'No' });
      if (field.Type === BaseFieldTypes.YesNoNABlank) {
        returnVal.push({ key: 'NA', text: 'N/A' });
      } else if (field.Type === BaseFieldTypes.YesNoUnknownBlank) {
        returnVal.push({ key: 'UNKNOWN', text: 'Unknown' });
      }
    }
    return returnVal;
  }

  public lookupTabScrollHeight(): void {
    let clientHeight: number = this.container.nativeElement?.parentElement?.parentElement?.clientHeight;

    let topPosition: number = this.episodesTableWrapper?.el?.nativeElement?.parentElement?.offsetTop;

    if (topPosition <= 0) {
      topPosition = this.originalTopPosition;
    } else {
      if (!this.originalTopPosition) {
        this.originalTopPosition = topPosition;
      }
    }

    this.paginationTableHeight = clientHeight - this.originalTopPosition - 160;
  }

  public isIpadScreen(): boolean {
    return Utilities.isIPadScreen();
  }
  public processLookupSearchBy(event, controlLabel) {
    if (this.lookupForm?.controls[controlLabel]?.value !== event?.detail) {
      const fa = this.lookupForm?.controls?.[controlLabel];
      fa?.setValue(event?.detail);
      fa?.markAsTouched();
      fa?.markAsDirty();
    }
  }
}
