import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs/internal/Observable';
import { UserFieldItems } from '../../cm-model/userFieldItems';

@Injectable({
  providedIn: 'root'
})
export class UserFieldDefinitionService {
  /** fetching from mockdata, will be replaced once after api integration */
  private _url: string = '/assets/mockData/userFieldItemsMock.json'

  constructor(private http: HttpClient) { }

  getUserFieldDefinitionList(): Observable<UserFieldItems[]> {
    return this.http.get<UserFieldItems[]>(this._url);
  }
}
