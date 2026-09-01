import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, inject, OnDestroy, OnInit } from '@angular/core';
import { FormsModule, ReactiveFormsModule, UntypedFormGroup } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TableModule } from 'primeng/table';
import {
  BaseField,
  DictDefn,
  DictDisplayFields,
  DictFilter,
  Dictionary,
  DictLookupParameters,
  DictLookupResults,
  DictMaint,
  MidasFunctions,
} from 'projects/cm-midas-api';
import { Observable, of } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { HelpService } from 'src/cm-help/service/help.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { OpenitemsService } from 'src/cm-services/public-api';
import { FormHeaderComponent } from 'src/cm-core/layout/form-header/form-header.component';
import {
  CODE_FIELD_INDEX,
  CODE_MARKER_DICTIONARY,
  DESCRIPTION_FIELD_INDEX,
  DESCRIPTION_MAX_LENGTH,
  DICT_MAINT_STATUS_FILTERS,
  DICTIONARY_FETCH_PAGE_SIZE,
  DICTIONARY_GRID_COLUMNS,
  DICTIONARY_PAGE_SIZE,
  DISPLAY_OPTION_ACTIVE,
  DISPLAY_OPTION_ALL,
  DISPLAY_OPTION_DEACTIVATED,
  DictionaryListRow,
  DictMaintScreen,
  DictionaryMaintenanceStorageEntity,
  DYNAMIC_FIELD_START_INDEX,
  DictMaintRenderField,
  INACTIVE_MARKER,
  TERM_FETCH_PAGE_SIZE,
  TERM_PAGE_SIZE,
  TermListRow,
  applyValueToField,
  buildDynamicFieldsForm,
  buildRenderFields,
} from './dictionary-maintenance.model';
import { applyDictionaryCascades, resolveSecureComments } from './dictionary-maintenance.rules';
import { DynamicPanelComponent } from './dynamic-panel/dynamic-panel.component';
import { TermEditComponent } from './term-edit/term-edit.component';

/** The function's own name: the picker's title, and the name line both pills enter under. */
const PICKER_TITLE = 'Dictionary Maintenance';

/** The terms pill's description line, beneath the dictionary's name. */
const TERMS_PILL_DESCRIPTION = 'Dictionary Edit';

/** Paging state, taken straight from the lookup result — never a computed page count. */
interface ListPaging {
  WorkID: number;
  PreviousExists: boolean;
  NextExists: boolean;
  CurrentPage: number;
}

/**
 * One sortable column of Screen B's grid.
 *
 * `field` is a `TermListRow` property for the four fixed columns, and `dyn:{header}` for one of the
 * dictionary's own extra columns — never a cell index. It doubles as the sort key (`sortField`) and as
 * `@for`'s track expression, so it has to be unique, which is what the prefix guarantees against a
 * server column that happens to be headed "Status".
 */
interface TermGridColumn {
  header: string;
  field: string;
  width: string;
  /** Set only on server columns: the raw ColumnHeaders entry to read out of `TermListRow.dynamic`. */
  dynamicKey?: string;
}

/** Screen B's whole column set, plus the trailing Actions width the template needs separately. */
interface TermGrid {
  columns: TermGridColumn[];
  /** The dictionary's extra columns only — what the body template loops to emit their cells. */
  dynamicColumns: TermGridColumn[];
  actionsWidth: string;
}

/** Marks a `TermGridColumn.field` (and so a `sortField`) as a server column rather than a named one. */
const DYNAMIC_COLUMN_PREFIX = 'dyn:';

/**
 * Relative column widths, normalised to percentages once the dictionary's column count is known.
 *
 * These are weights, not percentages: a dictionary can add any number of columns, and hardcoded
 * percentages would either overflow the row or leave a gap. With no extra columns the weights below
 * total 100 and reproduce the original fixed 15 / 35 / 20 / 15 / 15 split exactly.
 */
const TERM_COLUMN_WEIGHT = {
  termCode: 15,
  termName: 35,
  lastModified: 20,
  isActive: 15,
  actions: 15,
  dynamic: 15,
};

/**
 * termGridFor folds the dictionary's own columns into the design's fixed ones.
 *
 * The extra columns go directly after Term name — the term's identity first, then whatever this
 * dictionary qualifies it with (PROVIDERS: Facility / Service / Specialty), then the two columns that
 * are about the record rather than the term (Last modified, Status) and finally Actions.
 * @param dynamicHeaders the lookup's extra ColumnHeaders, in the order the server sent them
 */
const termGridFor = (dynamicHeaders: string[]): TermGrid => {
  const total =
    TERM_COLUMN_WEIGHT.termCode +
    TERM_COLUMN_WEIGHT.termName +
    TERM_COLUMN_WEIGHT.lastModified +
    TERM_COLUMN_WEIGHT.isActive +
    TERM_COLUMN_WEIGHT.actions +
    TERM_COLUMN_WEIGHT.dynamic * dynamicHeaders.length;
  const width = (weight: number): string => `${((weight / total) * 100).toFixed(2)}%`;

  const dynamicWidth = width(TERM_COLUMN_WEIGHT.dynamic);
  const dynamicColumns: TermGridColumn[] = dynamicHeaders.map((header) => ({
    header,
    field: `${DYNAMIC_COLUMN_PREFIX}${header}`,
    dynamicKey: header,
    width: dynamicWidth,
  }));

  return {
    columns: [
      { header: 'Term code', field: 'termCode', width: width(TERM_COLUMN_WEIGHT.termCode) },
      { header: 'Term name', field: 'termName', width: width(TERM_COLUMN_WEIGHT.termName) },
      ...dynamicColumns,
      { header: 'Last modified', field: 'lastModified', width: width(TERM_COLUMN_WEIGHT.lastModified) },
      { header: 'Status', field: 'isActive', width: width(TERM_COLUMN_WEIGHT.isActive) },
    ],
    dynamicColumns,
    actionsWidth: width(TERM_COLUMN_WEIGHT.actions),
  };
};

/** The column set before any lookup has run: the four fixed columns, at their original widths. */
const TERM_GRID_DEFAULT = termGridFor([]);

/**
 * Dictionary Maintenance (function DE) — the shell for legacy `DictMaintenance.vb`.
 *
 * Legacy is one MDI window that changes shape three times; this is the same three states as three
 * template blocks behind `screen`:
 *   A `dictionaries` — pick a dictionary from the Dictionary Directory (MidsDictDirectory_0)
 *   B `terms`        — the chosen dictionary's terms, columns supplied by the server per dictionary
 *   C `term`         — add/edit one term, delegated to `cm-dict-maint-term-edit`
 *
 * It extends `OpenComponent` rather than `ModuleComponent` deliberately: `ModuleComponent` is built
 * around a patient/encounter/episode context and a tabbed worksheet, and this form has neither. What
 * is still needed — the pill lifecycle, session-storage restore and the lock id — all lives on
 * `OpenComponent`.
 *
 * The record lock is owned here, not by Screen C: the lock arrives on the `DictMaintGet` payload and
 * has to be released on **every** exit path (save, cancel, back, pill close, destroy).
 */
