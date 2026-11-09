import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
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

  /** Full second-line text of a pill, for its tooltip when the row is cut with an ellipsis. */
  public pillDescriptionText(item: CMComponent): string {
    return [item?.description, item?.descriptionMod, item?.descriptionType].filter(Boolean).join(' ');
  }
}
