import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of, Subscription, take } from 'rxjs';
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { ReporTrackFormula } from 'projects/cm-midas-api/model/reporTrackFormula';
import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import { ReporTrackReportItem } from 'projects/cm-midas-api/model/reporTrackReportItem';
import { ReportingService } from 'src/cm-services/reporting/reporting.service';
import { ISymplContextualMenuItem } from '@symplr-ux/alloy-components/dist/types/model/SymplContextualMenuItem.model';
import {
  bandIsTabular,
  CanvasSection,
  createGroupSection,
  fieldMetaData,
  formatPainterPatch,
  itemsIn,
  moveItem,
  pageWidthInches,
  placedKeysIn,
  placeField,
  placeFreeText,
  placeSpecialField,
  removeItem,
  reorderColumn,
  resizeItem,
  sectionsOf,
  SqlDataType,
  sqlDataTypeFromName,
  tabularColumns,
  updateItem,
} from '../../services/canvas-rules';
import { schemaTableOf } from '../../services/data-source-rules';
import {
  argbToHex,
  CSS_PX_PER_INCH,
  FontStyleFlag,
  hasFontStyle,
  horizontalPaddingToInches,
  inchesToPx,
  isGroupSectionName,
  groupSectionFieldName,
  Justification,
  pxToInches,
  ReportItemType,
  ReportStyle,
  SectionName,
  specialFieldsForBand,
  toAlignment,
} from '../../services/report-canvas-data';
import { AddFieldChoice, FieldNavigatorComponent } from './components/field-navigator/field-navigator.component';
import { FieldPropertiesPopoverComponent } from './components/field-properties-popover/field-properties-popover.component';

/** Menu icons for the page-band Add field dropdown (prototype `SPECIAL_FIELDS`); the vocabulary itself is legacy's. */
const SPECIAL_FIELD_ICONS: Partial<Record<ReportItemType, string>> = {
  [ReportItemType.SpecialFieldConfidentialityStatement]: 'si-shield',
  [ReportItemType.SpecialFieldCptNotice]: 'si-file-text',
  [ReportItemType.SpecialFieldPageNumber]: 'si-hash',
  [ReportItemType.SpecialFieldPageTotal]: 'si-hash',
  [ReportItemType.SpecialFieldPageNofM]: 'si-book-open',
  [ReportItemType.SpecialFieldReportTitle]: 'si-file-text',
  [ReportItemType.SpecialFieldPrintDate]: 'si-calendar',
  [ReportItemType.SpecialFieldPrintTime]: 'si-clock',
  [ReportItemType.SpecialFieldPrintDateTime]: 'si-calendar-clock',
  [ReportItemType.SpecialFieldSelectionCriteria]: 'si-filter',
  [ReportItemType.SpecialFieldTracer]: 'si-tag',
};

/** Keys of the page-band dropdown's non-special entries. */
const PAGE_MENU_TEXT_KEY = 'text';
const PAGE_MENU_SPECIAL_PREFIX = 'special:';

/** A canvas change: the new definition, plus sources a newly placed subtable field needs listed. */
export interface CanvasChange {
  report: ReporTrackReport;
  sourcePath?: ReporTrackDataSource[];
}

/** `data-testid` constants. */
export const ReportCanvasTestIds = {
  canvas: 'rde-canvas',
  nav: 'rde-canvas-nav',
  navToggle: 'rde-canvas-nav-toggle',
  section: 'rde-canvas-section',
  addField: 'rde-canvas-add-field',
  addFieldMenu: 'rde-canvas-add-field-menu',
  orderBy: 'rde-canvas-order-by',
  fullscreen: 'rde-canvas-fullscreen',
  band: 'rde-canvas-band',
  card: 'rde-canvas-card',
  column: 'rde-canvas-column',
  toolbar: 'rde-canvas-card-toolbar',
  alignLeft: 'rde-canvas-align-left',
  alignCenter: 'rde-canvas-align-center',
  alignRight: 'rde-canvas-align-right',
  wrap: 'rde-canvas-wrap',
  truncate: 'rde-canvas-truncate',
  dragHandle: 'rde-canvas-drag-handle',
  editLabel: 'rde-canvas-edit-label',
  labelInput: 'rde-canvas-label-input',
  properties: 'rde-canvas-properties',
  orderByField: 'rde-canvas-order-by-field',
  remove: 'rde-canvas-remove',
  empty: 'rde-canvas-empty',
  totalType: 'rde-canvas-total-type',
  totalTypeMenu: 'rde-canvas-total-type-menu',
  excelDataType: 'rde-canvas-excel-data-type',
  excelDataTypeMenu: 'rde-canvas-excel-data-type-menu',
  centerOnPage: 'rde-canvas-center-on-page',
  suppressDuplicates: 'rde-canvas-suppress-duplicates',
  pageDisplay: 'rde-canvas-page-display',
  pageDisplayMenu: 'rde-canvas-page-display-menu',
  formatPainter: 'rde-canvas-format-painter',
} as const;

/** Display On First / Last Page Only as one choice — the two flags are mutually exclusive (`ReportItemProperties.vb:2892-2915`). */
type PageDisplay = 'all' | 'first' | 'last';

/** Drag state — native mouse events (the §0 decision), never HTML5 drag-and-drop. */
interface DragState {
  mode: 'move' | 'resize' | 'reorder';
  oid: number;
  startX: number;
  startY: number;
  origX: number;
  origY: number;
  origWidth: number;
  columnIndex?: number;
  active: boolean;
}

/** Legacy panel height: font height × 1.7 (`ReporTrack.vb:4753`). */
const cardHeightPx = (item: ReporTrackReportItem): number => Math.round(((item.FontSize ?? 10) * 96) / 72) * 1.7;

/** Movement before a column drag starts reordering. */
const DRAG_THRESHOLD_PX = 5;

