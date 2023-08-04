import { Injectable } from '@angular/core';
import {
  RDEService,
  FocusService,
  FocusCriteriaDefn,
  FocusCriteriaDefnCheckName,
  RDEParameters,
} from 'projects/cm-midas-api';
import { BehaviorSubject, Observable, Subject } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class FormDefinitionService {
  public disableAddaboveFD = new BehaviorSubject<boolean>(true);
  public disableAddaboveFD$ = this.disableAddaboveFD.asObservable();

  public disableAddaboveRDE = new BehaviorSubject<boolean>(true);
  public disableAddaboveRDE$ = this.disableAddaboveRDE.asObservable();

  public disableAddaboveESD = new BehaviorSubject<boolean>(true);
  public disableAddaboveESD$ = this.disableAddaboveESD.asObservable();

  public addtopRow = new Subject<void>();
  public addbottomRow = new Subject<void>();
  public addaboveSelectedRow = new Subject<void>();

  addtopRow$ = this.addtopRow.asObservable();
  addbottomRow$ = this.addbottomRow.asObservable();
  addaboveSelectedRow$ = this.addaboveSelectedRow.asObservable();

  constructor(private rdeDefinitionService: RDEService, private focusService: FocusService) {}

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

  private enableEditBInfoSubject = new BehaviorSubject<string>('field-wrapper');
  enableEditBInfo$ = this.enableEditBInfoSubject.asObservable();

  private PreviewClassSubject = new BehaviorSubject<string>('main-content-pt-header-expanded-without-patient');
  PreviewClass$ = this.PreviewClassSubject.asObservable();

  updateClassNamefield(className: string) {
    this.enableEditBInfoSubject.next(className);
  }

  updateClassNameprev(className: string) {
    this.PreviewClassSubject.next(className);
  }

  triggerAddtopRow() {
    this.addtopRow.next();
  }
  triggerAddbottomRow() {
    this.addbottomRow.next();
  }
  triggerAddaboveselectedRow() {
    this.addaboveSelectedRow.next();
  }

  toggleAddAboveFD(newValue: boolean): void {
    this.disableAddaboveFD.next(newValue);
  }
  toggleAddAboveESD(newValue: boolean): void {
    this.disableAddaboveESD.next(newValue);
  }
  toggleAddAboveRDE(newValue: boolean): void {
    this.disableAddaboveRDE.next(newValue);
  }
}
