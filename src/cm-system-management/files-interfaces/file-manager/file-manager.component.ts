import { CommonModule } from '@angular/common';
import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  OnInit,
  signal,
  ViewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import type { AbstractControl } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { saveAs } from 'file-saver';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { MenuItem } from 'primeng/api';
import { ContextMenu, ContextMenuModule } from 'primeng/contextmenu';
import { TableModule } from 'primeng/table';
import { MidasFunctions } from 'projects/cm-midas-api';
import { Observable } from 'rxjs';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FileViewerComponent } from 'src/cm-core/modal/fileviewer/fileviewer.component';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { AuthenticationService } from 'src/cm-services/public-api';
import {
  FileManagerFile,
  FileManagerFolder,
  SystemManagerService,
} from 'src/cm-services/system-manager/system-manager.service';

/**
 * One row of the folder panel. The server sends a flat `FileManagerFolder[]` with a `ParentName`; this
 * is the flattened depth-first projection the template renders, so the tree needs no recursive
 * template and no arbitrary depth limit.
 */
interface FolderNode {
  name: string;
  parentName: string;
  depth: number;
  hasChildren: boolean;
  expanded: boolean;
}

/** The display name legacy puts at position 0 of its folder combo (FileManager.vb:846). */
const NO_FOLDER_PLACEHOLDER = '-- Select a folder --';

/**
 * `FileFolders.None` — legacy replaces it with {@link NO_FOLDER_PLACEHOLDER} and skips it in the loop
 * (:846, :852), so it is never a selectable folder. Excluded from the tree for the same reason.
 */
const NONE_FOLDER_NAME = 'None';

/**
 * The one working folder legacy shows only to the `"Staff MIDAS+"` (SMIDS) support account
 * (`GetFileFolders`, FileManager.vb:966-980). The server sends a flat name array with no SMIDS flag,
 * so the visibility rule is keyed off this name client-side; every other SMIDS-only folder in legacy's
 * list is a `Seeker*` folder already removed server-side for Care Management.
 */
const SMIDS_ONLY_FOLDER_NAME = 'Temp';

/**
 * The support account's user code. Legacy shows the SMIDS-only working folders only to this account
 * (FileManager.vb:967, `MidasObj.CurrentUser` — display name `"Staff MIDAS+"`). Matched on the user's
 * `Code` here, which is the stable identifier; it is a visibility rule, never the authorisation
 * boundary (FM/FMI/FMD still gate every call server-side).
 */
const SMIDS_USER_CODE = 'SMIDS';

/**
 * Extensions the inline preview can render itself. Legacy's `DocViewer.LoadImage` tests exactly
 * `.BMP`, `.GIF`, `.JPG`, `.PNG` and shows the literal "No preview available" for anything else
 * (Controls/DocViewer.vb:192-217).
 *
 * `jpeg` is added — a `Codebase standard` divergence, recorded in the task file. Legacy's list misses
 * it, so a `.jpeg` gets "No preview available" there; the map is by content type and a `.jpeg` is the
 * same image as a `.jpg`. Everything wider than this (PDF, Office, text, audio, video) is reachable
 * through the Open action, which is a superset of legacy's preview rather than a replacement for it.
 *
 * ## Where the bytes travel, and why
 *
 * Every file this tab touches lives on the **user's own machine** or in **Cache** — never on a
 * server-visible share. So, unlike the FileLoad and Patient Data Load tabs (whose server method
 * parameter is literally named `ServerFilename` and which therefore pass a path string), File Manager
 * transfers bytes in both directions, and that is what legacy does too:
 *
 * - **Import** reads a local file into a `FileItem` client-side (`FileSet` -> `FileItemCreate`,
 *   Globals/ServerFactory.vb:4212-4219) and ships the bytes to Cache. A native file picker plus
 *   `IFormFile` is the faithful port; `CoreController.UploadFile` is the in-repo precedent.
 * - **Export/Open/preview** read bytes back out with `FileGetByOID` (:1246) for the client to render
 *   or save.
 *
 * There is no path-string leg on this form in either direction.
 */
const PREVIEWABLE_IMAGE_TYPES: Record<string, string> = {
  bmp: 'image/bmp',
  gif: 'image/gif',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
};

/**
 * Extensions the Open action's viewer, `FileViewerComponent`, can actually render something for —
 * every case its own `extnType()` switch recognises (fileviewer.component.ts:73-108: image, audio,
 * video, and the office/text/PDF types the WebAPI's `CoreController.PreviewFile` either serves
 * directly or converts via LibreOffice). Anything outside this set falls through that switch's
 * `default:` to `miscExtnType`, which `fileviewer.component.html` has no rendering branch for at
 * all — the modal opens with nothing in it and no error, rather than failing visibly. Kept as its
 * own local copy rather than importing `FileViewerComponent`'s internals, the same call this file
 * already made for `PREVIEWABLE_IMAGE_TYPES` above; keep the two lists in sync if either changes.
 */
const OPENABLE_EXTENSIONS = new Set([
  'png',
  'bmp',
  'jpg',
  'jpeg',
  'gif',
  'svg',
  'mp3',
  'wav',
  'ogg',
  'mp4',
  'webm',
  'docx',
  'doc',
  'xlsx',
  'xls',
  'pptx',
  'ppt',
  'pdf',
  'tiff',
  'txt',
  'rtf',
  'csv',
]);

/**
 * Legacy message strings, verbatim so a user moving between the two clients reads the same words.
 * Sources are `Utilities/FileManager.vb` unless noted. Note the doubled spaces after the full stops in
 * the two reference-guard strings — legacy's, kept.
 */
const FILE_MANAGER_MESSAGES = {
  /** :1478 — the delete confirmation. `{name}` is substituted. */
  confirmDelete: 'Are you sure you want to delete {name}?',
  /** :1478 — MessageBox caption. */
  confirmDeleteTitle: 'Confirm Deletion',
  /** FileManagerReplace.vb — window caption. */
  confirmReplaceTitle: 'Confirm File Replace',
  /** DocViewer.vb:216 — the preview pane's own empty state for a non-image file. */
  noPreview: 'No preview available',
  /** DocViewer.vb:198 — image type, but the file has gone. */
  noImage: 'No Image Available',
  /** Nothing selected yet. Legacy's folder combo placeholder (:846). */
  selectFolder: NO_FOLDER_PLACEHOLDER,
  /** :1818 — MessageBox caption for the rename collision. */
  fileExistsTitle: 'File Exists',
  /** Generic fallbacks. The WebAPI serialises with `NullValueHandling.Ignore` (Startup.cs:109), so a
   * null error string is ABSENT from the JSON and arrives as `undefined` — never `''`. Every server
   * failure path does set a message today, but an empty dialog is a worse failure than a generic one. */
  importFailed: 'The file could not be imported.',
  deleteFailed: 'The file could not be deleted.',
  renameFailed: 'The file could not be renamed.',
  downloadFailed: 'The file could not be downloaded.',
  foldersLoadFailed: 'The folders could not be loaded.',
  /**
   * No legacy equivalent — Open is a superset of legacy's own preview (see the class remarks), so
   * there is no source-verified wording to carry over. Modelled verbatim on
   * `attachfile.component.ts`'s own upload-time "Invalid File Format" dialog (the closest existing
   * precedent in this codebase for exactly this situation — an extension the rest of the pipeline
   * can't do anything useful with): same title, same "Sorry, ... are not supported." body shape,
   * adapted from "select a file to upload" to "open an existing one". `{ext}` is substituted.
   */
  invalidFileFormatTitle: 'Invalid File Format',
  invalidFileFormat: 'Sorry, .{ext} files are not supported.',
  /** AB#1770867 Issue 2 — a file with no extension has nothing to substitute for `{ext}`; a
   * dedicated message avoids falling back to a literal '?' in the dialog. */
  invalidFileFormatNoExtension: 'Files with no extension are not supported.',
} as const;

