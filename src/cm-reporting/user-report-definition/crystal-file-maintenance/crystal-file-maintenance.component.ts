import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  inject,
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
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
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

/** A file row plus the drawer's own per-row UI state. */
interface FileRowState extends CrystalReportFileRow {
  selected: boolean;
  /** Non-empty while this row is being renamed in place. */
  renameTo: string | null;
}

/**
 * Crystal File Maintenance — the compressing right drawer (D-11, 3.12).
 *
 * Legacy source: `Utilities/FileManager.vb`, opened from `UserReportDefn` with
 * `SingleFolder = ServerClasses.FileFolders.Reports` — so the drawer is scoped to that one folder and
 * shows **no folder tree** (D-11). The parent owns the drawer's open/closed chrome
 * (`.maintenance-content-area [class.with-sidebar]` + `.edit-sidebar-area [class.visible]`), the same
 * shell as `scheduled-report-maintenance` and 17.15; this component is only its contents.
 *
 * **Rename is inline, not a modal prompt.** `MessageComponent` renders a message and response buttons —
 * it has no text input — so a modal rename would mean a second bespoke modal component for one field.
 * The row's name cell becomes an input instead, which is also what makes the referenced-file guard
 * visible before the user commits (it disables the row's actions).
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

  private readonly fileService = inject(CrystalReportFileService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly modalService = inject(BsModalService);
  private readonly destroyRef = inject(DestroyRef);

  readonly testIds = UserReportDefinitionTestIds;

  readonly rows = signal<FileRowState[]>([]);
  readonly searchTerm = signal('');
  readonly isBusy = signal(false);
  readonly loadFailed = signal(false);
  /** The server's own truncation flag — the drawer must say so rather than look complete. */
  readonly maxReached = signal(false);

  readonly selectedRows = computed(() => this.rows().filter((row) => row.selected));
  readonly hasSelection = computed(() => this.selectedRows().length > 0);
  readonly allSelected = computed(() => this.rows().length > 0 && this.selectedRows().length === this.rows().length);

  readonly rowMenuItems = signal([
    // `Open` is legacy's launch-in-Crystal action. On the web that is a download of the same file the
    // Export action fetches — there is no way to hand a file to a desktop Crystal install from a browser
    // — so it shares `exportOne` rather than pretending to launch anything.
    { text: 'Open', icon: 'si-external-link', key: 'open' },
    { text: 'Rename', icon: 'si-edit', key: 'rename' },
    { text: 'Delete', icon: 'si-trash', key: 'delete' },
  ]);

  private activePortal: { host: HTMLElement; menu: HTMLElement } | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.returnPortalledMenu());
  }

  ngOnInit(): void {
    this.load();
  }

  // --- Listing -----------------------------------------------------------------------------------

  load(): void {
    this.isBusy.set(true);
    this.fileService
      .folderGet(this.searchTerm())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (folder) => {
          this.isBusy.set(false);
          this.loadFailed.set(false);
          this.maxReached.set(folder.maxReached);
          this.rows.set(folder.rows.map((row) => ({ ...row, selected: false, renameTo: null })));
        },
        error: () => {
          this.isBusy.set(false);
          this.loadFailed.set(true);
          this.rows.set([]);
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
  }

  onSearch(): void {
    // Server-side filter: `folderGet` takes the name filter, so this is a re-fetch, not a local filter.
    this.load();
  }

  onSearchCleared(): void {
    this.searchTerm.set('');
    this.load();
  }

  readonly emptyMessage = computed(() =>
    this.loadFailed() ? 'Unable to load the report file list.' : 'No report files found.'
  );

  // --- Selection ---------------------------------------------------------------------------------

  toggleRow(row: FileRowState): void {
    this.rows.set(this.rows().map((item) => (item.oid === row.oid ? { ...item, selected: !item.selected } : item)));
  }

  toggleAll(): void {
    const select = !this.allSelected();
    this.rows.set(this.rows().map((item) => ({ ...item, selected: select })));
  }

  // --- Import ------------------------------------------------------------------------------------

  /**
   * Native picker → upload. Two-phase, mirroring legacy's `FileManagerReplace` confirm: call with
   * `replace = false`, and only on an `AlreadyExists` result confirm and call again with `true`.
   */
  onFileChosen(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0];
    if (!file) {
      return;
    }
    this.importFile(file, file.name, false);
    // Reset the input so re-choosing the same file fires `change` again.
    input.value = '';
  }

  private importFile(file: Blob, originalFileName: string, replace: boolean): void {
    this.isBusy.set(true);
    this.fileService
      .fileImport(file, originalFileName, replace)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.isBusy.set(false);
          if (result?.AlreadyExists && !replace) {
            // `ExistingFile` is a `FileFolderItem`, not a string — the confirm names the file the server
            // found, which can differ in case from what the user picked.
            this.confirmReplace(file, originalFileName, result.ExistingFile?.Name ?? originalFileName);
            return;
          }
          // `CrystalReportFileImportResult` carries no `Succeeded` flag: the new file's OID is the
          // success signal, and `Message` carries the refusal reason when there isn't one.
          if (!result?.OID) {
            // The server returns legacy's own wording (invalid Cache characters, over 25 MB).
            this.toastService.ErrorToast('Unable to import the file', result?.Message ?? 'Please try again.');
            return;
          }
          this.toastService.genericToast('Imported successfully', `${originalFileName} imported.`, 'success');
          this.load();
        },
        error: () => {
          this.isBusy.set(false);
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
    this.fileService
      .fileGet(row.name)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (item) => {
          const blob = CrystalFileMaintenanceComponent.toBlob(item?.FileStream ?? '');
          if (!blob) {
            this.toastService.ErrorToast(`Unable to export ${row.name}`, 'The server returned no file content.');
            return;
          }
          saveAs(blob, item?.Name || row.name);
        },
        error: () => this.toastService.ErrorToast(`Unable to export ${row.name}`, 'Please try again.'),
      });
  }

  /**
   * `FileItem.FileStream` is base64 (the endpoint returns the bytes inline, not a binary response), so
   * it is decoded here. There is no shared helper for this in the repo — `document-viewer` gets a real
   * `Blob` back from its own endpoint and does not need one.
   */
  private static toBlob(base64: string): Blob | null {
    if (!base64) {
      return null;
    }
    try {
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new Blob([bytes], { type: 'application/octet-stream' });
    } catch {
      return null;
    }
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
        this.rows.set(
          this.rows().map((item) => (item.oid === row.oid ? { ...item, renameTo: item.name } : { ...item, renameTo: null }))
        );
      });
  }

  onRenameInput(row: FileRowState, value: string): void {
    this.rows.set(this.rows().map((item) => (item.oid === row.oid ? { ...item, renameTo: value } : item)));
  }

  cancelRename(row: FileRowState): void {
    this.rows.set(this.rows().map((item) => (item.oid === row.oid ? { ...item, renameTo: null } : item)));
  }

  commitRename(row: FileRowState): void {
    const newName = (row.renameTo ?? '').trim();
    if (!newName || newName === row.name) {
      this.cancelRename(row);
      return;
    }
    this.isBusy.set(true);
    // `filename` is the CURRENT name and is required: it is what the server's referenced-file guard
    // tests, so omitting it would skip the guard.
    this.fileService
      .fileRename(row.oid, row.name, newName)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.isBusy.set(false);
          if (!result?.Succeeded) {
            // A `false` result is a normal outcome (name taken, or referenced) with the reason in Message.
            this.toastService.ErrorToast(`Unable to rename ${row.name}`, result?.Message ?? 'Please try again.');
            return;
          }
          this.toastService.genericToast('Renamed successfully', `${row.name} renamed to ${newName}.`, 'success');
          this.load();
        },
        error: () => {
          this.isBusy.set(false);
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
    this.isBusy.set(true);
    this.fileService
      .fileDelete(row.oid, row.name)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (deleted) => {
          this.isBusy.set(false);
          if (!deleted) {
            this.toastService.ErrorToast(`Unable to delete ${row.name}`, 'The server refused the delete.');
            return;
          }
          this.toastService.genericToast('Deleted successfully', `${row.name} deleted.`, 'success');
          this.load();
        },
        error: () => {
          this.isBusy.set(false);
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
