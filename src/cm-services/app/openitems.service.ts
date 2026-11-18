import { EventEmitter, Injectable, OnDestroy, Output } from '@angular/core';
import { Utilities } from 'src/cm-core/classes/utilities';
import { UserFieldsComponent } from 'src/cm-core/tabcomponents/user-fields/user-fields.component';
import { CoreService } from 'projects/cm-midas-api';
import { CMComponent, OpenItems, PillEntity } from 'src/cm-model/public-api';
import { Subject } from 'rxjs';
import { Router } from '@angular/router';
import { LockingService } from '../core/locking.service';
import { EnvironmentService } from '../core/environment.service';
import { SessionStorageService } from '../core/session-storage.service';
import { AccessLogRowsService } from '../core/accesslog-rows.service';

/** Quality Management Lock Release */
export interface LockRelease {
  lockIdArray: Array<number>;
  route: string;
}

/** Pill Close Object */
export interface closePillEventData {
  id: number;
  closeDirtyForm: boolean;
}

/** injectable declaration for the open items service */
@Injectable({
  providedIn: 'root',
})
/** The OpenitemsService manages the footer for the entire application which provides "pills" for each open window.
 *  This service does not connect to the back end Cache database but exists in memory to manage the pill list.
 */
export class OpenitemsService implements OnDestroy {
  /** Broadcast pill event/action  */
  @Output() notifyPillEvent = new EventEmitter();
  /** Broadcast pill close event/action */
  @Output() pillCloseEvent = new EventEmitter();
  /** cmItemList is the actual list of open items, an array of CM Components (Care Management Components) */
  public cmItemList: OpenItems = { OpenItems: [] };
  /** lastIndex is a numeric value tracking the last entry in the cmItemList array for ease in counting and inserting new pills. */
  private lastIndex: number;
  /** Access Array. Push an entry to this array whenever a page is accessed */
  public accessArray = [];
  /** midasUserCode is the Care Management login for the user, used to save data at a user-specific level in session. */
  midasUserCode: string;
  /** traversal is set when the application is traversing from certain features that support it. Represents the open item index. */
  private traversal = -1;
  /** pendingCancelPillIndex: when the footer closes an inactive, dirty pill, it stores that pill's own
   * `footerItemIndex` here before navigating to remount it, so only the one component actually being
   * remounted (the one whose `ngAfterViewInit` matches this index) treats itself as cancelled and shows
   * the Unsaved Changes dialog. An unrelated component's `ngAfterViewInit` running in between must leave
   * this untouched (not clear it) — that's what AB#689801 hit with the old global `loadAction` flag, where
   * whichever component happened to run `ngAfterViewInit` next consumed it, regardless of which pill the
   * close was actually for. Cleared only by the matching consumer (see `ModuleComponent.ngAfterViewInit`). */
  public pendingCancelPillIndex: number | null = null;
  /** stores state of objects with circular references */
  private objectState = {};
  /** Emits function code when navigating to an already-open pill to signal tab switch */
  public pillTabSwitch = new Subject<string>();
  /** Footer Pill Status */
  public pillStatus = new Subject<LockRelease>();
  /** lock ID subscription */
  public lockIdEvent = new Subject<Array<number>>();
  /** user selected value at definition pop up */
  public userSelectedValue: string;
  /** user selected value at focus definition pop up */
  public userSelectedFocusDefTypeValue: string;
  /** user selected SFN at definition pop up */
  public standardFileNumber: string;

  public newPageStatus: boolean = false;

  /** Openitems Service constructor.
   * @param lockingService is the locking service
   * @param coreService is the core service
   * @param sessionStorage is the instance of SessionStorageService
   */
  constructor(
    private lockingService: LockingService,
    private coreService: CoreService,
    private environmentService: EnvironmentService,
    private sessionStorage: SessionStorageService,
    private router: Router,
    private accessLogRows: AccessLogRowsService
  ) {}

  /** on destroy function call for some cleanup duties */
  ngOnDestroy() {
    this.notifyPillEvent.unsubscribe();
  }

  /** Close All Pills - unlocks all forms and re-directs user to /home
   * @param closeDirty identifies whether to close dirty forms without saving
   */
  public closeAllPills(closeDirty: boolean = false) {
    // Get list of open items
    let openitems = this.getItemList();
    for (const item of openitems) {
      this.selectItem(item.id);
      this.closePill(item.id, closeDirty);
      openitems = this.removeItem(item.id);
      this.sessionStorage?.removeItem('OpenItems|'.concat(item.id.toString()));
      if (openitems?.filter((element: CMComponent) => element && !element.isHidden).length === 0) {
        this.router?.navigate(['/home']);
      }
    }
    this.clearItemList();
  }

