import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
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
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { MidasFunctions } from 'projects/cm-midas-api';
import { UserReportDefn } from 'projects/cm-midas-api/model/userReportDefn';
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
import { ReportingService, UserReportDefnRow } from 'src/cm-services/reporting/reporting.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { FormFooterComponent, FormFooterTestIds } from 'src/cm-core/layout/form-footer/form-footer.component';
import { DefinitionListComponent, DefinitionListViewState } from './definition-list/definition-list.component';
import {
  DefinitionDetailComponent,
  DefinitionDetailData,
  DefinitionDetailState,
  DefinitionSaveResult,
} from './definition-detail/definition-detail.component';
import { CrystalFileMaintenanceComponent } from './crystal-file-maintenance/crystal-file-maintenance.component';
import { UserReportDefinitionTestIds } from './user-report-definition.testids';

/** Which of the two surfaces is showing. Both live on ONE route (divergence **D-1**). */
export type UserReportDefinitionView = 'list' | 'detail';

/** Session-storage shape restored when the pill is re-opened (pill-restore launch path). */
export interface UserReportDefinitionPillState extends PillEntity {
  functionCode: string;
  searchTerm: string;
  pageNumber: number;
  /** List sort column ('' = unsorted) and direction (1 asc, -1 desc). */
  sortField?: string;
  sortOrder?: number;
  viewMode: UserReportDefinitionView;
  detailMode?: 'create' | 'edit';
  /** OID of the record the detail surface was open on; 0 for a new one. */
  detailOid?: number;
  detailState?: DefinitionDetailState | null;
  /**
   * The record lock this screen is holding, carried across the pill hide so the restored detail surface
   * keeps the SAME lock instead of taking a second one and orphaning the first.
   *
   * The base class also writes `DataLockID` from the `dataLockId` override, but that member is the
   * framework's and is read by the framework; this one is what `restoreDetail` reads back.
   */
  heldLockId?: number;
  /**
   * Crystal File Maintenance drawer open/closed state (AB#1807561).
   *
   * The drawer is destroyed with the rest of the component on a pill hide (navigate Home), so it has to
   * be persisted here or it comes back closed regardless of what the user left open — the same class of
   * bug already fixed on the sibling `ReporTrackGroupDefinitionComponent`'s `sheetOpen` under AB#1722252.
   */
  drawerOpen?: boolean;
  /** Drawer's selected filenames, when `drawerOpen` is true (AB#1807561 follow-up). */
  drawerSelection?: string[];
  /**
   * Drawer's typed search term, when `drawerOpen` is true (AB#1807561 reopen).
   *
   * Named distinctly from the list's own `searchTerm` above — the two filter different grids and must
   * not be confused.
   */
  drawerSearchTerm?: string;
}

/**
 * User Report Definition (legacy `SQLReporting/UserReportDefn.vb`, function code `RPD`).
 *
 * Two surfaces on one route: the landing list and the maintenance form, swapped **in place, full width**
 * (divergence **D-1**) rather than list + right Sheet. The pill key is therefore the bare function code
 * with no OID in the route, so pill restore is unaffected by which surface was showing.
 *
 * **This component owns everything that touches the record lock**, because the lock is a page-level
 * concern and there is exactly one place that may reason about it:
 *
 *   - `getUserReportDefinition(oid)` TAKES the lock (`Get^mmUserReportDefn` ends in `Lock^mmLock`), so
 *     the real, non-zero OID of the clicked row reaches the check — never a `FeatureLevel.System`
 *     placeholder and never 0 (CF-024).
 *   - `LockMessage` is SURFACED. A contended record is announced in a modal carrying the server's own
 *     wording rather than silently degraded.
 *   - `Set^mmUserReportDefn`:711 releases the lock UNCONDITIONALLY. So a plain `Save` that leaves the
 *     screen open must **re-acquire** it; only `Save & close` may leave it released (D-7 × CF-027 row 3).
 *   - `releaseDefinitionLock` runs on EVERY exit path — Cancel, Save & close, pill close, destroy. This
 *     is the `cleanupPage(lockId)` contract; `cleanupPage` itself lives on `ModuleComponent`, and this
 *     screen extends `OpenComponent` (no patient context, no tabs), so the release is called directly.
 */
