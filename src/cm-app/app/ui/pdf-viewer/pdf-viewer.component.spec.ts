import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ActivatedRoute } from '@angular/router';
import { DomSanitizer } from '@angular/platform-browser';
import { NgxSpinnerService } from 'ngx-spinner';
import { PdfViewerComponent } from './pdf-viewer.component';
import { DocumentViewerService } from 'projects/cm-midas-api/api/documentViewer.service';
import { HttpClientModule } from '@angular/common/http';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { EventEmitter } from '@angular/core';

describe('PdfViewerComponent', () => {
  let component: PdfViewerComponent;
  let fixture: ComponentFixture<PdfViewerComponent>;

  let mockSpinner: any;
  let mockSanitizer: any;
  let mockDocumentService: any;
  let mockRoute: any;
  let modalServiceSpy: jasmine.SpyObj<BsModalService>;
  let modalRef;

  beforeEach(async () => {
    modalRef = new BsModalRef() as any;
    modalRef.content = { value: '' };
    modalRef.onHide = new EventEmitter<any>(); // <-- key part
    modalServiceSpy = jasmine.createSpyObj('BsModalService', ['show'], { onHide: new EventEmitter() });
    modalServiceSpy.show.and.returnValue(modalRef);

    mockSpinner = {
      show: jasmine.createSpy('show'),
      hide: jasmine.createSpy('hide'),
      getSpinner: jasmine.createSpy('getSpinner').and.returnValue(of({})), // 👈 return observable
    };

    mockSanitizer = {
      bypassSecurityTrustResourceUrl: jasmine.createSpy('bypassSecurityTrustResourceUrl').and.callFake((url) => url),
      bypassSecurityTrustHtml: jasmine.createSpy('bypassSecurityTrustHtml').and.callFake((html) => html),
    };

    mockDocumentService = {
      getFileByOID: jasmine.createSpy('getFileByOID'),
    };

    mockRoute = {
      queryParamMap: of({
        get: (key: string) => (key === 'id' ? '123' : null),
      }),
    };

    await TestBed.configureTestingModule({
      imports: [PdfViewerComponent, HttpClientModule], // standalone component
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

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show spinner, fetch file, set pdfSrc, and hide spinner', () => {
    // Arrange
    const fakeBlob = new Blob(['test'], { type: 'application/pdf' });
    mockDocumentService.getFileByOID.and.returnValue(of(fakeBlob));
    spyOn(URL, 'createObjectURL').and.returnValue('blob:http://dummy/blob123');

    // Act
    fixture.detectChanges(); // triggers ngOnInit

    // Assert
    expect(mockSpinner.show).toHaveBeenCalledWith(undefined, {
      color: 'var(--alloy-alias-color-graphic-brand)',
    });
    expect(component.fileId).toBe('123');
    expect(mockDocumentService.getFileByOID).toHaveBeenCalledWith('123');
    expect(URL.createObjectURL).toHaveBeenCalledWith(fakeBlob);
    expect(mockSanitizer.bypassSecurityTrustResourceUrl).toHaveBeenCalledWith('blob:http://dummy/blob123');
    expect(component.pdfSrc).toBe('blob:http://dummy/blob123');
    expect(component.loading).toBeFalse();
    expect(mockSpinner.hide).toHaveBeenCalled();
  });
});
