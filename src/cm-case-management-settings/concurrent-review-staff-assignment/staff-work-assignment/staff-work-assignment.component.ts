import {
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  HostListener,
  Input,
  NgZone,
  OnDestroy,
  OnInit,
  Output,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import {
  CoreService as ApiCoreService,
  Dictionary,
  DictLookupResults,
  DictTerm,
  HCMAssignMethByRules,
  HCMAssignMethByRulesFacility,
  HCMAssignMethByRulesRule,
  HCMAssignWorkByRules,
  HCMAssignWorkByRulesAssData,
  HCMAssignWorkByRulesFacility,
  HCMAssignWorkByRulesFormData,
  HCMAssignWorkByRulesRule,
  HCMService,
  HCMStaffAssign,
  HCMStaffAssignMethod,
  HCMStaffAssignPrimaryAssign,
} from 'projects/cm-midas-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { CoreService } from 'src/cm-services/core/core.service';
import {
  SidebarCommentsService,
  WorkAssignmentAssignableFacility,
  WorkAssignmentFacilityChangeRequest,
  WorkAssignmentFacilityRow,
  WorkAssignmentField,
  WorkAssignmentNavigateRequest,
  WorkAssignmentNode,
  WorkAssignmentRuleRow,
  WorkAssignmentView,
} from 'src/cm-services/app/sidebar-comments.service';
import {
  Observable,
  Subject,
  catchError,
  concatMap,
  debounceTime,
  forkJoin,
  from,
  map,
  of,
  shareReplay,
  switchMap,
  tap,
  toArray,
} from 'rxjs';

/** Column the employee grid is sorted by. */
export type EmployeeSortColumn = 'code' | 'name' | 'department';

/** A row of the employee grid. */
interface EmployeeGridRow {
  oid: number;
  code: string;
  name: string;
  department: string;
}

/**
 * Tab state handed to the pill for session storage, and read back from it. Restoring the selected
 * employee and any unsaved rule edits lets a pill switch or browser refresh land back where the user
 * left off, the way the other Concurrent Review Staff Assignment tabs already do.
 */
export interface StaffWorkAssignmentStorageEntity {
  filterText?: string;
  sortColumn?: EmployeeSortColumn;
  sortAscending?: boolean;
  currentPage?: number;
  selectedEmployeeOID?: number;
  /**
   * The open employee's facilities and their rules — the list the drawer renders as
   * `workAssignmentDetails.facilities`, including facilities assigned but not saved yet. A pill switch or
   * refresh takes the service's copy of it with it, so it travels here and stands in until GetRules
   * answers with the current state.
   */
  facilities?: WorkAssignmentFacilityRow[];
  /** Facility the drawer had drilled into, so returning lands on its rules rather than the facility list. */
  openFacilityOID?: number;
  /** `editedNodes` entries - a `Map` is not session-storage serializable, so it travels as a tuple array. */
  editedNodes?: [string, WorkAssignmentNode[]][];
  /**
   * Lock GetRules took on the open employee's record, kept only so a restore can give it back. A browser
   * refresh runs no destroy hook, so the lock outlives the screen that took it; the restore's own GetRules
   * would then be told the record is locked — by itself — and open read-only. It is released before that
   * read rather than left to expire.
   */
  lockID?: number;
  /** Whether the Work Assignment sidebar was open — true while it is showing, false once it is closed. */
  isSideBar?: boolean;
}

/**
 * Shape of an employee term returned by the Employees dictionary lookup. Beyond the fixed keys, an
 * entry also carries a value per extra column the lookup reported, so it is read as an index too.
 */
interface EmployeeDictItem {
  OID?: number;
  Name?: string;
  DisplayValue?: string;
  Code?: string;
  [column: string]: unknown;
}

/**
 * Marks the Employees lookup column holding the department. The lookup names its own columns and the
 * spelling is site-configurable ('Department', 'Dept', 'Home Department'), so the column is matched on
 * its normalised name rather than one literal key. 'dept' is the stem all of those share.
 */
const DEPARTMENT_COLUMN_MATCH = 'dept';

/** Strips spacing and punctuation from a lookup column name, as `Dictionaries.parseDictionary` does. */
const normalizeColumn = (column: string): string => column.replace(/[^A-Za-z0-9]/g, '').toLowerCase();

/**
 * Shared shape of the Assign1..Assign4 payload entries. They differ only in the key holding their
 * children, and a given entry can only carry the one that belongs to its own level — so reading
 * `Assign2 ?? Assign3 ?? Assign4` is unambiguous.
 */
interface AssignLevelItem {
  Dict?: DictTerm;
  Name?: string;
  Assign2?: AssignLevelItem[];
  Assign3?: AssignLevelItem[];
  Assign4?: AssignLevelItem[];
}

/** Employee dictionary is read unpaged — high enough to cover every employee in a tenant. */
const EMPLOYEE_MAX_TO_RETURN = 10000;

/** Rows shown per page of the employee grid. */
const PAGE_SIZE = 10;

/** The API nests assignment values at most four deep (Assign1..Assign4). */
const MAX_ASSIGN_LEVELS = 4;

/** Quiet period before the "selections will be saved" reminder fires, so a burst of edits toasts once. */
const SELECTION_TOAST_DEBOUNCE_MS = 1500;

/**
 * Session-storage key this tab keeps its own copy of its state under, outside the pill's `OpenItems|n`
 * entity. The pill's entity is purged the moment the pill is closed (`OpenComponent.purgeSelf`), and its
 * restore is skipped entirely for a pill that no longer exists — so closing the screen and opening it
 * again would otherwise always start from an empty drawer. This key survives that and is read on init
 * regardless of whether a pill was found. It lives for the browser tab, like everything else in session
 * storage, so the state is only ever the same user's own.
 *
 * It is cleared when the pill is closed (`discardStoredState`): closing the screen is the user saying they
 * are done with it, so opening it again starts on an empty drawer. What the key covers is the screen being
 * left rather than closed - a switch to another pill, or a browser refresh.
 */
export const WORK_ASSIGNMENT_STORAGE_KEY = 'CRSA|WorkAssignment';

/**
 * Session-storage key for facilities saved while unconfigured, per employee OID. Saving writes no
 * assignment record for a facility none of whose rules hold values, so no read ever returns it again;
 * this copy keeps it on the employee's list across employee switches, pill switches and refreshes.
 * Closing the pill (Save & close, Cancel, its close icon) drops it with `WORK_ASSIGNMENT_STORAGE_KEY`
 * through `discardStoredState`, so the next open shows only what the API returns; session storage
 * itself ends with the browser tab.
 */
export const WORK_ASSIGNMENT_UNCONFIGURED_STORAGE_KEY = 'CRSA|WorkAssignmentUnconfigured';

/**
 * Site parameter `staff-work-assignment-definition.component.ts`'s `resolveAssignmentMode` and the
 * sidebar's `validateWorkAssignmentPrimaryValue` also read, to pick between the rule-based Assign Work
 * By Rules APIs (Y) and the legacy single Primary/Secondary Staff Assign APIs (N or empty).
 */
const PRIORITY_RULE_ASSIGNMENT_PARAMETER = 'HCM - PRIORITY RULE ASSIGNMENT';

/**
 * The synthetic rule Staff mode facilities carry, standing in for the one Primary/Secondary
 * assignment a facility has — Staff mode has no rule concept, so the whole facility is the editable
 * unit. `ruleOID` is negative, per facility, so it never collides with a real rule OID and still gives
 * `ruleFields`/`loadOpenRule` a stable per-facility cache key the way a real ruleOID does.
 */
const staffRuleRow = (facilityOID: number): WorkAssignmentRuleRow => ({
  index: 0,
  ruleOID: -facilityOID,
  ruleName: 'Assignment',
  active: true,
  priority: '',
  assignOID: 0,
  configured: false,
  savedAssignment: false,
});

@Component({
  selector: 'cm-staff-work-assignment',
  templateUrl: './staff-work-assignment.component.html',
  styleUrls: ['./staff-work-assignment.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
})
export class StaffWorkAssignmentComponent extends MidasTabComponent<HCMAssignWorkByRules> implements OnInit, OnDestroy {
  @Output() saveComplete = new EventEmitter<boolean>();

  readonly pageSize = PAGE_SIZE;

  filterText = '';

  sortColumn: EmployeeSortColumn = 'name';

  sortAscending = true;

  readonly sortableColumns: { key: EmployeeSortColumn; label: string }[] = [
    { key: 'code', label: 'Code' },
    { key: 'name', label: 'Name' },
    { key: 'department', label: 'Department' },
  ];

  currentPage = 1;

  /** Employee whose facilities and rules the drawer is showing. */
  selectedEmployee: DictTerm | null = null;

  /** Every employee in the tenant, read once and reused. */
  private employees: EmployeeGridRow[] = [];

  /** Facilities and rules the open employee holds, as returned by GetRules. */
  private facilities: WorkAssignmentFacilityRow[] = [];

  private employeeCode = '';

  private jobTitle = '';

  private department = '';

  /** Drill-down step the drawer is on. */
  private view: WorkAssignmentView = 'facilities';

  private openFacilityOID: number | null = null;

  private openRuleIndex: number | null = null;

  private loadingRule = false;

  /** Assignment variables of every rule opened this session, keyed by rule OID. */
  private ruleFields = new Map<number, WorkAssignmentField[]>();

  /** Assignment values as they now stand, keyed `${facilityOID}:${ruleIndex}`. Only edited rules. */
  private editedNodes = new Map<string, WorkAssignmentNode[]>();

  /** Values read from the server, keyed the same way, so an unedited rule can be reopened offline. */
  private loadedNodes = new Map<string, WorkAssignmentNode[]>();

  /**
   * Facilities unassigned locally while still holding saved rule data, keyed by facility OID. Kept
   * around only so `buildAssDataRequest` can still resolve the facility/rule a queued clear belongs to
   * once `unassignFacilities` has already dropped it from `this.facilities`.
   */
  private pendingFacilityRemovals = new Map<number, WorkAssignmentFacilityRow>();

  /**
   * True from an employee switch until the new employee's read lands. `this.facilities` still holds
   * the previous employee's rows until then, so `keepUnconfiguredRules` must not lay the read over them.
   */
  private heldFacilitiesStale = false;

  /**
   * `RuleActive` as GetAssData returned it, keyed the same way. The API types it as a free string and
   * its encoding is not documented, so a saved record round-trips its own value untouched.
   */
  private ruleActive = new Map<string, string>();

  /**
   * Every facility in the Assignment Definition with its defined rules, read once — from
   * AssignMethByRules in rule mode, from StaffAssignMethod in Staff mode — and reused. Null until the
   * "Assign facility" step, or a Staff-mode employee read, asks for it.
   */
  private definitionFacilities: WorkAssignmentFacilityRow[] | null = null;

  /** Shared, replayed source behind `definitionFacilities`, so a concurrent second asker gets the same read rather than firing its own. */
  private definitionFacilities$: Observable<WorkAssignmentFacilityRow[]> | null = null;

  private loadingAssignable = false;

  /**
   * `Y` picks the rule-based Assign Work By Rules APIs; `N` or empty picks the legacy single
   * Primary/Secondary Staff Assign APIs. Resolved once, before the employee list is read, since it
   * decides how every employee's facilities are read from then on.
   */
  private priorityRuleAssignment = true;

  /** `MultipleAssignment` as Staff mode's read last reported, passed through unchanged on save. */
  private staffAssignMultiple = false;

  private workAssignmentSidebarEnabled = false;

  /**
   * Whether the user wants the drawer showing, persisted as `isSideBar` in `WORK_ASSIGNMENT_STORAGE_KEY`.
   * Set true when the user opens an employee and false when they close the drawer; a restore or a return
   * to the tab only puts the drawer back up while it is true. Starts true so a copy stored before this
   * existed still restores with its drawer.
   */
  private isSideBar = true;

  /**
   * Set while the tab itself closes the drawer - the tab being left or torn down - so that close is not
   * mistaken for the user's and `isSideBar` keeps what the user last chose.
   */
  private keepSideBarState = false;

  /**
   * Whether this is the tab on screen. Every tab is handed its stored state when the pill is returned
   * to, so a restore arriving while another tab is showing must not force this tab's drawer open over
   * it. The employee is still restored; `onTabActivated` puts the drawer up on the next visit.
   */
  @Input() isActive = false;

  /**
   * Lock GetRules took on the open employee's record. It is held for as long as that employee is open
   * and released when another employee is read or the tab goes away, so closing the pill does not leave
   * the record locked against the next user.
   */
  private lockID = 0;

  /**
   * True once GetRules comes back with `LockID === 0` — someone else holds the open employee's record.
   * Mirrors `StaffWorkAssignmentDefinitionComponent.isInquiryMode`: the drawer stays open read-through,
   * but every write path (add/remove values, assign/unassign facility, save) is gated on this.
   */
  isInquiryMode = false;

  /**
   * Tab state read back from session storage, held until the employee list this restores onto has
   * actually loaded - restoring the selection any earlier would have nothing to select against.
   */
  private restoreState: StaffWorkAssignmentStorageEntity | null = null;

  /** Whether a restore has already been applied, so the second source to offer one is ignored. */
  private restoreApplied = false;

  /** Set once the pill is closing, so nothing writes the stored copy back after it has been dropped. */
  private stateDiscarded = false;

  /**
   * Facility a restore is heading back into, held only between `applyRestoreState` and the GetRules read
   * it needs. `selectEmployee` puts the drawer back on the facility list before that read, and the
   * facility list to check the stored one against is only current once it answers.
   */
  private restoreFacilityOID: number | null = null;

  private readonly selectionChanged = new Subject<void>();

  constructor(
    private hcmApiService: HCMService,
    private dictionaryService: DictionaryService,
    private toastService: ToastNotificationService,
    private sidebarCommentsService: SidebarCommentsService,
    private authenticationService: AuthenticationService,
    private lockingService: LockingService,
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef,
    private sessionStorage: SessionStorageService,
    private apiCoreService: ApiCoreService,
    private coreService: CoreService,
    modalService: BsModalService
  ) {
    super(modalService);
  }

  ngOnInit(): void {
    this.resolveAssignmentMode();
    this.registerForWorkAssignmentSidebar();

    this.subSink.sink = this.selectionChanged.pipe(debounceTime(SELECTION_TOAST_DEBOUNCE_MS)).subscribe(() => {
      this.toastService.genericToast(
        'Selection updated',
        'Your selections will be saved when you save the page.',
        'success'
      );
    });
  }

  /**
   * Reads the site parameter that picks which pair of APIs this tab calls, the same way the sidebar's
   * `validateWorkAssignmentPrimaryValue` picks between its own pair. Employees load only once this is
   * known, since it decides how every employee's facilities are read from then on.
   */
  private resolveAssignmentMode(): void {
    this.subSink.sink = this.coreService.getSiteParameter(PRIORITY_RULE_ASSIGNMENT_PARAMETER).subscribe({
      next: (parameter) => {
        this.priorityRuleAssignment = String(parameter ?? '').trim().toUpperCase() === 'Y';
        this.readOwnState();
        this.loadEmployees();
      },
      error: () => {
        this.readOwnState();
        this.loadEmployees();
      },
    });
  }

  override ngOnDestroy(): void {
    // Closing the pill destroys this tab, so this is the last chance to give the employee's record back.
    this.releaseLock();
    this.closeSidebarKeepingState();
    this.writeOwnState();
    super.ngOnDestroy();
  }

  /** A refresh tears the page down without a destroy hook, so the state is flushed here too. */
  @HostListener('window:pagehide') pagehideHandler(): void {
    this.writeOwnState();
  }

  /**
   * Reads the tab's own copy of its state, kept under `WORK_ASSIGNMENT_STORAGE_KEY` so the drawer comes
   * back even when the pill it was open on has since been closed. A pill that still exists hands its own
   * entity over afterwards; whichever arrives first wins, since both hold the same state and
   * `assignDataFromStorage` ignores a second restore.
   */
  private readOwnState(): void {
    this.assignDataFromStorage(this.storedState());
  }

  /** The copy currently in session storage, or undefined when nothing has been stored yet. */
  private storedState(): StaffWorkAssignmentStorageEntity | undefined {
    return this.sessionStorage.getItemAsValue<StaffWorkAssignmentStorageEntity>(WORK_ASSIGNMENT_STORAGE_KEY);
  }

  /**
   * Writes that copy. Called on every drawer push, so it is current whenever the screen is left.
   *
   * A state with no employee or no facilities is not written: the stored copy is the only thing a reopen
   * has to go on, and a screen that is still loading its employees, or whose GetRules read failed, would
   * otherwise blank it before it could be read back.
   */
  private writeOwnState(): void {
    if (this.stateDiscarded) {
      return;
    }
    const state = this.getDataToStore();
    if (!state.selectedEmployeeOID || !state.facilities?.length) {
      return;
    }
    this.sessionStorage.setItem(WORK_ASSIGNMENT_STORAGE_KEY, state);
  }

  /**
   * Drops the stored copy, for the shell to call when the pill is closed - the user is finished with the
   * screen, so opening it again should start fresh rather than back in the employee they last had open.
   * The flag matters as much as the removal: closing the pill navigates away, and this tab's own
   * `ngOnDestroy` runs afterwards and would otherwise write the state straight back.
   */
  public discardStoredState(): void {
    this.stateDiscarded = true;
    this.sessionStorage.removeItem(WORK_ASSIGNMENT_STORAGE_KEY);
    this.sessionStorage.removeItem(WORK_ASSIGNMENT_UNCONFIGURED_STORAGE_KEY);
  }

  /** Facilities saved while unconfigured, per employee OID, as held in session storage. */
  private storedUnconfiguredFacilities(): Record<number, WorkAssignmentFacilityRow[]> {
    return (
      this.sessionStorage.getItemAsValue<Record<number, WorkAssignmentFacilityRow[]>>(
        WORK_ASSIGNMENT_UNCONFIGURED_STORAGE_KEY
      ) ?? {}
    );
  }

  /**
   * Brings the open employee's stored unconfigured facilities in step with a save that just succeeded.
   * A facility with any rule not configured is stored whole, so its not-configured rules can be put
   * back after a read leaves them out; one whose rules are all configured comes back from the server
   * on its own and is dropped, as is one unassigned in this save.
   */
  private storeUnconfiguredFacilities(): void {
    const employeeOID = this.selectedEmployeeOID;
    if (!employeeOID) {
      return;
    }
    const stored = this.storedUnconfiguredFacilities();
    const onScreen = new Set(this.facilities.map((facility) => facility.facilityOID));
    const kept = (stored[employeeOID] ?? []).filter(
      (facility) => !onScreen.has(facility.facilityOID) && !this.pendingFacilityRemovals.has(facility.facilityOID)
    );
    const unconfigured = this.facilities
      .filter((facility) => facility.rules?.some((rule) => !rule.configured))
      .map((facility) => ({ ...facility, rules: (facility.rules ?? []).map((rule) => ({ ...rule })) }));
    const next = [...kept, ...unconfigured];
    if (next.length) {
      stored[employeeOID] = next;
    } else {
      delete stored[employeeOID];
    }
    this.sessionStorage.setItem(WORK_ASSIGNMENT_UNCONFIGURED_STORAGE_KEY, stored);
  }

  /**
   * Tab state for the pill to hand to session storage when it is left.
   *
   * The screen is not always holding an open employee when this is asked for — the pill saves on every
   * tab switch, and a reopen spends its first moments with the employee list still loading. Anything the
   * screen cannot answer for yet is taken from the restore still pending, and failing that from what is
   * already stored, so no pass can drop the open employee and their facilities from the stored entity.
   */
  getDataToStore(): StaffWorkAssignmentStorageEntity {
    const retained = this.facilities.length ? null : this.restoreState ?? this.storedState();
    return {
      filterText: this.filterText,
      sortColumn: this.sortColumn,
      sortAscending: this.sortAscending,
      currentPage: this.currentPage,
      selectedEmployeeOID: this.selectedEmployeeOID || retained?.selectedEmployeeOID || undefined,
      facilities: this.facilities.length ? this.facilities : retained?.facilities,
      openFacilityOID:
        this.openFacilityOID ?? this.restoreFacilityOID ?? retained?.openFacilityOID ?? undefined,
      editedNodes: this.editedNodes.size
        ? [...this.editedNodes.entries()]
        : retained?.editedNodes,
      // Zero once the lock has been given back, so an ordinary teardown stores nothing to release.
      lockID: this.lockID || retained?.lockID || undefined,
      isSideBar: this.isSideBar,
    };
  }

  /**
   * Hands the tab back its filter, sort, page, and — once the employee list this restores onto has
   * loaded — the employee it had open along with any unsaved rule edits. The employee list is read
   * asynchronously in `ngOnInit`, so a restore arriving first is held in `restoreState` until
   * `loadEmployees` has something to select against.
   */
  assignDataFromStorage(state: StaffWorkAssignmentStorageEntity | undefined): void {
    // The tab reads its own copy on init and the pill hands its entity over shortly after, so the second
    // arrival is dropped: they hold the same state, and re-running the restore would reselect the
    // employee, re-read their rules, and take the record's lock a second time.
    if (!state || this.restoreApplied) {
      return;
    }
    this.filterText = state.filterText ?? this.filterText;
    this.sortColumn = state.sortColumn ?? this.sortColumn;
    this.sortAscending = state.sortAscending ?? this.sortAscending;
    this.currentPage = state.currentPage ?? this.currentPage;
    this.isSideBar = state.isSideBar ?? this.isSideBar;
    this.restoreState = state;
    if (this.employees.length) {
      this.applyRestoreState();
    }
  }

  /**
   * Reselects the employee the tab had open and reapplies any unsaved rule edits. `selectEmployee`
   * clears both edit maps as soon as it sees a different employee than the one already open — which,
   * on a fresh pill, is every employee — so the edits are restored after that call rather than before.
   */
  private applyRestoreState(): void {
    const state = this.restoreState;
    this.restoreState = null;
    if (!state) {
      return;
    }
    this.restoreApplied = true;
    const row = state.selectedEmployeeOID
      ? this.employees.find((employee) => employee.oid === state.selectedEmployeeOID)
      : null;
    // Restored before the read below, not after: those edits are what marks a facility as assigned but
    // not yet saved, and `keepUnsavedAssignments` reads them to decide what the read is allowed to drop.
    state.editedNodes?.forEach(([key, nodes]) => this.editedNodes.set(key, nodes));
    if (row) {
      // Set before anything else: `selectEmployee` resets the drill-down and starts the GetRules read
      // that will replace these rows with the server's current ones.
      this.facilities = state.facilities ?? this.facilities;
      this.restoreFacilityOID = state.openFacilityOID || null;
      // GetRules only opens the drawer once it answers, so the stored list is put up first, on the step it
      // was left on. `restoreFacilityOID` stays pending, so the step is confirmed against what that read
      // returns.
      this.selectedEmployee = { OID: row.oid, Name: row.name, Code: row.code };
      this.stepIntoFacility(this.restoreFacilityOID);
      this.openOrUpdateSidebar();
      this.reopenEmployee(row, state.lockID);
    }
    this.cdr.markForCheck();
  }

  /**
   * Reads the restored employee back off the server, first giving back the lock the screen held before it
   * went away. Only a refresh leaves one behind - it runs no destroy hook, so `releaseLock` never got the
   * chance - and GetRules would answer that read with `LockID: 0`, taking the drawer the restore just put
   * up straight back down through the "Record is Locked" prompt. The read waits for the release so it is
   * granted a lock of its own and the screen comes back editable.
   */
  private reopenEmployee(row: EmployeeGridRow, staleLockID: number | undefined): void {
    // A restore, not the user clicking the row - `isSideBar` decides whether the drawer comes back up.
    if (!staleLockID) {
      this.selectEmployee(row, false);
      return;
    }
  }
 /**
   * The tab is being switched away from. Closes the drawer without touching `isSideBar`, so coming back
   * shows the drawer only if the user had left it open.
   */
  onTabDeactivated(): void {
    this.isActive = false;
    this.closeSidebarKeepingState();
  }

  /** Closes the drawer on the tab's own account, leaving the user's `isSideBar` choice as it was. */
  private closeSidebarKeepingState(): void {
    this.keepSideBarState = true;
    this.sidebarCommentsService.setWorkAssignmentSidebarStatus(false);
    this.keepSideBarState = false;
  }
  /**
   * The tab has been switched back to. Leaving it closed the drawer, and the sidebar only re-reads the
   * details it was showing when the open/closed status turns back on — so the drawer is reopened here,
   * provided `isSideBar` says the user left it open. The employee, the drill-down step, and the facility
   * that step was on were never cleared, so this pushes the same facility list back rather than making
   * the user find their employee again.
   */
  onTabActivated(): void {
    // The shell calls this before its own `activeTab` changes, so the input has not caught up yet.
    this.isActive = true;
    if (this.selectedEmployeeOID) {
      this.openOrUpdateSidebar();
      this.cdr.markForCheck();
    }
  }

  // ── Employee grid ───────────────────────────────────────────────────────────

  /** Grid rows after the filter and the active column sort. */
  get filteredEmployeeRows(): EmployeeGridRow[] {
    const term = this.filterText.trim().toLowerCase();
    const rows = term
      ? this.employees.filter(
          (row) =>
            row.name.toLowerCase().includes(term) ||
            row.code.toLowerCase().includes(term) ||
            row.department.toLowerCase().includes(term)
        )
      : this.employees;
    const direction = this.sortAscending ? 1 : -1;
    return [...rows].sort((a, b) => this.compareRows(a, b) * direction);
  }

  /** Every column falls back to name, so employees sharing a code or department stay alphabetical. */
  private compareRows(a: EmployeeGridRow, b: EmployeeGridRow): number {
    if (this.sortColumn === 'code') {
      return a.code.localeCompare(b.code) || a.name.localeCompare(b.name);
    }
    if (this.sortColumn === 'department') {
      return a.department.localeCompare(b.department) || a.name.localeCompare(b.name);
    }
    return a.name.localeCompare(b.name);
  }

  get totalCount(): number {
    return this.filteredEmployeeRows.length;
  }

  get employeeCount(): number {
    return this.employees.length;
  }

  get pagedEmployeeRows(): EmployeeGridRow[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredEmployeeRows.slice(start, start + this.pageSize);
  }

  get selectedEmployeeOID(): number {
    return Number(this.selectedEmployee?.OID) || 0;
  }

  /** Sort affordance for a column header: direction when active, the both-ways arrow when not. */
  sortIcon(column: EmployeeSortColumn): string {
    if (this.sortColumn !== column) {
      return 'si-arrow-up-down';
    }
    return this.sortAscending ? 'si-arrow-up' : 'si-arrow-down';
  }

  /** Sort state for the header's `aria-sort`. */
  sortDirection(column: EmployeeSortColumn): string {
    if (this.sortColumn !== column) {
      return 'none';
    }
    return this.sortAscending ? 'ascending' : 'descending';
  }

  /** Direction a click on this header would apply, announced to screen readers. */
  nextSortDirection(column: EmployeeSortColumn): string {
    if (this.sortColumn !== column) {
      return 'ascending';
    }
    return this.sortAscending ? 'descending' : 'ascending';
  }

  toggleSort(column: EmployeeSortColumn): void {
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
      this.clampPage();
      this.cdr.markForCheck();
    });
  }

  clearFilter(): void {
    this.onFilterChange('');
  }

  onPageChange(event: CustomEvent<{ page?: number; current?: number }>): void {
    const detail = event?.detail ?? {};
    this.ngZone.run(() => {
      this.currentPage = detail.page ?? detail.current ?? 1;
      this.cdr.markForCheck();
    });
  }

  /** Reads the employee dictionary once and keeps the rows for the life of the tab. */
  private loadEmployees(): void {
    this.subSink.sink = this.dictionaryService
      .getDictionary(DictionaryEnum.Employees, { MaxToReturn: EMPLOYEE_MAX_TO_RETURN }, false)
      .pipe(
        catchError(() => {
          this.toastService.ErrorToast('Failed to load employees', 'Please try again.');
          return of({} as DictLookupResults);
        })
      )
      .subscribe((results: DictLookupResults) => {
        // A lookup answers either `Results.Dict` or a bare `Results` array, the same two shapes
        // `Dictionaries.parseDictionary` reads.
        const returned = (results?.Results as { Dict?: EmployeeDictItem[] })?.Dict ?? results?.Results;
        const entries = (Array.isArray(returned) ? (returned as EmployeeDictItem[]) : []).filter(
          (item) => Number(item?.OID) > 0
        );
        const departmentKey = this.findDepartmentKey(results?.ColumnHeaders ?? [], entries[0]);

        this.employees = entries.map((term) => ({
          oid: Number(term.OID),
          code: term.Code ?? '',
          name: term.Name ?? term.DisplayValue ?? '',
          department: departmentKey ? this.readColumn(term, departmentKey) : '',
        }));
        this.clampPage();
        if (this.restoreState) {
          this.applyRestoreState();
        }
        this.cdr.markForCheck();
      });
  }

  /**
   * Key the department sits under in an employee entry, or '' when the lookup returned no such column.
   * `ColumnHeaders` names the extra columns the lookup reported, but an entry can spell its key slightly
   * differently, so the header is resolved against the entry's own keys — as `Dictionaries.getColumnName`
   * does — and the entry is scanned directly when the headers are silent.
   */
  private findDepartmentKey(headers: string[], sample: EmployeeDictItem | undefined): string {
    const matches = (name: string): boolean => normalizeColumn(name).includes(DEPARTMENT_COLUMN_MATCH);
    const entryKeys = sample ? Object.keys(sample) : [];

    const header = headers.find(matches);
    if (header) {
      return entryKeys.find((key) => normalizeColumn(key) === normalizeColumn(header)) ?? header;
    }

    const entryKey = entryKeys.find(matches);
    if (entryKey) {
      return entryKey;
    }

    return '';
  }

  /** Reads a lookup column off an entry. A column arrives either as plain text or as a nested term. */
  private readColumn(term: EmployeeDictItem, key: string): string {
    const value = term[key];
    if (typeof value === 'string') {
      return value.trim();
    }
    return (value as DictTerm)?.Name?.trim() ?? '';
  }

  /** Keeps the paginator on a page that still has rows after a filter or reload. */
  private clampPage(): void {
    const maxPage = Math.max(1, Math.ceil(this.totalCount / this.pageSize));
    if (this.currentPage > maxPage) {
      this.currentPage = maxPage;
    }
  }

  // ── Opening an employee ─────────────────────────────────────────────────────

  /**
   * Reads the employee's facilities and rules, then opens the drawer at the facility list.
   *
   * @param userInitiated the user clicked the row, which always opens the drawer. A restore passes false,
   *   so the drawer only comes back if `isSideBar` says it was left open.
   */
  selectEmployee(row: EmployeeGridRow, userInitiated = true): void {
    if (!row?.oid) {
      return;
    }
    if (userInitiated) {
      this.isSideBar = true;
    }
    // Reopening the same employee keeps their in-progress edits; switching employee discards nothing,
    // because unsaved edits are keyed per facility/rule and only ever belong to one employee.
    if (row.oid !== this.selectedEmployeeOID) {
      this.editedNodes.clear();
      this.loadedNodes.clear();
      this.ruleActive.clear();
      this.pendingFacilityRemovals.clear();
      this.heldFacilitiesStale = true;
    }

    this.selectedEmployee = { OID: row.oid, Name: row.name, Code: row.code };
    this.view = 'facilities';
    this.openFacilityOID = null;
    this.openRuleIndex = null;

    // The definition drives the "Assign facility" callout, which opens straight from the facility
    // list — so it is read alongside the employee rather than on demand.
    this.loadDefinitionFacilities();

    // GetRules locks the record it reads, so the lock held for the employee being left is given back
    // before another one is taken. Staff mode's GetAssign takes no lock, so there is nothing to give
    // back on that side — `releaseLock` is a no-op whenever `lockID` is already 0.
    this.releaseLock();

    if (this.priorityRuleAssignment) {
      this.readRuleAssignments(row);
    } else {
      this.readStaffAssignments(row);
    }
  }

  private readRuleAssignments(row: EmployeeGridRow): void {
    this.subSink.sink = this.readRulesWithDefinition(row.oid).subscribe({
      next: (response: HCMAssignWorkByRules) => {
        this.applyRules(response, row);
        this.reopenRestoredFacility();
        this.openOrUpdateSidebar();
        this.cdr.markForCheck();
      },
      error: () => {
        this.toastService.ErrorToast('Failed to load staff work rules', 'Please try again.');
        this.facilities = [];
        this.restoreFacilityOID = null;
        this.openOrUpdateSidebar();
        this.cdr.markForCheck();
      },
    });
  }

  /**
   * GetRules for the employee, answered only once the Assignment Definition (AssignMethByRules) is also
   * in hand. GetRules reports just the rules the employee holds data for; the definition lists every
   * rule at each facility, and `keepUnsavedAssignments` lays one over the other so the rest show as not
   * configured. Both reads run side by side, and the definition is cached after the first.
   */
  private readRulesWithDefinition(employeeOID: number): Observable<HCMAssignWorkByRules> {
    return forkJoin([this.hcmApiService.hCMAssignWorkByRulesGetRules(employeeOID), this.ensureDefinitionFacilities()]).pipe(
      map(([response]) => response)
    );
  }

  /**
   * Staff mode (site parameter N or empty): get employee header (name, title, department) once, then
   * get defined facilities and check each one for assignment data. The header comes from a separate
   * GetHeader endpoint since GetAssign returns it per-facility but with the same employee info repeated —
   * reading it once saves redundant API calls and ensures we have the data before the drawer opens.
   */
  private readStaffAssignments(row: EmployeeGridRow): void {
    // This method is only called for Staff mode, but guard explicitly in case flow changes.
    if (this.priorityRuleAssignment) {
      return;
    }

    this.subSink.sink = this.hcmApiService.hCMStaffAssignGetHeader(row.oid)
      .pipe(
        tap((header) => {
          this.employeeCode = header?.EmployeeCode || row.code || '';
          this.jobTitle = header?.JobTitle?.Name ?? '';
          this.department = header?.Department?.Name ?? '';
          if (this.department) {
            const cached = this.employees.find((employee) => employee.oid === row.oid);
            if (cached) {
              cached.department = this.department;
            }
            row.department = this.department;
          }
          if (header?.Employee?.OID) {
            this.selectedEmployee = { ...header.Employee };
          }
        }),
        switchMap(() =>
          this.ensureDefinitionFacilities()
            .pipe(switchMap((definitions) => this.readAllStaffAssignments(row.oid, definitions)))
        ),
        catchError(() => {
          this.toastService.ErrorToast('Failed to load employee information', 'Please try again.');
          return of([]);
        })
      )
      .subscribe({
        next: (results) => {
          this.applyStaffAssignmentsWithoutHeader(results);
          this.reopenRestoredFacility();
          this.openOrUpdateSidebar();
          this.cdr.markForCheck();
        },
        error: () => {
          this.toastService.ErrorToast('Failed to load staff work assignments', 'Please try again.');
          this.facilities = [];
          this.restoreFacilityOID = null;
          this.openOrUpdateSidebar();
          this.cdr.markForCheck();
        },
      });
  }

  /** One GetAssign per defined facility, paired back up with the facility it answered for. */
  private readAllStaffAssignments(
    employeeOID: number,
    definitions: WorkAssignmentFacilityRow[]
  ): Observable<{ facility: WorkAssignmentFacilityRow; response: HCMStaffAssign | null }[]> {
    if (!definitions.length) {
      return of([] as { facility: WorkAssignmentFacilityRow; response: HCMStaffAssign | null }[]);
    }
    return forkJoin(
      definitions.map((facility) =>
        this.hcmApiService
          .hCMStaffAssignGetAssign(employeeOID, facility.facilityOID)
          .pipe(
            map((response: HCMStaffAssign) => ({ facility, response })),
            catchError(() => of({ facility, response: null as HCMStaffAssign | null }))
          )
      )
    );
  }

  /**
   * Puts the drill-down step inside `facilityOID`, if the facility list currently holds it. Answers
   * whether it did. Only the step is set — the caller pushes the drawer, so the details carry
   * `facilities` and the restored `facilityOID` in one update.
   */
  private stepIntoFacility(facilityOID: number | null): boolean {
    if (!facilityOID || !this.facilities.some((facility) => facility.facilityOID === facilityOID)) {
      return false;
    }
    this.view = 'rules';
    this.openFacilityOID = facilityOID;
    this.openRuleIndex = null;
    return true;
  }

  /**
   * Settles the drill-down against the facilities GetRules just returned. A stored facility the employee
   * still holds is opened, with its rules re-read; one unassigned since drops the step back to the
   * facility list rather than leaving a rules step with no facility behind it.
   */
  private reopenRestoredFacility(): void {
    const facilityOID = this.restoreFacilityOID;
    this.restoreFacilityOID = null;
    if (this.stepIntoFacility(facilityOID)) {
      this.loadFacilityRuleDefs();
      return;
    }
    if (this.view !== 'facilities' && !this.openFacility) {
      this.view = 'facilities';
      this.openFacilityOID = null;
      this.openRuleIndex = null;
    }
  }

  private applyRules(response: HCMAssignWorkByRules, row: EmployeeGridRow): void {
    this.lockID = Number(response?.LockID) || 0;
    // A real lock is never granted with ID 0, so that value means someone else holds the record. The
    // read still returns their data, so the drawer opens read-through rather than being left empty.
    this.isInquiryMode = this.lockID === 0;
    if (this.isInquiryMode) {
      this.showRecordLockedModal(response?.LockMessage?.trim());
    }

    this.employeeCode = response?.EmployeeCode || row.code || '';
    this.jobTitle = response?.JobTitle?.Name ?? '';
    this.department = response?.Department?.Name ?? '';
    // GetRules is authoritative on the department, so the grid row takes it too — that also fills the
    // column in for an employee whose lookup entry did not carry one.
    if (this.department) {
      const cached = this.employees.find((employee) => employee.oid === row.oid);
      if (cached) {
        cached.department = this.department;
      }
      row.department = this.department;
    }
    if (response?.Employee?.OID) {
      this.selectedEmployee = { ...response.Employee };
    }

    const returned = (response?.Facilities ?? [])
      .filter((facility: HCMAssignWorkByRulesFacility) => Number(facility?.Facility?.OID) > 0)
      .map((facility: HCMAssignWorkByRulesFacility) => ({
        facilityOID: Number(facility.Facility.OID),
        name: facility.Facility.Name ?? '',
        rules: (facility.Rules ?? [])
          .filter((rule: HCMAssignWorkByRulesRule) => Number(rule?.Rule?.OID) > 0)
          .map((rule: HCMAssignWorkByRulesRule, index: number) => ({
            index,
            ruleOID: Number(rule.Rule.OID),
            ruleName: rule.Rule.Name ?? '',
            active: rule.Active ?? false,
            priority: rule.Priority ?? '',
            // The assignment-definition row OID. AssignmentExists — not this — says whether the
            // employee has data for the rule, so it is kept even when they do not.
            assignOID: Number(rule.AssignOID) || 0,
            configured: rule.AssignmentExists ?? false,
            savedAssignment: rule.AssignmentExists ?? false,
          })),
      }));

    this.facilities = this.keepUnsavedAssignments(returned);
  }

  /**
   * Staff mode: apply facility assignment data. Employee header info (name, title, department) is
   * already set by the caller from HCMStaffAssignGetHeader, so this just processes facility results.
   */
  private applyStaffAssignmentsWithoutHeader(
    results: { facility: WorkAssignmentFacilityRow; response: HCMStaffAssign | null }[]
  ): void {
    this.lockID = 0;
    this.isInquiryMode = false;

    const returned = results
      .map(({ facility, response }) => this.applyStaffFacility(facility, response))
      .filter((facility): facility is WorkAssignmentFacilityRow => !!facility);

    this.facilities = this.keepUnsavedAssignments(returned);
  }

  /**
   * Staff mode's counterpart to `applyRules` — built from one GetAssign per defined facility instead
   * of the one GetRules answer, since Staff mode has no bulk read. This is called by `reloadOpenEmployee`
   * (on Save) and during the old Rules-mode path; `readStaffAssignments` uses its counterpart that
   * assumes header data is already loaded.
   */
  private applyStaffAssignments(
    results: { facility: WorkAssignmentFacilityRow; response: HCMStaffAssign | null }[],
    row: EmployeeGridRow
  ): void {
    this.lockID = 0;
    this.isInquiryMode = false;

    // Collect employee info from any response (each GetAssign call for this employee returns the same
    // employee, so it doesn't matter which one we pull from — use the first with actual data).
    const answered = results.find((result) => result.response)?.response;
    this.employeeCode = answered?.EmployeeCode || row.code || '';
    this.jobTitle = answered?.JobTitle?.Name ?? '';
    this.department = answered?.Department?.Name ?? '';
    if (this.department) {
      const cached = this.employees.find((employee) => employee.oid === row.oid);
      if (cached) {
        cached.department = this.department;
      }
      row.department = this.department;
    }
    if (answered?.Employee?.OID) {
      this.selectedEmployee = { ...answered.Employee };
    }

    const returned = results
      .map(({ facility, response }) => this.applyStaffFacility(facility, response))
      .filter((facility): facility is WorkAssignmentFacilityRow => !!facility);

    this.facilities = this.keepUnsavedAssignments(returned);
  }

  /**
   * Turns one facility's GetAssign answer into the facility row the drawer edits, and caches the
   * field definitions and current values the same way `loadOpenRule` does for rules — so opening the
   * facility later needs only a dictionary-name lookup, no further GetAssign. Returns null when the
   * employee holds nothing at the facility, the same as GetRules leaving it out of `Facilities`.
   *
   * Builds a fresh row rather than mutating `definitionFacility` in place — that object is the shared,
   * cached Assignment Definition entry, reused for every employee this session.
   */
  private applyStaffFacility(
    definitionFacility: WorkAssignmentFacilityRow,
    response: HCMStaffAssign | null
  ): WorkAssignmentFacilityRow | null {
    const definitionRule = definitionFacility.rules[0];
    const key = this.ruleKey(definitionFacility.facilityOID, definitionRule.index);

    // A re-read (the reload after Save) keeps the dictionaries an earlier open already named. The drawer
    // stays on the facility it was showing, so nothing would name them again, and Add would then find
    // no dictionary to list values from.
    const named = this.ruleFields.get(definitionRule.ruleOID) ?? [];
    this.ruleFields.set(
      definitionRule.ruleOID,
      this.toStaffFields(response).map((field) => {
        const known = named.find((item) => item.level === field.level && item.dictNumber === field.dictNumber);
        return known?.dictionary !== undefined ? { ...field, dictionary: known.dictionary } : field;
      })
    );
    const nodes = this.readStaffAssignLevel(response?.PrimaryAssign);
    this.loadedNodes.set(key, nodes);

    if (!nodes.length) {
      return null;
    }
    return {
      facilityOID: definitionFacility.facilityOID,
      name: definitionFacility.name,
      rules: [{
        ...definitionRule,
        // Update the rule name to match the assignment prompt (e.g., "Location", "Department")
        // so the sidebar shows what's being assigned at this facility, not just "Assignment".
        ruleName: response?.PrimaryAssignPrompt || definitionRule.ruleName,
        configured: true,
        savedAssignment: true,
      }],
    };
  }

  /** Field definitions off one GetAssign answer. Secondary is offered only when the site defines one. */
  private toStaffFields(response: HCMStaffAssign | null): WorkAssignmentField[] {
    const fields: WorkAssignmentField[] = [
      {
        level: 1,
        prompt: response?.PrimaryAssignPrompt || 'Primary Assignment',
        dictNumber: Number(response?.PrimaryAssignDictNumber) || 0,
        isDict: response?.PrimaryAssignIsDict ?? false,
      },
    ];
    if (response?.SecondaryAssignPrompt || Number(response?.SecondaryAssignDictNumber) > 0) {
      fields.push({
        level: 2,
        prompt: response?.SecondaryAssignPrompt || 'Secondary Assignment',
        dictNumber: Number(response?.SecondaryAssignDictNumber) || 0,
        isDict: response?.SecondaryAssignIsDict ?? false,
      });
    }
    return fields;
  }

  /** Reads Primary (with nested Secondary) values into the same node tree the Rules side edits. */
  private readStaffAssignLevel(items: HCMStaffAssignPrimaryAssign[] | undefined): WorkAssignmentNode[] {
    return (items ?? [])
      .filter((item) => Number(item.PrimaryAssignDict?.OID) > 0 || !!item.PrimaryAssignString?.trim())
      .map((item) => ({
        term: {
          OID: Number(item.PrimaryAssignDict?.OID) || 0,
          Name: item.PrimaryAssignDict?.Name?.trim() || item.PrimaryAssignString?.trim() || '',
          Code: item.PrimaryAssignDict?.Code?.trim() ?? '',
        },
        children: (item.SecondaryAssign ?? [])
          .filter((secondary) => Number(secondary.SecondaryAssignDict?.OID) > 0 || !!secondary.SecondaryAssignString?.trim())
          .map((secondary) => ({
            term: {
              OID: Number(secondary.SecondaryAssignDict?.OID) || 0,
              Name: secondary.SecondaryAssignDict?.Name?.trim() || secondary.SecondaryAssignString?.trim() || '',
              Code: secondary.SecondaryAssignDict?.Code?.trim() ?? '',
            },
            children: [] as WorkAssignmentNode[],
          })),
      }));
  }

  /** Writes the tree back into PrimaryAssign/SecondaryAssign, the way `buildAssignLevel` writes Assign1..4. */
  private buildStaffAssignLevel(nodes: WorkAssignmentNode[]): HCMStaffAssignPrimaryAssign[] {
    return (nodes ?? []).map((node) => ({
      PrimaryAssignDict: { OID: Number(node.term?.OID) || 0, Name: node.term?.Name ?? '', Code: node.term?.Code ?? '' },
      PrimaryAssignString: node.term?.Name ?? '',
      SecondaryAssign: (node.children ?? []).map((child) => ({
        SecondaryAssignDict: { OID: Number(child.term?.OID) || 0, Name: child.term?.Name ?? '', Code: child.term?.Code ?? '' },
        SecondaryAssignString: child.term?.Name ?? '',
      })),
    }));
  }

  /**
   * Adds back facilities the screen is already holding that GetRules did not return, where the user has
   * unsaved edits against them.
   *
   * An assignment is not stored anywhere of its own - the employee works a facility because they hold an
   * assignment record against one of its rules - so a facility assigned this session is absent from every
   * read until Save writes one (`seedAssignedFacility`). Taking the read at face value would drop it, and
   * a restore, which re-reads the employee, would come back to "No facilities assigned" while the edits
   * that made the assignment are still sitting in `editedNodes` keeping Save enabled.
   */
  private keepUnsavedAssignments(read: WorkAssignmentFacilityRow[]): WorkAssignmentFacilityRow[] {
    const stored = this.storedUnconfiguredFacilities()[this.selectedEmployeeOID] ?? [];
    const held = this.heldFacilitiesStale ? [] : this.facilities;
    this.heldFacilitiesStale = false;
    // The rows already on screen come first, so the indexes unsaved edits are keyed under hold; then
    // the Assignment Definition, which lists every rule the facility has; then the session copy.
    const returned = read.map((facility) =>
      this.keepUnconfiguredRules(
        facility,
        held.find((item) => item.facilityOID === facility.facilityOID) ??
          (this.definitionFacilities ?? []).find((item) => item.facilityOID === facility.facilityOID) ??
          stored.find((item) => item.facilityOID === facility.facilityOID)
      )
    );
    const returnedOIDs = new Set(returned.map((facility) => facility.facilityOID));
    const unsaved = this.facilities.filter(
      (facility) =>
        !returnedOIDs.has(facility.facilityOID) &&
        facility.rules?.some((rule) => this.editedNodes.has(this.ruleKey(facility.facilityOID, rule.index)))
    );
    // Facilities saved while unconfigured have no record for any read to return, so they come from
    // session storage instead.
    const keptOIDs = new Set([...returnedOIDs, ...unsaved.map((facility) => facility.facilityOID)]);
    const unconfigured = stored.filter((facility) => !keptOIDs.has(facility.facilityOID));
    unsaved.push(...unconfigured);
    if (!unsaved.length) {
      return returned;
    }
    return [...returned, ...unsaved].sort((left, right) => left.name.localeCompare(right.name));
  }

  /**
   * Lays a read facility over the rows already held for it, so the rules the read left out stay on the
   * list. GetRules only reports the rules an employee holds data for, so the facility's other rules —
   * listed by the Assignment Definition (AssignMethByRules) — would otherwise be missing from the drawer.
   *
   * The held order is kept, and with it each rule's `index` — the key `editedNodes`, `loadedNodes` and
   * `ruleActive` are held under. A rule only the read reports goes on the end. A held rule the read left
   * out is shown as not configured, unless it carries an unsaved edit.
   */
  private keepUnconfiguredRules(
    facility: WorkAssignmentFacilityRow,
    held: WorkAssignmentFacilityRow | undefined
  ): WorkAssignmentFacilityRow {
    if (!held?.rules?.length) {
      return facility;
    }
    const readRules = facility.rules ?? [];
    const heldOIDs = new Set(held.rules.map((rule) => rule.ruleOID));
    const rules = held.rules.map((heldRule, index) => {
      const readRule = readRules.find((rule) => rule.ruleOID === heldRule.ruleOID);
      if (readRule) {
        const merged = { ...readRule, index };
        return { ...merged, configured: this.isRuleConfigured(facility.facilityOID, merged) };
      }
      if (this.editedNodes.has(this.ruleKey(facility.facilityOID, heldRule.index))) {
        return { ...heldRule, index };
      }
      return { ...heldRule, index, configured: false, savedAssignment: false };
    });
    readRules
      .filter((rule) => !heldOIDs.has(rule.ruleOID))
      .forEach((rule) => rules.push({ ...rule, index: rules.length }));
    return { ...facility, rules };
  }

  /**
   * Whether a rule holds any assignment values. An unsaved edit decides first, then the values last
   * read or saved for it, and only then the server's `AssignmentExists` — so a rule whose values have
   * all been removed goes back to not configured rather than staying configured off an older read.
   */
  private isRuleConfigured(facilityOID: number, rule: WorkAssignmentRuleRow): boolean {
    const key = this.ruleKey(facilityOID, rule.index);
    const edited = this.editedNodes.get(key);
    if (edited) {
      return edited.length > 0;
    }
    const loaded = this.loadedNodes.get(key);
    if (loaded) {
      return loaded.length > 0;
    }
    return rule.savedAssignment;
  }

  // ── Drawer ──────────────────────────────────────────────────────────────────

  private registerForWorkAssignmentSidebar(): void {
    this.subSink.sink = this.sidebarCommentsService.getWorkAssignmentSidebarStatus().subscribe((status: boolean) => {
      // Closing the drawer leaves the employee selected and their unsaved edits intact — the page
      // footer still owns the save, and clicking the row reopens the drawer where it left off.
      const changed = this.workAssignmentSidebarEnabled !== status;
      this.workAssignmentSidebarEnabled = status;
      // Keeps `isSideBar` in session storage in step with the drawer. Only on an actual open/close, so
      // the status replayed on subscribe does not overwrite a stored copy before it has been restored,
      // and not when the tab closed the drawer itself on the way out (`keepSideBarState`).
      if (changed && !this.keepSideBarState) {
        this.isSideBar = status;
        this.writeOwnState();
      }
      this.cdr.markForCheck();
    });

    this.subSink.sink = this.sidebarCommentsService.workAssignmentNavigate$.subscribe((request) =>
      this.navigate(request)
    );

    this.subSink.sink = this.sidebarCommentsService.workAssignmentNodesChange$.subscribe((nodes) =>
      this.applyNodeChange(nodes)
    );

    this.subSink.sink = this.sidebarCommentsService.workAssignmentFacilityChange$.subscribe((request) =>
      this.applyFacilityChange(request)
    );
  }

  private navigate(request: WorkAssignmentNavigateRequest): void {
    if (!request) {
      return;
    }
    this.view = request.view;
    this.openFacilityOID = request.view === 'facilities' ? null : request.facilityOID ?? this.openFacilityOID;
    this.openRuleIndex = request.view === 'rule' ? request.ruleIndex ?? null : null;

    if (this.view === 'rule') {
      this.loadOpenRule();
      return;
    }

    this.openOrUpdateSidebar();

    // Staff mode has no per-rule definition read to refresh from — the facility's one synthetic rule
    // already carries everything GetAssign returned when the employee was read.
    if (this.view === 'rules' && this.priorityRuleAssignment) {
      this.loadFacilityRuleDefs();
    }
  }

  /**
   * Re-reads each of the open facility's rules from the assignment definition. GetRules answers with
   * the whole employee in one go, and a rule's definition — its priority, whether it is still active,
   * and whether the employee has data against it — can have moved on since, so opening a facility asks
   * for the current state of the rules it is about to list.
   */
  private loadFacilityRuleDefs(): void {
    const facility = this.openFacility;
    const employeeOID = this.selectedEmployeeOID;
    if (!facility?.rules?.length || !employeeOID) {
      return;
    }

    // One read per rule, each keyed by the definition row it belongs to. A failure leaves that rule
    // showing what GetRules said rather than emptying the list.
    const reads = facility.rules.map((rule) =>
      this.hcmApiService
        .hCMAssignWorkByRulesGetDef(employeeOID, facility.facilityOID, rule.assignOID ?? 0)
        .pipe(catchError(() => of(null as HCMAssignWorkByRulesRule | null)))
    );

    this.subSink.sink = forkJoin(reads).subscribe((definitions) => {
      definitions.forEach((definition, index) => {
        const rule = facility.rules[index];
        if (!definition || !rule) {
          return;
        }
        if (Number(definition.Rule?.OID) > 0) {
          rule.ruleOID = Number(definition.Rule.OID);
          rule.ruleName = definition.Rule.Name ?? rule.ruleName;
        }
        if (Number(definition.AssignOID) > 0) {
          rule.assignOID = Number(definition.AssignOID);
        }
        rule.active = definition.Active ?? rule.active;
        rule.priority = definition.Priority ?? rule.priority;
        rule.savedAssignment = definition.AssignmentExists ?? rule.savedAssignment;
        rule.configured = this.isRuleConfigured(facility.facilityOID, rule);
      });
      this.refreshSidebar();
      this.cdr.markForCheck();
    });
  }

  // ── Assigning facilities ────────────────────────────────────────────────────

  /**
   * Facilities the employee can still be given. Only facilities defined in the Assignment Definition
   * can be assigned, since the rules they are worked by come from there.
   */
  private get assignableFacilities(): WorkAssignmentAssignableFacility[] {
    const held = new Set(this.facilities.map((facility) => facility.facilityOID));
    return (this.definitionFacilities ?? [])
      .filter((facility) => !held.has(facility.facilityOID))
      .map((facility) => ({
        facilityOID: facility.facilityOID,
        name: facility.name,
        ruleCount: facility.rules?.length ?? 0,
      }));
  }

  /** Reads the Assignment Definition once; every later employee reuses the cached list. */
  private loadDefinitionFacilities(): void {
    if (this.definitionFacilities || this.loadingAssignable) {
      return;
    }
    this.subSink.sink = this.ensureDefinitionFacilities().subscribe();
  }

  /**
   * The cached Assignment Definition, read on first ask and shared with whoever asks while that read
   * is still in flight — `loadDefinitionFacilities` (fire-and-forget, for the "Assign facility"
   * callout) and `readStaffAssignments` (which needs the list itself, to know which facilities to
   * check) can both land on the same employee at once.
   */
  private ensureDefinitionFacilities(): Observable<WorkAssignmentFacilityRow[]> {
    if (this.definitionFacilities) {
      return of(this.definitionFacilities);
    }
    if (!this.definitionFacilities$) {
      this.loadingAssignable = true;
      const source$ = this.priorityRuleAssignment
        ? this.loadRuleDefinitionFacilities()
        : this.loadStaffDefinitionFacilities();
      this.definitionFacilities$ = source$.pipe(
        tap((facilities) => {
          this.definitionFacilities = facilities;
          this.loadingAssignable = false;
          this.refreshSidebar();
          this.cdr.markForCheck();
        }),
        shareReplay(1)
      );
    }
    return this.definitionFacilities$;
  }

  private loadRuleDefinitionFacilities(): Observable<WorkAssignmentFacilityRow[]> {
    return this.hcmApiService.hCMAssignMethByRulesGet().pipe(
      catchError(() => {
        this.toastService.ErrorToast('Failed to load facilities', 'Please try again.');
        return of({} as HCMAssignMethByRules);
      }),
      map((response: HCMAssignMethByRules) =>
        (response?.Facilities ?? [])
          .filter((facility: HCMAssignMethByRulesFacility) => Number(facility?.Facility?.OID) > 0)
          .map((facility: HCMAssignMethByRulesFacility) => ({
            facilityOID: Number(facility.Facility.OID),
            name: facility.Facility.Name ?? '',
            rules: (facility.Rules ?? [])
              .filter((rule: HCMAssignMethByRulesRule) => Number(rule?.Rule?.OID) > 0)
              .map((rule: HCMAssignMethByRulesRule, index: number) => ({
                index,
                ruleOID: Number(rule.Rule.OID),
                ruleName: rule.Rule.Name ?? '',
                active: rule.Active ?? false,
                priority: rule.Priority ?? '',
                // Same assignment-definition row OID the work-by-rules read returns, and the key
                // GetAssData/SetAssData need — the employee simply has no values against it yet.
                assignOID: Number(rule.AssignOID) || 0,
                configured: false,
                savedAssignment: false,
              })),
          }))
          .sort((left, right) => left.name.localeCompare(right.name))
      )
    );
  }

  /**
   * Staff mode's facility definition — one entry per facility, each standing in for that facility's
   * own Primary/Secondary assignment rather than a list of rules. `MultipleAssignment` is not
   * per-facility, so it is cached once here for `save` to pass straight back through.
   */
  private loadStaffDefinitionFacilities(): Observable<WorkAssignmentFacilityRow[]> {
    return this.hcmApiService.hCMStaffAssignMethodGet().pipe(
      catchError(() => {
        this.toastService.ErrorToast('Failed to load facilities', 'Please try again.');
        return of({} as HCMStaffAssignMethod);
      }),
      map((response: HCMStaffAssignMethod) => {
        this.staffAssignMultiple = response?.MultipleAssignment ?? false;
        return (response?.Assignments ?? [])
          .filter((assignment) => Number(assignment?.Facility?.OID) > 0)
          .map((assignment) => ({
            facilityOID: Number(assignment.Facility.OID),
            name: assignment.Facility.Name ?? '',
            rules: [staffRuleRow(Number(assignment.Facility.OID))],
          }))
          .sort((left, right) => left.name.localeCompare(right.name));
      })
    );
  }

  /** Adds or drops facilities on the open employee's list at the drawer's request. */
  private applyFacilityChange(request: WorkAssignmentFacilityChangeRequest): void {
    if (!request?.facilityOIDs?.length || !this.selectedEmployee || this.isInquiryMode) {
      return;
    }
    if (request.action === 'assign') {
      this.assignFacilities(request.facilityOIDs);
      return;
    }
    this.unassignFacilities(request.facilityOIDs);
  }

  private assignFacilities(facilityOIDs: number[]): void {
    const held = new Set(this.facilities.map((facility) => facility.facilityOID));
    const added = facilityOIDs
      .filter((oid) => !held.has(oid))
      .map((oid) => (this.definitionFacilities ?? []).find((facility) => facility.facilityOID === oid))
      .filter((facility): facility is WorkAssignmentFacilityRow => !!facility)
      // Copied, so editing this employee's rule rows never touches the cached definition.
      .map((facility) => ({
        facilityOID: facility.facilityOID,
        name: facility.name,
        rules: facility.rules.map((rule) => ({ ...rule })),
      }));

    if (!added.length) {
      return;
    }

    this.facilities = [...this.facilities, ...added].sort((left, right) => left.name.localeCompare(right.name));
    added.forEach((facility) => this.seedAssignedFacility(facility));
    this.openOrUpdateSidebar();
    this.toastService.genericToast(
      added.length === 1 ? 'Facility assigned' : `${added.length} facilities assigned`,
      'Save the page to keep the assignment.',
      'success'
    );
    this.cdr.markForCheck();
  }

  /**
   * Records a freshly assigned facility's rules as edits, which is what puts Save and the pill's
   * unsaved-changes icon within reach — both read `saveDisabled`.
   *
   * The assignment is not held anywhere of its own: an employee works a facility because they have an
   * assignment record against one of its rules, so nothing survives the next read until a rule is
   * written. Each active rule therefore starts out edited holding the values it already has — none, on
   * a fresh assignment, which is the same "assigns all work that matches this rule" the drawer shows
   * for a rule with an empty value tree. A rule the user then configures replaces that entry.
   *
   * An inactive rule is left out: its card is not even clickable, and it assigns no work. A facility
   * whose rules are all inactive therefore seeds nothing and leaves Save disabled, since there is no
   * rule the employee could be given.
   */
  private seedAssignedFacility(facility: WorkAssignmentFacilityRow): void {
    facility.rules
      ?.filter((rule) => rule.active)
      .forEach((rule) => {
        const key = this.ruleKey(facility.facilityOID, rule.index);
        if (!this.editedNodes.has(key)) {
          this.editedNodes.set(key, this.loadedNodes.get(key) ?? []);
        }
        this.primeRuleFields(rule, facility);
      });
  }

  /**
   * Reads a rule's assignment variables before the drawer has opened it. The write reports how many
   * levels the rule has, and that count comes from this read — a rule assigned but never opened would
   * otherwise be written as having none. Already-known rules are left alone; opening one re-reads it
   * anyway, along with the dictionaries the picker needs.
   */
  private primeRuleFields(rule: WorkAssignmentRuleRow, facility: WorkAssignmentFacilityRow): void {
    if (this.ruleFields.has(rule.ruleOID)) {
      return;
    }
    if (!this.priorityRuleAssignment) {
      this.primeStaffFields(rule, facility);
      return;
    }
    this.subSink.sink = this.hcmApiService
      .hCMAssignWorkByRulesGetProp(rule.ruleOID)
      .pipe(catchError(() => of(null as HCMAssignWorkByRulesFormData | null)))
      .subscribe((formData: HCMAssignWorkByRulesFormData | null) => {
        if (formData) {
          this.ruleFields.set(rule.ruleOID, this.toFields(formData));
        }
      });
  }

  /**
   * Staff mode's counterpart — a facility just assigned has never been read for this employee, so its
   * field definitions (Primary/Secondary prompts and dictionaries) come from the same GetAssign that
   * would answer for an unassigned employee, rather than from a props-style endpoint.
   */
  private primeStaffFields(rule: WorkAssignmentRuleRow, facility: WorkAssignmentFacilityRow): void {
    const employeeOID = this.selectedEmployeeOID;
    if (!employeeOID) {
      return;
    }
    this.subSink.sink = this.hcmApiService
      .hCMStaffAssignGetAssign(employeeOID, facility.facilityOID)
      .pipe(catchError(() => of(null as HCMStaffAssign | null)))
      .subscribe((response) => {
        this.ruleFields.set(rule.ruleOID, this.toStaffFields(response));
      });
  }

  /**
   * A facility is only dropped locally. There is no endpoint that deletes an employee's assignment,
   * so a facility with saved assignment data has to stay until the API offers one — removing it here
   * would leave the server record in place and quietly disagree with the screen.
   */
  private unassignFacilities(facilityOIDs: number[]): void {
    const removed: string[] = [];

    facilityOIDs.forEach((oid) => {
      const facility = this.facilities.find((item) => item.facilityOID === oid);
      if (!facility) {
        return;
      }
      removed.push(facility.name);

      (facility.rules ?? []).forEach((rule) => {
        const key = this.ruleKey(oid, rule.index);
        if (rule.savedAssignment) {
          this.editedNodes.set(key, []);
        } else {
          this.editedNodes.delete(key);
        }
        this.loadedNodes.delete(key);
        this.ruleActive.delete(key);
      });

      this.pendingFacilityRemovals.set(oid, facility);
      this.facilities = this.facilities.filter((item) => item.facilityOID !== oid);
    });

    if (removed.length) {
      this.openOrUpdateSidebar();
      this.toastService.genericToast(
        removed.length === 1 ? 'Facility unassigned' : `${removed.length} facilities unassigned`,
        removed.length === 1 ? `${removed[0]} will be removed when you save the page.` : removed.join(', '),
        'success'
      );
    }
    this.cdr.markForCheck();
  }

  /** Reads the open rule's assignment variables and current values, then renders the editor. */
  private loadOpenRule(): void {
    const rule = this.openRule;
    if (!rule) {
      return;
    }
    if (!this.priorityRuleAssignment) {
      this.loadOpenStaffFacility(rule);
      return;
    }

    const key = this.ruleKey(this.openFacilityOID, rule.index);
    this.loadingRule = true;
    this.openOrUpdateSidebar();

    // Opening a rule runs the same three reads, in this order, every time — nothing is served from a
    // previous open. The properties name the levels and their fileman numbers, the assignment data
    // gives the employee's values, and each number is then translated into the dictionary its values
    // come from. The last two cannot start any earlier: they are keyed by what the properties return.
    const fields$: Observable<WorkAssignmentField[]> = this.hcmApiService
      .hCMAssignWorkByRulesGetProp(rule.ruleOID)
      .pipe(
        map((formData: HCMAssignWorkByRulesFormData) => this.toFields(formData)),
        catchError(() => {
          this.toastService.ErrorToast('Failed to load rule fields', 'Please try again.');
          return of([] as WorkAssignmentField[]);
        })
      );

    this.subSink.sink = fields$
      .pipe(
        switchMap((fields: WorkAssignmentField[]) =>
          this.readAssignmentValues(rule).pipe(map((values: HCMAssignWorkByRulesAssData) => ({ fields, values })))
        ),
        switchMap(({ fields, values }) =>
          this.withDictionaries(fields).pipe(map((named: WorkAssignmentField[]) => ({ fields: named, values })))
        )
      )
      .subscribe(({ fields, values }) => {
        this.ruleFields.set(rule.ruleOID, fields);
        if (values?.RuleActive) {
          this.ruleActive.set(key, values.RuleActive);
        }
        // The read is the server's current answer, so it replaces what an earlier open recorded. An
        // unsaved edit is held separately and still wins on screen, so nothing typed is lost here.
        this.loadedNodes.set(key, this.readAssignLevel(values?.Assign1 as AssignLevelItem[], 1));
        this.loadingRule = false;
        this.openOrUpdateSidebar();
        this.cdr.markForCheck();
      });
  }

  /**
   * Staff mode's counterpart — the facility's fields and values are already known, from the GetAssign
   * done when the employee was read (or, for a facility just assigned, from `primeStaffFields`). The
   * one thing that read cannot supply is which dictionary each level's picker searches, so this is
   * where that gets resolved, the first time the facility is opened.
   */
  private loadOpenStaffFacility(rule: WorkAssignmentRuleRow): void {
    const fields = this.ruleFields.get(rule.ruleOID) ?? [];
    if (fields.some((field) => field.dictionary !== undefined)) {
      this.openOrUpdateSidebar();
      return;
    }

    this.loadingRule = true;
    this.openOrUpdateSidebar();

    this.subSink.sink = this.withDictionaries(fields).subscribe((named) => {
      this.ruleFields.set(rule.ruleOID, named);
      this.loadingRule = false;
      this.openOrUpdateSidebar();
      this.cdr.markForCheck();
    });
  }

  /**
   * The employee's held values for one rule. Employee + facility + the definition's AssignOID is what
   * identifies the record. It is read even for a rule with no values yet — the API answers with an
   * empty record — and a failure is tolerated so the editor stays usable.
   */
  private readAssignmentValues(rule: WorkAssignmentRuleRow): Observable<HCMAssignWorkByRulesAssData> {
    return this.hcmApiService
      .hCMAssignWorkByRulesGetAssData(this.selectedEmployeeOID, this.openFacilityOID ?? 0, rule.assignOID ?? 0)
      .pipe(catchError(() => of({} as HCMAssignWorkByRulesAssData)));
  }

  /**
   * Names the dictionary behind each of the rule's fileman numbers, one read at a time. Every number
   * the properties reported is translated on every open; a number appearing at two levels is only
   * asked about once. The translation cannot be worked out on this side: 342 is `ProviderGroups_242`
   * and 605 is `EncounterType_505`, so the name a number carries does not follow from the number.
   */
  private withDictionaries(fields: WorkAssignmentField[]): Observable<WorkAssignmentField[]> {
    const numbers = [...new Set(fields.filter((field) => field.dictNumber > 0).map((field) => field.dictNumber))];

    if (!numbers.length) {
      return of(this.applyDictionaries(fields, new Map<number, Dictionary>()));
    }

    return from(numbers).pipe(
      concatMap((dictNumber) =>
        this.resolveDictionaryNumber(dictNumber).pipe(map((dictionary) => ({ dictNumber, dictionary })))
      ),
      toArray(),
      map((resolved) => {
        const named = new Map<number, Dictionary>();
        resolved
          .filter((entry) => !!entry.dictionary)
          .forEach((entry) => named.set(entry.dictNumber, entry.dictionary));
        return this.applyDictionaries(fields, named);
      })
    );
  }

  /**
   * `Dictionary` the fileman number stands for, as the server names it, or null when it names none.
   * A read that fails is answered with null too, so one unnameable level never costs the rest of the
   * editor.
   */
  private resolveDictionaryNumber(filemanNumber: number): Observable<Dictionary | null> {
    return this.dictionaryService
      .getFilemanDictionaryEnum(filemanNumber)
      .pipe(catchError(() => of(null as Dictionary | null)));
  }

  /** Hands each level the dictionary named for its number, so the editor never sees the number alone. */
  private applyDictionaries(
    fields: WorkAssignmentField[],
    named: Map<number, Dictionary>
  ): WorkAssignmentField[] {
    return fields.map((field) => ({
      ...field,
      dictionary: named.get(field.dictNumber) ?? null,
    }));
  }

  /** Accepts an edited value tree from the drawer and marks the rule as needing a save. */
  private applyNodeChange(nodes: WorkAssignmentNode[]): void {
    const rule = this.openRule;
    if (!rule || this.openFacilityOID == null || this.isInquiryMode) {
      return;
    }
    const key = this.ruleKey(this.openFacilityOID, rule.index);
    this.editedNodes.set(key, nodes ?? []);
    rule.configured = this.isRuleConfigured(this.openFacilityOID, rule);
    this.openOrUpdateSidebar();
    this.selectionChanged.next();
    this.cdr.markForCheck();
  }

  private get openFacility(): WorkAssignmentFacilityRow | null {
    if (this.openFacilityOID == null) {
      return null;
    }
    return this.facilities.find((facility) => facility.facilityOID === this.openFacilityOID) ?? null;
  }

  private get openRule() {
    if (this.openRuleIndex == null) {
      return null;
    }
    return this.openFacility?.rules?.[this.openRuleIndex] ?? null;
  }

  private openOrUpdateSidebar(): void {
    if (!this.selectedEmployee) {
      return;
    }
    // Off screen the details are still pushed and the tab's copy kept current below; only the drawer
    // itself waits for the tab to be shown (see `isActive`), and stays down once the user has closed it
    // (see `isSideBar`) until they open an employee again.
    if (this.isActive && this.isSideBar) {
      if (!this.authenticationService.getSideBarState()) {
        this.authenticationService.setSideBarState(true, false);
      }
      if (!this.workAssignmentSidebarEnabled) {
        this.sidebarCommentsService.setWorkAssignmentSidebarStatus(true);
      }
    }

    const rule = this.openRule;
    const key = rule ? this.ruleKey(this.openFacilityOID, rule.index) : '';

    this.sidebarCommentsService.setWorkAssignmentDetails({
      employeeOID: this.selectedEmployeeOID,
      employeeName: this.selectedEmployee.Name ?? '',
      employeeNo: this.employeeCode,
      jobTitle: this.jobTitle,
      department: this.department,
      view: this.view,
      facilities: this.facilities,
      assignableFacilities: this.assignableFacilities,
      loadingAssignable: this.loadingAssignable,
      facilityOID: this.openFacilityOID ?? undefined,
      ruleIndex: this.openRuleIndex ?? undefined,
      fields: rule ? this.ruleFields.get(rule.ruleOID) ?? [] : [],
      nodes: rule ? this.editedNodes.get(key) ?? this.loadedNodes.get(key) ?? [] : [],
      loadingRule: this.loadingRule,
      isReadOnly: this.isInquiryMode,
    });

    // Every change the drawer shows — the employee opened, a facility drilled into, one assigned or
    // unassigned — comes through here, so this is where the tab's own copy is kept current. Writing it
    // now rather than only on the way out also covers the screen being left in a way that runs no
    // teardown at all.
    this.writeOwnState();
  }

  /** Pushes the current state only when the drawer is already showing, never forcing it open. */
  private refreshSidebar(): void {
    if (this.workAssignmentSidebarEnabled) {
      this.openOrUpdateSidebar();
    }
  }

  private ruleKey(facilityOID: number | null, ruleIndex: number): string {
    return `${facilityOID ?? 0}:${ruleIndex}`;
  }

  // ── Payload mapping ─────────────────────────────────────────────────────────

  private toFields(formData: HCMAssignWorkByRulesFormData): WorkAssignmentField[] {
    const count = Math.min(Number(formData?.NumberOfAssignVars) || 0, MAX_ASSIGN_LEVELS);
    const prompts = [formData?.Assign1Prompt, formData?.Assign2Prompt, formData?.Assign3Prompt, formData?.Assign4Prompt];
    const dictNumbers = [
      formData?.Assign1DictNumber,
      formData?.Assign2DictNumber,
      formData?.Assign3DictNumber,
      formData?.Assign4DictNumber,
    ];
    const isDicts = [formData?.Assign1IsDict, formData?.Assign2IsDict, formData?.Assign3IsDict, formData?.Assign4IsDict];

    return Array.from({ length: count }, (_unused, position) => ({
      level: position + 1,
      prompt: prompts[position] ?? `Value ${position + 1}`,
      dictNumber: Number(dictNumbers[position]) || 0,
      isDict: isDicts[position] ?? false,
    }));
  }

  /** Reads one Assign level of the payload into the tree the drawer edits. */
  private readAssignLevel(items: AssignLevelItem[] | undefined, level: number): WorkAssignmentNode[] {
    return (items ?? []).map((item) => ({
      // Each entry names its value twice — as a dictionary term and as a plain string — and either can
      // come back present but blank. Taking `Dict` whole let an empty `Dict.Name` hide a populated
      // sibling `Name`, which drew one nameless card per saved value once a rule was read back.
      term: {
        OID: Number(item.Dict?.OID) || 0,
        Name: item.Dict?.Name?.trim() || item.Name?.trim() || '',
        Code: item.Dict?.Code?.trim() ?? '',
      },
      children:
        level < MAX_ASSIGN_LEVELS ? this.readAssignLevel(item.Assign2 ?? item.Assign3 ?? item.Assign4, level + 1) : [],
    }));
  }

  /** Writes the tree back into the level-specific Assign1..Assign4 keys the payload expects. */
  private buildAssignLevel(nodes: WorkAssignmentNode[], level: number): AssignLevelItem[] {
    return (nodes ?? []).map((node) => {
      const item: AssignLevelItem = {
        Dict: { OID: Number(node.term?.OID) || 0, Name: node.term?.Name ?? '', Code: node.term?.Code ?? '' },
        Name: node.term?.Name ?? '',
      };
      if (level < MAX_ASSIGN_LEVELS && node.children?.length) {
        const children = this.buildAssignLevel(node.children, level + 1);
        if (level === 1) {
          item.Assign2 = children;
        } else if (level === 2) {
          item.Assign3 = children;
        } else {
          item.Assign4 = children;
        }
      }
      return item;
    });
  }

  // ── Save ────────────────────────────────────────────────────────────────────

  /** saveDisabled - gated only by isInquiryMode; isDirty tracks edits separately for the pill. */
  get saveDisabled(): boolean {
    return this.isInquiryMode;
  }

  /** isDirty - true once a rule has been edited this session; drives the pill's unsaved-changes indicator. */
  get isDirty(): boolean {
    return this.editedNodes.size > 0;
  }

  public triggerSave(saveAndClose: boolean = false): void {
    this.save(saveAndClose);
  }

  /**
   * Persists every rule (or, in Staff mode, every facility) edited this session. Both SetAssData and
   * Set take one record at a time, so a save is one call per edited entry, followed by a reload so the
   * saved-state flags come back in step with what the server now holds.
   */
  save(saveAndClose: boolean = false): void {
    if (this.saveDisabled) {
      return;
    }
    const employeeOID = this.selectedEmployeeOID;
    if (!employeeOID) {
      return;
    }

    const requests: Observable<boolean>[] = this.priorityRuleAssignment
      ? this.buildRuleSaveRequests()
      : this.buildStaffSaveRequests();

    if (!requests.length) {
      // No edits: skip API call but emit saveComplete for Save & Close to work
      this.editedNodes.clear();
      this.saveComplete.emit(saveAndClose);
      return;
    }

    this.subSink.sink = forkJoin(requests).subscribe({
      next: () => {
        // What was just written is now the server's state, so it becomes the loaded baseline rather
        // than being thrown away. Clearing both maps emptied the only source openOrUpdateSidebar reads
        // values from, so the reload straight after this blanked the rule the drawer was still showing.
        this.editedNodes.forEach((nodes, key) => this.loadedNodes.set(key, nodes));
        this.storeUnconfiguredFacilities();
        this.editedNodes.clear();
        this.pendingFacilityRemovals.clear();
        this.toastService.successToast();
        if (!saveAndClose) {
          this.reloadOpenEmployee();
        }
        this.saveComplete.emit(saveAndClose);
      },
      error: (err: { message?: string }) =>
        this.toastService.ErrorToast('Unable to save', err?.message ?? 'An error occurred'),
    });
  }

  private buildRuleSaveRequests(): Observable<boolean>[] {
    return [...this.editedNodes.entries()]
      .map(([key, nodes]) => this.buildAssDataRequest(key, nodes))
      .filter((request): request is HCMAssignWorkByRulesAssData => request !== null)
      .map((request) => this.hcmApiService.hCMAssignWorkByRulesSetAssData(request));
  }

  private buildStaffSaveRequests(): Observable<boolean>[] {
    return [...this.editedNodes.entries()]
      .map(([key, nodes]) => this.buildStaffAssignRequest(key, nodes))
      .filter((request): request is HCMStaffAssign => request !== null)
      .map((request) => this.hcmApiService.hCMStaffAssignSet(request));
  }

  private buildAssDataRequest(key: string, nodes: WorkAssignmentNode[]): HCMAssignWorkByRulesAssData | null {
    const [facilityPart, rulePart] = key.split(':');
    const facilityOID = Number(facilityPart);
    const ruleIndex = Number(rulePart);
    const facility =
      this.facilities.find((item) => item.facilityOID === facilityOID) ?? this.pendingFacilityRemovals.get(facilityOID);
    const rule = facility?.rules?.[ruleIndex];
    if (!facility || !rule) {
      return null;
    }

    return {
      Facility: { OID: facility.facilityOID, Name: facility.name },
      EmployeeCode: this.employeeCode,
      Employee: {
        OID: this.selectedEmployeeOID,
        Name: this.selectedEmployee?.Name ?? '',
        Code: this.selectedEmployee?.Code ?? '',
      },
      // The assignment-definition row this data belongs to, exactly as the read returned it.
      AssignOID: rule.assignOID ?? 0,
      Rule: { OID: rule.ruleOID, Name: rule.ruleName },
      // A record that already exists round-trips the RuleActive the server sent; a brand-new one
      // derives it from the rule's Active flag. The API types this as a free string and does not
      // document its values, so this may need revisiting once the encoding is confirmed.
      RuleActive: this.ruleActive.get(key) ?? (rule.active ? 'Y' : 'N'),
      NumberOfAssignVars: this.ruleFields.get(rule.ruleOID)?.length ?? 0,
      Assign1: this.buildAssignLevel(nodes, 1) as unknown as HCMAssignWorkByRulesAssData['Assign1'],
    };
  }

  /** Staff mode's counterpart to `buildAssDataRequest` — one facility's Primary/Secondary values. */
  private buildStaffAssignRequest(key: string, nodes: WorkAssignmentNode[]): HCMStaffAssign | null {
    const [facilityPart] = key.split(':');
    const facilityOID = Number(facilityPart);
    const facility =
      this.facilities.find((item) => item.facilityOID === facilityOID) ?? this.pendingFacilityRemovals.get(facilityOID);
    const rule = facility?.rules?.[0];
    if (!facility || !rule) {
      return null;
    }

    const fields = this.ruleFields.get(rule.ruleOID) ?? [];
    const primaryField = fields.find((field) => field.level === 1);
    const secondaryField = fields.find((field) => field.level === 2);

    return {
      EmployeeCode: this.employeeCode,
      Employee: {
        OID: this.selectedEmployeeOID,
        Name: this.selectedEmployee?.Name ?? '',
        Code: this.selectedEmployee?.Code ?? '',
      },
      Facility: { OID: facility.facilityOID, Name: facility.name },
      PrimaryAssignPrompt: primaryField?.prompt ?? '',
      SecondaryAssignPrompt: secondaryField?.prompt ?? '',
      PrimaryAssignDictNumber: primaryField?.dictNumber ?? 0,
      SecondaryAssignDictNumber: secondaryField?.dictNumber ?? 0,
      PrimaryAssignIsDict: primaryField?.isDict ?? false,
      SecondaryAssignIsDict: secondaryField?.isDict ?? false,
      PrimaryAssign: this.buildStaffAssignLevel(nodes),
      MultipleAssignment: this.staffAssignMultiple,
    };
  }

  /** Re-reads the open employee so the grid and drawer reflect what the server now holds. */
  private reloadOpenEmployee(): void {
    const oid = this.selectedEmployeeOID;
    if (!oid) {
      return;
    }
    const row: EmployeeGridRow = {
      oid,
      code: this.selectedEmployee?.Code ?? '',
      name: this.selectedEmployee?.Name ?? '',
      department: this.department,
    };

    if (!this.priorityRuleAssignment) {
      this.subSink.sink = this.ensureDefinitionFacilities()
        .pipe(switchMap((definitions) => this.readAllStaffAssignments(oid, definitions)))
        .subscribe({
          next: (results) => {
            this.applyStaffAssignments(results, row);
            this.openOrUpdateSidebar();
            this.cdr.markForCheck();
          },
          error: () => this.toastService.ErrorToast('Failed to load staff work assignments', 'Please try again.'),
        });
      return;
    }

    // The re-read takes its own lock, so the one from the read being replaced is released first.
    this.releaseLock();

    this.subSink.sink = this.readRulesWithDefinition(oid).subscribe({
      next: (response: HCMAssignWorkByRules) => {
        this.applyRules(response, row);
        this.openOrUpdateSidebar();
        this.cdr.markForCheck();
      },
      error: () => this.toastService.ErrorToast('Failed to load staff work rules', 'Please try again.'),
    });
  }

  /**
   * Gives back the lock the last GetRules took, if one is still held. Called internally whenever the
   * open employee changes, from `ngOnDestroy` for the ordinary case (the tab itself is torn down), and
   * exposed publicly so the shell can also call it straight away from `cancelForm` when the whole pill
   * is closed, rather than waiting on this component's own destroy to run.
   */
  public releaseLock(): void {
    if (this.lockID) {
      this.lockingService.removeLock(this.lockID);
      this.lockID = 0;
    }
  }

  /**
   * The same "Record is Locked" prompt the Assignment Definition tab shows, reproduced here because
   * this lock is discovered per-employee rather than once for the whole tab. "Open as Read-Only" leaves
   * the drawer open the way `isInquiryMode` already disables its write paths; "Cancel" (and dismissing
   * the dialog any other way) drops the selection instead of leaving the user stuck looking at a record
   * they declined to open.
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
        this.cancelLockedSelection();
      }
    });
  }

  /** Drops the locked employee's selection and closes the drawer, undoing what `selectEmployee` started. */
  private cancelLockedSelection(): void {
    this.releaseLock();
    this.isInquiryMode = false;
    this.selectedEmployee = null;
    this.sidebarCommentsService.setWorkAssignmentSidebarStatus(false);
    this.cdr.markForCheck();
  }
}
