import { UntypedFormArray, UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { EventEmitter } from '@angular/core';
import { Filefunctions } from './filefunctions';

describe('Filefunctions', () => {
  let fileFunctions: Filefunctions;

  beforeEach(() => {
    fileFunctions = new Filefunctions();
  });

  it('should create an instance', () => {
    expect(fileFunctions).toBeTruthy();
  });

  // -------------------------------------------------------
  // AttachClass
  // -------------------------------------------------------
  describe('AttachClass', () => {
    it('should return text-mediumgrey when item is null', () => {
      expect(fileFunctions.AttachClass(null)).toBe('text-mediumgrey');
    });

    it('should return text-mediumgrey when item is undefined', () => {
      expect(fileFunctions.AttachClass(undefined)).toBe('text-mediumgrey');
    });

    it('should return text-mediumgrey when item has no value', () => {
      const control = new UntypedFormControl('');
      expect(fileFunctions.AttachClass(control)).toBe('text-mediumgrey');
    });

    it('should return text-black when item has a value', () => {
      const control = new UntypedFormControl({ OID: 1, Name: 'test' });
      expect(fileFunctions.AttachClass(control)).toBe('text-black');
    });
  });

  // -------------------------------------------------------
  // CountFiles
  // -------------------------------------------------------
  describe('CountFiles', () => {
    it('should return 0 when Files form array does not exist', () => {
      const form = new UntypedFormGroup({});
      expect(fileFunctions.CountFiles(form)).toBe(0);
    });

    it('should return 0 when Files form array has no controls', () => {
      const filesArray = new UntypedFormArray([]);
      const form = new UntypedFormGroup({ Files: filesArray });
      expect(fileFunctions.CountFiles(form)).toBe(0);
    });

    it('should count files with OID > 0 (standard path)', () => {
      const filesArray = new UntypedFormArray([
        new UntypedFormControl({ File: { OID: 1, Name: 'file1.txt' } }),
        new UntypedFormControl({ File: { OID: 2, Name: 'file2.txt' } }),
        new UntypedFormControl({ File: { OID: 0, Name: '' } }),
      ]);
      const form = new UntypedFormGroup({ Files: filesArray });
      expect(fileFunctions.CountFiles(form)).toBe(2);
    });

    it('should count files using documentlistFile path when provided', () => {
      const filesArray = new UntypedFormArray([
        new UntypedFormControl({ File: { File: { OID: 10, Name: 'nested.txt' }, OID: 10, Name: 'nested.txt' } }),
        new UntypedFormControl({ File: { OID: 5, Name: 'direct.txt' } }),
        new UntypedFormControl({ File: { OID: 0, Name: '' } }),
      ]);
      const form = new UntypedFormGroup({ Files: filesArray });
      expect(fileFunctions.CountFiles(form, 1)).toBe(2);
    });

    it('should count files using documentlistFile path with File.File.OID fallback', () => {
      const filesArray = new UntypedFormArray([
        new UntypedFormControl({ File: { File: { OID: 10, Name: 'file.txt' } } }),
      ]);
      const form = new UntypedFormGroup({ Files: filesArray });
      expect(fileFunctions.CountFiles(form, 0)).toBe(1);
    });

    it('should return 0 when documentlistFile provided but all OIDs are 0', () => {
      const filesArray = new UntypedFormArray([
        new UntypedFormControl({ File: { OID: 0, Name: '' } }),
      ]);
      const form = new UntypedFormGroup({ Files: filesArray });
      expect(fileFunctions.CountFiles(form, 0)).toBe(0);
    });

    it('should handle controls with null File property', () => {
      const filesArray = new UntypedFormArray([
        new UntypedFormControl({ File: null }),
      ]);
      const form = new UntypedFormGroup({ Files: filesArray });
      expect(fileFunctions.CountFiles(form)).toBe(0);
    });

    it('should handle controls with undefined value', () => {
      const filesArray = new UntypedFormArray([
        new UntypedFormControl(undefined),
      ]);
      const form = new UntypedFormGroup({ Files: filesArray });
      expect(fileFunctions.CountFiles(form)).toBe(0);
    });
  });

  // -------------------------------------------------------
  // copyFileArray (private, tested via AttachFile modal flow)
  // -------------------------------------------------------
  describe('copyFileArray (private)', () => {
    let copyFileArray: (newList: any[], oldList: UntypedFormArray) => void;

    beforeEach(() => {
      copyFileArray = (fileFunctions as any).copyFileArray.bind(fileFunctions);
    });

    it('should push new controls when oldList.length is undefined', () => {
      const newList = [{ OID: 1, Name: 'file1' }, { OID: 2, Name: 'file2' }];
      const oldList = new UntypedFormArray([]);
      Object.defineProperty(oldList, 'length', { get: () => undefined });
      // Force the undefined path
      copyFileArray(newList, oldList);
      expect(oldList.controls.length).toBe(2);
    });

    it('should update values when newList.length equals oldList.length', () => {
      const oldList = new UntypedFormArray([
        new UntypedFormControl({ File: { OID: 0, Name: '' } }),
        new UntypedFormControl({ File: { OID: 0, Name: '' } }),
      ]);
      const newList = [{ OID: 1, Name: 'file1' }, { OID: 2, Name: 'file2' }];
      copyFileArray(newList, oldList);
      expect(oldList.controls[0].value).toEqual({ File: newList[0] });
      expect(oldList.controls[1].value).toEqual({ File: newList[1] });
    });

    it('should splice and update when newList is shorter than oldList', () => {
      const oldList = new UntypedFormArray([
        new UntypedFormControl({ File: { OID: 1, Name: 'f1' } }),
        new UntypedFormControl({ File: { OID: 2, Name: 'f2' } }),
        new UntypedFormControl({ File: { OID: 3, Name: 'f3' } }),
      ]);
      const newList = [{ OID: 10, Name: 'newfile' }];
      copyFileArray(newList, oldList);
      expect(oldList.controls.length).toBe(1);
      expect(oldList.controls[0].value).toEqual({ File: newList[0] });
    });

    it('should push and update when newList is longer than oldList', () => {
      const oldList = new UntypedFormArray([
        new UntypedFormControl({ File: { OID: 1, Name: 'f1' } }),
      ]);
      const newList = [
        { OID: 10, Name: 'new1' },
        { OID: 20, Name: 'new2' },
        { OID: 30, Name: 'new3' },
      ];
      copyFileArray(newList, oldList);
      expect(oldList.controls.length).toBe(3);
      expect(oldList.controls[0].value).toEqual({ File: newList[0] });
      expect(oldList.controls[1].value).toEqual({ File: newList[1] });
      expect(oldList.controls[2].value).toEqual({ File: newList[2] });
    });
  });

  // -------------------------------------------------------
  // cleanFiles (private)
  // -------------------------------------------------------
  describe('cleanFiles (private)', () => {
    let cleanFiles: (fileArray: any[]) => any[];

    beforeEach(() => {
      cleanFiles = (fileFunctions as any).cleanFiles.bind(fileFunctions);
    });

    it('should convert file attachments to DictTerm format', () => {
      const fileArray = [
        { OID: '1', Name: 'file1.txt', Linked: true },
        { OID: '2', Name: 'file2.pdf', Linked: false },
      ];
      const result = cleanFiles(fileArray);
      expect(result.length).toBe(2);
      expect(result[0]).toEqual({ OID: 1, Name: 'file1.txt', Code: '' });
      expect(result[1]).toEqual({ OID: 2, Name: 'file2.pdf', Code: '' });
    });

    it('should handle empty array', () => {
      const result = cleanFiles([]);
      expect(result.length).toBe(0);
    });

    it('should convert OID strings to numbers', () => {
      const fileArray = [{ OID: '123', Name: 'test.txt' }];
      const result = cleanFiles(fileArray);
      expect(result[0].OID).toBe(123);
      expect(typeof result[0].OID).toBe('number');
    });
  });

  // -------------------------------------------------------
  // AttachFile
  // -------------------------------------------------------
  describe('AttachFile', () => {
    let modalServiceSpy: jasmine.SpyObj<BsModalService>;
    let modalRef: BsModalRef;

    beforeEach(() => {
      modalServiceSpy = jasmine.createSpyObj('BsModalService', ['show'], {
        onHidden: new EventEmitter<void>()
      });
      modalRef = new BsModalRef();
    });

    it('should do nothing when item is null', () => {
      fileFunctions.AttachFile(null, modalRef, false, 'Test', modalServiceSpy);
      expect(modalServiceSpy.show).not.toHaveBeenCalled();
    });

    it('should do nothing when item is undefined', () => {
      fileFunctions.AttachFile(undefined, modalRef, false, 'Test', modalServiceSpy);
      expect(modalServiceSpy.show).not.toHaveBeenCalled();
    });

    it('should do nothing when item has no Files control', () => {
      const item = new UntypedFormGroup({});
      fileFunctions.AttachFile(item, modalRef, false, 'Test', modalServiceSpy);
      expect(modalServiceSpy.show).not.toHaveBeenCalled();
    });

    it('should do nothing when Files control has no controls property', () => {
      const item = new UntypedFormGroup({
        Files: new UntypedFormControl('notAnArray')
      });
      fileFunctions.AttachFile(item, modalRef, false, 'Test', modalServiceSpy);
      expect(modalServiceSpy.show).not.toHaveBeenCalled();
    });

    it('should show modal with empty currentFiles when Files array is empty', () => {
      const filesArray = new UntypedFormArray([]);
      const item = new UntypedFormGroup({ Files: filesArray });

      const mockModalRef = {
        content: { Closed: false, SaveChanges: false, Files: [] }
      };
      modalServiceSpy.show.and.returnValue(mockModalRef as any);

      fileFunctions.AttachFile(item, modalRef, false, 'Test Title', modalServiceSpy);

      expect(modalServiceSpy.show).toHaveBeenCalled();
    });

    it('should collect existing files with OID > 0 (standard path)', () => {
      const filesArray = new UntypedFormArray([
        new UntypedFormControl({ File: { OID: 5, Name: 'doc.pdf' } }),
        new UntypedFormControl({ File: { OID: 0, Name: '' } }),
      ]);
      const item = new UntypedFormGroup({ Files: filesArray });

      const mockModalRef = {
        content: { Closed: false, SaveChanges: false, Files: [] }
      };
      modalServiceSpy.show.and.returnValue(mockModalRef as any);

      fileFunctions.AttachFile(item, modalRef, false, 'Test', modalServiceSpy);

      expect(modalServiceSpy.show).toHaveBeenCalled();
    });

    it('should collect files via index path when index is provided', () => {
      const filesArray = new UntypedFormArray([
        new UntypedFormControl({ File: { File: { OID: 10, Name: 'nested.txt' }, OID: 10, Name: 'nested.txt' } }),
      ]);
      const item = new UntypedFormGroup({ Files: filesArray });

      const mockModalRef = {
        content: { Closed: false, SaveChanges: false, Files: [] }
      };
      modalServiceSpy.show.and.returnValue(mockModalRef as any);

      fileFunctions.AttachFile(item, modalRef, false, 'Test', modalServiceSpy, undefined, false, false, 0);

      expect(modalServiceSpy.show).toHaveBeenCalled();
    });

    it('should handle onHidden with SaveChanges true and copy files', () => {
      const filesArray = new UntypedFormArray([
        new UntypedFormControl({ File: { OID: 1, Name: 'old.txt' } }),
      ]);
      const item = new UntypedFormGroup({ Files: filesArray });

      const onHiddenEmitter = new EventEmitter<void>();
      Object.defineProperty(modalServiceSpy, 'onHidden', { value: onHiddenEmitter });

      const mockModalRef = {
        content: {
          Closed: false,
          SaveChanges: true,
          Files: [{ OID: '2', Name: 'new.txt', Linked: true }]
        }
      };
      modalServiceSpy.show.and.returnValue(mockModalRef as any);

      fileFunctions.AttachFile(item, modalRef, false, 'Test', modalServiceSpy);

      onHiddenEmitter.emit();

      expect(filesArray.controls[0].value).toEqual({ File: { OID: 2, Name: 'new.txt', Code: '' } });
    });

    it('should handle onHidden with Closed true and unsubscribe', () => {
      const filesArray = new UntypedFormArray([]);
      const item = new UntypedFormGroup({ Files: filesArray });

      const onHiddenEmitter = new EventEmitter<void>();
      Object.defineProperty(modalServiceSpy, 'onHidden', { value: onHiddenEmitter });

      const mockModalRef = {
        content: { Closed: true, SaveChanges: false, Files: [] }
      };
      modalServiceSpy.show.and.returnValue(mockModalRef as any);

      fileFunctions.AttachFile(item, modalRef, false, 'Test', modalServiceSpy);

      // Should not throw when emitting
      onHiddenEmitter.emit();
    });

    it('should update file controls validity when fileControlToRefresh is provided', () => {
      const filesArray = new UntypedFormArray([]);
      const otherControl = new UntypedFormControl('');
      const item = new UntypedFormGroup({ Files: filesArray, OtherField: otherControl });
      // Wrap in parent structure to avoid null parent error in updateFormValidity
      const parentArray = new UntypedFormArray([item]);
      const grandParent = new UntypedFormGroup({ items: parentArray });

      const onHiddenEmitter = new EventEmitter<void>();
      Object.defineProperty(modalServiceSpy, 'onHidden', { value: onHiddenEmitter });

      const mockModalRef = {
        content: { Closed: false, SaveChanges: false, Files: [] }
      };
      modalServiceSpy.show.and.returnValue(mockModalRef as any);

      spyOn(otherControl, 'updateValueAndValidity');

      fileFunctions.AttachFile(item, modalRef, false, 'Test', modalServiceSpy, ['OtherField']);

      onHiddenEmitter.emit();

      expect(otherControl.updateValueAndValidity).toHaveBeenCalled();
    });

    it('should pass isInquiry and disableFields to modal options', () => {
      const filesArray = new UntypedFormArray([]);
      const item = new UntypedFormGroup({ Files: filesArray });

      const mockModalRef = {
        content: { Closed: false, SaveChanges: false, Files: [] }
      };
      modalServiceSpy.show.and.returnValue(mockModalRef as any);

      fileFunctions.AttachFile(item, modalRef, true, 'Test', modalServiceSpy, undefined, true, true);

      expect(modalServiceSpy.show).toHaveBeenCalled();
      const callArgs = modalServiceSpy.show.calls.mostRecent().args[1];
      expect((callArgs.initialState as any).isInquiry).toBe(true);
      expect((callArgs.initialState as any).disableFields).toBe(true);
      expect((callArgs.initialState as any).ViewOnly).toBe(true);
    });

    it('should handle index path with nested File.File structure', () => {
      const filesArray = new UntypedFormArray([
        new UntypedFormControl({ File: { File: { OID: 7, Name: 'nested.txt' } } }),
      ]);
      const item = new UntypedFormGroup({ Files: filesArray });

      const mockModalRef = {
        content: { Closed: false, SaveChanges: false, Files: [] }
      };
      modalServiceSpy.show.and.returnValue(mockModalRef as any);

      fileFunctions.AttachFile(item, modalRef, false, 'Test', modalServiceSpy, undefined, false, false, 0);

      expect(modalServiceSpy.show).toHaveBeenCalled();
    });

    it('should handle index path with direct OID structure', () => {
      const filesArray = new UntypedFormArray([
        new UntypedFormControl({ File: { OID: 15, Name: 'direct.txt' } }),
      ]);
      const item = new UntypedFormGroup({ Files: filesArray });

      const mockModalRef = {
        content: { Closed: false, SaveChanges: false, Files: [] }
      };
      modalServiceSpy.show.and.returnValue(mockModalRef as any);

      fileFunctions.AttachFile(item, modalRef, false, 'Test', modalServiceSpy, undefined, false, false, 0);

      expect(modalServiceSpy.show).toHaveBeenCalled();
    });

    it('should skip files with OID 0 in the index path', () => {
      const filesArray = new UntypedFormArray([
        new UntypedFormControl({ File: { OID: 0, Name: '' } }),
      ]);
      const item = new UntypedFormGroup({ Files: filesArray });

      const mockModalRef = {
        content: { Closed: false, SaveChanges: false, Files: [] }
      };
      modalServiceSpy.show.and.returnValue(mockModalRef as any);

      fileFunctions.AttachFile(item, modalRef, false, 'Test', modalServiceSpy, undefined, false, false, 0);

      expect(modalServiceSpy.show).toHaveBeenCalled();
    });
  });
});
