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
import { ReporTrackReportItem } from 'projects/cm-midas-api/model/reporTrackReportItem';
import { SqlDataType } from '../../../../services/canvas-rules';
import {
  ARGB_BLACK,
  ExcelDataType,
  FontStyleFlag,
  GroupTotalType,
  hasFontStyle,
  isGroupSectionName,
  ReportItemType,
  SectionName,
} from '../../../../services/report-canvas-data';
import { ColorSelectComponent } from '../../../color-select/color-select.component';

/** `data-testid` constants. */
export const CardPropertiesModalTestIds = {
  dialog: 'rde-card-properties-dialog',
  close: 'rde-card-properties-close',
  displayName: 'rde-card-properties-display-name',
  font: 'rde-card-properties-font',
  size: 'rde-card-properties-size',
  wrap: 'rde-card-properties-wrap',
  totalType: 'rde-card-properties-total-type',
  excelType: 'rde-card-properties-excel-type',
  suppressDuplicates: 'rde-card-properties-suppress-duplicates',
  firstPage: 'rde-card-properties-first-page',
  lastPage: 'rde-card-properties-last-page',
  error: 'rde-card-properties-error',
  cancel: 'rde-card-properties-cancel',
  apply: 'rde-card-properties-apply',
} as const;

/**
 * Field properties — legacy `SQLReporting/ReportItemProperties.vb` ("ReporTrack Item Properties"), General tab, with
 * legacy's visibility rules (`ReporTrack.vb:5930-5934`):
 *  - Display name: Label and FreeText only;
 *  - Text format: Truncate / Word wrap; Font family / size / style / colour (colour: the named-colour dropdown, D-10);
 *  - Group total type: Formula or SQL items outside Details / Page Header / Page Footer — numeric items get Average,
 *    Count, DistinctCount, Max, Min, Sum; others only Count and DistinctCount; None is never offered (`:1946-1971`);
 *  - Suppress duplicates: Details of a Tabular report, Formula or SQL items (`:5931`);
 *  - First / last page only: Page Header and Page Footer, mutually exclusive (`:5934`, `:2892-2915`);
 *  - Excel data type: Tabular Details, not a Label — General, Text, Date, Time (Numeric is commented out in legacy,
 *    `:1846-1851`; a stored Numeric is kept as a Custom entry).
 * The Date / Time / Numeric format tabs (`CustomFormats`) are not surfaced — they are echoed (D-11).
 *
 * Built as a dialog rather than `sympl-overlay-panel` (a `component` divergence recorded in §7).
 */
@Component({
  selector: 'cm-app-rde-card-properties-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ColorSelectComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './card-properties-modal.component.html',
  styleUrl: './card-properties-modal.component.scss',
})
export class CardPropertiesModalComponent implements OnInit, OnDestroy {
  readonly testIds = CardPropertiesModalTestIds;

  // ---- initialState
  item: ReporTrackReportItem = {};
  sectionName = '';
  isTabularDetails = false;
  readOnly = false;

  readonly applied = new EventEmitter<Partial<ReporTrackReportItem>>();

  readonly displayName = signal('');
  readonly family = signal('');
  readonly size = signal(10);
  readonly style = signal(0);
  readonly color = signal(ARGB_BLACK);
  readonly wordWrap = signal(false);
  readonly totalType = signal(0);
  readonly excelType = signal(0);
  readonly suppressDuplicates = signal(false);
  readonly firstPage = signal(false);
  readonly lastPage = signal(false);
  readonly errorMessage = signal('');

  readonly isDataItem = computed(
    () => this.item?.Type === ReportItemType.SqlDataField || this.item?.Type === ReportItemType.FormulaField
  );
  readonly showDisplayName = computed(
    () => this.item?.Type === ReportItemType.Label || this.item?.Type === ReportItemType.FreeText
  );
  readonly isPageBand = computed(
    () => this.sectionName === SectionName.PageHeader || this.sectionName === SectionName.PageFooter
  );
  readonly showTotalType = computed(
    () =>
      this.isDataItem() &&
      this.sectionName !== SectionName.Details &&
      !this.isPageBand() &&
      (this.sectionName === SectionName.GrandTotal || isGroupSectionName(this.sectionName))
  );
  readonly showSuppressDuplicates = computed(() => this.isTabularDetails && this.isDataItem());
  readonly showExcelType = computed(() => this.isTabularDetails && this.item?.Type !== ReportItemType.Label);
  readonly isNumeric = computed(
    () => this.item?.DataType === SqlDataType.Integer || this.item?.DataType === SqlDataType.Numeric
  );
  readonly totalOptions = computed<ISymplDropdownOption[]>(() => {
    const all = [
      { key: GroupTotalType.Average, text: 'Average' },
      { key: GroupTotalType.Count, text: 'Count' },
      { key: GroupTotalType.DistinctCount, text: 'Distinct count' },
      { key: GroupTotalType.Max, text: 'Max' },
      { key: GroupTotalType.Min, text: 'Min' },
      { key: GroupTotalType.Sum, text: 'Sum' },
    ];
    const allowed = this.isNumeric()
      ? all
      : all.filter((o) => o.key === GroupTotalType.Count || o.key === GroupTotalType.DistinctCount);
    // A stored value outside the allowed list (None, or a numeric total on a text field) is kept and shown.
    const current = this.totalType();
    return allowed.some((o) => o.key === current)
      ? allowed
      : [...allowed, { key: current, text: current === GroupTotalType.None ? 'None' : `Custom (${GroupTotalType[current] ?? current})` }];
  });
  readonly excelOptions = computed<ISymplDropdownOption[]>(() => {
    const options = [
      { key: ExcelDataType.General, text: 'General' },
      { key: ExcelDataType.Text, text: 'Text' },
      { key: ExcelDataType.ExcelDate, text: 'Date' },
      { key: ExcelDataType.Time, text: 'Time' },
    ];
    return options.some((o) => o.key === this.excelType())
      ? options
      : [...options, { key: this.excelType(), text: 'Numeric' }];
  });
  readonly styleFlags = [
    { flag: FontStyleFlag.Bold, text: 'Bold' },
    { flag: FontStyleFlag.Italic, text: 'Italic' },
    { flag: FontStyleFlag.Underline, text: 'Underline' },
    { flag: FontStyleFlag.Strikeout, text: 'Strikeout' },
  ];
  readonly wrapOptions = [
    { key: 'truncate', text: 'Truncate' },
    { key: 'wrap', text: 'Word wrap' },
  ];

