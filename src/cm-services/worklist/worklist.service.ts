import { Injectable } from '@angular/core';
import { CareManagementFunctions } from 'src/cm-model/classes/care-management-functions';
import {
  DictTerm,
  SmarTrackRules,
  SmarTrackRulesListAndDefn,
  SmarTrackWorklistAdmissionHistory,
  SmarTrackWorklistColumnSettings,
  SmarTrackWorklistRules,
  SmarTrackWorklistRuleWithDefn,
  SmarTrackWorklistSelectionVars,
  SmarTrackWorklistUIUXCasesWrapper,
  SmarTrackWorklistWrapper,
  WorklistService as ApiWorklistService,
} from 'projects/cm-midas-api';
import { AuthenticationService } from 'src/cm-services/public-api';
import { Observable } from 'rxjs';

/** Injectable declarator for the worklist service */
@Injectable({
  providedIn: 'root',
})

/** Export class for the worklist options service */
export class WorklistService {
  /** Care Management Functions class */
  private cmFunctions: CareManagementFunctions;
  public loadHCMFromWorklist = false;
  public selectedReviewer: DictTerm; // To hold selected reviewer object
  public selectedLocation: DictTerm; // To hold selected review location

  /** Constructor for current instance
   * @param apiWorklistService - APIWorklistService - Generated from .Net Middle Tier
   */
  public constructor(
    private apiWorklistService: ApiWorklistService,
    private authenticationService: AuthenticationService
  ) {
    this.cmFunctions = new CareManagementFunctions();
  }

  /** Get Default Reviewer
   * @return DictTerm Observable (GET)
   */
  public getDefaultReviewer(): Observable<DictTerm> {
    return this.apiWorklistService.getSmarTrackWLReviewer();
  }

  /** Save Worklist Batch Data
   * @param reviewedByOID is the Reviewer OID
   * @param assignedToOID is the OID for the Assigned Reviewer
   * @param reviewDate is the review date
   * @param locationOID is the Location OID
   * @param cases array of cases to be applied
   * @return boolean Observable (POST)
   */
  public saveWorklistBatch(
    reviewedByOID: number,
    assignedToOID: number,
    reviewDate: string,
    locationOID: number,
    cases: {}
  ): Observable<boolean> {
    const body = {} as SmarTrackWorklistWrapper;
    body.SelectionVars = {
      AssignedToOID: assignedToOID,
      LocationOID: locationOID,
      ReviewDate: reviewDate,
      ReviewedByOID: reviewedByOID,
    };
    body.Cases = cases;

    return this.apiWorklistService.setSmarTrackWLBatch(body);
  }
  /** Get Column Settings - Returns cached settings. Calls API to set local cache if necessary.
   * @return SmarTrackWorklistColumnSettings Observable (GET)
   */

  public getColumnSettings(): Observable<SmarTrackWorklistColumnSettings> {
    return this.apiWorklistService.getSmarTrackWLColumnSettings();
  }

  /** Get Default Column Settings
   * @return SmarTrackWorklistColumnSettings Observable (GET)
   */
  public getDefaultColumnSettings(): Observable<SmarTrackWorklistColumnSettings> {
    return this.apiWorklistService.getSmarTrackWLDefaultColumns();
  }

  /** As part of the Worklist Configuration allow a user to save the Column changes.
   * @param colSettings - SmarTrackWorklistColumnSettings - is the column settings that have been set up.
   * @return boolean Observable (POST)
   */
  public saveColumnSettings(colSettings: SmarTrackWorklistColumnSettings): Observable<boolean> {
    return this.apiWorklistService.smarTrackWLColDataSet(colSettings);
  }

  /** Method will return Patient Admission History.
   *  This will be used to determine which form to open.
   *  Method requires Patient ID, Encounter ID, Session ID
   * @param patientOID is the Patient OID
   * @param encounterOID is the Encounter OID
   * @return SmarTrackWorklistAdmissionHistory Observable (POST)
   */
  public getAdmissionHistory(patientOID: number, encounterOID: number): Observable<SmarTrackWorklistAdmissionHistory> {
    return this.apiWorklistService.getSmarTrackWLAdmissionHistory(patientOID, encounterOID);
  }

  /** Method will look up the list of rules for a given reviewer, review date, assigned to, and location.
   *  This is used for populating the rules in the worklist options screen.
   * @param reviewedByOID is the Reviewer OID
   * @param reviewDate is the review date
   * @param assignedToOID is the Assigned To OID
   * @param locationOID is the Location OID
   * @return SmarTrackWorklistRules Observable (POST)
   */
  public getRulesList(
    reviewedByOID: number,
    reviewDate: string,
    assignedToOID: number,
    locationOID: number
  ): Observable<SmarTrackWorklistRules> {
    const body = {
      AssignedToOID: assignedToOID,
      LocationOID: locationOID,
      ReviewDate: reviewDate,
      ReviewedByOID: reviewedByOID,
    } as SmarTrackWorklistSelectionVars;

    return this.apiWorklistService.getSmarTrackWLRules(body);
  }

