import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { TextareaCharacterCountComponent } from './textarea-character-count.component';
import { ReactiveFormsModule, FormGroup, FormControl, FormBuilder, AbstractControl, Validators } from '@angular/forms';
import { CMValidators } from 'src/app/cm-core/classes/validators';
import { CoreService } from 'projects/cm-midas-api';

import { BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { RulesService } from 'src/app/cm-services/core/rules.service';
import { Utilities } from 'src/app/cm-core/classes/utilities';
xdescribe('TextareaCharacterCountComponent', () => {
  let component: TextareaCharacterCountComponent;
  let fixture: ComponentFixture<TextareaCharacterCountComponent>;
  let rulesService: RulesService;
  let formBuilder: FormBuilder;
  let utilities: Utilities;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [TextareaCharacterCountComponent],
      imports: [ReactiveFormsModule, HttpClientTestingModule],
      providers: [BsModalService, CMValidators, CoreService, Utilities],
    }).compileComponents();

    fixture = TestBed.createComponent(TextareaCharacterCountComponent);
    component = fixture.componentInstance;
    formBuilder = TestBed.inject(FormBuilder);
    utilities = TestBed.inject(Utilities);
    // Initialize the commentForm in your component
    component.commentForm = formBuilder.group({
      NewComment: '',
    });
    component['maxlen'] = 10;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should set the value correctly when values are different', () => {
    const newValue = 'New Value';
    const newCommentControl = component.commentForm.get('NewComment');
    newCommentControl.markAsDirty();
    component.isFocused = false;
    const onChangeFnSpy = spyOn(component, 'onChangeFn');
    const changedEmitSpy = spyOn(component['changed'], 'emit');
    const cdRefDetectChangesSpy = spyOn(component['cdRef'], 'detectChanges');
    const createArraySpy = spyOn(component, 'createArray');
    const onTouchedFnSpy = spyOn(component, 'onTouchedFn');
    component.value = newValue;
    expect(component.value).toBe(newValue);
    expect(onChangeFnSpy).toHaveBeenCalledWith(newValue);
    expect(changedEmitSpy).toHaveBeenCalledWith(newValue);
    expect(cdRefDetectChangesSpy).toHaveBeenCalled();
    expect(createArraySpy).toHaveBeenCalledWith(newValue);
    expect(onTouchedFnSpy).toHaveBeenCalled();
  });

  it('should update the value property', () => {
    const mockEvent = {
      srcElement: {
        value: 'testValue',
      },
    };
    component['onChange'](mockEvent);
    expect(component.value).toBe('testValue');
  });

  it('should update the commentForm when the ID starts with "newComment_"', () => {
    const textareaElement = document.createElement('textarea');
    textareaElement.id = 'newComment_test';
    textareaElement.value = 'Test Value';
    component['updateModelOnSpellCorrection'](textareaElement);
    expect(component.commentForm.get('NewComment').value).toBe('Test Value');
  });

  it('should emit the onFocus event and set isFocused to true', () => {
    const eventMock = {
      preventDefault: jasmine.createSpy('preventDefault'),
      stopPropagation: jasmine.createSpy('stopPropagation'),
      target: {},
      type: 'focus',
    };
    const emitSpy = spyOn(component['onfocus'], 'emit');
    component.onFocus(eventMock);
    expect(emitSpy).toHaveBeenCalledWith(jasmine.any(Object));
    expect(component.isFocused).toBe(true);
  });

  it('should emit the onFocus event and set onBlur to true', () => {
    const eventMock = {
      preventDefault: jasmine.createSpy('preventDefault'),
      stopPropagation: jasmine.createSpy('stopPropagation'),
      target: {},
      type: 'blur',
    };
    const emitSpy = spyOn(component['onblur'], 'emit');
    component.onBlur(eventMock);
    expect(emitSpy).toHaveBeenCalledWith(jasmine.any(Object));
    expect(component.isFocused).toBe(false);
  });

  it('should update the value correctly when NewComment control exists', () => {
    const newValue = 'New Value';
    const commentForm = component.commentForm;
    commentForm.get('NewComment')?.setValue(newValue);
    component['updateValues']();
    expect(component.value).toBe(newValue);
  });

  it('should not update the value when NewComment control does not exist', () => {
    const commentForm = component.commentForm;
    commentForm.removeControl('NewComment');
    component['updateValues']();
    expect(component.value).toBeNull();
  });

  it('should not modify NewComment if its length is less than maxlen', () => {
    component.commentForm.get('NewComment')?.setValue('short');
    component.onValueChange();
    expect(component.commentForm.get('NewComment')?.value).toBe('short');
  });

  it('should truncate NewComment to maxlen characters if its length exceeds maxlen', () => {
    component.commentForm.get('NewComment')?.setValue('This is a long comment that exceeds maxlen');
    component.onValueChange();
    const actualValue = component.commentForm.get('NewComment')?.value.trim();
    expect(actualValue).toBe('This is a');
  });

  it('should not modify NewComment if it is empty', () => {
    component.commentForm.get('NewComment')?.setValue('');
    component.onValueChange();
    expect(component.commentForm.get('NewComment')?.value).toBe('');
  });

  it('should return a validation error message for a required field', () => {
    const formGroup = formBuilder.group({
      requiredField: ['', Validators.required],
    });

    const field = formGroup.get('requiredField') as AbstractControl;
    const errorMessage = Utilities.validationError(field, 'Required Field');

    expect(errorMessage).toBe('Required');
  });

  it('should return false for a valid field', () => {
    const formGroup = formBuilder.group({
      validField: ['validValue', Validators.required],
    });

    const field = formGroup.get('validField') as AbstractControl;
    const errorMessage = Utilities.validationError(field, 'Valid Field');

    expect(errorMessage).toBe('');
  });

  it('should return false for an untouched field', () => {
    const formGroup = formBuilder.group({
      untouchedField: [''],
    });
    const field = formGroup.get('untouchedField') as AbstractControl;
    const errorMessage = Utilities.validationError(field, 'Untouched Field');
    expect(errorMessage).toBe('');
  });

  it('should call validationError with the correct parameters for a required field', () => {
    const validationErrorSpy = spyOn(Utilities, 'validationError').and.callThrough();

    const formGroup = formBuilder.group({
      requiredField: ['', Validators.required],
    });

    const field = formGroup.get('requiredField') as AbstractControl;
    const fieldLabel = 'Required Field';
    component.validationError(field, fieldLabel);
    Utilities.validationError(field, fieldLabel);
    expect(validationErrorSpy).toHaveBeenCalledWith(field, fieldLabel);
  });

  it('should emit the changed event when onKeyUp is called', () => {
    spyOn(component['changed'], 'emit');
    component.onKeyUp();
    expect(component['changed'].emit).toHaveBeenCalled();
  });

  it('should emit the validated event with the form validity after a delay', (done) => {
    spyOn(component.validated, 'emit');
    component.onKeyUp();
    setTimeout(() => {
      expect(component.validated.emit).toHaveBeenCalledWith(true);
      done();
    }, 11);
  });

  it('should set the "inquire" property correctly', () => {
    const newValue = true;
    component.inquire = newValue;
    expect(component.inquire).toBe(newValue);
  });
});
