import {
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  Input,
  NgZone,
  OnDestroy,
  OnInit,
  Output,
  ViewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormArray, FormBuilder, FormGroup, ReactiveFormsModule, ValidationErrors } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { ModalResponseButton, Utilities } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { DictTerm, HCMAssignMethByRules, HCMAssignMethByRulesFacility, HCMAssignMethByRulesRule, HCMService } from 'projects/cm-midas-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { tap } from 'rxjs/operators';
import { catchError, EMPTY, forkJoin, map, of, switchMap } from 'rxjs';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { SharedAssignmentConfigurationComponent } from '../shared-assignment-configuration/shared-assignment-configuration.component';
import {
  FacilityAssignmentDefinitionComponent,
  FacilityAssignmentStorageEntity,
} from '../facility-assignment-definition/facility-assignment-definition.component';

/** Column the facility grid is sorted by. */
export type FacilitySortColumn = 'facility' | 'rules';

/**
 * Tab state handed to the pill for session storage, and read back from it. Restoring the facility the
 * rules drawer was open on brings the drawer back with it, the way the Work Assignment tab restores the
 * employee it had open.
 *
 * The facility is stored as its OID rather than its grid index: the grid is rebuilt from the dictionary
 * and the server on every visit, so an index can point at a different facility by the time the pill is
 * reopened.
 */
export interface AssignmentDefinitionStorageEntity {
  filterText?: string;
  sortColumn?: FacilitySortColumn;
  sortAscending?: boolean;
  currentPage?: number;
  selectedFacilityOID?: number;
  /**
   * The "Multiple Facility Assignments" toggle as the user left it, which may not be what is stored yet.
   * Restoring it is what brings the per-facility grid - and its drawer - back on the side it was left on.
   */
  multipleFacilityAssignments?: boolean;
  /** State of the "Multiple Facility Assignments" grid, when the tab was left on that side. */
  facilityAssignment?: FacilityAssignmentStorageEntity;
}

/** A row of the facility grid. `index` points back into the `Facilities` form array. */
interface FacilityGridRow {
  index: number;
  oid: number;
  name: string;
  ruleCount: number;
}

/** Shape of a facility term returned by the Facility dictionary lookup. */
interface FacilityDictItem {
  OID?: number;
  Name?: string;
  DisplayValue?: string;
  Code?: string;
}

/** Facility dictionary is read unpaged — high enough to cover every facility in a tenant. */
const FACILITY_MAX_TO_RETURN = 10000;

/** Rows shown per page of the facility grid. */
const PAGE_SIZE = 10;

/** Site parameter that decides which of the tab's two modes is in effect. */
const PRIORITY_RULE_ASSIGNMENT_PARAMETER = 'HCM - PRIORITY RULE ASSIGNMENT';

@Component({
  selector: 'cm-staff-work-assignment-definition',
  templateUrl: './staff-work-assignment-definition.component.html',
  styleUrls: ['./staff-work-assignment-definition.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    CmCoreModule,
    SharedAssignmentConfigurationComponent,
    FacilityAssignmentDefinitionComponent,
  ],
})
export class StaffWorkAssignmentDefinitionComponent extends MidasTabComponent<HCMAssignMethByRules> implements OnInit, OnDestroy {
  theForm: FormGroup;

  @Output() saveComplete = new EventEmitter<boolean>();

  /** Emits `priorityRuleAssignment` once the site parameter behind it has been read. */
  @Output() assignmentModeChange = new EventEmitter<boolean>();

  /** Emitted when the user answers "Cancel" on the Record-is-Locked prompt, so the shell can send them back to the tab they came from instead of leaving them stuck on this one. */
  @Output() lockCancelled = new EventEmitter<void>();

  /**
   * Whether this tab is the one currently shown. All tabs in the pill are mounted up front (`sympl-tabs`
   * only toggles which one is visible), so without this the lock check below would run - and pop its
   * "Record is Locked" prompt - the moment the pill opens, even while some other tab is on screen.
   * Loading is deferred until the tab is actually selected; `onTabActivated` covers every visit after.
   */
  @Input() isActive = false;

  /**
   * True: each facility carries its own review-criteria rules (the grid below). False: assignments are
   * defined by encounter field instead, either once for the whole site or once per facility.
   *
   * Set from the `HCM - PRIORITY RULE ASSIGNMENT` site parameter — `Y` for the rules grid, `N` for the
   * assignment fields — so this is an alternative the site chooses between, not a mode the user
   * switches.
   */
  priorityRuleAssignment = true;

  /**
   * Whether the site parameter has been read. The tab renders neither mode until it has, so it cannot
   * open on the rules grid and then swap to the assignment fields once the read comes back.
   */
  assignmentModeResolved = false;

  /**
   * The choice, within the `N` site parameter, between defining assignment fields once for every facility
   * and defining them facility by facility.
   *
   * Opens on whichever side the stored method is on — `MultipleAssignment` from
   * `HCMStaffAssignMethodGet` — and the user can switch from there.
   */
  multipleFacilityAssignments = false;

  /**
   * Whether `HCMStaffAssignMethodGet` has said which side of the toggle the site is stored on. Neither
   * assignment-field screen is rendered until it has, so the tab cannot open on the shared page and swap
   * to the per-facility grid once the read lands.
   */
  assignmentToggleResolved = false;

  /**
   * The selection the last read or save left in place. `multipleFacilityAssignments` is compared against
   * it rather than tracked as a one-way flag, so switching the toggle and switching it back is not a
   * change and does not prompt.
   */
  private savedMultipleFacilityAssignments = false;

