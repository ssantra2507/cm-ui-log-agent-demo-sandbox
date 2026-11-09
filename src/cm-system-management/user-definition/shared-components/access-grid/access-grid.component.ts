import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, Output, computed, signal } from '@angular/core';
import { TableModule } from 'primeng/table';
import { UserDefinitionLookupItem } from 'src/cm-model/user-definition';
import {
  readCheckedDetail,
  readScalarDetail,
} from '../permission-access-grid/permission-access-grid.component';

/**
 * Generic "grant this user access to these items" grid: a search box, an optional **All** header toggle,
 * and one checkbox row per available item.
 *
 * **Shared** — built once here and consumed by both User Definition (18.20) and Role Definition (18.22),
 * on the Indicators/Focus tab (twice on the same tab), the E-mail Groups tab and the Worklist tab's
 * Reviewer Restrictions grid.
 *
 * ### Why a checkbox list and not legacy's grid
 * Legacy renders these as add-a-row-from-a-dictionary-lookup grids (`grdIndicatorRestriction` etc., all
 * `AllowAddNew = True` + `DictionaryLookup` columns). The target renders the whole available list with a
 * checkbox per row, which is the presentation the design calls for and is only possible because the
 * server hands over the complete list in one call (`UserDefinitionController.GetLookup`,
 * `MaxToReturn = 9999`). The **persisted shape is unchanged**: the checked OIDs become exactly the same
 * child collection legacy writes.
 *
 * ### Not an editable grid
 * Deliberately not built on the editable-grid contract (`common-grid-pattern.md`): there are no per-row
 * form controls, no row lifecycle and nothing to validate, so the collapsed-column contract and the
 * invalid-row containment contract (CF-021) have nothing to apply to. It is a read-only list with a
 * checkbox column, which is the case that file scopes itself out of.
 *
 * Virtual scrolling is on because these lists are **unbounded** — a site can have hundreds of indicators
 * or facilities, and rendering every row at once is the stall CF-036 describes.
 */
