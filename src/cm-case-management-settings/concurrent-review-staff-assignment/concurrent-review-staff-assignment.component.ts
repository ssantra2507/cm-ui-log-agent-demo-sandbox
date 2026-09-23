import {
  AfterViewInit,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DoCheck,
  ElementRef,
  HostListener,
  inject,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { MidasFunctions } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CanComponentDeactivate } from 'src/cm-core/guards/canDeactivate.guard';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { OpenitemsService } from 'src/cm-services/public-api';
import { PillEntity } from 'src/cm-model/core';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { PatientService } from 'src/cm-services/core/patient.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { Observable, Subject } from 'rxjs';
import { take } from 'rxjs/operators';
import {
  AssignmentDefinitionStorageEntity,
  StaffWorkAssignmentDefinitionComponent,
} from './staff-work-assignment-definition/staff-work-assignment-definition.component';
import {
  StaffWorkAssignmentComponent,
  StaffWorkAssignmentStorageEntity,
  WORK_ASSIGNMENT_STORAGE_KEY,
} from './staff-work-assignment/staff-work-assignment.component';
import {
  PendingReviewsStorageEntity,
  StaffWorklistPendingReviewsComponent,
} from './staff-worklist-pending-reviews/staff-worklist-pending-reviews.component';
import {
  ReassignmentProcessingStorageEntity,
  StaffWorklistReassignmentProcessingComponent,
} from './staff-worklist-reassignment-processing/staff-worklist-reassignment-processing.component';
import { StaffWorklistRescheduleReviewsComponent } from './staff-worklist-reschedule-reviews/staff-worklist-reschedule-reviews.component';

/** Security flags for the screen's tabs, keyed by tab. */
export interface ConcurrentReviewTabAccess {
  pendingReviews: boolean;
  rescheduleReviews: boolean;
  workAssignment: boolean;
  reassignmentProcessing: boolean;
  assignmentDefinition: boolean;
}

export interface ConcurrentReviewStaffAssignmentStorageEntity extends PillEntity {
  Title: string;
  /** Tab the user was last on, so the pill re-opens where it was left. */
  activeTab?: string;
  /** Pending Reviews tab state, including any unsaved reviewer edits. */
  pendingReviews?: PendingReviewsStorageEntity;
  /** Reassignment Processing tab state: the queued reviewers and the results of any run. */
  reassignmentProcessing?: ReassignmentProcessingStorageEntity;
  /** Work Assignment tab state: the employee grid, the employee open, and any unsaved rule edits. */
  workAssignment?: StaffWorkAssignmentStorageEntity;
  /** Assignment Definition tab state: the facility grid and the facility its drawer was open on. */
  assignmentDefinition?: AssignmentDefinitionStorageEntity;
}

