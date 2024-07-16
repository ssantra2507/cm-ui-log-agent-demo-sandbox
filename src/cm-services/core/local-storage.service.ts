import { Injectable } from '@angular/core';
import { StorageService } from './storage.service';

@Injectable({
  providedIn: 'root',
})
/** LocalStorageService - to manage the local storage */
export class LocalStorageService extends StorageService {
  /**storage is set to localStorage */
  private _storage = localStorage;

  constructor() {
    super();
  }
  /** storage return localStorage */
  protected get storage(): Storage {
    return this._storage;
  }
}
