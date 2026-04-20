import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormlyCheckboxComponent } from './formly-checkbox.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormlyModule, FormlyFieldConfig } from '@ngx-formly/core';

describe('FormlyCheckboxComponent', () => {
  let component: FormlyCheckboxComponent;
  let fixture: ComponentFixture<FormlyCheckboxComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [FormlyCheckboxComponent],
      imports: [ReactiveFormsModule, FormlyModule.forRoot()],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(FormlyCheckboxComponent, { set: { template: '<div></div>' } })
      .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FormlyCheckboxComponent);
    component = fixture.componentInstance;

    component.field = {
      key: 'testCheckbox',
      formControl: new FormControl(false),
      templateOptions: {
        label: 'Test Checkbox',
        required: false,
      },
      data: {
        fieldID: 'testCheckbox',
        fieldType: 'CheckBox',
        fieldWidth: '100px',
        promptWidth: 'col-2',
        field: { Column: 0 },
      },
    } as FormlyFieldConfig;
  });

  afterEach(() => {
    component.ngOnDestroy();
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should have defaultOptions with indeterminate true and hideLabel true', () => {
    expect(component.defaultOptions.templateOptions.indeterminate).toBeTrue();
    expect(component.defaultOptions.templateOptions.hideLabel).toBeTrue();
  });

  describe('ngOnInit', () => {
    it('should set gridName to empty string when not inGrid', () => {
      component.ngOnInit();
      expect(component.gridName).toBe('');
    });

    it('should set gridName to parentFieldID when inGrid is true', () => {
      (component.field as any).data.inGrid = true;
      (component.field as any).data.parentFieldID = 'parentGrid';
      component.ngOnInit();
      expect(component.gridName).toBe('parentGrid');
    });

    it('should subscribe to formControl valueChanges', () => {
      component.ngOnInit();
      expect((component as any).valueChangesSub).toBeDefined();
    });

    it('should call onChange when formControl value changes programmatically', () => {
      const onChangeSpy = jasmine.createSpy('onChange');
      (component.field as any).data.onChange = onChangeSpy;
      component.ngOnInit();
      component.formControl.setValue(true);
      expect(onChangeSpy).toHaveBeenCalled();
    });
  });

  describe('ngOnDestroy', () => {
    it('should unsubscribe valueChangesSub', () => {
      component.ngOnInit();
      const spy = spyOn((component as any).valueChangesSub, 'unsubscribe');
      component.ngOnDestroy();
      expect(spy).toHaveBeenCalled();
    });

    it('should not throw when valueChangesSub is undefined', () => {
      (component as any).valueChangesSub = undefined;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  describe('onChange', () => {
    it('should call fieldData.onChange with field.key and gridName when onChange is defined', () => {
      const onChangeSpy = jasmine.createSpy('onChange');
      (component.field as any).data.onChange = onChangeSpy;
      component.gridName = 'myGrid';
      component.onChange();
      expect(onChangeSpy).toHaveBeenCalledWith('testCheckbox', 'myGrid');
    });

    it('should not throw when fieldData.onChange is not defined', () => {
      (component.field as any).data.onChange = undefined;
      expect(() => component.onChange()).not.toThrow();
    });

    it('should pass empty gridName when not in grid', () => {
      const onChangeSpy = jasmine.createSpy('onChange');
      (component.field as any).data.onChange = onChangeSpy;
      component.gridName = '';
      component.onChange();
      expect(onChangeSpy).toHaveBeenCalledWith('testCheckbox', '');
    });
  });
});
