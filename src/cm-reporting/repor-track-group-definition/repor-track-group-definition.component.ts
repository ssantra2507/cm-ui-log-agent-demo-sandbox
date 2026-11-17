import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  computed,
  DestroyRef,
  inject,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { take } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { SymplPaginationEvent } from '@symplr-ux/alloy-components';
import { MidasFunctions } from 'projects/cm-midas-api';
import { ReporTrackGroupItemList } from 'projects/cm-midas-api/model/reporTrackGroupItemList';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { OpenComponent, PillParameter } from 'src/cm-core/classes/opencomponent';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { PillEntity } from 'src/cm-model/core';
import { closePillEventData, OpenitemsService } from 'src/cm-services/app/openitems.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { DocumentGroupRow, ReportingService } from 'src/cm-services/reporting/reporting.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { GroupSheetComponent, GroupSheetData, GroupSheetState } from './group-sheet/group-sheet.component';

/** Sheet mode — a new group, or an existing one opened from the list. */
export type GroupSheetMode = 'create' | 'edit';

/** Session-storage shape restored when the pill is re-opened (CF-021 pill restore). */
export interface ReporTrackGroupDefinitionPillState extends PillEntity {
  functionCode: string;
  searchTerm: string;
  pageNumber: number;
  /** Active sort column name — empty string means no sort applied (AB#1724181). */
  sortField?: string;
  /** Active sort direction: 1 = ascending, -1 = descending (AB#1724181). */
  sortOrder?: number;
  /**
   * Cached raw groups data to avoid unnecessary API calls when navigating back.
   * Cleared after delete/save operations so the list reloads fresh data.
   */
  cachedGroups?: DocumentGroupRow[];
  /**
   * Sheet open/closed state and its in-progress edits (AB#1722252 issue 2).
   *
   * The Sheet is destroyed by the template's `@if (sheetOpen())`, so nothing about it survives a
   * navigate-away in memory; it has to be persisted here or the drawer comes back closed with the user's
   * changes silently discarded. `sheetGroupName` identifies the record an edit-mode Sheet was open on,
   * since a report group has no OID (`ReporTrack_GroupItemList` is keyed on the name).
   */
  sheetOpen?: boolean;
  sheetMode?: GroupSheetMode;
  sheetGroupName?: string;
  sheetState?: GroupSheetState | null;
}

/** Fixed page size — the design shows "1-10 of 20". */
const PAGE_SIZE = 10;

/**
 * Report Group definition (legacy `SQLReporting/ReporTrackGroupDefn.vb`, function code `RTGD`).
 *
 * List page + right Sheet. Legacy was a single MDI entry form whose `dicName` lookup mutated it into
 * edit mode; the list/Sheet split is divergence **D-5**.
 *
 * **No page-held record lock (CF-024, inverted).** Legacy never calls `LockCheck`/`LockRelease` for
 * this form — a document group is a system-level definition with no OID-keyed record context. The
 * component therefore holds no lock id and never calls `cleanupPage()`; `dataLockId` stays at the base
 * class's `null`. The one lock touch that does happen is the framework's, not this screen's:
 * `Navigation.renavigate` (`cm-core/classes/navigation.ts`:105) maps `FeatureLevel.System` to a fixed
 * `lockCheckID = 1` and calls `lockCheck('RTGD', 1, null, 1)` before routing — identical to RSMAI, the
 * reference form. That is a real, non-zero id, so the check is meaningful rather than silently passing.
 * Calling a second lock API from here with a zero id is the defect being avoided, not an omission.
 */
