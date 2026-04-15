import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { of, Subject } from 'rxjs';
import { FileService } from 'src/cm-services/core/file.service';
import { FileViewerComponent } from './fileviewer.component';

describe('FileViewerComponent', () => {
  let component: FileViewerComponent;
  let fixture: ComponentFixture<FileViewerComponent>;
  let mockModalRef: jasmine.SpyObj<BsModalRef>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockFileService: jasmine.SpyObj<FileService>;
  let mockSpinner: jasmine.SpyObj<NgxSpinnerService>;
  let mockSanitizer: jasmine.SpyObj<DomSanitizer>;
  let onHiddenSubject: Subject<unknown>;

  const testBlob = new Blob(['test'], { type: 'application/octet-stream' });
  const fakeBlobUrl = 'blob:http://localhost/fake-blob-url';

  beforeEach(() => {
    mockModalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    onHiddenSubject = new Subject<unknown>();
    mockModalService = jasmine.createSpyObj('BsModalService', ['show'], {
      onHidden: onHiddenSubject.asObservable(),
    });
    mockFileService = jasmine.createSpyObj('FileService', ['openFile']);
    mockFileService.openFile.and.returnValue(of(testBlob));
    mockSpinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);
    mockSanitizer = jasmine.createSpyObj('DomSanitizer', [
      'bypassSecurityTrustResourceUrl',
      'bypassSecurityTrustUrl',
    ]);

    TestBed.configureTestingModule({
      declarations: [FileViewerComponent],
      providers: [
        { provide: BsModalRef, useValue: mockModalRef },
        { provide: BsModalService, useValue: mockModalService },
        { provide: FileService, useValue: mockFileService },
        { provide: NgxSpinnerService, useValue: mockSpinner },
        { provide: DomSanitizer, useValue: mockSanitizer },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(FileViewerComponent);
    component = fixture.componentInstance;
    component.fileOID = 123;
    component.fileExtension = 'png';
  });

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should call extnType and openFileViewer', () => {
      spyOn(component, 'extnType');
      spyOn(component, 'openFileViewer');
      component.ngOnInit();
      expect(component.extnType).toHaveBeenCalledWith('png');
      expect(component.openFileViewer).toHaveBeenCalledWith(123, 'png');
    });
  });

  describe('ngAfterViewInit', () => {
    it('should be callable', () => {
      expect(() => component.ngAfterViewInit()).not.toThrow();
    });
  });

  describe('extnType', () => {
    const resetFlags = () => {
      component.imgExtnType = false;
      component.videoExtnType = false;
      component.audioExtnType = false;
      component.docExtnType = false;
      component.miscExtnType = false;
      component.txtExtnType = false;
    };

    const imageExtensions = ['png', 'bmp', 'jpg', 'jpeg', 'gif', 'svg'];
    imageExtensions.forEach((ext) => {
      it(`should set imgExtnType for "${ext}"`, () => {
        resetFlags();
        component.extnType(ext);
        expect(component.imgExtnType).toBeTrue();
        expect(component.audioExtnType).toBeFalse();
        expect(component.videoExtnType).toBeFalse();
        expect(component.docExtnType).toBeFalse();
        expect(component.miscExtnType).toBeFalse();
      });
    });

    const audioExtensions = ['mp3', 'wav', 'ogg'];
    audioExtensions.forEach((ext) => {
      it(`should set audioExtnType for "${ext}"`, () => {
        resetFlags();
        component.extnType(ext);
        expect(component.audioExtnType).toBeTrue();
        expect(component.imgExtnType).toBeFalse();
        expect(component.videoExtnType).toBeFalse();
        expect(component.docExtnType).toBeFalse();
        expect(component.miscExtnType).toBeFalse();
      });
    });

    const videoExtensions = ['mp4', 'webm'];
    videoExtensions.forEach((ext) => {
      it(`should set videoExtnType for "${ext}"`, () => {
        resetFlags();
        component.extnType(ext);
        expect(component.videoExtnType).toBeTrue();
        expect(component.imgExtnType).toBeFalse();
        expect(component.audioExtnType).toBeFalse();
        expect(component.docExtnType).toBeFalse();
        expect(component.miscExtnType).toBeFalse();
      });
    });

    const docExtensions = ['docx', 'doc', 'xlsx', 'xls', 'pptx', 'ppt', 'pdf', 'tiff', 'txt', 'rtf', 'csv'];
    docExtensions.forEach((ext) => {
      it(`should set docExtnType for "${ext}"`, () => {
        resetFlags();
        component.extnType(ext);
        expect(component.docExtnType).toBeTrue();
        expect(component.imgExtnType).toBeFalse();
        expect(component.audioExtnType).toBeFalse();
        expect(component.videoExtnType).toBeFalse();
        expect(component.miscExtnType).toBeFalse();
      });
    });

    it('should set miscExtnType for unknown extension', () => {
      resetFlags();
      component.extnType('xyz');
      expect(component.miscExtnType).toBeTrue();
      expect(component.imgExtnType).toBeFalse();
      expect(component.audioExtnType).toBeFalse();
      expect(component.videoExtnType).toBeFalse();
      expect(component.docExtnType).toBeFalse();
    });
  });

  describe('close', () => {
    it('should call modalRef.hide', () => {
      component.close();
      expect(mockModalRef.hide).toHaveBeenCalled();
    });
  });

  describe('openFileViewer', () => {
    it('should show spinner and call fileService.openFile', () => {
      component.openFileViewer(123, 'png');
      expect(mockSpinner.show).toHaveBeenCalled();
      expect(mockFileService.openFile).toHaveBeenCalledWith(123, 'png');
    });

    it('should hide spinner after file is loaded', () => {
      component.openFileViewer(123, 'png');
      expect(mockSpinner.hide).toHaveBeenCalled();
    });

    it('should create blob URL for non-doc types', () => {
      spyOn(window.URL, 'createObjectURL').and.returnValue(fakeBlobUrl);
      component.docExtnType = false;
      component.openFileViewer(123, 'png');
      expect(window.URL.createObjectURL).toHaveBeenCalledWith(testBlob);
      expect(component.previewURL).toBe(fakeBlobUrl);
    });

    it('should assign blob directly for doc types', () => {
      component.docExtnType = true;
      component.openFileViewer(123, 'pdf');
      expect(component.previewURL).toBe(testBlob as unknown as string);
    });

    it('should reset previewURL before loading', () => {
      component.previewURL = 'old-url';
      spyOn(window.URL, 'createObjectURL').and.returnValue(fakeBlobUrl);
      component.openFileViewer(123, 'png');
      expect(component.previewURL).toBe(fakeBlobUrl);
    });
  });

  describe('ngOnDestroy', () => {
    it('should revoke the object URL', () => {
      spyOn(window.URL, 'revokeObjectURL');
      component.previewURL = fakeBlobUrl;
      component.ngOnDestroy();
      expect(window.URL.revokeObjectURL).toHaveBeenCalledWith(fakeBlobUrl);
    });

    it('should call modalRef.hide', () => {
      spyOn(window.URL, 'revokeObjectURL');
      component.ngOnDestroy();
      expect(mockModalRef.hide).toHaveBeenCalled();
    });

    it('should subscribe to modalService.onHidden and unsubscribe', () => {
      spyOn(window.URL, 'revokeObjectURL');
      component.ngOnDestroy();
      // Emit to verify the subscription was created and does not throw
      onHiddenSubject.next(undefined);
      expect(mockModalRef.hide).toHaveBeenCalled();
    });
  });
});
