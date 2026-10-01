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
import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import {
  ARGB_BLACK,
  argbToHex,
  FontStyleFlag,
  hasFontStyle,
  normalizeInches,
  ReportStyle,
} from '../../services/report-canvas-data';

/** `data-testid` constants. */
export const LayoutSettingsModalTestIds = {
  dialog: 'rde-layout-settings-dialog',
  close: 'rde-layout-settings-close',
  verticalSpacing: 'rde-layout-settings-vertical-spacing',
  horizontalSpacing: 'rde-layout-settings-horizontal-spacing',
  suppressDetails: 'rde-layout-settings-suppress-details',
  recordDivider: 'rde-layout-settings-record-divider',
  previewSample: 'rde-layout-settings-preview-sample',
  pageSize: 'rde-layout-settings-page-size',
  orientation: 'rde-layout-settings-orientation',
  margin: 'rde-layout-settings-margin',
  font: 'rde-layout-settings-font',
  error: 'rde-layout-settings-error',
  cancel: 'rde-layout-settings-cancel',
  apply: 'rde-layout-settings-apply',
  fontFamily: 'rde-layout-settings-font-family',
  fontStyle: 'rde-layout-settings-font-style',
  fontSize: 'rde-layout-settings-font-size',
  fontColor: 'rde-layout-settings-font-color',
} as const;

/** One font group (data or label) — all four persisted members, style as the .NET flag integer. */
export interface FontSettings {
  family: string;
  size: number;
  style: number;
  color: number;
  applyToExisting: boolean;
}

/** What Apply hands back: the report-level members, plus the two "apply to existing" choices. */
export interface LayoutSettingsResult {
  report: Partial<ReporTrackReport>;
  data: FontSettings;
  label: FontSettings;
}

/** A page size: inches, as legacy stores `PaperSize / 100` (`Reporting/ServerCall.vb:1223-1224`). */
interface PageSizeOption {
  key: string;
  text: string;
  width: number;
  length: number;
}

/**
 * The four sizes the design offers. Legacy has no fixed list — it opens the printer's `PageSetupDialog`
 * (`SQLReporting/PageLayout.vb:1353-1403`) — so any other stored size is kept as a Custom entry and echoed (D-30).
 * Values are the .NET `PaperSize` hundredths / 100 (Letter 850×1100, Legal 850×1400, A4 827×1169, Tabloid 1100×1700).
 */
const PAGE_SIZES: PageSizeOption[] = [
  { key: 'letter', text: 'Letter (8.5 × 11 in)', width: 8.5, length: 11 },
  { key: 'legal', text: 'Legal (8.5 × 14 in)', width: 8.5, length: 14 },
  { key: 'a4', text: 'A4 (210 × 297 mm)', width: 8.27, length: 11.69 },
  { key: 'tabloid', text: 'Tabloid (11 × 17 in)', width: 11, length: 17 },
];

/** Legacy "Vertical Spacing" (`PageLayout.vb:424`, `:1288-1295`): Single / Double / Triple → 1 / 2 / 3. */
const LINE_SPACINGS = [
  { key: '1', text: 'Single', value: 1 },
  { key: '2', text: 'Double', value: 2 },
  { key: '3', text: 'Triple', value: 3 },
];

/** Six font families offered by the Default font dropdowns. */
const FONT_FAMILIES = ['Arial', 'Courier New', 'Helvetica', 'Times New Roman', 'Verdana', 'Tahoma'];

/** Nine standard point sizes offered by the size dropdowns; out-of-list values surface as a Custom entry (D-30). */
const FONT_SIZE_PRESETS = [8, 9, 10, 11, 12, 14, 16, 18, 24];

