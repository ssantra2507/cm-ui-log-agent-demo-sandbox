import { Injectable } from '@angular/core';
import { CoreService as ApiCoreService, ReporTrackDocumentListQuery } from 'projects/cm-midas-api';
import { map, Observable, switchMap } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class DocumentService {
  documentLength: number;

  constructor(private apiCoreService: ApiCoreService) {}

  public DocumentCMCheck(Item: ReporTrackDocumentListQuery): Observable<number> {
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
      })
    );
  }
}
