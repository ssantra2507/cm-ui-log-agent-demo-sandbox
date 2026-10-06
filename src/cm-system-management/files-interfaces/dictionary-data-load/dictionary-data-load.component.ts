import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, OnInit, Output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { TableModule } from 'primeng/table';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FileLoadDictionary, SystemManagerService } from 'src/cm-services/system-manager/system-manager.service';
import { FileLoadUploadModalComponent } from './upload-modal/file-load-upload-modal.component';

/**
 * Tab 1 — Dictionary Data Load (legacy `SystemManager/FileLoad.vb`, function code FLOAD).
 *
 * Legacy makes the user find the load specification through a DictLookup and then type a disk path.
 * Per the signed-off design (D-1/D-3/D-4) this lists every specification up front and puts the whole
 * load flow behind a per-row Upload action, with the specification pre-filled in the dialog. The data
 * model is untouched: the same ^MIDILD OID reaches the same server methods in the same order.
 *
 * There is deliberately no "Date Last Loaded" column (design decision D-2). It has no confirmed
 * source: the modern `FileLoadGetFilename` returns a bare String, unlike its sibling
 * `PatLoadGetFilename` which returns `{Filename, LastProcessDate}`, and deriving it from
 * `FileLoad_ProcessFile.ProcessDate` would report the last *preview*, not the last load.
 *
 * This tab is a plain standalone component, not a `MidasTabComponent`: that base class is
 * `standalone: false` and is built for the patient-worksheet tabsets. The parent shell owns the pill,
 * session storage and navigation; this component owns only its own list.
 */
@Component({
  selector: 'cm-dictionary-data-load',
  templateUrl: './dictionary-data-load.component.html',
  styleUrls: ['./dictionary-data-load.component.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, TableModule, TooltipModule, AlloyFormsModule, NgxSpinnerModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class DictionaryDataLoadComponent extends CleanUpComponent implements OnInit {
  /** Every ^MIDILD load specification. Read-only: this screen never edits a specification. */
  public dictionaries: FileLoadDictionary[] = [];

  /** Search filter for dictionary name. */
  public searchFilter: string = '';

  /** In-flight flag for p-table's own loading overlay; `LoaderService` is interceptor-only. */
  public isLoading: boolean = false;

  /** Emits when data has been successfully processed. Parent (FilesAndInterfacesComponent) uses this to mark DataSaved=true for access logging. */
  @Output() dataSaved = new EventEmitter<void>();

  /**
   * Sort tracking signals — mirrors FileManagerComponent.sortField/sortOrder. Drives the icon classes
   * from `[ngClass]` in the template.
   */
  protected readonly sortField = signal('');
  protected readonly sortOrder = signal(1);

  constructor(
    private systemManagerService: SystemManagerService,
    private modalService: BsModalService,
    private spinnerService: NgxSpinnerService
  ) {
    super();
  }

  ngOnInit(): void {
    this.loadDictionaries();
  }

  override ngOnDestroy(): void {
    // Guards against a stuck full-screen overlay if the tab is navigated away from mid-load.
    this.spinnerService?.hide();
    super.ngOnDestroy();
  }

  private loadDictionaries(): void {
    this.isLoading = true;
    // AB#1770867: the app-wide loading indicator, matching user-definition-list.component.ts.
    this.spinnerService?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.subSink.sink = this.systemManagerService.getFileLoadDictionaries().subscribe({
      next: (dictionaries) => {
        this.dictionaries = dictionaries ?? [];
        this.isLoading = false;
        this.spinnerService?.hide();
      },
      error: () => {
        this.dictionaries = [];
        this.isLoading = false;
        this.spinnerService?.hide();
      },
    });
  }

  /** Filtered dictionaries based on search text. */
  public get filteredDictionaries(): FileLoadDictionary[] {
    if (!this.searchFilter?.trim()) {
      return this.dictionaries;
    }
    const search = this.searchFilter.toLowerCase();
    return this.dictionaries.filter((d) => d.Name?.toLowerCase().includes(search));
  }

  /**
   * Opens the load dialog for one specification. The OID goes in, not the name — the name is display
   * only, and every server call downstream keys off the OID.
   */
  public upload(dictionary: FileLoadDictionary): void {
    if (!dictionary?.OID) {
      return;
    }

    const modalOptions = Utilities.getModalOptions<FileLoadUploadModalComponent>(
      {
        dictionaryOID: dictionary.OID,
        dictionaryName: dictionary.Name,
        onDataSaved: () => this.dataSaved.emit(), // Callback for access logging
      },
      'file-load-upload-modal'
    );

    this.modalService.show(FileLoadUploadModalComponent, modalOptions);
  }

  /** trackBy on the OID: row identity is the OID, never the grid position. */
  public trackByOID(_position: number, row: FileLoadDictionary): number {
    return row.OID;
  }

  /** `pSortableColumn`'s own emit on header click — mirrors FileManagerComponent.onSort verbatim. */
  protected onSort(event: { field: string; order: number }): void {
    this.sortField.set(event.field);
    this.sortOrder.set(event.order);
  }
}
