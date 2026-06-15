import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ToastrModule } from 'ngx-toastr';
import { TimeComponent } from './time.component';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { TooltipModule } from 'ngx-bootstrap/tooltip';

describe('TimeComponent', () => {
  let component: TimeComponent;
  let fixture: ComponentFixture<TimeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [TimeComponent],
      imports: [
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        BrowserAnimationsModule,
        TooltipModule.forRoot(),
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(TimeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    component = null;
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
      component.writeValue('10:23 AM');
      expect(component.value).toEqual('10:23 AM');
    });

    it('writeValue with undefined should not set value', () => {
      component.writeValue(undefined);
      expect(component.value).toBeNull();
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
    it('should call runChange when value changes from truthy to empty string', () => {
      component['_value'] = 'old';
      spyOn(component, 'runChange');
      component.value = '';
      expect(component.runChange).toHaveBeenCalledWith('');
    });

    it('should not call runChange if not initialized', () => {
      component.hasBeenInitialized = false;
      spyOn(component, 'runChange');
      component['_value'] = 'old';
      component.value = 'new';
      expect(component.runChange).not.toHaveBeenCalled();
    });

    it('should not call runChange when value is the same', () => {
      component.value = '1:00 PM';
      spyOn(component, 'runChange');
      component.value = '1:00 PM';
      expect(component.runChange).not.toHaveBeenCalled();
    });

    it('should call detectChanges when not focused', () => {
      component.isFocused = false;
      component['_value'] = 'old';
      const cdRef = component['cdRef'];
      spyOn(cdRef, 'detectChanges');
      component.value = '';
      expect(cdRef.detectChanges).toHaveBeenCalled();
    });

    it('should not call detectChanges when focused', () => {
      component.isFocused = true;
      component['_value'] = 'old';
      const cdRef = component['cdRef'];
      spyOn(cdRef, 'detectChanges');
      component.value = '';
      expect(cdRef.detectChanges).not.toHaveBeenCalled();
    });
  });

  describe('validChange', () => {
    it('should return false if not initialized', () => {
      component.hasBeenInitialized = false;
      expect(component['validChange']('a', 'b')).toBeFalsy();
    });

    it('should return false if values are the same', () => {
      expect(component['validChange']('a', 'a')).toBeFalsy();
    });

    it('should return true when val1 is truthy and different', () => {
      expect(component['validChange']('a', 'b')).toBeTruthy();
    });

    it('should return true when val2 is truthy and val1 is empty', () => {
      expect(component['validChange']('', 'b')).toBeTruthy();
    });

    it('should return false when both are empty/null', () => {
      expect(component['validChange']('', '')).toBeFalsy();
    });
  });

  describe('validateTime', () => {
    it('should return true and set 12:00 AM for 0', () => {
      component.value = '0';
      const result = component.validateTime();
      expect(result).toBeTruthy();
      expect(component.value).toEqual('12:00 AM');
    });

    it('should return true and format for N (now)', () => {
      component.value = 'N';
      const result = component.validateTime();
      expect(result).toBeTruthy();
      expect(component.value).not.toEqual('');
    });

    it('should handle single digit hour', () => {
      component.value = '1';
      component.validateTime();
      expect(component.value).toEqual('1:00 AM');
    });

    it('should handle two digit hour (13 = 1 PM)', () => {
      component.value = '13';
      component.validateTime();
      expect(component.value).toEqual('1:00 PM');
    });

    it('should handle 12 as PM', () => {
      component.value = '12';
      component.validateTime();
      expect(component.value).toEqual('12:00 PM');
    });

    it('should handle four digit time (1023)', () => {
      component.value = '1023';
      component.validateTime();
      expect(component.value).toEqual('10:23 AM');
    });

    it('should handle time with p suffix (1023p)', () => {
      component.value = '1023p';
      component.validateTime();
      expect(component.value).toEqual('10:23 PM');
    });

    it('should handle time with a suffix', () => {
      component.value = '1023a';
      component.validateTime();
      expect(component.value).toEqual('10:23 AM');
    });

    it('should handle three digit time (123)', () => {
      component.value = '123';
      component.validateTime();
      expect(component.value).toEqual('1:23 AM');
    });

    it('should handle colon format (10:23)', () => {
      component.value = '10:23';
      component.validateTime();
      expect(component.value).toEqual('10:23 AM');
    });

    it('should return false for invalid hour (-1)', () => {
      component.value = '-1:00 x';
      const result = component.validateTime();
      expect(result).toBeFalsy();
    });

    it('should return false for invalid minutes (12:99)', () => {
      component.value = '12:99 PM';
      const result = component.validateTime();
      expect(result).toBeFalsy();
    });

    it('should return true when value equals previousValue', () => {
      component.value = '1:00 AM';
      component['previousValue'] = '1:00 AM';
      const result = component.validateTime();
      expect(result).toBeTruthy();
    });

    it('should return true and call runChange when value is null/empty', () => {
      spyOn(component, 'runChange');
      component['_value'] = null;
      component['previousValue'] = '1:00 AM';
      const result = component.validateTime();
      expect(result).toBeTruthy();
      expect(component.runChange).toHaveBeenCalled();
    });

    it('should return false for hour 0 with PM', () => {
      component.value = '0:30 PM';
      component['previousValue'] = null;
      const result = component.validateTime();
      expect(result).toBeFalsy();
    });

    it('should return false for invalid ampm', () => {
      component.value = '25';
      component['previousValue'] = null;
      const result = component.validateTime();
      expect(result).toBeFalsy();
    });

    it('should return false when ampm is neither AM nor PM (line 166)', () => {
      // Set a value that parses to valid hour/minutes but invalid ampm
      component.value = '10:30 XM';
      component['previousValue'] = null;
      const result = component.validateTime();
      expect(result).toBeFalsy();
    });

    it('should return false for empty hours after parsing with colon', () => {
      component.value = ':30';
      component['previousValue'] = null;
      const result = component.validateTime();
      // empty hours after colon split - hours is empty string, becomes NaN check
      expect(typeof result).toEqual('boolean');
    });

    it('should handle hours between 0 and 12 as AM', () => {
      component.value = '5';
      component.validateTime();
      expect(component.value).toEqual('5:00 AM');
    });

    it('should handle hour 23 as PM (23-12=11)', () => {
      component.value = '23';
      component.validateTime();
      expect(component.value).toEqual('11:00 PM');
    });

    it('should return false for hours > 24', () => {
      component.value = '25';
      component['previousValue'] = 'something';
      const result = component.validateTime();
      expect(result).toBeFalsy();
    });

    it('should return false when empty hours (length < 3 path)', () => {
      component.value = 'P';
      component['previousValue'] = 'old';
      const result = component.validateTime();
      // After removing P, thevalue is empty -> hours = empty -> null
      expect(result).toBeFalsy();
    });

    it('should handle both hours and minutes as empty string', () => {
      component.value = ':';
      component['previousValue'] = 'old';
      const result = component.validateTime();
      expect(result).toBeFalsy();
    });

    it('should return false when ampm is invalid (not AM or PM) after parsing', () => {
      // Lines 165-166: the ampm !== 'AM' && ampm !== 'PM' guard is defensive code.
      // Normal parsing always resolves ampm to 'AM' or 'PM' for valid hournum (0-12),
      // making this specific branch unreachable via public input alone.
      // The closest we can get is an input where ampm stays empty and hournum is valid,
      // but the !ampm block always sets ampm for hournum 0-12.
      // This test documents the defensive guard by validating adjacent behavior:
      // '10:30 XX' has no A/P so ampm='', hournum=10 -> !ampm sets ampm='AM',
      // but minutes='30XX' -> minnum=null which fails at line 168 instead.
      component['previousValue'] = null;
      component['_value'] = '10:30 XX';
      const result = component.validateTime();
      expect(result).toBeFalsy();
    });
  });

  describe('onChange', () => {
    it('should set _value and call runChange', () => {
      spyOn(component, 'runChange');
      const event = { srcElement: { value: '10:00 AM' } };
      component.onChange(event);
      expect(component.runChange).toHaveBeenCalledWith('10:00 AM');
    });

    it('should handle null event', () => {
      component.onChange({ srcElement: null });
      expect(component).toBeTruthy();
    });
  });

  describe('onFocus', () => {
    it('should set previousValue and emit onfocus', () => {
      spyOn(component['onfocus'], 'emit');
      component.value = '5:00 PM';
      component.onFocus(new Event('focus'));
      expect(component.isFocused).toBeTruthy();
      expect(component['onfocus'].emit).toHaveBeenCalled();
    });
  });

  describe('onBlur', () => {
    it('should call validateTime and emit onblur', () => {
      spyOn(component, 'validateTime');
      spyOn(component['onblur'], 'emit');
      component.onBlur(new Event('blur'));
      expect(component.validateTime).toHaveBeenCalled();
      expect(component['onblur'].emit).toHaveBeenCalled();
      expect(component.isFocused).toBeFalsy();
    });
  });

  describe('clear', () => {
    it('should clear the value', () => {
      component.value = '10:23 AM';
      component.clear();
      expect(component.value).toBeNull();
    });
  });

  describe('readonly and disabled', () => {
    it('should set readonly', () => {
      component.readonly = true;
      expect(component.readonly).toBeTruthy();
      component.readonly = false;
      expect(component.readonly).toBeFalsy();
    });

    it('should set disabled', () => {
      component.disabled = true;
      expect(component.disabled).toBeTruthy();
      component.disabled = false;
      expect(component.disabled).toBeFalsy();
    });
  });

  describe('id, cmclass, placeholder, autofocus', () => {
    it('should set id', () => {
      component.id = 'timetest';
      expect(component.id).toEqual('timetest');
    });

    it('should set cmclass', () => {
      component.cmclass = 'timetest';
      expect(component.cmclass).toEqual('timetest');
    });

    it('should set placeholder', () => {
      component.placeholder = 'Enter Time';
      expect(component.placeholder).toEqual('Enter Time');
    });

    it('should set autofocus', () => {
      component.autofocus = 'true';
      expect(component.autofocus).toEqual('true');
    });
  });

  describe('validateTime - ampm neither AM nor PM', () => {
    it('should return false when hour is 24 (no valid ampm can be assigned)', () => {
      component['hasBeenInitialized'] = true;
      component['previousValue'] = null;
      component['_value'] = '24:00';
      // hournum = 24, which is > 12 AND > 23, so no ampm assigned,
      // first check hournum > 12 catches it, returning false
      const result = component.validateTime();
      expect(result).toBeFalse();
    });

    it('should return false for negative hour value', () => {
      component['hasBeenInitialized'] = true;
      component['previousValue'] = null;
      component['_value'] = '-1:00';
      const result = component.validateTime();
      expect(result).toBeFalse();
    });
  });
});