@Component({
  selector: 'cm-concurrent-review-staff-assignment',
  templateUrl: './concurrent-review-staff-assignment.component.html',
  styleUrls: ['./concurrent-review-staff-assignment.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [
    CommonModule,
    CmCoreModule,
    StaffWorkAssignmentDefinitionComponent,
    StaffWorkAssignmentComponent,
    StaffWorklistPendingReviewsComponent,
    StaffWorklistReassignmentProcessingComponent,
    StaffWorklistRescheduleReviewsComponent,
  ],
})
export class ConcurrentReviewStaffAssignmentComponent
  extends OpenComponent<ConcurrentReviewStaffAssignmentStorageEntity>
  implements OnInit, AfterViewInit, OnDestroy, DoCheck, CanComponentDeactivate
{
  title: string = 'Concurrent Review Staff Assignment';

  private readonly helpService = inject(HelpService);

  /**
   * Ref to the `sympl-tabs` host. Opening a side drawer (Assignment Rules, Work Assignment, ...)
   * shrinks this element's container, and sympl-tabs only reacts to that by revealing its own
   * forward-scroll chevron - it does not keep the currently selected tab in view, so a resize can
   * leave "Assignment Definition" (the last tab, and the one that triggers the widest drawers)
   * sitting behind that chevron instead of visible. See `scrollActiveTabIntoView`.
   */
  @ViewChild('crsaTabs') private tabsHost?: ElementRef<HTMLElement>;
  private tabsResizeObserver?: ResizeObserver;

  /**
   * Name shown on the footer pill. Kept shorter than the screen title: the pill's name row is clipped
   * to the space left by the close and unsaved-changes icons, so the full title runs into them. The
   * tab the user is on carries the rest of the context on the pill's second row.
   */
  private readonly pillName = 'CR Staff Assignment';

  functionCode: MidasFunctions;

  /** Last dirty state pushed to the pill, so the flag is only written when it actually changes. */
  private pillIsDirty = false;

  /**
   * Set once the pill is on its way out. `cancelForm()` purges the stored state, so the save on
   * destroy has to be skipped afterwards or the pill would be written back after being closed.
   */
  private isClosing = false;

  /** Modal reference for the unsaved changes warning dialog. */
  private saveWarningRef: BsModalRef;

  /** Subscription for the cancel modal close event. */
  private cancelSubscription;

  /**
   * Pending Reviews state read back from session storage. Kept here so it is written out again even
   * when the tab was never rendered on this visit.
   */
  private cachedPendingReviews: PendingReviewsStorageEntity;

  /**
   * Reassignment Processing state read back from session storage. Kept here so it is written out again even
   * when the tab was never rendered on this visit.
   */
  private cachedReassignmentProcessing: ReassignmentProcessingStorageEntity;

  /**
   * Work Assignment state read back from session storage. Kept here so it is written out again even
   * when the tab was never rendered on this visit.
   */
  private cachedWorkAssignment: StaffWorkAssignmentStorageEntity;

  /**
   * Assignment Definition state read back from session storage. Kept here so it is written out again even
   * when the tab was never rendered on this visit.
   */
  private cachedAssignmentDefinition: AssignmentDefinitionStorageEntity;

  /** Handle for the deferred hand-off of stored state to the tabs, cleared if the pill closes first. */
  private restoreTimerId: ReturnType<typeof setTimeout> = null;

  /** Per-tab security access. A tab is only rendered/selectable when its code is granted. */
  public tabAccess: ConcurrentReviewTabAccess = {
    pendingReviews: false,
    rescheduleReviews: false,
    workAssignment: false,
    reassignmentProcessing: false,
    assignmentDefinition: false,
  };

  /** Tab names in display order, paired with the access flag that grants each one. */
  private readonly tabOrder: { name: string; access: keyof ConcurrentReviewTabAccess }[] = [
    { name: 'Pending Reviews', access: 'pendingReviews' },
    { name: 'Reschedule Reviews', access: 'rescheduleReviews' },
    { name: 'Work Assignment', access: 'workAssignment' },
    { name: 'Reassignment Processing', access: 'reassignmentProcessing' },
    { name: 'Assignment Definition', access: 'assignmentDefinition' },
  ];

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService,
    sessionStorage: SessionStorageService,
    private route: ActivatedRoute,
    private patientService: PatientService,
    private sidebarCommentsService: SidebarCommentsService,
    private authenticationService: AuthenticationService
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);
  }

  private hasAccess(code: MidasFunctions): boolean {
    return this.authenticationService.hasFunctionOrWorklistFunctionSecurity(code, true, false, false, false);
  }

  private setTabAccess(): void {
    this.tabAccess.pendingReviews = this.hasAccess('URP' as MidasFunctions);
    this.tabAccess.rescheduleReviews = this.hasAccess('URPR' as MidasFunctions);
    this.tabAccess.workAssignment = this.hasAccess('URS' as MidasFunctions);
    this.tabAccess.reassignmentProcessing = this.hasAccess('URSR' as MidasFunctions);
    this.tabAccess.assignmentDefinition = this.hasAccess('URSD' as MidasFunctions);

    // Pick the first accessible tab as the default active tab
    const firstAccessible = this.tabOrder.find((tab) => this.tabAccess[tab.access]);
    if (firstAccessible) {
      this.activeTab = firstAccessible.name;
    }
  }

  /** isTabAccessible - whether the named tab is granted to this user. */
  private isTabAccessible(tabName: string): boolean {
    const tab = this.tabOrder.find((t) => t.name === tabName);
    return tab ? this.tabAccess[tab.access] : false;
  }

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;

    this.setTabAccess();

    const moduleFunction = CMFunctionsTree.ConcurrentReviewStaffAssignment;
    const pillKey = moduleFunction.GetPillKey(this.functionCode, 0);
    const routeParams = moduleFunction.GetRouteParams(moduleFunction.DefaultRoute, this.functionCode, 0);
        this.patientService.clearPatient();


    const foundPill = this.getOrInitializePill({
      Name: this.pillName,
      Description: this.activeTab,
      Route: routeParams.join('/'),
      componentKey: pillKey,
    });

    if (foundPill) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.assignDataFromStorage(storedData);
      }
    }
    // The name is also pushed here so a pill restored from an earlier session picks up the short form.
    this.updateMyFooter({ name: this.pillName, description: this.activeTab });

    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm();
      }
    });
  }

  ngAfterViewInit(): void {
    if (typeof ResizeObserver === 'undefined' || !this.tabsHost) {
      return;
    }
    this.tabsResizeObserver = new ResizeObserver(() => this.scrollActiveTabIntoView());
    this.tabsResizeObserver.observe(this.tabsHost.nativeElement);
  }

  /** Keeps the selected tab visible whenever the tab bar's container is resized (e.g. a drawer opens). */
  private scrollActiveTabIntoView(): void {
    const selected = this.tabsHost?.nativeElement.querySelector<HTMLElement>('.sympl-tab__header--selected');
    selected?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }

  @ViewChild(StaffWorklistPendingReviewsComponent)
  pendingReviews: StaffWorklistPendingReviewsComponent;

  @ViewChild(StaffWorklistRescheduleReviewsComponent)
  rescheduleReviews: StaffWorklistRescheduleReviewsComponent;

  /** saveDisabled - disables Save / Save & close until the active tab has unsaved changes it considers complete */
  get saveDisabled(): boolean {
    if (this.activeTab === 'Pending Reviews') {
      return this.pendingReviews?.saveDisabled() ?? true;
    }
    if (this.activeTab === 'Reschedule Reviews') {
      return this.rescheduleReviews?.saveDisabled() ?? true;
    }
    if (this.activeTab === 'Work Assignment') {
      return this.workAssignment?.saveDisabled ?? true;
    }
    if (this.activeTab === 'Assignment Definition') {
      // Save stays open in both of this tab's modes — except while the record is locked by another user
      // and forced read-only, when there is nothing this tab may write.
      //
      // The assignment-field screens are deliberately not gated on their dirty state: an assignment left
      // with a dropdown unanswered is not an edit those screens can see, and the click is what reports
      // those fields as "Required". The tab decides for itself whether there is anything to write, and a
      // Save with nothing to write does nothing. Per-facility rules track their dirty state in the rules
      // sidebar, which is only flushed on save, so that mode has never been gated here either.
      return this.definitionComponent?.isInquiryMode ?? false;
    }
    return false;
  }

  /**
   * hasUnsavedChanges - true while any tab is holding edits that have not been written yet. Each tab is
   * read through a signal that only a user edit can raise, the way ModuleComponent reads `theForm.dirty`
   * for the form modules. A tab's `saveDisabled` is deliberately not used as that signal: it gates the
   * Save button, which can open on an untouched screen (see `saveDisabled` on the Assignment Definition
   * tab, where changing the stored assignment method is a change to write in its own right), and that
   * would put the unsaved-changes icon on the pill before anything had been edited.
   */
  get hasUnsavedChanges(): boolean {
    return (
      (this.pendingReviews?.isDirty ?? false) ||
      (this.rescheduleReviews?.isDirty ?? false) ||
      (this.workAssignment?.isDirty ?? false) ||
      (this.definitionComponent?.isDirty ?? false)
    );
  }

  /**
   * Keeps the pill's unsaved-changes save icon in step with the tabs, the way ModuleComponent does it
   * for form modules. This shell extends OpenComponent, so nothing tracks dirty state for it.
   */
  ngDoCheck(): void {
    const dirty = this.hasUnsavedChanges;
    if (dirty !== this.pillIsDirty) {
      this.pillIsDirty = dirty;
      this.openItemsService.setItemIsDirty(this.footerItemIndex, dirty);
    }
  }

  saveForm(): void {
    if (this.activeTab === 'Assignment Definition') {
      this.definitionComponent?.triggerSave(false);
    } else if (this.activeTab === 'Work Assignment') {
      this.workAssignment?.triggerSave(false);
    } else if (this.activeTab === 'Pending Reviews') {
      this.subSink.sink = this.pendingReviews?.save().subscribe({
        next: () => {
          this.pendingReviews.isDirty = false;
        },
      });
    } else if (this.activeTab === 'Reschedule Reviews') {
      this.subSink.sink = this.rescheduleReviews?.save().subscribe({
        next: () => {
          this.rescheduleReviews.isDirty = false;
        },
      });
    }
  }

  saveAndClose(): void {
    if (this.activeTab === 'Assignment Definition') {
      this.definitionComponent?.triggerSave(true);
      return;
    }
    if (this.activeTab === 'Work Assignment') {
      this.workAssignment?.triggerSave(true);
      return;
    }
    if (this.activeTab === 'Pending Reviews') {
      this.subSink.sink = this.pendingReviews?.save().subscribe({
        next: () => this.closeFormWithoutWarning(),
      });
      return;
    }
    if (this.activeTab === 'Reschedule Reviews') {
      this.subSink.sink = this.rescheduleReviews?.save().subscribe({
        next: () => this.closeFormWithoutWarning(),
      });
      return;
    }
    this.closeFormWithoutWarning();
  }

  /**
   * Saves the active tab's changes and resolves `subject` only once that save genuinely completes,
   * for use by canDeactivate (which must hand the route guard an Observable rather than navigate
   * itself). Mirrors saveAndClose: Assignment Definition/Work Assignment can gate the save on
   * validation or a nested confirmation dialog, so this waits on their saveComplete output instead
   * of assuming a fixed delay is enough.
   */
  private saveThenResolve(subject: Subject<boolean>): void {
    const resolve = (): void => {
      this.isClosing = true;
      subject.next(true);
      subject.complete();
    };
    if (this.activeTab === 'Assignment Definition' && this.definitionComponent) {
      this.subSink.sink = this.definitionComponent.saveComplete.pipe(take(1)).subscribe(resolve);
      this.definitionComponent.triggerSave(true);
    } else if (this.activeTab === 'Work Assignment' && this.workAssignment) {
      this.subSink.sink = this.workAssignment.saveComplete.pipe(take(1)).subscribe(resolve);
      this.workAssignment.triggerSave(true);
    } else if (this.activeTab === 'Pending Reviews') {
      this.subSink.sink = this.pendingReviews?.save().subscribe({ next: resolve });
    } else if (this.activeTab === 'Reschedule Reviews') {
      this.subSink.sink = this.rescheduleReviews?.save().subscribe({ next: resolve });
    } else {
      resolve();
    }
  }

  loadHelpDocument(): void {
    this.helpService.loadHelpDocument('');
  }

  onTabSaveComplete(closeAfterSave: boolean): void {
    if (closeAfterSave) {
      this.closeFormWithoutWarning();
    }
  }

  cancelForm(closeDirtyForm: boolean = false): void {
    // Check if there are unsaved changes and show warning dialog
    if (this.hasUnsavedChanges && !closeDirtyForm) {
      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Unsaved Changes',
          message: 'Would you like to save your changes before closing this page?',
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
            {
              text: 'Discard Changes',
              value: 'Discard',
              buttonType: MessageButtonType.secondary,
              action: MessageAction.save,
            },
            { text: 'Save Changes', value: 'Save', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
        },
        'message-dialog'
      );
      modalOptions.ignoreBackdropClick = true;

      // Open modal only if modal is not yet open
      if ((!this.saveWarningRef || this.saveWarningRef?.content?.formclosed) && this.modalService.getModalsCount() === 0) {
        this.saveWarningRef = this.modalService.show(MessageComponent, modalOptions);
      }

      this.cancelSubscription = this.modalService.onHide.subscribe(() => {
        // Hide if saveWarningRef is still open
        if (this.saveWarningRef) {
          this.saveWarningRef.hide();
          // This particular subscription can be hit multiple times before the page closes, so we need to unsub on call
          if (this.cancelSubscription) {
            this.cancelSubscription.unsubscribe();
          }

          if (this.saveWarningRef?.content?.formsaved) {
            if (this.saveWarningRef.content.value === 'Save') {
              // User selected "Save" in modal - save the active tab's changes, then close only once
              // that save genuinely completes (saveAndClose is wired to each tab's saveComplete output,
              // so this doesn't race ahead of an in-progress save the way a fixed setTimeout did).
              this.saveAndClose();
            } else if (this.saveWarningRef.content.value === 'Discard') {
              // User selected "Discard Changes" in modal
              this.closeFormWithoutWarning();
            }
            // If 'Cancel' was selected, do nothing - just stay on the page
          }
        }
      });
    } else {
      // No unsaved changes or user confirmed to discard, proceed with close
      this.closeFormWithoutWarning();
    }
  }

  /** closeFormWithoutWarning - Actually closes the form without checking for unsaved changes */
  private closeFormWithoutWarning(): void {
    this.isClosing = true;
    this.sidebarCommentsService.setAssignmentRulesSidebarStatus(false);
    this.sidebarCommentsService.setFacilityAssignmentSidebarStatus(false);
    this.sidebarCommentsService.setWorkAssignmentSidebarStatus(false);
    this.sidebarCommentsService.setRescheduleReviewSidebarStatus(false);
    // Each tab also gives its lock back from its own ngOnDestroy, but that only runs once the router
    // finishes navigating away below - releasing both here means the record is freed the moment the
    // pill closes rather than lagging behind the navigation.
    this.definitionComponent?.releaseLock();
    this.workAssignment?.releaseLock();
    // The Work Assignment tab keeps its own restore copy outside this pill's entity, which `purgeSelf`
    // knows nothing about — so it is dropped here too, leaving the next open of the screen empty. Done
    // through the tab when it exists so it also stops its own teardown writing the state back.
    if (this.workAssignment) {
      this.workAssignment.discardStoredState();
    } else {
      this.sessionStorage?.removeItem(WORK_ASSIGNMENT_STORAGE_KEY);
    }
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  /**
   * assignDataFromStorage - restores the pill from its stored entity, handing each tab back the state
   * it saved. Mirrors the pill-entity pattern the ModuleComponent screens use, with the tabs standing
   * in for the form sections.
   */
  protected assignDataFromStorage(storedData: ConcurrentReviewStaffAssignmentStorageEntity): void {
    if (!storedData) {
      return;
    }
    this.title = storedData.Title ?? this.title;
    // A tab the user has since lost access to is not selectable, so fall back to the default.
    if (storedData.activeTab && this.isTabAccessible(storedData.activeTab)) {
      this.activeTab = storedData.activeTab;
    }
    this.cachedPendingReviews = storedData.pendingReviews;
    this.cachedReassignmentProcessing = storedData.reassignmentProcessing;
    this.cachedWorkAssignment = storedData.workAssignment;
    this.cachedAssignmentDefinition = storedData.assignmentDefinition;
    if (
      this.cachedPendingReviews ||
      this.cachedReassignmentProcessing ||
      this.cachedWorkAssignment ||
      this.cachedAssignmentDefinition
    ) {
      // The tabs are view children that do not exist yet, so hand their state over on the next tick.
      this.restoreTimerId = setTimeout(() => {
        this.restoreTimerId = null;
        this.pendingReviews?.assignDataFromStorage(this.cachedPendingReviews);
        this.reassignmentProcessing?.assignDataFromStorage(this.cachedReassignmentProcessing);
        this.workAssignment?.assignDataFromStorage(this.cachedWorkAssignment);
        this.definitionComponent?.assignDataFromStorage(this.cachedAssignmentDefinition);
      });
    }
  }

  protected getDataToStore(): ConcurrentReviewStaffAssignmentStorageEntity {
    return {
      Title: this.title,
      activeTab: this.activeTab,
      // A tab the user has no access to is never rendered, so fall back to what was stored for it.
      pendingReviews: this.pendingReviews?.getDataToStore() ?? this.cachedPendingReviews,
      reassignmentProcessing: this.reassignmentProcessing?.getDataToStore() ?? this.cachedReassignmentProcessing,
      workAssignment: this.workAssignment?.getDataToStore() ?? this.cachedWorkAssignment,
      assignmentDefinition: this.definitionComponent?.getDataToStore() ?? this.cachedAssignmentDefinition,
    };
  }

  /**
   * persistState - writes the pill's state to session storage. Skipped once the pill is closing (the
   * state has already been purged) and when the user is logging out, matching ModuleComponent.
   */
  private persistState(): void {
    if (this.isClosing || !this.authenticationService.isUserLoggedIn()) {
      return;
    }
    this.saveDataToSessionStorage();
  }

  /** A browser refresh destroys the component without a navigation, so state is flushed here too. */
  @HostListener('window:pagehide') pagehideHandler(): void {
    this.persistState();
  }

  override ngOnDestroy(): void {
    if (this.restoreTimerId !== null) {
      clearTimeout(this.restoreTimerId);
      this.restoreTimerId = null;
    }
    this.tabsResizeObserver?.disconnect();

    // Clean up the unsaved changes modal if it's open
    this.saveWarningRef?.hide();
    this.saveWarningRef = null;

    // Unsubscribe from cancel subscription
    if (this.cancelSubscription) {
      this.cancelSubscription.unsubscribe();
    }

    this.persistState();
    super.ngOnDestroy();
  }

  @ViewChild(StaffWorklistReassignmentProcessingComponent)
  reassignmentProcessing: StaffWorklistReassignmentProcessingComponent;

  @ViewChild(StaffWorkAssignmentDefinitionComponent)
  definitionComponent: StaffWorkAssignmentDefinitionComponent;

  @ViewChild(StaffWorkAssignmentComponent)
  workAssignment: StaffWorkAssignmentComponent;

  activeTab = 'Pending Reviews';

  /** Tab the user was on before the current one, so a locked Assignment Definition can send them back. */
  private previousTab = this.activeTab;

  /**
   * Mirrors the Assignment Definition tab's mode, which the `HCM - PRIORITY RULE ASSIGNMENT` site
   * parameter decides, so `saveDisabled` can tell the two apart. Kept as its own field rather than read
   * off `definitionComponent`, because that ViewChild is only resolved after this view is checked.
   */
  assignmentFieldModeActive = false;

  onAssignmentModeChange(priorityRuleAssignment: boolean): void {
    this.assignmentFieldModeActive = !priorityRuleAssignment;
  }

  onTabSelect(tabName: string): void {
    // sympl-tabs re-emits selectedTabWithInfo even when the clicked tab is already active. Without this
    // guard, re-clicking the current tab re-runs the close-other-sidebars/onTabActivated logic below and
    // drops whatever drawer is open on it.
    if (tabName && tabName !== this.activeTab) {
      if (tabName !== 'Assignment Definition') {
        this.sidebarCommentsService.setAssignmentRulesSidebarStatus(false);
        this.sidebarCommentsService.setFacilityAssignmentSidebarStatus(false);
      }
      if (tabName !== 'Work Assignment') {
        this.sidebarCommentsService.setWorkAssignmentSidebarStatus(false);
      }
      if (tabName !== 'Reschedule Reviews') {
        this.sidebarCommentsService.setRescheduleReviewSidebarStatus(false);
      }
      if (tabName === 'Work Assignment') {
        // Its drawer was closed on the way out, and the sidebar only re-reads the details it holds when
        // that status turns back on — so the tab is asked to push them again.
        this.workAssignment?.onTabActivated();
      }
      if (tabName === 'Assignment Definition') {
        // Which of the tab's assignment-field pages applies is stored server-side, so it is re-read on
        // every visit rather than only when the screen first opens.
        this.definitionComponent?.onTabActivated();
      }
      if (tabName === 'Reschedule Reviews') {
        // Covers the pill opening on some other tab: the initial options/cases load was held back in
        // ngOnInit until this tab is actually selected, so it is kicked off here on first visit.
        this.rescheduleReviews?.onTabActivated();
      }
      this.previousTab = this.activeTab;
      this.activeTab = tabName;
      this.updateMyFooter({ description: tabName });
    }
  }

  /**
   * The Assignment Definition tab's Record-is-Locked prompt answered "Cancel" — sends the user back to
   * the tab they were on rather than leaving them sitting on the one they declined to open.
   */
  onDefinitionLockCancelled(): void {
    const target =
      this.previousTab !== 'Assignment Definition' && this.isTabAccessible(this.previousTab)
        ? this.previousTab
        : this.tabOrder.find((tab) => this.tabAccess[tab.access])?.name;
    if (target) {
      this.onTabSelect(target);
    }
  }

  /**
   * canDeactivate - Implements CanComponentDeactivate interface. Called by the route guard when
   * the user tries to navigate away. Returns true if navigation is allowed, false otherwise.
   * If there are unsaved changes, shows a warning dialog and returns an Observable that resolves
   * based on the user's choice.
   */
  canDeactivate(): Observable<boolean> | boolean {
    // If already closing, allow navigation
    if (this.isClosing) {
      return true;
    }

    // If no unsaved changes, allow navigation
    if (!this.hasUnsavedChanges) {
      return true;
    }

    // Show unsaved changes warning and return Observable based on user's choice
    const subject = new Subject<boolean>();

    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Unsaved Changes',
        message: 'Would you like to save your changes before leaving this page?',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
          {
            text: 'Discard Changes',
            value: 'Discard',
            buttonType: MessageButtonType.secondary,
            action: MessageAction.save,
          },
          { text: 'Save Changes', value: 'Save', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    modalOptions.ignoreBackdropClick = true;

    const modalRef = this.modalService.show(MessageComponent, modalOptions);

    this.modalService.onHide.subscribe(() => {
      if (modalRef?.content?.formsaved) {
        if (modalRef.content.value === 'Save') {
          // User selected "Save" - save the changes, then allow navigation only once that save
          // genuinely completes (see saveThenResolve - a fixed setTimeout raced ahead of saves that
          // are gated on validation or a nested confirmation dialog, losing the edits).
          this.saveThenResolve(subject);
        } else if (modalRef.content.value === 'Discard') {
          // User selected "Discard Changes" - allow navigation
          this.isClosing = true;
          subject.next(true);
          subject.complete();
        } else {
          // User selected "Cancel" - block navigation
          subject.next(false);
          subject.complete();
        }
      } else {
        // Modal closed without selection - block navigation
        subject.next(false);
        subject.complete();
      }
    });

    return subject.asObservable();
  }
}
