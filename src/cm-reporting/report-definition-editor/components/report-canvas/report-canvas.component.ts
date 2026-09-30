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
import { catchError, of, take } from 'rxjs';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import { ReporTrackReportItem } from 'projects/cm-midas-api/model/reporTrackReportItem';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ReportingService } from 'src/cm-services/reporting/reporting.service';
import {
  bandIsTabular,
  CanvasSection,
  createGroupSection,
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
  inchesToPx,
  isGroupSectionName,
  groupSectionFieldName,
  Justification,
  pxToInches,
  ReportItemType,
  SectionName,
  specialFieldsForBand,
  toAlignment,
} from '../../services/report-canvas-data';
import { AddFieldChoice, AddFieldModalComponent } from './components/add-field-modal/add-field-modal.component';
import { CardPropertiesModalComponent } from './components/card-properties-modal/card-properties-modal.component';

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
  properties: 'rde-canvas-properties',
  orderByField: 'rde-canvas-order-by-field',
  remove: 'rde-canvas-remove',
  empty: 'rde-canvas-empty',
} as const;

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
 * one component; card properties is a dialog, not `sympl-overlay-panel`. Every item change goes through
 * `services/canvas-rules.ts` and is emitted whole (`changed`) — the host owns the definition.
 */
@Component({
  selector: 'cm-app-rde-report-canvas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './report-canvas.component.html',
  styleUrl: './report-canvas.component.scss',
  host: {
    '(document:mousemove)': 'onMouseMove($event)',
    '(document:mouseup)': 'onMouseUp($event)',
  },
})
export class ReportCanvasComponent {
  private modalService = inject(BsModalService);
  private reportingService = inject(ReportingService);
  private destroyRef = inject(DestroyRef);

  readonly report = input<ReporTrackReport>({});
  readonly trees = input<ReporTrackDataSource[]>([]);
  readonly readOnly = input<boolean>(false);
  readonly tempOid = input<() => number>(() => 0);

  readonly changed = output<CanvasChange>();
  readonly orderByRequested = output<void>();

  readonly testIds = ReportCanvasTestIds;
  readonly pxPerInch = CSS_PX_PER_INCH;

  readonly activeSectionOid = signal<number | null>(null);
  readonly selectedOid = signal<number | null>(null);
  readonly navCollapsed = signal(false);
  readonly fullscreen = signal(false);
  readonly drag = signal<DragState | null>(null);
  readonly dragDelta = signal({ dx: 0, dy: 0 });
  readonly insertIndex = signal<number | null>(null);

  private readonly bandRef = viewChild<ElementRef<HTMLElement>>('band');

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

  constructor() {
    // Drop a selection that no longer exists (removed, or the band changed).
    effect(() => {
      const oid = this.selectedOid();
      if (oid !== null && !this.bandItems().some((i) => i.OID === oid)) {
        this.selectedOid.set(null);
      }
    });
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
    this.activeSectionOid.set(section.item.OID);
    this.selectedOid.set(null);
  }

  toggleNav(): void {
    this.navCollapsed.update((v) => !v);
  }

  toggleFullscreen(): void {
    this.fullscreen.update((v) => !v);
  }

  onEscape(): void {
    if (this.fullscreen()) {
      this.fullscreen.set(false);
    }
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
    return {
      'font-family': item.Font || 'inherit',
      'font-size': `${item.FontSize ?? 10}pt`,
      'font-weight': hasFontStyle(style, FontStyleFlag.Bold) ? 'bold' : 'normal',
      'font-style': hasFontStyle(style, FontStyleFlag.Italic) ? 'italic' : 'normal',
      'text-decoration': decorations.length ? decorations.join(' ') : 'none',
      'text-align': toAlignment(item.Justification),
      'white-space': item.WordWrap ? 'normal' : 'nowrap',
      color: argbToHex(item.FontColor),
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
    this.selectedOid.set(item.OID);
  }

  startMove(item: ReporTrackReportItem, event: MouseEvent): void {
    this.select(item, event);
    if (this.readOnly() || event.button !== 0) {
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
    this.select(label, event);
    if (this.readOnly() || event.button !== 0) {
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

  toggleWrap(): void {
    const item = this.selected();
    if (item && !this.readOnly()) {
      this.emit(updateItem(this.report(), item.OID, { WordWrap: !item.WordWrap }));
    }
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

  removeSelected(): void {
    const item = this.selected();
    const section = this.activeSection();
    if (!item || !section || this.readOnly()) {
      return;
    }
    this.emit(removeItem(this.report(), section, item.OID));
  }

  openProperties(): void {
    const item = this.selected();
    const section = this.activeSection();
    if (!item || !section) {
      return;
    }
    const ref = this.modalService.show(
      CardPropertiesModalComponent,
      Utilities.getModalOptions<CardPropertiesModalComponent>(
        { item, sectionName: section.name, isTabularDetails: this.isTabular(), readOnly: this.readOnly() },
        'modal-lg rde-card-properties-dialog'
      )
    );
    ref.content?.applied
      ?.pipe(take(1), takeUntilDestroyed(this.destroyRef))
      ?.subscribe((patch: Partial<ReporTrackReportItem>) => this.emit(updateItem(this.report(), item.OID, patch)));
  }

  // ---- Add field

  openAddField(): void {
    const section = this.activeSection();
    if (!section || this.readOnly()) {
      return;
    }
    const tabular = this.isTabular();
    const detail = section.name === SectionName.Details;
    const sources = (this.report()?.DataSources ?? []).map(schemaTableOf);
    const formulas$ = sources.length
      ? this.reportingService.getAvailableFormulas(sources, detail).pipe(catchError(() => of([])))
      : of([]);
    formulas$.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe((formulas) => {
      const ref = this.modalService.show(
        AddFieldModalComponent,
        Utilities.getModalOptions<AddFieldModalComponent>(
          {
            bandName: this.sectionLabel(section),
            trees: this.trees() ?? [],
            placedKeys: placedKeysIn(this.report(), section.item.OID),
            specialFields: specialFieldsForBand(section.name, tabular),
            allowText: !tabular,
            formulas,
          },
          'modal-xl rde-add-field-dialog'
        )
      );
      ref.content?.chosen
        ?.pipe(take(1), takeUntilDestroyed(this.destroyRef))
        ?.subscribe((choice: AddFieldChoice) => this.place(section, choice));
    });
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
