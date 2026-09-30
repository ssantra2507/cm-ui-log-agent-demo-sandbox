import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components/dist/types/model/SymplDropdownOption.model';
import { ReporTrackReportItem } from 'projects/cm-midas-api/model/reporTrackReportItem';
import { ReportItemType } from '../../../../services/report-canvas-data';

/** `data-testid` constants. */
export const FieldPropertiesPopoverTestIds = {
  popover: 'rde-field-properties',
  close: 'rde-field-properties-close',
  displayName: 'rde-field-properties-display-name',
  family: 'rde-field-properties-family',
  size: 'rde-field-properties-size',
  error: 'rde-field-properties-error',
  cancel: 'rde-field-properties-cancel',
  apply: 'rde-field-properties-apply',
} as const;

/** The prototype's lists (`ReportCanvas.tsx` FONT_FAMILIES / FONT_SIZES); an item's stored value is always kept. */
const FONT_FAMILIES = ['Arial', 'Courier New', 'Georgia', 'Times New Roman', 'Trebuchet MS', 'Verdana'];
const FONT_SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24];

const POPOVER_WIDTH_PX = 272;
const GAP_PX = 6;
/** Room kept free under the popover for the footer action strip before it flips above its anchor. */
const FLIP_BELOW_PX = 320;

/**
 * Field properties as an overlay anchored to the toolbar's properties button (prototype CardPropertiesPanel) — replaces
 * the former dialog. Scope is the user's decision: Field / Type read-outs, Display name (Label and FreeText only — the
 * legacy rule, `ReporTrack.vb:5930`), Font family and Font size. Every other item setting is untouched by Apply, so
 * values already on the report survive. Escape, the ✕, Cancel and a click outside all close without applying.
 */
@Component({
  selector: 'cm-app-rde-field-properties-popover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './field-properties-popover.component.html',
  styleUrl: './field-properties-popover.component.scss',
  host: {
    '(document:mousedown)': 'onDocumentMouseDown($event)',
    '(document:keydown.escape)': 'closed.emit()',
  },
})
export class FieldPropertiesPopoverComponent {
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly item = input.required<ReporTrackReportItem>();
  /** The field a label / data item stands for — the "Field" read-out. */
  readonly fieldName = input<string>('');
  /** Viewport rect of the button that opened it. */
  readonly anchor = input.required<DOMRect>();
  readonly readOnly = input<boolean>(false);

  readonly applied = output<Partial<ReporTrackReportItem>>();
  readonly closed = output<void>();

  readonly testIds = FieldPropertiesPopoverTestIds;
  readonly displayName = signal('');
  readonly family = signal('');
  readonly size = signal(10);
  readonly errorMessage = signal('');

  readonly showDisplayName = computed(
    () => this.item()?.Type === ReportItemType.Label || this.item()?.Type === ReportItemType.FreeText
  );

  readonly typeLabel = computed(() => {
    switch (this.item()?.Type) {
      case ReportItemType.SqlDataField:
        return 'Data';
      case ReportItemType.FormulaField:
        return 'Formula';
      case ReportItemType.Label:
        return 'Label';
      case ReportItemType.FreeText:
        return 'Text';
      default:
        return 'Special';
    }
  });

  readonly familyOptions = computed<ISymplDropdownOption[]>(() => {
    const stored = (this.item()?.Font ?? '').trim();
    const names = stored && !FONT_FAMILIES.includes(stored) ? [...FONT_FAMILIES, stored] : FONT_FAMILIES;
    return names.map((name) => ({ key: name, text: name }));
  });

  readonly sizeOptions = computed<ISymplDropdownOption[]>(() => {
    const stored = this.item()?.FontSize;
    const sizes = stored && !FONT_SIZES.includes(stored) ? [...FONT_SIZES, stored].sort((a, b) => a - b) : FONT_SIZES;
    return sizes.map((value) => ({ key: value, text: String(value) }));
  });

  /** Apply is enabled only once something differs from the item. */
  readonly dirty = computed(() => {
    const i = this.item() ?? {};
    return (
      this.family() !== (i.Font ?? '') ||
      this.size() !== (i.FontSize ?? 10) ||
      (this.showDisplayName() && this.displayName() !== (i.DisplayName ?? ''))
    );
  });

  /** Below the anchor, or above it when the viewport has no room; clamped to the viewport horizontally. */
  readonly position = computed<Record<string, string>>(() => {
    const rect = this.anchor();
    const left = Math.min(Math.max(8, rect.left), window.innerWidth - POPOVER_WIDTH_PX - 8);
    const below = window.innerHeight - rect.bottom >= FLIP_BELOW_PX;
    return below
      ? { top: `${rect.bottom + GAP_PX}px`, left: `${left}px`, width: `${POPOVER_WIDTH_PX}px` }
      : { bottom: `${window.innerHeight - rect.top + GAP_PX}px`, left: `${left}px`, width: `${POPOVER_WIDTH_PX}px` };
  });

  constructor() {
    // Re-seed whenever a different item is shown.
    effect(() => {
      const i = this.item() ?? {};
      this.displayName.set(i.DisplayName ?? '');
      this.family.set(i.Font ?? '');
      this.size.set(i.FontSize ?? 10);
      this.errorMessage.set('');
    });
  }

  onDocumentMouseDown(event: MouseEvent): void {
    if (!this.host.nativeElement.contains(event.target as Node)) {
      this.closed.emit();
    }
  }

  private detail<T>(event: Event): T {
    return (event as CustomEvent<T>).detail;
  }

  onDisplayName(event: Event): void {
    const value = this.detail<string>(event);
    this.displayName.set(typeof value === 'string' ? value : this.displayName());
  }

  onFamily(event: Event): void {
    const value = this.detail<string>(event);
    if (typeof value === 'string' && value) {
      this.family.set(value);
    }
  }

  onSize(event: Event): void {
    const value = Number(this.detail<number>(event));
    if (Number.isFinite(value) && value > 0) {
      this.size.set(value);
    }
  }

  /** Same checks the dialog made: no `~ ^ \` in a display name; a font and a positive size. */
  apply(): void {
    if (this.readOnly() || !this.dirty()) {
      return;
    }
    const bad = this.showDisplayName() ? this.displayName().match(/[~^\\]/) : null;
    if (bad) {
      this.errorMessage.set(`Display name cannot contain ${bad[0]}`);
      return;
    }
    if (!this.family().trim() || !(this.size() > 0)) {
      this.errorMessage.set('Choose a font and a size greater than zero.');
      return;
    }
    const patch: Partial<ReporTrackReportItem> = { Font: this.family().trim(), FontSize: this.size() };
    if (this.showDisplayName()) {
      patch.DisplayName = this.displayName();
    }
    this.applied.emit(patch);
  }
}