  constructor(public bsModalRef: BsModalRef) {}

  ngOnInit(): void {
    const i = this.item ?? {};
    this.displayName.set(i.DisplayName ?? '');
    this.family.set(i.Font ?? '');
    this.size.set(i.FontSize ?? 10);
    this.style.set(i.FontStyle ?? 0);
    this.color.set(i.FontColor ?? ARGB_BLACK);
    this.wordWrap.set(!!i.WordWrap);
    this.totalType.set(i.GroupTotalType ?? 0);
    this.excelType.set(i.ExcelDataType ?? 0);
    this.suppressDuplicates.set(!!i.SuppressDuplicates);
    this.firstPage.set(!!i.DisplayOnFirstPageOnly);
    this.lastPage.set(!!i.DisplayOnLastPageOnly);
  }

  ngOnDestroy(): void {
    this.applied.complete();
  }

  typeLabel(): string {
    return ReportItemType[this.item?.Type ?? 0] ?? String(this.item?.Type);
  }

  private detail<T>(event: Event): T {
    return (event as CustomEvent<T>).detail;
  }

  onText(event: Event): void {
    const value = this.detail<string>(event);
    this.displayName.set(typeof value === 'string' ? value : this.displayName());
  }

  onFamily(event: Event): void {
    const value = this.detail<string>(event);
    this.family.set(typeof value === 'string' ? value : this.family());
  }

  onSize(event: Event): void {
    const value = Number(this.detail<number>(event));
    if (Number.isFinite(value)) {
      this.size.set(value);
    }
  }

  onStyle(flag: FontStyleFlag, event: Event): void {
    const on = !!this.detail<boolean>(event);
    // eslint-disable-next-line no-bitwise
    this.style.update((s) => (on ? s | flag : s & ~flag));
  }

  hasStyle(flag: FontStyleFlag): boolean {
    return hasFontStyle(this.style(), flag);
  }

  onWrap(event: Event): void {
    this.wordWrap.set(this.detail<string>(event) === 'wrap');
  }

  onTotal(event: Event): void {
    this.totalType.set(Number(this.detail<number>(event)));
  }

  onExcel(event: Event): void {
    this.excelType.set(Number(this.detail<number>(event)));
  }

  onCheck(target: 'suppressDuplicates' | 'firstPage' | 'lastPage', event: Event): void {
    const on = !!this.detail<boolean>(event);
    this[target].set(on);
    // First / last page only are mutually exclusive (`ReportItemProperties.vb:2892-2915`).
    if (on && target === 'firstPage') {
      this.lastPage.set(false);
    }
    if (on && target === 'lastPage') {
      this.firstPage.set(false);
    }
  }

  apply(): void {
    if (this.readOnly) {
      return;
    }
    if (/[~^\\]/.test(this.displayName())) {
      this.errorMessage.set(`Cannot contain ${this.displayName().match(/[~^\\]/)[0]}`);
      return;
    }
    if (!this.family().trim() || !(this.size() > 0)) {
      this.errorMessage.set('Choose a font and a size greater than zero.');
      return;
    }
    const patch: Partial<ReporTrackReportItem> = {
      Font: this.family().trim(),
      FontSize: this.size(),
      FontStyle: this.style(),
      FontColor: this.color(),
      WordWrap: this.wordWrap(),
    };
    if (this.showDisplayName()) {
      patch.DisplayName = this.displayName();
    }
    if (this.showTotalType()) {
      patch.GroupTotalType = this.totalType();
    }
    if (this.showExcelType()) {
      patch.ExcelDataType = this.excelType();
    }
    if (this.showSuppressDuplicates()) {
      patch.SuppressDuplicates = this.suppressDuplicates();
    }
    if (this.isPageBand()) {
      patch.DisplayOnFirstPageOnly = this.firstPage();
      patch.DisplayOnLastPageOnly = this.lastPage();
    }
    this.applied.emit(patch);
    this.bsModalRef.hide();
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
