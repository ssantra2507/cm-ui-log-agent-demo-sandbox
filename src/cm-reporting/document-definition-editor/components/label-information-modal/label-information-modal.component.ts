import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components/dist/types/model/SymplDropdownOption.model';
import { ReporTrackDocumentLabel } from 'projects/cm-midas-api/model/reporTrackDocumentLabel';
import { LabelInformationModalTestIds } from './label-information-modal.testids';

/** Page sizes offered for a label sheet, verbatim (`LabelInformation.Designer.vb:386`). */
export const LABEL_PAGE_SIZES: readonly string[] = [
  'Letter (8.5 x 11 in)',
  'Letter Landscape (11 x 8.5 in)',
  'A4 (21 x 29.7 cm)',
  'A4 Landscape (29.7 x 21 cm)',
  'A5 (14.8 x 21 cm)',
  'A5 Landscape (21 x 14.8 cm)',
  'B5 (18.2 x 25.7 cm)',
  'Mini (4.25 x 5 in)',
  'Vertical Half Sheet (4.25 x 10 in)',
  'Vertical Half Sheet Landscape (10 x 4.25 in)',
  'Hagaki (10 x 14.8 cm)',
  'Hagaki Landscape (14.8 x 10 cm)',
  'B4 JIS (25.7 x 36.4 cm)',
];

/** Product a user-defined label is filed under (`LabelInformation.vb:366`, `:374`). */
export const CUSTOM_LABEL_PRODUCT = 'Custom Labels';

/** The numeric label members, in the legacy dialog's order; integers are the two counts (`LabelInformation.Designer.vb:170-367`). */
export type LabelNumberField = 'TopMargin' | 'SideMargin' | 'Height' | 'Width' | 'VerticalPitch' | 'HorizontalPitch' | 'NumberAcross' | 'NumberDown';

export const LABEL_NUMBER_FIELDS: readonly { key: LabelNumberField; label: string; integer: boolean }[] = [
  { key: 'TopMargin', label: 'Top Margin', integer: false },
  { key: 'SideMargin', label: 'Side Margin', integer: false },
  { key: 'Height', label: 'Label Height', integer: false },
  { key: 'Width', label: 'Label Width', integer: false },
  { key: 'VerticalPitch', label: 'Vertical Pitch', integer: false },
  { key: 'HorizontalPitch', label: 'Horizontal Pitch', integer: false },
  { key: 'NumberAcross', label: 'Number Across', integer: true },
  { key: 'NumberDown', label: 'Number Down', integer: true },
];

/** "Label Information" / "New Label Entry" (`Reporting/LabelInformation.vb`); editing a Details value makes a new custom label (`:395-445`). */
@Component({
  selector: 'cm-app-dde-label-information-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './label-information-modal.component.html',
  styleUrl: './label-information-modal.component.scss',
})
export class LabelInformationModalComponent implements OnInit, OnDestroy {
  readonly testIds = LabelInformationModalTestIds;
  readonly numberFields = LABEL_NUMBER_FIELDS;
  readonly pageSizeOptions: ISymplDropdownOption[] = LABEL_PAGE_SIZES.map((p) => ({ key: p, text: p }));

  // ---- initialState
  /** The label shown; New Label passes a copy of the chosen label (`LabelOptions.vb:90-94`). */
  label: ReporTrackDocumentLabel | null = null;
  /** True for New Label (`LabelOptions.vb:92-95`); Details passes false. */
  isNew = false;
  /** Every label name in the catalogue, custom included — the duplicate check (`LabelInformation.vb:287-318`). */
  existingNames: string[] = [];
  readOnly = false;

  /** Emits the custom label to persist; never on Close. */
  readonly saved = new EventEmitter<ReporTrackDocumentLabel>();

  readonly working = signal<ReporTrackDocumentLabel>({});
  readonly editable = signal(false);
  readonly submitted = signal(false);
  readonly title = computed(() => (this.editable() ? 'New Label Entry' : 'Label Information'));

