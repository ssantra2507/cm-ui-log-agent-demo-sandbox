import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TableModule } from 'primeng/table';
import {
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
import {
  DICT_MAINT_DISPLAY_OPTIONS,
  DictMaintScreen,
  DictionaryMaintenanceStorageEntity,
  DYNAMIC_FIELD_START_INDEX,
  INACTIVE_MARKER,
  TermListRow,
} from './dictionary-maintenance.model';
import { TermEditComponent } from './term-edit/term-edit.component';

/** One column of either list grid. `field` indexes into the row's positional `cells` array. */
interface ListColumn {
  header: string;
  field: number;
  width: number;
}

/** Paging state, taken straight from the lookup result — never a computed page count. */
interface ListPaging {
  WorkID: number;
  PreviousExists: boolean;
  NextExists: boolean;
  CurrentPage: number;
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
    TermEditComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class DictionaryMaintenanceComponent
  extends OpenComponent<DictionaryMaintenanceStorageEntity>
  implements OnInit, OnDestroy
{
  /** Pill and page title. Screen B appends the dictionary name the way legacy retitles the window. */
  public title: string = 'Dictionary Maintenance';
  public functionCode: MidasFunctions;

  public screen: DictMaintScreen = 'dictionaries';

  /** Screen A. `dictionaryFilter` is the lookup text; blank or '/' both mean "everything" ('?'). */
  public dictionaryFilter: string = '';
  public dictionaryColumns: ListColumn[] = [];
  public dictionaryRows: TermListRow[] = [];
  public dictionaryPaging: ListPaging = this.emptyPaging();
  public selectedDictionaryOID: number = 0;
  /** p-table's single-selection binding. The OID above is what the rest of the screen reads. */
  public selectedDictionaryRow: TermListRow = null;

  /** The chosen dictionary. Everything downstream keys off DictNum, FilemanNum and MaximumCodeLength. */
  public dictDefn: DictDefn;

  /** Versioned dictionaries (Versions_514) are refused rather than saved through the wrong contract. */
  public isVersioned: boolean = false;

  /** DictionaryAddOrEdit permission for the chosen dictionary — gates Add Term only. */
  public canAddOrEdit: boolean = false;

  /** Screen B. */
  public termFilter: string = '';
  public termColumns: ListColumn[] = [];
  public termRows: TermListRow[] = [];
  public termPaging: ListPaging = this.emptyPaging();
  public selectedTermOID: number = 0;
  public selectedTermRow: TermListRow = null;
  public displayOptionIndex: number = 0;
  public readonly displayOptions = DICT_MAINT_DISPLAY_OPTIONS;

  /** Screen C. */
  public payload: DictMaint;
  public isNew: boolean = false;

  /** In-flight flag for the local `app-loader`; `LoaderService` is interceptor-only and has no show(). */
  public isLoading: boolean = false;

  /** The lock returned by DictMaintGet. Held here because the parent owns every exit path. */
  private lockID: number = 0;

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

    // CF-030: a system-level function must drop any patient the previous pill left in the service,
    // or the header keeps showing a patient banner this form has no context for. First, before any
    // load, so an early return cannot skip it.
    this.patientService.clearPatient();

    const moduleFunction = CMFunctionsTree.DictionaryMaintenance;
    const pillKey = moduleFunction.GetPillKey(this.functionCode, 0);
    const routeParams = moduleFunction.GetRouteParams(moduleFunction.DefaultRoute, this.functionCode, 0);

    const foundPill = this.getOrInitializePill({
      Name: this.title,
      Description: this.title,
      Route: routeParams.join(''),
      componentKey: pillKey,
    });

    // CF-005: the subscription goes on both branches. Wiring it only for a fresh pill leaves a
    // restored pill unable to close itself.
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm();
      }
    });

    if (foundPill) {
      const storedData = this.getStoredData();
      if (storedData?.DictionaryOID) {
        this.restoreFromStorage(storedData);
        return;
      }
    }

    this.loadDictionaries();
  }

  /* ----------------------------------------------------------------------------------------------
   * Screen A — the Dictionary Directory picker.
   * -------------------------------------------------------------------------------------------- */

  /**
   * loadDictionaries runs the Dictionary Directory lookup.
   *
   * `DictMaintCheckDictionary` is the filter legacy uses, and it is what keeps the list to the
   * dictionaries this user may maintain — the list is not filtered client-side.
   */
  public loadDictionaries(): void {
    const parameters: DictLookupParameters = {
      DisplayFields: DictDisplayFields.NameCode,
      Filter: DictFilter.DictMaintCheckDictionary,
      // Legacy seeds the lookup with "?" — blank and "/" both mean "list everything".
      Input: this.lookupInput(this.dictionaryFilter),
      MaxToReturn: 9999,
      PageSize: 100,
    };

    this.isLoading = true;
    this.subSink.sink = this.dictionaryService.getDictionary(Dictionary.MidsDictDirectory0, parameters).subscribe({
      next: (response: DictLookupResults) => {
        this.isLoading = false;
        this.dictionaryColumns = this.buildColumns(response);
        this.dictionaryRows = this.buildRows(response);
        this.dictionaryPaging = this.readPaging(response);
        this.selectedDictionaryOID = 0;
        this.selectedDictionaryRow = null;
      },
      error: () => {
        this.isLoading = false;
        this.dictionaryRows = [];
        this.toastService.genericToast('Dictionary list unavailable', 'The dictionary list could not be loaded', 'error');
      },
    });
  }

  /** Row click on Screen A only selects; opening is an explicit action, as in legacy. */
  public onDictionaryRowSelect(row: TermListRow): void {
    this.selectedDictionaryOID = row?.OID ?? 0;
  }

  /**
   * openDictionary resolves the chosen row into a DictDefn and moves to Screen B.
   *
   * The order matters and mirrors legacy: resolve the definition, warn about an interface dictionary
   * (default No, and No leaves the user on Screen A), then confirm the dictionary is actually
   * generically editable before showing any terms.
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
          this.showMessage('Dictionary Maintenance', 'This dictionary could not be read.');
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
              this.acceptDictionary(definition);
            } else {
              // Legacy resets the picker rather than leaving the rejected dictionary selected.
              this.selectedDictionaryOID = 0;
        this.selectedDictionaryRow = null;
            }
          });
          return;
        }

        this.acceptDictionary(definition);
      },
      error: () => {
        this.isLoading = false;
        this.toastService.genericToast('Dictionary Maintenance', 'This dictionary could not be read', 'error');
      },
    });
  }

  /**
   * acceptDictionary runs the generic-editing gate, then the versioned check and the Add permission.
   *
   * The gate is legacy `ShowResults`' `Fields Is Nothing OrElse Fields.Length < 2` test, run against
   * the field definition (`DictMaintGet` with OID 0). Legacy's own copy of this guard is **dead code**
   * — `ShowResults` sets `mbSkipGenericEditingCheck = True` on the line before it tests the flag for
   * `False` — but it is run here on purpose: a dictionary with no generic field definition would
   * otherwise reach Screen C and render an empty form.
   */
  private acceptDictionary(definition: DictDefn): void {
    const dictionary = definition.DictNum;
    const fileManNo = this.fileManNoFor(definition);

    this.isLoading = true;
    this.subSink.sink = this.dictionaryService.dictMaintGet(dictionary, 0, fileManNo).subscribe({
      next: (definitionPayload: DictMaint) => {
        this.isLoading = false;

        if (!definitionPayload?.Fields || definitionPayload.Fields.length < DYNAMIC_FIELD_START_INDEX) {
          // Verbatim legacy text, and legacy stays on the dictionary list rather than advancing.
          this.showMessage('Dictionary Maintenance', `${definition.Name} is not defined for generic editing.`);
          this.selectedDictionaryOID = 0;
        this.selectedDictionaryRow = null;
          return;
        }

        // The definition fetch takes no lock (OID 0), so there is nothing to release here.
        this.dictDefn = definition;
        this.title = `Dictionary Maintenance - ${definition.Name}`;
        this.updateMyFooter({ description: this.title });
        this.checkVersioned(definition);
        this.checkAddPermission(dictionary);
        this.screen = 'terms';
        this.termFilter = '';
        this.displayOptionIndex = 0;
        this.loadTerms();
      },
      error: () => {
        this.isLoading = false;
        this.toastService.genericToast(
          'Dictionary Maintenance',
          'The dictionary definition could not be read',
          'error'
        );
      },
    });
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
   */
  public loadTerms(): void {
    if (!this.dictDefn) {
      return;
    }

    const parameters: DictLookupParameters = {
      DisplayFields: DictDisplayFields.NameCode,
      Filter: this.displayOptionIndex === 1 ? DictFilter.DictMaintInactiveOnly : DictFilter.DefaultValue,
      Input: this.lookupInput(this.termFilter),
      LookupID: this.lookupID(),
      MaxToReturn: 9999,
      PageSize: 100,
      ShowDeactivatedTerms: this.displayOptionIndex !== 0,
    };

    const searched = !!this.termFilter?.trim();

    this.isLoading = true;
    this.subSink.sink = this.dictionaryService.getDictionary(this.dictDefn.DictNum, parameters).subscribe({
      next: (response: DictLookupResults) => {
        this.isLoading = false;
        this.termColumns = this.buildColumns(response);
        this.termRows = this.buildRows(response);
        this.termPaging = this.readPaging(response);
        this.selectedTermOID = 0;
        this.selectedTermRow = null;

        // Legacy opens a single direct hit rather than making the user select it. Only on a typed
        // search — a filter change or a page turn that happens to return one row must not navigate.
        if (searched && this.termRows.length === 1) {
          this.editTerm(this.termRows[0].OID);
        }
      },
      error: () => {
        this.isLoading = false;
        this.termRows = [];
        this.toastService.genericToast('Term list unavailable', 'The term list could not be loaded', 'error');
      },
    });
  }

  /** onDisplayOptionChange reloads from the first page: the filter changes the result set. */
  public onDisplayOptionChange(event: CustomEvent): void {
    const value = (event?.detail ?? '0') as string;
    this.displayOptionIndex = Number(value) || 0;
    this.loadTerms();
  }

  public onTermRowSelect(row: TermListRow): void {
    this.selectedTermOID = row?.OID ?? 0;
  }

  /** Select is disabled with no rows — legacy's `grdItems.RowCount = 1` (header only) test. */
  public get selectDisabled(): boolean {
    return !this.termRows.length || !this.selectedTermOID;
  }

  /**
   * pageTerms turns a page using the WorkID the lookup returned.
   *
   * Direction availability comes from `PreviousExists`/`NextExists` on the response and never from a
   * computed page count: the lookup streams and the total is not known up front.
   */
  public pageTerms(action: 'next' | 'previous'): void {
    const paging = this.termPaging;
    if (!paging.WorkID || (action === 'next' && !paging.NextExists) || (action === 'previous' && !paging.PreviousExists)) {
      return;
    }

    const target = action === 'next' ? paging.CurrentPage + 1 : paging.CurrentPage - 1;

    this.isLoading = true;
    this.subSink.sink = this.dictionaryService.getBatch(action, paging.WorkID, target).subscribe({
      next: (response: DictLookupResults) => {
        this.isLoading = false;
        this.termRows = this.buildRows(response);
        this.termPaging = this.readPaging(response);
        this.selectedTermOID = 0;
        this.selectedTermRow = null;
      },
      error: () => {
        this.isLoading = false;
        this.toastService.genericToast('Term list unavailable', 'That page could not be loaded', 'error');
      },
    });
  }

  /** pageDictionaries is the same contract for the Screen A list. */
  public pageDictionaries(action: 'next' | 'previous'): void {
    const paging = this.dictionaryPaging;
    if (!paging.WorkID || (action === 'next' && !paging.NextExists) || (action === 'previous' && !paging.PreviousExists)) {
      return;
    }

    const target = action === 'next' ? paging.CurrentPage + 1 : paging.CurrentPage - 1;

    this.isLoading = true;
    this.subSink.sink = this.dictionaryService.getBatch(action, paging.WorkID, target).subscribe({
      next: (response: DictLookupResults) => {
        this.isLoading = false;
        this.dictionaryRows = this.buildRows(response);
        this.dictionaryPaging = this.readPaging(response);
        this.selectedDictionaryOID = 0;
        this.selectedDictionaryRow = null;
      },
      error: () => {
        this.isLoading = false;
        this.toastService.genericToast('Dictionary list unavailable', 'That page could not be loaded', 'error');
      },
    });
  }

  /** backToDictionaries returns to Screen A and forgets the dictionary. */
  public backToDictionaries(): void {
    this.releaseLock();
    this.dictDefn = null;
    this.isVersioned = false;
    this.canAddOrEdit = false;
    this.termRows = [];
    this.termColumns = [];
    this.termFilter = '';
    this.selectedTermOID = 0;
    this.title = 'Dictionary Maintenance';
    this.updateMyFooter({ description: this.title });
    this.screen = 'dictionaries';
    this.loadDictionaries();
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

  public addTerm(): void {
    this.openTerm(0, true);
  }

  public editTerm(oid: number = this.selectedTermOID): void {
    if (!oid) {
      return;
    }
    this.openTerm(oid, false);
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
    this.screen = 'terms';
    this.loadTerms();
  }

  public onTermCancelled(): void {
    this.releaseLock();
    this.payload = null;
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
      PageNumber: this.termPaging?.CurrentPage ?? 0,
      WorkID: this.termPaging?.WorkID ?? 0,
      TermOID: this.selectedTermOID ?? 0,
    };
  }

  /**
   * restoreFromStorage rebuilds the state a restored pill left behind.
   *
   * The dictionary definition and the term payload are re-fetched rather than serialised: a stored
   * `DictMaint` would carry a stale lock id and a stale field definition, and the lock has to be
   * re-taken to be valid anyway.
   */
  private restoreFromStorage(storedData: DictionaryMaintenanceStorageEntity): void {
    this.title = storedData.Title ?? this.title;
    this.dictionaryFilter = storedData.DictionaryFilter ?? '';
    this.termFilter = storedData.TermFilter ?? '';
    this.displayOptionIndex = storedData.DisplayOptionIndex ?? 0;

    this.isLoading = true;
    this.subSink.sink = this.dictionaryService.getDictionaryDefinitionByOID(storedData.DictionaryOID).subscribe({
      next: (definition: DictDefn) => {
        this.isLoading = false;
        if (!definition) {
          this.loadDictionaries();
          return;
        }

        this.dictDefn = definition;
        this.checkVersioned(definition);
        this.checkAddPermission(definition.DictNum);
        this.screen = 'terms';
        this.loadTerms();

        // A term the user was editing is reopened, which re-takes the lock — the stored one is gone.
        if (storedData.Screen === 'term' && storedData.TermOID) {
          this.openTerm(storedData.TermOID, false);
        }
      },
      error: () => {
        this.isLoading = false;
        this.loadDictionaries();
      },
    });
  }

  override ngOnDestroy(): void {
    this.releaseLock();
    this.saveDataToSessionStorage();
    super.ngOnDestroy();
  }

  /* ----------------------------------------------------------------------------------------------
   * Shared list helpers. Both grids are server-column-driven, so nothing below names a column.
   * -------------------------------------------------------------------------------------------- */

  /**
   * buildColumns takes the column set from the response.
   *
   * Widths come from `ColumnWidths` when the server sends usable ones; legacy's own 9999 sentinel
   * means "no width", and its Description column takes the remaining space.
   */
  private buildColumns(response: DictLookupResults): ListColumn[] {
    const headers = response?.ColumnHeaders ?? [];
    const widths = response?.ColumnWidths ?? [];

    return headers.map((header, index) => ({
      header,
      field: index,
      width: widths[index] && widths[index] < 9999 ? widths[index] : null,
    }));
  }

  /**
   * buildRows flattens the lookup result into positional cells.
   *
   * Rows arrive at `Results.Dict`, keyed by the **raw** column header, with the OID alongside. Cells
   * stay positional and parallel to `ColumnHeaders` because the column set is per-dictionary — naming
   * them would mean assuming a column that a given dictionary may not have.
   */
  private buildRows(response: DictLookupResults): TermListRow[] {
    const headers = response?.ColumnHeaders ?? [];
    const entries = (response?.Results?.Dict ?? []) as Record<string, string>[];
    const descriptionIndex = this.descriptionColumnIndex(headers);

    return entries.map((entry) => {
      const cells = headers.map((header) => String(entry?.[header] ?? ''));

      return {
        OID: Number(entry?.OID ?? 0),
        cells,
        // Legacy tests InStr(sDesc, "@") > 0 — anywhere in the text, not only at the end.
        isActive: !(cells[descriptionIndex] ?? '').includes(INACTIVE_MARKER),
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