/**
 * Tab 3 — File Manager (legacy `Utilities/FileManager.vb`, function code `FM`).
 *
 * Browses the Cache document folders: list, preview, open, download, import, rename, delete.
 *
 * ## Shape of the screen (signed-off divergences)
 *
 * - **D-1 preview pane RETAINED.** Legacy previews the selected file in a `DocViewer`; the prototype
 *   dropped it. It is rebuilt here, image-only exactly as legacy is, following the FIRST selected row
 *   (:1700-1713).
 * - **D-2 hierarchical folder tree** replaces legacy's flat `cboFolder` ComboBox. The parentage is the
 *   `FileFolders` enum's own naming convention, resolved server-side; for Care Management no visible
 *   folder name is a prefix of another, so the tree renders flat — the nesting exists for Seeker.
 * - **D-3 file-list Lookup RETAINED.** The Lookup is legacy's SERVER-side
 *   `FolderGet(Folder, txtLookup.Text)` argument (:1011); filtering the file list in the browser
 *   instead would search only the capped page and silently miss matches beyond it. The prototype's
 *   folder-tree search box is dropped (D-8): Care Management surfaces at most three folders, so a
 *   name filter over the tree is pointless.
 * - **D-4 per-row "..." actions menu; legacy's multi-select DROPPED.** Legacy's Open, Export and Delete
 *   are all bulk over the selection (`OpenAllListViewFileItems` :1112-1120, `ExportListViewFileItem`
 *   :1225-1233, `btnDelete_Click` :1689-1698); Rename is single-row by contract (:1766). The grid is
 *   single-select here — one row's Name click (`selectOnly`) moves the preview and highlights the row
 *   (`selectedOID`, a single nullable OID rather than a `Set`) — no row checkboxes, no bulk action bar.
 *   Row actions (Open/Export/Rename/Delete) are independent of that selection: each row carries its own
 *   kebab-icon dropdown (the same `sympl-icon name="si-more-horizontal"` + Bootstrap `dropdown-menu`
 *   pattern used for row actions elsewhere in this codebase, e.g. `referrals.component.html`), invoking
 *   the handler directly on that row without requiring it to be selected first. A folder can hold
 *   2,000-5,000 files, and per-row bulk bookkeeping over that many rows buys nothing a direct per-row
 *   menu doesn't already cover.
 * - **D-5 Rename as click-to-edit** on the Name cell, gated on `FMD`, rather than legacy's separate
 *   Rename button plus ListView label edit. Same server call, same guard, same messages.
 *
 * ## Open vs Download
 *
 * Legacy has two actions that both end in "the file leaves the database": Open writes a temp file and
 * `Process.Start`s it (:1122-1173), Export writes it to a path the user picks (:1235-1277). On the web
 * the second is a browser download; the first has no equivalent, because a page cannot launch a local
 * program. Open therefore means *view in the app* — `FileViewerComponent`, which renders images,
 * audio, video, PDF, Office and text — and Download is the faithful Export. Both are offered, so
 * neither legacy action is lost.
 *
 * ## Security
 *
 * `FM` gates the tab (the parent's `setTabAccess` already did that), `FMI` the Import button and
 * `FMD` Rename + Delete — exactly the three tests legacy makes at :893-897. Server-side each endpoint
 * carries the same code, so hiding a button here is convenience, never the boundary.
 *
 * ## Not a `MidasTabComponent`
 *
 * Same reason as the sibling tabs: that base class is `standalone: false` and built for the patient
 * worksheets. The parent shell owns the pill, session storage and navigation; this component owns
 * only its own panel. `CleanUpComponent` supplies `subSink`.
 *
 * No record lock: legacy takes none on this form, so there is no `lockRequest`/`cleanupPage` pair to
 * mirror. Concurrency is announced instead of assumed — the reference guard, the replace prompt and
 * the delete/rename failure messages all re-check server-side, so a file another session (or the
 * legacy WinForms client) has already changed is reported rather than silently overwritten.
 */
