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
import { CommonModule, DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { take } from 'rxjs';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ISymplContextualMenuItem } from '@symplr-ux/alloy-components/dist/types/model/SymplContextualMenuItem.model';
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { ReporTrackDataSourceField } from 'projects/cm-midas-api/model/reporTrackDataSourceField';
import { ReporTrackFormula } from 'projects/cm-midas-api/model/reporTrackFormula';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { ReportingService } from 'src/cm-services/reporting/reporting.service';
import { isRootSource, schemaTableOf } from '../../../../services/data-source-rules';
import {
  buildFieldOptionCode,
  canTrim,
  FieldOption,
  FieldOptionCode,
  fieldOptionFromKey,
  fieldOptionMenu,
  FieldOptionInputs,
  orderedByFieldName,
  TRIM_NEEDS_STRING_MESSAGE,
} from '../../../../services/field-operation-rules';
import { FieldOptionPromptModalComponent } from '../../../field-option-prompt-modal/field-option-prompt-modal.component';
import {
  fieldKey,
  FieldSearchResult,
  isTraversable,
  pickDisplayName,
  searchFields,
  sortAttributes,
  sortSources,
  sourceNodeKey,
} from '../../../../services/field-tree';
import { SpecialFieldOption } from '../../../../services/report-canvas-data';
import { TraversalAttributeModalComponent } from '../../../traversal-attribute-modal/traversal-attribute-modal.component';

/** What the navigator hands back to the canvas — one per click; the drawer stays open. */
export type AddFieldChoice =
  | {
      kind: 'field';
      sourceData: string[];
      displayName: string;
      lastField: ReporTrackDataSourceField;
      hasMethod: boolean;
      sourcePath: ReporTrackDataSource[];
      /** A field option (⚙): its `RightClickCode` and the table it is evaluated against. */
      rightClickCode?: string;
      rightClickSourceSchemaTable?: string;
    }
  | { kind: 'formula'; formula: ReporTrackFormula }
  | { kind: 'text' }
  | { kind: 'special'; option: SpecialFieldOption };

/** The left-pane node whose contents fill the right pane. */
type NavSelection =
  | { kind: 'source'; key: string; source: ReporTrackDataSource; path: ReporTrackDataSource[] }
  | { kind: 'formulas' }
  | { kind: 'regular' };

/** `data-testid` constants. */
export const FieldNavigatorTestIds = {
  drawer: 'rde-field-navigator',
  close: 'rde-field-navigator-close',
  source: 'rde-field-navigator-source',
  formulas: 'rde-field-navigator-formulas',
  regular: 'rde-field-navigator-regular',
  search: 'rde-field-navigator-search',
  field: 'rde-field-navigator-field',
  result: 'rde-field-navigator-result',
  /** Suffix of a field row's ⚙ button: `<row testId>-options`. */
  optionsSuffix: '-options',
  optionsMenu: 'rde-field-navigator-options-menu',
  formula: 'rde-field-navigator-formula',
  formulaResult: 'rde-field-navigator-formula-result',
  text: 'rde-field-navigator-text',
  special: 'rde-field-navigator-special',
  empty: 'rde-field-navigator-empty',
} as const;

/** The ⚙ menu's tallest height (22rem). */
const OPTIONS_MENU_MAX_PX = 352;
/** The fixed blue app header, as `sidebar-comments.service.ts` takes it. */
const APP_HEADER_PX = 60;
/** Clearance kept between the menu and the header / viewport edge. */
const OPTIONS_MENU_MARGIN_PX = 16;

/**
 * The ⚙ menu fits the larger room — below the button, or above it under the app header — so the floating menu never
 * has to shift up into the header (first rows of a short viewport).
 */
const optionsMaxHeightFor = (anchor: DOMRect): number => {
  const below = window.innerHeight - anchor.bottom - OPTIONS_MENU_MARGIN_PX;
  const above = anchor.top - APP_HEADER_PX - OPTIONS_MENU_MARGIN_PX;
  return Math.max(120, Math.min(OPTIONS_MENU_MAX_PX, Math.max(below, above)));
};

