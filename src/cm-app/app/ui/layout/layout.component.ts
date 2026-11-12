import { Component, OnDestroy, OnInit, ViewEncapsulation, ChangeDetectionStrategy } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { CoreService } from 'projects/cm-midas-api';
import { Subscription, distinctUntilChanged, map } from 'rxjs';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { RdeService } from 'src/cm-services/core/rde.service';
import { AuthenticationService, DictionaryService, PatientService } from 'src/cm-services/public-api';

/** component selector for the layout component */
@Component({
  standalone: false,
  selector: 'app-layout',
  encapsulation: ViewEncapsulation.None,
  templateUrl: './layout.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./layout.component.scss'],
})

/** layout component is the main container which manages the website's layout.  It contains
 * a header, footer, sidebar, and a main window.
 */
export class LayoutComponent extends CleanUpComponent implements OnInit, OnDestroy {
  /** we'll use this flag to show/hide the rde form grey header */
  showRdeFormHeader = false;

  /** flag used to hide patient header for page with no patient data requirements */
  hidePatientHeader = false;

  /** array of subscriptions */
  subs: Subscription[] = [];

  private sidebarPrevEnabled: boolean = false;

  public commentsEnabled: boolean = false;

  public documentEnabled: boolean = false;

  public crossTabEnabled: boolean = false;

  public reassignedReviewsEnabled: boolean = false;

  public assignmentRulesEnabled: boolean = false;

  public workAssignmentEnabled: boolean = false;

  private scheduleEnabled: boolean = false;

  private messageBoardEnabled: boolean = false;

  public moveEncounterEnabled: boolean = false;

  /** Change Encounter Facility's docked panel (task 18.28) — the same Favorites arbitration as
   *  `moveEncounterEnabled`, tracked separately because the two panels are owned by two different tabs
   *  and each has its own close-request channel. */
  public encFacilityChangeEnabled: boolean = false;

  public displayJobsSessionPanelEnabled: boolean = false;
  public interQualEnabled: boolean = false;

  private smartrackDefinitionEnabled: boolean = false;
  public commentTemplateEnabled: boolean = false;

  private pendingFavouritesOpen: boolean = false;

  public isQualityManagementRoute: boolean = false;

  public isQualityReviewRoute: boolean = false;

  public isHCMRoute: boolean = false;

  /** Workers Compensation form route. Like the QM/QR/HCM flags above, this trims the open document
   *  sidebar's height so it lines up with the form's taller two-row footer (AB#1711053 issue 2). */
  public isWorkersCompRoute: boolean = false;

  /** constructor for the layout component
   * @param authenticationService is the authentication service used for user information and authentication
   * @param patientService is the patient service used for the Patient Header
   * @param rdeService is the RDE Service used to manage core RDE functionality
   * @param commonProperties is the instance of commonProperties
   */
  constructor(
    public authenticationService: AuthenticationService,
    private patientService: PatientService,
    public rdeService: RdeService,
    private commonProperties: CommonPropertiesService,
    private router: Router,
    private dictService: DictionaryService,
    private sidebarCommentService: SidebarCommentsService,
    private coreService: CoreService
  ) {
    super();
  }

