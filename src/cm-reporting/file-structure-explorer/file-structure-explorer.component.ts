import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { LoaderComponent } from 'src/cm-app/app/ui/spinner/loader.component';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictTermItem } from 'src/cm-core/controls/commondictionary.component';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  FileStructureDataSourceItem,
  FileStructureExplorerState,
  FileStructureRowVm,
} from 'src/cm-model/file-structure-explorer';
import { closePillEventData, OpenitemsService } from 'src/cm-services/app/openitems.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { FileStructureExplorerService } from 'src/cm-services/reporting/file-structure-explorer.service';
import { FseStructureTableComponent } from './structure-table/fse-structure-table.component';
import { FileStructureExplorerTestIds } from './file-structure-explorer.testids';

/**
 * SQL Reporting → File Structure Explorer. Read-only schema-metadata viewer; the migration of
 * `grc-cm-application-midasplus` `FileStructureExplorer.vb`.
 *
 * The form has no `FormGroup`, no save, no record lock (`FeatureLevel.System`) and no User Fields —
 * only the pill lifecycle `OpenComponent` provides.
 */
@Component({
  selector: 'cm-app-file-structure-explorer',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  // OnPush per the repo standard. Safe alongside `cm-dictionarylocal` because that control detaches
  // its own view in its constructor (`dictionarylocal.component.ts:356`) and re-renders itself from
  // `ngAfterViewChecked` (`:359`) — it never depends on this host's strategy. All state here is
  // signals, and the async subscribe paths call `cdr.markForCheck()`.
  // CmCoreModule (not the component directly) because DictionaryLocalComponent is standalone: false.
  imports: [CommonModule, FormsModule, CmCoreModule, LoaderComponent, FseStructureTableComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './file-structure-explorer.component.html',
  styleUrl: './file-structure-explorer.component.scss',
})
export class FileStructureExplorerComponent
  extends OpenComponent<FileStructureExplorerState>
  implements OnInit, OnDestroy
{
  readonly testIds: Readonly<Record<string, string>> = FileStructureExplorerTestIds;


  /**
   * No `#define` for File Structure Explorer exists in `Midas.WebAPI/wwwroot/help/CareMgmt.h` —
   * the only Reporting topic there is `DataVision_Navigator 1104`. `HelpService.navigatetoHelpDoc`
   * opens the help *index* when the topic is falsy and would 404 on an invented one, so the topic
   * stays empty until the Help Documentation team publishes one. See the task file's open questions.
   */
  private static readonly HelpTopic = '';

  /**
   * Search selectors for the Data Source dictionary modal. File Structure data sources have no
   * codes (only DisplayName), so only 'Description' search is offered — legacy shows the same
   * result list whether you search by Code or Description, but searching by Code on an empty
   * field always returns zero results. Hide the Code option to prevent user confusion.
   */
  readonly dataSourceSearchSelectors = ['Description'];

  private route = inject(ActivatedRoute);
  private fseService = inject(FileStructureExplorerService);
  private helpService = inject(HelpService);
  private patientService = inject(PatientService);
  private commonPropertiesService = inject(CommonPropertiesService);
  private cdr = inject(ChangeDetectorRef);

  /** CPT copyright notice shown at the bottom of the page. */
  cptCopyright$ = this.commonPropertiesService?.getModuleCPTCopyrightNotice();

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService = null,
    sessionStorage: SessionStorageService = new SessionStorageService()
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);
  }

  functionCode = 'FSE';

  /** designer.vb:296-297 — Modules checked, Dictionaries unchecked, on load. */
  includeModules = signal(true);
  includeDictionaries = signal(false);

  dataSources = signal<FileStructureDataSourceItem[]>([]);
  // Starts as `{}`, matching every other host of this control
  // (`favoritelookup.component.ts:29`, `worklist-config.component.ts:160`); the real option list
  // arrives from `loadDataSources()`.
  pickerData = signal<DictLookupAndLookupResults>({} as DictLookupAndLookupResults);
  selectedDataSource: DictTermItem = null;

  /** The checkbox most recently CHECKED by the user (a false→true transition only — unchecking a
   * box never changes this). Defaults to `'modules'`, matching its checked-by-default state
   * (designer.vb:296-297): before any user interaction it is the only box that could plausibly be
   * "last checked". Used only to disambiguate `determineSelectionOwner()` when BOTH boxes are
   * checked at pick time — see there. */
  private lastChecked: 'modules' | 'dictionaries' = 'modules';

  /** Which single box "owns" the CURRENT selection — set at pick time (`onDataSourceChanged`/
   * `restoreState`) and read by `clearSelectionIfUncovered()`. Exactly one box owns a selection, even
   * when both are checked at pick time: if only Modules is checked, Modules owns it; if only
   * Dictionaries is checked, Dictionaries owns it; if BOTH are checked, ownership is ambiguous from
   * the checkbox state alone, so it falls to whichever was checked LAST — the same tie-break the
   * reported bug needed (Module checked, then Dictionaries also checked, pick a record: unchecking
   * Modules is a no-op, unchecking Dictionaries — the one that "closed" the combination — clears). */
  private selectionOwner: 'modules' | 'dictionaries' | null = null;

  structureTitle = signal('');
  rows = signal<FileStructureRowVm[]>([]);
  collapsedPaths = signal<string[]>([]);
  isLoading = signal(false);
  errorMessage = signal('');

  /** The `OIDhistory` / `CurrentI` analogue (FileStructureExplorer.vb:25, :206-230). `MaxI` /
   * Forward are dropped — the redesign replaces the Back/Forward pair with a single Back control
   * (D-10/D-11), so nothing here reads past `cursor`. */
  private history = signal<string[]>([]);
  private historyTitles = signal<string[]>([]);
  private cursor = signal(-1);

  /** Legacy `CurrentI > 1` (:266-270). */
  readonly canGoBack = computed(() => this.cursor() > 0);
  /** The previous step's listing title — what Back's label reads, per the redesign (single
   * breadcrumb-style control, not an icon pair). */
  readonly backLabel = computed(() => (this.canGoBack() ? this.historyTitles()[this.cursor() - 1] ?? '' : ''));
  /** D-14 — legacy gating (`:262`) kept even though the design draws Download always enabled. */
  readonly canDownload = computed(() => this.rows().length > 0);
  readonly hasError = computed(() => !this.isLoading() && !!this.errorMessage());
  readonly showEmpty = computed(() => !this.isLoading() && !this.errorMessage() && this.rows().length === 0);

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') ?? this.functionCode;
    // Clear any patient context carried over from a prior page so the patient banner doesn't appear.
    this.patientService.clearPatient();

    const foundPill = this.getOrInitializePill({
      Name: 'File Structure Explorer',
      Description: '',
      Route: `/reporting/file-structure-explorer/${this.functionCode}`,
      componentKey: `FSE|${this.functionCode}|0|0`,
    });

    if (foundPill) {
      const stored = this.getStoredData();
      if (stored) {
        this.restoreState(stored);
        // CF-005 — the pill-close subscription must be wired on BOTH branches, or closing a
        // restored pill leaves the component mounted.
        this.subscribeToPillClose();
        return;
      }
    }

    this.subscribeToPillClose();
    this.loadDataSources();
  }

  override ngOnDestroy(): void {
    this.saveDataToSessionStorage();
    super.ngOnDestroy();
  }

  /** Re-reads the picker options. Legacy DictLookupFSELookup() (:112-132) — both flags false yields
   * an empty picker, not "all". Never itself touches the current selection — see
   * `clearSelectionIfUncovered()`, called separately by the checkbox handlers below, since the
   * option-list refresh and the selection-coverage check are independent concerns (a Dictionaries
   * refresh must never reconcile a Module-sourced selection at all, not even by coincidentally
   * matching its OID against the new Dictionaries-only list). */
  loadDataSources(): void {
    // Deliberately does NOT raise `isLoading`. Legacy populates the picker lazily inside the "..."
    // lookup and shows no wait state on load (FileStructureExplorer.vb:112-132) — the loader is
    // reserved for the structure fetch, which is the only slow call.
    this.subSink.sink = this.fseService
      .getDataSources(this.includeModules(), this.includeDictionaries())
      .subscribe((items) => {
        this.dataSources.set(items);
        this.pickerData.set(this.fseService.toDictLookupResults(items));
        this.cdr.markForCheck();
      });
  }

  /** Checking Modules never clears anything and always records it as `lastChecked`. Unchecking it
   * only clears the selection if Modules is the current `selectionOwner`. */
  onIncludeModulesChange(event: Event | CustomEvent | boolean): void {
    const isChecked = this.readCheckboxValue(event);
    this.includeModules.set(isChecked);
    if (isChecked) {
      this.lastChecked = 'modules';
    }
    this.loadDataSources();
    this.clearSelectionIfUncovered();
  }

  /** See `onIncludeModulesChange` — same ownership rule, other box. */
  onIncludeDictionariesChange(event: Event | CustomEvent | boolean): void {
    const isChecked = this.readCheckboxValue(event);
    this.includeDictionaries.set(isChecked);
    if (isChecked) {
      this.lastChecked = 'dictionaries';
    }
    this.loadDataSources();
    this.clearSelectionIfUncovered();
  }

  /** Exactly one box owns a selection — see `selectionOwner`'s own doc comment for the tie-break
   * when both are checked at pick time. Only that owning box being unchecked clears anything;
   * the other box is free to toggle indefinitely with zero effect. */
  private determineSelectionOwner(): 'modules' | 'dictionaries' | null {
    const modulesChecked = this.includeModules();
    const dictionariesChecked = this.includeDictionaries();
    if (modulesChecked && dictionariesChecked) {
      return this.lastChecked;
    }
    if (modulesChecked) {
      return 'modules';
    }
    if (dictionariesChecked) {
      return 'dictionaries';
    }
    return null;
  }

  private clearSelectionIfUncovered(): void {
    if (!this.selectedDataSource?.OID) {
      return;
    }

    const stillCovered =
      this.selectionOwner === 'modules'
        ? this.includeModules()
        : this.selectionOwner === 'dictionaries'
          ? this.includeDictionaries()
          : false;
    if (!stillCovered) {
      this.clearSelectionAndListing();
    }
  }

  /** Blanks the grid AND the picker's input field — no loader, there is no server call to wait on.
   * `DictionaryLocalComponent.writeValue()` (dictionarylocal.component.ts:398-402) no-ops on a falsy
   * value — `selectedDataSource = null` would clear this component's own grid/rows but leave the
   * picker's displayed text exactly as it was. The truthy `{ OID: 0, Name: '', Code: null }` sentinel
   * passes that guard and lands in the `value` setter's own `OID === 0` branch (:305-307), which is
   * what actually resets `valueName` — same sentinel `onDataSourceChanged()`'s no-OID branch expects
   * on the way in. */
  private clearSelectionAndListing(): void {
    this.selectedDataSource = { OID: 0, Name: '', Code: null } as DictTermItem;
    this.selectionOwner = null;
    this.clearListing();
    this.saveDataToSessionStorage();
    this.cdr.markForCheck();
  }

  onDataSourceChanged(): void {
    const selected = this.selectedDataSource;

    // If OID is -1, this is a pointer navigation update to the display — not a picker selection.
    // Skip processing entirely (don't clear, don't load) and let the existing grid stay.
    if (selected?.OID === -1) {
      return;
    }

    // If OID is 0 or absent, the picker was cleared — clear the grid.
    if (!selected?.OID) {
      this.clearListing();
      this.saveDataToSessionStorage();
      return;
    }

    // Which box owns this selection — see `determineSelectionOwner()` and `clearSelectionIfUncovered()`.
    this.selectionOwner = this.determineSelectionOwner();

    // ClassName rides along as an extra column on the DictTerm (see the service's
    // toDictLookupResults); fall back to the in-memory list, then to the display name.
    const match = this.dataSources().find((item) => item.OID === Number(selected.OID));
    const className =
      (selected as DictTermItem & { ClassName?: string }).ClassName || match?.ClassName || selected.Name || '';

    // A fresh picker selection starts a NEW drill-down chain, not a continuation of the last one —
    // otherwise Back would offer to return to a class the user never navigated FROM in this chain.
    // Clearing history first means `openClass`'s push below lands at cursor 0, so `canGoBack()` is
    // false and the Back control stays hidden until the user actually drills into a pointer.
    this.history.set([]);
    this.historyTitles.set([]);
    this.cursor.set(-1);

    // Picker path — OID is non-zero, so the server re-resolves the true class name exactly as
    // legacy OpenInWebBrowser() does at :233-251.
    this.openClass(Number(selected.OID), className, true);
  }

  /** Pointer drill-down. Legacy wbFSE_Navigating() (:157-181) passes OID 0 and the target name. */
  onPointerSelected(className: string): void {
    if (className) {
      this.openClass(0, className, true);
    }
  }

  /** Legacy tbtnBack (:490-502): moves the cursor and reloads WITHOUT pushing (`openOID = False`).
   * Forward is dropped per the redesign (D-10/D-11) — there is no equivalent to restore. */
  back(): void {
    if (!this.canGoBack()) {
      return;
    }
    this.cursor.update((c) => c - 1);
    this.openClass(0, this.history()[this.cursor()], false);
  }

  onCollapsedChanged(paths: string[]): void {
    this.collapsedPaths.set(paths);
    this.saveDataToSessionStorage();
  }

  /** Legacy tbtnSave (:460-488) wrote `wbFSE.DocumentText` to a `.htm` file through a
   * SaveFileDialog. The browser has no equivalent, so the same HTML is built client-side and
   * delivered as a blob download (divergence D-2). */
  download(): void {
    if (!this.canDownload()) {
      return;
    }

    // Named after the listing actually being downloaded, not the picker: after a pointer drill-down
    // or a Back/Forward step the picker still shows the original data source (as legacy's combo does),
    // so `selectedDataSource.Name` would put the wrong class name on the file. Legacy defaulted the
    // SaveFileDialog name from the document title too (:460-488).
    //
    // Legacy's SaveFileDialog will happily write a name containing spaces to disk — a Windows file
    // name simply allows them. A browser has no equivalent, and every `file://` address bar
    // percent-encodes a space as `%20` when it displays the saved path, which reads as a broken name.
    // Stripping spaces here keeps the downloaded file name clean everywhere it's shown.
    const rawName = this.structureTitle() || this.selectedDataSource?.Name || 'FileStructure';
    const fileName = `${rawName.replace(/\s+/g, '')}.HTM`;
    void Utilities.exportTextDelimitedFile(this.buildDownloadHtml(), fileName);
  }

  /** Closes the pill — the same path the pill "X" takes. There is no lock to release
   * (FeatureLevel.System ⇒ lockCheckID = 1) and nothing to save. */
  close(): void {
    const returnRoute = this.getReturnRoute();
    this.purgeSelf();
    void this.router.navigate([returnRoute]);
  }

  loadHelpDocument(): void {
    // Falsy topic ⇒ HelpService opens the help index rather than a 404'ing deep link.
    this.helpService.loadHelpDocument(FileStructureExplorerComponent.HelpTopic);
  }

  retry(): void {
    const className = this.history()[this.cursor()];
    if (className) {
      this.openClass(0, className, false);
    } else {
      this.loadDataSources();
    }
  }

  protected getDataToStore(): FileStructureExplorerState {
    return {
      includeModules: this.includeModules(),
      includeDictionaries: this.includeDictionaries(),
      selectedClassName: this.history()[this.cursor()],
      selectedDisplayName: this.selectedDataSource?.Name,
      title: this.structureTitle(),
      rows: this.rows(),
      history: this.history(),
      historyTitles: this.historyTitles(),
      historyCursor: this.cursor(),
      collapsedPaths: this.collapsedPaths(),
    };
  }

  private restoreState(state: FileStructureExplorerState): void {
    this.includeModules.set(state.includeModules ?? true);
    this.includeDictionaries.set(state.includeDictionaries ?? false);
    this.structureTitle.set(state.title ?? '');
    this.rows.set(state.rows ?? []);
    this.collapsedPaths.set(state.collapsedPaths ?? []);
    this.history.set(state.history ?? []);
    this.historyTitles.set(state.historyTitles ?? []);
    this.cursor.set(state.historyCursor ?? -1);

    // The option list is not persisted (it can be large and is cheap to re-read); re-fetch it and
    // re-seat the picker's displayed value afterwards.
    this.subSink.sink = this.fseService
      .getDataSources(this.includeModules(), this.includeDictionaries())
      .subscribe((items) => {
        this.dataSources.set(items);
        this.pickerData.set(this.fseService.toDictLookupResults(items));
        if (state.selectedDisplayName) {
          const match = items.find((item) => item.DisplayName === state.selectedDisplayName);
          if (match) {
            this.selectedDataSource = { OID: match.OID, Name: match.DisplayName, Code: null };
            // Restoring re-seats the selection under whatever coverage the pill was persisted
            // with — same rule as a fresh pick, just sourced from the restored flags. There is no
            // persisted `lastChecked` to fall back on for the both-checked tie-break case, but that
            // is a reasonable default: `determineSelectionOwner()` resolves to `lastChecked`'s
            // current value (`'modules'` unless a checkbox interaction already happened before the
            // restore completed — an edge case not worth persisting a whole extra field for).
            this.selectionOwner = this.determineSelectionOwner();
          } else {
            // A pointer drill-down target is not in the root list, so keep the display-only
            // sentinel instead of leaving the picker blank.
            this.selectedDataSource = { OID: -1, Name: state.selectedDisplayName, Code: null };
          }
        }
        this.cdr.markForCheck();
      });
  }

  private openClass(oid: number, className: string, pushHistory: boolean): void {
    if (!className) {
      return;
    }

    this.isLoading.set(true);
    this.subSink.sink = this.fseService.getStructure(oid, className).subscribe((result) => {
      this.isLoading.set(false);
      this.errorMessage.set(result.ErrorMessage ?? '');

      if (result.ErrorMessage) {
        this.structureTitle.set('');
        this.rows.set([]);
      } else {
        this.structureTitle.set(result.Title);
        this.rows.set(result.Rows);
        this.collapsedPaths.set([]);

        // Update the picker input field to reflect the current class being viewed — but ONLY when
        // navigating via pointer links (oid === 0, onPointerSelected / back), NOT when loading from
        // a picker selection (oid !== 0, onDataSourceChanged). Use OID -1 as a sentinel for "pointer
        // navigation" — it displays the Title in the input field without triggering onDataSourceChanged
        // when the dictionary control processes it (since the guard above rejects OID <= 0).
        if (oid === 0 && this.selectedDataSource) {
          this.selectedDataSource = { OID: -1, Name: result.Title, Code: null };
        }

        if (pushHistory) {
          // Drilling from mid-history truncates the forward tail — what browser history does, and
          // the web equivalent of legacy shifting a slot into OIDhistory (:216-230). Titles are
          // pushed in lockstep so Back's label always reads the step it's about to return to.
          const next = [...this.history().slice(0, this.cursor() + 1), result.ClassName];
          const nextTitles = [...this.historyTitles().slice(0, this.cursor() + 1), result.Title];
          this.history.set(next);
          this.historyTitles.set(nextTitles);
          this.cursor.set(next.length - 1);
        }
      }

      this.saveDataToSessionStorage();
      this.cdr.markForCheck();
    });
  }

  private clearListing(): void {
    this.structureTitle.set('');
    this.rows.set([]);
    this.collapsedPaths.set([]);
    this.errorMessage.set('');
    this.history.set([]);
    this.historyTitles.set([]);
    this.cursor.set(-1);
  }

  /** Rebuilds legacy's HTML document (ResultFile(), :288-405) for the download only, including its
   * "grid" look — no table border, per-row `border-bottom` rules instead, a centered title, and
   * blue Times New Roman headers. The rendered listing is a component tree; this string never
   * reaches the DOM (divergence D-1). A plain `<table border>` was an earlier approximation that
   * read as a fully-ruled spreadsheet next to legacy's horizontal-rule-only layout. */
  private buildDownloadHtml(): string {
    const escape = (value: string): string =>
      (value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const cellStyle =
      'border-bottom:1px solid black;text-align:left;white-space:wrap;font-size:14px;font-family:\'Times New Roman\';';
    const boldCellStyle = `${cellStyle}font-weight:bold;`;
    const pointerCellStyle = `${cellStyle}color:#007b8a;text-decoration:underline;cursor:pointer;`;

    const bodyRows = this.rows()
      .map((row) => {
        const indent = '&#160;'.repeat(row.IndentLevel * 6);
        const name = escape(row.ReporTrackObjectName);
        const sql = escape(row.SqlObjectName);
        const style = row.IsPointer ? pointerCellStyle : row.IsClass ? boldCellStyle : cellStyle;
        const title = row.PointerTooltip ? ` title="${escape(row.PointerTooltip)}"` : '';
        return (
          `<tr><td width="50%" style="${style}"${title}>${indent}${name}</td>` +
          `<td width="50%" style="${style}">${sql}</td></tr>`
        );
      })
      .join('\n');

    return [
      // Legacy's own doctype (`:309-310`) — without it the browser renders in quirks mode, which
      // gives block elements like `<h2>`/`<div>` different default top margins than legacy's own
      // rendering and shows up as extra padding above the title.
      '<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.1//EN" "http://www.w3.org/TR/xhtml11/DTD/xhtml11.dtd">',
      '<html xmlns="http://www.w3.org/1999/xhtml">',
      `<head><title>${escape(this.structureTitle())}</title></head>`,
      '<body>',
      '<div>',
      `<center><h2>${escape(this.structureTitle())}</h2></center>`,
      '<table width="100%" cellpadding="0" cellspacing="0">',
      '<tr><td colspan="3" style="text-align:center"><hr size="2" color="black" width="100%"></td></tr>',
      // Legacy's own style string is `color=blue`, not `color:blue` — an invalid CSS declaration
      // that every real browser silently drops, so the header renders in the inherited black
      // (screenshot-verified). Not repeated here.
      '<tr>' +
        '<td width="50%" style="font-size:14px;font-weight:bold;font-family:\'Times New Roman\';">ReporTrack Object Name</td>' +
        '<td width="50%" style="font-size:14px;font-weight:bold;font-family:\'Times New Roman\';">SQL Object Name</td>' +
        '</tr>',
      '<tr><td colspan="3" style="text-align:center"><hr size="2" color="black" width="100%"></td></tr>',
      bodyRows,
      '</table>',
      '</div>',
      '</body>',
      '</html>',
    ].join('\n');
  }

  private subscribeToPillClose(): void {
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.purgeSelf();
        void this.router.navigate([this.getReturnRoute()]);
      }
    });
  }

  /** `sympl-check-box` emits its state as a CustomEvent detail; accept a plain boolean too. */
  private readCheckboxValue(event: Event | CustomEvent | boolean): boolean {
    if (typeof event === 'boolean') {
      return event;
    }
    const detail = (event as CustomEvent)?.detail;
    if (typeof detail === 'boolean') {
      return detail;
    }
    if (typeof detail === 'string') {
      return detail === 'true';
    }
    const target = (event as Event)?.target as HTMLInputElement;
    return !!target?.checked;
  }
}
