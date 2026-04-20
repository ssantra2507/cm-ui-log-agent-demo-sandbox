import { NO_ERRORS_SCHEMA, SecurityContext } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { DomSanitizer } from '@angular/platform-browser';
import { MidasFunctions } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { UserpromptsComponent } from './userprompts.component';

describe('UserpromptsComponent', () => {
  let component: UserpromptsComponent;
  let fixture: ComponentFixture<UserpromptsComponent>;

  const modalRefMock = {
    hide: jasmine.createSpy('hide'),
  };

  const sanitizerMock = {
    sanitize: jasmine.createSpy('sanitize').and.callFake((_ctx: SecurityContext, data: string) => data),
  };

  const cmValidatorsMock = {
    noInvalidCacheCharacters: jasmine.createSpy('noInvalidCacheCharacters').and.returnValue(() => null),
  };

  const helpServiceMock = {
    getFieldHelp: jasmine.createSpy('getFieldHelp'),
  };

  beforeEach(async () => {
    modalRefMock.hide.calls.reset();
    sanitizerMock.sanitize.calls.reset();
    cmValidatorsMock.noInvalidCacheCharacters.calls.reset();
    helpServiceMock.getFieldHelp.calls.reset();

    await TestBed.configureTestingModule({
      declarations: [UserpromptsComponent],
      imports: [ReactiveFormsModule],
      providers: [
        { provide: BsModalRef, useValue: modalRefMock },
        { provide: DomSanitizer, useValue: sanitizerMock },
        { provide: CMValidators, useValue: cmValidatorsMock },
        { provide: HelpService, useValue: helpServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(UserpromptsComponent);
    component = fixture.componentInstance;
    // Set prompts before ngOnInit since it's used in createForm
    component.prompts = ['Field1', 'Field2'];
  });

  describe('INITIAL STATE', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should have default property values', () => {
      expect(component.errorMessage).toBe('');
      expect(component.title).toBeUndefined();
      expect(component.functionCode).toBeUndefined();
    });
  });

  describe('@Input/@Output BINDINGS', () => {
    it('should have save EventEmitter', () => {
      expect(component.save).toBeTruthy();
    });
  });

  describe('ngOnInit', () => {
    it('should create userPromptForm from prompts', () => {
      component.ngOnInit();
      expect(component.userPromptForm).toBeTruthy();
      expect(component.userPromptForm.contains('Field1')).toBeTrue();
      expect(component.userPromptForm.contains('Field2')).toBeTrue();
    });
  });

  describe('createForm', () => {
    it('should create a FormGroup with controls for each prompt', () => {
      const form = component.createForm(['A', 'B', 'C']);
      expect(Object.keys(form.controls).length).toBe(3);
      expect(form.contains('A')).toBeTrue();
      expect(form.contains('B')).toBeTrue();
      expect(form.contains('C')).toBeTrue();
    });

    it('should create controls with empty default value', () => {
      const form = component.createForm(['X']);
      expect(form.controls['X'].value).toBe('');
    });

    it('should apply noInvalidCacheCharacters validator', () => {
      component.createForm(['V']);
      expect(cmValidatorsMock.noInvalidCacheCharacters).toHaveBeenCalled();
    });

    it('should handle empty prompts array', () => {
      const form = component.createForm([]);
      expect(Object.keys(form.controls).length).toBe(0);
    });
  });

  describe('ngOnDestroy', () => {
    it('should not throw', () => {
      component.ngOnInit();
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  describe('sendPrompts', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should emit form values via save EventEmitter', () => {
      spyOn(component.save, 'emit');
      component.userPromptForm.controls['Field1'].setValue('val1');
      component.userPromptForm.controls['Field2'].setValue('val2');
      component.sendPrompts();
      expect(component.save.emit).toHaveBeenCalledWith({ Field1: 'val1', Field2: 'val2' });
    });

    it('should hide the modal', () => {
      component.sendPrompts();
      expect(modalRefMock.hide).toHaveBeenCalled();
    });
  });

  describe('close', () => {
    it('should hide the modal', () => {
      component.close();
      expect(modalRefMock.hide).toHaveBeenCalled();
    });
  });

  describe('sanitizeHTML', () => {
    it('should call sanitizer with HTML context', () => {
      component.sanitizeHTML('<b>test</b>');
      expect(sanitizerMock.sanitize).toHaveBeenCalledWith(SecurityContext.HTML, '<b>test</b>');
    });

    it('should return sanitized value', () => {
      sanitizerMock.sanitize.and.returnValue('clean');
      const result = component.sanitizeHTML('<script>alert(1)</script>');
      expect(result).toBe('clean');
    });
  });

  describe('loadHelpDocument', () => {
    it('should call getFieldHelp for Risk Management when functionCode is RE', () => {
      component.functionCode = MidasFunctions.RE;
      component.loadHelpDocument();
      expect(helpServiceMock.getFieldHelp).toHaveBeenCalledWith('Risk Event Entry', 'UserPrompts', 'CareMgmt');
    });

    it('should call getFieldHelp with nulls when functionCode is EE', () => {
      component.functionCode = MidasFunctions.EE;
      component.loadHelpDocument();
      expect(helpServiceMock.getFieldHelp).toHaveBeenCalledWith(null, null, null);
    });

    it('should call getFieldHelp with empty strings as fallback for other function codes', () => {
      component.functionCode = 'OTHER' as any;
      component.loadHelpDocument();
      expect(helpServiceMock.getFieldHelp).toHaveBeenCalledWith('', '', 'CareMgmt');
    });

    it('should call getFieldHelp with empty strings when functionCode is undefined', () => {
      component.functionCode = undefined;
      component.loadHelpDocument();
      expect(helpServiceMock.getFieldHelp).toHaveBeenCalledWith('', '', 'CareMgmt');
    });
  });
});
