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

  public setNewDuplicateRow(index, grid): void {
    this.duplicateRowSubscription.next({ index, grid });
  }
}
