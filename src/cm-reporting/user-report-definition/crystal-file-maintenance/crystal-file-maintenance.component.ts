import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { take } from 'rxjs';
import { saveAs } from 'file-saver';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { SymplPaginationEvent } from '@symplr-ux/alloy-components';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  CrystalReportFileRow,
  CrystalReportFileService,
} from 'src/cm-services/reporting/crystal-report-file.service';
import { UserReportDefinitionTestIds } from '../user-report-definition.testids';
import { RenameFileModalComponent } from './rename-file-modal/rename-file-modal.component';

/** Rows shown per page in the drawer (client-side paging over the batch the server returned). */
const PAGE_SIZE = 10;

/** A file row plus the drawer's own per-row UI state. */
interface FileRowState extends CrystalReportFileRow {
  selected: boolean;
}

/**
 * File Manager — the compressing right drawer (D-11, 3.12).
 *
 * Legacy source: `Utilities/FileManager.vb`, opened from `UserReportDefn` with
 * `SingleFolder = ServerClasses.FileFolders.Reports` — so the drawer is scoped to that one folder and
 * shows **no folder tree** (D-11). The parent owns the drawer's open/closed chrome
 * (`.maintenance-content-area [class.with-sidebar]` + `.edit-sidebar-area [class.visible]`), the same
 * shell as `scheduled-report-maintenance` and 17.15; this component is only its contents.
 *
 * **Rename is a modal** (`cm-rename-file-modal`), per the design. It is its own component rather than
 * `MessageComponent` because that one renders a message plus response buttons and has no text input.
 */
// `standalone` is omitted — it is the default in this Angular version, and the flag is deprecated.
@Component({
  selector: 'cm-crystal-file-maintenance',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, CmCoreModule, TableModule, TooltipModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './crystal-file-maintenance.component.html',
  styleUrl: './crystal-file-maintenance.component.scss',
})
export class CrystalFileMaintenanceComponent implements OnInit {
  /** The host re-primes the Crystal report lookup set on close (3.12), so it needs to know. */
  readonly closed = output<void>();

  /**
   * Selection to re-apply once `load()`'s fetch comes back (AB#1807561 follow-up).
   *
   * Keyed by **filename**, not `oid`: `oid` here is a plain file-folder listing value (legacy
   * `ServerClasses.FileFolder_Item.OID`), not a persisted record id, and every other action that targets
   * a specific file (`commitRename`, `beginDelete`, `isReferenced`) already keys off the name — the thing
   * the server's own referenced-file guard tests — rather than trusting `oid` to be stable across two
   * separate `folderGet()` calls.
   */
  readonly restoredSelection = input<readonly string[]>([]);

  /** Pushed up on every selection change so the host can persist it across a pill hide/restore. */
  readonly selectionChanged = output<string[]>();

  /**
   * Search term to re-apply on first load, mirroring `restoredSelection` (AB#1807561 reopen — the
   * original fix persisted the open/closed state and the selection but missed this third piece of
   * drawer-local state, so typing a search term and navigating Home-and-back lost the filter).
   */
  readonly restoredSearchTerm = input<string>('');

  /** Pushed up on every search-term change so the host can persist it across a pill hide/restore. */
  readonly searchTermChanged = output<string>();

