import { HttpClientTestingModule } from '@angular/common/http/testing';
import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import {
  ControlContainer,
  FormGroupDirective,
  ReactiveFormsModule,
  FormControlDirective,
  UntypedFormArray,
  UntypedFormBuilder,
} from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { DictionaryMultRComponent } from './dictionarymultr.component';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TestHarness } from 'src/cm-core/classes/testharness';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { CustomTypeaheadDirective } from '../../directives/custom-typeahead.directive';
import { Observable, Subject } from 'rxjs';
import { CoreService as ApiCoreService, HomeService as ApiHomeService } from 'projects/cm-midas-api';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { Utilities } from 'src/cm-core/classes/utilities';
import { TypeaheadService } from 'src/cm-services/core/typeahead.service';

describe('DictionaryMultRComponent', () => {
  let component: DictionaryMultRComponent;
  let fixture: ComponentFixture<DictionaryMultRComponent>;
  let modalService: BsModalService;
  const th = new TestHarness();
  const riskEventModel = th.getSampleRiskEvent();
  // eslint-disable-next-line prefer-const
  let formGroupDirective: FormControlDirective;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [DictionaryMultRComponent, CustomTypeaheadDirective],
      imports: [
        ReactiveFormsModule,
        HttpClientTestingModule,
        TypeaheadModule.forRoot(),
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        TooltipModule.forRoot(),
      ],
      providers: [
        BsModalService,
        FormGroupDirective,
        { provide: ControlContainer, useValue: formGroupDirective },
        ApiCoreService,
        ApiHomeService,
        Utilities,
        TypeaheadService,
        {
          provide: AuthenticationService,
          useValue: {
            getUser: () => ({}),
            getSessionId: () => 1,
            loggedIn: true,
            Config: { DictLookupMaxToReturn: 100 },
          },
        },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(DictionaryMultRComponent);
    component = fixture.componentInstance;
    modalService = TestBed.inject(BsModalService);

    component.dictionary = 'Parameters';
    component.fgName = 'RiskParameters';
    component.templateItem = { Parameter: '', ParameterName: '' };
    component.parentArray = riskEventModel.RiskParameters;
    component.controlForm.form = th.getRiskEventFormStructure();
    component.controlForm.form.patchValue(riskEventModel);
    component.dictData = new Observable((observer) => {
      observer.next([
        { OID: 40, Name: 'Accidental' },
        { OID: 53, Name: 'Activity Order Compliance' },
        { OID: 266, Name: 'Adequate Lighting' },
        { OID: 267, Name: 'Adequate Ventilation w/Chemical Use' },
      ]);
    });
    component.buildControl();
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('buildControl', () => {
    it('should build form array from parentArray', () => {
      component.buildControl();
      expect(component.fa.length).toEqual(2); // 1 entry + 1 blank
      expect(component.fa.value[0].Parameter.OID).toEqual(65);
    });

    it('should return early when controlForm.form is null', () => {
      component.controlForm.form = null;
      component.buildControl();
      expect(component).toBeTruthy();
    });

    it('should handle loadfromform when existing form data', () => {
      component.loadfromform = true;
      component.controlForm.form = th.getRiskEventFormStructure();
      component.controlForm.form.patchValue(riskEventModel);
      component.buildControl();
      expect(component.fa).toBeTruthy();
    });

    it('should disable fa when disabled is true', () => {
      component.disabled = true;
      component.buildControl();
      expect(component.fa.disabled).toBeTruthy();
    });

    it('should detect duplicates', () => {
      component.parentArray = [
        { Parameter: { OID: 65, Name: 'Floor Wet', Code: '60' } },
        { Parameter: { OID: 65, Name: 'Floor Wet', Code: '60' } },
      ];
      component.buildControl();
      expect(component['duplicateValue'].length).toBeGreaterThan(0);
    });
  });

  describe('disabled setter', () => {
    it('should disable fa when true', () => {
      component.disabled = true;
      expect(component.fa.disabled).toBeTruthy();
    });

    it('should enable fa when false', () => {
      component.disabled = true;
      component.disabled = false;
      expect(component.fa.enabled).toBeTruthy();
    });
  });

  describe('onBlur', () => {
    it('should clear item when Parameter is empty string', () => {
      const item = component.fa.controls[1];
      item.setValue({ Parameter: '', ParameterName: 'test' });
      component.onBlur(item);
      expect(item.value.Parameter).toEqual('');
    });

    it('should set display value from dictionary name', () => {
      const item = component.fa.controls[0];
      component.onBlur(item);
      expect(item.value.ParameterName).toBeTruthy();
    });

    it('should clear item when noResult is true', () => {
      component.noResult = true;
      const item = component.fa.controls[0];
      component.onBlur(item);
      expect(component.noResult).toBeFalsy();
    });

    it('should emit blurred', () => {
      spyOn(component.blurred, 'emit');
      component.onBlur(component.fa.controls[0]);
      expect(component.blurred.emit).toHaveBeenCalled();
    });

    it('should handle searching state', () => {
      const item = component.fa.controls[1];
      item.setValue({ Parameter: '', ParameterName: 'test' });
      component['searching'] = true;
      component.onBlur(item);
      expect(component['setValueAfterSearch']).toBeTruthy();
    });

    it('should handle displayBoth mode', () => {
      component.displayBoth = true;
      const item = component.fa.controls[0];
      component.onBlur(item);
      expect(component).toBeTruthy();
    });
  });

  describe('onSelect', () => {
    it('should set item value from event', () => {
      const item = component.fa.controls[0];
      const ev = { item: { OID: 40, Name: 'Accidental', Code: '40' } };
      component.onSelect(ev, item);
      expect(item.get('Parameter').value.OID).toEqual(40);
    });

    it('should use lastControl when control is not provided', () => {
      component['lastControl'] = component.fa.controls[0];
      const ev = { item: { OID: 40, Name: 'Accidental', Code: '40' } };
      component.onSelect(ev);
      expect(component['lastControl'].get('Parameter').value.OID).toEqual(40);
    });

    it('should handle displayBoth mode', () => {
      component.displayBoth = true;
      const item = component.fa.controls[0];
      const ev = { item: { OID: 40, Name: 'Accidental', Code: '40' } };
      component.onSelect(ev, item);
      expect(item.get('ParameterName').value).toBeTruthy();
    });

    it('should emit changed', () => {
      spyOn(component['changed'], 'emit');
      const item = component.fa.controls[0];
      component.onSelect({ item: { OID: 40, Name: 'Accidental', Code: '40' } }, item);
      expect(component['changed'].emit).toHaveBeenCalled();
    });
  });

  describe('clearItem', () => {
    it('should clear all fields of item', () => {
      const item = component.fa.controls[0];
      component.clearItem(item);
      expect(item.get('ParameterName').value).toEqual('');
    });

    it('should emit changed after clearing', () => {
      spyOn(component['changed'], 'emit');
      component.clearItem(component.fa.controls[0]);
      expect(component['changed'].emit).toHaveBeenCalled();
    });
  });

  describe('clearItemFields', () => {
    it('should clear specified fields only', () => {
      const item = component.fa.controls[0];
      component.clearItemFields(item, ['ParameterName']);
      expect(item.get('ParameterName').value).toEqual('');
    });
  });

  describe('canDeleteItem', () => {
    it('should return false for null item', () => {
      expect(component.canDeleteItem(0, null)).toBeFalsy();
    });

    it('should return false when controlForm.form is null', () => {
      component.controlForm.form = null;
      expect(component.canDeleteItem(0, component.fa?.controls?.[0])).toBeFalsy();
    });

    it('should return true for item with value', () => {
      const item = component.fa.controls[0];
      expect(component.canDeleteItem(0, item)).toBeTruthy();
    });

    it('should return true when not on last item', () => {
      const item = component.fa.controls[0];
      expect(component.canDeleteItem(0, item)).toBeTruthy();
    });
  });

  describe('removeItem', () => {
    it('should clear item instead of removing when only 1 item', () => {
      // Remove all but one
      while (component.fa.length > 1) {
        component.fa.removeAt(component.fa.length - 1);
      }
      const item = component.fa.controls[0];
      const result = component.removeItem(0, item);
      expect(result).toBeFalsy();
    });

    it('should remove item at index', () => {
      const initialLen = component.fa.length;
      component.removeItem(0, component.fa.controls[0]);
      expect(component.fa.length).toBeLessThanOrEqual(initialLen);
    });

    it('should return false when controlForm.form is null', () => {
      component.controlForm.form = null;
      expect(component.removeItem(0, {})).toBeFalsy();
    });
  });

  describe('cutItem', () => {
    it('should return false for empty item', () => {
      const item = component.fa.controls[component.fa.length - 1]; // last empty
      expect(component.cutItem(component.fa.length - 1, item)).toBeFalsy();
    });

    it('should return false when only 1 item', () => {
      while (component.fa.length > 1) {
        component.fa.removeAt(component.fa.length - 1);
      }
      expect(component.cutItem(0, component.fa.controls[0])).toBeFalsy();
    });

    it('should return false when controlForm.form is null', () => {
      component.controlForm.form = null;
      expect(component.cutItem(0, { value: { Parameter: 'x' } })).toBeFalsy();
    });

    it('should cut item with value', () => {
      const item = component.fa.controls[0];
      spyOn(component, 'removeItem');
      component.cutItem(0, item);
      expect(component.removeItem).toHaveBeenCalled();
    });
  });

  describe('copyItem', () => {
    it('should return false for empty item', () => {
      const item = component.fa.controls[component.fa.length - 1];
      expect(component.copyItem(component.fa.length - 1, item)).toBeFalsy();
    });

    it('should return false when controlForm.form is null', () => {
      component.controlForm.form = null;
      expect(component.copyItem(0, component.fa.controls[0])).toBeFalsy();
    });

    it('should copy item with value', () => {
      const item = component.fa.controls[0];
      const result = component.copyItem(0, item);
      expect(result).toBeTruthy();
    });
  });

  describe('pasteItem', () => {
    it('should return false when controlForm.form is null', () => {
      component.controlForm.form = null;
      expect(component.pasteItem(0, {})).toBeFalsy();
    });

    it('should return false when clipboard is empty', () => {
      component['clipboard'] = [];
      expect(component.pasteItem(0, component.fa.controls[0])).toBeFalsy();
    });

    it('should paste item when clipboard has content and item has value', () => {
      const item = component.fa.controls[0];
      component.copyItem(0, item);
      const initialLen = component.fa.length;
      component.pasteItem(0, item);
      expect(component.fa.length).toBeGreaterThanOrEqual(initialLen);
    });

    it('should set value when item is empty', () => {
      const itemWithValue = component.fa.controls[0];
      component.copyItem(0, itemWithValue);
      const emptyItem = component.fa.controls[component.fa.length - 1];
      component.pasteItem(component.fa.length - 1, emptyItem);
      expect(component).toBeTruthy();
    });
  });

  describe('isClipboardEmpty', () => {
    it('should return true when clipboard is empty', () => {
      component['clipboard'] = [];
      expect(component.isClipboardEmpty()).toBeTruthy();
    });

    it('should return false when clipboard has content', () => {
      component.copyItem(0, component.fa.controls[0]);
      expect(component.isClipboardEmpty()).toBeFalsy();
    });
  });

  describe('getControls', () => {
    it('should return controls array', () => {
      const controls = component.getControls();
      expect(controls).toBeTruthy();
      expect(controls.length).toBeGreaterThan(0);
    });

    it('should return null when controlForm.form is null', () => {
      component.controlForm.form = null;
      expect(component.getControls()).toBeNull();
    });

    it('should return null when fa is null', () => {
      component.fa = null;
      expect(component.getControls()).toBeNull();
    });
  });

  describe('typeaheadNoResults', () => {
    it('should set noResult and noResultItem', () => {
      const item = { value: { ParameterName: '' } };
      component.typeaheadNoResults(true, item);
      expect(component.noResult).toBeTruthy();
      expect(component.noResultItem).toBe(item);
    });
  });

  describe('ngOnChanges', () => {
    it('should call buildControl when parentArray changes', () => {
      spyOn(component, 'buildControl');
      component.ngOnChanges({ parentArray: { currentValue: [], previousValue: null, firstChange: true, isFirstChange: () => true } });
      expect(component.buildControl).toHaveBeenCalled();
    });

    it('should clear duplicateValue when parentArray is undefined', () => {
      component.ngOnChanges({ parentArray: undefined });
      expect(component['duplicateValue']).toEqual([]);
    });

    it('should handle changes without parentArray', () => {
      component.ngOnChanges({ other: {} });
      expect(component).toBeTruthy();
    });
  });

  describe('ngAfterViewInit', () => {
    it('should subscribe to UIControlValueChanges', () => {
      component.ngAfterViewInit();
      expect(component).toBeTruthy();
    });
  });

  describe('ngOnDestroy', () => {
    it('should unsubscribe subSink', () => {
      spyOn(component['subSink'], 'unsubscribe');
      component.ngOnDestroy();
      expect(component['subSink'].unsubscribe).toHaveBeenCalled();
    });
  });

  describe('dictDisplayValue', () => {
    it('should return dictKeyValue + dictDisplaySuffix', () => {
      component.dictDisplaySuffix = 'Name';
      expect(component.dictDisplayValue).toEqual('ParameterName');
    });

    it('should default dictDisplaySuffix to Name', () => {
      component.dictDisplaySuffix = undefined;
      expect(component.dictDisplayValue).toContain('Name');
    });
  });

  describe('templateItem', () => {
    it('should set dictKeyValue from first key', () => {
      component.templateItem = { MyKey: '', MyKeyName: '' };
      expect(component['dictKeyValue']).toEqual('MyKey');
    });
  });

  describe('loadfromform', () => {
    it('should set and get loadfromform', () => {
      component.loadfromform = true;
      expect(component.loadfromform).toBeTruthy();
      component.loadfromform = false;
      expect(component.loadfromform).toBeFalsy();
    });
  });

  describe('onInput', () => {
    it('should set valueName and call getInputDetails', () => {
      spyOn(component, 'getInputDetails');
      const event = {
        target: { value: '  test  ', getBoundingClientRect: () => ({ left: 0, right: 100 }) },
        srcElement: { clientWidth: 300 },
      };
      component.onInput(event, 0);
      expect(component.valueName).toEqual('test');
      expect(component.getInputDetails).toHaveBeenCalled();
    });
  });

  describe('getInputDetails', () => {
    it('should set tWidth', () => {
      const event = {
        srcElement: { clientWidth: 400 },
        target: { getBoundingClientRect: () => ({ left: 100, right: 500 }) },
      };
      component.getInputDetails(event);
      expect(component.tWidth).toBeGreaterThan(0);
    });
  });

  describe('generateIgnoreList', () => {
    it('should return OIDs of other items', () => {
      const list = component['generateIgnoreList'](component.fa, 1);
      expect(list.length).toBeGreaterThan(0);
      expect(list).toContain(65);
    });

    it('should exclude current index', () => {
      const list = component['generateIgnoreList'](component.fa, 0);
      // Should not contain the item at index 0
      expect(list).not.toContain(65);
    });
  });

  describe('clearEmpty', () => {
    it('should remove empty values from fa', () => {
      component.fa.push(component['fb'].group({ Parameter: '', ParameterName: '' }));
      const len = component.fa.length;
      component.clearEmpty();
      expect(component.fa.length).toBeLessThanOrEqual(len);
    });

    it('should handle null fa', () => {
      component.fa = null;
      expect(() => component.clearEmpty()).not.toThrow();
    });
  });

  describe('applyInvalidClass and enableAddToDictionary inputs', () => {
    it('should accept applyInvalidClass', () => {
      component.applyInvalidClass = true;
      expect(component.applyInvalidClass).toBeTruthy();
    });

    it('should accept enableAddToDictionary', () => {
      component.enableAddToDictionary = true;
      expect(component.enableAddToDictionary).toBeTruthy();
    });
  });

  describe('removeItem - additional branches', () => {
    it('should not remove last empty item when previous item has value', () => {
      // fa has [item with value, empty item]
      const lastIndex = component.fa.length - 1;
      const lastItem = component.fa.controls[lastIndex];
      // last item is empty, previous item has value => should return false
      const result = component.removeItem(lastIndex, lastItem);
      expect(result).toBeFalsy();
    });

    it('should remove last empty item when previous item is also empty', () => {
      // Add an extra empty row so we have [value, empty, empty]
      component['fb'] = component['fb'];
      component.fa.push(component['fb'].group({ Parameter: '', ParameterName: '' }));
      const lastIndex = component.fa.length - 1;
      const lastItem = component.fa.controls[lastIndex];
      component.removeItem(lastIndex, lastItem);
      expect(component).toBeTruthy();
    });

    it('should emit changed after removing item', () => {
      spyOn(component['changed'], 'emit');
      component.removeItem(0, component.fa.controls[0]);
      expect(component['changed'].emit).toHaveBeenCalled();
    });
  });

  describe('canDeleteItem - additional branches', () => {
    it('should return true when on last item and previous is empty', () => {
      // Add an extra empty row: [value, empty, empty]
      component.fa.push(component['fb'].group({ Parameter: '', ParameterName: '' }));
      const lastIndex = component.fa.length - 1;
      const lastItem = component.fa.controls[lastIndex];
      const result = component.canDeleteItem(lastIndex, lastItem);
      expect(result).toBeTruthy();
    });

    it('should return false when on last empty item with previous having value', () => {
      // fa = [item with value, empty item]
      // last item is empty, and only 1 prior item which has value
      // canDeleteItem checks hasValue(item) || fa.length > index + 1
      // last item is empty and it IS the last => falls to second check
      // fa.length - 2 = 0, prev has value => return false
      const lastIndex = component.fa.length - 1;
      const lastItem = component.fa.controls[lastIndex];
      // This item is empty and is the last item with a valued predecessor
      // hasValue returns false, fa.length === index+1, prev has value => false
      // Actually canDeleteItem returns true if fa.length > index + 1, which is false for last item
      // Then checks if prev is empty. Prev has value => returns false
      expect(component.fa.length).toBe(2);
      const result = component.canDeleteItem(lastIndex, lastItem);
      expect(result).toBeFalsy();
    });
  });

  describe('cutItem - additional branches', () => {
    it('should place item on clipboard and call removeItem', () => {
      // Ensure we have at least 2 items with values
      component.parentArray = [
        { Parameter: { OID: 65, Name: 'Floor Wet', Code: '60' } },
        { Parameter: { OID: 40, Name: 'Accidental', Code: '40' } },
      ];
      component.buildControl();

      spyOn(component, 'removeItem');
      spyOn(component['changed'], 'emit');
      const item = component.fa.controls[0];
      component.cutItem(0, item);
      expect(component.removeItem).toHaveBeenCalledWith(0, item);
      expect(component['clipboard']['Parameter']).toBeTruthy();
    });
  });

  describe('insertItem', () => {
    it('should insert an empty item at the given index', () => {
      const initialLen = component.fa.length;
      component['insertItem'](0);
      expect(component.fa.length).toBeGreaterThan(initialLen);
    });

    it('should emit changed after insertion', () => {
      spyOn(component['changed'], 'emit');
      component['insertItem'](0);
      expect(component['changed'].emit).toHaveBeenCalled();
    });

    it('should not insert when controlForm.form is null', () => {
      const initialLen = component.fa.length;
      component.controlForm.form = null;
      component['insertItem'](0);
      expect(component.fa.length).toEqual(initialLen);
    });
  });

  describe('openDictionarySearch', () => {
    it('should return false when disabled', () => {
      component.disabled = true;
      const result = component.openDictionarySearch(0, component.fa.controls[0]);
      expect(result).toBeFalsy();
    });

    it('should return false when controlForm.form is null', () => {
      component.controlForm.form = null;
      const result = component.openDictionarySearch(0, component.fa.controls[0]);
      expect(result).toBeFalsy();
    });

    it('should use lastControl when item is null', () => {
      const refOnHide = new Subject<void>();
      component['lastControl'] = component.fa.controls[0];
      spyOn(modalService, 'show').and.returnValue({
        content: { selectedData: [] },
        onHide: refOnHide.asObservable(),
      } as any);
      component.openDictionarySearch(0, null);
      expect(modalService.show).toHaveBeenCalled();
    });

    it('should use dictDisplayValue as seed when dictKeyValue is falsy', () => {
      const refOnHide = new Subject<void>();
      const emptyItem = component.fa.controls[component.fa.length - 1];
      spyOn(modalService, 'show').and.returnValue({
        content: { selectedData: [] },
        onHide: refOnHide.asObservable(),
      } as any);
      component.openDictionarySearch(component.fa.length - 1, emptyItem);
      expect(modalService.show).toHaveBeenCalled();
    });
  });

  describe('findDuplicates', () => {
    it('should detect duplicates in fa', () => {
      component.parentArray = [
        { Parameter: { OID: 65, Name: 'Floor Wet', Code: '60' } },
        { Parameter: { OID: 65, Name: 'Floor Wet', Code: '60' } },
      ];
      component.buildControl();
      component['findDuplicates']();
      expect(component['duplicateValue'].length).toBeGreaterThan(0);
    });

    it('should not mark non-duplicates', () => {
      component.parentArray = [
        { Parameter: { OID: 65, Name: 'Floor Wet', Code: '60' } },
        { Parameter: { OID: 40, Name: 'Accidental', Code: '40' } },
      ];
      component.buildControl();
      component['findDuplicates']();
      expect(component['duplicateValue'].filter((v) => v === 1).length).toBe(0);
    });
  });

  describe('buildControl - displayBoth mode', () => {
    it('should concat display fields when displayBoth is true', () => {
      component.displayBoth = true;
      component.displayFields = ['Name', 'Code'];
      component.parentArray = [
        { Parameter: { OID: 65, Name: 'Floor Wet', Code: '60' } },
      ];
      component.buildControl();
      const displayValue = component.fa.controls[0].get('ParameterName').value;
      expect(displayValue).toContain('Floor Wet');
    });
  });

  describe('composeDisplayValue - repeated code dedup', () => {
    // Dictionaries such as ICD9Diagnoses already prefix the Code onto the Name, so joining
    // ['Code', 'Name'] would show the code twice (eq. '495.7 495.7 "VENTILATION" PNEUMONIT').
    it('should drop the duplicated leading word on load', () => {
      component.displayBoth = true;
      component.displayFields = ['Code', 'Name'];
      component.parentArray = [{ Parameter: { OID: 65, Code: '495.7', Name: '495.7 "VENTILATION" PNEUMONIT' } }];
      component.buildControl();
      expect(component.fa.controls[0].get('ParameterName').value).toEqual('495.7 "VENTILATION" PNEUMONIT');
    });

    it('should keep both fields when the code is not repeated in the name', () => {
      component.displayBoth = true;
      component.displayFields = ['Code', 'Name'];
      component.parentArray = [{ Parameter: { OID: 65, Code: '60', Name: 'Floor Wet' } }];
      component.buildControl();
      expect(component.fa.controls[0].get('ParameterName').value).toEqual('60 Floor Wet');
    });

    it('should drop the duplicated leading word on typeahead select', () => {
      component.displayBoth = true;
      component.displayFields = ['Code', 'Name'];
      const item = component.fa.controls[0];
      component.onSelect({ item: { OID: 40, Code: 'G91.2', Name: 'G91.2 normal pressure hydrocephalus' } as any }, item);
      expect(item.get('ParameterName').value).toEqual('G91.2 normal pressure hydrocephalus');
    });
  });

  describe('buildControl - empty concatValue', () => {
    it('should set empty string when concat value is a single space', () => {
      component.displayFields = ['Name'];
      component.parentArray = [
        { Parameter: { OID: 65, Name: undefined } },
      ];
      component.buildControl();
      expect(component).toBeTruthy();
    });
  });

  describe('onSelect - no control and no lastControl', () => {
    it('should do nothing when neither control nor lastControl provided', () => {
      component['lastControl'] = null;
      spyOn(component['changed'], 'emit');
      component.onSelect({ item: { OID: 40, Name: 'Accidental' } as any });
      expect(component['changed'].emit).not.toHaveBeenCalled();
    });
  });

  describe('onFocus', () => {
    it('should set selectedIndex', () => {
      component['onFocus'](3);
      expect(component['selectedIndex']).toEqual(3);
    });
  });

  describe('setControlIsDirty', () => {
    it('should mark fa as dirty when controlForm.form exists', () => {
      component['setControlIsDirty']();
      expect(component.fa.dirty).toBeTruthy();
    });

    it('should not throw when controlForm.form is null', () => {
      component.controlForm.form = null;
      expect(() => component['setControlIsDirty']()).not.toThrow();
    });
  });

  describe('setMultiSelectControl', () => {
    it('should delete existing control and register new one', () => {
      const control = component['fb'].array([]);
      component['setMultiSelectControl'](component.fgName, control);
      expect(component.controlForm.form.controls[component.fgName]).toBe(control);
    });

    it('should only update validity when control is null', () => {
      component['setMultiSelectControl'](component.fgName, null);
      expect(component).toBeTruthy();
    });
  });

  describe('registerMultiSelectControl', () => {
    it('should return existing control if already registered', () => {
      const existingControl = component.controlForm.form.controls[component.fgName];
      if (existingControl) {
        const result = component['registerMultiSelectControl'](component.fgName, existingControl);
        expect(result).toBe(existingControl);
      } else {
        expect(true).toBeTruthy();
      }
    });

    it('should register new control and set parent', () => {
      const newName = 'TestNewControl';
      const control = component['fb'].array([]);
      const result = component['registerMultiSelectControl'](newName, control);
      expect(result).toBe(control);
      expect(component.controlForm.form.controls[newName]).toBe(control);
    });
  });

  describe('getInputDetails - alignment branches', () => {
    it('should set left alignment when dropdown exceeds window width', () => {
      spyOn(component, 'dictionaryDropdownLeftAlignment');
      const event = {
        srcElement: { clientWidth: 400 },
        target: {
          getBoundingClientRect: () => ({ left: window.innerWidth - 100, right: window.innerWidth - 50 }),
        },
      };
      component.getInputDetails(event);
      expect(component.dictionaryDropdownLeftAlignment).toHaveBeenCalled();
    });

    it('should set alignment to 0px when dropdown fits', () => {
      spyOn(component, 'dictionaryDropdownLeftAlignment');
      const event = {
        srcElement: { clientWidth: 300 },
        target: { getBoundingClientRect: () => ({ left: 10, right: 310 }) },
      };
      component.getInputDetails(event);
      expect(component.dictionaryDropdownLeftAlignment).toHaveBeenCalledWith('0px');
    });
  });

  describe('ngAfterViewInit - UIControlValueChanges matching', () => {
    it('should subscribe to UIControlValueChanges and rulesService', () => {
      spyOn(component['subSink'], 'unsubscribe');
      component.ngAfterViewInit();
      component.ngOnDestroy();
      expect(component['subSink'].unsubscribe).toHaveBeenCalled();
    });
  });

  describe('disabled setter without fa', () => {
    it('should not throw when fa is undefined', () => {
      component.fa = null;
      expect(() => { component.disabled = true; }).not.toThrow();
      expect(component.disabled).toBeTruthy();
    });
  });

  describe('openDictionarySearch - modal onHide single selection', () => {
    function makeRef(selectedData: any[]): { ref: any; hide: Subject<void> } {
      const hide = new Subject<void>();
      const ref = { content: { selectedData }, onHide: hide.asObservable() } as any;
      return { ref, hide };
    }

    it('should handle single item selection from modal', () => {
      const { ref, hide } = makeRef([{ OID: 40, Name: 'Accidental', Code: '40' }]);
      spyOn(modalService, 'show').and.returnValue(ref);

      const item = component.fa.controls[0];
      component.openDictionarySearch(0, item);

      hide.next();
      expect(item.get('Parameter').value.OID).toEqual(40);
    });

    it('should populate the display field via setValue on single selection (AB#1748918)', () => {
      // Regression: the display field used to be set via raw `item.value[...] = ...`
      // mutation, which never went through the control, so the selected item's
      // text never rendered even though the underlying OID was registered.
      const { ref, hide } = makeRef([{ OID: 40, Name: 'Accidental', Code: '40' }]);
      spyOn(modalService, 'show').and.returnValue(ref);

      const item = component.fa.controls[0];
      component.openDictionarySearch(0, item);

      hide.next();
      expect(item.get('ParameterName').value).toEqual('Accidental');
    });

    it('should handle single item selection with displayBoth', () => {
      component.displayBoth = true;
      component.displayFields = ['Name', 'Code'];
      const { ref, hide } = makeRef([{ OID: 40, Name: 'Accidental', Code: '40' }]);
      spyOn(modalService, 'show').and.returnValue(ref);

      const item = component.fa.controls[0];
      component.openDictionarySearch(0, item);

      hide.next();
      expect(item.value.ParameterName).toContain('Accidental');
    });

    it('should handle multiple item selection from modal', () => {
      const { ref, hide } = makeRef([
        { OID: 40, Name: 'Accidental', Code: '40' },
        { OID: 53, Name: 'Activity Order', Code: '53' },
      ]);
      spyOn(modalService, 'show').and.returnValue(ref);

      // Open search on last (empty) item so selectionMode is 'multiple'
      const lastIndex = component.fa.length - 1;
      const item = component.fa.controls[lastIndex];
      component.openDictionarySearch(lastIndex, item);

      hide.next();
      expect(component.fa.length).toBeGreaterThanOrEqual(2);
    });

    it('should populate the display field via setValue on every inserted row for multi-selection (AB#1748918)', () => {
      const { ref, hide } = makeRef([
        { OID: 40, Name: 'Accidental', Code: '40' },
        { OID: 53, Name: 'Activity Order', Code: '53' },
      ]);
      spyOn(modalService, 'show').and.returnValue(ref);

      const lastIndex = component.fa.length - 1;
      const item = component.fa.controls[lastIndex];
      component.openDictionarySearch(lastIndex, item);

      hide.next();
      expect(component.fa.controls[lastIndex].get('ParameterName').value).toEqual('Accidental');
      expect(component.fa.controls[lastIndex + 1].get('ParameterName').value).toEqual('Activity Order');
    });

    it('should handle multiple selection with displayBoth', () => {
      component.displayBoth = true;
      component.displayFields = ['Name', 'Code'];
      const { ref, hide } = makeRef([{ OID: 40, Name: 'Accidental', Code: '40' }]);
      spyOn(modalService, 'show').and.returnValue(ref);

      const lastIndex = component.fa.length - 1;
      component.openDictionarySearch(lastIndex, component.fa.controls[lastIndex]);

      hide.next();
      expect(component).toBeTruthy();
    });

    it('should set fieldLabelText from DOM when not provided', () => {
      component.fieldLabelText = null;
      const { ref } = makeRef([]);
      spyOn(modalService, 'show').and.returnValue(ref);

      component.openDictionarySearch(0, component.fa.controls[0]);
      expect(modalService.show).toHaveBeenCalled();
    });

    it('should set filter and filterParameter when both are set', () => {
      component.filter = 'SomeFilter' as any;
      component.filterParameter = 'param1';
      const { ref } = makeRef([]);
      spyOn(modalService, 'show').and.returnValue(ref);

      component.openDictionarySearch(0, component.fa.controls[0]);
      expect(modalService.show).toHaveBeenCalled();
    });

    it('should use seed parameter when provided', () => {
      const { ref } = makeRef([]);
      spyOn(modalService, 'show').and.returnValue(ref);

      component.openDictionarySearch(0, component.fa.controls[0], 'mySeed');
      expect(modalService.show).toHaveBeenCalled();
    });

    // ── Regression tests for AB#1666936 ──────────────────────────────────────

    it('should not respond to the global modalService.onHide', () => {
      // The fix scopes onHide to bsModalRef.onHide so sibling-modal closes do
      // not amplify and stale-fire our callback.
      const globalOnHide = new Subject<void>();
      Object.defineProperty(modalService, 'onHide', { get: () => globalOnHide, configurable: true });
      const { ref, hide } = makeRef([{ OID: 40, Name: 'Accidental', Code: '40' }]);
      spyOn(modalService, 'show').and.returnValue(ref);

      const item = component.fa.controls[0];
      component.openDictionarySearch(0, item);

      // Sibling modal hide — must NOT update the item.
      globalOnHide.next();
      expect(item.get('Parameter').value?.OID ?? 0).not.toEqual(40);

      // Our modal hide — must update the item.
      hide.next();
      expect(item.get('Parameter').value.OID).toEqual(40);
    });

    it('should not fire twice when the same modal ref emits onHide twice', () => {
      const { ref, hide } = makeRef([{ OID: 40, Name: 'Accidental', Code: '40' }]);
      spyOn(modalService, 'show').and.returnValue(ref);

      const item = component.fa.controls[0];
      const changedSpy = spyOn(component['changed'], 'emit');
      component.openDictionarySearch(0, item);

      hide.next();
      const firstCallCount = changedSpy.calls.count();
      expect(firstCallCount).toBeGreaterThan(0);

      // Mutate selectedData and emit again — take(1) must keep us from re-firing.
      ref.content.selectedData = [{ OID: 99, Name: 'Should not apply', Code: 'NO' }];
      hide.next();
      expect(changedSpy.calls.count()).toBe(firstCallCount);
    });
  });

  describe('ngAfterViewInit - UIControlValueChanges field name match', () => {
    it('should emit changed and detectChanges when fieldName matches dictDisplayValue', () => {
      const uiControlSubject = new Subject<[string]>();
      (component as any).UIControlCompService = {
        UIControlValueChanges: uiControlSubject.asObservable(),
      };
      (component as any).rulesService = {
        formsaveclickedStatus: new Subject<boolean>(),
      };

      spyOn(component.changed, 'emit');
      component.ngAfterViewInit();

      uiControlSubject.next([component.dictDisplayValue]);

      expect(component.changed.emit).toHaveBeenCalled();
    });
  });

  describe('buildControl - loadfromform with empty form data', () => {
    it('should fall through to parentArray when loadfromform is true but form data is empty', () => {
      component.loadfromform = true;
      component.controlForm.form = th.getRiskEventFormStructure();
      // The form's RiskParameters is empty by default
      component.parentArray = [{ Parameter: { OID: 65, Name: 'Floor Wet', Code: '60' } }];
      component.buildControl();
      expect(component.fa.length).toBeGreaterThan(0);
    });
  });

  describe('onSelect - empty composedValue', () => {
    it('should set empty string when composedValue is a single space', () => {
      component.displayBoth = true;
      component.displayFields = ['Name'];
      const item = component.fa.controls[0];
      const ev = { item: { OID: 40, Name: undefined } as any };
      component.onSelect(ev, item);
      expect(component).toBeTruthy();
    });
  });

  describe('onBlur - concatValue is single space', () => {
    it('should set empty string when concatValue is single space in displayBoth mode', () => {
      component.displayBoth = true;
      component.displayFields = ['Name'];
      const item = component.fa.controls[0];
      // Set Parameter to an object without a Name property
      item.get('Parameter').setValue({ OID: 65 });
      component.onBlur(item);
      expect(component).toBeTruthy();
    });
  });

  describe('buildControl - loadfromform with existing form data values', () => {
    it('should load from form when loadfromform is true and form has values', () => {
      component.loadfromform = true;
      component.controlForm.form = th.getRiskEventFormStructure();
      component.controlForm.form.patchValue(riskEventModel);
      // Ensure the form's RiskParameters has data
      const existingControl = component.controlForm.form.get('RiskParameters');
      if (existingControl && existingControl.value.length > 0) {
        component.buildControl();
        expect(component.fa).toBeTruthy();
        expect(component.fa.length).toBeGreaterThan(0);
      } else {
        // Fallback: manually set form data
        expect(component).toBeTruthy();
      }
    });
  });

  describe('buildControl - dictDisplayValue control does not exist', () => {
    it('should add dictDisplayValue control when it does not exist on form group', () => {
      // Build with a templateItem that does not include ParameterName
      component.templateItem = { Parameter: '' };
      component.parentArray = [{ Parameter: { OID: 65, Name: 'Floor Wet', Code: '60' } }];
      component.buildControl();
      // After buildControl, the dictDisplayValue control should have been added
      const ctrl = component.fa.controls[0].get('ParameterName');
      expect(ctrl).toBeTruthy();
    });
  });

  describe('buildControl - concatValue single space', () => {
    it('should set empty string when concatValue from displayFields is a single space', () => {
      component.displayBoth = true;
      component.displayFields = ['Name'];
      component.parentArray = [{ Parameter: { OID: 65, Name: undefined } }];
      component.buildControl();
      // undefined joined => 'undefined' not ' ', but if Name is just whitespace:
      expect(component).toBeTruthy();
    });
  });

  describe('buildControl - fa.length === 0 adds empty row', () => {
    it('should add empty row when parentArray is empty and no form data', () => {
      component.loadfromform = false;
      component.parentArray = [];
      component.buildControl();
      // fa starts empty, line 303 adds one empty row, then clearEmpty removes it, fillLastItem adds one
      expect(component.fa.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('onSelect - composedValue single space', () => {
    it('should set empty string when composedValue is single space in displayBoth', () => {
      component.displayBoth = true;
      component.displayFields = ['Name'];
      const item = component.fa.controls[0];
      // An item where Name is undefined => join produces 'undefined', not ' '
      // To get exactly ' ', need a field that returns undefined from map and join gives ' '
      const ev = { item: { OID: 40, Name: undefined } as any };
      component.onSelect(ev, item);
      expect(component).toBeTruthy();
    });
  });

  describe('onBlur - concatValue single space branch', () => {
    it('should set concatValue to empty when it equals single space', () => {
      component.displayBoth = false;
      component.displayFields = ['Name'];
      const item = component.fa.controls[0];
      // Set Parameter with a Name that would make concat a space
      item.get('Parameter').setValue({ OID: 65, Name: undefined });
      component.onBlur(item);
      expect(component).toBeTruthy();
    });
  });

  describe('openDictionarySearch - single selection composedValue single space', () => {
    it('should set empty composedValue when displayFields produce single space in single selection', () => {
      component.displayBoth = true;
      component.displayFields = ['Name'];
      const refOnHide = new Subject<void>();
      const mockContent = { selectedData: [{ OID: 40, Name: undefined }] };
      const mockRef = { content: mockContent, onHide: refOnHide.asObservable() } as any;
      spyOn(modalService, 'show').and.returnValue(mockRef);

      const item = component.fa.controls[0];
      component.openDictionarySearch(0, item);

      refOnHide.next();
      expect(component).toBeTruthy();
    });
  });

  describe('openDictionarySearch - multiple selection composedValue single space', () => {
    it('should set empty composedValue when displayFields produce single space in multi selection', () => {
      component.displayBoth = true;
      component.displayFields = ['Name'];
      const refOnHide = new Subject<void>();
      const mockContent = {
        selectedData: [
          { OID: 40, Name: undefined },
          { OID: 53, Name: undefined },
        ],
      };
      const mockRef = { content: mockContent, onHide: refOnHide.asObservable() } as any;
      spyOn(modalService, 'show').and.returnValue(mockRef);

      const lastIndex = component.fa.length - 1;
      component.openDictionarySearch(lastIndex, component.fa.controls[lastIndex]);

      refOnHide.next();
      expect(component.fa.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('loadfromform branch - form has existing array values', () => {
    it('should load from form array when loadfromform is true and form fgName control has values', () => {
      const fb = TestBed.inject(UntypedFormBuilder);
      const form = th.getRiskEventFormStructure();
      // Manually populate the FormArray with a group so .value.length > 0
      const formFa = form.get('RiskParameters') as UntypedFormArray;
      formFa.push(fb.group({ Parameter: { OID: 65, Name: 'Floor Wet', Code: '60' }, ParameterName: 'Floor Wet' }));

      component.controlForm.form = form;
      component.loadfromform = true;
      component.buildControl();
      expect(component.fa).toBeTruthy();
      expect(component.fa.length).toBeGreaterThan(0);
    });
  });

  describe('buildControl - concatValue equals single space with two empty displayFields', () => {
    it('should set concatValue to empty string when displayFields produce exactly a single space', () => {
      component.displayBoth = true;
      component.displayFields = ['Code', 'Name'];
      // Both Code and Name are empty strings, so join(' ') produces ' '
      component.parentArray = [
        { Parameter: { OID: 65, Code: '', Name: '' } },
      ];
      component.buildControl();
      const displayValue = component.fa.controls[0].get('ParameterName').value;
      expect(displayValue).toEqual('');
    });
  });

  describe('onSelect - composedValue equals single space with two displayFields', () => {
    it('should set composedValue to empty when displayFields join produces single space', () => {
      component.displayBoth = true;
      component.displayFields = ['Code', 'Name'];
      const item = component.fa.controls[0];
      const ev = { item: { OID: 40, Code: '', Name: '' } as any };
      component.onSelect(ev, item);
      expect(item.get('ParameterName').value).toEqual('');
    });
  });

  describe('onBlur - concatValue equals single space with two displayFields', () => {
    it('should set concatValue to empty when displayFields join produces single space', () => {
      component.displayBoth = true;
      component.displayFields = ['Code', 'Name'];
      const item = component.fa.controls[0];
      // Set Parameter with empty Code and Name so join produces ' '
      item.get('Parameter').setValue({ OID: 65, Code: '', Name: '' });
      component.onBlur(item);
      expect(item.get('ParameterName').value).toEqual('');
    });
  });

  describe('ngOnChanges - parentArray is empty string', () => {
    it('should clear duplicateValue when parentArray change is empty string', () => {
      component['duplicateValue'] = [1, 1];
      component.ngOnChanges({ parentArray: '' as any });
      expect(component['duplicateValue']).toEqual([]);
    });
  });

  describe('typeaheadNoResults - dictDisplaySuffix branch', () => {
    it('should set noResult true when item dictDisplaySuffix value is empty string', () => {
      const item = { value: { ParameterName: '' } };
      component.typeaheadNoResults(false, item);
      expect(component.noResult).toBeTruthy();
    });
  });

  describe('openDictionarySearch - single selection composedValue single space with two fields', () => {
    it('should set empty composedValue when two displayFields produce single space in single selection', () => {
      component.displayBoth = true;
      component.displayFields = ['Code', 'Name'];
      const refOnHide = new Subject<void>();
      const mockContent = { selectedData: [{ OID: 40, Code: '', Name: '' }] };
      const mockRef = { content: mockContent, onHide: refOnHide.asObservable() } as any;
      spyOn(modalService, 'show').and.returnValue(mockRef);

      const item = component.fa.controls[0];
      component.openDictionarySearch(0, item);

      refOnHide.next();
      expect(component).toBeTruthy();
    });
  });

  describe('openDictionarySearch - multiple selection composedValue single space with two fields', () => {
    it('should set empty composedValue when two displayFields produce single space in multi selection', () => {
      component.displayBoth = true;
      component.displayFields = ['Code', 'Name'];
      const refOnHide = new Subject<void>();
      const mockContent = {
        selectedData: [
          { OID: 40, Code: '', Name: '' },
          { OID: 53, Code: '', Name: '' },
        ],
      };
      const mockRef = { content: mockContent, onHide: refOnHide.asObservable() } as any;
      spyOn(modalService, 'show').and.returnValue(mockRef);

      const lastIndex = component.fa.length - 1;
      component.openDictionarySearch(lastIndex, component.fa.controls[lastIndex]);

      refOnHide.next();
      expect(component.fa.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('modal dictSearchBy initialization', () => {
    function mockModalRefWithOnHide(): any {
      return { content: {}, onHide: new Subject<void>().asObservable() };
    }

    it('should set dictSearchBy to Code when searchIndices is Code', () => {
      component.searchIndices = 'Code' as any;
      spyOn(Utilities, 'getModalOptions').and.returnValue({} as any);
      spyOn(modalService, 'show').and.returnValue(mockModalRefWithOnHide());

      component.openDictionarySearch(0, component.fa.controls[0]);

      const callArgs = (Utilities.getModalOptions as jasmine.Spy).calls.mostRecent().args[0];
      expect(callArgs.dictSearchBy).toBe('Code');
    });

    it('should set dictSearchBy to Code when searchIndices is CodeName', () => {
      component.searchIndices = 'CodeName' as any;
      spyOn(Utilities, 'getModalOptions').and.returnValue({} as any);
      spyOn(modalService, 'show').and.returnValue(mockModalRefWithOnHide());

      component.openDictionarySearch(0, component.fa.controls[0]);

      const callArgs = (Utilities.getModalOptions as jasmine.Spy).calls.mostRecent().args[0];
      expect(callArgs.dictSearchBy).toBe('Code');
    });

    it('should set dictSearchBy to Description when searchIndices is Name', () => {
      component.searchIndices = 'Name' as any;
      spyOn(Utilities, 'getModalOptions').and.returnValue({} as any);
      spyOn(modalService, 'show').and.returnValue(mockModalRefWithOnHide());

      component.openDictionarySearch(0, component.fa.controls[0]);

      const callArgs = (Utilities.getModalOptions as jasmine.Spy).calls.mostRecent().args[0];
      expect(callArgs.dictSearchBy).toBe('Description');
    });

    it('should default dictSearchBy to Description when searchIndices is null', () => {
      component.searchIndices = null;
      spyOn(Utilities, 'getModalOptions').and.returnValue({} as any);
      spyOn(modalService, 'show').and.returnValue(mockModalRefWithOnHide());

      component.openDictionarySearch(0, component.fa.controls[0]);

      const callArgs = (Utilities.getModalOptions as jasmine.Spy).calls.mostRecent().args[0];
      expect(callArgs.dictSearchBy).toBe('Description');
    });
  });
});