/** Four style combinations surfaced by the style dropdown; replaces the WinForms four-checkbox set. */
const FONT_STYLE_OPTIONS: ReadonlyArray<{ key: string; text: string; value: number }> = [
  { key: 'regular', text: 'Regular', value: 0 },
  { key: 'bold', text: 'Bold', value: FontStyleFlag.Bold },
  { key: 'italic', text: 'Italic', value: FontStyleFlag.Italic },
  // eslint-disable-next-line no-bitwise
  { key: 'bold-italic', text: 'Bold italic', value: FontStyleFlag.Bold | FontStyleFlag.Italic },
];

/** Five named colours for the colour dropdown; Dark gray is new to this design (not in `LEGACY_FONT_DIALOG_COLORS`). */
// eslint-disable-next-line no-bitwise
const opaqueArgb = (rgb: number): number => (0xff000000 + rgb) | 0;
const FONT_COLOR_OPTIONS: ReadonlyArray<{ key: string; text: string; argb: number }> = [
  { key: 'black',     text: 'Black',     argb: opaqueArgb(0x000000) },
  { key: 'dark-gray', text: 'Dark gray', argb: opaqueArgb(0xa9a9a9) },
  { key: 'navy',      text: 'Navy',      argb: opaqueArgb(0x000080) },
  { key: 'red',       text: 'Red',       argb: opaqueArgb(0xff0000) },
  { key: 'blue',      text: 'Blue',      argb: opaqueArgb(0x0000ff) },
];

/**
 * Layout settings — legacy `SQLReporting/PageLayout.vb` ("ReporTrack Page Layout"), three tabs: General Settings,
 * Page Setup, Default Font Settings (the fourth, HTML Settings, is removed at load in legacy — `:1565` — so its
 * members are echoed, not surfaced).
 *
 * Everything writes the in-memory definition on Apply (legacy `FormDataSave`, `:1281-1343`); the editor's Save persists.
 *  - Report style dropdown switches between Tabular and Worksheet; the conditional settings card updates immediately.
 *  - Vertical spacing, page size: an out-of-list stored value is kept as a Custom entry and echoed (D-30).
 *  - Margins snap to 1/16" (legacy `ServerCall.Normalize`, `:1305-1308`).
 *  - Preview sample size is persisted and echoed but not surfaced in the UI.
 *  - Fonts: family, size, style and colour (D-10: colour is the named-colour dropdown, unmatched ARGB kept as Custom).
 *    "Apply to existing" updates items exactly as legacy does (data: all but Label / FreeText / Section; label: Label
 *    and FreeText — `:1313-1336`).
 */
@Component({
  selector: 'cm-app-rde-layout-settings-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './layout-settings-modal.component.html',
  styleUrl: './layout-settings-modal.component.scss',
})
export class LayoutSettingsModalComponent implements OnInit, OnDestroy {
  readonly testIds = LayoutSettingsModalTestIds;

  // ---- initialState
  report: ReporTrackReport = {};
  readOnly = false;

  readonly applied = new EventEmitter<LayoutSettingsResult>();

  readonly reportStyleText = signal('Tabular');
  readonly isWorksheet = signal(false);
  readonly lineSpacing = signal(1);
  readonly horizontalPadding = signal(1);
  readonly suppressDetails = signal(false);
  readonly recordDivider = signal(1);
  readonly previewSample = signal(0);
  readonly pageWidth = signal(8.5);
  readonly pageLength = signal(11);
  readonly landscape = signal(false);
  readonly margins = signal({ top: 0.5, bottom: 0.5, left: 0.25, right: 0.25 });
  readonly data = signal<FontSettings>({ family: 'Courier New', size: 10, style: 0, color: ARGB_BLACK, applyToExisting: false });
  readonly label = signal<FontSettings>({ family: 'Courier New', size: 10, style: 0, color: ARGB_BLACK, applyToExisting: false });
  readonly errorMessage = signal('');
  readonly info = signal('');

