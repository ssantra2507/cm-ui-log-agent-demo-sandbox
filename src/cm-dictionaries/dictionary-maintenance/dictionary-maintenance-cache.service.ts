import { Injectable, inject } from '@angular/core';
import { DictDefn, DictMaint, Dictionary } from 'projects/cm-midas-api';
import { LockingService } from 'src/cm-services/core/locking.service';
import { OpenitemsService } from 'src/cm-services/public-api';

import { DictionaryListRow, ParkedSidebar, TermListRow } from './dictionary-maintenance.model';

/** One dictionary's term list as it came back from the lookup: the rows plus the headers they were built against. */
export interface CachedTermList {
  rows: TermListRow[];
  headers: string[];
}

/**
 * Everything Dictionary Maintenance has already fetched, plus the Edit drawer of every open pill, held
 * outside the component so all of it survives the component being destroyed.
 *
 * **None of this can live on the component.** The picker (`:FunctionCode`) and one dictionary's terms
 * (`:FunctionCode/:DictionaryOID`) are two *separate route configs* for the same component
 * (cm-dictionaries-routing.module.ts), and Angular only reuses an instance while the matched config stays
 * the same. Terms → terms reuses it, but any trip through the picker destroys it and takes its fields with
 * it — which is why the screen used to re-fetch on the *first* return to a pill and then go quiet.
 *
 * **The drawer is here even though it holds a lock**, which is what originally kept it on the component. A
 * destroy caused by a route config change is not the user abandoning the edit — their tab is still in the
 * footer with unsaved changes — so releasing in `ngOnDestroy` was both wrong and the last remaining API
 * call on a pill switch. The lock goes back on the events that really do end the edit: `dropParkedSidebar`
 * (drawer or pill closed), `clear` (different user), and `OpenitemsService.closePill` as the backstop for a
 * pill closed with no live component instance.
 */
@Injectable({ providedIn: 'root' })
export class DictionaryMaintenanceCacheService {
  private readonly openItemsService = inject(OpenitemsService);
  private readonly lockingService = inject(LockingService);

  /**
   * The Dictionary Directory, unfiltered. `null` means "never fetched"; `[]` is a real (empty) answer,
   * so the two must stay distinguishable — `loadDictionaries` treats only `null` as a cache miss.
   */
  public directoryRows: DictionaryListRow[] | null = null;
  /** `getDictionaryDefinitionByOID` responses, keyed by the OID in the route. */
  public readonly definitionByOid = new Map<number, DictDefn>();
  /** `dictMaintGet(dict, 0)` responses — the dictionary's blank field set, keyed by DictNum. */
  public readonly fieldsByDictNum = new Map<Dictionary, DictMaint>();
  /** Full unfiltered term lists, keyed by DictNum. Dropped for one dictionary when its terms change. */
  public readonly termsByDictNum = new Map<Dictionary, CachedTermList>();
  /** `isDictionaryVersioned`, keyed by FileMan number. Only successful answers are stored. */
  public readonly isVersionedByFileManNum = new Map<number, boolean>();
  /** `hasAddOrEditPermission`, keyed by DictNum. Only successful answers are stored. */
  public readonly canAddOrEditByDictNum = new Map<Dictionary, boolean>();

  /**
   * The Edit drawer each open pill was left with, keyed by that pill's `footerItemIndex` rather than by
   * dictionary: the close event carries only `closePillEventData.id`, and closing a tab the user is *not*
   * on is the common case, so a dictionary-keyed map would need a second map to translate the id back.
   */
  private readonly parkedSidebarByPill = new Map<number, ParkedSidebar>();

  /** The user everything above was fetched for — see `syncToCurrentUser`. */
  private cachedForUser: string | null = null;

  /**
   * syncToCurrentUser drops the whole cache if a different user is now logged in.
   *
   * Compared on every visit rather than driven off a logout event, because not every logout path emits one
   * and a missed clear is worse than stale: the directory list and `canAddOrEditByDictNum` are
   * **permission-filtered per user**, so one user would see the dictionaries and Add button of the last.
   */
  public syncToCurrentUser(): void {
    const userCode = this.openItemsService.midasUserCode ?? null;
    if (this.cachedForUser !== null && this.cachedForUser !== userCode) {
      this.clear();
    }
    this.cachedForUser = userCode;
  }

  /**
   * invalidateTerms drops one dictionary's term list after a save or an activation toggle changed it. Only
   * the rows: the field and definition records describe the dictionary's *shape*, which a term edit cannot
   * alter.
   */
  public invalidateTerms(dictionary: Dictionary | undefined | null): void {
    if (dictionary) {
      this.termsByDictNum.delete(dictionary);
    }
  }

  /** parkSidebar stores the drawer one pill is being left with. See `ParkedSidebar`. */
  public parkSidebar(footerIndex: number, parked: ParkedSidebar): void {
    this.parkedSidebarByPill.set(footerIndex, parked);
  }

  /**
   * takeParkedSidebar hands one pill's drawer back and forgets it, so the caller now owns the lock. Removing
   * on read is what keeps the lock single-owned — a second read cannot hand it to a second drawer.
   */
  public takeParkedSidebar(footerIndex: number): ParkedSidebar | null {
    const parked = this.parkedSidebarByPill.get(footerIndex) ?? null;
    this.parkedSidebarByPill.delete(footerIndex);
    return parked;
  }

  /**
   * dropParkedSidebar ends one pill's edit: the lock goes back and the parked form is forgotten. Called when
   * the drawer or the pill is closed — the two events that mean the user is finished with that term, as
   * opposed to a route change that merely destroys the component.
   *
   * Cached rows and definitions are **not** touched: closing a tab does not make the data wrong, and
   * reopening the dictionary just closed should cost nothing.
   */
  public dropParkedSidebar(footerIndex: number): void {
    const parked = this.takeParkedSidebar(footerIndex);
    if (parked?.lockID) {
      this.lockingService.removeLock(parked.lockID);
    }
  }

  public clear(): void {
    this.directoryRows = null;
    this.definitionByOid.clear();
    this.fieldsByDictNum.clear();
    this.termsByDictNum.clear();
    this.isVersionedByFileManNum.clear();
    this.canAddOrEditByDictNum.clear();

    // Locks first: dropping the entries without releasing them would leave every parked term locked for
    // the rest of the session, with nothing left holding the ids to release.
    for (const footerIndex of [...this.parkedSidebarByPill.keys()]) {
      this.dropParkedSidebar(footerIndex);
    }
  }
}
