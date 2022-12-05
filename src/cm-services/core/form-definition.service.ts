import { Injectable } from '@angular/core';
import { RDEService, FocusService, FocusCriteriaDefn, FocusCriteriaDefnCheckName, RDEParameters } from 'projects/cm-midas-api';
import { Observable } from 'rxjs/internal/Observable';

@Injectable({
  providedIn: 'root'
})
export class FormDefinitionService {

  constructor(
    private rdeDefinitionService: RDEService,
    private focusService: FocusService
  ) { }

  /** Verifies the given Name is not already in use. Returns 1 if it is, 0 if not, in result object.
  * @param formName The form name to search on
  */

  /**
  * isRdeFormExist this methode is used to check Duplication
  * @param formName  form  name
  * @returns  object with isduplicate key
  */
  public isRdeFormExist(formName: string): Observable<FocusCriteriaDefnCheckName> {
    return this.rdeDefinitionService.userFormDefnCheckName(formName);

  }

  /**
   * getRdeUserFormData this methode is to get form details based on form id
   * @param focusOID  form id
   * @returns  form details
   */
  public getRdeUserFormData(focusOID: number): Observable<FocusCriteriaDefn> {
    return this.focusService.getUserFormDefinition(focusOID);
  }

  /**  Service to get form module global options
  * @param formOID - the oid of the form
  * @returns observable (RDEParameters)
  */
  public getFormOptions(formOID: number): Observable<RDEParameters> {
    return this.rdeDefinitionService.getFormOptions(formOID);
  }

  /**  Service to set parameter value to backend
* @param rdeParameter - rde parameter model
* @returns observable (number)
*/
  public setRdeParameter(rdeParameter: RDEParameters): Observable<number> {
    return this.rdeDefinitionService.saveParameters(rdeParameter);
  }
}