  /**
   * Toggle position read back from session storage, held until `readAssignmentToggle` has read the stored
   * one - applying it any earlier would just be overwritten by that read. Null when there is none pending.
   */
  private restoreMultipleFacilityAssignments: boolean | null = null;

  /** The two assignment-field screens, whichever of them the toggle currently has on screen. */
  @ViewChild(SharedAssignmentConfigurationComponent)
  sharedConfiguration: SharedAssignmentConfigurationComponent;

  @ViewChild(FacilityAssignmentDefinitionComponent)
  facilityAssignment: FacilityAssignmentDefinitionComponent;

  selectedFacilityIndex: number | null = null;

  readonly pageSize = PAGE_SIZE;

  filterText = '';

  sortColumn: FacilitySortColumn = 'facility';

  sortAscending = true;

  currentPage = 1;

  private assignmentRulesSidebarEnabled = false;

  /**
   * Set while the tab itself hides the rules drawer on teardown (a pill switch) rather than the user
   * closing it, so the facility stays selected for `getDataToStore` and the drawer comes back on return.
   */
  private suspendingDrawer = false;

  /**
   * Tab state read back from session storage, held until the facility grid this restores onto has
   * actually loaded — restoring the selection any earlier would have nothing to select against.
   */
  private restoreState: AssignmentDefinitionStorageEntity | null = null;

  /**
   * State of the per-facility assignment grid, from the pill's storage entry until that grid is created,
   * and its fallback afterwards: the grid is only mounted on one side of the "Multiple Facility
   * Assignments" toggle, so when the tab is left on the other side this is the only copy there is.
   */
  facilityAssignmentRestoreState: FacilityAssignmentStorageEntity | null = null;

  /** LockID from the API response, required for save */
  private lockID: number = 0;

  /**
   * True once a read comes back with `LockID === 0` — someone else holds the record. Mirrors
   * `ModuleComponent.setInquiryMode`'s `forceInquiry` case: a real lock is never granted with ID 0,
   * so that value means the record was read without one, and the screen is forced read-only instead
   * of silently allowing edits against a lock it never held.
   */
  isInquiryMode = false;

  /** Every facility in the tenant, read once and reused across reloads. */
  private facilityTerms: FacilityDictItem[] = [];

  constructor(
    private fb: FormBuilder,
    private hcmApiService: HCMService,
    private dictionaryService: DictionaryService,
    private coreService: CoreService,
    private toastService: ToastNotificationService,
    private sidebarCommentsService: SidebarCommentsService,
    private authenticationService: AuthenticationService,
    private lockingService: LockingService,
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef,
    modalService: BsModalService
  ) {
    super(modalService);
  }

  ngOnInit(): void {
    this.theForm = this.fb.group({
      Facilities: this.fb.array([]),
    });
    this.registerForAssignmentRulesSidebar();
    // Deferred to `onTabActivated` when this tab is not the one on screen yet - see `isActive`.
    if (this.isActive) {
      this.resolveAssignmentMode();
    }
  }

  override ngOnDestroy(): void {
    this.releaseLock();
    // Leaving the pill is not the user closing the drawer - the selection is kept for getDataToStore.
    this.suspendingDrawer = true;
    this.sidebarCommentsService.setAssignmentRulesSidebarStatus(false);
    super.ngOnDestroy();
  }

  /**
   * Gives back the lock this tab's last read took, if one is still held. Called from `ngOnDestroy`
   * for the ordinary case (the tab itself is torn down), and exposed publicly so the shell can also
   * call it straight away from `cancelForm` when the whole pill is closed, rather than waiting on
   * this component's own destroy to run.
   */
  public releaseLock(): void {
    this.lockingService.removeLock(this.lockID);
    this.lockID = 0;
  }

  get facilitiesFormArray(): FormArray {
    return this.theForm.get('Facilities') as FormArray;
  }

  getFacilitiesControls(): AbstractControl[] {
    return this.facilitiesFormArray.controls;
  }

  /** Every facility as a grid row, in form-array order. */
  get facilityRows(): FacilityGridRow[] {
    return this.facilitiesFormArray.controls.map((control, index) => {
      const facility = control.get('Facility')?.value as DictTerm;
      return {
        index,
        oid: Number(facility?.OID) || 0,
        name: facility?.Name ?? '',
        ruleCount: (control.get('Rules') as FormArray)?.length ?? 0,
      };
    });
  }

  /** Grid rows after the name filter and the active column sort. */
  get filteredFacilityRows(): FacilityGridRow[] {
    const term = this.filterText.trim().toLowerCase();
    const rows = term ? this.facilityRows.filter((row) => row.name.toLowerCase().includes(term)) : this.facilityRows;
    const direction = this.sortAscending ? 1 : -1;
    return [...rows].sort((a, b) => {
      // Facilities with the same rule count stay alphabetical, so the rules sort is stable.
      const comparison =
        this.sortColumn === 'rules' ? a.ruleCount - b.ruleCount || a.name.localeCompare(b.name) : a.name.localeCompare(b.name);
      return comparison * direction;
    });
  }

  get totalCount(): number {
    return this.filteredFacilityRows.length;
  }

  get pagedFacilityRows(): FacilityGridRow[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredFacilityRows.slice(start, start + this.pageSize);
  }

  /** Sort affordance for a column header: direction when active, the both-ways arrow when not. */
  sortIcon(column: FacilitySortColumn): string {
    if (this.sortColumn !== column) {
      return 'si-arrow-up-down';
    }
    return this.sortAscending ? 'si-arrow-up' : 'si-arrow-down';
  }

