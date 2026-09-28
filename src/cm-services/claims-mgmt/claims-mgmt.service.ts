import { Injectable } from '@angular/core';
import { ClaimsManagement, MidasFunctions, RiskService, UserFormForm } from 'projects/cm-midas-api';

/** ClaimsMgmtService wraps the generated RiskService Claims Management endpoints, mapping the
 *  function code (CMI = inquiry, CME = entry) to inquiry mode the same way RiskEventService does.
 */
@Injectable({
  providedIn: 'root',
})
export class ClaimsMgmtService {
  constructor(private apiRiskService: RiskService) {}

  /** getClaims retrieves the Claims Management record for the given encounter/episode.
   * @param encounterOID database OID for the encounter
   * @param episodeOID database OID for the episode
   * @param functionCode CMI for Claims Inquiry or CME for Claims Entry
   * @param nonPatientName non-patient name string if it exists
   */
  public getClaims(encounterOID: number, episodeOID: number, functionCode: MidasFunctions, nonPatientName: string) {
    return this.apiRiskService.getClaimsManagement(encounterOID, episodeOID, nonPatientName, functionCode === 'CMI');
  }

  /** saveClaims persists a Claims Management record (plus extended-screen user fields).
   * @param claims the ClaimsManagement data object
   * @param extScreenData user fields extended-screen data
   * @param saveOnly 1 for save only, 0 for save and close
   */
  public saveClaims(claims: ClaimsManagement, extScreenData: UserFormForm, saveOnly: number) {
    return this.apiRiskService.setClaimsManagement({
      Data: claims,
      ExtScreenData: extScreenData,
      SaveOnly: saveOnly,
    });
  }

  /** getNextClaimNumber auto-generates the next claim number from the supplied date.
   * @param claimDate string of the format MM/dd/YYYY
   */
  public getNextClaimNumber(claimDate: string) {
    return this.apiRiskService.getClaimsManagementNextNumber(claimDate);
  }

  /** getExistingClaimNumber returns the claim number already assigned to an episode.
   * @param episodeOID database OID for the episode
   */
  public getExistingClaimNumber(episodeOID: number) {
    return this.apiRiskService.getClaimsManagementClaimNumber(episodeOID);
  }

  /** isClaimNumberUnique checks whether a claim number is unique for the episode.
   * @param episodeOID database OID for the episode
   * @param claimNumber the claim number to validate
   */
  public isClaimNumberUnique(episodeOID: number, claimNumber: string) {
    return this.apiRiskService.isClaimsManagementClaimNumberUnique(episodeOID, claimNumber);
  }

  /** linkWorkersComp links a claim to a workers comp episode.
   * @param episodeOID the claim episode OID
   * @param workersCompOID the workers comp OID to link
   */
  public linkWorkersComp(episodeOID: number, workersCompOID: number) {
    return this.apiRiskService.setClaimsManagementWorkersComp(episodeOID, workersCompOID);
  }

  /** isSameAsLastUpdated reports whether the logged-in user was the last user to update the claim
   *  episode (legacy MidasObj.Server.ClaimsMgmtSameAsLastUpdated). Workers' Compensation needs it to
   *  reproduce WorkersComp.vb HasEpisodeAccessToClaims: a user whose sub-level security on claims is
   *  "entry + view" may only open an existing claim when nobody else has entered data since they did.
   * @param episodeOID the claim episode OID
   */
  public isSameAsLastUpdated(episodeOID: number) {
    return this.apiRiskService.isClaimsManagementSameAsLastUpdated(episodeOID);
  }
}