  readonly spacingOptions = computed<ISymplDropdownOption[]>(() => {
    const value = this.lineSpacing();
    const options: ISymplDropdownOption[] = LINE_SPACINGS.map((s) => ({ key: s.key, text: s.text }));
    return LINE_SPACINGS.some((s) => s.value === value) ? options : [...options, { key: String(value), text: `Custom (${value})` }];
  });
  readonly pageSizeOptions = computed<ISymplDropdownOption[]>(() => {
    const options: ISymplDropdownOption[] = PAGE_SIZES.map((p) => ({ key: p.key, text: p.text }));
    return this.pageSizeKey() === 'custom'
      ? [...options, { key: 'custom', text: `Custom (${this.pageWidth()} × ${this.pageLength()} in)` }]
      : options;
  });
  readonly pageSizeKey = computed(
    () => PAGE_SIZES.find((p) => p.width === this.pageWidth() && p.length === this.pageLength())?.key ?? 'custom'
  );
  readonly orientationOptions = [
    { key: 'portrait', text: 'Portrait' },
    { key: 'landscape', text: 'Landscape' },
  ];
  readonly dividerOptions = [
    { key: '1', text: 'Line separation between records' },
    { key: '0', text: 'Page break separation between records' },
  ];
  readonly reportStyleOptions = [
    { key: 'Tabular', text: 'Tabular' },
    { key: 'Worksheet', text: 'Worksheet' },
  ];
  readonly fontStyleOptions: ISymplDropdownOption[] = FONT_STYLE_OPTIONS.map((o) => ({ key: o.key, text: o.text }));

  constructor(public bsModalRef: BsModalRef) {}

  ngOnInit(): void {
    const r = this.report ?? {};
    this.isWorksheet.set(r.ReportStyle === ReportStyle.Worksheet);
    this.reportStyleText.set(r.ReportStyle === ReportStyle.Worksheet ? 'Worksheet' : 'Tabular');
    this.lineSpacing.set(r.LineSpacing ?? 1);
    this.horizontalPadding.set(r.HorizontalFieldPadding ?? 1);
    this.suppressDetails.set(!!r.SuppressDetails);
    this.recordDivider.set(r.HTMLWSRecordDivider ?? 1);
    this.previewSample.set(r.PreviewSampleSize ?? 0);
    this.pageWidth.set(r.PageWidth ?? 8.5);
    this.pageLength.set(r.PageLength ?? 11);
    this.landscape.set(!!r.Landscape);
    this.margins.set({
      top: r.MarginTop ?? 0.5,
      bottom: r.MarginBottom ?? 0.5,
      left: r.MarginLeft ?? 0.25,
      right: r.MarginRight ?? 0.25,
    });
    this.data.set({ family: r.DataFont ?? '', size: r.DataFontSize ?? 10, style: r.DataFontStyle ?? 0, color: r.DataFontColor ?? ARGB_BLACK, applyToExisting: false });
    this.label.set({ family: r.LabelFont ?? '', size: r.LabelFontSize ?? 10, style: r.LabelFontStyle ?? 0, color: r.LabelFontColor ?? ARGB_BLACK, applyToExisting: false });
  }

  ngOnDestroy(): void {
    this.applied.complete();
  }

  private detail<T>(event: Event): T {
    return (event as CustomEvent<T>).detail;
  }

  onReportStyle(event: Event): void {
    const value = this.detail<string>(event);
    const worksheet = value === 'Worksheet';
    this.isWorksheet.set(worksheet);
    this.reportStyleText.set(worksheet ? 'Worksheet' : 'Tabular');
  }

  onSpacing(event: Event): void {
    const value = Number(this.detail<string | number>(event));
    if (Number.isFinite(value)) {
      this.lineSpacing.set(value);
    }
  }

  onNumber(target: 'horizontalPadding' | 'previewSample', event: Event): void {
    const value = Number(this.detail<number>(event));
    if (Number.isFinite(value)) {
      this[target].set(value);
    }
  }

