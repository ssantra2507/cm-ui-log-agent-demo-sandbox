import { Injectable } from '@angular/core';
import { CoreService as ApiCoreService, MidasFunctions, ReporTrackDocumentListQuery } from 'projects/cm-midas-api';
import { map, Observable, of, switchMap } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class DocumentService {
  documentHasList: any;
  documentLength: number;
  docList: any;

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