  readonly nameError = computed(() => {
    if (!this.submitted() || !this.editable()) {
      return '';
    }
    const name = (this.working().Name ?? '').trim();
    if (!name) {
      return 'Required';
    }
    const taken = (this.existingNames ?? []).some((n) => (n ?? '').toUpperCase() === name.toUpperCase());
    return taken ? `A label is already defined with the name ${name}.` : '';
  });

  /** Simple scaled preview: the top-left 2 x 2 cells (`LabelInformation.vb:217-286`). */
  readonly preview = computed(() => {
    const l = this.working();
    const across = Math.min(2, Math.max(1, l.NumberAcross ?? 1));
    const down = Math.min(2, Math.max(1, l.NumberDown ?? 1));
    const width = (l.SideMargin ?? 0) + (l.HorizontalPitch ?? 0) * (across - 1) + (l.Width ?? 0) + 0.25;
    const height = (l.TopMargin ?? 0) + (l.VerticalPitch ?? 0) * (down - 1) + (l.Height ?? 0) + 0.25;
    const scale = 180 / Math.max(width, height, 0.1);
    const cells: { x: number; y: number; w: number; h: number }[] = [];
    for (let r = 0; r < down; r++) {
      for (let c = 0; c < across; c++) {
        cells.push({
          x: ((l.SideMargin ?? 0) + c * (l.HorizontalPitch ?? 0)) * scale,
          y: ((l.TopMargin ?? 0) + r * (l.VerticalPitch ?? 0)) * scale,
          w: (l.Width ?? 0) * scale,
          h: (l.Height ?? 0) * scale,
        });
      }
    }
    return { width: width * scale, height: height * scale, cells };
  });

  constructor(public bsModalRef: BsModalRef) {}

  ngOnInit(): void {
    const copy: ReporTrackDocumentLabel = { ...(this.label ?? {}) };
    if (this.isNew) {
      copy.Name = '';
      copy.IsCustom = true;
    }
    this.working.set(copy);
    this.editable.set(this.isNew && !this.readOnly);
  }

  ngOnDestroy(): void {
    this.saved.complete();
  }

  /** Number text "0.0#" as legacy shows it (`LabelInformation.vb:84-96`). */
  numberValue(key: LabelNumberField): number {
    return Number(this.working()[key] ?? 0);
  }

  /** Editing a value on Details turns the dialog into New Label Entry (`LabelInformation.vb:436-443`). */
  private becomeNew(): void {
    if (!this.editable()) {
      this.editable.set(true);
      this.working.update((l) => ({ ...l, Name: '' }));
    }
  }

  onName(event: Event): void {
    const name = String((event as CustomEvent<string>).detail ?? '');
    // A named user label is always custom (`LabelInformation.vb:356-378`).
    this.working.update((l) => ({ ...l, Name: name, IsCustom: true, Type: 'Custom', ProductName: CUSTOM_LABEL_PRODUCT }));
  }

  onNumber(field: { key: LabelNumberField; integer: boolean }, event: Event): void {
    if (this.readOnly) {
      return;
    }
    const raw = (event as CustomEvent<number>).detail;
    // Empty becomes 0 (`LabelInformation.vb:420-423`); counts are integers (`LabelInformation.vb:120-150`).
    let value = raw === null || raw === undefined || Number.isNaN(Number(raw)) ? 0 : Math.max(0, Number(raw));
    if (field.integer) {
      value = Math.round(value);
    }
    if (value === this.numberValue(field.key)) {
      return;
    }
    this.becomeNew();
    this.working.update((l) => ({ ...l, [field.key]: value }));
  }

  onPageSize(event: Event): void {
    const value = String((event as CustomEvent<string>).detail ?? '');
    if (this.readOnly || !value || value === this.working().PageSize) {
      return;
    }
    this.becomeNew();
    this.working.update((l) => ({ ...l, PageSize: value }));
  }

  ok(): void {
    if (this.readOnly || !this.editable()) {
      return;
    }
    this.submitted.set(true);
    if (this.nameError()) {
      return;
    }
    const name = (this.working().Name ?? '').trim();
    this.saved.emit({ ...this.working(), Name: name, IsCustom: true, Type: 'Custom', ProductName: CUSTOM_LABEL_PRODUCT });
    this.bsModalRef.hide();
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
