import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { PasswordComponent } from './password.component';

xdescribe('PasswordComponent', () => {
  let component: PasswordComponent;
  let fixture: ComponentFixture<PasswordComponent>;

  beforeEach(async() => {
    await TestBed.configureTestingModule({
      declarations: [PasswordComponent],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(PasswordComponent);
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

  it('onChange', () => {
    const ce = { srcElement: component.inp.nativeElement };
    component.onChange(ce);
    expect(component).toBeTruthy();
  });
});
