import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { TextComponent } from './text.component';
import { TooltipModule } from 'ngx-bootstrap/tooltip';

xdescribe('TextComponent', () => {
  let component: TextComponent;
  let fixture: ComponentFixture<TextComponent>;

  beforeEach(async() => {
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

  it('keyPress', () => {
    const e = new Event('keyup');
    component.onKeyUp(e);
    expect(component).toBeTruthy();
  });

  it('clear', () => {
    component.value = '10:23 AM';
    component.clear();
    expect(component.value).toEqual('');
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
