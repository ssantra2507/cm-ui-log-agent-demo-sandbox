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
import { PatientDataInterface, SystemManagerService } from 'src/cm-services/system-manager/system-manager.service';
import { PatientDataUploadModalComponent } from './upload-modal/patient-data-upload-modal.component';

/**
 * Tab 2 — Patient Data Load (legacy `SystemManager/PatDataBatchLoad.vb`, function code LOAD).
 *
 * Legacy makes the user find the interface through a mandatory DictLookup and then type a disk path.
 * Per the signed-off design (D-1/D-3/D-4) this lists every interface up front and puts the whole load
 * flow behind a per-row Upload action, with the interface pre-filled in the dialog. The data model is
 * untouched: the same ^MIDIC(2019) OID reaches the same `PatLoad*` server methods in the same order.
 *
 * "Date Last Loaded" IS a column here (design decision D-2), unlike the Dictionary Data Load tab. It
 * has a confirmed source: `PatLoadGetFilename` returns
 * `FileLoad_GetFilename { Filename, LastProcessDate }` (Midas.Models/Server/ServerFactory.vb:4693),
 * which is the same value legacy shows in its read-only `datLastLoaded` field
 * (PatDataBatchLoad.vb:164, :437). The FLOAD twin returns a bare String, which is why that tab has no
 * such column.
 *
 * This tab is a plain standalone component, not a `MidasTabComponent`: that base class is
 * `standalone: false` and is built for the patient-worksheet tabsets. The parent shell owns the pill,
 * session storage and navigation; this component owns only its own list.
 */
@Component({
  selector: 'cm-patient-data-load',
  templateUrl: './patient-data-load.component.html',
  styleUrls: ['./patient-data-load.component.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, TableModule, TooltipModule, AlloyFormsModule, NgxSpinnerModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class PatientDataLoadComponent extends CleanUpComponent implements OnInit {
  /** Every ^MIDIC(2019) interface. Read-only: this screen never edits an interface. */
  public interfaces: PatientDataInterface[] = [];

  /** Search filter for interface name. */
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
    this.loadInterfaces();
  }

  override ngOnDestroy(): void {
    // Guards against a stuck full-screen overlay if the tab is navigated away from mid-load.
    this.spinnerService?.hide();
    super.ngOnDestroy();
  }

  private loadInterfaces(): void {
    this.isLoading = true;
    // AB#1770867: the app-wide loading indicator, matching user-definition-list.component.ts.
    this.spinnerService?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.subSink.sink = this.systemManagerService.getPatientDataInterfaces().subscribe({
      next: (interfaces) => {
        this.interfaces = interfaces ?? [];
        this.isLoading = false;
        this.spinnerService?.hide();
      },
      error: () => {
        this.interfaces = [];
        this.isLoading = false;
        this.spinnerService?.hide();
      },
    });
  }

  /** Filtered interfaces based on search text. */
  public get filteredInterfaces(): PatientDataInterface[] {
    if (!this.searchFilter?.trim()) {
      return this.interfaces;
    }
    const search = this.searchFilter.toLowerCase();
    return this.interfaces.filter((i) => i.Name?.toLowerCase().includes(search));
  }

  /**
   * Opens the load dialog for one interface. The OID goes in, not the name — the name is display
   * only, and every server call downstream keys off the OID.
   *
   * `DateLastLoaded` is NOT fetched for the grid: the modal re-reads it from the server on open,
   * so a load run by another web session or by the legacy WinForms client since this table was
   * fetched still raises the D-5 duplicate-load warning with the current date, not a stale one.
   */
  public upload(row: PatientDataInterface): void {
    if (!row?.OID) {
      return;
    }

    const modalOptions = Utilities.getModalOptions<PatientDataUploadModalComponent>(
      {
        interfaceTypeOID: row.OID,
        interfaceName: row.Name,
        onDataSaved: () => this.dataSaved.emit(), // Callback for access logging
      },
      'patient-data-upload-modal'
    );

    const modalRef = this.modalService.show(PatientDataUploadModalComponent, modalOptions);

    // A completed load changes this table's "Date Last Loaded", so the list is re-read rather than
    // left showing a value the load has just superseded.
    this.subSink.sink = modalRef.onHide.subscribe(() => {
      if (modalRef?.content?.loadCompleted) {
        this.loadInterfaces();
      }
    });
  }

  /** trackBy on the OID: row identity is the OID, never the grid position. */
  public trackByOID(_position: number, row: PatientDataInterface): number {
    return row.OID;
  }

  /** `pSortableColumn`'s own emit on header click — mirrors FileManagerComponent.onSort verbatim. */
  protected onSort(event: { field: string; order: number }): void {
    this.sortField.set(event.field);
    this.sortOrder.set(event.order);
  }
}
