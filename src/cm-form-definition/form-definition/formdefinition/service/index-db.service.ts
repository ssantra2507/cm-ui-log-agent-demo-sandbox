import { Injectable } from '@angular/core';
import { Observable, Observer } from 'rxjs';
import { FormDefinitionConstants } from 'src/cm-form-definition/form-definition.constant';

/** injectable declaration for loader service */
@Injectable({
  providedIn: 'root',
})
export class IndexDbService {
  private _dataBase;
  private _request;

  /** Empty constructor for loader service. */
  constructor() {
    this._dataBase = window.indexedDB;
    // this._request = this._dataBase.open(FormDefinitionConstants.DBName);
  }

  public updateStore(storeName, data) {
    this._request = this._dataBase.open(storeName);
    this._request.onsuccess = (event) => {
      let database = event.target.result;
      let transaction = database.transaction(storeName, 'readwrite');
      const objectStore = transaction.objectStore(storeName);
      const objectStoreRequest = objectStore.clear();
      objectStoreRequest.onsuccess = () => {
        for (let index = 0; index < data?.Criteria.length; index++) {
          let indexedObj = { ...data.Criteria[index], ...{ indexKey: index } };
          objectStore.put(indexedObj);
        }
      };
    };
  }

  public addDataIntoStore(functionCode, data) {
    this._request = this._dataBase.open(functionCode);
    this._request.onupgradeneeded = (event) => {
      let database = event.target.result;
      if (!database.objectStoreNames.contains(functionCode)) {
        const formDataStore = database.createObjectStore(functionCode, {
          keyPath: FormDefinitionConstants.keyPath,
          autoIncrement: true,
        });
        for (let index = 0; index < data?.Criteria.length; index++) {
          let indexedObj = { ...data.Criteria[index], ...{ indexKey: index } };
          formDataStore.put(indexedObj);
        }
      }
    };
    this._request.onsuccess = (evt) => {
      evt.target.result.close();
    };
  }

  public getAllItemsFromStore<T>(storeName): Observable<T[]> {
    return new Observable((observer: Observer<T[]>) => {
      this._request = this._dataBase.open(storeName);
      this._request.onsuccess = (event) => {
        let database = event.target.result;
        if (database.objectStoreNames.contains(storeName)) {
          let transaction = database.transaction(storeName, 'readwrite');
          const objectStore = transaction.objectStore(storeName);
          const request = objectStore.getAll();
          request.onsuccess = () => {
            observer.next(request?.result ? request?.result : []);
          };
        } else {
          observer.next([]);
        }
      };
    });
  }

  public isStoreExist(storeName): Boolean {
    return this._dataBase.databases().then((db) => {
      const isExist = db.length ? db.filter((item) => item.name === storeName)?.length : false;
      return isExist as Boolean;
    }) as Boolean;
  }

  deleteDatabase(dbName) {
    window.indexedDB.databases().then((dbs) => {
      dbs.forEach((db) => {
        if (db.name === dbName) {
          window.indexedDB.deleteDatabase(db.name);
        }
      });
    });
  }

  public deleteAllDataBase() {
    window.indexedDB.databases().then((dbs) => {
      dbs.forEach((db) => {
        window.indexedDB.deleteDatabase(db.name);
      });
    });
  }
}