// `standalone` is omitted — it is the default in this Angular version, and the flag is deprecated.
@Component({
  selector: 'cm-app-repor-track-group-definition',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // TooltipModule is the CF-022 tooltip half — the ngx-bootstrap directive, not a sympl-tooltip element.
  imports: [CommonModule, CmCoreModule, TableModule, TooltipModule, NgxSpinnerModule, GroupSheetComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './repor-track-group-definition.component.html',
  styleUrl: './repor-track-group-definition.component.scss',
})
export class ReporTrackGroupDefinitionComponent
  extends OpenComponent<ReporTrackGroupDefinitionPillState>
  implements OnInit, OnDestroy
{
  private route = inject(ActivatedRoute);
  private reportingService = inject(ReportingService);
  private toastService = inject(ToastNotificationService);
  private helpService = inject(HelpService);
  private patientService = inject(PatientService);
  private sidebarService = inject(SidebarCommentsService);
  // `OpenComponent` carries no spinner member (unlike the larger form base class), so the service is
  // injected here directly.
  private spinner = inject(NgxSpinnerService);
  // Subscriptions are torn down with `takeUntilDestroyed(this.destroyRef)` rather than the base
  // class's SubSink. The explicit `destroyRef` is required because every subscribe below happens in
  // `ngOnInit` or an event handler — outside the injection context the argless overload needs.
  private destroyRef = inject(DestroyRef);

  /** Function code this screen was launched under — always `RTGD`, but read from the route. */
  readonly functionCode = signal<string>(MidasFunctions.RTGD);

  // Raw unfiltered master copy — written only on server calls (load, post-save, post-delete).
  private readonly rawGroups = signal<DocumentGroupRow[]>([]);
  // Currently active (filtered + sorted) list — the full set after filtering/sorting.
  private readonly allGroups = signal<DocumentGroupRow[]>([]);

  // Writable signals bound to p-table [value] and sympl-paginator [total].
  // Kept writable (not computed) so updatePageView() can write them synchronously inside
  // customSort — p-table's [customSort] path expects [value] to update in the same tick
  // the sortFunction event fires; a computed() re-evaluates after the current CD cycle and
  // the table renders before the sorted slice arrives.
  readonly groups = signal<DocumentGroupRow[]>([]);
  readonly totalCount = signal(0);
  readonly currentPage = signal(1);
  readonly pageSize = signal(PAGE_SIZE);
  readonly isLoading = signal(false);

  /** Bound to the search box; filtering is applied in-memory against rawGroups on submit. */
  readonly searchTerm = signal('');

  readonly sheetOpen = signal(false);
  readonly sheetMode = signal<GroupSheetMode>('create');
  readonly sheetData = signal<GroupSheetData | null>(null);

  /**
   * The live Sheet, when one is open.
   *
   * Needed so a row re-click can close it through the Sheet's own `onCancel()` — which runs the
   * unsaved-changes confirm — rather than by dropping `sheetOpen`, which would discard edits silently.
   * `viewChild` (signal form) matches the newer usages in this module
   * (`report-table.component.ts`:76, `schedule-report.component.ts`:148) rather than the decorator.
   */
  private readonly groupSheet = viewChild(GroupSheetComponent);

  /**
   * Latest Sheet state, pushed up by `stateChanged` (AB#1722252 issue 2).
   *
   * Cached rather than read from `groupSheet()` at destroy time: the parent's `ngOnDestroy` can run before
   * the child's, so the live reference may already be gone when `getDataToStore` needs it. Same reasoning
   * as `scheduled-report-maintenance.component.ts`:103-110.
   */
  private cachedSheetState: GroupSheetState | null = null;

  /** Column definitions for the list table. */
  readonly columns = signal<Array<{ field: string; header: string; width: string }>>([
    { field: 'groupName', header: 'Name', width: '45%' },
    { field: 'functionName', header: 'Functions', width: '45%' },
  ]);

  readonly pageCount = computed(() => Math.ceil(this.totalCount() / this.pageSize()));

  /**
   * Row actions stay available while the Sheet is open — the design shows the kebab active on every
   * row regardless of the panel, and deleting a row other than the one being edited is legitimate.
   * Deleting the row the Sheet is *currently* open on is reconciled in `deleteGroup` instead.
   */
  readonly rowMenuItems = signal([{ text: 'Delete', icon: 'si-trash', key: 'delete' }]);

  readonly sortField = signal('');
  readonly sortOrder = signal(1);

  /** Live reference to the menu element moved to `document.body` while open (see `portalMenu`). */
  private activePortal: { host: HTMLElement; menu: HTMLElement } | null = null;

  constructor(
    protected openItemsService: OpenitemsService,
    protected modalService: BsModalService,
    protected router: Router
  ) {
    super(openItemsService, modalService, router);
  }

  ngOnInit(): void {
    // No withComponentInputBinding() in this app — read route params off the snapshot.
    this.functionCode.set(this.route.snapshot.params.FunctionCode || MidasFunctions.RTGD);
    // A report group is a system-level definition with no patient context, so the patient header
    // banner left over from a patient-scoped pill (e.g. Avoidable/Denied Days) must be dropped —
    // otherwise switching back to this pill still shows the other pill's patient. `clearNonPatient`
    // is needed alongside `clearPatient` because a non-patient name is held separately
    // (patient.service.ts:156 vs :314) and only the latter resets the header's expansion state.
    this.patientService.clearPatient();
    this.patientService.clearNonPatient();
    this.initializePill();
    // Legacy FormDataLoad (`ReporTrackGroupDefn.vb`:67-69) builds three session lookup sets before the
    // form is usable. They are what the Function / Documents dictionaries read from, so they are primed
    // here — once per screen open, as legacy does — and the list load is chained after them rather than
    // fired in parallel: `DocumentAllGroupsLUSet` is one of the three, and DocumentGroupList depends on
    // it. `primeGroupLookups` swallows its own error, so a failure still lets the list attempt to load.
    //
    // The spinner is raised HERE, not in `loadGroups`. The prime call has to finish before the list call
    // can be issued, so `loadGroups` — and with it the spinner it shows — did not start until a whole
    // round-trip after the screen appeared. The screen therefore rendered unmasked and idle first and
    // the loader arrived late, reading as a stall rather than as load. `loadGroups` still shows it for
    // its own later triggers (search, paging, post-delete); `show` on an already-visible spinner is a
    // no-op, and the single `hide` in `loadGroups` closes both cases.
    // When the Favorites star is toggled while the sheet is open, the layout emits a close request
    // via scheduleCloseRequest$ — mirror standard-report-tab.component.ts:149-153.
    this.sidebarService.scheduleCloseRequest$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.sheetOpen()) {
          this.onSheetClosed();
        }
      });

    // Only fetch data if not already restored from cache
    if (this.rawGroups().length === 0) {
      this.showBusy();
      this.reportingService
        .primeGroupLookups()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => this.loadGroups());
    } else {
      // Data was restored from cache, just prime the lookups in the background
      this.reportingService.primeGroupLookups().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    }
  }

  /** The one place the overlay spinner's options are set, so every caller masks identically. */
  private showBusy(): void {
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
  }

  /** Pill registration + restore, mirroring `scheduled-report-maintenance`. */
  private initializePill(): void {
    const pillParams: PillParameter = {
      Name: 'Report Group definition',
      Description: '',
      Route: `/reporting/repor-track-group-definition/${this.functionCode()}`,
      componentKey: this.functionCode(),
    };
    const foundPill = this.getOrInitializePill(pillParams);

    if (foundPill) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.searchTerm.set(storedData.searchTerm ?? '');
        this.currentPage.set(storedData.pageNumber || 1);
        this.sortField.set(storedData.sortField ?? '');
        this.sortOrder.set(storedData.sortOrder ?? 1);
        // Restore cached groups if available to avoid unnecessary API call
        if (storedData.cachedGroups?.length) {
          this.rawGroups.set(storedData.cachedGroups);
          const term = this.searchTerm().toLowerCase().trim();
          this.allGroups.set(
            term
              ? this.applySort(this.rawGroups().filter((r) => r.groupName.toLowerCase().includes(term)))
              : this.applySort(this.rawGroups())
          );
          this.updatePageView();
        }
        this.restoreSheet(storedData);
      }
    }

    this.openItemsService.pillCloseEvent
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event: closePillEventData) => {
        if (event?.id === this.footerItemIndex) {
          this.requestClosePill();
        }
      });
  }

  /** Pill's own X — gated the same as every other Sheet-discarding transition (see `openRow`). */
  private requestClosePill(): void {
    const openSheet = this.groupSheet();
    if (openSheet) {
      openSheet.requestDiscard(() => this.closePill());
    } else {
      this.closePill();
    }
  }

  private closePill(): void {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  /**
   * Re-open the Sheet the user left open, with the edits they left in it (AB#1722252 issue 2).
   *
   * The Sheet still gets a `group` alongside `restoredState`, not just the state blob: it reads
   * `data().group` as the baseline for `documentsDirty()` and for `restorePreviousFunction()` on a
   * cancelled Function change. No `DocumentGroupGet` is re-issued — the persisted state already holds the
   * document rows, and re-fetching would race the restore and overwrite the user's edits with the stored
   * record (the same identity re-seed that made issue 3 destructive).
   */
  private restoreSheet(storedData: ReporTrackGroupDefinitionPillState): void {
    if (!storedData.sheetOpen) {
      return;
    }
    const mode: GroupSheetMode = storedData.sheetMode ?? 'create';
    const state = storedData.sheetState ?? null;
    const groupName = storedData.sheetGroupName ?? state?.groupName ?? '';

    this.cachedSheetState = state;
    this.sheetMode.set(mode);
    this.sheetData.set({
      mode,
      group:
        mode === 'edit'
          ? {
              GroupName: groupName,
              FunctionName: state?.functionTerm?.Name ?? '',
              Items: (state?.documents ?? []).map((row) => ({ ...row })),
            }
          : null,
      restoredState: state,
    });
    this.sheetOpen.set(true);
    this.sidebarService.setScheduleSidebarStatus(true);
    // The pill's badge is restored by the Sheet itself once it has re-applied the state, since only it
    // knows whether those values differ from the saved record.
  }

  /**
   * Write the unsaved-changes flag onto this pill, driving the footer's save badge.
   *
   * `setItemIsDirty` directly rather than `updateMyFooter({ isDirty })`: that helper gates every field on
   * truthiness (`opencomponent.ts`:187 `if (parameters.isDirty)`), so passing `false` is a silent no-op and
   * the badge could be set but never cleared.
   */
  onSheetDirtyChanged(isDirty: boolean): void {
    this.openItemsService.setItemIsDirty(this.footerItemIndex, isDirty);
  }

  /** Cache the Sheet's pushed state so `getDataToStore` always has a current copy. */
  onSheetStateChanged(state: GroupSheetState): void {
    this.cachedSheetState = state;
  }

  /**
   * Sync `groups` and `totalCount` from the current allGroups + currentPage state.
   * Called synchronously after every write to allGroups or currentPage so that p-table's
   * [value] binding and sympl-paginator's [total] are always up to date in the same tick.
   */
  private updatePageView(): void {
    const all = this.allGroups();
    const page = this.currentPage();
    const size = this.pageSize();
    const start = (page - 1) * size;
    this.groups.set(all.slice(start, start + size));
    this.totalCount.set(all.length);
  }

  /**
   * Fetch the current page of groups.
   *
   * The brand-coloured overlay spinner is shown for every fetch (initial load, search, paging,
   * post-delete reload) and hidden on both branches — an early return that skipped `hide()` would
   * leave the page permanently masked.
   */
  loadGroups(): void {
    this.isLoading.set(true);
    this.showBusy();
    this.reportingService
      .getAllDocumentGroups()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => {
          const sorted = this.applySort(rows);
          // Keep the unfiltered master so in-memory search can always restore the full list.
          this.rawGroups.set([...sorted]);
          // Re-apply the active search term so a post-save/post-delete reload keeps the filter.
          const term = this.searchTerm().toLowerCase().trim();
          this.allGroups.set(
            term
              ? this.applySort(this.rawGroups().filter((r) => r.groupName.toLowerCase().includes(term)))
              : sorted
          );
          this.updatePageView();
          this.isLoading.set(false);
          this.spinner.hide();
        },
        error: () => {
          this.rawGroups.set([]);
          this.allGroups.set([]);
          this.updatePageView();
          this.isLoading.set(false);
          this.spinner.hide();
          this.toastService.ErrorToast('Unable to load report groups');
        },
      });
  }

  /**
   * Search box change — filter in-memory on every keystroke.
   * `sympl-search-box` emits `symplvalue` as a `CustomEvent`, but the same handler is reachable
   * with a plain string or a native input event, so all three shapes are normalized before filtering.
   */
  onSearchChange(event: string | CustomEvent | Event): void {
    let value = '';
    if (typeof event === 'string') {
      value = event;
    } else if ((event as CustomEvent).detail !== undefined) {
      value = (event as CustomEvent).detail as string;
    } else if ((event as Event).target) {
      value = ((event as Event).target as HTMLInputElement).value;
    }
    this.searchTerm.set(value ?? '');
    this.onSearch();
  }

  /** Filter in-memory from rawGroups. Called by onSearchChange on every keystroke and by the
   *  magnifier button / Enter (idempotent re-filter). */
  onSearch(): void {
    const term = this.searchTerm().toLowerCase().trim();
    this.allGroups.set(
      term
        ? this.applySort(this.rawGroups().filter((r) => r.groupName.toLowerCase().includes(term)))
        : [...this.rawGroups()]
    );
    this.currentPage.set(1);
    this.updatePageView();
  }

  /**
   * `x` inside the search box — restore the full unfiltered list from rawGroups, no API call.
   * `sympl-search-box` emits `clear` but does not emit `search`, so the grid would keep showing
   * the filtered rows without this handler.
   */
  onSearchCleared(): void {
    this.searchTerm.set('');
    this.allGroups.set([...this.rawGroups()]);
    this.currentPage.set(1);
    this.updatePageView();
  }

  // Page change moves the slice window — all data is already in allGroups.
  onPageChange(event: CustomEvent<SymplPaginationEvent>): void {
    this.currentPage.set(event.detail.page);
    this.updatePageView();
  }

  onHeaderClick(field: string): void {
    // Toggle order when clicking the same column; reset to ascending for a new column.
    if (this.sortField() === field) {
      this.sortOrder.set(this.sortOrder() === 1 ? -1 : 1);
    } else {
      this.sortField.set(field);
      this.sortOrder.set(1);
    }
    this.allGroups.set(this.applySort(this.allGroups()));
    this.currentPage.set(1);
    this.updatePageView();
  }

  private applySort(rows: DocumentGroupRow[]): DocumentGroupRow[] {
    if (!this.sortField()) {
      return [...rows];
    }
    const field = this.sortField() as keyof DocumentGroupRow;
    return [...rows].sort((a, b) => {
      const va = (a[field] ?? '').toLowerCase();
      const vb = (b[field] ?? '').toLowerCase();
      return va === vb ? 0 : (va < vb ? -1 : 1) * this.sortOrder();
    });
  }

  /**
   * `+ New definition` — open the Sheet in create mode.
   *
   * Gated on the open Sheet's unsaved changes (AB#1724195): re-seeding `sheetData` re-baselines the Sheet
   * (`GroupSheetComponent.seedFrom` → `markAsPristine`/`captureBaseline`), so an ungated click discarded the
   * user's edits AND erased the dirty state that would have justified a prompt. Same hole as the row switch
   * below, same remedy.
   */
  onNewDefinition(): void {
    const sheet = this.groupSheet();
    if (sheet) {
      sheet.requestDiscard(() => this.openNewDefinition());
      return;
    }
    this.openNewDefinition();
  }

  private openNewDefinition(): void {
    this.cachedSheetState = null;
    this.sheetMode.set('create');
    this.sheetData.set({ mode: 'create', group: null });
    this.sheetOpen.set(true);
    this.sidebarService.setScheduleSidebarStatus(true);
  }

  /**
   * Row click — open the Sheet at once, then fill in the group's `Items` rows when they arrive.
   *
   * Opening only in the `next` handler meant the panel did not move until `DocumentGroupGet` came back,
   * and that call is not cheap: the server resolves every child row's report name. The click therefore
   * produced no feedback for a full round-trip. The row already carries the two values the Sheet header
   * needs (`GroupName`, `FunctionName`), so the panel is shown with those immediately and the fetched
   * group replaces the seed once it lands.
   *
   * `sheetData` is re-set with a NEW object rather than mutated: the Sheet re-seeds on `data()` identity
   * (`GroupSheetComponent.seededFrom`), so a fresh object is what makes the arriving `Items` apply. It
   * also means the sequence is seed-then-reseed, which the Sheet handles because both writes come from
   * the same `applyIncoming` path.
   */
  onRowClick(row: DocumentGroupRow): void {
    // Second click on the row the Sheet is already open on = close it (AB#1722252 issue 3). Routed
    // through the Sheet's own `onCancel()` so the unsaved-changes confirm still fires — dropping
    // `sheetOpen` here instead would discard the user's edits with no prompt, which is what the X and
    // Cancel buttons deliberately don't do. Returning also avoids the pointless second
    // `DocumentGroupGet` the old unconditional-open path issued, and the identity re-seed that came with
    // it (which overwrote in-progress edits).
    if (this.sheetOpen() && this.sheetMode() === 'edit' && this.sheetData()?.group?.GroupName === row.groupName) {
      const sheet = this.groupSheet();
      if (sheet) {
        sheet.onCancel();
      } else {
        this.onSheetClosed();
      }
      return;
    }

    // A DIFFERENT row while a Sheet is open is just as destructive as closing it: `openRow` re-seeds
    // `sheetData`, and the Sheet re-baselines on that new identity — so the edits went and the dirty state
    // went with them, leaving nothing to prompt about (AB#1724195). Gated through the Sheet's own confirm so
    // the modal stays defined in one place; Cancel simply never calls `openRow` and the current Sheet stands.
    const openSheet = this.groupSheet();
    if (openSheet) {
      openSheet.requestDiscard(() => this.openRow(row));
      return;
    }

    this.openRow(row);
  }

  /** Seed the Sheet for `row` and fetch its document rows. See `onRowClick` for the seed-then-reseed note. */
  private openRow(row: DocumentGroupRow): void {
    this.cachedSheetState = null;
    this.sheetMode.set('edit');
    this.sheetData.set({
      mode: 'edit',
      group: { GroupName: row.groupName, FunctionName: row.functionName, Items: [] },
    });
    this.sheetOpen.set(true);
    this.sidebarService.setScheduleSidebarStatus(true);

    this.reportingService
      .getDocumentGroup(row.groupName)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (group: ReporTrackGroupItemList) => {
          // Ignore a response that arrives after the user has closed the panel or clicked another row,
          // or it would re-open / overwrite with the stale group.
          if (!this.sheetOpen() || this.sheetData()?.group?.GroupName !== row.groupName) {
            return;
          }
          this.sheetData.set({ mode: 'edit', group: group ?? { GroupName: row.groupName, Items: [] } });
        },
        error: () => this.toastService.ErrorToast(`Unable to open ${row.groupName}`),
      });
  }

  onSheetClosed(): void {
    this.sheetOpen.set(false);
    this.sidebarService.setScheduleSidebarStatus(false);
    this.sheetData.set(null);
    // Nothing is pending once the drawer is gone, so the pill's save badge has to come off with it and the
    // cached state has to go — otherwise `getDataToStore` would persist a closed Sheet's edits and the
    // badge would outlive the form that justified it.
    this.cachedSheetState = null;
    this.onSheetDirtyChanged(false);
  }

  onSheetSaved(): void {
    this.onSheetClosed();
    this.toastService.successToast();
    this.loadGroups();
  }

  /** Row kebab. `event.detail` carries the selected item key. */
  onRowMenu(event: { detail?: string } | CustomEvent<string>, row: DocumentGroupRow): void {
    const key = (event as { detail?: string })?.detail;
    if (key === 'delete') {
      this.confirmDelete(row);
    }
  }

  /**
   * Delete confirm. Message text carried from legacy `btnDelete_Click`:160.
   *
   * CF-008 — the success branch runs only when `content.value` is the Delete button's value. Cancel
   * (and the modal's own dismiss) leaves `value` unset, so nothing is deleted.
   */
  private confirmDelete(row: DocumentGroupRow): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Delete Report Group',
        message: `Document group ${row.groupName} will be permanently deleted.\n\nContinue ?`,
        icon: MessageIcon.warning,
        responseButtons: [
          {
            text: 'Cancel',
            value: 'Cancel',
            buttonType: MessageButtonType.secondary,
            action: MessageAction.close,
          },
          {
            text: 'Delete',
            value: 'Delete',
            buttonType: MessageButtonType.primary,
            action: MessageAction.save,
          },
        ],
      },
      'message-dialog'
    );
    const messageRef = this.modalService.show(MessageComponent, modalOptions);
    // `take(1)` retires the modal subscription on its single onHidden emission, so there is no manual
    // unsubscribe-from-inside-the-callback; takeUntilDestroyed covers the case where the component is
    // destroyed while the modal is still open.
    messageRef.onHidden?.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (messageRef?.content?.value === 'Delete') {
        this.deleteGroup(row);
      }
    });
  }

  private deleteGroup(row: DocumentGroupRow): void {
    // Masked from the moment the delete is ISSUED, not from the reload that follows it. The only
    // `showBusy` used to be the one inside `loadGroups`, which does not run until the delete's `next` —
    // so the whole delete round-trip happened on an unmasked, interactive page and the loader appeared
    // a full round-trip after the click. Every branch below either hides it or hands off to
    // `loadGroups`, which shows it again in the same tick (no repaint between, so no flicker) and owns
    // the final `hide`.
    this.showBusy();
    this.reportingService
      .deleteDocumentGroup(row.groupName)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (deleted) => {
          if (deleted === false) {
            this.spinner.hide();
            this.toastService.ErrorToast(`Unable to delete ${row.groupName}`);
            return;
          }
          // Legacy shows "<name> deleted." (btnDelete_Click:163) — surfaced as the standard toast's
          // DETAIL line, under a header of its own (AB#1723150 issue 1). `genericToast`'s first arg is
          // the header and the second the secondary text (`toast-notification.service.ts`:33-47, fed
          // straight into ToastConfig at `toast.component.ts`:31-38), so passing the legacy sentence as
          // arg 1 with `undefined` after it rendered the group name IN the header slot with no title
          // above it — the same mis-assigned-argument shape as AB#1722252 issue 4 on the save path.
          this.toastService.genericToast('Deleted successfully', `${row.groupName} deleted.`, 'success');
          // The deleted group no longer exists, so an open Sheet on it must not survive: its Save calls
          // DocumentGroupSet, an upsert keyed on the group name (ServerFactory.vb:11377 — there is no
          // OID on ReporTrack_GroupItemList), which would silently recreate the record. Compared on
          // GroupName because the list row and the Sheet's seed share it and it is the delete key. A
          // Sheet open on a DIFFERENT group is left alone. `onSheetClosed` is called directly rather
          // than through the Sheet's `closed` output so its unsaved-changes confirm is bypassed —
          // asking "Close without saving?" about a record just deleted would be wrong.
          if (this.sheetOpen() && this.sheetData()?.group?.GroupName === row.groupName) {
            this.onSheetClosed();
          }
          // Stepping back a page when the last row of the last page is removed keeps the list
          // from rendering empty at an offset past the end of the result set.
          if (this.groups().length === 1 && this.currentPage() > 1) {
            this.currentPage.update((p) => p - 1);
          }
          this.loadGroups();
        },
        error: () => {
          this.spinner.hide();
          this.toastService.ErrorToast(`Unable to delete ${row.groupName}`);
        },
      });
  }

  /**
   * `sympl-quick-menu` renders its `sympl-contextual-menu` inside the table cell, where the table's
   * own overflow clips it. Move it to `document.body` while open and put it back on close.
   */
  portalMenu(event: Event): void {
    const host = (event.target as HTMLElement)?.closest('sympl-quick-menu') as HTMLElement;
    const menu = host?.querySelector('sympl-contextual-menu') as HTMLElement;
    if (menu && host) {
      // `sympl-quick-menu` has no directionalHint property and forwards none to the
      // sympl-contextual-menu it renders (sympl-quick-menu.js:41), so the menu falls back to its own
      // 'bottom-start' default (sympl-contextual-menu.js:41) — which anchors the flyout's LEFT edge to
      // the kebab and grows it rightward out of this 10%-wide column. Set it here, on the element that
      // owns the property, and as a property rather than an attribute: Stencil reflects
      // directional-hint only at load, so setting the attribute post-upgrade is unreliable. Assigned
      // before the document.body re-parent so createFloatingUI (:174) reads it on this same open.
      (menu as unknown as { directionalHint: string }).directionalHint = 'bottom-end';
      if (this.activePortal) {
        this.activePortal.host.appendChild(this.activePortal.menu);
      }
      this.activePortal = { host, menu };
      document.body.appendChild(menu);
    }
  }

  unportalMenu(event: Event): void {
    if (!this.activePortal) {
      return;
    }
    // Once the menu is on document.body it is no longer a descendant of its `sympl-quick-menu`, so a
    // close event targeting the menu makes `closest(...)` null. Fall back to the recorded host, or the
    // menu is orphaned on body and every later row reuses a detached node.
    const host =
      ((event?.target as HTMLElement)?.closest('sympl-quick-menu') as HTMLElement) ?? this.activePortal.host;
    host.appendChild(this.activePortal.menu);
    this.activePortal = null;
  }

  loadHelpDocument(): void {
    this.helpService.loadHelpDocument('ReporTrackGroupDefn_RTGD');
  }

  override ngOnDestroy(): void {
    // Return a portalled menu to its host before the view goes away, or it leaks onto document.body.
    if (this.activePortal) {
      this.activePortal.host.appendChild(this.activePortal.menu);
      this.activePortal = null;
    }
    this.saveDataToSessionStorage();
    super.ngOnDestroy();
  }

  protected getDataToStore(): ReporTrackGroupDefinitionPillState {
    const sheetOpen = this.sheetOpen();
    // The cached copy is used in preference to `groupSheet()?.getStateForStorage()`: this runs from
    // `ngOnDestroy`, and the parent's can fire before the child's, so the live view reference may already
    // be detached. `stateChanged` has pushed a copy on every edit, which is what makes the restore
    // reliable (same reasoning as `scheduled-report-maintenance.component.ts`:103-110). The live Sheet is
    // still consulted first when it *is* present, since it is by definition never staler than the cache.
    const state = sheetOpen ? (this.groupSheet()?.getStateForStorage() ?? this.cachedSheetState) : null;
    return {
      functionCode: this.functionCode(),
      searchTerm: this.searchTerm(),
      pageNumber: this.currentPage(),
      sortField: this.sortField(),
      sortOrder: this.sortOrder(),
      cachedGroups: this.rawGroups(),
      sheetOpen,
      sheetMode: this.sheetMode(),
      sheetGroupName: this.sheetData()?.group?.GroupName ?? state?.groupName ?? '',
      sheetState: state,
    };
  }
}
