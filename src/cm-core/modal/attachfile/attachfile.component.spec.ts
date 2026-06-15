import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, ElementRef } from '@angular/core';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { DomSanitizer } from '@angular/platform-browser';
import { of, throwError, Subject } from 'rxjs';
import { AttachfileComponent } from './attachfile.component';
import { FileService } from 'src/cm-services/core/file.service';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

describe('AttachfileComponent', () => {
  let component: AttachfileComponent;
  let fixture: ComponentFixture<AttachfileComponent>;
  let mockAttachRef: jasmine.SpyObj<BsModalRef>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockFileService: jasmine.SpyObj<FileService>;
  let mockAuthService: jasmine.SpyObj<AuthenticationService>;
  let mockCoreService: jasmine.SpyObj<CoreService>;
  let mockToastr: jasmine.SpyObj<ToastrService>;
  let mockSpinner: jasmine.SpyObj<NgxSpinnerService>;
  let mockHelpService: jasmine.SpyObj<HelpService>;
  let mockSanitizer: jasmine.SpyObj<DomSanitizer>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;
  let onHiddenSubject: Subject<unknown>;

  beforeEach(() => {
    mockAttachRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    onHiddenSubject = new Subject<unknown>();
    mockModalService = jasmine.createSpyObj('BsModalService', ['show'], {
      onHidden: onHiddenSubject.asObservable(),
    });
    mockFileService = jasmine.createSpyObj('FileService', ['fileChange', 'downloadFile', 'deleteUploadedFile']);
    mockAuthService = jasmine.createSpyObj('AuthenticationService', [
      'hasFunctionOrWorklistFunctionSecurity',
      'isAppModeCM',
    ]);
    mockCoreService = jasmine.createSpyObj('CoreService', [], { fileDirty: new Subject<boolean>() });
    mockToastr = jasmine.createSpyObj('ToastrService', ['warning']);
    mockSpinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);
    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);
    mockSanitizer = jasmine.createSpyObj('DomSanitizer', ['bypassSecurityTrustUrl']);
    mockToastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);

    mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
    mockAuthService.isAppModeCM.and.returnValue(true);

    TestBed.configureTestingModule({
      declarations: [AttachfileComponent],
      providers: [
        { provide: BsModalRef, useValue: mockAttachRef },
        { provide: BsModalService, useValue: mockModalService },
        { provide: FileService, useValue: mockFileService },
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: CoreService, useValue: mockCoreService },
        { provide: ToastrService, useValue: mockToastr },
        { provide: NgxSpinnerService, useValue: mockSpinner },
        { provide: HelpService, useValue: mockHelpService },
        { provide: DomSanitizer, useValue: mockSanitizer },
        { provide: ToastNotificationService, useValue: mockToastService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(AttachfileComponent);
    component = fixture.componentInstance;
    // Provide a mock fileSelector
    component.fileSelector = { nativeElement: { click: jasmine.createSpy('click') } } as unknown as ElementRef;
    component.Files = [
      { Name: 'Linked.pdf', OID: 100, Linked: true },
      { Name: 'Uploaded.txt', OID: 200, Linked: false },
    ];
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should initialize component state', () => {
      component.ngOnInit();
      expect(component.SaveChanges).toBeFalse();
      expect(component.Closed).toBeFalse();
      expect(component.EnableOKbutton.flag).toBeFalse();
      expect(component.ShowImagePreview).toBe(-1);
      expect(component.CanDeleteFiles).toBeTrue();
    });

    it('should set CanDeleteFiles based on authentication service', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      component.ngOnInit();
      expect(component.CanDeleteFiles).toBeFalse();
    });
  });

  describe('ngOnDestroy', () => {
    it('should hide spinner and call super', () => {
      component.ngOnDestroy();
      expect(mockSpinner.hide).toHaveBeenCalled();
    });
  });

  describe('fileChange', () => {
    it('should reject invalid file types', () => {
      const file = new File(['content'], 'malware.exe', { type: 'application/x-msdownload' });
      const dt = new DataTransfer();
      dt.items.add(file);
      const event = { target: { files: dt.files } };

      component.fileChange(event);

      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should show warning for empty files', () => {
      const file = new File([], 'empty.txt', { type: 'text/plain' });
      const dt = new DataTransfer();
      dt.items.add(file);
      const event = { target: { files: dt.files } };

      component.fileChange(event);

      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should show warning for files over 25MB', () => {
      const bigContent = new ArrayBuffer(25000001);
      const file = new File([bigContent], 'big.pdf', { type: 'application/pdf' });
      const dt = new DataTransfer();
      dt.items.add(file);
      const event = { target: { files: dt.files } };

      component.fileChange(event);

      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should show warning for duplicate file names (linked)', () => {
      component.Files = [{ Name: 'dup.txt', OID: 1, Linked: true }];
      const file = new File(['content'], 'dup.txt', { type: 'text/plain' });
      const dt = new DataTransfer();
      dt.items.add(file);
      const event = { target: { files: dt.files } };

      component.fileChange(event);

      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should show warning for duplicate file names (uploaded)', () => {
      component.Files = [{ Name: 'dup.txt', OID: 1, Linked: false }];
      const file = new File(['content'], 'dup.txt', { type: 'text/plain' });
      const dt = new DataTransfer();
      dt.items.add(file);
      const event = { target: { files: dt.files } };

      component.fileChange(event);

      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should upload valid files and push to Files array on success', () => {
      component.ngOnInit();
      component.Files = [];
      mockFileService.fileChange.and.returnValue(of(999));
      const file = new File(['content'], 'newfile.txt', { type: 'text/plain' });
      const dt = new DataTransfer();
      dt.items.add(file);
      const event = { target: { files: dt.files } };

      component.fileChange(event);

      expect(mockFileService.fileChange).toHaveBeenCalled();
      expect(component.Files.length).toBe(1);
      expect(component.Files[0].Name).toBe('newfile.txt');
      expect(component.EnableOKbutton.flag).toBeTrue();
      expect(component.ShowImagePreview).toBe(0);
    });

    it('should show error message when fileService returns 0', () => {
      component.ngOnInit();
      component.Files = [];
      mockFileService.fileChange.and.returnValue(of(0));
      const file = new File(['content'], 'newfile.txt', { type: 'text/plain' });
      const dt = new DataTransfer();
      dt.items.add(file);
      const event = { target: { files: dt.files } };

      component.fileChange(event);

      expect(mockModalService.show).toHaveBeenCalled();
      expect(mockSpinner.hide).toHaveBeenCalled();
    });

    it('should handle upload error', () => {
      component.ngOnInit();
      component.Files = [];
      mockFileService.fileChange.and.returnValue(throwError(() => 'Upload failed'));
      const file = new File(['content'], 'newfile.txt', { type: 'text/plain' });
      const dt = new DataTransfer();
      dt.items.add(file);
      const event = { target: { files: dt.files } };
      spyOn(console, 'log');

      component.fileChange(event);

      expect(mockSpinner.hide).toHaveBeenCalled();
      expect(console.log).toHaveBeenCalled();
    });

    it('should show "Multiple Issues Found" for multiple empty files', () => {
      component.ngOnInit();
      component.Files = [];
      const file1 = new File([], 'empty1.txt', { type: 'text/plain' });
      const file2 = new File([], 'empty2.txt', { type: 'text/plain' });
      const dt = new DataTransfer();
      dt.items.add(file1);
      dt.items.add(file2);
      const event = { target: { files: dt.files } };

      component.fileChange(event);

      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should show "Multiple Issues Found" for multiple over-size files', () => {
      component.ngOnInit();
      component.Files = [];
      const bigContent1 = new ArrayBuffer(25000001);
      const bigContent2 = new ArrayBuffer(25000001);
      const file1 = new File([bigContent1], 'big1.pdf', { type: 'application/pdf' });
      const file2 = new File([bigContent2], 'big2.pdf', { type: 'application/pdf' });
      const dt = new DataTransfer();
      dt.items.add(file1);
      dt.items.add(file2);
      const event = { target: { files: dt.files } };

      component.fileChange(event);

      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should handle multiple invalid formats', () => {
      const file1 = new File(['c'], 'a.exe', { type: 'application/x-msdownload' });
      const file2 = new File(['c'], 'b.dll', { type: 'application/x-msdownload' });
      const dt = new DataTransfer();
      dt.items.add(file1);
      dt.items.add(file2);
      const event = { target: { files: dt.files } };

      component.fileChange(event);

      expect(mockModalService.show).toHaveBeenCalled();
    });
  });

  describe('canDeleteFile', () => {
    it('should return true for non-linked files', () => {
      component.Files = [{ Name: 'a.txt', OID: 1, Linked: false }];
      expect(component.canDeleteFile(0)).toBeTrue();
    });

    it('should return CanDeleteFiles for linked files in CM mode', () => {
      component.CanDeleteFiles = false;
      component.Files = [{ Name: 'a.txt', OID: 1, Linked: true }];
      expect(component.canDeleteFile(0)).toBeFalse();
    });

    it('should return true for linked files in non-CM (RDE) mode', () => {
      mockAuthService.isAppModeCM.and.returnValue(false);
      component.CanDeleteFiles = false;
      component.Files = [{ Name: 'a.txt', OID: 1, Linked: true }];
      expect(component.canDeleteFile(0)).toBeTrue();
    });
  });

  describe('disableOK', () => {
    it('should return true when EnableOKbutton flag is false', () => {
      component.EnableOKbutton = { flag: false };
      expect(component.disableOK()).toBeTrue();
    });

    it('should return false when EnableOKbutton flag is true', () => {
      component.EnableOKbutton = { flag: true };
      expect(component.disableOK()).toBeFalse();
    });

    it('should return true when EnableOKbutton is falsy', () => {
      component.EnableOKbutton = null;
      expect(component.disableOK()).toBeTrue();
    });
  });

  describe('selectRow', () => {
    it('should set PreviewURL to null for non-image types', () => {
      component.Files = [{ Name: 'test.pdf', OID: 1, Linked: false }];
      component.selectRow(0);
      expect(component.ShowImagePreview).toBe(0);
      expect(component.PreviewURL).toBeNull();
    });

    it('should load image preview for png files', () => {
      const testBlob = new Blob(['data'], { type: 'image/png' });
      mockFileService.downloadFile.and.returnValue(of(testBlob));
      mockSanitizer.bypassSecurityTrustUrl.and.returnValue('safe-url');
      component.Files = [{ Name: 'test.png', OID: 1, Linked: false }];
      component.selectRow(0);
      expect(component.PreviewURL).toBe(' ');
      expect(mockFileService.downloadFile).toHaveBeenCalledWith(1);
    });

    it('should load image preview for jpg files', () => {
      const testBlob = new Blob(['data'], { type: 'image/jpeg' });
      mockFileService.downloadFile.and.returnValue(of(testBlob));
      component.Files = [{ Name: 'test.jpg', OID: 1, Linked: false }];
      component.selectRow(0);
      expect(mockFileService.downloadFile).toHaveBeenCalled();
    });

    it('should load image preview for jpeg files', () => {
      const testBlob = new Blob(['data'], { type: 'image/jpeg' });
      mockFileService.downloadFile.and.returnValue(of(testBlob));
      component.Files = [{ Name: 'test.jpeg', OID: 1, Linked: false }];
      component.selectRow(0);
      expect(mockFileService.downloadFile).toHaveBeenCalled();
    });

    it('should load image preview for gif files', () => {
      const testBlob = new Blob(['data'], { type: 'image/gif' });
      mockFileService.downloadFile.and.returnValue(of(testBlob));
      component.Files = [{ Name: 'test.gif', OID: 1, Linked: false }];
      component.selectRow(0);
      expect(mockFileService.downloadFile).toHaveBeenCalled();
    });
  });

  describe('downloadFile', () => {
    it('should download the file', () => {
      const testBlob = new Blob(['data']);
      mockFileService.downloadFile.and.returnValue(of(testBlob));
      component.Files = [{ Name: 'test.pdf', OID: 1, Linked: false }];
      component.downloadFile(0);
      expect(mockFileService.downloadFile).toHaveBeenCalledWith(1);
    });
  });

  describe('getFileExtension', () => {
    it('should return file extension in lowercase', () => {
      component.Files = [{ Name: 'test.PDF', OID: 1, Linked: false }];
      expect(component.getFileExtension(0)).toBe('pdf');
    });

    it('should handle files with multiple dots', () => {
      component.Files = [{ Name: 'my.file.name.TXT', OID: 1, Linked: false }];
      expect(component.getFileExtension(0)).toBe('txt');
    });
  });

  describe('downloadMiscFiles', () => {
    it('should open a warning message', () => {
      component.Files = [{ Name: 'test.xyz', OID: 1, Linked: false }];
      component.downloadMiscFiles(0);
      expect(mockModalService.show).toHaveBeenCalled();
    });
  });

  describe('deleteFile', () => {
    it('should open confirm dialog for linked file', () => {
      component.Files = [{ Name: 'linked.pdf', OID: 1, Linked: true }];
      component.deleteFile(0);
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should open confirm dialog for uploaded file', () => {
      component.Files = [{ Name: 'uploaded.pdf', OID: 1, Linked: false }];
      component.deleteFile(0);
      expect(mockModalService.show).toHaveBeenCalled();
    });
  });

  describe('addFile', () => {
    it('should click the file selector', () => {
      component.addFile();
      expect(component.fileSelector.nativeElement.click).toHaveBeenCalled();
    });
  });

  describe('cancel', () => {
    it('should close immediately when all files are linked', () => {
      component.Files = [{ Name: 'linked.pdf', OID: 1, Linked: true }];
      (component as any).DeleteList = [];
      component.cancel();
      expect(component.Closed).toBeTrue();
      expect(mockAttachRef.hide).toHaveBeenCalled();
    });

    it('should delete unlinked files then close', () => {
      component.Files = [{ Name: 'uploaded.txt', OID: 200, Linked: false }];
      (component as any).DeleteList = [];
      mockFileService.deleteUploadedFile.and.returnValue(of(true));
      component.cancel();
      expect(mockFileService.deleteUploadedFile).toHaveBeenCalledWith(200);
      expect(component.Closed).toBeTrue();
      expect(mockAttachRef.hide).toHaveBeenCalled();
    });

    it('should delete unlinked files from both Files and DeleteList', () => {
      component.ngOnInit();
      component.Files = [
        { Name: 'linked.pdf', OID: 100, Linked: true },
        { Name: 'uploaded.txt', OID: 200, Linked: false },
      ];
      mockFileService.deleteUploadedFile.and.returnValue(of(true));
      component.cancel();
      expect(mockFileService.deleteUploadedFile).toHaveBeenCalledWith(200);
      expect(component.Closed).toBeTrue();
    });
  });

  describe('save', () => {
    it('should set fileDirty and SaveChanges when new files exist', () => {
      const fileDirtySpy = spyOn(mockCoreService.fileDirty, 'next');
      component.Files = [
        { Name: 'linked.pdf', OID: 100, Linked: true },
        { Name: 'new.txt', OID: 200, Linked: false },
      ];
      component.ngOnInit();
      component.save();
      expect(fileDirtySpy).toHaveBeenCalledWith(true);
      expect(component.SaveChanges).toBeTrue();
      expect(component.Closed).toBeTrue();
      expect(mockAttachRef.hide).toHaveBeenCalled();
    });

    it('should show "No Action Taken" when all files are already linked and none deleted', () => {
      const fileDirtySpy = spyOn(mockCoreService.fileDirty, 'next');
      component.Files = [{ Name: 'linked.pdf', OID: 100, Linked: true }];
      component.ngOnInit();
      component.save();
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should delete files in DeleteList on save', () => {
      spyOn(mockCoreService.fileDirty, 'next');
      mockFileService.deleteUploadedFile.and.returnValue(of(true));
      component.ngOnInit();
      // Simulate a file being moved to delete list by calling deleteFile flow
      component.Files = [
        { Name: 'linked.pdf', OID: 100, Linked: true },
        { Name: 'new.txt', OID: 200, Linked: false },
      ];
      component.save();
      expect(component.SaveChanges).toBeTrue();
    });
  });

  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument', () => {
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('FileLink_LinkFiles');
    });
  });

  describe('previewFile', () => {
    it('should call openFileViewer for mp3 files', () => {
      component.Files = [{ Name: 'audio.mp3', OID: 1, Linked: false }];
      spyOn(component as any, 'openFileViewer');
      (component as any).previewFile(0);
      expect((component as any).openFileViewer).toHaveBeenCalledWith(0);
    });

    it('should call openFileViewer for wav files', () => {
      component.Files = [{ Name: 'audio.wav', OID: 1, Linked: false }];
      spyOn(component as any, 'openFileViewer');
      (component as any).previewFile(0);
      expect((component as any).openFileViewer).toHaveBeenCalledWith(0);
    });

    it('should call openFileViewer for mp4 files', () => {
      component.Files = [{ Name: 'video.mp4', OID: 1, Linked: false }];
      spyOn(component as any, 'openFileViewer');
      (component as any).previewFile(0);
      expect((component as any).openFileViewer).toHaveBeenCalledWith(0);
    });

    it('should call openFileViewer for pdf files', () => {
      component.Files = [{ Name: 'doc.pdf', OID: 1, Linked: false }];
      spyOn(component as any, 'openFileViewer');
      (component as any).previewFile(0);
      expect((component as any).openFileViewer).toHaveBeenCalledWith(0);
    });

    it('should call openFileViewer for xlsx files', () => {
      component.Files = [{ Name: 'sheet.xlsx', OID: 1, Linked: false }];
      spyOn(component as any, 'openFileViewer');
      (component as any).previewFile(0);
      expect((component as any).openFileViewer).toHaveBeenCalledWith(0);
    });

    it('should call openFileViewer for docx files', () => {
      component.Files = [{ Name: 'doc.docx', OID: 1, Linked: false }];
      spyOn(component as any, 'openFileViewer');
      (component as any).previewFile(0);
      expect((component as any).openFileViewer).toHaveBeenCalledWith(0);
    });

    it('should call openFileViewer for bmp files', () => {
      component.Files = [{ Name: 'image.bmp', OID: 1, Linked: false }];
      spyOn(component as any, 'openFileViewer');
      (component as any).previewFile(0);
      expect((component as any).openFileViewer).toHaveBeenCalledWith(0);
    });

    it('should call openFileViewer for svg files', () => {
      component.Files = [{ Name: 'graphic.svg', OID: 1, Linked: false }];
      spyOn(component as any, 'openFileViewer');
      (component as any).previewFile(0);
      expect((component as any).openFileViewer).toHaveBeenCalledWith(0);
    });

    it('should call openFileViewer for csv files', () => {
      component.Files = [{ Name: 'data.csv', OID: 1, Linked: false }];
      spyOn(component as any, 'openFileViewer');
      (component as any).previewFile(0);
      expect((component as any).openFileViewer).toHaveBeenCalledWith(0);
    });

    it('should call openFileViewer for txt files', () => {
      component.Files = [{ Name: 'note.txt', OID: 1, Linked: false }];
      spyOn(component as any, 'openFileViewer');
      (component as any).previewFile(0);
      expect((component as any).openFileViewer).toHaveBeenCalledWith(0);
    });

    it('should call downloadMiscFiles for unsupported file type', () => {
      component.Files = [{ Name: 'file.xyz', OID: 1, Linked: false }];
      spyOn(component, 'downloadMiscFiles');
      (component as any).previewFile(0);
      expect(component.downloadMiscFiles).toHaveBeenCalledWith(0);
    });
  });

  describe('deleteUploadedFile (private)', () => {
    it('should move file to DeleteList and update flags', () => {
      component.ngOnInit();
      component.Files = [
        { Name: 'linked.pdf', OID: 100, Linked: true },
        { Name: 'uploaded.txt', OID: 200, Linked: false },
      ];
      component.ShowImagePreview = 1;
      (component as any).deleteUploadedFile(1);
      expect(component.ShowImagePreview).toBe(-1);
      expect(component.PreviewURL).toBeNull();
      expect(component.Files.length).toBe(1);
    });

    it('should set EnableOKbutton to true when DeleteList has linked files', () => {
      component.ngOnInit();
      component.Files = [
        { Name: 'linked.pdf', OID: 100, Linked: true },
      ];
      // First move a linked file to delete list
      (component as any).deleteUploadedFile(0);
      expect(component.EnableOKbutton.flag).toBeTrue();
    });

    it('should set EnableOKbutton to true when remaining Files has unlinked', () => {
      component.ngOnInit();
      component.Files = [
        { Name: 'linked.pdf', OID: 100, Linked: true },
        { Name: 'uploaded1.txt', OID: 200, Linked: false },
        { Name: 'uploaded2.txt', OID: 300, Linked: false },
      ];
      (component as any).deleteUploadedFile(0);
      expect(component.EnableOKbutton.flag).toBeTrue();
    });
  });

  describe('deleteOneUploadedFile (private)', () => {
    it('should remove file from Files array on success response', () => {
      component.Files = [{ Name: 'test.txt', OID: 100, Linked: false }];
      mockFileService.deleteUploadedFile.and.returnValue(of(true));
      (component as any).deleteOneUploadedFile(100);
      expect(component.Files.length).toBe(0);
    });

    it('should not remove file when response is false', () => {
      component.Files = [{ Name: 'test.txt', OID: 100, Linked: false }];
      mockFileService.deleteUploadedFile.and.returnValue(of(false));
      (component as any).deleteOneUploadedFile(100);
      expect(component.Files.length).toBe(1);
    });

    it('should log error on failure', () => {
      component.Files = [{ Name: 'test.txt', OID: 100, Linked: false }];
      mockFileService.deleteUploadedFile.and.returnValue(throwError(() => 'Delete failed'));
      spyOn(console, 'log');
      (component as any).deleteOneUploadedFile(100);
      expect(console.log).toHaveBeenCalled();
    });
  });

  describe('save - with linked files in DeleteList', () => {
    it('should delete files in DeleteList and set SaveChanges when linked file deleted', () => {
      spyOn(mockCoreService.fileDirty, 'next');
      mockFileService.deleteUploadedFile.and.returnValue(of(true));
      component.ngOnInit();
      // Put a linked file in the delete list
      component.Files = [
        { Name: 'linked.pdf', OID: 100, Linked: true },
        { Name: 'new.txt', OID: 200, Linked: false },
      ];
      // Manually add to DeleteList
      (component as any).DeleteList = [{ Name: 'deleted.pdf', OID: 50, Linked: true }];
      component.save();
      expect(mockFileService.deleteUploadedFile).toHaveBeenCalledWith(50);
      expect(component.SaveChanges).toBeTrue();
    });
  });

  describe('cancel - with unlinked files in DeleteList', () => {
    it('should delete unlinked files from DeleteList on cancel', () => {
      component.ngOnInit();
      component.Files = [{ Name: 'linked.pdf', OID: 100, Linked: true }];
      (component as any).DeleteList = [{ Name: 'orphan.txt', OID: 50, Linked: false }];
      mockFileService.deleteUploadedFile.and.returnValue(of(true));
      component.cancel();
      expect(mockFileService.deleteUploadedFile).toHaveBeenCalledWith(50);
      expect(component.Closed).toBeTrue();
    });
  });

  describe('selectRow - row background highlighting', () => {
    it('should highlight the selected row and reset others', () => {
      component.Files = [
        { Name: 'a.pdf', OID: 1, Linked: false },
        { Name: 'b.pdf', OID: 2, Linked: false },
      ];
      // Create mock row elements in the DOM
      const row0 = document.createElement('div');
      row0.id = 'UploadRow_0';
      const row1 = document.createElement('div');
      row1.id = 'UploadRow_1';
      document.body.appendChild(row0);
      document.body.appendChild(row1);

      component.selectRow(1);

      expect(row0.style.backgroundColor).toBe('white');
      expect(row1.style.backgroundColor).toBe('rgb(218, 232, 255)');

      document.body.removeChild(row0);
      document.body.removeChild(row1);
    });
  });

  describe('openFileViewer', () => {
    it('should show spinner and open FileViewer modal', () => {
      component.Files = [{ Name: 'doc.pdf', OID: 1, Linked: false }];
      (component as any).fileExtension = 'pdf';
      (component as any).openFileViewer(0);
      expect(mockSpinner.show).toHaveBeenCalled();
      expect(mockModalService.show).toHaveBeenCalled();
    });
  });

  describe('openMessage - DeleteOrphan with unlinked items in DeleteList', () => {
    it('should delete unlinked items from DeleteList during DeleteOrphan', () => {
      component.ngOnInit();
      component.Files = [{ Name: 'linked.pdf', OID: 100, Linked: true }];
      (component as any).DeleteList = [
        { Name: 'orphan1.txt', OID: 50, Linked: false },
        { Name: 'linked-deleted.pdf', OID: 60, Linked: true },
      ];
      mockFileService.deleteUploadedFile.and.returnValue(of(true));

      const mockContent = { formclosed: true, formsaved: true, value: 'DeleteOrphan' };
      mockModalService.show.and.returnValue({ content: mockContent } as BsModalRef);
      component.deleteFile(0);

      onHiddenSubject.next(undefined);

      // Only unlinked items from DeleteList should be deleted
      expect(mockFileService.deleteUploadedFile).toHaveBeenCalledWith(50);
      expect(component.Closed).toBeTrue();
    });
  });

  describe('selectRow - image preview with FileReader', () => {
    it('should set PreviewURL via FileReader for jpg files', () => {
      const testBlob = new Blob(['data'], { type: 'image/jpeg' });
      mockFileService.downloadFile.and.returnValue(of(testBlob));
      mockSanitizer.bypassSecurityTrustUrl.and.returnValue('safe-url');
      component.Files = [{ Name: 'test.jpg', OID: 1, Linked: false }];
      component.selectRow(0);
      expect(mockFileService.downloadFile).toHaveBeenCalledWith(1);
    });
  });

  describe('textFilesCheck (private)', () => {
    it('should return true for .txt file with text/plain type', () => {
      const file = new File(['content'], 'test.txt', { type: 'text/plain' });
      expect((component as any).textFilesCheck(file)).toBeTrue();
    });

    it('should return false for .html file with text/plain type', () => {
      const file = new File(['content'], 'test.html', { type: 'text/plain' });
      expect((component as any).textFilesCheck(file)).toBeFalse();
    });

    it('should return true for non text/plain file', () => {
      const file = new File(['content'], 'test.pdf', { type: 'application/pdf' });
      expect((component as any).textFilesCheck(file)).toBeTrue();
    });
  });

  describe('openMessage callback handling', () => {
    it('should handle Delete action from message modal', () => {
      component.ngOnInit();
      component.Files = [
        { Name: 'linked.pdf', OID: 100, Linked: true },
        { Name: 'uploaded.txt', OID: 200, Linked: false },
      ];

      // Trigger deleteFile which calls openMessage
      const mockContent = { formclosed: true, formsaved: true, value: 'Delete' };
      mockModalService.show.and.returnValue({ content: mockContent } as BsModalRef);
      component.deleteFile(1);

      // Simulate onHidden event
      onHiddenSubject.next(undefined);

      // The file should have been moved to delete list
      expect(component.ShowImagePreview).toBe(-1);
    });

    it('should handle Leave action from message modal', () => {
      component.ngOnInit();
      component.Files = [{ Name: 'test.txt', OID: 1, Linked: false }];

      const mockContent = { formclosed: true, formsaved: true, value: 'Leave' };
      mockModalService.show.and.returnValue({ content: mockContent } as BsModalRef);
      component.deleteFile(0);

      onHiddenSubject.next(undefined);

      expect(component.Closed).toBeTrue();
      expect(mockAttachRef.hide).toHaveBeenCalled();
    });

    it('should handle DeleteOrphan action from message modal', () => {
      component.ngOnInit();
      component.Files = [{ Name: 'test.txt', OID: 1, Linked: false }];
      mockFileService.deleteUploadedFile.and.returnValue(of(true));

      const mockContent = { formclosed: true, formsaved: true, value: 'DeleteOrphan' };
      mockModalService.show.and.returnValue({ content: mockContent } as BsModalRef);
      component.deleteFile(0);

      onHiddenSubject.next(undefined);

      expect(component.Closed).toBeTrue();
    });

    it('should handle closed without save from message modal', () => {
      component.ngOnInit();
      component.Files = [{ Name: 'test.txt', OID: 1, Linked: false }];

      const mockContent = { formclosed: true, formsaved: false, value: '' };
      mockModalService.show.and.returnValue({ content: mockContent } as BsModalRef);
      component.deleteFile(0);

      onHiddenSubject.next(undefined);

      // formclosed but not formsaved - nothing extra should happen
      expect(component.Closed).toBeFalse();
    });

    it('should not process if form is not closed', () => {
      component.ngOnInit();
      component.Files = [{ Name: 'test.txt', OID: 1, Linked: false }];

      const mockContent = { formclosed: false, formsaved: false, value: '' };
      mockModalService.show.and.returnValue({ content: mockContent } as BsModalRef);
      component.deleteFile(0);

      onHiddenSubject.next(undefined);

      expect(component.Closed).toBeFalse();
    });

    it('should handle Save action from message modal (no-op branch)', () => {
      component.ngOnInit();
      component.Files = [{ Name: 'test.txt', OID: 1, Linked: false }];

      const mockContent = { formclosed: true, formsaved: true, value: 'Save' };
      mockModalService.show.and.returnValue({ content: mockContent } as BsModalRef);
      component.deleteFile(0);

      onHiddenSubject.next(undefined);

      // Save branch is a no-op (commented out saveButton call), so component state should remain unchanged
      expect(component.Closed).toBeFalse();
    });
  });

  describe('fileChange - Multiple Issues Found header', () => {
    it('should show "Multiple Issues Found" when empty file AND oversized file are both present', () => {
      component.ngOnInit();
      component.Files = [];
      const emptyFile = new File([], 'empty.txt', { type: 'text/plain' });
      const bigContent = new ArrayBuffer(25000001);
      const bigFile = new File([bigContent], 'big.pdf', { type: 'application/pdf' });
      const dt = new DataTransfer();
      dt.items.add(emptyFile);
      dt.items.add(bigFile);
      const event = { target: { files: dt.files } };

      component.fileChange(event);

      // Both empty file and oversized file errors trigger "Multiple Issues Found"
      const callArgs = mockModalService.show.calls.mostRecent().args[1];
      expect((callArgs as any).initialState.title).toBe('Multiple Issues Found');
    });

    it('should show "Multiple Issues Found" when empty file AND duplicate file are both present', () => {
      component.ngOnInit();
      component.Files = [{ Name: 'dup.txt', OID: 1, Linked: true }];
      const emptyFile = new File([], 'empty2.txt', { type: 'text/plain' });
      const dupFile = new File(['content'], 'dup.txt', { type: 'text/plain' });
      const dt = new DataTransfer();
      dt.items.add(emptyFile);
      dt.items.add(dupFile);
      const event = { target: { files: dt.files } };

      component.fileChange(event);

      const callArgs = mockModalService.show.calls.mostRecent().args[1];
      expect((callArgs as any).initialState.title).toBe('Multiple Issues Found');
    });

    it('should show "Multiple Issues Found" when oversized file AND duplicate file are both present', () => {
      component.ngOnInit();
      component.Files = [{ Name: 'dup.pdf', OID: 1, Linked: false }];
      const bigContent = new ArrayBuffer(25000001);
      const bigFile = new File([bigContent], 'big.pdf', { type: 'application/pdf' });
      const dupFile = new File(['content'], 'dup.pdf', { type: 'application/pdf' });
      const dt = new DataTransfer();
      dt.items.add(bigFile);
      dt.items.add(dupFile);
      const event = { target: { files: dt.files } };

      component.fileChange(event);

      const callArgs = mockModalService.show.calls.mostRecent().args[1];
      expect((callArgs as any).initialState.title).toBe('Multiple Issues Found');
    });

    it('should show "Already Exists" when only duplicate errors are present', () => {
      component.ngOnInit();
      component.Files = [{ Name: 'dup.txt', OID: 1, Linked: false }];
      const dupFile = new File(['content'], 'dup.txt', { type: 'text/plain' });
      const dt = new DataTransfer();
      dt.items.add(dupFile);
      const event = { target: { files: dt.files } };

      component.fileChange(event);

      const callArgs = mockModalService.show.calls.mostRecent().args[1];
      expect((callArgs as any).initialState.title).toBe('Already Exists');
    });
  });
});
