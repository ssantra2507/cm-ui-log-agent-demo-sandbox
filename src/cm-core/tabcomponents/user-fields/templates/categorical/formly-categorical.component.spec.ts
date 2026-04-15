import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { FormlyCategoricalComponent } from './formly-categorical.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormlyModule, FormlyFieldConfig } from '@ngx-formly/core';

describe('FormlyCategoricalComponent', () => {
  let component: FormlyCategoricalComponent;
  let fixture: ComponentFixture<FormlyCategoricalComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [FormlyCategoricalComponent],
      imports: [ReactiveFormsModule, FormlyModule.forRoot()],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(FormlyCategoricalComponent, { set: { template: '<div></div>' } })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(FormlyCategoricalComponent);
    component = fixture.componentInstance;

    component.field = {
      key: 'testCategorical',
      formControl: new FormControl(''),
      templateOptions: {
        label: 'Test Categorical',
        required: false,
      },
      data: {
        fieldID: 'testCategorical',
        fieldType: 'Categorical',
        fieldWidth: '120px',
        promptWidth: 'col-2',
        field: { Column: 0 },
      },
    } as FormlyFieldConfig;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should extend FormlyBaseComponent', () => {
    expect(component.fieldID).toBe('testCategorical');
  });

  it('should have fieldData from field.data', () => {
    expect(component.fieldData).toBeDefined();
    expect(component.fieldData.fieldType).toBe('Categorical');
  });

  describe('onChange', () => {
    it('should call fieldData.onChange when defined', () => {
      const onChangeSpy = jasmine.createSpy('onChange');
      (component.field as any).data.onChange = onChangeSpy;
      component.onChange();
      expect(onChangeSpy).toHaveBeenCalledWith('testCategorical');
    });

    it('should not throw when fieldData.onChange is not defined', () => {
      (component.field as any).data.onChange = undefined;
      expect(() => component.onChange()).not.toThrow();
    });
  });

  describe('getFieldWidthValue', () => {
    it('should return auto when inGrid is true', () => {
      const fieldData = { ...component.fieldData, inGrid: true } as any;
      expect(component.getFieldWidthValue(fieldData)).toBe('auto');
    });

    it('should return default width when fieldWidthDefined is less than default', () => {
      const fieldData = { fieldType: 'Categorical', fieldWidth: '50px', field: { Column: 0 } } as any;
      expect(component.getFieldWidthValue(fieldData)).toBe('120px');
    });

    it('should return fieldWidth when it exceeds default', () => {
      const fieldData = { fieldType: 'Categorical', fieldWidth: '200px', field: { Column: 0 } } as any;
      expect(component.getFieldWidthValue(fieldData)).toBe('200px');
    });
  });

  describe('ngOnDestroy', () => {
    it('should unsubscribe subSink', () => {
      const spy = spyOn((component as any).subSink, 'unsubscribe');
      component.ngOnDestroy();
      expect(spy).toHaveBeenCalled();
    });
  });
});
