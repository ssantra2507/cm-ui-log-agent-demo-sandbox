import { Injectable } from '@angular/core';
import {
  CoreService as ApiCoreService,
  ReporTrackDocumentListItem,
  ReporTrackDocumentListQuery,
} from 'projects/cm-midas-api';
import { EMPTY, map, Observable, switchMap } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class DocumentService {
  documentLength: number;
  documentList: ReporTrackDocumentListItem[] = [];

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
        return EMPTY;
      })
    );
  }
  public documentGenerateList(Item: ReporTrackDocumentListQuery): Observable<ReporTrackDocumentListItem[]> {
    return this.apiCoreService.getDocumentList(Item).pipe(
      map((response) => {
        this.documentList = response.Items || [];
        return this.documentList;
      })
    );
  }
}