/**
 * The report canvas (§6 Phase 7) — legacy's design surface in `SQLReporting/ReporTrack.vb` / `ReportItemPanel.vb`.
 *
 * Bands (user decision C-4 / D-29: as legacy): Page Header, Details, the `--X (Footer)` group bands, Grand Total, Page
 * Footer, in legacy's section-list order. **Only Details of a Tabular report is columnar**; every other band — and every
 * band of a Worksheet report — is free-form, where X / Y / Width place each card. Positions are inches (1/16" snap) and
 * draw at 96 px/in (spike 0.1). The page edge is the page width (landscape swaps), with dashed margin lines.
 *
 * Deliberate structure differences from §5's fixed tree, recorded in §7: section nav, band canvas and card toolbar are
 * one component; field properties is an anchored overlay (`field-properties-popover`). Every item change goes through
 * `services/canvas-rules.ts` and is emitted whole (`changed`) — the host owns the definition.
 */
@Component({
  selector: 'cm-app-rde-report-canvas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FieldNavigatorComponent, FieldPropertiesPopoverComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './report-canvas.component.html',
  styleUrl: './report-canvas.component.scss',
  host: {
    '(document:mousemove)': 'onMouseMove($event)',
    '(document:mouseup)': 'onMouseUp($event)',
    '(document:click)': 'onDocumentClick($event)',
  },
})
export class ReportCanvasComponent {
  private reportingService = inject(ReportingService);
  private destroyRef = inject(DestroyRef);

  readonly report = input<ReporTrackReport>({});
  readonly trees = input<ReporTrackDataSource[]>([]);
  readonly readOnly = input<boolean>(false);
  readonly tempOid = input<() => number>(() => 0);
  /** Formulas the host has loaded (the library) — the hover text's "Formula Code" line reads them. */
  readonly formulas = input<ReporTrackFormula[]>([]);

  readonly changed = output<CanvasChange>();
  readonly orderByRequested = output<void>();
  /** Emitted when the "Add field" drawer open state changes - enables parent to persist per pill */
  readonly addFieldOpenChanged = output<boolean>();
  /**
   * The band the user is working in. The formula library needs it: legacy opens that library in detail mode
   * for the Details band and group mode for every other band (`ReporTrack.vb:8781-8786`) rather than asking
   * the user to choose a mode.
   */
  readonly activeSectionChanged = output<string>();

  readonly testIds = ReportCanvasTestIds;
  readonly pxPerInch = CSS_PX_PER_INCH;

  readonly activeSectionOid = signal<number | null>(null);
  readonly selectedOid = signal<number | null>(null);
  readonly navCollapsed = signal(false);
  readonly fullscreen = signal(false);
  readonly drag = signal<DragState | null>(null);
  readonly dragDelta = signal({ dx: 0, dy: 0 });
  readonly insertIndex = signal<number | null>(null);

  // ---- Add field: a dropdown on Page Header / Footer, the field navigator drawer on every other band
  readonly pageMenuOpen = signal(false);
  readonly pickerOpen = signal(false);
  readonly pickerFormulas = signal<ReporTrackFormula[]>([]);
  readonly pickerFormulasLoading = signal(false);
  private formulaLoad?: Subscription;

  private readonly bandRef = viewChild<ElementRef<HTMLElement>>('band');

  // ---- Field properties overlay: the item it edits and the button rect it hangs from
  readonly propertiesOid = signal<number | null>(null);
  readonly propertiesAnchor = signal<DOMRect | null>(null);
  /** Shown only while its item is still the selection — selecting anything else (or nothing) dismisses it. */
  readonly propertiesItem = computed(() => {
    const item = this.selected();
    return item && item.OID === this.propertiesOid() && this.propertiesAnchor() ? item : null;
  });

  // ---- Inline label edit
  readonly editingOid = signal<number | null>(null);
  readonly editingValue = signal('');
  private readonly labelInputRef = viewChild<ElementRef<HTMLInputElement>>('labelInput');