  /** Sort state for the header's `aria-sort`. */
  sortDirection(column: FacilitySortColumn): string {
    if (this.sortColumn !== column) {
      return 'none';
    }
    return this.sortAscending ? 'ascending' : 'descending';
  }

  toggleSort(column: FacilitySortColumn): void {
    if (this.sortColumn === column) {
      this.sortAscending = !this.sortAscending;
    } else {
      this.sortColumn = column;
      this.sortAscending = true;
    }
    this.currentPage = 1;
  }

  onFilterChange(value: string): void {
    this.ngZone.run(() => {
      this.filterText = value ?? '';
      this.currentPage = 1;
      this.cdr.markForCheck();
    });
  }

  onPageChange(event: CustomEvent<{ page?: number; current?: number }>): void {
    const detail = event?.detail ?? {};
    this.ngZone.run(() => {
      this.currentPage = detail.page ?? detail.current ?? 1;
      this.cdr.markForCheck();
    });
  }

  // ── Assignment mode ─────────────────────────────────────────────────────────

  /** The "Multiple Facility Assignments" toggle, offered only when the site parameter reads `N`. */
  get assignmentToggleVisible(): boolean {
    return this.assignmentModeResolved && !this.priorityRuleAssignment && this.assignmentToggleResolved;
  }

  /** One set of assignment fields for the whole site — the toggle off. */
  get sharedConfigurationVisible(): boolean {
    return this.assignmentToggleVisible && !this.multipleFacilityAssignments;
  }

  /** Assignment fields defined facility by facility — the toggle on. */
  get facilityAssignmentVisible(): boolean {
    return this.assignmentToggleVisible && this.multipleFacilityAssignments;
  }

  /** The per-facility rules grid, shown for every other value of the site parameter. */
  get facilityRulesVisible(): boolean {
    return this.assignmentModeResolved && this.priorityRuleAssignment;
  }

  /**
   * Switches between one shared set of assignment fields and one set per facility. Each side reads its
   * own data when it is rendered, so nothing is loaded for the side that is not on screen.
   */
  onMultipleFacilityAssignmentsChange(event: CustomEvent<boolean> | boolean): void {
    const value = typeof event === 'boolean' ? event : event?.detail;
    // The web component emits outside Angular's zone, so the write is brought back in by hand.
    this.ngZone.run(() => {
      this.multipleFacilityAssignments = !!value;
      if (!this.multipleFacilityAssignments) {
        // The drawer belongs to a single facility's row, so it has nothing to edit once the grid goes.
        this.sidebarCommentsService.setFacilityAssignmentSidebarStatus(false);
        // The grid is about to be destroyed, so its filter/sort/page are kept for when it is switched
        // back on - without the facility, since its drawer was just closed.
        const gridState = this.facilityAssignment?.getDataToStore();
        if (gridState) {
          this.facilityAssignmentRestoreState = { ...gridState, selectedFacilityOID: undefined };
        }
      }
      this.cdr.markForCheck();
    });
  }

  /**
   * Reads the site parameter that picks the tab's mode, then loads what that mode needs — the facility
   * rules are only fetched for the rules grid, since the assignment-field modes have no use for them.
   *
   * Only an explicit `N` gives the assignment fields. A site without the parameter keeps the rules grid,
   * which is what this tab showed before the parameter existed, and is the only one of the modes that
   * can be saved today.
   */
  private resolveAssignmentMode(): void {
    this.subSink.sink = this.coreService.getSiteParameter(PRIORITY_RULE_ASSIGNMENT_PARAMETER).subscribe((parameter) => {
      this.priorityRuleAssignment = String(parameter ?? '').trim().toUpperCase() !== 'N';
      this.assignmentModeResolved = true;

      if (this.priorityRuleAssignment) {
        this.loadAssignMethByRules();
      } else {
        // The rules editor belongs to a single facility, so it has nothing to edit in this mode.
        this.selectedFacilityIndex = null;
        this.sidebarCommentsService.setAssignmentRulesSidebarStatus(false);
        this.readAssignmentToggle();
      }

      this.assignmentModeChange.emit(this.priorityRuleAssignment);
      this.cdr.markForCheck();
    });
  }

  /**
   * Reads which side of the "Multiple Facility Assignments" toggle the stored assignment method is on:
   * `MultipleAssignment` false is one set of assignment fields for the whole site — the shared page —
   * and true is one set per facility.
   *
   * Only the toggle is taken from the read. Each screen fetches the same method again for itself, so
   * neither depends on a value this passed down and both can reload after their own save.
   */
  private readAssignmentToggle(): void {
    this.subSink.sink = this.hcmApiService.hCMStaffAssignMethodGet().subscribe({
      next: (assignMethod) => {
        this.multipleFacilityAssignments = !!assignMethod?.MultipleAssignment;
        this.savedMultipleFacilityAssignments = this.multipleFacilityAssignments;
        this.applyRestoredToggle();
        this.assignmentToggleResolved = true;
        this.cdr.markForCheck();
      },
      error: () => {
        // The shared page is where a site with nothing stored belongs, so a failed read opens on it
        // rather than leaving the tab empty.
        this.applyRestoredToggle();
        this.assignmentToggleResolved = true;
        this.toastService.ErrorToast('Failed to load the assignment configuration', 'Please try again.');
        this.cdr.markForCheck();
      },
    });
  }

