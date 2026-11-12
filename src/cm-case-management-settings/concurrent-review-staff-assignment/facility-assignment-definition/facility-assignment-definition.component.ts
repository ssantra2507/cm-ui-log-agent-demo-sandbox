import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, Input, NgZone, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { forkJoin, Observable, tap } from 'rxjs';
import { DictTerm, HCMService, HCMStaffAssignMethod, HCMStaffAssignMethodAssignment } from 'projects/cm-midas-api';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { AssignmentFieldOption } from 'src/cm-model/staff-assign-method';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { readAssignmentFieldOptions, readFacilityOptions } from '../assignment-lookups';
import { assignmentTerm, emptyTerm } from '../assignment-payload';

/** Column the facility grid is sorted by. */
export type FacilitySortColumn = 'facility' | 'assignment';

/**
 * Grid state handed to the pill for session storage through the Assignment Definition tab, and read back
 * from it. Restoring the facility the drawer was open on brings the drawer back with it.
 *
 * The facility is stored as its OID rather than its grid index: the grid is rebuilt from the dictionary
 * and the server on every visit, so an index can point at a different facility by the time the pill is
 * reopened.
 */
export interface FacilityAssignmentStorageEntity {
  filterText?: string;
  sortColumn?: FacilitySortColumn;
  sortAscending?: boolean;
  currentPage?: number;
  selectedFacilityOID?: number;
}

/** A row of the facility grid. `index` points back into the `facilities` array. */
interface FacilityAssignmentRow {
  index: number;
  oid: number;
  name: string;
  /** The facility's assignment fields as one label, e.g. "Location · Attending Physician". */
  assignment: string;
}

/** Rows shown per page. Matches the per-facility rules grid on the other side of this tab. */
const PAGE_SIZE = 10;

/** Separator between a facility's two assignment fields. */
const ASSIGNMENT_SEPARATOR = ' · ';

/**
 * "Multiple Facility Assignments" view of the Assignment Definition tab: every facility with the
 * encounter field, or pair of fields, its staff assignments are split on.
 *
 * The grid is read-only — a row is edited in the Facility Assignment drawer, which pushes its changes
 * back through `SidebarCommentsService`. Reads and writes go through `HCMStaffAssignMethodGet` /
 * `HCMStaffAssignMethodSet` on the generated `HCMService`.
 */
