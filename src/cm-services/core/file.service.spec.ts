import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FileService } from './file.service';
import { HttpClient } from '@angular/common/http';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api';

describe('FileService', () => {
  let service: FileService;
  let http: HttpClient;
  let apiCoreService: ApiCoreService;

  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [ApiCoreService],
    })
  );

  beforeEach(() => {
    service = TestBed.inject(FileService);
    http = TestBed.inject(HttpClient);
    apiCoreService = TestBed.inject(ApiCoreService);
  });

  it('should be created', () => {
    const service: FileService = TestBed.inject(FileService);
    expect(service).toBeTruthy();
  });

  describe(`fileChange`, () => {
    it(`should upload file`, () => {
      // Arrange
      const uploadFileFormSpy = spyOn(apiCoreService, 'uploadFileForm').and.callThrough();
      spyOn(FormData.prototype, 'append');

      // Act
      service.fileChange({ target: { files: [{ name: 'test', size: 1, lastModified: '2020-01-01' }] } }, 0);

      // Assert
      expect(uploadFileFormSpy).toHaveBeenCalled();
    });
  });

  describe(`deleteUploadedFile`, () => {
    it(`should Delete Uploaded File`, () => {
      // Arrange
      const deleteUploadedFileSpy = spyOn(apiCoreService, 'deleteUploadedFile').and.callThrough();

      // Act
      service.deleteUploadedFile(0);

      // Assert
      expect(deleteUploadedFileSpy).toHaveBeenCalled();
    });
  });
});