  readonly sections = computed(() => sectionsOf(this.report()));
  readonly activeSection = computed<CanvasSection | null>(() => {
    const list = this.sections();
    return list.find((s) => s.item.OID === this.activeSectionOid()) ?? list.find((s) => s.name === SectionName.Details) ?? list[0] ?? null;
  });
  readonly isTabular = computed(() => !!this.activeSection() && bandIsTabular(this.report(), this.activeSection()));
  readonly bandItems = computed(() => (this.activeSection() ? itemsIn(this.report(), this.activeSection().item.OID) : []));
  readonly columns = computed(() => (this.activeSection() ? tabularColumns(this.report(), this.activeSection().item.OID) : []));
  readonly pageWidthPx = computed(() => inchesToPx(pageWidthInches(this.report())));
  readonly marginLeftPx = computed(() => inchesToPx(this.report()?.MarginLeft ?? 0.25));
  readonly marginRightPx = computed(() => this.pageWidthPx() - inchesToPx(this.report()?.MarginRight ?? 0.25));
  /** Effective left margin for tabular columns: respects the first column's X when explicitly set
   * beyond the default margin (e.g., after Center Field on Page). This allows users to visually
   * center a column by shifting the whole flex row. */
  readonly tabularColumnsMarginLeftPx = computed(() => {
    const firstX = this.columns()[0]?.label?.X ?? 0;
    const defaultMargin = this.report()?.MarginLeft ?? 0.25;
    return inchesToPx(Math.max(defaultMargin, firstX));
  });
  readonly columnGapPx = computed(() => horizontalPaddingToInches(this.report()?.HorizontalFieldPadding ?? 1) * CSS_PX_PER_INCH);
  readonly bandHeightPx = computed(() => {
    const bottom = Math.max(0, ...this.bandItems().map((i) => inchesToPx(i.Y ?? 0) + cardHeightPx(i)));
    return Math.max(160, bottom + 48);
  });
  /** Size line under the "Page edge" caption — from the report's own page setup, never a hard-coded paper name. */
  readonly pageSizeLabel = computed(() => {
    const r = this.report();
    return `${r?.PageWidth ?? 8.5} × ${r?.PageLength ?? 11} in${r?.Landscape ? ', landscape' : ''}`;
  });
  readonly selected = computed(() => this.bandItems().find((i) => i.OID === this.selectedOid()) ?? null);
  readonly pickerPlacedKeys = computed<ReadonlySet<string>>(() => {
    const section = this.activeSection();
    return section ? placedKeysIn(this.report(), section.item.OID) : new Set();
  });
  /** Text + special fields are free-form-band only; a tabular Details takes fields and formulas (`ReporTrack.vb:5963-5967`). */
  readonly pickerSpecialFields = computed(() => {
    const section = this.activeSection();
    return section ? specialFieldsForBand(section.name, this.isTabular()) : [];
  });
  /**
   * Page Header / Footer take no data fields or formulas — legacy disables the field picker and Formulas there
   * (`ReporTrack.vb:6531`, `:5966`) — so their Add field is a Text + special-fields dropdown (prototype HeaderFieldDropdown).
   */
  readonly isPageBand = computed(() => {
    const name = this.activeSection()?.name;
    return name === SectionName.PageHeader || name === SectionName.PageFooter;
  });
  /**
   * The page-band dropdown: Regular (Text), then the band's special fields minus those already placed in it — so the
   * Header and Footer lists differ as their contents do (prototype; legacy's menu never hid a placed one).
   */
  readonly pageBandMenu = computed<ISymplContextualMenuItem[]>(() => {
    const section = this.activeSection();
    if (!section || !this.isPageBand()) {
      return [];
    }
    const placed = new Set(itemsIn(this.report(), section.item.OID).map((item) => item.Type));
    const available = this.pickerSpecialFields().filter((option) => !placed.has(option.type));
    return [
      { key: 'hdr-regular', text: 'Regular', isHeader: true },
      { key: PAGE_MENU_TEXT_KEY, text: 'Text', icon: 'si-type' },
      { key: 'hdr-special', text: 'Special fields', isHeader: true },
      ...(available.length
        ? available.map((option) => ({
            key: `${PAGE_MENU_SPECIAL_PREFIX}${option.type}`,
            text: option.text,
            icon: SPECIAL_FIELD_ICONS[option.type] ?? 'si-user',
          }))
        : [{ key: 'none', text: 'All special fields added', disabled: true }]),
    ];
  });

  constructor() {
    // Drop a selection that no longer exists (removed, or the band changed).
    effect(() => {
      const oid = this.selectedOid();
      if (oid !== null && !this.bandItems().some((i) => i.OID === oid)) {
        this.selectedOid.set(null);
      }
    });
    // Focus and select the inline label input as soon as it renders.
    effect(() => {
      const field = this.labelInputRef()?.nativeElement;
      if (field) {
        field.focus();
        field.select();
      }
    });
  }

  /** Public method called by parent to set drawer state on pill restore - avoids signal race conditions */
  setAddFieldOpen(open: boolean): void {
    if (open === this.pickerOpen()) {
      return;
    }
    this.pickerOpen.set(open);
    if (open) {
      this.loadPickerFormulas();
    } else {
      this.formulaLoad?.unsubscribe();
    }
  }

  // ---- Navigation

  /** Field count per band: Details counts columns (labels), the rest count items. */
  countOf(section: CanvasSection): number {
    const r = this.report();
    return bandIsTabular(r, section) ? tabularColumns(r, section.item.OID).length : itemsIn(r, section.item.OID).length;
  }

  sectionLabel(section: CanvasSection): string {
    return section.isGroup ? `Group: ${groupSectionFieldName(section.name)}` : section.name;
  }

  selectSection(section: CanvasSection): void {
    const changed = this.activeSection()?.item.OID !== section.item.OID;
    this.cancelLabelEdit();
    this.closeProperties();
    // Legacy's painter works within the band on screen (one section is drawn at a time).
    this.painterSourceOid.set(null);
    this.activeSectionOid.set(section.item.OID);
    this.selectedOid.set(null);
    this.pageMenuOpen.set(false);
    if (changed) {
      this.activeSectionChanged.emit(section.name);
    }
    // The open drawer follows the band (formulas and placed fields are per band); a page band has no drawer.
    if (changed && this.pickerOpen()) {
      if (this.isPageBand()) {
        this.closeAddField();
      } else {
        this.loadPickerFormulas();
      }
    }
  }

  /** The collapsed nav's icon per band (prototype SECTION_ICONS); sort-created group bands get a stack. */
  sectionIcon(section: CanvasSection): string {
    if (section.isGroup) {
      return 'si-layers';
    }
    switch (section.name) {
      case SectionName.PageHeader:
        return 'si-panel-top';
      case SectionName.GrandTotal:
        return 'si-sigma';
      case SectionName.PageFooter:
        return 'si-panel-bottom';
      default:
        return 'si-rows';
    }
  }

  toggleNav(): void {
    this.navCollapsed.update((v) => !v);
  }

  toggleFullscreen(): void {
    this.fullscreen.update((v) => !v);
  }

  onEscape(): void {
    if (this.totalTypeMenu()) {
      this.totalTypeMenu.set(false);
      return;
    }
    if (this.excelDataTypeMenu()) {
      this.excelDataTypeMenu.set(false);
      return;
    }
    if (this.pageDisplayMenu()) {
      this.pageDisplayMenu.set(false);
      return;
    }
    if (this.painterSourceOid() !== null) {
      this.painterSourceOid.set(null);
      return;
    }
    if (this.fullscreen()) {
      this.fullscreen.set(false);
    }
  }

