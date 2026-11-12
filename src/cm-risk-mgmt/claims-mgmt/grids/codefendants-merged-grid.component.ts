import { Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges, ChangeDetectionStrategy } from '@angular/core';
import { AbstractControl, ReactiveFormsModule, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { TableModule } from 'primeng/table';
import { MenuModule } from 'primeng/menu';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import {
  confirmDeleteRow,
  hiddenInvalidRowMessage,
  revalidateRow,
  showUnresolvedErrorsModal,
} from 'src/cm-core/classes/grid-messages';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CodefendantsMergedGridTestIds } from './codefendants-merged-grid.testids';

/** Defendant type discriminator for the merged Co-Defendants grid. */
export type DefendantType = 'Provider' | 'Other';

/** A single merged co-defendant row descriptor combining the two backing arrays. */
export interface MergedDefendantRow {
  type: DefendantType;
  arrayName: 'DefendantsProvider' | 'DefendantsOther';
  index: number;
  group: UntypedFormGroup;
}

/** Merged Co-Defendants accordion grid (D4). Providers and Others are stored in two separate
 * backend arrays (`DefendantsProvider` uses dictionary fields `ProvDef*`; `DefendantsOther` uses
 * a free-text `OtherDefendant` + `OthDef*`), but the Figma design presents them as ONE grid with a
 * `Defendant Type` column. This component renders both arrays as a single expandable-row grid and adds
 * rows to the correct array via a split "Add" button. Per-row Notes live in the expanded row.
 */
