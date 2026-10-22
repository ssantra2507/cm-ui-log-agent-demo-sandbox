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
    if (this.isDragLocked(row) || !event?.dataTransfer) {
      event?.preventDefault();
      return;
    }
    this.dragFrom = this.dragTo = index;
    this.dragRows = Array.from(
      this.rowsHost?.nativeElement?.querySelectorAll<HTMLElement>('.p-datatable-tbody > tr') ?? []
    );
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

  /** Slide the rows between the start and landing slots by the dragged row's height; the dragged row follows. */
  private shiftRows(): void {
    const from = this.dragFrom;
    const to = this.dragTo;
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
    this.dragRows.forEach((tr) => {
      tr.style.transition = '';
      tr.style.transform = '';
    });
    this.dragRows = [];
    this.dragFrom = this.dragTo = null;
    this.dragging = false;
  }

  /**
   * The drag image: a small chip, as in Fields v2 (`FieldsTabV2Component.dragTemplate`), instead of the
   * browser's snapshot of the grip. The browser captures it synchronously, so it only has to exist for
   * this call; the stylesheet keeps it off-screen meanwhile.
   */
  private setDragPreview(event: DragEvent, row: AbstractControl): void {
    const label =
      `${row?.get('DisplayValue')?.value ?? ''}`.trim() || `${row?.get('CodedValue')?.value ?? ''}`.trim() || 'Row';
    const preview = document.createElement('div');
    preview.className = 'categorical-tab__drag-preview';
    const grip = document.createElement('i');
    grip.className = 'si-grip-vertical si-sm';
    grip.setAttribute('aria-hidden', 'true');
    const text = document.createElement('span');
    text.textContent = label;
    preview.appendChild(grip);
    preview.appendChild(text);
    document.body.appendChild(preview);
    event.dataTransfer.setDragImage(preview, 0, 0);
    setTimeout(() => preview.remove());
  }

  validationError(validate: AbstractControl) {
    return Utilities?.validationError(validate);
  }

  /**
   * Whether `row` is locked from dragging because a *different* row holds a validation error. The
   * invalid rows themselves stay draggable, matching `FieldsTabV2Component.isLockedByInvalidRow`.
   */
  isDragLocked(row: AbstractControl): boolean {
    return !!this.categoricalTab?.controls?.some((other) => other !== row && other.invalid) && !row?.invalid;
  }

  get CategoricalGroup(): FormArray {
    return this.definitionGridData?.get('CategoricalFields') as FormArray;
  }

  public addRow() {
    this.categoricalTab?.push(this.createRow());
  }

  private createRow(): FormGroup {
    return this.fieldTabService?.getCategoricalGroup({});
  }

  generateUniqueFieldID() {
    return this.formDefinitionService?.ReturnMax(this.categoricalTab?.value);
  }

  onHeaderMenu(menuItemKey, index: number): void {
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
    this.categoricalTab?.insert(index + 1, clonedRow);
    this.cdRef?.detectChanges();
  }

  deleteRow(index: number) {
    this.categoricalTab?.removeAt(index);
    this.cdRef?.detectChanges();
  }

  /** Duplicate row is also off while any row holds a validation error, matching Fields v2. */
  setHeaderItems(categoricalGridData) {
    const hasError = !!this.categoricalTab?.controls?.some((row) => row.invalid);
    this.categoricalContextList = this.fieldTabService
      ?.setCategoricalMenuItems(categoricalGridData)
      ?.map((item) => (item?.key === 'CloneRow' && hasError ? { ...item, disabled: true } : item));
    this.cdRef?.detectChanges();
  }
}