  /** Close toolbar dropdowns on outside click */
  onDocumentClick(event: MouseEvent): void {
    if (!this.totalTypeMenu() && !this.excelDataTypeMenu() && !this.pageDisplayMenu()) {
      return;
    }
    const target = event.target as HTMLElement;
    // Keep menu open if clicking inside a dropdown wrapper
    if (target.closest('.toolbar-menu-wrapper')) {
      return;
    }
    this.totalTypeMenu.set(false);
    this.excelDataTypeMenu.set(false);
    this.pageDisplayMenu.set(false);
  }

  // ---- Rendering helpers

  px(inches: number): number {
    return inchesToPx(inches ?? 0);
  }

  cardHeight(item: ReporTrackReportItem): number {
    return cardHeightPx(item);
  }

  cardText(item: ReporTrackReportItem): string {
    if (item.Type === ReportItemType.SqlDataField || item.Type === ReportItemType.FormulaField) {
      return `[${item.DisplayName ?? ''}]`;
    }
    return item.DisplayName || (item.Type === ReportItemType.FreeText ? '(text)' : '');
  }

  cardStyle(item: ReporTrackReportItem): Record<string, string> {
    const style = item.FontStyle ?? 0;
    const decorations = [
      hasFontStyle(style, FontStyleFlag.Underline) ? 'underline' : '',
      hasFontStyle(style, FontStyleFlag.Strikeout) ? 'line-through' : '',
    ].filter((d) => !!d);
    // When item.Font/FontSize are set they override the Alloy canvas-type mixin; absent values fall back to
    // the SCSS .column-label/.column-data @include canvas-type('bodysm') defaults.
    return {
      'font-weight': hasFontStyle(style, FontStyleFlag.Bold) ? 'bold' : 'normal',
      'font-style': hasFontStyle(style, FontStyleFlag.Italic) ? 'italic' : 'normal',
      'text-decoration': decorations.length ? decorations.join(' ') : 'none',
      'text-align': toAlignment(item.Justification),
      'white-space': item.WordWrap ? 'normal' : 'nowrap',
      color: argbToHex(item.FontColor),
      ...(item.Font ? { 'font-family': item.Font } : {}),
      ...(item.FontSize > 0 ? { 'font-size': `${item.FontSize}pt` } : {}),
    };
  }

  /** Free-form card position, including the live drag offset. */
  cardLeft(item: ReporTrackReportItem): number {
    const d = this.drag();
    return this.px(item.X) + (d?.active && d.mode === 'move' && d.oid === item.OID ? this.dragDelta().dx : 0);
  }

  cardTop(item: ReporTrackReportItem): number {
    const d = this.drag();
    return this.px(item.Y) + (d?.active && d.mode === 'move' && d.oid === item.OID ? this.dragDelta().dy : 0);
  }

  cardWidth(item: ReporTrackReportItem): number {
    const d = this.drag();
    const extra = d?.active && d.mode === 'resize' && d.oid === item.OID ? this.dragDelta().dx : 0;
    return Math.max(6, this.px(item.Width) + extra);
  }

  columnWidth(label: ReporTrackReportItem): number {
    return this.cardWidth(label);
  }

  // ---- Mouse: move / resize / reorder (native events, §0)

  select(item: ReporTrackReportItem, event?: Event): void {
    event?.stopPropagation();
    if (this.applyFormatPainter(item)) {
      return;
    }
    this.selectedOid.set(item.OID);
  }

  startMove(item: ReporTrackReportItem, event: MouseEvent): void {
    const painting = this.painterSourceOid() !== null;
    this.select(item, event);
    if (painting || this.readOnly() || event.button !== 0) {
      return;
    }
    event.preventDefault();
    this.beginDrag('move', item, event);
  }

  startResize(item: ReporTrackReportItem, event: MouseEvent): void {
    event.stopPropagation();
    if (this.readOnly() || event.button !== 0) {
      return;
    }
    event.preventDefault();
    this.selectedOid.set(item.OID);
    this.beginDrag('resize', item, event);
  }

  startReorder(label: ReporTrackReportItem, index: number, event: MouseEvent): void {
    const painting = this.painterSourceOid() !== null;
    this.select(label, event);
    if (painting || this.readOnly() || event.button !== 0) {
      return;
    }
    event.preventDefault();
    this.beginDrag('reorder', label, event, index);
  }

  private beginDrag(mode: DragState['mode'], item: ReporTrackReportItem, event: MouseEvent, columnIndex?: number): void {
    this.dragDelta.set({ dx: 0, dy: 0 });
    this.drag.set({
      mode,
      oid: item.OID,
      startX: event.clientX,
      startY: event.clientY,
      origX: item.X ?? 0,
      origY: item.Y ?? 0,
      origWidth: item.Width ?? 0,
      columnIndex,
      active: mode !== 'reorder',
    });
  }

  onMouseMove(event: MouseEvent): void {
    const d = this.drag();
    if (!d) {
      return;
    }
    const dx = event.clientX - d.startX;
    const dy = event.clientY - d.startY;
    if (d.mode === 'reorder') {
      if (!d.active && Math.abs(dx) < DRAG_THRESHOLD_PX) {
        return;
      }
      if (!d.active) {
        this.drag.set({ ...d, active: true });
      }
      this.insertIndex.set(this.columnIndexAt(event.clientX));
    }
    this.dragDelta.set({ dx, dy });
  }

