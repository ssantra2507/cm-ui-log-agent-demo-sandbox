import { ChangeDetectorRef, Component, DebugElement, SimpleChanges } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { cmFormDefinitionModule } from 'src/cm-form-definition/cm-form-definition.module';
import { ResponseDropDownType, UFDResponseTypes } from 'src/cm-model/form-definition';

import { FieldsTabComponent } from './fields-tab.component';
import { RouterTestingModule } from '@angular/router/testing';
import { TableModule } from 'primeng/table';
import { ContextMenu, ContextMenuModule } from 'primeng/contextmenu';

fdescribe('FieldsTabComponent', () => {
  let component: FieldsTabComponent;
  let fixture: ComponentFixture<FieldsTabComponent>;
  let modalService: BsModalService;
  let route: ActivatedRoute;
  let ChangeDetectorRef: ChangeDetectorRef;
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
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
    // expect(component.ngOnInit).toHaveBeenCalled();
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

      // Assert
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

      // Assert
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

      // Assert
    });
  });
  describe(`should handle changes detection`, () => {
    it('should trigger the ngOnChanges', () => {
      component.fieldsData = theModel;
      component.theModel = theModel;
      component.displayDeactivatedItems = true;

      component.ngOnChanges(changes);
      debugger;
      expect(component).toBeTruthy();
      //expect(component.ngOnChanges).toHaveBeenCalled();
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
    it('should trigger the oncontextMenuClick method with Add New Row', () => {
      spyOn(document, 'querySelectorAll').and.returnValue(['alloyMenu-More'] as any);
      const elem = fixture.nativeElement.querySelector('tr');
      const event = new MouseEvent('click', { button: 0 });
      elem.dispatchEvent(event);

      component.oncontextMenuClick(event, component.cmTab, rowindex, fieldsData);

      let addNewRow = spyOn(component, 'addNewRow').withArgs(rowindex).and.callThrough();

      component.fieldsData = fieldsData;
      component.items[0].command();

      expect(addNewRow).toHaveBeenCalled();
    });
    it('should trigger the oncontextMenuClick method with cloneRow', () => {
      const elem = fixture.nativeElement.querySelector('tr');
      const event = new MouseEvent('click', { button: 0 });
      elem.dispatchEvent(event);

      component.oncontextMenuClick(event, component.cmTab, rowindex, fieldsData);

      let cloneRow = spyOn(component, 'cloneRow').withArgs(rowindex, fieldsData).and.callThrough();

      component.fieldsData = fieldsData;
      component.items[1].command();

      expect(cloneRow).toHaveBeenCalled();
    });
    it('should trigger the oncontextMenuClick method with Remove Row', () => {
      const elem = fixture.nativeElement.querySelector('tr');
      const event = new MouseEvent('click', { button: 0 });
      elem.dispatchEvent(event);

      component.oncontextMenuClick(event, component.cmTab, rowindex, fieldsData);

      let removeRow = spyOn(component, 'removeRow').withArgs(rowindex).and.callThrough();

      component.fieldsData = fieldsData;
      component.items[3].command();

      expect(removeRow).toHaveBeenCalled();
    });
    it('should trigger the oncontextMenuClick method handleHide', () => {
      const elem = fixture.nativeElement.querySelector('tr');
      const event = new MouseEvent('click', { button: 0 });
      elem.dispatchEvent(event);
      component.contMenuExpand = false;
      component.handleHide();
      expect(component).toBeTruthy();
    });
  });
});
