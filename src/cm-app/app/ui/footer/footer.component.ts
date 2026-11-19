import { Component, OnInit, ChangeDetectionStrategy, ElementRef, afterEveryRender, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { fromEvent } from 'rxjs';
import { MidasFunctions } from 'projects/cm-midas-api';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { MidasUser } from 'src/cm-model/user';
import { CMComponent } from 'src/cm-model/public-api';
import { AuthenticationService, OpenitemsService, LockRelease } from 'src/cm-services/public-api';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { NavigatePillsService } from 'src/cm-services/app/navigate-pills.service';

/** Function codes (matched against the start of `openitem.componentKey`, see
 * `CMFunctionsTree.*.GetPillKey`) whose pill label should wrap onto a second line instead of
 * being clipped, because the full label text is longer than the pill's fixed-width single-line row
 * can show. Any module can append its own MidasFunctions code here to opt in — this is the single
 * reusable hook, so no form-specific check needs to be hardcoded in the footer template. */
export const PILL_WRAP_LABEL_FUNCTION_CODES: string[] = [MidasFunctions.CDBM, MidasFunctions.STTL];

/** Pixels per line when a wheel event reports its delta in lines (WheelEvent.DOM_DELTA_LINE). */
const WHEEL_LINE_HEIGHT_PX = 16;
/** Max renders spent re-revealing a newly selected pill while the chevrons appear/disappear. A
 * chevron toggle settles within one or two renders; the cap guards against any oscillation. */
const MAX_REVEAL_PASSES = 3;

/** component declaration for the footer (open items) */
@Component({
  standalone: false,
  selector: 'app-footer',
  templateUrl: './footer.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./footer.component.scss'],
})

/** class declaration for the footer component (open items) */
export class FooterComponent extends CleanUpComponent implements OnInit {
  // TODO Better to have openitems subscribe to the array in the open items service so it doesn't need to be separately maintained.
  /** open items is the list of open items for this component */
  openitems = this.openitemsService.getItemList();
  /** handle for modal panel */
  messageRef: BsModalRef;
  /** Object to contain currently credentialled midasUser */
  midasUser: MidasUser;
  /** Back-end Server IP address */
  server = this.authenticationService?.Config?.DBServerName;
  /** Cache Namespace */
  namespace = this.authenticationService?.Config?.DBServerName;
  /** Version of CareManagement software */
  version = this.authenticationService?.Config?.DBServerName;
  /** Quality Management Route */
  public route: string;
  /** Quality Management LockId */
  public lockIdArray: Array<number>;
  /** Horizontal scroller holding the pills; overflowing pills are reached by scrolling it. */
  readonly pillScroller = viewChild<ElementRef<HTMLElement>>('pillScroller');
  /** Whether pills are hidden off the left edge of the scroller (shows the left chevron). */
  readonly canScrollLeft = signal(false);
  /** Whether pills are hidden off the right edge of the scroller (shows the right chevron). */
  readonly canScrollRight = signal(false);
  /** Id of the selected pill last scrolled into view, so the bar only auto-scrolls when the
   * selection changes and never overrides the user's own scrolling. */
  private lastRevealedId: number | null = null;
  /** Remaining renders in which the selected pill is re-revealed while the chevrons settle. */
  private revealPassesLeft = 0;