  onMouseUp(event: MouseEvent): void {
    const d = this.drag();
    if (!d) {
      return;
    }
    this.drag.set(null);
    const { dx, dy } = { dx: event.clientX - d.startX, dy: event.clientY - d.startY };
    this.dragDelta.set({ dx: 0, dy: 0 });
    const section = this.activeSection();
    if (!section || !d.active) {
      this.insertIndex.set(null);
      return;
    }
    if (d.mode === 'move' && (dx || dy)) {
      this.emit(moveItem(this.report(), d.oid, pxToInches(this.px(d.origX) + dx), pxToInches(this.px(d.origY) + dy)));
    } else if (d.mode === 'resize' && dx) {
      this.emit(resizeItem(this.report(), section, d.oid, pxToInches(this.px(d.origWidth) + dx)));
    } else if (d.mode === 'reorder') {
      const to = this.insertIndex();
      this.insertIndex.set(null);
      if (to !== null && d.columnIndex !== undefined) {
        this.emit(reorderColumn(this.report(), section.item.OID, d.columnIndex, to));
      }
    }
  }

  /** Insertion index for a column drag: columns whose midpoint lies left of the cursor. */
  private columnIndexAt(clientX: number): number {
    const band = this.bandRef()?.nativeElement;
    if (!band) {
      return 0;
    }
    const cells = Array.from(band.querySelectorAll<HTMLElement>('[data-column-index]'));
    return cells.filter((cell) => {
      const rect = cell.getBoundingClientRect();
      return rect.left + rect.width / 2 < clientX;
    }).length;
  }

  // ---- Card toolbar

  setAlignment(code: string): void {
    const item = this.selected();
    if (item && !this.readOnly()) {
      this.emit(updateItem(this.report(), item.OID, { Justification: code }));
    }
  }

  isAligned(code: string): boolean {
    return toAlignment(this.selected()?.Justification) === toAlignment(code);
  }

  // ---- Center Field on Page (legacy `tbtnCenterAcrossPage` / `CenterAcrossPage`, `ReporTrack.vb:5168-5181`)
  //
  // Horizontally centers the selected field on the page: X = (pageWidth / 2) - (fieldWidth / 2).
  // Also sets Justification to Center so the text inside the field is centered too.
  // Works on free-form bands (Page Header/Footer, Grand Total, Group bands) AND tabular Details:
  // for tabular, the first column's X value is used as the columns container's margin-left,
  // visually shifting the whole column set to the centered position.

  /** Center Field on Page is always available when an item is selected. */
  readonly canCenterFieldOnPage = computed(() => {
    return !!this.selected();
  });

  /** Returns true when the selected field is currently centered on the page.
   * Used to show the pressed/highlighted state on the Center Field on Page button. */
  readonly isCenteredOnPage = computed(() => {
    const item = this.selected();
    if (!item) {
      return false;
    }
    const pageWidth = pageWidthInches(this.report());
    const fieldWidth = item.Width ?? 0;
    const expectedCenterX = Math.max(0, pageWidth / 2 - fieldWidth / 2);
    // Compare the item's X with the expected center (small tolerance for floating-point values).
    const currentX = item.X ?? 0;
    const isXCentered = Math.abs(currentX - expectedCenterX) < 0.01;
    // Also require Center justification (both conditions together make it a "center on page" state).
    // toAlignment returns 'left' | 'center' | 'right' (CSS-ready); Justification.Center is 'C' (storage code).
    const isJustifyCentered = toAlignment(item.Justification) === 'center';
    return isXCentered && isJustifyCentered;
  });

  /** Centers the selected field horizontally on the page (legacy CenterAcrossPage behavior).
   * For tabular Details columns, we center both the label AND its associated data item. */
  centerFieldOnPage(): void {
    const item = this.selected();
    if (!item || this.readOnly() || !this.canCenterFieldOnPage()) {
      return;
    }
    const pageWidth = pageWidthInches(this.report());
    const fieldWidth = item.Width ?? 0;
    const centeredX = pageWidth / 2 - fieldWidth / 2;
    const newX = Math.max(0, centeredX);

    let next = updateItem(this.report(), item.OID, { X: newX, Justification: Justification.Center });

    // For tabular Details, also update the associated data/label pair so both center together.
    // The grid layout (adjustTabularDetails) sorts by X and would re-arrange — bypassing it here
    // by applying the update directly to the report.
    if (this.isTabular()) {
      const associatedOid = item.AssociatedReportItemOID
        ?? next.ReportItems?.find((i) => i.AssociatedReportItemOID === item.OID)?.OID;
      if (associatedOid) {
        next = updateItem(next, associatedOid, { X: newX, Justification: Justification.Center });
      }
    }
    this.emit(next);
  }

  /** Word wrap (`WordWrap = true`) or Truncate (`false`) — two explicit buttons, as in the prototype. */
  setWrap(wrap: boolean): void {
    const item = this.selected();
    if (item && !this.readOnly() && !!item.WordWrap !== wrap) {
      this.emit(updateItem(this.report(), item.OID, { WordWrap: wrap }));
    }
  }

  alignOf(item: ReporTrackReportItem): string {
    return toAlignment(item?.Justification);
  }

  /** The column being dragged by its grip — dimmed while the insert line tracks the drop point. */
  isReordering(label: ReporTrackReportItem): boolean {
    const d = this.drag();
    return !!d?.active && d.mode === 'reorder' && d.oid === label.OID;
  }

  // ---- Inline label edit

  /** Labels and free text carry editable text — the same items Field properties offers Display name for. */
  isTextEditable(item: ReporTrackReportItem): boolean {
    return item?.Type === ReportItemType.Label || item?.Type === ReportItemType.FreeText;
  }

  startLabelEdit(item: ReporTrackReportItem, event?: Event): void {
    event?.stopPropagation();
    if (this.readOnly() || !this.isTextEditable(item)) {
      return;
    }
    this.selectedOid.set(item.OID);
    this.editingValue.set(item.DisplayName ?? '');
    this.editingOid.set(item.OID);
  }

