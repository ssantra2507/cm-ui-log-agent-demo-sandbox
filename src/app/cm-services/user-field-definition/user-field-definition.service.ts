import { Injectable } from '@angular/core';
import { FocusService, ListOfUserFieldItems } from 'projects/cm-midas-api';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class UserFieldDefinitionService {
  constructor(private apiFocusService: FocusService) {}

  /** Finds User fields definition list*/
  public getUserFieldDefinitionList(): Observable<ListOfUserFieldItems> {
    return this.apiFocusService.getUserFieldDefinitionList();
  }
}
