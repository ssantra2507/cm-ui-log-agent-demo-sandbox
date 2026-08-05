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
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { FileStructureExplorerService } from 'src/cm-services/reporting/file-structure-explorer.service';
import { FseStructureTableComponent } from './structure-table/fse-structure-table.component';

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
  /**
   * No `#define` for File Structure Explorer exists in `Midas.WebAPI/wwwroot/help/CareMgmt.h` —
   * the only Reporting topic there is `DataVision_Navigator 1104`. `HelpService.navigatetoHelpDoc`
   * opens the help *index* when the topic is falsy and would 404 on an invented one, so the topic
   * stays empty until the Help Documentation team publishes one. See the task file's open questions.
   */
  private static readonly HelpTopic = '';

  private route = inject(ActivatedRoute);
  private fseService = inject(FileStructureExplorerService);
  private helpService = inject(HelpService);
  private cdr = inject(ChangeDetectorRef);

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

  structureTitle = signal('');
  rows = signal<FileStructureRowVm[]>([]);
  collapsedPaths = signal<string[]>([]);
  isLoading = signal(false);
  errorMessage = signal('');

  /** The `OIDhistory` / `CurrentI` / `MaxI` analogue (FileStructureExplorer.vb:25, :206-230). */
  private history = signal<string[]>([]);
  private cursor = signal(-1);

  /** Legacy `CurrentI > 1` (:266-270). */
  readonly canGoBack = computed(() => this.cursor() > 0);
  /** Legacy `CurrentI < MaxI` (:272-276). */
  readonly canGoForward = computed(() => this.cursor() < this.history().length - 1);
  /** D-14 — legacy gating (`:262`) kept even though the design draws Download always enabled. */
  readonly canDownload = computed(() => this.rows().length > 0);
  readonly hasError = computed(() => !this.isLoading() && !!this.errorMessage());
  readonly showEmpty = computed(() => !this.isLoading() && !this.errorMessage() && this.rows().length === 0);

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') ?? 'FSE';

    const foundPill = this.getOrInitializePill({
      Name: 'File Structure Explorer',
      Description: 'Explorer',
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
   * an empty picker, not "all". */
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

  onIncludeModulesChange(event: Event | CustomEvent | boolean): void {
    this.includeModules.set(this.readCheckboxValue(event));
    this.onFilterChanged();
  }

  onIncludeDictionariesChange(event: Event | CustomEvent | boolean): void {
    this.includeDictionaries.set(this.readCheckboxValue(event));
    this.onFilterChanged();
  }

  /** A checkbox change re-fetches the option list and clears the selection + listing
   * (FileStructureExplorer.vb:114-117). */
  private onFilterChanged(): void {
    this.selectedDataSource = null;
    this.clearListing();
    this.loadDataSources();
  }

  onDataSourceChanged(): void {
    const selected = this.selectedDataSource;
    if (!selected?.OID) {
      this.clearListing();
      this.saveDataToSessionStorage();
      return;
    }

    // ClassName rides along as an extra column on the DictTerm (see the service's
    // toDictLookupResults); fall back to the in-memory list, then to the display name.
    const match = this.dataSources().find((item) => item.OID === Number(selected.OID));
    const className =
      (selected as DictTermItem & { ClassName?: string }).ClassName || match?.ClassName || selected.Name || '';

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

  /** Legacy tbtnBack (:490-502): moves the cursor and reloads WITHOUT pushing (`openOID = False`). */
  back(): void {
    if (!this.canGoBack()) {
      return;
    }
    this.cursor.update((c) => c - 1);
    this.openClass(0, this.history()[this.cursor()], false);
  }

  /** Legacy tbtnForward (:504-518). */
  forward(): void {
    if (!this.canGoForward()) {
      return;
    }
    this.cursor.update((c) => c + 1);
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
    const fileName = `${this.structureTitle() || this.selectedDataSource?.Name || 'FileStructure'}.htm`;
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

        if (pushHistory) {
          // Drilling from mid-history truncates the forward tail — what browser history does, and
          // the web equivalent of legacy shifting a slot into OIDhistory (:216-230).
          const next = [...this.history().slice(0, this.cursor() + 1), result.ClassName];
          this.history.set(next);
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
    this.cursor.set(-1);
  }

  /** Rebuilds legacy's HTML document (ResultFile(), :288-405) for the download only. The rendered
   * listing is a component tree; this string never reaches the DOM (divergence D-1). */
  private buildDownloadHtml(): string {
    const escape = (value: string): string =>
      (value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const bodyRows = this.rows()
      .map((row) => {
        const indent = '&#160;'.repeat(row.IndentLevel * 6);
        const name = escape(row.ReporTrackObjectName);
        const sql = escape(row.SqlObjectName);
        const left = row.IsClass ? `<b>${indent}${name}</b>` : `${indent}${name}`;
        const right = row.IsClass ? `<b>${sql}</b>` : sql;
        const style = row.IsPointer ? ' style="color:#007b8a;text-decoration:underline;cursor:pointer;"' : '';
        return `<tr><td${style}>${left}</td><td${style}>${right}</td></tr>`;
      })
      .join('\n');

    return [
      '<html>',
      `<head><title>${escape(this.structureTitle())}</title></head>`,
      '<body>',
      `<h2>${escape(this.structureTitle())}</h2>`,
      '<table border="1" cellspacing="0" cellpadding="2">',
      '<tr><th align="left">ReporTrack Object Name</th><th align="left">SQL Object Name</th></tr>',
      bodyRows,
      '</table>',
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
