import { DestroyRef, Injectable, OnDestroy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationExtras, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasFunctions } from 'projects/cm-midas-api';
import { filter } from 'rxjs';
import { PillEntity } from 'src/cm-model/public-api';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { OpenitemsService } from 'src/cm-services/public-api';
import { SubSink } from 'subsink';
import { GlobalErrorHandler } from './errorhandler';

export type PillParameter = {
  Name: string;
  Description: string;
  Route: string;
  componentKey: string;
};

/** Export abstract class for OpenItems. Must be a superclass for all pages that will have tabs. */
@Injectable()
export abstract class OpenComponent<S extends PillEntity> implements OnDestroy {
  /** Footer Item Index */
  public footerItemIndex: number;
  /** flag for Show Rules */
  private isShowRules = false;

  protected subSink = new SubSink();

  /** Subscriptions made in this constructor. Kept apart from `subSink` because `ModuleComponent` redeclares
   *  `subSink`, which replaces this class's instance after `super()` returns - anything sunk into it here
   *  would be orphaned and never unsubscribed (AB#1799473). Released by `unsubscribeBaseSubscriptions()`. */
  private readonly baseSubSink = new SubSink();

  /**
   * When Navigation.renavigate()'s siblingItem branch had to re-navigate here (this shell wasn't
   * mounted) instead of emitting on `pillTabSwitch`, it carries the actually-requested sibling
   * function code via nav state instead. Captured here, in the base constructor, rather than in each
   * host component's own ngOnInit: this class is used from lazy (`loadComponent`) routes, and by the
   * time ngOnInit runs for a lazy-loaded component the router's `currentNavigation` signal has already
   * gone null (it clears on `NavigationEnd`). `listenForSiblingTabSwitch` replays this value through
   * the same `onMatch` callback used for the live, already-mounted case, so a host component only
   * needs the one call to cover both delivery paths.
   */
  protected readonly requestedSiblingFunctionCode: MidasFunctions | undefined;

  /** Constructor for the OpenItems Abstract class.
   * @param openItemsService is the Open Items Service
   * @param modalService is the service for modal pop-ups
   * @param router is the instance of Router
   * @param FieldRulesService is the instance of FieldRulesService
   * @param sessionStorage is the instance of SessionStorageService
   */
  constructor(
    protected openItemsService: OpenitemsService,
    protected modalService: BsModalService,
    protected router: Router,
    protected fieldRulesService: FieldRulesService = null,
    protected sessionStorage: SessionStorageService = new SessionStorageService()
  ) {
    this.requestedSiblingFunctionCode = router.currentNavigation?.()?.extras?.state?.navParams
      ?.pillTabSwitchFunctionCode as MidasFunctions | undefined;
    if (this.fieldRulesService) {
      this.baseSubSink.sink = this.fieldRulesService.showRules$.subscribe((value) => {
        this.isShowRules = value;
      });
    }
  }

  ngOnDestroy() {
    this.unsubscribeBaseSubscriptions();
    this.subSink.unsubscribe();
  }

  /** Releases the subscriptions this base class made in its constructor. Subclasses that override
   *  `ngOnDestroy` without calling `super.ngOnDestroy()` (e.g. `ModuleComponent`) must call this. */
  protected unsubscribeBaseSubscriptions(): void {
    this.baseSubSink.unsubscribe();
  }

  /** getOrInitializePill - Gets the index of the page in question or returns a new instantiated pill index. Note: this.footerItemIndex is set in this method.
   * @param parameters - A JSON object representing the known values of the pill in question
   * @return boolean - foundPill - Whether or not a pill was located.
   */
  public getOrInitializePill(parameters: PillParameter): boolean {
    let pillIndex = -1;
    let foundPill = false;
    // Check for a home page pill. If there isn't one, create one.
    if (this.openItemsService.getItemList().length === 0) {
      const homePillIndex = this.openItemsService.registerItem('Home', 'Home', '/home', 'Home');
      this.openItemsService.setItemRoute(homePillIndex, '/home');
      this.openItemsService.removeItem(homePillIndex);
      if (parameters.Name === 'Home') {
        pillIndex = homePillIndex;
      }
    }
    if (pillIndex === -1) {
      pillIndex = this.openItemsService.getItemIndexByProp('route', parameters.Route);
    }
    if (pillIndex === -1) {
      pillIndex = this.openItemsService.getItemIndexByProp('componentKey', parameters.componentKey);
    }

    if (pillIndex === -1) {
      // Cannot find an existing pill index.
      pillIndex = this.openItemsService.registerItem(
        parameters.Name,
        parameters.Description,
        parameters.Route,
        parameters.componentKey
      );
    } else {
      foundPill = true;
      this.openItemsService.selectItem(pillIndex);
    }
    this.footerItemIndex = pillIndex;
    this.openItemsService.accessArray.push(this.footerItemIndex);
    return foundPill;
  }

  public get openItemKey(): string {
    return 'OpenItems|' + this.footerItemIndex;
  }

