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
  expandStatus = { ID: -1, Status: false };
  public customGridState: customGridStateManagement = {
    DepartmentAttribution: this.expandStatus,
    NonAttributedCauses: this.expandStatus,
    PhysicianAttribution: this.expandStatus,
    Appeals: this.expandStatus,
    Entry: this.expandStatus,
    ShippingInformation: this.expandStatus,
    Causes: this.expandStatus,
  };
  public addNewRowSubscription = new Subject();
  private gridSelectionSubject = new Subject<{
    event: object;
    gridname: string;
  }>();
  gridSelection$ = this.gridSelectionSubject.asObservable();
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

  updateGridSelection(selectedIndex, gridname: string) {
    this.gridSelectionSubject.next({ event: selectedIndex, gridname });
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
  public getAttachmentHeader(rowData: Map<string, { value: { Name?: string } }>): string {
    const typeOfDaysAD = rowData?.get('TypeOfDaysAD')?.value?.Name || '';
    const dateOfADDaysBeginEntry = rowData?.get('DateOfADDaysBegin');
    const dateOfADDaysBegin =
      typeof dateOfADDaysBeginEntry?.value === 'string'
        ? dateOfADDaysBeginEntry.value
        : dateOfADDaysBeginEntry?.value?.Name || '';

    const dateOfADDaysEndEntry = rowData?.get('DateOfADDaysEnd');
    const dateOfADDaysEnd =
      typeof dateOfADDaysEndEntry?.value === 'string'
        ? dateOfADDaysEndEntry.value
        : dateOfADDaysEndEntry?.value?.Name || '';

    let attachmentHeader = '';

    if (!typeOfDaysAD && !dateOfADDaysBegin && !dateOfADDaysEnd) {
      attachmentHeader = '--';
    }

    if (typeOfDaysAD) {
      attachmentHeader += typeOfDaysAD;
    }

    if (typeOfDaysAD && (dateOfADDaysBegin || dateOfADDaysEnd)) {
      attachmentHeader += ' | ';
    }

    if (dateOfADDaysBegin) {
      attachmentHeader += dateOfADDaysBegin;
    }

    if (dateOfADDaysBegin || dateOfADDaysEnd) {
      attachmentHeader += ' - ';
    }

    if (dateOfADDaysEnd) {
      attachmentHeader += dateOfADDaysEnd;
    }

    return attachmentHeader;
  }
}