  /** Method will return SmarTrack Rule Definition.
   * @param ruleOID is the SmarTrack Rule OID
   * @return SmarTrackRules Observable (POST)
   */
  public getRuleDefinition(ruleOID: number): Observable<SmarTrackRules> {
    return this.apiWorklistService.getSmarTrackRuleDefinition(ruleOID);
  }

  /** Method will look up the list of rules for a given reviewer, review date, assigned to, and location.
   *  This is used for populating the rules in the worklist options screen.
   *  This function also includes rule definitions for each rule.  More optimal than previous call
   *  from worklist options component
   * @param reviewedByOID is the Reviewer OID
   * @param reviewDate is the review date
   * @param assignedToOID is the Assigned To OID
   * @param locationOID is the Location OID
   * @return SmarTrackRulesListAndDefn Observable (POST)
   */
  getRulesListWithDef(
    reviewedByOID: number,
    reviewDate: string,
    assignedToOID: number,
    locationOID: number
  ): Observable<SmarTrackRulesListAndDefn> {
    const body = {
      AssignedToOID: assignedToOID,
      LocationOID: locationOID,
      ReviewDate: reviewDate,
      ReviewedByOID: reviewedByOID,
    } as SmarTrackWorklistSelectionVars;

    return this.apiWorklistService.getSmarTrackWLRulesWithDefinitions(body);
  }

  /** Get Worklist Content
   * @param reviewerOID is the Reviewer OID
   * @param assignedToOID is the OID for the Assigned Reviewer
   * @param reviewDate is the review date
   * @param locationOID is the Location OID
   * @param incomplete indicates whether incomplete reviews are to be considered
   * @param rules array of rules to be applied
   * @return SmarTrackWorklistCasesWrapper Observable (POST)
   */
  getWorklistContent(
    reviewerOID: number,
    assignedToOID: number,
    reviewDate: string,
    locationOID: number,
    incomplete: boolean,
    rules: SmarTrackWorklistRuleWithDefn[],
    saveIncompleteFlag = false
  ): Observable<SmarTrackWorklistUIUXCasesWrapper> {
    const ruleArray = {
      Rules: [],
    } as SmarTrackWorklistRules;
    // eslint-disable-next-line @typescript-eslint/no-for-in-array
    for (const rule in rules) {
      if (rules[rule]) {
        ruleArray.Rules.push({ Name: rules[rule].Name, OID: rules[rule].OID, Deselect: rules[rule].Deselect });
      }
    }

    const body = {
      SelectionVars: {
        AssignedToOID: assignedToOID,
        LocationOID: locationOID,
        ReviewDate: reviewDate,
        ReviewedByOID: reviewerOID,
      },
      Rules: { Rules: ruleArray.Rules },
    } as SmarTrackWorklistWrapper;
    return this.apiWorklistService.getSmarTrackWLCases(body, incomplete, saveIncompleteFlag);
  }

  /** Get Worklist Batch
   * @param WorkID is the Work ID
   * @param Page is the page number
   * @return SmarTrackWorklistCasesWrapper Observable (POST)
   */
  getWorklistBatch(WorkID: number, Page: number): Observable<SmarTrackWorklistUIUXCasesWrapper> {
    return this.apiWorklistService.getSmarTrackWLBatch(Page, WorkID);
  }

  /** checkRule determines whether a worklist rule is supported by Angular or not.
   * @param rule - The JSON representation of a rule
   * @returns boolean - True if Angular supports the rule.
   */
  checkRule(ruleDef: SmarTrackRules): boolean {
    try {
      if (ruleDef?.DefaultFunction?.Code) {
        return this.authenticationService.isFunctionSupported(ruleDef.DefaultFunction.Code);
      }
    } catch (_err) {
      return false;
    }
    return false;
  }

  /** isHCM determines if a worklist rule is for Hospital Case Management or not.
   *  This is typically a string value since HCM Worklists have no rule definition (e.g. rule.label where rule is {label:string, value: SmarTrackworklistRuleWithDefn})
   *  Note: This may need to be expanded upon for additional standardized worklist names for other HCM modules, once implemented, if applicable.
   * @param name - Name of the rule
   * @returns boolean - True if rule has an HCM naming convention
   */
  isHCM(name): boolean {
    let hasAccess = false;
    if (typeof name === 'object') {
      name = name?.DefaultFunction?.Name;
    }
    if (
      (name.toUpperCase() === 'HCM CONCURRENT REVIEW' ||
        name.toUpperCase() === 'HCM CONCURRENT REVIEW ENTRY' ||
        name.toUpperCase() === 'HCM SUPPORT ENTRY' ||
        name.toUpperCase() === 'HCM DISCHARGE PLANNING') &&
      this.authenticationService.isFunctionSupported('URE')
    ) {
      hasAccess = true;
    }
    return hasAccess;
  }
}
