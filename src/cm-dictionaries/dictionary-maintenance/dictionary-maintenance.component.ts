import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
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
import { Observable } from 'rxjs';
import { Utilities } from 'src/cm-core/classes/utilities';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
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
  INACTIVE_MARKER,
  TERM_FETCH_PAGE_SIZE,
  TERM_PAGE_SIZE,
  TermListRow,
} from './dictionary-maintenance.model';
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

/** One sortable column of Screen B's named grid. `field` is a TermListRow property, not a cell index. */
interface TermGridColumn {
  header: string;
  field: 'termCode' | 'termName' | 'lastModified' | 'isActive';
  width: string;
}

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
    TableModule,
    TooltipModule,
    AlloyFormsModule,
    CmCoreModule,
    FormHeaderComponent,
    TermEditComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class DictionaryMaintenanceComponent
  extends OpenComponent<DictionaryMaintenanceStorageEntity>
  implements OnInit, OnDestroy
{
  /** Page title. The terms pill replaces it with the dictionary's name once the definition is read. */
  public title: string = PICKER_TITLE;
  public functionCode: MidasFunctions;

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
   * Screen B's named columns. Unlike Screen A this grid is *not* server-column-driven: the design
   * fixes these four, and `buildRows` resolves each one out of the server's positional cells by
   * matching the column header, so a dictionary that omits one simply renders a dash.
   */
  public readonly termGridColumns: TermGridColumn[] = [
    { header: 'Term code', field: 'termCode', width: '15%' },
    { header: 'Term name', field: 'termName', width: '35%' },
    { header: 'Last modified', field: 'lastModified', width: '20%' },
    { header: 'Status', field: 'isActive', width: '15%' },
  ];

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

  /**
   * How many fields the dictionary carries beyond Code and Description.
   *
   * Read once, from the field definition `acceptDictionary` already fetches. It decides where Add Term
   * goes: the sidebar can only offer Code/Description/Status, so a dictionary with dynamic fields has
   * to add through the full Screen C form or those fields would be created blank.
   */
  private dynamicFieldCount: number = 0;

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

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService,
    sessionStorage: SessionStorageService,
    private route: ActivatedRoute,
    private dictionaryService: DictionaryService,
    private authenticationService: AuthenticationService,
    private lockingService: LockingService,
    private patientService: PatientService,
    private toastService: ToastNotificationService,
    private helpService: HelpService
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);
  }

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;

    /*
     * Present only on the terms route (/system-management/DE/:DictionaryOID), and its presence is what
     * decides which of the two screens this instance *is*. The picker and one dictionary's terms are
     * separate pills, so they are separate component instances on separate routes rather than one
     * instance swapping `screen` in place.
     */
    const routeDictionaryOID = Number(this.route.snapshot.paramMap.get('DictionaryOID') ?? 0) || 0;

    // CF-030: a system-level function must drop any patient the previous pill left in the service,
    // or the header keeps showing a patient banner this form has no context for. First, before any
    // load, so an early return cannot skip it.
    this.patientService.clearPatient();

    const moduleFunction = CMFunctionsTree.DictionaryMaintenance;
    const pillKey = moduleFunction.GetPillKey(this.functionCode, 0);

    this.title = routeDictionaryOID ? TERMS_PILL_DESCRIPTION : PICKER_TITLE;

    const foundPill = this.getOrInitializePill({
      // Both pills enter under the function's name; the terms pill swaps in the dictionary's own name
      // once the definition is read, so the tab reads "{Dictionary} / Dictionary Edit".
      Name: PICKER_TITLE,
      Description: this.title,
      Route: routeDictionaryOID ? `${this.pickerRoute}/${routeDictionaryOID}` : this.pickerRoute,
      // Keying the terms pill by dictionary is what makes a second click on an already-open dictionary
      // re-select its tab instead of registering a duplicate.
      componentKey: routeDictionaryOID ? `${pillKey}|${routeDictionaryOID}` : pillKey,
    });

    // CF-005: the subscription goes on both branches. Wiring it only for a fresh pill leaves a
    // restored pill unable to close itself.
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm();
      }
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
        this.isLoading = false;
        if (!definition) {
          this.abandonPill('This dictionary could not be read');
          return;
        }

        this.acceptDictionary(definition, storedData);
      },
      error: () => {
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
   */
  private acceptDictionary(definition: DictDefn, storedData: DictionaryMaintenanceStorageEntity | null): void {
    const dictionary = definition.DictNum;
    const fileManNo = this.fileManNoFor(definition);

    this.isLoading = true;
    this.subSink.sink = this.dictionaryService.dictMaintGet(dictionary, 0, fileManNo).subscribe({
      next: (definitionPayload: DictMaint) => {
        this.isLoading = false;

        if (!definitionPayload?.Fields || definitionPayload.Fields.length < DYNAMIC_FIELD_START_INDEX) {
          this.abandonPill(`${definition.Name} is not defined for generic editing.`);
          return;
        }

        // The definition fetch takes no lock (OID 0), so there is nothing to release here.
        this.dictDefn = definition;
        this.dynamicFieldCount = definitionPayload.Fields.length - DYNAMIC_FIELD_START_INDEX;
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

    this.isLoading = true;
    this.subSink.sink = this.dictionaryService.getDictionary(this.dictDefn.DictNum, parameters).subscribe({
      next: (response: DictLookupResults) => {
        this.isLoading = false;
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
        this.isLoading = false;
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

    const left = (a[this.sortField as keyof TermListRow] ?? '') as string;
    const right = (b[this.sortField as keyof TermListRow] ?? '') as string;
    return this.sortOrder * String(left).localeCompare(String(right));
  }

  /* ----------------------------------------------------------------------------------------------
   * Screen B — the quick-edit sidebar.
   * -------------------------------------------------------------------------------------------- */

  /**
   * openEditSidebar opens instantly from the already-loaded row — no fetch.
   *
   * Everything the sidebar shows (code, description, status) is already on the row, so the payload is
   * only fetched on Save, where it is genuinely needed to round-trip the dictionary's other fields.
   */
  public openEditSidebar(row: TermListRow): void {
    if (!row) {
      return;
    }

    this.isNew = false;
    this.sidebarTerm = {
      oid: row.OID,
      description: row.termName ?? '',
      code: row.termCode ?? '',
      isActive: row.isActive,
    };
    this.showEditSidebar = true;
  }

  public closeEditSidebar(): void {
    this.showEditSidebar = false;
    this.sidebarTerm = null;
  }

  /** Code's max length is the dictionary's own `MaximumCodeLength` at runtime, never a constant. */
  public get codeMaxLength(): number {
    return this.dictDefn?.MaximumCodeLength > 0 ? this.dictDefn.MaximumCodeLength : DESCRIPTION_MAX_LENGTH;
  }

  public get descriptionMaxLength(): number {
    return DESCRIPTION_MAX_LENGTH;
  }

  /** Both fixed fields are mandatory in legacy (FieldValidator1), and a versioned dictionary saves nowhere. */
  public get sidebarSaveDisabled(): boolean {
    return (
      this.isVersioned ||
      !this.sidebarTerm?.description?.trim() ||
      !this.sidebarTerm?.code?.trim()
    );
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

  /** saveTermFromSidebar is the sidebar's Save button; `persistTerm` does the work. */
  public saveTermFromSidebar(): void {
    if (this.sidebarSaveDisabled || !this.sidebarTerm) {
      return;
    }

    const { oid, description, code, isActive } = this.sidebarTerm;
    this.persistTerm(oid, description, code, isActive);
  }

  /**
   * persistTerm writes Code/Description/Status for one term without going through Screen C.
   *
   * Reading a term is API-free (the grid row already carries every value the sidebar shows), but
   * *writing* one is not: the server round-trips the **whole** Fields array (see
   * legacy-roundtrip-pattern.md, and `buildSavePayload` in TermEditComponent), so any field the
   * dictionary carries beyond Code and Description has to be fetched and sent back untouched or the
   * save silently blanks it. The `dictMaintGet` below is that one unavoidable fetch, and it happens
   * here on save rather than on open, which is what keeps browsing and opening the sidebar instant.
   *
   * The inactive marker is legacy's, and it is applied in two places, not one: appended to the
   * description always, and *prefixed* to the code on the single dictionary that carries it there.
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

    let finalDescription = (description ?? '').trim();
    let finalCode = (code ?? '').trim();
    if (!finalDescription || !finalCode) {
      return;
    }

    if (!isActive) {
      finalDescription = `${finalDescription}${INACTIVE_MARKER}`;
      if (this.dictDefn.DictNum === CODE_MARKER_DICTIONARY) {
        finalCode = `${INACTIVE_MARKER}${finalCode}`;
      }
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
   * addTerm opens the same quick-edit sidebar as clicking a row — no navigation, no fetch until Save.
   *
   * Except when the dictionary carries dynamic fields. The sidebar only offers Code, Description and
   * Status; an *existing* term's other fields survive because the save round-trips them untouched, but
   * a brand-new term has none to round-trip, so those fields would be created blank — including any
   * the server marks mandatory. Those dictionaries go to the full Screen C form instead.
   */
  public addTerm(): void {
    if (this.dynamicFieldCount > 0) {
      this.openTerm(0, true);
      return;
    }

    this.isNew = true;
    this.sidebarTerm = { oid: 0, description: '', code: '', isActive: true };
    this.showEditSidebar = true;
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
   * Extended to populate structured fields (termCode, termName, lastModified) for the modern table design.
   */
  private buildRows(response: DictLookupResults): TermListRow[] {
    const headers = response?.ColumnHeaders ?? [];
    const entries = (response?.Results?.Dict ?? []) as Record<string, string>[];
    const descriptionIndex = this.descriptionColumnIndex(headers);

    // Find indices for structured fields by common column names
    const codeIndex = headers.findIndex(h => h?.toUpperCase() === 'CODE');
    const lastModIndex = headers.findIndex(h => h?.toUpperCase().includes('LAST MODIFIED') || h?.toUpperCase().includes('MODIFIED'));

    return entries.map((entry) => {
      const cells = headers.map((header) => String(entry?.[header] ?? ''));
      const description = cells[descriptionIndex] ?? '';

      return {
        OID: Number(entry?.OID ?? 0),
        cells,
        // Legacy tests InStr(sDesc, "@") > 0 — anywhere in the text, not only at the end.
        isActive: !description.includes(INACTIVE_MARKER),
        // Structured fields for modern table
        termCode: codeIndex >= 0 ? cells[codeIndex] : '',
        termName: description.replace(INACTIVE_MARKER, '').trim(),
        lastModified: lastModIndex >= 0 ? cells[lastModIndex] : '',
      };
    });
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
