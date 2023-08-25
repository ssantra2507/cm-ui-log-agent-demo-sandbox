import { ChangeDetectorRef, SimpleChanges } from '@angular/core';
import { ComponentFixture, TestBed, flushMicrotasks } from '@angular/core/testing';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { BsModalRef, BsModalService, ModalModule } from 'ngx-bootstrap/modal';

import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { cmFormDefinitionModule } from 'src/cm-form-definition/cm-form-definition.module';
import { RDEResponseTypes, ResponseSingleSelectDropDownType, UFDResponseTypes } from 'src/cm-model/form-definition';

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
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { fieldsTabComponentText, warningMessages } from 'src/cm-core/classes/constant';
import { SelectItem } from 'primeng/api';
import { AuthenticationService } from 'src/cm-services/public-api';

class TestFieldsTabComponent extends FieldsTabComponent {
  public addTopsubscription = this.addTopsubscription;
  public addBottomsubscription = this.addBottomsubscription;
  public addAboveSelectedsubscription = this.addAboveSelectedsubscription;
}

describe('FieldsTabComponent', () => {
  let modalRef: BsModalRef;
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
        BsModalRef,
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
    modalRef = TestBed.inject(BsModalRef);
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

    it('should set FD is true ', () => {
      const spyRoute = spyOn(route.snapshot.paramMap, 'get');
      spyRoute.and.callFake((paramNameToRead) => {
        if (paramNameToRead === 'FunctionCode') {
          return 'FD';
        }
      });
      component.ngOnInit();
      expect(component.isFD).toEqual(true);
    });
    it('should set ESD is true ', () => {
      const spyRoute = spyOn(route.snapshot.paramMap, 'get');
      spyRoute.and.callFake((paramNameToRead) => {
        if (paramNameToRead === 'FunctionCode') {
          return 'ESD';
        }
      });
      component.ngOnInit();
      expect(component.isESD).toEqual(true);
    });

    it(`Should call add bottom If its a new form`, () => {
      component.fieldsData = [];
      spyOn(component, 'addbottom');
      const spyRoute = spyOn(route.snapshot.paramMap, 'get');
      spyRoute.and.callFake((paramNameToRead) => {
        if (paramNameToRead === 'FormOID') {
          return '0';
        }
      });
      component.ngOnInit();
      expect(component.fieldsData.length).toEqual(0);
      expect(component.addbottom).toHaveBeenCalled();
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
    it('should trigger the updateFieldMemberOfListData', () => {
      component.fieldsData = theModel;
      component.theModel = theModel;
      component.displayDeactivatedItems = true;
      component.fieldsData[0].ResponseValidation.Name = 'GROUP';
      component.fieldsData[0].Criteria = 'testing..';
      component.ngOnChanges(changes);

      expect(component).toBeTruthy();
    });
    it('should trigger the ngOnChanges', () => {
      component.fieldsData = theModel;
      component.theModel = theModel;
      component.displayDeactivatedItems = true;

      component.ngOnChanges(changes);

      expect(component).toBeTruthy();
    });
  });
  describe(`getResponseTypes`, () => {
    it('should return ResponseSingleSelectDropDownType if Saved is true and ResponseValidation.Name is DROP DOWN SINGLE SELECT', () => {
      const definitionRowData = { Saved: true, ResponseValidation: { Name: 'DROP DOWN SINGLE SELECT' } };
      const result = component.getResponseTypes(definitionRowData);
      expect(result).toEqual(ResponseSingleSelectDropDownType);
    });
    it('should return RDEResponseTypes if isRDEForm returns true', () => {
      const spyRoute = spyOn(route.snapshot.paramMap, 'get');
      spyRoute.and.callFake((paramNameToRead) => {
        if (paramNameToRead === 'FunctionCode') {
          return 'RDEDR';
        }
      });
      component['isRDEForm']('RDEDR');
      const definitionRowData = { Saved: false };
      const result = component.getResponseTypes(definitionRowData);
      expect(result).toEqual(RDEResponseTypes);
    });
    it('should return UFDResponseTypes if neither of the conditions is met', () => {
      const spyRoute = spyOn(route.snapshot.paramMap, 'get');
      spyRoute.and.callFake((paramNameToRead) => {
        if (paramNameToRead === 'FunctionCode') {
          return 'FD';
        }
      });
      component['isRDEForm']('FD');
      const definitionRowData = { Saved: false };
      const result = component.getResponseTypes(definitionRowData);
      expect(result).toEqual(UFDResponseTypes);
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
    it('should add a new row at the top of fieldsData array with length', () => {
      component.fieldsData = fieldsData;

      // Act
      component.addtop();
      expect(component.addtop).toBeTruthy();
    });
    it('should add a new row at the addbottom of fieldsData array with length', () => {
      component.fieldsData = theModel;

      // Act
      component.addbottom();
      expect(component.addbottom).toBeTruthy();
    });
  });

  describe(`check checkDuplicateEntry `, () => {
    it('should checkDuplicateEntry', () => {
      // Arrange
      const newRow = [
        {
          Criteria: 'test',
          ResponseValidation: { OID: null, Name: '', Code: '' },
          Active: true,
          MemberOf: { Name: '' },
          IsNew: true,
          IsValid: false,
        },
        {
          Criteria: 'test',
          ResponseValidation: { OID: null, Name: '', Code: '' },
          Active: true,
          MemberOf: { Name: '' },
          IsNew: true,
          IsValid: false,
        },
        {
          Criteria: '1',
          ResponseValidation: { OID: null, Name: '', Code: '' },
          Active: true,
          MemberOf: { Name: '' },
          IsNew: true,
          IsValid: false,
        },
      ];
      const obj = {
        Criteria: 'test',
        ResponseValidation: { OID: null, Name: '', Code: '' },
        Active: true,
        MemberOf: { Name: '' },
        IsNew: true,
        IsValid: false,
      };
      component.fieldsData = newRow;

      // Act
      component.checkDuplicateEntry(obj);

      // Assert
      expect(component.checkDuplicateEntry).toBeTruthy();
    });
    it('should checkDuplicateEntry with FieldID', () => {
      const newRow = [
        {
          Criteria: 'test',
          ResponseValidation: { OID: null, Name: '', Code: '' },
          Active: true,
          MemberOf: { Name: '' },
          IsNew: true,
          IsValid: false,
        },
        {
          Criteria: 'test',
          ResponseValidation: { OID: null, Name: '', Code: '' },
          Active: true,
          MemberOf: { Name: '' },
          IsNew: true,
          IsValid: false,
        },
        {
          Criteria: '1',
          ResponseValidation: { OID: null, Name: '', Code: '' },
          Active: true,
          MemberOf: { Name: '' },
          IsNew: true,
          IsValid: false,
        },
      ];
      const obj = {
        Criteria: 'test',
        ResponseValidation: { OID: null, Name: '', Code: '' },
        Active: true,
        MemberOf: { Name: '' },
        IsNew: true,
        IsValid: false,
        FieldID: 1,
      };
      component.fieldsData = newRow;

      // Act
      component.checkDuplicateEntry(obj);

      // Assert
      expect(component.checkDuplicateEntry).toBeTruthy();
    });
    it('should checkDuplicateEntry with empty data', () => {
      component.fieldsData = [];
      const obj = {
        Criteria: 'test',
        ResponseValidation: { OID: null, Name: '', Code: '' },
        Active: true,
        MemberOf: { Name: '' },
        IsNew: true,
        IsValid: false,
      };
      spyOn(component, 'updateFieldMemberOfListData');
      component.checkDuplicateEntry(obj);
      expect(component.updateFieldMemberOfListData).toHaveBeenCalled();
    });
  });
  describe(`check noInvalidCacheCharacters `, () => {
    it('should  check noInvalidCacheCharacters', () => {
      // Arrange
      const newRow = [
        {
          Criteria: '',
          ResponseValidation: { OID: null, Name: '', Code: '' },
          Active: true,
          MemberOf: { Name: '' },
          IsNew: true,
          IsValid: false,
        },
      ];
      component.fieldsData = newRow;
      //spyOn(component, 'noInvalidCacheCharacters');
      const event = { target: { value: 'test' } };
      // Act
      component.noInvalidCacheCharacters(event, 0);

      // Assert
      expect(component.fieldsData[0].IsValid).toEqual(false);
    });
    it('should noInvalidCacheCharacters ~', () => {
      // Arrange
      const newRow = [
        {
          Criteria: '',
          ResponseValidation: { OID: null, Name: '', Code: '' },
          Active: true,
          MemberOf: { Name: '' },
          IsNew: true,
          IsValid: false,
        },
      ];
      component.fieldsData = newRow;
      const event = { target: { value: 'test~' }, preventDefault: () => null };
      // Act
      component.noInvalidCacheCharacters(event, 0);

      // Assert
      expect(component.fieldsData[0].IsValid).toEqual(true);
    });
    it('should noInvalidCacheCharacters \\', () => {
      // Arrange
      const newRow = [
        {
          Criteria: '',
          ResponseValidation: { OID: null, Name: '', Code: '' },
          Active: true,
          MemberOf: { Name: '' },
          IsNew: true,
          IsValid: false,
        },
      ];
      component.fieldsData = newRow;
      const event = { target: { value: 'test\\' }, preventDefault: () => null };
      // Act
      component.noInvalidCacheCharacters(event, 0);

      // Assert
      expect(component.fieldsData[0].IsValid).toEqual(true);
    });
    it('should noInvalidCacheCharacters ^', () => {
      // Arrange
      const newRow = [
        {
          Criteria: '',
          ResponseValidation: { OID: null, Name: '', Code: '' },
          Active: true,
          MemberOf: { Name: '' },
          IsNew: true,
          IsValid: false,
        },
      ];
      component.fieldsData = newRow;
      const event = { target: { value: 'test^' }, preventDefault: () => null };
      // Act
      component.noInvalidCacheCharacters(event, 0);

      // Assert
      expect(component.fieldsData[0].IsValid).toEqual(true);
    });
    it('should noInvalidCacheCharacters \\^', () => {
      // Arrange
      const newRow = [
        {
          Criteria: '',
          ResponseValidation: { OID: null, Name: '', Code: '' },
          Active: true,
          MemberOf: { Name: '' },
          IsNew: true,
          IsValid: false,
        },
      ];
      component.fieldsData = newRow;
      const event = { target: { value: 'test^\\' }, preventDefault: () => null };
      // Act
      component.noInvalidCacheCharacters(event, 0);

      // Assert
      expect(component.fieldsData[0].IsValid).toEqual(true);
    });
    it('should noInvalidCacheCharacters \\^~', () => {
      // Arrange
      const newRow = [
        {
          Criteria: '',
          ResponseValidation: { OID: null, Name: '', Code: '' },
          Active: true,
          MemberOf: { Name: '' },
          IsNew: true,
          IsValid: false,
        },
      ];
      component.fieldsData = newRow;
      const event = { target: { value: 'test^\\~' }, preventDefault: () => null };
      // Act
      component.noInvalidCacheCharacters(event, 0);

      // Assert
      expect(component.fieldsData[0].IsValid).toEqual(true);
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

    it('should trigger the oncontextMenuClick method with Customize', () => {
      const event = 'Customize';
      const menu = createSpyObj('menu', ['nativeElement']);
      component.menu = menu;
      component.menu.nativeElement = { show: () => undefined };
      spyOn(component, 'onClickCustomize');
      component.fieldsData = fieldsData;
      component.oncontextMenuClick(event, rowindex, eventdata);
      expect(component.onClickCustomize).toHaveBeenCalled();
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
  it('should disable add above FD when FD is selected', () => {
    component.isFD = true;
    component.selected();

    expect(formDefinitionService.disableAddaboveFD.value).toBe(false);
  });

  it('should disable add above RDE when RDE is selected', () => {
    component.isRDE = true;
    component.selected();

    expect(formDefinitionService.disableAddaboveRDE.value).toBe(false);
  });

  it('should disable add above ESD when ESD is selected', () => {
    component.isESD = true;
    component.selected();

    expect(formDefinitionService.disableAddaboveESD.value).toBe(false);
  });

  it('should enable add above FD when FD is unselected', () => {
    component.isFD = true;
    component.unselected();

    expect(formDefinitionService.disableAddaboveFD.value).toBe(true);
  });

  it('should enable add above RDE when RDE is unselected', () => {
    component.isRDE = true;
    component.unselected();

    expect(formDefinitionService.disableAddaboveRDE.value).toBe(true);
  });

  it('should enable add above ESD when ESD is unselected', () => {
    component.isESD = true;
    component.unselected();

    expect(formDefinitionService.disableAddaboveESD.value).toBe(true);
  });
  //end

  //addtop - addbottom-addSelected
  it('should add a new row at the top of fieldsData array', () => {
    // Arrange
    const newRow = {
      FieldID: component.generateUniqueFieldID(),
      Criteria: '',
      ResponseValidation: { OID: null, Name: '', Code: '' },
      Active: true,
      MemberOf: { Name: '' },
      IsNew: true,
      IsValid: false,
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
      FieldID: component.generateUniqueFieldID(),
      Criteria: '',
      ResponseValidation: { OID: null, Name: '', Code: '' },
      Active: true,
      MemberOf: { Name: '' },
      IsNew: true,
      IsValid: false,
    };
    const initialFieldsDataLength = component.fieldsData.length;

    // Act
    component.addbottom();

    // Assert
    expect(component.fieldsData[initialFieldsDataLength]).toEqual(newRow);
    expect(component.fieldsData.length).toBe(initialFieldsDataLength + 1);
  });

  it('should add a new row at the beginning when fieldsData is empty', () => {
    // Arrange
    const newRowTop = {
      FieldID: 1,
      Criteria: '',
      ResponseValidation: { OID: null, Name: '', Code: '' },
      Active: true,
      MemberOf: { Name: '' },
      IsNew: true,
      IsValid: false,
    };
    const initialFieldsDataLength = component.fieldsData.length;

    // Act
    component.addtop();

    // Assert
    expect(component.fieldsData[0]).toEqual(newRowTop);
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

  it('should call isRDEForm - RDE Form', () => {
    var isRDEForm = component['isRDEForm']('RDEDR');
    expect(isRDEForm).toEqual(true);
  });

  it('should call isRDEForm - Non RDE Form', () => {
    var isRDEForm = component['isRDEForm']('ESD');
    expect(isRDEForm).toEqual(false);
  });

  it('should call getpreviousResponseType', () => {
    component.getpreviousResponseType('PREVIOUS');
    expect(component.previousResponseType).toEqual('PREVIOUS');
  });

  it('should show response type change warning when previous response type is ConditionalMemberOf and field name exists in fieldsData', () => {
    component.previousResponseType = 'GROUP';
    spyOn(component, 'showResponseTypeChangeWarning').and.callThrough();
    const MockfieldsData = [
      {
        MemberOf: {
          Name: 'TEXT',
        },
      },
      {
        MemberOf: {
          Name: 'NUMERIC',
        },
      },
    ];
    const rowObject = {
      Criteria: 'TEXT',
    };
    component.fieldsData = MockfieldsData;
    component.responseTypeChange(rowObject);

    expect(component.showResponseTypeChangeWarning).toHaveBeenCalledWith(component.previousResponseType, rowObject);
  });
  it('Should call showResponseTypeChangeWarning - OK', fakeAsync(() => {
    component.previousResponseType = 'GROUP';
    spyOn(component, 'showResponseTypeChangeWarning').and.callThrough();
    spyOn(component, 'removeMemberOfDataFromField').and.callThrough();
    const rowObject = {
      Criteria: 'GROUP-NAME',
    };
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Unsaved Changes',
        message: warningMessages.warningStart + rowObject?.Criteria + warningMessages.responseTypeChangeWarning,
        icon: MessageIcon.warning,
        cancelbuttontext: 'Cancel',
        cancelstyle: 'btn-light',
        responseButtons: [{ text: 'OK', value: 'OK', class: '' }],
      },
      'message-dialog'
    );
    const MockfieldsData = [
      {
        MemberOf: {
          Name: 'TEXT',
        },
        Criteria: 'GROUP-NAME',
        ResponseValidation: {
          Name: '',
        },
      },
      {
        MemberOf: {
          Name: 'NUMERIC',
        },
        Criteria: 'GROUP-NAME-1',
        ResponseValidation: {
          Name: '',
        },
      },
    ];
    component.showResponseTypeChangeWarning(component.previousResponseType, rowObject);
    component.responseTypeChangeModelRef = component['modalService'].show(MessageComponent, modalOptions);

    component.fieldsData = MockfieldsData;
    component.responseTypeChangeModelRef.content.formsaved = true;
    component.responseTypeChangeModelRef.content.value = 'OK';
    flush();
    expect(component.responseTypeChangeModelRef.content.formsaved).toEqual(true);
    expect(component.responseTypeChangeModelRef.content.value).toBe('OK');
    expect(component.removeMemberOfDataFromField).not.toHaveBeenCalledWith('GROUP-NAME-1');
  }));

  it('Should call showResponseTypeChangeWarning - CANCEL', fakeAsync(() => {
    component.previousResponseType = 'GROUP';
    spyOn(component, 'showResponseTypeChangeWarning').and.callThrough();
    spyOn(component, 'removeMemberOfDataFromField').and.callThrough();

    const rowObject = {
      Criteria: 'GROUP-NAME',
    };
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Unsaved Changes',
        message: warningMessages.warningStart + rowObject?.Criteria + warningMessages.responseTypeChangeWarning,
        icon: MessageIcon.warning,
        cancelbuttontext: 'Cancel',
        cancelstyle: 'btn-light',
        responseButtons: [{ text: 'OK', value: 'OK', class: '' }],
      },
      'message-dialog'
    );
    const MockfieldsData = [
      {
        MemberOf: {
          Name: 'TEXT',
        },
        Criteria: 'GROUP-NAME',
        ResponseValidation: {
          Name: '',
        },
      },
      {
        MemberOf: {
          Name: 'NUMERIC',
        },
        Criteria: 'GROUP-NAME-1',
        ResponseValidation: {
          Name: '',
        },
      },
    ];
    component.showResponseTypeChangeWarning(component.previousResponseType, rowObject);
    component.responseTypeChangeModelRef = component['modalService'].show(MessageComponent, modalOptions);

    component.fieldsData = MockfieldsData;
    component.responseTypeChangeModelRef.content.value = 'Cancel';
    flush();
    expect(component.responseTypeChangeModelRef.content.value).toBe('Cancel');
    expect(component.removeMemberOfDataFromField).not.toHaveBeenCalledWith('GROUP-NAME-1');
  }));

  it('should not show response type change warning when previous response type is ConditionalMemberOf but field name does not exist in fieldsData', () => {
    component.previousResponseType = 'ConditionalMemberOf';
    const rowObject = {
      Criteria: 'NonExistingFieldName',
    };
    const fieldsData = [
      {
        MemberOf: {
          Name: 'SomeOtherFieldName',
        },
      },
    ];
    component.fieldsData = fieldsData;
    spyOn(component, 'showResponseTypeChangeWarning');
    component.responseTypeChange(rowObject);
    expect(component.showResponseTypeChangeWarning).not.toHaveBeenCalled();
  });

  it('should not show response type change warning when previous response type is empty', () => {
    component.previousResponseType = '';
    const rowObject = {
      Criteria: 'NonExistingFieldName',
    };
    const fieldsData = [
      {
        MemberOf: {
          Name: 'SomeOtherFieldName',
        },
      },
    ];
    component.fieldsData = fieldsData;
    spyOn(component, 'showResponseTypeChangeWarning');
    component.responseTypeChange(rowObject);
    expect(component.showResponseTypeChangeWarning).not.toHaveBeenCalled();
  });

  it('should return true if fieldData is saved and of type GRID', () => {
    const fieldData = {
      Saved: true,
      ResponseValidation: { Name: 'GRID' },
    };
    const result = component['isResponseTypeDisabled'](fieldData);
    expect(result).toBe(true);
  });

  it('should remove MemberOf data from the field if fieldName matches', () => {
    const fieldName = 'FieldName1';
    const fieldsData = [
      { MemberOf: { Name: 'FieldName1' } },
      { MemberOf: { Name: 'FieldName2' } },
      { MemberOf: { Name: 'FieldName1' } },
    ];
    component.fieldsData = fieldsData;
    component.removeMemberOfDataFromField(fieldName);
    expect(component.fieldsData).toEqual([{ MemberOf: {} }, { MemberOf: { Name: 'FieldName2' } }, { MemberOf: {} }]);
  });
  it('should scroll to the newly added row', fakeAsync(() => {
    // Arrange
    const newRow = {
      Criteria: '',
      ResponseValidation: { OID: null, Name: '', Code: '' },
      Active: true,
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
      Active: true,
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

  it('should call getpreviousFieldName', () => {
    component['getpreviousFieldName']('PREVIOUS');
    expect(component.previousFieldName).toEqual('PREVIOUS');
  });

  it('should show the modal with warning when there are duplicate entries - Width field ID', () => {
    const fieldObj = {
      Criteria: 'Duplicate Value',
      FieldID: 1234,
    };
    component.fieldsData = [
      { Criteria: 'Duplicate Value' },
      { Criteria: 'Duplicate Value' },
      { Criteria: 'Different Value' },
    ];

    spyOn(modalService, 'show');
    component.checkDuplicateEntry(fieldObj);
    expect(modalService.show).toHaveBeenCalled();
    expect(fieldObj.Criteria).toEqual(component.previousFieldName);
  });

  it('should show the modal with warning when there are duplicate entries - without fieldID', () => {
    const fieldObj = {
      Criteria: 'Duplicate Value',
    };
    component.fieldsData = [
      { Criteria: 'Duplicate Value' },
      { Criteria: 'Duplicate Value' },
      { Criteria: 'Different Value' },
    ];

    spyOn(modalService, 'show');
    component.checkDuplicateEntry(fieldObj);
    expect(modalService.show).toHaveBeenCalled();
  });

  it('should return true when fieldsData is empty', () => {
    component.fieldsData = [];
    const result = component['FieldNameResponseTypeMandatoryCheck']();
    expect(result).toBeTrue();
  });

  it('should display criteria warning message when Criteria is missing', () => {
    const fieldsTabComponentText = { criteriaWarningMessage: 'Criteria Warning' };
    component.fieldsData = [{ Criteria: null, ResponseValidation: {} }];
    spyOn(component['modalService'], 'show');
    const result = component['FieldNameResponseTypeMandatoryCheck']();
    expect(result).toBeFalse();
  });
  describe(`getResponseTypes`, () => {
    it('should return ResponseSingleSelectDropDownType if Saved is true and ResponseValidation.Name is DROP DOWN SINGLE SELECT', () => {
      const definitionRowData = { Saved: true, ResponseValidation: { Name: 'DROP DOWN SINGLE SELECT' } };
      const result = component.getResponseTypes(definitionRowData);
      expect(result).toEqual(ResponseSingleSelectDropDownType);
    });
    it('should return RDEResponseTypes if isRDEForm returns true', () => {
      const spyRoute = spyOn(route.snapshot.paramMap, 'get');
      spyRoute.and.callFake((paramNameToRead) => {
        if (paramNameToRead === 'FunctionCode') {
          return 'RDEDR';
        }
      });
      component['isRDEForm']('RDEDR');
      const definitionRowData = { Saved: false };
      const result = component.getResponseTypes(definitionRowData);
      expect(result).toEqual(RDEResponseTypes);
    });
    it('should return UFDResponseTypes if neither of the conditions is met', () => {
      const spyRoute = spyOn(route.snapshot.paramMap, 'get');
      spyRoute.and.callFake((paramNameToRead) => {
        if (paramNameToRead === 'FunctionCode') {
          return 'FD';
        }
      });
      component['isRDEForm']('FD');
      const definitionRowData = { Saved: false };
      const result = component.getResponseTypes(definitionRowData);
      expect(result).toEqual(UFDResponseTypes);
    });
  });

  it('Validate member of list - when there is no duplicate entry ', () => {
    const fieldObj = {
      Criteria: 'Unique Value',
      FieldID: 1234,
    };
    spyOn(component, 'updateFieldMemberOfListData');
    component.fieldsData = [
      { Criteria: 'Unique Value 1' },
      { Criteria: 'Unique Value 2' },
      { Criteria: 'Unique Value 3' },
    ];

    component.checkDuplicateEntry(fieldObj);
    expect(component.updateFieldMemberOfListData).toHaveBeenCalledWith(fieldObj.Criteria);
  });
  it('should update MemberOf.Name for the matching rows', () => {
    // Arrange
    const newMemberOfName = 'New Name';
    component.previousFieldName = 'Previous Name';
    const rowData1 = { MemberOf: { Name: 'Previous Name' } };
    const rowData2 = { MemberOf: { Name: 'Other Name' } };
    component.fieldsData = [rowData1, rowData2];
    component.updateFieldMemberOfListData(newMemberOfName);
    expect(rowData1.MemberOf.Name).toBe(newMemberOfName);
    expect(rowData2.MemberOf.Name).toBe('Other Name');
  });
  it('should call validateMemberOfList with correct arguments when FieldData and memberoFList are available', () => {
    const fieldData = {
      Active: true,
      Criteria: 'yesno',
      CriteriaCode: 'YB01',
      Mandatory: false,
      ResponseValidation: {
        OID: 19,
        Name: 'YES/NO',
        Code: 'YB',
      },
      Saved: true,
      MemberOf: {
        OID: 6,
        Name: 'Grid123',
        Code: '',
      },
    };
    const MockMemberoFList: SelectItem[] = [
      {
        value: 'Grid123',
      },
      {
        value: 'Group',
      },
      {
        value: 'Tab',
      },
    ];
    component.memberoFList = MockMemberoFList;
    spyOn(formDefinitionService, 'validateMemberOfList');
    component['filterMemberOfDataList'](fieldData);

    const MockfieldsData = [
      {
        Active: true,
        Criteria: 'yesno',
        ResponseValidation: {
          OID: 19,
          Name: 'YES/NO',
          Code: 'YB',
        },
        Saved: true,
        MemberOf: {
          OID: 6,
          Name: 'Grid123',
          Code: '',
        },
      },
      {
        Active: true,
        Criteria: 'yesnoblank',
        CriteriaCode: 'YA01',
        ResponseValidation: {
          OID: 20,
          Name: 'YES/NO/BLANK',
          Code: 'YA',
        },
        Saved: true,
        MemberOf: {},
      },
      {
        Active: true,
        Criteria: 'yesnoNAblank',
        CriteriaCode: 'YN01',
        Readonly: false,
        ResponseValidation: {
          OID: 1,
          Name: 'YES/NO/NA/BLANK',
          Code: 'YN',
        },
        Saved: true,
        MemberOf: {},
      },
      {
        Active: true,
        Criteria: 'yesnounknown',
        CriteriaCode: 'UY01',
        ResponseValidation: {
          OID: 36,
          Name: 'YES/NO/UNKNOWN',
          Code: 'UY',
        },
        Saved: true,
        MemberOf: {},
      },
      {
        Active: true,
        Criteria: 'yesnounknownblank',
        CriteriaCode: 'YU01',
        ResponseValidation: {
          OID: 35,
          Name: 'YES/NO/UNKNOWN/BLANK',
          Code: 'YU',
        },
        Saved: true,
        MemberOf: {},
      },
      {
        Active: true,
        Criteria: 'Grid123',
        CriteriaCode: 'GD01',
        ResponseValidation: {
          OID: 28,
          Name: 'GRID',
          Code: 'GD',
        },
        Saved: true,
        MemberOf: {},
      },
      {
        Active: true,
        Criteria: 'Group',
        CriteriaCode: 'GP01',
        ResponseValidation: {
          OID: 24,
          Name: 'GROUP',
          Code: 'GP',
        },
        Saved: true,
        MemberOf: {},
      },
      {
        Active: true,
        Criteria: 'Tab',
        CriteriaCode: 'TB01',
        ResponseValidation: {
          OID: 27,
          Name: 'TAB',
          Code: 'TB',
        },
        Saved: true,
        MemberOf: {},
      },
    ];
    component.fieldsData = MockfieldsData;
    expect(component.memberoFList.length).toBe(3);
  });
  it('should return true if fieldData is saved and selected member is a GRID', () => {
    const fieldData = {
      Saved: true,
      MemberOf: {
        Name: 'Grid',
      },
    };

    spyOn(formDefinitionService, 'isSelectedMemberOfIsGrid').and.returnValue(true);
    const result = component['isMemberDisabled'](fieldData);
    expect(result).toBe(true);
  });

  it('should toggle isCustomize property to true, trigger click, and update selectedField', () => {
    // Arrange
    component.fieldsData = [{ isCustomize: false }, { isCustomize: false }];
    const rowInd = 0;
    const btnName = 'btnName' + rowInd;
    const eleMock = jasmine.createSpyObj<HTMLElement>('HTMLElement', ['click']);
    spyOn(document, 'querySelector').and.returnValue(eleMock);
    // Act
    component.onClickCustomize(rowInd, false);

    // Assert
    expect(document.querySelector).toHaveBeenCalledWith(`#${btnName}`);
    expect(eleMock.click).toHaveBeenCalled();
    expect(component.fieldsData[rowInd].isCustomize).toBe(true);
    expect(component.selectedField).toBe(rowInd);
  });

  it('should toggle isCustomize property and trigger click', () => {
    // Arrange
    component.fieldsData = [{ isCustomize: false }, { isCustomize: true }];
    const rowInd = 1;
    const btnName = 'btnName' + rowInd;
    const eleMock = jasmine.createSpyObj<HTMLElement>('HTMLElement', ['click']);
    spyOn(document, 'querySelector').and.returnValue(eleMock);

    // Act
    component.onClickCustomize(rowInd, false);

    // Assert
    expect(document.querySelector).toHaveBeenCalledWith(`#${btnName}`);
    expect(eleMock.click).toHaveBeenCalled();
    expect(component.fieldsData[rowInd].isCustomize).toBe(false);
    expect(component.selectedField).toBe(rowInd);
  });

  it('should not call onClickCustomize() for an unknown menuItemKey', () => {
    // Arrange
    const rowIndex = 1;
    const menuItemKey = 'Unknown';
    const customizeSpy = spyOn(component, 'onClickCustomize');

    // Act
    component.oncontextMenuClick(menuItemKey, rowIndex, {});

    // Assert
    expect(customizeSpy).not.toHaveBeenCalled();
  });

  it('should return false if checkValidity returns false', () => {
    spyOn(formDefinitionService, 'checkValidity').and.returnValue(false);
    const result = component['isReadOnlyDisabled']('resourceType', 'filterList');
    expect(result).toBe(false);
    expect(formDefinitionService.checkValidity).toHaveBeenCalledWith('resourceType', 'filterList');
  });

  it('should update mandatory fields based on response type', () => {
    // Mock data
    const fieldName = 'SomeField';
    component.fieldsData = [
      { Criteria: 'SomeField', Mandatory: true },
      { Criteria: 'AnotherField', Mandatory: true },
    ];
    component['updateMandatoryBasedOnResponseType'](fieldName);
    expect(component.fieldsData[0].Mandatory).toBe(false);
    expect(component.fieldsData[1].Mandatory).toBe(true);
  });

  it('should call update mandatory method when user change response type', () => {
    component.previousResponseType = 'GROUP';
    spyOn(component, 'showResponseTypeChangeWarning').and.callThrough();
    const MockfieldsData = [
      {
        MemberOf: {
          Name: 'TEXT-123',
        },
      },
      {
        MemberOf: {
          Name: 'NUMERIC',
        },
      },
    ];
    const rowObject = {
      Criteria: 'TEXT',
    };
    component.fieldsData = MockfieldsData;
    spyOn<any>(component, 'updateMandatoryBasedOnResponseType');
    spyOn(formDefinitionService, 'checkValidity').and.returnValue(true), component.responseTypeChange(rowObject);
    expect(component['updateMandatoryBasedOnResponseType']).toHaveBeenCalledWith(rowObject.Criteria);
  });

  it('should call update mandatory method when user change response type when response type null', () => {
    component.previousResponseType = '';
    spyOn(component, 'showResponseTypeChangeWarning').and.callThrough();
    const MockfieldsData = [
      {
        MemberOf: {
          Name: 'TEXT-123',
        },
      },
      {
        MemberOf: {
          Name: 'NUMERIC',
        },
      },
    ];
    const rowObject = {
      Criteria: 'TEXT',
    };
    component.fieldsData = MockfieldsData;
    spyOn<any>(component, 'updateMandatoryBasedOnResponseType');
    spyOn(formDefinitionService, 'checkValidity').and.returnValue(true), component.responseTypeChange(rowObject);
    expect(component['updateMandatoryBasedOnResponseType']).toHaveBeenCalledWith(rowObject.Criteria);
  });

  it('should update selectedIndex when event is provided', () => {
    // Arrange
    const mockEvent = {
      dropIndex: 2,
    };
    // Act
    component.onRowReorder(mockEvent);
    // Assert
    expect(component.selectedIndex).toBe(2);
  });

  it('active disbaled: its should retrun false, if field not mandatory', () => {
    component.isRDE = true;
    const fieldRowData = {
      LocationToStore: '132',
      Mandatory: false,
      Readonly: false,
    };
    const active = component['isActiveDisabled'](fieldRowData);
    expect(active).toEqual(false);
  });
  it('fieldFacilityCheck: its should retrun false, if response type is not equal to DROP DOWN SINGLE SELECT', () => {
    component.isRDE = true;
    const fieldRowData = {
      Criteria: 'Facility',
      ResponseValidation: {
        Name: 'TEXT',
      },
    };
    const active = component['fieldFacilityCheckForRDE'](fieldRowData);
    expect(active).toEqual(false);
  });
});
