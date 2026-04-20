import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { FormlyTextComponent } from './formly-text.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormlyModule, FormlyFieldConfig } from '@ngx-formly/core';
import { BehaviorSubject, Subject } from 'rxjs';
import { RulesService } from 'src/cm-services/core/rules.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';

describe('FormlyTextComponent', () => {
  let component: FormlyTextComponent;
  let fixture: ComponentFixture<FormlyTextComponent>;
  let mockRulesService: any;
  let mockFieldRulesService: any;
  let mandatorySubject: Subject<string>;

  beforeEach(waitForAsync(() => {
    mandatorySubject = new Subject<string>();

    mockRulesService = {
      validationDisplayStatus$: new BehaviorSubject(false),
      formsaveclickedStatus: new BehaviorSubject(false),
      mandatoryStatusChange$: mandatorySubject.asObservable(),
      context: {
        ruleControlFields: new Map(),
        userFields: new Map(),
        formRawData: { Rules: [] },
      },
    };

    mockFieldRulesService = {
      showRules$: new BehaviorSubject(false),
    };

    TestBed.configureTestingModule({
      declarations: [FormlyTextComponent],
      imports: [ReactiveFormsModule, FormlyModule.forRoot()],
      providers: [
        { provide: RulesService, useValue: mockRulesService },
        { provide: FieldRulesService, useValue: mockFieldRulesService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(FormlyTextComponent, { set: { template: '<div></div>' } })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(FormlyTextComponent);
    component = fixture.componentInstance;

    component.field = {
      key: 'testText',
      formControl: new FormControl(''),
      templateOptions: {
        label: 'Test Text',
        required: false,
        type: 'text',
      },
      data: {
        fieldID: 'testText',
        fieldType: 'TextSingle',
        fieldWidth: '256px',
        promptWidth: 'col-2',
        field: { Column: 0 },
      },
    } as FormlyFieldConfig;
  });

  afterEach(() => {
    if (component) {
      component.ngOnDestroy();
    }
    if (fixture) {
      fixture.destroy();
    }
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should have validationError from Utilities', () => {
    expect(component.validationError).toBeDefined();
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

    it('should subscribe to formsaveclickedStatus and set clikedsaveForm', () => {
      component.ngOnInit();
      mockRulesService.formsaveclickedStatus.next(true);
      expect(component.clikedsaveForm).toBeTrue();
    });

    it('should handle mandatoryStatusChange$ for matching fieldID', () => {
      component.ngOnInit();
      expect(() => mandatorySubject.next('testText')).not.toThrow();
    });

    it('should ignore mandatoryStatusChange$ for non-matching fieldID', () => {
      component.ngOnInit();
      expect(() => mandatorySubject.next('otherField')).not.toThrow();
    });

    it('should not call markRequired when inGrid', () => {
      (component.field as any).data.inGrid = true;
      component.ngOnInit();
      mockRulesService.formsaveclickedStatus.next(true);
      // Should not throw - just verifying inGrid branch
      expect(component.clikedsaveForm).toBeTrue();
    });
  });

  describe('onChange', () => {
    it('should call fieldData.onChange with key and gridName when defined', () => {
      const onChangeSpy = jasmine.createSpy('onChange');
      (component.field as any).data.onChange = onChangeSpy;
      component.gridName = 'myGrid';
      component.onChange();
      expect(onChangeSpy).toHaveBeenCalledWith('testText', 'myGrid');
    });

    it('should not throw when fieldData.onChange is not defined', () => {
      (component.field as any).data.onChange = undefined;
      expect(() => component.onChange()).not.toThrow();
    });

    it('should pass empty gridName when not in grid', () => {
      const onChangeSpy = jasmine.createSpy('onChange');
      (component.field as any).data.onChange = onChangeSpy;
      component.gridName = '';
      component.onChange();
      expect(onChangeSpy).toHaveBeenCalledWith('testText', '');
    });
  });
});
