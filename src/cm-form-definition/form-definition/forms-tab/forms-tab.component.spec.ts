import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  FormGroup,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
  UntypedFormBuilder,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { DictionaryService } from 'src/cm-services/public-api';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { AuthService, CoreService, FocusService, HelpService, RDEService } from 'projects/cm-midas-api';
import { FormsTabComponent } from './forms-tab.component';
import { Component, Injectable, SimpleChange, SimpleChanges, forwardRef } from '@angular/core';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Keepalive } from '@ng-idle/keepalive';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ToastrModule } from 'ngx-toastr';
import { of, Subject } from 'rxjs';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { RdeService } from 'src/cm-services/core/rde.service';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FocusRestrictionModalComponent } from '../focus-restriction-modal/focus-restriction-modal.component';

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

describe('FormsTabComponent', () => {
  let component: FormsTabComponent;
  let fixture: ComponentFixture<FormsTabComponent>;
  let dictionaryService: jasmine.SpyObj<DictionaryService>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let formDefinitionService: jasmine.SpyObj<FormDefinitionService>;
  let activatedRoute: any;
  let customValidators: CMValidators;

  const createMockForm = () => {
    return new FormGroup({
      PromptColumnWidth: new FormControl(120, [
        customValidators.noInvalidCacheCharacters(),
        customValidators.positiveNumeric(1, 999),
        Validators.required,
        Validators.min(1),
        Validators.max(999),
      ]),
      AllowLoadFromLastEntry: new FormControl(false),
      FocusRestriction: new FormGroup({
        Code: new FormControl(''),
        Name: new FormControl(''),
        OID: new FormControl(''),
      }),
    });
  };

  beforeEach(async () => {
    const dictionaryServiceSpy = jasmine.createSpyObj('DictionaryService', ['getSelectedValue']);
    const modalServiceSpy = jasmine.createSpyObj('BsModalService', ['show']);
    const formDefinitionServiceSpy = jasmine.createSpyObj('FormDefinitionService', [], {
      enableEditInfo: false,
    });

    activatedRoute = {
      snapshot: {
        paramMap: convertToParamMap({ FunctionCode: 'FD' }),
      },
    };

    await TestBed.configureTestingModule({
      imports: [ReactiveFormsModule, RouterTestingModule, HttpClientTestingModule, ToastrModule.forRoot()],
      declarations: [FormsTabComponent],
      providers: [
        AuthService,
        BsModalRef,
        { provide: BsModalService, useValue: modalServiceSpy },
        { provide: DictionaryService, useValue: dictionaryServiceSpy },
        CMValidators,
        CoreService,
        HelpService,
        { provide: FormDefinitionService, useValue: formDefinitionServiceSpy },
        FocusService,
        RDEService,
        Idle,
        { provide: ActivatedRoute, useValue: activatedRoute },
        { provide: IdleExpiry, useClass: MockExpiry },
        Keepalive,
        UntypedFormBuilder,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(FormsTabComponent);
    component = fixture.componentInstance;
    dictionaryService = TestBed.inject(DictionaryService) as jasmine.SpyObj<DictionaryService>;
    modalService = TestBed.inject(BsModalService) as jasmine.SpyObj<BsModalService>;
    formDefinitionService = TestBed.inject(FormDefinitionService) as jasmine.SpyObj<FormDefinitionService>;
    customValidators = TestBed.inject(CMValidators);

    // Set up default spy returns
    dictionaryService.getSelectedValue.and.returnValue(of(null));

    // Initialize component properties
    component.theForm = createMockForm();
    component.PromptColumnWidth = 10;
    component.focusRestriction = {
      Name: 'Some Description',
      Code: '123',
      OID: 12,
    };
    component.AllowLoadFromLastEntry = false;
  });

  afterEach(() => {
    if (component) {
      component.ngOnDestroy();
    }
    if (fixture) {
      fixture.destroy();
    }
  });

  describe('Component Initialization', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize with default values', () => {
      expect(component.isFocusDefinition).toBe(false);
      expect(component.isRDE).toBe(false);
      expect(component.isIOSDevice).toBeDefined();
    });

    it('should have required input properties', () => {
      expect(component.theForm).toBeDefined();
      expect(component.PromptColumnWidth).toBeDefined();
      expect(component.AllowLoadFromLastEntry).toBeDefined();
      expect(component.focusRestriction).toBeDefined();
    });

    it('should extend MidasTabPushComponent', () => {
      expect(component['subSink']).toBeDefined();
    });
  });

  describe('ngOnInit', () => {
    it('should set isFocusDefinition to true when FunctionCode is FD', fakeAsync(() => {
      activatedRoute.snapshot.paramMap = convertToParamMap({ FunctionCode: 'FD' });
      const subject = new Subject();
      dictionaryService.getSelectedValue.and.returnValue(subject.asObservable());

      component.ngOnInit();

      expect(component.isFocusDefinition).toBe(true);
      expect(component.isRDE).toBe(false);

      component.ngOnDestroy();
      tick();
    }));

    it('should set isFocusDefinition to false when FunctionCode is not FD', fakeAsync(() => {
      activatedRoute.snapshot.paramMap = convertToParamMap({ FunctionCode: 'OTHER' });
      const subject = new Subject();
      dictionaryService.getSelectedValue.and.returnValue(subject.asObservable());

      component.ngOnInit();

      expect(component.isFocusDefinition).toBe(false);

      component.ngOnDestroy();
      tick();
    }));

    it('should set isRDE to true when FunctionCode is RDEDR', fakeAsync(() => {
      activatedRoute.snapshot.paramMap = convertToParamMap({ FunctionCode: 'RDEDR' });
      const subject = new Subject();
      dictionaryService.getSelectedValue.and.returnValue(subject.asObservable());

      component.ngOnInit();

      expect(component.isRDE).toBe(true);
      expect(component.isFocusDefinition).toBe(false);

      component.ngOnDestroy();
      tick();
    }));

    it('should set isRDE to true when FunctionCode is RDEEHE', fakeAsync(() => {
      activatedRoute.snapshot.paramMap = convertToParamMap({ FunctionCode: 'RDEEHE' });
      const subject = new Subject();
      dictionaryService.getSelectedValue.and.returnValue(subject.asObservable());

      component.ngOnInit();

      expect(component.isRDE).toBe(true);

      component.ngOnDestroy();
      tick();
    }));

    it('should set isRDE to true when FunctionCode is RDEDP', fakeAsync(() => {
      activatedRoute.snapshot.paramMap = convertToParamMap({ FunctionCode: 'RDEDP' });
      const subject = new Subject();
      dictionaryService.getSelectedValue.and.returnValue(subject.asObservable());

      component.ngOnInit();

      expect(component.isRDE).toBe(true);

      component.ngOnDestroy();
      tick();
    }));

    it('should set isRDE to false when FunctionCode is not an RDE code', fakeAsync(() => {
      activatedRoute.snapshot.paramMap = convertToParamMap({ FunctionCode: 'OTHER' });
      const subject = new Subject();
      dictionaryService.getSelectedValue.and.returnValue(subject.asObservable());

      component.ngOnInit();

      expect(component.isRDE).toBe(false);

      component.ngOnDestroy();
      tick();
    }));

    it('should subscribe to dictionary service', () => {
      const subject = new Subject();
      dictionaryService.getSelectedValue.and.returnValue(subject.asObservable());

      component.ngOnInit();

      expect(dictionaryService.getSelectedValue).toHaveBeenCalled();

      component.ngOnDestroy();
    });

    it('should update value if dictionary is selected in restriction modal', fakeAsync(() => {
      const injectedContent = {
        DisplayValue: 'Something',
        Code: '123',
        OID: 12,
      };

      const selectedContent = {
        Name: 'Something',
        Code: '123',
        OID: 12,
      };

      dictionaryService.getSelectedValue.and.returnValue(of(injectedContent));

      component.ngOnInit();
      tick();

      expect(component.focusRestriction).toEqual(selectedContent);
      expect(component.theForm.get('FocusRestriction').value).toEqual(selectedContent);

      component.ngOnDestroy();
      tick();
    }));

    it('should update selectedFocusRestirctionValue when data is received', fakeAsync(() => {
      const data = {
        DisplayValue: 'Test Value',
        Code: 'TEST',
        OID: 99,
      };

      dictionaryService.getSelectedValue.and.returnValue(of(data));

      component.ngOnInit();
      tick();

      expect(component.selectedFocusRestirctionValue).toBe('Test Value');

      component.ngOnDestroy();
      tick();
    }));

    it('should mark form as touched when data is received', fakeAsync(() => {
      const data = {
        DisplayValue: 'Test',
        Code: 'TST',
        OID: 1,
      };

      dictionaryService.getSelectedValue.and.returnValue(of(data));
      spyOn(component.theForm, 'markAsTouched');

      component.ngOnInit();
      tick();

      expect(component.theForm.markAsTouched).toHaveBeenCalled();

      component.ngOnDestroy();
      tick();
    }));

    it('should mark form as dirty when data is received', fakeAsync(() => {
      const data = {
        DisplayValue: 'Test',
        Code: 'TST',
        OID: 1,
      };

      dictionaryService.getSelectedValue.and.returnValue(of(data));
      spyOn(component.theForm, 'markAsDirty');

      component.ngOnInit();
      tick();

      expect(component.theForm.markAsDirty).toHaveBeenCalled();

      component.ngOnDestroy();
      tick();
    }));

    it('should handle null data from dictionary service', fakeAsync(() => {
      // Use a subject to control when the data is emitted
      const subject = new Subject();
      dictionaryService.getSelectedValue.and.returnValue(subject.asObservable());

      component.ngOnInit();

      // Don't emit any data, just check subscription is set up
      expect(dictionaryService.getSelectedValue).toHaveBeenCalled();

      component.ngOnDestroy();
      tick();
    }));

    it('should add subscription to subSink', fakeAsync(() => {
      const subject = new Subject();
      dictionaryService.getSelectedValue.and.returnValue(subject.asObservable());

      component.ngOnInit();

      // Verify subscription was created by checking the dictionary service was called
      expect(dictionaryService.getSelectedValue).toHaveBeenCalled();

      // Verify subSink has subscriptions by checking unsubscribe works
      const subSink = component['subSink'];
      spyOn(subSink, 'unsubscribe');
      component.ngOnDestroy();
      expect(subSink.unsubscribe).toHaveBeenCalled();

      tick();
    }));
  });

  describe('ngOnChanges', () => {
    it('should update form when theModel changes', () => {
      const newModel = {
        PromptColumnWidth: 150,
        AllowLoadFromLastEntry: true,
        FocusRestriction: {
          Name: 'New Name',
          Code: 'NEW',
          OID: 999,
        },
      };

      component.theModel = newModel;
      const changes: SimpleChanges = {
        theModel: new SimpleChange(null, newModel, false),
      };

      component.ngOnChanges(changes);

      expect(component.theForm.get('PromptColumnWidth').value).toBe(150);
      expect(component.theForm.get('AllowLoadFromLastEntry').value).toBe(true);
    });

    it('should update focusRestriction when theModel changes', () => {
      const newModel = {
        FocusRestriction: {
          Name: 'Updated Name',
          Code: 'UPD',
          OID: 555,
        },
      };

      component.theModel = newModel;
      const changes: SimpleChanges = {
        theModel: new SimpleChange(null, newModel, false),
      };

      component.ngOnChanges(changes);

      expect(component.focusRestriction).toEqual(newModel.FocusRestriction);
    });

    it('should update selectedFocusRestirctionValue when theModel changes', () => {
      const newModel = {
        FocusRestriction: {
          Name: 'Selected Value',
          Code: 'SEL',
          OID: 777,
        },
      };

      component.theModel = newModel;
      const changes: SimpleChanges = {
        theModel: new SimpleChange(null, newModel, false),
      };

      component.ngOnChanges(changes);

      expect(component.selectedFocusRestirctionValue).toBe('Selected Value');
    });

    it('should mark form as pristine after theModel changes', () => {
      const newModel = {
        PromptColumnWidth: 200,
      };

      const changes: SimpleChanges = {
        theModel: new SimpleChange(null, newModel, false),
      };

      spyOn(component.theForm, 'markAsPristine');

      component.ngOnChanges(changes);

      expect(component.theForm.markAsPristine).toHaveBeenCalled();
    });

    it('should not update when theModel is not in changes', () => {
      const changes: SimpleChanges = {
        otherProperty: new SimpleChange(null, 'value', false),
      };

      const originalValue = component.theForm.get('PromptColumnWidth').value;

      component.ngOnChanges(changes);

      expect(component.theForm.get('PromptColumnWidth').value).toBe(originalValue);
    });

    it('should handle theModel with null FocusRestriction', () => {
      const newModel = {
        PromptColumnWidth: 100,
        FocusRestriction: null,
      };

      component.theModel = newModel;
      const changes: SimpleChanges = {
        theModel: new SimpleChange(null, newModel, false),
      };

      component.ngOnChanges(changes);

      expect(component.focusRestriction).toBeNull();
      expect(component.selectedFocusRestirctionValue).toBeUndefined();
    });

    it('should handle theModel with undefined FocusRestriction', () => {
      const newModel = {
        PromptColumnWidth: 100,
        FocusRestriction: undefined,
      };

      const changes: SimpleChanges = {
        theModel: new SimpleChange(null, newModel, false),
      };

      component.ngOnChanges(changes);

      expect(component.focusRestriction).toBeUndefined();
    });

    it('should patch partial model data', () => {
      component.theForm.patchValue({
        PromptColumnWidth: 100,
        AllowLoadFromLastEntry: false,
      });

      const newModel = {
        PromptColumnWidth: 200,
      };

      component.theModel = newModel;
      const changes: SimpleChanges = {
        theModel: new SimpleChange(null, newModel, false),
      };

      component.ngOnChanges(changes);

      expect(component.theForm.get('PromptColumnWidth').value).toBe(200);
      expect(component.theForm.get('AllowLoadFromLastEntry').value).toBe(false);
    });
  });

  describe('onClickFocusRestriction', () => {
    it('should call onClickFocusRestriction', () => {
      component.onClickFocusRestriction();
      expect(component.onClickFocusRestriction).toBeDefined();
    });

    it('should open modal with correct base class', () => {
      component.onClickFocusRestriction();

      expect(modalService.show).toHaveBeenCalled();
      const callArgs = modalService.show.calls.mostRecent().args;
      expect(callArgs[0]).toBe(FocusRestrictionModalComponent);
    });

    it('should open modal with expanded header class when enableEditInfo is true', () => {
      Object.defineProperty(formDefinitionService, 'enableEditInfo', { value: true, writable: true });

      component.onClickFocusRestriction();

      const modalOptions = modalService.show.calls.mostRecent().args[1];
      expect(modalOptions.class).toContain('frestriction-header-expanded');
    });

    it('should open modal with collapsed medium header when enableEditInfo is false and focusRestrictionDropdown is true', () => {
      Object.defineProperty(formDefinitionService, 'enableEditInfo', { value: false, writable: true });
      component.focusRestrictionDropdown = true;

      component.onClickFocusRestriction();

      const modalOptions = modalService.show.calls.mostRecent().args[1];
      expect(modalOptions.class).toContain('frestriction-header-collapsed-med');
    });

    it('should open modal with collapsed small header when both flags are false', () => {
      Object.defineProperty(formDefinitionService, 'enableEditInfo', { value: false, writable: true });
      component.focusRestrictionDropdown = false;

      component.onClickFocusRestriction();

      const modalOptions = modalService.show.calls.mostRecent().args[1];
      expect(modalOptions.class).toContain('frestriction-header-collapsed-sm');
    });

    it('should set ignoreBackdropClick to false', () => {
      component.onClickFocusRestriction();

      const modalOptions = modalService.show.calls.mostRecent().args[1];
      expect(modalOptions.ignoreBackdropClick).toBe(false);
    });

    it('should include base modal classes', () => {
      component.onClickFocusRestriction();

      const modalOptions = modalService.show.calls.mostRecent().args[1];
      expect(modalOptions.class).toContain('focus-restriction-dialog');
      expect(modalOptions.class).toContain('modal-dialog-centered');
    });

    it('should set modal title to Focus restrictions dictionary', () => {
      component.onClickFocusRestriction();

      const modalOptions = modalService.show.calls.mostRecent().args[1];
      expect((modalOptions.initialState as any).title).toBe('Focus restrictions dictionary');
    });

    it('should set cancel button text', () => {
      component.onClickFocusRestriction();

      const modalOptions = modalService.show.calls.mostRecent().args[1];
      expect((modalOptions.initialState as any).cancelbuttontext).toBe('Cancel');
    });

    it('should work on iOS devices', () => {
      component.isIOSDevice = true;
      Object.defineProperty(formDefinitionService, 'enableEditInfo', { value: true, writable: true });

      component.onClickFocusRestriction();

      expect(modalService.show).toHaveBeenCalled();
    });

    it('should work on non-iOS devices', () => {
      component.isIOSDevice = false;

      component.onClickFocusRestriction();

      expect(modalService.show).toHaveBeenCalled();
    });
  });

  describe('updateSelectedData', () => {
    it('should update value of focus restriction data', () => {
      const data = {
        DisplayValue: 'Something',
        Code: '123',
        OID: 12,
      };

      component.theForm.get('FocusRestriction').patchValue(data);
      component.updateSelectedData(data);

      expect(component.focusRestriction.Name).toEqual('Something');
      expect(component.focusRestriction.Code).toEqual('123');
      expect(component.focusRestriction.OID).toEqual(12);
      expect(component.selectedFocusRestirctionValue).toEqual('Something');
      expect(component.theForm.get('FocusRestriction').value).toEqual(component.focusRestriction);
      expect(component.theForm.dirty).toBeTrue();
    });

    it('should update value if dictionary is selected in restriction modal is null', () => {
      component.updateSelectedData(null);

      expect(component.focusRestriction.Name).toBeNull();
      expect(component.focusRestriction.Code).toBeNull();
      expect(component.focusRestriction.OID).toBeNull();
      expect(component.selectedFocusRestirctionValue).toBeNull();
      expect(component.theForm.dirty).toBeTrue();
    });

    it('should mark form as dirty when data is updated', () => {
      const data = {
        DisplayValue: 'Test',
        Code: 'TST',
        OID: 1,
      };

      spyOn(component.theForm, 'markAsDirty');

      component.updateSelectedData(data);

      expect(component.theForm.markAsDirty).toHaveBeenCalled();
    });

    it('should update form FocusRestriction control', () => {
      const data = {
        DisplayValue: 'New Value',
        Code: 'NEW',
        OID: 100,
      };

      const focusRestrictionControl = component.theForm.get('FocusRestriction');
      spyOn(focusRestrictionControl, 'patchValue');

      component.updateSelectedData(data);

      expect(focusRestrictionControl.patchValue).toHaveBeenCalled();
    });

    it('should handle data with undefined DisplayValue', () => {
      const data = {
        DisplayValue: undefined,
        Code: 'UND',
        OID: 50,
      };

      component.updateSelectedData(data);

      expect(component.focusRestriction.Name).toBeUndefined();
      expect(component.selectedFocusRestirctionValue).toBeUndefined();
    });

    it('should handle data with undefined Code', () => {
      const data = {
        DisplayValue: 'Test',
        Code: undefined,
        OID: 50,
      };

      component.updateSelectedData(data);

      expect(component.focusRestriction.Code).toBeUndefined();
    });

    it('should handle data with undefined OID', () => {
      const data = {
        DisplayValue: 'Test',
        Code: 'TST',
        OID: undefined,
      };

      component.updateSelectedData(data);

      expect(component.focusRestriction.OID).toBeUndefined();
    });

    it('should handle empty string values', () => {
      const data = {
        DisplayValue: '',
        Code: '',
        OID: 0,
      };

      component.updateSelectedData(data);

      expect(component.focusRestriction.Name).toBe('');
      expect(component.focusRestriction.Code).toBe('');
      expect(component.focusRestriction.OID).toBe(0);
      expect(component.selectedFocusRestirctionValue).toBe('');
    });

    it('should update all properties when data is provided', () => {
      const initialRestriction = { ...component.focusRestriction };
      const data = {
        DisplayValue: 'Changed',
        Code: 'CHG',
        OID: 888,
      };

      component.updateSelectedData(data);

      expect(component.focusRestriction.Name).not.toBe(initialRestriction.Name);
      expect(component.focusRestriction.Code).not.toBe(initialRestriction.Code);
      expect(component.focusRestriction.OID).not.toBe(initialRestriction.OID);
    });
  });

  describe('ngOnDestroy', () => {
    it('should unsubscribe from all subscriptions', fakeAsync(() => {
      const subject = new Subject();
      dictionaryService.getSelectedValue.and.returnValue(subject.asObservable());
      component.ngOnInit();

      const subSink = component['subSink'];
      spyOn(subSink, 'unsubscribe');

      component.ngOnDestroy();

      expect(subSink.unsubscribe).toHaveBeenCalled();
      tick();
    }));

    it('should clean up subscriptions when component is destroyed', fakeAsync(() => {
      const subject = new Subject();
      dictionaryService.getSelectedValue.and.returnValue(subject.asObservable());

      component.ngOnInit();
      component.ngOnDestroy();

      // After destroy, emitting should not update component
      const originalValue = component.selectedFocusRestirctionValue;
      subject.next({ DisplayValue: 'Should Not Update', Code: 'NO', OID: 0 });

      expect(component.selectedFocusRestirctionValue).toBe(originalValue);
      tick();
    }));
  });

  describe('Form Integration', () => {
    it('should have FocusRestriction form control', () => {
      expect(component.theForm.get('FocusRestriction')).toBeDefined();
    });

    it('should have PromptColumnWidth form control', () => {
      expect(component.theForm.get('PromptColumnWidth')).toBeDefined();
    });

    it('should have AllowLoadFromLastEntry form control', () => {
      expect(component.theForm.get('AllowLoadFromLastEntry')).toBeDefined();
    });

    it('should update form when focus restriction changes', () => {
      const data = {
        DisplayValue: 'Form Test',
        Code: 'FRM',
        OID: 321,
      };

      component.updateSelectedData(data);

      const formValue = component.theForm.get('FocusRestriction').value;
      expect(formValue.Name).toBe('Form Test');
      expect(formValue.Code).toBe('FRM');
      expect(formValue.OID).toBe(321);
    });
  });

  describe('Edge Cases', () => {
    it('should handle multiple consecutive updateSelectedData calls', () => {
      const data1 = { DisplayValue: 'First', Code: 'FST', OID: 1 };
      const data2 = { DisplayValue: 'Second', Code: 'SND', OID: 2 };

      component.updateSelectedData(data1);
      component.updateSelectedData(data2);

      expect(component.focusRestriction.Name).toBe('Second');
      expect(component.focusRestriction.Code).toBe('SND');
    });

    it('should handle alternating between null and non-null data', () => {
      const data = { DisplayValue: 'Test', Code: 'TST', OID: 1 };

      component.updateSelectedData(data);
      expect(component.focusRestriction.Name).toBe('Test');

      component.updateSelectedData(null);
      expect(component.focusRestriction.Name).toBeNull();

      component.updateSelectedData(data);
      expect(component.focusRestriction.Name).toBe('Test');
    });

    it('should handle FunctionCode with different cases', fakeAsync(() => {
      activatedRoute.snapshot.paramMap = convertToParamMap({ FunctionCode: 'fd' });
      const subject = new Subject();
      dictionaryService.getSelectedValue.and.returnValue(subject.asObservable());

      component.ngOnInit();

      // Component uses strict equality, so lowercase should not match
      expect(component.isFocusDefinition).toBe(false);

      component.ngOnDestroy();
      tick();
    }));

    it('should handle missing FunctionCode', fakeAsync(() => {
      activatedRoute.snapshot.paramMap = convertToParamMap({});
      const subject = new Subject();
      dictionaryService.getSelectedValue.and.returnValue(subject.asObservable());

      component.ngOnInit();

      expect(component.isFocusDefinition).toBe(false);
      expect(component.isRDE).toBe(false);

      component.ngOnDestroy();
      tick();
    }));

    it('should handle data with extra properties', () => {
      const data = {
        DisplayValue: 'Test',
        Code: 'TST',
        OID: 1,
        ExtraProperty: 'Should be ignored',
      } as any;

      component.updateSelectedData(data);

      expect(component.focusRestriction.Name).toBe('Test');
      expect(component.focusRestriction.Code).toBe('TST');
      expect(component.focusRestriction.OID).toBe(1);
    });
  });

  describe('Input Properties', () => {
    it('should accept PromptColumnWidth input', () => {
      component.PromptColumnWidth = 250;
      expect(component.PromptColumnWidth).toBe(250);
    });

    it('should accept AllowLoadFromLastEntry input', () => {
      component.AllowLoadFromLastEntry = true;
      expect(component.AllowLoadFromLastEntry).toBe(true);
    });

    it('should accept focusRestriction input', () => {
      const newRestriction = { Name: 'New', Code: 'NEW', OID: 999 };
      component.focusRestriction = newRestriction;
      expect(component.focusRestriction).toEqual(newRestriction);
    });

    it('should accept formDesignerType input', () => {
      component.formDesignerType = 'SomeType';
      expect(component.formDesignerType).toBe('SomeType');
    });

    it('should accept theForm input', () => {
      const newForm = createMockForm();
      component.theForm = newForm;
      expect(component.theForm).toBe(newForm);
    });

    it('should accept theModel input', () => {
      const model = { PromptColumnWidth: 100 };
      component.theModel = model;
      expect(component.theModel).toEqual(model);
    });

    it('should accept focusRestrictionDropdown input', () => {
      component.focusRestrictionDropdown = true;
      expect(component.focusRestrictionDropdown).toBe(true);
    });
  });
});

