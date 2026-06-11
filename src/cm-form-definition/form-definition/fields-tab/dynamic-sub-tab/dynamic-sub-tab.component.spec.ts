import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChangeDetectorRef, NO_ERRORS_SCHEMA } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { DynamicSubTabComponent } from './dynamic-sub-tab.component';

describe('DynamicSubTabComponent', () => {
  let component: DynamicSubTabComponent;
  let fixture: ComponentFixture<DynamicSubTabComponent>;

  const createMockModel = () => ({
    SubcritDisplayOrder: 'Default Dictionary',
    MidicDictionary: { Name: 'Test Dictionary', OID: 1, Code: 'TD' },
    DictTermsToUse: 'All',
    Criteria: 'Test Criteria',
    SubCriteria: [],
    RadioGroups: [],
    TextValidation: { Name: 'Text Validation', OID: 1, Code: 'TV' },
    NumericValidation: { Name: 'Numeric Validation', OID: 2, Code: 'NV' },
    DefaultAreaCode: '555',
    SecureComments: true,
    ComputedFields: [{ Field: 'Field1', Weight: 10 }],
    LineColor: { Name: 'Red', OID: 1, Code: 'R' },
    LineWidth: { Name: '2px', OID: 1, Code: '2' },
    LineAlignment: { Name: 'Center', OID: 1, Code: 'C' },
    HTMLCode: '<div>Test</div>',
    StartDateField: { Name: 'StartDate', OID: 1, Code: 'SD' },
    EndDateField: { Name: 'EndDate', OID: 2, Code: 'ED' },
    StartTimeField: { Name: 'StartTime', OID: 3, Code: 'ST' },
    EndTimeField: { Name: 'EndTime', OID: 4, Code: 'ET' },
    StartCombinedDateTimeField: { Name: 'StartDateTime', OID: 5, Code: 'SDT' },
    EndCombinedDateTimeField: { Name: 'EndDateTime', OID: 6, Code: 'EDT' },
    ImageFile: 'test.png',
    CategoricalSourceField: { Name: 'Category', OID: 1, Code: 'CAT' },
    CategoricalFields: [{ LowValue: '1', HighValue: '10', CodedValue: '5', DisplayValue: 'Five' }],
    Font: { Name: 'Arial', OID: 1, Code: 'AR' },
    FontStyle: { Name: 'Bold', OID: 1, Code: 'B' },
    FontSize: { Name: '12pt', OID: 1, Code: '12' },
    LabelColor: { Name: 'Blue', OID: 1, Code: 'BL' },
    PatientExplorerDisplayField: true,
    PatientExplorerColHeader: 'Test Header',
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [DynamicSubTabComponent],
      imports: [ReactiveFormsModule],
      providers: [
        BsModalService,
        PositioningService,
        ChangeDetectorRef,
        FormBuilder,
        ComponentLoaderFactory,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(DynamicSubTabComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    fixture.destroy();
  });

  describe('Component Initialization', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize theForm with default values', () => {
      expect(component.theForm).toBeDefined();
      expect(component.theForm.get('dictionary')).toBeDefined();
      expect(component.theForm.get('areaCode')).toBeDefined();
    });

    it('should have correct column definitions', () => {
      expect(component.tRadioButtonColumns.length).toBe(4);
      expect(component.tcomputedColumns.length).toBe(2);
      expect(component.tcategoricalColumns.length).toBe(4);
    });
  });

  describe('ngOnInit', () => {
    it('should call mapModel with theModel', () => {
      const mockModel = createMockModel();
      component.theModel = mockModel;
      component.subTab = 'Text';
      spyOn(component, 'mapModel');

      component.ngOnInit();

      expect(component.mapModel).toHaveBeenCalledWith(mockModel);
    });
  });

  describe('mapModel', () => {
    it('should call buildSelectTypeModel when subTab is Single/Multi-Select', () => {
      const mockModel = createMockModel();
      component.subTab = 'Single/Multi-Select';
      spyOn(component, 'buildSelectTypeModel');

      component.mapModel(mockModel);

      expect(component.buildSelectTypeModel).toHaveBeenCalledWith(mockModel);
    });

    it('should call buildRadioModel when subTab is Radio Group', () => {
      const mockModel = createMockModel();
      component.subTab = 'Radio Group';
      spyOn(component, 'buildRadioModel');

      component.mapModel(mockModel);

      expect(component.buildRadioModel).toHaveBeenCalledWith(mockModel);
    });

    it('should handle Text subTab', () => {
      const mockModel = createMockModel();
      component.subTab = 'Text';

      component.mapModel(mockModel);

      expect(component.theForm.get('dictionary').value).toBe('Text Validation');
    });

    it('should handle Numeric subTab', () => {
      const mockModel = createMockModel();
      component.subTab = 'Numeric';

      component.mapModel(mockModel);

      expect(component.theForm.get('dictionary').value).toBe('Numeric Validation');
    });

    it('should handle Comments subTab', () => {
      const mockModel = createMockModel();
      component.subTab = 'Comments';

      component.mapModel(mockModel);

      expect(component.termsModel).toBe(true);
    });

    it('should handle Computed subTab', () => {
      const mockModel = createMockModel();
      component.subTab = 'Computed';

      component.mapModel(mockModel);

      expect(component.tComputedDataModel).toEqual(mockModel.ComputedFields);
    });

    it('should handle Line subTab', () => {
      const mockModel = createMockModel();
      component.subTab = 'Line';

      component.mapModel(mockModel);

      expect(component.theForm.get('lineColor').value).toBe('Red');
    });

    it('should handle HTML subTab', () => {
      const mockModel = createMockModel();
      component.subTab = 'HTML';

      component.mapModel(mockModel);

      expect(component.theForm.get('fieldHTMLCode').value).toBe('<div>Test</div>');
    });

    it('should handle Elapsed Days subTab', () => {
      const mockModel = createMockModel();
      component.subTab = 'Elapsed Days';

      component.mapModel(mockModel);

      expect(component.theForm.get('startDate').value).toBe('StartDate');
      expect(component.theForm.get('endDate').value).toBe('EndDate');
    });

    it('should handle Elapsed Time subTab', () => {
      const mockModel = createMockModel();
      component.subTab = 'Elapsed Time';

      component.mapModel(mockModel);

      expect(component.theForm.get('startTime').value).toBe('StartTime');
      expect(component.theForm.get('endTime').value).toBe('EndTime');
    });

    it('should handle Elapsed Combo subTab', () => {
      const mockModel = createMockModel();
      component.subTab = 'Elapsed Combo';

      component.mapModel(mockModel);

      expect(component.theForm.get('startDateTime').value).toBe('StartDateTime');
      expect(component.theForm.get('endDateTime').value).toBe('EndDateTime');
    });

    it('should handle Image subTab', () => {
      const mockModel = createMockModel();
      component.subTab = 'Image';

      component.mapModel(mockModel);

      expect(component.theForm.get('imagePath').value).toBe('test.png');
    });

    it('should handle Categorical subTab', () => {
      const mockModel = createMockModel();
      component.subTab = 'Categorical';

      component.mapModel(mockModel);

      expect(component.theForm.get('categoricalField').value).toBe('Category');
      expect(component.tcategoricalData).toEqual(mockModel.CategoricalFields);
    });

    it('should handle Label subTab', () => {
      const mockModel = createMockModel();
      component.subTab = 'Label';

      component.mapModel(mockModel);

      expect(component.theForm.get('font').value).toBe('Arial');
      expect(component.theForm.get('fontStyle').value).toBe('Bold');
    });

    it('should handle Explorer subTab', () => {
      const mockModel = createMockModel();
      component.subTab = 'Explorer';

      component.mapModel(mockModel);

      expect(component.theForm.get('displayField').value).toBe(true);
      expect(component.theForm.get('columnHeader').value).toBe('Test Header');
    });

    it('should handle Lookup subTab', () => {
      const mockModel = createMockModel();
      component.subTab = 'Lookup';

      component.mapModel(mockModel);

      expect(component.theForm.get('lookupField').value).toBe(true);
      expect(component.theForm.get('columnHeader').value).toBe('Test Header');
    });
  });

  describe('buildSelectTypeModel', () => {
    it('should set properties correctly', () => {
      const mockData = createMockModel();

      component.buildSelectTypeModel(mockData);

      expect(component.selectedDisplay).toBe('Default Dictionary');
      expect(component.dictionary).toBe('Test Dictionary');
      expect(component.theForm.get('dictionary').value).toBe('Test Dictionary');
      expect(component.termsModel).toBe('All');
      expect(component.selectColumns.length).toBe(1);
      expect(component.selectColumns[0].name).toBe('Subcriteria - Test Criteria');
      expect(component.selectSubCriteria).toEqual([]);
    });

    it('should handle null data', () => {
      component.buildSelectTypeModel(null);

      expect(component.selectedDisplay).toBeUndefined();
    });

    it('should handle data without MidicDictionary', () => {
      const mockData = { ...createMockModel(), MidicDictionary: null };

      component.buildSelectTypeModel(mockData);

      expect(component.dictionary).toBeUndefined();
    });
  });

  describe('buildRadioModel', () => {
    it('should set selectSubCriteria from RadioGroups', () => {
      const mockData = { RadioGroups: [{ label: 'Option 1', value: '1' }] };

      component.buildRadioModel(mockData);

      expect(component.selectSubCriteria).toEqual(mockData.RadioGroups);
    });

    it('should handle empty RadioGroups', () => {
      const mockData = { RadioGroups: [] };

      component.buildRadioModel(mockData);

      expect(component.selectSubCriteria).toEqual([]);
    });

    it('should handle data without RadioGroups', () => {
      component.buildRadioModel({});

      expect(component.selectSubCriteria).toBeUndefined();
    });
  });

  describe('Form Integration', () => {
    it('should have all required form controls', () => {
      const controls = [
        'dictionary', 'areaCode', 'lineColor', 'lineWidth', 'lineAlignment',
        'fieldHTMLCode', 'startDate', 'endDate', 'startTime', 'endTime',
        'startDateTime', 'endDateTime', 'imagePath', 'categoricalField',
        'displayField', 'lookupField', 'columnHeader', 'font', 'fontStyle',
        'fontSize', 'labelColor'
      ];

      controls.forEach(control => {
        expect(component.theForm.get(control)).toBeDefined();
      });
    });

    it('should initialize form controls with empty values', () => {
      expect(component.theForm.get('dictionary').value).toBe('');
      expect(component.theForm.get('areaCode').value).toBe('');
    });
  });

  describe('toggleForms', () => {
    it('should be defined', () => {
      expect(component.toggleForms).toBeDefined();
      expect(typeof component.toggleForms).toBe('function');
    });

    it('should execute without errors', () => {
      expect(() => component.toggleForms()).not.toThrow();
    });
  });

  describe('Input Properties', () => {
    it('should accept theModel input', () => {
      const mockModel = createMockModel();
      component.theModel = mockModel;

      expect(component.theModel).toBe(mockModel);
    });

    it('should accept subTab input', () => {
      component.subTab = 'Text';

      expect(component.subTab).toBe('Text');
    });
  });
});