@Component({
  selector: 'cm-facility-assignment-definition',
  templateUrl: './facility-assignment-definition.component.html',
  styleUrls: ['./facility-assignment-definition.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule],
})
export class FacilityAssignmentDefinitionComponent extends CleanUpComponent implements OnInit, OnDestroy {
  /**
   * Grid state the pill was left with, or null on a first open. Set by the Assignment Definition tab
   * before this view is created, so the first read already knows which facility to come back to.
   */
  @Input() restoreState: FacilityAssignmentStorageEntity | null = null;

  /** One entry per facility, in the order the grid was built. Row indices point in here. */
  facilities: HCMStaffAssignMethodAssignment[] = [];

  /** Encounter fields the drawer's dropdowns offer. Read here so the drawer stays presentational. */
  assignmentOptions: AssignmentFieldOption[] = [];

  /** Set once the first read has come back, so the empty state does not flash while loading. */
  loaded = false;

  selectedIndex: number | null = null;

  readonly pageSize = PAGE_SIZE;

  filterText = '';

  sortColumn: FacilitySortColumn = 'facility';

  sortAscending = true;

  currentPage = 1;

  /** Whether the drawer has changed a facility since the last read or save. */
  private dirty = false;

  private sidebarOpen = false;

  /**
   * Set while this grid hides the drawer on teardown (a pill switch) rather than the user closing it,
   * so the facility stays selected for `getDataToStore` and the drawer comes back on return.
   */
  private suspendingDrawer = false;

  constructor(
    private hcmApiService: HCMService,
    private dictionaryService: DictionaryService,
    private sidebarCommentsService: SidebarCommentsService,
    private authenticationService: AuthenticationService,
    private toastService: ToastNotificationService,
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef
  ) {
    super();
  }

  ngOnInit(): void {
    this.registerForSidebar();
    // Filter and sort stand on their own; the page and the selected facility wait for the rows to exist.
    this.filterText = this.restoreState?.filterText ?? this.filterText;
    this.sortColumn = this.restoreState?.sortColumn ?? this.sortColumn;
    this.sortAscending = this.restoreState?.sortAscending ?? this.sortAscending;
    this.load();
  }

  /** Grid state for the pill's session storage entry, collected by the Assignment Definition tab. */
  getDataToStore(): FacilityAssignmentStorageEntity {
    return {
      filterText: this.filterText,
      sortColumn: this.sortColumn,
      sortAscending: this.sortAscending,
      currentPage: this.currentPage,
      selectedFacilityOID: Number(this.facilities[this.selectedIndex]?.Facility?.OID) || undefined,
    };
  }

  override ngOnDestroy(): void {
    // Leaving the pill is not the user closing the drawer - the selection is kept for getDataToStore.
    this.suspendingDrawer = true;
    this.sidebarCommentsService.setFacilityAssignmentSidebarStatus(false);
    this.clearSidebarDetails();
    super.ngOnDestroy();
  }

  // ── Grid ────────────────────────────────────────────────────────────────────

  /** Every facility as a grid row, in load order. */
  get rows(): FacilityAssignmentRow[] {
    return this.facilities.map((facility, index) => ({
      index,
      oid: Number(facility.Facility?.OID) || 0,
      name: facility.Facility?.Name ?? '',
      assignment: this.assignmentLabel(facility),
    }));
  }

  /** Grid rows after the name filter and the active column sort. */
  get filteredRows(): FacilityAssignmentRow[] {
    const term = this.filterText.trim().toLowerCase();
    const rows = term ? this.rows.filter((row) => row.name.toLowerCase().includes(term)) : this.rows;
    const direction = this.sortAscending ? 1 : -1;
    return [...rows].sort((a, b) => {
      // Facilities assigned the same way stay alphabetical, so the assignment sort is stable.
      const comparison =
        this.sortColumn === 'assignment'
          ? a.assignment.localeCompare(b.assignment) || a.name.localeCompare(b.name)
          : a.name.localeCompare(b.name);
      return comparison * direction;
    });
  }

  get totalCount(): number {
    return this.filteredRows.length;
  }

  get pagedRows(): FacilityAssignmentRow[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredRows.slice(start, start + this.pageSize);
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
    // The web component emits outside Angular's zone, so the write is brought back in by hand.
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

  /**
   * The fields a facility's assignments are split on, in order: one field is held in
   * `SingleAssignment`, two in `FirstAssignment` / `SecondAssignment`. Which pair the response uses is
   * what says how many fields the facility assigns on — there is no separate count on the record.
   */
  private assignmentTerms(assignment: HCMStaffAssignMethodAssignment): DictTerm[] {
    if (Number(assignment?.SingleAssignment?.OID) > 0) {
      return [assignment.SingleAssignment];
    }
    return [assignment?.FirstAssignment, assignment?.SecondAssignment].filter((term) => Number(term?.OID) > 0);
  }

  /** The facility's assignment fields as one label, e.g. "Location · Attending Physician". */
  private assignmentLabel(assignment: HCMStaffAssignMethodAssignment): string {
    return this.assignmentTerms(assignment)
      .map((term) => this.fieldLabel(term))
      .filter((part) => !!part)
      .join(ASSIGNMENT_SEPARATOR);
  }

  /** A field's display text, falling back to the option list when the response carries only an OID. */
  private fieldLabel(term: DictTerm): string {
    if (term?.Name) {
      return term.Name;
    }
    return this.assignmentOptions.find((option) => option.key === Number(term?.OID))?.text ?? '';
  }

  /** The chosen field as a `DictTerm`, or the zero term when the drawer has left the field empty. */
  private termFor(oid: number | null): DictTerm {
    return assignmentTerm(this.assignmentOptions, oid);
  }

  // ── Drawer ──────────────────────────────────────────────────────────────────

  /** Opens the Facility Assignment drawer on a row, or moves it to that row if already open. */
  selectFacility(index: number): void {
    const facility = this.facilities[index];
    if (!facility) {
      return;
    }
    this.selectedIndex = index;
    this.openOrUpdateSidebar();
  }

  private openOrUpdateSidebar(): void {
    const facility = this.facilities[this.selectedIndex];
    if (!facility) {
      return;
    }

    if (!this.authenticationService.getSideBarState()) {
      this.authenticationService.setSideBarState(true, false);
    }
    if (!this.sidebarOpen) {
      this.sidebarCommentsService.setFacilityAssignmentSidebarStatus(true);
    }
    // Which pair the facility holds is what says how many fields it assigns on — see `assignmentTerms`.
    // Read field by field rather than off that list, so a facility part-way through a two-field setup
    // still opens the drawer on two fields with the unanswered one empty, instead of being taken for a
    // single-field facility and having its one answered field shown as the only field it has.
    const single = Number(facility.SingleAssignment?.OID) || 0;
    const first = Number(facility.FirstAssignment?.OID) || 0;
    const second = Number(facility.SecondAssignment?.OID) || 0;
    const twoFields = !single && (first > 0 || second > 0);
    this.sidebarCommentsService.setFacilityAssignmentDetails({
      index: this.selectedIndex,
      facilityOID: Number(facility.Facility?.OID) || 0,
      facilityName: facility.Facility?.Name ?? '',
      numberOfAssignVars: twoFields ? 2 : 1,
      firstAssignment: (twoFields ? first : single) || null,
      secondAssignment: twoFields ? second || null : null,
      assignmentOptions: this.assignmentOptions,
    });
  }

  /**
   * Drops the facility the drawer was last given.
   *
   * The details are published through a `BehaviorSubject`, so whatever was last pushed is replayed to the
   * drawer the moment it opens again — before the facility actually being opened has been pushed. Left
   * in place, that replay is one facility's setup shown briefly under another facility's name, and the
   * dropdowns echo it back as an edit (see the update handler). Clearing it means the next open replays
   * nothing and the drawer starts empty.
   */
  private clearSidebarDetails(): void {
    this.sidebarCommentsService.setFacilityAssignmentDetails(null);
  }

  private registerForSidebar(): void {
    this.subSink.sink = this.sidebarCommentsService.getFacilityAssignmentSidebarStatus().subscribe((status) => {
      this.sidebarOpen = status;
      if (!status && !this.suspendingDrawer) {
        this.selectedIndex = null;
        this.clearSidebarDetails();
        this.cdr.markForCheck();
      }
    });

    this.subSink.sink = this.sidebarCommentsService.facilityAssignmentUpdate$.subscribe((update) => {
      const facility = this.facilities[update.index];
      if (!facility) {
        return;
      }
      // The two field pairs are mutually exclusive, so the one the facility is no longer using is
      // zeroed rather than left holding the previous choice.
      const twoFields = update.numberOfAssignVars === 2;
      const single = twoFields ? emptyTerm() : this.termFor(update.firstAssignment);
      const first = twoFields ? this.termFor(update.firstAssignment) : emptyTerm();
      const second = twoFields ? this.termFor(update.secondAssignment) : emptyTerm();

      // An update that changes nothing is dropped rather than written. sympl-dropdown emits `symplvalue`
      // from its `value` watcher, so a value written to the element from Angular comes straight back as
      // if it had been picked — which means simply opening the drawer reports the facility's own setup
      // as an edit. Taking those would mark the grid dirty untouched, and enable Save on it.
      if (
        this.sameTerm(facility.SingleAssignment, single) &&
        this.sameTerm(facility.FirstAssignment, first) &&
        this.sameTerm(facility.SecondAssignment, second)
      ) {
        return;
      }

      facility.SingleAssignment = single;
      facility.FirstAssignment = first;
      facility.SecondAssignment = second;
      this.dirty = true;
      this.cdr.markForCheck();
    });
  }

  /** Two terms name the same field. A missing term counts as the zero term, which is how it is written. */
  private sameTerm(stored: DictTerm | undefined, incoming: DictTerm): boolean {
    return (Number(stored?.OID) || 0) === (Number(incoming?.OID) || 0);
  }

  // ── Loading and saving ──────────────────────────────────────────────────────

  /**
   * Every facility the user may configure, merged with the assignment method the server holds for it.
   * Facilities the response says nothing about are listed too, so any of them can be set up from here —
   * the same way the per-facility rules grid lists facilities with no rules.
   *
   * Two dictionaries are read: the facilities the grid lists, and the encounter fields the drawer's
   * dropdowns offer. They are separate lookups, so neither read stands in for the other.
   *
   * Only a method stored on this side of the toggle is shown. A site-wide one — `MultipleAssignment`
   * false, written by the shared page — holds a single assignment against facility 1 that stands for
   * every facility rather than for that one, so switching "Multiple Facility Assignments" on starts the
   * grid with nothing assigned anywhere. That is what saving from here goes on to store: the write
   * replaces the site-wide method outright, which is what the prompt before it warns about.
   */
  private load(): void {
    // A facility restored from session storage is only looked for on the first read; after that the
    // drawer's own row is the one to come back to, so a save that reloads the grid does not jump back to
    // where the pill was left.
    const restore = this.restoreState;
    this.restoreState = null;
    const previousOID =
      Number(this.facilities[this.selectedIndex]?.Facility?.OID) || Number(restore?.selectedFacilityOID) || 0;

    this.subSink.sink = forkJoin({
      options: readAssignmentFieldOptions(this.dictionaryService),
      facilityTerms: readFacilityOptions(this.dictionaryService),
      assignMethod: this.hcmApiService.hCMStaffAssignMethodGet(),
    }).subscribe({
      next: ({ options, facilityTerms, assignMethod }) => {
        this.assignmentOptions = options;

        const stored = assignMethod?.MultipleAssignment ? assignMethod?.Assignments ?? [] : [];
        const savedByOID = new Map<number, HCMStaffAssignMethodAssignment>();
        stored.forEach((assignment) => {
          const oid = Number(assignment?.Facility?.OID);
          if (oid > 0) {
            savedByOID.set(oid, assignment);
          }
        });

        this.facilities = facilityTerms.map((term) => {
          const saved = savedByOID.get(term.key);
          savedByOID.delete(term.key);
          const facility: DictTerm = saved?.Facility ?? { OID: term.key, Name: term.text, Code: term.code ?? '' };
          return { ...(saved ?? {}), Facility: facility };
        });
        // A facility with an assignment method but missing from the dictionary (typically deactivated)
        // still gets a row, so its setup stays visible instead of disappearing from the screen.
        savedByOID.forEach((saved) => this.facilities.push(saved));

        const restoreIndex = previousOID
          ? this.facilities.findIndex((facility) => Number(facility.Facility?.OID) === previousOID)
          : -1;
        this.selectedIndex = restoreIndex >= 0 ? restoreIndex : null;
        if (this.selectedIndex != null) {
          this.openOrUpdateSidebar();
        }

        this.dirty = false;
        this.loaded = true;
        if (restore?.currentPage) {
          this.currentPage = restore.currentPage;
        }
        this.clampPage();
        this.cdr.markForCheck();
      },
      error: () => {
        this.loaded = true;
        this.toastService.ErrorToast('Failed to load facility assignments', 'Please try again.');
        this.cdr.markForCheck();
      },
    });
  }

  /** Keeps the paginator on a page that still has rows after a filter or reload. */
  private clampPage(): void {
    const maxPage = Math.max(1, Math.ceil(this.totalCount / this.pageSize));
    if (this.currentPage > maxPage) {
      this.currentPage = maxPage;
    }
  }

  /** Whether the drawer has changed a facility since the last read or save. */
  get isDirty(): boolean {
    return this.dirty;
  }

  /**
   * A facility left half set up does not close Save: the click reports the unanswered dropdown. See
   * `validateForSave`.
   */
  get saveDisabled(): boolean {
    return false;
  }

  /**
   * Whether a facility is part-way through a two-field setup. The second field is mandatory once a
   * facility assigns on two encounter fields — a first field alone has nothing to pair with — so one
   * unanswered dropdown holds the whole write back, wherever in the grid it is.
   *
   * A facility with nothing set at all is not incomplete: it is left out of the payload entirely.
   */
  private assignmentIncomplete(assignment: HCMStaffAssignMethodAssignment): boolean {
    if (Number(assignment?.SingleAssignment?.OID) > 0) {
      return false;
    }
    const first = Number(assignment?.FirstAssignment?.OID) > 0;
    const second = Number(assignment?.SecondAssignment?.OID) > 0;
    // Exactly one of the pair chosen — the other is still waiting on an answer.
    return first !== second;
  }

  /**
   * Whether the grid is complete enough to write, called on the Save click.
   *
   * An incomplete facility is not written and not reported as a toast either: the drawer is brought back
   * to that facility and its Second Assignment dropdown states "Required" under itself, which is the
   * field the user has to answer. The row is paged and unfiltered into view first, so the facility being
   * reported on is the one on screen behind the drawer.
   */
  validateForSave(): boolean {
    const index = this.facilities.findIndex((facility) => this.assignmentIncomplete(facility));
    if (index < 0) {
      return true;
    }
    this.revealFacility(index);
    this.selectFacility(index);
    this.sidebarCommentsService.requestFacilityAssignmentValidation();
    this.cdr.markForCheck();
    return false;
  }

  /** Brings a facility onto the visible page, dropping a filter that hides it. */
  private revealFacility(index: number): void {
    if (!this.filteredRows.some((row) => row.index === index)) {
      this.filterText = '';
    }
    const position = this.filteredRows.findIndex((row) => row.index === index);
    this.currentPage = position >= 0 ? Math.floor(position / this.pageSize) + 1 : 1;
  }

  /**
   * Writes every facility that has an assignment field set. A facility left unconfigured is left out of
   * the payload rather than posted as a zero, since the whole collection is replaced on save.
   */
  save(): Observable<number> {
    return this.hcmApiService.hCMStaffAssignMethodSet(this.getConfiguration()).pipe(
      tap(() => {
        this.dirty = false;
        this.load();
      })
    );
  }

  /** The facilities as they stand, in the shape the set endpoint takes. */
  getConfiguration(): HCMStaffAssignMethod {
    return {
      MultipleAssignment: true,
      Assignments: this.facilities.filter((facility) => this.assignmentTerms(facility).length > 0),
    };
  }
}