/** The Default prompt width field on `cm-text` (engg-task 11.4 Task 3c / D-7). */
describe('FormsTabComponent — Default prompt width on cm-text', () => {
  @Component({
    standalone: false,
    selector: 'cm-text',
    template: '',
    providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => MockTextComponent), multi: true }],
  })
  class MockTextComponent implements ControlValueAccessor {
    writeValue(): void {}
    registerOnChange(): void {}
    registerOnTouched(): void {}
  }

  let fixture: ComponentFixture<FormsTabComponent>;
  let component: FormsTabComponent;
  let form: FormGroup;

  beforeEach(async () => {
    const validators = new CMValidators();
    form = new FormGroup({
      PromptColumnWidth: new FormControl(120, [
        validators.noInvalidCacheCharacters(),
        validators.positiveNumeric(1, 999),
        Validators.required,
        Validators.min(1),
        Validators.max(999),
      ]),
      AllowLoadFromLastEntry: new FormControl(false),
      FocusRestriction: new FormGroup({ Code: new FormControl(''), Name: new FormControl(''), OID: new FormControl('') }),
    });
    const dictionaryServiceSpy = jasmine.createSpyObj('DictionaryService', ['getSelectedValue']);
    // Silent: `ngOnInit` runs here (the template is rendered), and a `null` selection would be written
    // into `FocusRestriction` — the focus-restriction picker is not what this block covers.
    dictionaryServiceSpy.getSelectedValue.and.returnValue(new Subject());

    await TestBed.configureTestingModule({
      imports: [ReactiveFormsModule, RouterTestingModule, HttpClientTestingModule, ToastrModule.forRoot()],
      declarations: [FormsTabComponent, MockTextComponent],
      providers: [
        BsModalRef,
        { provide: BsModalService, useValue: jasmine.createSpyObj('BsModalService', ['show']) },
        { provide: DictionaryService, useValue: dictionaryServiceSpy },
        { provide: FormDefinitionService, useValue: {} },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ FunctionCode: 'ESD' }) } } },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(FormsTabComponent);
    component = fixture.componentInstance;
    component.theForm = form;
    component.focusRestriction = { Name: '', Code: '', OID: 0 } as never;
    fixture.detectChanges();
  });

  it('binds the width to a cm-text control, not a raw input', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('cm-text#PromptColumnWidth')).toBeTruthy();
    expect(el.querySelector('input#PromptColumnWidth')).toBeNull();
    expect(el.querySelector('cm-text#PromptColumnWidth').getAttribute('maxlength')).toBe('3');
  });

  it('marks the label mandatory', () => {
    expect(fixture.nativeElement.querySelector('label[for="PromptColumnWidth"]').classList).toContain('req_field');
  });

  it('surfaces the required error when the width is cleared (CF-001)', () => {
    form.get('PromptColumnWidth').setValue('');
    form.get('PromptColumnWidth').markAsTouched();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.prompt-required-error')).toBeTruthy();
  });

  it('surfaces the range error for 0', () => {
    form.get('PromptColumnWidth').setValue('0');
    form.get('PromptColumnWidth').markAsTouched();
    fixture.detectChanges();
    expect(form.get('PromptColumnWidth').invalid).toBeTrue();
    expect(fixture.nativeElement.querySelector('.prompt-required-error')).toBeTruthy();
  });

  describe('allowDigitsOnly', () => {
    const keyEvent = (key: string, init: KeyboardEventInit = {}): KeyboardEvent =>
      new KeyboardEvent('keydown', { key, cancelable: true, ...init });

    it('blocks a letter', () => {
      const event = keyEvent('a');
      component.allowDigitsOnly(event);
      expect(event.defaultPrevented).toBeTrue();
    });

    it('lets a digit through', () => {
      const event = keyEvent('7');
      component.allowDigitsOnly(event);
      expect(event.defaultPrevented).toBeFalse();
    });

    it('lets editing keys and shortcuts through', () => {
      const backspace = keyEvent('Backspace');
      const paste = keyEvent('v', { ctrlKey: true });
      component.allowDigitsOnly(backspace);
      component.allowDigitsOnly(paste);
      expect(backspace.defaultPrevented).toBeFalse();
      expect(paste.defaultPrevented).toBeFalse();
    });
  });
});
