import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { TextareaCharacterCountComponent } from './textarea-character-count.component';
import { ReactiveFormsModule, FormBuilder, AbstractControl, Validators } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CoreService } from 'projects/cm-midas-api';
import { BsModalService } from 'ngx-bootstrap/modal';
import { RulesService } from 'src/cm-services/core/rules.service';
import { Utilities } from 'src/cm-core/classes/utilities';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BehaviorSubject, Subject } from 'rxjs';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';

describe('TextareaCharacterCountComponent', () => {
  let component: TextareaCharacterCountComponent;
  let fixture: ComponentFixture<TextareaCharacterCountComponent>;
  let formBuilder: FormBuilder;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [TextareaCharacterCountComponent],
      imports: [ReactiveFormsModule, HttpClientTestingModule],
      providers: [BsModalService, CMValidators, CoreService, Utilities],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(TextareaCharacterCountComponent);
    component = fixture.componentInstance;
    formBuilder = TestBed.inject(FormBuilder);
    component.commentForm = formBuilder.group({
      NewComment: '',
    });
    component['maxlen'] = 10;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ControlValueAccessor', () => {
    it('writeValue should set value', () => {
      component.writeValue('test');
      expect(component.value).toEqual('test');
    });

    it('writeValue with undefined should not set value', () => {
      component.writeValue(undefined);
      expect(component.value).toBeNull();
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

    it('setDisabledState should set disabled', () => {
      component.setDisabledState(true);
      expect(component.disabled).toBeTruthy();
      component.setDisabledState(false);
      expect(component.disabled).toBeFalsy();
    });
  });

  describe('value setter', () => {
    it('should set value and call onChangeFn when dirty and values differ', () => {
      const newCommentControl = component.commentForm.get('NewComment');
      newCommentControl.markAsDirty();
      component.isFocused = false;
      const onChangeFnSpy = spyOn(component, 'onChangeFn');
      const changedEmitSpy = spyOn(component['changed'], 'emit');
      const cdRefDetectChangesSpy = spyOn(component['cdRef'], 'detectChanges');
      const createArraySpy = spyOn(component, 'createArray');
      const onTouchedFnSpy = spyOn(component, 'onTouchedFn');
      component.value = 'New Value';
      expect(component.value).toBe('New Value');
      expect(onChangeFnSpy).toHaveBeenCalledWith('New Value');
      expect(changedEmitSpy).toHaveBeenCalledWith('New Value');
      expect(cdRefDetectChangesSpy).toHaveBeenCalled();
      expect(createArraySpy).toHaveBeenCalledWith('New Value');
      expect(onTouchedFnSpy).toHaveBeenCalled();
    });

    it('should not call onChangeFn when form is not dirty', () => {
      const onChangeFnSpy = spyOn(component, 'onChangeFn');
      component.value = 'test';
      expect(onChangeFnSpy).not.toHaveBeenCalled();
    });

    it('should not call detectChanges when focused', () => {
      component.commentForm.get('NewComment').markAsDirty();
      component.isFocused = true;
      const cdRefSpy = spyOn(component['cdRef'], 'detectChanges');
      component.value = 'test';
      expect(cdRefSpy).not.toHaveBeenCalled();
    });

    it('should not update if value is the same', () => {
      component['_value'] = 'same';
      const createArraySpy = spyOn(component, 'createArray');
      component.value = 'same';
      // createArray should still be called (only the change/emit block is skipped)
      expect(createArraySpy).toHaveBeenCalled();
    });

    it('should always call onTouchedFn', () => {
      const touchedSpy = spyOn(component, 'onTouchedFn');
      component.value = 'test';
      expect(touchedSpy).toHaveBeenCalled();
    });
  });

  describe('onChange', () => {
    it('should update value from event', () => {
      const mockEvent = { srcElement: { value: 'testValue' } };
      component['onChange'](mockEvent);
      expect(component.value).toBe('testValue');
    });
  });

  describe('updateModelOnSpellCorrection', () => {
    it('should update NewComment when ID starts with newComment_', () => {
      const textareaElement = document.createElement('textarea');
      textareaElement.id = 'newComment_test';
      textareaElement.value = 'Corrected Value';
      component['updateModelOnSpellCorrection'](textareaElement);
      expect(component.commentForm.get('NewComment').value).toBe('Corrected Value');
    });

    it('should not update when ID does not start with newComment_', () => {
      const textareaElement = document.createElement('textarea');
      textareaElement.id = 'other_test';
      textareaElement.value = 'Value';
      component.commentForm.get('NewComment').setValue('original');
      component['updateModelOnSpellCorrection'](textareaElement);
      expect(component.commentForm.get('NewComment').value).toBe('original');
    });
  });

  describe('onFocus', () => {
    it('should emit onfocus and set isFocused', () => {
      const emitSpy = spyOn(component['onfocus'], 'emit');
      const event = { type: 'focus' };
      component.onFocus(event);
      expect(emitSpy).toHaveBeenCalledWith(event as any);
      expect(component.isFocused).toBeTruthy();
    });
  });

  describe('onBlur', () => {
    it('should emit onblur and clear isFocused', () => {
      const emitSpy = spyOn(component['onblur'], 'emit');
      const event = { type: 'blur' };
      component.onBlur(event);
      expect(emitSpy).toHaveBeenCalledWith(event as any);
      expect(component.isFocused).toBeFalsy();
    });
  });

  describe('createArray', () => {
    it('should set NewComment value', () => {
      component.createArray('hello');
      expect(component.commentForm.get('NewComment').value).toEqual('hello');
    });

    it('should call viewDataCharcount when viewTextArea is true', () => {
      component['viewTextArea'] = true;
      spyOn(component, 'viewDataCharcount');
      component.createArray('test');
      expect(component.viewDataCharcount).toHaveBeenCalled();
    });

    it('should not call viewDataCharcount when viewTextArea is false', () => {
      component['viewTextArea'] = false;
      spyOn(component, 'viewDataCharcount');
      component.createArray('test');
      expect(component.viewDataCharcount).not.toHaveBeenCalled();
    });
  });

  describe('updateValues', () => {
    it('should update value from NewComment', () => {
      component.commentForm.get('NewComment').setValue('Updated');
      component['updateValues']();
      expect(component.value).toBe('Updated');
    });

    it('should not update when NewComment control does not exist', () => {
      component.commentForm.removeControl('NewComment');
      component['updateValues']();
      expect(component.value).toBeNull();
    });
  });

  describe('onKeyUp', () => {
    it('should emit changed event', () => {
      spyOn(component['changed'], 'emit');
      component.onKeyUp();
      expect(component['changed'].emit).toHaveBeenCalled();
    });

    it('should emit validated event after delay', fakeAsync(() => {
      spyOn(component.validated, 'emit');
      component.onKeyUp();
      tick(20);
      expect(component.validated.emit).toHaveBeenCalledWith(true);
    }));
  });

  describe('onValueChange', () => {
    it('should not modify NewComment if length is less than maxlen', () => {
      component.commentForm.get('NewComment').setValue('short');
      component.onValueChange();
      expect(component.commentForm.get('NewComment').value).toBe('short');
    });

    it('should truncate NewComment to maxlen characters', () => {
      component.commentForm.get('NewComment').setValue('This is a long comment that exceeds maxlen');
      component.onValueChange();
      const value = component.commentForm.get('NewComment').value.trim();
      expect(value.length).toBeLessThanOrEqual(10);
    });

    it('should not modify NewComment if empty', () => {
      component.commentForm.get('NewComment').setValue('');
      component.onValueChange();
      expect(component.commentForm.get('NewComment').value).toBe('');
    });
  });

  describe('viewDataCharcount', () => {
    it('should call onValueChange and emit updateCharCount', () => {
      spyOn(component, 'onValueChange');
      spyOn(component.updateCharCount, 'emit');
      component.commentForm.get('NewComment').setValue('hello');
      component.viewDataCharcount();
      expect(component.onValueChange).toHaveBeenCalled();
      expect(component.updateCharCount.emit).toHaveBeenCalledWith('5/10 characters');
    });
  });

  describe('validationError', () => {
    it('should return error message for required field', () => {
      const formGroup = formBuilder.group({
        requiredField: ['', Validators.required],
      });
      const field = formGroup.get('requiredField') as AbstractControl;
      const result = component.validationError(field, 'Required Field');
      expect(result).toBe('Required');
    });

    it('should return empty string for valid field', () => {
      const formGroup = formBuilder.group({
        validField: ['validValue', Validators.required],
      });
      const field = formGroup.get('validField') as AbstractControl;
      const result = component.validationError(field, 'Valid Field');
      expect(result).toBe('');
    });

    it('should return empty string for untouched field', () => {
      const formGroup = formBuilder.group({
        untouchedField: [''],
      });
      const field = formGroup.get('untouchedField') as AbstractControl;
      const result = component.validationError(field, 'Untouched Field');
      expect(result).toBe('');
    });
  });

  describe('inquire', () => {
    it('should set and get inquire', () => {
      component.inquire = true;
      expect(component.inquire).toBeTruthy();
      component.inquire = false;
      expect(component.inquire).toBeFalsy();
    });
  });

  describe('ngOnInit commentTextArea subscription', () => {
    it('should call updateModelOnSpellCorrection when commentTextArea emits a matching textarea (lines 123-125)', () => {
      const commonProperties = TestBed.inject(CommonPropertiesService);
      const updateSpy = spyOn<any>(component, 'updateModelOnSpellCorrection');

      // Create a textarea element matching one in commentTextAreas
      const textareaEl = document.createElement('textarea');
      textareaEl.id = 'newComment_test';
      textareaEl.value = 'Spell corrected';

      // Mock commentTextAreas QueryList to contain an element with matching id
      (component as any).commentTextAreas = [{ nativeElement: textareaEl }];

      // Emit through the commonProperties subject
      commonProperties.setCommentTextArea(textareaEl);

      expect(updateSpy).toHaveBeenCalledWith(textareaEl);
    });

    it('should not call updateModelOnSpellCorrection when textarea id does not match', () => {
      const commonProperties = TestBed.inject(CommonPropertiesService);
      const updateSpy = spyOn<any>(component, 'updateModelOnSpellCorrection');

      const textareaEl = document.createElement('textarea');
      textareaEl.id = 'other_test';

      (component as any).commentTextAreas = [{ nativeElement: { id: 'newComment_abc' } }];

      commonProperties.setCommentTextArea(textareaEl);

      expect(updateSpy).not.toHaveBeenCalled();
    });
  });

  describe('ngOnDestroy', () => {
    it('should call subSink.unsubscribe', () => {
      spyOn(component['subSink'], 'unsubscribe');
      component.ngOnDestroy();
      expect(component['subSink'].unsubscribe).toHaveBeenCalled();
    });
  });

  describe('ngAfterViewInit', () => {
    it('should call super.ngAfterViewInit', () => {
      component.ngAfterViewInit();
      expect(component.hasBeenInitialized).toBeTruthy();
    });
  });

  describe('validationError with default fieldLabel', () => {
    it('should use default empty string for fieldLabel when not provided', () => {
      const formGroup = formBuilder.group({
        requiredField: ['', Validators.required],
      });
      const field = formGroup.get('requiredField') as AbstractControl;
      field.markAsTouched();
      const result = component.validationError(field);
      expect(result).toBeDefined();
    });
  });

  describe('commentRows and placeHolder', () => {
    it('should have default commentRows of 2', () => {
      expect(component.commentRows).toEqual(2);
    });

    it('should accept commentRows input', () => {
      component.commentRows = 5;
      expect(component.commentRows).toEqual(5);
    });

    it('should have default placeHolder as empty string', () => {
      expect(component.placeHolder).toEqual('');
    });

    it('should accept placeHolder input', () => {
      component.placeHolder = 'Type here';
      expect(component.placeHolder).toEqual('Type here');
    });
  });
});
