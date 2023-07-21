import { ChangeDetectorRef, SimpleChanges } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { BsModalService, ModalModule } from 'ngx-bootstrap/modal';

import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { cmFormDefinitionModule } from 'src/cm-form-definition/cm-form-definition.module';
import { ResponseDropDownType, UFDResponseTypes } from 'src/cm-model/form-definition';

import { FieldsTabComponent } from './fields-tab.component';
import { RouterTestingModule } from '@angular/router/testing';
import { TableModule } from 'primeng/table';
import { ContextMenuModule } from 'primeng/contextmenu';
import { ISymplContextualMenuItem } from '@symplr-ux/alloy-components/dist/types/model/SymplContextualMenuItem.model';
import createSpyObj = jasmine.createSpyObj;
import { FocusService, RDEService } from 'projects/cm-midas-api';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { Subject } from 'rxjs';
import { fakeAsync, tick, flush } from '@angular/core/testing';

class TestFieldsTabComponent extends FieldsTabComponent {
  public addTopsubscription = this.addTopsubscription;
  public addBottomsubscription = this.addBottomsubscription;
  public addAboveSelectedsubscription = this.addAboveSelectedsubscription;
}

describe('FieldsTabComponent', () => {
  let component: FieldsTabComponent;
  let fixture: ComponentFixture<FieldsTabComponent>;
  let modalService: BsModalService;
  let route: ActivatedRoute;
  let isymplContextualMenuItem: ISymplContextualMenuItem;
  let formDefinitionService: FormDefinitionService;
  let aTableSpy: jasmine.SpyObj<any>;

  const fieldsData = [
    {
      AddValidationResponseType: '',
      Active: true,
      AgeRange: '',
      CategoricalSourceField: {
        OID: 0,
        Name: '',
        Code: '',
      },
      CategoricalSourceFieldID: '',
      Criteria: 'test',
      CriteriaCode: 'DT502',
      CriteriaInstructions: '',
      DictionaryNumber: 'None',
      DataEntryPrompt: '',
      DefaultAreaCode: '',
      DDFieldIdentifier: '',
      DDFieldLFN: '2',
      DictionaryEntryCriteria: {
        OID: 0,
        Name: '',
        Code: '',
      },
      DictLUFilter: '',
      DictTermsToUse: 'None',
      Display: '',
      DisplayOrder: '1',
      SubcritDisplayOrder: 'None',
      StartCombinedFieldID: '',
      EndCombinedFieldID: '',
      StartDateFieldID: '',
      EndDateFieldID: '',
      StartTimeFieldID: '',
      EndTimeFieldID: '',
      FieldHeight: '',
      FieldID: 1,
      FieldValidation: '',
      FieldWidth: '100',
      GroupID: '',
      HideInStandardReports: false,
      HTMLCode: '',
      ImageFile: '',
      LayoutColumn: '',
      LayoutRow: '',
      LocationToStore: '36||2',
      Mandatory: true,
      MaxFieldLength: '',
      Module: '',
      MemberOf: {
        Name: 'Event Date',
      },
      NumericValidation: {
        OID: 0,
        Name: '',
        Code: '',
      },
      PatientExplorerColHeader: '',
      PatientExplorerDisplayField: false,
      PromptAlignment: {
        OID: 0,
        Name: '',
        Code: '',
      },
      PromptID: '',
      PromptIsBlank: false,
      PromptWidth: '',
      ProcessFocusLkupColHeader: '',
      ProcessFocusLookUpField: false,
      ProviderType: {
        OID: 0,
        Name: '',
        Code: '',
      },
      Readonly: true,
      ResponseValidation: {
        OID: 5,
        Name: 'DATE',
        Code: 'DT',
      },
      Saved: true,
      SecureComments: false,
      Sex: '',
      SystemField: false,
      TabName: '',
      TextValidation: {
        OID: 0,
        Name: '',
        Code: '',
      },
      DictionaryNo: 0,
      DisplayOnGrid: false,
    },
  ];
  const changes: SimpleChanges = {
    theModel: {
      currentValue: [
        {
          AddValidationResponseType: '',
          Active: true,
          AgeRange: '',
          CategoricalSourceField: {
            OID: 0,
            Name: '',
            Code: '',
          },
          CategoricalSourceFieldID: '',
          Criteria: 'Event Date',
          CriteriaCode: 'DT502',
          CriteriaInstructions: '',
          DictionaryNumber: 'None',
          DataEntryPrompt: '',
          DefaultAreaCode: '',
          DDFieldIdentifier: '',
          DDFieldLFN: '2',
          DictionaryEntryCriteria: {
            OID: 0,
            Name: '',
            Code: '',
          },
          DictLUFilter: '',
          DictTermsToUse: 'None',
          Display: '',
          DisplayOrder: '1',
          SubcritDisplayOrder: 'None',
          StartCombinedFieldID: '',
          EndCombinedFieldID: '',
          StartDateFieldID: '',
          EndDateFieldID: '',
          StartTimeFieldID: '',
          EndTimeFieldID: '',
          FieldHeight: '',
          FieldID: 1,
          FieldValidation: '',
          FieldWidth: '100',
          GroupID: '',
          HideInStandardReports: false,
          HTMLCode: '',
          ImageFile: '',
          LayoutColumn: '',
          LayoutRow: '',
          LocationToStore: '36||2',
          Mandatory: true,
          MaxFieldLength: '',
          Module: '',
          MemberOf: {
            Name: 'Event Date',
          },
          NumericValidation: {
            OID: 0,
            Name: '',
            Code: '',
          },
          PatientExplorerColHeader: '',
          PatientExplorerDisplayField: false,
          PromptAlignment: {
            OID: 0,
            Name: '',
            Code: '',
          },
          PromptID: '',
          PromptIsBlank: false,
          PromptWidth: '',
          ProcessFocusLkupColHeader: '',
          ProcessFocusLookUpField: false,
          ProviderType: {
            OID: 0,
            Name: '',
            Code: '',
          },
          Readonly: true,
          ResponseValidation: {
            OID: 5,
            Name: 'DATE',
            Code: 'DT',
          },
          Saved: true,
          SecureComments: false,
          Sex: '',
          SystemField: false,
          TabName: '',
          TextValidation: {
            OID: 0,
            Name: '',
            Code: '',
          },
          DictionaryNo: 0,
          DisplayOnGrid: false,
        },
      ],
      firstChange: false,
      previousValue: undefined,
      isFirstChange: undefined,
    },
    displayDeactivatedItems: {
      currentValue: true,
      firstChange: false,
      previousValue: undefined,
      isFirstChange: undefined,
    },
  };
  const eventdata: any = {
    AddValidationResponseType: '',
    Active: true,
    AgeRange: '',
    CategoricalSourceField: {
      OID: 0,
      Name: '',
      Code: '',
    },
    CategoricalSourceFieldID: '',
    Criteria: 'AXK 69701',
    CriteriaCode: 'TB01',
    CriteriaInstructions: '',
    DictionaryNumber: 'None',
    DataEntryPrompt: '',
    DefaultAreaCode: '',
    DDFieldIdentifier: '',
    DDFieldLFN: '',
    DictionaryEntryCriteria: {
      OID: 0,
      Name: '',
      Code: '',
    },
    DictLUFilter: '',
    DictTermsToUse: 'None',
    Display: '',
    DisplayOrder: '1',
    SubcritDisplayOrder: 'None',
    StartCombinedFieldID: '',
    EndCombinedFieldID: '',
    StartDateFieldID: '',
    EndDateFieldID: '',
    StartTimeFieldID: '',
    EndTimeFieldID: '',
    FieldHeight: '750',
    FieldID: 4,
    FieldValidation: '',
    FieldWidth: '210',
    GroupID: '',
    HideInStandardReports: false,
    HTMLCode: '',
    ImageFile: '',
    LayoutColumn: '',
    LayoutRow: '',
    LocationToStore: '',
    Mandatory: false,
    MaxFieldLength: '',
    Module: '',
    MemberOf: {
      Name: 'Event Date',
    },
    NumericValidation: {
      OID: 0,
      Name: '',
      Code: '',
    },
    PatientExplorerColHeader: '',
    PatientExplorerDisplayField: false,
    PromptAlignment: {
      OID: 0,
      Name: '',
      Code: '',
    },
    PromptID: '',
    PromptIsBlank: false,
    PromptWidth: '',
    ProcessFocusLkupColHeader: '',
    ProcessFocusLookUpField: false,
    ProviderType: {
      OID: 0,
      Name: '',
      Code: '',
    },
    Readonly: false,
    ResponseValidation: {
      OID: 27,
      Name: 'Tab',
      Code: 'TB',
    },
    Saved: true,
    SecureComments: false,
    Sex: '',
    SystemField: false,
    TabName: '',
    TextValidation: {
      OID: 0,
      Name: '',
      Code: '',
    },
    DictionaryNo: 0,
    DisplayOnGrid: false,
  };
  const theModel = [
    {
      AddValidationResponseType: '',
      Active: true,
      AgeRange: '',
      CategoricalSourceField: {
        OID: 0,
        Name: '',
        Code: '',
      },
      CategoricalSourceFieldID: '',
      Criteria: 'Event Date',
      CriteriaCode: 'DT502',
      CriteriaInstructions: '',
      DictionaryNumber: 'None',
      DataEntryPrompt: '',
      DefaultAreaCode: '',
      DDFieldIdentifier: '',
      DDFieldLFN: '2',
      DictionaryEntryCriteria: {
        OID: 0,
        Name: '',
        Code: '',
      },
      DictLUFilter: '',
      DictTermsToUse: 'None',
      Display: '',
      DisplayOrder: '1',
      SubcritDisplayOrder: 'None',
      StartCombinedFieldID: '',
      EndCombinedFieldID: '',
      StartDateFieldID: '',
      EndDateFieldID: '',
      StartTimeFieldID: '',
      EndTimeFieldID: '',
      FieldHeight: '',
      FieldID: 1,
      FieldValidation: '',
      FieldWidth: '100',
      GroupID: '',
      HideInStandardReports: false,
      HTMLCode: '',
      ImageFile: '',
      LayoutColumn: '',
      LayoutRow: '',
      LocationToStore: '36||2',
      Mandatory: true,
      MaxFieldLength: '',
      Module: '',
      MemberOf: {
        Name: 'Event Date',
      },
      NumericValidation: {
        OID: 0,
        Name: '',
        Code: '',
      },
      PatientExplorerColHeader: '',
      PatientExplorerDisplayField: false,
      PromptAlignment: {
        OID: 0,
        Name: '',
        Code: '',
      },
      PromptID: '',
      PromptIsBlank: false,
      PromptWidth: '',
      ProcessFocusLkupColHeader: '',
      ProcessFocusLookUpField: false,
      ProviderType: {
        OID: 0,
        Name: '',
        Code: '',
      },
      Readonly: true,
      ResponseValidation: {
        OID: 5,
        Name: 'GRID',
        Code: 'DT',
      },
      Saved: true,
      SecureComments: false,
      Sex: '',
      SystemField: false,
      TabName: '',
      TextValidation: {
        OID: 0,
        Name: '',
        Code: '',
      },
      DictionaryNo: 0,
      DisplayOnGrid: false,
    },
  ];
  const selectedField = {
    AddValidationResponseType: '',
    Active: true,
    AgeRange: '',
    CategoricalSourceField: {
      OID: 0,
      Name: '',
      Code: '',
    },
    CategoricalSourceFieldID: '',
    Criteria: 'Event Date',
    CriteriaCode: 'DT502',
    CriteriaInstructions: '',
    DictionaryNumber: 'None',
    DataEntryPrompt: '',
    DefaultAreaCode: '',
    DDFieldIdentifier: '',
    DDFieldLFN: '2',
    DictionaryEntryCriteria: {
      OID: 0,
      Name: '',
      Code: '',
    },
    DictLUFilter: '',
    DictTermsToUse: 'None',
    Display: '',
    DisplayOrder: '1',
    SubcritDisplayOrder: 'None',
    StartCombinedFieldID: '',
    EndCombinedFieldID: '',
    StartDateFieldID: '',
    EndDateFieldID: '',
    StartTimeFieldID: '',
    EndTimeFieldID: '',
    FieldHeight: '',
    FieldID: 1,
    FieldValidation: '',
    FieldWidth: '100',
    GroupID: '',
    HideInStandardReports: false,
    HTMLCode: '',
    ImageFile: '',
    LayoutColumn: '',
    LayoutRow: '',
    LocationToStore: '36||2',
    Mandatory: true,
    MaxFieldLength: '',
    Module: '',
    MemberOf: {
      Name: 'Event Date',
    },
    NumericValidation: {
      OID: 0,
      Name: '',
      Code: '',
    },
    PatientExplorerColHeader: '',
    PatientExplorerDisplayField: false,
    PromptAlignment: {
      OID: 0,
      Name: '',
      Code: '',
    },
    PromptID: '',
    PromptIsBlank: false,
    PromptWidth: '',
    ProcessFocusLkupColHeader: '',
    ProcessFocusLookUpField: false,
    ProviderType: {
      OID: 0,
      Name: '',
      Code: '',
    },
    Readonly: true,
    ResponseValidation: {
      OID: 5,
      Name: 'GRID',
      Code: 'DT',
    },
    Saved: true,
    SecureComments: false,
    Sex: '',
    SystemField: false,
    TabName: '',
    TextValidation: {
      OID: 0,
      Name: '',
      Code: '',
    },
    DictionaryNo: 0,
    DisplayOnGrid: false,
  };
  const rowindex: any = 1;
  const definitionGridData = {
    AddValidationResponseType: '',
    Active: true,
    AgeRange: '',
    CategoricalSourceField: {
      OID: 0,
      Name: '',
      Code: '',
    },
    CategoricalSourceFieldID: '',
    Criteria: 'SECOND DATETIME',
    CriteriaCode: 'CD02',
    CriteriaInstructions: '',
    DictionaryNumber: 'None',
    DataEntryPrompt: '',
    DefaultAreaCode: '',
    DDFieldIdentifier: '',
    DDFieldLFN: '',
    DictionaryEntryCriteria: {
      OID: 0,
      Name: '',
      Code: '',
    },
    DictLUFilter: '',
    DictTermsToUse: 'None',
    Display: '',
    DisplayOrder: '2',
    SubcritDisplayOrder: 'None',
    StartCombinedFieldID: '',
    EndCombinedFieldID: '',
    StartDateFieldID: '',
    EndDateFieldID: '',
    StartTimeFieldID: '',
    EndTimeFieldID: '',
    FieldHeight: '',
    FieldID: 2,
    FieldValidation: '',
    FieldWidth: '180',
    GroupID: '',
    HideInStandardReports: false,
    HTMLCode: '',
    ImageFile: '',
    LayoutColumn: '',
    LayoutRow: '',
    LocationToStore: '10592||102',
    Mandatory: true,
    MaxFieldLength: '',
    Module: '',
    NumericValidation: {
      OID: 0,
      Name: '',
      Code: '',
    },
    PatientExplorerColHeader: '',
    PatientExplorerDisplayField: false,
    PromptAlignment: {
      OID: 0,
      Name: '',
      Code: '',
    },
    PromptID: '',
    PromptIsBlank: false,
    PromptWidth: '',
    ProcessFocusLkupColHeader: '',
    ProcessFocusLookUpField: false,
    ProviderType: {
      OID: 0,
      Name: '',
      Code: '',
    },
    Readonly: false,
    ResponseValidation: {
      OID: 12,
      Name: 'COMBINED DATE/TIME',
      Code: 'CD',
    },
    Saved: true,
    SecureComments: false,
    Sex: '',
    SystemField: false,
    TabName: '',
    TextValidation: {
      OID: 0,
      Name: '',
      Code: '',
    },
    DictionaryNo: 0,
    DisplayOnGrid: false,
    MemberOf: {},
  };
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [FieldsTabComponent],
      imports: [
        ReactiveFormsModule,
        cmFormDefinitionModule,
        ModalModule.forRoot(),
        RouterTestingModule,
        FormsModule,
        TableModule,
        ContextMenuModule,
      ],
      providers: [
        BsModalService,
        RDEService,
        FocusService,
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ id: 1 }),
            },
          },
        },
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FieldsTabComponent);
    component = fixture.componentInstance;
    component.columns = ['Field Name', 'Response Type', 'Active', 'Mandatory', 'Member Of'];

    component.theModel = [{ Active: true }];
    modalService = TestBed.inject(BsModalService);
    route = TestBed.get(ActivatedRoute);

    formDefinitionService = TestBed.inject(FormDefinitionService); // Inject the FormDefinitionService
    component.fieldsData = []; // Initialize fieldsData array

    fixture.detectChanges();
  });

  afterEach(() => {
    // Clean up subscriptions
    component.ngOnDestroy();
    // Clean up the subscriptions after each test
    component.addTopsubscription.unsubscribe();
    component.addBottomsubscription.unsubscribe();
    component.addAboveSelectedsubscription.unsubscribe();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`ngOnInit`, () => {
    it(`should Initialize Page IS RDE `, () => {
      const spyRoute = spyOn(route.snapshot.paramMap, 'get');
      spyRoute.and.callFake((paramNameToRead) => {
        if (paramNameToRead === 'FunctionCode') {
          return 'RDEDR';
        }
      });
      component.ngOnInit();
      expect(component.isRDE).toBe(true);
    });
    it(`should Initialize Page IS RDE `, () => {
      const spyRoute = spyOn(route.snapshot.paramMap, 'get');
      spyRoute.and.callFake((paramNameToRead) => {
        if (paramNameToRead === 'FunctionCode') {
          return 'RDEEHE';
        }
      });
      component.ngOnInit();
      expect(component.isRDE).toBe(true);
    });
    it(`should Initialize Page IS RDE `, () => {
      const spyRoute = spyOn(route.snapshot.paramMap, 'get');
      spyRoute.and.callFake((paramNameToRead) => {
        if (paramNameToRead === 'FunctionCode') {
          return 'RDEDP';
        }
      });
      component.ngOnInit();
      expect(component.isRDE).toBe(true);
    });
  });
  describe(`should handle changes detection`, () => {
    it('should trigger the ngOnChanges', () => {
      component.fieldsData = theModel;
      component.theModel = theModel;
      component.displayDeactivatedItems = true;

      component.ngOnChanges(changes);

      expect(component).toBeTruthy();
    });
  });
  describe(`getResponseTypes`, () => {
    it(`should handle getResponseTypes Select Single `, () => {
      eventdata.ResponseValidation.Name = 'SELECT SINGLE';
      const actualResult = component.getResponseTypes(eventdata);

      expect(actualResult).toBe(ResponseDropDownType);
    });
    it(`should handle getResponseTypes select multiple`, () => {
      eventdata.ResponseValidation.Name = 'SELECT MULTIPLE';
      const actualResult = component.getResponseTypes(eventdata);
      expect(actualResult).toBe(ResponseDropDownType);
    });

    it(`should handle getResponseTypes UFDResponseTypes `, () => {
      eventdata.ResponseValidation.Name = '';
      const actualResult = component.getResponseTypes(eventdata);
      expect(actualResult).toBe(UFDResponseTypes);
    });
  });
  describe(`getSubtabList`, () => {
    it(`should handle getSubtabList unselect true selectedField null`, () => {
      component.fieldsData = theModel;

      component.selectedField = selectedField;
      component.getSubtabList();

      expect(component).toBeTruthy();
    });
    it(`should handle getSubtabList isRDE true`, () => {
      component.fieldsData = theModel;

      component.selectedField = selectedField;
      component.isRDE = true;
      component.getSubtabList();

      expect(component).toBeTruthy();
    });
    it(`should handle getSubtabList isFD true theType Process`, () => {
      component.fieldsData = theModel;

      component.selectedField = selectedField;
      component.isFD = true;
      component.theType = 'Process';

      component.getSubtabList();

      expect(component).toBeTruthy();
    });
    it(`should handle getSubtabList isFD true theType Patient`, () => {
      component.fieldsData = theModel;

      component.selectedField = selectedField;
      component.isFD = true;
      component.theType = 'Patient';

      component.getSubtabList();

      expect(component).toBeTruthy();
    });
    it(`should handle getSubtabList isFD true theType Patient`, () => {
      component.fieldsData = theModel;

      component.selectedField = selectedField;
      component.isFD = false;
      component.isFD = false;
      component.theType = 'Patient';
      component.selectedTab = 'Patient';

      component.getSubtabList();

      expect(component).toBeTruthy();
    });
  });
  describe(`UI Tab component `, () => {
    it('should trigger the oncontextMenuClick method with cloneRow', () => {
      const event = 'CloneRow';
      const menu = createSpyObj('menu', ['nativeElement']);
      component.menu = menu;
      component.menu.nativeElement = { show: () => undefined };

      component.fieldsData = fieldsData;

      component.oncontextMenuClick(event, rowindex, eventdata);

      expect(component.cloneRow).toBeTruthy();
    });
    it('should trigger the oncontextMenuClick method with Remove Row', () => {
      const event = 'Delete';
      const menu = createSpyObj('menu', ['nativeElement']);
      component.menu = menu;
      component.menu.nativeElement = { show: () => undefined };

      component.fieldsData = fieldsData;

      component.oncontextMenuClick(event, rowindex, eventdata);

      expect(component.removeRow).toBeTruthy();
    });
    xit('should trigger drop', () => {
      const event = new MouseEvent('click', { button: 0 });
      component.fieldsData = fieldsData;
      component.currentRowIndexDragging = 1;
      component.drop(event);
      setTimeout(() => {});
      expect(component).toBeTruthy();
    });
  });

  it('should have the initial value for fieldClassName', () => {
    expect(component.fieldClassName).toEqual('field-wrapper');
  });
  it('should not update fieldClassName if enableEditBInfo$ is not triggered', () => {
    const initialClassName = component.fieldClassName;

    // Trigger change detection to detect potential updates
    fixture.detectChanges();

    expect(component.fieldClassName).toEqual(initialClassName);
  });
  //Selected
  describe(`selected()`, () => {
    it('should set selectedT to true and call toggleAddAbove with false', () => {
      // Arrange
      spyOn(formDefinitionService, 'toggleAddAbove');

      // Act
      component.selected();

      // Assert
      expect(formDefinitionService.toggleAddAbove).toHaveBeenCalledWith(false);
    });
  });

  describe(`unselected()`, () => {
    it('should set selectedT to false and call toggleAddAbove with true', () => {
      // Arrange
      spyOn(formDefinitionService, 'toggleAddAbove');

      // Act
      component.unselected();

      // Assert
      expect(formDefinitionService.toggleAddAbove).toHaveBeenCalledWith(true);
    });
  });
  //end

  //addtop - addbottom-addSelected
  it('should add a new row at the top of fieldsData array', () => {
    // Arrange
    const newRow = {
      Criteria: '',
      ResponseValidation: { OID: null, Name: '', Code: '' },
      Active: '',
      MemberOf: { Name: '' },
    };
    const initialFieldsDataLength = component.fieldsData.length;

    // Act
    component.addtop();

    // Assert
    expect(component.fieldsData[0]).toEqual(newRow);
    expect(component.fieldsData.length).toBe(initialFieldsDataLength + 1);
  });

  it('should add a new row at the bottom of fieldsData array', () => {
    // Arrange
    const newRow = {
      Criteria: '',
      ResponseValidation: { OID: null, Name: '', Code: '' },
      Active: '',
      MemberOf: { Name: '' },
    };
    const initialFieldsDataLength = component.fieldsData.length;

    // Act
    component.addbottom();

    // Assert
    expect(component.fieldsData[initialFieldsDataLength]).toEqual(newRow);
    expect(component.fieldsData.length).toBe(initialFieldsDataLength + 1);
  });

  // //dragStart - Drop

  it('should set dragging flag and add CSS class to the element', () => {
    // Arrange
    const event = {
      source: {
        element: {
          nativeElement: document.createElement('div') as HTMLDivElement,
        },
      },
    };
    const i = 1;
    spyOn(event.source.element.nativeElement.classList, 'add');

    // Act
    component.dragStart(event as any, i); // Cast event to any type

    // Assert
    expect(component.dragging).toBe(true);
    expect(component.currentRowIndexDragging).toBe(i);
    expect(event.source.element.nativeElement.classList.add).toHaveBeenCalledWith('draggingRow');
  });

  it('should add a new row at the beginning when rowIndex is 0', () => {
    // Arrange
    const rowIndex = 0;
    const newRow = {
      Criteria: '',
      ResponseValidation: { OID: null, Name: '', Code: '' },
      Active: '',
      MemberOf: { Name: '' },
    };
    const initialFieldsDataLength = component.fieldsData.length;

    // Act
    component.addselected(rowIndex);

    // Assert
    expect(component.fieldsData[rowIndex]).toEqual(newRow);
    expect(component.fieldsData.length).toBe(initialFieldsDataLength + 1);
  });

  //end

  //subscription
  it('should subscribe to addtopRow$ and call addtop() when triggered', () => {
    // Arrange
    spyOn(component, 'addtop');
    const addtopRow$ = new Subject<void>();
    formDefinitionService.addtopRow$ = addtopRow$.asObservable();

    // Act
    component.ngOnInit();
    addtopRow$.next();

    // Assert
    expect(component.addtop).toHaveBeenCalled();
  });
  it('should subscribe to addbottomRow$ and call addbottom() when triggered', () => {
    // Arrange
    spyOn(component, 'addbottom');
    const addbottomRow$ = new Subject<void>();
    formDefinitionService.addbottomRow$ = addbottomRow$.asObservable();

    // Act
    component.ngOnInit();
    addbottomRow$.next();

    // Assert
    expect(component.addbottom).toHaveBeenCalled();
  });

  it('should subscribe to addaboveSelectedRow$ and call addselected() with selectedIndex when triggered', () => {
    // Arrange
    const selectedIndex = 2; // Assuming a valid selected index
    spyOn(component, 'addselected');
    const addaboveSelectedRow$ = new Subject<void>();
    formDefinitionService.addaboveSelectedRow$ = addaboveSelectedRow$.asObservable();

    // Act
    component.selectedIndex = selectedIndex;
    component.ngOnInit();
    addaboveSelectedRow$.next();

    // Assert
    expect(component.addselected).toHaveBeenCalledWith(selectedIndex);
  });

  it('should scroll to the newly added row', fakeAsync(() => {
    // Arrange
    const newRow = {
      Criteria: '',
      ResponseValidation: { OID: null, Name: '', Code: '' },
      Active: '',
      MemberOf: { Name: '' },
    };
    const nextIndex = component.fieldsData.length;
    const lastRowSpy = jasmine.createSpyObj('lastRow', ['scrollIntoView']);
    spyOn(document, 'querySelector').and.returnValue(lastRowSpy);

    // Act
    component.addbottom();
    tick(1); // Simulate the delay
    flush(); // Execute pending asynchronous operations

    // Assert
    expect(document.querySelector).toHaveBeenCalledWith(`.p-datatable-tbody tr:nth-child(${nextIndex + 1})`);
    expect(lastRowSpy.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'end' });
  }));

  it('should scroll to the newly added row', fakeAsync(() => {
    // Arrange
    const newRow = {
      Criteria: '',
      ResponseValidation: { OID: null, Name: '', Code: '' },
      Active: '',
      MemberOf: { Name: '' },
    };
    const rowIndex = 2; // Assuming a valid rowIndex
    const specificRowSpy = jasmine.createSpyObj('specificRow', ['scrollIntoView']);
    spyOn(document, 'querySelector').and.returnValue(specificRowSpy);

    // Act
    component.addselected(rowIndex);
    tick(1); // Simulate the delay
    flush(); // Execute pending asynchronous operations

    // Assert
    expect(document.querySelector).toHaveBeenCalledWith(`.p-datatable-tbody tr:nth-child(${rowIndex + 1})`);
    expect(specificRowSpy.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' });
  }));
});
