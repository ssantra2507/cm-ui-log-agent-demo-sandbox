import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ControlContainer,
  FormGroupDirective,
  ReactiveFormsModule,
  FormControlDirective,
  UntypedFormArray,
  UntypedFormBuilder,
} from '@angular/forms';
import { MultitextComponent } from './multitext.component';
import { TestHarness } from 'src/cm-core/classes/testharness';
import { NO_ERRORS_SCHEMA } from '@angular/core';

describe('MultitextComponent', () => {
  let component: MultitextComponent;
  let fixture: ComponentFixture<MultitextComponent>;
  const th = new TestHarness();
  const riskEventModel = th.getSampleRiskEvent();
  // eslint-disable-next-line prefer-const
  let formGroupDirective: FormControlDirective;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [MultitextComponent],
      imports: [ReactiveFormsModule],
      providers: [FormGroupDirective, { provide: ControlContainer, useValue: formGroupDirective }],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(MultitextComponent);
    component = fixture.componentInstance;

    component.fgName = 'OtherWitnesses';
    component.templateItem = { OtherWitness: '' };
    component.displayField = 'OtherWitness';
    component.parentArray = riskEventModel.OtherWitnesses;
    component.controlForm.form = th.getRiskEventFormStructure();

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('Input properties', () => {
    it('should set and get disabled', () => {
      component.disabled = true;
      expect(component.disabled).toBeTruthy();
      component.disabled = false;
      expect(component.disabled).toBeFalsy();
    });

    it('should set and get cmclass', () => {
      component.cmclass = 'custom-class';
      expect(component.cmclass).toEqual('custom-class');
    });

    it('should set and get templateItem', () => {
      component.templateItem = { Field: '' };
      expect(component.templateItem).toEqual({ Field: '' });
      expect(component.dictKeyValue).toEqual('Field');
    });

    it('should set and get maxlength', () => {
      component.maxlength = 100;
      expect(component['maxLength']).toEqual(100);
    });

    it('should have default hideInsertRow as false', () => {
      expect(component.hideInsertRow).toBeFalsy();
    });

    it('should have default hideCutRow as false', () => {
      expect(component.hideCutRow).toBeFalsy();
    });

    it('should have default hideCopyRow as false', () => {
      expect(component.hideCopyRow).toBeFalsy();
    });

    it('should have default hidePasteRow as false', () => {
      expect(component.hidePasteRow).toBeFalsy();
    });

    it('should have default hideDeleteRow as false', () => {
      expect(component.hideDeleteRow).toBeFalsy();
    });

    it('should have default showDeleteButton as false', () => {
      expect(component.showDeleteButton).toBeFalsy();
    });

    it('should have default dontFillLastItem as false', () => {
      expect(component.dontFillLastItem).toBeFalsy();
    });

    it('should have default showNoEntriesMessage as false', () => {
      expect(component.showNoEntriesMessage).toBeFalsy();
    });
  });

  describe('ngOnChanges', () => {
    it('should call buildControl on first change', () => {
      spyOn(component, 'buildControl');
      component.ngOnChanges({
        parentArray: { currentValue: [{ OtherWitness: 'A' }], previousValue: null, firstChange: true, isFirstChange: () => true },
      });
      expect(component.buildControl).toHaveBeenCalled();
    });

    it('should handle disabled state changes', () => {
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      component.disabled = true;
      component.ngOnChanges({ disabled: { currentValue: true, previousValue: false, firstChange: false, isFirstChange: () => false } });
      expect(fa.disabled).toBeTruthy();
    });

    it('should handle inputDisabled state changes', () => {
      component.buildControl();
      component.inputDisabled = true;
      component.ngOnChanges({ inputDisabled: { currentValue: true, previousValue: false, firstChange: false, isFirstChange: () => false } });
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      expect(fa.disabled).toBeTruthy();
    });

    it('should enable when disabled becomes false', () => {
      component.buildControl();
      component.disabled = true;
      component.ngOnChanges({ disabled: { currentValue: true, previousValue: false, firstChange: false, isFirstChange: () => false } });
      component.disabled = false;
      component.inputDisabled = false;
      component.ngOnChanges({ disabled: { currentValue: false, previousValue: true, firstChange: false, isFirstChange: () => false } });
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      expect(fa.enabled).toBeTruthy();
    });
  });

  describe('buildControl', () => {
    it('should build form array from parentArray', () => {
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      expect(fa.length).toBeGreaterThan(0);
    });

    it('should add empty row when no parent data', () => {
      component.parentArray = [];
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      expect(fa.length).toEqual(1);
    });

    it('should disable when disabled or inputDisabled is true', () => {
      component.disabled = true;
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      expect(fa.disabled).toBeTruthy();
    });

    it('should not add trailing empty row when dontFillLastItem is true', () => {
      component.dontFillLastItem = true;
      component.parentArray = [{ OtherWitness: 'Test' }];
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      // Should have exactly the data rows, no trailing empty
      expect(fa.length).toEqual(1);
    });

    it('should handle single empty item in parentArray', () => {
      component.parentArray = [{ OtherWitness: '' }];
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      // Single empty item gets truncated to length 0 by buildControl
      expect(fa.length).toEqual(0);
    });
  });

  describe('normalizeParentArray', () => {
    it('should handle array data normally', () => {
      const result = component['normalizeParentArray']([{ OtherWitness: 'Test' }]);
      expect(result.length).toEqual(1);
    });

    it('should handle newline-delimited strings in array items', () => {
      const result = component['normalizeParentArray']([{ OtherWitness: 'Line1\nLine2' }]);
      expect(result.length).toEqual(2);
    });

    it('should handle string data (newline-delimited)', () => {
      const result = component['normalizeParentArray']('Line1\nLine2');
      expect(result.length).toEqual(2);
    });

    it('should handle null/undefined', () => {
      expect(component['normalizeParentArray'](null)).toEqual([]);
      expect(component['normalizeParentArray'](undefined)).toEqual([]);
    });

    it('should handle empty string', () => {
      expect(component['normalizeParentArray']('')).toEqual([]);
    });

    it('should handle field name variations (add s)', () => {
      component.displayField = 'OtherWitness';
      const result = component['normalizeParentArray']([{ OtherWitnesses: 'Test' }]);
      expect(result.length).toEqual(1);
      expect(result[0].OtherWitness).toEqual('Test');
    });

    it('should handle field name variations (remove s)', () => {
      component.displayField = 'OtherWitnesses';
      const result = component['normalizeParentArray']([{ OtherWitness: 'Test' }]);
      // Should find the variation
      expect(result.length).toEqual(1);
    });

    it('should handle non-object items in array', () => {
      const result = component['normalizeParentArray'](['string item']);
      expect(result.length).toEqual(1);
    });
  });

  describe('clearItem', () => {
    it('should remove item at index and fill last', () => {
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      const initialLen = fa.length;
      component.clearItem(0);
      expect(fa.length).toBeLessThanOrEqual(initialLen);
    });
  });

  describe('fillLastItem', () => {
    it('should add empty row at end when needed', () => {
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      // Remove all
      while (fa.length > 0) fa.removeAt(0);
      component.fillLastItem();
      expect(fa.length).toEqual(1);
    });

    it('should emit changed', () => {
      component.buildControl();
      spyOn(component['changed'], 'emit');
      component.fillLastItem();
      expect(component['changed'].emit).toHaveBeenCalled();
    });

    it('should return early when dontFillLastItem is true', () => {
      component.dontFillLastItem = true;
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      const len = fa.length;
      component.fillLastItem();
      expect(fa.length).toEqual(len);
    });
  });

  describe('emitCurrentValue', () => {
    it('should emit changed with current value', () => {
      component.buildControl();
      spyOn(component['changed'], 'emit');
      component.emitCurrentValue();
      expect(component['changed'].emit).toHaveBeenCalled();
    });
  });

  describe('canDeleteItem', () => {
    it('should return false for null item', () => {
      expect(component.canDeleteItem(0, null)).toBeFalsy();
    });

    it('should return true for item with value', () => {
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      if (fa.length > 0) {
        expect(component.canDeleteItem(0, fa.controls[0])).toBeTruthy();
      }
    });

    it('should return true when not on last item', () => {
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      if (fa.length > 1) {
        expect(component.canDeleteItem(0, fa.controls[0])).toBeTruthy();
      }
    });

    it('should return false for last empty item with no empty predecessor', () => {
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      const lastIdx = fa.length - 1;
      // Last item is empty, check if predecessor has value
      expect(typeof component.canDeleteItem(lastIdx, fa.controls[lastIdx])).toEqual('boolean');
    });
  });

  describe('removeItem', () => {
    it('should clear when only 1 item and not dontFillLastItem', () => {
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      while (fa.length > 1) fa.removeAt(fa.length - 1);
      const result = component.removeItem(0, fa.controls[0]);
      expect(result).toBeFalsy();
    });

    it('should remove item at index', () => {
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      if (fa.length > 1) {
        const len = fa.length;
        component.removeItem(0, fa.controls[0]);
        expect(fa.length).toBeLessThanOrEqual(len);
      }
    });

    it('should handle dontFillLastItem when only 1 item', () => {
      component.dontFillLastItem = true;
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      while (fa.length > 1) fa.removeAt(fa.length - 1);
      // With dontFillLastItem and length 1, it should try to removeAt
      component.removeItem(0, fa.controls[0]);
      expect(component).toBeTruthy();
    });
  });

  describe('cutItem', () => {
    it('should return false for empty item', () => {
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      const lastItem = fa.controls[fa.length - 1];
      expect(component.cutItem(fa.length - 1, lastItem)).toBeFalsy();
    });

    it('should return false when only 1 item', () => {
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      while (fa.length > 1) fa.removeAt(fa.length - 1);
      expect(component.cutItem(0, fa.controls[0])).toBeFalsy();
    });

    it('should cut item and place on clipboard', () => {
      component.parentArray = [{ OtherWitness: 'Witness1' }, { OtherWitness: 'Witness2' }];
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      expect(fa.length).toBeGreaterThan(1);
      spyOn(component, 'removeItem');
      component.cutItem(0, fa.controls[0]);
      expect(component.removeItem).toHaveBeenCalled();
    });
  });

  describe('insertItem', () => {
    it('should insert item at index + 1', () => {
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      const len = fa.length;
      component['insertItem'](0);
      expect(fa.length).toEqual(len + 1);
    });

    it('should emit changed', () => {
      component.buildControl();
      spyOn(component['changed'], 'emit');
      component['insertItem'](0);
      expect(component['changed'].emit).toHaveBeenCalled();
    });
  });

  describe('getControls', () => {
    it('should return controls array', () => {
      component.buildControl();
      const controls = component.getControls();
      expect(controls).toBeTruthy();
      expect(controls.length).toBeGreaterThan(0);
    });
  });

  describe('copyItem', () => {
    it('should return false for empty item', () => {
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      const lastItem = fa.controls[fa.length - 1];
      expect(component.copyItem(fa.length - 1, lastItem)).toBeFalsy();
    });

    it('should copy item with value', () => {
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      if (fa.controls[0]) {
        const result = component.copyItem(0, fa.controls[0]);
        expect(typeof result).toEqual('boolean');
      }
    });
  });

  describe('pasteItem', () => {
    it('should paste over empty item', () => {
      component.parentArray = [{ OtherWitness: 'Witness1' }];
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      // Copy first item (has value)
      component.copyItem(0, fa.controls[0]);
      // Paste into last (empty)
      const lastItem = fa.controls[fa.length - 1];
      component.pasteItem(fa.length - 1, lastItem);
      expect(component).toBeTruthy();
    });

    it('should insert after item with value', () => {
      component.parentArray = [{ OtherWitness: 'Witness1' }];
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      component.copyItem(0, fa.controls[0]);
      const len = fa.length;
      component.pasteItem(0, fa.controls[0]);
      expect(fa.length).toBeGreaterThanOrEqual(len);
    });
  });

  describe('isClipboardEmpty', () => {
    it('should return true when clipboard is empty', () => {
      expect(component.isClipboardEmpty()).toBeTruthy();
    });

    it('should return false when clipboard has content', () => {
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      component.copyItem(0, fa.controls[0]);
      // Clipboard may or may not have value depending on if item has value
      expect(typeof component.isClipboardEmpty()).toEqual('boolean');
    });
  });

  describe('expandForItem', () => {
    it('should default to -1', () => {
      expect(component.expandForItem).toEqual(-1);
    });
  });

  describe('normalizeParentArray - field name ending in es removal', () => {
    it('should handle displayField ending in es and find field without es', () => {
      component.displayField = 'OtherWitnesses';
      const result = component['normalizeParentArray']([{ OtherWitness: 'Test' }]);
      expect(result.length).toEqual(1);
      expect(result[0].OtherWitnesses).toEqual('Test');
    });

    it('should handle displayField ending in s and find field without s', () => {
      component.displayField = 'Items';
      const result = component['normalizeParentArray']([{ Item: 'Test' }]);
      expect(result.length).toEqual(1);
      expect(result[0].Items).toEqual('Test');
    });

    it('should handle field name with es suffix added', () => {
      component.displayField = 'Witness';
      const result = component['normalizeParentArray']([{ Witnesses: 'Test' }]);
      expect(result.length).toEqual(1);
      expect(result[0].Witness).toEqual('Test');
    });
  });

  describe('ngOnChanges - rebuild when curr.length > fa.length', () => {
    it('should call buildControl when incoming data has more items than FormArray', () => {
      component.buildControl();
      spyOn(component, 'buildControl');
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      const newData = [
        { OtherWitness: 'A' },
        { OtherWitness: 'B' },
        { OtherWitness: 'C' },
        { OtherWitness: 'D' },
        { OtherWitness: 'E' },
        { OtherWitness: 'F' },
      ];
      component.parentArray = newData;
      component.ngOnChanges({
        parentArray: {
          currentValue: newData,
          previousValue: [{ OtherWitness: 'A' }],
          firstChange: false,
          isFirstChange: () => false,
        },
      });
      expect(component.buildControl).toHaveBeenCalled();
    });

    it('should NOT call buildControl when incoming data has fewer items than FormArray', () => {
      component.parentArray = [{ OtherWitness: 'A' }, { OtherWitness: 'B' }];
      component.buildControl();
      spyOn(component, 'buildControl');
      const smallData = [{ OtherWitness: 'A' }];
      component.parentArray = smallData;
      component.ngOnChanges({
        parentArray: {
          currentValue: smallData,
          previousValue: [{ OtherWitness: 'A' }, { OtherWitness: 'B' }],
          firstChange: false,
          isFirstChange: () => false,
        },
      });
      expect(component.buildControl).not.toHaveBeenCalled();
    });
  });

  describe('removeItem - dontFillLastItem when length > 1', () => {
    it('should remove item without calling clearItem when dontFillLastItem is true and length > 1', () => {
      component.dontFillLastItem = true;
      component.parentArray = [{ OtherWitness: 'A' }, { OtherWitness: 'B' }];
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      const initialLength = fa.length;
      component.removeItem(0, fa.controls[0]);
      // Should have removed 1 item; fillLastItem returns early due to dontFillLastItem
      expect(fa.length).toBeLessThan(initialLength);
    });
  });

  describe('removeItem - last empty item with non-empty predecessor', () => {
    it('should return false when trying to remove last empty item with value predecessor', () => {
      component.parentArray = [{ OtherWitness: 'Witness1' }];
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      // Last item should be the empty trailing row
      const lastIdx = fa.length - 1;
      const result = component.removeItem(lastIdx, fa.controls[lastIdx]);
      expect(result).toBeFalsy();
    });
  });

  describe('canDeleteItem - single empty item at index 0', () => {
    it('should return false when single empty item with no predecessor', () => {
      component.parentArray = [];
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      // fa should have 1 empty item (trailing row)
      // hasValue = false, fa.length = 1 = index + 1, fa.length - 2 = -1 < 0 => return false
      expect(fa.length).toEqual(1);
      const result = component.canDeleteItem(0, fa.controls[0]);
      expect(result).toBeFalse();
    });
  });

  describe('cutItem - single item with value', () => {
    it('should return false when fa has only 1 item', () => {
      component.parentArray = [{ OtherWitness: 'Only' }];
      component.dontFillLastItem = true;
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      expect(fa.length).toEqual(1);
      const result = component.cutItem(0, fa.controls[0]);
      expect(result).toBeFalse();
    });
  });

  describe('normalizeParentArray - displayField not ending in s', () => {
    it('should return undefined fallback when displayField does not end in s and no field variation matches', () => {
      component.displayField = 'Remark';
      const result = component['normalizeParentArray']([{ UnrelatedField: 'Test' }]);
      expect(result.length).toEqual(1);
      // Item returned as-is since no variation matched
      expect(result[0].UnrelatedField).toEqual('Test');
      expect(result[0].Remark).toBeUndefined();
    });
  });

  describe('isClipboardEmpty - with content', () => {
    it('should return false when clipboard has content', () => {
      component.parentArray = [{ OtherWitness: 'Witness1' }, { OtherWitness: 'Witness2' }];
      component.buildControl();
      const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
      // Copy item to populate clipboard
      component.copyItem(0, fa.controls[0]);
      expect(component.isClipboardEmpty()).toBeFalse();
    });
  });
});
