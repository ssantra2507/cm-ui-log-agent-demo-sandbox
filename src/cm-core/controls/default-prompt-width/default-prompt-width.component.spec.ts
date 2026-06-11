import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DefaultPromptWidthComponent } from './default-prompt-width.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';

describe('DefaultPromptWidthComponent', () => {
  let component: DefaultPromptWidthComponent;
  let fixture: ComponentFixture<DefaultPromptWidthComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [DefaultPromptWidthComponent],
      imports: [ReactiveFormsModule],
      providers: [CMValidators],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(DefaultPromptWidthComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should create form with defaultPromptWidth control', () => {
      expect(component.form).toBeTruthy();
      expect(component.form.get('defaultPromptWidth')).toBeTruthy();
    });

    it('should set default value of 120', () => {
      expect(component.form.get('defaultPromptWidth').value).toEqual(120);
    });
  });

  describe('defaultPromptWidth getter', () => {
    it('should return the defaultPromptWidth form control', () => {
      const control = component.defaultPromptWidth;
      expect(control).toBeTruthy();
      expect(control.value).toEqual(120);
    });

    it('should return undefined when form is null', () => {
      component.form = null;
      expect(component.defaultPromptWidth).toBeUndefined();
    });
  });

  describe('form validation', () => {
    it('should be valid with default value (120)', () => {
      expect(component.form.valid).toBeTruthy();
    });

    it('should be invalid when empty', () => {
      component.form.get('defaultPromptWidth').setValue('');
      expect(component.form.valid).toBeFalsy();
    });

    it('should be invalid for 0', () => {
      component.form.get('defaultPromptWidth').setValue(0);
      expect(component.form.valid).toBeFalsy();
    });

    it('should be invalid for negative numbers', () => {
      component.form.get('defaultPromptWidth').setValue(-1);
      expect(component.form.valid).toBeFalsy();
    });

    it('should be valid for 1', () => {
      component.form.get('defaultPromptWidth').setValue(1);
      expect(component.form.valid).toBeTruthy();
    });

    it('should be valid for 999', () => {
      component.form.get('defaultPromptWidth').setValue(999);
      expect(component.form.valid).toBeTruthy();
    });

    it('should be invalid for 1000', () => {
      component.form.get('defaultPromptWidth').setValue(1000);
      expect(component.form.valid).toBeFalsy();
    });

    it('should be invalid for non-numeric pattern', () => {
      component.form.get('defaultPromptWidth').setValue('abc');
      expect(component.form.valid).toBeFalsy();
    });
  });

  describe('defaultValue', () => {
    it('should have default value of 120', () => {
      expect(component.defaultValue).toEqual(120);
    });
  });

  describe('constantRDE', () => {
    it('should be defined', () => {
      expect(component.constantRDE).toBeDefined();
    });
  });
});