  /** constructor for the Footer component (open items)
   * @param router is the router object for the application
   * @param openitemsService is the service to manage open items
   * @param authenticationService is the service that maintains user-related information
   * @param modalService is the modal service
   * @param sessionStorage is the instance of SessionStorageService
   */
  constructor(
    private router: Router,
    private openitemsService: OpenitemsService,
    private authenticationService: AuthenticationService,
    protected modalService: BsModalService,
    private sessionStorage: SessionStorageService,
    private navigationPillsService: NavigatePillsService
  ) {
    super();
    // The footer re-renders whenever the pill list changes (Eager CD + getItemList() in the
    // template), so after each render recompute the chevrons and bring a newly selected pill
    // (e.g. one just opened past the right edge) into view.
    afterEveryRender(() => this.onRendered());
    fromEvent(window, 'resize')
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.updateOverflowState());
  }

  ngOnInit() {
    this.subSink.sink = this.openitemsService.pillStatus.subscribe((status: LockRelease) => {
      this.route = status.route;
      this.lockIdArray = status.lockIdArray;
    });
  }

  /** getItemsList gets the list of open items from the Open Items Service */
  getItemList() {
    this.openitems = this.openitemsService.getItemList();
    return this.openitems.filter((element: CMComponent) => element && !element.isHidden);
  }

  /** getDirtyStatusOfPill returns whether an open item has unsaved changes
   * @param index is the index of the open item.
   * @return boolean
   */
  getDirtyStatusOfPill(index: number): boolean {
    return this.openitemsService.getItemProp(index, 'isDirty') as boolean;
  }

  /** pillclick manages the clicking of an open item.  This will route to an appropriate page.
   * @param index is the index of the open item being clicked.
   */
  pillClick(index): void {
    if (this.openitems[index]?.id === index && !this.openitems[index].selected) {
      this.openitemsService.selectItem(index);
      this.router.navigate([this.openitemsService.getItemProp(index, 'route') as string]);
      this.navigationPillsService.fromNewReview = false;
    }
  }

  /** pillclose closes the open item tab
   * @param index is the index of the open item being closed.
   */
  pillClose(index: number): void {
    // Check if the Unsaved Changes modal or another modal is already open.
    if (this.modalService.getModalsCount() === 0) {
      const thisItem = this.openitemsService.getItem(index);
      if (!thisItem.blockClose) {
        if (this.route === thisItem.route) {
          this.openitemsService.lockIdEvent.next(this.lockIdArray);
        }
        if (thisItem.selected) {
          this.openitemsService.closePill(index);
        } else {
          let closeOK = true;
          // Check storedData.isDirty of the pill in question to see if its dirty/touched.
          if (this.openitemsService.getItemProp(index, 'isDirty') as boolean) {
            closeOK = false;
            // Remount the pill being closed and let its own ngAfterViewInit show the Unsaved Changes
            // dialog via cancelForm: pillCloseEvent is fire-and-forget and only reaches a pill that's
            // currently mounted, which the one being closed here (inactive) never is. Scoped to this
            // pill's own index (not the old global `loadAction` flag) so an unrelated component's
            // remount in between can't mistakenly consume it (AB#689801).
            this.openitemsService.pendingCancelPillIndex = index;
            this.openitemsService.closePill(index);
            this.pillClick(index);
          } else {
            this.openitemsService.removeLock(index);
          }

          if (closeOK) {
            // Otherwise we can close this tab
            this.openitemsService.closePill(index);
            this.RemovePill(index);
          }
        }
      }
    }
  }

  /** Remove a tab/pill.  Redirects user to /home if last pill closed.
   * @param index is the index of the open item
   */
  private RemovePill(index: number): void {
    this.openitems = this.openitemsService.removeItem(index);
    this.sessionStorage.removeItem('OpenItems|'.concat(index.toString()));
    if (this.openitems?.filter((element: CMComponent) => element && !element.isHidden).length === 0) {
      this.router.navigate(['/home']);
    }
  }

  public openItemsTracking(index, items) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return items?.id;
  }

  /** pillNeedsWrapLabel returns whether an open item's pill label should wrap onto a second line
   * rather than being clipped, based on the item's componentKey (see `GetPillKey`) starting with
   * one of the function codes in PILL_WRAP_LABEL_FUNCTION_CODES.
   * @param openitem is the open item being rendered as a pill.
   */
  public pillNeedsWrapLabel(componentKey: string): boolean {
    return PILL_WRAP_LABEL_FUNCTION_CODES.some((code) => componentKey === code);
  }

  /** Recomputes whether pills overflow either edge of the scroller (drives the chevron buttons).
   * @return whether either chevron's visibility changed (the scroller's width changes with it). */
  public updateOverflowState(): boolean {
    const el = this.pillScroller()?.nativeElement;
    if (!el) {
      return false;
    }
    const left = el.scrollLeft > 0;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    const changed = left !== this.canScrollLeft() || right !== this.canScrollRight();
    this.canScrollLeft.set(left);
    this.canScrollRight.set(right);
    return changed;
  }

  /** Scrolls the pills most of one visible width left (-1) or right (1). */
  public scrollPills(direction: -1 | 1): void {
    const el = this.pillScroller()?.nativeElement;
    el?.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: 'smooth' });
  }

  /** Maps vertical mouse-wheel movement to horizontal scrolling while the pills overflow. */
  public onWheel(event: WheelEvent): void {
    const el = this.pillScroller()?.nativeElement;
    if (!el || el.scrollWidth <= el.clientWidth || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) {
      return;
    }
    // deltaY is in pixels, lines (e.g. Firefox mouse wheels) or pages depending on deltaMode.
    const unit =
      event.deltaMode === WheelEvent.DOM_DELTA_LINE
        ? WHEEL_LINE_HEIGHT_PX
        : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
          ? el.clientWidth
          : 1;
    el.scrollLeft += event.deltaY * unit;
    event.preventDefault();
  }

  /** Runs after every render: brings a newly selected pill into view and refreshes the chevrons.
   * Revealing can toggle a chevron, which narrows or widens the scroller on the next render, so the
   * reveal is repeated (up to MAX_REVEAL_PASSES) until the chevrons stop changing. Only a selection
   * change starts this, so the user's own scrolling is never overridden. */
  private onRendered(): void {
    const selectedId = this.openitems?.find((item: CMComponent) => item?.selected && !item.isHidden)?.id ?? null;
    if (selectedId !== this.lastRevealedId) {
      this.lastRevealedId = selectedId;
      this.revealPassesLeft = MAX_REVEAL_PASSES;
    }
    if (this.revealPassesLeft > 0) {
      this.revealPassesLeft--;
      this.revealSelectedPill();
    }
    if (!this.updateOverflowState()) {
      this.revealPassesLeft = 0; // layout is stable, the pill stays where we put it
    }
  }

  /** Scrolls the selected pill fully into view. Sets scrollLeft directly rather than using
   * scrollIntoView, which can also scroll the page. */
  private revealSelectedPill(): void {
    const el = this.pillScroller()?.nativeElement;
    const pill = el?.querySelector<HTMLElement>('.page-pill.selected');
    if (!pill) {
      return;
    }
    if (pill.offsetLeft < el.scrollLeft) {
      el.scrollLeft = pill.offsetLeft;
    } else if (pill.offsetLeft + pill.offsetWidth > el.scrollLeft + el.clientWidth) {
      el.scrollLeft = pill.offsetLeft + pill.offsetWidth - el.clientWidth;
    }
  }

  /** Full second-line text of a pill, for its tooltip when the row is cut with an ellipsis. */
  public pillDescriptionText(item: CMComponent): string {
    return [item?.description, item?.descriptionMod, item?.descriptionType].filter(Boolean).join(' ');
  }
}