  /** Close Pill
   * @param openItemId is the ID of the Open Item
   * @param closeDirty identifies whether to check for dirty form prior to closing pill
   */
  public closePill(openItemId: number, closeDirty: boolean = false): void {
    const eventData: closePillEventData = { id: openItemId, closeDirtyForm: closeDirty };
    /* eslint-disable  @typescript-eslint/no-explicit-any */
    this.lockingService.removeLock(this.getItemProp(openItemId, 'lockID') as any);
    this.pillCloseEvent.emit(eventData);
  }

  /** Initializes cmItemList object. Called to initialize object in order to load it with data pulled from session  */
  public initializeItemList() {
    this.cmItemList = { OpenItems: [] } as OpenItems;
    // 0 based array - An empty array needs a 'last index' of -1
    this.lastIndex = -1;
  }

  /** Registers an open page when it is opened/saved. Used for Open Items footer.
   * @param name - string - Top line of item pill. Should always be populated with page purpose (e.g. 'Worklist' or 'Risk Event')
   * @param description - string - Second line of item pill. Populated with page context detail (e.g. patient name)
   * @param route - string - Redirection URL if user clicks on pill.
   * @param keyUnique key for restoring the data from session for this pill when it is loaded.
   * @return number - new item index
   */
  public registerItem(name: string, description: string, route: string, key: string): number {
    if (!this.cmItemList) {
      this.initializeItemList();
    }
    const newIndex: number = this.lastIndex + 1;
    this.cmItemList.OpenItems.push(this.createComponent(name, description, route, newIndex, key, this.traversal));
    // Reset traversal to -1, which indicates no traversal in effect.
    this.traversal = -1;

    this.selectItem(newIndex);
    return newIndex;
  }

  /** Generates a new CMComponent to insert into the OpenItems list. Used for Open Items footer.
   * @param name - string - Top line of item pill. Should always be populated with page purpose (e.g. 'Worklist' or 'Risk Event')
   * @param description - string - Second line of item pill. Populated with page context detail (e.g. patient name)
   * @param route - string - Redirection URL if user clicks on pill.
   * @param newIndex - number - the new index passed to the createComponent from the caller. matches the id of the item.
   * @param key - string - Unique key for restoring the data from session for this pill when it is loaded.
   * @param traversalIndex - number - The number indicating what other open item index triggered navigation to this one.
   * @return created CMComponent
   */
  private createComponent(
    name: string,
    description: string,
    route: string,
    newIndex: number,
    key: string,
    traversalIndex: number
  ): CMComponent {
    const newItem = {} as CMComponent;
    newItem.name = name;
    this.lastIndex = newItem.id = newIndex;
    newItem.description = description;
    newItem.descriptionMod = '';
    newItem.descriptionType = '';
    newItem.route = route;
    newItem.isDirty = false;
    newItem.isHidden = false;
    newItem.componentKey = key;
    newItem.traversalIndex = traversalIndex;
    newItem.formName = this.userSelectedValue;
    newItem.focusDefType = this.userSelectedFocusDefTypeValue;
    return newItem;
  }

  /** getDirtyItemsCount checks for any dirty items
   *  @return number - Count of dirty items
   */
  public getDirtyItemsCount(): number {
    if (!this.cmItemList) {
      this.initializeItemList();
      return 0;
    }
    const dirtyItemsCount = [
      ...this.cmItemList.OpenItems.filter((openItem) => {
        return openItem.isDirty && openItem && openItem.isHidden === false;
      }),
    ];
    return dirtyItemsCount.length;
  }

  /** Get last index of a dirty item
   * @return number - The index of the dirty item
   */
  public getIndexOfDirty(): number {
    let dirtyIndex = -1;
    if (!this.cmItemList) {
      this.initializeItemList();
      return dirtyIndex;
    }
    this.cmItemList.OpenItems.forEach((item, index) => {
      if (item?.isDirty && !item.isHidden) {
        dirtyIndex = index;
      }
    });
    return dirtyIndex;
  }

  /** getItemList Returns the item list. Initializes it if it is not already initialized.
   *  @return CMComponent array - The list of components in the list.
   */
  public getItemList(): CMComponent[] {
    // Use to return list of items
    if (!this.cmItemList) {
      this.initializeItemList();
    }
    return this.cmItemList.OpenItems;
  }

