import { Injectable } from '@angular/core';
import { StorageService } from './storage.service';

@Injectable({
  providedIn: 'root',
})
/** SessionStorageService - to manage the session storage */
export class SessionStorageService extends StorageService {
  /**storage is set to sessionStorage */
  private _storage = sessionStorage;

  constructor() {
    super();
  }
  /** storage return sessionStorage */
  protected get storage(): Storage {
    return this._storage;
  }
}
