import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, UntypedFormControl } from '@angular/forms';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { DictDisplayFields, MidasFunctions } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictTermItem } from 'src/cm-core/controls/commondictionary.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

/**
 * One chosen row inside a lookup panel.
 *
 * `isSecured` is carried through even though neither of this screen's two panels renders it today:
 * CF-025 is about the flag surviving *every* DTO→row mapping, and a row type that drops the field is
 * exactly where it stops surviving. Dropping it here would mean a later sub-level-access change has to
 * re-thread it through two components instead of one.
 */
export interface LookupPanelRow {
  oid: number;
  name: string;
  isSecured?: boolean;
}

/**
 * A bordered "pick items into a list" panel — the shape the Figma draws for `grdReports` and `grdUser`
 * on the User Report Definition detail surface (divergence **D-4**).
 *
 * **Why not `cm-app-grid`, and why not `cm-dictionarymultr`.** Legacy renders both as one-column MGrids
 * whose only cell is a dictionary lookup: add and remove, never edit in place. So there is no per-row
 * form group and nothing for `common-grid-pattern.md`'s collapsed-column contract to bind to —
 * `cm-app-grid` is the *editable* grid pattern and carries a `CmCaseManagementService` coupling this
 * panel has no use for. `cm-dictionarymultr` was the task sketch's suggestion (3.9) but its contract is
 * `parentArray` + `templateItem` + the `multiSelect` bookkeeping that lives on `ModuleComponent`; this
 * screen extends `OpenComponent`, so adopting it would mean reproducing that bookkeeping rather than
 * reusing it. `cm-dictionary` + an owned array is the same behaviour without the coupling.
 *
 * Directly generalised from the sibling `cm-document-list`
 * (`repor-track-group-definition/group-sheet/document-list/`), which solved this identical shape for
 * 17.15 — including the `sympl-quick-menu` portalling and the `directionalHint`-as-a-property fix.
 */
// `standalone` is omitted — it is the default in this Angular version, and the flag is deprecated.
@Component({
  selector: 'cm-lookup-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, CmCoreModule, TooltipModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './lookup-panel.component.html',
  styleUrl: './lookup-panel.component.scss',
})
export class LookupPanelComponent {
  /** Panel caption — legacy's grid caption ("Reports", "Users/Roles"). */
  readonly title = input<string>('');
  /** Which dictionary the add-lookup reads. Enum KEY, not the underscored value. */
  readonly dictionary = input<string>('');
  /** Function code the lookup is evaluated under — always `RPD` here, passed in for testability. */
  readonly functionCode = input<MidasFunctions>(MidasFunctions.RPD);
  readonly rows = input<LookupPanelRow[]>([]);
  /** Collection-level error the parent owns (e.g. "You must enter a Report…"). */
  readonly errorMessage = input<string>('');
  /** Marks the caption with the required asterisk. Crystal mode needs ≥1 report row; Users never do. */
  readonly required = input<boolean>(false);
  readonly disabled = input<boolean>(false);
  /** `data-testid` root for this panel; the rows compose off it. */
  readonly testId = input<string>('');

  readonly rowsChanged = output<LookupPanelRow[]>();

  private toastService = inject(ToastNotificationService);

  /** The add-an-item lookup. Cleared after each add so the next one can be typed straight away. */
  readonly itemCtrl = new UntypedFormControl(null);

  readonly displayFields = DictDisplayFields.Name;

  readonly rowMenuItems = signal([{ text: 'Remove', icon: 'si-trash', key: 'remove' }]);

  readonly hasRows = computed(() => (this.rows() ?? []).length > 0);

  /** Live reference to a menu moved to `document.body` while open (see `portalMenu`). */
  private activePortal: { host: HTMLElement; menu: HTMLElement } | null = null;

  constructor() {
    // Return a portalled menu to its host before the view goes away, or the node leaks onto
    // document.body. Registered on DestroyRef rather than via an ngOnDestroy hook.
    inject(DestroyRef).onDestroy(() => this.returnPortalledMenu());
  }

  /**
   * A term was picked.
   *
   * An empty pick is a no-op (legacy's `DeleteEmptyRows()`), and the same item cannot be added twice —
   * legacy's grid is OID-keyed, and for `Users` a duplicate would be written twice by
   * `Set^mmUserReportDefn`, which rebuilds the collection verbatim from the payload.
   */
  onItemSelected(): void {
    const term = this.itemCtrl.value as DictTermItem;
    const oid = Number(term?.OID ?? 0);
    if (!term?.Name || !oid) {
      return;
    }

    const current = [...(this.rows() ?? [])];
    if (current.some((row) => row.oid === oid)) {
      this.toastService.genericToast(`${term.Name} is already in the list.`, undefined, 'warning');
      this.itemCtrl.setValue(null, { emitEvent: false });
      return;
    }

    current.push({ oid, name: term.Name, isSecured: false });
    this.rowsChanged.emit(current);
    this.itemCtrl.setValue(null, { emitEvent: false });
  }

  onRowMenu(event: { detail?: string } | CustomEvent<string>, row: LookupPanelRow): void {
    if ((event as { detail?: string })?.detail === 'remove') {
      this.removeRow(row);
    }
  }

  removeRow(row: LookupPanelRow): void {
    this.rowsChanged.emit((this.rows() ?? []).filter((existing) => existing.oid !== row.oid));
  }

  /** `sympl-quick-menu` renders inside the row, whose overflow clips it — move it to `document.body`. */
  portalMenu(event: Event): void {
    const host = (event.target as HTMLElement)?.closest('sympl-quick-menu') as HTMLElement;
    const menu = host?.querySelector('sympl-contextual-menu') as HTMLElement;
    if (menu && host) {
      if (this.activePortal) {
        this.activePortal.host.appendChild(this.activePortal.menu);
      }
      this.activePortal = { host, menu };
      // Set on the `sympl-contextual-menu` that actually owns the property: `sympl-quick-menu` exposes
      // no `directionalHint` and forwards none to the menu it renders, so `directional-hint` on the
      // host is inert and CUSTOM_ELEMENTS_SCHEMA hides that from the compiler. Assigned as a PROPERTY
      // (Stencil reflects the attribute only at load) and before the re-parent, so the menu's
      // floating-UI setup reads it on this same open. Its own default is 'bottom-start', which anchors
      // the flyout's left edge to the kebab and grows it rightward out of the panel.
      (menu as unknown as { directionalHint: string }).directionalHint = 'bottom-end';
      document.body.appendChild(menu);
    }
  }

  unportalMenu(event: Event): void {
    if (!this.activePortal) {
      return;
    }
    // Once the menu sits on document.body it is no longer a descendant of its `sympl-quick-menu`, so a
    // close event targeting the menu itself makes `closest(...)` null. Without the recorded-host
    // fallback the menu is orphaned on body and every later row reuses a detached node.
    const host =
      ((event?.target as HTMLElement)?.closest('sympl-quick-menu') as HTMLElement) ??
      this.activePortal.host;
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
