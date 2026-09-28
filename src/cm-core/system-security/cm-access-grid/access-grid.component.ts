import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, Output, computed, signal } from '@angular/core';
import { TableModule } from 'primeng/table';
import {
  readCheckedDetail,
  readScalarDetail,
} from 'src/cm-core/system-security/cm-permission-access-grid/permission-access-grid.component';
import { UserDefinitionLookupItem } from 'src/cm-model/user-definition';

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

  /** Placeholder for the search box. */
  @Input() searchPlaceholder = 'Search';

  /**
   * Some of these lists have no legacy "All" flag at all (Indicators, Focus, E-mail Groups, Reviewer
   * Restrictions). Setting this false hides the toggle rather than inventing a flag with nowhere to
   * persist — a header checkbox whose state cannot be saved is worse than no header checkbox.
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

  @Input() testId = '';

  @Output() selectedOIDsChange = new EventEmitter<number[]>();
  @Output() allSelectedChange = new EventEmitter<boolean>();
  /** Emitted when the "+ Add [items]" button is clicked (empty state). */
  @Output() addClick = new EventEmitter<void>();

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
   * True when at least one item is selected. Used to toggle between the "+ Add" button (empty state)
   * and the search box (populated state).
   */
  protected readonly hasSelectedItems = computed(() => this.selection().size > 0);

  protected isChecked(oid: number): boolean {
    return this.selection().has(oid);
  }

  protected onSearch(event: Event | CustomEvent): void {
    this.search.set(this.readScalar(event) ?? '');
  }

  protected toggleRow(oid: number, event: Event | CustomEvent): void {
    if (this.disabled) {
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
   * The header toggle sets the flag AND the row selection together. The flag alone is what legacy
   * persists, but leaving the rows unchecked underneath it would show the user a state the record is
   * not in.
   */
  protected toggleAll(event: Event | CustomEvent): void {
    if (this.disabled) {
      return;
    }
    const checked = this.readChecked(event);
    this.allSelected = checked;
    this.allSelectedChange.emit(checked);

    const next = checked ? new Set(this.allItems().map((item) => item.OID)) : new Set<number>();
    this.selection.set(next);
    this.selectedOIDsChange.emit(Array.from(next));
  }

  protected onAddClick(): void {
    this.addClick.emit();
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
