import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, inject, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { AbstractControl, FormsModule, ReactiveFormsModule, UntypedFormArray } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TableModule } from 'primeng/table';
import {
  AccessLog,
  AccessLogAction,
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
import { forkJoin, Observable, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, map, switchMap } from 'rxjs/operators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { warningMessages } from 'src/cm-core/classes/constant';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { GetDefaultAccessLog } from 'src/cm-model/accesslog';
import { HelpService } from 'src/cm-help/service/help.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AccessLogRowsService, accessLogPillScope } from 'src/cm-services/core/accesslog-rows.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { StructuredDictResponse } from 'src/cm-services/core/dictionary-structured.model';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { OpenitemsService } from 'src/cm-services/public-api';
import { FormHeaderComponent } from 'src/cm-core/layout/form-header/form-header.component';
import { DictionaryMaintenanceCacheService } from './dictionary-maintenance-cache.service';
import {
  CODE_FIELD_INDEX,
  CODE_MARKER_DICTIONARY,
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
  DictMaintSidebarFields,
  DictMaintSidebarTerm,
  INACTIVE_MARKER,
  PERSISTED_ROW_LIMIT,
  TERM_FETCH_PAGE_SIZE,
  TERM_PAGE_SIZE,
  TermListRow,
  STRUCTURED_DICT_HANDLERS,
  applyPendingMultiRowValues,
  applyTermNameToStructuredPayload,
  applyValueToField,
  attachMissingFieldMetadata,
  buildBlankStructuredResponse,
  buildDynamicFieldsForm,
  buildMissingStructuredFields,
  buildRenderFields,
  buildPayerVersionSavePayload,
  collectStructuredPayload,
  applyLabelOverrides,
  applyVersionsDictionaryName,
  isVersionsEndDateField,
  isVersionsStartDateField,
  versionsEndDateFor,
  descriptionFieldIndexFor,
  descriptionMaxLengthFor,
  finalizeStructuredPayload,
  hideConfiguredFields,
  injectSpecialDictSections,
  injectStructuredChecklists,
  injectStructuredGrids,
  mergePayerVersionRows,
  mergePrivacyProfileTreeRows,
  mergeSpecialtyPrivilegeRows,
  privacyProfileHasSeekerData,
} from './dictionary-maintenance.model';
import { applyDictionaryCascades, resolveSecureComments } from './dictionary-maintenance.rules';
import { DynamicPanelComponent } from './dynamic-panel/dynamic-panel.component';
import { TermEditComponent } from './term-edit/term-edit.component';

/** The function's own name: the picker's title, and the name line both pills enter under. */
const PICKER_TITLE = 'Dictionary Maintenance';

/** The terms pill's description line, beneath the dictionary's name. */
const TERMS_PILL_DESCRIPTION = 'Dictionary Edit';

/**
 * One sortable column of Screen B's grid.
 *
 * `field` is a `TermListRow` property for the fixed columns and `dyn:{header}` for one of the dictionary's
 * own — never a cell index. It doubles as the sort key and as `@for`'s track expression, so it has to be
 * unique: the prefix is what guarantees that against a server column headed "Status".
 */
interface TermGridColumn {
  header: string;
  field: string;
  width: string;
  /** Set only on server columns: the raw ColumnHeaders entry to read out of `TermListRow.dynamic`. */
  dynamicKey?: string;
}

interface TermGrid {
  columns: TermGridColumn[];
  /** The dictionary's extra columns only — what the body template loops to emit their cells. */
  dynamicColumns: TermGridColumn[];
  actionsWidth: string;
}

/** Marks a `TermGridColumn.field` (and so a `sortField`) as a server column rather than a named one. */
const DYNAMIC_COLUMN_PREFIX = 'dyn:';

/**
 * Weights, not percentages: a dictionary can add any number of columns, and fixed percentages would
 * either overflow the row or leave a gap. With no extra columns these total 100.
 */
const TERM_COLUMN_WEIGHT = {
  termCode: 15,
  termName: 35,
  isActive: 15,
  actions: 15,
  dynamic: 15,
};

/**
 * termGridFor folds the dictionary's own columns into the design's fixed ones: the term's identity
 * first, then whatever this dictionary qualifies it with, then the columns that are about the record
 * rather than the term (Last modified, Status) and finally Actions.
 * @param dynamicHeaders the lookup's extra ColumnHeaders, in the order the server sent them
 */
const termGridFor = (dynamicHeaders: string[]): TermGrid => {
  const total =
    TERM_COLUMN_WEIGHT.termCode +
    TERM_COLUMN_WEIGHT.termName +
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
 * `OpenComponent` rather than `ModuleComponent`: the latter is built around a patient/encounter/episode
 * context and a tabbed worksheet, and this form has neither. What is needed — the pill lifecycle,
 * session-storage restore and the lock id — all lives on `OpenComponent`.
 *
 * The record lock is owned here, not by Screen C: it arrives on the `DictMaintGet` payload and has to be
 * released on every path that ends an edit. See `releaseLock` for what is deliberately *not* one.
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
  changeDetection: ChangeDetectionStrategy.Eager,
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

  /** Access logging service for audit trail */
  private readonly accessLogService = inject(AccessLogService);
  /** AB#1778958: the dictionary's / open term's rows, kept open until the term or the screen is left */
  private readonly accessLogRows = inject(AccessLogRowsService);
  private accessLog: AccessLog = GetDefaultAccessLog();

  /**
   * Everything already fetched, plus every open pill's parked drawer. A root singleton rather than fields
   * on this class, because the picker and the terms screen are two different route configs and going
   * between them *destroys this component* — see `DictionaryMaintenanceCacheService`.
   */
  private readonly cache = inject(DictionaryMaintenanceCacheService);

  public screen: DictMaintScreen = 'dictionaries';

  /**
   * The pill Screen B's search box and paginator were built for — the template keys both elements on it, so a
   * switch **re-creates** them instead of re-binding them.
   *
   * Both are Alloy custom elements that hold what they display in internal state and ignore a programmatic
   * write: `sympl-search-box.componentShouldUpdate` returns false when `value` goes from one non-empty string
   * to another, and `sympl-paginator` clamps an incoming `current` against the page count it still holds.
   * Two open dictionaries are two pills on one component instance, so a switch rewrites those props on the
   * *same* elements — which is how one pill showed another's search text and fell back to page 1.
   */
  public pillElementKey: number[] = [0];

  /** Screen A. `dictionaryFilter` is the lookup text; blank or '/' both mean "everything" ('?'). */
  public dictionaryFilter: string = '';
  /**
   * The text the last directory filter ran with. Two keystrokes a debounce apart can land on the same
   * text (type a character, delete it), and the second emit would re-run the whole filter for nothing.
   * `null` until the first load, so that one is never skipped.
   */
  private lastDictionaryQuery: string | null = null;
  public dictionaryRows: DictionaryListRow[] = [];
  public selectedDictionaryOID: number = 0;
  /** p-table's single-selection binding. The OID above is what the rest of the screen reads. */
  public selectedDictionaryRow: DictionaryListRow = null;

  /**
   * Screen A's named columns: the design fixes Code / Dictionary name / Description / Category, and the
   * two the directory lookup cannot supply render a dash rather than being dropped.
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
   * The dictionary this instance is showing right now, straight off the route. Held rather than read from
   * a snapshot because the component is reused across dictionary pills: it is what an in-flight load
   * checks itself against, so a slow response for the pill the user just left cannot land in this one.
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

  /**
   * Screen B's columns: part fixed, part server-driven. Term code / Term name / Last modified / Status are
   * resolved out of the lookup's cells by header, so a dictionary that omits one renders a dash; every
   * *other* header becomes a column of its own after Term name. Rebuilt from `ColumnHeaders` on each load.
   */
  public termGridColumns: TermGridColumn[] = TERM_GRID_DEFAULT.columns;
  /** The extra columns only, so the body template can emit their cells without filtering in a loop. */
  public dynamicTermColumns: TermGridColumn[] = TERM_GRID_DEFAULT.dynamicColumns;
  /** Actions is not a data column, so it is not in `termGridColumns`; its width still has to shrink. */
  public termActionsWidth: string = TERM_GRID_DEFAULT.actionsWidth;

  /** Sort state. Client-side, and over **every** loaded row: `loadTerms` pulls the whole result set. */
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

  /** Flag to track if code duplicate check is in progress for a new term. */
  private codeVerificationPending: boolean = false;

  /** The lock returned by DictMaintGet. Held here because the parent owns every exit path. */
  private lockID: number = 0;

  /**
   * The drawer to re-open once the term list has loaded, read out of session storage — the *refresh*
   * restore path only, since a pill switch restores the live drawer instead (`applyPendingSidebar`).
   * Cleared on every path out of that method and in `resetTermScreen`, so a stale restore cannot fire late.
   */
  private pendingSidebarOid: number = 0;
  private pendingSidebarIsNew: boolean = false;
  private pendingSidebarDescription: string = '';
  private pendingSidebarCode: string = '';
  private pendingSidebarIsActive: boolean = true;
  private pendingSidebarFormValues: Record<string, unknown> | null = null;
  /**
   * Set only at the moment `applyPendingSidebar` is actually consuming a restore for *this* term/mode,
   * and always cleared right after `acceptSidebarPayload` applies (or skips) it. Gating on this instead
   * of `state.payload.OID !== 0` is what lets Add Term (OID always 0) restore too, without reintroducing
   * the bug that check used to prevent: `pendingSidebarFormValues` leaking into a *different*, unrelated
   * term opened afterward, since it otherwise stays set/un-nulled until something finally consumes it.
   */
  private pendingSidebarFormValuesReady = false;

  /**
   * True from the moment this pill starts closing, so `ngOnDestroy` parks nothing on the way out.
   * `cancelForm` releases the lock and then navigates, and that navigation is what destroys this
   * component — so without the flag the destroy would re-park the drawer of a pill that no longer exists
   * and hold its lock for the rest of the session.
   */
  private isPillClosing: boolean = false;

  /** Sidebar state for inline term editing. Parked in the cache service on the way out, not discarded. */
  public showEditSidebar: boolean = false;
  public sidebarTerm: DictMaintSidebarTerm | null = null;
  public sidebarFields: DictMaintSidebarFields | null = null;
  /** The special-maintenance dictionaries' own structured GET response, held for `collectGridPayload` at
   * save time — the grid fields it seeded are already inline in `sidebarFields.renderFields`. */
  private structuredBasePayload: StructuredDictResponse | null = null;

  /** The drawer's field fetch is in flight. The drawer itself is already open by then. */
  public sidebarLoading: boolean = false;

  /**
   * The drawer's own save request is in flight — distinct from `sidebarLoading` (the fetch) and from
   * `isLoading` (the terms grid's own spinner, unrelated to the drawer). Without this, `Save term`
   * stayed enabled for the whole in-flight request (`sidebarSaveDisabled` never referenced it), so a
   * second click before the first save returned created a second term with its own auto-assigned code.
   */
  public sidebarSaving: boolean = false;

  /**
   * Legacy `txtCode.Tag` / `txtDescription.Tag` — the last value the server accepted for each field, and so
   * what the duplicate checks revert to. Reset every time the drawer opens.
   *
   * **Not** a "has this term been edited" flag, even though `isSidebarDirty` used to lean on it that
   * way: `onSidebarDescriptionBlur`/`onSidebarCodeBlur` advance these to the just-typed value the moment
   * a duplicate check passes — nothing to do with whether that value has been *saved*. Advancing them is
   * correct for the duplicate check's own purpose (don't re-ask the server about a value it already
   * cleared), but it quietly made `descriptionChanged`/`codeChanged` go false the instant the field blurs,
   * which is exactly what let a real edit slip past the Cancel confirmation below: blur the field (which
   * happens automatically when the Cancel button receives focus), these two go stale, and the very next
   * click sees "nothing changed". `sidebarHasUnsavedEdits` below is the field that actually answers that
   * question, kept deliberately separate from this pair.
   */
  private lastAcceptedDescription: string = '';
  private lastAcceptedCode: string = '';

  /**
   * Has anything on this drawer actually changed since it was opened (or last saved)? Set `true` the
   * instant the user types or edits anything — never re-derived from a snapshot a duplicate-check blur
   * handler can quietly move out from under it, the way `descriptionChanged`/`codeChanged` above could.
   * Reset to `false` only on a fresh open and on a successful save; restored (not reset) across a
   * same-session pill park/switch (`ParkedSidebar.hasUnsavedEdits`) and seeded `true` when a browser
   * refresh restores a drawer that still has unsent edits (`pendingSidebarFormValuesReady`), so neither
   * path loses a real edit's dirty state.
   */
  private sidebarHasUnsavedEdits: boolean = false;

  /**
   * A code reserved from the server for a term that does not exist yet. Tracked because leaking one burns
   * that code permanently: legacy hands an unused reservation back when a code is typed over it, on a
   * successful save, and on closing the form, and all three are wired here.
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

    // Wired once per instance, on both pill branches (CF-005: wiring it only for a fresh pill leaves a
    // restored pill unable to close itself). `footerItemIndex` is read when the event fires, not now.
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm();
      } else if (event?.id !== undefined) {
        // A *background* tab was closed — the ✕ on a pill the user is not on, which `cancelForm` cannot
        // cover because it navigates. Without this the parked drawer keeps its lock, blocking that term
        // for this user's other sessions (the legacy WinForms client included) for the rest of the session.
        this.cache.dropParkedSidebar(event.id);
      }
    });

    this.watchFavoritesBar();

    /*
     * Everything that belongs to *one* dictionary hangs off paramMap, not off ngOnInit: two open
     * dictionaries are two pills on the **same** route config
     * (`dictionary-maintenance/:FunctionCode/:DictionaryOID`), so Angular
     * keeps this instance alive across a switch between them and `ngOnInit` never runs again. paramMap
     * does emit, and it emits synchronously on subscribe, so the first dictionary is still set up here.
     */
    this.subSink.sink = this.route.paramMap.subscribe((params) => {
      this.enterDictionary(Number(params.get('DictionaryOID') ?? 0) || 0);
    });
  }

  /**
   * enterDictionary is everything that belongs to a single dictionary, re-run on every pill switch.
   *
   * @param routeDictionaryOID present only on the terms route
   * (/system-management/dictionary-maintenance/:FunctionCode/:DictionaryOID), and
   * its presence is what decides which screen this instance shows. The picker and one dictionary's terms
   * are separate pills rather than one instance swapping `screen` in place.
   */
  private enterDictionary(routeDictionaryOID: number): void {
    // The outgoing pill keeps its filter, status option and open drawer. Before the reset below, so it
    // still sees that pill's state; a no-op on the first emission, where `footerItemIndex` is not set yet.
    this.saveDataToSessionStorage();

    // The cache outlives this component, so it also outlives a logout that did not reload the page — and
    // the directory list and the Add permission are both filtered *per user*. Before anything reads them.
    this.cache.syncToCurrentUser();

    this.routeDictionaryOID = routeDictionaryOID;
    this.resetTermScreen();

    // CF-030: a system-level function must drop any patient the previous pill left in the service, or the
    // header keeps showing a banner this form has no context for. Before any load, so no early return skips it.
    this.patientService.clearPatient();

    const moduleFunction = CMFunctionsTree.DictionaryMaintenance;
    const pillKey = moduleFunction.GetPillKey(this.functionCode, 0);

    this.screen = routeDictionaryOID ? 'terms' : 'dictionaries';
    this.title = routeDictionaryOID ? TERMS_PILL_DESCRIPTION : PICKER_TITLE;

    const foundPill = this.getOrInitializePill({
      // Both pills enter under the function's name; the terms pill swaps in the dictionary's own once the
      // definition is read, so the tab reads "{Dictionary} / Dictionary Edit".
      Name: PICKER_TITLE,
      Description: this.title,
      Route: routeDictionaryOID ? `${this.pickerRoute}/${routeDictionaryOID}` : this.pickerRoute,
      // Keying the terms pill by dictionary is what makes a second click on an open dictionary re-select
      // its tab instead of registering a duplicate, and what re-points `footerItemIndex` on a switch —
      // which every stored-state read below depends on.
      componentKey: routeDictionaryOID ? `${pillKey}|${routeDictionaryOID}` : pillKey,
    });

    // The pill has changed, so the two elements that cannot be re-bound have to be re-created.
    this.pillElementKey = [this.footerItemIndex];

    const storedData = foundPill ? this.getStoredData() : null;

    if (routeDictionaryOID) {
      this.loadDictionaryForPill(routeDictionaryOID, storedData);
      return;
    }

    // Restore the full picker state: search text, sort column/direction and which page was visible.
    this.dictionaryFilter = storedData?.DictionaryFilter ?? '';
    this.dictionarySortField = storedData?.DictionarySortField ?? '';
    this.dictionarySortOrder = storedData?.DictionarySortOrder ?? 1;
    this.dictionaryPage = storedData?.DictionaryPage ?? 1;
    // Warm the dictionary-list cache from session storage so loadDictionaries() skips the API.
    if (!this.cache.directoryRows && storedData?.DictionaryRows?.length) {
      this.cache.directoryRows = storedData.DictionaryRows;
    }
    this.loadDictionaries();
  }

  /**
   * resetTermScreen drops everything the previous dictionary left behind, before the next one is read.
   *
   * Needed because the instance is reused: rows, columns, sort, paging and the drawer all belong to *a*
   * dictionary and none are rewritten until the incoming lookups land, so left in place they show the
   * outgoing dictionary's terms under the incoming dictionary's tab for as long as that takes.
   *
   * `termFilter` and `displayOptionIndex` are deliberately not cleared: `loadDictionaryForPill` assigns
   * both from the incoming pill's stored state a moment later.
   */
  private resetTermScreen(): void {
    this.parkOrCloseSidebar();

    this.dictDefn = null;
    this.isVersioned = false;
    this.canAddOrEdit = false;
    this.payload = null;
    this.isNew = false;

    this.termRows = [];
    this.lastTermQuery = null;
    this.clearPendingSidebar();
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
   *
   * Joined on '/', not '': `DefaultRoute` is the named segment `/system-management/dictionary-maintenance`
   * and `GetRouteParams` returns it alongside the function code, so an empty join yields
   * `/system-management/dictionary-maintenanceDE` — a path no route matches, which sent every row click
   * through the module's `**` redirect to /home. Same join `cpms-mapping` uses.
   */
  private get pickerRoute(): string {
    const moduleFunction = CMFunctionsTree.DictionaryMaintenance;
    return moduleFunction.GetRouteParams(moduleFunction.DefaultRoute, this.functionCode, 0).join('/');
  }

  /* ----------------------------------------------------------------------------------------------
   * Screen A — the Dictionary Directory picker.
   * -------------------------------------------------------------------------------------------- */

  /**
   * loadDictionaries runs the Dictionary Directory lookup — **once per session**.
   *
   * `DictMaintCheckDictionary` is legacy's filter, and what keeps the list to the dictionaries this user
   * may maintain. `PageSize` matches `MaxToReturn` so the whole directory arrives at once, which is what
   * makes the paginator's total and the header sort cover every dictionary rather than one page; it
   * replaces the WorkID Previous/Next paging this screen used to do.
   *
   * The unfiltered `?` fetch is cached and every later search filters it client-side. The cache is on the
   * service, not this class, because opening any dictionary destroys this component — a field here made
   * the picker re-fetch the directory on every trip back to it.
   */
  public loadDictionaries(): void {
    this.lastDictionaryQuery = this.dictionaryFilter ?? '';

    // Cache hit: filter locally rather than re-fetching.
    if (this.cache.directoryRows !== null) {
      this.dictionaryRows = this.filterDictionaries(this.cache.directoryRows, this.dictionaryFilter);
      this.selectedDictionaryOID = 0;
      this.selectedDictionaryRow = null;
      this.refreshDictionaryView();
      return;
    }

    // First load — always fetch with `?` so the cache covers every name the user might type later.
    const parameters: DictLookupParameters = {
      DisplayFields: DictDisplayFields.NameCode,
      Filter: DictFilter.DictMaintCheckDictionary,
      Input: '?',
      MaxToReturn: DICTIONARY_FETCH_PAGE_SIZE,
      PageSize: DICTIONARY_FETCH_PAGE_SIZE,
    };

    this.isLoading = true;
    this.subSink.sink = this.dictionaryService.getDictionary(Dictionary.MidsDictDirectory0, parameters).subscribe({
      next: (response: DictLookupResults) => {
        this.isLoading = false;
        this.cache.directoryRows = this.buildDictionaryRows(response);
        this.dictionaryRows = this.filterDictionaries(this.cache.directoryRows, this.dictionaryFilter);
        this.selectedDictionaryOID = 0;
        this.selectedDictionaryRow = null;
        this.refreshDictionaryView();
      },
      error: () => {
        this.isLoading = false;
        this.cache.directoryRows = null;
        this.dictionaryRows = [];
        this.dictionaryPage = 1;
        this.refreshDictionaryView();
        this.toastService.genericToast('Dictionary list unavailable', 'The dictionary list could not be loaded', 'error');
      },
    });
  }

  /**
   * filterDictionaries is the client-side equivalent of the server's name search. Blank or `/` returns
   * everything (the server's `?`); anything else matches name or code case-insensitively with `includes`
   * rather than `startsWith` — the prefix match was an artefact of the lookup API, not the design intent.
   */
  private filterDictionaries(rows: DictionaryListRow[], text: string): DictionaryListRow[] {
    const query = (text ?? '').trim().toLowerCase();
    if (!query || query === '/') {
      return rows;
    }
    return rows.filter(
      (row) => row.dictName?.toLowerCase().includes(query) || row.dictCode?.toLowerCase().includes(query),
    );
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

    this.dictionaryPage = 1;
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
   * refreshDictionaryView re-sorts and re-slices `pagedDictionaryRows` in place — a field the sort/page/load
   * handlers write, deliberately not a getter. `[value]` on p-table is read on every change-detection pass,
   * and a getter returning `slice(...)` would hand PrimeNG a new array reference every pass.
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
   * compareDictionaryRows orders two rows by the active sort column, numerically when both values are
   * numeric: the directory's codes are numbers held as strings, and a string compare puts 109 before 76.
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
   * The order mirrors legacy: resolve the definition, warn about an interface dictionary (default No,
   * which leaves the user on the list), then confirm the dictionary is generically editable.
   *
   * Both gates stay **here**, on the list, rather than in the new pill: this is the only place a refusal
   * has somewhere to go. After the navigation it would open a tab that announced a failure and closed itself.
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
   * Legacy's own copy is **dead code** (`ShowResults` sets `mbSkipGenericEditingCheck = True` on the line
   * before it tests the flag for `False`) but it is run here on purpose: a dictionary with no generic field
   * definition would otherwise open a tab and render an empty form.
   *
   * The new pill reads the same definition again, because a pill has to be able to rebuild itself from its
   * route alone. That duplicate buys the refusal above a place to happen, and OID 0 takes no lock.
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

          this.logDictionaryAccess(definition, AccessLogAction.Access);
          this.openDictionaryPill(oid);
        },
        error: () => {
          this.isLoading = false;
          this.toastService.genericToast(PICKER_TITLE, 'The dictionary definition could not be read', 'error');
        },
      });
  }

  /**
   * openDictionaryPill navigates to the dictionary's own terms route, which opens it as a new pill: the
   * route carries the OID and `getOrInitializePill` keys the pill off it, so the picker's tab stays open.
   */
  private openDictionaryPill(oid: number): void {
    // The picker's own state goes first, so the tab left behind restores to the page and lookup text the
    // user actually left it on.
    this.saveDataToSessionStorage();
    this.router.navigate([`${this.pickerRoute}/${oid}`]);
  }

  /* ----------------------------------------------------------------------------------------------
   * The terms pill — one dictionary, on its own route and its own tab.
   * -------------------------------------------------------------------------------------------- */

  /**
   * loadDictionaryForPill resolves the OID this pill was opened for into a working terms screen.
   *
   * The definition comes from the route rather than from the picker on purpose: this is also the path a
   * pill takes when the user switches back to it or reloads the page, and neither replays what the picker
   * knew. Storage only contributes the filter, the status option and the drawer that was open.
   */
  private loadDictionaryForPill(oid: number, storedData: DictionaryMaintenanceStorageEntity | null): void {
    this.termFilter = storedData?.TermFilter ?? '';
    this.displayOptionIndex = storedData?.DisplayOptionIndex ?? DISPLAY_OPTION_ALL;

    // Cache hit: skip the network round-trip and go straight to accepting.
    const cachedDefn = this.cache.definitionByOid.get(oid);
    if (cachedDefn) {
      this.acceptDictionary(oid, cachedDefn, storedData);
      return;
    }

    this.isLoading = true;
    this.subSink.sink = this.dictionaryService.getDictionaryDefinitionByOID(oid).subscribe({
      next: (definition: DictDefn) => {
        // Cached even if the user has switched away: storing has no effect on the view, only accepting does.
        if (definition) {
          this.cache.definitionByOid.set(oid, definition);
        }

        // Switched pills while this was in flight: don't apply to a different dictionary's view.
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
   * The `Fields.length < 2` test repeats the picker's gate because this is also reached on a pill restore,
   * which never passes through the picker. Failing it closes the tab: there is no list underneath to stay on.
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

    // Cache hit: skip the field-definition round-trip too.
    const cachedPayload = this.cache.fieldsByDictNum.get(dictionary);
    if (cachedPayload) {
      this.applyDictionaryPayload(oid, definition, cachedPayload, storedData);
      return;
    }

    this.isLoading = true;
    this.subSink.sink = this.dictionaryService.dictMaintGet(dictionary, 0, fileManNo).subscribe({
      next: (definitionPayload: DictMaint) => {
        // Cache before the guard: even if we switched away, the payload is valid for future visits.
        if (definitionPayload?.Fields && definitionPayload.Fields.length >= DYNAMIC_FIELD_START_INDEX) {
          this.cache.fieldsByDictNum.set(dictionary, definitionPayload);
        }

        if (this.routeDictionaryOID !== oid) {
          return;
        }

        this.isLoading = false;

        if (!definitionPayload?.Fields || definitionPayload.Fields.length < DYNAMIC_FIELD_START_INDEX) {
          this.abandonPill(`${definition.Name} is not defined for generic editing.`);
          return;
        }

        this.applyDictionaryPayload(oid, definition, definitionPayload, storedData);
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
   * applyDictionaryPayload wires up the screen from a resolved definition + field-definition pair, shared
   * by both of `acceptDictionary`'s paths. `oid` is still needed to guard against an in-flight switch.
   */
  private applyDictionaryPayload(
    oid: number,
    definition: DictDefn,
    definitionPayload: DictMaint,
    storedData: DictionaryMaintenanceStorageEntity | null
  ): void {
    if (this.routeDictionaryOID !== oid) {
      return;
    }

    const dictionary = definition.DictNum;

    if (!definitionPayload?.Fields || definitionPayload.Fields.length < DYNAMIC_FIELD_START_INDEX) {
      this.abandonPill(`${definition.Name} is not defined for generic editing.`);
      return;
    }

    this.dictDefn = definition;
    this.title = `${definition.Name} - ${TERMS_PILL_DESCRIPTION}`;
    this.updateMyFooter({ name: definition.Name, description: TERMS_PILL_DESCRIPTION });
    this.checkVersioned(definition);
    this.checkAddPermission(dictionary);
    this.screen = 'terms';

    // Warm the term cache from session storage before loadTerms() runs — the *page refresh* path, where
    // the service was rebuilt empty. A live entry always wins: it is at least as fresh as the stored copy.
    if (!this.cache.termsByDictNum.has(dictionary) && storedData?.TermRows?.length) {
      this.cache.termsByDictNum.set(dictionary, {
        rows: storedData.TermRows,
        headers: storedData.TermColumnHeaders ?? [],
      });
    }

    // Restore sort, page and drawer before loadTerms so the first view matches what the user left. The
    // pending fields are consumed by applyPendingSidebar once loadTerms has populated termRows.
    this.sortField = storedData?.SortField ?? '';
    this.sortOrder = storedData?.SortOrder ?? 1;
    this.termPage = storedData?.PageNumber ?? 1;

    this.pendingSidebarDescription = storedData?.SidebarDescription ?? '';
    this.pendingSidebarCode = storedData?.SidebarCode ?? '';
    this.pendingSidebarIsActive = storedData?.SidebarIsActive ?? true;
    this.pendingSidebarFormValues = storedData?.SidebarFormValues ?? null;
    if (storedData?.SidebarIsNew) {
      this.pendingSidebarIsNew = true;
    } else if (storedData?.SidebarTermOid) {
      this.pendingSidebarOid = storedData.SidebarTermOid;
    }

    this.loadTerms();

    // Screen C: re-opens the full-page term form (re-takes the lock; the stored lock id is gone).
    if (storedData?.Screen === 'term' && storedData.TermOID) {
      this.openTerm(storedData.TermOID, false);
    }
  }

  /**
   * abandonPill reports why this dictionary cannot be shown and closes its tab. Only reachable when the
   * route names a dictionary that cannot be opened — a stale restored pill, or a hand-typed URL.
   */
  private abandonPill(message: string): void {
    this.toastService.genericToast(PICKER_TITLE, message, 'error');
    this.cancelForm();
  }

  /**
   * checkVersioned records the versioned flag so Screen C can refuse the save loudly.
   *
   * Cached per FileMan number. Neither this answer nor `checkAddPermission`'s can change while the user
   * sits on the screen — one is a property of the dictionary, the other of their role — and both were
   * re-requested on *every* pill switch, so a return to a fully cached dictionary still cost two round trips.
   */
  private checkVersioned(definition: DictDefn): void {
    this.isVersioned = false;
    const fileManNum = definition?.FilemanNum;
    if (!fileManNum) {
      return;
    }

    const cached = this.cache.isVersionedByFileManNum.get(fileManNum);
    if (cached !== undefined) {
      this.isVersioned = cached;
      return;
    }

    this.subSink.sink = this.dictionaryService.isDictionaryVersioned(fileManNum).subscribe({
      next: (versioned) => {
        this.cache.isVersionedByFileManNum.set(fileManNum, !!versioned);
        this.isVersioned = !!versioned;
      },
      // Fail **closed**: an unanswered version check must not let an unsupported save through. Not
      // cached, so a transient failure does not lock the dictionary out for the rest of the session.
      error: () => (this.isVersioned = true),
    });
  }

  /** checkAddPermission gates Add Term only; editing an existing term is gated by the payload. */
  private checkAddPermission(dictionary: Dictionary): void {
    this.canAddOrEdit = false;

    const cached = this.cache.canAddOrEditByDictNum.get(dictionary);
    if (cached !== undefined) {
      this.canAddOrEdit = cached;
      return;
    }

    this.subSink.sink = this.dictionaryService.hasAddOrEditPermission(dictionary).subscribe({
      next: (allowed) => {
        this.cache.canAddOrEditByDictNum.set(dictionary, !!allowed);
        this.canAddOrEdit = !!allowed;
      },
      // Denied on error and not cached, for the same reason as the versioned check above.
      error: () => (this.canAddOrEdit = false),
    });
  }

  /* ----------------------------------------------------------------------------------------------
   * Screen B — the term list.
   * -------------------------------------------------------------------------------------------- */

  /**
   * loadTerms runs the term lookup for the chosen dictionary — **once per dictionary per session**.
   *
   * `PageSize` matches `MaxToReturn` so the whole result set arrives at once: the paginator has to show a
   * real total and the header sort has to cover every row, and neither is possible against the streaming
   * WorkID contract, which reports no total.
   *
   * The first call fetches *all* terms (`ShowDeactivatedTerms: true`, `Input: '?'`) and caches them, so
   * every later call — typing, a status-tab change, a pill switch, reopening the tab — filters that list
   * client-side. Only a *change* re-fetches: `invalidateTerms` drops the entry after a save or a toggle.
   */
  public loadTerms(): void {
    if (!this.dictDefn) {
      return;
    }

    this.lastTermQuery = this.termFilter ?? '';

    // Captured before the async branch: the component is reused across dictionary pills, so by the time
    // the response lands `this.dictDefn` may be a different dictionary and these rows would go to its grid.
    const dictionary = this.dictDefn.DictNum;

    // Cache hit: apply text + status filters client-side — no API call.
    const cached = this.cache.termsByDictNum.get(dictionary);
    if (cached) {
      this.applyTermColumns(cached.headers);
      this.termRows = this.filterTerms(cached.rows, this.termFilter, this.displayOptionIndex);
      this.selectedTermOID = 0;
      this.refreshTermView();
      this.applyPendingSidebar();
      return;
    }

    // First load for this dictionary (or after a mutation that deleted the cache entry). Always fetch
    // all terms so the cache covers every text + status combination without further requests.
    // FunctionCode and UserOID are legacy ShowResults' `objDLU.FunctionCode`/`objDLU.UserOID`
    // (DictMaintenance.vb), sent so the server lays out synonym rows as it does for legacy:
    // Description = `SYNONYM {Description}`, Code = the term's own code.
    const parameters: DictLookupParameters = {
      DisplayFields: DictDisplayFields.NameCode,
      Filter: DictFilter.DefaultValue,
      FunctionCode: this.functionCode,
      Input: '?',
      LookupID: this.lookupID(),
      MaxToReturn: TERM_FETCH_PAGE_SIZE,
      PageSize: TERM_FETCH_PAGE_SIZE,
      ShowDeactivatedTerms: true,
      UserOID: this.authenticationService.getUser()?.OID,
    };

    this.isLoading = true;
    this.subSink.sink = this.dictionaryService.getDictionary(dictionary, parameters).subscribe({
      next: (response: DictLookupResults) => {
        const headers = response?.ColumnHeaders ?? [];
        const rows = this.buildRows(response);
        // Cache before the guard so a response that arrives while the user has switched to a
        // different pill still populates the cache — the next revisit benefits without re-fetching.
        this.cache.termsByDictNum.set(dictionary, { rows, headers });

        if (this.dictDefn?.DictNum !== dictionary) {
          return;
        }

        this.isLoading = false;
        // Columns before rows: the two come out of the same response and must never disagree, and a
        // sort left over from a previous load can be pointing at a column this dictionary lacks.
        this.applyTermColumns(headers);
        this.termRows = this.filterTerms(rows, this.termFilter, this.displayOptionIndex);
        this.selectedTermOID = 0;
        this.refreshTermView();
        this.applyPendingSidebar();
      },
      error: () => {
        if (this.dictDefn?.DictNum !== dictionary) {
          return;
        }

        this.isLoading = false;
        this.cache.termsByDictNum.delete(dictionary);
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
   * filterTerms is the client-side equivalent of passing Filter + Input to the server.
   *
   * Text matching is `includes` rather than the server's prefix search, which was an API artefact.
   * Blank or `/` returns the full status-filtered list, matching the server's `?` seed.
   */
  private filterTerms(rows: TermListRow[], text: string, displayOption: number): TermListRow[] {
    let result = rows;

    if (displayOption === DISPLAY_OPTION_ACTIVE) {
      result = result.filter((row) => row.isActive);
    } else if (displayOption === DISPLAY_OPTION_DEACTIVATED) {
      result = result.filter((row) => !row.isActive);
    }

    const query = (text ?? '').trim().toLowerCase();
    if (query && query !== '/') {
      result = result.filter(
        (row) => row.termName?.toLowerCase().includes(query) || row.termCode?.toLowerCase().includes(query),
      );
    }

    return result;
  }

  /**
   * applyPendingSidebar re-opens the Edit drawer the pill was left with. Two restore paths:
   *
   *  1. **The parked drawer** — any pill switch inside one session. Both the live form object and the lock
   *     come back from the cache service, so there is no request and no new lock, and because it is the
   *     *same form instance* a half-filled repeating field survives (see `parkOrCloseSidebar`).
   *  2. **Session storage** — a page refresh, the one event the cache cannot outlive. Add Term rebuilds
   *     from cached fields; Edit Term needs one `dictMaintGet`, because the refresh dropped the lock.
   *
   * Every exit must clear the pending fields, including the paths that return early: a stale
   * `pendingSidebarFormValues` is applied by `acceptSidebarPayload` on the *next* drawer opened.
   */
  private applyPendingSidebar(): void {
    // 1. Same-session pill switch: restore the live form and lock directly.
    const saved = this.cache.takeParkedSidebar(this.footerItemIndex);
    if (saved) {
      this.clearPendingSidebar();

      this.setLock(saved.lockID);
      this.isNew = saved.isNew;
      this.sidebarTerm = { ...saved.term };
      this.sidebarFields = saved.fields;
      this.structuredBasePayload = saved.structuredBasePayload ?? null;
      this.lastAcceptedDescription = saved.lastAcceptedDescription;
      this.lastAcceptedCode = saved.lastAcceptedCode;
      this.sidebarHasUnsavedEdits = saved.hasUnsavedEdits;
      this.showEditSidebar = true;
      this.hideFavoritesBar();
      return;
    }

    // 2a. Refresh restore, Add Term: the blank field set is cached, so this costs nothing.
    if (this.pendingSidebarIsNew) {
      const term = {
        oid: 0,
        description: this.pendingSidebarDescription,
        code: this.pendingSidebarCode,
        isActive: this.pendingSidebarIsActive,
      };
      this.pendingSidebarIsNew = false;
      this.pendingSidebarOid = 0;
      this.pendingSidebarFormValuesReady = true;

      this.isNew = true;
      this.sidebarTerm = term;
      this.lastAcceptedDescription = term.description;
      this.lastAcceptedCode = term.code;
      this.showEditSidebar = true;
      this.hideFavoritesBar();
      // Consumes pendingSidebarFormValues in acceptSidebarPayload once the panel is built.
      this.loadSidebarFields(0);
      return;
    }

    // 2b. Refresh restore, Edit Term. The row can be gone (term deleted, or hidden by the restored
    // filter): the drawer then stays closed, and the pending values must not survive that.
    const oid = this.pendingSidebarOid;
    const row = oid ? this.termRows.find((termRow) => termRow.OID === oid) : null;
    if (!row) {
      this.clearPendingSidebar();
      return;
    }

    const { description, code, isActive } = {
      description: this.pendingSidebarDescription,
      code: this.pendingSidebarCode,
      isActive: this.pendingSidebarIsActive,
    };
    this.pendingSidebarOid = 0;
    this.pendingSidebarFormValuesReady = true;

    // openEditSidebar seeds the drawer from the row, then the unsaved edits are laid over the top.
    this.openEditSidebar(row);
    if (this.sidebarTerm) {
      this.sidebarTerm = {
        ...this.sidebarTerm,
        description: description || this.sidebarTerm.description,
        code: code || this.sidebarTerm.code,
        isActive,
      };
      this.lastAcceptedDescription = this.sidebarTerm.description;
      this.lastAcceptedCode = this.sidebarTerm.code;
    }
  }

  /** clearPendingSidebar disarms the restore fields — see the note on `applyPendingSidebar`. */
  private clearPendingSidebar(): void {
    this.pendingSidebarOid = 0;
    this.pendingSidebarIsNew = false;
    this.pendingSidebarDescription = '';
    this.pendingSidebarCode = '';
    this.pendingSidebarIsActive = true;
    this.pendingSidebarFormValues = null;
    this.pendingSidebarFormValuesReady = false;
  }

  /** The argument is the legacy `cboDisplayOptions` index carried on the button, not its position. */
  public onDisplayOptionChange(index: number): void {
    if (this.displayOptionIndex === index) {
      return;
    }
    this.displayOptionIndex = index;
    this.termPage = 1;
    this.loadTerms();
  }

  /**
   * `symplvalue` emits the raw string as `detail` (`symplvalue.emit(this.value)` in sympl-search-box) —
   * **not** a `{ value }` object, so reading `detail.value` leaves `termFilter` empty whatever is typed.
   */
  public onTermSearchChange(event: CustomEvent<string>): void {
    this.termFilter = event?.detail ?? '';
  }

  /**
   * onTermFilter re-runs the lookup as the user types — the search box is a filter, not a submit.
   *
   * `searchMethod` is sympl-search-box's own debounced event and already covers every way the text can
   * change (keystroke, backspace-to-empty, clear X), so binding `search`/`clear`/`keyup.enter` as well
   * would run each lookup twice. The text is read off the event rather than from `termFilter` so the
   * request does not depend on the order `symplvalue` and `searchMethod` are emitted in.
   */
  public onTermFilter(event: CustomEvent<{ key?: string }>): void {
    const text = event?.detail?.key ?? '';
    this.termFilter = text;

    if (text === this.lastTermQuery) {
      return;
    }

    this.termPage = 1;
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
   * Deliberately a field the handlers write, not a getter: p-table reads `[value]` on every
   * change-detection pass, so a getter returning `slice(...)` would hand it a new array reference each
   * pass and re-run its internal value processing forever for a list that had not changed.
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
   * A server column lives in the `dynamic` map under its raw header, not as a property, so the prefix has
   * to be unwrapped: indexing `TermListRow` with `dyn:Facility` sorts every row by `undefined` silently.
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
   * Code, description and status are already on the grid row, so the drawer paints immediately; the
   * dictionary's own fields exist only on the `DictMaintGet` payload and arrive a moment later rather
   * than blocking the open.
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
   * parkOrCloseSidebar is the "leaving this pill" half of the drawer's lifecycle, and the reason a pill
   * switch costs no requests.
   *
   * An open drawer is **parked**, not closed: the form object and the lock id go into the cache service
   * under the outgoing pill's `footerItemIndex` and `applyPendingSidebar` hands both back. Keeping the
   * *same* form instance is what preserves what `patchValue` cannot — a `cm-multitext` /
   * `cm-dictionarymultr` FormArray only grows when its own control rebuilds it, so a half-filled
   * repeating field would come back short.
   *
   * Called from `resetTermScreen` (terms → terms, handled by this instance) **and** `ngOnDestroy` (terms →
   * picker → terms, where the route config changes and the instance is destroyed). The second path is easy
   * to miss and releasing the lock there is what used to cost a `dictMaintGet` on the way back.
   *
   * `lockID` is zeroed directly rather than through `setLock`: the parked entry owns that lock now, so the
   * next `releaseLock` must not hand it back — but the copy on the pill must stay, since that is what
   * `OpenitemsService.closePill` releases when no instance is alive to hear the event. The code reservation
   * does *not* travel; it belongs to the outgoing dictionary's number series.
   */
  private parkOrCloseSidebar(): void {
    if (!this.showEditSidebar || !this.sidebarTerm || !(this.footerItemIndex >= 0)) {
      // Nothing open, or no pill to key it by: the ordinary close releases everything.
      this.closeEditSidebar();
      return;
    }

    this.releaseReservedCode();
    this.cache.parkSidebar(this.footerItemIndex, {
      lockID: this.lockID,
      isNew: this.isNew,
      term: { ...this.sidebarTerm },
      fields: this.sidebarFields,
      structuredBasePayload: this.structuredBasePayload,
      lastAcceptedDescription: this.lastAcceptedDescription,
      lastAcceptedCode: this.lastAcceptedCode,
      hasUnsavedEdits: this.sidebarHasUnsavedEdits,
    });

    this.lockID = 0;
    this.showEditSidebar = false;
    this.sidebarTerm = null;
    this.sidebarFields = null;
    this.structuredBasePayload = null;
    this.sidebarLoading = false;
    this.sidebarHasUnsavedEdits = false;
    this.lastAcceptedDescription = '';
    this.lastAcceptedCode = '';
  }

  /**
   * closeEditSidebar ends the edit: the lock goes back unconditionally, since a lock left behind sits on a
   * shared globref and blocks the term for this user's other sessions and for the desktop client. A
   * reserved code goes back for a harsher reason — the lock expires, a leaked reservation never does.
   */
  public closeEditSidebar(): void {
    // Closing *is* the end of the edit, so any parked copy for this pill goes too — it would otherwise
    // hold a second lock on a term the user has finished with.
    this.cache.dropParkedSidebar(this.footerItemIndex);
    this.releaseLock();
    this.releaseReservedCode();
    // A field read may still be in flight; its response must not patch restored values onto a closed
    // drawer, nor onto the next row opened.
    this.clearPendingSidebar();
    this.showEditSidebar = false;
    this.sidebarTerm = null;
    this.sidebarFields = null;
    this.structuredBasePayload = null;
    this.sidebarLoading = false;
    this.sidebarHasUnsavedEdits = false;
    this.lastAcceptedDescription = '';
    this.lastAcceptedCode = '';
  }

  /**
   * loadSidebarFields reads the term and builds the drawer's dynamic panel from `Fields[2..]` — the
   * dictionary's own field set, which differs per dictionary and comes entirely from the server.
   *
   * The lock arrives with the payload, so opening the drawer takes one where only Save used to.
   * @param oid the term to read; **0 is valid** and is how Add Term gets the blank field set — the same
   * `Fields` array with no `Values` and, since nothing exists yet, no lock
   */
  private loadSidebarFields(oid: number): void {
    this.sidebarFields = null;
    this.structuredBasePayload = null;

    if (!this.dictDefn) {
      return;
    }

    // A lock from a previous edit goes before this fetch takes another, or the first one leaks.
    this.releaseLock();

    const dictNum = this.dictDefn.DictNum;
    const handler = STRUCTURED_DICT_HANDLERS[dictNum];

    // Add Term (oid=0), generic dictionaries only: the blank field definitions are already cached from
    // acceptDictionary(), and there is no structured source to merge grid/missing-field data in from
    // anyway. A special-maintenance dictionary (`handler` set) falls through to the normal fetch below
    // instead — every field this session added (Address tabs, checklists, Excluded Organizations...) is
    // synthesized from the structured GET, and skipping that call for oid=0 meant Add Term never showed
    // any of them. `dictMaintGet`/`handler.get` both already tolerate oid=0 (the documented "blank field
    // set" case), so this is the same fetch Edit Term uses, just for a record that doesn't exist yet.
    if (oid === 0 && !handler) {
      const cached = this.cache.fieldsByDictNum.get(dictNum);
      if (cached) {
        this.acceptSidebarPayload(cached);
        return;
      }
    }

    this.sidebarLoading = true;

    if (!handler) {
      this.subSink.sink = this.dictionaryService.dictMaintGet(dictNum, oid, this.fileManNoFor(this.dictDefn))
        .subscribe({
          next: (response: DictMaint) => {
            this.sidebarLoading = false;

            if (!response?.Fields?.length) {
              this.reportSidebarFieldsUnreadable();
              return;
            }

            // The drawer may have been closed, or another row opened, while this was in flight. This
            // response's lock still goes back — directly, since `lockID` may belong to the newer request.
            if (!this.showEditSidebar || this.sidebarTerm?.oid !== oid) {
              if (response.LockID) {
                this.lockingService.removeLock(response.LockID);
              }
              return;
            }

            this.setLock(response.LockID ?? 0);
            this.acceptSidebarPayload(response);
          },
          error: () => {
            this.sidebarLoading = false;
            this.reportSidebarFieldsUnreadable();
          },
        });
      return;
    }

    // Special-maintenance dictionary: fetch dictMaintGet and the dictionary's own structured GET in
    // parallel — the generic BaseField list is still the primary source (see `injectStructuredGrids`),
    // the structured GET only fills in the `Grid`-type fields it cannot render on its own. dictMaintGet
    // takes a backend lock on the same record the structured GET needs to lock, so it is released before
    // the structured GET fires.
    const expectedOid = oid;
    this.subSink.sink = this.dictionaryService.dictMaintGet(dictNum, oid, this.fileManNoFor(this.dictDefn))
      .pipe(
        catchError(() => of(null)),
        switchMap((maint) => {
          if (maint?.LockID) {
            this.lockingService.removeLock(maint.LockID);
          }
          return forkJoin({
            maint: of(maint),
            structured: handler.get(this.dictionaryService, oid, false).pipe(catchError(() => of(null))),
            // Payer's "Dictionary Versions" tab is a second, independent structured source
            // (`PayerVersionsGet`, no paired save call) — fetched only for Payer so every other special
            // dictionary skips the extra request entirely.
            versions:
              dictNum === 'Payer_31'
                ? this.dictionaryService.getPayerVersions(oid).pipe(catchError(() => of(null)))
                : of(null),
            // PrivacyProfile's "Block the following:" tree is a third, independent structured source
            // (`PrivacyProfTreeDefsGet`, keyed by `DictOID` — the term's own OID) — cross-referenced
            // against `structured`'s own `SystemSecurity` (see `mergePrivacyProfileTreeRows`).
            treeDefs:
              dictNum === 'PrivacyProfile_558'
                ? this.dictionaryService.getPrivacyProfTreeDefs(oid).pipe(catchError(() => of(null)))
                : of(null),
          });
        }),
      )
      .subscribe({
        next: ({ maint, structured, versions, treeDefs }) => {
          this.sidebarLoading = false;

          if (!this.showEditSidebar || this.sidebarTerm?.oid !== expectedOid) {
            if (structured?.LockID) {
              this.lockingService.removeLock(structured.LockID);
            }
            return;
          }

          if (!maint?.Fields?.length) {
            this.reportSidebarFieldsUnreadable();
            return;
          }

          const mergedStructured = mergeSpecialtyPrivilegeRows(
            dictNum,
            mergePrivacyProfileTreeRows(mergePayerVersionRows(structured, versions), treeDefs)
          );
          // Add Term (oid=0): none of the three structured sources above have confirmed support for a
          // blank/nonexistent record, so a blank template — every field this session added, empty —
          // fills in whatever they didn't return, rather than leaving those fields missing entirely.
          // Real data always wins where it did come back.
          const finalStructured =
            expectedOid === 0 ? { ...buildBlankStructuredResponse(dictNum), ...(mergedStructured ?? {}) } : mergedStructured;
          this.structuredBasePayload = finalStructured;
          if (structured) {
            this.setLock(structured.LockID ?? 0);
          }
          this.acceptSidebarPayload(maint, finalStructured);
        },
        error: () => {
          this.sidebarLoading = false;
        },
      });
  }

  /**
   * The drawer stays open on a failed field read, with its three fixed fields still editable: with no
   * payload the Save falls through to `persistTerm`, which round-trips the other fields untouched.
   */
  private reportSidebarFieldsUnreadable(): void {
    // The panel is never built, so `acceptSidebarPayload` never runs to consume a restored value set.
    this.clearPendingSidebar();
    this.toastService.genericToast(
      'Dictionary Maintenance',
      'The other fields for this dictionary could not be read. Code, Description and Status can still be saved.',
      'error'
    );
  }

  /**
   * seedSidebarTermFromRecord replaces the row-seeded Description/Code with the record's own, as legacy
   * `grdItems_DoubleClick` does (it fills Name/Code from `DictMaintGet`, never from the grid). A synonym
   * row shares its term's OID but shows `SYNONYM {Description}` as its text, so seeding from that row
   * would put the synonym text in the drawer and Save would write it over the term's real name.
   *
   * Skipped for Add Term, for a refresh restore (its unsaved edits were laid over the row on purpose), and
   * once the user has typed in either field while the read was in flight.
   */
  private seedSidebarTermFromRecord(response: DictMaint, descIndex: number): void {
    const term = this.sidebarTerm;
    if (!term || this.isNew || !term.oid || this.pendingSidebarFormValuesReady) {
      return;
    }
    if (term.description !== this.lastAcceptedDescription || term.code !== this.lastAcceptedCode) {
      return;
    }

    const description = String(response.Fields?.[descIndex]?.Values?.[0]?.Name ?? '').trim();
    const code = String(response.Fields?.[CODE_FIELD_INDEX]?.Values?.[0]?.Name ?? '');
    // A blank record value is an unreadable field, not a blank term — keep the row's value.
    if (!description) {
      return;
    }

    this.sidebarTerm = { ...term, description, code: code || term.code };
    this.lastAcceptedDescription = this.sidebarTerm.description;
    this.lastAcceptedCode = this.sidebarTerm.code;
  }

  /**
   * acceptSidebarPayload turns the response into the drawer's panel, form and read-only state.
   * @param structuredResponse the dictionary's own structured GET response, for special-maintenance
   * dictionaries only. Two things pull from it, both keyed by this dictionary's own config: a `Grid`-type
   * `'unsupported'` field (`dictMaintGet` alone cannot describe its columns) gets its real row data
   * spliced in in place (`injectStructuredGrids`), and a property with *no* `BaseField` counterpart at
   * all gets synthesized as a plain field first (`buildMissingStructuredFields`) so it classifies into
   * the right section the same way every other field does. `null`/omitted for every other dictionary,
   * and a no-op wherever this dictionary has no configured mapping of either kind.
   */
  private acceptSidebarPayload(response: DictMaint, structuredResponse: StructuredDictResponse | null = null): void {
    const dictNum = this.dictDefn.DictNum;
    // Not a contiguous slice: on Agency, `Fields[1]` is a real field ("External Code"), not the fixed
    // Description slot — see `descriptionFieldIndexFor`. The fixed pair is picked out by index rather
    // than a boundary — everything else, in the server's own order, is the dynamic slice.
    const descIndex = descriptionFieldIndexFor(response.Fields);
    this.seedSidebarTermFromRecord(response, descIndex);
    const fixedFields = [response.Fields?.[CODE_FIELD_INDEX], response.Fields?.[descIndex]].filter(
      (f): f is BaseField => !!f
    );
    const dynamicFields = (response.Fields ?? []).filter((_, index) => index !== CODE_FIELD_INDEX && index !== descIndex);
    const missingFields = buildMissingStructuredFields(dictNum, structuredResponse, dynamicFields);
    const filteredDynamicFields =
      dictNum === 'PrivacyProfile_558' && !privacyProfileHasSeekerData(structuredResponse)
        ? [...dynamicFields, ...missingFields].filter(
            (field) => !/(provider\s*staff\s*type|primary\s*svc|specialties|seeker\s*block\s*list)/i.test(field.Label ?? '')
          )
        : [...dynamicFields, ...missingFields];
    const sectionedFields = injectSpecialDictSections(dictNum, filteredDynamicFields);
    let renderFields = buildRenderFields([...fixedFields, ...sectionedFields]);
    renderFields = injectStructuredGrids(dictNum, renderFields, structuredResponse);
    renderFields = injectStructuredChecklists(dictNum, renderFields, structuredResponse);
    renderFields = attachMissingFieldMetadata(dictNum, renderFields, structuredResponse);
    renderFields = hideConfiguredFields(dictNum, renderFields);
    renderFields = applyLabelOverrides(dictNum, renderFields);
    renderFields = applyVersionsDictionaryName(dictNum, renderFields);
    const lockMessage = response.LockMessage ?? '';

    // The cascades mutate Mandatory/ReadOnly/Values/options, so they run *before* the form is built —
    // a validator added after the control exists is not in the control's initial validity state.
    this.subSink.sink = applyDictionaryCascades(this.dictDefn.DictNum, renderFields, this.coreService).subscribe(() => {
      // Repeating fields (lookupmulti/textmulti/grid) build their FormArray from this source data, not
      // from a value `patchValue` could apply afterwards — so a restore has to land here, before the
      // form exists. Checklist doesn't need this: its FormArray is already the right length at build
      // time, patched further down. A no-op whenever this isn't a legitimate restore.
      applyPendingMultiRowValues(renderFields, this.pendingSidebarFormValuesReady ? this.pendingSidebarFormValues : null);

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
      // Reset the save-in-flight flag when opening a new term — a previous save's flag shouldn't block
      // this new term's own save button.
      this.sidebarSaving = false;
      // A fresh open starts clean; a browser-refresh restore (`applyPendingSidebar`'s own 2a/2b) starts
      // dirty, since there is a genuine unsent edit waiting to be patched in below — checked here, before
      // `pendingSidebarFormValuesReady` is cleared further down, and not reset again after that patch, so
      // restoring that edit does not itself clear the flag it is seeding.
      this.sidebarHasUnsavedEdits = this.pendingSidebarFormValuesReady;
      // Reset code verification flag for new term
      this.codeVerificationPending = false;
      // Reset isDirty flag for the new term so Save icon doesn't appear until user makes changes
      this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
      // Mark form as pristine so form.dirty is false initially
      state.form.markAsPristine({ onlySelf: false });
      // Show lock warning modal if the record is locked
      if (state.inquiry && lockMessage) {
        this.showRecordLockedModal(lockMessage);
      }
      this.watchNpiDuplicate(state);
      this.watchVersionsEndDate(state);
      // Watch sidebar form changes to update the pill's isDirty flag for Save icon display
      this.watchSidebarFormChanges(state);

      // Log term edit or add action
      const termCode = state.payload?.Fields?.[CODE_FIELD_INDEX]?.Values?.[0]?.Name || 'N/A';
      const termOID = state.payload?.OID ?? 0;
      const isNewTerm = termOID === 0;
      this.logTermAction(termCode, termOID, isNewTerm ? AccessLogAction.Create : AccessLogAction.Access);

      // Restore unsaved dynamic field values from a previous pill session — gated on
      // `pendingSidebarFormValuesReady`, not on OID, so this now covers Add Term too (OID is always 0
      // there). That flag is only ever true for the one drawer `applyPendingSidebar` opened *because* of
      // this exact restore, so a plain manual "Add Term"/"Edit" click never sees it. Cleared
      // unconditionally right after, so nothing here can carry forward onto whatever term opens next.
      if (this.pendingSidebarFormValuesReady && this.pendingSidebarFormValues) {
        state.form.patchValue(this.pendingSidebarFormValues, { emitEvent: false });
      }
      this.pendingSidebarFormValues = null;
      this.pendingSidebarFormValuesReady = false;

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
   * The right-hand edge is one slot, not two: the shell's Favorites bar is a flex column
   * (layout.component.html) and this panel is `position: fixed` over the same edge, so showing both
   * measures `.with-sidebar`'s margin from an already-narrowed column and leaves the drawer under the
   * Favorites column. They take turns instead, as crosstab and schedule do (layout.component.ts) —
   * those go through SidebarCommentsService, but here the star's only observable effect is the bar
   * becoming visible, which is what `watchFavoritesBar` listens for.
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
   * The other direction: opening this panel puts the Favorites bar away. `save: false` so the user's own
   * open/closed preference stays in local storage and the bar returns on the next form.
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
    return descriptionMaxLengthFor(this.dictDefn?.DictNum);
  }

  /**
   * sidebarDescriptionError / sidebarCodeError — Description/Code are plain `ngModel` fields on this
   * fixed pair, not part of the reactive `sidebarFields.form` every dynamic field belongs to, so they
   * never got the same `noInvalidCacheCharacters` check a dynamic text field already has (CF-011's own
   * validator). Calling that exact validator function directly, rather than a second hand-rolled regex,
   * keeps the blocked characters and message text in sync with the rest of the app.
   */
  public get sidebarDescriptionError(): string {
    const result = this.validators.noInvalidCacheCharacters()({ value: this.sidebarTerm?.description } as AbstractControl);
    return result ? CMValidators.noInvalidCacheCharactersErrMsg(result.invalidCacheCharacters) : '';
  }

  public get sidebarCodeError(): string {
    const result = this.validators.noInvalidCacheCharacters()({ value: this.sidebarTerm?.code } as AbstractControl);
    return result ? CMValidators.noInvalidCacheCharactersErrMsg(result.invalidCacheCharacters) : '';
  }

  /**
   * hasSidebarMultiRowError backstops `sidebarFields.form.invalid` for a `'lookupmulti'`/`'textmulti'`
   * row's own `noInvalidCacheCharacters` error: `cm-multitext`/`cm-dictionarymultr` splice a brand-new
   * `FormArray` straight onto `controls[fgName]` when they rebuild (not through `setControl`), which
   * does not always re-link that array's `.parent` back to this form the way adding a control normally
   * does — so a row inside it can sit invalid without `sidebarFields.form.invalid` ever picking it up,
   * and Save stayed enabled. Checked directly here instead, unconditionally (not gated on
   * touched/dirty): Save must block on invalid data whether or not the user happened to blur the field.
   */
  private hasSidebarMultiRowError(): boolean {
    for (const renderField of this.sidebarFields?.renderFields ?? []) {
      if (renderField.kind !== 'lookupmulti' && renderField.kind !== 'textmulti') {
        continue;
      }
      const array = this.sidebarFields?.form?.get(renderField.key) as UntypedFormArray | null;
      const rowKey =
        renderField.kind === 'lookupmulti'
          ? renderField.multi?.nameKey ?? `${renderField.key}Name`
          : renderField.multi?.valueKey ?? renderField.key;
      if ((array?.controls ?? []).some((row) => row.get(rowKey)?.invalid)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Both fixed fields are mandatory in legacy (FieldValidator1) and a versioned dictionary saves nowhere.
   * `sidebarLoading` is in here too: a save before the panel arrives would post values the user has not
   * seen.
   */
  public get sidebarSaveDisabled(): boolean {
    return (
      this.isVersioned ||
      this.sidebarLoading ||
      !!this.sidebarFields?.inquiry ||
      (!!this.sidebarFields?.form?.invalid &&
        (!this.sidebarSaveShowsFormErrors || this.sidebarSaveRejectedForm === this.sidebarFields.form)) ||
      !this.sidebarTerm?.description?.trim() ||
      !this.sidebarTerm?.code?.trim() ||
      !!this.sidebarDescriptionError ||
      !!this.sidebarCodeError ||
      this.hasSidebarMultiRowError() ||
      // Disable save until code verification is complete
      this.codeVerificationPending
    );
  }

  /**
   * Payer only (opt-in): an invalid panel leaves Save enabled, so the click reaches `saveSidebarPayload` —
   * whose own `markAllAsTouched()` reveals every cell's error in place, and whose invalid check still
   * refuses the save. Payer's grid cells only show errors once touched, so a disabled Save gave no reason.
   * Once that click has shown the errors, Save is disabled again until they are fixed.
   */
  private get sidebarSaveShowsFormErrors(): boolean {
    return this.dictDefn?.DictNum === 'Payer_31';
  }

  /** The panel form whose save was refused as invalid. Kept by reference, so a new term's form resets it. */
  private sidebarSaveRejectedForm: AbstractControl | null = null;

  /** A single async gate for the drawer: keep the fixed fields disabled until the lock check and
   * field payload finish, and leave them read-only once the record is known to be inquiry-only. */
  public get sidebarControlsDisabled(): boolean {
    return this.sidebarLoading || !this.sidebarFields || !!this.sidebarFields?.inquiry;
  }

  /** Privacy-profile system records are managed by the backend, so only the fixed Code/Description
   * inputs lock down — Status remains editable. `RDESystemProfile` comes from the structured API, and
   * a record whose Code is `SPRIV` is treated as the same system-level case. */
  public get sidebarSystemProfileFixedFieldsReadOnly(): boolean {
    if (this.dictDefn?.DictNum !== 'PrivacyProfile_558') {
      return false;
    }

    const rdeSystemProfileValue = this.structuredBasePayload?.RDESystemProfile;
    const rdeSystemProfile =
      rdeSystemProfileValue === true ||
      rdeSystemProfileValue === 'Y' ||
      rdeSystemProfileValue === 'y' ||
      rdeSystemProfileValue === 'true' ||
      rdeSystemProfileValue === 1;

    const code = (this.structuredBasePayload?.Code ?? this.sidebarTerm?.code ?? '').toString().trim().toUpperCase();
    return rdeSystemProfile || code === 'SPRIV';
  }

  /** Read-only carries to the fixed three fields too, not only to the panel below them. */
  public get sidebarReadOnly(): boolean {
    return !!this.sidebarFields?.inquiry;
  }

  /**
   * onSidebarDescriptionInput keeps the Status radio in step with the Description text as the user types
   * — legacy's own rule is that the '@' marker *is* the deactivated state (`InStr(sDesc, "@") > 0`), not a
   * separate flag, so typing '@' into Description must flip the radio to Deactive immediately, and
   * removing every '@' must flip it back to Active, without waiting for blur or Save. Called alongside
   * `updatePillDirtyFlag()` on every keystroke rather than replacing it.
   */
  public onSidebarDescriptionInput(): void {
    this.sidebarHasUnsavedEdits = true;
    this.updatePillDirtyFlag();

    if (!this.sidebarTerm) {
      return;
    }
    this.sidebarTerm.isActive = !(this.sidebarTerm.description ?? '').includes(INACTIVE_MARKER);
  }

  /**
   * Description blur — legacy `txtDescription_Validating`. Two things in order: the **soft**
   * duplicate-name warning (Yes/No, defaulting to No and reverting the field), then the auto-code
   * reservation when a description is typed into a term whose Code is still empty.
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
      this.codeVerificationPending = false;
      return;
    }

    // Set verification pending flag to disable save until check completes
    this.codeVerificationPending = true;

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
            // Code reverted to original, verification complete so save can be enabled
            this.codeVerificationPending = false;
            return;
          }

          this.lastAcceptedCode = code;
          // Code is verified as not duplicate, enable save
          this.codeVerificationPending = false;
        },
        error: (error) => {
          console.log(error);
          this.toastService.ErrorToast('Unable to check for a duplicate code', 'Try again before saving');
          if (this.sidebarTerm) {
            this.sidebarTerm.code = this.lastAcceptedCode;
          }
          // On error, disable save until user tries again
          this.codeVerificationPending = false;
        },
      });
  }

  /**
   * Code input — disable save button when user starts typing.
   * This prevents save until code duplicate verification completes.
   */
  public onSidebarCodeInput(): void {
    this.sidebarHasUnsavedEdits = true;
    this.codeVerificationPending = true;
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
   * releaseReservedCode hands an unused reservation back, fire-and-forget: the drawer is closing or the
   * code is already replaced, so there is nothing to wait for. Every exit path calls it — a leaked
   * reservation burns that code permanently.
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
   * onTermStatusToggle flips a term's active flag from the grid. `row.isActive` is left alone until the
   * reload after a successful save, so a refused save leaves the row — and the toggle — as it was.
   *
   * The `nextActive === row.isActive` guard is load-bearing: `sympl-toggle` re-fires `symplvalue` when
   * Angular writes its bound `[value]`, so every reload echoes back through here.
   */
  public onTermStatusToggle(row: TermListRow, event: CustomEvent<boolean>): void {
    if (!row || !this.canAddOrEdit || this.isVersioned) {
      return;
    }

    const nextActive = !!event?.detail;
    if (nextActive === row.isActive) {
      return;
    }

    // Deactivating asks first, per the approved "Deactivate term" dialog; reactivating does not.
    if (!nextActive) {
      this.subSink.sink = this.confirmDeactivation().subscribe((proceed) => {
        if (proceed) {
          this.persistTerm(row.OID, null, null, nextActive, true);
          return;
        }
        // Declined: `sympl-toggle` already flipped its own visual thumb to Inactive the instant it was
        // clicked — that happens inside the element itself, before this handler even runs. `row.isActive`
        // was never touched, so Angular's `[value]` binding never re-writes the DOM property (it only
        // writes when the *bound expression's result* changes) and the switch is left showing the
        // declined state forever. Bouncing the row's own flag off and back on — across two change
        // detection cycles, `setTimeout` rather than the same tick — forces two distinct writes, which is
        // what makes the element re-render back to Active.
        row.isActive = false;
        setTimeout(() => {
          row.isActive = true;
        });
      });
      return;
    }

    this.persistTerm(row.OID, null, null, nextActive, true);
  }

  /**
   * saveTermFromSidebar is the drawer's Save. **With** a payload (both edit and add, since Add Term
   * fetches the blank field set the same way) the Fields array is rebuilt here and the payload's own `OID`
   * decides create versus update. **Without** one — a failed field read — `persistTerm` fetches the
   * payload itself and round-trips the dynamic fields untouched, which is the only way to save values the
   * user was never shown without blanking them.
   */
  public saveTermFromSidebar(): void {
    if (this.sidebarSaveDisabled || !this.sidebarTerm) {
      return;
    }

    // The named activate/deactivate toast (and its confirmation) belong to the grid's own status toggle
    // (`onTermStatusToggle`) only — a Save from the drawer always reports the generic "Save Success!",
    // whatever the Status radio was set to.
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
   * A field with no control keeps the object the server sent, `Values` included, so headings, spacers and
   * unrenderable types are preserved rather than blanked — which is why an unsupported type does not block
   * this save the way it blocks Screen C's.
   */
  private saveSidebarPayload(): void {
    const state = this.sidebarFields;

    state.form.markAllAsTouched();
    // A repeating field's control is not the one this form registered: `cm-multitext` swaps its own
    // FormArray into `form.controls` without parenting it, so its validity was never folded into the
    // group's. Recalculating here is what makes a blank mandatory repeating field block the save.
    state.form.updateValueAndValidity({ emitEvent: false });
    if (state.form.invalid) {
      this.sidebarSaveRejectedForm = state.form;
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
        {
          ...state.payload.Fields[descriptionFieldIndexFor(state.payload.Fields)],
          Values: [{ Name: marked.description }],
        } as BaseField,
        // Section dividers are synthetic (`injectSpecialDictSections`), and so is a field with no
        // `BaseField` counterpart at all (`buildMissingStructuredFields`, tagged `'__missing__'`) — the
        // server never sent either one, so neither belongs in the array it gets back.
        ...state.renderFields
          .filter((rf) => rf.field?.Tag !== '__section__' && rf.field?.Tag !== '__missing__')
          .map((rf) => rf.field),
      ],
    };

    // A special-maintenance dictionary saves through its **own** SET call and nothing else — the generic
    // `saveDictionaryEntry` is deliberately not called for it. That endpoint owns the whole term for these
    // dictionaries, Code/Name included (`applyTermNameToStructuredPayload`), so calling both wrote the same
    // term twice from two different shapes.
    //
    // What that costs is that every field on such a panel has to reach the structured body or it writes
    // nowhere at all: `attachMissingFieldMetadata`'s SQL-column binding is what gets the fields no
    // per-dictionary map ever mentioned there.
    const handler = this.dictDefn ? STRUCTURED_DICT_HANDLERS[this.dictDefn.DictNum] : undefined;
    const structuredSave = handler && this.structuredBasePayload ? handler : undefined;
    const loadedOid = state.payload?.OID || this.sidebarTerm?.oid || 0;

    this.isLoading = true;
    this.subSink.sink = (
      structuredSave
        ? this.saveStructuredHalf(structuredSave, marked, loadedOid)
        : this.dictionaryService.saveDictionaryEntry(savePayload, this.fileManNoFor(this.dictDefn))
    )
      .pipe(map((savedOid: number) => savedOid || loadedOid))
      .subscribe({
        next: (termOid: number) => {
          this.isLoading = false;
          // Log term save action
          this.logTermSave(marked.code, termOid);
          if (this.sidebarTerm && !this.sidebarTerm.oid && termOid) {
            this.sidebarTerm = { ...this.sidebarTerm, oid: termOid };
          }
          // Spent, not unused: the code now belongs to the term that was just written, so it must not
          // be handed back by the `closeEditSidebar` on the next line.
          this.autoAssignedCode = '';
          this.cache.invalidateTerms(this.dictDefn?.DictNum);
          this.finishSidebarSave();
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
   * saveStructuredHalf is a special-maintenance dictionary's whole save — the dictionary's own structured
   * SET call, which writes the term itself along with every field on the panel.
   *
   * `termOid` is the OID the term was loaded under, 0 on Add Term; the endpoint inserts on 0 and returns
   * the OID it assigned, which is what this emits.
   *
   * Every render-only key this file splices onto the GET response is rebuilt or removed by
   * `finalizeStructuredPayload` before the body goes out — Payer's own flattened version rows are read off
   * the *collected* payload first, since they save through their own separate call.
   */
  private saveStructuredHalf(
    handler: (typeof STRUCTURED_DICT_HANDLERS)[Dictionary],
    marked: { description: string; code: string },
    termOid: number
  ): Observable<number> {
    const dictNum = this.dictDefn.DictNum;
    const collected = collectStructuredPayload(
      this.sidebarFields.renderFields,
      this.sidebarFields.form,
      this.structuredBasePayload
    );

    const payload = applyTermNameToStructuredPayload(
      dictNum,
      { ...finalizeStructuredPayload(dictNum, collected), OID: termOid },
      marked.description,
      marked.code
    );

    const structured = handler.save(this.dictionaryService, payload);
    if (dictNum !== 'Payer_31') {
      return structured.pipe(map((saved) => Number(saved?.OID ?? 0) || termOid));
    }

    // Dictionary Versions is Payer's second, independent structured source (`PayerVersionsGet`) with its
    // own save call (`PayerVersionDataSet`) — `saveDictMaintPayer` knows nothing about it, and its rows
    // are the synthetic ones `finalizeStructuredPayload` strips, hence `collected` here rather than
    // `payload`. It is chained rather than run alongside, because on Add Term the OID it has to attach the
    // versions to is the one the payer save itself returns.
    return structured.pipe(
      switchMap((saved) => {
        const savedOid = Number(saved?.OID ?? 0) || termOid;
        return this.dictionaryService
          .savePayerVersions(buildPayerVersionSavePayload(collected, savedOid))
          .pipe(map(() => savedOid));
      })
    );
  }

  /**
   * watchNpiDuplicate is Provider's own hard duplicate check for National Provider ID — same
   * revert-on-hit contract as `onSidebarCodeBlur`, but the field lives on the dynamic panel (a
   * `DICT_MISSING_FIELD_MAP.Providers_1` control), not the sidebar's fixed Code, so there is no
   * template blur binding to hook: debounced `valueChanges` is the equivalent for a control the
   * template never names directly. A no-op for every other dictionary.
   */
  /**
   * watchVersionsEndDate — Versions_514's Add Term only: typing a Start Date fills the (read-only) End
   * Date with one year less a day (`versionsEndDateFor`). Edit Term keeps the term's stored End Date.
   */
  private watchVersionsEndDate(state: DictMaintSidebarFields): void {
    if (this.dictDefn?.DictNum !== 'Versions_514' || !this.isNew) {
      return;
    }

    const startField = state.renderFields.find(isVersionsStartDateField);
    const endField = state.renderFields.find(isVersionsEndDateField);
    const startControl = startField ? state.form.get(startField.key) : null;
    const endControl = endField ? state.form.get(endField.key) : null;
    if (!startControl || !endControl) {
      return;
    }

    this.subSink.sink = startControl.valueChanges.pipe(distinctUntilChanged()).subscribe((value: string) => {
      if (this.sidebarFields !== state) {
        return;
      }
      endControl.setValue(versionsEndDateFor(value));
      endControl.markAsDirty();
    });
  }

  private watchNpiDuplicate(state: DictMaintSidebarFields): void {
    if (this.dictDefn?.DictNum !== 'Providers_1') {
      return;
    }

    const npiField = state.renderFields.find((rf) => rf.structuredKey === 'Npi');
    const control = npiField ? state.form.get(npiField.key) : null;
    if (!control) {
      return;
    }

    let lastAccepted = control.value ?? '';

    this.subSink.sink = control.valueChanges
      .pipe(
        debounceTime(600),
        distinctUntilChanged(),
        switchMap((value: string) => {
          const code = (value ?? '').trim();
          if (!code || code === lastAccepted) {
            return of({ code, owner: '', failed: false });
          }
          return this.dictionaryService.checkNPIDuplicate(this.sidebarTerm?.oid ?? 0, code).pipe(
            switchMap((owner) => of({ code, owner, failed: false })),
            catchError(() => of({ code, owner: '', failed: true }))
          );
        })
      )
      .subscribe(({ code, owner, failed }) => {
        if (this.sidebarFields !== state) {
          return;
        }
        if (failed) {
          this.toastService.ErrorToast('Unable to check for a duplicate NPI', 'Try again before saving');
          control.setValue(lastAccepted, { emitEvent: false });
          return;
        }
        if (owner) {
          this.toastService.ErrorToast(`This NPI is already assigned to ${owner}.`);
          control.setValue(lastAccepted, { emitEvent: false });
          return;
        }
        lastAccepted = code || lastAccepted;
      });
  }

  /**
   * watchSidebarFormChanges monitors the sidebar form's value changes and updates the pill's isDirty flag.
   * This ensures the Save icon appears in the pill footer only when the user actually changes values.
   * Uses debounceTime to avoid excessive updates while maintaining responsiveness.
   */
  private watchSidebarFormChanges(state: DictMaintSidebarFields): void {
    this.subSink.sink = state.form.valueChanges
      .pipe(debounceTime(100))
      .subscribe(() => {
        // Not every emission is an edit: `cm-dictionarymultr`/`cm-multitext` rebuild their FormArrays on
        // first render, which emits without marking anything dirty. Only a dirty form counts.
        if (state.form.dirty) {
          this.sidebarHasUnsavedEdits = true;
        }
        this.updatePillDirtyFlag();
      });
  }

  /**
   * updatePillDirtyFlag updates the pill's isDirty flag based on whether the sidebar form or fixed fields have changed.
   * This is called when the form changes or when the description/code fields change (on input/blur).
   * Shows the Save icon in the pill footer only when actual changes are detected from saved values.
   */
  public updatePillDirtyFlag(): void {
    if (this.sidebarFields && this.footerItemIndex >= 0) {
      this.openItemsService.setItemIsDirty(this.footerItemIndex, this.isSidebarDirty());
    }
  }

  /**
   * isSidebarDirty is the drawer's own single source of "has anything actually changed" — shared by
   * `updatePillDirtyFlag` (the pill's Save icon) and `onSidebarCancelClick` (the unsaved-changes gate
   * below), so the two can never disagree about what counts as dirty.
   */
  private isSidebarDirty(): boolean {
    // Read-only can't be saved, so nothing it holds counts as unsaved — no prompt, no pill Save icon.
    if (!this.sidebarTerm || this.sidebarReadOnly) {
      return false;
    }
    // The primary signal: set on every edit, untouched by the duplicate-check blur handlers (see
    // `sidebarHasUnsavedEdits`'s own doc comment). The other three are kept as a fallback, not removed —
    // in case some edit path still only touches `lastAccepted*`/`form.dirty` without also setting the
    // flag directly, this still catches it.
    if (this.sidebarHasUnsavedEdits) {
      return true;
    }
    const descriptionChanged = this.sidebarTerm.description !== this.lastAcceptedDescription;
    const codeChanged = this.sidebarTerm.code !== this.lastAcceptedCode;
    const formChanged = !!this.sidebarFields && this.hasFormValueChanged(this.sidebarFields.form);
    return descriptionChanged || codeChanged || formChanged;
  }

  /**
   * hasFormValueChanged checks if any form control has actual changes from its original pristine state.
   * Returns true only if the form is dirty AND has values different from initial state.
   */
  private hasFormValueChanged(form: AbstractControl): boolean {
    if (!form.dirty) {
      return false;
    }
    // Form is marked dirty, which means user has interacted with it
    // The form's dirty flag combined with value comparison ensures real changes
    return true;
  }

  /**
   * onSidebarCancelClick is the drawer's own exit gate — both the header's X and the footer's "Cancel"
   * button route through here instead of straight to `closeEditSidebar`, so an edited-but-unsaved term
   * gets the same "Unsaved Changes" choice Concurrent Review's own close path already shows
   * (`ConcurrentReviewEntryComponent.closeOption`), rather than silently discarding the edit the way
   * this drawer used to.
   */
  public onSidebarCancelClick(): void {
    if (!this.isSidebarDirty()) {
      this.closeEditSidebar();
      return;
    }
    this.confirmDiscardSidebarChanges();
  }

  /**
   * confirmDiscardSidebarChanges mirrors `ConcurrentReviewEntryComponent.closeOption`'s own three-button
   * dialog (Cancel / Discard Changes / Save Changes) rather than the plain Yes/No `confirm()` helper
   * below — same shared `warningMessages` copy, so the drawer reads consistently with the rest of the
   * app's own unsaved-changes prompt.
   */
  private confirmDiscardSidebarChanges(): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: warningMessages.closeModelTitle,
        message: warningMessages.closeModelMessage,
        icon: MessageIcon.warning,
        responseButtons: [
          {
            text: warningMessages.responseButtonsCancelText,
            value: warningMessages.responseButtonsCancelValue,
            buttonType: MessageButtonType.tertiary,
            action: MessageAction.close,
          },
          {
            text: warningMessages.responseButtonsDiscardText,
            value: warningMessages.responseButtonsDiscardValue,
            buttonType: MessageButtonType.secondary,
            action: MessageAction.save,
          },
          {
            text: warningMessages.responseButtonsSaveText,
            value: warningMessages.responseButtonsSaveValue,
            buttonType: MessageButtonType.primary,
            action: MessageAction.save,
          },
        ],
      },
      'message-dialog'
    );

    const ref = this.modalService.show(MessageComponent, modalOptions);
    this.subSink.sink = ref.onHide.subscribe(() => {
      const value = ref?.content?.value;
      if (value === warningMessages.responseButtonsSaveValue) {
        this.saveTermFromSidebar();
      } else if (value === warningMessages.responseButtonsDiscardValue) {
        this.closeEditSidebar();
      }
      // Cancel (or the backdrop/✕): leave the drawer open with the edit intact.
    });
  }

  /** finishSidebarSave closes the drawer and reloads the list after any successful sidebar save — always
   * the generic "Save Success!" toast; the named activate/deactivate toast is the grid toggle's own. */
  private finishSidebarSave(): void {
    this.closeEditSidebar();
    this.toastService.successToast();
    this.termPage = 1;
    this.loadTerms();
  }

  /**
   * markedTermValues encodes the status onto the two fixed fields the way legacy does: active/inactive is a
   * **string marker**, not a flag — appended to the description always, and *prefixed* to the code on the
   * one dictionary that carries it there. Returns null when either field is blank (both are mandatory).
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

    // The marker is what the status radio has to agree with, not just what the user happened to type:
    // `isActive` and the '@' in these fields can disagree (e.g. reactivating a term whose description
    // still shows the marker) — stripping/adding it here, unconditionally, is what makes the radio the
    // single source of truth instead of requiring the user to also hand-edit the text.
    if (isActive) {
      return {
        code: finalCode.split(INACTIVE_MARKER).join(''),
        description: finalDescription.split(INACTIVE_MARKER).join(''),
      };
    }

    return {
      code:
        this.dictDefn?.DictNum === CODE_MARKER_DICTIONARY && !finalCode.includes(INACTIVE_MARKER)
          ? `${INACTIVE_MARKER}${finalCode}`
          : finalCode,
      description: finalDescription.includes(INACTIVE_MARKER) ? finalDescription : `${finalDescription}${INACTIVE_MARKER}`,
    };
  }

  /**
   * persistTerm writes Code/Description/Status for a term whose other fields were never displayed — the
   * grid's status toggle, and the drawer with no payload.
   *
   * Writing a term always sends the **whole** Fields array back (legacy-roundtrip-pattern.md), so the
   * `dictMaintGet` below fetches the fields beyond Code and Description to return them untouched;
   * without it the save silently blanks them.
   * The grid toggle passes `null` for both values: a grid row holds the lookup's *display* columns,
   * which on a synonym row are not the record's own Code/Description, so the record's are used instead.
   * @param oid the term's OID; 0 creates
   * @param description the description as typed, without the marker; null takes the record's
   * @param code the code as typed, without the marker; null takes the record's
   * @param isActive false appends/prefixes the inactive marker
   * @param announceStatus true when this call represents an Active/Deactive transition — shows the
   * design's `'{term}' activated`/`'{term}' deactivated` toast instead of the generic success one.
   */
  private persistTerm(
    oid: number,
    description: string | null,
    code: string | null,
    isActive: boolean,
    announceStatus: boolean = false
  ): void {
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

    const fromRecord = description === null || code === null;
    // Typed values are checked before any request; the record's can only be checked once it arrives.
    const typed = fromRecord ? null : this.markedTermValues(description, code, isActive);
    if (!fromRecord && !typed) {
      return;
    }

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

          this.setLock(response.LockID ?? 0);

          // Edited in place rather than rebuilt from a slice: on Agency, `Fields[1]` is a real field
          // ("External Code"), not the fixed Description slot (`descriptionFieldIndexFor`), so a
          // boundary-based rebuild would either duplicate the real Description field or drop `Fields[1]`
          // entirely. Every other field — including `Fields[1]` here — round-trips exactly as sent.
          const descIndex = descriptionFieldIndexFor(response.Fields);
          const marked =
            typed ??
            this.markedTermValues(
              String(response.Fields[descIndex]?.Values?.[0]?.Name ?? ''),
              String(response.Fields[CODE_FIELD_INDEX]?.Values?.[0]?.Name ?? ''),
              isActive
            );
          if (!marked) {
            this.isLoading = false;
            this.releaseLock();
            this.toastService.genericToast('Dictionary Maintenance', 'This term could not be read', 'error');
            return;
          }

          const finalDescription = marked.description;
          const finalCode = marked.code;
          const savePayload: DictMaint = {
            ...response,
            Fields: response.Fields.map((field, index) => {
              if (index === CODE_FIELD_INDEX) {
                return { ...field, Values: [{ Name: finalCode }] } as BaseField;
              }
              if (index === descIndex) {
                return { ...field, Values: [{ Name: finalDescription }] } as BaseField;
              }
              return field;
            }),
          };

          this.subSink.sink = this.dictionaryService
            .saveDictionaryEntry(savePayload, this.fileManNoFor(this.dictDefn))
            .subscribe({
              next: () => {
                this.isLoading = false;
                this.releaseLock();
                // Spent on the term just written, so `closeEditSidebar` must not cancel it.
                this.autoAssignedCode = '';
                if (announceStatus) {
                  this.showStatusToast(finalDescription, isActive);
                } else {
                  this.toastService.successToast();
                }
                this.closeEditSidebar();
                this.cache.invalidateTerms(this.dictDefn?.DictNum);
                this.termPage = 1;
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
   * addTerm opens the same drawer clicking a row does, on a blank term — no navigation. `loadSidebarFields(0)`
   * is what makes it a *fresh* form rather than an empty one: OID 0 is legacy's "blank term of this
   * dictionary", the same `Fields` array with no `Values` and no lock.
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
   * openTerm loads the maintenance payload and holds its lock. `LockID`/`LockMessage` on this response are
   * the **only** contention signal this form gets: it is `FeatureLevel.System`, so Navigation resolves
   * `lockCheckID` to the constant 1 and the pre-navigation lock check always passes (CF-024).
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
          this.setLock(response.LockID ?? 0);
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
    this.cache.invalidateTerms(this.dictDefn?.DictNum);
    this.termPage = 1;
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

  /**
   * cancelForm is the pill-close and page-exit path: release, purge, return.
   *
   * `isPillClosing` is set first because the `router.navigate` below destroys this component, and
   * `ngOnDestroy` would otherwise park the drawer of the pill just closed — re-taking a lock two lines
   * after giving it back, for a tab that no longer exists.
   */
  public cancelForm(): void {
    this.isPillClosing = true;
    this.closeDictionaryAccessRows();
    this.releaseLock();
    this.cache.dropParkedSidebar(this.footerItemIndex);
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  /**
   * setLock records the drawer's lock here **and** on the pill. The pill copy is the backstop for a lock that
   * outlives this component: a parked drawer keeps its lock, so a tab closed from some other screen has no
   * instance alive to hear `pillCloseEvent` — `OpenitemsService.closePill` releases what `setItemLockId` last
   * recorded. Same backstop the other lock-holding modules use.
   */
  private setLock(lockID: number): void {
    this.lockID = lockID || 0;
    if (this.footerItemIndex >= 0) {
      this.openItemsService.setItemLockId(this.footerItemIndex, this.lockID);
    }
  }

  /**
   * releaseLock is called on every path that really *ends* an edit — drawer closed, saved, cancelled, pill
   * closed. Note what is **not** in that list: this component being destroyed. A destroy caused by the route
   * config changing (terms ↔ picker) leaves the pill open with unsaved edits, so `ngOnDestroy` parks instead.
   */
  private releaseLock(): void {
    if (this.lockID) {
      this.lockingService.removeLock(this.lockID);
      this.setLock(0);
    }
  }

  /** OpenComponent stores this alongside the pill so a stale lock can still be found and released. */
  protected override get dataLockId(): number {
    return this.lockID || null;
  }

  protected getDataToStore(): DictionaryMaintenanceStorageEntity {
    // Save the cached rows so the restore path can warm the in-memory cache without an API call.
    const termCache = this.dictDefn?.DictNum
      ? this.cache.termsByDictNum.get(this.dictDefn.DictNum)
      : null;

    // The drawer is read live, never from the parked copy. Safe only because of ordering: both save points
    // run *before* the drawer is parked (`enterDictionary` before `resetTermScreen`, `ngOnDestroy` before
    // `parkOrCloseSidebar`), so the pill is written while its own drawer is still open.
    return {
      Title: this.title,
      Screen: this.screen,
      // Screen A
      DictionaryFilter: this.dictionaryFilter ?? '',
      DictionarySortField: this.dictionarySortField ?? '',
      DictionarySortOrder: this.dictionarySortOrder ?? 1,
      DictionaryPage: this.dictionaryPage ?? 1,
      DictionaryRows: this.capRowsForStorage(this.cache.directoryRows),
      // Screen B
      TermFilter: this.termFilter ?? '',
      DisplayOptionIndex: this.displayOptionIndex,
      PageNumber: this.termPage,
      SortField: this.sortField ?? '',
      SortOrder: this.sortOrder ?? 1,
      SidebarTermOid: this.showEditSidebar ? (this.sidebarTerm?.oid ?? 0) : 0,
      SidebarIsNew: this.isNew && this.showEditSidebar,
      SidebarDescription: this.showEditSidebar ? (this.sidebarTerm?.description ?? '') : '',
      SidebarCode: this.showEditSidebar ? (this.sidebarTerm?.code ?? '') : '',
      SidebarIsActive: this.showEditSidebar ? (this.sidebarTerm?.isActive ?? true) : true,
      SidebarFormValues: this.sidebarFormValuesForStorage(),
      TermRows: this.capRowsForStorage(termCache?.rows),
      TermColumnHeaders: termCache?.headers ?? [],
      // Screen C
      TermOID: this.selectedTermOID ?? 0,
    };
  }

  /**
   * sidebarFormValuesForStorage is the drawer's unsaved dynamic-field values, repeating fields included.
   *
   * `cm-multitext` / `cm-dictionarymultr` *replace* the `UntypedFormArray` this form registered, and
   * `patchValue` cannot grow a FormArray on the way back in — so a restored array is seeded into each
   * field's own *source* data (`applyPendingMultiRowValues`) before the form is rebuilt, rather than
   * patched onto it afterward. Session storage has the same quota-overflow risk `capRowsForStorage`
   * guards against for the term list, but a sidebar's own repeating fields (a handful of picked values or
   * grid rows) are nowhere near that scale.
   *
   * Refresh-only limitation: a pill switch restores through the parked drawer, which hands back the same
   * form instance with its arrays already intact.
   */
  private sidebarFormValuesForStorage(): Record<string, unknown> | null {
    if (!this.showEditSidebar) {
      return null;
    }

    const values = this.sidebarFields?.form?.getRawValue() as Record<string, unknown> | undefined;
    if (!values) {
      return null;
    }

    return { ...values };
  }

  /**
   * capRowsForStorage keeps one pill's session-storage footprint bounded.
   *
   * Both grids fetch every row the server has so sorting and paging are exact, but session storage is a
   * ~5MB quota shared with every other open pill and `StorageService.setItem` does not merely fail on
   * overflow — it swallows the `QuotaExceededError` *and* errors that key's `BehaviorSubject`, so one
   * oversized dictionary silently takes out the whole pill's state.
   *
   * Over the limit the array persists as `[]` and nothing is lost: storage is only the second tier, and
   * `DictionaryMaintenanceCacheService` still holds the full rows for everything but a page refresh.
   */
  private capRowsForStorage<T>(rows: T[] | null | undefined): T[] {
    if (!rows?.length) {
      return [];
    }
    return rows.length > PERSISTED_ROW_LIMIT ? [] : rows;
  }

  /**
   * ngOnDestroy is a *route config change*, not necessarily the user leaving — see `parkOrCloseSidebar`.
   *
   * Order matters twice over. `saveDataToSessionStorage` runs first because it reads the drawer live and
   * writes `DataLockID` from the still-current `lockID`; parking zeroes that field. And parking runs
   * instead of releasing, so a return through the picker finds the drawer and its lock waiting.
   */
  override ngOnDestroy(): void {
    this.saveDataToSessionStorage();
    // AB#1778958: the open rows' ids are not kept with the pill, so they are closed whenever the screen goes away
    this.closeDictionaryAccessRows();
    if (this.isPillClosing) {
      // `cancelForm` has already released and dropped everything; parking now would undo that.
      this.releaseLock();
    } else {
      this.parkOrCloseSidebar();
    }
    super.ngOnDestroy();
  }

  /* ----------------------------------------------------------------------------------------------
   * Shared list helpers.
   * -------------------------------------------------------------------------------------------- */

  /**
   * buildDictionaryRows resolves the directory lookup into the design's named columns.
   *
   * The lookup is only two columns wide and its header names mislead: "Description" holds the dictionary's
   * **name**, "Code" its number. `description` and `category` are therefore built as '' — no endpoint
   * returns them — so the grid can still draw the five columns the design specifies, each showing a dash.
   */
  private buildDictionaryRows(response: DictLookupResults): DictionaryListRow[] {
    const headers = response?.ColumnHeaders ?? [];
    const entries = (response?.Results?.Dict ?? []) as Record<string, string>[];

    const nameHeader = headers[this.descriptionColumnIndex(headers)];
    const codeHeader = headers.find((header) => header?.toUpperCase() === 'CODE');
    const descriptionHeader = headers.find((header) => header?.toUpperCase() === 'DESCRIPTION');

    return entries.map((entry) => ({
      OID: Number(entry?.OID ?? 0),
      dictCode: codeHeader ? String(entry?.[codeHeader] ?? '') : '',
      dictName: nameHeader ? String(entry?.[nameHeader] ?? '') : '',
      description: descriptionHeader ? String(entry?.[descriptionHeader] ?? '') : '',
      category: '',
    }));
  }

  /**
   * buildRows resolves the lookup result into the grid's named fields. Rows arrive at `Results.Dict` keyed by
   * the **raw** column header; every header without a fixed column goes into `dynamic`, the same set
   * `applyTermColumns` builds columns from, so values and columns always come out of one response.
   *
   * Header names are resolved once above the loop — this runs over every row the server returned.
   */
  private buildRows(response: DictLookupResults): TermListRow[] {
    const headers = response?.ColumnHeaders ?? [];
    const entries = (response?.Results?.Dict ?? []) as Record<string, string>[];

    const named = this.namedColumnIndices(headers);
    const descriptionHeader = headers[named.description];
    const codeHeader = named.code >= 0 ? headers[named.code] : null;
    const dynamicHeaders = this.dynamicColumnHeaders(headers);

    return entries.map((entry) => {
      // The Description column, as legacy's grid shows it (DictMaintenance.vb UpdateDisplayResults fills
      // cells from the display columns only). DisplayValue is the *fetch* value — on a synonym row it is
      // the main term's name, so preferring it hid the row's own `SYNONYM {Description}` text.
      const description = descriptionHeader
        ? String(entry?.[descriptionHeader] ?? '')
        : String(entry?.DisplayValue ?? '');

      const dynamic: Record<string, string> = {};
      for (const header of dynamicHeaders) {
        dynamic[header] = String(entry?.[header] ?? '');
      }

      return {
        OID: Number(entry?.OID ?? 0),
        // Legacy tests InStr(sDesc, "@") > 0 — anywhere in the text, not only at the end.
        isActive: !description.includes(INACTIVE_MARKER),
        termCode: codeHeader ? String(entry?.[codeHeader] ?? '') : '',
        // Display the term name as-is, including @ symbol. CSS styling indicates inactive status.
        termName: description.trim(),
        dynamic,
      };
    });
  }

  /**
   * applyTermColumns rebuilds Screen B's column set from the response the rows came out of.
   *
   * It also drops a sort the new column set has no column for: switching dictionaries reuses the component,
   * and a `sortField` of `dyn:Facility` against a dictionary without that column sorts every row by the
   * empty string — a scrambled order with every header arrow reading unsorted.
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
   * dynamicColumnHeaders picks out the headers Screen B has no fixed column for — this dictionary's own
   * qualifiers. Blank headers are dropped rather than rendered as an unlabelled column.
   */
  private dynamicColumnHeaders(headers: string[]): string[] {
    const named = this.namedColumnIndices(headers);
    const claimed = new Set([named.description, named.code]);

    return (headers ?? []).filter((header, index) => !claimed.has(index) && !!(header ?? '').trim());
  }

  /**
   * namedColumnIndices locates the three headers the design gives a fixed column to. This is where the
   * misleading names are absorbed: "Description" holds the term's *name*. `-1` means the column is absent.
   */
  private namedColumnIndices(headers: string[]): { description: number; code: number } {
    return {
      description: this.descriptionColumnIndex(headers),
      code: (headers ?? []).findIndex((header) => header?.toUpperCase() === 'CODE'),
    };
  }

  /** The description column carries the inactive marker; fall back to the first column if unnamed. */
  private descriptionColumnIndex(headers: string[]): number {
    const index = headers.findIndex((header) => header?.toUpperCase() === 'DESCRIPTION');
    return index >= 0 ? index : 0;
  }

  /**
   * lookupID is legacy's `objDLU.LookupID`: the session id, plus the Fileman number when the dictionary is
   * not in the enum — two "not defined" dictionaries would otherwise share one server-side lookup.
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

  /**
   * confirmDeactivation is the "Deactivate term" gate — approved design has Cancel first (secondary) and
   * "Yes, deactivate" second (primary), the opposite order `confirm()`'s own confirm-first signature would
   * produce, and no icon, so it is built directly rather than through that shared helper.
   */
  private confirmDeactivation(): Observable<boolean> {
    const confirmValue = 'Yes, deactivate';
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Deactivate term',
        message: 'This will deactivate the term. It will no longer be available for selection. Do you want to continue?',
        iconDisplay: false,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: confirmValue, value: confirmValue, buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );

    const ref = this.modalService.show(MessageComponent, modalOptions);

    return new Observable<boolean>((subscriber) => {
      const sub = ref.onHide.subscribe(() => {
        sub.unsubscribe();
        subscriber.next(ref?.content?.value === confirmValue);
        subscriber.complete();
      });
    });
  }

  /**
   * showStatusToast is the activate/deactivate confirmation toast — named per the design (`'{term}'
   * activated` / `'{term}' deactivated`), not the generic "Save Success!" every other save shows, because
   * a status change is the one save action the design calls out by the term's own name.
   */
  private showStatusToast(description: string, isActive: boolean): void {
    const name = (description ?? '').split(INACTIVE_MARKER).join('').trim();
    this.toastService.genericToast(`'${name}' ${isActive ? 'activated' : 'deactivated'}`, undefined, 'success');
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

  /** showRecordLockedModal displays a warning when the record is locked by another user. */
  private showRecordLockedModal(lockMessage: string): void {
    const lockMessageWithNotice = lockMessage
      ? `${lockMessage}<br>Function will be converted to inquiry mode.`
      : 'Function will be converted to inquiry mode.';

    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Record Locked',
        message: lockMessageWithNotice,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'OK', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );

    this.modalService.show(MessageComponent, modalOptions);
  }

  /** Log dictionary access/open action */
  private logDictionaryAccess(definition: DictDefn, action: AccessLogAction): void {
    this.accessLogRows.closeScope(this.dictionaryAccessScope('dictionary'));
    const dictNum = Number(definition?.DictNum) || 0;
    const logData = this.accessLogService.setAccessLogAction(action, dictNum, this.accessLog);
    logData.DictionaryOID = dictNum;
    logData.FunctionCode = MidasFunctions.DE;
    this.openDictionaryRow('dictionary', logData);
  }

  /** Log term edit/add action - AB#1778958: an existing term writes its Access row; a new term (Add Term) writes
   * nothing until its first Save, which is the Create. */
  private logTermAction(termName: string, termOID: number, action: AccessLogAction): void {
    this.accessLogRows.closeScope(this.dictionaryAccessScope('term'));
    this.termUnsaved = action === AccessLogAction.Create;
    if (this.termUnsaved) {
      return;
    }
    const logData = this.accessLogService.setAccessLogAction(action, termOID, this.accessLog);
    logData.DictionaryOID = Number(this.dictDefn?.DictNum) || 0;
    logData.GenericID = termName ?? '0';
    logData.FunctionCode = MidasFunctions.DE;
    this.openDictionaryRow('term', logData);
  }

  /** Log term save action - Create on a new term's first save, Modify after */
  private logTermSave(termName: string, termOID: number): void {
    const logData = this.accessLogService.setAccessLogAction(AccessLogAction.Modify, termOID, this.accessLog);
    logData.Action = this.termUnsaved ? AccessLogAction.Create : AccessLogAction.Modify;
    this.termUnsaved = false;
    logData.DictionaryOID = Number(this.dictDefn?.DictNum) || 0;
    logData.GenericID = termName ?? '0';
    logData.FunctionCode = MidasFunctions.DE;
    logData.DataSaved = true;
    // AB#1778958: its own entry row (never an exit against the TERM's OID, which closed an unrelated row), open until
    // the term is left and then closed with the term's other rows
    logData.EntryLog = true;
    this.openDictionaryRow('term', logData);
  }

  /** AB#1778958: the open term has not been saved yet (Add Term) - its first save is the Create */
  private termUnsaved = false;

  /** True once the screen is gone - a row written later is closed as it is written. */
  private dictionaryAccessClosed = false;

  /** AB#1778958: the dictionary's and the open term's rows are kept in AccessLogService under the pill's sub-scopes.
   * Every row of a term (Access, each Save's Create / Modify) stays open until the term is left (another term opens)
   * or the screen goes away, and is then closed with the others, so they share that time as their Date/Time Out. */
  private dictionaryAccessScope(kind: 'dictionary' | 'term'): string {
    const pillScope = this.footerItemIndex >= 0 ? accessLogPillScope(this.footerItemIndex) : 'page:dictionary';
    return `${pillScope}:${kind}`;
  }

  private openDictionaryRow(kind: 'dictionary' | 'term', log: AccessLog): void {
    const scope = this.dictionaryAccessClosed ? null : this.dictionaryAccessScope(kind);
    this.accessLogRows.openRow(scope, { ...log }).subscribe({
      error: () => {
        // Silent failure - logging should not break the user experience
      },
    });
  }

  private closeDictionaryAccessRows(): void {
    this.dictionaryAccessClosed = true;
    this.accessLogRows.closeScope(this.dictionaryAccessScope('term'));
    this.accessLogRows.closeScope(this.dictionaryAccessScope('dictionary'));
  }
}
