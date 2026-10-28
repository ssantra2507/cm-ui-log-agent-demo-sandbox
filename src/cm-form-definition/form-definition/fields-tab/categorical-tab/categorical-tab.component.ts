import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  ElementRef,
  Input,
  NgZone,
  OnInit,
  ViewChild,
  ViewEncapsulation,
  inject,
} from '@angular/core';
import { AbstractControl, FormArray, FormBuilder, FormGroup } from '@angular/forms';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { CategoricalTabTestIds } from './categorical-tab.testids';

@Component({
  standalone: false,
  selector: 'cm-app-categorical-tab',
  templateUrl: './categorical-tab.component.html',
  styleUrls: ['./categorical-tab.component.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategoricalTabComponent implements OnInit {
  readonly testIds: Readonly<Record<string, string>> = CategoricalTabTestIds;


  @Input() definitionGridData;
  @Input() isInquiryMode: boolean;

  protected isTabDevice: boolean = false;
  public categoricalTab: FormArray;
  public categoricalContextList: Array<{}> = []; // This will hold conext menu items list based on row
  protected addedNewRow: boolean = false;
  protected newRowAdded: boolean = false;
  protected selectedField;
  private workId;
  public lookUpID;
  protected dragging = false;

  /**
   * Row reordering, in the style of the Fields v2 grid (DevExtreme `dropFeedbackMode: 'push'`): while a row
   * is dragged the rows it passes slide aside to open its landing slot, and the FormArray only moves on
   * drop. Native drag-and-drop rather than PrimeNG's `pReorderableRow`, which draws a drop line instead of
   * pushing rows, and reorders `FormArray.controls` in place behind the FormArray's back.
   */
  @ViewChild('rowsHost', { static: true }) private rowsHost: ElementRef<HTMLElement>;
  /** Index of the dragged row, and the index it would land at if dropped now. */
  protected dragFrom: number | null = null;
  private dragTo: number | null = null;
  /** The body rows as they were laid out when the drag started. */
  private dragRows: HTMLElement[] = [];
  /** The drag image, created on the first drag (`setDragPreview`). */
  private dragPreview: HTMLElement | null = null;
  private readonly zone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);

  constructor(
    private cdRef: ChangeDetectorRef,
    private fieldTabService: FieldTabService,
    private formDefinitionService: FormDefinitionService,
    private fb: FormBuilder
  ) {
    this.isTabDevice = isIOSDevice();
  }

  ngOnInit(): void {
    let responseType = JSON.parse(sessionStorage?.getItem('MidasUser')) || {};
    this.lookUpID = `${responseType?.SessionID}.${this.fieldTabService?.workId}`;

    this.categoricalTab = this.definitionGridData?.get('CategoricalFields') as FormArray;
    if (!this.categoricalTab?.value?.length) {
      this.addRow();
    }
    this.listenForRowDragOver();
  }

  /**
   * `dragover` fires continuously while the pointer moves, so it is listened to outside Angular: it only
   * repositions rows through inline transforms and never needs a change-detection pass.
   */
  private listenForRowDragOver(): void {
    const host = this.rowsHost?.nativeElement;
    if (!host) {
      return;
    }
    const onDragOver = (event: DragEvent): void => this.onRowsDragOver(event);
    this.zone.runOutsideAngular(() => host.addEventListener('dragover', onDragOver));
    this.destroyRef.onDestroy(() => host.removeEventListener('dragover', onDragOver));
  }

  onRowDragStart(event: DragEvent, row: AbstractControl, index: number): void {
    if (this.isLockedByInvalidRow(row) || !event?.dataTransfer) {
      event?.preventDefault();
      return;
    }
    this.dragFrom = this.dragTo = index;
    this.dragRows = this.bodyRows();
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text', ''); // Firefox will not start a drag without data.
    this.setDragPreview(event, row);
    this.dragging = true;
  }

  onRowsDragOver(event: DragEvent): void {
    if (this.dragFrom === null) {
      return;
    }
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
    if (this.dragRows.some((tr) => !tr.isConnected) && !this.refreshDragRows()) {
      return;
    }
    const to = this.dropIndexAt(event.clientY);
    if (to !== this.dragTo) {
      this.dragTo = to;
      this.shiftRows();
    }
  }

  onRowsDrop(event: DragEvent): void {
    if (this.dragFrom === null) {
      return;
    }
    // Also stops a cell input from taking the drag's (empty) text payload as a drop.
    event.preventDefault();
    const from = this.dragFrom;
    const to = this.dragTo;
    this.endDrag();
    if (to !== null && to !== from) {
      const control = this.categoricalTab.at(from);
      this.categoricalTab.removeAt(from);
      this.categoricalTab.insert(to, control);
      this.categoricalTab.markAsDirty();
      this.selectedField = control;
    }
    this.cdRef?.detectChanges();
  }

  /** Runs after `drop`, and on its own when the row is let go outside the table — the move is abandoned. */
  onRowDragEnd(): void {
    if (this.dragFrom === null) {
      return;
    }
    this.endDrag();
    this.cdRef?.detectChanges();
  }

  private bodyRows(): HTMLElement[] {
    return Array.from(this.rowsHost?.nativeElement?.querySelectorAll<HTMLElement>('.p-datatable-tbody > tr') ?? []);
  }

  /**
   * The table re-rendered mid-drag and replaced the rows captured at dragstart: pick up the live ones and
   * re-apply the shift to them. If the row count changed too, the indices no longer describe the same rows,
   * so the drag is abandoned — the drop becomes a no-op. Returns whether the drag is still on.
   */
  private refreshDragRows(): boolean {
    const rows = this.bodyRows();
    if (rows.length !== this.dragRows.length) {
      this.endDrag();
      this.cdRef?.detectChanges();
      return false;
    }
    this.dragRows = rows;
    this.shiftRows();
    return true;
  }

  /**
   * The landing index: how many of the *other* rows sit above the pointer. Measured from layout offsets,
   * which the shift transforms do not move, so rows sliding aside never feed back into the result.
   */
  private dropIndexAt(clientY: number): number {
    return this.dragRows.filter((tr, i) => {
      if (i === this.dragFrom) {
        return false;
      }
      const top = (tr.offsetParent?.getBoundingClientRect()?.top ?? 0) + tr.offsetTop;
      return clientY > top + tr.offsetHeight / 2;
    }).length;
  }

  /**
   * Slide the rows between the start and landing slots by the dragged row's height; the dragged row follows.
   * With no drag on there is nothing to shift (`endDrag` has already cleared the transforms), and returning
   * narrows both indices to `number` for the comparisons below.
   */
  private shiftRows(): void {
    const from = this.dragFrom;
    const to = this.dragTo;
    if (from === null || to === null) {
      return;
    }
    const height = this.dragRows[from]?.offsetHeight ?? 0;
    let sourceShift = 0;
    this.dragRows.forEach((tr, i) => {
      if (i === from) {
        return;
      }
      let shift = 0;
      if (from < to && i > from && i <= to) {
        shift = -height;
        sourceShift += tr.offsetHeight;
      } else if (from > to && i >= to && i < from) {
        shift = height;
        sourceShift -= tr.offsetHeight;
      }
      this.translateRow(tr, shift);
    });
    this.translateRow(this.dragRows[from], sourceShift);
  }

  private translateRow(tr: HTMLElement | undefined, shift: number): void {
    if (tr) {
      tr.style.transition = 'transform 0.2s ease';
      tr.style.transform = shift ? `translateY(${shift}px)` : '';
    }
  }

  /** Clearing the transition with the transform snaps the rows back, so the re-rendered order does not animate. */
  private endDrag(): void {
    // The live rows too, in case a re-render since the last `dragover` left the cached ones detached.
    new Set([...this.dragRows, ...this.bodyRows()]).forEach((tr) => {
      tr.style.transition = '';
      tr.style.transform = '';
    });
    this.dragRows = [];
    this.dragFrom = this.dragTo = null;
    this.dragging = false;
  }

  /**
   * The drag image: a small chip, as in Fields v2 (`FieldsTabV2Component.dragTemplate`), instead of the
   * browser's snapshot of the grip. One element serves every drag and stays on `body` (off-screen, by the
   * stylesheet) until the component is destroyed: removing it right after `setDragImage` races browsers
   * that capture the image late, and a fresh element per drag piled up under rapid drags.
   */
  private setDragPreview(event: DragEvent, row: AbstractControl): void {
    const label =
      `${row?.get('DisplayValue')?.value ?? ''}`.trim() || `${row?.get('CodedValue')?.value ?? ''}`.trim() || 'Row';
    if (!this.dragPreview) {
      const preview = document.createElement('div');
      preview.className = 'categorical-tab__drag-preview';
      preview.setAttribute('aria-hidden', 'true');
      const grip = document.createElement('i');
      grip.className = 'si-grip-vertical si-sm';
      preview.appendChild(grip);
      preview.appendChild(document.createElement('span'));
      document.body.appendChild(preview);
      this.dragPreview = preview;
      this.destroyRef.onDestroy(() => preview.remove());
    }
    this.dragPreview.querySelector('span').textContent = label;
    event.dataTransfer.setDragImage(this.dragPreview, 0, 0);
  }

  validationError(validate: AbstractControl) {
    return Utilities?.validationError(validate);
  }

  /**
   * While any row holds a validation error, every *other* row is locked — read-only, not draggable and not
   * deletable — and Add Row and Duplicate row are off, matching `FieldsTabV2Component.lockingRows`. The
   * invalid rows themselves stay editable, draggable and deletable, since that is how their errors go away.
   */
  hasInvalidRow(): boolean {
    return !!this.categoricalTab?.controls?.some((row) => row.invalid);
  }

  /** Whether `row` is locked because a *different* row holds a validation error (see `hasInvalidRow`). */
  isLockedByInvalidRow(row: AbstractControl): boolean {
    return !row?.invalid && this.hasInvalidRow();
  }

  get CategoricalGroup(): FormArray {
    return this.definitionGridData?.get('CategoricalFields') as FormArray;
  }

  public addRow() {
    // The button is disabled while a row is invalid; this catches a click that beat the binding.
    if (this.hasInvalidRow()) {
      return;
    }
    this.categoricalTab?.push(this.createRow());
  }

  private createRow(): FormGroup {
    const newRow = this.fieldTabService?.getCategoricalGroup({});
    this.assignNextIdentifier(newRow);
    return newRow;
  }

  /** Values the hidden `Identifier` the way legacy `GetNextCategoricalID` does — Cache never allocates it. */
  private assignNextIdentifier(row: FormGroup): void {
    row?.get('Identifier')?.setValue(this.formDefinitionService?.nextOptionId(this.categoricalTab?.getRawValue(), 'Identifier'));
  }

  generateUniqueFieldID() {
    return this.formDefinitionService?.ReturnMax(this.categoricalTab?.value);
  }

  onHeaderMenu(menuItemKey, index: number): void {
    // The menu already disables these items; this catches a menu opened before the error appeared.
    if (this.isActionLocked(menuItemKey?.detail, this.categoricalTab?.at(index))) {
      return;
    }
    switch (menuItemKey?.detail) {
      case 'CloneRow':
        this.cloneRow(index);
        break;
      case 'Delete':
        this.deleteRow(index);
        break;
    }
    return;
  }

  cloneRow(index: number) {
    const selectedRow = this.categoricalTab?.at(index) as FormGroup;
    const clonedRow = this.fb?.group(selectedRow?.value);
    // The copy is a new option, so it takes a new id rather than sharing its source's.
    this.assignNextIdentifier(clonedRow);
    this.categoricalTab?.insert(index + 1, clonedRow);
    this.cdRef?.detectChanges();
  }

  deleteRow(index: number) {
    this.categoricalTab?.removeAt(index);
    this.cdRef?.detectChanges();
  }

  setHeaderItems(categoricalGridData) {
    this.categoricalContextList = this.fieldTabService
      ?.setCategoricalMenuItems(categoricalGridData)
      ?.map((item) => (this.isActionLocked(item?.key, categoricalGridData) ? { ...item, disabled: true } : item));
    this.cdRef?.detectChanges();
  }

  /**
   * The row-menu restriction while a row holds a validation error, matching Fields v2: Duplicate row is off
   * on every row, and Delete row on every row but the invalid ones. Behind both the disabled menu items
   * (`setHeaderItems`) and the click guard in `onHeaderMenu`, so the two cannot disagree.
   */
  private isActionLocked(key: string, row: AbstractControl): boolean {
    return (key === 'CloneRow' && this.hasInvalidRow()) || (key === 'Delete' && this.isLockedByInvalidRow(row));
  }
}