  /** Legacy `nudPreviewSample_LostFocus` (`PageLayout.vb:1531-1540`). */
  onPreviewBlur(): void {
    if (this.previewSample() === 1) {
      this.info.set('The preview sample size must be zero or a number greater than one.\nThe sample size will be reset to zero (no limit).');
      this.previewSample.set(0);
    }
  }

  onCheck(target: 'suppressDetails', event: Event): void {
    this[target].set(!!this.detail<boolean>(event));
  }

  onDivider(event: Event): void {
    this.recordDivider.set(this.detail<string>(event) === '0' ? 0 : 1);
  }

  onPageSize(event: Event): void {
    const size = PAGE_SIZES.find((p) => p.key === this.detail<string>(event));
    if (size) {
      this.pageWidth.set(size.width);
      this.pageLength.set(size.length);
    }
  }

  onOrientation(event: Event): void {
    this.landscape.set(this.detail<string>(event) === 'landscape');
  }

  onMargin(side: 'top' | 'bottom' | 'left' | 'right', event: Event): void {
    const value = Number(this.detail<number>(event));
    if (Number.isFinite(value)) {
      this.margins.update((m) => ({ ...m, [side]: value }));
    }
  }

  marginOf(side: string): number {
    const m = this.margins();
    return side === 'top' ? m.top : side === 'bottom' ? m.bottom : side === 'left' ? m.left : m.right;
  }

  private fontSignal(group: 'data' | 'label') {
    return group === 'data' ? this.data : this.label;
  }

  onFontFamily(group: 'data' | 'label', event: Event): void {
    const value = this.detail<string>(event);
    this.fontSignal(group).update((f) => ({ ...f, family: typeof value === 'string' ? value : f.family }));
  }

  onFontSize(group: 'data' | 'label', event: Event): void {
    const value = Number(this.detail<string>(event));
    if (Number.isFinite(value)) {
      this.fontSignal(group).update((f) => ({ ...f, size: value }));
    }
  }

  onFontStyle(group: 'data' | 'label', flag: FontStyleFlag, event: Event): void {
    const on = !!this.detail<boolean>(event);
    // eslint-disable-next-line no-bitwise
    this.fontSignal(group).update((f) => ({ ...f, style: on ? f.style | flag : f.style & ~flag }));
  }

  onApplyExisting(group: 'data' | 'label', event: Event): void {
    const on = !!this.detail<boolean>(event);
    this.fontSignal(group).update((f) => ({ ...f, applyToExisting: on }));
  }

  hasStyle(font: FontSettings, flag: FontStyleFlag): boolean {
    return hasFontStyle(font.style, flag);
  }

  fontFamilyOptions(font: FontSettings): ISymplDropdownOption[] {
    const options: ISymplDropdownOption[] = FONT_FAMILIES.map((f) => ({ key: f, text: f }));
    if (font.family && !FONT_FAMILIES.includes(font.family)) {
      options.push({ key: font.family, text: `Custom (${font.family})` });
    }
    return options;
  }

  fontSizeOptions(font: FontSettings): ISymplDropdownOption[] {
    const options: ISymplDropdownOption[] = FONT_SIZE_PRESETS.map((n) => ({ key: String(n), text: String(n) }));
    if (!FONT_SIZE_PRESETS.includes(font.size)) {
      options.push({ key: String(font.size), text: `Custom (${font.size})` });
    }
    return options;
  }

  fontStyleKey(font: FontSettings): string {
    // eslint-disable-next-line no-bitwise
    const boldItalicBits = font.style & (FontStyleFlag.Bold | FontStyleFlag.Italic);
    return FONT_STYLE_OPTIONS.find((o) => o.value === boldItalicBits)?.key ?? 'regular';
  }

  fontColorOptions(font: FontSettings): ISymplDropdownOption[] {
    const options: ISymplDropdownOption[] = FONT_COLOR_OPTIONS.map((o) => ({ key: o.key, text: o.text }));
    if (!FONT_COLOR_OPTIONS.some((o) => o.argb === font.color)) {
      options.push({ key: 'custom', text: `Custom (${argbToHex(font.color)})` });
    }
    return options;
  }

