import { Injectable } from '@angular/core';
import { EmployeeService, MidasFunctions, RiskService, UserFormForm, WorkersCompensation } from 'projects/cm-midas-api';
import { NonPatientDeleteModules } from 'src/cm-model/patient-relations';

/** injectable declaration for the workers compensation service */
@Injectable({
  providedIn: 'root',
})
/** Workers Compensation Service provides tools to get and set workers' compensation records in the
 *  database. This service connects to the generated RiskService (prefixed with /api/Risk/workerscomp).
 */
export class WorkersCompensationService {
  constructor(private apiRiskService: RiskService, private apiEmployeeService: EmployeeService) {}

  /** getEmployee retrieves the employee demographic strip (DOB, Job Title, Department, Cost Center,
   *  Status, Active flag, Termination Date) used to populate the read-only header. The WC record load
   *  only returns Employee (name/OID) + EmployeeNo, so these come from the dedicated Employee endpoint
   *  (legacy WorkersComp.vb EmployeeGet / GETEMP^M2A33B).
   * @param employeeOID the database OID for the selected employee.
   */
  public getEmployee(employeeOID: number) {
    return this.apiEmployeeService.getEmployee(employeeOID);
  }

  /** getWorkersCompensation retrieves the Workers Compensation record from the database to present to the user.
   * @param employeeOID is the database OID for the employee
   * @param workersCompOID is the database OID for the workers' compensation record
   * @param functionCode is the function code WKCPI for Workers Comp Inquiry or WKCPE for Entry
   */
  public getWorkersCompensation(employeeOID: number, workersCompOID: number, functionCode: MidasFunctions) {
    return this.apiRiskService.getWorkersCompensation(employeeOID, workersCompOID, functionCode === 'WKCPI');
  }

  /** saveWorkersCompensation takes a workers' compensation object and sends it to the database to be saved.
   * @param data is the WorkersCompensation JSON object containing all data to be saved.
   * @param extScreenData is the extended-screen (user fields) form data.
   * @param saveOnly flag (0 = save & close, 1 = save & keep open) mirrored from the legacy behavior.
   */
  public saveWorkersCompensation(data: WorkersCompensation, extScreenData: UserFormForm, saveOnly = 0) {
    return this.apiRiskService.setWorkersCompensation({ Data: data, ExtScreenData: extScreenData, SaveOnly: saveOnly });
  }

  /** getIncidentNumber auto-generates an incident (file) number from the injury date.
   * @param injuryDate the date of injury/illness used to seed the incident number.
   */
  public getIncidentNumber(injuryDate: string) {
    return this.apiRiskService.getWorkersCompIncidentNumber(injuryDate);
  }

  /** isIncidentNumberUnique checks whether an incident (file) number is unique for this episode.
   * @param workersCompOID the OID of the current workers' comp record (0 for a new record).
   * @param injuryNumber the incident/file number to validate.
   */
  public isIncidentNumberUnique(workersCompOID: number, injuryNumber: string) {
    return this.apiRiskService.isWorkersCompIncidentUnique(workersCompOID, injuryNumber);
  }

  /** getWorkersCompInfo resolves EmployeeOID/OID from an incident (file) number (legacy launch-by-number).
   * @param injuryNumber the incident/file number to resolve.
   */
  public getWorkersCompInfo(injuryNumber: string) {
    return this.apiRiskService.getWorkersCompInfo(injuryNumber);
  }

  /** deleteEpisode deletes a workers' compensation record via the shared non-patient delete endpoint.
   * Legacy passes (module, oid, caseNumber=injuryNo, patientName=employeeName, functionCode=CurrentFunction.Code).
   * @param workersCompOID the OID of the workers' comp record to delete
   * @param injuryNo the incident/file number (passed as the case number)
   * @param employeeName the employee name (passed as the non-patient name)
   * @param functionCode the active function code (e.g. WKCPE)
   */
  public deleteEpisode(workersCompOID: number, injuryNo: string, employeeName: string, functionCode: MidasFunctions) {
    return this.apiRiskService.deleteNotPatientEpisode(
      workersCompOID,
      NonPatientDeleteModules.WorkersComp,
      injuryNo,
      employeeName,
      functionCode
    );
  }
}
