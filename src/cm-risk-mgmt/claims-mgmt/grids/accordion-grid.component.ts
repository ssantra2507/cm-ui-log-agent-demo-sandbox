import { Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges, ChangeDetectionStrategy } from '@angular/core';
import { AbstractControl, ReactiveFormsModule, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { TableModule } from 'primeng/table';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import {
  confirmDeleteRow,
  hiddenInvalidRowMessage,
  revalidateRow,
  showUnresolvedErrorsModal,
} from 'src/cm-core/classes/grid-messages';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { AccordionGridTestIds } from './accordion-grid.testids';

/** Column definition for the generic Claims Management accordion grid.
 * `type` drives both the collapsed read-only rendering and the expanded editor control.
 */
export interface ClaimsAccordionColumn {
  /** Form control name on each row group. */
  prop: string;
  /** Column / field label. */
  name: string;
  /** Editor type. */
  type: 'text' | 'currency' | 'date' | 'time' | 'dictionary' | 'comment';
  /** Dictionary id when type === 'dictionary'. */
  dictionary?: string;
  /** When false, the field is only shown inside the expanded editor (not as a collapsed column). */
  collapsed?: boolean;
  /** When true, the expanded editor spans the full row (used for comments / notes). */
  fullWidth?: boolean;
  /** Marks the column as legacy `Mandatory` (MGrid's bold-italic header / CheckMandatoryColumns), which
   * renders the `*` asterisk on both the column header and the expanded-editor label. The matching
   * validator lives on the row builder - this flag only drives the marker. */
  required?: boolean;
  /** For `type: 'comment'` — whether this comment field is secured in Secure Comment Maintenance.
   * Each comment field has its own entry (legacy derives it as `<ServerClasses class>.<field>`), so
   * this is per-column, not per-grid. The caller passes the resolved flag from the parent's fetch. */
  secure?: boolean;
}

/** Generic HCM-Certification-style expandable ("accordion") grid for Claims Management detail collections.
 * Collapsed rows are read-only (interpolated text only); clicking the chevron expands the row into an
 * edit sub-form with Delete / Duplicate / Close actions in the expanded header and an optional Attachments
 * button. The grid stays read-only until a row is expanded. Row add/duplicate/remove are delegated to the
 * parent (which owns the unified row-builder + FormArray), mirroring the certification grid's @Output pattern.
 */
@Component({
  standalone: true,
  selector: 'cm-claims-accordion-grid',
  templateUrl: './accordion-grid.component.html',
  styleUrls: ['./grids.scss'],
  imports: [CommonModule, ReactiveFormsModule, TableModule, CmCoreModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ClaimsAccordionGridComponent implements OnDestroy, OnChanges {
  readonly testIds: Readonly<Record<string, string>> = AccordionGridTestIds;

  /** Title displayed above the grid. Named `gridTitle`, not `title` — a bare `title="..."` attribute
   * binding also sets the native HTML `title` attribute on the host element, which the browser then
   * renders as a hover tooltip over the whole grid (AB#1711218 follow-up, 2026-08-05). */
  @Input() gridTitle: string;
  /** Typography class for the grid title. Standalone-tab section grids use the larger
   * `heading-small` (Header/Small, 20px); the Suit-Information sub-grids pass `heading-xsmall`
   * (Header/Extra Small, 16px) so they read as a lower tier beneath the section title. */
  @Input() headingClass = 'heading-small';
  /** The form array of row groups. */
  @Input() rows: UntypedFormArray;
  /** Column configuration (collapsed columns + expanded-only fields). */
  @Input() columns: ClaimsAccordionColumn[] = [];
  /** Read-only / inquiry mode. */
  @Input() isInquiry: boolean;
  /** Singular entity label used in the "Add …" button and the expanded header ("Add {label}"). */
  @Input() entityLabel = 'entry';
  /** Shows a Files/Attachments column + an Attachments button in the expanded row when true. */
  @Input() hasAttachments = false;
  /** Empty-state text shown when there are no rows. */
  @Input() emptyText = 'No records.';
  /** Parent's `submittedInvalid` flag, so required-field errors surface only after a save attempt. */
  @Input() submittedInvalid = false;
  /** True while the host tab is the active pill. Pass through `activeTabHeading === '<Heading>'` from
   * the page — a pill-navigation ARRIVAL re-surfaces a collapsed invalid row so it isn't hidden behind
   * the tab switch. Defaults false so a grid with no binding never auto-expands. */
  @Input() tabIsSelected = false;
  /** Whether the current user holds the ESCM (secure-comment override) permission. Applies to every
   * secured comment column in this grid. */
  @Input() secureOverride = false;

  /** Emits when the user adds a row (parent builds and appends it). */
  @Output() addRow = new EventEmitter<void>();
  /** Emits the row index when the user removes a row. */
  @Output() removeRow = new EventEmitter<number>();
  /** Emits the row index when the user duplicates a row. */
  @Output() duplicateRow = new EventEmitter<number>();
  /** Emits when a Duplicate / Close / collapse was blocked because the row still holds invalid data.
   * The grid already raises the shared "Unresolved errors" modal itself; this exists so a parent can add
   * its own follow-through (the way `avoidable-denied.component.ts` `attemptCollapse()` also calls
   * `processInvalidSave` and re-opens the offending section). No consumer wires it today. */
  @Output() collapseAttempted = new EventEmitter<void>();

  /** Index of the currently expanded (editable) row; -1 when all rows are collapsed. */
  expandedIndex = -1;

  /** Forces `required`-class messages to render on a row the user was just blocked from leaving.
   * `Utilities.hasError` hides a lone `required`/`conditionallyRequired` error until `submittedInvalid`,
   * so without this a blocked row would show no message at all until the user attempted a save. */
  blockedRowErrors = false;

  private fileFns = new Filefunctions();
  private attachModalRef: BsModalRef;
  /** Pending `requestAnimationFrame` handle from `revealExpandedRow()`. */
  private revealFrame: number;

  constructor(
    private modalService: BsModalService,
    private elementRef: ElementRef
  ) {}

  /** Row-action menu shown by `sympl-quick-menu` on the collapsed row (see `common-components.md`),
   * per AB#1711218 — replaces the bare Delete icon so Duplicate is reachable without expanding. */
  get rowMenuItems() {
    return [
      { text: 'Duplicate row', icon: 'pi si-copy', key: 'Duplicate' },
      { text: 'Delete', icon: 'pi si-trash-2', key: 'Delete' },
    ];
  }

  onRowMenuSelected(menuItemKey: string, index: number): void {
    switch (menuItemKey) {
      case 'Duplicate':
        this.onDuplicate(index);
        return;
      case 'Delete':
        this.onRemove(index);
        return;
    }
  }

  /** Columns rendered as collapsed read-only cells (comments and expanded-only fields are excluded). */
  get collapsedColumns(): ClaimsAccordionColumn[] {
    return this.columns.filter((c) => c.collapsed !== false && c.type !== 'comment');
  }

  /** Total colspan for the expanded row / empty message (chevron + collapsed cols + attachments + actions). */
  get colspan(): number {
    return this.collapsedColumns.length + 2 + (this.hasAttachments ? 1 : 0);
  }

  asGroup(control: unknown): UntypedFormGroup {
    return control as UntypedFormGroup;
  }

  /** The row group currently open in the inline editor; null when every row is collapsed. */
  get expandedRow(): UntypedFormGroup | null {
    return this.expandedIndex >= 0 ? (this.rows?.at(this.expandedIndex) as UntypedFormGroup) : null;
  }

  /** True when the open editor row holds invalid data — gates Duplicate / Close / the chevron. */
  get expandedRowInvalid(): boolean {
    return !!this.expandedRow?.invalid;
  }

  /** True when ANY row in this grid is invalid — gates "Add …" only. Whole-array scope matches the
   * Avoidable/Denied entries grid and the certification grid, so the user can't stack fresh rows on top
   * of a known-bad one. */
  get gridInvalid(): boolean {
    return !!this.rows?.invalid;
  }

  /** True when Add is disabled but no editor is open — i.e. the offending row arrived invalid from the
   * server (legacy cache characters, an out-of-range date, a blank mandatory field). Drives the hint text
   * so a disabled Add is never unexplained; the row itself carries `.invalid-row`. */
  get hasHiddenInvalidRow(): boolean {
    return this.gridInvalid && this.expandedIndex < 0;
  }

  /** Hint text for the disabled-Add case; see `hiddenInvalidRowMessage` in grid-messages.ts. */
  get hiddenInvalidRowMessage(): string {
    return hiddenInvalidRowMessage(this.entityLabel);
  }

  /** Re-surfaces a collapsed invalid row when the host tab becomes active again — a grid's invalid
   * row must not stay hidden behind a tab switch. No-op unless a row is actually hidden-invalid, so
   * calling this on a clean grid or one already mid-edit is always safe. Reacts to `tabIsSelected`
   * itself (rather than each tab wiring a ViewChild + ngOnChanges) so every consumer gets this for free
   * just by binding `[tabIsSelected]="activeTabHeading === '<Heading>'"`. `isFirstChange()` keeps this
   * off the initial render / pill-restore path — only a genuine pill click re-expands. */
  expandFirstInvalidRow(): void {
    if (!this.hasHiddenInvalidRow) {
      return;
    }
    const invalidIndex = this.rows?.controls.findIndex((c) => c.invalid);
    if (invalidIndex >= 0) {
      this.toggleRow(invalidIndex);
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes?.tabIsSelected?.currentValue && !changes?.tabIsSelected?.isFirstChange()) {
      this.expandFirstInvalidRow();
    }
  }

  /** True when the cell control has an error worth showing (mirrors `ModuleComponent.hasError`).
   * `blockedRowErrors` is OR-ed in so a row the user was just stopped from leaving shows its
   * mandatory-field messages immediately, rather than only after a save attempt. */
  hasError(field: AbstractControl): boolean {
    return Utilities.hasError(field, this.submittedInvalid || this.blockedRowErrors);
  }

  /** Inline error message for a cell control (mirrors `ModuleComponent.validationError`). */
  validationError(field: AbstractControl, fieldLabel = ''): string | boolean {
    return Utilities.validationError(field, fieldLabel, this.submittedInvalid || this.blockedRowErrors);
  }

  /** Toggles the expanded row (single-open, like certification's rowExpandMode="single").
   * A row holding invalid data can be neither collapsed nor swapped for another row — the user stays in
   * it until it is fixed or deleted (Delete is the escape hatch and is never disabled). */
  toggleRow(index: number): void {
    if (this.blockRowExit()) {
      return;
    }
    this.expandedIndex = this.expandedIndex === index ? -1 : index;
  }

  /** Revalidates the open row and, if it is still invalid, surfaces its errors, tells the user why they
   * are stuck, and reports that the caller should abort.
   * @return true when the pending action must be blocked
   */
  private blockRowExit(row: AbstractControl = this.expandedRow): boolean {
    if (!revalidateRow(row)) {
      this.blockedRowErrors = false;
      return false;
    }
    this.blockedRowErrors = true;
    showUnresolvedErrorsModal(this.modalService);
    this.collapseAttempted.emit();
    return true;
  }

  /** Read-only display value for a collapsed cell. */
  displayValue(row: UntypedFormGroup, col: ClaimsAccordionColumn): string {
    const val = row?.get(col.prop)?.value as { Name?: string } | string;
    if (val == null || val === '') {
      return '—';
    }
    if (typeof val === 'object') {
      return val.Name || '—';
    }
    return val;
  }

  /** Adds a fresh row and opens it in the expanded editor state. Refuses while any row in the grid is
   * invalid, or in inquiry mode — the button is disabled for both, but the method refuses too so a
   * programmatic or keyboard-driven call can't slip past the binding. */
  onAdd(): void {
    if (this.isInquiry || this.gridInvalid) {
      return;
    }
    this.addRow.emit();
    this.expandedIndex = this.rows.length - 1;
    this.revealExpandedRow();
  }

  /** Duplicates the given row and opens the new copy in the expanded editor state. Refuses an invalid
   * source: the parent's `duplicateRow()` already bails, but the grid used to re-point `expandedIndex` to
   * `index + 1` regardless, leaving the editor on the wrong row (or past the end) after a refused clone. */
  onDuplicate(index: number): void {
    if (this.isInquiry || this.blockRowExit(this.rows?.at(index))) {
      return;
    }
    this.duplicateRow.emit(index);
    this.expandedIndex = index + 1;
    this.revealExpandedRow();
  }

  /** Scrolls the freshly expanded row into view and focuses its first editable control.
   * Shared with `ClaimsCoDefendantsMergedGridComponent` via `Utilities.revealExpandedAccordionRow`.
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
   * before removing a row and keeping the expanded index consistent. Never gated on validity — Delete is
   * the escape hatch out of a row the containment guards won't let the user leave; the confirm step only
   * guards against an accidental click. */
  onRemove(index: number): void {
    confirmDeleteRow(this.modalService, this.entityLabel).subscribe((confirmed) => {
      if (!confirmed) {
        return;
      }
      this.removeRow.emit(index);
      if (this.expandedIndex === index) {
        this.expandedIndex = -1;
      } else if (this.expandedIndex > index) {
        this.expandedIndex--;
      }
      this.blockedRowErrors = false;
    });
  }

  /** Number of attachments on a given row (drives the paperclip count). */
  fileCount(index: number): number {
    return this.fileFns.CountFiles(this.rows.at(index) as UntypedFormGroup);
  }

  /** Opens the attachment modal for the given row. */
  attachFiles(index: number): void {
    this.fileFns.AttachFile(
      this.rows.at(index) as UntypedFormGroup,
      this.attachModalRef,
      this.isInquiry,
      this.gridTitle,
      this.modalService,
      ['Files']
    );
  }
}
