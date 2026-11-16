import { BehaviorSubject, Observable } from 'rxjs';
import { map } from 'rxjs/operators';

/**
 * Storage Service abstract class is used as based class for local and session storage service
 */
export abstract class StorageService {
  /**itemSources stored data in Map in a Key(string), value(Subject) format */
  private itemSources: Map<string, BehaviorSubject<string>> = new Map();
  /**Override in child class to pass the storage type */
  protected abstract get storage(): Storage;
  /** True once the cross-tab `storage` listener has been registered for this instance. */
  private storageListenerAdded = false;

  /** Registers the `storage` listener that pushes cross-tab changes into `itemSources`. Deferred to the
   *  first `getItem()` - the only consumer of `itemSources` - rather than added in the constructor: the
   *  listener is never removed, and `OpenComponent` (plus several other components) default-construct a
   *  new instance per component, so an eager listener pinned one service per opened form (AB#1799473). */
  private ensureStorageListener(): void {
    if (this.storageListenerAdded) {
      return;
    }
    this.storageListenerAdded = true;
    addEventListener('storage', (event: StorageEvent) => {
      if (event.key) {
        if (this.itemSources.has(event.key)) {
          this.itemSources.get(event.key).next(event.newValue);
        }
      }
    });
  }
  /**
   * isvalidJSON check if the JSON String is valid
   * @param val - JSON String
   * @returns - true if valid JSON string
   */
  private isValidJSON(val: string): boolean {
    try {
      return JSON.parse(val) !== null && !!val;
    } catch {
      return false;
    }
  }
  /**
   * getItem - to get the value from the Map itemSources
   * @param key - to retrive the value from Map based on key
   * @returns Observable of T
   */
  public getItem<T>(key: string, defaultValue?: T): Observable<T> {
    this.ensureStorageListener();
    if (!this.itemSources.has(key)) {
      //to add the value from storage in case of refresh or reopen
      this.itemSources.set(key, new BehaviorSubject<string>(this.storage.getItem(key)));
    }

    return this.itemSources.get(key).pipe(
      map((item) => {
        if (!item && typeof defaultValue !== 'undefined') {
          return defaultValue;
        }
        return (this.isValidJSON(item) ? JSON.parse(item) : item) as T;
      })
    );
  }

  /**
   * getItemAsValue - returns item as a single value
   * @param key - to retrive the value from storage
   * @returns - value as T
   */
  public getItemAsValue<T>(key: string, defaultValue?: T): T {
    const item = this.storage.getItem(key);
    if (!item && typeof defaultValue !== 'undefined') {
      return defaultValue;
    }

    return (this.isValidJSON(item) ? JSON.parse(item) : item) as T;
  }

  /**
   * getItemAsValue - returns item as a single string
   * @param key - to retrive the value from storage
   * @returns - value
   */
  public getItemAsString(key: string, defaultValue?: string): string {
    const item = this.storage.getItem(key);
    if (!item && typeof defaultValue !== 'undefined') {
      return defaultValue;
    }

    return item;
  }

  /**
   * setItem - set the key value in the Map itemSources
   * @param key - Key
   * @param value - as T which saved as Jsonstring
   */
  public setItem<T>(key: string, value: T): void {
    try {
      this.storage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
      if (this.itemSources.has(key)) {
        this.itemSources.get(key).next(this.storage.getItem(key));
      }
    } catch (error) {
      this.itemSources?.get(key)?.error(error);
    }
  }

  /**
   * removeItem - remove the item from itemSources
   * @param key - key of the item to be removed
   */
  public removeItem(key: string): void {
    this.storage.removeItem(key);

    if (this.itemSources.has(key)) {
      this.itemSources.get(key).next(this.storage.getItem(key));
      this.itemSources.delete(key);
    }
  }

  /**
   * Clear - remove all the items present in the itemSources
   */
  public clear(): void {
    this.storage.clear();
    this.itemSources.forEach((itemSource: BehaviorSubject<string>) => {
      itemSource.next(null);
      itemSource.complete();
    });

    this.itemSources.clear();
  }
}
