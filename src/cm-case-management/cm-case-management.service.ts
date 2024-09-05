import { Injectable } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { UntypedFormArray } from '@angular/forms';
import { customGridStateManagement } from './cm-case-management';
@Injectable({
  providedIn: 'root',
})
export class CmCaseManagementService {
  //variable for expandRowIndex
  public expandedRowIndex = 0;
  public switchPayerboolean = false;
  public customGridState: customGridStateManagement = {
    DepartmentAttribution: -1,
    NonAttributedCauses: -1,
    PhysicianAttribution: -1,
    Appeals: -1,
    ShippingInformation: -1,
  };
  public addNewRowSubscription = new Subject();
  public duplicateRowSubscription = new Subject();
  public deteteRow = new Subject();
  public tabSwitched = new Subject();

  public addEntrySubscription = new Subject();

  constructor() {}

  public getNewRow(): Observable<unknown> {
    return this.addNewRowSubscription.asObservable();
  }

  public setNewRow(data): void {
    this.addNewRowSubscription.next(data);
  }

  public getNewDuplicateRow(): Observable<unknown> {
    return this.duplicateRowSubscription.asObservable();
  }

  public setNewDuplicateRow(controlName, index, grid?): void {
    this.duplicateRowSubscription.next({ controlName, index, grid });
  }
  public getDeleteRow(): Observable<unknown> {
    return this.deteteRow.asObservable();
  }
  public setDeleteRow(controlName, rowID?): void {
    this.deteteRow.next({ controlName, rowID });
  }

  public setEntryRow(value: number): void {
    this.addEntrySubscription.next(value);
  }

  public getIsTabSwitched(): Observable<unknown> {
    return this.tabSwitched.asObservable();
  }

  public setIsTabSwitched(data): void {
    this.tabSwitched.next(data);
  }

  public calculateTotalDays(theForm, formControl: string): number {
    const formArray = theForm as unknown as UntypedFormArray;
    let totalNumberOfDays = 0;
    if (formArray?.controls?.length > 0) {
      totalNumberOfDays = formArray.controls.reduce((total, control) => {
        const days = control?.get(formControl)?.value;
        return total + (days ? parseInt(days, 10) : 0);
      }, 0);
    }
    return totalNumberOfDays;
  }
}