@Component({
  selector: 'cm-dictionary-maintenance',
  templateUrl: './dictionary-maintenance.component.html',
  styleUrls: ['./dictionary-maintenance.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    TableModule,
    TooltipModule,
    AlloyFormsModule,
    CmCoreModule,
    FormHeaderComponent,
    TermEditComponent,
    DynamicPanelComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  providers: [CMValidators],
})
export class DictionaryMaintenanceComponent
  extends OpenComponent<DictionaryMaintenanceStorageEntity>
  implements OnInit, OnDestroy
{
  /** Page title. The terms pill replaces it with the dictionary's name once the definition is read. */
  public title: string = PICKER_TITLE;
  public functionCode: MidasFunctions;
  public cptCopyright$ = inject(CommonPropertiesService).getModuleCPTCopyrightNotice();

  public screen: DictMaintScreen = 'dictionaries';

  /** Screen A. `dictionaryFilter` is the lookup text; blank or '/' both mean "everything" ('?'). */
  public dictionaryFilter: string = '';
  /**
   * The filter text the last directory lookup actually went out with.
   *
   * The search box filters as you type, and two keystrokes a debounce apart can land on the same text
   * (type a character, delete it): the second emit would re-fetch a list that cannot have changed.
   * `null` until the first load, so that one is never skipped.
   */
  private lastDictionaryQuery: string | null = null;
  public dictionaryRows: DictionaryListRow[] = [];
  public selectedDictionaryOID: number = 0;
  /** p-table's single-selection binding. The OID above is what the rest of the screen reads. */
  public selectedDictionaryRow: DictionaryListRow = null;

  /**
   * Screen A's named columns. Like Screen B this grid is *not* server-column-driven any more: the
   * design fixes Code / Dictionary name / Description / Category, and the two the directory lookup
   * cannot supply render a dash rather than being dropped.
   */
  public readonly dictionaryGridColumns = DICTIONARY_GRID_COLUMNS;

  /** Client-side sort and paging over the whole loaded directory — same contract as Screen B. */
  public dictionarySortField: string = '';
  public dictionarySortOrder: number = 1;
  public dictionaryPage: number = 1;
  public readonly dictionaryPageSize = DICTIONARY_PAGE_SIZE;
  /** Written only by `refreshDictionaryView`; never a getter (see that method's note). */
  public pagedDictionaryRows: DictionaryListRow[] = [];
  public dictionaryTotalCount: number = 0;
  public dictionaryPageCount: number = 0;

  /** The chosen dictionary. Everything downstream keys off DictNum, FilemanNum and MaximumCodeLength. */
  public dictDefn: DictDefn;

  /**
   * The dictionary this instance is showing right now, straight off the route.
   *
   * Held rather than read from a route snapshot because the component is reused across dictionary pills
   * (see `ngOnInit`): it is what an in-flight load checks itself against before writing anything, so a
   * slow response for the pill the user has just left cannot land in the pill they switched to.
   */
  private routeDictionaryOID: number = 0;

  /** Versioned dictionaries (Versions_514) are refused rather than saved through the wrong contract. */
  public isVersioned: boolean = false;

  /** DictionaryAddOrEdit permission for the chosen dictionary — gates Add Term only. */
  public canAddOrEdit: boolean = false;

  /** Screen B. */
  public termFilter: string = '';
  /** The term filter the last lookup went out with — see `lastDictionaryQuery`. */
  private lastTermQuery: string | null = null;
  public termRows: TermListRow[] = [];
  public termPaging: ListPaging = this.emptyPaging();

  /**
   * Screen B's columns: the design's four fixed ones plus whatever extra columns this dictionary has.
   *
   * Part fixed, part server-driven. Term code / Term name / Last modified / Status are resolved out of
   * the lookup's cells by matching the column header, so a dictionary that omits one renders a dash;
   * every *other* header the lookup returns becomes a column of its own, inserted after Term name.
   * That is what makes PROVIDERS show Facility / Service / Specialty and ACCOMMODATION TYPE show
   * neither — the column set is per-dictionary and is rebuilt from `ColumnHeaders` on every load.
   */
  public termGridColumns: TermGridColumn[] = TERM_GRID_DEFAULT.columns;
  /** The extra columns only, so the body template can emit their cells without filtering in a loop. */
  public dynamicTermColumns: TermGridColumn[] = TERM_GRID_DEFAULT.dynamicColumns;
  /** Actions is not a data column, so it is not in `termGridColumns`; its width still has to shrink. */
  public termActionsWidth: string = TERM_GRID_DEFAULT.actionsWidth;

  /**
   * Sort state. The sort is client-side and covers **every** loaded row, not just the visible page,
   * because `loadTerms` pulls the whole result set in one batch (TERM_FETCH_PAGE_SIZE).
   */
  public sortField: string = '';
  public sortOrder: number = 1;

  /** Client-side paging over the loaded rows — 1-based, matching sympl-paginator's `current`. */
  public termPage: number = 1;
  public readonly termPageSize = TERM_PAGE_SIZE;
  /** The rows the grid renders, plus the paginator's inputs. All written by `refreshTermView`. */
  public pagedTermRows: TermListRow[] = [];
  public termTotalCount: number = 0;
  public termPageCount: number = 0;

  public selectedTermOID: number = 0;
  /** Legacy `cboDisplayOptions` index. Screen B enters on ALL, which is index 2 — not index 0. */
  public displayOptionIndex: number = DISPLAY_OPTION_ALL;
  public readonly statusFilters = DICT_MAINT_STATUS_FILTERS;

  /** Screen C. */
  public payload: DictMaint;
  public isNew: boolean = false;

  /** In-flight flag for the local `app-loader`; `LoaderService` is interceptor-only and has no show(). */
  public isLoading: boolean = false;

  /** The lock returned by DictMaintGet. Held here because the parent owns every exit path. */
  private lockID: number = 0;

  /** Sidebar state for inline term editing */
  public showEditSidebar: boolean = false;
  public sidebarTerm: {
    oid: number;
    description: string;
    code: string;
    isActive: boolean;
  } | null = null;

  /**
   * The Edit Term drawer's dynamic half — everything below Description / Code / Status.
   *
   * One object rather than eight fields, because all of it is derived from a single `DictMaintGet`
   * response and none of it is meaningful without the rest: `null` means "no payload", which is both
   * the state before the fetch lands and the state after it fails, and in either case the drawer falls
   * back to the fixed three fields it has always offered.
   */
  public sidebarFields: {
    /** The payload the save is rebuilt from. Its Fields array is what goes back to the server. */
    payload: DictMaint;
    /** One control per renderable dynamic field, keyed by absolute Fields index. */
    form: UntypedFormGroup;
    renderFields: DictMaintRenderField[];
    /** Field types the panel has no renderer for. They are preserved, not editable — see the template. */
    unsupported: DictMaintRenderField[];
    secureFields: Record<number, boolean>;
    commentOverride: boolean;
    /** Read-only for the whole drawer: payload.ReadOnly, or lock contention (CF-024). */
    inquiry: boolean;
    lockMessage: string;
  } | null = null;

  /** The drawer's field fetch is in flight. The drawer itself is already open by then. */
  public sidebarLoading: boolean = false;

  /**
   * Legacy `txtCode.Tag` / `txtDescription.Tag` — the last value the server accepted for each field.
   *
   * The duplicate checks below revert to these, so they are the drawer's undo target rather than a
   * cache. Both are reset every time the drawer opens.
   */
  private lastAcceptedDescription: string = '';
  private lastAcceptedCode: string = '';

  /**
   * A code reserved from the server for a term that does not exist yet.
   *
   * Held because leaking it burns that code permanently: legacy hands an unused reservation back on
   * three separate paths — a code typed over it, a successful save, and closing the form — and all
   * three are wired here (`releaseReservedCode`, and the save's own `next` handlers).
   */
  private autoAssignedCode: string = '';

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService,
    sessionStorage: SessionStorageService,
    private route: ActivatedRoute,
    private dictionaryService: DictionaryService,
    private authenticationService: AuthenticationService,
    private coreService: CoreService,
    private lockingService: LockingService,
    private patientService: PatientService,
    private toastService: ToastNotificationService,
    private helpService: HelpService,
    private validators: CMValidators
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);
  }

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;

    /*
     * Wiring first, and only once per instance — both of these read the state they need at event time,
     * so neither has to be re-pointed when the dictionary underneath them changes.
     *
     * CF-005: the subscription goes on both branches. Wiring it only for a fresh pill leaves a restored
     * pill unable to close itself. `footerItemIndex` is read when the event fires, not now, so it stays
     * correct as `enterDictionary` re-points it on every switch.
     */
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm();
      }
    });

    this.watchFavoritesBar();

    /*
     * Route reuse — the rest of the setup belongs to *one* dictionary, so it hangs off paramMap.
     *
     * Two open dictionaries are two pills on the **same** route config (`:FunctionCode/:DictionaryOID`),
     * so Angular keeps this component instance alive when the user switches between them and `ngOnInit`
     * never runs again: the tab changed, the terms did not. `paramMap` does emit on that switch. Going
     * to or from the picker was never affected because the picker is a *different* config
     * (`:FunctionCode`), which is why that one direction always looked like it worked.
     *
     * It emits synchronously on subscribe, so the first dictionary is still set up during `ngOnInit`.
     */
    this.subSink.sink = this.route.paramMap.subscribe((params) => {
      this.enterDictionary(Number(params.get('DictionaryOID') ?? 0) || 0);
    });
  }

  /**
   * enterDictionary is everything that belongs to a single dictionary, re-run on every pill switch.
   *
   * @param routeDictionaryOID present only on the terms route (/system-management/DE/:DictionaryOID),
   * and its presence is what decides which of the two screens this instance shows. The picker and one
   * dictionary's terms are separate pills rather than one instance swapping `screen` in place.
   */
  private enterDictionary(routeDictionaryOID: number): void {
    /*
     * The pill being left keeps its filter, status option and open term. `ngOnDestroy` used to do this,
     * and on a switch between two dictionary pills it no longer runs — nothing destroys this component.
     * A no-op on the first emission, where `footerItemIndex` is not set yet (opencomponent.ts:244), and
     * it runs *before* the reset below so it still sees the outgoing dictionary's state.
     */
    this.saveDataToSessionStorage();

    this.routeDictionaryOID = routeDictionaryOID;
    this.resetTermScreen();

    // CF-030: a system-level function must drop any patient the previous pill left in the service,
    // or the header keeps showing a patient banner this form has no context for. First, before any
    // load, so an early return cannot skip it.
    this.patientService.clearPatient();

    const moduleFunction = CMFunctionsTree.DictionaryMaintenance;
    const pillKey = moduleFunction.GetPillKey(this.functionCode, 0);

    this.screen = routeDictionaryOID ? 'terms' : 'dictionaries';
    this.title = routeDictionaryOID ? TERMS_PILL_DESCRIPTION : PICKER_TITLE;

    const foundPill = this.getOrInitializePill({
      // Both pills enter under the function's name; the terms pill swaps in the dictionary's own name
      // once the definition is read, so the tab reads "{Dictionary} / Dictionary Edit".
      Name: PICKER_TITLE,
      Description: this.title,
      Route: routeDictionaryOID ? `${this.pickerRoute}/${routeDictionaryOID}` : this.pickerRoute,
      // Keying the terms pill by dictionary is what makes a second click on an already-open dictionary
      // re-select its tab instead of registering a duplicate. On a switch it is also what re-points
      // `footerItemIndex` at the pill being entered, which every stored-state read below depends on.
      componentKey: routeDictionaryOID ? `${pillKey}|${routeDictionaryOID}` : pillKey,
    });

    const storedData = foundPill ? this.getStoredData() : null;

    if (routeDictionaryOID) {
      this.loadDictionaryForPill(routeDictionaryOID, storedData);
      return;
    }

    // The picker carries its lookup text across pill switches; there is nothing else on it to restore.
    this.dictionaryFilter = storedData?.DictionaryFilter ?? '';
    this.loadDictionaries();
  }

  /**
   * resetTermScreen drops everything the previous dictionary left behind, before the next one is read.
   *
   * Needed because the instance is now reused: rows, columns, sort, paging and the drawer all belong to
   * *a* dictionary, and none of them are rewritten until the incoming definition and term lookup land.
   * Left in place, they show the outgoing dictionary's terms under the incoming dictionary's tab for as
   * long as those two round trips take — which is the bug as the user sees it, only briefer.
   *
   * `termFilter` and `displayOptionIndex` are deliberately not cleared here: `loadDictionaryForPill`
   * assigns both from the incoming pill's stored state a moment later.
   */
  private resetTermScreen(): void {
    // Hands back the outgoing term's lock and any code an unfinished Add had reserved.
    this.closeEditSidebar();

    this.dictDefn = null;
    this.isVersioned = false;
    this.canAddOrEdit = false;
    this.payload = null;
    this.isNew = false;

    this.termRows = [];
    this.termPaging = this.emptyPaging();
    this.lastTermQuery = null;
    this.selectedTermOID = 0;
    this.termPage = 1;
    this.sortField = '';
    this.sortOrder = 1;
    // Back to the fixed four columns: the extra ones are per-dictionary (see applyTermColumns).
    this.applyTermColumns([]);
    this.refreshTermView();
  }

  /**
   * The picker's route. Also the base of every terms route, and the string `getOrInitializePill`
   * matches a pill on — so it is built here once rather than assembled differently per caller.
   */
  private get pickerRoute(): string {
    const moduleFunction = CMFunctionsTree.DictionaryMaintenance;
    return moduleFunction.GetRouteParams(moduleFunction.DefaultRoute, this.functionCode, 0).join('');
  }

  /* ----------------------------------------------------------------------------------------------
   * Screen A — the Dictionary Directory picker.
   * -------------------------------------------------------------------------------------------- */

  /**
   * loadDictionaries runs the Dictionary Directory lookup.
   *
   * `DictMaintCheckDictionary` is the filter legacy uses, and it is what keeps the list to the
   * dictionaries this user may maintain — the list is not filtered client-side.
   *
   * `PageSize` matches `MaxToReturn` so the whole directory arrives in one response, which is what
   * makes the paginator's total and the header sort correct across every dictionary rather than only
   * the visible page. This replaces the WorkID Previous/Next paging the screen used to do.
   */
  public loadDictionaries(): void {
    const parameters: DictLookupParameters = {
      DisplayFields: DictDisplayFields.NameCode,
      Filter: DictFilter.DictMaintCheckDictionary,
      // Legacy seeds the lookup with "?" — blank and "/" both mean "list everything".
      Input: this.lookupInput(this.dictionaryFilter),
      MaxToReturn: DICTIONARY_FETCH_PAGE_SIZE,
      PageSize: DICTIONARY_FETCH_PAGE_SIZE,
    };

    this.lastDictionaryQuery = this.dictionaryFilter ?? '';

    this.isLoading = true;
    this.subSink.sink = this.dictionaryService.getDictionary(Dictionary.MidsDictDirectory0, parameters).subscribe({
      next: (response: DictLookupResults) => {
        this.isLoading = false;
        this.dictionaryRows = this.buildDictionaryRows(response);
        this.dictionaryPage = 1;
        this.selectedDictionaryOID = 0;
        this.selectedDictionaryRow = null;
        this.refreshDictionaryView();
      },
      error: () => {
        this.isLoading = false;
        this.dictionaryRows = [];
        this.dictionaryPage = 1;
        this.refreshDictionaryView();
        this.toastService.genericToast('Dictionary list unavailable', 'The dictionary list could not be loaded', 'error');
      },
    });
  }

  /** Screen A's half of the `symplvalue` contract — see `onTermSearchChange` for why `detail` is read raw. */
  public onDictionarySearchChange(event: CustomEvent<string>): void {
    this.dictionaryFilter = event?.detail ?? '';
  }

  /** Screen A's live filter — see `onTermFilter` for the whole of the contract. */
  public onDictionaryFilter(event: CustomEvent<{ key?: string }>): void {
    const text = event?.detail?.key ?? '';
    this.dictionaryFilter = text;

    if (text === this.lastDictionaryQuery) {
      return;
    }

    this.loadDictionaries();
  }

  /** Row click on Screen A only selects; opening is an explicit action, as in legacy. */
  public onDictionaryRowSelect(row: DictionaryListRow): void {
    this.selectedDictionaryOID = row?.OID ?? 0;
  }

  /** customSortDictionaries records the clicked column/direction, then re-slices the view. */
  public customSortDictionaries(event: { field?: string; order?: number }): void {
    if (!event?.field) {
      return;
    }

    this.dictionarySortField = event.field;
    this.dictionarySortOrder = event.order ?? 1;
    // Back to page one: after a re-order, page three of the old order means nothing.
    this.dictionaryPage = 1;
    this.refreshDictionaryView();
  }

  public onDictionaryPageChange(event: CustomEvent<{ page: number }>): void {
    this.dictionaryPage = event?.detail?.page ?? 1;
    this.refreshDictionaryView();
  }

  /**
   * refreshDictionaryView re-sorts and re-slices `pagedDictionaryRows` in place.
   *
   * A field the sort/page/load handlers write, deliberately not a getter: `[value]` on p-table is
   * read on every change-detection pass, and a getter returning `slice(...)` would hand PrimeNG a new
   * array reference each pass, re-running its value processing for a list that had not changed.
   */
  private refreshDictionaryView(): void {
    const sorted = this.dictionarySortField
      ? [...this.dictionaryRows].sort((a, b) => this.compareDictionaryRows(a, b))
      : this.dictionaryRows;

    this.dictionaryTotalCount = this.dictionaryRows.length;
    this.dictionaryPageCount = Math.ceil(this.dictionaryTotalCount / this.dictionaryPageSize);

    if (this.dictionaryPage > this.dictionaryPageCount) {
      this.dictionaryPage = Math.max(1, this.dictionaryPageCount);
    }

    const start = (this.dictionaryPage - 1) * this.dictionaryPageSize;
    this.pagedDictionaryRows = sorted.slice(start, start + this.dictionaryPageSize);
  }

  /**
   * compareDictionaryRows orders two rows by the active sort column.
   *
   * Code sorts numerically when both values are numeric — the directory's codes are numbers held as
   * strings, and a string compare would order 109 before 76.
   */
  private compareDictionaryRows(a: DictionaryListRow, b: DictionaryListRow): number {
    const left = String(a[this.dictionarySortField as keyof DictionaryListRow] ?? '');
    const right = String(b[this.dictionarySortField as keyof DictionaryListRow] ?? '');

    const leftNumber = Number(left);
    const rightNumber = Number(right);
    if (left !== '' && right !== '' && !isNaN(leftNumber) && !isNaN(rightNumber)) {
      return this.dictionarySortOrder * (leftNumber - rightNumber);
    }

    return this.dictionarySortOrder * left.localeCompare(right);
  }

  /**
   * openDictionary resolves the chosen row into a DictDefn, then opens it in its own pill.
   *
   * The order matters and mirrors legacy: resolve the definition, warn about an interface dictionary
   * (default No, and No leaves the user on the list), then confirm the dictionary is actually
   * generically editable before showing any terms.
   *
   * Both gates stay **here**, on the list, rather than moving to the new pill — this is the only place
   * a refusal has somewhere to go. Running them after the navigation would open a tab that immediately
   * announced a failure and closed itself, where legacy simply leaves the user on the list.
   */
  public openDictionary(oid: number = this.selectedDictionaryOID): void {
    if (!oid) {
      return;
    }

    this.isLoading = true;
    this.subSink.sink = this.dictionaryService.getDictionaryDefinitionByOID(oid).subscribe({
      next: (definition: DictDefn) => {
        this.isLoading = false;
        if (!definition) {
          this.showMessage(PICKER_TITLE, 'This dictionary could not be read.');
          return;
        }

        if (definition.InterfaceDictionary) {
          this.subSink.sink = this.confirm(
            'Interface dictionary',
            'You are accessing an interface dictionary - modifications<br>may adversely affect the interface data.<br><br>Proceed?',
            'Yes',
            'No'
          ).subscribe((proceed) => {
            if (proceed) {
              this.checkGenericEditing(definition, oid);
            } else {
              // Legacy resets the picker rather than leaving the rejected dictionary selected.
              this.selectedDictionaryOID = 0;
              this.selectedDictionaryRow = null;
            }
          });
          return;
        }

        this.checkGenericEditing(definition, oid);
      },
      error: () => {
        this.isLoading = false;
        this.toastService.genericToast(PICKER_TITLE, 'This dictionary could not be read', 'error');
      },
    });
  }

  /**
   * checkGenericEditing is legacy `ShowResults`' `Fields Is Nothing OrElse Fields.Length < 2` gate.
   *
   * Legacy's own copy is **dead code** — `ShowResults` sets `mbSkipGenericEditingCheck = True` on the
   * line before it tests the flag for `False` — but it is run here on purpose: a dictionary with no
   * generic field definition would otherwise open a tab and render an empty form.
   *
   * The new pill reads the same definition again when it loads, because a pill has to be able to
   * rebuild itself from its route alone. That duplicate is deliberate: it buys the refusal above a
   * place to happen, and `dictMaintGet` with OID 0 takes no lock.
   */
  private checkGenericEditing(definition: DictDefn, oid: number): void {
    this.isLoading = true;
    this.subSink.sink = this.dictionaryService
      .dictMaintGet(definition.DictNum, 0, this.fileManNoFor(definition))
      .subscribe({
        next: (definitionPayload: DictMaint) => {
          this.isLoading = false;

          if (!definitionPayload?.Fields || definitionPayload.Fields.length < DYNAMIC_FIELD_START_INDEX) {
            // Verbatim legacy text, and legacy stays on the dictionary list rather than advancing.
            this.showMessage(PICKER_TITLE, `${definition.Name} is not defined for generic editing.`);
            this.selectedDictionaryOID = 0;
            this.selectedDictionaryRow = null;
            return;
          }

          this.openDictionaryPill(oid);
        },
        error: () => {
          this.isLoading = false;
          this.toastService.genericToast(PICKER_TITLE, 'The dictionary definition could not be read', 'error');
        },
      });
  }

  /**
   * openDictionaryPill navigates to the dictionary's own terms route, which opens it as a new pill.
   *
   * A plain `router.navigate` is the whole of it — the route carries the OID, and `getOrInitializePill`
   * keys the pill off that route, so the picker's tab is left open behind this one.
   */
  private openDictionaryPill(oid: number): void {
    // The picker's own state is written before it goes: `ngOnDestroy` saves it too, but the tab left
    // behind should restore to the page and lookup text the user actually left it on.
    this.saveDataToSessionStorage();
    this.router.navigate([`${this.pickerRoute}/${oid}`]);
  }

  /* ----------------------------------------------------------------------------------------------
   * The terms pill — one dictionary, on its own route and its own tab.
   * -------------------------------------------------------------------------------------------- */

  /**
   * loadDictionaryForPill resolves the OID this pill was opened for into a working terms screen.
   *
   * The definition is fetched from the route rather than handed over from the picker on purpose: this
   * is also the path a pill takes when the user switches back to it, or reloads the page, and neither
   * of those replays whatever the picker knew. Storage only contributes the filter, the status option
   * and the term that was open — the dictionary itself comes from the route, which cannot go stale.
   */
  private loadDictionaryForPill(oid: number, storedData: DictionaryMaintenanceStorageEntity | null): void {
    this.termFilter = storedData?.TermFilter ?? '';
    this.displayOptionIndex = storedData?.DisplayOptionIndex ?? DISPLAY_OPTION_ALL;

    this.isLoading = true;
    this.subSink.sink = this.dictionaryService.getDictionaryDefinitionByOID(oid).subscribe({
      next: (definition: DictDefn) => {
        // Switched pills while this was in flight: the response is for a dictionary that is no longer on
        // screen, and `abandonPill` in particular would close the *wrong* tab. See routeDictionaryOID.
        if (this.routeDictionaryOID !== oid) {
          return;
        }

        this.isLoading = false;
        if (!definition) {
          this.abandonPill('This dictionary could not be read');
          return;
        }

        this.acceptDictionary(oid, definition, storedData);
      },
      error: () => {
        if (this.routeDictionaryOID !== oid) {
          return;
        }

        this.isLoading = false;
        this.abandonPill('This dictionary could not be read');
      },
    });
  }

  /**
   * acceptDictionary reads the field definition, then runs the versioned check and the Add permission.
   *
   * The `Fields.length < 2` test repeats the picker's gate (`checkGenericEditing`) because this method
   * is also reached on a pill restore, which never passes through the picker. Failing it closes the
   * tab: unlike the picker there is no list underneath to stay on.
   *
   * @param oid the dictionary the route asked for, carried through so this second round trip can tell
   * whether the user has since switched pills — `definition` alone cannot say what is on screen *now*.
   */
  private acceptDictionary(
    oid: number,
    definition: DictDefn,
    storedData: DictionaryMaintenanceStorageEntity | null
  ): void {
    const dictionary = definition.DictNum;
    const fileManNo = this.fileManNoFor(definition);

    this.isLoading = true;
    this.subSink.sink = this.dictionaryService.dictMaintGet(dictionary, 0, fileManNo).subscribe({
      next: (definitionPayload: DictMaint) => {
        if (this.routeDictionaryOID !== oid) {
          return;
        }

        this.isLoading = false;

        if (!definitionPayload?.Fields || definitionPayload.Fields.length < DYNAMIC_FIELD_START_INDEX) {
          this.abandonPill(`${definition.Name} is not defined for generic editing.`);
          return;
        }

        // The definition fetch takes no lock (OID 0), so there is nothing to release here.
        this.dictDefn = definition;
        this.title = `${definition.Name} - ${TERMS_PILL_DESCRIPTION}`;
        // The tab reads as the dictionary, the way the picker's reads as the function.
        this.updateMyFooter({ name: definition.Name, description: TERMS_PILL_DESCRIPTION });
        this.checkVersioned(definition);
        this.checkAddPermission(dictionary);
        this.screen = 'terms';
        this.loadTerms();

        // A term the user was editing is reopened, which re-takes the lock — the stored one is gone.
        if (storedData?.Screen === 'term' && storedData.TermOID) {
          this.openTerm(storedData.TermOID, false);
        }
      },
      error: () => {
        if (this.routeDictionaryOID !== oid) {
          return;
        }

        this.isLoading = false;
        this.toastService.genericToast(PICKER_TITLE, 'The dictionary definition could not be read', 'error');
      },
    });
  }

  /**
   * abandonPill reports why this dictionary cannot be shown and closes its tab.
   *
   * Only reachable when the route names a dictionary that cannot be opened — a stale restored pill, or
   * a hand-typed URL. The picker gates both of these cases before it ever navigates, so in normal use
   * this does not run.
   */
  private abandonPill(message: string): void {
    this.toastService.genericToast(PICKER_TITLE, message, 'error');
    this.cancelForm();
  }

  /** checkVersioned records the versioned flag so Screen C can refuse the save loudly. */
  private checkVersioned(definition: DictDefn): void {
    this.isVersioned = false;
    if (!definition?.FilemanNum) {
      return;
    }

    this.subSink.sink = this.dictionaryService.isDictionaryVersioned(definition.FilemanNum).subscribe({
      next: (versioned) => (this.isVersioned = !!versioned),
      // Fail **closed**: an unanswered version check must not let an unsupported save through.
      error: () => (this.isVersioned = true),
    });
  }

  /** checkAddPermission gates Add Term only; editing an existing term is gated by the payload. */
  private checkAddPermission(dictionary: Dictionary): void {
    this.canAddOrEdit = false;
    this.subSink.sink = this.dictionaryService.hasAddOrEditPermission(dictionary).subscribe({
      next: (allowed) => (this.canAddOrEdit = !!allowed),
      error: () => (this.canAddOrEdit = false),
    });
  }

  /* ----------------------------------------------------------------------------------------------
   * Screen B — the term list.
   * -------------------------------------------------------------------------------------------- */

  /**
   * loadTerms runs the term lookup for the chosen dictionary.
   *
   * The fixed parameter values are legacy's `objDLU` verbatim, and the two status parameters are
   * derived **independently** from the display option, exactly as legacy derives them:
   *   ShowDeactivatedTerms = Not (SelectedIndex = 0)
   *   Filter               = DictMaintInactiveOnly when SelectedIndex = 1, else DefaultValue
   * so "All" is `ShowDeactivatedTerms = true` with the default filter, not a third filter value.
   *
   * `PageSize` is the one departure: it matches `MaxToReturn` so the whole result set arrives at once.
   * The design's paginator has to show a real total and the header sort has to cover every row, and
   * neither is possible against the streaming WorkID contract, which reports no total. The server's
   * own `MaxToReturn` cap is unchanged, so this widens the batch, not the result.
   */
  public loadTerms(): void {
    if (!this.dictDefn) {
      return;
    }

    const parameters: DictLookupParameters = {
      DisplayFields: DictDisplayFields.NameCode,
      Filter:
        this.displayOptionIndex === DISPLAY_OPTION_DEACTIVATED
          ? DictFilter.DictMaintInactiveOnly
          : DictFilter.DefaultValue,
      Input: this.lookupInput(this.termFilter),
      LookupID: this.lookupID(),
      MaxToReturn: TERM_FETCH_PAGE_SIZE,
      PageSize: TERM_FETCH_PAGE_SIZE,
      ShowDeactivatedTerms: this.displayOptionIndex !== DISPLAY_OPTION_ACTIVE,
    };

    this.lastTermQuery = this.termFilter ?? '';

    /*
     * Captured, not re-read in the handlers: this component is reused across dictionary pills, so by the
     * time the response lands `this.dictDefn` may be a different dictionary — and these rows and columns
     * would then be written straight into its grid.
     */
    const dictionary = this.dictDefn.DictNum;

    this.isLoading = true;
    this.subSink.sink = this.dictionaryService.getDictionary(dictionary, parameters).subscribe({
      next: (response: DictLookupResults) => {
        if (this.dictDefn?.DictNum !== dictionary) {
          return;
        }

        this.isLoading = false;
        // Columns before rows: the two come out of the same response and must never disagree, and a
        // sort left over from a previous load can be pointing at a column this dictionary lacks.
        this.applyTermColumns(response?.ColumnHeaders ?? []);
        this.termRows = this.buildRows(response);
        this.termPaging = this.readPaging(response);
        this.termPage = 1;
        this.selectedTermOID = 0;
        this.refreshTermView();

        // Legacy opens a single direct hit here (its search was a submit, so one result meant the user
        // had named the term). The box is a live filter now: every keystroke that happened to narrow
        // the list to one row would throw the edit sidebar open mid-word, so the row is left to be
        // clicked.
      },
      error: () => {
        if (this.dictDefn?.DictNum !== dictionary) {
          return;
        }

        this.isLoading = false;
        // No response means no column set: fall back to the fixed four rather than leaving the previous
        // dictionary's extra columns heading an empty grid.
        this.applyTermColumns([]);
        this.termRows = [];
        this.termPage = 1;
        this.refreshTermView();
        this.toastService.genericToast('Term list unavailable', 'The term list could not be loaded', 'error');
      },
    });
  }

  /**
   * onDisplayOptionChange reloads from the first page: the filter changes the result set server-side.
   *
   * The argument is the legacy `cboDisplayOptions` index carried on the button, not its position — see
   * DICT_MAINT_STATUS_FILTERS.
   */
  public onDisplayOptionChange(index: number): void {
    if (this.displayOptionIndex === index) {
      return;
    }
    this.displayOptionIndex = index;
    this.loadTerms();
  }

  /**
   * onTermSearchChange records what the user has typed.
   *
   * `symplvalue` emits the raw string as `detail` (`symplvalue.emit(this.value)` in
   * sympl-search-box) — **not** a `{ value }` object. Reading `detail.value` left `termFilter` at ''
   * whatever was typed, so every lookup went out with the "list everything" seed `Input: '?'`.
   */
  public onTermSearchChange(event: CustomEvent<string>): void {
    this.termFilter = event?.detail ?? '';
  }

  /**
   * onTermFilter re-runs the lookup as the user types — the search box is a filter, not a submit.
   *
   * `searchMethod` is sympl-search-box's own debounced event: it emits 300ms after the last keystroke
   * (`DATA_DEBOUNCE_TIME`), immediately when the box is emptied by backspace, and once more when the
   * clear (X) is used. That covers every way the text can change, which is why `search`, `clear` and
   * `keyup.enter` are no longer bound — each of those fired the same lookup a second time.
   *
   * The text comes off the event's own `{ key, filter }` payload rather than from `termFilter`, so the
   * request never depends on the order the component emits `symplvalue` and `searchMethod` in.
   */
  public onTermFilter(event: CustomEvent<{ key?: string }>): void {
    const text = event?.detail?.key ?? '';
    this.termFilter = text;

    if (text === this.lastTermQuery) {
      return;
    }

    this.loadTerms();
  }

  /** customSort records the column/direction the header was clicked with, then re-slices the view. */
  public customSort(event: { field?: string; order?: number }): void {
    if (!event?.field) {
      return;
    }

    this.sortField = event.field;
    this.sortOrder = event.order ?? 1;
    // Back to page one: after a re-order, page three of the old order means nothing.
    this.termPage = 1;
    this.refreshTermView();
  }

  public onTermPageChange(event: CustomEvent<{ page: number }>): void {
    this.termPage = event?.detail?.page ?? 1;
    this.refreshTermView();
  }

  /**
   * refreshTermView re-sorts and re-slices `pagedTermRows` in place.
   *
   * This is a field the sort/page/load handlers write, deliberately **not** a getter. `[value]` on
   * p-table is read on every change-detection pass, and a getter that returned `slice(...)` would hand
   * PrimeNG a new array reference every single pass — re-running its internal value processing forever
   * for a list that had not changed.
   */
  private refreshTermView(): void {
    const sorted = this.sortField ? [...this.termRows].sort((a, b) => this.compareRows(a, b)) : this.termRows;

    this.termTotalCount = this.termRows.length;
    this.termPageCount = Math.ceil(this.termTotalCount / this.termPageSize);

    // A save that removes the last row of the last page would otherwise leave the user on an empty one.
    if (this.termPage > this.termPageCount) {
      this.termPage = Math.max(1, this.termPageCount);
    }

    const start = (this.termPage - 1) * this.termPageSize;
    this.pagedTermRows = sorted.slice(start, start + this.termPageSize);
  }

  /** compareRows orders two rows by the active sort column. Boolean columns compare numerically. */
  private compareRows(a: TermListRow, b: TermListRow): number {
    if (this.sortField === 'isActive') {
      return this.sortOrder * (Number(a.isActive) - Number(b.isActive));
    }

    return this.sortOrder * this.sortValue(a).localeCompare(this.sortValue(b));
  }

  /**
   * sortValue reads the active sort column off a row.
   *
   * A server column lives in the `dynamic` map under its raw header rather than as a property, so the
   * prefixed field name has to be unwrapped before the read — indexing `TermListRow` with `dyn:Facility`
   * would silently sort every row by `undefined`, which is a no-op sort, not a visible failure.
   */
  private sortValue(row: TermListRow): string {
    if (this.sortField.startsWith(DYNAMIC_COLUMN_PREFIX)) {
      return row?.dynamic?.[this.sortField.slice(DYNAMIC_COLUMN_PREFIX.length)] ?? '';
    }

    return String(row?.[this.sortField as keyof TermListRow] ?? '');
  }

  /* ----------------------------------------------------------------------------------------------
   * Screen B — the quick-edit sidebar.
   * -------------------------------------------------------------------------------------------- */

  /**
   * openEditSidebar opens the drawer on the row's own values, then fills in the rest of the term.
   *
   * The three fixed fields need no fetch — code, description and status are all on the grid row — so
   * the drawer paints immediately and stays as responsive as it was. The **dictionary's own** fields do
   * need one: their values, types, labels, option lists and mandatory flags exist only on the
   * `DictMaintGet` payload, which is why they arrive a moment later rather than blocking the open.
   */
  public openEditSidebar(row: TermListRow): void {
    if (!row) {
      return;
    }

    // An Add the user walked away from may still hold a reserved code. It goes back here, not on the
    // next close: by then `autoAssignedCode` would be attached to a term that is no longer being added.
    this.releaseReservedCode();

    this.isNew = false;
    this.sidebarTerm = {
      oid: row.OID,
      description: row.termName ?? '',
      code: row.termCode ?? '',
      isActive: row.isActive,
    };
    // The row's own values are what the duplicate checks revert to — the term already holds them, so
    // neither check should fire until the user changes one.
    this.lastAcceptedDescription = this.sidebarTerm.description;
    this.lastAcceptedCode = this.sidebarTerm.code;
    this.showEditSidebar = true;
    this.hideFavoritesBar();
    this.loadSidebarFields(row.OID);
  }

  /**
   * closeEditSidebar leaves the drawer, releasing the lock its fields came with.
   *
   * The release is unconditional. The drawer holds a real editing session now that it reads the term,
   * and a lock left behind sits on a shared globref — it blocks the same term for this user's other
   * sessions and for the desktop client, not just for this tab.
   *
   * A reserved code goes back for the same reason but a different cost: the lock expires, a leaked
   * reservation does not — that code is burned for good.
   */
  public closeEditSidebar(): void {
    this.releaseLock();
    this.releaseReservedCode();
    this.showEditSidebar = false;
    this.sidebarTerm = null;
    this.sidebarFields = null;
    this.sidebarLoading = false;
    this.lastAcceptedDescription = '';
    this.lastAcceptedCode = '';
  }

  /**
   * loadSidebarFields reads the term and builds the drawer's dynamic panel from it.
   *
   * This is what stops the drawer being a fixed Code/Description/Status form: `Fields[2..]` is the
   * dictionary's own field set — ACCOMMODATION TYPE has none, PROVIDERS has Facility / Service /
   * Specialty, AGENCY has its own — and every property of every one of them comes from the server.
   *
   * The lock arrives with the payload, so opening the drawer now takes one where only Save used to.
   * That is the correct trade for editing a term's real fields, and `closeEditSidebar` gives it back
   * on every exit path.
   * @param oid the term to read; **0 is valid** and is how Add Term gets the dictionary's blank field
   * set — the same `Fields` array with no `Values` and, since nothing exists yet, no lock
   */
  private loadSidebarFields(oid: number): void {
    this.sidebarFields = null;

    if (!this.dictDefn) {
      return;
    }

    // A lock from a previous edit goes before this fetch takes another, or the first one leaks.
    this.releaseLock();

    this.sidebarLoading = true;
    this.subSink.sink = this.dictionaryService
      .dictMaintGet(this.dictDefn.DictNum, oid, this.fileManNoFor(this.dictDefn))
      .subscribe({
        next: (response: DictMaint) => {
          this.sidebarLoading = false;

          if (!response?.Fields?.length) {
            this.reportSidebarFieldsUnreadable();
            return;
          }

          /*
           * The drawer may have been closed, or another row opened, while this was in flight. The lock
           * on *this* response still has to go back either way — and it is released directly rather
           * than through `releaseLock`, because `lockID` may already belong to the newer request.
           */
          if (!this.showEditSidebar || this.sidebarTerm?.oid !== oid) {
            if (response.LockID) {
              this.lockingService.removeLock(response.LockID);
            }
            return;
          }

          this.lockID = response.LockID ?? 0;
          this.acceptSidebarPayload(response);
        },
        error: () => {
          this.sidebarLoading = false;
          this.reportSidebarFieldsUnreadable();
        },
      });
  }

  /**
   * The drawer stays open on a failed field read, with its three fixed fields still editable.
   *
   * Not a hard failure: with no payload the Save falls through to `persistTerm`, which fetches and
   * round-trips the dictionary's other fields untouched — exactly what this drawer did before it had a
   * panel at all. So the user can still fix a description; they just cannot reach the other fields.
   */
  private reportSidebarFieldsUnreadable(): void {
    this.toastService.genericToast(
      'Dictionary Maintenance',
      'The other fields for this dictionary could not be read. Code, Description and Status can still be saved.',
      'error'
    );
  }

  /** acceptSidebarPayload turns the response into the drawer's panel, form and read-only state. */
  private acceptSidebarPayload(response: DictMaint): void {
    const renderFields = buildRenderFields(response.Fields);
    const lockMessage = response.LockMessage ?? '';

    // The cascades mutate Mandatory/ReadOnly/Values/options, so they run *before* the form is built —
    // a validator added after the control exists is not in the control's initial validity state.
    this.subSink.sink = applyDictionaryCascades(this.dictDefn.DictNum, renderFields, this.coreService).subscribe(() => {
      const state = {
        commentOverride: false,
        form: buildDynamicFieldsForm(renderFields, this.validators),
        // Legacy HandleLockInfo: a non-empty message means someone else holds the record and the form
        // becomes Inquiry. LockID is only for the release, so it is not a read-only signal (CF-024).
        inquiry: !!response.ReadOnly || !!lockMessage,
        lockMessage,
        payload: response,
        renderFields,
        secureFields: {} as Record<number, boolean>,
        unsupported: renderFields.filter((renderField) => renderField.kind === 'unsupported'),
      };

      // Read-only is applied **after** the controls exist, or they come back enabled (CF-014).
      if (state.inquiry) {
        state.form.disable({ emitEvent: false });
      }

      this.sidebarFields = state;

      this.subSink.sink = resolveSecureComments(renderFields, this.coreService, this.authenticationService).subscribe(
        (secure) => {
          // Re-checked: the drawer can be closed, or another term opened, while this resolves.
          if (this.sidebarFields === state) {
            state.secureFields = secure.flags;
            state.commentOverride = secure.override;
          }
        }
      );
    });
  }

  /* ----------------------------------------------------------------------------------------------
   * The right-hand edge is one slot, not two.
   *
   * The app's Favorites bar is a flex column of the shell (layout.component.html:44-56) and this
   * panel is `position: fixed` over the same edge, with the page shifted left by `.with-sidebar`'s
   * margin. Showing both measures that margin from an already-narrowed content column and leaves the
   * panel underneath the Favorites column: a dead 30% gap, and a form the user can only half see.
   *
   * So they take turns, which is what every other page-owned panel does — the layout closes Favorites
   * when the crosstab or schedule panel opens and re-opens it from the header's star
   * (layout.component.ts:142-187). Those two have a channel on SidebarCommentsService; this one needs
   * no such thing. With none of the comment/document/crosstab/schedule sidebars up,
   * `onSidebarTogglerClicked` falls through to `toggleSideNav()`, so the star's only observable effect
   * here is the bar becoming visible — and that is exactly what is listened for below.
   * -------------------------------------------------------------------------------------------- */

  /** Favorites has just been asked for (the header's star), so this panel gives the edge back. */
  private watchFavoritesBar(): void {
    this.subSink.sink = this.authenticationService.sideBarVisibilityChanged.subscribe((visible: boolean) => {
      if (visible && this.showEditSidebar) {
        this.closeEditSidebar();
      }
    });
  }

  /**
   * The other direction: opening this panel puts the Favorites bar away.
   *
   * `save: false`, so the user's own open/closed preference stays in local storage untouched and the
   * bar comes back on the next form — the same call the layout makes for crosstab.
   */
  private hideFavoritesBar(): void {
    if (this.authenticationService.getSideBarState()) {
      this.authenticationService.setSideBarState(false, false);
    }
  }

  /** Code's max length is the dictionary's own `MaximumCodeLength` at runtime, never a constant. */
  public get codeMaxLength(): number {
    return this.dictDefn?.MaximumCodeLength > 0 ? this.dictDefn.MaximumCodeLength : DESCRIPTION_MAX_LENGTH;
  }

  public get descriptionMaxLength(): number {
    return DESCRIPTION_MAX_LENGTH;
  }

  /**
   * Both fixed fields are mandatory in legacy (FieldValidator1), and a versioned dictionary saves
   * nowhere. The dynamic panel adds three more reasons to refuse: the fields are still loading, so a
   * save now would post values the user has not seen; the term is read-only or locked by someone else;
   * or one of the server's own mandatory fields is empty.
   */
  public get sidebarSaveDisabled(): boolean {
    return (
      this.isVersioned ||
      this.sidebarLoading ||
      !!this.sidebarFields?.inquiry ||
      !!this.sidebarFields?.form?.invalid ||
      !this.sidebarTerm?.description?.trim() ||
      !this.sidebarTerm?.code?.trim()
    );
  }

  /** Read-only carries to the fixed three fields too, not only to the panel below them. */
  public get sidebarReadOnly(): boolean {
    return !!this.sidebarFields?.inquiry;
  }

  /**
   * Description blur — legacy `txtDescription_Validating`, and the drawer's half of it.
   *
   * Two things, in this order: the **soft** duplicate-name warning (Yes/No, defaulting to No and
   * reverting the field on No), then the auto-code reservation when a description has been typed into a
   * term whose Code is still empty. Both belong here rather than on Screen C alone — this is now the
   * only surface that creates a term, so this is where the checks that guard a create have to run.
   */
  public onSidebarDescriptionBlur(): void {
    if (!this.sidebarTerm || this.sidebarReadOnly) {
      return;
    }

    const description = this.sidebarTerm.description ?? '';

    if (description === this.lastAcceptedDescription || description.trim() === '') {
      this.lastAcceptedDescription = description;
      this.reserveCodeIfNeeded();
      return;
    }

    this.subSink.sink = this.dictionaryService
      .checkDuplicateName(this.dictDefn.DictNum, this.sidebarTerm.oid, description, this.fileManNoFor(this.dictDefn))
      .pipe(
        switchMap((duplicate) => {
          if (!duplicate) {
            return of(true);
          }

          // Legacy: "A term already exists with this name." + blank line + "Proceed?", default No.
          return this.confirm('Duplicate name', 'A term already exists with this name.<br><br>Proceed?', 'Yes', 'No');
        }),
        catchError((error) => {
          console.log(error);
          // A failed check must not silently pass as "no duplicate": legacy blocks on the server answer.
          this.toastService.ErrorToast('Unable to check for a duplicate name', 'Try again before saving');
          return of(false);
        })
      )
      .subscribe((proceed) => {
        // The drawer may have been closed, or another term opened, while the check was in flight.
        if (!this.sidebarTerm) {
          return;
        }

        if (!proceed) {
          this.sidebarTerm.description = this.lastAcceptedDescription;
          return;
        }

        this.lastAcceptedDescription = description;
        this.reserveCodeIfNeeded();
      });
  }

  /**
   * Code blur — legacy `txtCode_Validating`.
   *
   * The **hard** duplicate check: a hit blocks and reverts to the last accepted code, because two terms
   * on one code is a collision the server will not sort out later. A code typed over a reserved
   * auto-assigned one also hands that reservation back.
   */
  public onSidebarCodeBlur(): void {
    if (!this.sidebarTerm || this.sidebarReadOnly) {
      return;
    }

    const code = this.sidebarTerm.code ?? '';

    if (this.autoAssignedCode && this.autoAssignedCode !== code) {
      this.releaseReservedCode();
    }

    if (this.isVersioned) {
      // DictionaryIsVersionedDuplicate is the versioned equivalent and is not implemented; the save
      // refuses outright, so no half-checked code is accepted here either.
      this.lastAcceptedCode = code;
      return;
    }

    if (code === '' || code === this.autoAssignedCode || code === this.lastAcceptedCode) {
      this.lastAcceptedCode = code;
      return;
    }

    this.subSink.sink = this.dictionaryService
      .checkDuplicateCode(this.dictDefn.DictNum, this.sidebarTerm.oid, code, this.fileManNoFor(this.dictDefn))
      .subscribe({
        next: (owner) => {
          if (!this.sidebarTerm) {
            return;
          }

          if (owner) {
            this.showMessage('Duplicate code', `This code is already assigned to ${owner}.`);
            this.sidebarTerm.code = this.lastAcceptedCode;
            return;
          }

          this.lastAcceptedCode = code;
        },
        error: (error) => {
          console.log(error);
          this.toastService.ErrorToast('Unable to check for a duplicate code', 'Try again before saving');
          if (this.sidebarTerm) {
            this.sidebarTerm.code = this.lastAcceptedCode;
          }
        },
      });
  }

  /**
   * reserveCodeIfNeeded is legacy's auto-code path: a described term with an empty Code gets one
   * reserved from the server, and an existing reservation is reused rather than reserving twice.
   */
  private reserveCodeIfNeeded(): void {
    if (!this.sidebarTerm || this.sidebarReadOnly) {
      return;
    }

    if ((this.sidebarTerm.description ?? '') === '' || (this.sidebarTerm.code ?? '') !== '') {
      return;
    }

    if (this.autoAssignedCode) {
      this.sidebarTerm.code = this.autoAssignedCode;
      this.lastAcceptedCode = this.autoAssignedCode;
      return;
    }

    this.subSink.sink = this.dictionaryService
      .getAutoAssignCode(this.dictDefn.DictNum, this.fileManNoFor(this.dictDefn))
      .subscribe({
        next: (assigned) => {
          this.autoAssignedCode = assigned ?? '';

          // Closed while the reservation was in flight: hand it straight back rather than keep it.
          if (!this.sidebarTerm) {
            this.releaseReservedCode();
            return;
          }

          this.sidebarTerm.code = this.autoAssignedCode;
          this.lastAcceptedCode = this.autoAssignedCode;
        },
        error: (error) => {
          console.log(error);
          this.toastService.ErrorToast('Unable to assign a code', 'Enter one manually');
        },
      });
  }

  /**
   * releaseReservedCode hands an unused reservation back, and is deliberately fire-and-forget: the
   * drawer is closing or the code has already been replaced, so there is nothing to report and nothing
   * to wait for. Leaking a reservation burns that code permanently, which is why every exit path calls it.
   */
  private releaseReservedCode(): void {
    if (!this.autoAssignedCode || !this.dictDefn) {
      return;
    }

    const code = this.autoAssignedCode;
    this.autoAssignedCode = '';

    this.dictionaryService.cancelAutoAssignCode(this.dictDefn.DictNum, code, this.fileManNoFor(this.dictDefn)).subscribe({
      error: (error) => console.log(error),
    });
  }

  /**
   * onTermStatusToggle flips a term's active flag straight from the grid.
   *
   * `row.isActive` is left alone until the reload that follows a successful save, so a save the server
   * refuses simply leaves the row — and therefore the toggle's `[value]` — as it was.
   *
   * The `nextActive === row.isActive` guard is not defensive padding. `sympl-toggle` re-fires
   * `symplvalue` when Angular writes its bound `[value]`, not only when the user clicks it, so every
   * reload echoes back through here; a real click always disagrees with the row it came from.
   */
  public onTermStatusToggle(row: TermListRow, event: CustomEvent<boolean>): void {
    if (!row || !this.canAddOrEdit || this.isVersioned) {
      return;
    }

    const nextActive = !!event?.detail;
    if (nextActive === row.isActive) {
      return;
    }

    this.persistTerm(row.OID, row.termName ?? '', row.termCode ?? '', nextActive);
  }

  /**
   * saveTermFromSidebar is the drawer's Save button. Two paths, and the payload decides which.
   *
   * **With** a payload — which is both an edit and an add, since Add Term now fetches the dictionary's
   * blank field set the same way — the whole Fields array is rebuilt here: the fixed pair from the
   * drawer's inputs, the dictionary's own fields from the panel's controls. The payload's own `OID`
   * decides create versus update, so the two share one code path rather than two.
   *
   * **Without** one — a field read that failed — it goes through `persistTerm`, which fetches the
   * payload itself and sends the dynamic fields back untouched. That path is not a fallback bolted on:
   * it is the only correct way to save when the values were never displayed, because round-tripping
   * them is what stops the save blanking them.
   */
  public saveTermFromSidebar(): void {
    if (this.sidebarSaveDisabled || !this.sidebarTerm) {
      return;
    }

    const { oid, description, code, isActive } = this.sidebarTerm;

    if (!this.sidebarFields) {
      this.persistTerm(oid, description, code, isActive);
      return;
    }

    this.saveSidebarPayload();
  }

  /**
   * saveSidebarPayload writes the drawer's loaded term back, panel included.
   *
   * Same contract as `TermEditComponent.buildSavePayload`: every control's value is written onto its
   * own `BaseField` **first**, because the payload is built from `Fields` and not from the form — a
   * value that only ever reached a control saves as blank (legacy-roundtrip-pattern.md).
   *
   * A field with no control keeps the object the server sent, `Values` included: headings, spacers and
   * field types the panel cannot render are preserved rather than blanked. That is why an unsupported
   * type does not block this save the way it blocks Screen C's — the drawer never claimed to edit it,
   * and refusing here would take away a description edit that has always worked.
   */
  private saveSidebarPayload(): void {
    const state = this.sidebarFields;

    state.form.markAllAsTouched();
    // A repeating field's control is not the one this form registered: `cm-multitext` swaps its own
    // FormArray straight into `form.controls` without parenting it, so the array's validity has never
    // been folded into the group's. Recalculating from the children here is what makes a mandatory
    // repeating field the user left blank actually block the save.
    state.form.updateValueAndValidity({ emitEvent: false });
    if (state.form.invalid) {
      this.toastService.genericToast('Cannot Save Form', 'One or more problems found', 'error');
      return;
    }

    for (const renderField of state.renderFields) {
      if (renderField.hasControl) {
        applyValueToField(renderField, state.form.get(renderField.key)?.value);
      }
    }

    const marked = this.markedTermValues(
      this.sidebarTerm.description,
      this.sidebarTerm.code,
      this.sidebarTerm.isActive
    );
    if (!marked) {
      return;
    }

    const savePayload: DictMaint = {
      ...state.payload,
      Fields: [
        { ...state.payload.Fields[CODE_FIELD_INDEX], Values: [{ Name: marked.code }] } as BaseField,
        { ...state.payload.Fields[DESCRIPTION_FIELD_INDEX], Values: [{ Name: marked.description }] } as BaseField,
        ...state.renderFields.map((renderField) => renderField.field),
      ],
    };

    this.isLoading = true;
    this.subSink.sink = this.dictionaryService
      .saveDictionaryEntry(savePayload, this.fileManNoFor(this.dictDefn))
      .subscribe({
        next: () => {
          this.isLoading = false;
          // Spent, not unused: the code now belongs to the term that was just written, so it must not
          // be handed back by the `closeEditSidebar` on the next line.
          this.autoAssignedCode = '';
          this.closeEditSidebar();
          this.toastService.successToast();
          this.loadTerms();
        },
        error: () => {
          this.isLoading = false;
          // The lock and the code reservation are deliberately kept: the drawer stays open on a refused
          // save so the user can correct it and retry, and `closeEditSidebar` hands both back.
          this.toastService.ErrorToast('Unable to save the term');
        },
      });
  }

  /**
   * markedTermValues encodes the status onto the two fixed fields, the way legacy does.
   *
   * Active/inactive is a **string encoding**, not a flag, and it lands in two places rather than one:
   * '@' is appended to the description always, and *prefixed* to the code on the single dictionary that
   * carries it there. Returns null when either field is blank — both are mandatory in legacy
   * (FieldValidator1), and a blank one is a save the server would refuse.
   */
  private markedTermValues(
    description: string,
    code: string,
    isActive: boolean
  ): { description: string; code: string } | null {
    const finalDescription = (description ?? '').trim();
    const finalCode = (code ?? '').trim();

    if (!finalDescription || !finalCode) {
      return null;
    }

    if (isActive) {
      return { code: finalCode, description: finalDescription };
    }

    return {
      code: this.dictDefn?.DictNum === CODE_MARKER_DICTIONARY ? `${INACTIVE_MARKER}${finalCode}` : finalCode,
      description: `${finalDescription}${INACTIVE_MARKER}`,
    };
  }

  /**
   * persistTerm writes Code/Description/Status for a term whose other fields were never displayed.
   *
   * Two callers, and both share that: the grid's status toggle, and the drawer when it has no payload
   * (Add Term, or a field read that failed). Writing a term always sends the **whole** Fields array
   * back (see legacy-roundtrip-pattern.md, and `buildSavePayload` in TermEditComponent), so any field
   * the dictionary carries beyond Code and Description has to be fetched and returned untouched or the
   * save silently blanks it. The `dictMaintGet` below is that fetch.
   *
   * The drawer's *edit* path does not come through here — it already holds the payload and sends the
   * panel's own values with it (`saveSidebarPayload`).
   * @param oid the term's OID; 0 creates
   * @param description the description as typed, without the marker
   * @param code the code as typed, without the marker
   * @param isActive false appends/prefixes the inactive marker
   */
  private persistTerm(oid: number, description: string, code: string, isActive: boolean): void {
    if (!this.dictDefn) {
      return;
    }

    if (this.isVersioned) {
      this.toastService.ErrorToast(
        'Versioned dictionaries are not supported here',
        'Maintain this dictionary in the desktop application'
      );
      return;
    }

    const marked = this.markedTermValues(description, code, isActive);
    if (!marked) {
      return;
    }

    const finalDescription = marked.description;
    const finalCode = marked.code;

    // A lock from a previous edit must go before this fetch takes another, or the first leaks.
    this.releaseLock();

    this.isLoading = true;
    this.subSink.sink = this.dictionaryService
      .dictMaintGet(this.dictDefn.DictNum, oid, this.fileManNoFor(this.dictDefn))
      .subscribe({
        next: (response: DictMaint) => {
          if (!response?.Fields?.length) {
            this.isLoading = false;
            this.toastService.genericToast('Dictionary Maintenance', 'This term could not be read', 'error');
            return;
          }

          this.lockID = response.LockID ?? 0;

          const savePayload: DictMaint = {
            ...response,
            Fields: [
              { ...response.Fields[CODE_FIELD_INDEX], Values: [{ Name: finalCode }] } as BaseField,
              { ...response.Fields[DESCRIPTION_FIELD_INDEX], Values: [{ Name: finalDescription }] } as BaseField,
              ...response.Fields.slice(DYNAMIC_FIELD_START_INDEX),
            ],
          };

          this.subSink.sink = this.dictionaryService
            .saveDictionaryEntry(savePayload, this.fileManNoFor(this.dictDefn))
            .subscribe({
              next: () => {
                this.isLoading = false;
                this.releaseLock();
                // Spent on the term just written, so `closeEditSidebar` must not cancel it.
                this.autoAssignedCode = '';
                this.toastService.successToast();
                this.closeEditSidebar();
                this.loadTerms();
              },
              error: () => {
                this.isLoading = false;
                this.releaseLock();
                this.toastService.ErrorToast('Unable to save the term');
              },
            });
        },
        error: () => {
          this.isLoading = false;
          this.toastService.genericToast('Dictionary Maintenance', 'This term could not be read', 'error');
        },
      });
  }

  /**
   * backToDictionaries closes this dictionary's tab and returns to the picker's.
   *
   * A pill close rather than a screen swap, now that the terms screen is its own tab: swapping in place
   * would leave a second copy of the dictionary list open, on a route that names a dictionary it is no
   * longer showing. Navigating to the picker's route re-selects its tab, or re-opens it if it was closed.
   */
  public backToDictionaries(): void {
    this.releaseLock();
    this.closeEditSidebar();
    this.purgeSelf();
    this.router.navigate([this.pickerRoute]);
  }

  /**
   * Add Term is additionally refused for Facility_501: legacy disables `btnAddNew` for it because a
   * facility is created through Facility Definition, not through generic dictionary maintenance.
   */
  public get addTermDisabled(): boolean {
    return !this.canAddOrEdit || this.dictDefn?.DictNum === Dictionary.Facility501;
  }

  /* ----------------------------------------------------------------------------------------------
   * Screen C — one term.
   * -------------------------------------------------------------------------------------------- */

  /**
   * addTerm opens the same drawer clicking a row does, on a blank term — no navigation.
   *
   * The fetch below is what makes it a *fresh* form rather than an empty one. `dictMaintGet` with OID 0
   * is legacy's "blank term of this dictionary": the same `Fields` array the term set is built from,
   * with no `Values` on it and no lock, because there is nothing to lock yet. Without it the dictionary's
   * own fields would be missing from the one screen that has to fill them in.
   *
   * `addTermDisabled` still refuses Facility_501, and `isVersioned` still refuses the save.
   */
  public addTerm(): void {
    // Clears any loaded term, and hands back its lock: the drawer is about to hold a different one.
    this.closeEditSidebar();

    this.isNew = true;
    this.sidebarTerm = { oid: 0, description: '', code: '', isActive: true };
    this.showEditSidebar = true;
    this.hideFavoritesBar();
    this.loadSidebarFields(0);
  }

  /**
   * openTerm loads the maintenance payload and holds its lock.
   *
   * `LockID`/`LockMessage` on this response are the **only** contention signal this form gets: it is
   * `FeatureLevel.System`, so Navigation resolves `lockCheckID` to the constant 1 and the
   * pre-navigation lock check always passes (CF-024). Screen C surfaces the message; the lock id is
   * kept here for the release.
   */
  private openTerm(oid: number, isNew: boolean): void {
    // A previous term's lock must go before another is taken, or the first leaks for the session.
    this.releaseLock();
    // The sidebar and the full form are two views of the same term; leaving the sidebar mounted while
    // Screen C renders would show two edit surfaces for it at once.
    this.closeEditSidebar();

    this.isLoading = true;
    this.subSink.sink = this.dictionaryService
      .dictMaintGet(this.dictDefn.DictNum, oid, this.fileManNoFor(this.dictDefn))
      .subscribe({
        next: (response: DictMaint) => {
          this.isLoading = false;
          if (!response?.Fields?.length) {
            this.toastService.genericToast('Dictionary Maintenance', 'This term could not be read', 'error');
            return;
          }

          this.payload = response;
          this.isNew = isNew;
          this.lockID = response.LockID ?? 0;
          this.selectedTermOID = oid;
          this.screen = 'term';
          this.saveDataToSessionStorage();
        },
        error: () => {
          this.isLoading = false;
          this.toastService.genericToast('Dictionary Maintenance', 'This term could not be read', 'error');
        },
      });
  }

  /** onTermSaved returns to the refreshed list — the description may have changed the sort position. */
  public onTermSaved(): void {
    this.releaseLock();
    this.payload = null;
    this.closeEditSidebar();
    this.screen = 'terms';
    this.loadTerms();
  }

  public onTermCancelled(): void {
    this.releaseLock();
    this.payload = null;
    this.closeEditSidebar();
    this.screen = 'terms';
  }

  /**
   * onHelp opens the help index rather than a guessed topic: `CareMgmt.h` in the WebAPI has no
   * Dictionary Maintenance entry, and a fabricated topic name resolves to the wrong document.
   */
  public onHelp(): void {
    this.helpService.loadHelpDocument('');
  }

  /* ----------------------------------------------------------------------------------------------
   * Exit, lock and pill state.
   * -------------------------------------------------------------------------------------------- */

  /** cancelForm is the pill-close and page-exit path: release, purge, return. */
  public cancelForm(): void {
    this.releaseLock();
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  /**
   * releaseLock is called on every exit path — screen change, save, cancel, pill close and destroy.
   * A lock left behind blocks the term for this user's *other* sessions, the legacy WinForms client
   * included, because the lock lives on a shared globref.
   */
  private releaseLock(): void {
    if (this.lockID) {
      this.lockingService.removeLock(this.lockID);
      this.lockID = 0;
    }
  }

  /** OpenComponent stores this alongside the pill so a stale lock can still be found and released. */
  protected override get dataLockId(): number {
    return this.lockID || null;
  }

  protected getDataToStore(): DictionaryMaintenanceStorageEntity {
    return {
      Title: this.title,
      Screen: this.screen,
      DictionaryOID: this.dictDefn?.OID ?? 0,
      DictionaryFilter: this.dictionaryFilter ?? '',
      TermFilter: this.termFilter ?? '',
      DisplayOptionIndex: this.displayOptionIndex,
      PageNumber: this.termPage,
      WorkID: this.termPaging?.WorkID ?? 0,
      TermOID: this.selectedTermOID ?? 0,
    };
  }

  override ngOnDestroy(): void {
    this.releaseLock();
    this.saveDataToSessionStorage();
    super.ngOnDestroy();
  }

  /* ----------------------------------------------------------------------------------------------
   * Shared list helpers.
   * -------------------------------------------------------------------------------------------- */

  /**
   * buildDictionaryRows resolves the directory lookup into the design's named columns.
   *
   * The lookup's own column set is two wide, and the header names are misleading: the column headed
   * "Description" holds the dictionary's **name** ("ACCOMMODATION TYPE"), and "Code" holds its
   * number. So Code and Dictionary name are real, and `description` and `category` are blank —
   * `MidsDictDirectory_0` has no such fields, and neither does `DictDefn`, so there is nothing to read
   * them from short of a new endpoint. They are still built (as '') rather than omitted so the grid
   * can render the five columns the design specifies; each shows a dash.
   */
  private buildDictionaryRows(response: DictLookupResults): DictionaryListRow[] {
    const headers = response?.ColumnHeaders ?? [];
    const entries = (response?.Results?.Dict ?? []) as Record<string, string>[];

    const nameHeader = headers[this.descriptionColumnIndex(headers)];
    const codeHeader = headers.find((header) => header?.toUpperCase() === 'CODE');

    return entries.map((entry) => ({
      OID: Number(entry?.OID ?? 0),
      dictCode: codeHeader ? String(entry?.[codeHeader] ?? '') : '',
      dictName: nameHeader ? String(entry?.[nameHeader] ?? '') : '',
      description: '',
      category: '',
    }));
  }

  /**
   * buildRows flattens the lookup result into positional cells.
   *
   * Rows arrive at `Results.Dict`, keyed by the **raw** column header, with the OID alongside. Cells
   * stay positional and parallel to `ColumnHeaders` because the column set is per-dictionary — naming
   * them would mean assuming a column that a given dictionary may not have.
   *
   * On top of that it fills the four fixed fields (termCode / termName / lastModified / isActive) and
   * the `dynamic` map — the same extra headers `applyTermColumns` builds columns from, so the cells a
   * row carries and the columns the grid draws always come from one response.
   */
  private buildRows(response: DictLookupResults): TermListRow[] {
    const headers = response?.ColumnHeaders ?? [];
    const entries = (response?.Results?.Dict ?? []) as Record<string, string>[];

    const named = this.namedColumnIndices(headers);
    const dynamicHeaders = this.dynamicColumnHeaders(headers);

    return entries.map((entry) => {
      const cells = headers.map((header) => String(entry?.[header] ?? ''));
      const description = cells[named.description] ?? '';

      const dynamic: Record<string, string> = {};
      for (const header of dynamicHeaders) {
        dynamic[header] = String(entry?.[header] ?? '');
      }

      return {
        OID: Number(entry?.OID ?? 0),
        cells,
        // Legacy tests InStr(sDesc, "@") > 0 — anywhere in the text, not only at the end.
        isActive: !description.includes(INACTIVE_MARKER),
        // Structured fields for modern table
        termCode: named.code >= 0 ? cells[named.code] : '',
        termName: description.replace(INACTIVE_MARKER, '').trim(),
        lastModified: named.lastModified >= 0 ? cells[named.lastModified] : '',
        dynamic,
      };
    });
  }

  /**
   * applyTermColumns rebuilds Screen B's column set from the response the rows came out of.
   *
   * It also drops a sort that the new column set no longer has a column for: switching dictionaries
   * reuses the component, and a `sortField` of `dyn:Facility` against a dictionary without a Facility
   * column would sort every row by the empty string — a silently scrambled order, since the header
   * arrows would all read unsorted while `refreshTermView` still ran a comparison.
   * @param headers the lookup's ColumnHeaders; `[]` resets to the fixed four
   */
  private applyTermColumns(headers: string[]): void {
    const grid = termGridFor(this.dynamicColumnHeaders(headers));

    this.termGridColumns = grid.columns;
    this.dynamicTermColumns = grid.dynamicColumns;
    this.termActionsWidth = grid.actionsWidth;

    if (this.sortField && !grid.columns.some((column) => column.field === this.sortField)) {
      this.sortField = '';
      this.sortOrder = 1;
    }
  }

  /**
   * dynamicColumnHeaders picks out the headers Screen B has no fixed column for.
   *
   * Everything the lookup returns is shown; the fixed columns are simply the three that already have a
   * home (Description → Term name, Code → Term code, and the modified column → Last modified), so what
   * is left is this dictionary's own qualifiers. Blank headers are dropped rather than rendered as an
   * unlabelled column.
   */
  private dynamicColumnHeaders(headers: string[]): string[] {
    const named = this.namedColumnIndices(headers);
    const claimed = new Set([named.description, named.code, named.lastModified]);

    return (headers ?? []).filter((header, index) => !claimed.has(index) && !!(header ?? '').trim());
  }

  /**
   * namedColumnIndices locates the three headers the design gives a fixed column to.
   *
   * The header names are misleading and this is where that is absorbed: "Description" holds the term's
   * *name* and "Code" its code. `-1` means the dictionary omits that column.
   */
  private namedColumnIndices(headers: string[]): { description: number; code: number; lastModified: number } {
    return {
      description: this.descriptionColumnIndex(headers),
      code: (headers ?? []).findIndex((header) => header?.toUpperCase() === 'CODE'),
      lastModified: (headers ?? []).findIndex((header) => header?.toUpperCase().includes('MODIFIED')),
    };
  }

  /** The description column carries the inactive marker; fall back to the first column if unnamed. */
  private descriptionColumnIndex(headers: string[]): number {
    const index = headers.findIndex((header) => header?.toUpperCase() === 'DESCRIPTION');
    return index >= 0 ? index : 0;
  }

  private readPaging(response: DictLookupResults): ListPaging {
    return {
      WorkID: response?.WorkID ?? 0,
      PreviousExists: !!response?.PreviousExists,
      NextExists: !!response?.NextExists,
      CurrentPage: response?.CurrentPage ?? 1,
    };
  }

  private emptyPaging(): ListPaging {
    return { WorkID: 0, PreviousExists: false, NextExists: false, CurrentPage: 1 };
  }

  /** Legacy seeds every lookup with "?"; blank and "/" both mean "list everything". */
  private lookupInput(text: string): string {
    const trimmed = (text ?? '').trim();
    return !trimmed || trimmed === '/' ? '?' : trimmed;
  }

  /**
   * lookupID is legacy's `objDLU.LookupID`: the session id, and the session id plus the Fileman
   * number when the dictionary is not in the enum — two "not defined" dictionaries would otherwise
   * share one server-side lookup.
   */
  private lookupID(): string {
    const sessionID = String(this.authenticationService.getSessionId() ?? '');
    return this.dictDefn?.DictNum === Dictionary.NotDefinedInEnum
      ? `${sessionID}.${this.dictDefn?.FilemanNum ?? 0}`
      : sessionID;
  }

  /**
   * fileManNoFor is CF-027: the Fileman number is passed **only** when the dictionary is not in the
   * enum. Sending it otherwise makes the server address the wrong file.
   */
  private fileManNoFor(definition: DictDefn): number {
    return definition?.DictNum === Dictionary.NotDefinedInEnum ? definition?.FilemanNum ?? 0 : 0;
  }

  /** trackBy on the OID: row identity is the OID, never the grid position. */
  public trackByOID(_position: number, row: TermListRow): number {
    return row.OID;
  }

  /** confirm mirrors legacy's MessageBox Yes/No, defaulting to the cancel answer. */
  private confirm(title: string, message: string, confirmText: string, cancelText: string): Observable<boolean> {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title,
        message,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: confirmText, value: confirmText, buttonType: MessageButtonType.primary, action: MessageAction.save },
          { text: cancelText, value: cancelText, buttonType: MessageButtonType.secondary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );

    const ref = this.modalService.show(MessageComponent, modalOptions);

    return new Observable<boolean>((subscriber) => {
      const sub = ref.onHide.subscribe(() => {
        sub.unsubscribe();
        subscriber.next(ref?.content?.value === confirmText);
        subscriber.complete();
      });
    });
  }

  /** showMessage is the single-button acknowledgement legacy shows with MessageBox.Show(OK). */
  private showMessage(title: string, message: string): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title,
        message,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );

    this.modalService.show(MessageComponent, modalOptions);
  }
}