/**
 * Puts the ⚙ menu back against its button when Alloy left it elsewhere: directly below, or above when it does not fit
 * below (the placement Alloy's Floating UI `flip()` aims for). Moves `top` by the measured drift, so it holds in
 * whatever space Alloy wrote it; a correct placement writes nothing (AB#1783065).
 */
const alignToAnchor = (menu: HTMLElement, anchor: HTMLElement): void => {
  const box = menu.getBoundingClientRect();
  if (!box.height || !anchor.isConnected) {
    return;
  }
  const gear = anchor.getBoundingClientRect();
  const fitsBelow = gear.bottom + box.height <= window.innerHeight;
  const fitsAbove = gear.top - box.height >= APP_HEADER_PX;
  const drift = (fitsBelow || !fitsAbove ? gear.bottom : gear.top - box.height) - box.top;
  if (Math.abs(drift) > 1) {
    menu.style.top = `${(parseFloat(menu.style.top) || 0) + drift}px`;
  }
};

/**
 * "+ Add field" as an in-canvas drawer (prototype `ReportCanvas.tsx` DetailsFieldNavigator) — replaces the former
 * add-field dialog. Left pane: the source tree (roots open by default, subtables collapsed), then Formulas, then — free-form
 * bands only — Text & special fields. Right pane: "Search all fields…" across every source, or the selected node's
 * contents. A click adds and the drawer stays open, so several fields can be placed in a row.
 *
 * Behaviour carried unchanged from the dialog (§6 Phases 6/7): fields already in THIS band are really disabled (D-36),
 * traversal fields stay pickable and go through the traversal dialog, Details takes detail formulas and the other bands
 * group formulas (`ReporTrack.vb:8727-8731`), and Text / special fields exist on free-form bands only
 * (`ReporTrack.vb:5963-5967`, §0a R-12).
 *
 * Field rows add through their "+ Add" button only (legacy adds on double-click or drag, never a single click). A ⚙
 * button beside it opens legacy's Fields-list right-click menu — Occurring / Ordered By / Aggregate / Trim
 * (`services/field-operation-rules.ts`) — which stays usable on an already-added row, since the same field may be placed
 * again with an option (`placedKeysIn` ignores optioned items).
 */
@Component({
  selector: 'cm-app-rde-field-navigator',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, NgTemplateOutlet],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './field-navigator.component.html',
  styleUrl: './field-navigator.component.scss',
})
export class FieldNavigatorComponent {
  private modalService = inject(BsModalService);
  private destroyRef = inject(DestroyRef);
  private reportingService = inject(ReportingService);
  private toastService = inject(ToastNotificationService);
  private document = inject(DOCUMENT);

  readonly trees = input<ReporTrackDataSource[]>([]);
  /** The definition's name — its `ReportSQLType` (KB or CSQL) decides the option code's hop delimiter. */
  readonly reportName = input<string>('');
  /** The active band: Aggregate options are hidden in Grand Total and group footers (`ReporTrack.vb:6532`). */
  readonly sectionName = input<string>('');
  /** `Schema.Table.Field` keys already placed in the active band. */
  readonly placedKeys = input<ReadonlySet<string>>(new Set());
  readonly formulas = input<ReporTrackFormula[]>([]);
  readonly formulasLoading = input<boolean>(false);
  readonly allowText = input<boolean>(false);
  readonly specialFields = input<SpecialFieldOption[]>([]);

  readonly chosen = output<AddFieldChoice>();
  readonly closed = output<void>();

  readonly testIds = FieldNavigatorTestIds;
  readonly selection = signal<NavSelection | null>(null);
  readonly term = signal('');
  /** Nodes whose open state was toggled away from the default (roots open, subtables closed). */
  private readonly toggled = signal<ReadonlySet<string>>(new Set());