  /** Returns a specific item in the cmItemList.OpenItems list of CMComponents. Finds by index.
   *  Initializes the list if it is not already initialized and returns the first (only) item in the list.
   * @param itemIndex - number - The index of the item to get. Will only return an item from this index if the list is initalized and contains it.
   * @return CMComponent - the desired component, or the first if there is no item list.
   */
  public getItem(itemIndex: number): CMComponent {
    // Use to return a specific item in the list
    if (!this.cmItemList) {
      this.initializeItemList();
      itemIndex = 0;
    }
    return this.cmItemList.OpenItems[itemIndex];
  }

  /** Gets a property of a certain CMComponent in the OpenItems list.
   * @param itemIndex - number - The index of the item to search
   * @param property - string - The property name to fetch
   * @return string | number | boolean - The stored value for the property
   */
  public getItemProp(itemIndex: number, property: keyof CMComponent): string | number | boolean {
    return this.cmItemList?.OpenItems[itemIndex]
      ? (this.cmItemList.OpenItems[itemIndex][property as string] as string | number | boolean)
      : '';
  }

  /** Returns a specific item index in the cmItemList.OpenItems list of CMComponents. Finds by route.
   *  Will only return an item from this index if the list is initalized, contains it, and the item is not marked as deleted.
   * @param route - string - The route of the item to get.
   * @return number - the Open Item index found for a given route
   */
  public getItemIndexByProp(property: string, value: string): number {
    return this.cmItemList?.OpenItems?.findIndex(
      (item) => (item?.route === '/home' || (item && !item.isHidden)) && item[property] === value
    );
  }

  /** Returns a specific item in the cmItemList.OpenItems list of CMComponents. Finds by key.
   *  Will only return an item if the list is initalized, contains it, and the item is not marked as deleted.
   * @param key The key of the item to get.
   * @return CMComponent - the Open Item found for a given key
   */
  public getItemByProp(property: string, key: string): CMComponent {
    if (this.cmItemList?.OpenItems) {
      for (const item of this.cmItemList.OpenItems) {
        if (item?.route === '/home' || (item && !item.isHidden)) {
          if (item[property] === key) {
            return item;
          }
        }
      }
    }
    return null;
  }

  public isSameEncounter(functionCode, patientOID, encounterOID): CMComponent {
    if (this.cmItemList?.OpenItems) {
      for (const item of this.cmItemList.OpenItems) {
        const [funCode, patientId, encounter, episode] = item.componentKey.split('|');
        if (funCode === 'URE' || funCode === 'URI' || funCode === 'URSE' || funCode === 'URSI') {
          if (
            functionCode === funCode &&
            patientOID === Number(patientId) &&
            encounterOID === Number(encounter) &&
            Number(episode) !== 0 &&
            item &&
            item.isHidden === false
          ) {
            return item;
          }
        }
      }
    }
    return null;
  }

  /** Queries list for which pill is active and returns the route for that pill.
   *  Does not check the isHidden flag.
   *  @return string - The route of the active pill
   */
  public getActiveRoute(): string {
    if (!this.cmItemList) {
      this.initializeItemList();
      return '';
    }
    let activeRoute = '';
    this.cmItemList?.OpenItems.forEach((item, index) => {
      if (item.selected) {
        activeRoute = this.cmItemList.OpenItems[index].route;
        return activeRoute;
      }
    });
    return activeRoute;
  }

  /** getPreviousAvailablePill - returns the pillIndex for the last accessed pill that is still available for navigation
   * @param currentIndex - number - The index of the current page
   * @return number - Pill index for the last accessed pill that is not hidden (or is home)
   */
  public getPreviousAvailablePill(currentIndex: number): number {
    if (!this.accessArray) {
      return 0;
    }
    for (let i = this.accessArray.length - 1; i >= 0; i--) {
      if (currentIndex !== this.accessArray[i]) {
        if (
          this.cmItemList.OpenItems[this.accessArray[i]] &&
          !this.cmItemList.OpenItems[this.accessArray[i]].isHidden
        ) {
          return this.accessArray[i] as number;
        }
      }
    }
    return 0;
  }

