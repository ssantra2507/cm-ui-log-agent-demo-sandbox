import { Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import {
  DictLookupParameters,
  DictTerm,
  DocumentGroupGetRequest,
  DocumentViewerService,
  GetDocumentRequest,
  MidasFunctions,
  ReporTrackDocument,
  ReporTrackGroupItemList,
} from 'projects/cm-midas-api';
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
  public documentDetails: ReporTrackDocument;
  public documentList: ReporTrackGroupItemList;

  constructor(
    protected modalService: BsModalService,
    public modalRef: BsModalRef,
    private documentReport: DocumentViewerService,
    protected toastService: ToastNotificationService
  ) {}

  loadGroupDocument() {
    console.log(this.moduleInfo);

    this.subSink.sink = this.documentReport
      .documentGroupsExist(this.moduleInfo.functionCode as MidasFunctions)
      .pipe(
        switchMap((exists) => {
          if (!exists) {
            this.toastService.ErrorToast('No document groups found for the selected function code.');
            return EMPTY;
          }

          return this.documentReport.reporTrackDataSourceDictCreate({
            IncludeModules: true,
            IncludeDictionaries: true,
          });
        }),
        switchMap((status) => {
          if (!status) {
            this.toastService.ErrorToast('Error!');
            return EMPTY;
          }

          return this.documentReport.documentGroupFncLUSet({
            FunctionCode: this.moduleInfo.functionCode as MidasFunctions,
            BWordDocsOnly: false,
          });
        }),
        tap(() => {
          const config = {
            dictionary: DictionaryEnum.ReporTrackGroups,
            lookuptitle: 'Document Groups',
            fieldLabelText: 'ReporTrack Document Groups',
            isSingle: false,
          };

          this.showDictLookup(config);
        }),
        catchError((error) => {
          console.error('Error in document group flow:', error);
          this.toastService.ErrorToast('Failed to load document groups.');
          return EMPTY;
        })
      )
      .subscribe();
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
            const config = {
              dictionary: DictionaryEnum.CareManagementDocuments,
              lookuptitle: 'Single Document List',
              fieldLabelText: 'Generate single document',
              isSingle: true,
            };
            this.showDictLookup(config);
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
      PageSize: 2,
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

  public showDictLookup(dictionaryConfig): void {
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
        addlParams: this.addPayerAndContext(),
        isSingle: dictionaryConfig.isSingle,
      },
      'dictionary-lookup-modal generate-document',
      false
    );

    this.modalRef = this.modalService.show(GenerateDocumentDictlookupComponent, modalOptions);

    const finishedSubscriber = this.modalService.onHide.subscribe(() => {
      finishedSubscriber.unsubscribe();
      const selected = this.modalRef?.content?.selectedData?.[0] as DictTerm | undefined;
      if (selected) {
        if (dictionaryConfig.isSingle) {
          this.getSingleDocumentDetails(selected.Name);
        } else {
          this.getGroupDocumentDetails(selected.Name);
        }
      }
    });
  }

  getSingleDocumentDetails(documentName): void {
    // This method is used to fetch document details data.
    const documentRequest: GetDocumentRequest = {
      Name: documentName,
      InquiryMode: this.Inquiry,
      IncludeReport: true,
      ReportDisplayed: false,
    };
    this.subSink.sink = this.documentReport.getDocument(documentRequest).subscribe((document) => {
      if (document) {
        console.log('Document details:', document); // Will remove once model is ready
        this.documentDetails = document; // Store the document details
      } else {
        this.toastService.ErrorToast('No details found!');
      }
    });
  }

  getGroupDocumentDetails(documentName): void {
    // This method is used to fetch document details data.
    const groupDocumentRequest: DocumentGroupGetRequest = {
      GroupName: documentName,
      ReturnFriendly: true,
      BWordDocumentsOnly: false,
    };
    this.subSink.sink = this.documentReport.documentGroupGet(groupDocumentRequest).subscribe((documentList) => {
      if (documentList) {
        console.log('Document details:', documentList); // Will remove once model is ready
        this.documentList = documentList; // Store the document details
      } else {
        this.toastService.ErrorToast('No details found!');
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