  readonly roots = computed(() => (this.trees() ?? []).filter((ds) => isRootSource(ds)));
  /** Legacy's tree and field list are both `Sorted = True` (`FieldPicker.vb:137`, `:176`). */
  readonly sortedRoots = computed(() => sortSources(this.roots()));
  readonly sortSources = sortSources;
  sortedFields(ds: ReporTrackDataSource): ReporTrackDataSourceField[] {
    return sortAttributes(ds.Fields ?? []);
  }
  readonly searching = computed(() => !!this.term().trim());
  readonly results = computed<FieldSearchResult[]>(() => searchFields(this.roots(), this.term()));
  /** "Search all fields…" only ever searched the source tree (`searchFields`, above) — formulas live in a
   *  separate list (`formulas` input) that search never touched, so a formula's own name never matched.
   *  Same case-insensitive "contains" match as `searchFields` uses for a regular field's display name. */
  readonly matchedFormulas = computed<ReporTrackFormula[]>(() => {
    const needle = this.term().trim().toLowerCase();
    if (!needle) {
      return [];
    }
    return (this.formulas() ?? []).filter((f) => (f.DisplayName ?? '').toLowerCase().includes(needle));
  });
  readonly showRegular = computed(() => this.allowText() || !!this.specialFields()?.length);
  /** The picker disables by single-hop key; a placed multi-hop field keys on its first hop only when it is one hop. */
  private readonly placedSingleHop = computed(
    () => new Set([...(this.placedKeys() ?? [])].filter((key) => !key.includes('|')))
  );

  private allSourceKeys(sources: ReporTrackDataSource[]): Set<string> {
    const keys = new Set<string>();
    const visit = (ds: ReporTrackDataSource): void => {
      keys.add(sourceNodeKey(ds));
      (ds.ChildDataSources ?? []).forEach(visit);
    };
    sources.forEach(visit);
    return keys;
  }

  /** Auto-nulls when the selected source is removed from `trees`, so the list-pane never shows stale fields. */
  readonly validSelection = computed<NavSelection | null>(() => {
    const sel = this.selection();
    if (sel?.kind !== 'source') { return sel; }
    return this.allSourceKeys(this.trees() ?? []).has(sel.key) ? sel : null;
  });

  readonly selectedKey = computed(() => {
    const sel = this.validSelection();
    return sel?.kind === 'source' ? sel.key : (sel?.kind ?? '');
  });

  sourceKey(ds: ReporTrackDataSource): string {
    return sourceNodeKey(ds);
  }

  key(field: ReporTrackDataSourceField): string {
    return fieldKey(field);
  }

  isOpen(ds: ReporTrackDataSource, level: number): boolean {
    const flipped = this.toggled().has(sourceNodeKey(ds));
    return level === 0 ? !flipped : flipped;
  }

  hasSubtables(ds: ReporTrackDataSource): boolean {
    return !!ds.ChildDataSources?.length;
  }

  isDisabled(field: ReporTrackDataSourceField): boolean {
    return this.placedSingleHop().has(fieldKey(field)) && !isTraversable(field);
  }

  traversable(field: ReporTrackDataSourceField): boolean {
    return isTraversable(field);
  }

  setOpen(ds: ReporTrackDataSource, level: number, open: boolean): void {
    if (this.isOpen(ds, level) === open) {
      return;
    }
    const next = new Set(this.toggled());
    const key = sourceNodeKey(ds);
    if (next.has(key)) {
      next.delete(key);
    } else {
      next.add(key);
    }
    this.toggled.set(next);
  }

  selectSource(ds: ReporTrackDataSource, path: ReporTrackDataSource[]): void {
    this.selection.set({ kind: 'source', key: sourceNodeKey(ds), source: ds, path: path.concat([ds]) });
    this.term.set('');
  }

  selectFormulas(): void {
    this.selection.set({ kind: 'formulas' });
    this.term.set('');
  }

  selectRegular(): void {
    this.selection.set({ kind: 'regular' });
    this.term.set('');
  }

  onSearch(event: Event): void {
    const detail = (event as CustomEvent<string>).detail;
    this.term.set(typeof detail === 'string' ? detail : ((event.target as HTMLInputElement)?.value ?? ''));
  }

  onSearchCleared(): void {
    this.term.set('');
  }

