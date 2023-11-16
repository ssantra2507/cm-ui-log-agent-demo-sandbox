import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { ToastrModule } from 'ngx-toastr';
import { TimeComponent } from './time.component';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations'; // needed for toast to work in unit tests.
import { TooltipModule } from 'ngx-bootstrap/tooltip';

xdescribe('TimeComponent', () => {
  let component: TimeComponent;
  let fixture: ComponentFixture<TimeComponent>;

  beforeEach(async() => {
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

  it('validateTime', () => {
    component.value = '12:00 AM';
    component.validateTime();
    expect(component.value).toEqual('12:00 AM');

    component.value = '0';
    component.validateTime();
    expect(component.value).toEqual('12:00 AM');

    component.value = '1';
    component.validateTime();
    expect(component.value).toEqual('1:00 AM');

    component.value = '13';
    component.validateTime();
    expect(component.value).toEqual('1:00 PM');

    component.value = '1023';
    component.validateTime();
    expect(component.value).toEqual('10:23 AM');

    component.value = '1023p';
    component.validateTime();
    expect(component.value).toEqual('10:23 PM');

    component.value = 'N';
    component.validateTime();
    expect(component.value).not.toEqual('');

    component.value = '123';
    component.validateTime();
    expect(component.value).toEqual('1:23 AM');

    component.value = '12';
    component.validateTime();
    expect(component.value).toEqual('12:00 PM');

    component.value = '-1:00 x';
    component.validateTime();
    expect(component.value).toEqual('-1:00 x');

    component.value = '12:99 PM';
    component.validateTime();
    expect(component.value).toEqual('12:99 PM');
  });

  /* General Component Tests */
  it('disable', () => {
    component.setDisabledState(true);
    expect(component.disabled).toBeTruthy();
  });

  it('blur', () => {
    const e = new Event('blur');
    component.onBlur(e);
    expect(component).toBeTruthy();
  });

  it('focus', () => {
    const e = new Event('focus');
    component.onFocus(e);
    expect(component).toBeTruthy();
  });

  it('clear', () => {
    component.value = '10:23 AM';
    component.clear();
    expect(component.value).toBeNull();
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

  it('autofocus', () => {
    component.autofocus = 'true';
    expect(component.autofocus).toEqual('true');
  });

  it('afterViewInit', () => {
    component.autofocus = 'true';
    component.ngAfterViewInit();
    expect(component.value).toBeNull();
  });

  it('onChange', () => {
    const ce = { srcElement: component.inp.nativeElement };
    component.onChange(ce);
    expect(component).toBeTruthy();
  });
});