  /** ngOnInit checks for the body width and sets the open or closed status for the sidebar */
  ngOnInit() {
    setTimeout(() => {
      if (
        this.authenticationService?.isAppModeRDE() ||
        this.authenticationService?.isAppModeFOCUSRDE() ||
        (!this.commonProperties.getShowFavorites() && !this.commonProperties.getShowReminderNotes()) ||
        document.documentElement.clientWidth < 968
      ) {
        this.authenticationService.setSideBarState(false, false);
      } else {
        this.authenticationService.updateSideBarState();
      }
    }, 10);

    this.rdeService.notifyFormHeader.subscribe((selectedForm) => {
      this.showRdeFormHeader = selectedForm;
      if (selectedForm) {
        this.authenticationService.setSideBarState(false, false);
      }
    });

    this.subSink.sink = this.router.events.subscribe((e) => {
      if (e instanceof NavigationEnd) {
        this.hidePatientHeader = e.url.includes('/formdefinition/')
          || e.url.includes('/documentlist/')
          || e.url.includes('/commentsTemplateDefinition/')
          || e.url.includes('/qm-review-templates')
          || e.url.includes('/blood-review-templates');
      }
    });
    this.sidebarPrevEnabled = this.authenticationService.getSideBarState();
    /*
     * `distinctUntilChanged()` on every one of these eight status pipes below is load-bearing, not
     * tidiness. Each panel's owning component mirrors its own `panelOpen` signal into its
     * `BehaviorSubject` from its constructor via an `effect()`. In a tabset that keeps every tab's
     * component alive (e.g. Patient Data Management's `sympl-tabs`, which never destroys an inactive
     * tab, only hides it), returning to the page after leaving it reconstructs the WHOLE tab tree, and
     * every sibling tab's effect fires its own first run — including tabs the user never opened this
     * visit, whose `panelOpen` is still `false`. Without this operator, that `false` re-announcement was
     * treated identically to a real "this panel just closed" transition, running the reopen-Favorites
     * branch below even though nothing had actually been open — reproduced live as Favorites and a
     * docked panel (e.g. Change Encounter Facility's) both rendering at once after a navigate-away-and
     * -back. Filtering to genuine transitions here is what "only one panel at a time" actually requires;
     * every branch below already assumed it and is unaffected by a value that hasn't changed.
     */
    this.subSink.sink = this.sidebarCommentService
      ?.getCommentSidebarStatus()
      ?.pipe(
        distinctUntilChanged(),
        map((status: boolean) => {
          this.commentsEnabled = status;
          if (!status && !this.sidebarPrevEnabled) {
            this.authenticationService.setSideBarState(false, false);
            this.sidebarPrevEnabled = false;
          } else {
            this.authenticationService.setSideBarState(true, false);
            this.sidebarPrevEnabled = (status && this.sidebarPrevEnabled) || (!status && this.sidebarPrevEnabled);
          }
          return status;
        })
      )
      .subscribe();

    this.subSink.sink = this.sidebarCommentService
      ?.getDocumentSidebarStatus()
      ?.pipe(
        distinctUntilChanged(),
        map((status: boolean) => {
          this.documentEnabled = status;
          if (!status && !this.sidebarPrevEnabled) {
            this.authenticationService.setSideBarState(false, false);
            this.sidebarPrevEnabled = false;
          } else {
            this.authenticationService.setSideBarState(true, false);
            this.sidebarPrevEnabled = (status && this.sidebarPrevEnabled) || (!status && this.sidebarPrevEnabled);
          }
          return status;
        })
      )
      .subscribe();

    this.subSink.sink = this.sidebarCommentService
      ?.getAssignmentRulesSidebarStatus()
      ?.pipe(
        map((status: boolean) => {
          this.assignmentRulesEnabled = status;
          if (!status && !this.sidebarPrevEnabled) {
            this.authenticationService.setSideBarState(false, false);
            this.sidebarPrevEnabled = false;
          } else {
            this.authenticationService.setSideBarState(true, false);
            this.sidebarPrevEnabled = (status && this.sidebarPrevEnabled) || (!status && this.sidebarPrevEnabled);
          }
          return status;
        })
      )
      .subscribe();

    this.subSink.sink = this.sidebarCommentService
      ?.getWorkAssignmentSidebarStatus()
      ?.pipe(
        map((status: boolean) => {
          this.workAssignmentEnabled = status;
          if (!status && !this.sidebarPrevEnabled) {
            this.authenticationService.setSideBarState(false, false);
            this.sidebarPrevEnabled = false;
          } else {
            this.authenticationService.setSideBarState(true, false);
            this.sidebarPrevEnabled = (status && this.sidebarPrevEnabled) || (!status && this.sidebarPrevEnabled);
          }
          return status;
        })
      )
      .subscribe();

    this.subSink.sink = this.sidebarCommentService
      ?.getCrossTabSidebarStatus()
      ?.pipe(
        distinctUntilChanged(),
        map((status: boolean) => {
          this.crossTabEnabled = status;

          if (status) {
            // When crosstab opens, close the favourites bar if it's open
            if (this.authenticationService.getSideBarState()) {
              this.authenticationService.setSideBarState(false, false);
              this.sidebarPrevEnabled = false;
            }
          } else {
            // When crosstab closes after favourites toggler click, open the favourites bar
            if (this.pendingFavouritesOpen) {
              this.pendingFavouritesOpen = false;
              this.sidebarPrevEnabled = true;
              this.authenticationService.setSideBarState(true, false);
            } else if (!this.sidebarPrevEnabled) {
              // Only close favourites if it wasn't previously enabled
              this.authenticationService.setSideBarState(false, false);
            }
          }
          return status;
        })
      )
      .subscribe();

    this.subSink.sink = this.sidebarCommentService
      ?.getScheduleSidebarStatus()
      ?.pipe(
        distinctUntilChanged(),
        map((status: boolean) => {
          this.scheduleEnabled = status;

          if (status) {
            if (this.authenticationService.getSideBarState()) {
              this.authenticationService.setSideBarState(false, false);
              this.sidebarPrevEnabled = false;
            }
          } else {
            if (this.pendingFavouritesOpen) {
              this.pendingFavouritesOpen = false;
              this.sidebarPrevEnabled = true;
              this.authenticationService.setSideBarState(true, false);
            } else if (!this.sidebarPrevEnabled) {
              this.authenticationService.setSideBarState(false, false);
            }
          }
          return status;
        })
      )
      .subscribe();

    // InterQual now renders inside the same shared app-sidebar `.side-bar` column Comments/
    // Document use, so it needs their exact open/close shape - the previous version only ever
    // closed the favourites bar on open, never actually opened `.side-bar` (getSideBarState()
    // stayed false, so `.side-bar` stayed [hidden]), which is why the panel had nowhere correct
    // to render before it was moved out of quality-management.component's own local layout.
    this.subSink.sink = this.sidebarCommentService
      ?.getInterQualSidebarStatus()
      ?.pipe(
        map((status: boolean) => {
          this.interQualEnabled = status;
          if (!status) {
            // When InterQual closes after a favourites toggler click, open the favourites bar -
            // same handoff crossTab/schedule use above, so switching to Favorites while InterQual
            // is open doesn't just collapse the whole sidebar with nothing to show.
            if (this.pendingFavouritesOpen) {
              this.pendingFavouritesOpen = false;
              this.sidebarPrevEnabled = true;
              this.authenticationService.setSideBarState(true, false);
            } else if (!this.sidebarPrevEnabled) {
              this.authenticationService.setSideBarState(false, false);
            }
          } else {
            this.authenticationService.setSideBarState(true, false);
            this.sidebarPrevEnabled = (status && this.sidebarPrevEnabled) || (!status && this.sidebarPrevEnabled);
          }
          return status;
        })
      )
      .subscribe();

    // Indicator Definition's Settings/Summary panel renders in the same shared `.side-bar` column
    // as Comments/Document, so it uses their exact open/close shape (see getDocumentSidebarStatus()
    // above) rather than the crossTab/schedule `pendingFavouritesOpen` handoff: the favourites
    // toggler opens the bar up front, so `!status && !sidebarPrevEnabled` is already false by the
    // time the panel reports closed and the bar stays open with Favorites in it.
    this.subSink.sink = this.sidebarCommentService
      ?.getSmarTrackDefinitionSidebarStatus()
      ?.pipe(
        map((status: boolean) => {
          this.smartrackDefinitionEnabled = status;
          if (!status && !this.sidebarPrevEnabled) {
            this.authenticationService.setSideBarState(false, false);
            this.sidebarPrevEnabled = false;
          } else {
            this.authenticationService.setSideBarState(true, false);
            this.sidebarPrevEnabled = (status && this.sidebarPrevEnabled) || (!status && this.sidebarPrevEnabled);
          }
          return status;
        })
      )
      .subscribe();

    this.subSink.sink = this.sidebarCommentService
      ?.getMoveEncounterSidebarStatus()
      ?.pipe(
        distinctUntilChanged(),
        map((status: boolean) => {
          this.moveEncounterEnabled = status;

          if (status) {
            // When Move Encounter's panel opens, close the favourites bar if it's open — but, unlike
            // the old code here, don't clear `sidebarPrevEnabled`. This panel has its own close
            // affordance (Cancel/X) independent of the favourites toggler, so closing it is not
            // guaranteed to route through the `pendingFavouritesOpen` toggler-click flow below — losing
            // this memory left Favorites stuck closed after such a close, in every module, until the
            // toggler was clicked again.
            if (this.authenticationService.getSideBarState()) {
              this.authenticationService.setSideBarState(false, false);
            }
          } else {
            // When it closes after favourites toggler click, open the favourites bar
            if (this.pendingFavouritesOpen) {
              this.pendingFavouritesOpen = false;
              this.sidebarPrevEnabled = true;
              this.authenticationService.setSideBarState(true, false);
            } else if (!this.sidebarPrevEnabled) {
              // Only close favourites if it wasn't previously enabled
              this.authenticationService.setSideBarState(false, false);
            } else {
              // Panel closed on its own (Cancel/X), not via the toggler — Favorites was open before
              // this panel took over the sidebar, so it reopens now, matching the comment/document
              // sidebars' own-close behavior.
              this.authenticationService.setSideBarState(true, false);
            }
          }
          return status;
        })
      )
      .subscribe();

    this.subSink.sink = this.sidebarCommentService
      ?.getEncFacilityChangeSidebarStatus()
      ?.pipe(
        distinctUntilChanged(),
        map((status: boolean) => {
          this.encFacilityChangeEnabled = status;

          if (status) {
            // Same rule as Move Encounter's panel: opening force-closes Favorites without clearing
            // `sidebarPrevEnabled`, because this panel has its own close affordances (the panel ✕, the
            // page footer's Cancel, switching tab, leaving the page) that do not route through the
            // favourites-toggler flow below. Clearing the memory here is what left Favorites stuck
            // closed on the sibling panel.
            if (this.authenticationService.getSideBarState()) {
              this.authenticationService.setSideBarState(false, false);
            }
          } else {
            // Closed by the favourites toggler — hand the sidebar back to Favorites.
            if (this.pendingFavouritesOpen) {
              this.pendingFavouritesOpen = false;
              this.sidebarPrevEnabled = true;
              this.authenticationService.setSideBarState(true, false);
            } else if (!this.sidebarPrevEnabled) {
              // Favorites wasn't open before this panel took over — keep it closed.
              this.authenticationService.setSideBarState(false, false);
            } else {
              // Panel closed on its own (✕ / Cancel / tab switch), not via the toggler — Favorites was
              // open beforehand, so it reopens now.
              this.authenticationService.setSideBarState(true, false);
            }
          }
          return status;
        })
      )
      .subscribe();

    this.subSink.sink = this.sidebarCommentService
      ?.getDisplayJobsSessionSidebarStatus()
      ?.pipe(
        distinctUntilChanged(),
        map((status: boolean) => {
          this.displayJobsSessionPanelEnabled = status;

          if (status) {
            // Same rule as Move Encounter: opening the session panel closes Favorites if it was open,
            // without clearing `sidebarPrevEnabled` — this panel has its own close affordance (the
            // panel's own ✕) independent of the favourites toggler.
            if (this.authenticationService.getSideBarState()) {
              this.authenticationService.setSideBarState(false, false);
            }
          } else {
            // When it closes after favourites toggler click, open the favourites bar
            if (this.pendingFavouritesOpen) {
              this.pendingFavouritesOpen = false;
              this.sidebarPrevEnabled = true;
              this.authenticationService.setSideBarState(true, false);
            } else if (!this.sidebarPrevEnabled) {
              // Only close favourites if it wasn't previously enabled
              this.authenticationService.setSideBarState(false, false);
            } else {
              // Panel closed on its own (its own ✕, or session cleared), not via the toggler —
              // Favorites was open before this panel took over the sidebar, so it reopens now.
              this.authenticationService.setSideBarState(true, false);
            }
          }
          return status;
        })
      )
      .subscribe();

    this.subSink.sink = this.sidebarCommentService
      ?.getMessageBoardSidebarStatus()
      ?.pipe(
        distinctUntilChanged(),
        map((status: boolean) => {
          this.messageBoardEnabled = status;
          if (!status && !this.sidebarPrevEnabled) {
            this.authenticationService.setSideBarState(false, false);
            this.sidebarPrevEnabled = false;
          } else {
            this.authenticationService.setSideBarState(true, false);
            this.sidebarPrevEnabled = (status && this.sidebarPrevEnabled) || (!status && this.sidebarPrevEnabled);
          }
          return status;
        })
      )
      .subscribe();

    // Comment Template sidebar (HCM, QM, Blood Review Templates)
    this.subSink.sink = this.sidebarCommentService
      ?.getCommentTemplateSidebarStatus()
      ?.pipe(
        map((status: boolean) => {
          this.commentTemplateEnabled = status;
          if (!status && !this.sidebarPrevEnabled) {
            this.authenticationService.setSideBarState(false, false);
            this.sidebarPrevEnabled = false;
          } else {
            this.authenticationService.setSideBarState(true, false);
            this.sidebarPrevEnabled = (status && this.sidebarPrevEnabled) || (!status && this.sidebarPrevEnabled);
          }
          return status;
        })
      )
      .subscribe();

    this.updateRouteFlags();

    this.subSink.add(
      this.router.events.subscribe((event) => {
        if (event instanceof NavigationEnd) {
          this.updateRouteFlags();
        }
      })
    );
  }

