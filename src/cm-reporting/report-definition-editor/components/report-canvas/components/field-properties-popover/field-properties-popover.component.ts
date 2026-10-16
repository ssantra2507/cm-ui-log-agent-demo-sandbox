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
  untracked,
} from '@angular/core';
import { CommonModule, NgTemplateOutlet } from '@angular/common';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components/dist/types/model/SymplDropdownOption.model';
import { NumericTypes } from 'projects/cm-midas-api/model/numericTypes';
import { ReporTrackCustomFormats } from 'projects/cm-midas-api/model/reporTrackCustomFormats';
import { ReporTrackReportItem } from 'projects/cm-midas-api/model/reporTrackReportItem';
import { defaultCustomFormats } from '../../../../services/canvas-rules';
import {
  buildDateFormatCode,
  buildTimeFormatCode,
  CLOCK_SYMBOL_OPTIONS,
  CLOCK_SYMBOL_POSITION_OPTIONS,
  CLOCK_TYPE_OPTIONS,
  DATE_ORDER_OPTIONS,
  datePatch,
  DateFormatState,
  dateStateFrom,
  dateTimeFormatFor,
  DAY_FORMAT_OPTIONS,
  DAY_OF_WEEK_ENCLOSURE_OPTIONS,
  DAY_OF_WEEK_POSITION_OPTIONS,
  DAY_OF_WEEK_TYPE_OPTIONS,
  formatDateTimeSample,
  formatNumericSample,
  FormatTab,
  formatTabsFor,
  HOUR_FORMAT_OPTIONS,
  INVALID_FORMAT_CHARACTER_MESSAGE,
  LEADING_ZERO_OPTIONS,
  MINUTE_FORMAT_OPTIONS,
  MONTH_FORMAT_OPTIONS,
  NUMERIC_SAMPLES,
  NUMERIC_TYPE_OPTIONS,
  NumericFormatState,
  numericLocks,
  numericPatch,
  numericStateFrom,
  numericStateValid,
  numericTypeChanged,
  SECOND_FORMAT_OPTIONS,
  timePatch,
  TimeFormatState,
  timeStateFrom,
  TRISTATE_OPTIONS,
  YEAR_FORMAT_OPTIONS,
} from '../../../../services/custom-format-rules';
import { ARGB_BLACK, argbToHex, FontStyleFlag, hasFontStyle, ReportItemType } from '../../../../services/report-canvas-data';

/** `data-testid` constants. */
export const FieldPropertiesPopoverTestIds = {
  popover: 'rde-field-properties',
  close: 'rde-field-properties-close',
  displayName: 'rde-field-properties-display-name',
  family: 'rde-field-properties-family',
  size: 'rde-field-properties-size',
  style: 'rde-field-properties-style',
  color: 'rde-field-properties-color',
  underline: 'rde-field-properties-underline',
  strikeout: 'rde-field-properties-strikeout',
  tabs: 'rde-field-properties-tabs',
  numericType: 'rde-field-properties-numeric-type',
  numericDigits: 'rde-field-properties-numeric-digits',
  numericLeadingZero: 'rde-field-properties-numeric-leading-zero',
  numericUseParen: 'rde-field-properties-numeric-use-paren',
  numericGrpDigit: 'rde-field-properties-numeric-grp-digit',
  numericMask: 'rde-field-properties-numeric-mask',
  numericCheck: 'rde-field-properties-numeric-check',
  numericSamples: 'rde-field-properties-numeric-samples',
  dateOrder: 'rde-field-properties-date-order',
  dateMonth: 'rde-field-properties-date-month',
  dateDay: 'rde-field-properties-date-day',
  dateYear: 'rde-field-properties-date-year',
  dateDowType: 'rde-field-properties-date-dow-type',
  dateDowPosition: 'rde-field-properties-date-dow-position',
  dateDowSeparator: 'rde-field-properties-date-dow-separator',
  dateDowEnclosure: 'rde-field-properties-date-dow-enclosure',
  datePrefix: 'rde-field-properties-date-prefix',
  dateFirst: 'rde-field-properties-date-first',
  dateSecond: 'rde-field-properties-date-second',
  dateSuffix: 'rde-field-properties-date-suffix',
  dateSample: 'rde-field-properties-date-sample',
  timeClock: 'rde-field-properties-time-clock',
  timeHour: 'rde-field-properties-time-hour',
  timeMinute: 'rde-field-properties-time-minute',
  timeSecond: 'rde-field-properties-time-second',
  timeHourMinuteSeparator: 'rde-field-properties-time-hm-separator',
  timeMinuteSecondSeparator: 'rde-field-properties-time-ms-separator',
  timeSymbol: 'rde-field-properties-time-symbol',
  timeSymbolPosition: 'rde-field-properties-time-symbol-position',
  timeSample: 'rde-field-properties-time-sample',
  error: 'rde-field-properties-error',
  cancel: 'rde-field-properties-cancel',
  apply: 'rde-field-properties-apply',
} as const;

