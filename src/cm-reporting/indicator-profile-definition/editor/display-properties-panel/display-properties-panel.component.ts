import { CommonModule } from '@angular/common';
import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  computed,
  signal,
} from '@angular/core';
import { ReactiveFormsModule, UntypedFormControl, UntypedFormGroup, Validators } from '@angular/forms';
import { ISymplRadioGroupOption } from '@symplr-ux/alloy-components';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import {
  DEFAULT_TEXT_COLOR,
  IndicatorFormatChange,
  MAX_FONT_SIZE,
  MIN_FONT_SIZE,
  decodeLegacyColor,
  formatFontSize,
  isBold,
  parseFontSize,
} from '../indicator-profile-format';

/**
 * Panel B — **Display properties** for one Indicators row (`D-5`), opened by a row click. Replaces legacy's
 * `IndicatorDisplayProperties` modal (a `PropertyGrid` over a copy of the row's `IndicatorFormat`, so Cancel is
 * non-destructive — mirrored here by editing a local copy and writing it back only on Apply).
 *
 * Every value edited here lands in a **hidden** legacy column — `LabelText`, `Color`, `FontName`, `FontStyle`,
 * `FontSize`, `FontScript`. This panel never writes the row itself: it emits the change and the editor shell
 * `setValue`s each member onto the row control the save payload reads (CF-018), in legacy's exact encodings
 * (`indicator-profile-format.ts`). A signal-only preview would render correctly and persist nothing.
 *
 * - `Label text` is editable only on a label row — legacy sets `IsLabel = (CellOIDValue = 0)` and makes the box
 *   read-only for a real indicator (`IndicatorDisplayProperties.vb:52-60`).
 * - `Text Color` (capital C, `D-18`) — a native colour input with its hex companion, the in-app precedent in
 *   `edit-title-modal.component.html` (no `cm-*`/`sympl-*` colour control exists).
 * - `Font size (pt)` 5-25 — `validNumber`, not `integer`: legacy's default font is **8.25pt**, so an integer rule
 *   would reject every untouched legacy row (the reverse-direction compatibility rule).
 */
@Component({
  selector: 'cm-ipd-display-properties-panel',
  standalone: true,
  templateUrl: './display-properties-panel.component.html',
  styleUrls: ['./display-properties-panel.component.scss'],
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class DisplayPropertiesPanelComponent implements OnChanges {
  /** The Indicators row being formatted. Read only — see the class doc. */
  @Input() row: UntypedFormGroup;
  @Input() isInquiry = false;

  @Output() readonly closePanel = new EventEmitter<void>();
  @Output() readonly apply = new EventEmitter<IndicatorFormatChange>();

  readonly weightOptions: ISymplRadioGroupOption[] = [
    { key: 'normal', text: 'Normal' } as ISymplRadioGroupOption,
    { key: 'bold', text: 'Bold' } as ISymplRadioGroupOption,
  ];
  readonly minSize = MIN_FONT_SIZE;
  readonly maxSize = MAX_FONT_SIZE;

  private readonly cv = new CMValidators();

  protected readonly form = new UntypedFormGroup({
    LabelText: new UntypedFormControl('', [this.cv.noInvalidCacheCharacters(), Validators.maxLength(80)]),
    Color: new UntypedFormControl(DEFAULT_TEXT_COLOR, [Validators.required, this.cv.hexCode()]),
    FontSize: new UntypedFormControl('', [Validators.required, this.cv.validNumber(MIN_FONT_SIZE, MAX_FONT_SIZE)]),
  });

  protected readonly weight = signal<'normal' | 'bold'>('normal');
  protected readonly isLabel = signal(false);
  /** Live preview values, so the swatch follows the inputs without touching the row. */
  protected readonly previewColor = signal(DEFAULT_TEXT_COLOR);
  protected readonly previewSize = signal(formatFontSize(8.25));
  protected readonly previewText = signal('');
  protected readonly previewStyle = computed(() => ({
    color: this.previewColor(),
    'font-weight': this.weight() === 'bold' ? '700' : '400',
    // pt -> px for the browser preview; the stored value stays in points, as legacy stores it.
    'font-size': `${Math.min(Math.max(Number.parseFloat(this.previewSize()) || 8.25, MIN_FONT_SIZE), MAX_FONT_SIZE) * (4 / 3)}px`,
  }));

  private initial = { color: DEFAULT_TEXT_COLOR, bold: false, size: 8.25 };

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.row || changes.isInquiry) {
      this.loadFromRow();
    }
  }

  protected onColorPicked(value: string): void {
    this.form.get('Color')?.setValue(`${value ?? ''}`.toLowerCase());
    this.form.get('Color')?.markAsTouched();
    this.previewColor.set(`${value ?? ''}`);
  }

  protected onColorTyped(): void {
    const value = `${this.form.get('Color')?.value ?? ''}`;
    if (this.form.get('Color')?.valid) {
      this.previewColor.set(value);
    }
  }

  protected onSizeTyped(): void {
    this.previewSize.set(`${this.form.get('FontSize')?.value ?? ''}`);
  }

  protected onLabelTyped(): void {
    this.previewText.set(`${this.form.get('LabelText')?.value ?? ''}`);
  }

  protected onWeight(event: CustomEvent<string>): void {
    this.weight.set(event?.detail === 'bold' ? 'bold' : 'normal');
  }

  protected showError(name: string): boolean {
    return !!Utilities.hasError(this.form.get(name), true);
  }

  protected errorText(name: string, label: string): string {
    return `${Utilities.validationError(this.form.get(name), label, true) || ''}`;
  }

  protected onApply(): void {
    if (this.isInquiry) {
      return;
    }
    this.form.markAllAsTouched();
    if (this.isLabel() && !`${this.form.get('LabelText')?.value ?? ''}`.trim()) {
      this.form.get('LabelText')?.setErrors({ required: true });
    }
    if (this.form.invalid) {
      return;
    }
    const color = `${this.form.get('Color')?.value ?? DEFAULT_TEXT_COLOR}`.toLowerCase();
    const size = Number.parseFloat(`${this.form.get('FontSize')?.value ?? ''}`);
    const bold = this.weight() === 'bold';
    this.apply.emit({
      labelText: `${this.form.get('LabelText')?.value ?? ''}`,
      color,
      colorChanged: color !== this.initial.color,
      bold,
      size,
      fontChanged: bold !== this.initial.bold || size !== this.initial.size,
    });
  }

  private loadFromRow(): void {
    const row = this.row;
    const label = row?.get('__isLabel')?.value === true;
    const color = decodeLegacyColor(row?.get('Color')?.value as string);
    const bold = isBold(row?.get('FontStyle')?.value as string);
    const size = parseFontSize(row?.get('FontSize')?.value as string);
    const text = label
      ? `${row?.get('LabelText')?.value ?? ''}`
      : `${row?.get('Indicator')?.value?.Name ?? ''}`;

    this.initial = { color, bold, size };
    this.isLabel.set(label);
    this.weight.set(bold ? 'bold' : 'normal');
    this.previewColor.set(color);
    this.previewSize.set(formatFontSize(size));
    this.previewText.set(text);
    this.form.reset({ LabelText: text, Color: color, FontSize: formatFontSize(size) }, { emitEvent: false });

    if (this.isInquiry) {
      this.form.disable({ emitEvent: false });
    } else {
      this.form.enable({ emitEvent: false });
      // A real indicator's text is its dictionary term — read-only here, as legacy makes it.
      if (!label) {
        this.form.get('LabelText')?.disable({ emitEvent: false });
      }
    }
  }
}
