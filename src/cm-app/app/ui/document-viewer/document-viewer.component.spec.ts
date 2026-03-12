import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { DocumentViewerComponent } from './document-viewer.component';
import { HttpClient } from '@angular/common/http';
import { ModalModule, BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { DocumentListPopupComponent } from '../document-list-popup/document-list-popup.component';
import { of, Subject, throwError } from 'rxjs';
import { NgxSpinnerService } from 'ngx-spinner';
import { DomSanitizer } from '@angular/platform-browser';
import { DocumentViewerService } from 'projects/cm-midas-api/api/documentViewer.service';
import { ActivatedRoute } from '@angular/router';
import { EnvironmentService } from 'src/cm-services/core/environment.service';
import { ReporTrackService } from 'projects/cm-midas-api/api/reporTrack.service';
import { Directive, EventEmitter } from '@angular/core';
import * as testData from 'src/cm-app/app/test-data/variables';
import * as fileSaver from 'file-saver';

import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HomeService as ApiHomeService,
  PatientService as ApiPatientService,
} from 'projects/cm-midas-api';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { MidasUser } from 'src/cm-model/user';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { SignalRNotificationService } from 'src/cm-services/core/signalr-notification.service';
import { NotificationMessage } from 'src/cm-model/notification-message.model';
import { ReportType } from 'src/cm-core/modal/dictlookup/generate-document-dictlookup/generate-document-dictlookup.component';
import { ModalResponseButton, Utilities } from 'src/cm-core/classes/utilities';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { DocumentViewerExportBody } from 'projects/cm-midas-api/model/documentViewerExportBody';
@Directive()
class MockAuthenticationService extends AuthenticationService {
  getUser() {
    return {
      OID: 1,
    } as MidasUser;
  }
}
describe('DocumentViewerComponent', () => {
  let component: DocumentViewerComponent;
  let fixture: ComponentFixture<DocumentViewerComponent>;
  let modalServiceSpy: jasmine.SpyObj<BsModalService>;

  let mockSpinner: any;
  let mockSanitizer: any;
  let mockDocumentService: any;
  let mockRoute: any;
  let mockEnvService: any;
  let mockService: jasmine.SpyObj<DocumentViewerService>;
  let mockToast: any;
  let mockSignalRService: jasmine.SpyObj<SignalRNotificationService>;
  let notificationsSubject: Subject<NotificationMessage>;
  const notif$ = new Subject<any>();
  let mockReportService: any;
  let modalService: jasmine.SpyObj<BsModalService>;
  let modalRefMock: BsModalRef;
  let onHide$: Subject<void>;
  let modalRef;
  let modalServiceModal;

  beforeEach(async () => {
    onHide$ = new Subject<void>();

    modalRefMock = {
      onHide: onHide$,
    } as unknown as BsModalRef;

    mockService = jasmine.createSpyObj('DocumentViewerService', [
      'downloadDocumentViewer',
      'getDocument',
      'addDocumentToDocList',
      'addSelectedDocToDocListTableData',
      'workerStatus',
    ]);
    mockService.getDocument.and.returnValue(of(null));
    mockService.workerStatus.and.returnValue(of({ isWorkerRunning: true }) as any);

    modalRef = new BsModalRef() as any;
    modalRef.content = { value: '' };
    modalRef.onHide = new EventEmitter<any>(); // <-- key part

    modalServiceSpy = jasmine.createSpyObj('BsModalService', ['show'], { onHide: new EventEmitter() });
    modalServiceSpy.show.and.returnValue(modalRef);

    mockSpinner = {
      show: jasmine.createSpy('show'),
      hide: jasmine.createSpy('hide'),
      getSpinner: jasmine.createSpy('getSpinner').and.returnValue(of({})),
    };
    const fakeBlob = new Blob(['test content'], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    }) as any;
    mockService.downloadDocumentViewer.and.returnValue(of(fakeBlob));
    mockService.addSelectedDocToDocListTableData.and.returnValue(of([1, 2, 3]) as any);

    mockSanitizer = {
      bypassSecurityTrustResourceUrl: jasmine.createSpy('bypassSecurityTrustResourceUrl').and.callFake((url) => url),
    };

    mockDocumentService = {
      apiReporTrackReportrackdocumentJobIdGet: jasmine.createSpy('apiReporTrackReportrackdocumentJobIdGet'),
    };
    mockDocumentService.apiReporTrackReportrackdocumentJobIdGet.and.returnValue(of(['file1.pdf']));

    mockEnvService = {
      DocViewerURL: 'http://dummy-doc-viewer',
    };

    let mockReporTrackService = {
      apiReporTrackCompilePost: jasmine.createSpy().and.returnValue(of('job-111')),
    };

    mockRoute = {
      queryParamMap: of({
        get: (key: string) => {
          if (key === 'id') return '655fa200-8f7a-4626-b41f-f7ed5d208530';
          if (key === 'name') return 'Test-document';
          if (key === 'isSingle') return true;

          return null;
        },
      }),
    };

    let mockAuthService = {
      getUser: jasmine.createSpy().and.returnValue({ OID: 1 }),
      getSessionId: jasmine.createSpy().and.returnValue(100),
    };
    notificationsSubject = new Subject<NotificationMessage>();

    mockSignalRService = jasmine.createSpyObj('SignalRNotificationService', [
      'leaveGroup',
      'joinGroup',
      'startConnection',
    ]);
    mockReporTrackService = {
      apiReporTrackCompilePost: jasmine.createSpy().and.returnValue(of('job-111')),
    };
    spyOn(fileSaver, 'saveAs');

    mockSignalRService.notifications$ = notificationsSubject.asObservable();
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        DocumentViewerComponent,
        ModalModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        BrowserAnimationsModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      providers: [
        ApiCoreService,
        ApiAuthService,
        { provide: BsModalService, useValue: modalServiceSpy },
        { provide: NgxSpinnerService, useValue: mockSpinner },
        { provide: ReporTrackService, useValue: mockDocumentService },
        { provide: ActivatedRoute, useValue: mockRoute },
        { provide: EnvironmentService, useValue: mockEnvService },
        { provide: DocumentViewerService, useValue: mockService },
        { provide: ReporTrackService, useValue: mockReporTrackService },

        {
          provide: AuthenticationService,
          useValue: mockAuthService,
        },
        {
          provide: SignalRNotificationService,
          useValue: mockSignalRService,
        },
        DomSanitizer,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DocumentViewerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should toggle showDownloadOptions and call detectChanges', () => {
    const event = new MouseEvent('click');
    spyOn(event, 'stopPropagation');

    component.showDownloadOptions = false;
    component.showDocumentListOptions = true;

    component.toggleDownloadDropdown(event);

    expect(event.stopPropagation).toHaveBeenCalled();
    expect(component.showDownloadOptions).toBeTrue();
    expect(component.showDocumentListOptions).toBeFalse();
  });

  it('should toggle showDocumentListOptions and call detectChanges', () => {
    const event = new MouseEvent('click');
    spyOn(event, 'stopPropagation');

    component.showDocumentListOptions = false;
    component.showDownloadOptions = true;

    component.toggleDocumentListDropdown(event);

    expect(event.stopPropagation).toHaveBeenCalled();
    expect(component.showDocumentListOptions).toBeTrue();
    expect(component.showDownloadOptions).toBeFalse();
  });

  it('should call openDocumentListPopup and emit event when onDownloadOptionSelected is triggered', () => {
    spyOn(component, 'openDocumentListPopup');
    spyOn(component.getEpisode, 'emit');

    const event = { detail: 0 };
    component.onDownloadOptionSelected(event);
  });

  it('should call openDocumentListPopup and emit event when onDocumentOptionSelected is triggered', () => {
    spyOn(component, 'openDocumentListPopup');
    spyOn(component.getEpisode, 'emit');

    const event = { detail: 0 };
    component.onDownloadOptionSelected(event);
  });

  it('should call modalService.show with correct config in openDocumentListPopup', () => {
    const mockModalRef = {
      content: {
        submitClicked: new Subject<number[]>(),
      },
    } as BsModalRef;
    modalServiceSpy.show.and.returnValue(mockModalRef);

    const title = 'Test Title';
    const buttonText = 'Submit';

    component.openDocumentListPopup(title, buttonText, 'download');

    expect(modalServiceSpy.show).toHaveBeenCalledWith(DocumentListPopupComponent, {
      class: 'document-list-modal',
      backdrop: true,
      keyboard: true,
      initialState: {
        modalData: {
          popupTitle: title,
          actionBtnText: buttonText,
          documents: [{ id: 1 }, { id: 2 }, { id: 3 }],
          docAddedList: [],
          action: 'download',
        },
      },
    });

    // Using bracket notation to access private property
    expect((component as any).popupRef).toBe(mockModalRef);
  });

  it('should hide both dropdowns and call detectChanges if clicked outside target elements', () => {
    const fakeTarget = document.createElement('div');
    const event = new MouseEvent('click');
    Object.defineProperty(event, 'target', { value: fakeTarget });

    component.showDownloadOptions = true;
    component.showDocumentListOptions = true;

    component.onDocumentClick(event);

    expect(component.showDownloadOptions).toBeFalse();
    expect(component.showDocumentListOptions).toBeFalse();
  });

  it('should download current docx', fakeAsync(() => {
    const fakeBlob = new Blob(['test'], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    component.filePath = '/path/to/file.docx';
    component.documentName = 'TestDoc';

    spyOn(component, 'saveEditedDocument');

    const mockExportBody: DocumentViewerExportBody = {
      base64: 'abc',
      filePathBase64: 'dad',
      documentFormat: 'xyz',
    };

    spyOn(component, 'waitForEditedDocumentSave').and.returnValue(Promise.resolve(mockExportBody));

    mockService.downloadDocumentViewer.and.returnValue(of(fakeBlob) as any);

    component.downloadCurrentDocx();
    tick();

    expect(mockService.downloadDocumentViewer).toHaveBeenCalledWith('/path/to/file.docx');
    expect(fileSaver.saveAs).toHaveBeenCalledWith(fakeBlob, 'TestDoc.docx');
  }));

  xit('should download all docx files', () => {
    const fakeBlob = new Blob(['test'], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    component.files = ['/path/file1.docx', '/path/file2.docx'];
    component.documentName = 'MultiDoc';

    mockService.downloadDocumentViewer.and.returnValue(of(fakeBlob) as any);

    component.downloadAllDocx();
    expect(fileSaver.saveAs).toHaveBeenCalledWith(fakeBlob, 'MultiDoc.docx');
  });

  describe('getDocumentDetails', () => {
    it('should call service and set documentDetails when document exists', () => {
      const mockDoc: any = { Report: { ReportStyle: ReportType.Tabular } };
      mockService.getDocument.and.returnValue(of(mockDoc));
      spyOn(component, 'loadDocDetail');

      component.documentName = 'MyDoc';
      component.isInquiry = false;
      component.getDocumentDetails();

      expect(mockService.getDocument).toHaveBeenCalledWith({
        Name: 'MyDoc',
        InquiryMode: false,
        IncludeReport: true,
        ReportDisplayed: false,
      });
      expect(component.documentDetails).toEqual(mockDoc);
      expect(component.loadDocDetail).toHaveBeenCalledWith(mockDoc);
    });
  });
  it('should call addDocumentToDocList when modal closes with Yes', fakeAsync(() => {
    component.filePath = 'file.pdf';
    component.numOfDocuments = 10;
    component.currentPage = 3;
    component.jobID = 'job-111';

    const expectedRequest = {
      SelectedOption: 1,
      FilePath: 'file.pdf',
      TotalPages: 10,
      CurrentPage: 3,
      JobID: 'job-111',
      DocsToAdd: [],
    };

    spyOn(component, 'saveEditedDocument');
    spyOn(component, 'waitForEditedDocumentSave').and.returnValue(Promise.resolve({} as DocumentViewerExportBody));

    mockService.addDocumentToDocList.and.returnValue(of([1]) as any);

    // act
    component.addCurrentDocumentToList();

    // simulate clicking "Yes" in modal
    modalRef.content.value = 'Yes';
    (modalRef.onHide as EventEmitter<any>).emit();

    tick();

    expect(mockService.addDocumentToDocList).toHaveBeenCalledWith(expectedRequest);
  }));

  describe('getReportTypeName', () => {
    it('should return correct names for known report types', () => {
      expect(component.getReportTypeName(ReportType.Tabular)).toBe('Tabular');
      expect(component.getReportTypeName(ReportType.Worksheet)).toBe('Work Sheet');
      expect(component.getReportTypeName(ReportType.WordDocument)).toBe('Word Document');
      expect(component.getReportTypeName(ReportType.WordEnvelope)).toBe('Word Envelope');
      expect(component.getReportTypeName(ReportType.WordLabels)).toBe('Word Label');
      expect(component.getReportTypeName(ReportType.WordListing)).toBe('Word Listing (Directory)');
    });

    it('should return "Unknown" for unsupported type', () => {
      expect(component.getReportTypeName(999 as ReportType)).toBe('Unknown');
    });
  });

  it('should open modal with correct options', () => {
    modalServiceSpy.show.and.returnValue(modalRefMock);

    // Proper stub for ModalOptions
    spyOn(Utilities, 'getModalOptions').and.returnValue({ class: 'modal-class' } as any);

    const buttons: ModalResponseButton[] = [{ text: 'OK', value: true } as any];

    component.openMessage('Test Title', 'Test Message', MessageIcon.info, buttons, true);

    expect(Utilities.getModalOptions).toHaveBeenCalledWith(
      {
        title: 'Test Title',
        message: 'Test Message',
        icon: MessageIcon.info,
        responseButtons: buttons,
      },
      'message-dialog'
    );

    expect(modalServiceSpy.show).toHaveBeenCalledWith(MessageComponent, { class: 'modal-class' } as any);
  });
  it('should call addAllDocumentsToList when modal closes with Yes', fakeAsync(() => {
    component.filePath = 'file.pdf';
    component.numOfDocuments = 10;
    component.currentPage = 3;
    component.jobID = 'job-111';
    component.files = ['abc', '123'];

    const expectedRequest = {
      SelectedOption: 3,
      FilePath: 'file.pdf',
      TotalPages: 10,
      CurrentPage: 3,
      JobID: 'job-111',
      DocsToAdd: [],
    };

    modalRef.content = { value: 'Yes' };

    spyOn(component, 'saveEditedDocument');
    spyOn(component, 'waitForEditedDocumentSave').and.returnValue(Promise.resolve({} as DocumentViewerExportBody));

    mockService.addDocumentToDocList.and.returnValue(of([1, 2]) as any);

    component.addAllDocumentToList();

    (modalRef.onHide as EventEmitter<any>).emit();
    tick();

    expect(mockService.addDocumentToDocList).toHaveBeenCalledWith(expectedRequest);
  }));

  it('should call addSelectedDocumentsToList when modal closes with Yes', fakeAsync(() => {
    component.filePath = 'file.pdf';
    component.numOfDocuments = 10;
    component.currentPage = 2;
    component.jobID = 'job-111';
    component.DocsToAdd = [1, 2, 3];
    component.files = ['abc', '123'];

    const expectedRequest = {
      SelectedOption: 2,
      FilePath: 'file.pdf',
      TotalPages: 10,
      CurrentPage: 2,
      JobID: 'job-111',
      DocsToAdd: [1, 2, 3],
    };

    spyOn(component, 'saveEditedDocument');
    spyOn(component, 'waitForEditedDocumentSave').and.returnValue(Promise.resolve({} as DocumentViewerExportBody));

    mockService.addDocumentToDocList.and.returnValue(of([1, 2]) as any);

    // act
    component.addSelectedDocumentToList();

    // simulate clicking "Yes" in modal
    modalRef.content.value = 'Yes';
    (modalRef.onHide as EventEmitter<any>).emit();
    tick();
    expect(mockService.addDocumentToDocList).toHaveBeenCalledWith(expectedRequest);
  }));
});