  private updateRouteFlags(): void {
    // Drug Therapy moved from /qualitymanagement to /clinicaldatamanagement — keep it on the
    // same sidebar-height treatment it had under the QM prefix.
    this.isQualityManagementRoute =
      this.router.url.includes('qualitymanagement') || this.router.url.includes('drug-therapy');
    this.isQualityReviewRoute = this.router.url.includes('qualityreview');
    this.isHCMRoute =
      this.router.url.includes('avoidable-denied') ||
      this.router.url.includes('concurrentreview') ||
      this.router.url.includes('certification') ||
      this.router.url.includes('discharge-planning') ||
      this.router.url.includes('support-services');
    this.isWorkersCompRoute = this.router.url.includes('workers-compensation');
  }

  /** used to unsubscribe listeners */
  ngOnDestroy() {
    this.rdeService.notifyFormHeader.unsubscribe();
    super.ngOnDestroy();
    this.subSink.unsubscribe();
  }

  /** resize form is a dummy call, but causes the DOM to be updated when called. */
  resizeForm() {
    // Do Nothing
  }

  /** isAuthenticated tells whether or not the application is authenticated
   * @return boolean flag to determine if the application is authenticated
   */
  isAuthenticated() {
    return this.authenticationService.isAuthenticated();
  }

  isDocumentViewerActive(): boolean {
    return this.router.url.includes('document-viewer');
  }

