import { ChangeDetectorRef, Injectable } from '@angular/core';
import { UntypedFormArray } from '@angular/forms';
import {
  CoreService as ApiCoreService,
  ReporTrackDocumentListQuery,
  ReporTrackDocumentList,
} from 'projects/cm-midas-api';
import { map, Observable} from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class DocumentService {

  constructor(private apiCoreService: ApiCoreService) {}

  public documentCount(Item: ReporTrackDocumentListQuery): Observable<number> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.apiCoreService.documentCMDocListGetCount(Item).pipe(
      map((documentCount) => {
        return documentCount;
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
