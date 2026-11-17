import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  ElementRef,
  EventEmitter,
  inject,
  Input,
  Output,
  ViewChild,
  AfterViewInit,
  ChangeDetectionStrategy
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import {
  CareManagementDocsLUSetRequest,
  DictLookupParameters,
  DocumentViewerService,
  MidasFunctions,
  ReporTrackDocument,
  ReporTrackGroupItemList,
} from 'projects/cm-midas-api';
import { catchError, defer, EMPTY, switchMap, tap } from 'rxjs';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { Utilities } from 'src/cm-core/classes/utilities';
import { GenerateDocumentDictlookupComponent } from 'src/cm-core/modal/dictlookup/generate-document-dictlookup/generate-document-dictlookup.component';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DictionaryService } from 'src/cm-services/public-api';
import { Observable } from 'rxjs';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
@Component({
  selector: 'cm-app-generate-documents',
  standalone: true,
  imports: [],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './generate-documents.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './generate-documents.component.scss',
})
export class GenerateDocumentsComponent implements AfterViewInit {
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('Overlay', { static: false }) Overlay!: ElementRef;
  @ViewChild('singleDocument', { static: true }) singleDocument!: ElementRef;
  @ViewChild('groupDocument', { static: true }) groupDocument!: ElementRef;

  @Input() Inquiry: boolean;
  @Input() disabledGenerateDocument: boolean;
  @Input() moduleInfo!: ModuleInfo;
  @Output() isFormValid = new EventEmitter<string>();
  @Output() modalClick = new EventEmitter<void>();
  public documentDetails: ReporTrackDocument;
  public documentList: ReporTrackGroupItemList;
  public enableGenerateDocument = true;
  constructor(
    protected modalService: BsModalService,
    public modalRef: BsModalRef,
    private documentReport: DocumentViewerService,
    protected toastService: ToastNotificationService,
    private dictionaryService: DictionaryService,
    private commonProperties: CommonPropertiesService
  ) {}

