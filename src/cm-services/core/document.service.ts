import { ChangeDetectorRef, Injectable } from '@angular/core';
import { UntypedFormArray } from '@angular/forms';
import {
  CoreService as ApiCoreService,
  ReporTrackDocumentListQuery,
  ReporTrackDocumentList,
} from 'projects/cm-midas-api';
import { EMPTY, map, Observable, startWith, switchMap } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class DocumentService {
  documentLength: number;

  constructor(private apiCoreService: ApiCoreService) {}

  public documentCount(Item: ReporTrackDocumentListQuery): Observable<number> {
    return this.apiCoreService.documentCMHasList(Item).pipe(
      switchMap((hasList) => {
        if (hasList) {
          return this.apiCoreService.getDocumentList(Item).pipe(
            map((resp) => {
              this.documentLength = !resp.Items ? 0 : resp.Items.length;
              return this.documentLength;
            })
          );
        }
        return EMPTY.pipe(startWith(0));
      })
    );
  }
  public documentGenerateList(Item: ReporTrackDocumentListQuery): Observable<ReporTrackDocumentList> {
    return this.apiCoreService.getDocumentList(Item).pipe(
      map((response) => {
        return response;
      })
    );
  }

  public refreshDocumentCount(
    formArray: UntypedFormArray,
    cdRef: ChangeDetectorRef,
    valueData?: ReporTrackDocumentListQuery,
    countOfList?: (value: ReporTrackDocumentListQuery) => void
  ): number {
    let documentLength = 0;
    if (formArray) {
      documentLength = formArray.length;
      cdRef.markForCheck();
      cdRef.detectChanges();
    }
    if (valueData && countOfList) {
      countOfList(valueData);
    }
    return documentLength;
  }
}
