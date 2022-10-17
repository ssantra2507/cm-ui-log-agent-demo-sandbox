import { Injectable } from '@angular/core';
import {
  HCMService as ApiHCMService,
  HCMConcurrentReviewHCMExtendedScreenTuple,
  FileList,
  FacilityCriteriaAssignment,
  DRGLengthOfStay,
} from 'projects/cm-midas-api';
import { Observable } from 'rxjs';

/** injectable declaration for the hcm service */
@Injectable({
  providedIn: 'root',
})

/** HCM service declaration */
export class HCMService {
  /** Service constructor
   * apiHCMService - ApiHCMService
   */
  constructor(private apiHCMService: ApiHCMService) {}

  /**
   * Retrieves the hospital case management entry for a given encounter and review ID.
   * @param encounterID The database ID for the encounter
   * @param reviewID The database ID for the review
   * @param inquiryMode True if we want to load in a view-only state
   * @returns HTTP get object
   */
  public getHCMEntry(encounterID: number, reviewID: number, inquiryMode: boolean) {
    return this.apiHCMService.getHCMEntry(encounterID, reviewID, inquiryMode);
  }

  /**
   * Saves the hospital case management entry for a given concurrent review
   * @param reviewID The database ID for the review
   * @param body The object to save
   * @returns HTTP response object
   */
  public setHCMEntry(reviewID: number, body: HCMConcurrentReviewHCMExtendedScreenTuple) {
    return this.apiHCMService.setHCMEntry(reviewID, body);
  }

  /**
   * Gets the principal payer for a given encounter.
   * @param patientID The patient's OID
   * @param encounterID The encounter's OID
   * @returns The ID of the principal payer
   */
  public getPrincipalPayer(patientID: number, encounterID: number) {
    return this.apiHCMService.getPrinciplePayer(patientID, encounterID);
  }

  /**
   * Deletes files linked to an HCM entry.
   * @param body The list of files
   * @returns True if the deletion was successful, false otherwise.
   */
  public deleteHCMLinkedFiles(body: FileList) {
    return this.apiHCMService.deleteHCMLinkedFiles(body);
  }

  /**
   * Gets the date the patient was discharged from an encounter
   * @param encounterID The encounter ID
   * @returns The discharge date (as a string)
   */
  public getDischargeDate(encounterID: number) {
    return this.apiHCMService.getDischargeDate(encounterID);
  }

  /**
   * Gets information regarding the third party integration with the facility
   * @param facilityID The facility's ID
   * @returns An object containing infromation regarding the third party integration with the facility.
   */
  public getFacilityCriteria(facilityID: number): Observable<FacilityCriteriaAssignment> {
    return this.apiHCMService.getFacilityCriteria(facilityID);
  }

  /**
   * Retrieves the expected length of stay information for a given diagnosis related group (DRG).
   * @param drgOID The DRG OID to look up the length of stay for
   * @returns An object containing calculated averages of the lengths of stay.
   */
  public getHCMEntryDRGLOS(drgOID: number): Observable<DRGLengthOfStay> {
    return this.apiHCMService.getHCMEntryDRGLOS(drgOID);
  }
}