  pickField(source: ReporTrackDataSource, sourcePath: ReporTrackDataSource[], field: ReporTrackDataSourceField): void {
    if (this.isDisabled(field)) {
      return;
    }
    if (!isTraversable(field)) {
      this.emitField(source, sourcePath, [field]);
      return;
    }
    const ref = this.modalService.show(
      TraversalAttributeModalComponent,
      Utilities.getModalOptions<TraversalAttributeModalComponent>(
        { sourceName: source.DisplayName ?? '', baseField: field },
        'modal-dialog-centered rde-traversal-dialog'
      )
    );
    ref.content?.confirmed
      ?.pipe(take(1), takeUntilDestroyed(this.destroyRef))
      ?.subscribe((chain: ReporTrackDataSourceField[]) => this.emitField(source, sourcePath, [field, ...chain]));
  }

  private emitField(
    source: ReporTrackDataSource,
    sourcePath: ReporTrackDataSource[],
    fields: ReporTrackDataSourceField[],
    option?: FieldOptionCode
  ): void {
    this.chosen.emit({
      kind: 'field',
      sourceData: fields.map(fieldKey),
      // Legacy names an optioned field like a plain one (`ReporTrack.vb:4251`); its option shows in the hover text.
      displayName: pickDisplayName({ source, sourcePath, fields }),
      lastField: fields[fields.length - 1],
      hasMethod: fields.some((f) => !!f.HasMethod),
      sourcePath,
      ...option,
    });
  }

  // ---- Field options (⚙) — legacy Fields-list right-click menu (`FieldPicker.vb:179-354`, `:731-832`)

  readonly optionsMenuItems = signal<ISymplContextualMenuItem[]>([]);
  readonly optionsTarget = signal<HTMLElement | null>(null);
  readonly optionsOpen = signal(false);
  /** Pixels, sized per open (`optionsMaxHeightFor`) so the menu never slides up under the fixed app header. Alloy appends `px`. */
  readonly optionsMaxHeight = signal(OPTIONS_MENU_MAX_PX);
  /**
   * The open menu's ⚙, as a 0/1-item list for the template's `@for … track`: each open gets a fresh menu element, removed
   * on close. Alloy re-creates its Floating UI positioning on every render and can leave earlier instances running; on a
   * reused element they keep writing `top` for previously clicked ⚙s (about once a second while those are scrolled out
   * of view), so the menu jumped up and down (AB#1783065). A leftover now only writes to a detached element.
   */
  readonly openOptionsTarget = computed(() => {
    const target = this.optionsTarget();
    return this.optionsOpen() && target ? [target] : [];
  });
  private readonly optionsContext = signal<{
    source: ReporTrackDataSource;
    sourcePath: ReporTrackDataSource[];
    field: ReporTrackDataSourceField;
  } | null>(null);

  /** The row whose ⚙ menu is open — highlighted, already-added rows included. */
  isOptionsRow(field: ReporTrackDataSourceField): boolean {
    return this.optionsOpen() && this.optionsContext()?.field === field;
  }

  /**
   * The menu floats over the page, anchored where ⚙ was. Any scroll outside it (list, tree, canvas, page) or a resize
   * would leave it detached from its row and pushed against the app header, so it closes, as menus do. Its own item
   * list may scroll. Listening only while it is open, in the capture phase (`scroll` does not bubble).
   */
  private readonly closeOptionsOnScroll = effect((onCleanup) => {
    if (!this.optionsOpen()) {
      return;
    }
    const view = this.document.defaultView;
    const close = (event: Event): void => {
      const target = event.target;
      if (target instanceof Element && target.closest('sympl-contextual-menu')) {
        return;
      }
      this.optionsOpen.set(false);
    };
    this.document.addEventListener('scroll', close, { capture: true, passive: true });
    view?.addEventListener('resize', close, { passive: true });
    onCleanup(() => {
      this.document.removeEventListener('scroll', close, { capture: true });
      view?.removeEventListener('resize', close);
    });
  });

  private readonly optionsMenu = viewChild<ElementRef<HTMLElement>>('optionsMenu');