/** The prototype's lists (`ReportCanvas.tsx` FONT_FAMILIES / FONT_SIZES); an item's stored value is always kept. */
const FONT_FAMILIES = ['Arial', 'Courier New', 'Georgia', 'Times New Roman', 'Trebuchet MS', 'Verdana'];
const FONT_SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24];

/** Mirrors `layout-settings-modal.component.ts` FONT_STYLE_OPTIONS — the Bold/Italic part of the bitmask. */
const FONT_STYLE_OPTIONS = [
  { key: 'regular',     text: 'Regular',     value: FontStyleFlag.Regular },
  { key: 'bold',        text: 'Bold',        value: FontStyleFlag.Bold },
  { key: 'italic',      text: 'Italic',      value: FontStyleFlag.Italic },
  // eslint-disable-next-line no-bitwise
  { key: 'bold-italic', text: 'Bold italic', value: FontStyleFlag.Bold | FontStyleFlag.Italic },
] as const;

/** The Underline / Strikeout bits — legacy's Font dialog "Effects" (`ReporTrack.vb:4973-4999`). */
// eslint-disable-next-line no-bitwise
const EFFECT_FLAGS = FontStyleFlag.Underline | FontStyleFlag.Strikeout;

/** Mirrors `layout-settings-modal.component.ts` FONT_COLOR_OPTIONS. */
const FONT_COLOR_OPTIONS = [
  { key: 'black',     text: 'Black',     argb: ARGB_BLACK },
  // eslint-disable-next-line no-bitwise
  { key: 'dark-gray', text: 'Dark gray', argb: ARGB_BLACK | 0xa9a9a9 },
  // eslint-disable-next-line no-bitwise
  { key: 'navy',      text: 'Navy',      argb: ARGB_BLACK | 0x000080 },
  // eslint-disable-next-line no-bitwise
  { key: 'red',       text: 'Red',       argb: ARGB_BLACK | 0xff0000 },
  // eslint-disable-next-line no-bitwise
  { key: 'blue',      text: 'Blue',      argb: ARGB_BLACK | 0x0000ff },
] as const;

const POPOVER_WIDTH_PX = 272;
/** Wider when the Numeric / Date / Time tabs are shown — their rows hold two or three controls. */
const POPOVER_TABS_WIDTH_PX = 420;
const GAP_PX = 6;
/** Room kept free under the popover for the footer action strip before it flips above its anchor. */
const FLIP_BELOW_PX = 320;
const TAB_NAMES: Record<FormatTab, string> = { numeric: 'Numeric', date: 'Date', time: 'Time' };

/** Plain value lists → dropdown options (key and text are the stored value). */
const valueOptions = (values: readonly string[]): ISymplDropdownOption[] => values.map((v) => ({ key: v, text: v }));

/**
 * Field properties as an overlay anchored to the toolbar's properties button (prototype CardPropertiesPanel) — replaces
 * the former dialog. Field / Type read-outs, Display name (Label and FreeText only — the legacy rule,
 * `ReporTrack.vb:5930`), Font (family, size, style, colour, Underline / Strikeout). Integer / Numeric, Date, Moment
 * and TimeAsString fields also get legacy's Numeric / Date / Time tabs (`ReportItemProperties.vb:1996-2032`), which
 * write `CustomFormats` — only when one of them changed, so an untouched item keeps its stored formats byte for byte.
 * Every other item setting is untouched by Apply. Escape, the ✕, Cancel and a click outside close without applying.
 */
