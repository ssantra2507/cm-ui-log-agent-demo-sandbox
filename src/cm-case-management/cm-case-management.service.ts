import { Injectable } from '@angular/core';
import { Observable, Subject } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class CmCaseManagementService {
  //variable for expandRowIndex
  public expandedRowIndex = 0;

  public addNewRowSubscription = new Subject();
  public duplicateRowSubscription = new Subject();
  public deteteRow = new Subject();
  public RemoveRowSubscription = new Subject();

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

  public getRemoveRow(): Observable<unknown> {
    return this.RemoveRowSubscription.asObservable();
  }

  public setRemoveRow(index, grid): void {
    this.RemoveRowSubscription.next({ index, grid });
  }
}
