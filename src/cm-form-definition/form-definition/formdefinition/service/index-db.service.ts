import { Injectable } from '@angular/core';
import { Observable, Observer } from 'rxjs';
import { FormDefinitionConstants } from 'src/cm-form-definition/form-definition.constant';

/** injectable declaration for loader service */
@Injectable({
  providedIn: 'root',
})
export class IndexDbService {
  private _dataBase;

  /** Empty constructor for loader service. */
  constructor() {
    this._dataBase = window?.indexedDB;
  }

  /**
   * Opens `name`, optionally at a specific version so `upgrade` can create the store.
   *
   * Every failure mode is surfaced: a plain `open()` that errors, and — for a version change — an
   * `onblocked` caused by another still-open connection to the same database. Both used to be
   * silent, which is how a failed cache write became an empty Fields grid with no signal.
   */
  private openDb(name: string, version?: number, upgrade?: (db: IDBDatabase) => void): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request: IDBOpenDBRequest = this._dataBase?.open(name, version);
      if (!request) {
        reject(new Error('IndexedDB is unavailable'));
        return;
      }
      request.onupgradeneeded = (event) => upgrade?.((event.target as IDBOpenDBRequest).result);
      request.onsuccess = (event) => resolve((event.target as IDBOpenDBRequest).result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error(`IndexedDB open blocked: ${name}`));
    });
  }

  /**
   * Replaces the store's single record, resolving only once the transaction has **committed**.
   *
   * `clear()` and `add()` are issued back to back on one `readwrite` transaction — IndexedDB keeps
   * requests on a transaction ordered, so the add always follows the clear — and the connection is
   * closed by the caller *after* `oncomplete`, never while the transaction is still pending.
   */
  private putRecord(db: IDBDatabase, storeName: string, data): Promise<void> {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readwrite');
      const objectStore = transaction.objectStore(storeName);
      objectStore.clear();
      objectStore.add(data);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  }

  /** Resolves how many records the store holds, so a seed can tell "empty" from "already populated". */
  private countRecords(db: IDBDatabase, storeName: string): Promise<number> {
    return new Promise((resolve, reject) => {
      const request = db.transaction(storeName, 'readonly').objectStore(storeName).count();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Opens the database with its object store guaranteed to exist, creating the store when it is not.
   *
   * A store can only be created during a version change, hence the close-and-reopen at
   * `db.version + 1`: a version change is blocked by any open connection, including this one.
   */
  private async openWithStore(storeName: string): Promise<IDBDatabase> {
    const database = await this.openDb(storeName);
    if (database.objectStoreNames.contains(storeName)) {
      return database;
    }
    const nextVersion = database.version + 1;
    database.close();
    return this.openDb(storeName, nextVersion, (upgraded) =>
      upgraded.createObjectStore(storeName, {
        keyPath: FormDefinitionConstants.keyPath,
        autoIncrement: true,
      }),
    );
  }

  /**
   * Writes `data` as the store's only record, creating the object store first when it is missing.
   *
   * This is the one write path, and it is **never a no-op**. The previous pair of methods each had
   * a silent do-nothing branch: `addDataIntoStore` only wrote from inside `onupgradeneeded`, so an
   * already-existing database was never updated, and `updateStore` skipped everything when the
   * store was absent — so neither could repair what the other missed.
   */
  private async upsert(storeName: string, data): Promise<void> {
    const database = await this.openWithStore(storeName);
    try {
      await this.putRecord(database, storeName, data);
    } finally {
      database.close();
    }
  }

  /**
   * Seeds the store's single record **only when it holds none** — the non-destructive counterpart of
   * `updateStore`/`addDataIntoStore`.
   *
   * A new-definition pill re-runs its `{ Criteria: [] }` seed on every mount, restores included, and
   * `putRecord` clears before it adds. Routing the seed through `upsert` therefore made a restore
   * destroy the record it was about to read: switching away from an unsaved definition and back left
   * `{ Criteria: [] }` and an empty Fields grid, with the pill's whole cached state gone.
   *
   * @returns true when the seed was written, false when an existing record was left untouched.
   */
  public async seedIfAbsent(storeName: string, data): Promise<boolean> {
    const database = await this.openWithStore(storeName);
    try {
      if ((await this.countRecords(database, storeName)) > 0) {
        return false;
      }
      await this.putRecord(database, storeName, data);
      return true;
    } finally {
      database.close();
    }
  }

  /**
   * Resolves when the write has committed — callers must await it before reading the store back.
   * The Fields tab reads this data, and the read used to be ordered against the write only by both
   * `open()` calls being issued in the same synchronous frame.
   */
  public updateStore(storeName, data): Promise<void> {
    return this.upsert(storeName, data);
  }

  /** @see updateStore — same guaranteed upsert; the two differ only in the record they are given. */
  public addDataIntoStore(storeName, data): Promise<void> {
    return this.upsert(storeName, data);
  }

  public isStoreExist(storeName): Observable<Boolean> {
    return new Observable((observer: Observer<Boolean>) => {
      this._dataBase?.databases().then((db) => {
        const isExist = db.length ? db?.filter((item) => item.name === storeName)?.length : false;
        observer.next(isExist > 0);
      });
    });
  }

  /**
   * Drops the pill's database, resolving once the delete has actually landed.
   *
   * Awaitable because `footerItemIndex` — and so the store name — is reused within a session: a
   * close→reopen that beat the old fire-and-forget delete left the previous definition's record in
   * place. Deleting by name needs no `databases()` enumeration; on a name that does not exist the
   * request simply succeeds. `onblocked` (another connection still open) resolves rather than
   * rejects: the close path must not hang on it, and the caller has nothing useful to do about it.
   */
  public deleteDatabase(dbName): Promise<void> {
    return new Promise((resolve) => {
      const request = this._dataBase?.deleteDatabase(dbName);
      if (!request) {
        resolve();
        return;
      }
      request.onsuccess = () => resolve();
      request.onerror = () => resolve();
      request.onblocked = () => resolve();
    });
  }

  public deleteAllDataBase() {
    this._dataBase?.databases().then((dbs) => {
      dbs.forEach((db) => {
        window?.indexedDB?.deleteDatabase(db.name);
      });
    });
  }
}