@Component({
  standalone: true,
  selector: 'cm-claims-codefendants-merged-grid',
  templateUrl: './codefendants-merged-grid.component.html',
  styleUrls: ['./grids.scss'],
  imports: [CommonModule, ReactiveFormsModule, TableModule, MenuModule, CmCoreModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ClaimsCoDefendantsMergedGridComponent implements OnDestroy, OnChanges {
  readonly testIds: Readonly<Record<string, string>> = CodefendantsMergedGridTestIds;

  @Input() providerRows: UntypedFormArray;
  @Input() otherRows: UntypedFormArray;
  @Input() isInquiry: boolean;
  /** Singular entity label used in the disabled-Add hint text ("Resolve the highlighted {label}..."). */
  @Input() entityLabel = 'co-defendant';
  /** Parent's `submittedInvalid` flag, so required-field errors surface only after a save attempt. */
  @Input() submittedInvalid = false;
  /** True while the host tab is the active pill. Pass through `activeTabHeading === '<Heading>'` from
   * the page — a pill-navigation ARRIVAL re-surfaces a collapsed invalid row so it isn't hidden behind
   * the tab switch. Defaults false so this grid never auto-expands with no binding. */
  @Input() tabIsSelected = false;
  /** Secure flag for the Provider rows' Notes (CLAIMSMANAGEMENT_DEFENDANTSPROVIDER.NOTES). */
  @Input() secureProviderNotes = false;
  /** Secure flag for the Other rows' Notes (CLAIMSMANAGEMENT_DEFENDANTSOTHER.NOTES) — a separate
   * Secure Comment Maintenance entry even though the merged grid shows both as one "Notes" field. */
  @Input() secureOtherNotes = false;
  /** Whether the current user holds the ESCM (secure-comment override) permission. */
  @Input() secureOverride = false;

  @Output() addProvider = new EventEmitter<void>();
  @Output() addOther = new EventEmitter<void>();
  @Output() removeProvider = new EventEmitter<number>();
  @Output() removeOther = new EventEmitter<number>();
  @Output() duplicateProvider = new EventEmitter<number>();
  @Output() duplicateOther = new EventEmitter<number>();
  /** Emits when a Duplicate / Close / collapse was blocked because the row still holds invalid data.
   * See `ClaimsAccordionGridComponent.collapseAttempted`. */
  @Output() collapseAttempted = new EventEmitter<void>();

  /** Key of the currently expanded row (`Provider:0` / `Other:2`); '' when all collapsed. */
  expandedKey = '';

  /** Forces `required`-class messages to render on a row the user was just blocked from leaving.
   * See `ClaimsAccordionGridComponent.blockedRowErrors`. */
  blockedRowErrors = false;

  /** Options for the split "Add" button. */
  addOptions = [
    { key: 'Provider', text: 'Add Provider' },
    { key: 'Other', text: 'Add Other' },
  ];

  private fileFns = new Filefunctions();
  private attachModalRef: BsModalRef;
  /** Pending `requestAnimationFrame` handle from `revealExpandedRow()`. */
  private revealFrame: number;

  constructor(
    private modalService: BsModalService,
    private elementRef: ElementRef
  ) {}

  /** Cached `mergedRows` result + the inputs it was built from, so `[value]` on `p-table` gets a stable
   * array reference across change-detection ticks. A getter that returns a fresh array every read makes
   * `p-table` treat `value` as changed on every tick and re-run its internal diffing continuously,
   * hanging the page — the plain `<table>` this replaced didn't have that problem because `@for` tracked
   * by `keyFor(row)` rather than array identity. */
  private mergedRowsCache: MergedDefendantRow[] = [];
  private mergedRowsCacheKey = '';

  /** Combined, ordered view over both backing arrays (Providers first, then Others). */
  get mergedRows(): MergedDefendantRow[] {
    const key = `${this.providerRows?.length ?? 0}:${this.otherRows?.length ?? 0}`;
    if (key === this.mergedRowsCacheKey) {
      return this.mergedRowsCache;
    }
    const rows: MergedDefendantRow[] = [];
    (this.providerRows?.controls ?? []).forEach((g, index) =>
      rows.push({ type: 'Provider', arrayName: 'DefendantsProvider', index, group: g as UntypedFormGroup })
    );
    (this.otherRows?.controls ?? []).forEach((g, index) =>
      rows.push({ type: 'Other', arrayName: 'DefendantsOther', index, group: g as UntypedFormGroup })
    );
    this.mergedRowsCacheKey = key;
    this.mergedRowsCache = rows;
    return rows;
  }

  keyFor(row: MergedDefendantRow): string {
    return `${row.type}:${row.index}`;
  }

  /** Row-action menu shown by `sympl-quick-menu` on the collapsed row (see `common-components.md`),
   * per AB#1711218 — replaces the bare Delete icon so Duplicate is reachable without expanding. */
  get rowMenuItems() {
    return [
      { text: 'Duplicate row', icon: 'pi si-copy', key: 'Duplicate' },
      { text: 'Delete', icon: 'pi si-trash-2', key: 'Delete' },
    ];
  }

  onRowMenuSelected(menuItemKey: string, row: MergedDefendantRow): void {
    switch (menuItemKey) {
      case 'Duplicate':
        this.onDuplicate(row);
        return;
      case 'Delete':
        this.onRemove(row);
        return;
    }
  }

  /** The merged row currently open in the inline editor; null when every row is collapsed. */
  get expandedRow(): MergedDefendantRow | null {
    return this.mergedRows.find((r) => this.isExpanded(r)) ?? null;
  }

  /** True when the open editor row holds invalid data — gates Duplicate / Close / the chevron. */
  get expandedRowInvalid(): boolean {
    return !!this.expandedRow?.group?.invalid;
  }

  /** True when ANY row in EITHER backing array is invalid — gates the split "Add" button. Both arrays
   * count: the grid presents `DefendantsProvider` and `DefendantsOther` as a single grid, so one bad
   * Other row must block "Add Provider" too. */
  get gridInvalid(): boolean {
    return !!this.providerRows?.invalid || !!this.otherRows?.invalid;
  }

  /** True when Add is disabled but no editor is open — the offending row arrived invalid from the server.
   * See `ClaimsAccordionGridComponent.hasHiddenInvalidRow`. */
  get hasHiddenInvalidRow(): boolean {
    return this.gridInvalid && !this.expandedKey;
  }

  /** Hint text for the disabled-Add case; see `hiddenInvalidRowMessage` in grid-messages.ts. */
  get hiddenInvalidRowMessage(): string {
    return hiddenInvalidRowMessage(this.entityLabel);
  }

  /** Re-surfaces a collapsed invalid row when the host tab becomes active again — see
   * `ClaimsAccordionGridComponent.expandFirstInvalidRow`. No-op unless a row is actually
   * hidden-invalid. Reacts to `tabIsSelected` itself via `ngOnChanges` below. */
  expandFirstInvalidRow(): void {
    if (!this.hasHiddenInvalidRow) {
      return;
    }
    const invalidRow = this.mergedRows.find((r) => r.group?.invalid);
    if (invalidRow) {
      this.toggleRow(invalidRow);
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes?.tabIsSelected?.currentValue && !changes?.tabIsSelected?.isFirstChange()) {
      this.expandFirstInvalidRow();
    }
  }

  /** True when the cell control has an error worth showing (mirrors `ModuleComponent.hasError`).
   * `blockedRowErrors` is OR-ed in so a blocked row shows its mandatory-field messages immediately. */
  hasError(field: AbstractControl): boolean {
    return Utilities.hasError(field, this.submittedInvalid || this.blockedRowErrors);
  }

  /** Inline error message for a cell control (mirrors `ModuleComponent.validationError`). */
  validationError(field: AbstractControl, fieldLabel = ''): string | boolean {
    return Utilities.validationError(field, fieldLabel, this.submittedInvalid || this.blockedRowErrors);
  }

  /** Toggles the expanded row. A row holding invalid data can be neither collapsed nor swapped for
   * another row — Delete is the escape hatch and is never disabled. */
  toggleRow(row: MergedDefendantRow): void {
    if (this.blockRowExit()) {
      return;
    }
    const key = this.keyFor(row);
    this.expandedKey = this.expandedKey === key ? '' : key;
  }

  /** Revalidates the open row and, if still invalid, surfaces its errors, tells the user why they are
   * stuck, and reports that the caller should abort.
   * @return true when the pending action must be blocked
   */
  private blockRowExit(row: AbstractControl = this.expandedRow?.group): boolean {
    if (!revalidateRow(row)) {
      this.blockedRowErrors = false;
      return false;
    }
    this.blockedRowErrors = true;
    showUnresolvedErrorsModal(this.modalService);
    this.collapseAttempted.emit();
    return true;
  }

  isExpanded(row: MergedDefendantRow): boolean {
    return this.expandedKey === this.keyFor(row);
  }

  /** Read-only "Defendant" display value (dictionary Name for providers, text for others). */
  defendantName(row: MergedDefendantRow): string {
    if (row.type === 'Provider') {
      const providerVal = row.group.get('ProviderDefendant')?.value as { Name?: string };
      return providerVal?.Name || '—';
    }
    const otherVal = row.group.get('OtherDefendant')?.value as string;
    return otherVal || '—';
  }

  /** Read-only dictionary display value for a given prop on the row. */
  dictName(row: MergedDefendantRow, prop: string): string {
    const v = row.group.get(prop)?.value as { Name?: string };
    return v?.Name || '—';
  }

  /** Insurer / Attorney / Law Firm / Client Relationship control names differ by defendant type. */
  prop(row: MergedDefendantRow, field: 'Insurer' | 'Attorney' | 'LawFirm' | 'ClientRelationship'): string {
    const prefix = row.type === 'Provider' ? 'ProvDef' : 'OthDef';
    return `${prefix}${field}`;
  }

  onAddSelected(detail: unknown): void {
    const key = this.extractKey(detail);
    if (key === 'Other') {
      this.onAddOther();
    } else {
      this.onAddProvider();
    }
  }

  /** Adds a Provider row and opens it. Refuses while either backing array is invalid, or in inquiry mode
   * — the button is disabled for both, but the method refuses too so no call path slips past it. */
  onAddProvider(): void {
    if (this.isInquiry || this.gridInvalid) {
      return;
    }
    this.addProvider.emit();
    this.expandedKey = `Provider:${(this.providerRows?.length ?? 1) - 1}`;
    this.revealExpandedRow();
  }

  /** Adds an Other row and opens it. Same guard as `onAddProvider()`. */
  onAddOther(): void {
    if (this.isInquiry || this.gridInvalid) {
      return;
    }
    this.addOther.emit();
    this.expandedKey = `Other:${(this.otherRows?.length ?? 1) - 1}`;
    this.revealExpandedRow();
  }

  /** Duplicates the row and opens the copy. Refuses an invalid source so bad data is never cloned and
   * the editor is never re-pointed at a row the parent refused to create. */
  onDuplicate(row: MergedDefendantRow): void {
    if (this.isInquiry || this.blockRowExit(row?.group)) {
      return;
    }
    if (row.type === 'Provider') {
      this.duplicateProvider.emit(row.index);
    } else {
      this.duplicateOther.emit(row.index);
    }
    this.expandedKey = `${row.type}:${row.index + 1}`;
    this.revealExpandedRow();
  }

  /** Scrolls the freshly expanded row into view and focuses its first editable control.
   * Shared with `ClaimsAccordionGridComponent` via `Utilities.revealExpandedAccordionRow`.
   * The handle is retained so a pending frame is cancelled if the component is destroyed first.
   */
  private revealExpandedRow(): void {
    cancelAnimationFrame(this.revealFrame);
    this.revealFrame = Utilities.revealExpandedAccordionRow(this.elementRef);
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.revealFrame);
  }

  /** Confirms with the shared "Delete <entity>?" modal (parity with Certification / AB#1710186's WC fix)
   * before removing the row. Never gated on validity — Delete is the escape hatch out of a row the
   * containment guards won't let the user leave; the confirm step only guards against an accidental click. */
  onRemove(row: MergedDefendantRow): void {
    confirmDeleteRow(this.modalService, this.entityLabel).subscribe((confirmed) => {
      if (!confirmed) {
        return;
      }
      if (row.type === 'Provider') {
        this.removeProvider.emit(row.index);
      } else {
        this.removeOther.emit(row.index);
      }
      this.expandedKey = '';
      this.blockedRowErrors = false;
    });
  }

  fileCount(row: MergedDefendantRow): number {
    return this.fileFns.CountFiles(row.group);
  }

  attachFiles(row: MergedDefendantRow): void {
    this.fileFns.AttachFile(row.group, this.attachModalRef, this.isInquiry, 'Co-Defendants', this.modalService, ['Files']);
  }

  /** Extracts a string key from the heterogeneous sympl-split-button `(selected)` event detail. */
  private extractKey(detail: unknown): string {
    if (typeof detail === 'string') {
      return detail;
    }
    const d = detail as { key?: string; value?: string };
    return d?.key ?? d?.value ?? 'Provider';
  }
}