@Component({
  selector: 'cm-access-grid',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './access-grid.component.html',
  styleUrls: ['./access-grid.component.scss'],
  imports: [CommonModule, TableModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class AccessGridComponent {
  /** Grid heading, e.g. "Indicators". */
  @Input() label = '';

  /** Header-checkbox label. Legacy's captions are "All Indicators" / "All" — the caller supplies it. */
  @Input() allLabel = 'All';

  /** Column heading over the item names, e.g. "Indicator". */
  @Input() itemLabel = '';

  /**
   * Column heading override, when it must differ from {@link itemLabel} (e.g. the prototype's "Indicator
   * Restrictions" vs. the singular "Indicator" `itemLabel` still needs for the "No {itemLabel}s defined."
   * empty-state copy, AB#1773987 Issue 2). Falls back to `itemLabel` when unset, so every other
   * `cm-access-grid` consumer is unaffected.
   */
  @Input() columnHeader = '';

  /** Placeholder for the search box. */
  @Input() searchPlaceholder = 'Search';

  /**
   * Renders the header select-all checkbox.
   *
   * Two kinds of caller share it, and the difference is in what persists, not in the interaction:
   *
   * - **Flag-backed** — the list has a legacy `All*` boolean (none of this grid's consumers today; the
   *   Facilities/Payers columns that do use `cm-permission-access-grid` instead). Binding
   *   {@link allSelectedChange} persists the flag.
   * - **Selection-only** — Indicators, Focus, E-mail Groups, Reviewer Restrictions have no such flag. The
   *   toggle still works: it checks every row, and what persists is the **list of OIDs**, which is exactly
   *   the child collection legacy writes when a user ticks them one by one. Nothing is invented and nothing
   *   is saved nowhere — `allSelectedChange` simply has no subscriber.
   *
   * The one behavioural difference a selection-only caller must know about: because there is no flag,
   * "all" is a snapshot, not a standing rule. An indicator added to the dictionary tomorrow is NOT
   * retroactively granted, whereas a flag-backed `AllEntryFacilities` would cover it. That is legacy's own
   * behaviour for these four lists, which have no flag to be a standing rule with.
   */
  @Input() showAllToggle = false;

  @Input() set items(value: UserDefinitionLookupItem[]) {
    this.allItems.set(value ?? []);
  }

  @Input() set selectedOIDs(value: number[]) {
    this.selection.set(new Set(value ?? []));
  }

  @Input() allSelected = false;

  /**
   * Read-only mode. Bound straight onto every `sympl-check-box`'s own `disabled` input — the parent
   * form's disabled state does not reach a web component, which is one of the three independent
   * mechanisms CF-014 is about.
   */
  @Input() disabled = false;

  /**
   * OIDs that are checked but must stay locked regardless of {@link disabled} — e.g. the distributed
   * "Midas+ Emergency Access" Role, which `UserDefinitionLookup.Roles` deliberately excludes from the
   * pickable catalog (AB#1778217) but which still needs to render as a checked, un-removable row once the
   * caller appends it from data the server already returned on the record itself.
   */
  @Input() set disabledOIDs(value: number[]) {
    this.lockedOIDs.set(new Set(value ?? []));
  }

  private readonly lockedOIDs = signal<Set<number>>(new Set<number>());

  @Input() testId = '';

  @Output() selectedOIDsChange = new EventEmitter<number[]>();
  @Output() allSelectedChange = new EventEmitter<boolean>();

  protected readonly allItems = signal<UserDefinitionLookupItem[]>([]);
  protected readonly selection = signal<Set<number>>(new Set<number>());
  protected readonly search = signal('');

  /** Filtered rows. A `computed()` rather than a getter so it is not re-run on every CD cycle. */
  protected readonly rows = computed(() => {
    const term = this.search().trim().toLowerCase();
    const items = this.allItems();
    if (!term) {
      return items;
    }
    return items.filter(
      (item) => (item.Name ?? '').toLowerCase().includes(term) || (item.Code ?? '').toLowerCase().includes(term)
    );
  });

  /**
   * True when the dictionary has items. Used to show the search box only when there are items to search.
   */
  protected readonly hasItems = computed(() => this.allItems().length > 0);

  protected isChecked(oid: number): boolean {
    return this.selection().has(oid);
  }

  protected isRowDisabled(oid: number): boolean {
    return this.disabled || this.lockedOIDs().has(oid);
  }

  /**
   * Header checkbox state. **Derived from the rows**, not read straight off {@link allSelected}: a
   * selection-only caller (the majority — see {@link showAllToggle}) has no flag to bind, so a header bound
   * to `allSelected` alone would spring back to unchecked the moment it was clicked, and would never tick
   * when a restored record happens to have every row selected.
   *
   * Measured against `rows()`, the *visible* set, so it agrees with {@link toggleAll} while a search filter
   * is active. Empty grid: unchecked — "all of nothing" reads as a claim the user never made.
   */
  protected headerChecked(): boolean {
    if (this.allSelected) {
      return true;
    }
    const visible = this.rows();
    return visible.length > 0 && visible.every((item) => this.selection().has(item.OID));
  }

  protected onSearch(event: Event | CustomEvent): void {
    this.search.set(this.readScalar(event) ?? '');
  }

  protected toggleRow(oid: number, event: Event | CustomEvent): void {
    if (this.isRowDisabled(oid)) {
      return;
    }
    const checked = this.readChecked(event);
    const next = new Set(this.selection());
    if (checked) {
      next.add(oid);
    } else {
      next.delete(oid);
      // Legacy's contract for a header "All" flag: unchecking any single row means the user no longer
      // wants "all", so the flag drops with it. Announced here rather than left for the save to
      // reconcile, so what is shown is what is stored.
      if (this.allSelected) {
        this.allSelected = false;
        this.allSelectedChange.emit(false);
      }
    }
    this.selection.set(next);
    this.selectedOIDsChange.emit(Array.from(next));
  }

  /**
   * The header toggle sets the flag AND the row selection together. For a flag-backed caller the flag
   * alone is what legacy persists, but leaving the rows unchecked underneath it would show the user a state
   * the record is not in; for a selection-only caller the rows ARE the persisted state.
   *
   * Applied to `rows()` — the rows the user can currently see — rather than the whole dictionary, so a
   * select-all performed after typing in the search box means what it appears to mean. With no search term
   * `rows()` IS the whole dictionary, so the unfiltered behaviour is unchanged. Unchecking likewise clears
   * only the visible rows, leaving a selection made under a different filter alone.
   */
  protected toggleAll(event: Event | CustomEvent): void {
    if (this.disabled) {
      return;
    }
    const checked = this.readChecked(event);
    this.allSelected = checked;
    this.allSelectedChange.emit(checked);

    const next = new Set(this.selection());
    for (const item of this.rows()) {
      if (checked) {
        next.add(item.OID);
      } else {
        next.delete(item.OID);
      }
    }
    this.selection.set(next);
    this.selectedOIDsChange.emit(Array.from(next));
  }

  /**
   * Alloy web components emit heterogeneous payloads — `$event.detail` is sometimes the scalar and
   * sometimes an object with `.value`. Both readers are shared with the permission grid rather than
   * duplicated, so a new Alloy payload shape only has to be handled once.
   */
  private readScalar(event: Event | CustomEvent): string {
    return readScalarDetail(event);
  }

  private readChecked(event: Event | CustomEvent): boolean {
    return readCheckedDetail(event);
  }
}