  /** Sets the isHidden flag to true for an CMComponent Item in the OpenItems array. It does NOT remove the item from the array.
   *  Updates the session variable that maintains the OpenItems list in addition to the service memory. Returns the updated array.
   * @param removeItemIndex  - number - The index to be "removed"
   * @return CMComponent array - Updated array
   */
  public removeItem(removeItemIndex: number): CMComponent[] {
    // Use to return list of items
    if (this.cmItemList) {
      this.hidePill(removeItemIndex);
    }
    // TODO Ideally we will change all references to subscribe to changes in the local (this.cmItemList) object, so as to not maintain multiple instances
    return this.cmItemList?.OpenItems || [];
  }

  /** Sets the isHidden flag to true for an CMComponent Item in the OpenItems array. It does NOT remove the item from the array.
   *  Updates the session variable that maintains the OpenItems list in addition to the service memory. Returns nothing.
   * @param hideIndex - number - The index to be "removed"
   */
  private hidePill(hideIndex: number): void {
    if ((hideIndex || hideIndex === 0) && this.cmItemList?.OpenItems[hideIndex]) {
      // AB#1778958: the pill's page is gone - close the access-log rows it wrote (a pill closed from the footer
      // while in the background, or by Close All, never runs its page's own close). No-op when it already did.
      this.accessLogRows?.closePillScope(hideIndex);
      this.cmItemList.OpenItems[hideIndex].isHidden = true;
      this.sessionStorage.removeItem('OpenItems|' + hideIndex);
      this.storeItems();
      this.notifyPillEvent.emit(this.cmItemList.OpenItems);
    }
  }

  /** Deletes the OpenItems variable from the session. Used when logging off a user. */
  public clearItemList(): void {
    this.accessArray = [];
    this.cmItemList = null;
    this.sessionStorage.removeItem(this.midasUserCode + '|OpenItems');
  }

  /* Set methods for mutable component attributes */

  /** Sets the a property of a certain CMComponent in the OpenItems list. Saves the updated array into session.
   * @param itemIndex - number - The index of the item to change
   * @param property - string - The property name to update
   * @param value - string - The new value for the field
   */
  private setItemProp(itemIndex: number, property: keyof CMComponent, value: string | number | boolean): void {
    if (this.cmItemList?.OpenItems[itemIndex]) {
      this.cmItemList.OpenItems[itemIndex][property as string] = value;
      this.storeItems();
    }
  }

  /** Sets the name (first line of item pill) of a certain CMComponent in the OpenItems list. Saves the updated array into session.
   * @param itemIndex The index of the item to change
   * @param value The new value for the item description
   */
  public setItemName(itemIndex: number, value: string): void {
    this.setItemProp(itemIndex, 'name', value);
  }

  /** Sets the formName (first line of item pill) of a certain CMComponent in the OpenItems list. Saves the updated array into session.
   * @param itemIndex The index of the item to change
   * @param value The new value for the item description
   */
  public setItemFormName(itemIndex: number, value: string): void {
    this.setItemProp(itemIndex, 'formName', value);
  }

  /** Sets the description (second line of item pill) of a certain CMComponent in the OpenItems list. Saves the updated array into session.
   * @param itemIndex The index of the item to change
   * @param value The new value for the item description
   */
  public setItemDescription(itemIndex: number, value: string): void {
    this.setItemProp(itemIndex, 'description', value);
  }

  /** Sets the descriptionModifier (modifier to second line of item pill) of a certain CMComponent in the OpenItems list. Saves the updated array into session.
   * @param itemIndex The index of the item to change
   * @param value The new value for the item description
   */
  public setItemDescriptionMod(itemIndex: number, value: string): void {
    this.setItemProp(itemIndex, 'descriptionMod', value);
  }

  /** Sets the descriptionType (type at the end of the second line of item pill) of a certain CMComponent in the OpenItems list. Saves the updated array into session.
   * @param itemIndex The index of the item to change
   * @param value The new value for the item description type
   */
  public setItemDescriptionType(itemIndex: number, value: string): void {
    this.setItemProp(itemIndex, 'descriptionType', value);
  }
  /** Sets the route (redirection URL) of a certain CMComponent in the OpenItems list. Saves the updated array into session.
   * @param itemIndex The index of the item to change
   * @param value The new value for the item route
   */
  public setItemRoute(itemIndex: number, value: string): void {
    this.setItemProp(itemIndex, 'route', value);
  }

