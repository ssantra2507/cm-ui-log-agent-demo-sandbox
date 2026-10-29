import { SimpleChange, SimpleChanges } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { QualifyingCriteriaTabComponent } from './qualifying-criteria-tab.component';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { NO_ERRORS_SCHEMA } from '@angular/core';

describe('QualifyingCriteriaTabComponent', () => {
  let component: QualifyingCriteriaTabComponent;
  let fixture: ComponentFixture<QualifyingCriteriaTabComponent>;
  let formBuilder: FormBuilder;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [QualifyingCriteriaTabComponent],
      imports: [ReactiveFormsModule],
      providers: [FormBuilder, CMValidators],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(QualifyingCriteriaTabComponent);
    component = fixture.componentInstance;
    formBuilder = TestBed.inject(FormBuilder);

    // Initialize form for tests
    component.theForm = formBuilder.group({
      qualifyingCriteria: new FormControl(''),
    });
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

    it('should initialize with default charCounter', () => {
      expect(component.charCounter).toBe('0/32500 characters');
    });

    it('should have maxlen set to 32500', () => {
      expect(component['maxlen']).toBe(32500);
    });
  });

  describe('ngOnInit', () => {
    it('should call checkSpelling on init', () => {
      spyOn(component, 'checkSpelling');

      component.ngOnInit();

      expect(component.checkSpelling).toHaveBeenCalled();
    });

    it('should call Utilities.refreshKeyotiControls', () => {
      spyOn(Utilities, 'refreshKeyotiControls');

      component.ngOnInit();

      expect(Utilities.refreshKeyotiControls).toHaveBeenCalled();
    });
  });

  describe('ngOnChanges', () => {
    it('should patch form when theModel changes', () => {
      const newModel = 'Test criteria';
      component.theModel = newModel;

      const changes: SimpleChanges = {
        theModel: new SimpleChange(null, newModel, false),
      };

      spyOn(component.theForm.get('qualifyingCriteria'), 'patchValue');

      component.ngOnChanges(changes);

      expect(component.theForm.get('qualifyingCriteria').patchValue).toHaveBeenCalledWith(newModel);
    });

    it('should mark form as pristine when theModel changes', () => {
      const newModel = 'Test';
      component.theModel = newModel;

      const changes: SimpleChanges = {
        theModel: new SimpleChange(null, newModel, false),
      };

      component.theForm.markAsDirty();
      component.ngOnChanges(changes);

      expect(component.theForm.pristine).toBe(true);
    });

    it('should call checkSpelling when theModel changes', () => {
      const newModel = 'Test';
      component.theModel = newModel;

      const changes: SimpleChanges = {
        theModel: new SimpleChange(null, newModel, false),
      };

      spyOn(component, 'checkSpelling');

      component.ngOnChanges(changes);

      expect(component.checkSpelling).toHaveBeenCalled();
    });

    it('should not patch form when theModel is not in changes', () => {
      const changes: SimpleChanges = {
        description: new SimpleChange('old', 'new', false),
      };

      spyOn(component.theForm, 'markAsPristine');

      component.ngOnChanges(changes);

      expect(component.theForm.markAsPristine).not.toHaveBeenCalled();
    });

    it('should handle description changes', () => {
      component.description = 'Test description\r\n';

      const changes: SimpleChanges = {
        description: new SimpleChange(undefined, 'Test description\r\n', false),
      };

      expect(() => component.ngOnChanges(changes)).not.toThrow();
    });

    it('should handle undefined theForm', () => {
      component.theForm = undefined;
      component.theModel = 'Test';

      const changes: SimpleChanges = {
        theModel: new SimpleChange(null, 'Test', false),
      };

      expect(() => component.ngOnChanges(changes)).not.toThrow();
    });
  });

  describe('ngAfterViewInit', () => {
    let focusSpy: jasmine.Spy;
    beforeEach(() => {
      focusSpy = jasmine.createSpy('focus');
      component['qualifyingComment'] = { spellCheckerInit: false, inp: { nativeElement: { focus: focusSpy } } } as any;
    });

    it('should mark the spell checker initialized and focus the comment when active', fakeAsync(() => {
      component.active = true;
      component.ngAfterViewInit();
      tick();

      expect(component['qualifyingComment'].spellCheckerInit).toBe(true);
      expect(focusSpy).toHaveBeenCalled();
    }));

    it('should not focus the comment when inactive', fakeAsync(() => {
      component.active = false;
      component.ngAfterViewInit();
      tick();

      expect(component['qualifyingComment'].spellCheckerInit).toBe(true);
      expect(focusSpy).not.toHaveBeenCalled();
    }));

    it('should not throw when the comment view child is absent', fakeAsync(() => {
      component['qualifyingComment'] = undefined;
      component.active = true;
      expect(() => {
        component.ngAfterViewInit();
        tick();
      }).not.toThrow();
    }));
  });

  describe('ngOnChanges — active', () => {
    let focusSpy: jasmine.Spy;
    beforeEach(() => {
      focusSpy = jasmine.createSpy('focus');
      component['qualifyingComment'] = { inp: { nativeElement: { focus: focusSpy } } } as any;
    });

    it('should focus the comment when the tab becomes active after creation', fakeAsync(() => {
      component.ngOnChanges({ active: new SimpleChange(false, true, false) });
      tick();

      expect(focusSpy).toHaveBeenCalled();
    }));

    it('should not focus on the first change (ngAfterViewInit handles it)', fakeAsync(() => {
      component.ngOnChanges({ active: new SimpleChange(undefined, true, true) });
      tick();

      expect(focusSpy).not.toHaveBeenCalled();
    }));

    it('should not focus when the tab becomes inactive', fakeAsync(() => {
      component.ngOnChanges({ active: new SimpleChange(true, false, false) });
      tick();

      expect(focusSpy).not.toHaveBeenCalled();
    }));
  });

  describe('updateCharCount', () => {
    it('should update charCounter with event value', () => {
      const testValue = '50/32500 characters';

      component.updateCharCount(testValue);

      expect(component.charCounter).toBe(testValue);
    });

    it('should handle empty string', () => {
      component.updateCharCount('');

      expect(component.charCounter).toBe('');
    });

    it('should handle null value', () => {
      component.updateCharCount(null);

      expect(component.charCounter).toBeNull();
    });
  });

  describe('checkSpelling', () => {
    it('should call Utilities.refreshKeyotiControls', () => {
      spyOn(Utilities, 'refreshKeyotiControls');

      component.checkSpelling();

      expect(Utilities.refreshKeyotiControls).toHaveBeenCalled();
    });
  });

  describe('Input Properties', () => {
    it('should accept description input', () => {
      component.description = 'Test description';

      expect(component.description).toBe('Test description');
    });

    it('should accept theModel input', () => {
      const model = 'Test criteria';
      component.theModel = model;

      expect(component.theModel).toBe(model);
    });

    it('should accept theForm input', () => {
      const form = formBuilder.group({});
      component.theForm = form;

      expect(component.theForm).toBe(form);
    });

    it('should accept placeHolder input', () => {
      component.placeHolder = 'Enter criteria';

      expect(component.placeHolder).toBe('Enter criteria');
    });
  });

  describe('Form Integration', () => {
    it('should work with FormGroup containing qualifyingCriteria', () => {
      const form = formBuilder.group({
        qualifyingCriteria: ['initial value'],
      });
      component.theForm = form;
      component.theModel = 'new value';

      const changes: SimpleChanges = {
        theModel: new SimpleChange(null, component.theModel, false),
      };

      component.ngOnChanges(changes);

      // patchValue is called with the entire theModel, so the value becomes the model itself
      expect(form.get('qualifyingCriteria').value).toBe('new value');
    });
  });
});
