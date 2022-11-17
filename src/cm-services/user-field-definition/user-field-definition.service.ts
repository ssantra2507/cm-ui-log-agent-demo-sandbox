import { Injectable } from '@angular/core';
import { FocusService } from 'projects/cm-midas-api';

@Injectable({
  providedIn: 'root'
})
export class UserFieldDefinitionService {

  constructor(private apiFocusService: FocusService) { }

  /** Finds User fields definition list*/
  public getUserFieldDefinitionList() {
    return this.apiFocusService.getUserFieldDefinitionList();
  }
}