  /** Sets the isDirty flag of a certain CMComponent in the OpenItems list. Saves the updated array into session.
   * @param itemIndex The index of the item to change
   * @param value The new value for the item route
   */
  public setItemIsDirty(itemIndex: number, value: boolean): void {
    // Called from many forms' ngDoCheck, i.e. on every change-detection pass while the form is dirty.
    // setItemProp re-serialises every open item into sessionStorage, so skip writes that change nothing.
    if (this.cmItemList?.OpenItems[itemIndex]?.isDirty === value) {
      return;
    }
    this.setItemProp(itemIndex, 'isDirty', value);
  }

  /** Sets the blockClose flag of a certain CMComponent in the OpenItems list. Saves the updated array into session.
   * @param itemIndex The index of the item to change
   * @param value The new value for the item route
   */
  public setItemBlockClose(itemIndex: number, value: boolean): void {
    this.setItemProp(itemIndex, 'blockClose', value);
  }

  /** Sets the lockID  of a certain CMComponent in the OpenItems list. Saves the updated array into session.
   * @param itemIndex The index of the item to change
   * @param value The new value for the item route
   */
  public setItemLockId(itemIndex: number, value: number): void {
    this.setItemProp(itemIndex, 'lockID', value);
  }

  /** Handles the dirty status.
   * @param child The Child User Fields
   * @param footerItemIndex The index for the footer item
   */
  public handleDirtyStatus(child: UserFieldsComponent, footerItemIndex: number): void {
    if (child) {
      if (
        child.theForm.dirty &&
        child.theForm.touched &&
        !child.isLoading &&
        !(this.getItemProp(footerItemIndex, 'isDirty') as boolean)
      ) {
        this.setItemIsDirty(footerItemIndex, true);
      }
    }
  }

  /** Sets the item key (unique identifier) of a certain CMComponent in the OpenItems list. Saves the updated array into session.
   * @param itemIndex The index of the item to change
   * @param value The new value for the item key
   */
  public setItemKey(itemIndex: number, value: string): void {
    this.setItemProp(itemIndex, 'componentKey', value);
  }

  /** Sets all items in the OpenItems array to selected = false except for the item with the index sent in.
   * Sets that item to selected = true. Saves the updated array into session.
   * @param itemIndex The item to select in the OpenItems array.
   */
  public selectItem(itemIndex: number): void {
    // Use to set the specific item in the list to selected
    this.cmItemList?.OpenItems.forEach((item) => {
      item.selected = item.id === itemIndex;
    });
    this.storeItems();
  }

  /** Save the updated array into session. */
  private storeItems(): void {
    this.sessionStorage.setItem<CMComponent[]>(this.midasUserCode + '|OpenItems', this.cmItemList.OpenItems);
  }

  public getStoreItem() {
    return this.sessionStorage.getItem<CMComponent[]>(this.midasUserCode + '|OpenItems', this.cmItemList.OpenItems);
  }
  /** Rebuild and Clear OpenItems array from the saved array in session storage, if necessary.
   * This is needed in the event of a user refresh or any other situation where the active OpenItems list in the service singleton is lost.
   * Upon browser refresh, unlock all forms and remove open items so pills are not recreated by app footer.
   * @param userCode The user login of the active user. The OpenItems array stored in session is indexed by the username.
   * @return boolean indicating whether or not it rebuilt the open items list
   */
  public rebuildFromStorage(userCode: string): boolean {
    // If service does not contain open items, but session storage does
    if (this.cmItemList.OpenItems.length === 0 && this.sessionStorage.getItemAsValue(userCode + '|OpenItems')) {
      // Rebuild 'username|OpenItems' list which will execute rebuild of 'OpenItems|OID' entries
      this.initializeItemList();
      this.cmItemList.OpenItems = this.sessionStorage.getItemAsValue<CMComponent[]>(userCode + '|OpenItems');
      // Manually remove open items
      this.removeAllItems();
      return true;
    } else {
      return false;
    }
  }

  /** Remove All Items - Unlocks all forms and removes all open item(s) from session. */
  public removeAllItems(): void {
    // AB#1778958: every open page is dropped (refresh) - close the access-log rows they wrote
    this.accessLogRows?.closeAllScopes();
    // Get list of open items
    const openitems = this.getItemList();
    for (const item of openitems) {
      // Remove item
      this.sessionStorage.removeItem('OpenItems|' + item.id);
    }
    // Remove all form locks
    if (this.environmentService?.Config?.ApiToken) {
      Utilities.sendBeacon<string>(this.environmentService.PurgeLockURL, this.environmentService?.Config?.ApiToken);
    }
    // Remove open items list
    this.clearItemList();
  }

