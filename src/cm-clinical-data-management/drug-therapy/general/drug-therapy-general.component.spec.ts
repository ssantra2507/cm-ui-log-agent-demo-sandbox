import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import {
  FormsModule,
  ReactiveFormsModule,
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormGroup,
  Validators,
} from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { NO_ERRORS_SCHEMA, SimpleChange, SimpleChanges } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Subject } from 'rxjs';

import { DictFilter, MidasFunctions } from 'projects/cm-midas-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { Utilities, hasValue } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { AuthenticationService } from 'src/cm-services/public-api';
import { DrugTherapyGeneralComponent } from './drug-therapy-general.component';

describe('DrugTherapyGeneralComponent', () => {
  let component: DrugTherapyGeneralComponent;
  let fixture: ComponentFixture<DrugTherapyGeneralComponent>;
  let fb: UntypedFormBuilder;
  let mockAuthService: jasmine.SpyObj<AuthenticationService>;
  let mockModalService: jasmine.SpyObj<BsModalService>;

  const buildForm = (): UntypedFormGroup =>
    fb.group({
      Drug: ['', Validators.required],
      DateAdministered: ['', Validators.required],
      Dose: [''],
      Route: [''],
      Frequency: [''],
      Duration: [''],
      AdverseReactions: fb.array([fb.group({ Reaction: [''], ReactionName: [''] })]),
      Physician: [''],
      Indication: [''],
      Use: [''],
      BloodLevel: [''],
      Justified: [''],
      Tracer: [''],
      Comments: [''],
    });

  beforeEach(async () => {
    mockAuthService = jasmine.createSpyObj('AuthenticationService', ['getSessionId', 'getUser']);
    mockAuthService.getSessionId.and.returnValue(9876);

    mockModalService = jasmine.createSpyObj('BsModalService', ['show', 'hide']);
    (mockModalService as any).onHidden = new Subject<void>();
    (mockModalService as any).onHide = new Subject<void>();

    await TestBed.configureTestingModule({
      declarations: [DrugTherapyGeneralComponent],
      imports: [FormsModule, ReactiveFormsModule, HttpClientTestingModule, RouterTestingModule],
      providers: [
        UntypedFormBuilder,
        CMValidators,
        Utilities,
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: BsModalService, useValue: mockModalService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      // The real template hosts custom controls (cm-dictionary, cm-date, cm-text,
      // cm-dictionarymultr) that do not implement ControlValueAccessor under test.
      .overrideTemplate(DrugTherapyGeneralComponent, '<div></div>')
      .compileComponents();
  });

  beforeEach(() => {
    fb = TestBed.inject(UntypedFormBuilder);
    fixture = TestBed.createComponent(DrugTherapyGeneralComponent);
    component = fixture.componentInstance;
    component.theForm = buildForm();
    component.functionCode = MidasFunctions.DTE;
    component.encounterOID = 100;
    component.patientOID = 200;
    // ngOnInit is called explicitly per test rather than via detectChanges.
  });

  afterEach(() => {
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ===== defaults / template helpers =====
  describe('defaults', () => {
    it('should default drugSnomedParameter to "0"', () => {
      expect(component.drugSnomedParameter).toBe('0');
    });

    it('should start with an empty adverse reactions snapshot', () => {
      expect(component.adverseReactionsData).toEqual([]);
    });

    it('should expose the dictionary enum to the template', () => {
      expect(component.DictionaryEnum).toBe(DictionaryEnum);
    });

    it('should expose the dictionary filters to the template', () => {
      expect(component.DictFilter).toBe(DictFilter);
    });

    it('should expose the hasValue helper', () => {
      expect(component.hasValue).toBe(hasValue);
    });

    it('should expose the validation error helper', () => {
      expect(component.validationErrors).toBe(Utilities.validationError);
    });
  });

  // ===== ngOnInit =====
  describe('ngOnInit', () => {
    it('should build the dictionary lookup id from the session id', () => {
      component.ngOnInit();
      expect(mockAuthService.getSessionId).toHaveBeenCalled();
      expect(component.lookupID).toBe('9876');
    });

    it('should stringify a zero session id rather than dropping it', () => {
      mockAuthService.getSessionId.and.returnValue(0);
      component.ngOnInit();
      expect(component.lookupID).toBe('0');
    });
  });

  // ===== inputs =====
  describe('inputs', () => {
    it('should accept the SNOMED filter parameter from the parent', () => {
      component.drugSnomedParameter = '77';
      expect(component.drugSnomedParameter).toBe('77');
    });

    it('should accept the dictionary lookup context', () => {
      expect(component.functionCode).toBe(MidasFunctions.DTE);
      expect(component.encounterOID).toBe(100);
      expect(component.patientOID).toBe(200);
    });
  });

  // ===== adverseReactions accessor =====
  describe('adverseReactions', () => {
    it('should return the AdverseReactions form array', () => {
      expect(component.adverseReactions instanceof UntypedFormArray).toBeTrue();
      expect(component.adverseReactions.length).toBe(1);
    });

    it('should be undefined when there is no form', () => {
      component.theForm = undefined;
      expect(component.adverseReactions).toBeUndefined();
    });

    it('should be null when the form has no AdverseReactions control', () => {
      component.theForm = fb.group({ Drug: [''] });
      expect(component.adverseReactions).toBeNull();
    });
  });

  // ===== reactionGroup =====
  describe('reactionGroup', () => {
    it('should return the row at the given index', () => {
      component.adverseReactions.push(fb.group({ Reaction: ['second'], ReactionName: ['Second'] }));
      expect(component.reactionGroup(1) instanceof UntypedFormGroup).toBeTrue();
      expect(component.reactionGroup(1).get('Reaction')?.value).toBe('second');
    });

    it('should return the first row for index 0', () => {
      expect(component.reactionGroup(0)).toBe(component.adverseReactions.at(0) as UntypedFormGroup);
    });

    it('should not throw when there is no form', () => {
      component.theForm = undefined;
      expect(() => component.reactionGroup(0)).not.toThrow();
    });
  });

  // ===== ngOnChanges =====
  describe('ngOnChanges', () => {
    it('should snapshot the adverse reactions when theModel changes', () => {
      const reactions = [{ Reaction: { OID: 9, Code: 'R1', Name: 'Rash' }, ReactionName: 'Rash' }];
      component.theModel = { OID: 1, AdverseReactions: reactions } as any;
      const changes: SimpleChanges = { theModel: new SimpleChange(null, component.theModel, true) };
      component.ngOnChanges(changes);
      expect(component.adverseReactionsData).toBe(reactions);
    });

    it('should fall back to an empty array when the model has no reactions', () => {
      component.theModel = { OID: 1 } as any;
      component.ngOnChanges({ theModel: new SimpleChange(null, component.theModel, true) });
      expect(component.adverseReactionsData).toEqual([]);
    });

    it('should fall back to an empty array when the model is null', () => {
      component.theModel = null;
      component.ngOnChanges({ theModel: new SimpleChange(null, null, true) });
      expect(component.adverseReactionsData).toEqual([]);
    });

    it('should keep the snapshot reference stable when other inputs change', () => {
      const reactions = [{ Reaction: 'Rash' }];
      component.adverseReactionsData = reactions;
      component.theModel = { OID: 1, AdverseReactions: [] } as any;
      component.ngOnChanges({ drugSnomedParameter: new SimpleChange('0', '77', false) });
      expect(component.adverseReactionsData).toBe(reactions);
    });
  });

  // ===== outputs =====
  describe('onDrugSelected', () => {
    it('should notify the parent that the drug changed', () => {
      const spy = jasmine.createSpy('drugChanged');
      component.drugChanged.subscribe(spy);
      component.onDrugSelected();
      expect(spy).toHaveBeenCalled();
    });
  });

  // ===== onAdverseReactionsChanged =====
  describe('onAdverseReactionsChanged', () => {
    it('should mark the OnPush view for check', () => {
      const spy = spyOn((component as any).cdRef, 'markForCheck');
      component.onAdverseReactionsChanged();
      expect(spy).toHaveBeenCalled();
    });
  });

  // ===== inherited tab behavior =====
  describe('inherited tab behavior', () => {
    it('should report a required control as an error only once the save was attempted', () => {
      const control = component.theForm.get('Drug');
      control?.setValue('');
      control?.markAsTouched();
      component.submittedInvalid = true;
      expect(component.hasError(control)).toBeTrue();
    });

    it('should not report a required control as an error before a save attempt', () => {
      const control = component.theForm.get('Drug');
      control?.setValue('');
      control?.markAsTouched();
      component.submittedInvalid = false;
      expect(component.hasError(control)).toBeFalsy();
    });

    it('should not report an error for a valid control', () => {
      const control = component.theForm.get('Drug');
      control?.setValue({ OID: 1, Code: 'D', Name: 'Drug' });
      control?.markAsTouched();
      expect(component.hasError(control)).toBeFalse();
    });

    it('should default isInquiry to false', () => {
      expect(component.isInquiry).toBeFalsy();
    });

    it('should default submittedInvalid to false', () => {
      expect(component.submittedInvalid).toBeFalsy();
    });
  });
});
