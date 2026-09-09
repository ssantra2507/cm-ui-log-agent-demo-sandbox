import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  signal,
} from '@angular/core';
import { FileManagerFile } from 'src/cm-services/system-manager/system-manager.service';

/**
 * The file-list actions this right panel can raise. Each id maps 1:1 to a handler on the parent
 * {@link FileManagerComponent} — the panel decides *whether* an action is offered, the parent owns
 * *what it does*, exactly as `DatavisionActionsComponent` splits it against `DatavisionNavigatorComponent`.
 */
export type FileManagerAction = 'open' | 'export' | 'rename' | 'delete';

interface FileManagerActionButton {
  id: FileManagerAction;
  label: string;
  icon: string;
  /** Rendered but non-interactive — e.g. Export with no file selected, or anything while a batch runs. */
  disabled: boolean;
  /** Rendered as `sympl-primary-button` rather than `sympl-secondary-button` — the top file action. */
  primary: boolean;
  testId: string;
}

/**
 * Right-panel actions for the File Manager file list (legacy `Utilities/FileManager.vb`).
 *
 * Modelled on `DatavisionActionsComponent`: an "Actions" panel that receives the current selection and
 * permission state as inputs and emits an {@link FileManagerAction} id on click, leaving every server
 * call and every message to the parent. Every action here acts on the single selected file: `Open` is
 * the top (primary) button, then `Export`, `Rename` and `Delete`. Import is deliberately NOT here — it
 * is not file-selection dependent, so it lives in the file-list toolbar.
 *
 * The permission gate mirrors legacy's test at :896-897 — `FMD` for Rename and Delete together. It
 * hides buttons for convenience only; the server re-checks each code, so the panel is never the
 * authorization boundary.
 */
@Component({
  selector: 'cm-file-manager-actions',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './file-manager-actions.component.html',
  styleUrls: ['./file-manager-actions.component.scss'],
})
export class FileManagerActionsComponent implements OnChanges {
  /** The single selected file, or `null`. Every action here is disabled without one. */
  @Input() selectedFile: FileManagerFile | null = null;

  /** `FMD` — whether Rename and Delete are offered (legacy gates them with one test, :896-897). */
  @Input() canModify = false;

  /** Busy with an import/delete/rename batch, or a rename editor is open — every action is suspended. */
  @Input() isLocked = false;

  @Output() actionClick = new EventEmitter<FileManagerAction>();

  private actions = signal<FileManagerActionButton[]>([]);

  ngOnChanges(): void {
    this.actions.set(this.buildActions());
  }

  visibleActions(): FileManagerActionButton[] {
    return this.actions();
  }

  onActionClick(action: FileManagerActionButton): void {
    if (action.disabled) {
      return;
    }

    this.actionClick.emit(action.id);
  }

  private buildActions(): FileManagerActionButton[] {
    const hasFile = !!this.selectedFile;
    const buttons: FileManagerActionButton[] = [];

    // Open — the top, primary action. An in-app view of the selected file (legacy :1122-1173).
    buttons.push({
      id: 'open',
      label: 'Open',
      icon: 'si-eye',
      disabled: !hasFile || this.isLocked,
      primary: true,
      testId: 'file-manager-actions-open-btn',
    });

    // Export is a read of the selected file (legacy :1235-1277); it carries no separate function code.
    buttons.push({
      id: 'export',
      label: 'Export',
      icon: 'si-download',
      disabled: !hasFile || this.isLocked,
      primary: false,
      testId: 'file-manager-actions-export-btn',
    });

    // FMD gates Rename + Delete.
    if (this.canModify) {
      buttons.push({
        id: 'rename',
        label: 'Rename',
        icon: 'si-pencil',
        disabled: !hasFile || this.isLocked,
        primary: false,
        testId: 'file-manager-actions-rename-btn',
      });
      buttons.push({
        id: 'delete',
        label: 'Delete',
        icon: 'si-trash',
        disabled: !hasFile || this.isLocked,
        primary: false,
        testId: 'file-manager-actions-delete-btn',
      });
    }

    return buttons;
  }
}
