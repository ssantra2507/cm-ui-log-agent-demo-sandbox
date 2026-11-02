import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { of, throwError } from 'rxjs';
import { PatientDataUploadModalComponent, PATIENT_DATA_LOAD_MESSAGES } from './patient-data-upload-modal.component';
import { SystemManagerService } from 'src/cm-services/system-manager/system-manager.service';
import { MessageIcon } from 'src/cm-core/modal/message/message.component';
import { CoreService } from 'src/cm-services/core/core.service';

describe('PatientDataUploadModalComponent', () => {
  let component: PatientDataUploadModalComponent;
  let fixture: ComponentFixture<PatientDataUploadModalComponent>;
  let mockModalRef: jasmine.SpyObj<BsModalRef>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockSystemManagerService: jasmine.SpyObj<SystemManagerService>;
  let mockCoreService: jasmine.SpyObj<CoreService>;

  beforeEach(async () => {
    mockModalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    mockSystemManagerService = jasmine.createSpyObj('SystemManagerService', [
      'getPatientDataFileName',
      'uploadPatientDataFile',
      'processPatientDataLoad',
      'cleanupPatientDataFile',
    ]);
    mockCoreService = jasmine.createSpyObj('CoreService', ['method']);

    // Default happy path
    mockSystemManagerService.getPatientDataFileName.and.returnValue(
      of({ Filename: 'default.txt', LastProcessDate: '01/01/2026', LoadedToday: false })
    );
    mockSystemManagerService.uploadPatientDataFile.and.returnValue(
      of({ OK: true, ServerFilename: 'server-path.txt', ClientFilename: 'test.txt', FileSize: 1024 })
    );
    mockSystemManagerService.processPatientDataLoad.and.returnValue(
      of({
        OK: true,
        Message: 'Process success',
        EndMessage: 'Complete',
        Description: '',
        Code: '',
        NumRecsLoaded: 10,
        LastRecNum: 10,
        Node: '',
        ProcessDate: '',
        UserOID: 0,
      })
    );
    mockSystemManagerService.cleanupPatientDataFile.and.returnValue(of(undefined));

    await TestBed.configureTestingModule({
      imports: [PatientDataUploadModalComponent, ReactiveFormsModule],
      providers: [
        { provide: BsModalRef, useValue: mockModalRef },
        { provide: BsModalService, useValue: mockModalService },
        { provide: SystemManagerService, useValue: mockSystemManagerService },
        { provide: CoreService, useValue: mockCoreService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(PatientDataUploadModalComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    it('should initialize with default values', () => {
      expect(component.interfaceTypeOID).toBe(0);
      expect(component.interfaceName).toBe('');
      expect(component.suggestedFilename).toBe('');
      expect(component.dateLastLoaded).toBe('');
      expect(component.noteText).toBe('');
      expect(component.isBusy).toBe(false);
      expect(component.processCompleted).toBe(false);
      expect(component.loadCompleted).toBe(false);
      expect(component.loadFailed).toBe(false);
      expect(component.isUploading).toBe(false);
      expect(component.uploadedFileMessage).toBe('');
    });

    it('should create form with DiskFile control after ngOnInit', () => {
      fixture.detectChanges();
      expect(component.theForm).toBeDefined();
      expect(component.theForm.get('DiskFile')).toBeDefined();
    });

    it('should apply required and invalidCacheCharacters validators to DiskFile', () => {
      fixture.detectChanges();
      const diskFileControl = component.theForm.get('DiskFile');
      diskFileControl.setValue('');
      expect(diskFileControl.hasError('required')).toBeTrue();
      diskFileControl.setValue('test~file.txt');
      expect(diskFileControl.hasError('invalidCacheCharacters')).toBeTrue();
      diskFileControl.setValue('valid-file.txt');
      expect(diskFileControl.valid).toBeTrue();
    });
  });

  describe('COMPUTED SIGNALS / GETTERS', () => {
    it('should return trimmed DiskFile value from diskFile getter', () => {
      fixture.detectChanges();
      component.theForm.get('DiskFile').setValue('  test.txt  ');
      expect(component.diskFile).toBe('test.txt');
    });

    it('should return empty string when DiskFile is empty', () => {
      fixture.detectChanges();
      component.theForm.get('DiskFile').setValue('');
      expect(component.diskFile).toBe('');
    });

    it('should return Cancel for cancelButtonText when not completed', () => {
      component.processCompleted = false;
      expect(component.cancelButtonText).toBe('Cancel');
    });

    it('should return Close for cancelButtonText when completed', () => {
      component.processCompleted = true;
      expect(component.cancelButtonText).toBe('Close');
    });

    it('should return true for processDisabled when isBusy', () => {
      fixture.detectChanges();
      component.isBusy = true;
      expect(component.processDisabled).toBeTrue();
    });

    it('should return true for processDisabled when loadFailed', () => {
      fixture.detectChanges();
      component.loadFailed = true;
      expect(component.processDisabled).toBeTrue();
    });

    it('should return true for processDisabled when processCompleted', () => {
      fixture.detectChanges();
      component.processCompleted = true;
      expect(component.processDisabled).toBeTrue();
    });

    it('should return true for processDisabled when diskFile is empty', () => {
      fixture.detectChanges();
      component.theForm.get('DiskFile').setValue('');
      expect(component.processDisabled).toBeTrue();
    });

    it('should return false for processDisabled when all conditions pass', () => {
      fixture.detectChanges();
      component.theForm.get('DiskFile').setValue('test.txt');
      component.isBusy = false;
      component.loadFailed = false;
      component.processCompleted = false;
      expect(component.processDisabled).toBeFalse();
    });
  });

  describe('ngOnInit', () => {
    it('should set up form with DiskFile control', () => {
      fixture.detectChanges();
      expect(component.theForm.get('DiskFile')).toBeDefined();
    });

    it('should clear noteText when DiskFile changes', () => {
      fixture.detectChanges();
      component.noteText = 'Old note';
      component.theForm.get('DiskFile').setValue('new-file.txt');
      expect(component.noteText).toBe('');
    });

    it('should load interface file info on init', () => {
      component.interfaceTypeOID = 123;
      fixture.detectChanges();
      expect(mockSystemManagerService.getPatientDataFileName).toHaveBeenCalledWith(123);
    });

    it('should set suggested filename and last loaded date', () => {
      mockSystemManagerService.getPatientDataFileName.and.returnValue(
        of({ Filename: 'suggested.txt', LastProcessDate: '12/25/2025', LoadedToday: false })
      );
      component.interfaceTypeOID = 123;
      fixture.detectChanges();
      expect(component.suggestedFilename).toBe('suggested.txt');
      expect(component.dateLastLoaded).toBe('12/25/2025');
      expect(component['loadedToday']).toBe(false);
    });

    it('should pre-fill DiskFile with suggested filename when empty', () => {
      mockSystemManagerService.getPatientDataFileName.and.returnValue(
        of({ Filename: 'suggested.txt', LastProcessDate: '', LoadedToday: false })
      );
      component.interfaceTypeOID = 123;
      fixture.detectChanges();
      expect(component.theForm.get('DiskFile').value).toBe('suggested.txt');
    });

    it('should set loadedToday flag correctly', () => {
      mockSystemManagerService.getPatientDataFileName.and.returnValue(
        of({ Filename: 'file.txt', LastProcessDate: '01/10/2026', LoadedToday: true })
      );
      fixture.detectChanges();
      expect(component['loadedToday']).toBe(true);
    });

    it('should handle getPatientDataFileName error', () => {
      mockSystemManagerService.getPatientDataFileName.and.returnValue(
        throwError(() => new Error('Network error'))
      );
      fixture.detectChanges();
      expect(component.loadFailed).toBeTrue();
      expect(component.noteText).toContain('could not be read');
    });
  });

  describe('onFileSelected', () => {
    let mockFileInput: HTMLInputElement;

    beforeEach(() => {
      fixture.detectChanges();
      mockFileInput = document.createElement('input');
      mockFileInput.type = 'file';
    });

    it('should return early when no files selected', () => {
      const event = { target: mockFileInput } as unknown as Event;
      component.onFileSelected(event);
      expect(component['pendingFileToUpload']).toBeNull();
    });

    it('should reject file with invalid extension', () => {
      const xlsFile = new File(['content'], 'test.xls');
      Object.defineProperty(mockFileInput, 'files', {
        value: [xlsFile],
        writable: false,
      });
      const showMessageSpy = spyOn<any>(component, 'showMessage');
      const event = { target: mockFileInput } as unknown as Event;
      component.onFileSelected(event);
      expect(showMessageSpy).toHaveBeenCalledWith('Please upload a file of type .csv, .txt', MessageIcon.error);
      expect(component['pendingFileToUpload']).toBeNull();
    });

    it('should accept .txt file', () => {
      const txtFile = new File(['content'], 'test.txt');
      Object.defineProperty(mockFileInput, 'files', {
        value: [txtFile],
        writable: false,
      });
      const event = { target: mockFileInput } as unknown as Event;
      component.onFileSelected(event);
      expect(component['pendingFileToUpload']).toBeTruthy();
      expect(component['pendingFileToUpload'].name).toBe('test.txt');
      expect(component.theForm.get('DiskFile').value).toBe('test.txt');
    });

    it('should accept .csv file', () => {
      const csvFile = new File(['content'], 'data.csv');
      Object.defineProperty(mockFileInput, 'files', {
        value: [csvFile],
        writable: false,
      });
      const event = { target: mockFileInput } as unknown as Event;
      component.onFileSelected(event);
      expect(component['pendingFileToUpload']).toBeTruthy();
      expect(component['pendingFileToUpload'].name).toBe('data.csv');
    });

    it('should sanitize filename with tilde character', () => {
      const fileWithTilde = new File(['content'], 'test~data.txt');
      Object.defineProperty(mockFileInput, 'files', {
        value: [fileWithTilde],
        writable: false,
      });
      const event = { target: mockFileInput } as unknown as Event;
      component.onFileSelected(event);
      expect(component['pendingFileToUpload']).toBeTruthy();
      // File object sent to API has sanitized name
      expect(component['pendingFileToUpload'].name).toBe('testdata.txt');
      // The text box shows the same sanitized name — never a value its own validator would reject
      expect(component.theForm.get('DiskFile').value).toBe('testdata.txt');
    });

    it('should sanitize filename with caret character', () => {
      const fileWithCaret = new File(['content'], 'export^final.csv');
      Object.defineProperty(mockFileInput, 'files', {
        value: [fileWithCaret],
        writable: false,
      });
      const event = { target: mockFileInput } as unknown as Event;
      component.onFileSelected(event);
      expect(component['pendingFileToUpload']).toBeTruthy();
      // File object sent to API has sanitized name
      expect(component['pendingFileToUpload'].name).toBe('exportfinal.csv');
      // The text box shows the same sanitized name — never a value its own validator would reject
      expect(component.theForm.get('DiskFile').value).toBe('exportfinal.csv');
    });

    it('should sanitize filename with multiple invalid characters', () => {
      const fileWithMultiple = new File(['content'], 'report~2024^Q1.txt');
      Object.defineProperty(mockFileInput, 'files', {
        value: [fileWithMultiple],
        writable: false,
      });
      const event = { target: mockFileInput } as unknown as Event;
      component.onFileSelected(event);
      expect(component['pendingFileToUpload']).toBeTruthy();
      // File object sent to API has sanitized name
      expect(component['pendingFileToUpload'].name).toBe('report2024Q1.txt');
      // The text box shows the same sanitized name — never a value its own validator would reject
      expect(component.theForm.get('DiskFile').value).toBe('report2024Q1.txt');
    });

    it('should clear uploadedFileMessage', () => {
      const txtFile = new File(['content'], 'test.txt');
      Object.defineProperty(mockFileInput, 'files', {
        value: [txtFile],
        writable: false,
      });
      component.uploadedFileMessage = 'Previous message';
      const event = { target: mockFileInput } as unknown as Event;
      component.onFileSelected(event);
      expect(component.uploadedFileMessage).toBe('');
    });

    it('should reset input value', () => {
      const txtFile = new File(['content'], 'test.txt');
      Object.defineProperty(mockFileInput, 'files', {
        value: [txtFile],
        writable: false,
      });
      // Cannot programmatically set file input value to non-empty string (browser security)
      const event = { target: mockFileInput } as unknown as Event;
      component.onFileSelected(event);
      expect(mockFileInput.value).toBe('');
    });
  });

  describe('processNow', () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.theForm.get('DiskFile').setValue('test.txt');
    });

    it('should return early when processDisabled is true', () => {
      component.processCompleted = true;
      const confirmSpy = spyOn<any>(component, 'confirmProcessing');
      component.processNow();
      expect(confirmSpy).not.toHaveBeenCalled();
    });

    it('should call confirmProcessing when validation passes', () => {
      const confirmSpy = spyOn<any>(component, 'confirmProcessing');
      component.processNow();
      expect(confirmSpy).toHaveBeenCalled();
    });
  });

  describe('cancel', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should call cleanupUploadedFile', () => {
      const cleanupSpy = spyOn<any>(component, 'cleanupUploadedFile');
      component.cancel();
      expect(cleanupSpy).toHaveBeenCalled();
    });

    it('should hide the modal', () => {
      component.cancel();
      expect(mockModalRef.hide).toHaveBeenCalled();
    });
  });

  describe('diskFileError', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should return empty string when control not touched', () => {
      component.theForm.get('DiskFile').setValue('');
      expect(component.diskFileError()).toBe('');
    });

    it('should return invalidFileName message for required error', () => {
      const control = component.theForm.get('DiskFile');
      control.setValue('');
      control.markAsTouched();
      expect(component.diskFileError()).toBe(PATIENT_DATA_LOAD_MESSAGES.invalidFileName);
    });

    it('should return specific message for invalidCacheCharacters error', () => {
      const control = component.theForm.get('DiskFile');
      control.setValue('test~file.txt');
      control.markAsTouched();
      expect(component.diskFileError()).toBe('Cannot contain ~ or ^');
    });

    it('should return invalidFileName as fallback', () => {
      const control = component.theForm.get('DiskFile');
      control.setValue('');
      control.setErrors({ customError: true });
      control.markAsTouched();
      expect(component.diskFileError()).toBe(PATIENT_DATA_LOAD_MESSAGES.invalidFileName);
    });
  });

  describe('cleanupUploadedFile', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should return early when no uploaded file', () => {
      component['uploadedServerFilename'] = '';
      component['cleanupUploadedFile']();
      expect(mockSystemManagerService.cleanupPatientDataFile).not.toHaveBeenCalled();
    });

    it('should call cleanupPatientDataFile and clear filename on success', () => {
      component['uploadedServerFilename'] = 'server-path.txt';
      component['cleanupUploadedFile']();
      expect(mockSystemManagerService.cleanupPatientDataFile).toHaveBeenCalledWith('server-path.txt');
      expect(component['uploadedServerFilename']).toBe('');
    });

    it('should clear filename even on cleanup error', () => {
      component['uploadedServerFilename'] = 'server-path.txt';
      mockSystemManagerService.cleanupPatientDataFile.and.returnValue(
        throwError(() => new Error('Cleanup error'))
      );
      component['cleanupUploadedFile']();
      expect(component['uploadedServerFilename']).toBe('');
    });
  });
});
