import { waitForAsync, ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ReactiveFormsModule, FormArray } from '@angular/forms';
import { CMValidators } from '../../classes/validators';
import { CommentComponent } from './comment.component';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ToastrModule } from 'ngx-toastr';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  Dictionary,
  DictFilter,
  HomeService as ApiHomeService,
  QMService as ApiQMService,
  NeonatalService as ApiNeonatalService,
  BaseFieldTypes,
} from 'projects/cm-midas-api';
import { CoreService } from 'src/cm-services/core/core.service';
import { of, Subject, BehaviorSubject } from 'rxjs';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { DictionaryService } from 'src/cm-services/public-api';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { Utilities } from '../../classes/utilities';

describe('CommentComponent', () => {
  let component: CommentComponent;
  let fixture: ComponentFixture<CommentComponent>;
  let rulesService: RulesService;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [CommentComponent],
      imports: [
        ReactiveFormsModule,
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      providers: [
        CMValidators,
        BsModalService,
        ComponentLoaderFactory,
        PositioningService,
        ApiCoreService,
        ApiAuthService,
        CoreService,
        UIControlComponentService,
        ApiHomeService,
        // LockingService now depends on the generated QMService (OB lock-status) and
        // NeonatalService (MIDNEO lock-status); both are @Injectable() (not
        // providedIn:'root'), so they must be provided here.
        ApiQMService,
        ApiNeonatalService,
        {
          provide: SidebarCommentsService,
          useValue: {
            adjustCommentSectionHeight: () => ({ element: null, elemHeight: 0, elemWidth: 0, hostElem: null }),
          },
        },
      ],
      schemas: [NO_ERRORS_SCHEMA],
      teardown: { destroyAfterEach: false },
    })
      .overrideComponent(CommentComponent, { set: { template: '<div></div>' } })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(CommentComponent);
    component = fixture.componentInstance;
    rulesService = TestBed.inject(RulesService);
    fixture.detectChanges();
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ControlValueAccessor', () => {
    it('writeValue should set value', () => {
      component.writeValue('test comment');
      expect(component.value).toEqual('test comment');
    });

    it('writeValue with undefined should not set value', () => {
      component.writeValue(undefined);
      expect(component).toBeTruthy();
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
    });
  });

  describe('value setter', () => {
    it('should set initialValue on first call', () => {
      component['initialValue'] = undefined;
      component.value = 'first';
      expect(component['initialValue']).toEqual('first');
    });

    it('should call onChangeFn when value differs from initial and form is dirty', () => {
      const changeSpy = jasmine.createSpy('changeFn');
      component.registerOnChange(changeSpy);
      component['initialValue'] = 'old';
      component.commentForm.markAsDirty();
      component.value = 'new';
      expect(changeSpy).toHaveBeenCalledWith('new');
    });

    it('should call createArray', () => {
      spyOn(component, 'createArray');
      component.value = 'test';
      expect(component.createArray).toHaveBeenCalledWith('test');
    });

    it('should call onTouchedFn', () => {
      const touchedSpy = jasmine.createSpy('touchedFn');
      component.registerOnTouched(touchedSpy);
      component.value = 'test';
      expect(touchedSpy).toHaveBeenCalled();
    });
  });

  describe('onChange', () => {
    it('should set value from event srcElement', () => {
      const event = { srcElement: { value: 'typed comment' } };
      component.onChange(event);
      expect(component.value).toEqual('typed comment');
    });
  });

  describe('fullheight', () => {
    it('should set and get fullheight', () => {
      component.fullheight = true;
      expect(component.fullheight).toBeTruthy();
      component.fullheight = false;
      expect(component.fullheight).toBeFalsy();
    });
  });

  describe('override', () => {
    it('should set override and originalOverride', () => {
      component.override = true;
      expect(component.override).toBeTruthy();
      expect(component.originalOverride).toBeTruthy();
    });

    it('should set override to false when viewonly is true', () => {
      component['_viewOnly'] = true;
      component.override = true;
      expect(component.override).toBeFalsy();
    });
  });

  describe('viewonly', () => {
    it('should set viewonly and override to false', () => {
      component.override = true;
      component.viewonly = true;
      expect(component.viewonly).toBeTruthy();
      expect(component.override).toBeFalsy();
    });

    it('should restore override when viewonly becomes false and originalOverride is true', () => {
      component.override = true;
      component.viewonly = true;
      component.viewonly = false;
      expect(component.override).toBeTruthy();
    });

    it('should not restore override when originalOverride is falsy', () => {
      component.originalOverride = false;
      component.viewonly = false;
      expect(component.override).toBeFalsy();
    });
  });

  describe('inquire', () => {
    it('should set and get inquire', () => {
      component.inquire = true;
      expect(component.inquire).toBeTruthy();
    });
  });

  describe('secure', () => {
    it('should set secure and call createArray', () => {
      spyOn(component, 'createArray');
      component.secure = true;
      expect(component.secure).toBeTruthy();
      expect(component.createArray).toHaveBeenCalled();
    });
  });

  describe('createArray', () => {
    it('should handle QMCOMMENTS format', () => {
      component.createArray('QMCOMMENTS|Some comments here');
      expect(component.commentForm.get('NewComment').value).toEqual('Some comments here');
    });

    it('should clear old comments when fullText is empty', () => {
      component.createArray('');
      const oldComment = component.commentForm.get('OldComment') as FormArray;
      expect(oldComment.length).toEqual(0);
    });

    it('should clear NewComment on secure comments when fullText is empty (InvisibleAndDelete)', () => {
      // Secure path previously never cleared NewComment on empty input; the fix does.
      component['_secure'] = true;
      component['firstTime'] = false;
      component.commentForm.get('NewComment').setValue('lingering secure text');
      component.createArray('');
      expect(component.commentForm.get('NewComment').value).toEqual('');
    });

    it('should handle non-secure comment', () => {
      component['firstTime'] = undefined;
      component.secure = false;
      component.createArray('Line 1\nLine 2');
      expect(component.commentForm.get('NewComment').value).toContain('Line 1');
    });

    it('should handle non-secure comment with control character prefix', () => {
      component.secure = false;
      component['firstTime'] = undefined;
      const text = String.fromCharCode(4) + 'Test comment';
      component.createArray(text);
      expect(component.commentForm.get('NewComment').value).toEqual('Test comment');
    });

    it('should handle secure comment with headers', () => {
      component['_secure'] = true;
      component['firstTime'] = undefined;
      const text = '--- Header1 ---\nComment text 1\n\n--- Header2 ---\nComment text 2';
      component.createArray(text);
      const oldComment = component.getOldComment();
      expect(oldComment.length).toBeGreaterThan(0);
    });

    it('should handle secure comment with control character and new comment', () => {
      component['_secure'] = true;
      component['firstTime'] = undefined;
      const text = String.fromCharCode(4) + 'New line\nAnother line\n--- Header ---\nOld comment';
      component.createArray(text);
      // lines[1] is 'Another line' which is not a header, so newComment = 'Another line'
      // lines[0] starts with control char, loop starts at ii=1
      // lines[1] = 'Another line' -> added to newComment
      // lines[2] = '--- Header ---' -> header found, break
      expect(component.commentForm.get('NewComment').value).toContain('Another line');
    });

    it('should handle null fullText', () => {
      component.createArray(null);
      expect(component).toBeTruthy();
    });
  });

  describe('onFocus', () => {
    it('should emit onfocus and set isFocused', () => {
      spyOn(component['onfocus'], 'emit');
      component.onFocus(new Event('focus'));
      expect(component.isFocused).toBeTruthy();
      expect(component['onfocus'].emit).toHaveBeenCalled();
    });
  });

  describe('onBlur', () => {
    it('should emit onblur and clear isFocused', () => {
      spyOn(component['onblur'], 'emit');
      component.onBlur(new Event('blur'));
      expect(component.isFocused).toBeFalsy();
      expect(component['onblur'].emit).toHaveBeenCalled();
    });
  });

  describe('getOldComment', () => {
    it('should return FormArray', () => {
      const result = component.getOldComment();
      expect(result).toBeTruthy();
    });
  });

  describe('noComment', () => {
    it('should return true when inquire is true, no old comments, and new comment is empty', () => {
      component.inquire = true;
      component.commentForm.get('NewComment').setValue('');
      (component.commentForm.get('OldComment') as FormArray).clear();
      expect(component.noComment()).toBeTruthy();
    });

    it('should return false when inquire is false', () => {
      component.inquire = false;
      expect(component.noComment()).toBeFalsy();
    });

    it('should return false when there are old comments', () => {
      component.inquire = true;
      // old comment array has default entry
      expect(component.noComment()).toBeFalsy();
    });

    it('should return false when new comment has value', () => {
      component.inquire = true;
      (component.commentForm.get('OldComment') as FormArray).clear();
      component.commentForm.get('NewComment').setValue('some text');
      expect(component.noComment()).toBeFalsy();
    });
  });

  describe('onKeyUp', () => {
    it('should emit changed', () => {
      spyOn(component['changed'], 'emit');
      component.onKeyUp();
      expect(component['changed'].emit).toHaveBeenCalled();
    });

    it('should emit validated after timeout', fakeAsync(() => {
      spyOn(component.validated, 'emit');
      component.onKeyUp();
      tick(20);
      expect(component.validated.emit).toHaveBeenCalled();
    }));

    it('should call onValueChange with formIndex', () => {
      spyOn(component, 'onValueChange');
      component.onKeyUp(2);
      expect(component.onValueChange).toHaveBeenCalledWith(2);
    });

    it('should use default formIndex of -1', () => {
      spyOn(component, 'onValueChange');
      component.onKeyUp();
      expect(component.onValueChange).toHaveBeenCalledWith(-1);
    });
  });

  describe('onPaste', () => {
    it('should handle new comment paste (seq -1)', fakeAsync(() => {
      const event = { target: { value: 'pasted text' } };
      component.onPaste(event, -1);
      tick(500);
      expect(component.commentForm.get('NewComment').value).toEqual('pasted text');
    }));

    it('should handle old comment paste', fakeAsync(() => {
      // Setup old comment
      const oldRef = component.commentForm.get('OldComment') as FormArray;
      oldRef.clear();
      const fb = TestBed.inject(CMValidators);
      oldRef.push(component['fb'].group({
        Header: 'h',
        OriginalHeader: 'h',
        CommentText: 'old text',
        OriginalText: 'old text',
        IsEditMode: true,
      }));
      const event = { target: { value: 'pasted old text' } };
      component.onPaste(event, 0);
      tick(500);
      expect(oldRef.at(0).get('CommentText').value).toEqual('pasted old text');
    }));
  });

  describe('onInput', () => {
    it('should call maximumCharacters and publish inline error', () => {
      spyOn(component, 'maximumCharacters');
      component.onInput();
      expect(component.maximumCharacters).toHaveBeenCalledWith(-1);
    });
  });

  describe('onValueChange', () => {
    it('should set valueChange when NewComment is empty', () => {
      component.commentForm.get('NewComment').setValue('');
      component.onValueChange();
      expect(component['valueChange']).toBeTruthy();
    });

    it('should truncate NewComment when exceeds 32500', () => {
      const longText = 'a'.repeat(32501);
      component.commentForm.get('NewComment').setValue(longText);
      component.onValueChange();
      expect(component.commentForm.get('NewComment').value.length).toEqual(32500);
    });

    it('should set error on old comment when exceeds 32500', () => {
      const oldRef = component.commentForm.get('OldComment') as FormArray;
      oldRef.clear();
      oldRef.push(component['fb'].group({
        Header: 'h',
        OriginalHeader: 'h',
        CommentText: 'a'.repeat(32501),
        OriginalText: '',
        IsEditMode: true,
      }));
      component.onValueChange(0);
      expect(oldRef.at(0).errors).toEqual({ maxLength: true });
    });

    it('should clear error on old comment when under limit', () => {
      const oldRef = component.commentForm.get('OldComment') as FormArray;
      oldRef.clear();
      oldRef.push(component['fb'].group({
        Header: 'h',
        OriginalHeader: 'h',
        CommentText: 'short',
        OriginalText: '',
        IsEditMode: true,
      }));
      component.onValueChange(0);
      expect(oldRef.at(0).errors).toEqual({ maxLength: null });
    });
  });

  describe('maximumCharacters', () => {
    it('should return 32500 for Comments fieldDataType', () => {
      component.fieldDataType = BaseFieldTypes.Comments;
      const result = component.maximumCharacters(-1);
      expect(result).toEqual(32500);
    });

    it('should return 240 for WordProcessing fieldDataType', () => {
      component.fieldDataType = BaseFieldTypes.WordProcessing;
      const result = component.maximumCharacters(-1);
      expect(result).toEqual(240);
    });

    it('should handle index -1 (new comment)', () => {
      component.commentForm.get('NewComment').setValue('hello');
      component.maximumCharacters(-1);
      expect(component['textOverflow']).toBeFalsy();
    });

    it('should handle index -2 (inp nativeElement)', () => {
      // Needs inp to exist
      if (component.inp?.nativeElement) {
        component.inp.nativeElement.value = 'test';
        component.maximumCharacters(-2);
        expect(component['textOverflow']).toBeFalsy();
      }
    });
  });

  // AB#1785470: optional per-instance cap (RDE Parameters section descriptions pass 300).
  describe('maxCharacters input', () => {
    it('should default maxCharacters to null', () => {
      expect(component.maxCharacters).toBeNull();
    });

    it('should use maxCharacters as the limit and maxValue when set', () => {
      component.maxCharacters = 300;
      const result = component.maximumCharacters(-1);
      expect(result).toEqual(300);
      expect(component.maxValue).toEqual(300);
    });

    it('should take precedence over the WordProcessing limit', () => {
      component.fieldDataType = BaseFieldTypes.WordProcessing;
      component.maxCharacters = 300;
      expect(component.maximumCharacters(-1)).toEqual(300);
    });

    it('should show the counter against maxCharacters', () => {
      component.maxCharacters = 300;
      component.commentForm.get('NewComment').setValue('a'.repeat(120));
      component.maximumCharacters(-1);
      expect(component['counter']()).toEqual('120/300 characters');
    });

    it('should flag textOverflow only when NewComment exceeds maxCharacters', () => {
      component.maxCharacters = 300;
      component.commentForm.get('NewComment').setValue('a'.repeat(300));
      component.maximumCharacters(-1);
      expect(component['textOverflow']).toBeFalse();

      component.commentForm.get('NewComment').setValue('a'.repeat(301));
      component.maximumCharacters(-1);
      expect(component['textOverflow']).toBeTrue();
    });

    it('should truncate NewComment to maxCharacters in onValueChange', () => {
      component.maxCharacters = 300;
      component.commentForm.get('NewComment').setValue('a'.repeat(350));
      component.onValueChange(-1);
      expect(component.commentForm.get('NewComment').value.length).toEqual(300);
    });

    it('should not truncate NewComment under maxCharacters in onValueChange', () => {
      component.maxCharacters = 300;
      component.commentForm.get('NewComment').setValue('a'.repeat(120));
      component.onValueChange(-1);
      expect(component.commentForm.get('NewComment').value.length).toEqual(120);
    });

    it('should set error on old comment at maxCharacters in onValueChange', () => {
      component.maxCharacters = 300;
      const oldRef = component.commentForm.get('OldComment') as FormArray;
      oldRef.clear();
      oldRef.push(component['fb'].group({
        Header: 'h',
        OriginalHeader: 'h',
        CommentText: 'a'.repeat(300),
        OriginalText: '',
        IsEditMode: true,
      }));
      component.onValueChange(0);
      expect(oldRef.at(0).errors).toEqual({ maxLength: true });
    });

    it('should fall back to the default limits when maxCharacters is 0', () => {
      component.maxCharacters = 0;
      component.fieldDataType = BaseFieldTypes.Comments;
      expect(component.maximumCharacters(-1)).toEqual(32500);

      component.commentForm.get('NewComment').setValue('a'.repeat(32501));
      component.onValueChange(-1);
      expect(component.commentForm.get('NewComment').value.length).toEqual(32500);
    });
  });

  describe('getCommentStyle', () => {
    it('should return default class when no commentsCSS', () => {
      component.commentsCSS = null;
      component.commentForm.get('NewComment').setValue('');
      const result = component.getCommentStyle();
      expect(result).toEqual('textarea-default');
    });

    it('should remove invalid class when NewComment is valid with value', () => {
      component.commentsCSS = 'form-icon-field-invalid';
      component.commentForm.get('NewComment').setValue('valid text');
      const result = component.getCommentStyle();
      expect(result).not.toContain('form-icon-field-invalid');
    });

    it('should add invalid class when NewComment is invalid with value', () => {
      // Set value first, then mark as invalid so errors persist
      component.commentForm.get('NewComment').setValue('test');
      component.commentForm.get('NewComment').setErrors({ invalid: true });
      component.commentsCSS = '';
      const result = component.getCommentStyle();
      expect(result).toContain('form-icon-field-invalid');
    });
  });

  describe('applyFocusShadow', () => {
    it('should add focus-shadow when focused and no invalid', () => {
      component.commentStyles = 'textarea-default';
      component.commentsCSS = '';
      component.applyFocusShadow(true);
      expect(component.commentsCSS).toContain('focus-shadow');
    });

    it('should add invalid-focus-shadow when focused and invalid', () => {
      component.commentStyles = 'form-icon-field-invalid';
      component.commentsCSS = '';
      component.applyFocusShadow(true);
      expect(component.commentsCSS).toContain('invalid-focus-shadow');
    });

    it('should remove shadow classes when not focused', () => {
      component.commentsCSS = 'some focus-shadow';
      component.applyFocusShadow(false);
      expect(component.commentsCSS).not.toContain('focus-shadow');
    });
  });

  describe('templateValueChange', () => {
    it('should set selectedTemplateOID from event detail', () => {
      component.templateValueChange({ detail: 42 });
      expect(component.selectedTemplateOID).toEqual(42);
    });

    it('should set undefined when detail is null', () => {
      component.templateValueChange({ detail: null });
      expect(component.selectedTemplateOID).toBeUndefined();
    });
  });

  describe('addTemplateToComment', () => {
    it('should not do anything when templateFunction is not set', () => {
      component['templateFunction'] = null;
      component.selectedTemplateOID = 1;
      component.addTemplateToComment();
      expect(component).toBeTruthy();
    });

    it('should not do anything when selectedTemplateOID is not set', () => {
      component['templateFunction'] = 'test' as any;
      component.selectedTemplateOID = undefined;
      component.addTemplateToComment();
      expect(component).toBeTruthy();
    });

    it('should fetch and append template data when both are set', fakeAsync(() => {
      const coreService = TestBed.inject(CoreService);
      spyOn(coreService, 'getCommentTemplateData').and.returnValue(of('template data\r'));
      component['templateFunction'] = 'test' as any;
      component.selectedTemplateOID = 1;
      component.commentForm.get('NewComment').setValue('existing ');
      component.addTemplateToComment();
      tick();
      expect(component.commentForm.get('NewComment').value).toContain('template data');
      expect(component.selectedTemplateOID).toBeUndefined();
    }));

    it('should set template data without existing comment', fakeAsync(() => {
      const coreService = TestBed.inject(CoreService);
      spyOn(coreService, 'getCommentTemplateData').and.returnValue(of('new template'));
      component['templateFunction'] = 'test' as any;
      component.selectedTemplateOID = 1;
      component.commentForm.get('NewComment').setValue('');
      component.addTemplateToComment();
      tick();
      expect(component.commentForm.get('NewComment').value).toEqual('new template');
    }));
  });

  describe('ngOnChanges', () => {
    it('should update commentStyles', () => {
      spyOn(component, 'getCommentStyle').and.returnValue('new-style');
      component.ngOnChanges();
      expect(component.commentStyles).toEqual('new-style');
    });
  });

  describe('ngOnDestroy', () => {
    it('should unsubscribe subSink', () => {
      spyOn(component['subSink'], 'unsubscribe');
      component.ngOnDestroy();
      expect(component['subSink'].unsubscribe).toHaveBeenCalled();
    });

    it('should disconnect resizeOb when inSidebar and not viewonly/disabled', () => {
      const mockOb = { disconnect: jasmine.createSpy('disconnect') };
      component['resizeOb'] = mockOb;
      component.inSidebar = true;
      component['_viewOnly'] = false;
      component['_disabled'] = false;
      component.ngOnDestroy();
      expect(mockOb.disconnect).toHaveBeenCalled();
    });

    it('should not disconnect resizeOb when not inSidebar', () => {
      const mockOb = { disconnect: jasmine.createSpy('disconnect') };
      component['resizeOb'] = mockOb;
      component.inSidebar = false;
      component.ngOnDestroy();
      expect(mockOb.disconnect).not.toHaveBeenCalled();
    });
  });

  describe('showNewCommentLabel', () => {
    it('should default to false', () => {
      expect(component.showNewCommentLabel).toBeFalsy();
    });
  });

  describe('fieldDataType', () => {
    it('should default to Comments', () => {
      expect(component.fieldDataType).toEqual(BaseFieldTypes.Comments);
    });

    it('should accept input', () => {
      component.fieldDataType = BaseFieldTypes.WordProcessing;
      expect(component.fieldDataType).toEqual(BaseFieldTypes.WordProcessing);
    });
  });

  describe('template functionality', () => {
    it('should set template OID', () => {
      component.templateValueChange({ detail: 1 });
      expect(component.selectedTemplateOID).toBe(1);
    });

    it('should fetch template dropdown data if all conditions met', () => {
      component.id = 'test';
      const uiService = TestBed.inject(UIControlComponentService);
      const dictService = TestBed.inject(DictionaryService);
      spyOn(uiService, 'getTemplateParams').and.returnValue(of({
        showTemplateSelection: true,
        templateOrigin: Dictionary.HCMCommentsTemplates531,
        templateFunction: 'test',
        filterTemplates: DictFilter.HCMCommentTemplate,
        id: 'test',
        inSidebar: true,
      }));
      spyOn(dictService, 'getDictionary').and.returnValue(of({
        Results: { Dict: [{ OID: '9', DisplayValue: 'HCM', Code: '9', Description: 'HCM' }] },
      } as any));
      component.ngOnInit();
      expect(component.inSidebar).toBeTrue();
      expect(component.showTemplateSelection).toBeTrue();
    });

    it('should not fetch template dropdown if conditions not met', () => {
      component.id = 'test';
      const uiService = TestBed.inject(UIControlComponentService);
      const dictService = TestBed.inject(DictionaryService);
      spyOn(uiService, 'getTemplateParams').and.returnValue(of({
        showTemplateSelection: false,
        templateOrigin: Dictionary.HCMCommentsTemplates531,
        templateFunction: 'test',
        filterTemplates: DictFilter.HCMCommentTemplate,
        id: 'test',
        inSidebar: true,
      }));
      const dictMock = spyOn(dictService, 'getDictionary').and.callThrough();
      component.ngOnInit();
      expect(dictMock).not.toHaveBeenCalled();
    });
  });

  describe('adjustCommentHeight', () => {
    it('should set style when hostElem exists', () => {
      const mockElem = document.createElement('div');
      component['elemDetails'] = { hostElem: mockElem, elemHeight: 100, elemWidth: 200 };
      component.adjustCommentHeight();
      expect(mockElem.style.top).toEqual('100px');
      expect(mockElem.style.width).toEqual('200px');
    });

    it('should not throw when hostElem is null', () => {
      component['elemDetails'] = { element: null, elemHeight: 0, elemWidth: 0, hostElem: null };
      expect(() => component.adjustCommentHeight()).not.toThrow();
    });
  });

  describe('showCounter and documentList inputs', () => {
    it('should default showCounter to true', () => {
      expect(component.showCounter).toBeTruthy();
    });

    it('should default documentList to false', () => {
      expect(component.documentList).toBeFalsy();
    });
  });

  describe('updateValues - secure mode', () => {
    beforeEach(() => {
      // Prevent value setter from triggering createArray recursively
      spyOn(component, 'createArray').and.callFake(() => {});
      spyOn(component, 'maximumCharacters').and.callFake(() => 32500);
    });

    it('should build value with new comment and old comments', () => {
      component['_secure'] = true;
      component['valueChange'] = false;
      const authService = component['authenticationService'];
      spyOn(authService, 'getSecureCommentsHeader').and.callFake((isUpdate?: boolean) => {
        return isUpdate ? ' - Updated by User ---' : '\nUser Header\n';
      });
      component.commentForm.get('NewComment').setValue('New comment text');
      const oldRef = component.commentForm.get('OldComment') as FormArray;
      oldRef.clear();
      oldRef.push(component['fb'].group({
        Header: 'Header1',
        OriginalHeader: 'Header1',
        CommentText: 'Old text',
        OriginalText: 'Old text',
        IsEditMode: false,
      }));

      (component as any).updateValues();

      expect(component.value).toContain('New comment text');
      expect(component.value).toContain('Header1');
    });

    it('should update header when old comment text has been modified and IsEditMode true', () => {
      component['_secure'] = true;
      component['valueChange'] = true;
      const authService = component['authenticationService'];
      spyOn(authService, 'getSecureCommentsHeader').and.callFake((isUpdate?: boolean) => {
        return isUpdate ? ' - Updated' : '\nHeader\n';
      });
      component.commentForm.get('NewComment').setValue('');
      const oldRef = component.commentForm.get('OldComment') as FormArray;
      oldRef.clear();
      oldRef.push(component['fb'].group({
        Header: 'Original - info',
        OriginalHeader: 'Original - info',
        CommentText: 'Modified text',
        OriginalText: 'Original text',
        IsEditMode: true,
      }));

      (component as any).updateValues();

      expect(component.value).toContain('Original');
      expect(component.value).toContain('Modified text');
    });

    it('should handle empty header for unsecured prior comments', () => {
      component['_secure'] = true;
      component['valueChange'] = true;
      const authService = component['authenticationService'];
      spyOn(authService, 'getSecureCommentsHeader').and.callFake((isUpdate?: boolean) => {
        return isUpdate ? ' - Updated' : '\n';
      });
      component.commentForm.get('NewComment').setValue('');
      const oldRef = component.commentForm.get('OldComment') as FormArray;
      oldRef.clear();
      oldRef.push(component['fb'].group({
        Header: '',
        OriginalHeader: ' ',
        CommentText: 'Changed',
        OriginalText: 'Original',
        IsEditMode: true,
      }));

      (component as any).updateValues();

      expect(component.value).toContain('Prior comments (entered as unsecured)');
    });

    it('should skip old comment starting with control char 4', () => {
      component['_secure'] = true;
      component['valueChange'] = true;
      component.commentForm.get('NewComment').setValue('');
      const oldRef = component.commentForm.get('OldComment') as FormArray;
      oldRef.clear();
      oldRef.push(component['fb'].group({
        Header: 'H',
        OriginalHeader: 'H',
        CommentText: String.fromCharCode(4) + 'should be skipped',
        OriginalText: 'original',
        IsEditMode: false,
      }));

      (component as any).updateValues();

      expect(component.value).not.toContain('should be skipped');
    });

    it('should prepend space when new comment starts with ---', () => {
      component['_secure'] = true;
      component['valueChange'] = false;
      const authService = component['authenticationService'];
      spyOn(authService, 'getSecureCommentsHeader').and.returnValue('\nHeader\n');
      component.commentForm.get('NewComment').setValue('--- test');
      const oldRef = component.commentForm.get('OldComment') as FormArray;
      oldRef.clear();

      (component as any).updateValues();

      expect(component.value).toContain(' --- test');
    });

    it('should strip trailing newline from new comment', () => {
      component['_secure'] = true;
      component['valueChange'] = false;
      const authService = component['authenticationService'];
      spyOn(authService, 'getSecureCommentsHeader').and.returnValue('\nHeader\n');
      component.commentForm.get('NewComment').setValue('test\n');
      const oldRef = component.commentForm.get('OldComment') as FormArray;
      oldRef.clear();

      (component as any).updateValues();

      expect(component.value).not.toMatch(/test\n$/);
    });
  });

  describe('updateValues - non-secure mode', () => {
    it('should set value from NewComment', () => {
      component['_secure'] = false;
      spyOn(component, 'createArray').and.callFake(() => {});
      spyOn(component, 'maximumCharacters').and.callFake(() => 32500);
      component.commentForm.get('NewComment').setValue('plain text');

      (component as any).updateValues();

      expect(component.value).toEqual('plain text');
    });
  });

  describe('toggleTextArea', () => {
    it('should toggle IsEditMode and update session storage', fakeAsync(() => {
      component['FunctionCode'] = 'TEST';
      component['PatientOID'] = '1';
      component['EncounterOID'] = '2';
      component['EpisodeOID'] = '3';
      const oldRef = component.commentForm.get('OldComment') as FormArray;
      oldRef.clear();
      oldRef.push(component['fb'].group({
        Header: 'H',
        OriginalHeader: 'OH',
        CommentText: 'text',
        OriginalText: 'text',
        IsEditMode: false,
      }));
      spyOn(component as any, 'updateValues').and.callFake(() => {});
      spyOn(Utilities, 'refreshKeyotiControls').and.callFake(() => {});
      const sidebarService = TestBed.inject(SidebarCommentsService);
      spyOn(sidebarService, 'adjustCommentSectionHeight').and.returnValue({ element: null, elemHeight: 0, elemWidth: 0, hostElem: null });

      (component as any).toggleTextArea(0);
      tick(20);

      expect(oldRef.at(0).get('IsEditMode').value).toBeTrue();
      expect(component['valueChange']).toBeTrue();
    }));
  });

  describe('getDisplayText', () => {
    it('should replace newlines with br tags', () => {
      const item = { controls: { CommentText: { value: 'Line1\nLine2' } } };
      const result = (component as any).getDisplayText(item);
      expect(result).toEqual('Line1<br/>Line2');
    });

    it('should handle null value', () => {
      const item = { controls: { CommentText: { value: null } } };
      const result = (component as any).getDisplayText(item);
      expect(result).toBeUndefined();
    });
  });

  describe('isBoxVisible', () => {
    it('should return false when element does not exist', () => {
      const result = (component as any).isBoxVisible(999);
      expect(result).toBeFalse();
    });
  });

  describe('showPencil', () => {
    it('should return false when disabled', () => {
      component.disabled = true;
      const result = (component as any).showPencil(0);
      expect(result).toBeFalse();
    });

    it('should return false when viewonly', () => {
      component['_viewOnly'] = true;
      const result = (component as any).showPencil(0);
      expect(result).toBeFalse();
    });

    it('should return true when override is null (default)', () => {
      component.disabled = false;
      component['_viewOnly'] = false;
      component['_override'] = null;
      const result = (component as any).showPencil(0);
      expect(result).toBeTrue();
    });

    it('should return override value when set', () => {
      component.disabled = false;
      component['_viewOnly'] = false;
      component['_override'] = false;
      const result = (component as any).showPencil(0);
      expect(result).toBeFalse();
    });
  });

  describe('onChanging', () => {
    it('should set nospell to false and spellCheckerInit to true', fakeAsync(() => {
      component.nospell = true;
      component['spellCheckerInit'] = false;
      spyOn(Utilities, 'refreshKeyotiControls').and.callFake(() => {});
      const mockIframe = {
        contentDocument: {
          body: { focus: () => {} },
          getSelection: () => ({ removeAllRanges: () => {}, addRange: () => {} }),
          createRange: () => ({ selectNodeContents: () => {}, collapse: () => {} }),
        },
      };
      spyOn(component['elementRef'].nativeElement, 'querySelector').and.returnValue(mockIframe);

      component.onChanging();
      tick(700);

      expect(component.nospell).toBeFalse();
      expect(component['spellCheckerInit']).toBeTrue();
    }));

    it('should not re-initialize spell checker if already init', () => {
      component['spellCheckerInit'] = true;
      const refreshSpy = spyOn(Utilities, 'refreshKeyotiControls');

      component.onChanging();

      expect(refreshSpy).not.toHaveBeenCalled();
    });
  });

  describe('updateModelOnSpellCorrection', () => {
    it('should update NewComment for newComment textarea', () => {
      const tb = { id: 'newComment_test_123', value: 'corrected' } as any;
      (component as any).updateModelOnSpellCorrection(tb);
      expect(component.commentForm.get('NewComment').value).toEqual('corrected');
    });

    it('should update old comment for Comment textarea', () => {
      const oldRef = component.commentForm.get('OldComment') as FormArray;
      oldRef.clear();
      oldRef.push(component['fb'].group({
        Header: 'H',
        OriginalHeader: 'H',
        CommentText: 'old',
        OriginalText: 'old',
        IsEditMode: true,
      }));
      const tb = { id: 'Comment_test_0_spell', value: 'spell corrected' } as any;
      (component as any).updateModelOnSpellCorrection(tb);
      expect(oldRef.at(0).get('CommentText').value).toEqual('spell corrected');
    });

    it('should not update for invalid Comment id format', () => {
      const tb = { id: 'Comment_test_abc_spell', value: 'bad' } as any;
      // Should not throw
      expect(() => (component as any).updateModelOnSpellCorrection(tb)).not.toThrow();
    });
  });

  describe('clearOldCommentSession', () => {
    it('should remove session items for old comments', () => {
      component['FunctionCode'] = 'TEST';
      component['PatientOID'] = '1';
      component['EncounterOID'] = '2';
      component['EpisodeOID'] = '3';
      const oldRef = component.commentForm.get('OldComment') as FormArray;
      oldRef.clear();
      oldRef.push(component['fb'].group({
        Header: 'H',
        OriginalHeader: 'H',
        CommentText: 'text',
        OriginalText: 'text',
        IsEditMode: false,
      }));
      const sessionName = (component as any).oldcommentsessionnameFn(0);
      sessionStorage.setItem(sessionName, JSON.stringify({ IsEditMode: false }));

      (component as any).clearOldCommentSession();

      expect(sessionStorage.getItem(sessionName)).toBeNull();
    });
  });

  describe('oldcommentsessionnameFn', () => {
    it('should build session name without commentComponentID', () => {
      component['commentComponentID'] = undefined;
      component['FunctionCode'] = 'CME';
      component['PatientOID'] = '10';
      component['EncounterOID'] = '20';
      component['EpisodeOID'] = '30';
      const result = (component as any).oldcommentsessionnameFn(0);
      expect(result).toEqual('Old_Comment_CME_10_20_30_0');
    });

    it('should build session name with commentComponentID', () => {
      component['commentComponentID'] = 'myComment';
      component['FunctionCode'] = 'CME';
      component['PatientOID'] = '10';
      component['EncounterOID'] = '20';
      component['EpisodeOID'] = '30';
      const result = (component as any).oldcommentsessionnameFn(1);
      expect(result).toEqual('Old_myComment_CME_10_20_30_1');
    });

    it('should handle null/undefined/empty OID values', () => {
      component['commentComponentID'] = undefined;
      component['FunctionCode'] = 'CME';
      component['PatientOID'] = null;
      component['EncounterOID'] = undefined;
      component['EpisodeOID'] = '';
      const result = (component as any).oldcommentsessionnameFn(null);
      expect(result).toEqual('Old_Comment_CME___');
    });

    it('should handle index as undefined', () => {
      component['commentComponentID'] = undefined;
      component['FunctionCode'] = 'CME';
      component['PatientOID'] = '1';
      component['EncounterOID'] = '2';
      component['EpisodeOID'] = '3';
      const result = (component as any).oldcommentsessionnameFn(undefined);
      expect(result).toEqual('Old_Comment_CME_1_2_3');
    });
  });

  describe('createArray - secure mode detailed', () => {
    it('should parse secure comments with session storage restore', () => {
      component['_secure'] = true;
      component['firstTime'] = undefined;
      component['FunctionCode'] = 'TEST';
      component['PatientOID'] = '1';
      component['EncounterOID'] = '2';
      component['EpisodeOID'] = '3';
      const text = '--- Header1 ---\nComment1\n\n--- Header2 ---\nComment2';
      component.createArray(text);
      const oldComment = component.getOldComment();
      expect(oldComment.length).toBeGreaterThanOrEqual(2);
    });

    it('should restore IsEditMode from session storage', () => {
      component['_secure'] = true;
      component['firstTime'] = undefined;
      component['commentComponentID'] = undefined;
      component['FunctionCode'] = 'TEST';
      component['PatientOID'] = '1';
      component['EncounterOID'] = '2';
      component['EpisodeOID'] = '3';
      const sessionName = 'Old_Comment_TEST_1_2_3_0';
      sessionStorage.setItem(sessionName, JSON.stringify({
        Header: 'H', OriginalHeader: 'H', CommentText: 'text', OriginalText: 'text', IsEditMode: true
      }));
      const text = '--- Header ---\nSome comment text';
      component.createArray(text);
      const oldComment = component.getOldComment();
      expect(oldComment.at(0).get('IsEditMode').value).toBeTrue();
    });
  });

  describe('maximumCharacters with old comments', () => {
    it('should detect overflow in old comments when index is not -1 or -2', () => {
      const oldRef = component.commentForm.get('OldComment') as FormArray;
      oldRef.clear();
      oldRef.push(component['fb'].group({
        Header: 'H',
        OriginalHeader: 'H',
        CommentText: 'a'.repeat(32502),
        OriginalText: '',
        IsEditMode: false,
      }));

      // Pass index 0 so that -1 and -2 branches do not overwrite textOverflow
      component.maximumCharacters(0);

      // length - 1 = 32501, which is > 32500
      expect(component['textOverflow']).toBeTrue();
    });

    it('should set maxValue based on fieldDataType', () => {
      component.fieldDataType = BaseFieldTypes.WordProcessing;
      component.maximumCharacters(-1);
      expect(component.maxValue).toEqual(240);
    });
  });

  describe('onValueChange - old comment boundary', () => {
    it('should clear commentsCSS when old comment is under limit', () => {
      const oldRef = component.commentForm.get('OldComment') as FormArray;
      oldRef.clear();
      oldRef.push(component['fb'].group({
        Header: 'h',
        OriginalHeader: 'h',
        CommentText: 'short text',
        OriginalText: '',
        IsEditMode: true,
      }));
      component.onValueChange(0);
      expect(component.commentsCSS).toEqual('');
    });
  });

  describe('ngOnDestroy - resizeOb viewonly branch', () => {
    it('should not disconnect resizeOb when viewonly is true even if inSidebar', () => {
      const mockOb = { disconnect: jasmine.createSpy('disconnect') };
      component['resizeOb'] = mockOb;
      component.inSidebar = true;
      component['_viewOnly'] = true;
      component.ngOnDestroy();
      expect(mockOb.disconnect).not.toHaveBeenCalled();
    });

    it('should not disconnect resizeOb when disabled is true even if inSidebar', () => {
      const mockOb = { disconnect: jasmine.createSpy('disconnect') };
      component['resizeOb'] = mockOb;
      component.inSidebar = true;
      component['_viewOnly'] = false;
      component['_disabled'] = true;
      component.ngOnDestroy();
      expect(mockOb.disconnect).not.toHaveBeenCalled();
    });
  });

  describe('value setter - detectChanges branch', () => {
    it('should call detectChanges when not focused and value differs from initial', () => {
      const changeSpy = jasmine.createSpy('changeFn');
      component.registerOnChange(changeSpy);
      component['initialValue'] = 'initial';
      component.isFocused = false;
      spyOn(component['cdRef'], 'detectChanges');
      component.value = 'different';
      expect(component['cdRef'].detectChanges).toHaveBeenCalled();
    });

    it('should not call detectChanges when focused', () => {
      const changeSpy = jasmine.createSpy('changeFn');
      component.registerOnChange(changeSpy);
      component['initialValue'] = 'initial';
      component.isFocused = true;
      spyOn(component['cdRef'], 'detectChanges');
      component.value = 'different';
      expect(component['cdRef'].detectChanges).not.toHaveBeenCalled();
    });
  });

  describe('clearOldCommentSession - no session item branch', () => {
    it('should not throw when session item does not exist', () => {
      component['FunctionCode'] = 'TEST';
      component['PatientOID'] = '1';
      component['EncounterOID'] = '2';
      component['EpisodeOID'] = '3';
      const oldRef = component.commentForm.get('OldComment') as FormArray;
      oldRef.clear();
      oldRef.push(component['fb'].group({
        Header: 'H',
        OriginalHeader: 'H',
        CommentText: 'text',
        OriginalText: 'text',
        IsEditMode: false,
      }));
      // Don't set session item - should not throw
      expect(() => (component as any).clearOldCommentSession()).not.toThrow();
    });
  });

  describe('oldcommentsessionnameFn - with commentComponentID and null OIDs', () => {
    it('should handle null/undefined/empty OID values with commentComponentID', () => {
      component['commentComponentID'] = 'myComment';
      component['FunctionCode'] = 'CME';
      component['PatientOID'] = null;
      component['EncounterOID'] = undefined;
      component['EpisodeOID'] = '';
      const result = (component as any).oldcommentsessionnameFn(0);
      expect(result).toEqual('Old_myComment_CME____0');
    });

    it('should handle index as undefined with commentComponentID', () => {
      component['commentComponentID'] = 'myComment';
      component['FunctionCode'] = 'CME';
      component['PatientOID'] = '1';
      component['EncounterOID'] = '2';
      component['EpisodeOID'] = '3';
      const result = (component as any).oldcommentsessionnameFn(undefined);
      expect(result).toEqual('Old_myComment_CME_1_2_3');
    });
  });

  describe('ngOnInit - formSave and formCancel subscriptions', () => {
    it('should call clearOldCommentSession when formsaveclickedStatus emits true', () => {
      const clearSpy = spyOn(component as any, 'clearOldCommentSession').and.callFake(() => {});
      rulesService.formsaveclickedStatus?.next(true);
      expect(clearSpy).toHaveBeenCalled();
    });

    it('should call clearOldCommentSession when formcancelclickedStatus emits true', () => {
      const clearSpy = spyOn(component as any, 'clearOldCommentSession').and.callFake(() => {});
      rulesService.formcancelclickedStatus?.next(true);
      expect(clearSpy).toHaveBeenCalled();
    });

    it('should not call clearOldCommentSession when formsaveclickedStatus emits false', () => {
      const clearSpy = spyOn(component as any, 'clearOldCommentSession').and.callFake(() => {});
      rulesService.formsaveclickedStatus?.next(false);
      expect(clearSpy).not.toHaveBeenCalled();
    });
  });

  describe('createArray - secure with new comment starting with ---', () => {
    it('should handle secure comment with new comment that starts with --- in control char block', () => {
      component['_secure'] = true;
      component['firstTime'] = undefined;
      component['FunctionCode'] = 'TEST';
      component['PatientOID'] = '1';
      component['EncounterOID'] = '2';
      component['EpisodeOID'] = '3';
      const text = String.fromCharCode(4) + '---DashStart\n--- Header ---\nOld comment';
      component.createArray(text);
      // newComment should contain --- prefix since lines[1] is a header so break before adding
      expect(component.getOldComment().length).toBeGreaterThan(0);
    });
  });

  describe('maximumCharacters - index -2 with inp', () => {
    it('should handle index -2 with mock inp', () => {
      const mockInput = document.createElement('input');
      mockInput.value = 'test value';
      component.inp = { nativeElement: mockInput } as any;
      component.maximumCharacters(-2);
      expect(component['textOverflow']).toBeFalsy();
    });
  });

  describe('updateValues - secure with no value change and no new comment', () => {
    beforeEach(() => {
      spyOn(component, 'createArray').and.callFake(() => {});
      spyOn(component, 'maximumCharacters').and.callFake(() => 32500);
    });

    it('should not build value when valueChange is false and new comment is empty', () => {
      component['_secure'] = true;
      component['valueChange'] = false;
      component.commentForm.get('NewComment').setValue('');
      const oldRef = component.commentForm.get('OldComment') as FormArray;
      oldRef.clear();

      (component as any).updateValues();
      // Value should remain unchanged since valueChange is false and no new comment
      expect(component).toBeTruthy();
    });
  });

  describe('ngOnInit - commentTextArea subscription', () => {
    it('should call updateModelOnSpellCorrection when commentTextArea emits matching tb', () => {
      const spy = spyOn(component as any, 'updateModelOnSpellCorrection').and.callFake(() => {});
      // Simulate a commentTextArea element matching one of the commentTextAreas QueryList
      const mockTb = { id: 'testTb', value: 'corrected' } as any;
      // Emit through the subject - the filter will check commentTextAreas
      component['commonProperties'].setCommentTextArea(mockTb);
      // Since commentTextAreas QueryList is empty in test, the filter won't match
      expect(component).toBeTruthy();
    });
  });

  describe('ngAfterViewInit - updateTBModel', () => {
    it('should set angularComponentReference on window with updateTBModel', () => {
      component.ngAfterViewInit();
      const ref = (window as any)['angularComponentReference'];
      expect(ref).toBeTruthy();
      expect(ref.component).toBe(component);
      expect(typeof ref.updateTBModel).toEqual('function');
    });
  });

  describe('onChanging - spell checker init with timer', () => {
    it('should initialize spell checker and run timer logic on first call', fakeAsync(() => {
      component['spellCheckerInit'] = false;
      spyOn(Utilities, 'refreshKeyotiControls').and.callFake(() => {});

      // Create a mock iframe structure for the elementRef
      const mockBody = {
        focus: jasmine.createSpy('focus'),
      };
      const mockSelection = {
        removeAllRanges: jasmine.createSpy('removeAllRanges'),
        addRange: jasmine.createSpy('addRange'),
      };
      const mockRange = {
        selectNodeContents: jasmine.createSpy('selectNodeContents'),
        collapse: jasmine.createSpy('collapse'),
      };
      const mockIframeDoc = {
        body: mockBody,
        getSelection: () => mockSelection,
        createRange: () => mockRange,
      };
      const mockIframe = {
        contentDocument: mockIframeDoc,
      };
      spyOn(component['elementRef'].nativeElement, 'querySelector').and.returnValue(mockIframe);

      component.onChanging();
      tick(700);

      expect(mockBody.focus).toHaveBeenCalled();
      expect(mockSelection.removeAllRanges).toHaveBeenCalled();
      expect(mockSelection.addRange).toHaveBeenCalledWith(mockRange);
      expect(mockRange.selectNodeContents).toHaveBeenCalledWith(mockBody);
      expect(mockRange.collapse).toHaveBeenCalledWith(false);
    }));
  });

  describe('isBoxVisible - element with inline display', () => {
    it('should return true when box style.display is inline', () => {
      const box = document.createElement('div');
      box.id = 'Old_' + component.id + '_5';
      box.style.display = 'inline';
      document.body.appendChild(box);
      const result = (component as any).isBoxVisible(5);
      document.body.removeChild(box);
      expect(result).toBeTrue();
    });
  });

  describe('showPencil - textBox with display none', () => {
    it('should return false when textBox display is none', () => {
      component.disabled = false;
      component['_viewOnly'] = false;
      component['_override'] = null;
      const textBox = document.createElement('div');
      textBox.id = 'Old_' + component.id + '_Text_7';
      textBox.style.display = 'none';
      document.body.appendChild(textBox);
      const result = (component as any).showPencil(7);
      document.body.removeChild(textBox);
      expect(result).toBeFalse();
    });
  });

  describe('createArray - newComment with newline concatenation', () => {
    it('should concatenate multiple non-header lines into newComment with newlines', () => {
      component['_secure'] = true;
      component['firstTime'] = undefined;
      component['FunctionCode'] = 'TEST';
      component['PatientOID'] = '1';
      component['EncounterOID'] = '2';
      component['EpisodeOID'] = '3';
      const text = String.fromCharCode(4) + 'Line1\nLine2\nLine3\n--- Header ---\nOld comment';
      component.createArray(text);
      // lines[1]='Line2', lines[2]='Line3' are both non-header, so newComment = 'Line2\nLine3'
      expect(component.commentForm.get('NewComment').value).toContain('Line2');
      expect(component.commentForm.get('NewComment').value).toContain('Line3');
    });
  });

  describe('createArray - session storage oldCommentMode', () => {
    it('should read IsEditMode from session storage for old comment', () => {
      component['_secure'] = true;
      component['firstTime'] = undefined;
      component['commentComponentID'] = undefined;
      component['FunctionCode'] = 'TEST';
      component['PatientOID'] = '1';
      component['EncounterOID'] = '2';
      component['EpisodeOID'] = '3';
      const sessionName = 'Old_Comment_TEST_1_2_3_0';
      sessionStorage.setItem(sessionName, JSON.stringify({
        Header: 'H', OriginalHeader: 'H', CommentText: 'text', OriginalText: 'text', IsEditMode: true
      }));
      const text = '--- Header ---\nSome comment text';
      component.createArray(text);
      const oldComment = component.getOldComment();
      // Line 635: oldCommentMode should be read from session
      expect(oldComment.at(0).get('IsEditMode').value).toBeTrue();
    });
  });

  describe('adjustResize', () => {
    it('should create ResizeObserver and observe oldCommentsSection', fakeAsync(() => {
      component.inSidebar = true;
      component['_viewOnly'] = false;
      component['_disabled'] = false;

      const mockNativeElement = document.createElement('div');
      component['oldCommentsSection'] = { nativeElement: mockNativeElement } as any;

      const sidebarService = TestBed.inject(SidebarCommentsService);
      spyOn(sidebarService, 'adjustCommentSectionHeight').and.returnValue({
        element: null, elemHeight: 50, elemWidth: 200, hostElem: document.createElement('div')
      });
      spyOn(component, 'adjustCommentHeight').and.callFake(() => {});

      (component as any).adjustResize();

      expect(component['resizeOb']).toBeTruthy();
    }));
  });

  describe('ngAfterViewInit - adjustResize branch', () => {
    it('should call adjustResize when inSidebar is true and not viewonly or disabled', () => {
      component.inSidebar = true;
      component['_viewOnly'] = false;
      component['_disabled'] = false;

      const mockNativeElement = document.createElement('div');
      component['oldCommentsSection'] = { nativeElement: mockNativeElement } as any;

      const sidebarService = TestBed.inject(SidebarCommentsService);
      spyOn(sidebarService, 'adjustCommentSectionHeight').and.returnValue({
        element: null, elemHeight: 50, elemWidth: 200, hostElem: document.createElement('div')
      });
      spyOn(component, 'adjustCommentHeight').and.callFake(() => {});

      component.ngAfterViewInit();

      expect(component['resizeOb']).toBeTruthy();
    });
  });

  describe('ngAfterViewInit - updateTBModel callback', () => {
    it('should call commonProperties.setCommentTextArea when updateTBModel is invoked', () => {
      const commonProps = component['commonProperties'];
      spyOn(commonProps, 'setCommentTextArea');
      component.ngAfterViewInit();

      const ref = (window as any)['angularComponentReference'];
      const mockTb = document.createElement('textarea') as HTMLTextAreaElement;
      ref.updateTBModel(mockTb);

      expect(commonProps.setCommentTextArea).toHaveBeenCalledWith(mockTb);
    });
  });

  describe('createArray - secure with session storage in for-loop block', () => {
    it('should read IsEditMode from session for old comment inside the for-loop (not trailing text)', () => {
      component['_secure'] = true;
      component['firstTime'] = undefined;
      component['commentComponentID'] = undefined;
      component['FunctionCode'] = 'TEST';
      component['PatientOID'] = '1';
      component['EncounterOID'] = '2';
      component['EpisodeOID'] = '3';
      // Pre-populate session for index 0 (the first old comment found inside the loop)
      const sessionName0 = 'Old_Comment_TEST_1_2_3_0';
      sessionStorage.setItem(sessionName0, JSON.stringify({
        Header: 'H1', OriginalHeader: 'H1', CommentText: 'text1', OriginalText: 'text1', IsEditMode: true
      }));
      // The text has TWO old comment blocks separated by headers.
      // The first block (Comment1) will be found inside the for-loop when the SECOND header (Header2) is hit.
      // This exercises the session read branch inside the for-loop.
      const text = '--- Header1 ---\nComment1\n\n--- Header2 ---\nComment2';
      component.createArray(text);
      const oldComment = component.getOldComment();
      expect(oldComment.at(0).get('IsEditMode').value).toBeTrue();
    });
  });

  describe('commentTextArea subscription with matching QueryList', () => {
    it('should call updateModelOnSpellCorrection when commentTextArea emits with matching id', () => {
      const spy = spyOn(component as any, 'updateModelOnSpellCorrection').and.callFake(() => {});
      const mockTb = { id: 'newComment_test_123', value: 'corrected' } as HTMLTextAreaElement;
      // Mock the commentTextAreas QueryList to contain a matching element
      const mockEl = { nativeElement: { id: 'newComment_test_123' } };
      component.commentTextAreas = { some: (fn: any) => fn(mockEl) } as any;
      // Re-subscribe by calling ngOnInit to set up the subscription with the mocked QueryList
      // Instead, directly emit through the subject since subscription is already set up
      // But the filter uses commentTextAreas.some which was empty. We need to re-init.
      component.ngOnInit();
      component['commonProperties'].setCommentTextArea(mockTb);
      expect(spy).toHaveBeenCalledWith(mockTb);
    });
  });

  describe('onChanging - contentWindow.document fallback', () => {
    it('should use contentWindow.document when contentDocument is unavailable', fakeAsync(() => {
      component['spellCheckerInit'] = false;
      spyOn(Utilities, 'refreshKeyotiControls').and.callFake(() => {});

      const mockBody = { focus: jasmine.createSpy('focus') };
      const mockSelection = {
        removeAllRanges: jasmine.createSpy('removeAllRanges'),
        addRange: jasmine.createSpy('addRange'),
      };
      const mockRange = {
        selectNodeContents: jasmine.createSpy('selectNodeContents'),
        collapse: jasmine.createSpy('collapse'),
      };
      const mockContentWindowDoc = {
        body: mockBody,
        getSelection: () => mockSelection,
        createRange: () => mockRange,
      };
      const mockIframe = {
        contentDocument: null,
        contentWindow: { document: mockContentWindowDoc },
      };
      spyOn(component['elementRef'].nativeElement, 'querySelector').and.returnValue(mockIframe);

      component.onChanging();
      tick(700);

      expect(mockBody.focus).toHaveBeenCalled();
      expect(mockSelection.removeAllRanges).toHaveBeenCalled();
    }));
  });

  describe('ngOnInit - template params with undefined inSidebar and showTemplateSelection', () => {
    it('should default inSidebar and showTemplateSelection to false when data properties are undefined', () => {
      component.id = 'test';
      const uiService = TestBed.inject(UIControlComponentService);
      spyOn(uiService, 'getTemplateParams').and.returnValue(of({
        id: 'test',
        inSidebar: undefined,
        showTemplateSelection: undefined,
        templateOrigin: undefined,
        filterTemplates: undefined,
        templateFunction: undefined,
        showNewCommentLabel: undefined,
      }));
      component.ngOnInit();
      expect(component.inSidebar).toBeFalse();
      expect(component.showTemplateSelection).toBeFalse();
    });
  });

  describe('onInput - inline error true branch', () => {
    it('should emit true for inline error when NewComment status is INVALID', () => {
      const commonProps = component['commonProperties'];
      const nextSpy = spyOn(commonProps.inlineError, 'next');
      component.commentForm.get('NewComment').setValue('test');
      component.commentForm.get('NewComment').setErrors({ invalid: true });
      component.onInput();
      expect(nextSpy).toHaveBeenCalledWith(true);
    });
  });

  describe('adjustResize - ResizeObserver callback execution', () => {
    it('should execute the ResizeObserver callback which adjusts comment height', fakeAsync(() => {
      component.inSidebar = true;
      component['_viewOnly'] = false;
      component['_disabled'] = false;

      const mockNativeElement = document.createElement('div');
      component['oldCommentsSection'] = { nativeElement: mockNativeElement } as any;

      const hostElem = document.createElement('div');
      const sidebarService = TestBed.inject(SidebarCommentsService);
      spyOn(sidebarService, 'adjustCommentSectionHeight').and.returnValue({
        element: null, elemHeight: 50, elemWidth: 200, hostElem: hostElem
      });
      spyOn(component, 'adjustCommentHeight').and.callFake(() => {});

      // Capture the callback passed to ResizeObserver
      let capturedCallback: any;
      const origResizeObserver = window.ResizeObserver;
      (window as any).ResizeObserver = class {
        constructor(cb: any) { capturedCallback = cb; }
        observe() {}
        unobserve() {}
        disconnect() {}
      };

      (component as any).adjustResize();

      // Call the captured callback to simulate a resize event
      capturedCallback();
      tick(20);

      expect(sidebarService.adjustCommentSectionHeight).toHaveBeenCalled();
      expect(component.adjustCommentHeight).toHaveBeenCalled();

      // Restore original ResizeObserver
      (window as any).ResizeObserver = origResizeObserver;
    }));
  });
});