  /** Enter / blur. An emptied label keeps its old text rather than leaving a blank column heading. */
  commitLabelEdit(): void {
    const oid = this.editingOid();
    if (oid === null) {
      return;
    }
    this.editingOid.set(null);
    const item = itemsIn(this.report(), this.activeSection()?.item.OID ?? -1).find((i) => i.OID === oid);
    const value = this.editingValue();
    if (item && !this.readOnly() && value.trim() && value !== (item.DisplayName ?? '')) {
      this.emit(updateItem(this.report(), oid, { DisplayName: value }));
    }
  }

  cancelLabelEdit(): void {
    this.editingOid.set(null);
  }

  readonly alignments = [
    { code: Justification.Left, icon: 'si-align-left', label: 'Align left', testId: ReportCanvasTestIds.alignLeft },
    { code: Justification.Center, icon: 'si-align-center', label: 'Align center', testId: ReportCanvasTestIds.alignCenter },
    { code: Justification.Right, icon: 'si-align-right', label: 'Align right', testId: ReportCanvasTestIds.alignRight },
  ];

  /** Order by is offered on Details data items only (legacy right-click Order By, Details only). */
  readonly canOrderBySelected = computed(() => {
    const item = this.selected();
    return (
      !!item &&
      this.activeSection()?.name === SectionName.Details &&
      (item.Type === ReportItemType.SqlDataField || item.Type === ReportItemType.FormulaField)
    );
  });

  orderBySelected(): void {
    const item = this.selected();
    if (!item || this.readOnly() || !this.canOrderBySelected()) {
      return;
    }
    this.emit(createGroupSection(this.report(), item, this.tempOid()));
  }

  // ---- Total Type (Grand Total / Group bands) — legacy `cmnuReportItem_TotalType`
  //
  // Legacy allows setting a total aggregation on data/formula fields in Grand Total or Group bands.
  // Values map to `ReporTrack_GroupTotalType` enum: None=0, Average=1, Count=2, DistinctCount=3,
  // Max=4, Min=5, Sum=6. See `ServerClasses.vb:13398`.
  private readonly totalTypeLabels: ReadonlyArray<{ key: number; label: string }> = [
    { key: 0, label: 'None' },
    { key: 1, label: 'Average' },
    { key: 2, label: 'Count' },
    { key: 3, label: 'Distinct Count' },
    { key: 4, label: 'Max' },
    { key: 5, label: 'Min' },
    { key: 6, label: 'Sum' },
  ];

  /**
   * The menu by the field's data type — legacy `mnuReportItem_Popup` / `ShowAvgSumAggregationFunctions`
   * (`ReporTrack.vb:4825-4873`): Date, Moment and String fields get Count, Distinct Count, Max, Min; every other type
   * adds Average and Sum. "None" is never offered.
   */
  readonly totalTypeOptions = computed<ReadonlyArray<{ key: number; label: string }>>(() => {
    const type = this.selected()?.DataType ?? SqlDataType.StringValue;
    const textual = type === SqlDataType.Date || type === SqlDataType.Moment || type === SqlDataType.StringValue;
    const keys = textual ? [2, 3, 4, 5] : [1, 2, 3, 4, 5, 6];
    return this.totalTypeLabels.filter((o) => keys.includes(o.key));
  });

  /**
   * The total the menu shows as current. Legacy forces a stored value the menu does not offer to Count when the menu
   * opens (`:4830-4840`); here the stored value is left untouched — Count is only what the menu shows until a choice is made.
   */
  private readonly effectiveTotalType = computed(() => {
    const value = this.selected()?.GroupTotalType ?? 0;
    return this.totalTypeOptions().some((o) => o.key === value) ? value : 2;
  });

  /** Total Type is offered on data/formula fields in Grand Total or Group bands (legacy only shows menu here). */
  readonly canSetTotalType = computed(() => {
    const item = this.selected();
    const sectionName = this.activeSection()?.name ?? '';
    return (
      !!item &&
      (sectionName === SectionName.GrandTotal || isGroupSectionName(sectionName)) &&
      (item.Type === ReportItemType.SqlDataField || item.Type === ReportItemType.FormulaField)
    );
  });

  readonly totalTypeMenu = signal(false);

  currentTotalTypeLabel(): string {
    const value = this.effectiveTotalType();
    return this.totalTypeLabels.find((o) => o.key === value)?.label ?? 'Count';
  }

  isTotalType(value: number): boolean {
    return this.effectiveTotalType() === value;
  }

  setTotalType(value: number): void {
    const item = this.selected();
    this.totalTypeMenu.set(false);
    if (!item || this.readOnly()) {
      return;
    }
    if ((item.GroupTotalType ?? 0) === value) {
      return;
    }
    this.emit(updateItem(this.report(), item.OID, { GroupTotalType: value }));
  }

  toggleTotalTypeMenu(event: Event): void {
    event.stopPropagation();
    if (!this.canSetTotalType() || this.readOnly()) {
      return;
    }
    this.totalTypeMenu.update((open) => !open);
  }

  // ---- Excel Data Type (Details band) — legacy `cmnuReportItem_ExcelType`
  //
  // Legacy allows setting Excel export data type on data/formula fields in Details band.
  // Values map to `ReporTrack_ExcelDataType` enum: General=0, Text=1, ExcelDate=2, Time=3, Numeric=4.
  // See `ServerClasses.vb:13390`. Legacy's menu has only the first four (`ReporTrack.vb:2377`; Numeric is
  // commented out in Properties) — a stored Numeric is echoed and named, never offered.
  readonly excelDataTypeOptions: ReadonlyArray<{ key: number; label: string }> = [
    { key: 0, label: 'General' },
    { key: 1, label: 'Text' },
    { key: 2, label: 'Date' },
    { key: 3, label: 'Time' },
  ];
  private readonly excelDataTypeLabels: ReadonlyArray<{ key: number; label: string }> = [
    ...this.excelDataTypeOptions,
    { key: 4, label: 'Numeric' },
  ];