  fontColorKey(font: FontSettings): string {
    return FONT_COLOR_OPTIONS.find((o) => o.argb === font.color)?.key ?? '';
  }

  onFontStyleDropdown(group: 'data' | 'label', event: Event): void {
    const key = this.detail<string>(event);
    const option = FONT_STYLE_OPTIONS.find((o) => o.key === key);
    if (option !== undefined) {
      this.fontSignal(group).update((f) => ({ ...f, style: option.value }));
    }
  }

  onFontColorDropdown(group: 'data' | 'label', event: Event): void {
    const key = this.detail<string>(event);
    const option = FONT_COLOR_OPTIONS.find((o) => o.key === key);
    if (option !== undefined) {
      this.fontSignal(group).update((f) => ({ ...f, color: option.argb }));
    }
  }

  /** The live sample's CSS — display only. */
  sampleStyle(font: FontSettings): Record<string, string> {
    const decorations = [
      hasFontStyle(font.style, FontStyleFlag.Underline) ? 'underline' : '',
      hasFontStyle(font.style, FontStyleFlag.Strikeout) ? 'line-through' : '',
    ].filter((d) => !!d);
    return {
      'font-family': font.family || 'inherit',
      'font-size': `${font.size || 10}pt`,
      'font-weight': hasFontStyle(font.style, FontStyleFlag.Bold) ? 'bold' : 'normal',
      'font-style': hasFontStyle(font.style, FontStyleFlag.Italic) ? 'italic' : 'normal',
      'text-decoration': decorations.length ? decorations.join(' ') : 'none',
      color: argbToHex(font.color),
    };
  }

  private validate(): string {
    const m = this.margins();
    if ([m.top, m.bottom, m.left, m.right].some((v) => !Number.isFinite(v) || v < 0)) {
      return 'Margins must be zero or more.';
    }
    const width = this.landscape() ? this.pageLength() : this.pageWidth();
    if (m.left + m.right >= width) {
      return 'The left and right margins leave no room on the page.';
    }
    if (!Number.isInteger(this.horizontalPadding()) || this.horizontalPadding() < 1 || this.horizontalPadding() > 16) {
      return 'Horizontal spacing must be a whole number from 1 to 16.';
    }
    if (!this.data().family.trim() || !this.label().family.trim()) {
      return 'Choose a font for both the data and the labels.';
    }
    if (!(this.data().size > 0) || !(this.label().size > 0)) {
      return 'Font sizes must be greater than zero.';
    }
    return '';
  }

  apply(): void {
    if (this.readOnly) {
      return;
    }
    const error = this.validate();
    this.errorMessage.set(error);
    if (error) {
      return;
    }
    const m = this.margins();
    const data = this.data();
    const label = this.label();
    this.applied.emit({
      report: {
        ReportStyle: this.isWorksheet() ? ReportStyle.Worksheet : ReportStyle.Tabular,
        LineSpacing: this.lineSpacing(),
        HorizontalFieldPadding: this.horizontalPadding(),
        SuppressDetails: this.suppressDetails(),
        HTMLWSRecordDivider: this.recordDivider(),
        PreviewSampleSize: this.previewSample(),
        PageWidth: this.pageWidth(),
        PageLength: this.pageLength(),
        Landscape: this.landscape(),
        MarginTop: normalizeInches(m.top),
        MarginBottom: normalizeInches(m.bottom),
        MarginLeft: normalizeInches(m.left),
        MarginRight: normalizeInches(m.right),
        DataFont: data.family.trim(),
        DataFontSize: data.size,
        DataFontStyle: data.style,
        DataFontColor: data.color,
        LabelFont: label.family.trim(),
        LabelFontSize: label.size,
        LabelFontStyle: label.style,
        LabelFontColor: label.color,
      },
      data,
      label,
    });
    this.bsModalRef.hide();
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