  private readonly fileService = inject(CrystalReportFileService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly modalService = inject(BsModalService);
  // The overlay `<ngx-spinner>` element lives in the host's template
  // (`user-report-definition.component.html`:2), but the service is root-provided, so the drawer raises
  // the same full-screen mask rather than owning a second loader — same reasoning as the sibling
  // `group-sheet.component.ts`:130-132.
  private readonly spinner = inject(NgxSpinnerService);
  private readonly destroyRef = inject(DestroyRef);

  readonly testIds = UserReportDefinitionTestIds;

  readonly rows = signal<FileRowState[]>([]);
  readonly searchTerm = signal('');
  /** An API call is in flight. Raised and dropped only via `beginBusy`/`endBusy`, which also mask. */
  readonly isBusy = signal(false);
  readonly loadFailed = signal(false);
  /** The server's own truncation flag — the drawer must say so rather than look complete. */
  readonly maxReached = signal(false);

  // --- Client-side filter + paging ---------------------------------------------------------------
  // `folderGet` returns the whole (possibly server-capped) batch in one call, so both the name filter
  // and the page window are computed here — neither re-fetches. `maxReached` still reports the
  // server's own cap on that batch, which is a different thing from either.
  readonly pageSize = signal(PAGE_SIZE);
  readonly currentPage = signal(1);

  /** `rows` narrowed by the search term (case-insensitive substring, on the file name). */
  readonly filteredRows = computed(() => {
    const term = this.searchTerm().trim().toLowerCase();
    return term ? this.rows().filter((row) => row.name.toLowerCase().includes(term)) : this.rows();
  });

  readonly totalCount = computed(() => this.filteredRows().length);
  readonly pageCount = computed(() => Math.ceil(this.totalCount() / this.pageSize()));

  /** The slice `p-table` renders. */
  readonly pagedRows = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.filteredRows().slice(start, start + this.pageSize());
  });

  // Selection deliberately spans pages — Export acts on every checked file, so paging away from a
  // row must not silently drop it from the export.
  readonly selectedRows = computed(() => this.rows().filter((row) => row.selected));
  readonly hasSelection = computed(() => this.selectedRows().length > 0);
  // The header checkbox is scoped to the visible page: it reads as "select what I can see", and a
  // hidden select-all across pages would make Export do more than the user watched it select.
  readonly allSelected = computed(() => {
    const page = this.pagedRows();
    return page.length > 0 && page.every((row) => row.selected);
  });
  /** Drives the header checkbox's indeterminate state on a partially ticked page. */
  readonly someSelectedOnPage = computed(() => this.pagedRows().some((row) => row.selected));

  readonly rowMenuItems = signal([
    // `Open` is legacy's launch-in-Crystal action. On the web that is a download of the same file the
    // Export action fetches — there is no way to hand a file to a desktop Crystal install from a browser
    // — so it shares `exportOne` rather than pretending to launch anything.
    { text: 'Open', icon: 'si-external-link', key: 'open' },
    { text: 'Rename', icon: 'si-edit', key: 'rename' },
    { text: 'Delete', icon: 'si-trash', key: 'delete' },
  ]);

  private activePortal: { host: HTMLElement; menu: HTMLElement } | null = null;

  /**
   * Set after the first `load()` resolves, so a later reload (rename/delete/import) never re-applies
   * `restoredSelection` or `restoredSearchTerm` — both are seeded once, at the same point (AB#1807561 reopen).
   */
  private restoredSelectionApplied = false;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.returnPortalledMenu();
      // The spinner service is app-scoped and `takeUntilDestroyed` means an in-flight call's handlers
      // never run after this — so closing the drawer mid-fetch would strand the mask over the page.
      this.spinner.hide();
    });
  }

  ngOnInit(): void {
    this.load();
  }

  // --- Busy state --------------------------------------------------------------------------------
  // `isBusy` and the overlay mask are raised and dropped together, through this pair, so the two can
  // never disagree: an in-flight call that disables Import but shows no loader reads as a dead drawer.

  /** The one place the overlay spinner's options are set, so every caller masks identically. */
  private beginBusy(): void {
    this.isBusy.set(true);
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
  }

  private endBusy(): void {
    this.isBusy.set(false);
    this.spinner.hide();
  }

  // --- Listing -----------------------------------------------------------------------------------

  /**
   * Fetch the folder listing. Deliberately unfiltered: the name filter is applied client-side in
   * `filteredRows`, so typing in the search box never hits the server.
   */
  load(): void {
    this.beginBusy();
    this.fileService
      .folderGet('')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (folder) => {
          this.endBusy();
          this.loadFailed.set(false);
          this.maxReached.set(folder.maxReached);
          // Re-apply the restored selection (AB#1807561 follow-up) ONLY on the first load — a later reload
          // (after rename/delete/import) must go back to nothing selected, same as before this change,
          // since the files that drove that selection no longer exist as pre-ticked rows the user asked for.
          const toRestore = this.restoredSelectionApplied ? [] : this.restoredSelection();
          // Search term gets the same first-load-only treatment, but deliberately does NOT reset on a later
          // reload (AB#1807561 reopen) — unlike selection, the typed filter has nothing to do with the files
          // a rename/delete/import just changed, so it should still apply to whatever is left.
          if (!this.restoredSelectionApplied) {
            this.searchTerm.set(this.restoredSearchTerm());
          }
          this.restoredSelectionApplied = true;
          this.rows.set(folder.rows.map((row) => ({ ...row, selected: toRestore.includes(row.name) })));
          // Keep the host's cache in sync with what's actually on screen — a reload that wipes selection
          // (rename/delete/import) must also wipe whatever the host would otherwise persist later.
          this.emitSelectionChanged();
          // A reload after a delete can leave the current page past the end of a now-shorter list,
          // which would render an empty grid at a valid-looking page number.
          this.clampPage();
        },
        error: () => {
          this.endBusy();
          this.loadFailed.set(true);
          this.rows.set([]);
          this.currentPage.set(1);
          this.toastService.ErrorToast('Unable to load the report file list');
        },
      });
  }

  /** `sympl-search-box` can hand back a CustomEvent, a plain string, or a native input event. */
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
    this.searchTermChanged.emit(this.searchTerm());
    // The filter is live, so the row set changes under the page window on every keystroke — page 3 of the
    // old set is meaningless against the new one.
    this.currentPage.set(1);
  }

  /**
   * `search` (Enter / the magnifier) has nothing left to do: `filteredRows` already reflects the term as
   * it was typed. Kept as the explicit no-re-fetch answer to the event rather than removing the binding,
   * and it re-homes the page window in case the term was set programmatically.
   */
  onSearch(): void {
    this.currentPage.set(1);
  }

  /** `x` inside the search box — drop the filter. No API call: every row is already in `rows`. */
  onSearchCleared(): void {
    this.searchTerm.set('');
    this.searchTermChanged.emit('');
    this.currentPage.set(1);
  }

  /** Page change moves the slice window — every row is already in `rows`. */
  onPageChange(event: CustomEvent<SymplPaginationEvent>): void {
    this.currentPage.set(event.detail.page);
  }

  private clampPage(): void {
    const last = Math.max(1, this.pageCount());
    if (this.currentPage() > last) {
      this.currentPage.set(last);
    }
  }

  readonly emptyMessage = computed(() => {
    if (this.loadFailed()) {
      return 'Unable to load the report file list.';
    }
    // With a client-side filter an empty grid has two causes, and "no files found" would be a lie about
    // the folder when the user has simply typed a term nothing matches.
    return this.searchTerm().trim() && this.rows().length > 0
      ? 'No files match your search.'
      : 'No report files found.';
  });

  // --- Selection ---------------------------------------------------------------------------------

  toggleRow(row: FileRowState): void {
    this.rows.set(this.rows().map((item) => (item.oid === row.oid ? { ...item, selected: !item.selected } : item)));
    this.emitSelectionChanged();
  }

  toggleAll(): void {
    const select = !this.allSelected();
    const onPage = new Set(this.pagedRows().map((row) => row.oid));
    this.rows.set(this.rows().map((item) => (onPage.has(item.oid) ? { ...item, selected: select } : item)));
    this.emitSelectionChanged();
  }

  /** Pushed up by filename (see `restoredSelection`'s doc), so the host can persist it across a pill hide. */
  private emitSelectionChanged(): void {
    this.selectionChanged.emit(this.selectedRows().map((row) => row.name));
  }

  // --- Import ------------------------------------------------------------------------------------

  /**
   * Native picker → upload. Two-phase, mirroring legacy's `FileManagerReplace` confirm: call with
   * `replace = false`, and only on an `AlreadyExists` result confirm and call again with `true`.
   */
  onFileChosen(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl?.files?.[0];
    if (!file) {
      return;
    }
    this.importFile(file, file.name, false);
    // Reset the input so re-choosing the same file fires `change` again.
    inputEl.value = '';
  }

  private importFile(file: Blob, originalFileName: string, replace: boolean): void {
    this.beginBusy();
    this.fileService
      .fileImport(file, originalFileName, replace)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          if (result?.AlreadyExists && !replace) {
            // `ExistingFile` is a `FileFolderItem`, not a string — the confirm names the file the server
            // found, which can differ in case from what the user picked.
            this.endBusy();
            this.confirmReplace(file, originalFileName, result.ExistingFile?.Name ?? originalFileName);
            return;
          }
          // `CrystalReportFileImportResult` carries no `Succeeded` flag: the new file's OID is the
          // success signal, and `Message` carries the refusal reason when there isn't one.
          if (!result?.OID) {
            // The server returns legacy's own wording (invalid Cache characters, over 25 MB).
            this.endBusy();
            this.toastService.ErrorToast('Unable to import the file', result?.Message ?? 'Please try again.');
            return;
          }
          this.toastService.genericToast('Imported successfully', `${originalFileName} imported.`, 'success');
          // No `endBusy()` here: `load()` masks again in the same tick and owns the final drop. Dropping
          // it first flashes the drawer between the two.
          this.load();
        },
        error: () => {
          this.endBusy();
          this.toastService.ErrorToast('Unable to import the file', 'Please try again.');
        },
      });
  }

  private confirmReplace(file: Blob, originalFileName: string, existingFile: string): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Replace File',
        message: `${existingFile} already exists.\n\nReplace it ?`,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Replace', value: 'Replace', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    const messageRef = this.modalService.show(MessageComponent, modalOptions);
    messageRef.onHidden?.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      // CF-008 — only the affirmative value overwrites anything.
      if (messageRef?.content?.value === 'Replace') {
        this.importFile(file, originalFileName, true);
      }
    });
  }

  // --- Export ------------------------------------------------------------------------------------

  /** Export every selected row (legacy allows a multi-select export). */
  onExport(): void {
    const selected = this.selectedRows();
    if (!selected.length) {
      return;
    }
    selected.forEach((row) => this.exportOne(row));
  }

  exportOne(row: FileRowState): void {
    this.beginBusy();
    this.fileService
      .fileGet(row.name)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => {
          this.endBusy();
          if (!blob?.size) {
            this.toastService.ErrorToast(`Unable to export ${row.name}`, 'The server returned no file content.');
            return;
          }
          saveAs(blob, row.name);
        },
        error: () => {
          this.endBusy();
          this.toastService.ErrorToast(`Unable to export ${row.name}`, 'Please try again.');
        },
      });
  }

  // --- Rename / Delete ---------------------------------------------------------------------------

  onRowMenu(event: { detail?: string } | CustomEvent<string>, row: FileRowState): void {
    const key = (event as { detail?: string })?.detail;
    if (key === 'open') {
      this.exportOne(row);
    } else if (key === 'rename') {
      this.beginRename(row);
    } else if (key === 'delete') {
      this.beginDelete(row);
    }
  }

  /**
   * Rename and delete both run the referenced-by-a-definition guard FIRST and refuse when referenced —
   * legacy blocks both (`Utilities/FileManager.vb`:1470, :1773). The server checks again, so this is the
   * up-front affordance rather than the enforcement.
   */
  private beginRename(row: FileRowState): void {
    this.fileService
      .isReferenced(row.name)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((referenced) => {
        if (referenced) {
          this.toastService.ErrorToast(
            `Unable to rename ${row.name}`,
            'This file is referenced by a User Report Definition.'
          );
          return;
        }
        this.openRenameModal(row);
      });
  }

  /** The Rename File dialog: seeded with the current name, confirmed value comes back on `confirmed`. */
  private openRenameModal(row: FileRowState): void {
    const modalOptions = Utilities.getModalOptions<RenameFileModalComponent>(
      { modalData: { currentName: row.name } },
      'modal-dialog-centered rename-file-dialog'
    );
    const modalRef = this.modalService.show(RenameFileModalComponent, modalOptions);
    // Cancel / X / backdrop never emit, so there is no affirmative-value sentinel to test here (CF-008):
    // the only way to reach `commitRename` is the dialog's Confirm button.
    modalRef.content?.confirmed
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe((newName) => this.commitRename(row, newName));
  }

  commitRename(row: FileRowState, requestedName: string): void {
    const newName = (requestedName ?? '').trim();
    if (!newName || newName === row.name) {
      return;
    }
    this.beginBusy();
    // `filename` is the CURRENT name and is required: it is what the server's referenced-file guard
    // tests, so omitting it would skip the guard.
    this.fileService
      .fileRename(row.oid, row.name, newName)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          if (!result?.Succeeded) {
            // A `false` result is a normal outcome (name taken, or referenced) with the reason in Message.
            this.endBusy();
            this.toastService.ErrorToast(`Unable to rename ${row.name}`, result?.Message ?? 'Please try again.');
            return;
          }
          this.toastService.genericToast('Renamed successfully', `${row.name} renamed to ${newName}.`, 'success');
          // `load()` re-masks in the same tick and owns the final drop — see `importFile`.
          this.load();
        },
        error: () => {
          this.endBusy();
          this.toastService.ErrorToast(`Unable to rename ${row.name}`, 'Please try again.');
        },
      });
  }

  private beginDelete(row: FileRowState): void {
    this.fileService
      .isReferenced(row.name)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((referenced) => {
        if (referenced) {
          this.toastService.ErrorToast(
            `Unable to delete ${row.name}`,
            'This file is referenced by a User Report Definition.'
          );
          return;
        }
        const modalOptions = Utilities.getModalOptions<MessageComponent>(
          {
            title: 'Delete File',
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
          // CF-008 — default is No; only the affirmative value deletes.
          if (messageRef?.content?.value === 'Delete') {
            this.deleteRow(row);
          }
        });
      });
  }

  private deleteRow(row: FileRowState): void {
    this.beginBusy();
    this.fileService
      .fileDelete(row.oid, row.name)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (deleted) => {
          if (!deleted) {
            this.endBusy();
            this.toastService.ErrorToast(`Unable to delete ${row.name}`, 'The server refused the delete.');
            return;
          }
          this.toastService.genericToast('Deleted successfully', `${row.name} deleted.`, 'success');
          // `load()` re-masks in the same tick and owns the final drop — see `importFile`.
          this.load();
        },
        error: () => {
          this.endBusy();
          this.toastService.ErrorToast(`Unable to delete ${row.name}`, 'Please try again.');
        },
      });
  }

  onClose(): void {
    this.closed.emit();
  }

  // --- Kebab portal ------------------------------------------------------------------------------

  portalMenu(event: Event): void {
    const host = (event.target as HTMLElement)?.closest('sympl-quick-menu') as HTMLElement;
    const menu = host?.querySelector('sympl-contextual-menu') as HTMLElement;
    if (menu && host) {
      // Property, on the menu, before the re-parent — `sympl-quick-menu` neither exposes nor forwards
      // `directionalHint`, and Stencil reflects the attribute only at load.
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
    // Once on body the menu is no longer a descendant of its host, so `closest(...)` returns null and the
    // recorded host is the only way back.
    const host =
      ((event?.target as HTMLElement)?.closest('sympl-quick-menu') as HTMLElement) ?? this.activePortal.host;
    host.appendChild(this.activePortal.menu);
    this.activePortal = null;
  }

  private returnPortalledMenu(): void {
    if (this.activePortal) {
      this.activePortal.host.appendChild(this.activePortal.menu);
      this.activePortal = null;
    }
  }
}