  /**
   * Holds the open menu on its ⚙ (`alignToAnchor`) after every position Alloy writes, and whenever the menu resizes:
   * on slow environments it still, now and then, left the menu well away from its button.
   */
  private readonly keepOptionsOnAnchor = effect((onCleanup) => {
    const menu = this.optionsMenu()?.nativeElement;
    const anchor = this.optionsTarget();
    if (!menu || !anchor) {
      return;
    }
    // Each run drops the record of its own `top` write, so that write does not run (and measure) again for nothing.
    const writes = new MutationObserver((_records, observer) => {
      alignToAnchor(menu, anchor);
      observer.takeRecords();
    });
    writes.observe(menu, { attributes: true, attributeFilter: ['style'] });
    const resizes = new ResizeObserver(() => {
      alignToAnchor(menu, anchor);
      writes.takeRecords();
    });
    resizes.observe(menu);
    onCleanup(() => {
      writes.disconnect();
      resizes.disconnect();
    });
  });

  /** The ⚙ menu for a row; empty means no ⚙ button (a primary key, or a top-level non-String field). */
  optionMenuFor(field: ReporTrackDataSourceField, sourcePath: ReporTrackDataSource[]): ISymplContextualMenuItem[] {
    return fieldOptionMenu({ field, sourcePath, sectionName: this.sectionName() });
  }

  hasOptions(field: ReporTrackDataSourceField, sourcePath: ReporTrackDataSource[]): boolean {
    return this.optionMenuFor(field, sourcePath).length > 0;
  }

  openOptions(
    event: Event,
    source: ReporTrackDataSource,
    sourcePath: ReporTrackDataSource[],
    field: ReporTrackDataSourceField
  ): void {
    event.stopPropagation();
    const target = event.currentTarget as HTMLElement | null;
    const items = this.optionMenuFor(field, sourcePath);
    if (!target || !items.length) {
      return;
    }
    if (this.optionsOpen() && this.optionsTarget() === target) {
      this.optionsOpen.set(false);
      return;
    }
    this.optionsContext.set({ source, sourcePath, field });
    this.optionsMaxHeight.set(optionsMaxHeightFor(target.getBoundingClientRect()));
    this.optionsMenuItems.set(items);
    this.optionsTarget.set(target);
    this.optionsOpen.set(true);
  }

  onOptionSelected(event: Event): void {
    const key = String((event as CustomEvent<string | number>).detail ?? '');
    this.optionsOpen.set(false);
    const option = fieldOptionFromKey(key);
    const ctx = this.optionsContext();
    if (option && ctx) {
      this.runOption(ctx.source, ctx.sourcePath, ctx.field, option);
    }
  }

  /**
   * Legacy order: the field selection first — a pointer field opens the traversal dialog (`HandleFieldSelection`,
   * `:644-680`) — then the option's prompts, then the code. Cancelling any dialog drops the option.
   */
  private runOption(
    source: ReporTrackDataSource,
    sourcePath: ReporTrackDataSource[],
    field: ReporTrackDataSourceField,
    option: FieldOption
  ): void {
    const proceed = (fields: ReporTrackDataSourceField[]): void => {
      if (option.kind === 'trim' && !canTrim(fields)) {
        this.toastService.ErrorToast('Unable to trim this field', TRIM_NEEDS_STRING_MESSAGE);
        return;
      }
      this.optionInputs(source, option, fields, (inputs) => this.finishOption(source, sourcePath, fields, option, inputs));
    };
    if (!isTraversable(field)) {
      proceed([field]);
      return;
    }
    const ref = this.modalService.show(
      TraversalAttributeModalComponent,
      Utilities.getModalOptions<TraversalAttributeModalComponent>(
        { sourceName: source.DisplayName ?? '', baseField: field },
        'modal-dialog-centered rde-traversal-dialog'
      )
    );
    ref.content?.confirmed
      ?.pipe(take(1), takeUntilDestroyed(this.destroyRef))
      ?.subscribe((chain: ReporTrackDataSourceField[]) => proceed([field, ...chain]));
  }

