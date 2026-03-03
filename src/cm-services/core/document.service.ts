import { ChangeDetectorRef, Injectable } from '@angular/core';
import { UntypedFormArray } from '@angular/forms';
import {
  CoreService as ApiCoreService,
  ReporTrackDocumentListQuery,
  ReporTrackDocumentList,
  DocumentListService,
  DocumentCMDocListUIUXDto,
} from 'projects/cm-midas-api';
import { map, Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class DocumentService {
  constructor(private apiCoreService: ApiCoreService, private documentListService: DocumentListService) {}

public uiAllCMDocsLUSet(WordDocsOnly): Observable<boolean> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.documentListService.allCMDocsLUSet(WordDocsOnly);
  }
public uIReporTrackLetterModuleLUBuild(): Observable<boolean> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.documentListService.reporTrackLetterModuleLUBuild();
  }
public uIDocumentGroupLUSet(): Observable<boolean> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.documentListService.documentGroupLUSet();
  }

  public documentCount(Item: ReporTrackDocumentListQuery): Observable<number> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.apiCoreService.documentCMDocListGetCount(Item);
  }
  public documentgroupCount(Item: ReporTrackDocumentListQuery): Observable<number> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.documentListService.documentListFromGroupCount(Item);
  }
  public documentGenerateList(Item: ReporTrackDocumentListQuery): Observable<ReporTrackDocumentList> {
    return this.apiCoreService.getDocumentList(Item).pipe(
      map((response) => {
        return response;
      })
    );
  }

  public documentGenerateGroupList(Item: ReporTrackDocumentListQuery): Observable<ReporTrackDocumentList> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.documentListService.documentSeekerListFromGroup(Item);
  }

  public documentCMDocListUIUX(item: DocumentCMDocListUIUXDto): Observable<boolean> {
    return this.documentListService.documentCMDocListUIUX(item);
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