@Component({
  selector: 'cm-app-rde-field-properties-popover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, NgTemplateOutlet],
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
  readonly style = signal<number>(FontStyleFlag.Regular);
  readonly color = signal(ARGB_BLACK);
  readonly errorMessage = signal('');

  // ---- Numeric / Date / Time tabs
  readonly numeric = signal<NumericFormatState>(numericStateFrom(null, 0));
  readonly date = signal<DateFormatState>(dateStateFrom(null));
  readonly time = signal<TimeFormatState>(timeStateFrom(null));
  /** The mask the User Defined samples show — legacy formats them on "Check Format" (`:3034-3049`). */
  readonly checkedMask = signal('');
  private readonly initialFormats = signal('');
  /** One sample instant for the Date / Time samples, fixed while the popover is open. */
  private readonly sampleInstant = new Date();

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

  readonly formatTabs = computed<FormatTab[]>(() => formatTabsFor(this.item()?.DataType ?? 0));
  readonly tabName = (tab: FormatTab): string => TAB_NAMES[tab];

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

  readonly styleOptions: ISymplDropdownOption[] = FONT_STYLE_OPTIONS.map((o) => ({ key: o.key, text: o.text }));

  readonly colorOptions = computed<ISymplDropdownOption[]>(() => {
    const c = this.color();
    const isCustom = !FONT_COLOR_OPTIONS.some((o) => o.argb === c);
    const options: ISymplDropdownOption[] = FONT_COLOR_OPTIONS.map((o) => ({ key: o.key, text: o.text }));
    if (isCustom) {
      options.push({ key: 'custom', text: `Custom (${argbToHex(c)})` });
    }
    return options;
  });

  /** Resolves the current `FontStyle` bitmask back to a dropdown key (Bold+Italic wins over individual flags). */
  readonly fontStyleKey = computed<string>(() => {
    const s = this.style();
    const bold = hasFontStyle(s, FontStyleFlag.Bold);
    const italic = hasFontStyle(s, FontStyleFlag.Italic);
    if (bold && italic) return 'bold-italic';
    if (bold) return 'bold';
    if (italic) return 'italic';
    return 'regular';
  });

  readonly underlineFlag = FontStyleFlag.Underline as const;
  readonly strikeoutFlag = FontStyleFlag.Strikeout as const;
  readonly underline = computed(() => hasFontStyle(this.style(), FontStyleFlag.Underline));
  readonly strikeout = computed(() => hasFontStyle(this.style(), FontStyleFlag.Strikeout));

  /** Resolves the current `FontColor` ARGB value back to a named dropdown key, or `'custom'`. */
  readonly fontColorKey = computed<string>(() => {
    const found = FONT_COLOR_OPTIONS.find((o) => o.argb === this.color());
    return found ? found.key : 'custom';
  });

  // ---- Numeric tab
  readonly numericTypeOptions: ISymplDropdownOption[] = NUMERIC_TYPE_OPTIONS;
  readonly leadingZeroOptions: ISymplDropdownOption[] = LEADING_ZERO_OPTIONS;
  readonly tristateOptions: ISymplDropdownOption[] = TRISTATE_OPTIONS;
  readonly numericLocked = computed(() => numericLocks(this.numeric()));
  readonly isUserDefined = computed(() => this.numeric().type === NumericTypes.UserDefined);
  readonly numericSamples = computed(() => {
    const state = this.numeric();
    const sampleState = this.isUserDefined() ? { ...state, mask: this.checkedMask() } : state;
    return NUMERIC_SAMPLES.map((value) => ({ value, text: formatNumericSample(value, sampleState) }));
  });

  // ---- Date tab
  readonly dateOrderOptions = DATE_ORDER_OPTIONS;
  readonly monthOptions = valueOptions(MONTH_FORMAT_OPTIONS);
  readonly dayOptions = valueOptions(DAY_FORMAT_OPTIONS);
  readonly yearOptions = valueOptions(YEAR_FORMAT_OPTIONS);
  readonly dowTypeOptions = valueOptions(DAY_OF_WEEK_TYPE_OPTIONS);
  readonly dowPositionOptions = valueOptions(DAY_OF_WEEK_POSITION_OPTIONS);
  readonly dowEnclosureOptions = valueOptions(DAY_OF_WEEK_ENCLOSURE_OPTIONS);
  readonly dateSample = computed(() => formatDateTimeSample(this.sampleInstant, buildDateFormatCode(this.date())));

  // ---- Time tab
  readonly clockOptions = CLOCK_TYPE_OPTIONS;
  readonly hourOptions = valueOptions(HOUR_FORMAT_OPTIONS);
  readonly minuteOptions = valueOptions(MINUTE_FORMAT_OPTIONS);
  readonly secondOptions = valueOptions(SECOND_FORMAT_OPTIONS);
  readonly symbolOptions = valueOptions(CLOCK_SYMBOL_OPTIONS);
  readonly symbolPositionOptions = valueOptions(CLOCK_SYMBOL_POSITION_OPTIONS);
  readonly timeSample = computed(() => formatDateTimeSample(this.sampleInstant, buildTimeFormatCode(this.time())));

  /** The format-tab state as one comparable key (only the tabs this item has). */
  private readonly formatsKey = computed(() => {
    const tabs = this.formatTabs();
    return JSON.stringify({
      numeric: tabs.includes('numeric') ? this.numeric() : null,
      date: tabs.includes('date') ? this.date() : null,
      time: tabs.includes('time') ? this.time() : null,
    });
  });
  readonly formatsDirty = computed(() => this.formatsKey() !== this.initialFormats());

  /** Apply is enabled only once something differs from the item. */
  readonly dirty = computed(() => {
    const i = this.item() ?? {};
    return (
      this.family() !== (i.Font ?? '') ||
      this.size() !== (i.FontSize ?? 10) ||
      this.style() !== (i.FontStyle ?? FontStyleFlag.Regular) ||
      this.color() !== (i.FontColor ?? ARGB_BLACK) ||
      (this.showDisplayName() && this.displayName() !== (i.DisplayName ?? '')) ||
      this.formatsDirty()
    );
  });

  /** Apply also needs a User Defined mask (legacy disables OK without one). */
  readonly canApply = computed(
    () => this.dirty() && (!this.formatTabs().includes('numeric') || numericStateValid(this.numeric()))
  );

  /** Below the anchor, or above it when the viewport has no room; clamped to the viewport; never taller than it. */
  readonly position = computed<Record<string, string>>(() => {
    const rect = this.anchor();
    const width = this.formatTabs().length ? POPOVER_TABS_WIDTH_PX : POPOVER_WIDTH_PX;
    const left = Math.min(Math.max(8, rect.left), window.innerWidth - width - 8);
    const below = window.innerHeight - rect.bottom >= FLIP_BELOW_PX;
    return below
      ? {
          top: `${rect.bottom + GAP_PX}px`,
          left: `${left}px`,
          width: `${width}px`,
          'max-height': `${Math.max(240, window.innerHeight - rect.bottom - GAP_PX - 8)}px`,
        }
      : {
          bottom: `${window.innerHeight - rect.top + GAP_PX}px`,
          left: `${left}px`,
          width: `${width}px`,
          'max-height': `${Math.max(240, rect.top - GAP_PX - 8)}px`,
        };
  });

  constructor() {
    // Re-seed whenever a different item is shown.
    effect(() => {
      const i = this.item() ?? {};
      this.displayName.set(i.DisplayName ?? '');
      this.family.set(i.Font ?? '');
      this.size.set(i.FontSize ?? 10);
      this.style.set(i.FontStyle ?? FontStyleFlag.Regular);
      this.color.set(i.FontColor ?? ARGB_BLACK);
      this.numeric.set(numericStateFrom(i.CustomFormats, i.DataType ?? 0));
      this.date.set(dateStateFrom(i.CustomFormats));
      this.time.set(timeStateFrom(i.CustomFormats));
      this.checkedMask.set(i.CustomFormats?.UsrDefNbrFmtMask ?? '');
      // Untracked: the key reads the tab signals just seeded, which must not re-run this effect on every edit.
      this.initialFormats.set(untracked(() => this.formatsKey()));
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

  /** Bold / Italic from the dropdown; the Underline / Strikeout bits are kept. */
  onStyle(event: Event): void {
    const key = this.detail<string>(event);
    const option = FONT_STYLE_OPTIONS.find((o) => o.key === key);
    if (option !== undefined) {
      // eslint-disable-next-line no-bitwise
      this.style.set(option.value | (this.style() & EFFECT_FLAGS));
    }
  }

  /** Underline / Strikeout checkboxes — one bit each; Bold / Italic are kept. */
  onEffect(flag: FontStyleFlag.Underline | FontStyleFlag.Strikeout, event: Event): void {
    const on = !!this.detail<boolean>(event);
    // eslint-disable-next-line no-bitwise
    this.style.set(on ? this.style() | flag : this.style() & ~flag);
  }

  onColor(event: Event): void {
    const key = this.detail<string>(event);
    const option = FONT_COLOR_OPTIONS.find((o) => o.key === key);
    if (option !== undefined) {
      this.color.set(option.argb);
    }
  }

  // ---- Numeric tab

  onNumericType(event: Event): void {
    const type = this.detail<NumericTypes>(event);
    if (type && type !== this.numeric().type) {
      this.numeric.set(numericTypeChanged(this.numeric(), type));
    }
  }

  onNumericDigits(event: Event): void {
    const value = Number(this.detail<number>(event));
    if (Number.isFinite(value) && value >= 0) {
      this.numeric.update((s) => ({ ...s, digits: Math.trunc(value) }));
    }
  }

  onNumericOption(member: 'leadingZero' | 'useParen' | 'grpDigit', event: Event): void {
    const value = this.detail<string>(event);
    if (value) {
      this.numeric.update((s) => ({ ...s, [member]: value }));
    }
  }

  onNumericMask(event: Event): void {
    const value = this.detail<string>(event);
    this.numeric.update((s) => ({ ...s, mask: typeof value === 'string' ? value : s.mask }));
  }

  /** "Check Format" — show the samples with the typed mask (`btnUsrDefCheckMask_Click`). */
  checkMask(): void {
    this.checkedMask.set(this.numeric().mask);
  }

  // ---- Date / Time tabs

  onDateOption(member: 'order' | 'month' | 'day' | 'year' | 'dowType' | 'dowPosition' | 'dowEnclosure', event: Event): void {
    const value = this.detail<string>(event);
    if (value) {
      this.date.update((s) => ({ ...s, [member]: value }));
    }
  }

  onDateText(member: 'dowSeparator' | 'prefix' | 'first' | 'second' | 'suffix', event: Event): void {
    const value = this.formatText(event);
    if (value !== null) {
      this.date.update((s) => ({ ...s, [member]: value }));
    }
  }

  onTimeOption(member: 'clock' | 'hour' | 'minute' | 'second' | 'symbol' | 'symbolPosition', event: Event): void {
    const value = this.detail<string>(event);
    if (value) {
      this.time.update((s) => ({ ...s, [member]: value }));
    }
  }

  onTimeText(member: 'hourMinuteSeparator' | 'minuteSecondSeparator', event: Event): void {
    const value = this.formatText(event);
    if (value !== null) {
      this.time.update((s) => ({ ...s, [member]: value }));
    }
  }

  /** A typed separator / prefix / suffix — a single quote is refused, as legacy does (`TextFieldValidate`). */
  private formatText(event: Event): string | null {
    const value = this.detail<string>(event);
    if (typeof value !== 'string') {
      return null;
    }
    if (value.includes('\'')) {
      this.errorMessage.set(INVALID_FORMAT_CHARACTER_MESSAGE);
      return value.replace(/'/g, '');
    }
    return value;
  }

  /** `CustomFormats` with the edited tabs written over the stored values (`FormDataSave`, `:2811-2864`). */
  private customFormatsPatch(): ReporTrackCustomFormats {
    const i = this.item() ?? {};
    const tabs = this.formatTabs();
    const next: ReporTrackCustomFormats = { ...(i.CustomFormats ?? defaultCustomFormats()) };
    if (tabs.includes('numeric')) {
      Object.assign(next, numericPatch(this.numeric()));
    }
    if (tabs.includes('date')) {
      Object.assign(next, datePatch(this.date()));
    }
    if (tabs.includes('time')) {
      Object.assign(next, timePatch(this.time()));
    }
    if (tabs.includes('date') || tabs.includes('time')) {
      next.DateTimeFormat = dateTimeFormatFor(i.DataType ?? 0, this.date(), this.time());
    }
    return next;
  }

  /** Same checks the dialog made: no `~ ^ \` in a display name; a font and a positive size; a User Defined mask. */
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
    if (this.formatTabs().includes('numeric') && !numericStateValid(this.numeric())) {
      this.errorMessage.set('Enter a custom format for a User Defined number.');
      return;
    }
    const patch: Partial<ReporTrackReportItem> = {
      Font: this.family().trim(),
      FontSize: this.size(),
      FontStyle: this.style(),
      FontColor: this.color(),
    };
    if (this.showDisplayName()) {
      patch.DisplayName = this.displayName();
    }
    if (this.formatsDirty()) {
      patch.CustomFormats = this.customFormatsPatch();
    }
    this.applied.emit(patch);
  }
}
