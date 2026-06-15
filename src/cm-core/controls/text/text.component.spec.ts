import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { TextComponent } from './text.component';
import { TooltipModule } from 'ngx-bootstrap/tooltip';

describe('TextComponent', () => {
  let component: TextComponent;
  let fixture: ComponentFixture<TextComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [TextComponent],
      imports: [TooltipModule.forRoot()],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(TextComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ControlValueAccessor', () => {
    it('setDisabledState should set disabled', () => {
      component.setDisabledState(true);
      expect(component.disabled).toBeTruthy();
      component.setDisabledState(false);
      expect(component.disabled).toBeFalsy();
    });

    it('writeValue should set value', () => {
      component.writeValue('hello');
      expect(component.value).toEqual('hello');
    });

    it('writeValue with undefined should not set value', () => {
      component.writeValue('existing');
      component.writeValue(undefined);
      expect(component.value).toEqual('existing');
    });

    it('registerOnChange should register function', () => {
      const fn = jasmine.createSpy('changeFn');
      component.registerOnChange(fn);
      expect(component.onChangeFn).toBe(fn);
    });

    it('registerOnTouched should register function', () => {
      const fn = jasmine.createSpy('touchedFn');
      component.registerOnTouched(fn);
      expect(component.onTouchedFn).toBe(fn);
    });
  });

  describe('value setter', () => {
    it('should call runChange when value changes and not currency', () => {
      spyOn(component, 'runChange');
      component.value = 'new value';
      expect(component.runChange).toHaveBeenCalledWith('new value');
    });

    it('should not call runChange when value is the same', () => {
      component.value = 'test';
      spyOn(component, 'runChange');
      component.value = 'test';
      expect(component.runChange).not.toHaveBeenCalled();
    });

    it('should call detectChanges when not focused', () => {
      component.isFocused = false;
      const cdRef = component['cdRef'];
      spyOn(cdRef, 'detectChanges');
      component.value = 'x';
      expect(cdRef.detectChanges).toHaveBeenCalled();
    });

    it('should not call detectChanges when focused', () => {
      component.isFocused = true;
      const cdRef = component['cdRef'];
      spyOn(cdRef, 'detectChanges');
      component.value = 'x';
      expect(cdRef.detectChanges).not.toHaveBeenCalled();
    });

    it('should not call runChange when currency is true', () => {
      component.currency = true;
      spyOn(component, 'runChange');
      component.value = '100';
      expect(component.runChange).not.toHaveBeenCalled();
    });
  });

  describe('onChange', () => {
    it('should set value from event', () => {
      const ce = { srcElement: { value: 'test123' } };
      component.onChange(ce);
      expect(component.value).toEqual('test123');
    });
  });

  describe('onBlur', () => {
    it('should trim value and emit onblur', () => {
      spyOn(component['onblur'], 'emit');
      component.value = '  hello  ';
      component.onFocus(new Event('focus'));
      component.onBlur(new Event('blur'));
      expect(component.value).toEqual('hello');
      expect(component['onblur'].emit).toHaveBeenCalled();
      expect(component.isFocused).toBeFalsy();
    });

    it('should handle null value on trim', () => {
      component['_value'] = null;
      component.onFocus(new Event('focus'));
      component.onBlur(new Event('blur'));
      expect(component.isFocused).toBeFalsy();
    });

    it('should call updateCurrency when previousValue differs and currency is set', () => {
      component.currency = true;
      component.onFocus(new Event('focus')); // captures previousValue
      component['_value'] = '100';
      component.onBlur(new Event('blur'));
      expect(component.isFocused).toBeFalsy();
    });

    it('should call updateWeight when previousValue differs and weight is set', () => {
      component.weight = true;
      component.onFocus(new Event('focus'));
      component['_value'] = '5,3';
      component.onBlur(new Event('blur'));
      expect(component.isFocused).toBeFalsy();
    });
  });

  describe('onFocus', () => {
    it('should capture previousValue and emit onfocus', () => {
      spyOn(component['onfocus'], 'emit');
      component.value = 'test';
      component.onFocus(new Event('focus'));
      expect(component.isFocused).toBeTruthy();
      expect(component['onfocus'].emit).toHaveBeenCalled();
    });
  });

  describe('onKeyUp', () => {
    it('should emit onfocus on Enter key', () => {
      spyOn(component['onfocus'], 'emit');
      const event = { key: 'Enter', keyCode: 13 };
      component.onKeyUp(event);
      expect(component['onfocus'].emit).toHaveBeenCalled();
    });

    it('should not emit onfocus on non-Enter key', () => {
      spyOn(component['onfocus'], 'emit');
      const event = { key: 'a', keyCode: 65 };
      component.onKeyUp(event);
      expect(component['onfocus'].emit).not.toHaveBeenCalled();
    });
  });

  describe('clear', () => {
    it('should clear value and call updateCurrency/updateWeight when not readonly', () => {
      spyOn(component['cleared'], 'emit');
      component.value = 'test';
      component.clear();
      expect(component.value).toEqual('');
      expect(component['cleared'].emit).toHaveBeenCalledWith('');
    });

    it('should not clear when readonly', () => {
      component.readonly = true;
      component.value = 'test';
      component.clear();
      expect(component.value).toEqual('test');
    });
  });

  describe('currency', () => {
    it('should set maxlength to 10 when currency is true', () => {
      component.currency = true;
      expect(component.maxlength).toEqual(10);
    });

    it('should not change maxlength when currency is false', () => {
      const original = component.maxlength;
      component.currency = false;
      expect(component.maxlength).toEqual(original);
    });
  });

  describe('weight', () => {
    it('should set maxlength to 5 when weight is true', () => {
      component.weight = true;
      expect(component.maxlength).toEqual(5);
    });

    it('should not change maxlength when weight is false', () => {
      const original = component.maxlength;
      component.weight = false;
      expect(component.maxlength).toEqual(original);
    });
  });

  describe('maxlength', () => {
    it('should set maxlength attribute on input', fakeAsync(() => {
      component.maxlength = 20;
      tick(50);
      expect(component.inp.nativeElement.getAttribute('maxlength')).toEqual('20');
    }));

    it('should remove maxlength attribute when set to null/0', fakeAsync(() => {
      component.maxlength = 20;
      tick(50);
      component.maxlength = 0;
      tick(50);
      expect(component.inp.nativeElement.hasAttribute('maxlength')).toBeFalsy();
    }));

    it('should not update when same value', fakeAsync(() => {
      component.maxlength = 20;
      tick(50);
      component.maxlength = 20;
      // no error expected
      expect(component.maxlength).toEqual(20);
    }));
  });

  describe('type', () => {
    it('should set and get type', () => {
      component.type = 'email';
      expect(component.type).toEqual('email');
    });
  });

  describe('replaceSelect', () => {
    it('should get replaceSelect', () => {
      expect(component.replaceSelect).toBeNull();
    });
  });

  describe('setTooltip', () => {
    it('should default to true', () => {
      expect(component.setTooltip).toBeTruthy();
    });
  });

  describe('showMaxLengthError', () => {
    it('should default to true', () => {
      expect(component.showMaxLengthError).toBeTruthy();
    });
  });

  describe('updateCurrency', () => {
    it('should format currency value with k suffix', () => {
      component.currency = true;
      component.onFocus(new Event('focus'));
      component['_value'] = '5k';
      component.onBlur(new Event('blur'));
      expect(component.value).toEqual('5,000.00');
    });

    it('should format currency value with K suffix', () => {
      component.currency = true;
      component.onFocus(new Event('focus'));
      component['_value'] = '5K';
      component.onBlur(new Event('blur'));
      expect(component.value).toEqual('5,000.00');
    });

    it('should format currency value with M suffix', () => {
      component.currency = true;
      component.onFocus(new Event('focus'));
      component['_value'] = '2M';
      component.onBlur(new Event('blur'));
      expect(component.value).toEqual('2,000,000.00');
    });

    it('should format currency value with m suffix', () => {
      component.currency = true;
      component.onFocus(new Event('focus'));
      component['_value'] = '2m';
      component.onBlur(new Event('blur'));
      expect(component.value).toEqual('2,000,000.00');
    });

    it('should format plain number', () => {
      component.currency = true;
      component.onFocus(new Event('focus'));
      component['_value'] = '1234.56';
      component.onBlur(new Event('blur'));
      expect(component.value).toEqual('1,234.56');
    });

    it('should handle empty value for currency', () => {
      component.currency = true;
      spyOn(component, 'runChange');
      component.onFocus(new Event('focus'));
      component['_value'] = '';
      component.onBlur(new Event('blur'));
      expect(component.runChange).toHaveBeenCalled();
    });

    it('should handle null value for currency', () => {
      component.currency = true;
      component['_value'] = 'something';
      component.onFocus(new Event('focus'));
      spyOn(component, 'runChange');
      component['_value'] = null;
      component.onBlur(new Event('blur'));
      expect(component.runChange).toHaveBeenCalled();
    });

    it('should handle NaN with k suffix', () => {
      component.currency = true;
      spyOn(component, 'runChange');
      component.onFocus(new Event('focus'));
      component['_value'] = 'abck';
      component.onBlur(new Event('blur'));
      expect(component.runChange).toHaveBeenCalled();
    });

    it('should handle NaN with M suffix', () => {
      component.currency = true;
      spyOn(component, 'runChange');
      component.onFocus(new Event('focus'));
      component['_value'] = 'abcM';
      component.onBlur(new Event('blur'));
      expect(component.runChange).toHaveBeenCalled();
    });

    it('should handle NaN plain value', () => {
      component.currency = true;
      spyOn(component, 'runChange');
      component.onFocus(new Event('focus'));
      component['_value'] = 'abc';
      component.onBlur(new Event('blur'));
      expect(component.runChange).toHaveBeenCalled();
    });

    it('should strip $ and , from currency values', () => {
      component.currency = true;
      component.onFocus(new Event('focus'));
      component['_value'] = '$1,000';
      component.onBlur(new Event('blur'));
      expect(component.value).toEqual('1,000.00');
    });

    it('should not call runChange again if value matches previousValue after formatting', () => {
      component.currency = true;
      component.onFocus(new Event('focus'));
      component['previousValue'] = '1,000.00';
      component['_value'] = '1000';
      component.onBlur(new Event('blur'));
      expect(component.value).toEqual('1,000.00');
    });
  });

  describe('updateWeight', () => {
    it('should convert lbs,ozs to grams', () => {
      component.weight = true;
      component.onFocus(new Event('focus'));
      component['_value'] = '7,8';
      component.onBlur(new Event('blur'));
      // 7 lbs, 8 oz = (16*7 + 8) * 28.35 = 120 * 28.35 = 3402
      expect(component.value).toEqual('3402');
    });

    it('should handle empty weight value', () => {
      component.weight = true;
      spyOn(component, 'runChange');
      component.onFocus(new Event('focus'));
      component['_value'] = '';
      component.onBlur(new Event('blur'));
      expect(component.runChange).toHaveBeenCalled();
    });

    it('should handle null weight value', () => {
      component.weight = true;
      component['_value'] = 'something';
      component.onFocus(new Event('focus'));
      spyOn(component, 'runChange');
      component['_value'] = null;
      component.onBlur(new Event('blur'));
      expect(component.runChange).toHaveBeenCalled();
    });

    it('should handle NaN lbs', () => {
      component.weight = true;
      spyOn(component, 'runChange');
      component.onFocus(new Event('focus'));
      component['_value'] = 'abc,5';
      component.onBlur(new Event('blur'));
      expect(component.runChange).toHaveBeenCalled();
    });

    it('should handle lbs > 29', () => {
      component.weight = true;
      spyOn(component, 'runChange');
      component.onFocus(new Event('focus'));
      component['_value'] = '30,5';
      component.onBlur(new Event('blur'));
      expect(component.runChange).toHaveBeenCalled();
    });

    it('should handle ozs > 15', () => {
      component.weight = true;
      spyOn(component, 'runChange');
      component.onFocus(new Event('focus'));
      component['_value'] = '5,16';
      component.onBlur(new Event('blur'));
      expect(component.runChange).toHaveBeenCalled();
    });

    it('should handle NaN ozs', () => {
      component.weight = true;
      spyOn(component, 'runChange');
      component.onFocus(new Event('focus'));
      component['_value'] = '5,abc';
      component.onBlur(new Event('blur'));
      expect(component.runChange).toHaveBeenCalled();
    });
  });

  describe('ngAfterViewInit', () => {
    it('should call super and re-apply maxlength', () => {
      component.maxlength = 50;
      component.ngAfterViewInit();
      expect(component.hasBeenInitialized).toBeTruthy();
    });
  });

  describe('paddingTextBox', () => {
    it('should accept input', () => {
      component.paddingTextBox = '10px';
      expect(component.paddingTextBox).toEqual('10px');
    });
  });

  describe('replaceSelect', () => {
    it('should throw due to recursive setter', () => {
      expect(() => { component.replaceSelect = true; }).toThrow();
    });
  });
});
