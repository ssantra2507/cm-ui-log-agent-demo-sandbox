import { async, ComponentFixture, fakeAsync, flush, TestBed } from '@angular/core/testing';
import { ToastrModule } from 'ngx-toastr';
import { DateComponent } from './date.component';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { DatePipe } from '@angular/common';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { BsDatepickerConfig, BsDatepickerDirective } from 'ngx-bootstrap/datepicker';
import { DeviceDetectorService } from 'ngx-device-detector';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';

xdescribe('DateComponent', () => {
  let component: DateComponent;
  let fixture: ComponentFixture<DateComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [DateComponent],
      imports: [
        BrowserAnimationsModule,
        BsDatepickerModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        TooltipModule.forRoot(),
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

  /* General Component Tests */
  it('disable', () => {
    component.setDisabledState(true);
    expect(component.disabled).toBeTruthy();
  });

  it('focus', () => {
    const e = new Event('focus');
    component.onFocus(e);
    expect(component).toBeTruthy();
  });

  it('registerOnTouched', () => {
    const f = () => {};
    component.registerOnTouched(f);
    expect(component).toBeTruthy();
  });

  it('writeValue', () => {
    component.writeValue('10:23 AM');
    expect(component.value).toEqual('10:23 AM');
  });

  it('registerOnChange', () => {
    const f = () => {};
    component.registerOnChange(f);
    expect(component).toBeTruthy();
  });

  it('readonly', () => {
    component.readonly = true;
    expect(component.readonly).toBeTruthy();
    component.readonly = false;
    expect(component.readonly).toBeFalsy();
  });

  it('disabled', () => {
    component.disabled = true;
    expect(component.disabled).toBeTruthy();
    component.disabled = false;
    expect(component.disabled).toBeFalsy();
  });

  it('id', () => {
    component.id = 'timetest';
    expect(component.id).toEqual('timetest');
  });

  it('cmclass', () => {
    component.cmclass = 'timetest';
    expect(component.cmclass).toEqual('timetest');
  });

  it('placeholder', () => {
    component.placeholder = 'Enter Time';
    expect(component.placeholder).toEqual('Enter Time');
  });

  it('onChange', () => {
    const ce = { srcElement: component.inp.nativeElement };
    component.onChange(ce);
    expect(component).toBeTruthy();
  });

  xdescribe('DateComponent - onKeyPress Tests', () => {
    it('event null test', fakeAsync(() => {
      component.fromCalendar = true;
      component.isOpen = true;
      fixture.detectChanges();
      component.onKeyPress(null);
      expect(component.fromCalendar).toEqual(false);
      expect(component.isOpen).toEqual(true);
      flush();
    }));
    it('event undefined test', () => {
      component.fromCalendar = true;
      component.isOpen = true;
      component.onKeyPress(undefined);
      expect(component.fromCalendar).toEqual(false);
      expect(component.isOpen).toEqual(true);
    });
    it('event code null test', () => {
      component.fromCalendar = true;
      component.isOpen = true;
      const event = { code: null };
      component.onKeyPress(event);
      expect(component.fromCalendar).toEqual(false);
      expect(component.isOpen).toEqual(true);
    });
    it('event code undefined test', () => {
      component.fromCalendar = true;
      component.isOpen = true;
      const event = { code: undefined };
      component.onKeyPress(event);
      expect(component.fromCalendar).toEqual(false);
      expect(component.isOpen).toEqual(true);
    });
    it('event code empty test', () => {
      component.fromCalendar = true;
      component.isOpen = true;
      const event = { code: '' };
      component.onKeyPress(event);
      expect(component.fromCalendar).toEqual(false);
      expect(component.isOpen).toEqual(true);
    });
    it('event code Tab test', () => {
      component.fromCalendar = true;
      component.isOpen = true;
      const event = { code: 'Tab' };
      component.onKeyPress(event);
      expect(component.fromCalendar).toEqual(false);
      expect(component.isOpen).toEqual(false);
    });
    it('event code Backspace no match test', () => {
      component.fromCalendar = true;
      component.isOpen = true;
      component.value = 'test';
      component.inp = { nativeElement: { value: 'abc' } };
      const event = { code: 'Backspace' };
      component.onKeyPress(event);
      expect(component.fromCalendar).toEqual(false);
      expect(component.isOpen).toEqual(true);
      expect(component.value).toEqual('test');
    });
    it('event code Backspace match length 1 test', () => {
      component.fromCalendar = true;
      component.isOpen = true;
      component.value = 'test';
      component.inp = { nativeElement: { value: 'a' } };
      const event = { code: 'Backspace' };
      component.onKeyPress(event);
      expect(component.fromCalendar).toEqual(false);
      expect(component.isOpen).toEqual(true);
      expect(component.value).toEqual('');
    });
  });
});