  isPDFViewerActive(): boolean {
    return this.router?.url?.includes('pdf-viewer');
  }

  /** isPatientSelected tells whether or not a patient is currently selected
   * @return boolean flag which tells whether or not there's an active patient in the patient header
   */
  isPatientSelected() {
    return this.authenticationService.isAuthenticated() && this.patientService.isPatientSelected();
  }

  /** toggleSideNav toggles the state of the sidebar (collapsed or expanded) */
  toggleSideNav() {
    this.authenticationService.setSideBarState(!this.authenticationService.getSideBarState(), true);
  }

  /** onSidebarTogglerClicked calls the toggleSideNav
   * @param event is the event which is sent in when the sidebar is toggled, currently doing nothing with this.
   */
  onSidebarTogglerClicked() {
    if (this.commentsEnabled) {
      if (!this.sidebarPrevEnabled) {
        this.sidebarPrevEnabled = true;
        this.authenticationService.setSideBarState(true, false);
      }
      this.sidebarCommentService.setCommentSidebarStatus(false);
    } else if (this.documentEnabled) {
      if (!this.sidebarPrevEnabled) {
        this.sidebarPrevEnabled = true;
        this.authenticationService.setSideBarState(true, false);
      }
      this.sidebarCommentService.setDocumentSidebarStatus(false);
    } else if (this.reassignedReviewsEnabled) {
      if (!this.sidebarPrevEnabled) {
        this.sidebarPrevEnabled = true;
        this.authenticationService.setSideBarState(true, false);
      }
      // this.sidebarCommentService.setReassignedReviewsSidebarStatus(false);
    } else if (this.assignmentRulesEnabled) {
      if (!this.sidebarPrevEnabled) {
        this.sidebarPrevEnabled = true;
        this.authenticationService.setSideBarState(true, false);
      }
      this.sidebarCommentService.setAssignmentRulesSidebarStatus(false);
    } else if (this.workAssignmentEnabled) {
      if (!this.sidebarPrevEnabled) {
        this.sidebarPrevEnabled = true;
        this.authenticationService.setSideBarState(true, false);
      }
      this.sidebarCommentService.setWorkAssignmentSidebarStatus(false);
    } else if (this.crossTabEnabled) {
      this.pendingFavouritesOpen = true;
      this.sidebarCommentService.requestCloseCrossTabSidebar();
    } else if (this.scheduleEnabled) {
      this.pendingFavouritesOpen = true;
      this.sidebarCommentService.requestCloseScheduleSidebar();
    } else if (this.interQualEnabled) {
      // Same handoff as crossTab/schedule above: request InterQual to close, then open favourites
      // once it actually has (see the getInterQualSidebarStatus() subscription). header.component.ts's
      // sidebarTogglerChange() already blocks getting here at all while InterQualComments is
      // invalid, so this close is always safe to issue directly.
      this.pendingFavouritesOpen = true;
      this.sidebarCommentService.setInterQualSidebarStatus(false);
    } else if (this.messageBoardEnabled) {
      if (!this.sidebarPrevEnabled) {
        this.sidebarPrevEnabled = true;
        this.authenticationService.setSideBarState(true, false);
      }
      this.sidebarCommentService.setMessageBoardSidebarStatus(false);
    } else if (this.moveEncounterEnabled) {
      this.pendingFavouritesOpen = true;
      this.sidebarCommentService.requestCloseMoveEncounterSidebar();
    } else if (this.encFacilityChangeEnabled) {
      // A *request*, not a hide: the panel holds an encounter record lock it must release before it goes.
      this.pendingFavouritesOpen = true;
      this.sidebarCommentService.requestCloseEncFacilityChangeSidebar();
    } else if (this.displayJobsSessionPanelEnabled) {
      this.pendingFavouritesOpen = true;
      this.sidebarCommentService.requestCloseDisplayJobsSessionSidebar();
    } else if (this.commentTemplateEnabled) {
      // Comment Template sidebar (HCM, QM, Blood Review Templates) - same pattern as comments/documents
      if (!this.sidebarPrevEnabled) {
        this.sidebarPrevEnabled = true;
        this.authenticationService.setSideBarState(true, false);
      }
      this.sidebarCommentService.setCommentTemplateSidebarStatus(false);
    } else if (this.smartrackDefinitionEnabled) {
      // Same shape as the Comments/Document branches above: open the bar first, then close the
      // panel, so Favorites is showing on the very first click. Routed through the editor's own
      // 'close' action (the same one the sidebar X button raises) because the editor owns
      // settingsOpen/sidebarShown - flipping the service flag from here would hide the panel while
      // the editor still believed it was open, so its valueChanges -> refreshSidebar() would keep
      // pushing details back into the sidebar.
      if (!this.sidebarPrevEnabled) {
        this.sidebarPrevEnabled = true;
        this.authenticationService.setSideBarState(true, false);
      }
      this.sidebarCommentService.requestSmarTrackDefinitionAction({ type: 'close' });
    } else {
      this.toggleSideNav();
      this.sidebarPrevEnabled = !this.sidebarPrevEnabled;
    }
  }

  layoutTextFocusOut() {
    this.dictService.focusOutObsMethod(false);
  }
}
