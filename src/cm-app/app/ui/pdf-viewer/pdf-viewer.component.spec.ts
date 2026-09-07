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
import * as fileSaver from 'file-saver';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { Utilities } from 'src/cm-core/classes/utilities';

describe('PdfViewerComponent', () => {
  let component: PdfViewerComponent;
  let fixture: ComponentFixture<PdfViewerComponent>;

  let mockSpinner: any;
  let mockSanitizer: any;
  let mockDocumentService: any;
  let mockRoute: any;
  let modalServiceSpy: jasmine.SpyObj<BsModalService>;
  let modalRef: any;

  function setupRoute(id: string | null, name: string | null) {
    mockRoute = {
      queryParamMap: of({
        get: (key: string) => {
          if (key === 'id') return id;
          if (key === 'name') return name;
          return null;
        },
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
    };

    setupRoute('123', 'TestDocument');

    await TestBed.configureTestingModule({
      imports: [PdfViewerComponent, HttpClientModule],
      providers: [
        { provide: NgxSpinnerService, useValue: mockSpinner },
        { provide: DomSanitizer, useValue: mockSanitizer },
        { provide: DocumentViewerService, useValue: mockDocumentService },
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
    it('should show spinner and set loading to true', () => {
      const fakeBlob = new Blob(['test'], { type: 'application/pdf' });
      mockDocumentService.getFileByOID.and.returnValue(of(fakeBlob));
      spyOn(URL, 'createObjectURL').and.returnValue('blob:http://dummy/blob123');

      component.ngOnInit();

      expect(mockSpinner.show).toHaveBeenCalledWith(undefined, {
        color: 'var(--alloy-alias-color-graphic-brand)',
      });
      expect(component.loading).toBeFalse();
    });

    it('should extract fileId and fileName from route query params', () => {
      const fakeBlob = new Blob(['test'], { type: 'application/pdf' });
      mockDocumentService.getFileByOID.and.returnValue(of(fakeBlob));
      spyOn(URL, 'createObjectURL').and.returnValue('blob:http://dummy/blob123');

      component.ngOnInit();

      expect(component.fileId).toBe('123');
      expect(component.fileName).toBe('TestDocument');
    });

    describe('when fileId is present', () => {
      it('should call documentService.getFileByOID with fileId', () => {
        const fakeBlob = new Blob(['test'], { type: 'application/pdf' });
        mockDocumentService.getFileByOID.and.returnValue(of(fakeBlob));
        spyOn(URL, 'createObjectURL').and.returnValue('blob:http://dummy/blob123');

        component.ngOnInit();

        expect(mockDocumentService.getFileByOID).toHaveBeenCalledWith('123');
      });

      it('should set pdfSrc, pdfBlob, loading=false and hide spinner on success', () => {
        const fakeBlob = new Blob(['test'], { type: 'application/pdf' });
        mockDocumentService.getFileByOID.and.returnValue(of(fakeBlob));
        spyOn(URL, 'createObjectURL').and.returnValue('blob:http://dummy/blob123');

        component.ngOnInit();

        expect(URL.createObjectURL).toHaveBeenCalledWith(fakeBlob);
        expect(mockSanitizer.bypassSecurityTrustResourceUrl).toHaveBeenCalledWith(
          'blob:http://dummy/blob123'
        );
        expect(component.pdfSrc).toBe('blob:http://dummy/blob123');
        expect(component.pdfBlob).toBe(fakeBlob);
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
        // Override the route's queryParamMap to return null for 'id'
        (component as any).route = {
          queryParamMap: of({
            get: (key: string) => null,
          }),
        };

        component.ngOnInit();

        expect(mockDocumentService.getFileByOID).not.toHaveBeenCalled();
      });
    });

    describe('error handling', () => {
      it('should catch API error, hide spinner, set loading false, and show error message', () => {
        mockDocumentService.getFileByOID.and.returnValue(
          throwError(() => new Error('Network error'))
        );
        spyOn(console, 'error');
        spyOn(component, 'openMessage');

        component.ngOnInit();

        expect(console.error).toHaveBeenCalledWith(
          'Error loading PDF:',
          jasmine.any(Error)
        );
        expect(component.loading).toBeFalse();
        expect(mockSpinner.hide).toHaveBeenCalled();
        expect(component.openMessage).toHaveBeenCalledWith(
          'API error:Failed to load pdf',
          '',
          MessageIcon.error,
          [
            {
              text: 'OK',
              value: 'OK',
              buttonType: MessageButtonType.secondary,
              action: MessageAction.close,
            },
          ],
          false
        );
      });

      it('should not set pdfSrc after API error (blob is null from catchError)', () => {
        mockDocumentService.getFileByOID.and.returnValue(
          throwError(() => new Error('Network error'))
        );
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

      component.openMessage(
        'Test Title',
        'Test message',
        MessageIcon.error,
        responseButtons,
        false
      );

      expect(Utilities.getModalOptions).toHaveBeenCalledWith(
        {
          title: 'Test Title',
          message: 'Test message',
          icon: MessageIcon.error,
          responseButtons,
        },
        'message-dialog'
      );
      expect(modalServiceSpy.show).toHaveBeenCalledWith(
        MessageComponent,
        jasmine.any(Object)
      );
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
});
