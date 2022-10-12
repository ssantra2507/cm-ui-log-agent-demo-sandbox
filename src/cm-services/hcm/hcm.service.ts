import { Injectable } from '@angular/core';
import { HCMService as ApiHCMService, HCMConcurrentReviewExtendedScreenTuple } from 'projects/cm-midas-api';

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
  public setHCMEntry(reviewID: number, body: HCMConcurrentReviewExtendedScreenTuple) {
    return this.apiHCMService.setHCMEntry(reviewID, body);
  }

  public getPrincipalPayer(patientID: number, encounterID: number) {
    return this.apiHCMService.getPrinciplePayer(patientID, encounterID);
  }

  public deleteHCMLinkedFiles(body: any) {
    return this.apiHCMService.deleteHCMLinkedFiles(body);
  }

  public getDischargeDate(encounterID: number) {
    return this.apiHCMService.getDischargeDate(encounterID);
  }

  public getFacilityCriteria(facilityID: number) {
    return this.apiHCMService.getFacilityCriteria(facilityID);
  }

  public getHCMEntryDRGLOS(drgOID: number) {
    return this.apiHCMService.getHCMEntryDRGLOS(drgOID);
  }
}