  /**
   * Puts the toggle back where the pill was left, once the stored position has been read. Only the
   * current position is replaced: `savedMultipleFacilityAssignments` keeps the stored one, so a toggle
   * left moved but unsaved still reads as a change to save. Setting it before the grid is rendered is
   * what lets the per-facility grid come up with its restore state and reopen its drawer.
   */
  private applyRestoredToggle(): void {
    if (this.restoreMultipleFacilityAssignments === null) {
      return;
    }
    this.multipleFacilityAssignments = this.restoreMultipleFacilityAssignments;
    this.restoreMultipleFacilityAssignments = null;
  }

  /**
   * Called by the tab strip each time Assignment Definition is selected, so the page shown still matches
   * what is stored after time away from the tab — and, for the rules mode, so a lock taken by someone
   * else while the user was on another tab is caught instead of only being checked once at first load.
   *
   * Skipped while the site parameter read is still in flight — that read resolves the mode itself.
   * Also skipped whenever the screen on show has unsaved changes, which a re-read could otherwise swap
   * out from under the user.
   */
  onTabActivated(): void {
    if (!this.assignmentModeResolved) {
      // First time this tab has actually been shown - the load (and its lock check) was held back
      // in `ngOnInit` until now so it isn't run while the pill opened on some other tab.
      this.resolveAssignmentMode();
      return;
    }
    if (this.priorityRuleAssignment) {
      if (!this.theForm.pristine) {
        return;
      }
      this.loadAssignMethByRules();
      return;
    }
    if (this.isDirty) {
      return;
    }
    this.readAssignmentToggle();
  }

  /**
   * Called by the shell when another tab is selected. Like Pending Reviews, switching tabs keeps the
   * grid but not a selection - whichever drawer is open is closed and its facility deselected, so the
   * re-read in `onTabActivated` has no facility to reopen it on. The per-facility grid deselects its
   * own row when its drawer closes.
   */
  onTabDeactivated(): void {
    this.selectedFacilityIndex = null;
    this.sidebarCommentsService.setAssignmentRulesSidebarStatus(false);
    this.sidebarCommentsService.setFacilityAssignmentSidebarStatus(false);
    this.cdr.markForCheck();
  }

  // ── Pill state ──────────────────────────────────────────────────────────────

  /** Tab state for the pill to hand to session storage when it is left. */
  getDataToStore(): AssignmentDefinitionStorageEntity {
    return {
      filterText: this.filterText,
      sortColumn: this.sortColumn,
      sortAscending: this.sortAscending,
      currentPage: this.currentPage,
      selectedFacilityOID: Number(this.selectedFacility?.OID) || undefined,
      // Until the stored position has been read, the one still waiting to be restored is what there is.
      multipleFacilityAssignments: this.assignmentToggleResolved
        ? this.multipleFacilityAssignments
        : this.restoreMultipleFacilityAssignments ?? undefined,
      // The per-facility grid only exists on one side of the toggle; on the other side its own last
      // state is all there is to store back.
      facilityAssignment: this.facilityAssignment?.getDataToStore() ?? this.facilityAssignmentRestoreState ?? undefined,
    };
  }

  /**
   * Hands the tab back its filter, sort, page and — once the facility grid this restores onto has
   * loaded — the facility the rules drawer was open on. The grid is read asynchronously, and only once
   * this tab is actually shown, so a restore arriving first is held in `restoreState` until
   * `loadAssignMethByRules` has something to select against.
   *
   * A drawer can only be open on the active tab, so a selection restored onto an inactive tab is
   * dropped rather than reopened on some later visit - tab switches never bring a drawer back.
   */
  assignDataFromStorage(state: AssignmentDefinitionStorageEntity | undefined): void {
    if (!state) {
      return;
    }
    if (!this.isActive) {
      state = {
        ...state,
        selectedFacilityOID: undefined,
        facilityAssignment: state.facilityAssignment && { ...state.facilityAssignment, selectedFacilityOID: undefined },
      };
    }
    this.filterText = state.filterText ?? this.filterText;
    this.sortColumn = state.sortColumn ?? this.sortColumn;
    this.sortAscending = state.sortAscending ?? this.sortAscending;
    this.facilityAssignmentRestoreState = state.facilityAssignment ?? null;
    this.restoreMultipleFacilityAssignments = state.multipleFacilityAssignments ?? null;
    if (this.assignmentToggleResolved) {
      this.applyRestoredToggle();
    }
    this.restoreState = state;
    if (this.facilitiesFormArray.length) {
      this.applyRestoreState();
    }
  }

  /**
   * Reselects the facility the rules drawer was open on. `selectFacility` is what reopens the drawer, so
   * putting the selection back is what brings the drawer back — the same way the Work Assignment tab
   * restores the employee it had open.
   */
  private applyRestoreState(): void {
    const state = this.restoreState;
    this.restoreState = null;
    if (!state) {
      return;
    }
    this.currentPage = state.currentPage ?? this.currentPage;
    this.clampPage();
    const index = state.selectedFacilityOID
      ? this.facilitiesFormArray.controls.findIndex(
          (control) => Number((control.get('Facility').value as DictTerm)?.OID) === state.selectedFacilityOID
        )
      : -1;
    if (index >= 0) {
      this.selectFacility(index);
    }
    this.cdr.markForCheck();
  }

  get selectedFacility(): DictTerm | null {
    if (this.selectedFacilityIndex == null) return null;
    const item = this.facilitiesFormArray.controls[this.selectedFacilityIndex];
    return item ? (item.get('Facility').value as DictTerm) : null;
  }

