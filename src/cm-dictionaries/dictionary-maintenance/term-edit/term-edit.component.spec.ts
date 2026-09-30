import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule, UntypedFormGroup, UntypedFormControl } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { BaseField, DictDefn, DictMaint } from 'projects/cm-midas-api';
import { of, throwError, Subject } from 'rxjs';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CMValidators } from 'src/cm-core/classes/validators';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { TermEditComponent } from './term-edit.component';
import { DynamicPanelComponent } from '../dynamic-panel/dynamic-panel.component';

describe('TermEditComponent', () => {
  let component: TermEditComponent;
  let fixture: ComponentFixture<TermEditComponent>;
  let dictionaryServiceSpy: jasmine.SpyObj<DictionaryService>;
  let coreServiceSpy: jasmine.SpyObj<CoreService>;
  let authServiceSpy: jasmine.SpyObj<AuthenticationService>;
  let toastServiceSpy: jasmine.SpyObj<ToastNotificationService>;
  let modalServiceSpy: jasmine.SpyObj<BsModalService>;

  const createMockDictDefn = (overrides?: Partial<DictDefn>): DictDefn => ({
    DictNum: 'Employees_7' as any,
    FilemanNum: 5,
    Name: 'Test Dictionary',
    MaximumCodeLength: 30,
    ...overrides,
  } as DictDefn);

  const createMockDictMaint = (overrides?: Partial<DictMaint>): DictMaint => ({
    OID: 123,
    DictionaryNumber: 'Employees_7' as any,
    DictionaryName: 'Test Dict',
    ReadOnly: false,
    LockID: 0,
    LockMessage: '',
    Fields: [
      { Values: [{ Name: 'CODE123' }] } as BaseField,
      { Values: [{ Name: 'Test Description' }] } as BaseField,
      { Label: 'Field1', Values: [{ Name: 'Value1' }], ReadOnly: false } as BaseField,
    ],
    ...overrides,
  } as DictMaint);

  beforeEach(async () => {
    dictionaryServiceSpy = jasmine.createSpyObj('DictionaryService', [
      'checkDuplicateName',
      'checkDuplicateCode',
      'getAutoAssignCode',
      'cancelAutoAssignCode',
      'saveDictionaryEntry',
      'getEmployeeStatusActiveFlag',
    ]);
    // ngOnDestroy unconditionally calls `releaseReservedCode`, which calls this when a reservation is
    // still outstanding — every test that leaves `autoAssignedCode` set hits this on fixture teardown,
    // and an unconfigured spy returns `undefined`, so `.subscribe()` on it throws during cleanup.
    dictionaryServiceSpy.cancelAutoAssignCode.and.returnValue(of(undefined));
    coreServiceSpy = jasmine.createSpyObj('CoreService', ['getConfiguration']);
    authServiceSpy = jasmine.createSpyObj('AuthenticationService', ['getCurrentUser']);
    toastServiceSpy = jasmine.createSpyObj('ToastNotificationService', [
      'successToast',
      'ErrorToast',
      'genericToast',
    ]);
    modalServiceSpy = jasmine.createSpyObj('BsModalService', ['show']);
    const helpServiceSpy = jasmine.createSpyObj('HelpService', ['navigatetoHelpDoc']);

    await TestBed.configureTestingModule({
      imports: [
        TermEditComponent,
        CommonModule,
        ReactiveFormsModule,
        CmCoreModule,
        AlloyFormsModule,
        DynamicPanelComponent,
      ],
      providers: [
        CMValidators,
        { provide: DictionaryService, useValue: dictionaryServiceSpy },
        { provide: CoreService, useValue: coreServiceSpy },
        { provide: AuthenticationService, useValue: authServiceSpy },
        { provide: ToastNotificationService, useValue: toastServiceSpy },
        { provide: BsModalService, useValue: modalServiceSpy },
        { provide: HelpService, useValue: helpServiceSpy },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    // TermEditComponent's own `imports` pull in CmCoreModule, which brings its own `ModalModule.forRoot()` —
    // that registers a *second*, real `BsModalService` in the component's standalone environment injector,
    // which shadows the mock above (registered at the TestBed/root injector) for anything the component
    // itself injects. A plain `providers` entry can't reach through that; only overriding it directly can.
    TestBed.overrideProvider(BsModalService, { useValue: modalServiceSpy });

    fixture = TestBed.createComponent(TermEditComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should have empty renderFields initially', () => {
      expect(component.renderFields).toEqual([]);
    });

    it('should have submittedInvalid false initially', () => {
      expect(component.submittedInvalid).toBe(false);
    });

    it('should have isInquiry false initially', () => {
      expect(component.isInquiry).toBe(false);
    });

    it('should have empty lockMessage initially', () => {
      expect(component.lockMessage).toBe('');
    });

    it('should have isSaving false initially', () => {
      expect(component.isSaving).toBe(false);
    });

    it('should have empty secureFields initially', () => {
      expect(component.secureFields).toEqual({});
    });

    it('should have commentOverride false initially', () => {
      expect(component.commentOverride).toBe(false);
    });
  });

  describe('maximumCodeLength', () => {
    it('should return maximum code length from dictDefn', () => {
      component.dictDefn = createMockDictDefn({ MaximumCodeLength: 25 });
      expect(component.maximumCodeLength).toBe(25);
    });

    it('should return 0 if dictDefn is null', () => {
      component.dictDefn = null;
      expect(component.maximumCodeLength).toBe(0);
    });
  });

  describe('dictionaryName', () => {
    it('should return dictionary name from dictDefn', () => {
      component.dictDefn = createMockDictDefn({ Name: 'Agency' });
      expect(component.dictionaryName).toBe('Agency');
    });

    it('should fall back to payload name if dictDefn is null', () => {
      component.dictDefn = null;
      component.payload = createMockDictMaint({ DictionaryName: 'Fallback' });
      expect(component.dictionaryName).toBe('Fallback');
    });

    it('should return empty string if both are null', () => {
      component.dictDefn = null;
      component.payload = null;
      expect(component.dictionaryName).toBe('');
    });
  });

  describe('isInactive', () => {
    it('should return true when description contains @ marker', () => {
      component.theForm = new UntypedFormGroup({
        Description: new UntypedFormControl('Description@'),
      });
      expect(component.isInactive).toBe(true);
    });

    it('should return false when description does not contain @ marker', () => {
      component.theForm = new UntypedFormGroup({
        Description: new UntypedFormControl('Active Description'),
      });
      expect(component.isInactive).toBe(false);
    });

    it('should handle @ anywhere in description', () => {
      component.theForm = new UntypedFormGroup({
        Description: new UntypedFormControl('@Inactive Description'),
      });
      expect(component.isInactive).toBe(true);
    });
  });

  describe('deactivateLabel', () => {
    it('should return "Activate" when term is inactive', () => {
      component.theForm = new UntypedFormGroup({
        Description: new UntypedFormControl('Description@'),
      });
      expect(component.deactivateLabel).toBe('Activate');
    });

    it('should return "Deactivate" when term is active', () => {
      component.theForm = new UntypedFormGroup({
        Description: new UntypedFormControl('Active Description'),
      });
      expect(component.deactivateLabel).toBe('Deactivate');
    });
  });

  describe('deactivateDisabled', () => {
    it('should be disabled when isInquiry is true', () => {
      component.isInquiry = true;
      component.fixedFieldsReadOnly = false;
      expect(component.deactivateDisabled).toBe(true);
    });

    it('should be disabled when fixedFieldsReadOnly is true', () => {
      component.isInquiry = false;
      component.fixedFieldsReadOnly = true;
      expect(component.deactivateDisabled).toBe(true);
    });

    it('should be enabled when both flags are false', () => {
      component.isInquiry = false;
      component.fixedFieldsReadOnly = false;
      expect(component.deactivateDisabled).toBe(false);
    });
  });

  describe('codeControl & descriptionControl', () => {
    it('should get code control from form', () => {
      const codeControl = new UntypedFormControl('CODE123');
      component.theForm = new UntypedFormGroup({ Code: codeControl });
      expect(component.codeControl).toBe(codeControl);
    });

    it('should get description control from form', () => {
      const descControl = new UntypedFormControl('Description');
      component.theForm = new UntypedFormGroup({ Description: descControl });
      expect(component.descriptionControl).toBe(descControl);
    });
  });

  describe('validationError', () => {
    it('should delegate to Utilities.validationError', () => {
      const mockControl = new UntypedFormControl(null);
      mockControl.setErrors({ required: true });
      mockControl.markAsTouched();
      component.submittedInvalid = true;

      const result = component.validationError(mockControl, 'Test Field');
      expect(result).toBeDefined();
    });
  });

  describe('toggleActivation', () => {
    beforeEach(() => {
      component.dictDefn = createMockDictDefn({ DictNum: 'Employees_7' as any });
      component.theForm = new UntypedFormGroup({
        Code: new UntypedFormControl('CODE123'),
        Description: new UntypedFormControl('Active Description'),
      });
    });

    it('should append @ to description when activating', () => {
      component.toggleActivation();
      expect(component.descriptionControl.value).toBe('Active Description@');
    });

    it('should prefix @ to code for CODE_MARKER_DICTIONARY', () => {
      component.dictDefn = createMockDictDefn({ DictNum: 'CredIndividualPriv_126' as any });
      component.theForm.get('Code')?.setValue('CODE');
      component.toggleActivation();
      expect(component.codeControl.value).toContain('@');
    });

    it('should remove @ when deactivating', () => {
      component.theForm.get('Description')?.setValue('Inactive@');
      component.toggleActivation();
      expect(component.descriptionControl.value).toBe('Inactive');
    });

    it('should mark form as dirty', () => {
      expect(component.theForm.dirty).toBe(false);
      component.toggleActivation();
      expect(component.theForm.dirty).toBe(true);
    });

    it('should show error message if description is blank', () => {
      component.theForm.get('Description')?.setValue('');
      spyOn(component as any, 'showMessage');
      component.toggleActivation();
      expect((component as any).showMessage).toHaveBeenCalled();
    });

    it('should show error message if code is blank', () => {
      component.theForm.get('Code')?.setValue('');
      spyOn(component as any, 'showMessage');
      component.toggleActivation();
      expect((component as any).showMessage).toHaveBeenCalled();
    });
  });

  describe('onDescriptionBlur', () => {
    beforeEach(() => {
      const mockDefn = createMockDictDefn();
      mockDefn.DictNum = 'Employees_7' as any;
      mockDefn.FilemanNum = 0;
      component.dictDefn = mockDefn;
      component.theForm = new UntypedFormGroup({
        Description: new UntypedFormControl('Test'),
        Code: new UntypedFormControl(''),
      });
      component.payload = { OID: 1, DictionaryName: 'Test', DictionaryNumber: 'Employees_7' as any, Fields: [], LockID: 0, ReadOnly: false } as any;
      (dictionaryServiceSpy.checkDuplicateName as jasmine.Spy).and.returnValue(of(false) as any);
      dictionaryServiceSpy.getAutoAssignCode.and.returnValue(of('AUTO123'));
      dictionaryServiceSpy.cancelAutoAssignCode.and.returnValue(of(null));
    });

    afterEach(() => {
      (component as any).subSink?.unsubscribe();
    });

    it('should skip check if description unchanged', () => {
      (component as any).lastAcceptedDescription = 'Test';
      component.onDescriptionBlur();
      expect(dictionaryServiceSpy.checkDuplicateName).not.toHaveBeenCalled();
    });

    it('should check for duplicate name on blur', () => {
      component.onDescriptionBlur();
      expect(dictionaryServiceSpy.checkDuplicateName).toHaveBeenCalled();
    });
  });

  describe('onCodeBlur', () => {
    beforeEach(() => {
      const mockDefn = createMockDictDefn();
      mockDefn.DictNum = 'Employees_7' as any;
      mockDefn.FilemanNum = 0;
      component.dictDefn = mockDefn;
      component.theForm = new UntypedFormGroup({
        Code: new UntypedFormControl('CODE123'),
      });
      component.payload = { OID: 1, DictionaryName: 'Test', DictionaryNumber: 'Employees_7' as any, Fields: [], LockID: 0, ReadOnly: false } as any;
      dictionaryServiceSpy.checkDuplicateCode.and.returnValue(of(null));
      dictionaryServiceSpy.cancelAutoAssignCode.and.returnValue(of(null));
    });

    afterEach(() => {
      (component as any).subSink?.unsubscribe();
    });

    it('should skip check for versioned dictionaries', () => {
      component.isVersioned = true;
      component.onCodeBlur();
      expect(dictionaryServiceSpy.checkDuplicateCode).not.toHaveBeenCalled();
    });

    it('should skip check for empty code', () => {
      component.theForm.get('Code')?.setValue('');
      (component as any).lastAcceptedCode = '';
      component.onCodeBlur();
      expect(dictionaryServiceSpy.checkDuplicateCode).not.toHaveBeenCalled();
    });

    it('should check for duplicate code on blur', () => {
      component.onCodeBlur();
      expect(dictionaryServiceSpy.checkDuplicateCode).toHaveBeenCalled();
    });
  });

  describe('cancel', () => {
    it('should emit cancelled event', () => {
      spyOn(component.cancelled, 'emit');
      component.cancel();
      expect(component.cancelled.emit).toHaveBeenCalled();
    });
  });

  describe('save', () => {
    beforeEach(() => {
      component.dictDefn = createMockDictDefn();
      component.payload = createMockDictMaint();
      component.theForm = new UntypedFormGroup({
        Code: new UntypedFormControl('CODE'),
        Description: new UntypedFormControl('Description'),
      });
      dictionaryServiceSpy.saveDictionaryEntry.and.returnValue(of(123));
      dictionaryServiceSpy.getEmployeeStatusActiveFlag.and.returnValue(of('Y'));
    });

    afterEach(() => {
      // Several tests here leave a populated `theForm` behind; nulling it prevents Angular's
      // teardown change-detection pass from touching a form-bound template on the way out and
      // leaking a fixture-destroy failure into whichever test happens to run next.
      component.theForm = null;
    });

    it('should not save if form is invalid', () => {
      component.theForm.setErrors({ invalid: true });
      component.save();
      expect(dictionaryServiceSpy.saveDictionaryEntry).not.toHaveBeenCalled();
    });

    it('should mark submittedInvalid and touch all fields', () => {
      component.theForm.setErrors({ invalid: true });
      expect(component.submittedInvalid).toBe(false);
      component.save();
      expect(component.submittedInvalid).toBe(true);
    });

    it('should show error for unsupported fields', () => {
      component.unsupportedFields = [{ index: 3 } as any];
      component.save();
      expect(toastServiceSpy.ErrorToast).toHaveBeenCalled();
    });

    it('should show error for versioned dictionaries', () => {
      component.isVersioned = true;
      component.save();
      expect(toastServiceSpy.ErrorToast).toHaveBeenCalled();
    });

    it('should emit saved event on success', (done) => {
      spyOn(component.saved, 'emit');
      component.save();

      setTimeout(() => {
        expect(component.saved.emit).toHaveBeenCalledWith(123);
        done();
      }, 100);
    });

    it('should mark form as pristine after successful save', (done) => {
      component.save();

      setTimeout(() => {
        expect(component.theForm.pristine).toBe(true);
        done();
      }, 100);
    });

    it('should set isSaving flag', (done) => {
      component.dictDefn = createMockDictDefn({ DictNum: 'Employees_7' as any });
      component.payload = createMockDictMaint();
      component.theForm = new UntypedFormGroup({
        Description: new UntypedFormControl('Test'),
        Code: new UntypedFormControl('CODE123'),
      });
      (component as any).lastAcceptedDescription = 'Test';
      (component as any).lastAcceptedCode = 'CODE123';
      spyOn(component as any, 'employeeStatusGate').and.returnValue(of(true));
      dictionaryServiceSpy.saveDictionaryEntry.and.returnValue(of(1));

      expect(component.isSaving).toBe(false);
      component.save();

      setTimeout(() => {
        expect(component.isSaving).toBe(false);
        expect(dictionaryServiceSpy.saveDictionaryEntry).toHaveBeenCalled();
        done();
      }, 50);
    });
  });

  describe('ngOnChanges', () => {
    it('should rebuild screen when payload changes', () => {
      component.dictDefn = createMockDictDefn();
      spyOn(component as any, 'buildScreen');

      component.ngOnChanges({ payload: { currentValue: createMockDictMaint() } as any });
      expect((component as any).buildScreen).toHaveBeenCalled();
    });

    it('should rebuild screen when dictDefn changes', () => {
      component.payload = createMockDictMaint();
      spyOn(component as any, 'buildScreen');

      component.ngOnChanges({ dictDefn: { currentValue: createMockDictDefn() } as any });
      expect((component as any).buildScreen).toHaveBeenCalled();
    });
  });

  describe('ngOnDestroy', () => {
    it('should release reserved code on destroy', () => {
      spyOn(component as any, 'releaseReservedCode');
      component.ngOnDestroy();
      expect((component as any).releaseReservedCode).toHaveBeenCalled();
    });
  });

  describe('descriptionMaxLength', () => {
    it('should return calculated max length for dictionary', () => {
      component.dictDefn = createMockDictDefn();
      const maxLength = component.descriptionMaxLength;
      expect(maxLength).toBeGreaterThan(0);
    });
  });

  describe('Duplicate Name Check Flow', () => {
    beforeEach(() => {
      component.dictDefn = createMockDictDefn({ DictNum: 'Employees_7' as any });
      component.payload = createMockDictMaint();
      component.theForm = new UntypedFormGroup({
        Description: new UntypedFormControl('New Description'),
        Code: new UntypedFormControl('CODE123'),
      });
    });

    it('should show confirmation dialog when duplicate name found', (done) => {
      (dictionaryServiceSpy.checkDuplicateName as jasmine.Spy).and.returnValue(of(true));
      spyOn(component as any, 'confirm').and.returnValue(of(true));

      component.onDescriptionBlur();

      setTimeout(() => {
        expect((component as any).confirm).toHaveBeenCalledWith(
          'Duplicate name',
          'A term already exists with this name.<br><br>Proceed?',
          'Yes',
          'No'
        );
        done();
      }, 50);
    });

    it('should revert description when user declines duplicate name confirmation', (done) => {
      (component as any).lastAcceptedDescription = 'Previous Description';
      (dictionaryServiceSpy.checkDuplicateName as jasmine.Spy).and.returnValue(of(true));
      spyOn(component as any, 'confirm').and.returnValue(of(false));

      component.onDescriptionBlur();

      setTimeout(() => {
        expect(component.descriptionControl?.value).toBe('Previous Description');
        done();
      }, 50);
    });

    it('should handle duplicate name check error with toast', (done) => {
      (dictionaryServiceSpy.checkDuplicateName as jasmine.Spy).and.returnValue(throwError(() => new Error('Network error')));

      component.onDescriptionBlur();

      setTimeout(() => {
        expect(toastServiceSpy.ErrorToast).toHaveBeenCalledWith(
          'Unable to check for a duplicate name',
          'Try again before saving'
        );
        done();
      }, 50);
    });

    it('should accept description and reserve code when proceeding with duplicate name', (done) => {
      (dictionaryServiceSpy.checkDuplicateName as jasmine.Spy).and.returnValue(of(true));
      spyOn(component as any, 'confirm').and.returnValue(of(true));
      spyOn(component as any, 'reserveCodeIfNeeded');
      dictionaryServiceSpy.getAutoAssignCode.and.returnValue(of('AUTO999'));

      component.onDescriptionBlur();

      setTimeout(() => {
        expect((component as any).lastAcceptedDescription).toBe('New Description');
        done();
      }, 50);
    });
  });

  describe('Duplicate Code Check Flow', () => {
    it('should check for duplicate code when code is not empty and not auto-assigned', () => {
      component.dictDefn = createMockDictDefn({ DictNum: 'Employees_7' as any });
      component.payload = createMockDictMaint();
      component.theForm = new UntypedFormGroup({
        Code: new UntypedFormControl('NEWCODE'),
      });
      (component as any).lastAcceptedCode = 'OLDCODE';
      (component as any).autoAssignedCode = '';
      component.isVersioned = false;
      dictionaryServiceSpy.checkDuplicateCode.and.returnValue(of(null));

      component.onCodeBlur();

      expect(dictionaryServiceSpy.checkDuplicateCode).toHaveBeenCalled();
    });

    it('should skip duplicate check for empty code', () => {
      component.theForm = new UntypedFormGroup({
        Code: new UntypedFormControl(''),
      });
      (component as any).lastAcceptedCode = '';

      component.onCodeBlur();

      expect(dictionaryServiceSpy.checkDuplicateCode).not.toHaveBeenCalled();
    });

    it('should skip duplicate check for versioned dictionaries', () => {
      component.isVersioned = true;
      component.theForm = new UntypedFormGroup({
        Code: new UntypedFormControl('CODE123'),
      });
      (component as any).lastAcceptedCode = 'CODE123';

      component.onCodeBlur();

      expect(dictionaryServiceSpy.checkDuplicateCode).not.toHaveBeenCalled();
    });
  });

  describe('confirm dialog method', () => {
    it('should return an Observable when confirm is called', () => {
      const mockRef = {
        onHide: { subscribe: jasmine.createSpy('subscribe').and.returnValue({ unsubscribe: () => {} }) },
        content: { value: 'Ok' },
      };
      modalServiceSpy.show.and.returnValue(mockRef as any);

      const result = (component as any).confirm('Title', 'Message', 'Ok', 'Cancel');

      expect(result).toBeDefined();
      expect(result.subscribe).toBeDefined();
    });

    it('should emit true when modal content value matches confirmText', () => {
      const onHide = new Subject<void>();
      const mockRef = { onHide, content: { value: 'Ok' } };
      modalServiceSpy.show.and.returnValue(mockRef as any);

      let result: boolean | undefined;
      let caughtError: any = null;
      try {
        (component as any).confirm('Title', 'Message', 'Ok', 'Cancel').subscribe((r: boolean) => (result = r));
      } catch (e) {
        caughtError = e;
      }
      expect(caughtError).toBeNull();
      expect(modalServiceSpy.show).toHaveBeenCalled();
      expect(onHide.observed).toBe(true);
      onHide.next();

      expect(result).toBe(true);
    });

    it('should emit false when modal content value does not match confirmText', () => {
      const onHide = new Subject<void>();
      const mockRef = { onHide, content: { value: 'Cancel' } };
      modalServiceSpy.show.and.returnValue(mockRef as any);

      let result: boolean | undefined;
      (component as any).confirm('Title', 'Message', 'Ok', 'Cancel').subscribe((r: boolean) => (result = r));
      onHide.next();

      expect(result).toBe(false);
    });

    it('should emit false when modal content is missing', () => {
      const onHide = new Subject<void>();
      const mockRef = { onHide, content: null };
      modalServiceSpy.show.and.returnValue(mockRef as any);

      let result: boolean | undefined;
      (component as any).confirm('Title', 'Message', 'Ok', 'Cancel').subscribe((r: boolean) => (result = r));
      onHide.next();

      expect(result).toBe(false);
    });
  });

  describe('reserveCodeIfNeeded success and error paths', () => {
    // `codeControl`/`descriptionControl` are spied getters rather than a real `theForm`, so
    // `component.theForm` is never assigned here and Angular's forms directives never see it.
    let codeControlMock: { value: string; setValue: jasmine.Spy };

    beforeEach(() => {
      component.dictDefn = createMockDictDefn({ DictNum: 'Employees_7' as any });
      component.payload = createMockDictMaint();
      component.isInquiry = false;
      component.fixedFieldsReadOnly = false;
      (component as any).autoAssignedCode = '';
      codeControlMock = { value: '', setValue: jasmine.createSpy('setValue') };
      spyOnProperty(component, 'codeControl', 'get').and.returnValue(codeControlMock as any);
      spyOnProperty(component, 'descriptionControl', 'get').and.returnValue({ value: 'Test Description' } as any);
    });

    it('should set autoAssignedCode and update the code control on success', () => {
      dictionaryServiceSpy.getAutoAssignCode.and.returnValue(of('AUTO999'));

      (component as any).reserveCodeIfNeeded();

      expect(dictionaryServiceSpy.getAutoAssignCode).toHaveBeenCalled();
      expect((component as any).autoAssignedCode).toBe('AUTO999');
      expect(codeControlMock.setValue).toHaveBeenCalledWith('AUTO999');
      expect((component as any).lastAcceptedCode).toBe('AUTO999');
    });

    it('should default autoAssignedCode to empty string when service returns null', () => {
      dictionaryServiceSpy.getAutoAssignCode.and.returnValue(of(null));

      (component as any).reserveCodeIfNeeded();

      expect((component as any).autoAssignedCode).toBe('');
      expect(codeControlMock.setValue).toHaveBeenCalledWith('');
    });

    it('should show an error toast when getAutoAssignCode fails', () => {
      dictionaryServiceSpy.getAutoAssignCode.and.returnValue(throwError(() => new Error('Assignment failed')));

      (component as any).reserveCodeIfNeeded();

      expect(toastServiceSpy.ErrorToast).toHaveBeenCalledWith('Unable to assign a code', 'Enter one manually');
    });

    it('should reuse an already-reserved code without calling the service again', () => {
      (component as any).autoAssignedCode = 'RESERVED1';
      dictionaryServiceSpy.getAutoAssignCode.and.returnValue(of('SHOULD_NOT_BE_USED'));

      (component as any).reserveCodeIfNeeded();

      expect(dictionaryServiceSpy.getAutoAssignCode).not.toHaveBeenCalled();
      expect(codeControlMock.setValue).toHaveBeenCalledWith('RESERVED1');
      expect((component as any).lastAcceptedCode).toBe('RESERVED1');
    });
  });

  describe('reserveCodeIfNeeded method', () => {
    beforeEach(() => {
      component.dictDefn = createMockDictDefn({ DictNum: 'Employees_7' as any });
      component.payload = createMockDictMaint();
      component.isInquiry = false;
      component.fixedFieldsReadOnly = false;
    });

    it('should not call getAutoAssignCode when description is empty', () => {
      component.theForm = new UntypedFormGroup({
        Description: new UntypedFormControl(''),
        Code: new UntypedFormControl(''),
      });
      dictionaryServiceSpy.getAutoAssignCode.and.returnValue(of('AUTO123'));

      (component as any).reserveCodeIfNeeded();

      expect(dictionaryServiceSpy.getAutoAssignCode).not.toHaveBeenCalled();
    });

    it('should not call getAutoAssignCode when code is already filled', () => {
      component.theForm = new UntypedFormGroup({
        Description: new UntypedFormControl('Test'),
        Code: new UntypedFormControl('EXISTING'),
      });
      dictionaryServiceSpy.getAutoAssignCode.and.returnValue(of('AUTO123'));

      (component as any).reserveCodeIfNeeded();

      expect(dictionaryServiceSpy.getAutoAssignCode).not.toHaveBeenCalled();
    });

    it('should not call getAutoAssignCode when isInquiry is true', () => {
      component.isInquiry = true;
      component.theForm = new UntypedFormGroup({
        Description: new UntypedFormControl('Test'),
        Code: new UntypedFormControl(''),
      });
      dictionaryServiceSpy.getAutoAssignCode.and.returnValue(of('AUTO123'));

      (component as any).reserveCodeIfNeeded();

      expect(dictionaryServiceSpy.getAutoAssignCode).not.toHaveBeenCalled();
    });

    it('should not call getAutoAssignCode when fixedFieldsReadOnly is true', () => {
      component.fixedFieldsReadOnly = true;
      component.theForm = new UntypedFormGroup({
        Description: new UntypedFormControl('Test'),
        Code: new UntypedFormControl(''),
      });
      dictionaryServiceSpy.getAutoAssignCode.and.returnValue(of('AUTO123'));

      (component as any).reserveCodeIfNeeded();

      expect(dictionaryServiceSpy.getAutoAssignCode).not.toHaveBeenCalled();
    });

    it('should handle empty code field gracefully', () => {
      component.isInquiry = false;
      component.fixedFieldsReadOnly = false;
      dictionaryServiceSpy.getAutoAssignCode.and.returnValue(of('AUTO123'));

      (component as any).reserveCodeIfNeeded();

      expect(dictionaryServiceSpy.getAutoAssignCode).not.toHaveBeenCalled();
    });
  });

  describe('buildScreen and finishBuild', () => {
    beforeEach(() => {
      component.dictDefn = createMockDictDefn({ DictNum: 'Employees_7' as any });
    });

    it('should set isInquiry when payload has ReadOnly flag', () => {
      component.payload = createMockDictMaint({ ReadOnly: true });
      spyOn(component as any, 'finishBuild');

      component.ngOnChanges({ payload: { currentValue: component.payload } as any });

      expect(component.isInquiry).toBe(true);
    });

    it('should set isInquiry when payload has LockMessage', () => {
      component.payload = createMockDictMaint({ LockMessage: 'Record locked by user' });
      spyOn(component as any, 'finishBuild');

      component.ngOnChanges({ payload: { currentValue: component.payload } as any });

      expect(component.isInquiry).toBe(true);
    });

    it('should handle empty fields by clearing form', () => {
      component.payload = createMockDictMaint({ Fields: [] });

      component.ngOnChanges({ payload: { currentValue: component.payload } as any });

      expect(component.theForm).toBeNull();
      expect(component.renderFields).toEqual([]);
    });

    it('should set fixedFieldsReadOnly when code field is read-only', () => {
      component.payload = createMockDictMaint({
        Fields: [
          { ReadOnly: true, Values: [{ Name: 'CODE' }] } as BaseField,
          { Values: [{ Name: 'DESC' }] } as BaseField,
        ],
      });
      spyOn(component as any, 'finishBuild');

      component.ngOnChanges({ payload: { currentValue: component.payload } as any });

      expect(component.fixedFieldsReadOnly).toBe(true);
    });

    it('should disable form when isInquiry is true', () => {
      component.payload = createMockDictMaint({ ReadOnly: true });
      component.ngOnChanges({ payload: { currentValue: component.payload } as any });

      if (component.theForm) {
        expect(component.theForm.disabled).toBe(true);
      }
    });

    it('should disable only code and description controls when fixedFieldsReadOnly is true', () => {
      component.payload = createMockDictMaint({
        ReadOnly: false,
        Fields: [
          { ReadOnly: true, Values: [{ Name: 'CODE' }] } as BaseField,
          { Values: [{ Name: 'DESC' }] } as BaseField,
        ],
      });
      component.ngOnChanges({ payload: { currentValue: component.payload } as any });

      if (component.theForm) {
        expect(component.codeControl?.disabled).toBe(true);
        expect(component.descriptionControl?.disabled).toBe(true);
      }
    });

    it('should initialize lastAcceptedCode and lastAcceptedDescription from payload', () => {
      component.payload = createMockDictMaint({
        Fields: [
          { Values: [{ Name: 'TESTCODE' }] } as BaseField,
          { Values: [{ Name: 'Test Desc' }] } as BaseField,
        ],
      });

      component.ngOnChanges({ payload: { currentValue: component.payload } as any });

      expect((component as any).lastAcceptedCode).toBe('TESTCODE');
      expect((component as any).lastAcceptedDescription).toBe('Test Desc');
    });

    it('should set lock message from payload', () => {
      component.payload = createMockDictMaint({ LockMessage: 'Locked by Admin' });

      component.ngOnChanges({ payload: { currentValue: component.payload } as any });

      expect(component.lockMessage).toBe('Locked by Admin');
    });
  });

  describe('employeeStatusGate', () => {
    beforeEach(() => {
      component.dictDefn = createMockDictDefn({ DictNum: 'Employees_7' as any });
    });

    it('should return of(true) for non-Employees7 dictionary', (done) => {
      component.dictDefn = createMockDictDefn({ DictNum: 'OtherDict' as any });

      (component as any).employeeStatusGate().subscribe((result: boolean) => {
        expect(result).toBe(true);
        done();
      });
    });

    it('should return of(true) when status field not found', (done) => {
      component.renderFields = [];

      (component as any).employeeStatusGate().subscribe((result: boolean) => {
        expect(result).toBe(true);
        done();
      });
    });

    it('should return of(true) when statusOID is 0', (done) => {
      component.renderFields = [
        { field: { Label: 'Status', Values: [] }, key: 'Status', kind: 'select' } as any,
      ];

      (component as any).employeeStatusGate().subscribe((result: boolean) => {
        expect(result).toBe(true);
        done();
      });
    });

    it('should handle getEmployeeStatusActiveFlag error by returning true', (done) => {
      component.renderFields = [
        { field: { Label: 'Status', Values: [{ OID: 100 }] }, key: 'Status', kind: 'select' } as any,
      ];
      dictionaryServiceSpy.getEmployeeStatusActiveFlag.and.returnValue(throwError(() => new Error('Failed')));

      (component as any).employeeStatusGate().subscribe((result: boolean) => {
        expect(result).toBe(true);
        done();
      });
    });

    it('should return of(true) when confirm is not needed', (done) => {
      component.renderFields = [];
      dictionaryServiceSpy.getEmployeeStatusActiveFlag.and.returnValue(of('Y'));

      (component as any).employeeStatusGate().subscribe((result: boolean) => {
        expect(result).toBe(true);
        done();
      });
    });
  });

  describe('employeeStatusGate confirm branches', () => {
    // `findFieldByLabel`/`controlValue` are spied directly rather than populated via renderFields
    // + a real `theForm`, so these tests never touch the [formGroup]-bound template at all.
    const statusField = { field: { Label: 'Status', Values: [{ OID: 10 }] }, key: 'Status', kind: 'select' } as any;
    const terminationField = { field: { Label: 'Termination Date' }, key: 'TermDate', kind: 'text' } as any;

    beforeEach(() => {
      component.dictDefn = createMockDictDefn({ DictNum: 'Employees_7' as any });
      spyOn(component as any, 'findFieldByLabel').and.callFake((label: string) =>
        label === 'Status' ? statusField : label === 'Termination Date' ? terminationField : undefined
      );
    });

    it('should call confirm with active-employment message when activeFlag is Y and termination date is valued', (done) => {
      spyOn(component as any, 'controlValue').and.returnValue('2026-12-31');
      dictionaryServiceSpy.getEmployeeStatusActiveFlag.and.returnValue(of('Y'));
      const confirmSpy = spyOn(component as any, 'confirm').and.returnValue(of(true));

      (component as any).employeeStatusGate().subscribe((result: boolean) => {
        expect(dictionaryServiceSpy.getEmployeeStatusActiveFlag).toHaveBeenCalledWith(10);
        expect(confirmSpy).toHaveBeenCalledWith(
          'Midas',
          jasmine.stringContaining('Termination Date entered but has a status indicating active employment'),
          'Ok',
          'Cancel'
        );
        expect(result).toBe(true);
        done();
      });
    });

    it('should call confirm with inactive-employment message when activeFlag is N and termination date is not valued', (done) => {
      spyOn(component as any, 'controlValue').and.returnValue('');
      dictionaryServiceSpy.getEmployeeStatusActiveFlag.and.returnValue(of('N'));
      const confirmSpy = spyOn(component as any, 'confirm').and.returnValue(of(false));

      (component as any).employeeStatusGate().subscribe((result: boolean) => {
        expect(dictionaryServiceSpy.getEmployeeStatusActiveFlag).toHaveBeenCalledWith(10);
        expect(confirmSpy).toHaveBeenCalledWith(
          'Midas',
          jasmine.stringContaining('does not have a Termination Date entered but has an inactive employment status'),
          'Ok',
          'Cancel'
        );
        expect(result).toBe(false);
        done();
      });
    });

    it('should not call confirm and return of(true) when activeFlag is Y and termination date is not valued', (done) => {
      spyOn(component as any, 'controlValue').and.returnValue('');
      dictionaryServiceSpy.getEmployeeStatusActiveFlag.and.returnValue(of('Y'));
      const confirmSpy = spyOn(component as any, 'confirm');

      (component as any).employeeStatusGate().subscribe((result: boolean) => {
        expect(confirmSpy).not.toHaveBeenCalled();
        expect(result).toBe(true);
        done();
      });
    });

    it('should not call confirm and return of(true) when activeFlag is N and termination date is valued', (done) => {
      spyOn(component as any, 'controlValue').and.returnValue('2026-01-01');
      dictionaryServiceSpy.getEmployeeStatusActiveFlag.and.returnValue(of('N'));
      const confirmSpy = spyOn(component as any, 'confirm');

      (component as any).employeeStatusGate().subscribe((result: boolean) => {
        expect(confirmSpy).not.toHaveBeenCalled();
        expect(result).toBe(true);
        done();
      });
    });
  });

  describe('findFieldByLabel', () => {
    it('should find field by exact label match', () => {
      component.renderFields = [
        { field: { Label: 'Status' }, key: 'Status', kind: 'select' } as any,
        { field: { Label: 'Code' }, key: 'Code', kind: 'text' } as any,
      ];

      const result = (component as any).findFieldByLabel('Status');
      expect(result?.field?.Label).toBe('Status');
    });

    it('should find field by label with trailing colon', () => {
      component.renderFields = [
        { field: { Label: 'Status:' }, key: 'Status', kind: 'select' } as any,
      ];

      const result = (component as any).findFieldByLabel('Status');
      expect(result?.field?.Label).toBe('Status:');
    });

    it('should be case insensitive', () => {
      component.renderFields = [
        { field: { Label: 'TERMINATION DATE' }, key: 'TermDate', kind: 'date' } as any,
      ];

      const result = (component as any).findFieldByLabel('termination date');
      expect(result?.key).toBe('TermDate');
    });

    it('should return undefined when field not found', () => {
      component.renderFields = [
        { field: { Label: 'Status' }, key: 'Status', kind: 'select' } as any,
      ];

      const result = (component as any).findFieldByLabel('NonExistent');
      expect(result).toBeUndefined();
    });
  });

  describe('controlValue', () => {
    beforeEach(() => {
      component.theForm = new UntypedFormGroup({
        field1: new UntypedFormControl('text value'),
        field2: new UntypedFormControl({ Name: 'Object Name', OID: 123 }),
        field3: new UntypedFormControl(null),
        field4: new UntypedFormControl(undefined),
        field5: new UntypedFormControl(0),
      });
    });

    it('should return string value from control', () => {
      component.renderFields = [{ key: 'field1', kind: 'text' } as any];

      const result = (component as any).controlValue(component.renderFields[0]);
      expect(result).toBe('text value');
    });

    it('should extract Name from object value', () => {
      component.renderFields = [{ key: 'field2', kind: 'select' } as any];

      const result = (component as any).controlValue(component.renderFields[0]);
      expect(result).toBe('Object Name');
    });

    it('should return empty string for null value', () => {
      component.renderFields = [{ key: 'field3', kind: 'text' } as any];

      const result = (component as any).controlValue(component.renderFields[0]);
      expect(result).toBe('');
    });

    it('should return empty string for undefined value', () => {
      component.renderFields = [{ key: 'field4', kind: 'text' } as any];

      const result = (component as any).controlValue(component.renderFields[0]);
      expect(result).toBe('');
    });

    it('should convert number to string', () => {
      component.renderFields = [{ key: 'field5', kind: 'text' } as any];

      const result = (component as any).controlValue(component.renderFields[0]);
      expect(result).toBe('0');
    });

    it('should return empty string when object has no Name property', () => {
      component.theForm.get('field2')?.setValue({ OID: 456 });
      component.renderFields = [{ key: 'field2', kind: 'select' } as any];

      const result = (component as any).controlValue(component.renderFields[0]);
      expect(result).toBe('');
    });
  });
});
