import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, EventEmitter } from '@angular/core';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { UntypedFormControl, Validators } from '@angular/forms';
import { GridCommentComponent } from './gridcomment.component';
import { AuthenticationService } from 'src/cm-services/public-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { BaseFieldTypes } from 'projects/cm-midas-api';

describe('GridCommentComponent', () => {
  let component: GridCommentComponent;
  let fixture: ComponentFixture<GridCommentComponent>;
  let mockModalRef: jasmine.SpyObj<BsModalRef>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockAuthService: jasmine.SpyObj<AuthenticationService>;

  beforeEach(async () => {
    mockModalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    mockModalService = jasmine.createSpyObj('BsModalService', ['hide', 'getModalsCount']);
    mockModalService.getModalsCount.and.returnValue(0);
    mockAuthService = jasmine.createSpyObj('AuthenticationService', ['getUser']);

    await TestBed.configureTestingModule({
      declarations: [GridCommentComponent],
      providers: [
        { provide: BsModalRef, useValue: mockModalRef },
        { provide: BsModalService, useValue: mockModalService },
        { provide: AuthenticationService, useValue: mockAuthService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(GridCommentComponent);
    component = fixture.componentInstance;
    component.formControl = new UntypedFormControl('initial value');
    component.field = { key: 'testField' };
    component.fieldData = {};
    component.savedComment = new EventEmitter<boolean>();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should set initialValue from formControl', () => {
      component.ngOnInit();
      expect(component.initialValue).toBe('initial value');
    });

    it('should set fieldDataTypeProp from fieldData.field.Type', () => {
      component.fieldData = { field: { Type: BaseFieldTypes.Comments } };
      component.ngOnInit();
      expect(component.fieldDataTypeProp).toBe(BaseFieldTypes.Comments);
    });

    it('should handle null fieldData.field', () => {
      component.fieldData = {};
      component.ngOnInit();
      expect(component.fieldDataTypeProp).toBeUndefined();
    });
  });

  describe('close', () => {
    it('should reset formControl to initialValue and emit false', () => {
      component.ngOnInit();
      component.formControl.setValue('changed');
      const emitSpy = spyOn(component.savedComment, 'emit');

      component.close();

      expect(component.formControl.value).toBe('initial value');
      expect(emitSpy).toHaveBeenCalledWith(false);
      expect(mockModalRef.hide).toHaveBeenCalled();
    });

    it('should hide all open modals', () => {
      component.ngOnInit();
      mockModalService.getModalsCount.and.returnValue(2);

      component.close();

      expect(mockModalService.hide).toHaveBeenCalledWith(1);
      expect(mockModalService.hide).toHaveBeenCalledWith(2);
    });

    it('should handle zero open modals', () => {
      component.ngOnInit();
      mockModalService.getModalsCount.and.returnValue(0);

      component.close();

      expect(mockModalService.hide).not.toHaveBeenCalled();
    });
  });

  describe('save', () => {
    it('should emit true and hide when form is valid', () => {
      component.ngOnInit();
      const emitSpy = spyOn(component.savedComment, 'emit');

      component.save();

      expect(emitSpy).toHaveBeenCalledWith(true);
      expect(mockModalRef.hide).toHaveBeenCalled();
    });

    it('should not emit or hide when form is invalid', () => {
      component.formControl = new UntypedFormControl('', Validators.required);
      component.ngOnInit();
      component.formControl.setValue('');
      const emitSpy = spyOn(component.savedComment, 'emit');

      component.save();

      expect(emitSpy).not.toHaveBeenCalled();
      expect(mockModalRef.hide).not.toHaveBeenCalled();
    });

    it('should hide all open modals when valid', () => {
      component.ngOnInit();
      mockModalService.getModalsCount.and.returnValue(3);

      component.save();

      expect(mockModalService.hide).toHaveBeenCalledTimes(3);
    });
  });

  describe('checkSpelling', () => {
    it('should call refreshKeyotiControls on first call', () => {
      spyOn(Utilities, 'refreshKeyotiControls');
      component.checkSpelling();
      expect(Utilities.refreshKeyotiControls).toHaveBeenCalled();
      expect(component.spellCheckerInit).toBeTrue();
    });

    it('should not call refreshKeyotiControls on subsequent calls', () => {
      spyOn(Utilities, 'refreshKeyotiControls');
      component.spellCheckerInit = true;
      component.checkSpelling();
      expect(Utilities.refreshKeyotiControls).not.toHaveBeenCalled();
    });
  });

  describe('onChange', () => {
    it('should call fieldData.onChange when defined', () => {
      const onChangeSpy = jasmine.createSpy('onChange');
      component.fieldData = { onChange: onChangeSpy };
      component.field = { key: 'testKey' };

      component.onChange();

      expect(onChangeSpy).toHaveBeenCalledWith('testKey', '');
    });

    it('should pass parentFieldID when inGrid', () => {
      const onChangeSpy = jasmine.createSpy('onChange');
      component.fieldData = { onChange: onChangeSpy, inGrid: true, parentFieldID: 'parent1' };
      component.field = { key: 'testKey' };

      component.onChange();

      expect(onChangeSpy).toHaveBeenCalledWith('testKey', 'parent1');
    });

    it('should do nothing when fieldData.onChange is undefined', () => {
      component.fieldData = {};
      expect(() => component.onChange()).not.toThrow();
    });

    it('should do nothing when fieldData is null', () => {
      component.fieldData = null;
      expect(() => component.onChange()).not.toThrow();
    });
  });

  describe('getCSS', () => {
    it('should return secure comment CSS with invalid state', () => {
      const result = component.getCSS('INVALID', true, true);
      expect(result).toContain('comment');
      expect(result).toContain('form-icon-field-invalid');
    });

    it('should return secure comment CSS with valid state', () => {
      const result = component.getCSS('VALID', false, true);
      expect(result).toContain('comment');
      expect(result).toContain('form-icon-field');
      expect(result).not.toContain('form-icon-field-invalid');
    });

    it('should return non-secure CSS with invalid state', () => {
      const result = component.getCSS('INVALID', true, false);
      expect(result).toContain('form-icon-field-invalid');
      expect(result).toContain('h-300');
      expect(result).not.toContain('comment');
    });

    it('should return non-secure CSS with valid state', () => {
      const result = component.getCSS('VALID', false, false);
      expect(result).toContain('form-icon-field');
      expect(result).toContain('h-300');
      expect(result).not.toContain('form-icon-field-invalid');
    });

    it('should return valid CSS when INVALID but not dirty', () => {
      const result = component.getCSS('INVALID', false, false);
      expect(result).toContain('form-icon-field h-300');
    });
  });

  describe('onChanged', () => {
    it('should update form control validity', () => {
      const spy = spyOn(component.formControl, 'updateValueAndValidity');
      component.onChanged();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('onValidated', () => {
    it('should set isValid to true', () => {
      component.onValidated(true);
      expect(component.isValid).toBeTrue();
    });

    it('should set isValid to false', () => {
      component.onValidated(false);
      expect(component.isValid).toBeFalse();
    });
  });

  describe('default property values', () => {
    it('should have default title', () => {
      expect(component.title).toBe('Comments');
    });

    it('should have default subTitle', () => {
      expect(component.subTitle).toBe('');
    });

    it('should have default spellCheckerInit', () => {
      expect(component.spellCheckerInit).toBeFalse();
    });

    it('should have default isValid', () => {
      expect(component.isValid).toBeTrue();
    });

    it('should have default fieldDataTypeProp', () => {
      expect(component.fieldDataTypeProp).toBe(BaseFieldTypes.Comments);
    });
  });
});
