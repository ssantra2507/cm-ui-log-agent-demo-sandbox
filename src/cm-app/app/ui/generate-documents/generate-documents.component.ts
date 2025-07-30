import { Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { DictLookupParameters, DictTerm, DocumentViewerService, GetDocumentRequest, MidasFunctions, ReporTrackDocument } from 'projects/cm-midas-api';
import { catchError, EMPTY, switchMap, tap } from 'rxjs';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { Utilities } from 'src/cm-core/classes/utilities';
import { GenerateDocumentDictlookupComponent } from 'src/cm-core/modal/dictlookup/generate-document-dictlookup/generate-document-dictlookup.component';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SubSink } from 'subsink';
@Component({
  selector: 'cm-app-generate-documents',
  standalone: true,
  imports: [],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './generate-documents.component.html',
  styleUrl: './generate-documents.component.scss',
})
export class GenerateDocumentsComponent {
  @ViewChild('Overlay', { static: false }) Overlay!: ElementRef;
  @ViewChild('singleDocument', { static: true }) singleDocument!: ElementRef;
  @ViewChild('groupDocument', { static: true }) groupDocument!: ElementRef;

  @Input() Inquiry: boolean;
  @Input() GenerateDocument: boolean;
  @Input() moduleInfo!: ModuleInfo;
  @Output() isFormValid = new EventEmitter<void>();
  @Output() modalClick = new EventEmitter<void>();
  public subSink = new SubSink();
  public documentDetails:ReporTrackDocument;

  constructor(
    protected modalService: BsModalService,
    public modalRef: BsModalRef,
    private documentReport: DocumentViewerService,
    protected toastService: ToastNotificationService
  ) {}

  onGenerateButtonClick() {
    console.log(this.moduleInfo);
  }

  public loadSingleDocument(): void {
    // TODO: Add form validation here before proceeding

   this.subSink.sink = this.documentReport
      .reporTrackDataSourceDictCreate({ IncludeModules: true, IncludeDictionaries: true })
      .pipe(
        switchMap((data) => {
          if (!data) {
            this.toastService.ErrorToast();
            return EMPTY; // stops the chain if data is falsy
          }

          const functionCode = this.moduleInfo.functionCode as MidasFunctions;
          return this.documentReport.getCareManagementDocsLUSet({
            FunctionCode: functionCode,
          }) as import('rxjs').Observable<unknown>;
        }),
        tap((status) => {
          if (status) {
            this.showDictLookup(DictionaryEnum.CareManagementDocuments);
          }
        }),
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        catchError((error) => {
          this.toastService.ErrorToast();
          return EMPTY;
        })
      )
      .subscribe();
  }

  protected addPayerAndContext(): DictLookupParameters {
    const { EncounterOID, UserOID, functionCode, EpisodeOID } = this.moduleInfo;

    const addlParams: DictLookupParameters = {
      LookupPayerOID: 0,
      SearchColumn: '',
      PageSize: 5,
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

  public showDictLookup(dictionaryName): void {
    const selectionMode: 'single' = 'single'; // Only 'single' is used, no need for union type

    const modalOptions = Utilities.getModalOptions<GenerateDocumentDictlookupComponent>(
      {
        dictionary: dictionaryName,
        lookuptitle: 'Single Document List',
        fieldLabelText: 'Generate single document',
        selectionMode,
        searchSelectors: ['Description'],
        functionCode: this.moduleInfo.functionCode as MidasFunctions,
        showDeactivate: false,
        addlParams: this.addPayerAndContext(),
      },
      'dictionary-lookup-modal generate-document',
      false
    );

    this.modalRef = this.modalService.show(GenerateDocumentDictlookupComponent, modalOptions);

    const finishedSubscriber = this.modalService.onHide.subscribe(() => {
      finishedSubscriber.unsubscribe();
      const selected = this.modalRef?.content?.selectedData?.[0] as DictTerm | undefined;

      if (selected) {
        console.log(`Selected Document: ${selected.Name}`);
        // Add further logic if needed
        this.getDocumentDetails(selected.Name);
      }
    });
  }

  getDocumentDetails(documentName): void {
    // This method is used to fetch or display document details if needed.
    const documentRequest: GetDocumentRequest = {
      Name: documentName,
      InquiryMode: this.Inquiry,
      IncludeReport: true,
      ReportDisplayed: false
    }
   this.subSink.sink = this.documentReport.getDocument(documentRequest).subscribe((document) => {
      if (document) {
        console.log('Document details:', document);
        this.documentDetails = document; // Store the document details
      } else {
        this.toastService.ErrorToast('No document found');
      }
   });
  }
  //Toggle dropdown overlay
  toolsMenuSelected() {
    const panel = this.Overlay.nativeElement;
    if (panel.visible) {
      panel.hide();
    } else {
      panel.show();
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
      }, 1000);
    } else if (selectedItem === 'groupDocument') {
      const issingleDocumentSelected = this.singleDocument.nativeElement.selected;
      if (issingleDocumentSelected) {
        await this.singleDocument.nativeElement.deselectItem();
      }
      setTimeout(() => {
        this.groupDocument.nativeElement.deselectItem();
      }, 1000);
    }
  }
}