  /** Remove data lock
   * @param index is the index of the open item
   */
  public removeLock(index: number): void {
    const storedData = this.sessionStorage.getItemAsValue<PillEntity>('OpenItems|' + index);
    if (storedData?.DataLockID) {
      this.lockingService.removeLock(storedData?.DataLockID);
    }
  }

  /** get the number of items in Open Items that are currently displayed with a specific Name
   * @param name: the name of the open item, eq. Worklist
   * @return number - The count of open items.
   */
  public countOpenItemsByName(name: string): number {
    return (
      this.cmItemList?.OpenItems.filter((element: CMComponent) => element.name === name && !element.isHidden).length ||
      0
    );
  }

  /** finds last unused opened/shown/in-progess pill and hides it */
  public hideLastObsoletePill(): void {
    const pillIndex =
      this.cmItemList?.OpenItems?.findIndex(
        (item) => item && !item.isHidden && (item.componentKey.indexOf('STW|0') > -1 || item.componentKey === 'STW|')
      ) || -1;
    if (pillIndex > -1) {
      this.removeItem(pillIndex);
    }
  }

  /** method for retrieving open items
   *  @param allAvailable - boolean - Include currently selected value if true
   *  @return an array of dictionary objects
   */
  public getItemsAsDictionaryObject(allAvailable = false): { OID: string; Name: string }[] {
    let openItems: CMComponent[] = this.getItemList();
    openItems = openItems.filter(
      (item) => item.componentKey.indexOf('STW|') > -1 && !item.isHidden && (allAvailable || !item.selected)
    );
    return openItems.map((ck) => {
      const openOIDS = ck.componentKey.split('|');
      if (openOIDS.length === 2 && openOIDS[1] !== '') {
        return { OID: openOIDS[1], Name: ck.description };
      }
    });
  }

  /** sets the traversal variable in the service equal to the open items index traversed from, to set the value on the next component
   * @param index - number - footeritemindex from parent traversal component
   */
  public markTraversal(index: number): void {
    this.traversal = index;
  }

  /** checks to see whether or not a traversal is active (the navigating page marked the next item to have a traversal parent).
   *  If so, return true.
   * @returns boolean - Whether or not the open items service will be marking the next item with a traversal parent.
   */
  public checkTraversalStatus(): boolean {
    return this.traversal >= 0 || this.traversal === -1;
  }

  /** returns the traversal index (or -1) for the CMComponent at the index provided.
   * @param index - number - footeritemindex from component looking for parent traversal index
   * @return number - The index of traversal (-1 if none)
   */
  public getTraversalIndex(index: number): number {
    const itemList = this.getItemList();
    const currentItem = itemList[index];

    if (currentItem?.traversalIndex >= 0) {
      // Return 0 if current item's traversal Parent is hidden, or index if it is not.
      return itemList[currentItem.traversalIndex]?.isHidden ? 0 : currentItem.traversalIndex;
    }
    return -1;
  }

  /**
   * Gets state object. Used to maintain state of the HTML elements a component.
   * @param key - string parameter to access state object data
   * @return state object
   */
  public getStateObject(key: string) {
    if (this.objectState[key]) {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return
      return this.objectState[key].data;
    } else {
      return undefined;
    }
  }

  /**
   * Sets state object.  Used to maintain state of the HTML elements a component.
   * @param key - string - parameter to store state object data
   * @param val - any - data to store in state object
   */
  public setStateObject(key: string, val): void {
    this.objectState[key] = { data: val };
  }

  /** cameFromWorklist checks to see if this feature came from the worklist. Does not matter if worklist is hidden.
   * @param index - number - footeritemindex from component looking for parent traversal index
   * @return boolean - whether or not this feature came from the worklist
   */
  public cameFromWorklist(index: number): boolean {
    const currentItem = this.cmItemList?.OpenItems[index];
    // Check traversing from SmarTrack Worklist
    if (currentItem?.traversalIndex > 0) {
      return this.cmItemList.OpenItems[currentItem.traversalIndex].componentKey.startsWith('STW');
    }
    // Otherwise, return status of launching from Email Hyperlink check
    return currentItem?.traversalIndex === 0 && !currentItem.isHidden;
  }

  /** anyOpenPills checks for any open item pills
   * @return boolean indicating whether or not any pills are open.
   */
  public anyOpenPills(): boolean {
    // TODO We should refactor this, possibly remove it.
    return this.cmItemList.OpenItems.findIndex((item) => !item.isHidden) > -1;
  }
}
