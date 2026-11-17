import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ControlValueAccessor, FormControl, FormGroup, NG_VALUE_ACCESSOR, ReactiveFormsModule } from '@angular/forms';
import { ChangeDetectorRef, Component, Input, NO_ERRORS_SCHEMA, forwardRef, ChangeDetectionStrategy } from '@angular/core';
import { ELAPSED_RANGE_REQUIRED_MESSAGE } from 'src/cm-model/form-definition';
import { ElapsedComponent } from './elapsed.component';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';

/**
 * Stands in for `cm-dictionary`, the operand picker. `NO_ERRORS_SCHEMA` alone is not enough here: the
 * template binds `formControlName` to it, and an unknown element carries no value accessor, so rendering
 * the template at all throws NG01203. Only the accessor contract matters — the tests below are about the
 * static message beside these controls, not the controls.
 */
@Component({
  standalone: true,
  selector: 'cm-dictionary',
  template: '',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [{ provide: NG_VALUE_ACCESSOR, multi: true, useExisting: forwardRef(() => DictionaryStubComponent) }],
})
class DictionaryStubComponent implements ControlValueAccessor {
  @Input() dictionary: string;
  @Input() removeCodeDiscribe: boolean;
  @Input() dictLookupID: string;
  @Input() fieldLabelText: string;
  writeValue(): void {}
  registerOnChange(): void {}
  registerOnTouched(): void {}
}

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
      imports: [ReactiveFormsModule, DictionaryStubComponent],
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

  describe('Range-required message', () => {
    // The message is a standing statement about what an elapsed field needs, so it renders on all three
    // tabs and stays put whether or not the operands have been picked.
    ['Elapsed Combo', 'Elapsed Days', 'Elapsed Time'].forEach((tabName) => {
      it(`renders the range-required message on the ${tabName} tab`, () => {
        component.definitionGridData = createMockDefinitionGridData();
        component.tabName = tabName;

        fixture.detectChanges();

        const note = fixture.nativeElement.querySelector('.elapsed-range-note') as HTMLElement;
        expect(note?.textContent?.trim()).toBe(ELAPSED_RANGE_REQUIRED_MESSAGE);
      });
    });

    it('keeps the message visible once both operands are filled in', () => {
      const gridData = createMockDefinitionGridData();
      gridData.get('StartDateField').setValue({ Name: 'ADMITDATE' });
      gridData.get('EndDateField').setValue({ Name: 'DISCHARGEDATE' });
      component.definitionGridData = gridData;
      component.tabName = 'Elapsed Days';

      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.elapsed-range-note')).toBeTruthy();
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