@Component({
  selector: 'cm-file-manager',
  templateUrl: './file-manager.component.html',
  styleUrls: ['./file-manager.component.scss'],
  standalone: true,
  imports: [CommonModule, TableModule, ContextMenuModule, TooltipModule, AlloyFormsModule, NgxSpinnerModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class FileManagerComponent extends CleanUpComponent implements OnInit {
  /** Hidden native input. Legacy's `OpenFileDialog1.Multiselect = True` (:1285) is `multiple` here. */
  @ViewChild('fileSelector') private fileSelector: ElementRef<HTMLInputElement>;

  /** Context menu for row actions. */
  @ViewChild('rowActionsMenu') private rowActionsMenu: ContextMenu;

  /**
   * Tracks the grid's current sort so the header icons (`si-arrow-up`/`-down`/`-up-down`) can be driven
   * from `[ngClass]` — mirrors `ProcessorsTabComponent.sortField`/`sortOrder` (processor-status-monitor/
   * processors-tab). No initial sort field (starts `''`), so every header renders the neutral
   * `si-arrow-up-down` until clicked.
   */
  protected readonly sortField = signal('');
  protected readonly sortOrder = signal(1);

  /** Every folder this product may see, `None` already removed. */
  private allNodes: FolderNode[] = [];

  /** The depth-first, collapse-aware rows the template renders. */
  public visibleNodes: FolderNode[] = [];

  /** Selected `FileFolders` member name, `''` for none. Every server call keys off this. */
  public selectedFolder: string = '';

  /** The Lookup box's text. Legacy does NOT clear it when the folder changes (:1065-1092), so it is
   * carried across folder switches and applied to the newly selected folder. */
  public lookup: string = '';


  public files: FileManagerFile[] = [];

  /** The row for which the context menu is currently open (for command callbacks). */
  private currentMenuRow: FileManagerFile | null = null;

  /** Menu items for the current row - built when menu is shown. */
  public rowMenuItems: MenuItem[] = [];

  /** Status strip item 0 — the file count, `"N files"` / `"1 file"` (:1053-1057). */
  public countMessage: string = '0 files';

  /** Status strip item 1 — the truncation warning (:1046) or the last action's outcome (:1369,
   * :1481). Legacy clears it at the top of every `LoadFiles` (:1005), and so does this. */
  public noticeMessage: string = '';

  /** True while an import/delete/rename batch is running, so the actions cannot be re-entered. */
  public isBusy: boolean = false;

  /**
   * The one selected row's OID, or `null`. Single-select (divergence D-4): a folder can hold
   * 2,000-5,000 files, and a `Set`/array of selected rows would mean O(n) bookkeeping (pruning stale
   * OIDs, rebuilding a filtered "selected" list) on every reload for a selection that's never more than
   * one row. A scalar needs none of that — {@link selectedFile} just looks this one OID up in `files`.
   */
  private selectedOID: number | null = null;

  /** OID whose Name cell is currently in edit mode (D-5), or 0. */
  public editingOID: number = 0;

  /** Draft text of the in-progress rename. */
  public editingName: string = '';

  /**
   * AB#1807573 — legacy parity: legacy renames via the Windows ListView label edit, capped at 259 characters.
   * Bound to the rename field's `maxchar` so typing hard-stops.
   */
  public readonly fileNameMaxLength = 259;

  /** AB#1807573 — the file-name character rule (`^ ~ \` plus the Windows-reserved set), as Crystal Rename. */
  private readonly fileNameValidator = new CMValidators().noInvalidFormNameCharacters();

  /** AB#1807573 — inline error under the rename field, or `''`; {@link commitRename} refuses while set. */
  public get renameError(): string {
    const invalid = this.fileNameValidator({ value: this.editingName } as AbstractControl)?.invalidCacheCharacters;
    return invalid ? CMValidators.noInvalidCacheCharactersErrMsg(invalid) : '';
  }

  /**
   * CF-021 containment. The rename editor is this grid's click-to-select master/detail edit, so the
   * "selection swap" guard applies: while a name is being edited, nothing that would silently discard
   * the draft — switching folder, re-running Lookup, importing, deleting, or opening a *second*
   * rename — is allowed. The editor's own Save/Cancel stay live (they are the way out), and the read
   * affordances (Open, Download, preview) stay live because they cannot lose the draft.
   */
  public get isLocked(): boolean {
    return this.isBusy || this.editingOID !== 0;
  }

  /**
   * The TS half of that guard. CF-021's point is that a *silent* block is its own defect, so this
   * explains the refusal in the status strip rather than letting the click do nothing. Returns true
   * when the caller must stop.
   */
  private blockedByRename(): boolean {
    if (this.editingOID === 0) {
      return false;
    }

    this.noticeMessage = 'Finish or cancel the file name you are editing first.';
    return true;
  }

  /** The row the preview pane is showing, or null. */
  public previewRow: FileManagerFile = null;

  /** Object URL for the preview image. Revoked before it is replaced and on destroy. */
  public previewUrl: string = null;

  /** Preview pane's text when there is no image to show. */
  public previewMessage: string = NO_FOLDER_PLACEHOLDER;

  public canImport: boolean = false;

  /** `FMD` — Rename and Delete together, as legacy gates them with one test (:896-897). */
  public canModify: boolean = false;

  /** True for the `SMIDS` support account (user code), which alone sees the SMIDS-only working folders. */
  private isSmidsUser: boolean = false;

  /**
   * Builds the menu items for a specific row. Called when showing the menu.
   * AB#1763404: Menu items filtered by FMD permission. Rename/Delete disabled when isLocked.
   */
  private buildRowMenuItems(row: FileManagerFile): MenuItem[] {
    const baseItems: MenuItem[] = [
      {
        label: 'Open',
        icon: 'pi si-eye',
        command: () => this.openRow(row),
      },
      {
        label: 'Export',
        icon: 'pi si-download',
        command: () => this.downloadRow(row),
      },
    ];

    if (this.canModify) {
      baseItems.push(
        {
          label: 'Rename',
          icon: 'pi si-pencil',
          disabled: this.isLocked,
          command: () => this.startRename(row),
        },
        {
          label: 'Delete',
          icon: 'pi si-trash-2',
          disabled: this.isLocked,
          command: () => this.deleteRow(row),
        }
      );
    }

    return baseItems;
  }

  /** Files still to process in the current import batch. */
  private importQueue: File[] = [];

  /** Legacy's `bYesToAll` (:1289): once set, later collisions in the batch replace without asking. */
  private replaceAll: boolean = false;

  /** Count of successfully imported files in the current batch. */
  private importedCount: number = 0;

  /** Count of successfully deleted files in the current batch. */
  private deletedCount: number = 0;

  constructor(
    private systemManagerService: SystemManagerService,
    private authenticationService: AuthenticationService,
    private modalService: BsModalService,
    private toastService: ToastNotificationService,
    private spinnerService: NgxSpinnerService
  ) {
    super();
  }

  ngOnInit(): void {
    // Five-argument shape as the parent uses: (code, entry, worklist, delete, menu).
    this.canImport = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      'FMI' as MidasFunctions,
      true,
      false,
      false,
      false
    );
    this.canModify = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      'FMD' as MidasFunctions,
      true,
      false,
      false,
      false
    );

    this.isSmidsUser = this.authenticationService.getUser()?.Code === SMIDS_USER_CODE;

    this.loadFolders();
  }

  // ---------------------------------------------------------------------------------------------
  // Folder panel
  // ---------------------------------------------------------------------------------------------

  private loadFolders(): void {
    // AB#1770867 (Issue 3): the app-wide loading indicator (ngx-spinner / NgxSpinnerService).
    this.spinnerService?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.subSink.sink = this.systemManagerService.getFileManagerFolders().subscribe({
      next: (folders) => {
        this.allNodes = this.buildNodes(folders ?? []);
        this.rebuildVisibleNodes();
        this.spinnerService?.hide();
      },
      error: () => {
        this.showMessage(FILE_MANAGER_MESSAGES.foldersLoadFailed, MessageIcon.error);
        this.spinnerService?.hide();
      },
    });
  }

  /**
   * Flattens the server's parent-linked list into depth-first order.
   *
   * `None` is dropped outright — legacy renders it as the "-- Select a folder --" placeholder and
   * skips it in the loop (:846, :852), so showing it as a node would expose a folder legacy hides.
   * The SMIDS-only working folder (`Temp`) is dropped unless the current user is the support account
   * (:966-980) — requires the server to still return it (see divergence D-7).
   */
  private buildNodes(folders: FileManagerFolder[]): FolderNode[] {
    const visible = folders.filter(
      (folder) =>
        !!folder?.Name &&
        folder.Name !== NONE_FOLDER_NAME &&
        (folder.Name !== SMIDS_ONLY_FOLDER_NAME || this.isSmidsUser)
    );

    const names = new Set(visible.map((folder) => folder.Name));
    const nodes: FolderNode[] = [];

    /** A parent that was itself filtered out must not orphan its children. */
    const parentOf = (folder: FileManagerFolder): string =>
      folder.ParentName && names.has(folder.ParentName) ? folder.ParentName : '';

    const append = (parentName: string, depth: number): void => {
      visible
        .filter((folder) => parentOf(folder) === parentName)
        .forEach((folder) => {
          const hasChildren = visible.some((candidate) => parentOf(candidate) === folder.Name);

          nodes.push({
            name: folder.Name,
            parentName,
            depth,
            hasChildren,
            // Expanded by default: the tree is flat for Care Management, and a collapsed root would
            // hide every folder the user came here to browse.
            expanded: true,
          });

          if (hasChildren) {
            append(folder.Name, depth + 1);
          }
        });
    };

    append('', 0);

    return nodes;
  }

  /**
   * Applies the collapse state: a node shows when every ancestor is expanded.
   */
  private rebuildVisibleNodes(): void {
    const collapsed = new Set<string>();

    this.visibleNodes = this.allNodes.filter((node) => {
      const hiddenByParent = node.parentName !== '' && collapsed.has(node.parentName);

      if (hiddenByParent || !node.expanded) {
        collapsed.add(node.name);
      }

      return !hiddenByParent;
    });
  }

  public toggleNode(node: FolderNode, event?: Event): void {
    // The chevron sits inside the row; without this the row's own click would also select the folder.
    event?.stopPropagation();

    if (!node?.hasChildren) {
      return;
    }

    node.expanded = !node.expanded;
    this.rebuildVisibleNodes();
  }

  /**
   * Legacy's `FolderChanged` (:1065-1092): remember the folder, reload the list, enable the actions.
   * The Lookup text is deliberately NOT cleared — legacy carries it to the new folder.
   */
  public selectFolder(node: FolderNode): void {
    // CF-021: an open rename editor blocks the switch rather than losing the draft silently.
    if (!node?.name || this.isBusy || this.blockedByRename()) {
      return;
    }

    this.selectedFolder = node.name;
    this.cancelRename();
    this.selectedOID = null;
    this.clearPreview(NO_FOLDER_PLACEHOLDER);
    this.loadFiles();
  }

  // ---------------------------------------------------------------------------------------------
  // File list
  // ---------------------------------------------------------------------------------------------

  /**
   * Legacy's `LoadFiles` (:1001-1063).
   *
   * @param notice Outcome line to leave in the status strip once the reload lands (an "Imported ..." /
   * "Deleted ..." message). **This argument is a deliberate divergence from legacy, and a bug fix.**
   * Legacy blanks the strip at the top of `LoadFiles` (:1005) and then reloads at the END of both the
   * import loop (:1379) and the delete loop (:1698) — so the "Imported x, n bytes" line it took care
   * to compose at :1369 is wiped before the user can read it. The message is preserved here instead of
   * reproducing a status line that is invisible by accident.
   *
   * The strip has one notice slot, as legacy's does, so an action outcome takes precedence over the
   * truncation warning when a folder is both capped and just written to.
   */
  private loadFiles(notice: string = ''): void {
    if (!this.selectedFolder) {
      this.files = [];
      this.countMessage = this.formatFileCount(0);
      this.noticeMessage = '';
      return;
    }

    // AB#1770867 (Issue 3): the app-wide loading indicator (ngx-spinner / NgxSpinnerService) —
    // replaces the bare PrimeNG `[loading]` overlay this grid used to render.
    this.spinnerService?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    // Legacy blanks the strip at the top of LoadFiles (:1005), so a stale line does not linger over a
    // list it no longer describes.
    this.noticeMessage = '';

    // Prepend "[" to enable contains search in IRIS FolderGet (mmFile.MAC:796-799).
    // Without "[", IRIS defaults to starts-with search. An empty lookup gets no prefix.
    const lookupParam = this.lookup ? `[${this.lookup}` : '';
    this.subSink.sink = this.systemManagerService
      .getFileManagerFiles(this.selectedFolder, lookupParam)
      .subscribe((list) => {
        this.files = list?.Files ?? [];
        // Legacy composes the count itself from the server's file array (`obj.Files.Length`,
        // FileManager.vb:1053-1057) — the server sends the list, not a pre-formatted "N files" string
        // (our WebAPI returns a bare `FolderGet` with no `StatusMessage`). `obj.Files.Length` excludes
        // the synthetic max-reached row, so drop that placeholder here too.
        const fileCount = this.files.filter((file) => !file.IsMaxReachedPlaceholder).length;
        this.countMessage = this.formatFileCount(fileCount);
        this.noticeMessage = notice || (list?.MaxReachedMessage ?? '');
        this.spinnerService?.hide();

        // No explicit pruning needed: `selectedFile` is derived by looking `selectedOID` up in the
        // fresh `files` array on every access, so a row the reload dropped simply stops matching —
        // the single scalar needs no O(n) reconciliation pass the way a `Set` of selected rows would.
        this.refreshPreviewAfterReload();
      });
  }

  /**
   * Legacy's `btnLookup_Click` (:1848-1853). Enter also fires it — `AcceptButton` at :568.
   *
   * Divergence from legacy: no `btnLookup` button here — this is wired to `sympl-search-box`'s own
   * `(searchMethod)` output, which the component already debounces internally
   * (`DATA_DEBOUNCE_TIME` = 300ms in `@symplr-ux/alloy-components`) and fires immediately on a clear/
   * backspace-to-empty. AB#1770867 follow-up: this used to ALSO be driven by a second, redundant
   * 300ms RxJS `debounceTime` wired to the component's `(symplvalue)` output (fired on every
   * keystroke) — two independent timers racing to call this method meant typing a search term fired
   * the API twice. Removed; `(searchMethod)` alone is now the only trigger.
   */
  public runLookup(): void {
    // CF-021: a reload would replace the row being renamed, so the open editor blocks it.
    if (!this.selectedFolder || this.isBusy || this.blockedByRename()) {
      return;
    }

    this.selectedOID = null;
    this.cancelRename();
    this.loadFiles();
  }

  /** Keeps `lookup` (the `[value]` binding) in sync on every keystroke; `runLookup()` is what
   * actually re-fetches, debounced by `sympl-search-box` itself — see {@link runLookup}. */
  public onLookupChange(value: string): void {
    this.lookup = value ?? '';
  }

  /** True for a real file. The `MaxReached` placeholder has no OID and supports no action (:751). */
  public isActionable(row: FileManagerFile): boolean {
    return !!row && !row.IsMaxReachedPlaceholder && row.OID > 0;
  }

  public trackByOID(_index: number, row: FileManagerFile): number {
    return row?.OID ?? -1;
  }

  /** `pSortableColumn`'s own emit on header click — mirrors `ProcessorsTabComponent.onSort` verbatim. */
  protected onSort(event: { field: string; order: number }): void {
    this.sortField.set(event.field);
    this.sortOrder.set(event.order);
  }

  /**
   * Defensive fallback for Escape-to-close on the per-row "..." actions menu — see the template
   * comment above the menu for why Bootstrap's own dropdown JS needs `tabindex` on the toggle to
   * catch Escape unassisted. State-checked (`.dropdown-menu.show`) before acting, so this can only
   * ever CLOSE an open menu, never re-open a closed one even if it fires alongside a native close.
   * AB#1763404: No longer used after switching to sympl-quick-menu, but kept for reference.
   */
  public closeRowActionsMenu(event: Event): void {
    const container = (event.target as HTMLElement)?.closest('.dropdown');
    const openMenu = container?.querySelector('.dropdown-menu.show');

    if (openMenu) {
      (container.querySelector('[data-bs-toggle="dropdown"]') as HTMLElement)?.click();
    }
  }

  /**
   * Shows the row actions context menu.
   * AB#1763404: Uses PrimeNG p-contextMenu with appendTo="body" to escape overflow containers.
   */
  public showRowActionsMenu(event: MouseEvent, row: FileManagerFile): void {
    if (!this.isActionable(row)) {
      return;
    }

    this.currentMenuRow = row;
    // Build menu items fresh with current row in closure
    this.rowMenuItems = this.buildRowMenuItems(row);
    this.rowActionsMenu.show(event);
  }

  /** Legacy's status-strip file count, singular at exactly one (FileManager.vb:1053-1057). */
  private formatFileCount(count: number): string {
    return `${count} ${count === 1 ? 'file' : 'files'}`;
  }

  // ---------------------------------------------------------------------------------------------
  // Selection (single-select — divergence D-4)
  // ---------------------------------------------------------------------------------------------

  /**
   * Legacy's plain ListView click: selects exactly this row, which is what moves the preview
   * (`lvwFiles_SelectedIndexChanged` :1700-1713). Bound to the file name.
   */
  public selectOnly(row: FileManagerFile): void {
    if (!this.isActionable(row) || this.isBusy || this.editingOID === row.OID) {
      return;
    }

    this.selectedOID = row.OID;
    this.syncPreviewToSelection();
  }

  /**
   * The row the click-selected preview follows and the grid highlights (`p-highlight`), or `null`.
   * Row actions (Open/Export/Rename/Delete) are invoked directly per-row from the grid's own "..."
   * menu now, independent of this — a row does not need to be selected first to act on it.
   */
  public get selectedFile(): FileManagerFile | null {
    if (this.selectedOID === null) {
      return null;
    }

    return this.files.find((row) => row.OID === this.selectedOID) ?? null;
  }

  // ---------------------------------------------------------------------------------------------
  // Preview pane (D-1)
  // ---------------------------------------------------------------------------------------------

  /**
   * Legacy's `lvwFiles_SelectedIndexChanged` (:1700-1713): nothing selected resets the pane,
   * otherwise the preview follows the selected row.
   */
  private syncPreviewToSelection(): void {
    const selected = this.selectedFile;

    if (!selected) {
      this.clearPreview(this.selectedFolder ? '' : NO_FOLDER_PLACEHOLDER);
      return;
    }

    if (this.previewRow?.OID === selected.OID) {
      return;
    }

    this.loadPreview(selected);
  }

  /** After a reload the previewed row may be gone, renamed or replaced — re-derive from the list. */
  private refreshPreviewAfterReload(): void {
    if (!this.previewRow) {
      this.syncPreviewToSelection();
      return;
    }

    const stillListed = this.files.find((row) => row.OID === this.previewRow.OID);

    if (!stillListed) {
      this.clearPreview('');
    }

    this.syncPreviewToSelection();
  }

  /**
   * Legacy's `LoadPreview` -> `DocViewer.LoadImage` (:866-875, DocViewer.vb:182-221): images render,
   * everything else gets the literal "No preview available".
   *
   * The bytes come from this tab's own FM-gated download endpoint rather than `FileService.openFile`.
   * `CoreController.PreviewFile` derives its content type from `OriginalFilename`, which legacy's
   * `FileItemCreate` never sets (Globals/ServerFactory.vb:4404-4424) — so for a legacy-imported file
   * that route mis-types the response. Re-typing the blob here from the row's own extension is
   * immune to that.
   */
  private loadPreview(row: FileManagerFile): void {
    const extension = (row?.Extension ?? '').toLowerCase();
    const mimeType = PREVIEWABLE_IMAGE_TYPES[extension];

    this.previewRow = row;

    if (!mimeType) {
      this.setPreviewUrl(null);
      this.previewMessage = FILE_MANAGER_MESSAGES.noPreview;
      return;
    }

    this.setPreviewUrl(null);
    this.previewMessage = '';

    this.subSink.sink = this.systemManagerService.downloadFileManagerFile(row.OID).subscribe({
      next: (blob) => {
        // The row the response belongs to may no longer be the previewed row if the user clicked on.
        if (this.previewRow?.OID !== row.OID) {
          return;
        }

        if (!blob || blob.size === 0) {
          this.previewMessage = FILE_MANAGER_MESSAGES.noImage;
          return;
        }

        this.setPreviewUrl(window.URL.createObjectURL(new Blob([blob], { type: mimeType })));
      },
      error: () => {
        if (this.previewRow?.OID !== row.OID) {
          return;
        }

        // Legacy's wording for "the type was right but the file was not there" (DocViewer.vb:198) —
        // which on the web is also what a failed fetch looks like.
        this.previewMessage = FILE_MANAGER_MESSAGES.noImage;
      },
    });
  }

  /** Legacy's `DocViewer.Reset()` (:1537, :1706). */
  private clearPreview(message: string): void {
    this.previewRow = null;
    this.setPreviewUrl(null);
    this.previewMessage = message;
  }

  /** Single place that owns the object URL's lifetime, so no revoke is ever missed. */
  private setPreviewUrl(url: string): void {
    if (this.previewUrl) {
      window.URL.revokeObjectURL(this.previewUrl);
    }

    this.previewUrl = url;
  }

  /**
   * `dot > 0` (not just `>= 0`) so a dotfile like `.gitignore` — nothing before the dot — also counts
   * as having no extension, matching the everyday meaning of "extension" rather than a literal
   * `lastIndexOf` check. `dot < name.length - 1` excludes a trailing-dot name ("notes.") too.
   */
  private hasExtension(fileName: string): boolean {
    const dot = fileName.lastIndexOf('.');
    return dot > 0 && dot < fileName.length - 1;
  }

  // ---------------------------------------------------------------------------------------------
  // Open / Download
  // ---------------------------------------------------------------------------------------------

  /** Legacy's Open (`OpenListViewFileItem` :1122-1173) — in-app view, see the class remarks. */
  public openRow(row: FileManagerFile): void {
    if (!this.isActionable(row)) {
      return;
    }

    // FileViewerComponent switches on a lower-case, dot-less extension (fileviewer.component.ts
    // :72-107). `FolderGet` never populates `row.Extension` server-side, so `getFileManagerFiles`
    // (system-manager.service.ts) already derives it from `row.Name` in that same shape — the
    // `.toLowerCase()` here is just a defensive no-op in case a server value is ever sent as-is.
    const extension = (row.Extension ?? '').toLowerCase();

    // Mirrors attachfile.component.ts's own upload-time extension check (see FILE_MANAGER_MESSAGES
    // .invalidFileFormat): without this, an extension outside FileViewerComponent's recognised set
    // still opens the modal — it just renders nothing, since fileviewer.component.html has no branch
    // for its `miscExtnType` fallback. Caught here instead, before that blank modal ever opens.
    //
    // No `<br/>` line break between the two sentences the way attachfile's own message uses one:
    // `showMessage` deliberately escapes every message it shows (`escapeHtml`, below) because this
    // form's other messages embed a filename the user chose, so a literal `<br/>` here would render
    // as the four escaped characters, not a line break.
    if (!OPENABLE_EXTENSIONS.has(extension)) {
      const supportedTypes = Array.from(OPENABLE_EXTENSIONS)
        .sort()
        .map((ext) => `.${ext}`)
        .join(', ');
      const formatMessage = extension
        ? FILE_MANAGER_MESSAGES.invalidFileFormat.replace('{ext}', extension)
        : FILE_MANAGER_MESSAGES.invalidFileFormatNoExtension;
      this.showMessage(
        `${formatMessage} Supported types: ${supportedTypes}.`,
        MessageIcon.warning,
        FILE_MANAGER_MESSAGES.invalidFileFormatTitle
      );
      return;
    }

    this.modalService.show(
      FileViewerComponent,
      Utilities.getModalOptions<FileViewerComponent>(
        {
          fileOID: row.OID,
          fileExtension: extension,
        },
        // An existing modal class, deliberately: a NEW class would have to be registered in
        // src/cm-core/styles/modal.scss (CF-031) and this tab needs no new modal.
        'patient-lookup-modal'
      )
    );
  }

  /**
   * Legacy's Export (`ExportFile` :1235-1277).
   *
   * **This is a client-side read, not a server-side write.** Legacy fetches the bytes with
   * `FileGetByOID(FileOID)` (:1246) and then writes them wherever `SaveFileDialog1` points — a path on
   * the user's OWN workstation (:1256-1264). There is no server-visible export directory anywhere on
   * this form, so the browser's download is the faithful port and no path string is involved.
   */
  public downloadRow(row: FileManagerFile): void {
    if (!this.isActionable(row)) {
      return;
    }

    // Legacy times the server call itself (StartTimer/EndTimer around FileGetByOID) and reports the
    // elapsed seconds in the status line, so the clock runs over the HTTP request here for the same
    // reason: it is the transfer the user is waiting on.
    const startedAt = Date.now();

    this.subSink.sink = this.systemManagerService.downloadFileManagerFile(row.OID).subscribe({
      next: (blob) => {
        if (!blob) {
          // Legacy exits silently when FileGetByOID returns Nothing (:1250-1252). Reported here — an
          // action that produced no file and no explanation reads as the app hanging.
          this.showMessage(FILE_MANAGER_MESSAGES.downloadFailed, MessageIcon.error);
          return;
        }

        const seconds = (Date.now() - startedAt) / 1000;
        // Legacy's status line, verbatim in shape (:1254).
        this.noticeMessage = `Exported ${row.Name}, ${row.FileSize} bytes, ${seconds} seconds.`;

        // Legacy pre-fills the save dialog with `file.Name` (:1256) — the same name the grid shows.
        saveAs(blob, row.Name);
      },
      error: () => this.showMessage(FILE_MANAGER_MESSAGES.downloadFailed, MessageIcon.error),
    });
  }

  // ---------------------------------------------------------------------------------------------
  // Import (FMI)
  // ---------------------------------------------------------------------------------------------

  public browseForImport(): void {
    // CF-021: import ends in a reload, which would discard an open rename draft.
    if (!this.canImport || !this.selectedFolder || this.isBusy || this.blockedByRename()) {
      return;
    }

    this.fileSelector?.nativeElement?.click();
  }

  /**
   * Starts the import batch. Legacy's `ImportFile` (:1279-1390) loops the multi-selection, asking per
   * collision, and Cancel on the prompt abandons the rest of the batch — so the loop lives here, not
   * in one bulk request that could not interleave the question.
   */
  public fileChange(event: Event): void {
    const selected = (event?.target as HTMLInputElement)?.files;

    if (!selected?.length || !this.selectedFolder) {
      return;
    }

    this.importQueue = Array.from(selected);
    this.replaceAll = false;
    this.isBusy = true;
    this.noticeMessage = '';
    this.importedCount = 0;

    this.importNext();
  }

  private importNext(): void {
    const file = this.importQueue.shift();

    if (!file) {
      this.finishImportBatch();
      return;
    }

    // AB#1770867 Issue 2 follow-up: same no-extension guard as openRow() — a file with no extension
    // gets the same warning dialog here, rather than being sent to the server to reject (or not).
    // Skip-and-continue, matching importFile()'s own "show a message, move to the next file" pattern
    // (:1085-1086) rather than abandoning the whole batch.
    //
    // Waits for the dialog's own `onHide` before continuing — legacy's `MessageBox.Show` blocks the
    // loop until dismissed, and `finishImportBatch()`'s reload (which shows the full-screen
    // ngx-spinner) must not fire while this dialog is still up. Chaining straight into `importNext()`
    // synchronously, the way the error paths above do, would run that reload in the very same tick as
    // this message — no network round-trip in between to accidentally separate them — so the spinner
    // and the warning dialog would visibly overlap.
    if (!this.hasExtension(file.name)) {
      const ref = this.showMessage(
        `${FILE_MANAGER_MESSAGES.invalidFileFormatNoExtension} (${file.name})`,
        MessageIcon.warning,
        FILE_MANAGER_MESSAGES.invalidFileFormatTitle
      );
      this.subSink.sink = ref.onHide.subscribe(() => this.importNext());
      return;
    }

    // Legacy asks the database before overwriting (:1315). Skipped once Yes to All is set, exactly as
    // legacy skips the dialog (:1319) — the file is replaced without a second question.
    if (this.replaceAll) {
      this.importFile(file);
      return;
    }

    this.subSink.sink = this.systemManagerService.getFileManagerFileInfo(this.selectedFolder, file.name).subscribe({
      next: (info) => {
        if (!info?.Exists) {
          this.importFile(file);
          return;
        }

        this.subSink.sink = this.confirmReplace(
          file,
          info.Name,
          info.FileSizeDisplay,
          info.DateModifiedDisplay
        ).subscribe((answer) => {
          switch (answer) {
            case 'Cancel':
              // Legacy's `Exit Sub` (:1332) — the whole remaining batch is abandoned.
              this.importQueue = [];
              this.finishImportBatch();
              return;
            case 'YesToAll':
              this.replaceAll = true;
              this.importFile(file);
              return;
            default:
              this.importFile(file);
              return;
          }
        });
      },
      error: () => {
        // The existence check is the one call whose failure must NOT be read as "does not exist":
        // that would overwrite a file the user was never asked about. Report and abandon, which is
        // what legacy's Try/Catch around the whole loop does.
        this.importQueue = [];
        this.showMessage(FILE_MANAGER_MESSAGES.importFailed, MessageIcon.error);
        this.finishImportBatch();
      },
    });
  }

  /**
   * The unconditional save — legacy's `MidasObj.Server.FileSet(LocalFile, mCurrentFolder)`
   * (FileManager.vb:1354), reached only once the existence-check/replace-confirmation above has
   * already decided this file should be written. No `replaceExisting` flag to pass through:
   * `FileSetFromObject` (server-side) never re-checks, exactly as legacy's own doesn't.
   */
  private importFile(file: File): void {
    this.subSink.sink = this.systemManagerService.fileSetFromObject(this.selectedFolder, file).subscribe({
      next: (result) => {
        if (result?.OK) {
          // Legacy's status line (:1369).
          this.noticeMessage = result.StatusMessage || '';
          this.importedCount++;
        } else {
          // Legacy shows a MessageBox and the For loop continues to the next file (:1372-1377).
          this.showMessage(result?.ErrorMessage || FILE_MANAGER_MESSAGES.importFailed, MessageIcon.error);
        }

        this.importNext();
      },
      error: () => {
        this.showMessage(FILE_MANAGER_MESSAGES.importFailed, MessageIcon.error);
        this.importNext();
      },
    });
  }

  private finishImportBatch(): void {
    this.isBusy = false;
    this.replaceAll = false;

    if (this.importedCount === 0) {
      // AB#1770867 follow-up: nothing was actually written to the server — every queued file was
      // skipped (e.g. all had no extension) or the whole batch was abandoned at a replace prompt.
      // Legacy still reloads unconditionally here (:1379), but that's a cheap local grid refresh for
      // it; over HTTP it's a round-trip (and the full-screen spinner it shows) for a list that
      // provably has not changed, so it's skipped rather than carried forward as-is.
      return;
    }

    // Show success toast for imported files
    const message = this.importedCount === 1
      ? 'File imported successfully.'
      : `${this.importedCount} files imported successfully.`;
    this.toastService.genericToast(message, '', 'success');
    this.importedCount = 0;

    // Legacy reloads once, after the whole loop (:1379). The last file's status line is carried
    // through the reload — see `loadFiles`.
    this.loadFiles(this.noticeMessage);
  }

  /**
   * Legacy's `FileManagerReplace` dialog, minus its `No` button — AB#1770867 (Issue 1): a `Design`-authority
   * divergence from legacy's own four-button `FileManagerReplace.vb` (`:49-52, 157-188`). Legacy's `No` skips
   * just the colliding file and continues the batch; removing it here means a collision can now only be
   * replaced (`Yes`/`Yes to All`) or the whole remaining batch abandoned (`Cancel`) — the per-file skip is
   * deliberately given up. `Yes` is the accept button and `Cancel` the cancel button, so `Yes` is primary here.
   *
   * `Cancel` is the only button wired to `MessageAction.close`, which leaves `MessageComponent.value`
   * as `''` (message.component.ts) — that also makes dismissing the dialog with Escape or the
   * backdrop behave as Cancel, which is what legacy's `CancelButton` does.
   */
  private confirmReplace(
    file: File,
    existingName: string,
    existingSize: string,
    existingModified: string
  ): Observable<'Yes' | 'YesToAll' | 'Cancel'> {
    // Format new file size
    const newSize = `${Math.round(file.size / 1024)} KB`;

    // Format new file date/time as MM/DD/YYYY, H:MM:SS AM|PM
    const newDate = new Date(file.lastModified);
    const newDateTime = this.formatDateTime(newDate);
    const newFileDetails = `${newDateTime} (${newSize})`;

    // Parse existing file date and reformat to match
    // Server sends DateModifiedDisplay which we'll parse and reformat
    const existingDate = new Date(existingModified);
    const existingDateTime = this.formatDateTime(existingDate);
    const existingFileDetails = `${existingDateTime} (${existingSize})`;

    // `message` is rendered with [innerHTML] (message.component.html), so every value that came from
    // a filename or the server is escaped before it is interpolated.
    const message = [
      `This folder already contains a file named`,
      `'${this.escapeHtml(existingName)}'`,
      `Would you like to replace the existing file`,
      `${this.escapeHtml(existingFileDetails)}`,
      `with this one?`,
      `${this.escapeHtml(newFileDetails)}`,
    ].join('<br /><br />');

    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: FILE_MANAGER_MESSAGES.confirmReplaceTitle,
        message,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
          {
            text: 'Yes to All',
            value: 'YesToAll',
            buttonType: MessageButtonType.secondary,
            action: MessageAction.save,
          },
          { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );

    const ref = this.modalService.show(MessageComponent, modalOptions);

    return new Observable<'Yes' | 'YesToAll' | 'Cancel'>((subscriber) => {
      const sub = ref.onHide.subscribe(() => {
        sub.unsubscribe();

        const value = ref?.content?.value;
        subscriber.next(value === 'Yes' || value === 'YesToAll' ? (value as 'Yes' | 'YesToAll') : 'Cancel');
        subscriber.complete();
      });
    });
  }

  // ---------------------------------------------------------------------------------------------
  // Delete (FMD)
  // ---------------------------------------------------------------------------------------------

  public deleteRow(row: FileManagerFile): void {
    // CF-021: delete reloads the list, so an open rename editor blocks it.
    if (!this.canModify || !this.isActionable(row) || this.isBusy || this.blockedByRename()) {
      return;
    }

    this.startDeleteBatch([row]);
  }

  private startDeleteBatch(rows: FileManagerFile[]): void {
    this.isBusy = true;
    this.noticeMessage = '';
    this.deletedCount = 0;
    this.deleteNext([...rows]);
  }

  /**
   * Legacy's `DeleteFile` per file (:1463-1484, the Care Management branch): reference guard, then a
   * Yes/No confirmation defaulting to No, then `FileDelete`. A refusal or a "No" skips that file and
   * the loop continues — `Exit Sub` there leaves `DeleteFile`, not `btnDelete_Click`.
   */
  private deleteNext(queue: FileManagerFile[]): void {
    const row = queue.shift();

    if (!row) {
      this.isBusy = false;
      this.selectedOID = null;

      // Show success toast for deleted files (before list refresh so toast appears as file disappears)
      if (this.deletedCount > 0) {
        const message = 'File deleted successfully.';
        this.toastService.genericToast(message, '', 'success');
      }
      this.deletedCount = 0;

      // Legacy resets the viewer after a delete (:1537) and reloads once after the loop (:1698).
      this.clearPreview('');
      this.loadFiles(this.noticeMessage);
      return;
    }

    this.subSink.sink = this.systemManagerService
      .getFileManagerReferenceCheck(this.selectedFolder, row.Name)
      .subscribe({
        next: (isReferenced) => {
          // AB#1764352: Strict equality check for fail-safe behavior.
          // null/undefined/0 treated as "referenced" (block operation) rather than "safe to proceed".
          if (isReferenced !== false) {
            // Legacy's verbatim refusal (:1471), then on to the next file.
            this.showMessage(
              'This file is referenced by a User Defined Report.  You may not delete it.',
              MessageIcon.error
            );
            this.deleteNext(queue);
            return;
          }

          this.subSink.sink = this.confirmDelete(row.Name).subscribe((proceed) => {
            if (!proceed) {
              this.deleteNext(queue);
              return;
            }

            this.subSink.sink = this.systemManagerService
              .deleteFileManagerFile(this.selectedFolder, row.OID, row.Name)
              .subscribe({
                next: (result) => {
                  if (result?.OK) {
                    // Legacy's status line (:1481).
                    this.noticeMessage = result.StatusMessage || '';
                    this.deletedCount++;
                  } else {
                    this.showMessage(result?.ErrorMessage || FILE_MANAGER_MESSAGES.deleteFailed, MessageIcon.error);
                  }

                  this.deleteNext(queue);
                },
                error: () => {
                  this.showMessage(FILE_MANAGER_MESSAGES.deleteFailed, MessageIcon.error);
                  this.deleteNext(queue);
                },
              });
          });
        },
        error: () => {
          // The guard could not be evaluated, so the delete must not proceed: legacy refuses rather
          // than deletes when the check cannot be made.
          this.showMessage(FILE_MANAGER_MESSAGES.deleteFailed, MessageIcon.error);
          this.deleteNext(queue);
        },
      });
  }

  /** Legacy's confirmation (:1478), `MessageBoxDefaultButton.Button2` — No is the default. */
  private confirmDelete(filename: string): Observable<boolean> {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: FILE_MANAGER_MESSAGES.confirmDeleteTitle,
        // [innerHTML] — escape the filename.
        message: FILE_MANAGER_MESSAGES.confirmDelete.replace('{name}', this.escapeHtml(filename)),
        icon: MessageIcon.warning,
        responseButtons: [
          // No first and primary: legacy defaults the focus to it, and this dialog destroys data.
          { text: 'Cancel', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.save },
          { text: 'OK', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );

    const ref = this.modalService.show(MessageComponent, modalOptions);

    return new Observable<boolean>((subscriber) => {
      const sub = ref.onHide.subscribe(() => {
        sub.unsubscribe();
        subscriber.next(ref?.content?.value === 'Yes');
        subscriber.complete();
      });
    });
  }

  // ---------------------------------------------------------------------------------------------
  // Rename (FMD, divergence D-5)
  // ---------------------------------------------------------------------------------------------

  /**
   * Legacy's `btnRename_Click` (:1762-1793): the reference guard runs BEFORE the cell becomes
   * editable, so a referenced file never offers the edit at all.
   */
  public startRename(row: FileManagerFile): void {
    // CF-021's "selection swap" guard: only one Name cell may be in edit at a time, and re-clicking
    // the row already being edited is a no-op rather than a re-entry (that row must stay reachable).
    if (!this.canModify || !this.isActionable(row) || this.isBusy || this.blockedByRename()) {
      return;
    }

    this.subSink.sink = this.systemManagerService
      .getFileManagerReferenceCheck(this.selectedFolder, row.Name)
      .subscribe({
        next: (isReferenced) => {
          // AB#1764352: Strict equality check for fail-safe behavior.
          // null/undefined/0 treated as "referenced" (block operation) rather than "safe to proceed".
          if (isReferenced !== false) {
            // Legacy's verbatim refusal (:1774).
            this.showMessage(
              'This file is referenced by a User Defined Report.  You may not rename it.',
              MessageIcon.error
            );
            return;
          }

          this.editingOID = row.OID;
          this.editingName = row.Name;
        },
        error: () => this.showMessage(FILE_MANAGER_MESSAGES.renameFailed, MessageIcon.error),
      });
  }

  public onRenameInput(value: string): void {
    this.editingName = value ?? '';
  }

  /** Legacy's `lvwFiles_AfterLabelEdit` (:1795-1836). */
  public commitRename(row: FileManagerFile): void {
    if (this.editingOID !== row?.OID) {
      return;
    }

    const newName = (this.editingName ?? '').trim();

    // Legacy cancels the edit outright on an empty label, restoring the old name (:1807-1810).
    if (newName.length === 0 || newName === row.Name) {
      this.cancelRename();
      return;
    }

    // AB#1807573 — an invalid character keeps the edit open with its message; nothing is sent.
    if (this.renameError) {
      return;
    }

    this.isBusy = true;

    this.subSink.sink = this.systemManagerService
      .renameFileManagerFile(this.selectedFolder, row.OID, row.Name, newName)
      .subscribe({
        next: (result) => {
          this.isBusy = false;
          this.cancelRename();

          if (!result?.OK) {
            // "The file X already exists in the database." comes back verbatim from the server, which
            // is legacy's own message and its own single interpretation of `FileRename` = False.
            this.showMessage(result?.ErrorMessage || FILE_MANAGER_MESSAGES.renameFailed, MessageIcon.error);
            return;
          }

          // Reload rather than patching the row in place: the name is the key the Lookup filter and
          // every later call use, and a rename can move the row out of the current filter.
          this.loadFiles();
        },
        error: () => {
          this.isBusy = false;
          this.cancelRename();
          this.showMessage(FILE_MANAGER_MESSAGES.renameFailed, MessageIcon.error);
        },
      });
  }

  public cancelRename(): void {
    this.editingOID = 0;
    this.editingName = '';
  }

  // ---------------------------------------------------------------------------------------------
  // Shared helpers
  // ---------------------------------------------------------------------------------------------

  /**
   * Single-button acknowledgement — legacy's `MessageBox.Show(..., OK, ...)`. `title` defaults to
   * `'Midas'` (every legacy MessageBox on this form is titled that); the one caller with no legacy
   * source to match — the Open action's unsupported-extension guard, modelled on
   * `attachfile.component.ts`'s own "Invalid File Format" dialog — passes its own title instead.
   */
  private showMessage(message: string, icon: MessageIcon, title: string = 'Midas'): BsModalRef<MessageComponent> {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title,
        message: this.escapeHtml(message),
        icon,
        responseButtons: [
          { text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );

    return this.modalService.show(MessageComponent, modalOptions);
  }

  /**
   * `MessageComponent` renders its message with `[innerHTML]`, and every message on this tab embeds a
   * filename the user chose. Escaped rather than trusted.
   */
  private escapeHtml(value: string): string {
    return (value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /** Format date as MM/DD/YYYY, H:MM:SS AM|PM */
  private formatDateTime(date: Date): string {
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    const year = date.getFullYear();

    let hours = date.getHours();
    const minutes = date.getMinutes().toString().padStart(2, '0');
    const seconds = date.getSeconds().toString().padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';

    hours = hours % 12;
    hours = hours ? hours : 12; // 0 should be 12

    return `${month}/${day}/${year}, ${hours}:${minutes}:${seconds} ${ampm}`;
  }

  override ngOnDestroy(): void {
    // Guards against a stuck full-screen overlay if the tab is navigated away from mid-load.
    this.spinnerService?.hide();
    // The preview holds a blob URL; without this the object stays alive for the page's lifetime.
    this.setPreviewUrl(null);
    super.ngOnDestroy();
  }
}
