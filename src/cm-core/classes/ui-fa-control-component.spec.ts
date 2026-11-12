import { Component, QueryList, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiFaControlComponent } from './ui-fa-control-component';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { DictionaryMultRComponent } from '../controls/dictionarymultr/dictionarymultr.component';
import { MultitextComponent } from '../controls/multitext/multitext.component';

// Concrete test subclass since UiFaControlComponent is abstract
@Component({
  standalone: false,
  selector: 'test-ui-fa-control',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: '',
})
class TestUiFaControlComponent extends UiFaControlComponent {
  constructor(uiControlComponentService?: UIControlComponentService) {
    super(uiControlComponentService);
  }
}

describe('UiFaControlComponent', () => {
  let component: TestUiFaControlComponent;
  let uiControlComponentServiceSpy: jasmine.SpyObj<UIControlComponentService>;

  beforeEach(() => {
    uiControlComponentServiceSpy = jasmine.createSpyObj('UIControlComponentService', [
      'addUIControlNameToList',
      'onUIControlValueChange',
    ]);
  });

  describe('constructor', () => {
    it('should create an instance without uiControlComponentService', () => {
      component = new TestUiFaControlComponent();
      expect(component).toBeTruthy();
    });

    it('should create an instance with uiControlComponentService', () => {
      component = new TestUiFaControlComponent(uiControlComponentServiceSpy);
      expect(component).toBeTruthy();
    });
  });

  describe('ngAfterViewInit', () => {
    it('should not call addUIControlNameToList when uiControlComponentService is not provided', () => {
      component = new TestUiFaControlComponent();
      component.dictMultrComponents = new QueryList<DictionaryMultRComponent>();
      component.multitextComponents = new QueryList<MultitextComponent>();

      component.ngAfterViewInit();

      expect(uiControlComponentServiceSpy.addUIControlNameToList).not.toHaveBeenCalled();
    });

    it('should call addUIControlNameToList for each dictMultr and multitext component', () => {
      component = new TestUiFaControlComponent(uiControlComponentServiceSpy);

      const mockDictMultr1 = { fgName: 'dictField1' } as DictionaryMultRComponent;
      const mockDictMultr2 = { fgName: 'dictField2' } as DictionaryMultRComponent;
      const mockMultitext1 = { fgName: 'multiField1' } as MultitextComponent;

      const dictQuery = new QueryList<DictionaryMultRComponent>();
      (dictQuery as any)._results = [mockDictMultr1, mockDictMultr2];
      (dictQuery as any)._dirty = false;
      Object.defineProperty(dictQuery, 'length', { get: () => 2 });
      // Make it iterable
      dictQuery[Symbol.iterator] = function* () {
        yield mockDictMultr1;
        yield mockDictMultr2;
      };

      const multitextQuery = new QueryList<MultitextComponent>();
      (multitextQuery as any)._results = [mockMultitext1];
      (multitextQuery as any)._dirty = false;
      Object.defineProperty(multitextQuery, 'length', { get: () => 1 });
      multitextQuery[Symbol.iterator] = function* () {
        yield mockMultitext1;
      };

      component.dictMultrComponents = dictQuery;
      component.multitextComponents = multitextQuery;

      component.ngAfterViewInit();

      expect(uiControlComponentServiceSpy.addUIControlNameToList).toHaveBeenCalledTimes(3);
      expect(uiControlComponentServiceSpy.addUIControlNameToList).toHaveBeenCalledWith('dictField1');
      expect(uiControlComponentServiceSpy.addUIControlNameToList).toHaveBeenCalledWith('dictField2');
      expect(uiControlComponentServiceSpy.addUIControlNameToList).toHaveBeenCalledWith('multiField1');
    });

    it('should handle empty QueryLists gracefully', () => {
      component = new TestUiFaControlComponent(uiControlComponentServiceSpy);
      component.dictMultrComponents = new QueryList<DictionaryMultRComponent>();
      component.multitextComponents = new QueryList<MultitextComponent>();

      component.ngAfterViewInit();

      expect(uiControlComponentServiceSpy.addUIControlNameToList).not.toHaveBeenCalled();
    });
  });

  describe('onUIControlValueChange', () => {
    it('should call onUIControlValueChange on the service when service exists', () => {
      component = new TestUiFaControlComponent(uiControlComponentServiceSpy);

      component.onUIControlValueChange('testControl', 'testValue');

      expect(uiControlComponentServiceSpy.onUIControlValueChange).toHaveBeenCalledWith('testControl', 'testValue');
    });

    it('should not throw when uiControlComponentService is not provided', () => {
      component = new TestUiFaControlComponent();

      expect(() => component.onUIControlValueChange('testControl', 'testValue')).not.toThrow();
    });

    it('should pass unknown value types through', () => {
      component = new TestUiFaControlComponent(uiControlComponentServiceSpy);

      const complexValue = { OID: 1, Name: 'test', nested: { flag: true } };
      component.onUIControlValueChange('complexField', complexValue);

      expect(uiControlComponentServiceSpy.onUIControlValueChange).toHaveBeenCalledWith('complexField', complexValue);
    });
  });
});