  ngAfterViewInit() {
    if (this.moduleInfo?.PermissionCode) {
      let midasUser = this.commonProperties.getMidasUser();
      this.enableGenerateDocument = midasUser?.AuthFunctions?.some(
        (authFunctions) => authFunctions.FuncCode === this.moduleInfo.PermissionCode
      );
    }
  }
  /**
   * Neither flow below primes the ReporTrack data-source dictionary (`ReporTrackDataSourceDictCreate`). The document
   * lookups read their own session nodes ("CAREMGMT DOCS" / "REPORTRACK FUNC GROUPS", built by the LUSet calls), and
   * GetDocument (`Get^mmReporTrackWordDocs`) kills and rebuilds the per-session "RPTRK DATASOURCES" set itself before
   * the report is loaded or compiled — so priming it here (all modules + all dictionaries) on every click was redundant
   * server load and drove the Load_Document SLA breaches in the endurance run.
   *
   * Both flows start with `defer()` so the request (which reads `moduleInfo`) is built inside the pipeline: a missing
   * `moduleInfo` lands in `catchError` and shows the toast instead of throwing out of the click handler.
   */
  loadGroupDocument() {
    defer(() => this.documentReport.documentGroupsExist(this.resolveFunctionCode()))
      .pipe(
        switchMap((exists) => {
          if (!exists) {
            this.toastService.genericToast(
              'No documents linked',
              'There are currently no documents associated with this function.',
              'warning'
            );
            return EMPTY;
          }
          return this.documentReport.documentGroupFncLUSet(
            this.buildDocsLUSetRequest(this.resolveFunctionCode())
          ) as Observable<unknown>;
        }),
        tap(() => {
          const config = {
            dictionary: DictionaryEnum.ReporTrackGroups,
            lookuptitle: 'Document Groups',
            fieldLabelText: 'Generate document group',
            isSingle: false,
          };

          this.showDictLookup(config, 4);
        }),
        catchError((error) => {
          console.error('Error in document group flow:', error);
          this.toastService.genericToast('Failed to load document group.', 'Failed to load document group.', 'warning');
          return EMPTY;
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe();
  }

  public loadSingleDocument(): void {
    // TODO: Add form validation here before proceeding
    defer(() => this.documentReport.getCareManagementDocsLUSet(this.buildDocsLUSetRequest(this.resolveFunctionCode())))
      .pipe(
        tap((status) => {
          if (status) {
            const config = {
              dictionary: DictionaryEnum.CareManagementDocuments,
              lookuptitle: 'Single Document List',
              fieldLabelText: 'Generate single document',
              isSingle: true,
            };
            this.showDictLookup(config, 5);
          } else {
            this.toastService.genericToast(
              'No documents linked',
              'There are currently no documents associated with this function.',
              'warning'
            );
          }
        }),
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        catchError((error) => {
          this.toastService.genericToast('', 'Something went wrong!', 'warning');
          return EMPTY;
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe();
  }

  /** Discharge (`DC`) documents are registered under `EE`; every other module uses its own function code. */
  private resolveFunctionCode(): MidasFunctions {
    return (this.moduleInfo.functionCode === 'DC' ? 'EE' : this.moduleInfo.functionCode) as MidasFunctions;
  }

  private buildDocsLUSetRequest(functionCode: MidasFunctions): CareManagementDocsLUSetRequest {
    const request: CareManagementDocsLUSetRequest = { FunctionCode: functionCode, BWordDocsOnly: false };
    if (this.moduleInfo?.FocusName && this.moduleInfo?.FocusOID) {
      request.FocusName = this.moduleInfo.FocusName;
      request.FocusOID = this.moduleInfo.FocusOID;
    }
    return request;
  }

  protected addPayerAndContext(pagesize?: number): DictLookupParameters {
    const { EncounterOID, UserOID, functionCode, EpisodeOID } = this.moduleInfo;

    const addlParams: DictLookupParameters = {
      LookupPayerOID: 0,
      SearchColumn: '',
      PageSize: pagesize,
    };

    if (EncounterOID) {
      addlParams.EncounterOID = Number(EncounterOID);
    }

    if (UserOID) {
      addlParams.UserOID = Number(UserOID);
    }

    if (functionCode) {
      addlParams.FunctionCode = functionCode as MidasFunctions;
    }

    if (EpisodeOID) {
      addlParams.EpisodeOID = Number(EpisodeOID);
    }

    return addlParams;
  }

  public showDictLookup(dictionaryConfig, pagesize: number): void {
    this.isDocumentListAvailable(dictionaryConfig)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((isAvailable: boolean) => {
        if (isAvailable) {
          const selectionMode: 'single' = 'single'; // Only 'single' is used, no need for union type

          const modalOptions = Utilities.getModalOptions<GenerateDocumentDictlookupComponent>(
            {
              dictionary: dictionaryConfig.dictionary,
              lookuptitle: dictionaryConfig.lookuptitle,
              fieldLabelText: dictionaryConfig.fieldLabelText,
              selectionMode,
              searchSelectors: ['Description'],
              functionCode: this.moduleInfo.functionCode as MidasFunctions,
              showDeactivate: false,
              addlParams: this.addPayerAndContext(pagesize),
              isSingle: dictionaryConfig.isSingle,
              isInquiry: this.Inquiry,
              patientOID: this.moduleInfo.PatientOID,
              encounterOID: this.moduleInfo.EncounterOID,
              episodeOID: this.moduleInfo.EpisodeOID,
            },
            'dictionary-lookup-modal generate-document',
            false
          );
          this.modalRef = this.modalService.show(GenerateDocumentDictlookupComponent, modalOptions);
        } else {
          this.toastService.genericToast(
            'No documents linked',
            'There are currently no documents associated with this function.',
            'warning'
          );
        }
      });
  }

  public isDocumentListAvailable(config): Observable<boolean> {
    const additionalParameters: DictLookupParameters = { ...this.addPayerAndContext() };
    if (this.moduleInfo.functionCode as MidasFunctions) {
      additionalParameters.FunctionCode = this.moduleInfo.functionCode as MidasFunctions;
    }
    return this.dictionaryService.getDictionary(config.dictionary, additionalParameters).pipe(
      switchMap((response) => {
        return [response?.Results?.Dict?.length > 0];
      }),
      catchError(() => [false])
    );
  }

  //Toggle dropdown overlay
  toolsMenuSelected() {
    const panel = this.Overlay.nativeElement;
    if (!panel.visible) {
      panel.show();
    } else {
      panel.hide();
    }
  }

  // When an item is selected, deselect the other one
  async onItemSelect(selectedItem: string) {
    if (selectedItem === 'singleDocument') {
      const isgroupDocumentSelected = this.groupDocument.nativeElement.selected;
      if (isgroupDocumentSelected) {
        await this.groupDocument.nativeElement.deselectItem();
      }
      setTimeout(() => {
        this.singleDocument.nativeElement.deselectItem();
        this.Overlay.nativeElement.hide();
      }, 1000);
      this.isFormValid.emit('singleDocument');
    } else if (selectedItem === 'groupDocument') {
      const issingleDocumentSelected = this.singleDocument.nativeElement.selected;
      if (issingleDocumentSelected) {
        await this.singleDocument.nativeElement.deselectItem();
      }
      setTimeout(() => {
        this.groupDocument.nativeElement.deselectItem();
        this.Overlay.nativeElement.hide();
      }, 1000);
      this.isFormValid.emit('groupDocument');
    }
  }
}
