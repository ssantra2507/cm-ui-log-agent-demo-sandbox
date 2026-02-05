import { ChangeDetectorRef, Injectable } from '@angular/core';
import { UntypedFormArray } from '@angular/forms';
import {
  CoreService as ApiCoreService,
  ReporTrackDocumentListQuery,
  ReporTrackDocumentList,
} from 'projects/cm-midas-api';
import { map, Observable, of } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class DocumentService {
  constructor(private apiCoreService: ApiCoreService) {}

  public documentCount(Item: ReporTrackDocumentListQuery): Observable<number> {
    const { FunctionCode, EncounterOID = 0, PatientOID = 0 } = Item ?? {};

    const shouldReturnZero =
      (FunctionCode === 'EE' && (EncounterOID === 0 || Number(PatientOID) === 0)) ||
      (FunctionCode === 'REG' && Number(PatientOID) === 0);

    if (shouldReturnZero) {
      return of(0);
    }
    return this.apiCoreService.documentCMDocListGetCount(Item);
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