  /** getStoredData - Retrieves stored data from session based on the open items index of the class
   * @return JSON string of session data
   */
  public getStoredData(): S {
    const parsedData = this.sessionStorage.getItemAsValue<S>(this.openItemKey);
    if (parsedData) {
      if (parsedData && this.fieldRulesService) {
        if (typeof parsedData.ShowRules !== 'undefined') {
          this.fieldRulesService.setShowRules(parsedData.ShowRules);
        }
      }
      // invalidTabAndFields is a Map, we have to manually deserialize it
      let invalidTabsArray = this.sessionStorage.getItemAsString(this.openItemKey + 'Tabs');

      if (invalidTabsArray) {
        parsedData.invalidTabAndFields = new Map(JSON.parse(invalidTabsArray));
      }

      let moreOrLessStatesArray = this.sessionStorage.getItemAsString(this.openItemKey + 'More');

      if (moreOrLessStatesArray) {
        parsedData.moreOrLessButtonStateFlags = new Map(JSON.parse(moreOrLessStatesArray));
      }

      return parsedData;
    } else {
      return null;
    }
  }

  /** getReturnRoute - Provides the return route of the active pill. This is either a traversal route (Worklist or Pt Explorer)
   * or the route of the last pill the user accessed. If component passed in, sets the patient lookup field in the service.
   * @return string - Route of pill to return to when this pill is closed.
   */
  public getReturnRoute(): string {
    const tIndex = this.openItemsService.getTraversalIndex(this.footerItemIndex);
    return tIndex > 0 ? (this.openItemsService.getItemProp(tIndex, 'route') as string) : this.GetLastAccessedRoute();
  }

  /** LastAcessedRoutePill - Provides the Route of the last pill the user accessed.
   * @return string - Route of last accessed pill.
   */
  public GetLastAccessedRoute(): string {
    return this.openItemsService.getItemProp(
      this.openItemsService.getPreviousAvailablePill(this.footerItemIndex),
      'route'
    ) as string;
  }

  /** updateFooter - Update footer description
   * @param parameters is a JSON object containing all elements to update and their new values. Modeled after CMComponent, but may not include all fields.
   * Sample JSON:
   * {name: <PillName>,
   *  description: <PillDescription>,
   *  selected: <boolean indicating selection status. Should only be used if selecting item>,
   *  route: <Updated route value>}
   */
  public updateMyFooter(parameters: {
    name?: string;
    description?: string;
    descriptionMod?: string;
    descriptionType?: string;
    route?: string;
    componentKey?: string;
    selected?: boolean;
    isDirty?: boolean;
    isHidden?: boolean;
  }): void {
    if (!this && !Object.keys(parameters)?.length) {
      return;
    }
    if (parameters.name) {
      // Updated to allow setting of the name attribute on the footer pill - 3/2/2020 BD
      this.openItemsService.setItemName(this.footerItemIndex, parameters.name);
    }
    if (parameters.description) {
      this.openItemsService.setItemDescription(this.footerItemIndex, parameters.description);
    }
    if (parameters.descriptionMod) {
      this.openItemsService.setItemDescriptionMod(this.footerItemIndex, parameters.descriptionMod);
    }
    if (parameters.descriptionType) {
      this.openItemsService.setItemDescriptionType(this.footerItemIndex, parameters.descriptionType);
    }
    if (parameters.selected) {
      this.openItemsService.selectItem(this.footerItemIndex);
    }
    if (parameters.route) {
      this.openItemsService.setItemRoute(this.footerItemIndex, parameters.route);
    }
    if (parameters.isDirty) {
      this.openItemsService.setItemIsDirty(this.footerItemIndex, parameters.isDirty);
    }
    if (parameters.isHidden) {
      this.hideSelf();
    }
    if (parameters.componentKey) {
      // Before setting the key, look to see if that key already exists.
      // If so, hide that entry and purge its data.
      const oldPillIndex = this.openItemsService.getItemIndexByProp('componentKey', parameters.componentKey);
      if (oldPillIndex > -1 && oldPillIndex !== this.footerItemIndex) {
        this.openItemsService.removeItem(oldPillIndex);
        this.sessionStorage.removeItem(this.openItemKey);
      }
      this.openItemsService.setItemKey(this.footerItemIndex, parameters.componentKey);
    }
  }

  /** Hide Self - Call remove routine from service to hide pill for this item.  */
  public hideSelf(): void {
    this.openItemsService.removeItem(this.footerItemIndex);
  }

  /** Purge Self - Call remove routine from service to hide pill for this item and delete any tracking data other than pill array  */
  public purgeSelf(): void {
    this.openItemsService.removeItem(this.footerItemIndex);
    this.sessionStorage.removeItem(this.openItemKey);
  }

  /** markTraversal alerts the open items service that the next time the pill registration call is made, it will be a traversal from worklist or patient explorer.
   */
  public markTraversal(): void {
    this.openItemsService.markTraversal(this.footerItemIndex);
  }

  /** InitializePageData is used to update open items tabs, gather data from session, and set up local variables
   * @param parameters is a JSON object that represents the route parameters
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected initializePageTracking(parameters?: {}): void {}

  /** Returns lock id (overriden in module component, or any other component that imports opencomponent) so we can save it into session storage */
  protected get dataLockId(): number {
    return null;
  }