  /**
   * Excel Data Type is offered on data/formula fields in the Details band of a Tabular report — legacy
   * `AllowExcelDataTypeEdit` (`ReporTrack.vb:5930`, "only show ExcelDataType options for tabular reports").
   */
  readonly canSetExcelDataType = computed(() => {
    const item = this.selected();
    return (
      !!item &&
      this.activeSection()?.name === SectionName.Details &&
      (this.report()?.ReportStyle ?? ReportStyle.Tabular) === ReportStyle.Tabular &&
      (item.Type === ReportItemType.SqlDataField || item.Type === ReportItemType.FormulaField)
    );
  });

  readonly excelDataTypeMenu = signal(false);

  currentExcelDataTypeLabel(): string {
    const value = this.selected()?.ExcelDataType ?? 0;
    return this.excelDataTypeLabels.find((o) => o.key === value)?.label ?? 'General';
  }

  isExcelDataType(value: number): boolean {
    return (this.selected()?.ExcelDataType ?? 0) === value;
  }

  setExcelDataType(value: number): void {
    const item = this.selected();
    this.excelDataTypeMenu.set(false);
    if (!item || this.readOnly()) {
      return;
    }
    if ((item.ExcelDataType ?? 0) === value) {
      return;
    }
    this.emit(updateItem(this.report(), item.OID, { ExcelDataType: value }));
  }

  toggleExcelDataTypeMenu(event: Event): void {
    event.stopPropagation();
    if (!this.canSetExcelDataType() || this.readOnly()) {
      return;
    }
    this.excelDataTypeMenu.update((open) => !open);
  }

  // ---- Suppress Duplicates (Tabular Details) — legacy `cmnuReportItem_SuppDups` (`ReporTrack.vb:4874-4886`)

  /** Legacy `AllowSupDupsEdit` (`ReporTrack.vb:5931`) — the same rule as `AllowExcelDataTypeEdit`. */
  readonly canSuppressDuplicates = this.canSetExcelDataType;

  toggleSuppressDuplicates(): void {
    const item = this.selected();
    if (!item || this.readOnly() || !this.canSuppressDuplicates()) {
      return;
    }
    this.emit(updateItem(this.report(), item.OID, { SuppressDuplicates: !item.SuppressDuplicates }));
  }

  // ---- Display On First / Last Page Only (Page Header / Footer) — legacy Properties checkboxes
  //      (`ReportItemProperties.vb:643-653`, mutually exclusive `:2892-2915`)

  readonly pageDisplayOptions: ReadonlyArray<{ key: PageDisplay; label: string }> = [
    { key: 'all', label: 'All pages' },
    { key: 'first', label: 'First page only' },
    { key: 'last', label: 'Last page only' },
  ];

  /** Legacy `AllowFLPageOnlyEdit` (`ReporTrack.vb:5934`): any item in Page Header or Page Footer. */
  readonly canSetPageDisplay = computed(() => !!this.selected() && this.isPageBand());

  readonly pageDisplayMenu = signal(false);

  private readonly pageDisplay = computed<PageDisplay>(() => {
    const item = this.selected();
    return item?.DisplayOnFirstPageOnly ? 'first' : item?.DisplayOnLastPageOnly ? 'last' : 'all';
  });

  currentPageDisplayLabel(): string {
    return this.pageDisplayOptions.find((o) => o.key === this.pageDisplay())?.label ?? 'All pages';
  }

  isPageDisplay(value: PageDisplay): boolean {
    return this.pageDisplay() === value;
  }

  setPageDisplay(value: PageDisplay): void {
    const item = this.selected();
    this.pageDisplayMenu.set(false);
    if (!item || this.readOnly() || this.pageDisplay() === value) {
      return;
    }
    this.emit(
      updateItem(this.report(), item.OID, {
        DisplayOnFirstPageOnly: value === 'first',
        DisplayOnLastPageOnly: value === 'last',
      })
    );
  }

  togglePageDisplayMenu(event: Event): void {
    event.stopPropagation();
    if (!this.canSetPageDisplay() || this.readOnly()) {
      return;
    }
    this.pageDisplayMenu.update((open) => !open);
  }

  // ---- Format Painter — legacy `tbtnFormatPainter` + `ReportItemPanel` click (`ReportItemPanel.vb:242-256`):
  //      arm on the selected item, then the next item clicked takes its format; one use per arm.

  readonly painterSourceOid = signal<number | null>(null);

  toggleFormatPainter(): void {
    const item = this.selected();
    if (!item || this.readOnly()) {
      return;
    }
    this.painterSourceOid.set(this.painterSourceOid() === item.OID ? null : item.OID);
  }

  /** When armed, paint `target` and disarm. True when the click was consumed by the painter. */
  private applyFormatPainter(target: ReporTrackReportItem): boolean {
    const sourceOid = this.painterSourceOid();
    if (sourceOid === null || sourceOid === target.OID) {
      return false;
    }
    this.painterSourceOid.set(null);
    const source = this.bandItems().find((i) => i.OID === sourceOid);
    if (!source || this.readOnly()) {
      return false;
    }
    this.selectedOid.set(target.OID);
    this.emit(updateItem(this.report(), target.OID, formatPainterPatch(source, target)));
    return true;
  }

  // ---- Hover text — legacy `GetMetaData` (`ReporTrack.vb:4684-4739`)

  private readonly formulaCodes = computed(() => {
    const map = new Map<number, string>();
    [...(this.pickerFormulas() ?? []), ...(this.formulas() ?? [])].forEach((f) => {
      if (f?.OID) {
        map.set(f.OID, f.DisplayableFormulaCode ?? '');
      }
    });
    return map;
  });

