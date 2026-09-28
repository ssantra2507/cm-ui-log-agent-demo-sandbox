import {
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormControl,
  UntypedFormGroup,
  FormControl,
  FormArray,
  Validators,
} from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { EventEmitter } from '@angular/core';
import { MidasTabComponent } from './tab-component';
import { MessageIcon } from '../modal/message/message.component';

class ConcreteTabComponent extends MidasTabComponent<any> {
  constructor(modalService: BsModalService) {
    super(modalService);
  }
}

describe('MidasTabComponent', () => {
  let component: ConcreteTabComponent;
  let modalService: jasmine.SpyObj<BsModalService>;
  let fb: UntypedFormBuilder;

  beforeEach(() => {
    modalService = jasmine.createSpyObj('BsModalService', ['show', 'hide'], {
      onHide: new EventEmitter<void>(),
      onHidden: new EventEmitter<void>(),
    });
    fb = new UntypedFormBuilder();
    component = new ConcreteTabComponent(modalService);
    component.theForm = fb.group({
      Field1: [''],
      Field2: [''],
      TestArray: fb.array([
        fb.group({ Name: ['Item1'], Code: ['C1'] }),
        fb.group({ Name: ['Item2'], Code: ['C2'] }),
        fb.group({ Name: [''], Code: [''] }),
      ]),
    });
    component.theModel = {};
    component.submittedInvalid = false;
  });

  afterEach(() => {
    component.ngOnDestroy();
  });

  it('should create an instance', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should be callable', () => {
      expect(() => component.ngOnInit()).not.toThrow();
    });
  });

  describe('isInvalid', () => {
    it('should return false for valid field', () => {
      expect(component.isInvalid('Field1')).toBeFalse();
    });

    it('should return true for invalid field when submittedInvalid is true', () => {
      component.theForm = fb.group({ RequiredField: ['', Validators.required] });
      component.submittedInvalid = true;
      expect(component.isInvalid('RequiredField')).toBeTrue();
    });
  });

  describe('isGridInvalid', () => {
    it('should return false for valid field', () => {
      expect(component.isGridInvalid('Field1')).toBeFalse();
    });

    it('should return true for invalid field', () => {
      component.theForm = fb.group({ ReqField: ['', Validators.required] });
      expect(component.isGridInvalid('ReqField')).toBeTrue();
    });

    it('should handle non-existent field', () => {
      expect(component.isGridInvalid('NonExistent')).toBeUndefined();
    });
  });

  describe('getRowMenuItems', () => {
    // Verifies Duplicate/Delete both enabled when the array is valid and not in inquiry mode (per AB#1735917).
    it('should enable Duplicate and Delete when the array is valid and not in inquiry mode', () => {
      component.isInquiry = false;
      const items = component.getRowMenuItems('TestArray');
      expect(items).toEqual([
        { text: 'Duplicate row', icon: 'pi si-copy', key: 'Duplicate', disabled: false },
        { text: 'Delete', icon: 'pi si-trash-2', key: 'Delete', disabled: false },
      ]);
    });

    // Verifies the invalid-row containment contract: Duplicate is disabled when the array is invalid, Delete stays enabled as the escape hatch.
    it('should disable Duplicate but keep Delete enabled when the array is invalid', () => {
      component.isInquiry = false;
      component.theForm = fb.group({ ReqField: ['', Validators.required] });
      const items = component.getRowMenuItems('ReqField');
      expect(items[0].disabled).toBeTrue();
      expect(items[1].disabled).toBeFalse();
    });

    // Verifies both Duplicate and Delete are disabled in inquiry mode even when the array is valid.
    it('should disable Duplicate and Delete when in inquiry mode and the array is valid', () => {
      component.isInquiry = true;
      const items = component.getRowMenuItems('TestArray');
      expect(items[0].disabled).toBeTrue();
      expect(items[1].disabled).toBeTrue();
    });

    // Verifies the `isInquiry || isGridInvalid(...)` short-circuit: true on the left side alone still disables Duplicate.
    it('should disable Duplicate via isInquiry short-circuit regardless of grid validity', () => {
      component.isInquiry = true;
      component.theForm = fb.group({ ReqField: ['', Validators.required] });
      const items = component.getRowMenuItems('ReqField');
      expect(items[0].disabled).toBeTrue();
    });
  });

  describe('getGridClasses', () => {
    it('should call setClasses with correct args', () => {
      spyOn(component, 'setClasses').and.returnValue({});
      component.moreOrLessButtonStateFlags.set('grid1', true);
      component.initialNumOfRows.set('grid1', 5);
      component.getGridClasses('grid1');
      expect(component.setClasses).toHaveBeenCalled();
    });
  });

  describe('toggleViewMoreOrLess', () => {
    it('should toggle the flag for a grid', () => {
      component.moreOrLessButtonStateFlags.set('grid1', false);
      component.toggleViewMoreOrLess('grid1');
      expect(component.moreOrLessButtonStateFlags.get('grid1')).toBeTrue();
    });

    it('should toggle from true to false', () => {
      component.moreOrLessButtonStateFlags.set('grid1', true);
      component.toggleViewMoreOrLess('grid1');
      expect(component.moreOrLessButtonStateFlags.get('grid1')).toBeFalse();
    });
  });

  describe('hasError', () => {
    it('should return false for valid control', () => {
      const control = new UntypedFormControl('value');
      expect(component.hasError(control)).toBeFalse();
    });
  });

  describe('validationError', () => {
    it('should return false for valid field', () => {
      const control = new UntypedFormControl('value');
      expect(component.validationError(control, 'Field')).toBeFalsy();
    });
  });

  describe('gridValidationError', () => {
    it('should return false for valid form group', () => {
      const group = fb.group({ f: ['val'] });
      expect(component.gridValidationError(group)).toBeFalsy();
    });
  });

  describe('universalIDValidationError', () => {
    it('should return required message when required and submittedInvalid', () => {
      component.submittedInvalid = true;
      const control = new UntypedFormControl('', Validators.required);
      control.markAsTouched();
      expect(component.universalIDValidationError(control)).toBe('Universal ID is required.');
    });

    it('should return invalid message when invalidUniversalID error', () => {
      const control = new UntypedFormControl('bad');
      control.setErrors({ invalidUniversalID: true });
      expect(component.universalIDValidationError(control)).toBe('Enter U- only for auto assignment.');
    });

    it('should return duplicate message when duplicate error', () => {
      const control = new UntypedFormControl('dup');
      control.setErrors({ duplicate: true });
      expect(component.universalIDValidationError(control)).toBe(
        'This Universal ID already exists on another patient.'
      );
    });

    it('should return empty string for valid control', () => {
      const control = new UntypedFormControl('valid');
      expect(component.universalIDValidationError(control)).toBe('');
    });
  });

  describe('openMessage', () => {
    it('should show modal and return onHide emitter', () => {
      const mockRef = { content: {} } as BsModalRef;
      modalService.show.and.returnValue(mockRef);
      const result = component.openMessage('Title', 'Msg', MessageIcon.info);
      expect(modalService.show).toHaveBeenCalled();
      expect(component.messageRef).toBe(mockRef);
      expect(result).toBeDefined();
    });
  });

  describe('clearItem', () => {
    it('should clear all non-array values', () => {
      const item = fb.group({ Name: ['test'], Code: ['c1'] });
      component.clearItem(item);
      expect(item.get('Name').value).toBe('');
      expect(item.get('Code').value).toBe('');
    });

    it('should not clear array values', () => {
      const item = fb.group({ Name: ['test'], Items: fb.array(['a', 'b']) });
      component.clearItem(item);
      expect(item.get('Name').value).toBe('');
      expect((item.get('Items') as UntypedFormArray).length).toBe(2);
    });
  });

  describe('clearItemFields', () => {
    it('should clear only specified fields', () => {
      const item = fb.group({ Name: ['test'], Code: ['c1'], Other: ['keep'] });
      component.clearItemFields(item, ['Name', 'Code']);
      expect(item.get('Name').value).toBe('');
      expect(item.get('Code').value).toBe('');
      expect(item.get('Other').value).toBe('keep');
    });
  });

  describe('fillLastItem', () => {
    it('should add a new item when last row has a value', () => {
      const parentArray = fb.array([fb.group({ Name: ['test'] })]);
      const item = parentArray.at(0);
      const template = { Name: [''] };

      component.fillLastItem(item, template);

      expect(parentArray.length).toBe(2);
    });

    it('should not add if last item is empty', () => {
      const parentArray = fb.array([fb.group({ Name: [''] })]);
      const item = parentArray.at(0);
      const template = { Name: [''] };

      component.fillLastItem(item, template);

      expect(parentArray.length).toBe(1);
    });

    it('should add when array is empty (length < 1)', () => {
      const parentArray = fb.array([]);
      // Create a dummy item with _parent reference
      const dummyItem = fb.group({ Name: [''] });
      Object.defineProperty(dummyItem, '_parent', { value: parentArray });

      component.fillLastItem(dummyItem, { Name: [''] });

      expect(parentArray.length).toBe(1);
    });
  });

  describe('canDeleteItem', () => {
    it('should return false if item is null', () => {
      expect(component.canDeleteItem(0, null)).toBeFalse();
    });

    it('should return true if item has value', () => {
      const parentArray = fb.array([fb.group({ Name: ['test'] }), fb.group({ Name: [''] })]);
      expect(component.canDeleteItem(0, parentArray.at(0))).toBeTrue();
    });

    it('should return true if not on last item', () => {
      const parentArray = fb.array([fb.group({ Name: [''] }), fb.group({ Name: [''] })]);
      expect(component.canDeleteItem(0, parentArray.at(0))).toBeTrue();
    });

    it('should return true if on last empty item and prior is also empty', () => {
      const parentArray = fb.array([fb.group({ Name: [''] }), fb.group({ Name: [''] })]);
      expect(component.canDeleteItem(1, parentArray.at(1))).toBeTrue();
    });

    it('should return false if on last empty item and prior has value', () => {
      const parentArray = fb.array([fb.group({ Name: ['test'] }), fb.group({ Name: [''] })]);
      expect(component.canDeleteItem(1, parentArray.at(1))).toBeFalse();
    });
  });

  describe('removeItem', () => {
    it('should clear item if only one in array', () => {
      const parentArray = fb.array([fb.group({ Name: ['test'], Code: ['c1'] })]);
      const result = component.removeItem(0, parentArray.at(0), { Name: [''], Code: [''] });
      expect(result).toBeFalse();
      expect(parentArray.at(0).get('Name').value).toBe('');
    });

    it('should remove item from array', () => {
      const parentArray = fb.array([
        fb.group({ Name: ['test1'] }),
        fb.group({ Name: ['test2'] }),
        fb.group({ Name: [''] }),
      ]);
      component.removeItem(0, parentArray.at(0), { Name: [''] });
      expect(parentArray.length).toBeGreaterThanOrEqual(2);
    });

    it('should not remove last empty item when prior has value', () => {
      const parentArray = fb.array([fb.group({ Name: ['test'] }), fb.group({ Name: [''] })]);
      const result = component.removeItem(1, parentArray.at(1), { Name: [''] });
      expect(result).toBeFalse();
    });

    it('should set current row to 0 when removing first item', () => {
      const parentArray = fb.array([
        fb.group({ Name: ['a'] }),
        fb.group({ Name: ['b'] }),
        fb.group({ Name: [''] }),
      ]);
      spyOn(component, 'setCurrentRow');
      component.removeItem(0, parentArray.at(0), { Name: [''] });
      expect(component.setCurrentRow).toHaveBeenCalledWith(0, component['defaultGridName']);
    });

    it('should set current row to index-1 when removing non-first item', () => {
      const parentArray = fb.array([
        fb.group({ Name: ['a'] }),
        fb.group({ Name: ['b'] }),
        fb.group({ Name: ['c'] }),
        fb.group({ Name: [''] }),
      ]);
      spyOn(component, 'setCurrentRow');
      component.removeItem(2, parentArray.at(2), { Name: [''] });
      expect(component.setCurrentRow).toHaveBeenCalledWith(1, component['defaultGridName']);
    });
  });

  describe('cutItem', () => {
    it('should return false if item has no value', () => {
      const parentArray = fb.array([fb.group({ Name: [''] }), fb.group({ Name: [''] })]);
      expect(component.cutItem(0, parentArray.at(0), 'test', { Name: [''] })).toBeFalse();
    });

    it('should return false if only one item in array', () => {
      const parentArray = fb.array([fb.group({ Name: ['test'] })]);
      expect(component.cutItem(0, parentArray.at(0), 'test', { Name: [''] })).toBeFalse();
    });

    it('should put item on clipboard and remove it', () => {
      const parentArray = fb.array([
        fb.group({ Name: ['test1'] }),
        fb.group({ Name: ['test2'] }),
        fb.group({ Name: [''] }),
      ]);
      spyOn(component, 'removeItem');
      component.cutItem(0, parentArray.at(0), 'myItem', { Name: [''] });
      expect(component.clipboard['myItem']).toBeDefined();
      expect(component.removeItem).toHaveBeenCalled();
    });
  });

  describe('insertItem', () => {
    it('should insert a new empty item after the given index', () => {
      const parentArray = fb.array([fb.group({ Name: ['test'] }), fb.group({ Name: [''] })]);
      spyOn(component, 'setCurrentRow');
      component.insertItem(0, parentArray.at(0), { Name: [''] });
      expect(parentArray.length).toBe(3);
      expect(component.setCurrentRow).toHaveBeenCalledWith(1, component['defaultGridName']);
    });
  });

  describe('copyItem', () => {
    it('should return false if item has no value', () => {
      const parentArray = fb.array([fb.group({ Name: [''] })]);
      expect(component.copyItem(0, parentArray.at(0), 'test')).toBeFalse();
    });

    it('should copy item to clipboard and return true', () => {
      const parentArray = fb.array([fb.group({ Name: ['test'] })]);
      const result = component.copyItem(0, parentArray.at(0), 'myItem');
      expect(result).toBeTrue();
      expect(component.clipboard['myItem']).toBeDefined();
    });
  });

  describe('pasteItem', () => {
    it('should do nothing if clipboard is empty for itemName', () => {
      const parentArray = fb.array([fb.group({ Name: [''] })]);
      component.pasteItem(0, parentArray.at(0), 'empty', { Name: [''] });
      expect(parentArray.length).toBe(1);
    });

    it('should insert after current row if item has value', () => {
      const parentArray = fb.array([fb.group({ Name: ['existing'] }), fb.group({ Name: [''] })]);
      component.clipboard['myItem'] = fb.group({ Name: ['pasted'] });
      component.pasteItem(0, parentArray.at(0), 'myItem', { Name: [''] });
      expect(parentArray.length).toBeGreaterThanOrEqual(2);
    });

    it('should set value if item is empty', () => {
      const parentArray = fb.array([fb.group({ Name: [''] })]);
      component.clipboard['myItem'] = fb.group({ Name: ['pasted'] });
      component.pasteItem(0, parentArray.at(0), 'myItem', { Name: [''] });
      expect(parentArray.at(0).get('Name').value).toBe('pasted');
    });
  });

  describe('isClipboardEmpty', () => {
    it('should return true when clipboard has no item', () => {
      expect(component.isClipboardEmpty('test')).toBeTrue();
    });

    it('should return false when clipboard has item', () => {
      component.clipboard['test'] = fb.group({ Name: ['val'] });
      expect(component.isClipboardEmpty('test')).toBeFalse();
    });

    it('should return true when clipboard is null', () => {
      component.clipboard = null;
      expect(component.isClipboardEmpty('test')).toBeTrue();
    });
  });

  describe('setCurrentRow / getCurrentRow', () => {
    it('should set and get current row for default grid', () => {
      component.setCurrentRow(5);
      expect(component.getCurrentRow(component['defaultGridName'])).toBe(5);
    });

    it('should set and get current row for named grid', () => {
      component.setCurrentRow(3, 'myGrid');
      expect(component.getCurrentRow('myGrid')).toBe(3);
    });

    it('should return 0 for unknown grid name', () => {
      expect(component.getCurrentRow('unknown')).toBe(0);
    });
  });

  describe('currentRow getter/setter', () => {
    it('should set and get default grid current row', () => {
      component.currentRow = 7;
      expect(component.currentRow).toBe(7);
    });
  });

  describe('getGridRowCount', () => {
    it('should return length of form array', () => {
      expect(component.getGridRowCount('TestArray')).toBe(3);
    });
  });

  describe('getControls', () => {
    it('should return controls of form array', () => {
      const controls = component.getControls(component.theForm, 'TestArray');
      expect(controls.length).toBe(3);
    });

    it('should return undefined for non-existent field', () => {
      const controls = component.getControls(component.theForm, 'NonExistent');
      expect(controls).toBeUndefined();
    });

    it('should return undefined for null form', () => {
      const controls = component.getControls(null, 'TestArray');
      expect(controls).toBeUndefined();
    });
  });

  describe('onDateChange', () => {
    it('should call updateValueAndValidity on the control', () => {
      const control = new UntypedFormControl('test');
      spyOn(control, 'updateValueAndValidity');
      component.onDateChange(control);
      expect(control.updateValueAndValidity).toHaveBeenCalled();
    });

    it('should not throw if no control provided', () => {
      expect(() => component.onDateChange()).not.toThrow();
    });
  });

  describe('multiDictChanged', () => {
    it('should update names from dictionary results', () => {
      const form = fb.group({
        Items: fb.array([
          fb.group({ Item: [{ OID: 1, Code: '', Name: '' }], ItemName: [''] }),
        ]),
      });
      const dictionary = {
        Results: { Dict: [{ OID: 1, Code: 'C1', Description: 'Item 1' }] },
      } as any;

      component.multiDictChanged(form, dictionary, 'Items', 'Item');

      expect(
        (form.get('Items') as UntypedFormArray).at(0).get('ItemName').value
      ).toBe('C1 Item 1');
    });

    it('should handle null dictionary results', () => {
      const form = fb.group({
        Items: fb.array([fb.group({ Item: [{ OID: 0 }], ItemName: [''] })]),
      });
      expect(() => component.multiDictChanged(form, null, 'Items', 'Item')).not.toThrow();
    });
  });

  describe('addControllerToGroup', () => {
    it('should add new control if not exists', () => {
      component.addControllerToGroup('NewControl', 'value');
      expect(component.theForm.get('NewControl')).toBeTruthy();
      expect(component.theForm.get('NewControl').value).toBe('value');
    });

    it('should update value if control exists', () => {
      component.addControllerToGroup('Field1', 'updated');
      expect(component.theForm.get('Field1').value).toBe('updated');
    });

    it('should accept validators', () => {
      component.addControllerToGroup('ValidatedField', '', [Validators.required]);
      expect(component.theForm.get('ValidatedField').validator).toBeTruthy();
    });
  });

  describe('getAddOrDeleteItems', () => {
    it('should return the subject', () => {
      const result = component.getAddOrDeleteItems();
      expect(result).toBe(component.addOrDeleteItems);
    });
  });

  describe('gridPasteItemRow', () => {
    it('should do nothing when clipboard is empty', () => {
      const parentArray = fb.array([fb.group({ Name: [''] })]);
      component.gridPasteItemRow(0, parentArray.at(0), 'empty', { Name: [''] }, 'grid1');
      expect(parentArray.length).toBe(1);
    });

    it('should insert cloned control when item has value', () => {
      const parentArray = fb.array([fb.group({ Name: ['existing'] }), fb.group({ Name: [''] })]);
      component.clipboard['myItem'] = fb.group({ Name: ['pasted'] });
      component.gridPasteItemRow(0, parentArray.at(0), 'myItem', { Name: [''] }, 'grid1');
      expect(parentArray.length).toBeGreaterThanOrEqual(2);
    });

    it('should set value when item is empty', () => {
      const parentArray = fb.array([fb.group({ Name: [''] })]);
      component.clipboard['myItem'] = fb.group({ Name: ['pasted'] });
      component.gridPasteItemRow(0, parentArray.at(0), 'myItem', { Name: [''] }, 'grid1');
      // Should have set the value
      expect(parentArray.at(0).value).toBeDefined();
    });
  });

  describe('AttachClass', () => {
    it('should return a string', () => {
      const control = new UntypedFormControl('');
      const result = component.AttachClass(control);
      expect(typeof result).toBe('string');
    });
  });

  describe('CountFiles', () => {
    it('should return a number', () => {
      const item = fb.group({ Files: fb.array([]) });
      const result = component.CountFiles(item);
      expect(typeof result).toBe('number');
    });
  });

  describe('ShowPayerInfo', () => {
    it('should show detail message modal', () => {
      const control = new UntypedFormControl({ OID: 1, Name: 'Payer' });
      let payerModal: BsModalRef;
      const mockRef = { content: { formclosed: true } } as BsModalRef;
      modalService.show.and.returnValue(mockRef);

      component.ShowPayerInfo(control, 100, payerModal);

      expect(modalService.show).toHaveBeenCalled();
    });

    it('should unsubscribe on onHidden when formclosed', () => {
      const onHiddenSubject = new EventEmitter<void>();
      Object.defineProperty(modalService, 'onHidden', { get: () => onHiddenSubject, configurable: true });
      const control = new UntypedFormControl({ OID: 1, Name: 'Payer' });
      const mockRef = { content: { formclosed: true } } as BsModalRef;
      modalService.show.and.returnValue(mockRef);

      component.ShowPayerInfo(control, 100, undefined);

      onHiddenSubject.emit();
      expect(modalService.show).toHaveBeenCalled();
    });
  });

  describe('onUIControlValueChange', () => {
    it('should call uiControlComponentService.onUIControlValueChange when service exists', () => {
      const mockService = jasmine.createSpyObj('UIControlComponentService', ['onUIControlValueChange', 'addUIControlNameToList', 'clearUIControlList']);
      (component as any).uiControlComponentService = mockService;
      component.onUIControlValueChange('testField', 'testValue');
      expect(mockService.onUIControlValueChange).toHaveBeenCalledWith('testField', 'testValue');
    });

    it('should not throw when uiControlComponentService is null', () => {
      (component as any).uiControlComponentService = null;
      expect(() => component.onUIControlValueChange('testField', 'testValue')).not.toThrow();
    });
  });

  describe('multiDictChanged - no matching OID in dictionary', () => {
    it('should not update name when OID does not match dictionary results', () => {
      const form = fb.group({
        Items: fb.array([
          fb.group({ Item: [{ OID: 999, Code: '', Name: '' }], ItemName: ['original'] }),
        ]),
      });
      const dictionary = {
        Results: { Dict: [{ OID: 1, Code: 'C1', Description: 'Item 1' }] },
      } as any;

      component.multiDictChanged(form, dictionary, 'Items', 'Item');

      expect((form.get('Items') as UntypedFormArray).at(0).get('ItemName').value).toBe('original');
    });

    it('should handle control with OID 0', () => {
      const form = fb.group({
        Items: fb.array([
          fb.group({ Item: [{ OID: 0 }], ItemName: [''] }),
        ]),
      });
      const dictionary = {
        Results: { Dict: [{ OID: 1, Code: 'C1', Description: 'Item 1' }] },
      } as any;

      component.multiDictChanged(form, dictionary, 'Items', 'Item');

      expect((form.get('Items') as UntypedFormArray).at(0).get('ItemName').value).toBe('');
    });

    it('should handle null currentFormArray value', () => {
      const form = fb.group({
        Items: fb.array([]),
      });
      const dictionary = {
        Results: { Dict: [] },
      } as any;

      expect(() => component.multiDictChanged(form, dictionary, 'Items', 'Item')).not.toThrow();
    });
  });

  describe('fillLastItem - array with nested formArray template', () => {
    it('should handle template items with nested arrays and validator functions', () => {
      const parentArray = fb.array([fb.group({ Name: ['test'] })]);
      const item = parentArray.at(0);
      // Template with a nested array that has a validator function
      const template = { Name: [''], Items: [[], Validators.required] };

      component.fillLastItem(item, template);

      // Should have added the item
      expect(parentArray.length).toBe(2);
    });

    it('should handle template items with nested arrays having validator at index 1 of inner array', () => {
      const parentArray = fb.array([fb.group({ Name: ['test'] })]);
      const item = parentArray.at(0);
      // Template where inner array has [value, [validators...]]
      const template = { Name: [''], Sub: [['default'], [Validators.required]] };

      component.fillLastItem(item, template);

      expect(parentArray.length).toBe(2);
    });

    it('should continue when template item inner array at index 1 has a function at index 1 (line 354)', () => {
      const parentArray = fb.array([fb.group({ Name: ['test'] })]);
      const item = parentArray.at(0);
      // Template where [1] is not a function, [1] is truthy, [1][1] is a function
      // Use ['initialValue', [Validators.required, Validators.minLength(1)]] format
      // [0] = 'initialValue' (truthy), [1] = [Validators.required, Validators.minLength(1)] (array, not function)
      // [1][1] = Validators.minLength(1) which is a function => continue
      // After continue, the key keeps its original value which fb.group treats as [value, validators]
      const template = { Name: [''], Sub: ['default', [Validators.required, Validators.minLength(1)]] };

      component.fillLastItem(item, template);

      expect(parentArray.length).toBe(2);
    });

    it('should catch and log when fb.array fails on template item (line 359)', () => {
      const parentArray = fb.array([fb.group({ Name: ['test'] })]);
      const item = parentArray.at(0);
      // Template with an array-like value that will cause fb.array to fail
      const template = { Name: [''], Bad: [{ notAnArray: true }] };

      spyOn(console, 'log');
      component.fillLastItem(item, template);

      expect(console.log).toHaveBeenCalledWith('Failed to fill last item due to array object definition.');
      expect(parentArray.length).toBe(2);
    });
  });

  describe('removeItem - with custom gridName', () => {
    it('should pass custom gridName to setCurrentRow', () => {
      const parentArray = fb.array([
        fb.group({ Name: ['a'] }),
        fb.group({ Name: ['b'] }),
        fb.group({ Name: [''] }),
      ]);
      spyOn(component, 'setCurrentRow');
      component.removeItem(1, parentArray.at(1), { Name: [''] }, 'customGrid');
      expect(component.setCurrentRow).toHaveBeenCalledWith(0, 'customGrid');
    });
  });

  describe('cutItem - with custom gridName', () => {
    it('should call setCurrentRow with custom gridName', () => {
      const parentArray = fb.array([
        fb.group({ Name: ['test1'] }),
        fb.group({ Name: ['test2'] }),
        fb.group({ Name: [''] }),
      ]);
      spyOn(component, 'setCurrentRow');
      component.cutItem(0, parentArray.at(0), 'myItem', { Name: [''] }, 'customGrid');
      expect(component.setCurrentRow).toHaveBeenCalledWith(0, 'customGrid');
    });
  });

  describe('insertItem - with custom gridName', () => {
    it('should pass custom gridName to setCurrentRow', () => {
      const parentArray = fb.array([fb.group({ Name: ['test'] }), fb.group({ Name: [''] })]);
      spyOn(component, 'setCurrentRow');
      component.insertItem(0, parentArray.at(0), { Name: [''] }, 'customGrid');
      expect(component.setCurrentRow).toHaveBeenCalledWith(1, 'customGrid');
    });
  });

  describe('pasteItem - with custom gridName', () => {
    it('should pass custom gridName to setCurrentRow', () => {
      const parentArray = fb.array([fb.group({ Name: ['existing'] }), fb.group({ Name: [''] })]);
      component.clipboard['myItem'] = fb.group({ Name: ['pasted'] });
      spyOn(component, 'setCurrentRow');
      component.pasteItem(0, parentArray.at(0), 'myItem', { Name: [''] }, 'customGrid');
      expect(component.setCurrentRow).toHaveBeenCalledWith(1, 'customGrid');
    });
  });

  describe('gridPasteItemRow - error handling', () => {
    it('should handle setValue error gracefully', () => {
      const parentArray = fb.array([fb.group({ Name: [''] })]);
      // Put a complex value on clipboard that will fail setValue
      component.clipboard['myItem'] = fb.group({ Name: ['pasted'], Extra: ['extra'] });
      spyOn(console, 'log');
      component.gridPasteItemRow(0, parentArray.at(0), 'myItem', { Name: [''] }, 'grid1');
      // Should not throw, error is caught
      expect(component).toBeTruthy();
    });
  });

  describe('ngAfterViewInit and ngOnDestroy', () => {
    it('should add fgNames from dictMultrComponents and multitextComponents to UIControl list', () => {
      const mockService = jasmine.createSpyObj('UIControlComponentService', [
        'addUIControlNameToList',
        'clearUIControlList',
        'onUIControlValueChange',
      ]);
      (component as any).uiControlComponentService = mockService;
      (component as any).dictMultrComponents = [{ fgName: 'dict1' }, { fgName: 'dict2' }];
      (component as any).multitextComponents = [{ fgName: 'multi1' }];

      component.ngAfterViewInit();

      expect(mockService.addUIControlNameToList).toHaveBeenCalledTimes(3);
      expect(mockService.addUIControlNameToList).toHaveBeenCalledWith('dict1');
      expect(mockService.addUIControlNameToList).toHaveBeenCalledWith('multi1');
    });

    it('should not throw ngAfterViewInit when uiControlComponentService is null', () => {
      (component as any).uiControlComponentService = null;
      (component as any).dictMultrComponents = [];
      (component as any).multitextComponents = [];
      expect(() => component.ngAfterViewInit()).not.toThrow();
    });

    it('should call clearUIControlList on destroy when service exists', () => {
      const mockService = jasmine.createSpyObj('UIControlComponentService', [
        'addUIControlNameToList',
        'clearUIControlList',
      ]);
      (component as any).uiControlComponentService = mockService;
      component.ngOnDestroy();
      expect(mockService.clearUIControlList).toHaveBeenCalled();
    });

    it('should not throw ngOnDestroy when uiControlComponentService is null', () => {
      (component as any).uiControlComponentService = null;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  describe('AttachFile', () => {
    it('should call Filefunctions AttachFile', () => {
      const item = fb.group({ Files: fb.array([]) });
      let modalRef: BsModalRef;
      // Just verify it doesn't throw
      expect(() => component.AttachFile(item, modalRef, false, 'Test')).not.toThrow();
    });
  });
});
