import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ActivatedRoute } from '@angular/router';
import { DomSanitizer } from '@angular/platform-browser';
import { NgxSpinnerService } from 'ngx-spinner';
import { PdfViewerComponent } from './pdf-viewer.component';
import { DocumentViewerService } from 'projects/cm-midas-api/api/documentViewer.service';
import { HttpClientModule } from '@angular/common/http';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { EventEmitter } from '@angular/core';
import fileSaver from 'file-saver';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';

describe('PdfViewerComponent', () => {
  let component: PdfViewerComponent;
  let fixture: ComponentFixture<PdfViewerComponent>;

  let mockSpinner: any;
  let mockSanitizer: any;
  let mockDocumentService: any;
  let mockScheduledReportService: jasmine.SpyObj<ScheduledReportService>;
  let mockRoute: any;
  let modalServiceSpy: jasmine.SpyObj<BsModalService>;
  let modalRef: any;

  function setupRoute(params: Record<string, string | null>) {
    mockRoute = {
      queryParamMap: of({
        get: (key: string) => params[key] ?? null,
      }),
    };
  }

  beforeEach(async () => {
    modalRef = new BsModalRef() as any;
    modalRef.content = { value: '' };
    modalRef.onHide = new EventEmitter<any>();
    modalServiceSpy = jasmine.createSpyObj('BsModalService', ['show'], {
      onHide: new EventEmitter(),
    });
    modalServiceSpy.show.and.returnValue(modalRef);

    mockSpinner = {
      show: jasmine.createSpy('show'),
      hide: jasmine.createSpy('hide'),
      getSpinner: jasmine.createSpy('getSpinner').and.returnValue(of({})),
    };

    mockSanitizer = {
      bypassSecurityTrustResourceUrl: jasmine
        .createSpy('bypassSecurityTrustResourceUrl')
        .and.callFake((url: string) => url),
    };

    mockDocumentService = {
      getFileByOID: jasmine.createSpy('getFileByOID'),
      downloadDocumentViewer: jasmine.createSpy('downloadDocumentViewer'),
    };

    mockScheduledReportService = jasmine.createSpyObj('ScheduledReportService', ['openSchedReport']);

    setupRoute({ id: '123', name: 'TestDocument' });

    await TestBed.configureTestingModule({
      imports: [PdfViewerComponent, HttpClientModule],
      providers: [
        { provide: NgxSpinnerService, useValue: mockSpinner },
        { provide: DomSanitizer, useValue: mockSanitizer },
        { provide: DocumentViewerService, useValue: mockDocumentService },
        { provide: ScheduledReportService, useValue: mockScheduledReportService },
        { provide: ActivatedRoute, useValue: mockRoute },
        { provide: BsModalService, useValue: modalServiceSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PdfViewerComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should set default values', () => {
      expect(component.numOfDocuments).toBe(1);
      expect(component.page).toBe(1);
      expect(component.loading).toBeUndefined();
      expect(component.pdfSrc).toBeUndefined();
      expect(component.pdfBlob).toBeUndefined();
      expect(component.fileId).toBeUndefined();
      expect(component.fileName).toBeUndefined();
    });

    it('should set isTabDevice from isIOSDevice in constructor', () => {
      expect(component.isTabDevice).toBeDefined();
      expect(typeof component.isTabDevice).toBe('boolean');
    });
  });

  describe('ngOnInit', () => {
    /**
     * The spinner must outlast the DOWNLOAD and come down only once a page is PAINTED. Rendering is the
     * slow half (pdf.js fetches and starts its worker, parses, paints), so clearing `loading` when the
     * blob arrived left the spinner gone and the canvas still empty — a blank page that reads as hung,
     * and only on the first open, because the worker is cached afterwards.
     */
    it('should show the spinner and KEEP loading true until a page has rendered', () => {
      const fakeBlob = new Blob(['test'], { type: 'application/pdf' });
      mockDocumentService.getFileByOID.and.returnValue(of(fakeBlob));
      spyOn(URL, 'createObjectURL').and.returnValue('blob:http://dummy/blob123');

      component.ngOnInit();

      expect(mockSpinner.show).toHaveBeenCalledWith(undefined, {
        color: 'var(--alloy-alias-color-graphic-brand)',
      });
      // Blob in hand, nothing painted yet.
      expect(component.loading).toBeTrue();
      expect(mockSpinner.hide).not.toHaveBeenCalled();
    });

    it('should extract fileId and fileName from route query params', () => {
      const fakeBlob = new Blob(['test'], { type: 'application/pdf' });
      mockDocumentService.getFileByOID.and.returnValue(of(fakeBlob));
      spyOn(URL, 'createObjectURL').and.returnValue('blob:http://dummy/blob123');

      component.ngOnInit();

      expect(component.fileId).toBe('123');
      expect(component.fileName).toBe('TestDocument');
    });

    it('should claim sessionID from one-time nonce and delete the entry', () => {
      // The compile-viewer writes the real sessionID under a throwaway key; pdf-viewer claims+deletes it
      // so the raw sessionID never survives in the URL after first load
      setupRoute({ id: '123', name: 'Doc', sessionTokenKey: 'token-key-1' });
      (component as any).route = mockRoute;
      spyOn(localStorage, 'getItem').and.callFake((key: string) => key === 'token-key-1' ? '456' : null);
      const removeItemSpy = spyOn(localStorage, 'removeItem');
      const fakeBlob = new Blob(['test'], { type: 'application/pdf' });
      mockDocumentService.getFileByOID.and.returnValue(of(fakeBlob));
      spyOn(URL, 'createObjectURL').and.returnValue('blob:http://dummy/blob');

      component.ngOnInit();

      expect(component['sessionID']).toBe('456');
      expect(removeItemSpy).toHaveBeenCalledWith('token-key-1');
    });

    it('should default sessionID to empty string when not in params', () => {
      const fakeBlob = new Blob(['test'], { type: 'application/pdf' });
      mockDocumentService.getFileByOID.and.returnValue(of(fakeBlob));
      spyOn(URL, 'createObjectURL').and.returnValue('blob:http://dummy/blob');

      component.ngOnInit();

      expect(component['sessionID']).toBe('');
    });

    it('should register the storage event listener for cross-tab session logout', () => {
      mockDocumentService.getFileByOID.and.returnValue(of(new Blob(['test'])));
      spyOn(URL, 'createObjectURL').and.returnValue('blob:http://dummy/blob');
      const addListenerSpy = spyOn(window, 'addEventListener').and.callThrough();

      component.ngOnInit();

      expect(addListenerSpy).toHaveBeenCalledWith('storage', component['storageListener']);
    });

    describe('when fileId is present', () => {
      it('should call documentService.getFileByOID with fileId', () => {
        const fakeBlob = new Blob(['test'], { type: 'application/pdf' });
        mockDocumentService.getFileByOID.and.returnValue(of(fakeBlob));
        spyOn(URL, 'createObjectURL').and.returnValue('blob:http://dummy/blob123');

        component.ngOnInit();

        expect(mockDocumentService.getFileByOID).toHaveBeenCalledWith('123');
      });

      it('should set pdfSrc/pdfBlob and mount the viewer, without yet calling the load finished', () => {
        const fakeBlob = new Blob(['test'], { type: 'application/pdf' });
        mockDocumentService.getFileByOID.and.returnValue(of(fakeBlob));
        spyOn(URL, 'createObjectURL').and.returnValue('blob:http://dummy/blob123');

        component.ngOnInit();

        expect(URL.createObjectURL).toHaveBeenCalledWith(fakeBlob);
        expect(mockSanitizer.bypassSecurityTrustResourceUrl).toHaveBeenCalledWith('blob:http://dummy/blob123');
        expect(component.pdfSrc).toBe('blob:http://dummy/blob123');
        expect(component.pdfBlob).toBe(fakeBlob);
        // `hasPdf` mounts the viewer so it can start rendering; the spinner stays until it reports a paint.
        expect(component.hasPdf).toBeTrue();
        expect(component.loading).toBeTrue();
        expect(mockSpinner.hide).not.toHaveBeenCalled();

        component.onPageRendered();

        expect(component.loading).toBeFalse();
        expect(mockSpinner.hide).toHaveBeenCalled();
      });

      it('should handle null blob (from catchError) without setting pdfSrc', () => {
        mockDocumentService.getFileByOID.and.returnValue(of(null));

        component.ngOnInit();

        expect(mockSanitizer.bypassSecurityTrustResourceUrl).not.toHaveBeenCalled();
        expect(component.pdfSrc).toBeUndefined();
        expect(component.pdfBlob).toBeUndefined();
      });
    });

    describe('when fileId is null', () => {
      it('should not call documentService.getFileByOID', () => {
        (component as any).route = {
          queryParamMap: of({ get: (_key: string) => null }),
        };

        component.ngOnInit();

        expect(mockDocumentService.getFileByOID).not.toHaveBeenCalled();
      });
    });

    describe('when schedOid param is present (no id, no filePath)', () => {
      beforeEach(() => {
        setupRoute({ id: null, name: 'ScheduledRpt', schedOid: '6667||35986', filePath: null });
        (component as any).route = mockRoute;
      });

      it('should call scheduledReportService.openSchedReport with the OID', () => {
        const fakeBlob = new Blob(['pdf'], { type: 'application/pdf' });
        mockScheduledReportService.openSchedReport.and.returnValue(of(fakeBlob));
        spyOn(URL, 'createObjectURL').and.returnValue('blob:http://dummy/sched');

        component.ngOnInit();

        expect(mockScheduledReportService.openSchedReport).toHaveBeenCalledWith('6667||35986');
      });

      it('should set pdfSrc and pdfBlob on success, and finish only once rendered', () => {
        const fakeBlob = new Blob(['pdf'], { type: 'application/pdf' });
        mockScheduledReportService.openSchedReport.and.returnValue(of(fakeBlob));
        spyOn(URL, 'createObjectURL').and.returnValue('blob:http://dummy/sched');

        component.ngOnInit();

        expect(component.pdfBlob).toBe(fakeBlob);
        expect(component.pdfSrc).toBeTruthy();
        expect(component.loading).toBeTrue();

        component.onPageRendered();

        expect(component.loading).toBeFalse();
        expect(mockSpinner.hide).toHaveBeenCalled();
      });

      it('should show error modal and not set pdfSrc when openSchedReport fails', () => {
        mockScheduledReportService.openSchedReport.and.returnValue(throwError(() => new Error('render error')));
        spyOn(console, 'error');
        spyOn(component, 'openMessage');

        component.ngOnInit();

        expect(component.pdfSrc).toBeUndefined();
        expect(component.loading).toBeFalse();
        expect(mockSpinner.hide).toHaveBeenCalled();
        expect(component.openMessage).toHaveBeenCalledWith(
          '',
          'Unable to fetch the report for preview from the database',
          MessageIcon.error,
          jasmine.any(Array),
          true
        );
      });

      it('should not call documentService.getFileByOID when schedOid is present', () => {
        mockScheduledReportService.openSchedReport.and.returnValue(of(new Blob()));
        spyOn(URL, 'createObjectURL').and.returnValue('blob:x');

        component.ngOnInit();

        expect(mockDocumentService.getFileByOID).not.toHaveBeenCalled();
      });
    });

    describe('when filePath param is present (takes precedence over id and schedOid)', () => {
      beforeEach(() => {
        setupRoute({ id: '123', name: 'Doc', schedOid: '6667||35986', filePath: '/docs/report.pdf' });
        (component as any).route = mockRoute;
      });

      it('should call documentService.downloadDocumentViewer with filePath', () => {
        const fakeBlob = new Blob(['pdf'], { type: 'application/pdf' });
        mockDocumentService.downloadDocumentViewer.and.returnValue(of(fakeBlob));
        spyOn(URL, 'createObjectURL').and.returnValue('blob:http://dummy/file');

        component.ngOnInit();

        expect(mockDocumentService.downloadDocumentViewer).toHaveBeenCalledWith('/docs/report.pdf');
        expect(mockDocumentService.getFileByOID).not.toHaveBeenCalled();
        expect(mockScheduledReportService.openSchedReport).not.toHaveBeenCalled();
      });
    });

    describe('when no id, filePath, or schedOid is present', () => {
      it('should not call any document service and blob$ should be null', () => {
        (component as any).route = {
          queryParamMap: of({ get: (_key: string) => null }),
        };

        component.ngOnInit();

        expect(mockDocumentService.getFileByOID).not.toHaveBeenCalled();
        expect(mockDocumentService.downloadDocumentViewer).not.toHaveBeenCalled();
        expect(mockScheduledReportService.openSchedReport).not.toHaveBeenCalled();
      });

      /** Nothing will ever arrive to render, so the spinner must not be left sitting over a blank page. */
      it('should hide the spinner and report it rather than spinning forever', () => {
        (component as any).route = {
          queryParamMap: of({ get: (_key: string) => null }),
        };
        spyOn(component, 'openMessage');

        component.ngOnInit();

        expect(component.loading).toBeFalse();
        expect(mockSpinner.hide).toHaveBeenCalled();
        expect(component.openMessage).toHaveBeenCalledWith(
          '',
          'No report was supplied to preview.',
          MessageIcon.error,
          jasmine.any(Array),
          true
        );
      });
    });

    describe('error handling', () => {
      it('should catch API error, hide spinner, set loading false, and show error message', () => {
        mockDocumentService.getFileByOID.and.returnValue(throwError(() => new Error('Network error')));
        spyOn(console, 'error');
        spyOn(component, 'openMessage');

        component.ngOnInit();

        expect(console.error).toHaveBeenCalledWith('Error loading PDF:', jasmine.any(Error));
        expect(component.loading).toBeFalse();
        expect(mockSpinner.hide).toHaveBeenCalled();
        expect(component.openMessage).toHaveBeenCalledWith(
          '',
          'Unable to fetch the report for preview from the database',
          MessageIcon.error,
          [
            {
              text: 'OK',
              value: 'OK',
              buttonType: MessageButtonType.secondary,
              action: MessageAction.close,
            },
          ],
          true
        );
      });

      it('should not set pdfSrc after API error (blob is null from catchError)', () => {
        mockDocumentService.getFileByOID.and.returnValue(throwError(() => new Error('Network error')));
        spyOn(console, 'error');
        spyOn(component, 'openMessage');

        component.ngOnInit();

        expect(component.pdfSrc).toBeUndefined();
        expect(component.pdfBlob).toBeUndefined();
      });
    });
  });

  describe('onPagesLoaded', () => {
    it('should set numOfDocuments from event.pagesCount', () => {
      component.onPagesLoaded({ pagesCount: 5 });
      expect(component.numOfDocuments).toBe(5);
    });

    it('should handle single page document', () => {
      component.onPagesLoaded({ pagesCount: 1 });
      expect(component.numOfDocuments).toBe(1);
    });

    /** Pages loaded is NOT painted — the spinner belongs to the paint, so this must not clear it. */
    it('should leave the spinner up, because loaded is not yet rendered', () => {
      component.loading = true;
      component.onPagesLoaded({ pagesCount: 3 });
      expect(component.loading).toBeTrue();
      expect(mockSpinner.hide).not.toHaveBeenCalled();
    });

    /** No pages means `pageRendered` will never fire, so waiting for it would hang the spinner forever. */
    it('should stop waiting when the document reports no pages at all', () => {
      component.loading = true;
      component.onPagesLoaded({ pagesCount: 0 });
      expect(component.loading).toBeFalse();
      expect(mockSpinner.hide).toHaveBeenCalled();
    });
  });

  describe('finishing the render', () => {
    it('should clear loading and hide the spinner on the first painted page', () => {
      component.loading = true;
      component.onPageRendered();
      expect(component.loading).toBeFalse();
      expect(mockSpinner.hide).toHaveBeenCalledTimes(1);
    });

    /** `pageRendered` fires per page; only the first ends the load. */
    it('should ignore later painted pages', () => {
      component.loading = true;
      component.onPageRendered();
      component.onPageRendered();
      component.onPageRendered();
      expect(mockSpinner.hide).toHaveBeenCalledTimes(1);
    });

    /**
     * The blob downloaded fine, so the HTTP `catchError` never ran — a render failure is the only thing
     * left that can stop the paint, and without this the spinner would cover a blank page indefinitely.
     */
    it('should surface a render failure instead of spinning forever', () => {
      component.loading = true;
      spyOn(console, 'error');
      spyOn(component, 'openMessage');

      component.onPdfLoadingFailed(new Error('bad xref'));

      expect(component.loading).toBeFalse();
      expect(mockSpinner.hide).toHaveBeenCalled();
      expect(component.openMessage).toHaveBeenCalledWith(
        '',
        'Unable to display the report preview.',
        MessageIcon.error,
        jasmine.any(Array),
        true
      );
    });
  });

  describe('onPageChange', () => {
    it('should set page from event.detail.page when truthy', () => {
      component.onPageChange({ detail: { page: 3 } });
      expect(component.page).toBe(3);
    });

    it('should default to 1 when event.detail.page is 0 (falsy)', () => {
      component.onPageChange({ detail: { page: 0 } });
      expect(component.page).toBe(1);
    });

    it('should default to 1 when event.detail.page is undefined', () => {
      component.onPageChange({ detail: {} });
      expect(component.page).toBe(1);
    });

    it('should default to 1 when event.detail.page is null', () => {
      component.onPageChange({ detail: { page: null } });
      expect(component.page).toBe(1);
    });
  });

  describe('downloadPdf', () => {
    it('should call saveAs with pdfBlob and correct filename', () => {
      const fakeBlob = new Blob(['pdf content'], { type: 'application/pdf' });
      component.pdfBlob = fakeBlob;
      component.fileName = 'MyReport';
      spyOn(fileSaver, 'saveAs');

      component.downloadPdf();

      expect(fileSaver.saveAs).toHaveBeenCalledWith(fakeBlob, 'MyReport.pdf');
    });
  });

  describe('openMessage', () => {
    it('should call modalService.show with MessageComponent and correct options', () => {
      const responseButtons = [
        {
          text: 'OK',
          value: 'OK',
          buttonType: MessageButtonType.secondary,
          action: MessageAction.close,
        },
      ];
      spyOn(Utilities, 'getModalOptions').and.returnValue({
        initialState: {
          title: 'Test Title',
          message: 'Test message',
          icon: MessageIcon.error,
          responseButtons,
        },
        class: 'message-dialog',
      } as any);

      component.openMessage('Test Title', 'Test message', MessageIcon.error, responseButtons, false);

      expect(Utilities.getModalOptions).toHaveBeenCalledWith(
        {
          title: 'Test Title',
          message: 'Test message',
          icon: MessageIcon.error,
          responseButtons,
        },
        'message-dialog'
      );
      expect(modalServiceSpy.show).toHaveBeenCalledWith(MessageComponent, jasmine.any(Object));
      expect(component.messageRef).toBeDefined();
    });

    it('should call window.close when error is true and modal hides', () => {
      spyOn(Utilities, 'getModalOptions').and.returnValue({
        initialState: {},
        class: 'message-dialog',
      } as any);
      spyOn(window, 'close');

      component.openMessage('Error', '', MessageIcon.error, [], true);

      // Trigger onHide
      modalRef.onHide.emit();

      expect(window.close).toHaveBeenCalled();
    });

    it('should NOT call window.close when error is false and modal hides', () => {
      spyOn(Utilities, 'getModalOptions').and.returnValue({
        initialState: {},
        class: 'message-dialog',
      } as any);
      spyOn(window, 'close');

      component.openMessage('Info', '', MessageIcon.info, [], false);

      // Trigger onHide
      modalRef.onHide.emit();

      expect(window.close).not.toHaveBeenCalled();
    });

    it('should use empty array as default for responsebuttons', () => {
      spyOn(Utilities, 'getModalOptions').and.returnValue({
        initialState: {},
        class: 'message-dialog',
      } as any);

      component.openMessage('Title', 'Msg', MessageIcon.info, undefined, false);

      expect(Utilities.getModalOptions).toHaveBeenCalledWith(
        {
          title: 'Title',
          message: 'Msg',
          icon: MessageIcon.info,
          responseButtons: [],
        },
        'message-dialog'
      );
    });
  });

  describe('ngOnDestroy', () => {
    it('should remove the storage event listener to prevent memory leaks', () => {
      const removeListenerSpy = spyOn(window, 'removeEventListener');
      component.ngOnDestroy();
      expect(removeListenerSpy).toHaveBeenCalledWith('storage', component['storageListener']);
    });

    it('should unsubscribe all active subscriptions', () => {
      const unsubscribeSpy = spyOn(component.subSink, 'unsubscribe');
      component.ngOnDestroy();
      expect(unsubscribeSpy).toHaveBeenCalled();
    });
  });

  describe('CROSS-TAB SESSION LOGOUT (storageListener)', () => {
    beforeEach(() => {
      component['sessionID'] = '999';
    });

    it('should ignore storage events with a key other than doc-viewer-session', () => {
      spyOn(component, 'openMessage');
      spyOn(component.subSink, 'unsubscribe');
      component['storageListener'](new StorageEvent('storage', { key: 'some-other-key' }));
      expect(component.openMessage).not.toHaveBeenCalled();
      expect(component.subSink.unsubscribe).not.toHaveBeenCalled();
    });

    it('should do nothing when sessionID is empty (tab never received a session)', () => {
      component['sessionID'] = '';
      spyOn(component, 'openMessage');
      spyOn(component.subSink, 'unsubscribe');
      spyOn(localStorage, 'getItem').and.returnValue('999');
      component['storageListener'](new StorageEvent('storage', { key: 'doc-viewer-session' }));
      expect(component.openMessage).not.toHaveBeenCalled();
      expect(component.subSink.unsubscribe).not.toHaveBeenCalled();
    });

    it('should do nothing when LOGOUT_SESSION does not match sessionID', () => {
      spyOn(component, 'openMessage');
      spyOn(component.subSink, 'unsubscribe');
      spyOn(localStorage, 'getItem').and.returnValue('111');
      component['storageListener'](new StorageEvent('storage', { key: 'doc-viewer-session' }));
      expect(component.openMessage).not.toHaveBeenCalled();
      expect(component.subSink.unsubscribe).not.toHaveBeenCalled();
    });

    it('should unsubscribe, hide spinner, and show session-expired message when LOGOUT_SESSION matches sessionID', () => {
      const unsubscribeSpy = spyOn(component.subSink, 'unsubscribe');
      spyOn(component, 'openMessage');
      spyOn(localStorage, 'getItem').and.returnValue('999');
      component['storageListener'](new StorageEvent('storage', { key: 'doc-viewer-session' }));
      expect(unsubscribeSpy).toHaveBeenCalled();
      expect(mockSpinner.hide).toHaveBeenCalled();
      expect(component.openMessage).toHaveBeenCalledWith(
        '',
        'Your session has expired. Please close this tab.',
        MessageIcon.error,
        [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.secondary, action: MessageAction.close }],
        true
      );
    });

    it('should not trigger when LOGOUT_SESSION is NaN (malformed storage value)', () => {
      // parseInt('not-a-number', 10) is NaN; NaN !== 999, so the guard must stay closed
      spyOn(component, 'openMessage');
      spyOn(localStorage, 'getItem').and.returnValue('not-a-number');
      component['storageListener'](new StorageEvent('storage', { key: 'doc-viewer-session' }));
      expect(component.openMessage).not.toHaveBeenCalled();
    });
  });
});