  itemTooltip(item: ReporTrackReportItem): string {
    const codes = this.formulaCodes();
    return fieldMetaData(item, this.report(), (oid) => codes.get(oid) ?? '');
  }

  removeSelected(): void {
    const item = this.selected();
    const section = this.activeSection();
    if (!item || !section || this.readOnly()) {
      return;
    }
    this.emit(removeItem(this.report(), section, item.OID));
  }

  /** Opens the Field properties overlay anchored to the toolbar button that was clicked (toggles if already open). */
  openProperties(event: Event): void {
    const item = this.selected();
    if (!item) {
      return;
    }
    if (this.propertiesOid() === item.OID) {
      this.closeProperties();
      return;
    }
    const anchor = (event.currentTarget as HTMLElement | null)?.getBoundingClientRect();
    if (anchor) {
      this.propertiesAnchor.set(anchor);
      this.propertiesOid.set(item.OID);
    }
  }

  closeProperties(): void {
    this.propertiesOid.set(null);
    this.propertiesAnchor.set(null);
  }

  onPropertiesApplied(patch: Partial<ReporTrackReportItem>): void {
    const oid = this.propertiesOid();
    this.closeProperties();
    if (oid !== null && !this.readOnly()) {
      this.emit(updateItem(this.report(), oid, patch));
    }
  }

  /** The "Field" read-out: a label names the data item it heads; everything else names itself. */
  propertiesFieldName(item: ReporTrackReportItem): string {
    if (item.Type === ReportItemType.Label && item.AssociatedReportItemOID) {
      return this.bandItems().find((i) => i.OID === item.AssociatedReportItemOID)?.DisplayName ?? item.DisplayName ?? '';
    }
    return item.DisplayName ?? '';
  }

  // ---- Add field

  /** "+ Add field" — the page-band dropdown, or the in-canvas field navigator drawer (prototype DetailsFieldNavigator). */
  toggleAddField(): void {
    if (this.isPageBand()) {
      this.pageMenuOpen.update((open) => !open && !this.readOnly());
      return;
    }
    if (this.pickerOpen()) {
      this.closeAddField();
      return;
    }
    if (!this.activeSection() || this.readOnly()) {
      return;
    }
    this.pickerOpen.set(true);
    this.addFieldOpenChanged.emit(true);
    this.loadPickerFormulas();
  }

  closeAddField(): void {
    this.pickerOpen.set(false);
    this.addFieldOpenChanged.emit(false);
    this.formulaLoad?.unsubscribe();
  }

  /** Details takes detail formulas, the other bands group formulas (`ReporTrack.vb:8727-8731`) — reloaded per band. */
  private loadPickerFormulas(): void {
    const section = this.activeSection();
    this.formulaLoad?.unsubscribe();
    this.pickerFormulas.set([]);
    const sources = (this.report()?.DataSources ?? []).map(schemaTableOf);
    if (!section || !sources.length) {
      this.pickerFormulasLoading.set(false);
      return;
    }
    this.pickerFormulasLoading.set(true);
    this.formulaLoad = this.reportingService
      .getAvailableFormulas(sources, section.name === SectionName.Details)
      .pipe(
        catchError(() => of([])),
        take(1),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((formulas) => {
        this.pickerFormulas.set(formulas ?? []);
        this.pickerFormulasLoading.set(false);
      });
  }

  onPageMenuSelected(event: Event): void {
    const key = String((event as CustomEvent<string | number>).detail ?? '');
    this.pageMenuOpen.set(false);
    if (key === PAGE_MENU_TEXT_KEY) {
      this.onFieldChosen({ kind: 'text' });
      return;
    }
    if (key.startsWith(PAGE_MENU_SPECIAL_PREFIX)) {
      const type = key.slice(PAGE_MENU_SPECIAL_PREFIX.length);
      const option = this.pickerSpecialFields().find((o) => String(o.type) === type);
      if (option) {
        this.onFieldChosen({ kind: 'special', option });
      }
    }
  }

  onFieldChosen(choice: AddFieldChoice): void {
    const section = this.activeSection();
    if (section && !this.readOnly()) {
      this.place(section, choice);
    }
  }

  private place(section: CanvasSection, choice: AddFieldChoice): void {
    const report = this.report();
    const temp = this.tempOid();
    switch (choice.kind) {
      case 'field': {
        const placed = placeField(report, section, {
          sourceData: choice.sourceData,
          displayName: choice.displayName,
          lastField: choice.lastField,
          hasMethod: choice.hasMethod,
          rightClickCode: choice.rightClickCode,
          rightClickSourceSchemaTable: choice.rightClickSourceSchemaTable,
        }, temp);
        this.selectedOid.set(placed.dataOid);
        this.emit(placed.report, choice.sourcePath);
        return;
      }
      case 'formula': {
        const placed = placeField(report, section, {
          sourceData: [],
          displayName: choice.formula.DisplayName ?? '',
          lastField: null,
          hasMethod: false,
          formulaOid: choice.formula.OID,
          formulaResultType: sqlDataTypeFromName(choice.formula.ResultDataType ?? 'Numeric'),
        }, temp);
        this.selectedOid.set(placed.dataOid);
        this.emit(placed.report);
        return;
      }
      case 'text': {
        const placed = placeFreeText(report, section, temp);
        this.selectedOid.set(placed.oid);
        this.emit(placed.report);
        return;
      }
      case 'special': {
        const placed = placeSpecialField(report, section, choice.option, temp);
        this.selectedOid.set(placed.oid);
        this.emit(placed.report);
        return;
      }
    }
  }

  isGroupBand(section: CanvasSection): boolean {
    return isGroupSectionName(section?.name ?? '');
  }

  private emit(report: ReporTrackReport, sourcePath?: ReporTrackDataSource[]): void {
    if (report !== this.report()) {
      this.changed.emit({ report, sourcePath });
    }
  }
}