  /**
   * The prompts per option (`:731-832`): Occurring Nth asks the number; Ordered By asks the order field, then — for Nth —
   * the number (`GetOrderedBy` before `GetN`, `:756-764`); Aggregate asks nothing; Trim asks the characters to trim.
   */
  private optionInputs(
    source: ReporTrackDataSource,
    option: FieldOption,
    fields: ReporTrackDataSourceField[],
    done: (inputs: FieldOptionInputs) => void
  ): void {
    const fieldName = pickDisplayName({ source, sourcePath: [], fields });
    const nth = (inputs: FieldOptionInputs): void =>
      this.promptNumber('Select Field', 'Choose the order number:', fieldName, (n) => done({ ...inputs, n }));
    switch (option.kind) {
      case 'aggregate':
        done({});
        return;
      case 'occurring':
        if (option.ordinal === 'nth') {
          nth({});
        } else {
          done({});
        }
        return;
      case 'ordered':
        this.promptOrderedBy(source, (orderedBy) => (option.ordinal === 'nth' ? nth({ orderedBy }) : done({ orderedBy })));
        return;
      case 'trim':
        this.promptNumber('Trim By', 'Characters To Trim', fieldName, (n) => done({ n }));
        return;
    }
  }

  private promptNumber(title: string, label: string, fieldName: string, done: (n: string) => void): void {
    const ref = this.modalService.show(
      FieldOptionPromptModalComponent,
      Utilities.getModalOptions<FieldOptionPromptModalComponent>(
        { title, label, fieldName },
        'modal-dialog-centered rde-field-option-prompt-dialog'
      )
    );
    ref.content?.confirmed?.pipe(take(1), takeUntilDestroyed(this.destroyRef))?.subscribe(done);
  }

  /**
   * "Ordered By" — legacy `FieldSelectionDialog` with `OrderBy` (`GetOrderedBy`, `:1031-1049`): "Select From" lists the
   * field's own table (`ForeignKeyTo` = that table, `FieldSelectionDialog.vb:398-404`), then up to two pointer hops.
   * The traversal dialog does exactly that when its base "field" points at the table itself.
   */
  private promptOrderedBy(source: ReporTrackDataSource, done: (orderedBy: string) => void): void {
    const base: ReporTrackDataSourceField = {
      DisplayName: source.DisplayName ?? '',
      SQLSchema: source.SQLSchema,
      SQLTable: source.SQLTableName,
      ForeignKeyTo: schemaTableOf(source),
    };
    const ref = this.modalService.show(
      TraversalAttributeModalComponent,
      Utilities.getModalOptions<TraversalAttributeModalComponent>(
        { title: 'Ordered By', sourceName: source.DisplayName ?? '', baseField: base },
        'modal-dialog-centered rde-traversal-dialog'
      )
    );
    ref.content?.confirmed?.pipe(take(1), takeUntilDestroyed(this.destroyRef))?.subscribe((chain: ReporTrackDataSourceField[]) => {
      const orderedBy = orderedByFieldName(chain);
      if (orderedBy) {
        done(orderedBy);
      }
    });
  }

  /** The hop delimiter depends on the report's SQL type (`@` KB, `->` CSQL), read as legacy does (`GetRptType`). */
  private finishOption(
    source: ReporTrackDataSource,
    sourcePath: ReporTrackDataSource[],
    fields: ReporTrackDataSourceField[],
    option: FieldOption,
    inputs: FieldOptionInputs
  ): void {
    this.reportingService
      .getReportSqlType(this.reportName())
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe((sqlType) => {
        const code = buildFieldOptionCode(option, fields, sourcePath, sqlType ?? '', inputs);
        if (code) {
          this.emitField(source, sourcePath, fields, code);
        }
      });
  }

  addFormula(formula: ReporTrackFormula): void {
    this.chosen.emit({ kind: 'formula', formula });
  }

  addText(): void {
    this.chosen.emit({ kind: 'text' });
  }

  addSpecial(option: SpecialFieldOption): void {
    this.chosen.emit({ kind: 'special', option });
  }
}
