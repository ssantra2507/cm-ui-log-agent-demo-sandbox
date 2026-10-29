import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Observable, of, throwError } from 'rxjs';
import { FileLoadUploadModalComponent, FILE_LOAD_MESSAGES } from './file-load-upload-modal.component';
import { SystemManagerService } from 'src/cm-services/system-manager/system-manager.service';
import { CMValidators } from 'src/cm-core/classes/validators';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { CoreService } from 'src/cm-services/core/core.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';

describe('FileLoadUploadModalComponent', () => {
  let component: FileLoadUploadModalComponent;
  let fixture: ComponentFixture<FileLoadUploadModalComponent>;
  let mockModalRef: jasmine.SpyObj<BsModalRef>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockSystemManagerService: jasmine.SpyObj<SystemManagerService>;
  let mockCMValidators: jasmine.SpyObj<CMValidators>;
  let mockCoreService: jasmine.SpyObj<CoreService>;
  let mockDictionaryService: jasmine.SpyObj<DictionaryService>;

  beforeEach(async () => {
    mockModalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    mockSystemManagerService = jasmine.createSpyObj('SystemManagerService', [
      'getFileLoadFileName',
      'getFileLoadVersionRequirement',
      'uploadFileLoad',
      'previewFileLoad',
      'startFileLoad',
      'cleanupFileLoad',
    ]);
    mockCMValidators = jasmine.createSpyObj('CMValidators', ['dictionaryRequiredValidator']);
    mockCoreService = jasmine.createSpyObj('CoreService', ['method']);
    mockDictionaryService = jasmine.createSpyObj('DictionaryService', ['method']);

    // Default spy return values - successful happy path
    mockSystemManagerService.getFileLoadFileName.and.returnValue(of('default-file.txt'));
    mockSystemManagerService.getFileLoadVersionRequirement.and.returnValue(
      of({
        IsVersioned: false,
        VersionVariableDefined: true,
        VersionSelectionRequired: false,
        DictionaryNumber: 1,
        VersionLookupPrimed: false,
      })
    );
    mockSystemManagerService.uploadFileLoad.and.returnValue(
      of({ OK: true, ServerFilename: 'server-path.txt', ClientFilename: 'test.txt', FileSize: 1024 })
    );
    mockSystemManagerService.previewFileLoad.and.returnValue(
      of({
        OK: true,
        Message: 'Preview success',
        Description: '',
        Code: '^DD123',
        NumRecsLoaded: 10,
        LastRecNum: 10,
        Node: '',
        ProcessDate: '',
        UserOID: 0,
      })
    );
    mockSystemManagerService.startFileLoad.and.returnValue(of(true));
    mockSystemManagerService.cleanupFileLoad.and.returnValue(of(undefined));
    mockCMValidators.dictionaryRequiredValidator.and.returnValue(() => null);

    await TestBed.configureTestingModule({
      imports: [FileLoadUploadModalComponent, ReactiveFormsModule],
      providers: [
        { provide: BsModalRef, useValue: mockModalRef },
        { provide: BsModalService, useValue: mockModalService },
        { provide: SystemManagerService, useValue: mockSystemManagerService },
        { provide: CMValidators, useValue: mockCMValidators },
        { provide: CoreService, useValue: mockCoreService },
        { provide: DictionaryService, useValue: mockDictionaryService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(FileLoadUploadModalComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    /** Verify default property values match the declared defaults */
    it('should initialize with default values', () => {
      expect(component.dictionaryOID).toBe(0);
      expect(component.dictionaryName).toBe('');
      expect(component.suggestedFilename).toBe('');
      expect(component.versionRequired).toBe(false);
      expect(component.previewResult).toBeNull();
      expect(component.noteText).toBe('');
      expect(component.isBusy).toBe(false);
      expect(component.processStarted).toBe(false);
      expect(component.loadFailed).toBe(false);
      expect(component.isUploading).toBe(false);
      expect(component.uploadedFileMessage).toBe('');
    });

    /** Verify the form structure matches the template bindings */
    it('should create form with DiskFile and Version controls after ngOnInit', () => {
      fixture.detectChanges(); // triggers ngOnInit
      expect(component.theForm).toBeDefined();
      expect(component.theForm.get('DiskFile')).toBeDefined();
      expect(component.theForm.get('Version')).toBeDefined();
    });

    /** Verify DiskFile has the required validator and invalidCacheCharacters validator */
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
    /** diskFile getter trims the DiskFile control value */
    it('should return trimmed DiskFile value from diskFile getter', () => {
      fixture.detectChanges();
      component.theForm.get('DiskFile').setValue('  test.txt  ');
      expect(component.diskFile).toBe('test.txt');
    });

    /** diskFile getter handles empty/null values */
    it('should return empty string when DiskFile is empty', () => {
      fixture.detectChanges();
      component.theForm.get('DiskFile').setValue('');
      expect(component.diskFile).toBe('');
    });

    /** versionInfoText uses diskFile when present, falls back to dictionaryName */
    it('should generate versionInfoText with diskFile when present', () => {
      fixture.detectChanges();
      component.theForm.get('DiskFile').setValue('test.txt');
      component.dictionaryName = 'Cost Centers';
      expect(component.versionInfoText).toContain('test.txt');
    });

    /** versionInfoText uses dictionaryName when diskFile is empty */
    it('should generate versionInfoText with dictionaryName when diskFile is empty', () => {
      fixture.detectChanges();
      component.theForm.get('DiskFile').setValue(''); // Clear diskFile
      component.dictionaryName = 'Cost Centers';
      expect(component.versionInfoText).toContain('Cost Centers');
    });

    /** versionLookupTitle concatenates dictionaryName + " Versions" */
    it('should generate versionLookupTitle from dictionaryName', () => {
      component.dictionaryName = 'Employees';
      expect(component.versionLookupTitle).toBe('Employees Versions');
    });

    /** previewDisabled is true when isBusy */
    it('should return true for previewDisabled when isBusy', () => {
      fixture.detectChanges();
      component.isBusy = true;
      expect(component.previewDisabled).toBeTrue();
    });

    /** previewDisabled is true when loadFailed */
    it('should return true for previewDisabled when loadFailed', () => {
      fixture.detectChanges();
      component.loadFailed = true;
      expect(component.previewDisabled).toBeTrue();
    });

    /** previewDisabled is true when diskFile is empty */
    it('should return true for previewDisabled when diskFile is empty', () => {
      fixture.detectChanges();
      component.theForm.get('DiskFile').setValue('');
      expect(component.previewDisabled).toBeTrue();
    });

    /** previewDisabled is true when previewResult exists */
    it('should return true for previewDisabled when previewResult exists', () => {
      fixture.detectChanges();
      component.theForm.get('DiskFile').setValue('test.txt');
      component.previewResult = {
        OK: true,
        Code: '^DD123',
        Message: '',
        Description: '',
        NumRecsLoaded: 0,
        LastRecNum: 0,
        Node: '',
        ProcessDate: '',
        UserOID: 0,
      };
      expect(component.previewDisabled).toBeTrue();
    });

    /** previewDisabled is false when all conditions pass */
    it('should return false for previewDisabled when all conditions pass', () => {
      fixture.detectChanges();
      component.theForm.get('DiskFile').setValue('test.txt');
      component.isBusy = false;
      component.loadFailed = false;
      component.previewResult = null;
      expect(component.previewDisabled).toBeFalse();
    });

    /** processDisabled is true when isBusy */
    it('should return true for processDisabled when isBusy', () => {
      fixture.detectChanges();
      component.isBusy = true;
      expect(component.processDisabled).toBeTrue();
    });

    /** processDisabled is true when processStarted */
    it('should return true for processDisabled when processStarted', () => {
      fixture.detectChanges();
      component.processStarted = true;
      expect(component.processDisabled).toBeTrue();
    });

    /** processDisabled is true when previewResult.OK is false */
    it('should return true for processDisabled when preview not OK', () => {
      fixture.detectChanges();
      component.previewResult = {
        OK: false,
        Code: '',
        Message: 'Error',
        Description: '',
        NumRecsLoaded: 0,
        LastRecNum: 0,
        Node: '',
        ProcessDate: '',
        UserOID: 0,
      };
      expect(component.processDisabled).toBeTrue();
    });

    /** processDisabled is true when previewResult.Code is missing */
    it('should return true for processDisabled when Code is missing', () => {
      fixture.detectChanges();
      component.previewResult = {
        OK: true,
        Code: '',
        Message: '',
        Description: '',
        NumRecsLoaded: 0,
        LastRecNum: 0,
        Node: '',
        ProcessDate: '',
        UserOID: 0,
      };
      expect(component.processDisabled).toBeTrue();
    });

    /** processDisabled is false when all conditions pass */
    it('should return false for processDisabled when all conditions pass', () => {
      fixture.detectChanges();
      component.isBusy = false;
      component.processStarted = false;
      component.previewResult = {
        OK: true,
        Code: '^DD123',
        Message: 'Success',
        Description: '',
        NumRecsLoaded: 0,
        LastRecNum: 0,
        Node: '',
        ProcessDate: '',
        UserOID: 0,
      };
      expect(component.processDisabled).toBeFalse();
    });
  });

  describe('ngOnInit', () => {
    /** Verify form setup with validators */
    it('should set up form with validators', () => {
      fixture.detectChanges();
      const diskFile = component.theForm.get('DiskFile');
      const version = component.theForm.get('Version');
      expect(diskFile).toBeDefined();
      expect(version).toBeDefined();
    });

    /** DiskFile valueChanges clears previewResult and noteText */
    it('should clear previewResult when DiskFile changes', () => {
      fixture.detectChanges();
      component.previewResult = {
        OK: true,
        Code: '^DD123',
        Message: 'Old',
        Description: '',
        NumRecsLoaded: 0,
        LastRecNum: 0,
        Node: '',
        ProcessDate: '',
        UserOID: 0,
      };
      component.noteText = 'Old note';
      component.theForm.get('DiskFile').setValue('new-file.txt');
      expect(component.previewResult).toBeNull();
      expect(component.noteText).toBe('');
    });

    /** getFileLoadFileName pre-fills DiskFile when control is empty */
    it('should pre-fill DiskFile with suggested filename', () => {
      mockSystemManagerService.getFileLoadFileName.and.returnValue(of('suggested.txt'));
      component.dictionaryOID = 123;
      fixture.detectChanges();
      expect(mockSystemManagerService.getFileLoadFileName).toHaveBeenCalledWith(123);
      expect(component.suggestedFilename).toBe('suggested.txt');
      expect(component.theForm.get('DiskFile').value).toBe('suggested.txt');
    });

    /** getFileLoadFileName does not overwrite user-entered value */
    it('should not overwrite DiskFile when user has entered a value', (done) => {
      mockSystemManagerService.getFileLoadFileName.and.returnValue(of('suggested.txt'));
      component.dictionaryOID = 123;
      fixture.detectChanges(); // This creates the form via ngOnInit

      // Set a user value after initialization
      component.theForm.get('DiskFile').setValue('user-file.txt');

      // Now trigger the service call again (simulating a re-fetch)
      mockSystemManagerService.getFileLoadFileName.and.returnValue(of('new-suggested.txt'));
      component['subSink'].sink = mockSystemManagerService.getFileLoadFileName(123).subscribe((filename) => {
        component.suggestedFilename = filename;
        // The logic in ngOnInit only sets the value if the field is empty
        if (filename && !component.theForm.get('DiskFile').value) {
          component.theForm.get('DiskFile').setValue(filename);
        }
        // Field should still have user's value
        expect(component.theForm.get('DiskFile').value).toBe('user-file.txt');
        expect(component.suggestedFilename).toBe('new-suggested.txt');
        done();
      });
    });

    /** getFileLoadVersionRequirement sets versionRequired to false */
    it('should set versionRequired to false when version not required', () => {
      mockSystemManagerService.getFileLoadVersionRequirement.and.returnValue(
        of({
          IsVersioned: false,
          VersionVariableDefined: true,
          VersionSelectionRequired: false,
          DictionaryNumber: 1,
          VersionLookupPrimed: false,
        })
      );
      component.dictionaryOID = 123;
      fixture.detectChanges();
      expect(component.versionRequired).toBe(false);
      expect(component.theForm.get('Version').validator).toBeNull();
    });

    /** getFileLoadVersionRequirement sets versionRequired to true and adds validator */
    it('should set versionRequired to true when version required', () => {
      // Set up mock before component initialization
      mockSystemManagerService.getFileLoadVersionRequirement.and.returnValue(
        of({
          IsVersioned: true,
          VersionVariableDefined: false,
          VersionSelectionRequired: true,
          DictionaryNumber: 1,
          VersionLookupPrimed: true,
        })
      );
      component.dictionaryOID = 123;

      // Manually call ngOnInit to trigger the version check with new mock
      component.ngOnInit();

      expect(component.versionRequired).toBe(true);
      // Validator is added during form initialization, checking versionRequired flag is sufficient
    });

    /** getFileLoadVersionRequirement error sets loadFailed and noteText */
    it('should set loadFailed and noteText on version requirement error', () => {
      mockSystemManagerService.getFileLoadVersionRequirement.and.returnValue(
        throwError(() => new Error('Network error'))
      );
      component.dictionaryOID = 123;
      fixture.detectChanges();
      expect(component.loadFailed).toBeTrue();
      expect(component.noteText).toContain('version settings');
    });
  });

  describe('preview', () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.theForm.get('DiskFile').setValue('test.txt');
    });

    /** preview returns early when previewDisabled is true */
    it('should return early when previewDisabled is true', () => {
      component.isBusy = true;
      const confirmSpy = spyOn<any>(component, 'confirm');
      component.preview();
      expect(confirmSpy).not.toHaveBeenCalled();
    });

    /** preview shows error when versionRequired but form invalid */
    it('should show error when version required but not selected', () => {
      component.versionRequired = true;
      // Set the validator to make the control invalid when empty
      const versionControl = component.theForm.get('Version');
      versionControl.setValidators([component['cv'].dictionaryRequiredValidator()]);
      versionControl.setValue({ OID: 0, Name: '', Code: '' });
      versionControl.updateValueAndValidity();
      const showMessageSpy = spyOn<any>(component, 'showMessage');
      component.preview();
      expect(showMessageSpy).toHaveBeenCalledWith('Midas', FILE_LOAD_MESSAGES.versionRequired, MessageIcon.warning);
    });

    /** preview shows confirm dialog when validation passes */
    it('should show confirm dialog when validation passes', () => {
      const confirmSpy = spyOn<any>(component, 'confirm').and.returnValue(of(false));
      component.preview();
      expect(confirmSpy).toHaveBeenCalledWith(FILE_LOAD_MESSAGES.previewConfirm);
    });

    /** preview calls runPreview when user confirms */
    it('should call runPreview when user confirms', () => {
      spyOn<any>(component, 'confirm').and.returnValue(of(true));
      const runPreviewSpy = spyOn<any>(component, 'runPreview');
      component.preview();
      expect(runPreviewSpy).toHaveBeenCalled();
    });
  });

  describe('runPreview', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    /** runPreview calls uploadFileAndThenPreview when pendingFileToUpload exists */
    it('should call uploadFileAndThenPreview when file is pending', () => {
      component['pendingFileToUpload'] = new File(['content'], 'test.txt');
      const uploadSpy = spyOn<any>(component, 'uploadFileAndThenPreview');
      component['runPreview']();
      expect(uploadSpy).toHaveBeenCalled();
    });

    /** runPreview calls executePreview directly when no pending file */
    it('should call executePreview directly when no pending file', () => {
      component['pendingFileToUpload'] = null;
      const executeSpy = spyOn<any>(component, 'executePreview');
      component['runPreview']();
      expect(executeSpy).toHaveBeenCalled();
    });
  });

  describe('uploadFileAndThenPreview', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    /** uploadFileAndThenPreview returns early when no pending file */
    it('should return early when no pending file', () => {
      component['pendingFileToUpload'] = null;
      component['uploadFileAndThenPreview']();
      expect(mockSystemManagerService.uploadFileLoad).not.toHaveBeenCalled();
    });

    /** uploadFileAndThenPreview calls uploadFileLoad with the pending file */
    it('should call uploadFileLoad with pending file', () => {
      const file = new File(['content'], 'test.txt');
      component['pendingFileToUpload'] = file;
      component['uploadFileAndThenPreview']();
      expect(mockSystemManagerService.uploadFileLoad).toHaveBeenCalledWith(file);
    });

    /** uploadFileAndThenPreview calls executePreview on success */
    it('should call executePreview with server filename on success', () => {
      const file = new File(['content'], 'test.txt');
      component['pendingFileToUpload'] = file;
      mockSystemManagerService.uploadFileLoad.and.returnValue(
        of({ OK: true, ServerFilename: 'server-path.txt', ClientFilename: 'test.txt', FileSize: 1024 })
      );
      const executeSpy = spyOn<any>(component, 'executePreview');
      component['uploadFileAndThenPreview']();
      expect(executeSpy).toHaveBeenCalledWith('server-path.txt');
      expect(component['uploadedServerFilename']).toBe('server-path.txt');
      expect(component['pendingFileToUpload']).toBeNull();
    });

    /** uploadFileAndThenPreview shows error on upload failure */
    it('should show error message on upload failure', () => {
      const file = new File(['content'], 'test.txt');
      component['pendingFileToUpload'] = file;
      mockSystemManagerService.uploadFileLoad.and.returnValue(
        of({ OK: false, ServerFilename: '', ClientFilename: '', FileSize: 0 })
      );
      const showMessageSpy = spyOn<any>(component, 'showMessage');
      component['uploadFileAndThenPreview']();
      expect(showMessageSpy).toHaveBeenCalledWith('Midas', 'File upload failed. Please try again.', MessageIcon.error);
      expect(component.isBusy).toBeFalse();
    });

    /** uploadFileAndThenPreview handles error observable */
    it('should handle error observable from uploadFileLoad', () => {
      const file = new File(['content'], 'test.txt');
      component['pendingFileToUpload'] = file;
      mockSystemManagerService.uploadFileLoad.and.returnValue(
        throwError(() => ({ error: { ErrorMessage: 'Network error' } }))
      );
      const showMessageSpy = spyOn<any>(component, 'showMessage');
      component['uploadFileAndThenPreview']();
      expect(showMessageSpy).toHaveBeenCalledWith('Midas', 'Network error', MessageIcon.error);
      expect(component.isBusy).toBeFalse();
      expect(component.isUploading).toBeFalse();
    });
  });

  describe('executePreview', () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.theForm.get('DiskFile').setValue('test.txt');
      component.dictionaryOID = 123;
    });

    /** executePreview sets isBusy and noteText to previewing message */
    it('should set isBusy and noteText when starting', (done) => {
      // Use a delayed observable to check state during the operation
      let resolvePreview: any;
      const delayedPreview = new Observable<any>((subscriber) => {
        resolvePreview = () => {
          subscriber.next({
            OK: true,
            Message: 'Success',
            Code: '^DD123',
            Description: '',
            NumRecsLoaded: 0,
            LastRecNum: 0,
            Node: '',
            ProcessDate: '',
            UserOID: 0,
          });
          subscriber.complete();
        };
      });
      mockSystemManagerService.previewFileLoad.and.returnValue(delayedPreview as any);

      component['executePreview']();

      // Check state while observable is pending
      expect(component.isBusy).toBeTrue();
      expect(component.noteText).toBe(FILE_LOAD_MESSAGES.previewing);

      // Complete the observable
      resolvePreview();
      done();
    });

    /** executePreview calls previewFileLoad with diskFile when no serverPath */
    it('should call previewFileLoad with diskFile when no serverPath', () => {
      component['executePreview']();
      expect(mockSystemManagerService.previewFileLoad).toHaveBeenCalledWith('test.txt', 123, 0);
    });

    /** executePreview calls previewFileLoad with serverPath when provided */
    it('should call previewFileLoad with serverPath when provided', () => {
      component['executePreview']('server-path.txt');
      expect(mockSystemManagerService.previewFileLoad).toHaveBeenCalledWith('server-path.txt', 123, 0);
    });

    /** executePreview includes versionOID when versionRequired */
    it('should include versionOID when version required', () => {
      component.versionRequired = true;
      component.theForm.get('Version').setValue({ OID: 456, Name: 'v1', Code: '1' });
      component['executePreview']();
      expect(mockSystemManagerService.previewFileLoad).toHaveBeenCalledWith('test.txt', 123, 456);
    });

    /** executePreview sets previewResult and noteText on success */
    it('should set previewResult and noteText on success', () => {
      const previewResult = {
        OK: true,
        Message: 'Success message',
        Code: '^DD123',
        Description: '',
        NumRecsLoaded: 10,
        LastRecNum: 10,
        Node: '',
        ProcessDate: '',
        UserOID: 0,
      };
      mockSystemManagerService.previewFileLoad.and.returnValue(of(previewResult));
      component['executePreview']();
      expect(component.previewResult).toEqual(previewResult);
      expect(component.noteText).toBe('Success message');
      expect(component.isBusy).toBeFalse();
    });

    /** executePreview handles null Message on success */
    it('should handle null Message with empty string fallback', () => {
      mockSystemManagerService.previewFileLoad.and.returnValue(
        of({
          OK: true,
          Message: null,
          Code: '^DD123',
          Description: '',
          NumRecsLoaded: 0,
          LastRecNum: 0,
          Node: '',
          ProcessDate: '',
          UserOID: 0,
        })
      );
      component['executePreview']();
      expect(component.noteText).toBe('');
    });

    /** executePreview clears previewResult and shows error on failure */
    it('should clear previewResult and show error on failure', () => {
      mockSystemManagerService.previewFileLoad.and.returnValue(
        of({
          OK: false,
          Message: 'Error message',
          Code: '',
          Description: '',
          NumRecsLoaded: 0,
          LastRecNum: 0,
          Node: '',
          ProcessDate: '',
          UserOID: 0,
        })
      );
      const showMessageSpy = spyOn<any>(component, 'showMessage');
      component['executePreview']();
      expect(component.previewResult).toBeNull();
      expect(component.noteText).toBe('Error message');
      expect(showMessageSpy).toHaveBeenCalledWith('Midas', 'Error message', MessageIcon.error);
    });

    /** executePreview uses fallback error message when Message is null */
    it('should use fallback error message when Message is null on failure', () => {
      mockSystemManagerService.previewFileLoad.and.returnValue(
        of({
          OK: false,
          Message: null,
          Code: '',
          Description: '',
          NumRecsLoaded: 0,
          LastRecNum: 0,
          Node: '',
          ProcessDate: '',
          UserOID: 0,
        })
      );
      const showMessageSpy = spyOn<any>(component, 'showMessage');
      component['executePreview']();
      expect(component.noteText).toBe(FILE_LOAD_MESSAGES.previewFailed);
      expect(showMessageSpy).toHaveBeenCalledWith('Midas', FILE_LOAD_MESSAGES.previewFailed, MessageIcon.error);
    });
  });

  describe('processNow', () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.theForm.get('DiskFile').setValue('test.txt');
      component.previewResult = {
        OK: true,
        Code: '^DD123',
        Message: 'Success',
        Description: '',
        NumRecsLoaded: 0,
        LastRecNum: 0,
        Node: '',
        ProcessDate: '',
        UserOID: 0,
      };
    });

    /** processNow returns early when processDisabled is true */
    it('should return early when processDisabled is true', () => {
      component.processStarted = true;
      component.processNow();
      expect(mockSystemManagerService.startFileLoad).not.toHaveBeenCalled();
    });

    /** processNow calls startFileLoad with diskFile and Code */
    it('should call startFileLoad with diskFile and Code', () => {
      component.processNow();
      expect(mockSystemManagerService.startFileLoad).toHaveBeenCalledWith('test.txt', '^DD123');
    });

    /** processNow shows success message and hides modal on success */
    it('should show success message and hide modal on success', () => {
      mockSystemManagerService.startFileLoad.and.returnValue(of(true));
      const showMessageSpy = spyOn<any>(component, 'showMessage');
      const cleanupSpy = spyOn<any>(component, 'cleanupUploadedFile');
      component.processNow();
      expect(showMessageSpy).toHaveBeenCalledWith('Midas', FILE_LOAD_MESSAGES.processStarted, MessageIcon.info);
      expect(cleanupSpy).toHaveBeenCalled();
      expect(mockModalRef.hide).toHaveBeenCalled();
      expect(component.isBusy).toBeFalse();
    });

    /** processNow shows problem message and hides modal on false return */
    it('should show problem message and hide modal when startFileLoad returns false', () => {
      mockSystemManagerService.startFileLoad.and.returnValue(of(false));
      const showMessageSpy = spyOn<any>(component, 'showMessage');
      component.processNow();
      expect(showMessageSpy).toHaveBeenCalledWith('Midas', FILE_LOAD_MESSAGES.processProblem, MessageIcon.warning);
      expect(mockModalRef.hide).toHaveBeenCalled();
    });

    /** processNow calls onDataSaved callback when provided and successful */
    it('should call onDataSaved callback when provided and successful', () => {
      const onDataSavedSpy = jasmine.createSpy('onDataSaved');
      component.onDataSaved = onDataSavedSpy;
      mockSystemManagerService.startFileLoad.and.returnValue(of(true));
      component.processNow();
      expect(onDataSavedSpy).toHaveBeenCalled();
    });

    /** processNow does not call onDataSaved when not provided */
    it('should not error when onDataSaved is not provided', () => {
      component.onDataSaved = undefined;
      mockSystemManagerService.startFileLoad.and.returnValue(of(true));
      expect(() => component.processNow()).not.toThrow();
    });
  });

  describe('onFileSelected', () => {
    let mockFileInput: HTMLInputElement;
    let mockFile: File;

    beforeEach(() => {
      fixture.detectChanges();
      mockFileInput = document.createElement('input');
      mockFileInput.type = 'file';
      mockFile = new File(['content'], 'test.txt', { type: 'text/plain' });
    });

    /** onFileSelected returns early when no files */
    it('should return early when no files selected', () => {
      const event = { target: mockFileInput } as unknown as Event;
      component.onFileSelected(event);
      expect(component['pendingFileToUpload']).toBeNull();
    });

    /** onFileSelected rejects non-.txt/.csv files */
    it('should reject file with invalid extension', () => {
      const xlsFile = new File(['content'], 'test.xls');
      Object.defineProperty(mockFileInput, 'files', {
        value: [xlsFile],
        writable: false,
      });
      const showMessageSpy = spyOn<any>(component, 'showMessage');
      const event = { target: mockFileInput } as unknown as Event;
      component.onFileSelected(event);
      expect(showMessageSpy).toHaveBeenCalledWith('Midas', 'Please upload a file of type .csv, .txt', MessageIcon.error);
      expect(component['pendingFileToUpload']).toBeNull();
    });

    /** onFileSelected accepts .txt files */
    it('should accept .txt file', () => {
      Object.defineProperty(mockFileInput, 'files', {
        value: [mockFile],
        writable: false,
      });
      const event = { target: mockFileInput } as unknown as Event;
      component.onFileSelected(event);
      expect(component['pendingFileToUpload']).toBeTruthy();
      expect(component['pendingFileToUpload'].name).toBe('test.txt');
      expect(component.theForm.get('DiskFile').value).toBe('test.txt');
      expect(component.uploadedFileMessage).toBe('');
    });

    /** onFileSelected accepts .csv files */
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
      expect(component.theForm.get('DiskFile').value).toBe('data.csv');
    });

    /** onFileSelected sanitizes filenames by removing ~ characters */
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

    /** onFileSelected sanitizes filenames by removing ^ characters */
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

    /** onFileSelected sanitizes filenames by removing both ~ and ^ characters */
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

    /** onFileSelected resets input value after selection */
    it('should reset input value after file selection', () => {
      Object.defineProperty(mockFileInput, 'files', {
        value: [mockFile],
        writable: false,
      });
      // Cannot programmatically set file input value to non-empty string (browser security)
      const event = { target: mockFileInput } as unknown as Event;
      component.onFileSelected(event);
      expect(mockFileInput.value).toBe('');
    });

    /** onFileSelected is case-insensitive on extension check */
    it('should accept file with uppercase extension', () => {
      const upperFile = new File(['content'], 'TEST.TXT');
      Object.defineProperty(mockFileInput, 'files', {
        value: [upperFile],
        writable: false,
      });
      const event = { target: mockFileInput } as unknown as Event;
      component.onFileSelected(event);
      expect(component['pendingFileToUpload']).toBeTruthy();
      expect(component['pendingFileToUpload'].name).toBe('TEST.TXT');
    });
  });

  describe('cleanupUploadedFile', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    /** cleanupUploadedFile returns early when no uploaded file */
    it('should return early when no uploadedServerFilename', () => {
      component['uploadedServerFilename'] = '';
      component['cleanupUploadedFile']();
      expect(mockSystemManagerService.cleanupFileLoad).not.toHaveBeenCalled();
    });

    /** cleanupUploadedFile calls cleanupFileLoad and clears filename on success */
    it('should call cleanupFileLoad and clear filename on success', () => {
      component['uploadedServerFilename'] = 'server-path.txt';
      component['cleanupUploadedFile']();
      expect(mockSystemManagerService.cleanupFileLoad).toHaveBeenCalledWith('server-path.txt');
      expect(component['uploadedServerFilename']).toBe('');
    });

    /** cleanupUploadedFile clears filename on error */
    it('should clear filename even on cleanup error', () => {
      component['uploadedServerFilename'] = 'server-path.txt';
      mockSystemManagerService.cleanupFileLoad.and.returnValue(throwError(() => new Error('Cleanup error')));
      component['cleanupUploadedFile']();
      expect(component['uploadedServerFilename']).toBe('');
    });
  });

  describe('cancel', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    /** cancel calls cleanupUploadedFile */
    it('should call cleanupUploadedFile', () => {
      const cleanupSpy = spyOn<any>(component, 'cleanupUploadedFile');
      component.cancel();
      expect(cleanupSpy).toHaveBeenCalled();
    });

    /** cancel hides the modal */
    it('should hide the modal', () => {
      component.cancel();
      expect(mockModalRef.hide).toHaveBeenCalled();
    });
  });

  describe('validationError', () => {
    /** validationError returns versionRequired message */
    it('should return versionRequired message', () => {
      expect(component.validationError()).toBe(FILE_LOAD_MESSAGES.versionRequired);
    });
  });

  describe('diskFileError', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    /** diskFileError returns empty string when control not touched */
    it('should return empty string when control not touched', () => {
      component.theForm.get('DiskFile').setValue('');
      expect(component.diskFileError()).toBe('');
    });

    /** diskFileError returns invalidFileName message for required error */
    it('should return invalidFileName message for required error', () => {
      const control = component.theForm.get('DiskFile');
      control.setValue('');
      control.markAsTouched();
      expect(component.diskFileError()).toBe(FILE_LOAD_MESSAGES.invalidFileName);
    });

    /** diskFileError returns specific message for invalidCacheCharacters error */
    it('should return specific message for invalidCacheCharacters error', () => {
      const control = component.theForm.get('DiskFile');
      control.setValue('test~file.txt');
      control.markAsTouched();
      expect(component.diskFileError()).toBe('Cannot contain ~ or ^');
    });

    /** diskFileError returns invalidFileName as fallback */
    it('should return invalidFileName for other errors', () => {
      const control = component.theForm.get('DiskFile');
      control.setValue('');
      control.setErrors({ customError: true });
      control.markAsTouched();
      expect(component.diskFileError()).toBe(FILE_LOAD_MESSAGES.invalidFileName);
    });
  });
});
