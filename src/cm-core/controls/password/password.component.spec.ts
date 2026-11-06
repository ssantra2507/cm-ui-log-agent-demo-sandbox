import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { PasswordComponent } from './password.component';

@Component({
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Eager,
  template: '<cm-password [(ngModel)]="val"></cm-password>',
})
class TestHostComponent {
  val = '';
}

describe('PasswordComponent', () => {
  let component: PasswordComponent;
  let fixture: ComponentFixture<PasswordComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FormsModule],
      declarations: [PasswordComponent, TestHostComponent],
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

  describe('ControlValueAccessor', () => {
    it('setDisabledState should set disabled to true', () => {
      component.setDisabledState(true);
      expect(component.disabled).toBeTruthy();
    });

    it('setDisabledState should set disabled to false', () => {
      component.setDisabledState(true);
      component.setDisabledState(false);
      expect(component.disabled).toBeFalsy();
    });

    it('writeValue should set value when defined', () => {
      component.writeValue('password123');
      expect(component.value).toEqual('password123');
    });

    it('writeValue should not set value when undefined', () => {
      component.writeValue('existing');
      component.writeValue(undefined);
      expect(component.value).toEqual('existing');
    });

    it('registerOnChange should register the function', () => {
      const fn = jasmine.createSpy('changeFn');
      component.registerOnChange(fn);
      component.value = 'test';
      expect(fn).toHaveBeenCalledWith('test');
    });

    it('registerOnTouched should register the function', () => {
      const fn = jasmine.createSpy('touchedFn');
      component.registerOnTouched(fn);
      component.value = 'test';
      expect(fn).toHaveBeenCalled();
    });
  });

  describe('value getter/setter', () => {
    it('should get the value', () => {
      component.value = 'test';
      expect(component.value).toEqual('test');
    });

    it('should call onChangeFn and onTouchedFn when value is set', () => {
      const changeFn = jasmine.createSpy('changeFn');
      const touchedFn = jasmine.createSpy('touchedFn');
      component.registerOnChange(changeFn);
      component.registerOnTouched(touchedFn);
      component.value = 'new password';
      expect(changeFn).toHaveBeenCalledWith('new password');
      expect(touchedFn).toHaveBeenCalled();
    });
  });

  describe('onChange', () => {
    it('should set value from event srcElement', () => {
      const ce = { srcElement: component.inp.nativeElement };
      component.inp.nativeElement.value = 'typed-password';
      component.onChange(ce);
      expect(component.value).toEqual('typed-password');
    });
  });

  describe('clear', () => {
    it('should clear value when not readonly', () => {
      component.value = 'password';
      component.clear();
      expect(component.value).toBeNull();
    });

    it('should not clear value when readonly', () => {
      component.readonly = true;
      component.value = 'password';
      component.clear();
      expect(component.value).toEqual('password');
    });
  });

  describe('readonly', () => {
    it('should set and get readonly', () => {
      component.readonly = true;
      expect(component.readonly).toBeTruthy();
      component.readonly = false;
      expect(component.readonly).toBeFalsy();
    });
  });

  describe('disabled', () => {
    it('should set and get disabled', () => {
      component.disabled = true;
      expect(component.disabled).toBeTruthy();
      component.disabled = false;
      expect(component.disabled).toBeFalsy();
    });
  });

  describe('id', () => {
    it('should set and get id', () => {
      component.id = 'pwdField';
      expect(component.id).toEqual('pwdField');
    });
  });

  describe('cmclass', () => {
    it('should set and get cmclass', () => {
      component.cmclass = 'custom-class';
      expect(component.cmclass).toEqual('custom-class');
    });
  });

  describe('placeholder', () => {
    it('should set and get placeholder', () => {
      component.placeholder = 'Enter password';
      expect(component.placeholder).toEqual('Enter password');
    });
  });

  describe('NG_VALUE_ACCESSOR forwardRef', () => {
    it('should resolve PasswordComponent as a NG_VALUE_ACCESSOR provider when used with ngModel', () => {
      const hostFixture = TestBed.createComponent(TestHostComponent);
      hostFixture.detectChanges();
      const passwordEl = hostFixture.debugElement.children[0];
      expect(passwordEl.componentInstance).toBeInstanceOf(PasswordComponent);
    });
  });
});
