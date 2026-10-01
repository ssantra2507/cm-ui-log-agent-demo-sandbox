import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FocusRestrictionInnerModalComponent } from './focus-restriction-inner-modal.component';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { DictionaryService } from 'src/cm-services/public-api';
import { of, Subject } from 'rxjs';
import { CMValidators } from 'src/cm-core/classes/validators';
import { AuthService, CoreService, Dictionary, HelpService } from 'projects/cm-midas-api';
import { UntypedFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { Keepalive } from '@ng-idle/keepalive';
import { Injectable, NO_ERRORS_SCHEMA } from '@angular/core';
import { ToastrModule } from 'ngx-toastr';
import { HelpService as Helper } from 'src/cm-help/service/help.service';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FocusRestrictionModalComponent } from '../../focus-restriction-modal/focus-restriction-modal.component';

@Injectable()
class MockExpiry extends IdleExpiry {
  public lastDate: Date;
  public mockNow: Date;

  last(value?: Date): Date {
    if (value !== void 0) {
      this.lastDate = value;
    }
    return this.lastDate;
  }

  now(): Date {
    return this.mockNow || new Date();
  }
}

describe('FocusRestrictionInnerModalComponent', () => {
  let component: FocusRestrictionInnerModalComponent;
  let fixture: ComponentFixture<FocusRestrictionInnerModalComponent>;
  let dictionaryService: DictionaryService;
  let modalService: BsModalService;
  let helpService: Helper;
  let modalRef: BsModalRef;

  const mockDictionaryResponse = {
    NumResults: 0,
    Results: { Dict: [] },
    ColumnHeaders: [],
    ColumnWidths: [],
    Title: '',
  };

  beforeEach(async () => {
    const dictionaryServiceStub = jasmine.createSpyObj('DictionaryService', [
      'saveDictionaryEntry',
      'getAutoAssignCode',
      'cancelAutoAssignCode',
      'getDictionary',
      'selectedValuePass',
    ]);
    dictionaryServiceStub.saveDictionaryEntry.and.returnValue(of(123));
    dictionaryServiceStub.getAutoAssignCode.and.returnValue(of('AUTO123'));
    dictionaryServiceStub.cancelAutoAssignCode.and.returnValue(of(null));
    dictionaryServiceStub.getDictionary.and.returnValue(of(mockDictionaryResponse));

    const modalServiceStub = jasmine.createSpyObj('BsModalService', ['show', 'hide']);
    const modalRefStub = jasmine.createSpyObj('BsModalRef', ['hide']);
    const helpServiceStub = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);

    await TestBed.configureTestingModule({
      declarations: [FocusRestrictionInnerModalComponent],
      imports: [ToastrModule.forRoot(), HttpClientTestingModule, ReactiveFormsModule],
      providers: [
        AuthService,
        { provide: BsModalRef, useValue: modalRefStub },
        { provide: BsModalService, useValue: modalServiceStub },
        { provide: DictionaryService, useValue: dictionaryServiceStub },
        CMValidators,
        CoreService,
        HelpService,
        { provide: Helper, useValue: helpServiceStub },
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        Keepalive,
        UntypedFormBuilder,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    dictionaryService = TestBed.inject(DictionaryService);
    modalService = TestBed.inject(BsModalService);
    helpService = TestBed.inject(Helper);
    modalRef = TestBed.inject(BsModalRef);

    fixture = TestBed.createComponent(FocusRestrictionInnerModalComponent);
    component = fixture.componentInstance;

    // Set default test data
    component.dictionaryType = Dictionary.FocusRestriction105;
    component.dictionaryName = 'FOCUS RESTRICTION';
  });

  afterEach(() => {
    if (fixture) {
      fixture.destroy();
    }
  });

  describe('Component Initialization', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize with default values', () => {
      expect(component.title).toBe('Add to dictionary');
      expect(component.inEditMode).toBe(false);
      expect(component.uniqueDescription).toBe(true);
      expect(component.uniqueCode).toBe(true);
      expect(component.autoAssignedCode).toBe('');
    });

    it('should detect iOS device on initialization', () => {
      expect(component.isTabDevice).toBeDefined();
      expect(component.isIOSDevice).toBeDefined();
    });

    it('should initialize restrictionData with default values', () => {
      expect(component.restrictionData).toEqual({
        desc: '',
        code: '',
        OID: 0,
      });
    });
  });

  describe('ngOnInit', () => {
    it('should initialize restricionInnerForm with empty values', () => {
      component.restrictionData = { desc: '', code: '', OID: 0 };
      component.ngOnInit();

      expect(component.restricionInnerForm).toBeDefined();
      expect(component.restricionInnerForm.get('description').value).toBe('');
      expect(component.restricionInnerForm.get('code').value).toBe('');
    });

    it('should initialize restricionInnerForm with provided values', () => {
      component.restrictionData = { desc: 'Test Description', code: 'TEST123', OID: 5 };
      component.ngOnInit();

      expect(component.restricionInnerForm.get('description').value).toBe('Test Description');
      expect(component.restricionInnerForm.get('code').value).toBe('TEST123');
    });

    it('should initialize dictParams with correct values', () => {
      component.ngOnInit();

      expect(component.dictParams).toEqual({
        DictNum: Dictionary.FocusRestriction105,
        DisplayFields: 'DefaultValue',
        IndexExactMatch: 'FirstSecondThird',
        MaxToReturn: 1,
      });
    });

    it('should set up form validators', () => {
      component.ngOnInit();

      const descControl = component.restricionInnerForm.get('description');
      const codeControl = component.restricionInnerForm.get('code');

      expect(descControl.hasError('required')).toBe(true);
      expect(codeControl.hasError('required')).toBe(true);
    });

    it('should call checkCodeIsUnique on initialization', () => {
      spyOn(component, 'checkCodeIsUnique');
      component.ngOnInit();

      expect(component.checkCodeIsUnique).toHaveBeenCalled();
    });

    it('should handle null restrictionData values', () => {
      component.restrictionData = { desc: null, code: null, OID: 0 };
      component.ngOnInit();

      expect(component.restricionInnerForm.get('description').value).toBe('');
      expect(component.restricionInnerForm.get('code').value).toBe('');
    });
  });

  describe('saveDictData', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should save dictionary data when form is valid', fakeAsync(() => {
      component.restricionInnerForm.patchValue({
        description: 'Test Description',
        code: 'TEST123',
      });
      component.inEditMode = false;

      component.saveDictData();
      tick();

      expect(dictionaryService.saveDictionaryEntry).toHaveBeenCalled();
    }));

    it('should not save dictionary data when form is invalid', () => {
      component.restricionInnerForm.patchValue({
        description: '',
        code: '',
      });

      component.saveDictData();

      expect(dictionaryService.saveDictionaryEntry).not.toHaveBeenCalled();
    });

    it('should use OID when in edit mode', fakeAsync(() => {
      // Unsubscribe to prevent valueChanges from triggering
      component.ngOnDestroy();

      component.inEditMode = true;
      component.restrictionData = { desc: 'Test', code: 'TEST', OID: 42 };
      component.restricionInnerForm.patchValue({
        description: 'Updated Description',
        code: 'UPDATED',
      });

      // Capture OID before it gets mutated by the subscribe callback
      let capturedOID: number;
      (dictionaryService.saveDictionaryEntry as jasmine.Spy).and.callFake((params) => {
        capturedOID = params.OID;
        return of(123);
      });

      component.saveDictData();
      tick();

      expect(dictionaryService.saveDictionaryEntry).toHaveBeenCalled();
      expect(capturedOID).toBe(42);
    }));

    it('should use OID 0 when not in edit mode', fakeAsync(() => {
      // Unsubscribe to prevent valueChanges from triggering
      component.ngOnDestroy();

      component.inEditMode = false;
      component.restricionInnerForm.patchValue({
        description: 'New Description',
        code: 'NEW123',
      });

      // Capture OID before it gets mutated by the subscribe callback
      let capturedOID: number;
      (dictionaryService.saveDictionaryEntry as jasmine.Spy).and.callFake((params) => {
        capturedOID = params.OID;
        return of(123);
      });

      component.saveDictData();
      tick();

      expect(dictionaryService.saveDictionaryEntry).toHaveBeenCalled();
      expect(capturedOID).toBe(0);
    }));

    it('should close modal after successful save', fakeAsync(() => {
      // Unsubscribe to prevent valueChanges from triggering
      component.ngOnDestroy();

      spyOn(component, 'closeModal');
      component.restricionInnerForm.patchValue({
        description: 'Test Description',
        code: 'TEST123',
      });

      component.saveDictData();
      tick();

      expect(component.closeModal).toHaveBeenCalledWith(true, jasmine.any(Object));
    }));

    it('should include correct parameters in save request', fakeAsync(() => {
      // Unsubscribe to prevent valueChanges from triggering
      component.ngOnDestroy();
      // Prevent auto-assignment logic from triggering
      component['isAutogeneratedCode'] = true;

      component.dictionaryName = 'FOCUS RESTRICTION';
      component.dictionaryType = Dictionary.FocusRestriction105;
      component.restricionInnerForm.patchValue({
        description: 'Test Description',
        code: 'TEST123',
      });

      // Capture the parameters
      let capturedParams: any;
      (dictionaryService.saveDictionaryEntry as jasmine.Spy).and.callFake((params) => {
        capturedParams = { ...params };
        return of(123);
      });

      component.saveDictData();
      tick();

      expect(dictionaryService.saveDictionaryEntry).toHaveBeenCalled();
      expect(capturedParams.DictionaryName).toBe('FOCUS RESTRICTION');
      expect(capturedParams.DictionaryNumber).toBe(Dictionary.FocusRestriction105);
      expect(capturedParams.DisplayValue).toBe('Test Description');
      expect(capturedParams.Code).toBe('TEST123');
    }));
  });

  describe('getAutoAssignedCode', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should get auto assigned code from service', fakeAsync(() => {
      component.getAutoAssignedCode();
      tick();

      expect(dictionaryService.getAutoAssignCode).toHaveBeenCalledWith(Dictionary.FocusRestriction105);
      expect(component.autoAssignedCode).toBe('AUTO123');
      expect(component.restricionInnerForm.get('code').value).toBe('AUTO123');
    }));

    it('should update form with auto assigned code', fakeAsync(() => {
      component.restricionInnerForm.get('code').setValue('');

      component.getAutoAssignedCode();
      tick();

      expect(component.restricionInnerForm.get('code').value).toBe('AUTO123');
    }));

    it('should store auto assigned code for later cancellation', fakeAsync(() => {
      component.getAutoAssignedCode();
      tick();

      expect(component.autoAssignedCode).toBe('AUTO123');
    }));
  });

  describe('cancelAutoAssignedCode', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should cancel auto assigned code', fakeAsync(() => {
      component.autoAssignedCode = 'AUTO123';

      component.cancelAutoAssignedCode();
      tick();

      expect(dictionaryService.cancelAutoAssignCode).toHaveBeenCalledWith(
        Dictionary.FocusRestriction105,
        'AUTO123'
      );
      expect(component.autoAssignedCode).toBe('');
    }));

    it('should reset autoAssignedCode to empty string', fakeAsync(() => {
      component.autoAssignedCode = 'AUTO123';

      component.cancelAutoAssignedCode();
      tick();

      expect(component.autoAssignedCode).toBe('');
    }));

    it('should handle empty autoAssignedCode', fakeAsync(() => {
      component.autoAssignedCode = '';

      component.cancelAutoAssignedCode();
      tick();

      expect(dictionaryService.cancelAutoAssignCode).toHaveBeenCalledWith(Dictionary.FocusRestriction105, '');
    }));
  });

  describe('closeModal', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should hide modal when called', () => {
      component.closeModal();

      expect(modalRef.hide).toHaveBeenCalled();
    });

    it('should cancel auto assigned code when not saved and code was auto assigned', () => {
      spyOn(component, 'cancelAutoAssignedCode');
      component.autoAssignedCode = 'AUTO123';

      component.closeModal(false);

      expect(component.cancelAutoAssignedCode).toHaveBeenCalled();
    });

    it('should cancel auto assigned code when saved but code was changed', fakeAsync(() => {
      spyOn(component, 'cancelAutoAssignedCode');
      component.autoAssignedCode = 'AUTO123';
      component.restricionInnerForm.patchValue({
        description: 'Test',
        code: 'MANUAL456',
      });

      component.closeModal(true);

      expect(component.cancelAutoAssignedCode).toHaveBeenCalled();
    }));

    it('should not cancel auto assigned code when saved and code was not changed', () => {
      spyOn(component, 'cancelAutoAssignedCode');
      component.autoAssignedCode = 'AUTO123';
      component.restricionInnerForm.patchValue({
        description: 'Test',
        code: 'AUTO123',
      });

      component.closeModal(true);

      expect(component.cancelAutoAssignedCode).not.toHaveBeenCalled();
    });

    it('should call selectedValuePass with saveParams', () => {
      const saveParams = { OID: 123, Code: 'TEST' };

      component.closeModal(true, saveParams);

      expect(dictionaryService.selectedValuePass).toHaveBeenCalledWith(saveParams);
    });

    it('should call selectedValuePass with undefined when no params provided', () => {
      component.closeModal(false);

      expect(dictionaryService.selectedValuePass).toHaveBeenCalledWith(undefined);
    });
  });

  describe('reDirectLookDictModal', () => {
    it('should hide current modal', () => {
      component.reDirectLookDictModal();

      expect(modalRef.hide).toHaveBeenCalled();
    });

    it('should show FocusRestrictionModalComponent', () => {
      component.reDirectLookDictModal();

      expect(modalService.show).toHaveBeenCalledWith(FocusRestrictionModalComponent, jasmine.any(Object));
    });

    it('should set modal options correctly', () => {
      component.reDirectLookDictModal();

      const callArgs = (modalService.show as jasmine.Spy).calls.mostRecent().args[1];
      expect(callArgs.initialState.title).toBe('Focus restrictions dictionary');
      expect(callArgs.initialState.cancelbuttontext).toBe('Cancel');
      expect(callArgs.ignoreBackdropClick).toBe(false);
    });
  });

  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument', () => {
      component.loadHelpDocument();

      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('');
    });
  });

  describe('validationError', () => {
    beforeEach(() => {
      component.ngOnInit();
      spyOn(Utilities, 'validationError').and.returnValue('Validation error message');
    });

    it('should call Utilities.validationError with correct parameters', () => {
      const control = component.restricionInnerForm.get('code');

      component.validationError(control, 'Code');

      expect(Utilities.validationError).toHaveBeenCalledWith(control, 'Code', control.touched);
    });

    it('should call Utilities.validationError without label', () => {
      const control = component.restricionInnerForm.get('description');

      component.validationError(control);

      expect(Utilities.validationError).toHaveBeenCalledWith(control, '', control.touched);
    });

    it('should return validation error message', () => {
      const control = component.restricionInnerForm.get('code');

      const result = component.validationError(control, 'Code');

      expect(result).toBe('Validation error message');
    });
  });

  describe('verifyDetailsExists', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should verify code uniqueness when isCode is true', fakeAsync(() => {
      // Unsubscribe to prevent valueChanges from auto-assigning code
      component.ngOnDestroy();
      // Prevent auto-assignment logic from triggering
      component['isAutogeneratedCode'] = true;

      component.restricionInnerForm.get('code').setValue('TEST123');
      component.inEditMode = false;

      component.verifyDetailsExists(true);
      tick();

      expect(dictionaryService.getDictionary).toHaveBeenCalled();
      const callArgs = (dictionaryService.getDictionary as jasmine.Spy).calls.mostRecent().args[1];
      expect(callArgs.SearchColumn).toBe('Code');
      expect(callArgs.Input).toBe(']TEST123');
    }));

    it('should verify description uniqueness when isCode is false', fakeAsync(() => {
      component.restricionInnerForm.get('description').setValue('Test Description');
      component.inEditMode = false;

      component.verifyDetailsExists(false);
      tick();

      expect(dictionaryService.getDictionary).toHaveBeenCalled();
      const callArgs = (dictionaryService.getDictionary as jasmine.Spy).calls.mostRecent().args[1];
      expect(callArgs.SearchColumn).toBe('Description');
      expect(callArgs.Input).toBe(']Test Description');
    }));

    it('should default to the description check when isCode is omitted', fakeAsync(() => {
      component.restricionInnerForm.get('description').setValue('Default Description');
      component.inEditMode = false;

      component.verifyDetailsExists();
      tick();

      const callArgs = (dictionaryService.getDictionary as jasmine.Spy).calls.mostRecent().args[1];
      expect(callArgs.SearchColumn).toBe('Description');
      expect(callArgs.Input).toBe(']Default Description');
    }));

    it('should set uniqueCode to false when duplicate code exists', fakeAsync(() => {
      (dictionaryService.getDictionary as jasmine.Spy).and.returnValue(
        of({ NumResults: 1, Results: { Dict: [] } })
      );
      component.restricionInnerForm.get('code').setValue('DUPLICATE');
      component.restrictionData.code = 'ORIGINAL';
      component.inEditMode = false;

      component.verifyDetailsExists(true);
      tick();

      expect(component.uniqueCode).toBe(false);
    }));

    it('should set uniqueCode to true when no duplicate code exists', fakeAsync(() => {
      (dictionaryService.getDictionary as jasmine.Spy).and.returnValue(of({ NumResults: 0 }));
      component.restricionInnerForm.get('code').setValue('UNIQUE');
      component.inEditMode = false;

      component.verifyDetailsExists(true);
      tick();

      expect(component.uniqueCode).toBe(true);
    }));

    it('should set uniqueDescription to false when duplicate description exists', fakeAsync(() => {
      (dictionaryService.getDictionary as jasmine.Spy).and.returnValue(
        of({ NumResults: 1, Results: { Dict: [] } })
      );
      component.restricionInnerForm.get('description').setValue('Duplicate Description');
      component.inEditMode = false;

      component.verifyDetailsExists(false);
      tick();

      expect(component.uniqueDescription).toBe(false);
    }));

    it('should set uniqueDescription to true when no duplicate description exists', fakeAsync(() => {
      (dictionaryService.getDictionary as jasmine.Spy).and.returnValue(of({ NumResults: 0 }));
      component.restricionInnerForm.get('description').setValue('Unique Description');
      component.inEditMode = false;

      component.verifyDetailsExists(false);
      tick();

      expect(component.uniqueDescription).toBe(true);
    }));

    it('should call getAutoAssignedCode when not in edit mode and no code assigned yet', fakeAsync(() => {
      spyOn(component, 'getAutoAssignedCode');
      component.restricionInnerForm.get('description').setValue('Test');
      component.autoAssignedCode = '';
      component.inEditMode = false;
      component.isAutogeneratedCode = false;

      component.verifyDetailsExists(false);
      tick();

      expect(component.getAutoAssignedCode).toHaveBeenCalled();
    }));

    it('should not call getAutoAssignedCode when in edit mode', fakeAsync(() => {
      spyOn(component, 'getAutoAssignedCode');
      component.restricionInnerForm.get('description').setValue('Test');
      component.inEditMode = true;

      component.verifyDetailsExists(false);
      tick();

      expect(component.getAutoAssignedCode).not.toHaveBeenCalled();
    }));

    it('should not call getAutoAssignedCode when code already auto assigned', fakeAsync(() => {
      spyOn(component, 'getAutoAssignedCode');
      component.restricionInnerForm.get('description').setValue('Test');
      component.autoAssignedCode = 'AUTO123';
      component.inEditMode = false;

      component.verifyDetailsExists(false);
      tick();

      expect(component.getAutoAssignedCode).not.toHaveBeenCalled();
    }));

    it('should handle empty code value', fakeAsync(() => {
      component.restricionInnerForm.get('code').setValue('');

      component.verifyDetailsExists(true);
      tick();

      expect(dictionaryService.getDictionary).not.toHaveBeenCalled();
    }));

    it('should handle empty description value', fakeAsync(() => {
      component.restricionInnerForm.get('description').setValue('');

      component.verifyDetailsExists(false);
      tick();

      expect(dictionaryService.getDictionary).not.toHaveBeenCalled();
    }));

    it('should allow same code in edit mode for original entry', fakeAsync(() => {
      (dictionaryService.getDictionary as jasmine.Spy).and.returnValue(
        of({ NumResults: 1, Results: { Dict: [] } })
      );
      component.inEditMode = true;
      component.restrictionData = { desc: 'Original', code: 'CODE123', OID: 5 };
      component.restricionInnerForm.patchValue({
        description: 'Updated Description',
        code: 'CODE123',
      });

      component.verifyDetailsExists(true);
      tick();

      // uniqueCode should remain true because it's the same code being edited
      expect(component.uniqueCode).toBe(true);
    }));
  });

  describe('checkCodeIsUnique', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should call verifyDetailsExists when code value changes', fakeAsync(() => {
      spyOn(component, 'verifyDetailsExists');

      component.checkCodeIsUnique();
      component.restricionInnerForm.get('code').setValue('NEW_CODE');
      tick();

      expect(component.verifyDetailsExists).toHaveBeenCalledWith(true);
    }));

    it('should subscribe to code valueChanges', () => {
      const codeControl = component.restricionInnerForm.get('code');
      spyOn(codeControl.valueChanges, 'subscribe').and.callThrough();

      component.checkCodeIsUnique();

      expect(codeControl.valueChanges.subscribe).toHaveBeenCalled();
    });
  });

  describe('disableTooltip', () => {
    let mockElement: HTMLElement;

    beforeEach(() => {
      mockElement = document.createElement('div');
      mockElement.classList.add('test-selector');
      component.elementRef = { nativeElement: mockElement } as any;
    });

    it('should set description tooltip flag when type is "description"', () => {
      const inputElement = document.createElement('input');
      inputElement.classList.add('description-input');
      Object.defineProperty(inputElement, 'offsetWidth', { value: 100, writable: false });
      Object.defineProperty(inputElement, 'scrollWidth', { value: 80, writable: false });
      mockElement.appendChild(inputElement);

      component.disableTooltip('description', 'description-input');

      expect(component.description).toBe(true);
    });

    it('should set code tooltip flag when type is "code"', () => {
      const inputElement = document.createElement('input');
      inputElement.classList.add('code-input');
      Object.defineProperty(inputElement, 'offsetWidth', { value: 100, writable: false });
      Object.defineProperty(inputElement, 'scrollWidth', { value: 80, writable: false });
      mockElement.appendChild(inputElement);

      component.disableTooltip('code', 'code-input');

      expect(component.code).toBe(true);
    });

    it('should disable description tooltip when content overflows', () => {
      const inputElement = document.createElement('input');
      inputElement.classList.add('description-input');
      Object.defineProperty(inputElement, 'offsetWidth', { value: 80, writable: false });
      Object.defineProperty(inputElement, 'scrollWidth', { value: 100, writable: false });
      mockElement.appendChild(inputElement);

      component.disableTooltip('description', 'description-input');

      expect(component.description).toBe(false);
    });

    it('should disable code tooltip when content overflows', () => {
      const inputElement = document.createElement('input');
      inputElement.classList.add('code-input');
      Object.defineProperty(inputElement, 'offsetWidth', { value: 80, writable: false });
      Object.defineProperty(inputElement, 'scrollWidth', { value: 100, writable: false });
      mockElement.appendChild(inputElement);
      component.isTabDevice = false;

      component.disableTooltip('code', 'code-input');

      expect(component.code).toBe(false);
    });

    it('should adjust scrollWidth for iPad devices for code tooltip', () => {
      const inputElement = document.createElement('input');
      inputElement.classList.add('code-input');
      Object.defineProperty(inputElement, 'offsetWidth', { value: 100, writable: false });
      Object.defineProperty(inputElement, 'scrollWidth', { value: 97, writable: false });
      mockElement.appendChild(inputElement);
      component.isTabDevice = true;

      component.disableTooltip('code', 'code-input');

      // offsetWidth (100) >= scrollWidth (97) + 4 (iPad padding)
      expect(component.code).toBe(false);
    });

    it('should handle null element reference', () => {
      component.elementRef = { nativeElement: null } as any;

      component.disableTooltip('description', 'non-existent');

      // When element is not found, offsetWidth and scrollWidth are undefined
      // undefined >= undefined evaluates to false
      expect(component.description).toBe(false);
    });

    it('should handle missing selector element', () => {
      component.disableTooltip('description', 'non-existent-selector');

      // When element is not found, offsetWidth and scrollWidth are undefined
      // undefined >= undefined evaluates to false
      expect(component.description).toBe(false);
    });
  });

  describe('Form Validation', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should mark form as invalid when description is empty', () => {
      component.restricionInnerForm.patchValue({
        description: '',
        code: 'TEST123',
      });

      expect(component.restricionInnerForm.valid).toBe(false);
    });

    it('should mark form as invalid when code is empty', () => {
      component.restricionInnerForm.patchValue({
        description: 'Test Description',
        code: '',
      });

      expect(component.restricionInnerForm.valid).toBe(false);
    });

    it('should mark form as valid when both fields are filled', () => {
      component.restricionInnerForm.patchValue({
        description: 'Test Description',
        code: 'TEST123',
      });

      expect(component.restricionInnerForm.valid).toBe(true);
    });

    it('should have required validator on description field', () => {
      const descControl = component.restricionInnerForm.get('description');
      descControl.setValue('');

      expect(descControl.hasError('required')).toBe(true);
    });

    it('should have required validator on code field', () => {
      const codeControl = component.restricionInnerForm.get('code');
      codeControl.setValue('');

      expect(codeControl.hasError('required')).toBe(true);
    });
  });

  describe('Integration Scenarios', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should handle complete add flow', fakeAsync(() => {
      // Unsubscribe to prevent valueChanges from triggering
      component.ngOnDestroy();
      // Prevent auto-assignment logic from triggering
      component['isAutogeneratedCode'] = true;

      component.inEditMode = false;
      component.restricionInnerForm.patchValue({
        description: 'New Entry',
        code: 'NEW123',
      });

      // Capture params before mutation
      let capturedParams: any;
      (dictionaryService.saveDictionaryEntry as jasmine.Spy).and.callFake((params) => {
        capturedParams = { ...params };
        return of(123);
      });

      component.saveDictData();
      tick();

      expect(dictionaryService.saveDictionaryEntry).toHaveBeenCalled();
      expect(capturedParams.OID).toBe(0);
      expect(capturedParams.DisplayValue).toBe('New Entry');
      expect(capturedParams.Code).toBe('NEW123');
    }));

    it('should handle complete edit flow', fakeAsync(() => {
      // Unsubscribe to prevent valueChanges from triggering
      component.ngOnDestroy();

      component.inEditMode = true;
      component.restrictionData = { desc: 'Original', code: 'ORIG123', OID: 42 };
      component.restricionInnerForm.patchValue({
        description: 'Updated Entry',
        code: 'UPD123',
      });

      // Capture params before mutation
      let capturedParams: any;
      (dictionaryService.saveDictionaryEntry as jasmine.Spy).and.callFake((params) => {
        capturedParams = { ...params };
        return of(123);
      });

      component.saveDictData();
      tick();

      expect(dictionaryService.saveDictionaryEntry).toHaveBeenCalled();
      expect(capturedParams.OID).toBe(42);
      expect(capturedParams.DisplayValue).toBe('Updated Entry');
      expect(capturedParams.Code).toBe('UPD123');
    }));

    it('should handle cancel without changes', () => {
      spyOn(component, 'cancelAutoAssignedCode');
      component.autoAssignedCode = '';

      component.closeModal(false);

      expect(component.cancelAutoAssignedCode).not.toHaveBeenCalled();
      expect(modalRef.hide).toHaveBeenCalled();
    });
  });

  describe('Edge Cases', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should handle null dictionary response', fakeAsync(() => {
      (dictionaryService.getDictionary as jasmine.Spy).and.returnValue(of(null));
      component.restricionInnerForm.get('code').setValue('TEST');

      component.verifyDetailsExists(true);
      tick();

      expect(component.uniqueCode).toBe(true);
    }));

    it('should handle undefined NumResults in dictionary response', fakeAsync(() => {
      (dictionaryService.getDictionary as jasmine.Spy).and.returnValue(of({ Results: { Dict: [] } }));
      component.restricionInnerForm.get('description').setValue('Test');

      component.verifyDetailsExists(false);
      tick();

      expect(component.uniqueDescription).toBe(true);
    }));

    it('should handle save error gracefully', fakeAsync(() => {
      (dictionaryService.saveDictionaryEntry as jasmine.Spy).and.returnValue(of(null));
      component.restricionInnerForm.patchValue({
        description: 'Test',
        code: 'TEST',
      });

      expect(() => {
        component.saveDictData();
        tick();
      }).not.toThrow();
    }));
  });
});
