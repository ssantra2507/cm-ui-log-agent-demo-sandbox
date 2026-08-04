import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  inject,
  input,
  OnDestroy,
  output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, UntypedFormControl } from '@angular/forms';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { MidasFunctions } from 'projects/cm-midas-api';
import { ReporTrackGroupItem } from 'projects/cm-midas-api/model/reporTrackGroupItem';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictTermItem } from 'src/cm-core/controls/commondictionary.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

/**
 * The group's document rows.
 *
 * Legacy is a one-column grid (`ReporTrackGroupDefn.Designer.vb`:125 `grdDocuments.ColCount = 1`) whose
 * only cell is a dictionary lookup — add and remove, never edit in place. So this is a plain list, not
 * an editable grid: the collapsed-column contract in `common-grid-pattern.md` has nothing to bind to
 * here, and there is no per-row form group.
 */
@Component({
  selector: 'cm-document-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, CmCoreModule, TooltipModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './document-list.component.html',
  styleUrl: './document-list.component.scss',
})
export class DocumentListComponent implements OnDestroy {
  /** Section caption — legacy's grid caption ("<FunctionName> Documents" etc.). */
  readonly title = input<string>('ReporTrack Documents/Reports');
  /** Which dictionary the lookup reads; the parent switches it on the resolved function code. */
  readonly dictionary = input<string>('');
  /** Resolved function code, stamped onto each row by the parent on save. */
  readonly functionCode = input<string>('');
  readonly rows = input<ReporTrackGroupItem[]>([]);
  /** Collection-level error the parent owns ("At least one document…"). */
  readonly errorMessage = input<string>('');

  readonly rowsChanged = output<ReporTrackGroupItem[]>();

  private toastService = inject(ToastNotificationService);

  /** The add-a-document lookup. Cleared after each successful add so the next one can be typed. */
  readonly documentCtrl = new UntypedFormControl(null);

  readonly rtgdFunctionCode = MidasFunctions.RTGD;

  readonly rowMenuItems = signal([{ text: 'Remove', icon: 'si-trash', key: 'remove' }]);

  readonly hasRows = computed(() => (this.rows() ?? []).length > 0);

  /** Live reference to a menu moved to `document.body` while open (see `portalMenu`). */
  private activePortal: { host: HTMLElement; menu: HTMLElement } | null = null;

  /**
   * A term was picked. Legacy's `DeleteEmptyRows()` + the grid's own OID column mean an empty pick is
   * a no-op and the same document cannot be added twice.
   */
  onDocumentSelected(): void {
    const term = this.documentCtrl.value as DictTermItem;
    const oid = Number(term?.OID ?? 0);
    if (!term?.Name || !oid) {
      return;
    }

    const current = [...(this.rows() ?? [])];
    if (current.some((row) => row.ReportOID === oid)) {
      this.toastService.genericToast(`${term.Name} is already in the group.`, undefined, 'warning');
      this.documentCtrl.setValue(null, { emitEvent: false });
      return;
    }

    current.push({
      ReportName: term.Name,
      ReportOID: oid,
      // GroupName / FunctionCode / Focus are stamped by the parent at save time from the resolved
      // values, so a row added before the Function was chosen still round-trips correctly.
      FunctionCode: (this.functionCode() || '') as MidasFunctions,
    });
    this.rowsChanged.emit(current);
    this.documentCtrl.setValue(null, { emitEvent: false });
  }

  onRowMenu(event: { detail?: string } | CustomEvent<string>, row: ReporTrackGroupItem): void {
    const key = (event as { detail?: string })?.detail;
    if (key === 'remove') {
      this.removeRow(row);
    }
  }

  removeRow(row: ReporTrackGroupItem): void {
    const current = (this.rows() ?? []).filter((existing) => existing.ReportOID !== row.ReportOID);
    this.rowsChanged.emit(current);
  }

  /** `sympl-quick-menu` renders inside the row, which clips it — move it to `document.body` while open. */
  portalMenu(event: Event): void {
    const host = (event.target as HTMLElement)?.closest('sympl-quick-menu') as HTMLElement;
    const menu = host?.querySelector('sympl-contextual-menu') as HTMLElement;
    if (menu && host) {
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
    // Resolve the host from the event where possible, but fall back to the recorded host: once the
    // menu has been moved to document.body it is no longer a descendant of its `sympl-quick-menu`,
    // so a close event whose target is the menu itself makes `closest(...)` return null. Without the
    // fallback the menu is orphaned on body and every later row reuses a detached node.
    const host =
      ((event?.target as HTMLElement)?.closest('sympl-quick-menu') as HTMLElement) ?? this.activePortal.host;
    host.appendChild(this.activePortal.menu);
    this.activePortal = null;
  }

  ngOnDestroy(): void {
    if (this.activePortal) {
      this.activePortal.host.appendChild(this.activePortal.menu);
      this.activePortal = null;
    }
  }
}
