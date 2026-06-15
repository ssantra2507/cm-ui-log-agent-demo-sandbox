import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ChangeDetectorRef, NO_ERRORS_SCHEMA } from '@angular/core';
import { ElapsedComponent } from './elapsed.component';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';

describe('ElapsedComponent', () => {
  let component: ElapsedComponent;
  let fixture: ComponentFixture<ElapsedComponent>;
  let fieldTabService: jasmine.SpyObj<FieldTabService>;
  let formDefinitionService: jasmine.SpyObj<FormDefinitionService>;
  let changeDetectorRef: jasmine.SpyObj<ChangeDetectorRef>;

  const createMockDefinitionGridData = (): FormGroup => {
    return new FormGroup({
      StartCombinedDateTimeField: new FormControl(''),
      EndCombinedDateTimeField: new FormControl(''),
      StartDateField: new FormControl(''),
      EndDateField: new FormControl(''),
      StartTimeField: new FormControl(''),
      EndTimeField: new FormControl(''),
    });
  };

  beforeEach(async () => {
    const fieldTabServiceSpy = {
      workId: 'work-123',
      elapsStatus: false,
    };
    const formDefinitionServiceSpy = jasmine.createSpyObj('FormDefinitionService', ['']);
    const changeDetectorRefSpy = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges']);

    await TestBed.configureTestingModule({
      declarations: [ElapsedComponent],
      imports: [ReactiveFormsModule],
      providers: [
        { provide: FieldTabService, useValue: fieldTabServiceSpy },
        { provide: FormDefinitionService, useValue: formDefinitionServiceSpy },
        { provide: ChangeDetectorRef, useValue: changeDetectorRefSpy },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ElapsedComponent);
    component = fixture.componentInstance;
    fieldTabService = TestBed.inject(FieldTabService) as jasmine.SpyObj<FieldTabService>;
    formDefinitionService = TestBed.inject(FormDefinitionService) as jasmine.SpyObj<FormDefinitionService>;
    changeDetectorRef = TestBed.inject(ChangeDetectorRef) as jasmine.SpyObj<ChangeDetectorRef>;

    // Mock sessionStorage
    spyOn(sessionStorage, 'getItem').and.returnValue(
      JSON.stringify({ SessionID: 'test-session-id' })
    );
  });

  afterEach(() => {
    fixture.destroy();
  });

  describe('Component Initialization', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should have required properties defined', () => {
      expect(component.startLabelName).toBeUndefined();
      expect(component.endLabelName).toBeUndefined();
      expect(component.dictionaryValue).toBeUndefined();
    });
  });

  describe('ngOnInit - Elapsed Combo', () => {
    it('should set properties for Elapsed Combo', () => {
      component.tabName = 'Elapsed Combo';

      component.ngOnInit();

      expect(component.startLabelName).toBe('Start Combo Date/Time');
      expect(component.endLabelName).toBe('End Combo Date/Time');
      expect(component.dictionaryValue).toBe('FocusDefnComboDateTimeFields');
      expect(component.startControlName).toBe('StartCombinedDateTimeField');
      expect(component.endControlName).toBe('EndCombinedDateTimeField');
    });

    it('should set lookUpID from session storage', () => {
      component.tabName = 'Elapsed Combo';

      component.ngOnInit();

      expect(component.lookUpID).toBe('test-session-id.work-123');
    });
  });

  describe('ngOnInit - Elapsed Days', () => {
    it('should set properties for Elapsed Days', () => {
      component.tabName = 'Elapsed Days';

      component.ngOnInit();

      expect(component.startLabelName).toBe('Start Date');
      expect(component.endLabelName).toBe('End Date');
      expect(component.dictionaryValue).toBe('FocusDefnDateFields');
      expect(component.startControlName).toBe('StartDateField');
      expect(component.endControlName).toBe('EndDateField');
    });
  });

  describe('ngOnInit - Elapsed Time (default)', () => {
    it('should set properties for Elapsed Time when tabName is not Combo or Days', () => {
      component.tabName = 'Elapsed Time';

      component.ngOnInit();

      expect(component.startLabelName).toBe('Start Time');
      expect(component.endLabelName).toBe('End Time');
      expect(component.dictionaryValue).toBe('FocusDefnTimeFields');
      expect(component.startControlName).toBe('StartTimeField');
      expect(component.endControlName).toBe('EndTimeField');
    });

    it('should default to Elapsed Time when tabName is undefined', () => {
      component.tabName = undefined;

      component.ngOnInit();

      expect(component.startLabelName).toBe('Start Time');
      expect(component.dictionaryValue).toBe('FocusDefnTimeFields');
    });

    it('should default to Elapsed Time for any other tabName', () => {
      component.tabName = 'Unknown';

      component.ngOnInit();

      expect(component.startLabelName).toBe('Start Time');
      expect(component.dictionaryValue).toBe('FocusDefnTimeFields');
    });
  });

  describe('changeStatus', () => {
    it('should set elapsStatus to true on fieldTabService', () => {
      fieldTabService.elapsStatus = false;

      component.changeStatus();

      expect(fieldTabService.elapsStatus).toBe(true);
    });

    it('should be defined as a method', () => {
      expect(component.changeStatus).toBeDefined();
      expect(typeof component.changeStatus).toBe('function');
    });
  });

  describe('Input Properties', () => {
    it('should accept definitionGridData input', () => {
      const mockData = createMockDefinitionGridData();
      component.definitionGridData = mockData;

      expect(component.definitionGridData).toBe(mockData);
    });

    it('should accept tabName input', () => {
      component.tabName = 'Elapsed Combo';

      expect(component.tabName).toBe('Elapsed Combo');
    });

    it('should accept formType input', () => {
      component.formType = 'TestType';

      expect(component.formType).toBe('TestType');
    });
  });

  describe('Session Storage', () => {
    it('should handle null sessionStorage gracefully', () => {
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(null);
      component.tabName = 'Elapsed Combo';

      expect(() => component.ngOnInit()).not.toThrow();
      expect(component.lookUpID).toContain('work-123');
    });

    it('should handle invalid JSON in sessionStorage', () => {
      (sessionStorage.getItem as jasmine.Spy).and.returnValue('invalid-json');
      component.tabName = 'Elapsed Combo';

      expect(() => component.ngOnInit()).toThrow();
    });

    it('should handle missing SessionID in session storage', () => {
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({}));
      component.tabName = 'Elapsed Combo';

      component.ngOnInit();

      expect(component.lookUpID).toContain('work-123');
    });
  });

  describe('Service Dependencies', () => {
    it('should have access to fieldTabService', () => {
      expect(component['fieldTabService']).toBeDefined();
      expect(fieldTabService).toBeDefined();
    });

    it('should have access to formDefinitionService', () => {
      expect(component['formDefinitionService']).toBeDefined();
      expect(formDefinitionService).toBeDefined();
    });

    it('should have access to changeDetectorRef', () => {
      expect(component['cdRef']).toBeDefined();
      expect(changeDetectorRef).toBeDefined();
    });
  });
});