// `standalone` is omitted — it is the default in this Angular version, and the flag is deprecated.
@Component({
  selector: 'cm-app-user-report-definition',
  // Also not OnPush, for the same reason as `DefinitionDetailComponent` — see the note on that component's
  // decorator. This host sits BETWEEN the root and the grid, so leaving it OnPush would strand the grid's
  // delayed row publish even with the child on default change detection: a clean OnPush view skips its whole
  // subtree, so the child never gets checked either.
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [
    CommonModule,
    CmCoreModule,
    NgxSpinnerModule,
    DefinitionListComponent,
    DefinitionDetailComponent,
    CrystalFileMaintenanceComponent,
    FormFooterComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './user-report-definition.component.html',
  styleUrl: './user-report-definition.component.scss',
})
export class UserReportDefinitionComponent
  extends OpenComponent<UserReportDefinitionPillState>
  implements OnInit, OnDestroy
{
  private route = inject(ActivatedRoute);
  private reportingService = inject(ReportingService);
  private toastService = inject(ToastNotificationService);
  private helpService = inject(HelpService);
  private patientService = inject(PatientService);
  /**
   * The Crystal File Maintenance drawer takes the right rail, which the Favorites rail also occupies — so
   * the two cannot both be open and this drawer has to declare itself through the app-wide rail broker
   * rather than only flipping its own `drawerOpen` signal. Registered on the **schedule** channel, the one
   * `LayoutComponent` (`:164-187`) treats as a rail-taking drawer: opening it closes Favorites and
   * remembers that it was open, closing it hands the rail back.
   */
  private sidebarService = inject(SidebarCommentsService);
  // `OpenComponent` carries no spinner member (unlike `ModuleComponent`), so the service is injected here.
  private spinner = inject(NgxSpinnerService);
  // Every subscribe below happens in `ngOnInit` or an event handler — outside the injection context the
  // argless `takeUntilDestroyed()` overload needs — so the explicit `destroyRef` is required.
  private destroyRef = inject(DestroyRef);

  readonly testIds = UserReportDefinitionTestIds;

  readonly footerTestIds: FormFooterTestIds = {
    cancel: UserReportDefinitionTestIds.footerCancel,
    save: UserReportDefinitionTestIds.footerSave,
    saveClose: UserReportDefinitionTestIds.footerSaveClose,
  };

  /** Function code this screen was launched under — always `RPD`, but read from the route. */
  readonly functionCode = signal<string>(MidasFunctions.RPD);

  readonly viewMode = signal<UserReportDefinitionView>('list');
  readonly rows = signal<UserReportDefnRow[]>([]);
  readonly loadFailed = signal(false);
  readonly listSearchTerm = signal('');
  readonly listPage = signal(1);
  readonly listSortField = signal('');
  readonly listSortOrder = signal(1);

  readonly detailData = signal<DefinitionDetailData | null>(null);
  readonly drawerOpen = signal(false);

  /**
   * Crystal File Maintenance drawer's current selection, by filename (AB#1807561 follow-up).
   *
   * Pushed up by `CrystalFileMaintenanceComponent.selectionChanged` and read back by its
   * `restoredSelection` input — the drawer itself re-fetches its row list on every mount, so the host is
   * the only place this can survive a pill hide/restore.
   */
  readonly drawerSelection = signal<string[]>([]);

  /** Drawer's typed search term, surviving a pill hide/restore the same way as `drawerSelection` (AB#1807561 reopen). */
  readonly drawerSearchTerm = signal('');

  /**
   * The live detail surface, when one is showing.
   *
   * Read by the footer (`onSave` / `onCancel` / `isSaving`) and by the header's Crystal File Maintenance /
   * Preview buttons — those are page-header actions per Figma but Crystal-mode actions in behaviour, so the
   * header reads the child's own `isCrystal()` / `canPreview()` signals rather than duplicating the mode
   * engine here. `protected` because the template reads it.
   */
  protected readonly detail = viewChild(DefinitionDetailComponent);

  /**
   * Latest detail state, pushed up by `stateChanged`.
   *
   * Cached rather than read off `detail()` at destroy time: the parent's `ngOnDestroy` can run before the
   * child's, so the live reference may already be gone when `getDataToStore` needs it.
   */
  private cachedDetailState: DefinitionDetailState | null = null;
  private detailOid = 0;
  private detailMode: 'create' | 'edit' = 'create';

  /** The record lock currently held, or 0. */
  private lockId = 0;

  /**
   * True once something has been written that the list is showing stale — a save or a delete.
   *
   * Cancel writes nothing, so returning to the list must NOT re-fetch: the rows on screen are already
   * server truth, and a reload there is a round-trip and a spinner for no change. A plain `Save` that
   * leaves the form open DOES make the list stale, so the flag is what makes the later Cancel reload.
   */
  private listStale = false;

  constructor(
    protected openItemsService: OpenitemsService,
    protected modalService: BsModalService,
    protected router: Router
  ) {
    super(openItemsService, modalService, router);
  }

  ngOnInit(): void {
    // No withComponentInputBinding() in this app — read route params off the snapshot.
    this.functionCode.set(this.route.snapshot.params.FunctionCode || MidasFunctions.RPD);
    // A report definition is a system-level record with no patient context, so a patient banner left over
    // from a patient-scoped pill must be dropped. `clearNonPatient` is needed ALONGSIDE `clearPatient`
    // because a non-patient name is held separately (`patient.service.ts`:156 vs :314) and only the latter
    // resets the header's expansion state (CF-030).
    this.patientService.clearPatient();
    this.patientService.clearNonPatient();
    this.initializePill();

    // The other half of the rail contract. Clicking the Favorites star while this drawer is open does NOT
    // toggle Favorites directly — `LayoutComponent.onSidebarTogglerClicked()` (`:254-277`) sees a
    // rail-taking drawer registered, records `pendingFavouritesOpen` and emits a close request instead. If
    // nobody answers it the star appears dead, so the drawer closes itself here and the layout then opens
    // Favorites in its place. Mirrors `repor-track-group-definition.component.ts`:213-219.
    this.sidebarService.scheduleCloseRequest$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.drawerOpen()) {
          this.onDrawerClosed();
        }
      });

    // Legacy `FormDataLoad` builds the ReporTrack report/document and Crystal lookup sets before the form
    // is usable, and `UserReportDefnList` depends on them, so the list load is CHAINED after the prime
    // rather than fired in parallel. The spinner is raised here, not in `loadDefinitions`, or the screen
    // would render unmasked and idle for a whole round-trip before the loader appeared.
    this.showBusy();
    this.reportingService
      .primeUserReportLookups()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.loadDefinitions());
  }

  /** The one place the overlay spinner's options are set, so every caller masks identically. */
  private showBusy(): void {
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
  }

  // --- Pill --------------------------------------------------------------------------------------

  private initializePill(): void {
    const pillParams: PillParameter = {
      Name: 'User Report Definition',
      Description: '',
      Route: `/reporting/user-report-definition/${this.functionCode()}`,
      componentKey: this.functionCode(),
    };
    const foundPill = this.getOrInitializePill(pillParams);

    if (foundPill) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.listSearchTerm.set(storedData.searchTerm ?? '');
        this.listPage.set(storedData.pageNumber || 1);
        this.listSortField.set(storedData.sortField ?? '');
        this.listSortOrder.set(storedData.sortOrder || 1);
        this.restoreDetail(storedData);
        this.restoreDrawer(storedData);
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

  // Gate pill-close through the detail's dirty guard when a definition is open (AB#1807562).
  // The list surface is never dirty, so close immediately when no detail is mounted.
  private requestClosePill(): void {
    const openDetail = this.detail();
    if (openDetail) {
      openDetail.requestDiscard(
        () => this.closePill(),
        () => {
          // Subscribe once: after onDetailSaved handles the save result (returnToList), close the pill.
          const sub = openDetail.saved.subscribe(() => {
            sub.unsubscribe();
            this.closePill();
          });
          openDetail.onSave(true);
        }
      );
    } else {
      this.closePill();
    }
  }

  private closePill(): void {
    // Pill close is an exit path, so the lock goes with it.
    this.releaseLock();
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  /**
   * Re-open the detail surface the user left open, with the edits they left in it.
   *
   * **No re-fetch, and no second lock.** The persisted `detailState` already holds every value the form
   * needs (`DefinitionDetailComponent.restore` patches it over the seed), and the lock taken on the
   * original open was never released — it is carried in `heldLockId`. Re-issuing
   * `getUserReportDefinition` here would take a SECOND lock on the same record and orphan the first,
   * and would race the restore, overwriting the user's edits with the stored record.
   */
  private restoreDetail(storedData: UserReportDefinitionPillState): void {
    if (storedData.viewMode !== 'detail' || !storedData.detailState) {
      return;
    }
    this.lockId = storedData.heldLockId ?? 0;
    this.detailOid = storedData.detailOid ?? 0;
    this.detailMode = storedData.detailMode ?? (this.detailOid ? 'edit' : 'create');
    this.cachedDetailState = storedData.detailState;
    this.detailData.set({
      mode: this.detailMode,
      // Only the OID is load-bearing on the seed: every other field is immediately overwritten by
      // `restoredState`, and the OID is what the save path keys the insert/update decision off.
      definition: this.detailOid ? ({ OID: this.detailOid } as UserReportDefn) : null,
      restoredState: storedData.detailState,
    });
    this.viewMode.set('detail');
  }

  /**
   * Re-open the Crystal File Maintenance drawer the user left open (AB#1807561), including its selection
   * (follow-up).
   *
   * `CrystalFileMaintenanceComponent` fetches its own file list fresh in its `ngOnInit`, independent of
   * this component's record/lock state, so re-opening it here is safe at any point in `initializePill`
   * (unlike a restore that depends on the detail record being hydrated first). The selection is re-applied
   * by the drawer itself once that fetch resolves (`restoredSelection` input, matched by filename — see
   * that input's doc for why not `oid`). Mirrors `ReporTrackGroupDefinitionComponent.restoreSheet`'s rail
   * re-claim.
   */
  private restoreDrawer(storedData: UserReportDefinitionPillState): void {
    if (!storedData.drawerOpen) {
      return;
    }
    this.drawerSelection.set(storedData.drawerSelection ?? []);
    this.drawerSearchTerm.set(storedData.drawerSearchTerm ?? '');
    this.drawerOpen.set(true);
    this.sidebarService.setScheduleSidebarStatus(true);
  }

  /** Pushed up by the drawer on every selection change, so it survives a pill hide/restore. */
  onDrawerSelectionChanged(fileNames: string[]): void {
    this.drawerSelection.set(fileNames);
  }

  /** Pushed up by the drawer on every search-term change, so it survives a pill hide/restore (AB#1807561 reopen). */
  onDrawerSearchTermChanged(term: string): void {
    this.drawerSearchTerm.set(term);
  }

  // --- List -------------------------------------------------------------------------------------

  loadDefinitions(): void {
    this.showBusy();
    this.reportingService
      .getUserReportDefinitions()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => {
          this.loadFailed.set(false);
          this.rows.set(rows ?? []);
          this.spinner.hide();
        },
        error: () => {
          // The list distinguishes "loaded and empty" from "could not load" (D-17), so the flag matters.
          this.loadFailed.set(true);
          this.rows.set([]);
          this.spinner.hide();
          this.toastService.ErrorToast('Unable to load report definitions');
        },
      });
  }

  /** Pushed up by the list so the host can persist it without reaching into that component. */
  onListViewStateChanged(state: DefinitionListViewState): void {
    this.listSearchTerm.set(state.searchTerm);
    this.listPage.set(state.pageNumber);
    this.listSortField.set(state.sortField);
    this.listSortOrder.set(state.sortOrder);
  }

  onNewDefinition(): void {
    this.lockId = 0;
    this.detailOid = 0;
    this.detailMode = 'create';
    this.cachedDetailState = null;
    this.detailData.set({ mode: 'create', definition: null });
    this.viewMode.set('detail');
  }

  /**
   * Row click — load the record and take its lock.
   *
   * The row's REAL OID reaches the lock check. A zero or placeholder id is the silent failure mode this
   * avoids (CF-024): the server would report no contention and the record would be edited unlocked.
   */
  onRowSelected(row: UserReportDefnRow): void {
    if (!row?.oid) {
      return;
    }
    this.showBusy();
    this.reportingService
      .getUserReportDefinition(row.oid)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (defn) => {
          this.spinner.hide();
          if (defn?.LockMessage) {
            // Announced, never silently degraded. The message is the server's own and names whoever holds
            // the record — including a legacy WinForms client, which shares the same globref.
            //
            // Only Close is offered. `Open as read-only` is deliberately NOT offered because the detail
            // surface has no read-only mode: legacy's own inquiry path for this form is a separate screen,
            // and a form that looks editable but silently refuses to save is worse than a refusal. This is
            // reported as a known gap rather than faked.
            this.releaseLockId(defn.LockID ?? 0);
            this.showLockMessage(defn.LockMessage);
            return;
          }
          this.lockId = defn?.LockID ?? 0;
          this.detailOid = defn?.OID ?? row.oid;
          this.detailMode = 'edit';
          this.cachedDetailState = null;
          this.detailData.set({ mode: 'edit', definition: defn ?? { OID: row.oid } });
          this.viewMode.set('detail');
        },
        error: () => {
          this.spinner.hide();
          this.toastService.ErrorToast(`Unable to open ${row.name}`);
        },
      });
  }

  private showLockMessage(message: string): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Record In Use',
        message,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Close', value: 'Close', buttonType: MessageButtonType.primary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );
    this.modalService.show(MessageComponent, modalOptions);
  }

  /** Row kebab. D-6 — Delete lives ONLY here, never on the detail surface. */
  onRowMenu(row: UserReportDefnRow): void {
    this.confirmDelete(row);
  }

  private confirmDelete(row: UserReportDefnRow): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Delete User Report Definition',
        // Legacy's own wording (`MaintenanceBaseForm.vb` delete confirm), and the default is No.
        message: `${row.name} will be deleted.`,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Delete', value: 'Delete', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    const messageRef = this.modalService.show(MessageComponent, modalOptions);
    messageRef.onHidden?.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      // CF-008 — Cancel, No, and the modal's own dismiss all leave `value` unset, so nothing is deleted.
      if (messageRef?.content?.value === 'Delete') {
        this.deleteDefinition(row);
      }
    });
  }

  private deleteDefinition(row: UserReportDefnRow): void {
    // Masked from the moment the delete is ISSUED, not from the reload that follows it.
    this.showBusy();
    this.reportingService
      .deleteUserReportDefinition(row.oid)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          // D-16 — the endpoint takes the lock first, so `LockAcquired: false` is a NORMAL outcome to
          // surface with the server's own wording, not an error and not a silent no-op.
          if (result?.LockAcquired === false) {
            this.spinner.hide();
            this.toastService.ErrorToast(`Unable to delete ${row.name}`, result?.Message ?? 'The record is in use.');
            return;
          }
          if (!result?.Deleted) {
            this.spinner.hide();
            this.toastService.ErrorToast(`Unable to delete ${row.name}`, result?.Message ?? 'Please try again.');
            return;
          }
          this.toastService.genericToast('Deleted successfully', `${row.name} deleted.`, 'success');
          this.loadDefinitions();
        },
        error: () => {
          this.spinner.hide();
          this.toastService.ErrorToast(`Unable to delete ${row.name}`);
        },
      });
  }

  // --- Detail -----------------------------------------------------------------------------------

  /**
   * The pill's unsaved-changes badge.
   *
   * `setItemIsDirty` directly rather than `updateMyFooter({ isDirty })`: that helper gates every field on
   * truthiness (`opencomponent.ts`:187 `if (parameters.isDirty)`), so passing `false` is a silent no-op
   * and the badge could be set but never cleared.
   */
  onDetailDirtyChanged(isDirty: boolean): void {
    this.openItemsService.setItemIsDirty(this.footerItemIndex, isDirty);
  }

  onDetailStateChanged(state: DefinitionDetailState): void {
    this.cachedDetailState = state;
  }

  /** Cancel / X on the detail surface — the child has already run its own dirty confirm. */
  onDetailClosed(): void {
    this.releaseLock();
    this.returnToList();
  }

  /** `cm-form-footer` emits `true` for Save & close, `null`/`false` for plain Save. */
  onFooterSave(closeAfterSave: boolean | null): void {
    this.detail()?.onSave(closeAfterSave === true);
  }

  private returnToList(): void {
    this.viewMode.set('list');
    this.detailData.set(null);
    this.cachedDetailState = null;
    this.detailOid = 0;
    // Leaving the detail surface takes the drawer with it, so the rail claim goes too — a `false` here on a
    // drawer that was never open is a harmless no-op, whereas skipping it leaves the layout suppressing
    // Favorites for a drawer that no longer exists.
    this.drawerOpen.set(false);
    this.drawerSelection.set([]);
    this.sidebarService.setScheduleSidebarStatus(false);
    // Nothing is pending once the form is gone, so the pill's badge comes off with it — otherwise it
    // would outlive the form that justified it.
    this.onDetailDirtyChanged(false);
    // Re-fetch only when a write actually happened. `loadDefinitions` raises the overlay spinner, so an
    // unconditional reload masks the screen on a Cancel that changed nothing.
    if (this.listStale) {
      this.listStale = false;
      this.loadDefinitions();
    }
  }

  /**
   * Save came back. The two branches differ ONLY in the lock (D-7 × CF-027 row 3).
   *
   * `Set^mmUserReportDefn`:711 releases the lock unconditionally, so whatever `lockId` we were holding is
   * already dead server-side — it is dropped WITHOUT a release call, which would be a no-op at best and
   * could release a lock someone else has since taken.
   */
  onDetailSaved(result: DefinitionSaveResult): void {
    this.lockId = 0;
    // A record was written, so the list behind this form no longer matches the server.
    this.listStale = true;

    if (result.close) {
      // `Save & close` is the one path allowed to leave the record unlocked.
      this.returnToList();
      return;
    }

    // Plain Save: re-fetch the saved record so the form stays open in edit mode with the saved values.
    // `Set^mmUserReportDefn`:711 released the lock — re-acquire it here (class docstring :85–87).
    this.showBusy();
    this.reportingService
      .getUserReportDefinition(result.oid)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (defn) => {
          this.spinner.hide();
          if (defn?.LockMessage) {
            this.releaseLockId(defn.LockID ?? 0);
            this.showLockMessage(defn.LockMessage);
            this.returnToList();
            return;
          }
          this.lockId = defn?.LockID ?? 0;
          this.detailOid = defn?.OID ?? result.oid;
          this.detailMode = 'edit';
          this.cachedDetailState = null;
          this.detailData.set({ mode: 'edit', definition: defn ?? { OID: result.oid } });
        },
        error: () => {
          this.spinner.hide();
          this.toastService.ErrorToast('Unable to reload the saved record');
          this.returnToList();
        },
      });
  }

  // --- Crystal File Maintenance drawer ----------------------------------------------------------

  onFileMaintenanceRequested(): void {
    if (this.drawerOpen()) {
      this.onDrawerClosed();
      return;
    }
    // A fresh, user-initiated open (as opposed to `restoreDrawer`) always starts with nothing selected and
    // no filter — clear whatever a prior open/close in this same page lifetime left behind.
    this.drawerSelection.set([]);
    this.drawerSearchTerm.set('');
    this.drawerOpen.set(true);
    // Claim the rail in the same breath as opening. This is what closes an already-open Favorites rail —
    // without it both render over each other and the drawer's own chrome wins only by z-order.
    this.sidebarService.setScheduleSidebarStatus(true);
  }

  /**
   * Header `Preview` (3.11). Delegated to the detail surface, which owns the question rows the modal
   * renders — and which re-checks `canPreview()` itself, so a click on a stale-disabled button is a no-op
   * rather than an empty modal.
   */
  onPreview(): void {
    this.detail()?.onPreview();
  }

  /**
   * Drawer close — re-prime the Crystal report lookup set (3.12).
   *
   * The drawer can import, rename and delete `.rpt` files, so the session lookup set the Reports panel
   * reads from is stale the moment it closes. Re-priming here is what keeps a just-imported file
   * selectable without re-opening the screen.
   */
  onDrawerClosed(): void {
    this.drawerOpen.set(false);
    this.drawerSelection.set([]);
    this.drawerSearchTerm.set('');
    // Hand the rail back, so the layout can restore a Favorites rail this drawer displaced.
    this.sidebarService.setScheduleSidebarStatus(false);
    this.reportingService.primeCrystalReports().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  // --- Help / lock / storage --------------------------------------------------------------------

  loadHelpDocument(): void {
    this.helpService.loadHelpDocument('UserReportDefn_RPD');
  }

  /** Release whatever lock this screen is holding. Safe to call twice — the service no-ops on 0. */
  private releaseLock(): void {
    const lockId = this.lockId;
    this.lockId = 0;
    this.releaseLockId(lockId);
  }

  private releaseLockId(lockId: number): void {
    if (!lockId) {
      return;
    }
    // Deliberately NOT `takeUntilDestroyed`: this also runs from `ngOnDestroy`, where that operator would
    // cancel the request before it left — and an un-released lock holds the record against every other
    // session and the legacy client until it times out.
    this.reportingService.releaseDefinitionLock(lockId).subscribe();
  }

  override ngOnDestroy(): void {
    // Release the rail claim. `SidebarCommentsService` is app-scoped, so a screen destroyed with the drawer
    // open (pill close, navigation away) would otherwise leave the layout holding Favorites shut for a
    // drawer that is gone.
    this.sidebarService.setScheduleSidebarStatus(false);
    // Session storage FIRST: `getDataToStore` needs the lock id, and the release below clears it. The lock
    // itself is only dropped when the page is genuinely going away, which is what this is.
    this.saveDataToSessionStorage();
    // Release any held definition lock so a pill-close or navigation-away (not via the detail's own close
    // button) doesn't leave the lock orphaned for the rest of the session.
    this.releaseLock();
    super.ngOnDestroy();
  }

  /**
   * The framework persists this alongside the pill state and reads it back as `DataLockID`.
   *
   * Overridden (the base returns `null`) so a lock held on the detail surface is visible to the framework
   * rather than looking like a screen that holds none.
   */
  protected override get dataLockId(): number {
    return this.lockId || null;
  }

  protected getDataToStore(): UserReportDefinitionPillState {
    const inDetail = this.viewMode() === 'detail';
    // The live child is consulted first when present (never staler than the cache), but the cache is what
    // makes the restore reliable from `ngOnDestroy`, where the child may already be detached.
    const detailState = inDetail ? this.cachedDetailState : null;
    return {
      functionCode: this.functionCode(),
      searchTerm: this.listSearchTerm(),
      pageNumber: this.listPage(),
      sortField: this.listSortField(),
      sortOrder: this.listSortOrder(),
      viewMode: this.viewMode(),
      detailMode: this.detailMode,
      detailOid: this.detailOid,
      detailState,
      // Carried so the restored surface reuses THIS lock instead of taking a second one.
      heldLockId: inDetail ? this.lockId : 0,
      // AB#1807561 — read directly off the signal, not a cached snapshot: unlike the detail surface's
      // dirty-flag teardown, nothing in `ngOnDestroy` resets `drawerOpen` before this runs.
      drawerOpen: this.drawerOpen(),
      // Same reasoning — `drawerSelection` is only ever cleared by `onDrawerClosed`/`onFileMaintenanceRequested`,
      // never by teardown, so it's safe to read live here too (AB#1807561 follow-up).
      drawerSelection: this.drawerSelection(),
      // Same reasoning again (AB#1807561 reopen) — and deliberately NOT cleared by the drawer's own
      // rename/delete/import reload, since the user never navigated away in that case.
      drawerSearchTerm: this.drawerSearchTerm(),
    } as UserReportDefinitionPillState;
  }
}
