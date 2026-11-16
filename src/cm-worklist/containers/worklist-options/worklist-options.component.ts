import { DatePipe } from '@angular/common';
import { AfterViewInit, Component, OnDestroy, OnInit, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { NgModel } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { Dictionaries, DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { Utilities } from 'src/cm-core/classes/utilities';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  AccessLog,
  AccessLogAction,
  DictTerm,
  SmarTrackWorklistColumnSettings,
  SmarTrackWorklistRuleWithDefn,
  SmarTrackWorklistUIUXCasesWrapper,
  SmarTrackWorklistUIUXRuleInfo,
  SmarTrackWorklistUIUXSpecialInstructions,
} from 'projects/cm-midas-api';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { AccessLogService, DictionaryService, OpenitemsService, WorklistService } from 'src/cm-services/public-api';
import { BatchPayload } from 'src/cm-model/worklist';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

type Rule = {
  label: string;
  value: SmarTrackWorklistRuleWithDefn;
};
/** component declaration for worklist options */
@Component({
  standalone: false,
  selector: 'worklist-options',
  templateUrl: './worklist-options.component.html',
  styleUrls: ['./worklist-options.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [DatePipe],
})

/** Worklist Options Component declaration.  This will be used for a modal popup to select the worklist settings. */
export class WorklistOptionsComponent extends CleanUpComponent implements OnInit, AfterViewInit, OnDestroy {
  /** the search form element */
  @ViewChild('searchForm') searchForm: NgModel;
  /** worklist reviewer */
  reviewer: DictTerm;
  /** person who the work is assigned to */
  assignedto: DictTerm;
  /** default date of review for the worklist - populated on load */
  defaultReviewDate: string;
  /** date of review for the worklist */
  reviewDate: string;
  /** filter for the location where the worklist is occuring */
  location: DictTerm;
  /** boolean flag to determine if the worklist options which are marked as complete are being included in the results */
  includecompleted = true;
  /** The list of rules which apply to the settings that are chosen on the left side of the form */
  rules: Rule[] = [];
  /** the list of selected rules, eq those that have been highlighted in the form.
   * Previous selections are brought in as selected by the REST Calls
   */
  selectedRules: SmarTrackWorklistRuleWithDefn[] = [];
  /** isInitialized is a boolean flag to identify if the form has been initialized. */
  private isInitialized = false;
  /** Saved Rules are the list of rules which have been saved when the form is marked as complete. */
  savedRules: SmarTrackWorklistRuleWithDefn[] = [];
  /** Worklist Result is the result from making the actual worklist call.  This is returned to the caller and updated on subscription */
  worklistresult: SmarTrackWorklistUIUXCasesWrapper = null;
  /** hasSaveValidationError is true when the save action happens and no worklists have been found or there was an error in the REST call */
  hasSaveValidationError = false;
  /** the title of the page */
  title = 'Select Worklist options';
  /** boolean to determine if options have been updated on the form */
  optionsupdated = false;
  /** shown indicates if the form is shown or hidden. */
  shown = false;
  /** Text for error message for Review Date field */
  reviewDateError = '';
  /** current open item oids */
  openItemsOIDS = [];
  /** current open item reviewer names */
  openItemsNames = [];
  /** current open item as dictionary object */
  openItemsDictionaryObj = [] as { OID: string; Name: string }[];
  /** result sepcial instructions from making worklist call */
  specialInstructionsResult: SmarTrackWorklistUIUXSpecialInstructions[] = null;
  /** result rule info from making worklist call */
  ruleInfoResult: SmarTrackWorklistUIUXRuleInfo[] = null;
  /** saveParams - List of save params from edited worklist */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  saveParams: any;
  /** batchPayload - Edited worklist payload for save */
  batchPayload: BatchPayload;
  /** rerouteOnClose - Whether or not to reroute the worklist options when they are closed */
  rerouteOnClose = false;

  private columnSettings: SmarTrackWorklistColumnSettings;

  /** validation error */
  public validationError = Utilities.validationError;
  /** has error */
  public hasError = Utilities.hasError;

  /** accessLog used for audit logs */
  private accessLog: AccessLog = GetDefaultAccessLog();

  /** accessLogID returned by auditlog */
  private accessLogID: number;

  /** constructor method for the Worklist Options form
   * @param accessLogService is the audit log service
   * @param modalRef is the modal object for this popup form
   * @param authenticationService is the authentication service
   * @param worklistService is the worklist service
   * @param datePipe is the date pipe that is used to transform dates in this form.
   * @param toastr is the toast service used for validation messages
   * @param openItemsService is the service to facilitate interaction with the open items
   * @param dictionaryService is the service used to access dictionary data from the database
   * @param spinner is the service used to enable or disable the loading spinner
   * @param helpService is the service used to provide web based help documentation
   */
  constructor(
    private accessLogService: AccessLogService,
    public modalRef: BsModalRef,
    private worklistService: WorklistService,
    private datePipe: DatePipe,
    private toastr: ToastrService,
    private openItemsService: OpenitemsService,
    private dictionaryService: DictionaryService,
    private spinner: NgxSpinnerService,
    protected helpService: HelpService,
    protected toastService: ToastNotificationService
  ) {
    super();
  }

  /** ngOnInit is the initialization routine for this form. */
  ngOnInit() {
    if (this.reviewer == null) {
      this.reviewer = { OID: 0, Name: '', Code: '' };
    }
    if (this.location == null) {
      this.location = { OID: 0, Name: '', Code: '' };
    }

    this.openItemsDictionaryObj = this.openItemsService.getItemsAsDictionaryObject();
    this.openItemsOIDS = this.openItemsDictionaryObj.map((ck) => ck?.OID);
    this.openItemsNames = this.openItemsDictionaryObj.map((ck) => ck?.Name);

    this.subSink.sink = this.worklistService.getColumnSettings().subscribe((response) => {
      this.columnSettings = response;
    });

    this.subSink.sink = this.dictionaryService
      .getDictionary(DictionaryEnum.Employees, { Filter: 'SmarTrackWorklistEmployee', MaxToReturn: 2 }, false)
      .subscribe((response) => {
        const parsedEmployees = Dictionaries.parseDictionary(response);
        if (parsedEmployees.length === 1) {
          this.reviewer = parsedEmployees[0];
        }
      });
    this.accessLogAdd(AccessLogAction.None);
  }

  /** ngAfterViewInit sets the loaded flag and loads the initial worklist rules list */
  ngAfterViewInit() {
    this.loadRules();
  }

  /** Destroy current instance */
  ngOnDestroy() {
    this.spinner.hide();
    this.close();
    super.ngOnDestroy();
  }

  /** closes the form without saving */
  close() {
    this.shown = false;
    this.modalRef.hide();
    this.accessLog.Action = AccessLogAction.None;
    // AB#1778958: the X button and the destroy both land here - the row is closed once
    if (!this.accessLogClosed) {
      this.accessLogClosed = true;
      this.accessLogAdd(AccessLogAction.Cancel);
    }
  }

  /** AB#1778958: the modal's row has been closed. */
  private accessLogClosed = false;

  /** loads the worklist data and then closes the form */
  save() {
    // Save the last worklist before loading a new one, if it was edited.
    if (this.saveParams && this.batchPayload) {
      this.subSink.sink = this.worklistService
        .saveWorklistBatch(
          this.saveParams.selectedReviewer.OID,
          this.saveParams.selectedAssignedTo.OID,
          this.saveParams.reviewDate,
          this.saveParams.selectedLocation.OID,
          this.batchPayload
        )
        .subscribe(
          (successful) => {
            if (successful) {
              this.saveToast(true);
              this.saveParams = 1;
              this.loadWorklist();
            } else {
              return null;
            }
          },
          (err) => {
            this.saveToast(false);
            this.saveParams = 0;
            console.log(err);
            return null;
          }
        );
    } else {
      this.loadWorklist();
    }
  }

  /** updateReviewer updates the assigned to value and loads rules when the reviewer is changed. */
  updateReviewer(val) {
    // Setting the assignedTo will fire a loadRules call, no need for an explicit call here.
    this.assignedto = val;
  }

  /** accessLogAdd - adds an entry to the audit trails
   *
   * @param action - C:CREATE;M:MODIFY;A:ACCESS;D:DELETE
   */
  private accessLogAdd(action: AccessLogAction): void {
    let accessLog = this.accessLogService.setAccessLogAction(action, this.accessLogID, this.accessLog);
    accessLog.GenericID = '0';
    accessLog.FunctionCode = 'STW';

    // AB#1778958: not on subSink - the close is posted as the modal is torn down (Load Worklist)
    this.accessLogService.addAuditLog(accessLog).subscribe((response) => {
      if (!this.accessLogID && action !== AccessLogAction.Cancel) {
        this.accessLogID = response;
      }
    });
  }

  /** Check that Review Date is valid */
  checkDate() {
    const reviewDate = this.searchForm.control.get('reviewDate');
    if (this.hasError(reviewDate)) {
      this.reviewDateError = this.validationError(reviewDate, 'Review Date') as string;
    } else {
      this.reviewDateError = '';
      this.loadRules(true);
    }
  }

  /** loadRules performs a call to the Worklist Service to load the
   * worklist rules according to the selections made on the form
   * @param checkLoaded - boolean - If true, check the internal isInitialized flag to see if application has initialized.
   */
  loadRules(checkLoaded: boolean = false): void {
    if (checkLoaded && !this.isInitialized) return;

    // reset the ability to save on a change for the reviewer
    if (this.hasSaveValidationError === true) {
      this.hasSaveValidationError = false;
    }

    if (!this.reviewDate) {
      this.reviewDate = this.defaultReviewDate || this.datePipe.transform(new Date(), 'MM/dd/yyyy');
    }

    if (!this.isFormValid(false)) {
      this.isInitialized = true;
      return;
    }

    const tReviewDate = this.reviewDate;
    const assignedToOID = this.assignedto?.OID || this.reviewer.OID;
    const locationOID = this.location?.OID || 0;

    this.subSink.sink = this.worklistService
      .getRulesListWithDef(this.reviewer.OID, tReviewDate, assignedToOID, locationOID)
      .subscribe(
        (response) => {
          this.isInitialized = true;
          if (
            this.searchForm.control.get('includecompleted').pristine &&
            this.columnSettings?.IncompleteWorklistsOnly
          ) {
            this.includecompleted = !this.columnSettings.IncompleteWorklistsOnly;
          }
          this.savedRules = [];
          if (response?.SmarTrackRulesWithDefn) {
            // Fill OID's for any missing.
            for (const SmarTrackRuleWithDefn of response.SmarTrackRulesWithDefn) {
              if (SmarTrackRuleWithDefn.OID === undefined) {
                SmarTrackRuleWithDefn.OID = 0;
              }
              this.savedRules.push(SmarTrackRuleWithDefn);
            }

            // Sort the result array.
            response.SmarTrackRulesWithDefn = response.SmarTrackRulesWithDefn.sort((a, b) => {
              return a.Name.toString().toUpperCase() === b.Name.toString().toUpperCase()
                ? 0
                : a.Name.toString().toUpperCase() < b.Name.toString().toUpperCase()
                ? -1
                : 1;
            });
          } else {
            this.toastService.genericToast('No worklists exist for this reviewer.', '', 'error');
            this.rules = [];
            this.selectedRules = [];
            return;
          }

          this.rules = [];
          this.selectedRules = [];

          for (const SmarTrackRuleWithDefn of response.SmarTrackRulesWithDefn) {
            const rule = {
              label: SmarTrackRuleWithDefn.Name,
              value: SmarTrackRuleWithDefn,
            };
            this.rules.push(rule);
            if (!SmarTrackRuleWithDefn.Deselect) {
              this.selectedRules.push(SmarTrackRuleWithDefn);
            }
          }
        },
        (err) => {
          this.isInitialized = true;
          console.log(err);
          this.rules = [];
          this.selectedRules = [];
        }
      );
  }

  /** updateRuleSelection runs on worklist load to display entries for selected rules where function is currently supported by Angular.
   *  TODO: Standard HCM worklists (e.g. HCM Concurrent Review, etc) do not have rule definitions. Rework when implementing module.
   */
  updateRuleSelection(): void {
    // Loop through all saved rules
    for (let savedRule of this.savedRules) {
      // Default DESELECT to true in case rule was previously loaded
      savedRule.Deselect = true;
      // Loop all selected rules
      for (let selectedRule of this.selectedRules) {
        // Compare savedRule to selectedRule
        if (savedRule.Name === selectedRule.Name) {
          // If the definition is for a supported Angular function OR a standard HCM worklist
          if (
            this.worklistService.isHCM(selectedRule.Name) ||
            this.worklistService.checkRule(selectedRule.Definition)
          ) {
            // Flag saved rule as being selected
            savedRule.Deselect = false;
          }
        }
      }
    }
  }

  /** isReviewer determines if there is a valid reviewer */
  isReviewer() {
    if (!this.reviewer) {
      return false;
    }
    if (this.reviewer.OID === 0) {
      return false;
    }
    return true;
  }

  /** isFormValid determines if the form is ready to load rules or save the form */
  isFormValid(inclRules: boolean) {
    // if (this.hasSaveValidationError) { return false; }
    if (!this.reviewer || !this.reviewDate) {
      return false;
    }
    if (this.reviewer.OID === 0) {
      return false;
    }

    if (inclRules && this.selectedRules.length === 0) {
      return false;
    }

    if (!this.searchForm?.control?.get('reviewDate')?.value) {
      return false;
    }

    return true;
  }

  /** loadWorklist loads the worklist information on save, and then closes the form if we get reasonable results. */
  loadWorklist() {
    if (!this.modalRef) {
      this.modalRef = new BsModalRef();
    }
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });

    const reviewerOID = this.reviewer.OID;
    const assignedToOID = this.assignedto?.OID || reviewerOID;
    const locationOID = this.location?.OID || 0;
    const tIncomplete = !(this.includecompleted === true); // the checkbox value when unchecked is undefined.

    this.updateRuleSelection();
    // Cache returns 0 as default reviewer if there isn't one.
    if (this.reviewer.OID !== 0) {
      return this.worklistService
        .getWorklistContent(
          reviewerOID,
          assignedToOID,
          this.reviewDate,
          locationOID,
          tIncomplete,
          this.savedRules,
          true
        )
        .subscribe(
          (response) => {
            this.spinner.hide();
            if (response) {
              this.modalRef.content.rerouteOnClose = false;
              this.worklistresult = response;
              this.specialInstructionsResult = response.SpecialInstructions;
              this.ruleInfoResult = response.RuleInfo;
              this.optionsupdated = true;
              this.shown = false;
              this.modalRef.hide();
            } else {
              this.worklistresult = null;
              this.specialInstructionsResult = null;
              this.ruleInfoResult = null;
              /** open up the message warning... */
              console.log('No items to display');
              this.toastService.genericToast('No items to display', '', 'warning');
              this.hasSaveValidationError = true;
              // TODO: Disable Save until another form field has been modified.
            }
          },
          (err) => {
            this.spinner.hide();
            console.log(err);
            this.toastService.genericToast('Failed to load the worklist', '', 'error');
            this.worklistresult = null;
            this.hasSaveValidationError = true;
            // TODO: Disable Save until another form field has been modified.
          }
        );
    }
  }

  /** Determine whether an error message should be renedered for the Review Date
   * @returns boolean value that indicates that a message should be displayed
   */
  reviewDateValidationError() {
    return this.reviewDateError !== '';
  }

  /** Toast related to saving
   * @param successful - Boolean. True if a successful save
   */
  saveToast(successful: boolean) {
    // Generic Config
    if (successful) {
      this.toastService.genericToast('Worklist saved for ' + this.saveParams.selectedReviewer.Name, '', 'success');
    } else {
      this.toastService.genericToast(
        'Worklist could not be saved for ' + this.saveParams.selectedReviewer.Name,
        '',
        'error'
      );
    }
  }

  /** worklistRuleAvailable determines whether a worklist rule is supported by Angular or not.
   * @param rule - The JSON representation of a rule
   * @returns boolean - True if Angular supports the rule.
   */
  worklistRuleAvailable(rule: Rule): boolean {
    // rule is {label:string, value: SmarTrackworklistRuleWithDefn}. Do not have a defined type.
    try {
      // SmarTrack Worklist Rules
      if (rule.value.Definition) {
        return this.worklistService.checkRule(rule.value.Definition);
      }
      // HCM Concurrent Review Worklists (no rule definition)
      if (this.worklistService.isHCM(rule.label)) {
        return true;
      }
    } catch (_err) {
      return false;
    }
    return false;
  }
  /**
   * Loads Help Documentation
   */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('Worklist_SmartTrackWorklist');
  }
}
