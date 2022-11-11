import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs/internal/Observable';
import { UserFieldItems } from '../../cm-model/userFieldItems';

@Injectable({
  providedIn: 'root'
})
export class UserFieldItemsService {

  private _url: string = '/assets/mockData/userFieldItemsMock.json'

  constructor(private http: HttpClient) { }

  getUserFieldItems(): Observable<UserFieldItems[]> {
    return this.http.get<UserFieldItems[]>(this._url);
  }
}