  /** selectFacility sets the active facility and opens/updates the rules sidebar */
  selectFacility(index: number): void {
    const item = this.facilitiesFormArray.controls[index];
    if (!item) {
      return;
    }
    this.selectedFacilityIndex = index;
    this.cdr.detectChanges();
    this.openOrUpdateAssignmentRulesSidebar();
  }

  private openOrUpdateAssignmentRulesSidebar(): void {
    const facility = this.selectedFacility;
    if (!facility) return;

    const rulesArray = this.facilitiesFormArray.at(this.selectedFacilityIndex).get('Rules') as FormArray;

    // Separate active and inactive rules
    const activeRules: Array<{control: AbstractControl; rule: HCMAssignMethByRulesRule; index: number}> = [];
    const inactiveRules: Array<{control: AbstractControl; rule: HCMAssignMethByRulesRule; index: number}> = [];

    rulesArray.controls.forEach((r, index) => {
      const rule: HCMAssignMethByRulesRule = {
        AssignOID: r.get('AssignOID').value,
        Rule: r.get('Rule').value,
        Priority: r.get('Priority').value,
        Active: r.get('Active').value,
      };
      if (rule.Active) {
        activeRules.push({ control: r, rule, index });
      } else {
        inactiveRules.push({ control: r, rule, index });
      }
    });

    // Active rules: keep their existing priority (from card display order)
    // Inactive rules: assign 999, 1000, 1001... and update form controls
    let inactivePriority = 999;
    inactiveRules.forEach(({ control, rule }) => {
      rule.Priority = inactivePriority.toString();
      control.get('Priority').setValue(inactivePriority.toString(), { emitEvent: false });
      inactivePriority++;
    });

    // Combine rules in display order (active first, then inactive)
    const rules: HCMAssignMethByRulesRule[] = [
      ...activeRules.map(r => r.rule),
      ...inactiveRules.map(r => r.rule)
    ];

    if (!this.authenticationService.getSideBarState()) {
      this.authenticationService.setSideBarState(true, false);
    }
    if (!this.assignmentRulesSidebarEnabled) {
      this.sidebarCommentsService.setAssignmentRulesSidebarStatus(true);
    }
    this.sidebarCommentsService.setAssignmentRulesDetails({
      facilityName: facility.Name,
      rules,
      isReadOnly: this.isInquiryMode,
    });
  }

  private registerForAssignmentRulesSidebar(): void {
    this.subSink.sink = this.sidebarCommentsService
      .getAssignmentRulesSidebarStatus()
      .pipe(
        tap((status: boolean) => {
          this.assignmentRulesSidebarEnabled = status;
          // Closed by the user (X, header icons) - drop the selection so a drawer they closed is not
          // brought back by the next reload or pill restore.
          if (!status && !this.suspendingDrawer && this.selectedFacilityIndex != null) {
            this.selectedFacilityIndex = null;
            this.cdr.markForCheck();
          }
        }),
        switchMap((status: boolean) =>
          status ? this.sidebarCommentsService.getAssignmentRulesDetails() : EMPTY
        ),
        tap(() => {})
      )
      .subscribe();

    this.subSink.sink = this.sidebarCommentsService.assignmentRuleAdd$.subscribe(() => {
      // The sidebar's Add/Delete/Update buttons write straight into the FormArray, which bypasses the
      // disabled state `applyLockState` puts on `theForm` — so read-only has to be checked here too.
      if (this.selectedFacilityIndex == null || this.isInquiryMode) return;
      const rulesArray = this.facilitiesFormArray.at(this.selectedFacilityIndex).get('Rules') as FormArray;
      rulesArray.push(this.buildRuleGroup());
      this.theForm.markAsDirty();
      this.openOrUpdateAssignmentRulesSidebar();
    });

    this.subSink.sink = this.sidebarCommentsService.assignmentRuleAddFromLookup$.subscribe((terms) => {
      if (this.selectedFacilityIndex == null || this.isInquiryMode) return;
      const rulesArray = this.facilitiesFormArray.at(this.selectedFacilityIndex).get('Rules') as FormArray;
      const existingOIDs = new Set(
        rulesArray.controls.map(c => (c.get('Rule')?.value as DictTerm)?.OID).filter(Boolean)
      );
      terms
        .filter(t => !existingOIDs.has(t.OID))
        .forEach(term => {
          rulesArray.push(this.buildRuleGroup({ AssignOID: 0, Rule: term, Priority: '', Active: true }));
        });
      this.theForm.markAsDirty();
      this.openOrUpdateAssignmentRulesSidebar();
    });

    this.subSink.sink = this.sidebarCommentsService.assignmentRuleDelete$.subscribe((index: number) => {
      if (this.selectedFacilityIndex == null || this.isInquiryMode) return;
      const rulesArray = this.facilitiesFormArray.at(this.selectedFacilityIndex).get('Rules') as FormArray;
      rulesArray.removeAt(index);
      this.theForm.markAsDirty();
      this.openOrUpdateAssignmentRulesSidebar();
    });

    this.subSink.sink = this.sidebarCommentsService.assignmentRuleDeleteSilent$.subscribe((index: number) => {
      if (this.selectedFacilityIndex == null || this.isInquiryMode) return;
      const rulesArray = this.facilitiesFormArray.at(this.selectedFacilityIndex).get('Rules') as FormArray;
      rulesArray.removeAt(index);
      this.theForm.markAsDirty();
    });

    this.subSink.sink = this.sidebarCommentsService.assignmentRuleUpdate$.subscribe(({ index, rule }) => {
      if (this.selectedFacilityIndex == null || this.isInquiryMode) return;
      const rulesArray = this.facilitiesFormArray.at(this.selectedFacilityIndex).get('Rules') as FormArray;
      rulesArray.at(index).patchValue(rule, { emitEvent: false });
      this.theForm.markAsDirty();
    });
  }

