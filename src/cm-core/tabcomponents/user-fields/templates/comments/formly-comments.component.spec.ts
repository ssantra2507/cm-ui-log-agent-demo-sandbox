import { waitForAsync, ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FormlyCommentsComponent } from './formly-comments.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormlyModule, FormlyFieldConfig } from '@ngx-formly/core';
import { BehaviorSubject, of, Subject } from 'rxjs';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { AuthenticationService } from 'src/cm-services/public-api';
import { RulesService } from 'src/cm-services/core/rules.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import * as Utilities from 'src/cm-core/classes/utilities';

describe('FormlyCommentsComponent', () => {
  let component: FormlyCommentsComponent;
  let fixture: ComponentFixture<FormlyCommentsComponent>;
  let mockRulesService: any;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockAuthService: jasmine.SpyObj<AuthenticationService>;
  let mockUiControlService: any;
  let genericUFSubject: Subject<boolean>;

  beforeEach(waitForAsync(() => {
    genericUFSubject = new Subject<boolean>();

    mockRulesService = {
      validationDisplayStatus$: new BehaviorSubject(false),
      formsaveclickedStatus: new BehaviorSubject(false),
      mandatoryStatusChange$: new Subject<string>(),
      context: {
        ruleControlFields: new Map(),
        userFields: new Map(),
        formRawData: { Rules: [] },
      },
    };

    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    mockAuthService = jasmine.createSpyObj('AuthenticationService', ['getUser', 'getSessionId']);
    mockUiControlService = {
      GenericUF: genericUFSubject.asObservable(),
    };

    TestBed.configureTestingModule({
      declarations: [FormlyCommentsComponent],
      imports: [ReactiveFormsModule, FormlyModule.forRoot()],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: BsModalService, useValue: mockModalService },
        { provide: RulesService, useValue: mockRulesService },
        { provide: UIControlComponentService, useValue: mockUiControlService },
      ],
    })
      .overrideComponent(FormlyCommentsComponent, { set: { template: '<div></div>' } })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(FormlyCommentsComponent);
    component = fixture.componentInstance;

    component.field = {
      key: 'testComments',
      formControl: new FormControl(''),
      templateOptions: {
        label: 'Test Comments',
        required: false,
      },
      data: {
        fieldID: 'testComments',
        fieldType: 'Comments',
        fieldWidth: '300px',
        promptWidth: 'col-2',
        field: { Column: 0, Type: 'Comments' },
        fieldName: 'Test Comments',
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

  describe('ngOnInit', () => {
    it('should set gridName to empty when not inGrid', () => {
      component.ngOnInit();
      expect(component.gridName).toBe('');
    });

    it('should set gridName to parentFieldID when inGrid', () => {
      (component.field as any).data.inGrid = true;
      (component.field as any).data.parentFieldID = 'parentGrid';
      component.ngOnInit();
      expect(component.gridName).toBe('parentGrid');
    });

    it('should set nospellCheck to true when formControl value is empty', () => {
      component.ngOnInit();
      expect(component.nospellCheck).toBeTrue();
    });

    it('should set nospellCheck to false when formControl has value', () => {
      component.formControl.setValue('some text');
      component.ngOnInit();
      expect(component.nospellCheck).toBeFalse();
    });

    it('should set fieldDataTypeProp from fieldData.field.Type', () => {
      component.ngOnInit();
      expect(component.fieldDataTypeProp).toBe('Comments');
    });

    it('should subscribe to GenericUF and call checkSpelling when not skipped', () => {
      spyOn(component, 'checkSpelling');
      component.ngOnInit();
      genericUFSubject.next(false);
      expect(component.checkSpelling).toHaveBeenCalled();
    });

    it('should subscribe to GenericUF and NOT call checkSpelling when skipped', () => {
      spyOn(component, 'checkSpelling');
      component.ngOnInit();
      genericUFSubject.next(true);
      expect(component.checkSpelling).not.toHaveBeenCalled();
    });

    it('should handle secureComments with --- separator', () => {
      (component.field as any).data.isSecureComments = true;
      component.formControl.setValue('header---body---display value');
      component.ngOnInit();
      expect(component.secureCommentsDisplay).toBe('display value');
    });

    it('should handle secureComments without --- separator', () => {
      (component.field as any).data.isSecureComments = true;
      component.formControl.setValue('plain text');
      component.ngOnInit();
      expect(component.secureCommentsDisplay).toBe('plain text');
    });

    it('should not set secureCommentsDisplay when formControl value is empty', () => {
      (component.field as any).data.isSecureComments = true;
      component.formControl.setValue('');
      component.ngOnInit();
      expect(component.secureCommentsDisplay).toBe('');
    });

    it('should clear secureCommentsDisplay when value later becomes empty (InvisibleAndDelete)', () => {
      (component.field as any).data.isSecureComments = true;
      component.formControl.setValue('header---meta---initial display');
      component.ngOnInit();
      expect(component.secureCommentsDisplay).toBe('initial display');

      // Simulate InvisibleAndDelete clearing the control after init
      component.formControl.setValue('');
      expect(component.secureCommentsDisplay).toBe('');
    });

    it('should update secureCommentsDisplay via valueChanges when a new secure value arrives', () => {
      (component.field as any).data.isSecureComments = true;
      component.formControl.setValue('');
      component.ngOnInit();

      component.formControl.setValue('header---meta---updated display');
      expect(component.secureCommentsDisplay).toBe('updated display');
    });

    it('should set commentCss on formsaveclickedStatus when formControl is invalid', () => {
      component.formControl.setErrors({ required: true });
      component.ngOnInit();
      mockRulesService.formsaveclickedStatus.next(true);
      expect(component.commentCss).toBe('form-icon-field-invalid');
    });

    it('should clear commentCss on formsaveclickedStatus when formControl is valid', () => {
      component.formControl.setErrors(null);
      component.ngOnInit();
      mockRulesService.formsaveclickedStatus.next(true);
      expect(component.commentCss).toBe('');
    });

    it('should handle mandatoryStatusChange$ for matching fieldID', () => {
      component.ngOnInit();
      expect(() => mockRulesService.mandatoryStatusChange$.next('testComments')).not.toThrow();
    });

    it('should ignore mandatoryStatusChange$ for non-matching fieldID', () => {
      component.ngOnInit();
      expect(() => mockRulesService.mandatoryStatusChange$.next('otherField')).not.toThrow();
    });
  });

  describe('onChange', () => {
    it('should call fieldData.onChange with key and gridName when defined', () => {
      const onChangeSpy = jasmine.createSpy('onChange');
      (component.field as any).data.onChange = onChangeSpy;
      component.gridName = 'myGrid';
      component.onChange();
      expect(onChangeSpy).toHaveBeenCalledWith('testComments', 'myGrid');
    });

    it('should not throw when fieldData.onChange is not defined', () => {
      (component.field as any).data.onChange = undefined;
      expect(() => component.onChange()).not.toThrow();
    });
  });

  describe('checkSpelling', () => {
    it('should call Utilities.refreshKeyotiControls on first call', () => {
      spyOn(Utilities.Utilities, 'refreshKeyotiControls');
      component.checkSpelling();
      expect(Utilities.Utilities.refreshKeyotiControls).toHaveBeenCalled();
      expect(component.spellCheckerInit).toBeTrue();
    });

    it('should not call Utilities.refreshKeyotiControls on subsequent calls', () => {
      spyOn(Utilities.Utilities, 'refreshKeyotiControls');
      component.spellCheckerInit = true;
      component.checkSpelling();
      expect(Utilities.Utilities.refreshKeyotiControls).not.toHaveBeenCalled();
    });

    it('should not call Utilities.refreshKeyotiControls on Focus study (cm-comment wires it on first input)', () => {
      spyOn(Utilities.Utilities, 'refreshKeyotiControls');
      spyOn(Utilities.Utilities, 'isFocusStudyRoute').and.returnValue(true);
      component.checkSpelling();
      component.checkSpelling();
      expect(Utilities.Utilities.refreshKeyotiControls).not.toHaveBeenCalled();
    });
  });

  describe('getFormlyCommentsCSS', () => {
    it('should return invalid CSS when ruleServiceCheck is true and formControl is INVALID for non-secure', () => {
      (component.field as any).data.isSecureComments = false;
      component.formControl.setErrors({ required: true });
      const result = (component as any).getFormlyCommentsCSS(true);
      expect(result).toContain('form-icon-field-invalid');
      expect(result).toContain('form-control');
    });

    it('should return valid CSS when formControl is valid for non-secure', () => {
      (component.field as any).data.isSecureComments = false;
      component.formControl.setErrors(null);
      const result = (component as any).getFormlyCommentsCSS(false);
      expect(result).toContain('form-icon-field');
      expect(result).not.toContain('form-icon-field-invalid');
    });

    it('should return secure comments CSS when isSecureComments is true', () => {
      (component.field as any).data.isSecureComments = true;
      const result = (component as any).getFormlyCommentsCSS(false);
      expect(result).toContain('textarea-default-size');
      expect(result).not.toContain('form-control');
    });

    it('should include commentCss in returned string', () => {
      (component.field as any).data.isSecureComments = false;
      component.commentCss = 'form-icon-field-invalid';
      component.formControl.setErrors(null);
      const result = (component as any).getFormlyCommentsCSS(false);
      expect(result).toContain('form-icon-field-invalid');
    });

    describe('mandatory-and-empty bypass (AB#1727122)', () => {
      beforeEach(() => {
        (component.field as any).data.isSecureComments = false;
        Object.defineProperty(component, 'model', {
          get: () => ({ isMandatory: new Map([['testComments', true]]) }),
          configurable: true,
        });
      });

      it('should return invalid CSS and force the control invalid when still VALID but mandatory, empty, submitted and save-clicked', () => {
        component.clikedsaveForm = true;
        expect(component.formControl.status).toEqual('VALID');
        const result = (component as any).getFormlyCommentsCSS(true);
        expect(result).toContain('form-icon-field-invalid');
        expect(component.formControl.status).toEqual('INVALID');
        expect(component.formControl.errors?.required).toBeTrue();
      });

      it('should return valid CSS when Save has not been clicked yet, even if mandatory and empty', () => {
        component.clikedsaveForm = false;
        const result = (component as any).getFormlyCommentsCSS(true);
        expect(result).toContain('form-icon-field');
        expect(result).not.toContain('form-icon-field-invalid');
        expect(component.formControl.status).toEqual('VALID');
      });

      it('should not bypass when the field already has a value', () => {
        component.clikedsaveForm = true;
        component.formControl.setValue('some comment');
        const result = (component as any).getFormlyCommentsCSS(true);
        expect(result).not.toContain('form-icon-field-invalid');
      });
    });
  });

  describe('onCommentIconClick', () => {
    it('should show modal and subscribe to savedComment', () => {
      const savedCommentSubject = new Subject<void>();
      const mockModalRef = {
        content: {
          savedComment: savedCommentSubject.asObservable(),
        },
      } as any;
      mockModalService.show.and.returnValue(mockModalRef);
      component.formControl.setValue('test value');

      component.onCommentIconClick();

      expect(mockModalService.show).toHaveBeenCalled();
      expect(component.commentModalRef).toBe(mockModalRef);
    });

    it('should update secureCommentsDisplay when savedComment emits with --- separator', () => {
      const savedCommentSubject = new Subject<void>();
      const mockModalRef = {
        content: {
          savedComment: savedCommentSubject.asObservable(),
        },
      } as any;
      mockModalService.show.and.returnValue(mockModalRef);
      component.formControl.setValue('header---body---display');

      component.onCommentIconClick();
      savedCommentSubject.next();

      expect(component.secureCommentsDisplay).toBe('display');
    });

    it('should handle formControl value without --- separator', () => {
      const savedCommentSubject = new Subject<void>();
      const mockModalRef = {
        content: {
          savedComment: savedCommentSubject.asObservable(),
        },
      } as any;
      mockModalService.show.and.returnValue(mockModalRef);
      component.formControl.setValue('plain text');

      component.onCommentIconClick();
      savedCommentSubject.next();

      expect(component.secureCommentsDisplay).toBe('plain text');
    });
  });

  describe('ngOnInit - FieldHeight timer branch', () => {
    /** the component's own host element, which is what the lookup must be scoped to */
    const hostElem = (comp: FormlyCommentsComponent): HTMLElement =>
      (comp as any).elementRef.nativeElement as HTMLElement;

    it('should set height on its own textarea when FieldHeight is defined', fakeAsync(() => {
      (component.field as any).data.field.FieldHeight = 200;
      (component.field as any).data.field.FieldWidth = 400;

      const mockTextarea = document.createElement('textarea');
      const querySpy = spyOn(hostElem(component), 'querySelector').and.returnValue(mockTextarea);
      const documentSpy = spyOn(document, 'querySelector');

      component.ngOnInit();
      tick(10);

      expect(querySpy).toHaveBeenCalledWith('textarea');
      // must never reach outside its own subtree — that stomped other forms' comment fields
      expect(documentSpy).not.toHaveBeenCalled();
      expect(mockTextarea.style.height).toBe('200px');
      expect(mockTextarea.style.overflowY).toBe('hidden');
      // width belongs to the wrapper's getFieldWidthValue(), not to this block
      expect(mockTextarea.style.width).toBe('');
    }));

    it('should handle when querySelector returns null for textarea', fakeAsync(() => {
      (component.field as any).data.field.FieldHeight = 200;
      (component.field as any).data.field.FieldWidth = 400;

      const querySpy = spyOn(hostElem(component), 'querySelector').and.returnValue(null);

      component.ngOnInit();
      tick(10);

      expect(querySpy).toHaveBeenCalledWith('textarea');
    }));

    it('should not set textarea style when FieldHeight is not defined', fakeAsync(() => {
      const querySpy = spyOn(hostElem(component), 'querySelector');
      component.ngOnInit();
      tick(10);
      expect(querySpy).not.toHaveBeenCalled();
    }));

    it('should not set textarea style for an in-grid field', fakeAsync(() => {
      (component.field as any).data.field.FieldHeight = 200;
      (component.field as any).data.inGrid = true;

      const querySpy = spyOn(hostElem(component), 'querySelector');

      component.ngOnInit();
      tick(10);

      expect(querySpy).not.toHaveBeenCalled();
    }));
  });

  describe('ngOnInit - formsaveclickedStatus markRequired', () => {
    it('should call Utilities.markRequired when not inGrid', () => {
      spyOn(Utilities.Utilities, 'markRequired');
      (component.field as any).data.inGrid = false;
      component.ngOnInit();
      mockRulesService.formsaveclickedStatus.next(true);
      expect(Utilities.Utilities.markRequired).toHaveBeenCalledWith(
        component.formControl,
        component.model,
        'testComments'
      );
    });

    it('should not call Utilities.markRequired when inGrid is true', () => {
      spyOn(Utilities.Utilities, 'markRequired');
      (component.field as any).data.inGrid = true;
      component.ngOnInit();
      mockRulesService.formsaveclickedStatus.next(true);
      expect(Utilities.Utilities.markRequired).not.toHaveBeenCalled();
    });

    it('should not trigger when formsaveclickedStatus emits false', () => {
      spyOn(Utilities.Utilities, 'markRequired');
      component.ngOnInit();
      mockRulesService.formsaveclickedStatus.next(false);
      expect(Utilities.Utilities.markRequired).not.toHaveBeenCalled();
    });
  });

  describe('ngOnInit - mandatoryStatusChange$ markRequired', () => {
    it('should call Utilities.markRequired for matching fieldID when not inGrid', () => {
      spyOn(Utilities.Utilities, 'markRequired');
      (component.field as any).data.inGrid = false;
      component.ngOnInit();
      mockRulesService.mandatoryStatusChange$.next('testComments');
      expect(Utilities.Utilities.markRequired).toHaveBeenCalledWith(
        component.formControl,
        component.model,
        'testComments'
      );
    });

    it('should not call Utilities.markRequired for matching fieldID when inGrid is true', () => {
      spyOn(Utilities.Utilities, 'markRequired');
      (component.field as any).data.inGrid = true;
      component.ngOnInit();
      mockRulesService.mandatoryStatusChange$.next('testComments');
      expect(Utilities.Utilities.markRequired).not.toHaveBeenCalled();
    });
  });

  describe('ngOnInit - field is falsy', () => {
    it('should not subscribe to GenericUF or set fieldDataTypeProp when field is undefined', () => {
      spyOn(component, 'checkSpelling');
      component.field = undefined;
      component.ngOnInit();
      genericUFSubject.next(false);
      expect(component.checkSpelling).not.toHaveBeenCalled();
    });
  });

  describe('onCommentIconClick - null formControl value', () => {
    it('should not update secureCommentsDisplay when formControl value is null', () => {
      const savedCommentSubject = new Subject<void>();
      const mockModalRef = {
        content: {
          savedComment: savedCommentSubject.asObservable(),
        },
      } as any;
      mockModalService.show.and.returnValue(mockModalRef);
      component.formControl.setValue(null);
      component.secureCommentsDisplay = '';

      component.onCommentIconClick();
      savedCommentSubject.next();

      expect(component.secureCommentsDisplay).toBe('');
    });

    it('should use field.data.field.Prompt as title when available', () => {
      const savedCommentSubject = new Subject<void>();
      const mockModalRef = {
        content: {
          savedComment: savedCommentSubject.asObservable(),
        },
      } as any;
      mockModalService.show.and.returnValue(mockModalRef);
      (component.field as any).data.field.Prompt = 'My Prompt';
      component.formControl.setValue('test');

      component.onCommentIconClick();

      expect(mockModalService.show).toHaveBeenCalled();
    });
  });

  describe('getFormlyCommentsCSS - additional branches', () => {
    it('should return invalid CSS when formControl has value and status is INVALID (ruleServiceCheck false)', () => {
      (component.field as any).data.isSecureComments = false;
      component.formControl.setValue('some value');
      component.formControl.setErrors({ required: true });
      const result = (component as any).getFormlyCommentsCSS(false);
      expect(result).toContain('form-icon-field-invalid');
    });

    it('should return valid CSS when ruleServiceCheck is true but formControl is VALID', () => {
      (component.field as any).data.isSecureComments = false;
      component.formControl.setValue('some value');
      component.formControl.setErrors(null);
      const result = (component as any).getFormlyCommentsCSS(true);
      expect(result).toContain('form-icon-field');
      expect(result).not.toContain('form-icon-field-invalid');
    });

    it('should include commentCss in secure comments CSS', () => {
      (component.field as any).data.isSecureComments = true;
      component.commentCss = 'form-icon-field-invalid';
      const result = (component as any).getFormlyCommentsCSS(false);
      expect(result).toContain('form-icon-field-invalid');
      expect(result).toContain('textarea-default-size');
    });
  });

  describe('secureCommentsDisplayVal', () => {
    it('should return split value when formControl has --- separator', () => {
      component.formControl.setValue('header---body---display');
      expect(component.secureCommentsDisplayVal()).toBe('display');
    });

    it('should return formControl value when no --- separator', () => {
      component.formControl.setValue('plain text');
      expect(component.secureCommentsDisplayVal()).toBe('plain text');
    });

    it('should return empty string when formControl value is null', () => {
      component.formControl.setValue(null);
      expect(component.secureCommentsDisplayVal()).toBe('');
    });
  });
});