  /** storeData is used to return the data to be saved by the open items service when the user leaves the page */
  protected abstract getDataToStore(): S | string;

  /** Base function to get data. Overriden in ModuleComponent to assign common fields */
  protected getTheDataToStore(): S | string {
    return this.getDataToStore();
  }

  /** Saves data to session storage */
  public saveDataToSessionStorage(): void {
    if (this.footerItemIndex !== -1 && this.footerItemIndex !== undefined) {
      const data = this.getTheDataToStore();
      if (data != null) {
        if (typeof data === 'string' || data instanceof String) {
          this.sessionStorage.setItem(this.openItemKey, data);
        } else {
          data.ShowRules = this.isShowRules;
          data.DataLockID = this.dataLockId;
          this.sessionStorage.setItem(this.openItemKey, data);

          // invalidTabAndFields is a Map, we have to manually serialize it to another key
          if (data.invalidTabAndFields) {
            this.sessionStorage.setItem(this.openItemKey + 'Tabs', Array.from(data.invalidTabAndFields.entries()));
          }

          if (data.moreOrLessButtonStateFlags) {
            this.sessionStorage.setItem(
              this.openItemKey + 'More',
              Array.from(data.moreOrLessButtonStateFlags.entries())
            );
          }
        }
      }
    }
  }

  /** handle critical error will navigate user to a critical error "happened" page.
   * @param errorType - string, denoting the type of error
   * @param error - any, the actual error
   */
  protected handleCriticalError(errorType: string, error): void {
    // Have to stringify to pass error for navigation. Does not work with concrete error object
    const navigationExtras: NavigationExtras = { state: { errorType, error: JSON.stringify(error) } };
    this.router.navigate([GlobalErrorHandler.ErrorPage], navigationExtras);
    this.purgeSelf();
  }

  /**
   * Switches tabs in place for a sibling tab of this shell (an already-open multi-tab pill
   * re-launched on a different tab). Covers both ways Navigation.renavigate() can deliver that
   * request: a live `pillTabSwitch` emission when this shell was already mounted, and a synchronous
   * replay of `requestedSiblingFunctionCode` (captured at construction — see its doc comment) when
   * Navigation instead had to re-navigate here because this shell wasn't mounted. Call once, early in
   * ngOnInit (before any footer/access-log calls that read the tab still resolved from the route's own
   * function code), so a not-mounted-case correction lands before those run. Shared by any tab-shell
   * component whose tabs each own a distinct function code — e.g. files-and-interfaces.component.ts
   * and user-report-processing.component.ts.
   * @param tabToFunctionCode - map of this shell's tab identifiers to their function code
   * @param onMatch - called with the tab identifier whose function code matches the emitted/replayed code
   * @param destroyRef - the calling component's DestroyRef, to unsubscribe on destroy
   */
  protected listenForSiblingTabSwitch<TTab extends string>(
    tabToFunctionCode: Record<TTab, MidasFunctions>,
    onMatch: (tab: TTab) => void,
    destroyRef: DestroyRef
  ): void {
    const findTab = (code: MidasFunctions): TTab | undefined =>
      (Object.keys(tabToFunctionCode) as TTab[]).find((t) => tabToFunctionCode[t] === code);

    this.subSink.sink = this.openItemsService.pillTabSwitch
      .pipe(
        filter((code) => Object.values(tabToFunctionCode).includes(code as MidasFunctions)),
        takeUntilDestroyed(destroyRef)
      )
      .subscribe((code) => {
        const tab = findTab(code as MidasFunctions);
        if (tab) {
          onMatch(tab);
        }
      });

    if (this.requestedSiblingFunctionCode) {
      const tab = findTab(this.requestedSiblingFunctionCode);
      if (tab) {
        onMatch(tab);
      }
    }
  }

  /** Close all modals */
  public closeAllModals(): void {
    for (let i = 1; i <= this.modalService.getModalsCount(); i++) {
      this.modalService.hide(i);
    }
  }

  /**
   * Closes every modal still open on this component's `BsModalService` once the user has been logged out.
   *
   * A lazy-loaded module that imports `CmCoreModule` gets its own `BsModalService` (`ModalModule.forRoot()`),
   * and `AuthenticationService.logout()` only hides the root instance's modals — so these stayed drawn over
   * the login page (AB#1780054). Call it from `ngOnDestroy`. It runs on logout only: `hide()` without an id
   * is deferred, so on an ordinary navigation it would also take down a modal the next screen opens.
   * @param loggedIn - the current `AuthenticationService.isUserLoggedIn()` state
   */
  protected closeModalsOnLogout(loggedIn: boolean): void {
    if (!loggedIn && this.modalService?.getModalsCount() > 0) {
      // Not `closeAllModals()`: its `hide(1..count)` guesses ids, but ngx-bootstrap ids come from a
      // session-wide counter, so after a few modals `hide(1)` misses the open one and strips only its backdrop.
      this.modalService.hide();
    }
  }
}