  private buildFacilityGroup(facility?: HCMAssignMethByRulesFacility): FormGroup {
    return this.fb.group({
      Facility: [facility?.Facility ?? null],
      Rules: this.fb.array((facility?.Rules ?? []).map((rule) => this.buildRuleGroup(rule))),
    });
  }

  private ruleRowValidator(group: AbstractControl): ValidationErrors | null {
    const assignOID = group.get('AssignOID')?.value ?? 0;
    if (assignOID !== 0) {
      return null;
    }
    const rule = group.get('Rule')?.value;
    const hasRule = rule != null && Number(rule.OID) !== 0;
    if (!hasRule) {
      return { ruleRowIncomplete: true };
    }
    return null;
  }

  private buildRuleGroup(rule?: HCMAssignMethByRulesRule): FormGroup {
    return this.fb.group({
      AssignOID: [rule?.AssignOID ?? 0],
      Rule: [rule?.Rule ?? null],
      Priority: [rule?.Priority || ''],
      Active: [rule?.Active ?? false],
    }, { validators: this.ruleRowValidator });
  }

  /** Reads the facility dictionary once, then keeps serving the cached terms on reload. */
  private getFacilityTerms() {
    if (this.facilityTerms.length) {
      return of(this.facilityTerms);
    }
    return this.dictionaryService
      .getDictionary(DictionaryEnum.Facilities, { MaxToReturn: FACILITY_MAX_TO_RETURN }, false)
      .pipe(
        map((results) => {
          this.facilityTerms = ((results?.Results as { Dict?: FacilityDictItem[] })?.Dict ?? []).filter(
            (item) => Number(item?.OID) > 0
          );
          return this.facilityTerms;
        }),
        catchError(() => {
          this.toastService.ErrorToast('Failed to load facilities', 'Please try again.');
          return of([] as FacilityDictItem[]);
        })
      );
  }

  /**
   * Builds one grid row per facility in the tenant, merging in whatever rules the server holds for
   * it. Facilities with no rules are listed too, so any of them can be set up from the grid.
   */
  private loadAssignMethByRules(): void {
    const previousOID = Number(this.selectedFacility?.OID) || 0;

    this.subSink.sink = forkJoin({
      facilities: this.getFacilityTerms(),
      assignments: this.hcmApiService.hCMAssignMethByRulesGet(),
    }).subscribe({
      next: ({ facilities, assignments }) => {
        this.lockID = assignments?.LockID ?? 0;

        const savedByOID = new Map<number, HCMAssignMethByRulesFacility>();
        (assignments?.Facilities ?? []).forEach((facility) => {
          const oid = Number(facility?.Facility?.OID);
          if (oid > 0) {
            savedByOID.set(oid, facility);
          }
        });

        this.facilitiesFormArray.clear();
        facilities.forEach((term) => {
          const oid = Number(term.OID);
          const saved = savedByOID.get(oid);
          savedByOID.delete(oid);
          this.facilitiesFormArray.push(
            this.buildFacilityGroup({
              Facility: saved?.Facility ?? { OID: oid, Name: term.Name ?? term.DisplayValue ?? '', Code: term.Code ?? '' },
              Rules: saved?.Rules ?? [],
            })
          );
        });
        // A facility holding rules but missing from the dictionary (typically deactivated) still gets
        // a row, so its rules stay visible instead of silently dropping out of the payload.
        savedByOID.forEach((saved) => this.facilitiesFormArray.push(this.buildFacilityGroup(saved)));

        // Resolved before the sidebar is (re)opened below, so a facility already selected when a lock
        // is picked up on reload gets the read-only flag on the same pass rather than one push behind.
        this.applyLockState(assignments?.LockMessage);

        const restoreIndex = previousOID
          ? this.facilitiesFormArray.controls.findIndex(
              (control) => Number((control.get('Facility').value as DictTerm)?.OID) === previousOID
            )
          : -1;
        this.selectedFacilityIndex = restoreIndex >= 0 ? restoreIndex : null;
        if (this.selectedFacilityIndex != null) {
          this.openOrUpdateAssignmentRulesSidebar();
        }

        this.clampPage();
        // A pill coming back from session storage: the rows to select against only exist now. Kept after
        // the reselect above rather than folded into it, since the read is kicked off before the stored
        // state is handed over and so cannot know the facility to look for.
        if (this.restoreState) {
          this.applyRestoreState();
        }
        this.theForm.markAsPristine();
        this.cdr.markForCheck();
      },
      error: () => {
        this.toastService.ErrorToast('Failed to load Staff Work Assignment Definitions', 'Please try again.');
      },
    });
  }

  /**
   * Forces the rules grid read-only when the read came back with `LockID === 0` — same signal and
   * same response `ModuleComponent.setInquiryMode` uses elsewhere. Disabling here, after the facility
   * rows are already pushed, is what makes the disable apply to them: a `FormArray` does not carry its
   * disabled state onto rows pushed into it afterwards, only onto the ones already there.
   */
  private applyLockState(lockMessage?: string): void {
    this.isInquiryMode = this.lockID === 0;
    if (this.isInquiryMode) {
      this.theForm.disable({ emitEvent: false });
      this.showRecordLockedModal(lockMessage);
    } else {
      this.theForm.enable({ emitEvent: false });
    }
  }

