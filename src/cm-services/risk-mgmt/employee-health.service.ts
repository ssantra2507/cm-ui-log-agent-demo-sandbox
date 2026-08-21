import { Injectable } from '@angular/core';
import { EmployeeHealth, EmployeeService, MidasFunctions, RiskService, UserFormForm } from 'projects/cm-midas-api';
import { NonPatientDeleteModules } from 'src/cm-model/patient-relations';

/** injectable declaration for the employee health service */
@Injectable({
  providedIn: 'root',
})
/** Employee Health Service provides tools to get and set employee health records in the database.
 *  This service connects to the generated RiskService (prefixed with /api/Risk/employeehealth).
 */
export class EmployeeHealthService {
  constructor(private apiRiskService: RiskService, private apiEmployeeService: EmployeeService) {}

  /** getEmployee retrieves the employee demographic strip (DOB, Job Title, Department, Cost Center,
   *  Status, Active flag, Termination Date) used to populate the read-only header. The EH record load
   * @param employeeOID the database OID for the selected employee.
   */
  public getEmployee(employeeOID: number) {
    return this.apiEmployeeService.getEmployee(employeeOID);
  }

  /** getEmployeeHealthOID resolves the Employee Health OID for a given employee.
   * @param employeeOID is the database OID for the employee
   */
  public getEmployeeHealthOID(employeeOID: number) {
    return this.apiRiskService.getEmployeeHealthOID(employeeOID);
  }

  /** getEmployeeHealth retrieves the Employee Health record from the database to present to the user.
   * @param employeeOID is the database OID for the employee
   * @param employeeHealthOID is the database OID for the employee health record
   * @param functionCode is the function code EMHI for Employee Health Inquiry or EMHE for Entry
   */
  public getEmployeeHealth(employeeOID: number, employeeHealthOID: number, functionCode: MidasFunctions) {
    return this.apiRiskService.getEmployeeHealth(employeeOID, employeeHealthOID, functionCode === 'EMHI');
  }

  /** saveEmployeeHealth takes an employee health object and sends it to the database to be saved.
   * @param data is the EmployeeHealth JSON object containing all data to be saved.
   * @param extScreenData is the extended-screen (user fields) form data.
   * @param saveOnly flag (0 = save & keep open, 1 = save only) mirrored from the legacy behavior.
   */
  public saveEmployeeHealth(data: EmployeeHealth, extScreenData: UserFormForm, saveOnly = 0) {
    return this.apiRiskService.setEmployeeHealth({ Data: data, ExtScreenData: extScreenData, SaveOnly: saveOnly });
  }

  /** getIncidentNumber auto-generates the Event No. for a new Injuries row (AB#1707172 — legacy
   *  RiskManagement/Injuries.vb:597-604 calls EmpHealthIncNumGet() on dialog Load for a new row;
   *  Angular never had an equivalent call, so Event No. was never generated). Mirrors
   *  WorkersCompensationService.getIncidentNumber. */
  public getIncidentNumber() {
    return this.apiRiskService.getEmployeeHealthIncidentNumber();
  }

  /** deleteEpisode deletes an employee health record via the shared non-patient delete endpoint.
   * Legacy passes (module, oid, caseNumber="", patientName=employeeName, functionCode=CurrentFunction.Code).
   * @param employeeHealthOID the OID of the employee health record to delete
   * @param employeeName the employee name (passed as the non-patient name)
   * @param functionCode the active function code (e.g. EMHE)
   */
  public deleteEpisode(employeeHealthOID: number, employeeName: string, functionCode: MidasFunctions) {
    return this.apiRiskService.deleteNotPatientEpisode(
      employeeHealthOID,
      NonPatientDeleteModules.EmployeeHealth,
      '',
      employeeName,
      functionCode
    );
  }
}
