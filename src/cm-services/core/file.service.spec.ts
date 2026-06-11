import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { FileService } from './file.service';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api';

describe('FileService', () => {
  let service: FileService;
  let apiCoreService: jasmine.SpyObj<ApiCoreService>;

  beforeEach(() => {
    const apiSpy = jasmine.createSpyObj<ApiCoreService>('ApiCoreService', [
      'uploadFileForm',
      'deleteUploadedFile',
      'previewFile',
      'downloadFile',
    ]);

    TestBed.configureTestingModule({
      providers: [
        FileService,
        { provide: ApiCoreService, useValue: apiSpy },
      ],
    });

    service = TestBed.inject(FileService);
    apiCoreService = TestBed.inject(ApiCoreService) as jasmine.SpyObj<ApiCoreService>;
  });

  // ─── INITIAL STATE ────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });
  });

  // ─── fileChange ───────────────────────────────────────────────────────────

  describe('fileChange', () => {
    it('should call uploadFileForm when fileList has at least one file', () => {
      apiCoreService.uploadFileForm.and.returnValue(of(1) as any);
      const mockFile = new File(['content'], 'test.txt', { type: 'text/plain' });
      const event = { target: { files: [mockFile] } };

      service.fileChange(event, 0);

      expect(apiCoreService.uploadFileForm).toHaveBeenCalledWith(mockFile, mockFile.name);
    });

    it('should call uploadFileForm with the file at the specified index', () => {
      apiCoreService.uploadFileForm.and.returnValue(of(1) as any);
      const file0 = new File(['a'], 'first.txt');
      const file1 = new File(['b'], 'second.txt');
      const event = { target: { files: [file0, file1] } };

      service.fileChange(event, 1);

      expect(apiCoreService.uploadFileForm).toHaveBeenCalledWith(file1, file1.name);
    });

    it('should return the Observable from uploadFileForm', () => {
      const mockObservable = of(42) as any;
      apiCoreService.uploadFileForm.and.returnValue(mockObservable);
      const mockFile = new File(['x'], 'file.txt');
      const event = { target: { files: [mockFile] } };

      const result = service.fileChange(event, 0);

      expect(result).toBe(mockObservable);
    });

    it('should return undefined when fileList is empty (length === 0)', () => {
      const event = { target: { files: [] } };

      const result = service.fileChange(event, 0);

      expect(result).toBeUndefined();
      expect(apiCoreService.uploadFileForm).not.toHaveBeenCalled();
    });
  });

  // ─── deleteUploadedFile ───────────────────────────────────────────────────

  describe('deleteUploadedFile', () => {
    it('should delegate to apiCoreService.deleteUploadedFile', () => {
      apiCoreService.deleteUploadedFile.and.returnValue(of(true) as any);

      service.deleteUploadedFile(101);

      expect(apiCoreService.deleteUploadedFile).toHaveBeenCalled();
    });

    it('should call deleteUploadedFile with the correct fileOID', () => {
      apiCoreService.deleteUploadedFile.and.returnValue(of(true) as any);

      service.deleteUploadedFile(999);

      expect(apiCoreService.deleteUploadedFile).toHaveBeenCalledWith(999);
    });

    it('should return the Observable from apiCoreService.deleteUploadedFile', () => {
      const mockObservable = of(true) as any;
      apiCoreService.deleteUploadedFile.and.returnValue(mockObservable);

      expect(service.deleteUploadedFile(5)).toBe(mockObservable);
    });
  });

  // ─── openFile ─────────────────────────────────────────────────────────────

  describe('openFile', () => {
    it('should delegate to apiCoreService.previewFile', () => {
      apiCoreService.previewFile.and.returnValue(of(null) as any);

      service.openFile(200, 'pdf');

      expect(apiCoreService.previewFile).toHaveBeenCalled();
    });

    it('should call previewFile with the correct fileOID and fileExtn', () => {
      apiCoreService.previewFile.and.returnValue(of(null) as any);

      service.openFile(42, 'png');

      expect(apiCoreService.previewFile).toHaveBeenCalledWith(42, 'png');
    });

    it('should return the Observable from apiCoreService.previewFile', () => {
      const mockObservable = of({ data: 'blob' }) as any;
      apiCoreService.previewFile.and.returnValue(mockObservable);

      expect(service.openFile(1, 'jpg')).toBe(mockObservable);
    });
  });

  // ─── downloadFile ─────────────────────────────────────────────────────────

  describe('downloadFile', () => {
    it('should delegate to apiCoreService.downloadFile', () => {
      apiCoreService.downloadFile.and.returnValue(of(null) as any);

      service.downloadFile(300);

      expect(apiCoreService.downloadFile).toHaveBeenCalled();
    });

    it('should call downloadFile with the correct fileOID', () => {
      apiCoreService.downloadFile.and.returnValue(of(null) as any);

      service.downloadFile(77);

      expect(apiCoreService.downloadFile).toHaveBeenCalledWith(77);
    });

    it('should return the Observable from apiCoreService.downloadFile', () => {
      const mockObservable = of({ file: 'data' }) as any;
      apiCoreService.downloadFile.and.returnValue(mockObservable);

      expect(service.downloadFile(10)).toBe(mockObservable);
    });
  });
});