  /**
   * The same "Record is Locked" prompt `Navigation.showRecordIsLockedMessage` shows for a routed
   * screen, reproduced here because this tab is never routed to directly — it opens inside an
   * already-open pill, so the router-level lock check never runs for it. "Open as Read-Only" leaves
   * the grid on screen the way `applyLockState` already disabled it; "Cancel" (and dismissing the
   * dialog any other way) asks the shell to send the user back to the tab they came from.
   */
  private showRecordLockedModal(lockMessage?: string): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Record is Locked',
        message: lockMessage || 'The record is open in entry mode by another user and cannot be edited.',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Open as Read-Only', value: 'oaro', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    const messageRef: BsModalRef<MessageComponent> = this.modalService.show(MessageComponent, modalOptions);
    const hiddenSub = messageRef.onHidden.subscribe(() => {
      hiddenSub.unsubscribe();
      if (messageRef.content?.value !== 'oaro') {
        this.lockCancelled.emit();
      }
    });
  }

  /** Keeps the paginator on a page that still has rows after a filter or reload. */
  private clampPage(): void {
    const maxPage = Math.max(1, Math.ceil(this.totalCount / this.pageSize));
    if (this.currentPage > maxPage) {
      this.currentPage = maxPage;
    }
  }

  /** The screen that owns Save in the assignment-field mode, whichever side of the toggle is showing. */
  private get activeAssignmentScreen(): SharedAssignmentConfigurationComponent | FacilityAssignmentDefinitionComponent {
    return this.multipleFacilityAssignments ? this.facilityAssignment : this.sharedConfiguration;
  }

  /** Whether the "Multiple Facility Assignments" selection differs from the one last written. */
  get assignmentSelectionChanged(): boolean {
    return this.assignmentToggleVisible && this.multipleFacilityAssignments !== this.savedMultipleFacilityAssignments;
  }

  /**
   * isDirty - whether the tab is holding user edits, for the shell's pill indicator. Mirrors the
   * `isDirty` the other tabs expose, and is deliberately not `saveDisabled`: Save opens on an untouched
   * screen once the assignment method differs from the stored one, which is not an edit to warn about.
   */
  get isDirty(): boolean {
    if (!this.priorityRuleAssignment) {
      // The toggle only differs from what was stored once the user has moved it.
      return this.assignmentSelectionChanged || (this.activeAssignmentScreen?.isDirty ?? false);
    }
    return this.theForm.dirty;
  }

  get saveDisabled(): boolean {
    // Both assignment-field screens write the same object through `HCMStaffAssignMethodSet`, and each
    // decides for itself whether it has anything to write.
    if (!this.priorityRuleAssignment) {
      // The per-facility screen reports an unanswered Second Assignment on the click itself, so Save is
      // offered while the grid holds a half set up facility — see its `validateForSave`.
      if (this.multipleFacilityAssignments) {
        return !this.assignmentSelectionChanged && (this.facilityAssignment?.saveDisabled ?? true);
      }
      // Changing the toggle is a change to save in its own right — it replaces every stored assignment —
      // so Save opens up even on an untouched screen, as long as that screen is complete enough to post.
      if (this.assignmentSelectionChanged) {
        return this.sharedConfiguration?.saveIncomplete ?? true;
      }
      return this.sharedConfiguration?.saveDisabled ?? true;
    }
    return this.isInquiryMode || this.theForm.invalid;
  }

  /**
   * Whether the Facility Assignment drawer is open on a facility with First Assignment and Second
   * Assignment both empty. A facility is assigned on at least one encounter field, so nothing about it can
   * be written while neither has been chosen. Closed drawer, nothing to report.
   */
  private get facilityAssignmentUnanswered(): boolean {
    const drawer = this.sidebarCommentsService.getFacilityAssignmentDraft();
    return !!drawer && !drawer.firstAssignment && !drawer.secondAssignment;
  }

  /**
   * Whether the Assignment Definition tab's assignment-field screen has everything it needs to be
   * written, asking whichever fields are still unanswered to state "Required" under themselves when it
   * does not. Nothing is posted in that case — not even a confirmed "Multiple Facility Assignments"
   * change, which would drop every stored assignment.
   */
  private validateAssignmentScreen(): boolean {
    if (this.multipleFacilityAssignments) {
      // A facility part-way through a two-field setup, anywhere in the grid: the drawer is brought back
      // to it with "Required" under the dropdown that was left empty.
      if (this.facilityAssignment?.validateForSave() === false) {
        return false;
      }
      // The open facility has both dropdowns empty. That changes nothing on the grid, so the check above
      // never sees it — the drawer's own values are read instead.
      if (this.facilityAssignmentUnanswered) {
        this.sidebarCommentsService.requestFacilityAssignmentValidation();
        return false;
      }
      return true;
    }
    if (this.sharedConfiguration?.saveIncomplete) {
      this.sharedConfiguration.reportUnanswered();
      return false;
    }
    return true;
  }

  save(saveAndClose: boolean = false): void {
    if (!this.priorityRuleAssignment) {
      this.saveAssignMethod(saveAndClose);
      return;
    }

    // A disabled FormGroup reports `invalid` as false regardless of its controls, so the lock has to be
    // checked on its own — otherwise a save reachable some other way than the (now gated) Save button
    // would go out with `LockID: 0`, which the server never granted as a real lock.
    if (this.isInquiryMode) {
      return;
    }

    if (this.theForm.invalid) {
      this.theForm.markAllAsTouched();
      return;
    }

    const request: HCMAssignMethByRules = {
      LockID: this.lockID,
      Facilities: this.facilitiesFormArray.controls
        .filter((facility) => Number((facility.get('Facility').value as DictTerm)?.OID) > 0)
        // A facility only exists in this collection because it has rules, and the whole collection is
        // replaced on save — so clearing a facility's rules means leaving it out of the payload.
        .filter((facility) => (facility.get('Rules') as FormArray).length > 0)
        .map((facility) => {
          const fac: DictTerm = facility.get('Facility').value;
          return {
            Facility: { OID: Number(fac?.OID), Name: fac?.Name, Code: fac?.Code },
            Rules: (facility.get('Rules') as FormArray).controls
              // eslint-disable-next-line @typescript-eslint/no-unsafe-return
              .map((rule) => (rule as FormGroup).getRawValue())
              .filter((raw) => Number(raw.AssignOID) !== 0 || Number(raw.Rule?.OID) > 0 || (raw.Priority !== '' && raw.Priority != null) || raw.Active)
              .map((raw) => {
                const r: DictTerm = raw.Rule;
                const priority = raw.Priority;
                return {
                  AssignOID: Number(raw.AssignOID) || 0,
                  Rule: { OID: Number(r?.OID), Name: r?.Name, Code: r?.Code },
                  Priority: priority !== '' && priority != null ? String(priority) : '0',
                  Active: raw.Active,
                };
              }),
          };
        }),
    };

    this.hcmApiService.hCMAssignMethByRulesSet(request).subscribe({
      next: () => {
        this.toastService.successToast();
        if (!saveAndClose) {
          this.loadAssignMethByRules();
        }
        this.saveComplete.emit(saveAndClose);
      },
      error: (err) => this.toastService.ErrorToast('Unable to save', err?.message ?? 'An error occurred'),
    });
  }

  /**
   * Commits whichever assignment-field screen is showing. Both post to `HCMStaffAssignMethodSet`.
   *
   * A changed "Multiple Facility Assignments" selection is confirmed first: the server holds either one
   * site-wide assignment or one per facility, never both, so writing the other kind drops everything
   * stored today.
   */
  private saveAssignMethod(saveAndClose: boolean): void {
    // Unanswered dropdowns are reported ahead of the gate below, so Save and Save & close state which
    // field is missing rather than being dropped with nothing shown on screen.
    if (!this.validateAssignmentScreen()) {
      return;
    }
    if (this.saveDisabled) {
      // Nothing to write, and answered throughout. Save has nothing to do, but Save & close still closes
      // the pill rather than leaving the button looking broken.
      if (saveAndClose) {
        this.saveComplete.emit(true);
      }
      return;
    }
    // Show confirmation when there are ANY unsaved changes (toggle OR form fields) — AB#1752043
    if (this.isDirty && !this.priorityRuleAssignment) {
      this.confirmAssignmentSelectionChange(() => this.writeAssignMethod(saveAndClose));
      return;
    }
    this.writeAssignMethod(saveAndClose);
  }

  private writeAssignMethod(saveAndClose: boolean): void {
    const screen = this.activeAssignmentScreen;
    if (!screen) {
      return;
    }
    this.subSink.sink = screen.save().subscribe({
      next: () => {
        this.savedMultipleFacilityAssignments = this.multipleFacilityAssignments;
        this.toastService.successToast();
        this.saveComplete.emit(saveAndClose);
      },
      error: (err) => this.toastService.ErrorToast('Unable to save', err?.message ?? 'An error occurred'),
    });
  }

  /**
   * Confirmation prompt shown before a changed selection is written. Dismissing without answering
   * leaves the stored assignments alone. AB#1752043: Second confirmation popup removed per user request.
   */
  private confirmAssignmentSelectionChange(onConfirmed: () => void): void {
    this.showAssignmentMessage(
      'You\'ve changed the selection in the Multiple Assignments checkbox. All CURRENT staff ' +
        'assignments will be deleted.<br /><br />Do you want to continue?',
      MessageIcon.warning, // AB#1752043: Use warning icon for destructive action
      [
        { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
      ],
      'Yes',
      onConfirmed // AB#1752043: Proceed directly after first confirmation, second popup removed
    );
  }

  /**
   * Shows one shared message dialog and runs `onAccept` only when it was dismissed through the button
   * carrying `acceptValue` — the close button and the backdrop leave the value unset, so neither counts
   * as an answer.
   */
  private showAssignmentMessage(
    message: string,
    icon: MessageIcon,
    responseButtons: ModalResponseButton[],
    acceptValue: string,
    onAccept: () => void
  ): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      { title: '', message, icon, responseButtons }, // AB#1752043: Remove "Midas" title per Alloy standards
      'message-dialog'
    );
    const messageRef: BsModalRef<MessageComponent> = this.modalService.show(MessageComponent, modalOptions);
    // Chained off `onHidden` so the second dialog opens after the first has left the DOM, rather than
    // both being mounted at once.
    const hiddenSub = messageRef.onHidden.subscribe(() => {
      hiddenSub.unsubscribe();
      if (messageRef.content?.value === acceptValue) {
        onAccept();
      }
    });
  }

  public triggerSave(saveAndClose: boolean = false): void {
    if (!this.priorityRuleAssignment) {
      this.saveAssignMethod(saveAndClose);
      return;
    }
    this.sidebarCommentsService.requestAssignmentRuleFlush();
    setTimeout(() => this.save(saveAndClose));
  }
}
