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
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { BsModalService } from 'ngx-bootstrap/modal';
import { take } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DictDisplayFields, DictTerm, Dictionary, MidasFunctions } from 'projects/cm-midas-api';
import { ReporTrackGroupItem } from 'projects/cm-midas-api/model/reporTrackGroupItem';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

/**
 * The group's document rows.
 *
 * Legacy is a one-column grid (`ReporTrackGroupDefn.Designer.vb`:125 `grdDocuments.ColCount = 1`) whose
 * only cell is a dictionary lookup — add and remove, never edit in place. So this is a plain list, not
 * an editable grid: the collapsed-column contract in `common-grid-pattern.md` has nothing to bind to
 * here, and there is no per-row form group.
 */
// `standalone` is omitted — default in this Angular version, and the flag is deprecated.
@Component({
  selector: 'cm-document-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, CmCoreModule, TooltipModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './document-list.component.html',
  styleUrl: './document-list.component.scss',
})
export class DocumentListComponent {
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

  private readonly destroyRef = inject(DestroyRef);
  private readonly modalService = inject(BsModalService);
  private toastService = inject(ToastNotificationService);

  readonly rtgdFunctionCode = MidasFunctions.RTGD;

  /**
   * Legacy sets this lookup's display set to `ReporTrackNameTracer` on every path that touches the grid's
   * dictionary column — new group (`ReporTrackGroupDefn.vb`:241), existing group with and without a
   * function code (:288, :302) and each function change (:409-460) — for both
   * `UserReportDefnReporTrackQueries` and `CareManagementDocuments`, so it is a constant here rather than
   * a computed that tracks `dictionary()`.
   *
   * That set returns the report Name plus its Tracer. Without it the lookup fell back to the service
   * default `DefaultValue` (`dictionary.service.ts`:70), whose generic `Code`/`Description` pair labelled
   * the tracer as "Code" and the report name as "Description" — the data was right, the headers named the
   * wrong fields, and "Search By" then offered a `Code` column this dictionary has no such thing as.
   */
  readonly documentDisplayFields = DictDisplayFields.ReporTrackNameTracer;

  readonly rowMenuItems = signal([{ text: 'Remove', icon: 'si-trash', key: 'remove' }]);

  readonly hasRows = computed(() => (this.rows() ?? []).length > 0);

  /** Live reference to a menu moved to `document.body` while open (see `portalMenu`). */
  private activePortal: { host: HTMLElement; menu: HTMLElement } | null = null;

  constructor() {
    // Return a portalled menu to its host before the view goes away, or the node leaks onto
    // document.body. Registered on DestroyRef rather than an ngOnDestroy hook.
    this.destroyRef.onDestroy(() => this.returnPortalledMenu());
  }

  /** Opens DictLookupComponent in multi-select mode — add several documents in one modal open. */
  openDocumentLookup(): void {
    const dictValue = DictionaryEnum[this.dictionary() as keyof typeof DictionaryEnum] as string as Dictionary;
    if (!dictValue) {
      return;
    }

    const modalOptions = Utilities.getModalOptions<DictLookupComponent>(
      {
        dictionary: dictValue,
        lookuptitle: this.title(),
        fieldLabelText: this.title(),
        seedValue: null,
        selectionMode: 'multiple',
        ignoreList: [],
        searchSelectors: ['Code', 'Description'],
        addlParams: { DisplayFields: this.documentDisplayFields },
        functionCode: this.rtgdFunctionCode,
      },
      'dictionary-lookup-modal',
      false
    );

    const ref = this.modalService.show(DictLookupComponent, modalOptions);
    ref.onHide
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        const selected: DictTerm[] = ref.content?.selectedData ?? [];
        if (!selected.length) {
          return;
        }

        const current = [...(this.rows() ?? [])];
        const duplicates: string[] = [];
        let changed = false;

        for (const term of selected) {
          const oid = Number(term.OID ?? 0);
          if (!term.Name || !oid) {
            continue;
          }
          if (current.some((r) => r.ReportOID === oid)) {
            duplicates.push(term.Name);
            continue;
          }
          current.push({
            ReportName: term.Name,
            ReportOID: oid,
            FunctionCode: (this.functionCode() || '') as MidasFunctions,
          });
          changed = true;
        }

        if (duplicates.length) {
          this.toastService.genericToast(`${duplicates.join(', ')} already in the group.`, undefined, 'warning');
        }
        if (changed) {
          this.rowsChanged.emit(current);
        }
      });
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
      // Right-align the "Remove" flyout under the kebab. Set here, on the `sympl-contextual-menu` that
      // actually owns the property, because `sympl-quick-menu` exposes no `directionalHint` and forwards
      // none to the menu it renders (sympl-quick-menu.js:6-16, :41) — so `directional-hint` on the host is
      // inert, and CUSTOM_ELEMENTS_SCHEMA hides that from the compiler. The menu's own default is
      // 'bottom-start', which anchors its LEFT edge to the kebab so it grows rightward out of the Sheet.
      // Assigned as a property (Stencil reflects the attribute only at load) and before the re-parent, so
      // createFloatingUI (sympl-contextual-menu.js:174) reads it on this same open.
      (menu as unknown as { directionalHint: string }).directionalHint = 'bottom-end';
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

  private returnPortalledMenu(): void {
    if (this.activePortal) {
      this.activePortal.host.appendChild(this.activePortal.menu);
      this.activePortal = null;
    }
  }
}
