import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  input,
  output,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DropdownModule } from 'primeng/dropdown';
import { ARGB_BLACK, argbToHex } from '../../services/report-canvas-data';

/** One entry of the colour dropdown. `argb` is the persisted value; `hex` is display only. */
export interface NamedColorOption {
  name: string;
  argb: number;
  hex: string;
  custom?: boolean;
}

/** Signed 32-bit ARGB (opaque) from a 24-bit RGB — `Color.ToArgb()` for an alpha-255 colour. */
const opaqueArgb = (rgb: number): number => (0xff000000 + rgb) | 0; // eslint-disable-line no-bitwise

/**
 * The colours legacy's colour control offers. Legacy picks a report colour through `System.Windows.Forms.FontDialog`
 * with `ShowColor = True` (`SQLReporting/ReportItemProperties.vb:2869-2872`, `PageLayout.vb`); that dialog's colour
 * combo lists exactly these sixteen, each as a swatch plus its name, in this order. All sixteen are
 * `System.Drawing.KnownColor` members with these ARGB values, so the names match what `ColorTranslator` /
 * `KnownColor` report. A platform constant of legacy's control, not reference data — which is why it is a constant
 * here rather than a server lookup (user decision 2026-09-28, D-10 / D-33).
 */
export const LEGACY_FONT_DIALOG_COLORS: readonly NamedColorOption[] = [
  ['Black', 0x000000],
  ['Maroon', 0x800000],
  ['Green', 0x008000],
  ['Olive', 0x808000],
  ['Navy', 0x000080],
  ['Purple', 0x800080],
  ['Teal', 0x008080],
  ['Gray', 0x808080],
  ['Silver', 0xc0c0c0],
  ['Red', 0xff0000],
  ['Lime', 0x00ff00],
  ['Yellow', 0xffff00],
  ['Blue', 0x0000ff],
  ['Fuchsia', 0xff00ff],
  ['Aqua', 0x00ffff],
  ['White', 0xffffff],
].map(([name, rgb]) => {
  const argb = opaqueArgb(rgb as number);
  return { name: name as string, argb, hex: argbToHex(argb) };
});

/**
 * The option list for a stored value: the sixteen named colours, plus — when the stored ARGB matches none of them —
 * one extra "Custom" entry carrying that exact value, so it loads, displays and echoes back unchanged. It is never
 * snapped to the nearest name (D-33: legacy's `FontDialog` allows any colour).
 */
export const colorOptionsFor = (storedArgb: number | null | undefined): NamedColorOption[] => {
  const value = storedArgb ?? ARGB_BLACK;
  if (LEGACY_FONT_DIALOG_COLORS.some((option) => option.argb === value)) {
    return [...LEGACY_FONT_DIALOG_COLORS];
  }
  return [...LEGACY_FONT_DIALOG_COLORS, { name: `Custom (${argbToHex(value)})`, argb: value, hex: argbToHex(value), custom: true }];
};

/**
 * Named-colour dropdown with a swatch per entry (user decision 2026-09-28, D-10 / D-33).
 *
 * Built on PrimeNG `p-dropdown` with an item template — a `component` divergence from Alloy: `sympl-dropdown`'s
 * value options (`ISymplDropdownValueOption`, Alloy 1.47.0) carry no per-item template, so they cannot draw the
 * swatch. `p-dropdown` is a catalogued component (`common-components.md`, PrimeNG) already used with `pTemplate` in
 * this repo (`user-fields-definition.component.html:40`).
 *
 * Emits the ARGB integer only when the user picks an entry; the stored value is never rewritten on load.
 */
@Component({
  selector: 'cm-app-rde-color-select',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, DropdownModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './color-select.component.html',
  styleUrl: './color-select.component.scss',
})
export class ColorSelectComponent {
  /** The stored ARGB value. */
  readonly value = input<number | null | undefined>(ARGB_BLACK);
  readonly label = input<string>('Color');
  readonly inputId = input<string>('rdeColorSelect');
  readonly disabled = input<boolean>(false);
  readonly testId = input<string>('');

  /** The chosen ARGB. */
  readonly valueChange = output<number>();

  readonly options = computed(() => colorOptionsFor(this.value()));
  readonly selected = computed(() => this.options().find((option) => option.argb === (this.value() ?? ARGB_BLACK)));

  onChange(option: NamedColorOption): void {
    if (option && option.argb !== this.value()) {
      this.valueChange.emit(option.argb);
    }
  }
}
