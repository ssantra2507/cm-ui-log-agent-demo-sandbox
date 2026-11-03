import { TestBed } from '@angular/core/testing';

import { FormDefinitionConstants } from 'src/cm-form-definition/form-definition.constant';
import { IndexDbService } from './index-db.service';

/**
 * The happy paths run against the browser's real IndexedDB — the whole point of this service is the
 * ordering guarantee between a committed write and the read that follows it, and a hand-rolled fake
 * would only assert the shape of the calls, not that the record is actually there afterwards. The
 * failure branches (open error, version-change blocked, transaction abort) cannot be provoked
 * reliably on a real database, so those tests — and only those — stub `indexedDB`.
 */
describe('IndexDbService', () => {
  let service: IndexDbService;
  /** Unique per test so a leaked database can never leak into the next spec. */
  let storeName: string;
  let storeCounter = 0;

  /** Reads every record back through raw IndexedDB, so the assertion never trusts the service. */
  function readAll(name: string): Promise<unknown[]> {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open(name);
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const database = open.result;
        if (!database.objectStoreNames.contains(name)) {
          database.close();
          resolve([]);
          return;
        }
        const getAll = database.transaction(name, 'readonly').objectStore(name).getAll();
        getAll.onerror = () => {
          database.close();
          reject(getAll.error);
        };
        getAll.onsuccess = () => {
          database.close();
          resolve(getAll.result);
        };
      };
    });
  }

  function databaseNames(): Promise<string[]> {
    return indexedDB.databases().then((dbs) => dbs.map((db) => db.name));
  }

  /**
   * A fake `readwrite` transaction that fires `event` the moment the service attaches its handler.
   *
   * It has to be attachment-driven rather than fired from the test: the service only opens the
   * transaction *after* `openDb` has resolved, so a handler invoked on a fixed microtask would run
   * before `putRecord` had assigned anything.
   */
  function fakeTransaction(
    event: 'oncomplete' | 'onerror' | 'onabort',
    options: { error?: Error; onClear?: () => void; onAdd?: (data: unknown) => void } = {},
  ): Record<string, unknown> {
    const transaction: Record<string, unknown> = {
      error: options.error,
      objectStore: () => ({
        clear: () => options.onClear?.(),
        add: (data: unknown) => options.onAdd?.(data),
      }),
    };
    Object.defineProperty(transaction, event, {
      set: (handler: () => void) => void Promise.resolve().then(handler),
    });
    return transaction;
  }

  /**
   * Stubs `indexedDB.open` so each call resolves with `resultFor(version)` as soon as the service
   * has attached its handlers — and, for a version change, runs `onupgradeneeded` first.
   */
  function stubOpen(resultFor: (version?: number) => unknown, upgradeResult?: unknown): jasmine.Spy {
    return spyOn(indexedDB, 'open').and.callFake(((name: string, version?: number) => {
      const request: Record<string, unknown> = { result: resultFor(version) };
      Object.defineProperty(request, 'onsuccess', {
        set: (handler: (event: unknown) => void) =>
          void Promise.resolve().then(() => {
            if (version && upgradeResult) {
              (request.onupgradeneeded as (event: unknown) => void)({ target: { result: upgradeResult } });
            }
            handler({ target: request });
          }),
      });
      return request as unknown as IDBOpenDBRequest;
    }) as typeof indexedDB.open);
  }

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(IndexDbService);
    storeName = `IndexDbServiceSpec|${Date.now()}|${storeCounter++}`;
  });

  afterEach(async () => {
    await service.deleteDatabase(storeName);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('addDataIntoStore / updateStore (upsert)', () => {
    it('creates the object store and commits the record before resolving', async () => {
      await service.addDataIntoStore(storeName, { Criteria: [{ FieldID: 1 }] });

      // No extra wait: the read happens on the microtask right after the promise settles, which is
      // exactly the ordering the Fields tab relies on.
      const records = await readAll(storeName);
      expect(records.length).toBe(1);
      expect((records[0] as { Criteria: unknown[] }).Criteria).toEqual([{ FieldID: 1 }]);
    });

    it('uses the configured keyPath with autoIncrement so the record carries a generated key', async () => {
      await service.addDataIntoStore(storeName, { Criteria: [] });

      const [record] = (await readAll(storeName)) as Record<string, unknown>[];
      expect(record[FormDefinitionConstants.keyPath]).toBeDefined();
    });

    /**
     * The regression this service was rewritten for: `addDataIntoStore` only wrote from inside
     * `onupgradeneeded`, so every write after the first one silently did nothing and the Fields tab
     * hydrated from a stale record.
     */
    it('writes again into an already-existing database instead of silently no-oping', async () => {
      await service.addDataIntoStore(storeName, { Criteria: [{ FieldID: 1 }] });
      await service.addDataIntoStore(storeName, { Criteria: [{ FieldID: 2 }] });

      const records = (await readAll(storeName)) as { Criteria: { FieldID: number }[] }[];
      expect(records.length).toBe(1);
      expect(records[0].Criteria).toEqual([{ FieldID: 2 }]);
    });

    /** The mirror regression: `updateStore` skipped everything when the store did not exist yet. */
    it('creates the store when updateStore is the first write to reach it', async () => {
      await service.updateStore(storeName, { Criteria: [{ FieldID: 7 }] });

      const records = (await readAll(storeName)) as { Criteria: { FieldID: number }[] }[];
      expect(records.length).toBe(1);
      expect(records[0].Criteria).toEqual([{ FieldID: 7 }]);
    });

    it('replaces rather than appends, so the store never holds two definitions', async () => {
      await service.updateStore(storeName, { Criteria: [{ FieldID: 1 }] });
      await service.updateStore(storeName, { Criteria: [{ FieldID: 2 }] });
      await service.updateStore(storeName, { Criteria: [{ FieldID: 3 }] });

      const records = (await readAll(storeName)) as { Criteria: { FieldID: number }[] }[];
      expect(records.length).toBe(1);
      expect(records[0].Criteria).toEqual([{ FieldID: 3 }]);
    });

    it('closes its connection, so a following version change is not blocked by it', async () => {
      // A leaked connection would make the second call's close-and-reopen hang on `onblocked`
      // instead of resolving; the fact that this awaits to completion is the assertion.
      await service.addDataIntoStore(storeName, { Criteria: [] });
      await service.updateStore(storeName, { Criteria: [{ FieldID: 1 }] });

      expect((await readAll(storeName)).length).toBe(1);
    });

    it('keeps each pill store independent', async () => {
      const otherStore = `${storeName}|other`;
      try {
        await service.addDataIntoStore(storeName, { Criteria: [{ FieldID: 1 }] });
        await service.addDataIntoStore(otherStore, { Criteria: [{ FieldID: 2 }] });

        const first = (await readAll(storeName)) as { Criteria: { FieldID: number }[] }[];
        const second = (await readAll(otherStore)) as { Criteria: { FieldID: number }[] }[];
        expect(first[0].Criteria).toEqual([{ FieldID: 1 }]);
        expect(second[0].Criteria).toEqual([{ FieldID: 2 }]);
      } finally {
        await service.deleteDatabase(otherStore);
      }
    });

    it('rejects instead of failing silently when IndexedDB is unavailable', async () => {
      service['_dataBase'] = undefined;

      await expectAsync(service.addDataIntoStore(storeName, { Criteria: [] })).toBeRejectedWithError(
        'IndexedDB is unavailable',
      );
    });

    it('rejects when the open request itself errors', async () => {
      const request: Record<string, unknown> = { error: new Error('open failed') };
      spyOn(indexedDB, 'open').and.callFake(() => {
        // The service assigns its handlers synchronously; fire the error on the next microtask.
        Promise.resolve().then(() => (request.onerror as () => void)());
        return request as unknown as IDBOpenDBRequest;
      });

      await expectAsync(service.updateStore(storeName, { Criteria: [] })).toBeRejectedWithError('open failed');
    });

    /**
     * A version change is blocked by any other connection to the same database. Before the rewrite
     * this was an unhandled event and the write just never happened.
     */
    it('rejects when a version change is blocked by another open connection', async () => {
      const database = {
        version: 1,
        objectStoreNames: { contains: () => false },
        close: jasmine.createSpy('close'),
      };
      let call = 0;
      spyOn(indexedDB, 'open').and.callFake(() => {
        const request: Record<string, unknown> = { result: database };
        call += 1;
        const fire = call === 1 ? 'onsuccess' : 'onblocked';
        Promise.resolve().then(() => (request[fire] as (event?: unknown) => void)({ target: request }));
        return request as unknown as IDBOpenDBRequest;
      });

      await expectAsync(service.addDataIntoStore(storeName, { Criteria: [] })).toBeRejectedWithError(
        `IndexedDB open blocked: ${storeName}`,
      );
      expect(database.close).toHaveBeenCalled();
    });

    it('reopens at the next version to create a missing object store', async () => {
      const created: unknown[] = [];
      const transaction = fakeTransaction('oncomplete', { onAdd: (data) => created.push(data) });
      const upgraded = { createObjectStore: jasmine.createSpy('createObjectStore') };
      const database = {
        version: 4,
        objectStoreNames: { contains: () => false },
        close: jasmine.createSpy('close'),
        transaction: () => transaction,
      };
      const open = stubOpen(
        (version) => (version ? { ...database, objectStoreNames: { contains: () => true } } : database),
        upgraded,
      );

      await service.addDataIntoStore(storeName, { Criteria: [] });

      expect(open.calls.argsFor(0)).toEqual([storeName, undefined]);
      // `db.version + 1`: an object store can only be created during a version change.
      expect(open.calls.argsFor(1)).toEqual([storeName, 5]);
      expect(upgraded.createObjectStore).toHaveBeenCalledWith(storeName, {
        keyPath: FormDefinitionConstants.keyPath,
        autoIncrement: true,
      });
      expect(created).toEqual([{ Criteria: [] }]);
      // Closed before the reopen, because a version change is blocked by any open connection —
      // including this service's own.
      expect(database.close).toHaveBeenCalled();
    });

    it('clears before it adds, so the replace can never be reordered', async () => {
      const calls: string[] = [];
      const transaction = fakeTransaction('oncomplete', {
        onClear: () => calls.push('clear'),
        onAdd: () => calls.push('add'),
      });
      const database = {
        version: 1,
        objectStoreNames: { contains: () => true },
        close: jasmine.createSpy('close'),
        transaction: jasmine.createSpy('transaction').and.returnValue(transaction),
      };
      stubOpen(() => database);

      await service.updateStore(storeName, { Criteria: [] });

      expect(calls).toEqual(['clear', 'add']);
      expect(database.transaction).toHaveBeenCalledWith(storeName, 'readwrite');
      expect(database.close).toHaveBeenCalled();
    });

    it('rejects and still closes the connection when the transaction errors', async () => {
      const { promise, database } = writeFailure('onerror', new Error('txn failed'));

      await expectAsync(promise).toBeRejectedWithError('txn failed');
      expect(database.close).toHaveBeenCalled();
    });

    it('rejects and still closes the connection when the transaction aborts', async () => {
      const { promise, database } = writeFailure('onabort', new Error('txn aborted'));

      await expectAsync(promise).toBeRejectedWithError('txn aborted');
      expect(database.close).toHaveBeenCalled();
    });

    /** Drives one write whose transaction fails via `event`, and hands back the closable database. */
    function writeFailure(event: 'onerror' | 'onabort', error: Error) {
      const transaction = fakeTransaction(event, { error });
      const database = {
        version: 1,
        objectStoreNames: { contains: () => true },
        close: jasmine.createSpy('close'),
        transaction: () => transaction,
      };
      stubOpen(() => database);
      return { promise: service.updateStore(storeName, { Criteria: [] }), database };
    }
  });

  describe('seedIfAbsent', () => {
    it('creates the store and commits the seed when the database does not exist yet', async () => {
      const written = await service.seedIfAbsent(storeName, { Criteria: [] });

      expect(written).toBeTrue();
      const records = (await readAll(storeName)) as { Criteria: unknown[] }[];
      expect(records.length).toBe(1);
      expect(records[0].Criteria).toEqual([]);
    });

    /**
     * The regression this method exists for: the new-definition pill re-runs its `{ Criteria: [] }`
     * seed on every mount, restores included, and the upsert path clears before it adds — so a pill
     * switch away and back wiped the record `ngOnDestroy` had just cached, before the Fields tab read
     * it.
     */
    it('leaves an existing record untouched, so a pill restore cannot destroy its cached state', async () => {
      await service.updateStore(storeName, { Criteria: [{ FieldID: 1 }], Name: 'Unsaved study' });

      const written = await service.seedIfAbsent(storeName, { Criteria: [] });

      expect(written).toBeFalse();
      const records = (await readAll(storeName)) as { Criteria: { FieldID: number }[]; Name: string }[];
      expect(records.length).toBe(1);
      expect(records[0].Criteria).toEqual([{ FieldID: 1 }]);
      expect(records[0].Name).toBe('Unsaved study');
    });

    it('seeds when the store exists but holds no record', async () => {
      await service.updateStore(storeName, { Criteria: [{ FieldID: 1 }] });
      await clearStore(storeName);

      const written = await service.seedIfAbsent(storeName, { Criteria: [] });

      expect(written).toBeTrue();
      expect((await readAll(storeName)).length).toBe(1);
    });

    it('closes its connection, so a following write is not blocked by it', async () => {
      // A leaked connection would make the next call's version change hang on `onblocked` instead of
      // resolving; that this awaits to completion is the assertion.
      await service.seedIfAbsent(storeName, { Criteria: [] });
      await service.updateStore(storeName, { Criteria: [{ FieldID: 1 }] });

      const records = (await readAll(storeName)) as { Criteria: { FieldID: number }[] }[];
      expect(records[0].Criteria).toEqual([{ FieldID: 1 }]);
    });

    it('rejects instead of failing silently when IndexedDB is unavailable', async () => {
      service['_dataBase'] = undefined;

      await expectAsync(service.seedIfAbsent(storeName, { Criteria: [] })).toBeRejectedWithError(
        'IndexedDB is unavailable',
      );
    });

    it('counts on a readonly transaction and never writes when the store is populated', async () => {
      const add = jasmine.createSpy('add');
      const database = {
        version: 1,
        objectStoreNames: { contains: () => true },
        close: jasmine.createSpy('close'),
        transaction: jasmine.createSpy('transaction').and.callFake(() => ({
          objectStore: () => ({ count: () => countRequest(1), add, clear: () => undefined }),
        })),
      };
      stubOpen(() => database);

      expect(await service.seedIfAbsent(storeName, { Criteria: [] })).toBeFalse();
      expect(database.transaction).toHaveBeenCalledWith(storeName, 'readonly');
      expect(database.transaction).not.toHaveBeenCalledWith(storeName, 'readwrite');
      expect(add).not.toHaveBeenCalled();
      expect(database.close).toHaveBeenCalled();
    });

    it('rejects and still closes the connection when the count errors', async () => {
      const database = {
        version: 1,
        objectStoreNames: { contains: () => true },
        close: jasmine.createSpy('close'),
        transaction: () => ({
          objectStore: () => ({ count: () => countRequest(undefined, new Error('count failed')) }),
        }),
      };
      stubOpen(() => database);

      await expectAsync(service.seedIfAbsent(storeName, { Criteria: [] })).toBeRejectedWithError('count failed');
      expect(database.close).toHaveBeenCalled();
    });

    /** A fake `count()` request that fires as soon as the service attaches its handler. */
    function countRequest(result?: number, error?: Error): Record<string, unknown> {
      const request: Record<string, unknown> = { result, error };
      Object.defineProperty(request, error ? 'onerror' : 'onsuccess', {
        set: (handler: () => void) => void Promise.resolve().then(handler),
      });
      return request;
    }

    /** Empties the store through raw IndexedDB, leaving the store itself in place. */
    function clearStore(name: string): Promise<void> {
      return new Promise((resolve, reject) => {
        const open = indexedDB.open(name);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const database = open.result;
          const transaction = database.transaction(name, 'readwrite');
          transaction.objectStore(name).clear();
          transaction.oncomplete = () => {
            database.close();
            resolve();
          };
          transaction.onerror = () => {
            database.close();
            reject(transaction.error);
          };
        };
      });
    }
  });

  describe('isStoreExist', () => {
    it('emits true once the database has been written', async () => {
      await service.addDataIntoStore(storeName, { Criteria: [] });

      const exists = await new Promise((resolve) => service.isStoreExist(storeName).subscribe(resolve));
      expect(exists).toBeTrue();
    });

    it('emits false for a database that was never created', async () => {
      const exists = await new Promise((resolve) => service.isStoreExist(`${storeName}|missing`).subscribe(resolve));
      expect(exists).toBeFalse();
    });
  });

  describe('deleteDatabase', () => {
    /**
     * Awaitable because the store name is derived from `footerItemIndex`, which is reused inside a
     * session: a close→reopen that beat the old fire-and-forget delete kept the previous
     * definition's record.
     */
    it('resolves only once the database is actually gone', async () => {
      await service.addDataIntoStore(storeName, { Criteria: [{ FieldID: 1 }] });
      expect(await databaseNames()).toContain(storeName);

      await service.deleteDatabase(storeName);

      expect(await databaseNames()).not.toContain(storeName);
    });

    it('deletes by name without enumerating every database', async () => {
      const databases = spyOn(indexedDB, 'databases').and.callThrough();

      await service.deleteDatabase(`${storeName}|missing`);

      expect(databases).not.toHaveBeenCalled();
    });

    it('resolves for a name that never existed', async () => {
      await expectAsync(service.deleteDatabase(`${storeName}|missing`)).toBeResolved();
    });

    it('resolves when IndexedDB is unavailable', async () => {
      service['_dataBase'] = undefined;

      await expectAsync(service.deleteDatabase(storeName)).toBeResolved();
    });

    // The close path must not hang, and the caller has nothing useful to do about either failure —
    // so both resolve rather than reject.
    it('resolves rather than rejects when the delete errors', async () => {
      const request: Record<string, unknown> = {};
      spyOn(indexedDB, 'deleteDatabase').and.callFake(() => {
        Promise.resolve().then(() => (request.onerror as () => void)());
        return request as unknown as IDBOpenDBRequest;
      });

      await expectAsync(service.deleteDatabase(storeName)).toBeResolved();
    });

    it('resolves rather than rejects when the delete is blocked', async () => {
      const request: Record<string, unknown> = {};
      spyOn(indexedDB, 'deleteDatabase').and.callFake(() => {
        Promise.resolve().then(() => (request.onblocked as () => void)());
        return request as unknown as IDBOpenDBRequest;
      });

      await expectAsync(service.deleteDatabase(storeName)).toBeResolved();
    });
  });

  describe('deleteAllDataBase', () => {
    it('deletes every database it finds', async () => {
      const deleteDatabase = spyOn(indexedDB, 'deleteDatabase').and.callThrough();
      spyOn(indexedDB, 'databases').and.returnValue(Promise.resolve([{ name: 'A' }, { name: 'B' }] as IDBDatabaseInfo[]));

      service.deleteAllDataBase();
      // `deleteAllDataBase` is fire-and-forget, so wait for the `databases()` continuation to run.
      await new Promise((resolve) => setTimeout(resolve));

      expect(deleteDatabase).toHaveBeenCalledWith('A');
      expect(deleteDatabase).toHaveBeenCalledWith('B');
    });
  });
});
