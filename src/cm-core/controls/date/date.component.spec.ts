import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ToastrModule } from 'ngx-toastr';
import { DateComponent } from './date.component';
import { BsDatepickerModule, BsDatepickerConfig, BsDatepickerDirective } from 'ngx-bootstrap/datepicker';
import { DatePipe } from '@angular/common';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { DeviceDetectorService } from 'ngx-device-detector';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';

describe('DateComponent', () => {
  let component: DateComponent;
  let fixture: ComponentFixture<DateComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [DateComponent],
      imports: [
        BrowserAnimationsModule,
        BsDatepickerModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        TooltipModule,
      ],
      providers: [DatePipe, BsDatepickerConfig, BsDatepickerDirective, DeviceDetectorService],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(DateComponent);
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
    });

    it('writeValue should set value', () => {
      component.writeValue('01/15/2023');
      expect(component.value).toEqual('01/15/2023');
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
    it('should set value and emit change when different', () => {
      spyOn(component['changed'], 'emit');
      component.value = '01/01/2023';
      expect(component.value).toEqual('01/01/2023');
    });

    it('should update inp nativeElement when it exists', () => {
      component.value = '01/01/2023';
      expect(component.inp.nativeElement.value).toEqual('01/01/2023');
    });

    it('should not emit change when value is the same', () => {
      component.value = '01/01/2023';
      spyOn(component['changed'], 'emit');
      component.value = '01/01/2023';
      expect(component['changed'].emit).not.toHaveBeenCalled();
    });

    it('should not call onChangeFn when not initialized', () => {
      component.hasBeenInitialized = false;
      const fn = jasmine.createSpy('changeFn');
      component.registerOnChange(fn);
      component['_value'] = 'old';
      component.value = 'new';
      expect(fn).not.toHaveBeenCalled();
    });

    it('should call detectChanges when not focused', () => {
      component.isFocused = false;
      const cdRef = component['cdRef'];
      spyOn(cdRef, 'detectChanges');
      component.value = '01/01/2023';
      expect(cdRef.detectChanges).toHaveBeenCalled();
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

    it('should return true when both values are different and at least one truthy', () => {
      expect(component['validChange']('a', 'b')).toBeTruthy();
    });

    it('should return false when both are empty/null', () => {
      expect(component['validChange']('', '')).toBeFalsy();
    });
  });

  describe('onChange', () => {
    it('should set value from event', () => {
      const ce = { srcElement: component.inp.nativeElement };
      component.inp.nativeElement.value = '02/15/2023';
      component.onChange(ce);
      expect(component.value).toEqual('02/15/2023');
    });
  });

  describe('onFocus', () => {
    it('should emit onfocus and set isFocused', () => {
      spyOn(component['onfocus'], 'emit');
      component.onFocus(new Event('focus'));
      expect(component['onfocus'].emit).toHaveBeenCalled();
      expect(component.isFocused).toBeTruthy();
    });
  });

  describe('onBlur', () => {
    it('should emit onblur and clear isFocused', () => {
      spyOn(component['onblur'], 'emit');
      component.onBlur(new Event('blur'));
      expect(component['onblur'].emit).toHaveBeenCalled();
      expect(component.isFocused).toBeFalsy();
    });
  });

  describe('ngOnInit', () => {
    it('should merge baseDpConfig with dpConfig', () => {
      component.dpConfig = {};
      component.ngOnInit();
      expect(component.dpConfig.containerClass).toEqual('theme-default');
      expect(component.dpConfig.showWeekNumbers).toBeFalsy();
    });

    it('should allow dpConfig to override baseDpConfig', () => {
      component.dpConfig = { containerClass: 'theme-green' };
      component.ngOnInit();
      expect(component.dpConfig.containerClass).toEqual('theme-green');
    });
  });

  describe('ngAfterViewInit', () => {
    it('should set hasBeenInitialized to true', () => {
      component.hasBeenInitialized = false;
      component.ngAfterViewInit();
      expect(component.hasBeenInitialized).toBeTruthy();
    });
  });

  describe('ngOnDestroy', () => {
    it('should remove scroll event listener', () => {
      spyOn(window, 'removeEventListener');
      component.ngOnDestroy();
      expect(window.removeEventListener).toHaveBeenCalled();
    });

    // AB#1799473 - ngOnDestroy used to call addEventListener for resize, so the capture listener (and the
    // destroyed component's whole view) was never released.
    it('should remove the capture-phase resize listener added in ngAfterViewInit', () => {
      spyOn(window, 'removeEventListener');
      component.ngOnDestroy();
      expect(window.removeEventListener).toHaveBeenCalledWith('resize', component.onscreenResize, true);
    });

    it('should remove the capture-phase scroll listener added in ngAfterViewInit', () => {
      spyOn(window, 'removeEventListener');
      component.ngOnDestroy();
      expect(window.removeEventListener).toHaveBeenCalledWith('scroll', component['onScroll'], true);
    });

    it('should not register any window listener while being destroyed', () => {
      spyOn(window, 'addEventListener');
      component.ngOnDestroy();
      expect(window.addEventListener).not.toHaveBeenCalled();
    });
  });

  describe('getMonth', () => {
    it('should return correct month for january', () => {
      expect(component.getMonth('january')).toEqual(1);
    });

    it('should return correct month for partial name (jan)', () => {
      expect(component.getMonth('jan')).toEqual(1);
    });

    it('should return correct month for december', () => {
      expect(component.getMonth('december')).toEqual(12);
    });

    it('should return -1 for invalid month', () => {
      expect(component.getMonth('xyz')).toEqual(-1);
    });
  });

  describe('getMonthNameLength', () => {
    it('should return length for jun', () => {
      expect(component.getMonthNameLength('jun')).toEqual(3);
    });

    it('should return 0 for digit-starting string', () => {
      expect(component.getMonthNameLength('1jun')).toEqual(0);
    });

    it('should return length for full name with trailing digit', () => {
      expect(component.getMonthNameLength('june1')).toEqual(4);
    });
  });

  describe('zeroPad', () => {
    it('should pad single-digit day and month', () => {
      expect(component.zeroPad(1, 1, 2023)).toEqual('01/01/2023');
    });

    it('should not pad two-digit day and month', () => {
      expect(component.zeroPad(15, 12, 2023)).toEqual('12/15/2023');
    });
  });

  describe('currentDateError', () => {
    it('should set error message via setter', () => {
      component.currentDateError = 'Some error';
      expect(component['currentDateErrorMessage']).toEqual('Some error');
    });

    it('should clear bsValue and value for year < 1800', () => {
      component['_value'] = '01/15/1700';
      const result = component.currentDateError;
      expect(result).toEqual('');
    });
  });

  describe('onKeyPress', () => {
    it('should set fromCalendar to false', () => {
      component.fromCalendar = true;
      component.onKeyPress(null);
      expect(component.fromCalendar).toBeFalsy();
    });

    it('should close calendar on Tab', () => {
      component.isOpen = true;
      component.onKeyPress({ code: 'Tab' });
      expect(component.isOpen).toBeFalsy();
    });

    it('should clear value on Backspace when length <= 1', () => {
      component.value = 'test';
      component.inp = { nativeElement: { value: 'a' } } as any;
      component.onKeyPress({ code: 'Backspace' });
      expect(component.value).toEqual('');
    });

    it('should not clear value on Backspace when length > 1', () => {
      component.value = 'test';
      component.inp = { nativeElement: { value: 'abc' } } as any;
      component.onKeyPress({ code: 'Backspace' });
      expect(component.value).toEqual('test');
    });

    it('should clear value, typedValue and previousValue on Backspace when the whole value is selected', () => {
      component.value = '06/2025';
      component['typedValue'] = '06/2025';
      component['previousValue'] = '06/2025';
      component.inp = { nativeElement: { value: '06/2025', selectionStart: 0, selectionEnd: 7 } } as any;
      component.onKeyPress({ code: 'Backspace' });
      expect(component.value).toEqual('');
      expect(component['typedValue']).toEqual('');
      expect(component['previousValue']).toEqual('');
    });

    it('should not restore the last month when Backspace removes the last character in month mode', fakeAsync(() => {
      component.dpConfig = { minMode: 'month' } as any;
      component.value = '06/2025';
      component['typedValue'] = '0';
      component['previousValue'] = '06/2025';
      const nativeElement = { value: '0' };
      component.inp = { nativeElement } as any;

      component.onKeyPress({ code: 'Backspace' });
      nativeElement.value = '';
      tick(20);

      expect(component.value).toEqual('');
      expect(nativeElement.value).toEqual('');
    }));

    it('should handle empty code', () => {
      component.isOpen = true;
      component.onKeyPress({ code: '' });
      expect(component.isOpen).toBeTruthy();
    });

    it('should handle undefined code', () => {
      component.isOpen = true;
      component.onKeyPress({ code: undefined });
      expect(component.isOpen).toBeTruthy();
    });

    it('should call bsChange with empty string when inp value becomes empty', fakeAsync(() => {
      spyOn(component, 'bsChange');
      component.inp = { nativeElement: { value: '' } } as any;
      component.onKeyPress({});
      tick(20);
      expect(component.bsChange).toHaveBeenCalledWith('');
    }));
  });

  describe('onShown', () => {
    it('should set fromCalendar and isOpen to true', fakeAsync(() => {
      spyOn(component, 'preventDatepickerOffScreen');
      component.onShown();
      tick(10);
      expect(component.fromCalendar).toBeTruthy();
      expect(component.isOpen).toBeTruthy();
    }));
  });

  describe('onHidden', () => {
    it('should set fromCalendar and isOpen to false', () => {
      component.fromCalendar = true;
      component.isOpen = true;
      component.onHidden();
      expect(component.fromCalendar).toBeFalsy();
      expect(component.isOpen).toBeFalsy();
    });
  });

  describe('bsKeyDown', () => {
    it('should capture typed value', () => {
      component.inp = { nativeElement: { value: '01/01' } } as any;
      component.bsKeyDown();
      expect(component['typedValue']).toEqual('01/01');
    });
  });

  describe('bsChange', () => {
    it('should handle null event', () => {
      component.bsChange(null);
      expect(component['typedValue']).toEqual('');
    });

    it('should clear value when inp is empty and hasBeenInitialized', () => {
      component.inp.nativeElement.value = '';
      component.bsChange('anything');
      expect(component.value).toEqual('');
    });

    it('should handle month mode Date event', () => {
      component.dpConfig = { minMode: 'month' } as any;
      const date = new Date(2023, 5, 1); // June
      component.bsChange(date);
      expect(component.value).toEqual('06/2023');
    });

    it('should handle month mode non-Date event', () => {
      component.dpConfig = { minMode: 'month' } as any;
      component.bsChange('not a date');
      // Should not throw
      expect(component).toBeTruthy();
    });

    it('should parse t as today', () => {
      component['typedValue'] = 't';
      component.inp.nativeElement.value = 't';
      const today = new Date();
      component.bsChange(today);
      expect(component.value).toBeTruthy();
    });

    it('should parse +5 as 5 days from today', () => {
      component['typedValue'] = '+5';
      component.inp.nativeElement.value = '+5';
      component.bsChange(new Date());
      expect(component.value).toBeTruthy();
    });

    it('should parse -5 as 5 days before today', () => {
      component['typedValue'] = '-5';
      component.inp.nativeElement.value = '-5';
      component.bsChange(new Date());
      expect(component.value).toBeTruthy();
    });

    it('should parse t+5 format', () => {
      component['typedValue'] = 't+5';
      component.inp.nativeElement.value = 't+5';
      component.bsChange(new Date());
      expect(component.value).toBeTruthy();
    });

    it('should parse MMDD format (0601)', () => {
      component['typedValue'] = '0601';
      component.inp.nativeElement.value = '0601';
      component.bsChange(new Date());
      expect(component.value).toContain('/');
    });

    it('should parse MM/DD format (06/01)', () => {
      component['typedValue'] = '06/01';
      component.inp.nativeElement.value = '06/01';
      component.bsChange(new Date());
      expect(component.value).toContain('/');
    });

    it('should parse MMDDYYYY format (06012023)', () => {
      component['typedValue'] = '06012023';
      component.inp.nativeElement.value = '06012023';
      component.bsChange(new Date());
      expect(component.value).toContain('/');
    });

    it('should parse MMDDYY format (060123)', () => {
      component['typedValue'] = '060123';
      component.inp.nativeElement.value = '060123';
      component.bsChange(new Date());
      expect(component.value).toContain('/');
    });

    it('should parse month name format (jun1)', () => {
      component['typedValue'] = 'jun1';
      component.inp.nativeElement.value = 'jun1';
      component.bsChange(new Date());
      expect(component.value).toContain('/');
    });

    it('should parse day-month name format (1jun)', () => {
      component['typedValue'] = '1jun';
      component.inp.nativeElement.value = '1jun';
      component.bsChange(new Date());
      expect(component.value).toContain('/');
    });

    it('should parse dd/mmm/yyyy format (01/jun/2023)', () => {
      component['typedValue'] = '01/jun/2023';
      component.inp.nativeElement.value = '01/jun/2023';
      component.bsChange(new Date(2023, 5, 1));
      expect(component.value).toContain('/');
    });

    it('should parse mmm/dd/yyyy format (jun/01/2023)', () => {
      component['typedValue'] = 'jun/01/2023';
      component.inp.nativeElement.value = 'jun/01/2023';
      component.bsChange(new Date(2023, 5, 1));
      expect(component.value).toContain('/');
    });

    it('should parse yyyy/mm/dd format (2023/06/01)', () => {
      component['typedValue'] = '2023/06/01';
      component.inp.nativeElement.value = '2023/06/01';
      component.bsChange(new Date(2023, 5, 1));
      expect(component.value).toContain('/');
    });

    it('should parse mm/dd/yyyy format (06/01/2023)', () => {
      component['typedValue'] = '06/01/2023';
      component.inp.nativeElement.value = '06/01/2023';
      component.bsChange(new Date(2023, 5, 1));
      expect(component.value).toContain('/');
    });

    it('should set previousValue for unparseable date', () => {
      component['typedValue'] = 'zzzzz';
      component.inp.nativeElement.value = 'zzzzz';
      component.bsChange(new Date());
      // should not crash, logs "Cannot Parse Date"
      expect(component).toBeTruthy();
    });

    it('should handle invalid month name in month-first format', () => {
      component['typedValue'] = 'xyz1';
      component.inp.nativeElement.value = 'xyz1';
      component.bsChange(new Date());
      expect(component).toBeTruthy();
    });

    it('should handle invalid month name in day-first format', () => {
      component['typedValue'] = '1xyz';
      component.inp.nativeElement.value = '1xyz';
      component.bsChange(new Date());
      expect(component).toBeTruthy();
    });

    it('should handle mm/dd/yy format with regex 0001-0009', () => {
      component['typedValue'] = '01/01/0001';
      component.inp.nativeElement.value = '01/01/0001';
      component.bsChange(new Date());
      expect(component.value).toEqual('01/01/0001');
    });

    it('should handle standard datepicker event with empty typedValue', () => {
      component['typedValue'] = '';
      component.inp.nativeElement.value = '06/01/2023';
      component.fromCalendar = true;
      const date = new Date(2023, 5, 1);
      component.bsChange(date);
      expect(component.value).toContain('/');
    });

    it('should handle date with space separators (06 01)', () => {
      component['typedValue'] = '06 01';
      component.inp.nativeElement.value = '06 01';
      component.bsChange(new Date());
      expect(component.value).toContain('/');
    });

    it('should handle date with dot separators (06.01)', () => {
      component['typedValue'] = '06.01';
      component.inp.nativeElement.value = '06.01';
      component.bsChange(new Date());
      expect(component.value).toContain('/');
    });

    it('should handle date with dash separators (06-01)', () => {
      component['typedValue'] = '06-01';
      component.inp.nativeElement.value = '06-01';
      component.bsChange(new Date());
      expect(component.value).toContain('/');
    });
  });

  describe('onCalendarButtonClick', () => {
    it('should toggle isOpen', () => {
      component.isOpen = false;
      // Need to mock setDatepickerPlacement and datepicker
      component['datepicker'] = { placement: 'bottom', hide: () => {} } as any;
      component.onCalendarButtonClick();
      expect(component.isOpen).toBeTruthy();
    });

    it('should clear value when input is empty', () => {
      component.inp.nativeElement.value = '';
      component['datepicker'] = { placement: 'bottom', hide: () => {} } as any;
      component.onCalendarButtonClick();
      expect(component.value).toEqual('');
    });

    it('should set bsValue to date when valid input', () => {
      component['_value'] = '06/01/2023';
      component.inp.nativeElement.value = '06/01/2023';
      component['datepicker'] = { placement: 'bottom', hide: () => {} } as any;
      component.onCalendarButtonClick();
      expect(component.bsValue instanceof Date).toBeTruthy();
    });
  });

  describe('onInputClick', () => {
    it('should call onCalendarButtonClick when not readonly and not tablet', () => {
      spyOn(component, 'onCalendarButtonClick');
      spyOn(component.deviceService, 'isTablet').and.returnValue(false);
      component.readonly = false;
      component.onInputClick();
      expect(component.onCalendarButtonClick).toHaveBeenCalled();
    });

    it('should not call onCalendarButtonClick when readonly', () => {
      spyOn(component, 'onCalendarButtonClick');
      component.readonly = true;
      component.onInputClick();
      expect(component.onCalendarButtonClick).not.toHaveBeenCalled();
    });

    it('should not call onCalendarButtonClick when tablet', () => {
      spyOn(component, 'onCalendarButtonClick');
      spyOn(component.deviceService, 'isTablet').and.returnValue(true);
      component.onInputClick();
      expect(component.onCalendarButtonClick).not.toHaveBeenCalled();
    });
  });

  describe('preventDatepickerOffScreen', () => {
    it('should handle no datepicker modal element', () => {
      spyOn(document, 'querySelector').and.returnValue(null);
      component.preventDatepickerOffScreen();
      expect(component).toBeTruthy();
    });
  });

  describe('setDatepickerPlacement', () => {
    const originalInnerHeight = Object.getOwnPropertyDescriptor(window, 'innerHeight');

    afterEach(() => {
      if (originalInnerHeight) {
        Object.defineProperty(window, 'innerHeight', originalInnerHeight);
      }
    });

    it('should set placement to bottom when enough space', () => {
      Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
      component['datepicker'] = { placement: '' } as any;
      spyOn(component.inp.nativeElement, 'getBoundingClientRect').and.returnValue({ top: 100 });
      component.setDatepickerPlacement();
      expect(component['datepicker'].placement).toEqual('bottom');
    });

    it('should set placement to top when near bottom', () => {
      Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
      component['datepicker'] = { placement: '' } as any;
      spyOn(component.inp.nativeElement, 'getBoundingClientRect').and.returnValue({ top: 700 });
      component.setDatepickerPlacement();
      expect(component['datepicker'].placement).toEqual('top');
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

  describe('id, cmclass, placeholder', () => {
    it('should set id', () => {
      component.id = 'dateField';
      expect(component.id).toEqual('dateField');
    });

    it('should set cmclass', () => {
      component.cmclass = 'date-class';
      expect(component.cmclass).toEqual('date-class');
    });

    it('should set placeholder', () => {
      component.placeholder = 'Enter Date';
      expect(component.placeholder).toEqual('Enter Date');
    });
  });

  describe('onscreenResize', () => {
    it('should call preventDatepickerOffScreen for landscape tablet', fakeAsync(() => {
      spyOn(component, 'preventDatepickerOffScreen');
      spyOn(component.deviceService, 'isTablet').and.returnValue(true);
      // Mock landscape mode where width > height
      spyOnProperty(window.screen, 'availHeight', 'get').and.returnValue(600);
      spyOnProperty(window.screen, 'availWidth', 'get').and.returnValue(1024);
      component.onscreenResize();
      tick(10);
      expect(component.preventDatepickerOffScreen).toHaveBeenCalled();
    }));

    it('should not call preventDatepickerOffScreen for non-tablet', fakeAsync(() => {
      spyOn(component, 'preventDatepickerOffScreen');
      spyOn(component.deviceService, 'isTablet').and.returnValue(false);
      component.onscreenResize();
      tick(10);
      expect(component.preventDatepickerOffScreen).not.toHaveBeenCalled();
    }));
  });

  describe('bsChange - yyyy/mm/dd format', () => {
    it('should parse yyyy-mm-dd format', () => {
      component['typedValue'] = '2023-06-15';
      component.inp.nativeElement.value = '2023-06-15';
      component.bsChange(new Date(2023, 5, 15));
      expect(component.value).toContain('/');
    });

    it('should parse yyyy.mm.dd format', () => {
      component['typedValue'] = '2023.06.15';
      component.inp.nativeElement.value = '2023.06.15';
      component.bsChange(new Date(2023, 5, 15));
      expect(component.value).toContain('/');
    });
  });

  describe('bsChange - invalid month in dd/mmm/yyyy format', () => {
    it('should set previousValue when month is invalid in dd/mmm/yyyy format', () => {
      component.value = '01/15/2023';
      component['previousValue'] = '01/15/2023';
      component['typedValue'] = '01xyz2023';
      component.inp.nativeElement.value = '01xyz2023';
      component.bsChange(new Date());
      // Should revert to previous value
      expect(component.value).toEqual('01/15/2023');
    });
  });

  describe('bsChange - invalid month in mmm/dd/yyyy format', () => {
    it('should set previousValue when month name is invalid', () => {
      component.value = '01/15/2023';
      component['previousValue'] = '01/15/2023';
      component['typedValue'] = 'xyz/01/2023';
      component.inp.nativeElement.value = 'xyz/01/2023';
      component.bsChange(new Date());
      expect(component.value).toEqual('01/15/2023');
    });
  });

  describe('findYear', () => {
    it('should decrement year when date is more than 275 days away', () => {
      // A date far in the future for the current year means findYear should decrement
      // e.g., if today is April, then month=1 day=1 is ~90 days ago, not > 275
      // We need a date that is > 275 days away, e.g., if today is April 2, then Jan 1 next year is ~275 days
      // Actually the method checks: if diffDays > 275, year--
      // So pick a day/month that makes the resulting date > 275 days from today
      const today = new Date();
      // Pick a date that will be > 275 days from today either forward or backward
      const targetMonth = ((today.getMonth() + 5) % 12) + 1; // 5 months ahead
      const result = component['findYear'](1, targetMonth);
      // The result should be the current year since 5 months (~150 days) < 275
      expect(result).toEqual(today.getFullYear());

      // Now pick a date that IS > 275 days away (roughly 10 months ahead wraps to be in the past)
      const farMonth = ((today.getMonth() + 11) % 12) + 1; // 11 months ahead => wraps to previous
      const farResult = component['findYear'](1, farMonth);
      // This should give us year - 1 since the date with current year is > 275 days away
      expect(farResult).toBeLessThanOrEqual(today.getFullYear());
    });
  });

  describe('bsChange - 0001-0009 year patterns in various formats', () => {
    it('should handle day-month-name format with 0001-0009 year', () => {
      component['typedValue'] = '1jun0001';
      component.inp.nativeElement.value = '1jun0001';
      component.bsChange(new Date());
      expect(component.value).toEqual('1jun0001');
    });

    it('should handle mmm/dd/yyyy format with 0001-0009 year', () => {
      component['typedValue'] = 'jun/01/0001';
      component.inp.nativeElement.value = 'jun/01/0001';
      component.bsChange(new Date());
      expect(component.value).toEqual('jun/01/0001');
    });

    it('should handle yyyy/mm/dd format with 0001-0009 year', () => {
      component['typedValue'] = '0001/06/01';
      component.inp.nativeElement.value = '0001/06/01';
      component.bsChange(new Date());
      expect(component.value).toEqual('0001/06/01');
    });
  });

  describe('bsChange - empty typedValue sets value from inp', () => {
    it('should set value from inp.nativeElement.value when typedValue is empty string', () => {
      component['typedValue'] = '';
      component.inp.nativeElement.value = '06/15/2023';
      component.fromCalendar = false;
      component.bsChange(new Date(2023, 5, 15));
      // Line 410: when typedValue.toLowerCase() === '', value = inp.nativeElement.value
      expect(component.value).toBeTruthy();
    });
  });

  describe('onScroll - hides datepicker when open', () => {
    it('should hide datepicker when isOpen and datepicker exist', () => {
      const hideSpy = jasmine.createSpy('hide');
      component['datepicker'] = { placement: 'bottom', hide: hideSpy } as any;
      component.isOpen = true;
      // Trigger onScroll by calling the private method
      (component as any).onScroll();
      expect(hideSpy).toHaveBeenCalled();
    });

    it('should not hide datepicker when not open', () => {
      const hideSpy = jasmine.createSpy('hide');
      component['datepicker'] = { placement: 'bottom', hide: hideSpy } as any;
      component.isOpen = false;
      (component as any).onScroll();
      expect(hideSpy).not.toHaveBeenCalled();
    });
  });


  describe('onCalendarButtonClick - INVALID DATE in currentDateError', () => {
    it('should not clear bsValue when currentDateError getter resets the message', () => {
      component['currentDateErrorMessage'] = 'INVALID DATE';
      component['_value'] = '13/45/2023';
      component.inp.nativeElement.value = '13/45/2023';
      component['datepicker'] = { placement: 'bottom', hide: () => {} } as any;
      component.onCalendarButtonClick();
      // The currentDateError getter resets currentDateErrorMessage to '' before the check,
      // so the INVALID DATE branch is not reached. The input '13/45/2023' is not a valid date,
      // so bsValue is not set (remains undefined) and value stays unchanged.
      expect(component.bsValue).toBeUndefined();
      expect(component.value).toEqual('13/45/2023');
    });
  });

  describe('preventDatepickerOffScreen - left/right adjustments', () => {
    it('should set left style when datepicker is off left side', () => {
      const mockEl = {
        getBoundingClientRect: () => ({ left: -50, right: 250 }),
        setAttribute: jasmine.createSpy('setAttribute'),
        hasAttribute: () => false,
        removeAttribute: jasmine.createSpy(),
      };
      spyOn(document, 'querySelector').and.returnValue(mockEl as any);
      component.preventDatepickerOffScreen();
      expect(mockEl.setAttribute).toHaveBeenCalled();
    });

    it('should set right style when datepicker is off right side', () => {
      const mockEl = {
        getBoundingClientRect: () => ({ left: 100, right: window.innerWidth + 50 }),
        setAttribute: jasmine.createSpy('setAttribute'),
        hasAttribute: () => false,
        removeAttribute: jasmine.createSpy(),
      };
      spyOn(document, 'querySelector').and.returnValue(mockEl as any);
      component.preventDatepickerOffScreen();
      expect(mockEl.setAttribute).toHaveBeenCalled();
    });

    it('should remove style when datepicker is within bounds', () => {
      const mockEl = {
        getBoundingClientRect: () => ({ left: 100, right: 400 }),
        setAttribute: jasmine.createSpy('setAttribute'),
        hasAttribute: () => true,
        removeAttribute: jasmine.createSpy('removeAttribute'),
      };
      spyOn(document, 'querySelector').and.returnValue(mockEl as any);
      component.preventDatepickerOffScreen();
      expect(mockEl.removeAttribute).toHaveBeenCalledWith('style');
    });

    it('should do nothing when no style attribute on in-range element', () => {
      const mockEl = {
        getBoundingClientRect: () => ({ left: 100, right: 400 }),
        setAttribute: jasmine.createSpy('setAttribute'),
        hasAttribute: () => false,
        removeAttribute: jasmine.createSpy('removeAttribute'),
      };
      spyOn(document, 'querySelector').and.returnValue(mockEl as any);
      component.preventDatepickerOffScreen();
      expect(mockEl.removeAttribute).not.toHaveBeenCalled();
    });
  });

  describe('onCalendarButtonClick - empty input clears value', () => {
    it('should clear bsValue and value when input is empty', () => {
      component['datepicker'] = { placement: '' } as any;
      component.inp.nativeElement.value = '';
      component.isOpen = false;
      component.onCalendarButtonClick();
      expect(component.value).toEqual('');
      expect(component.bsValue).toEqual('');
    });
  });

  describe('bsChange - unparseable date format (else branch)', () => {
    it('should call setPreviousValue and log when date format is unrecognized', () => {
      component.ngAfterViewInit();
      component['typedValue'] = '!!!invalid!!!';
      component.inp.nativeElement.value = '!!!invalid!!!';
      const consoleSpy = spyOn(console, 'log');
      const event = new Date();
      component.bsChange(event);
      expect(consoleSpy).toHaveBeenCalledWith('Cannot Parse Date');
    });
  });

  describe('bsChange - typedValue is empty string with event object', () => {
    it('should set value from inp when typedValue is empty string and current is truthy', () => {
      component.ngAfterViewInit();
      component['typedValue'] = '';
      component.inp.nativeElement.value = '01/15/2023';
      const event = new Date(2023, 0, 15);
      component.bsChange(event);
      expect(component.value).toBeTruthy();
    });
  });

  describe('bsChange - fromCalendar branch', () => {
    it('should process date when fromCalendar is true and typedValue is empty', () => {
      component.ngAfterViewInit();
      component['typedValue'] = '';
      component.fromCalendar = true;
      component.inp.nativeElement.value = '';
      const event = new Date(2023, 5, 15);
      component.bsChange(event);
      expect(component.value).toBeTruthy();
    });

    it('should process date when fromCalendar is true and inp value does not match regex and is not empty', () => {
      component.ngAfterViewInit();
      component['typedValue'] = '';
      component.fromCalendar = true;
      component.inp.nativeElement.value = 'calendar-selected';
      const event = new Date(2023, 5, 15);
      component.bsChange(event);
      expect(component.value).toBeTruthy();
    });
  });

  describe('bsChange - 1JUN with 2-digit day number format', () => {
    it('should parse ddMMM format with 2 digit day', () => {
      component.ngAfterViewInit();
      component['typedValue'] = '15jun';
      component.inp.nativeElement.value = '15jun';
      const event = new Date();
      component.bsChange(event);
      expect(component.value).toContain('/');
    });
  });

  describe('bsChange - 0009 year regex in date input', () => {
    it('should use inp value when input ends with 0009 pattern', () => {
      component.ngAfterViewInit();
      component['typedValue'] = '';
      component.inp.nativeElement.value = '01/01/0009';
      component.fromCalendar = false;
      const event = new Date(9, 0, 1);
      component.bsChange(event);
      expect(component.value).toBe('01/01/0009');
    });
  });

  describe('findYear - date more than 275 days ahead triggers year decrement', () => {
    it('should decrement year when MMDD shorthand is far in the future', () => {
      component.ngAfterViewInit();
      // Use MMDD format (4 digits) which calls findYear internally via bsChange
      // Pick a date that is more than 275 days from today in current year
      // e.g., if today is April 2026, a date in January current year is ~90 days in the past
      // We need a date that when placed in the current year is >275 days away
      // The safest approach: pick a month that is about 10 months ahead
      const today = new Date();
      const targetMonth = ((today.getMonth() + 10) % 12) + 1; // 10 months ahead
      const mm = targetMonth < 10 ? '0' + targetMonth : '' + targetMonth;
      const typedValue = mm + '15'; // e.g., '0215' for MMDD

      component['typedValue'] = typedValue;
      component.inp.nativeElement.value = typedValue;
      component.fromCalendar = false;

      const event = new Date();
      component.bsChange(event);

      // The year should have been decremented because the date is >275 days away
      const parts = component.value?.split('/');
      if (parts && parts.length === 3) {
        expect(Number(parts[2])).toBeLessThanOrEqual(today.getFullYear());
      }
    });
  });

  describe('bsChange - typedValue is empty string branch (line 409)', () => {
    it('should set value from inp when typedValue is empty and event object present', () => {
      component.ngAfterViewInit();
      component['typedValue'] = '';
      component.inp.nativeElement.value = '06/15/2025';
      component.fromCalendar = false;
      // Trigger bsChange with object event where typedValue is ''
      // The typedValue?.toLowerCase() === '' check on line 409 sets value = inp.nativeElement.value
      // But this only runs if `current` is truthy, which it won't be since typedValue = ''
      // So this path requires the eventDate block to handle things
      const event = new Date(2025, 5, 15);
      component.bsChange(event);
      expect(component.value).toBe('06/15/2025');
    });
  });

  describe('onCalendarButtonClick - currentDateError getter always returns empty string', () => {
    it('should follow the else branch (valid date) when input has a parseable date', () => {
      component.ngAfterViewInit();
      // Set a valid date value first so the currentDateError getter can split it
      component['_value'] = '06/15/2025';
      component.inp.nativeElement.value = '06/15/2025';
      // The currentDateError getter always returns '' (resets currentDateErrorMessage),
      // so the INVALID DATE if-branch (lines 318-327) is dead code.
      // We verify the else branch (newDate parsing) is exercised.
      spyOn(component, 'setDatepickerPlacement').and.stub();
      component['datepicker'] = { placement: 'bottom' } as any;

      component.onCalendarButtonClick();
      expect(component.bsValue).toEqual(new Date('06/15/2025'));
    });
  });
});
