import { Injectable, inject } from '@angular/core';
import { FocusService, ListOfUserFieldItems } from 'projects/cm-midas-api';
import { Observable } from 'rxjs';

/**
 * Product value the User Fields Definition list sends to Cache. `Angular` is what switches
 * `UserFormDefnUserFieldList` to paged + searchable results (AB#1744420); the legacy client sends its own
 * product and keeps the unpaged list.
 */
export const USER_FIELD_LIST_PRODUCT = 'Angular';

@Injectable({
  providedIn: 'root',
})
export class UserFieldDefinitionService {
  private readonly apiFocusService = inject(FocusService);

  /**
   * One page of the User Fields Definition list (the fixed set of extended screens).
   *
   * Cache filters by name **before** paging (`UserFormDefnUserFieldList` CurPage/PageSize/SearchText,
   * AB#1744420), so `TotalCount` / `PageCount` describe the filtered set. The defaults — page 1, page
   * size 0, no search — are the unpaged, unfiltered list the legacy one-argument call returns.
   *
   * @param curPage 1-based page to return; ignored when `pageSize` is 0
   * @param pageSize rows per page; 0 returns every row
   * @param searchText name filter; empty returns every row
   */
  public getUserFieldDefinitionList(
    curPage: number = 1,
    pageSize: number = 0,
    searchText: string = ''
  ): Observable<ListOfUserFieldItems> {
    return this.apiFocusService.getUserFieldDefinitionList(USER_FIELD_LIST_PRODUCT, curPage, pageSize, searchText);
  }
}
