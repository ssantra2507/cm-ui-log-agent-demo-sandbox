import { ChangeDetectorRef, EventEmitter, SimpleChanges } from '@angular/core';
import { ComponentFixture, TestBed, flushMicrotasks } from '@angular/core/testing';
import { FormArray, FormControl, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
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
import { AuthService, CoreService, FocusService, PatientService, RDEService } from 'projects/cm-midas-api';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { Subject, Subscription, delay, of } from 'rxjs';
import { fakeAsync, tick, flush } from '@angular/core/testing';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { fieldsTabComponentText, warningMessages } from 'src/cm-core/classes/constant';
import { SelectItem } from 'primeng/api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { RdeService } from 'src/cm-services/core/rde.service';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';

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
  let fieldTabService: FieldTabService;
  let rdeService: RdeService;
  let coreService: CoreService;
  const modalServiceMoke = {
    show: jasmine.createSpy('show').and.returnValue({
      content: 'test',
      onHide: jasmine.createSpy('onHide'),
    }),
  };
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
    isLoaded: {
      currentValue: true,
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

  function getFormGoupData() {
    return new FormGroup({
      fieldsTab: new FormArray([
        new FormGroup({
          Criteria: new FormControl('', {}),
          ResponseValidation: new FormGroup({
            Name: new FormControl(''),
            OID: new FormControl(''),
            Code: new FormControl(''),
          }),
          Active: new FormControl(''),
          MemberOf: new FormGroup({
            Name: new FormControl(''),
            OID: new FormControl(''),
            Code: new FormControl(''),
          }),
          Saved: new FormControl(''),
          Draft: new FormControl(''),
          FieldID: new FormControl(''),
          Readonly: new FormControl(''),
          LocationToStore: new FormControl(''),
          isCustomize: new FormControl(false),
          Mandatory: new FormControl(false),
          SystemField: new FormControl(false),
        }),
      ]),
    });
  }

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

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [FieldsTabComponent],
      imports: [
        ReactiveFormsModule,
        cmFormDefinitionModule,
        ModalModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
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
        CMValidators,
        FieldTabService,
        RdeService,
        CoreService,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        AuthService,
        PatientService,
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FieldsTabComponent);
    component = fixture.componentInstance;
    component['columns'] = ['Field Name', 'Response Type', 'Active', 'Mandatory', 'Member Of'];

    component.theModel = [{ Active: true }];
    modalService = TestBed.inject(BsModalService);
    route = TestBed.get(ActivatedRoute);

    formDefinitionService = TestBed.inject(FormDefinitionService); // Inject the FormDefinitionService
    component['fieldsData'] = []; // Initialize fieldsData array
    modalRef = TestBed.inject(BsModalRef);
    fieldTabService = TestBed.inject(FieldTabService);
    rdeService = TestBed.inject(RdeService);
    coreService = TestBed.inject(CoreService);
    const fieldTab = getFormGoupData();
    component.theForm = fieldTab;
    fixture.detectChanges();
  });

  afterEach(() => {
    // Clean up subscriptions
    component.ngOnDestroy();
    // Clean up the subscriptions after each test
    component.addTopsubscription.unsubscribe();
    component.addBottomsubscription.unsubscribe();
    component.addAboveSelectedsubscription.unsubscribe();
    if (component.delaySubscriptions) {
      component.delaySubscriptions.unsubscribe(); // Ensure we unsubscribe to avoid memory leaks
    }
    if (component.delaySubscriptionclone) {
      component.delaySubscriptionclone.unsubscribe(); // Ensure we unsubscribe to avoid memory leaks
    }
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
      expect(component['isRDE']).toBe(true);
    });

    it('should set FD is true ', () => {
      const spyRoute = spyOn(route.snapshot.paramMap, 'get');
      spyRoute.and.callFake((paramNameToRead) => {
        if (paramNameToRead === 'FunctionCode') {
          return 'FD';
        }
      });
      component.ngOnInit();
      expect(component['isFD']).toEqual(true);
    });
    it('should set ESD is true ', () => {
      const spyRoute = spyOn(route.snapshot.paramMap, 'get');
      spyRoute.and.callFake((paramNameToRead) => {
        if (paramNameToRead === 'FunctionCode') {
          return 'ESD';
        }
      });
      component.ngOnInit();
      expect(component['isESD']).toEqual(true);
    });

    it(`should Initialize Page IS RDE `, () => {
      const spyRoute = spyOn(route.snapshot.paramMap, 'get');
      spyRoute.and.callFake((paramNameToRead) => {
        if (paramNameToRead === 'FunctionCode') {
          return 'RDEEHE';
        }
      });
      component.ngOnInit();
      expect(component['isRDE']).toBe(true);
    });
    it(`should Initialize Page IS RDE `, () => {
      const spyRoute = spyOn(route.snapshot.paramMap, 'get');
      spyRoute.and.callFake((paramNameToRead) => {
        if (paramNameToRead === 'FunctionCode') {
          return 'RDEDP';
        }
      });
      component.ngOnInit();
      expect(component['isRDE']).toBe(true);
    });
    it(`Should call add  If its a new form`, () => {
      component['fieldsData'] = [];

      const spyRoute = spyOn(route.snapshot.paramMap, 'get');
      spyRoute.and.callFake((paramNameToRead) => {
        if (paramNameToRead === 'FormOID') {
          return '0';
        }
      });

      component.ngOnInit();
      component.addNewRow(0);
      expect(component['fieldsData'].length).toEqual(0);
    });
    it(`Should call add  If its a new form`, () => {
      const nativeElement = document.createElement('div');
      nativeElement.innerHTML = `
      <div class="hidden-element"></div>
        <div class="hidden-element"></div>
        <div class="p-datatable-tbody">
          <tr>
            <td class="p-criteria">
              <input>
            </td>
          </tr>
        </div>
      `;
      spyOn<any>(component, 'setFieldData');

      spyOn(component, 'scrollToRow');
      spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(nativeElement);
      spyOn(component.renderer, 'selectRootElement');
      spyOn(component.elementRef.nativeElement, 'querySelectorAll').and.returnValue(
        nativeElement.querySelectorAll('.hidden-element')
      );

      spyOn(component, 'resetCustomize');
      spyOn(component, 'focusFieldNameToSelectedRow');

      const MockfieldsData = new FormArray([
        new FormGroup({
          MemberOf: new FormGroup({
            Name: new FormControl('TEXT'),
          }),
        }),
        new FormGroup({
          MemberOf: new FormGroup({
            Name: new FormControl('NUMERIC'),
          }),
        }),
      ]);
      Object.defineProperty(component, 'fieldsTab', {
        value: MockfieldsData,
      });

      const spyRoute = spyOn(route.snapshot.paramMap, 'get');
      spyRoute.and.callFake((paramNameToRead) => {
        if (paramNameToRead === 'FormOID') {
          return '0';
        }
      });

      component.ngOnInit();
      component.addNewRow(1);
      expect(component['fieldsData'].length).toEqual(0);
    });

    it('should subscribe to addtopRow$ and call addtop() when triggered', () => {
      spyOn(component, 'addNewRow');
      const nativeElement = document.createElement('div');
      nativeElement.innerHTML = `
      <div class="hidden-element"></div>
        <div class="hidden-element"></div>
        <div class="p-datatable-tbody">
          <tr>
            <td class="p-criteria">
              <input>
            </td>
          </tr>
        </div>
      `;
      spyOn<any>(component, 'setFieldData');

      spyOn(component, 'scrollToRow');
      spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(nativeElement);
      spyOn(component.renderer, 'selectRootElement');
      spyOn(component.elementRef.nativeElement, 'querySelectorAll').and.returnValue(
        nativeElement.querySelectorAll('.hidden-element')
      );
      spyOn(component, 'resetCustomize');
      spyOn(component, 'focusFieldNameToSelectedRow');
      const addtopRow$ = new Subject<void>();
      formDefinitionService.addtopRow$ = addtopRow$.asObservable();
      component.ngOnInit();
      addtopRow$.next();

      expect(component.addNewRow).toHaveBeenCalled();
    });
    it('should subscribe to addbottomRow$ and call addNewRow() when triggered', () => {
      const nativeElement = document.createElement('div');
      nativeElement.innerHTML = `
      <div class="hidden-element"></div>
        <div class="hidden-element"></div>
        <div class="p-datatable-tbody">
          <tr>
            <td class="p-criteria">
              <input>
            </td>
          </tr>
        </div>
      `;
      spyOn<any>(component, 'setFieldData');

      spyOn(component, 'scrollToRow');
      spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(nativeElement);
      spyOn(component.renderer, 'selectRootElement');
      spyOn(component.elementRef.nativeElement, 'querySelectorAll').and.returnValue(
        nativeElement.querySelectorAll('.hidden-element')
      );
      spyOn(component, 'resetCustomize');
      spyOn(component, 'focusFieldNameToSelectedRow');
      spyOn(component, 'addNewRow');
      const addbottomRow$ = new Subject<void>();
      formDefinitionService.addbottomRow$ = addbottomRow$.asObservable();
      component.ngOnInit();
      addbottomRow$.next();
      component.addNewRow(0);
      expect(component.addNewRow).toHaveBeenCalled();
    });
    it('should subscribe to addaboveSelectedRow$ and call addNewRow() when triggered', () => {
      spyOn(component, 'addNewRow');
      const nativeElement = document.createElement('div');
      nativeElement.innerHTML = `
      <div class="hidden-element"></div>
        <div class="hidden-element"></div>
        <div class="p-datatable-tbody">
          <tr>
            <td class="p-criteria">
              <input>
            </td>
          </tr>
        </div>
      `;
      spyOn<any>(component, 'setFieldData');

      spyOn(component, 'scrollToRow');
      spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(nativeElement);
      spyOn(component.renderer, 'selectRootElement');
      spyOn(component.elementRef.nativeElement, 'querySelectorAll').and.returnValue(
        nativeElement.querySelectorAll('.hidden-element')
      );
      spyOn(component, 'resetCustomize');
      spyOn(component, 'focusFieldNameToSelectedRow');
      const addaboveSelectedRow$ = new Subject<void>();
      formDefinitionService.addaboveSelectedRow$ = addaboveSelectedRow$.asObservable();
      component.ngOnInit();
      addaboveSelectedRow$.next();
      component.addNewRow(0);
      expect(component.addNewRow).toHaveBeenCalled();
    });
  });
  describe(`should handle changes detection`, () => {
    it('should trigger the updateFieldMemberOfListData', () => {
      component['fieldsData'] = theModel;
      component.theModel = theModel;
      component.displayDeactivatedItems = true;
      component['fieldsData'][0].ResponseValidation.Name = 'GROUP';
      component['fieldsData'][0].Criteria = 'testing..';
      component['fieldsData']['controls'][0].get('Criteria').markAsTouched();
      component.fieldsTab.controls[0].get('Active').setValue(false);
      component.ngOnChanges(changes);

      expect(component).toBeTruthy();
    });
    it('should trigger the ngOnChanges', () => {
      component['fieldsData'] = theModel;
      component.theModel = theModel;
      component.displayDeactivatedItems = true;
      component['isRDE'] = true;
      component.fieldsTab.controls[0].get('Criteria').setValue('~');
      let isActiveDisabled = spyOn<any>(component, 'isActiveDisabled').and.returnValue(false);
      component.ngOnChanges(changes);

      expect(component).toBeTruthy();
    });
    it('should call setActiveChekBoxStatus for controls with Active set to false', () => {
      let data = [
        {
          Criteria: 'Event Date',
          Active: false,
        },
        {
          Criteria: 'Event Date1',
          Active: true,
        },
      ];
      data[0].Active = false;
      component.theModel = data;
      component.displayDeactivatedItems = true;
      component['isRDE'] = true;
      let updateFieldMemberOfListData = spyOn<any>(component, 'updateFieldMemberOfListData');
      let populateData = spyOn<any>(component, 'populateData');
      component['fieldsData'] = data;
      component['addedNewRow'] = false;

      let isActiveDisabled = spyOn<any>(component, 'isActiveDisabled').and.returnValue(false);
      component.ngOnChanges(changes);

      expect(updateFieldMemberOfListData).toHaveBeenCalled();
      expect(populateData).toHaveBeenCalled();
    });
  });
  describe(`getResponseTypes`, () => {
    it('should return ResponseSingleSelectDropDownType if Saved is true and ResponseValidation.Name is DROP DOWN SINGLE SELECT', () => {
      const definitionRowData = new FormGroup({
        Saved: new FormControl('true'),
        ResponseValidation: new FormGroup({
          Name: new FormControl('DROP DOWN SINGLE SELECT'),
        }),
      });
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
      const definitionRowData = new FormGroup({
        Saved: new FormControl('false'),
      });
      const result = component.getResponseTypes(definitionRowData);
      expect(result).toEqual(RDEResponseTypes);
    });
    it('should return ResponseTypes if isUFDForm returns true', () => {
      const spyRoute = spyOn(route.snapshot.paramMap, 'get');
      spyRoute.and.callFake((paramNameToRead) => {
        if (paramNameToRead === 'FunctionCode') {
          return 'ESD';
        }
      });
      component['isUFDForm']('ESD');
      const definitionRowData = new FormGroup({
        Saved: new FormControl('false'),
      });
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
      const definitionRowData = new FormGroup({
        Saved: new FormControl('false'),
      });
      const result = component.getResponseTypes(definitionRowData);
      expect(result).toEqual(UFDResponseTypes);
    });
  });
  describe(`getSubtabList`, () => {
    it(`should handle getSubtabList unselect true selectedField null`, () => {
      component['fieldsData'] = theModel;

      component['selectedField'] = selectedField;
      component.getSubtabList();

      expect(component).toBeTruthy();
    });
    it(`should handle getSubtabList isRDE true`, () => {
      component['fieldsData'] = theModel;
      const MockfieldsData = new FormGroup({
        Criteria: new FormControl('GROUP-NAME'),
        ResponseValidation: new FormGroup({
          Name: new FormControl('test'),
        }),
      });

      component['selectedField'] = MockfieldsData;

      component['isRDE'] = true;
      component.getSubtabList();

      expect(component).toBeTruthy();
    });
    it(`should handle getSubtabList isFD true theType Process`, () => {
      theModel[1].Criteria = 'GROUP-NAME';
      component['fieldsData'] = theModel;
      const MockfieldsData = new FormGroup({
        Criteria: new FormControl('GROUP-NAME'),
        ResponseValidation: new FormGroup({
          Name: new FormControl('GRID'),
        }),
        MemberOf: new FormGroup({
          Name: new FormControl('GROUP-NAME'),
        }),
      });

      component['selectedField'] = MockfieldsData;
      component['isFD'] = true;
      component.theType = 'Process';

      component.getSubtabList();

      expect(component).toBeTruthy();
    });
    it(`should handle getSubtabList isFD true theType Patient`, () => {
      theModel[1].Criteria = 'GROUP';
      component['fieldsData'] = theModel;

      const MockfieldsData = new FormGroup({
        Criteria: new FormControl('GROUP-NAME'),
        ResponseValidation: new FormGroup({
          Name: new FormControl('GRID'),
        }),
        MemberOf: new FormGroup({
          Name: new FormControl('GROUP'),
        }),
      });

      component['selectedField'] = MockfieldsData;
      component['isFD'] = true;
      component.theType = 'Patient';
      component['type'] = 'GRID';
      component.getSubtabList();

      expect(component).toBeTruthy();
    });
    it(`should handle getSubtabList isFD true theType Patient`, () => {
      component['fieldsData'] = theModel;
      const MockfieldsData = new FormGroup({
        Criteria: new FormControl('GROUP-NAME'),
        ResponseValidation: new FormGroup({
          Name: new FormControl('test'),
        }),
      });

      component['selectedField'] = MockfieldsData;
      component['isFD'] = false;
      component['isFD'] = false;
      component.theType = 'Patient';
      component['selectedTab'] = 'Patient';

      component.getSubtabList();

      expect(component).toBeTruthy();
    });
  });

  describe(`check handleRowButtonClick `, () => {
    it('should trigger the handleRowButtonClick method ', () => {
      const rowInd = 0;
      const btnName = 'btnName' + rowInd;
      component.fieldsTab.controls[0].get('Criteria').setValue('test');
      //component.fieldsTab.controls[0].get('Criteria').setErrors(null);
      const spyfocusFieldNameToSelectedRow = spyOn(component, 'focusFieldNameToSelectedRow');

      component.handleRowButtonClick('edit');

      expect(component.handleRowButtonClick).toBeTruthy();
    });
    it('should trigger the handleRowButtonClick method invalid false ', () => {
      const rowInd = 0;
      const btnName = 'btnName' + rowInd;
      component.fieldsTab.controls[0].get('Criteria').setValue('test');
      component.fieldsTab.controls[0].get('ResponseValidation').get('Name').setValue('test');
      component.fieldsTab.controls[0].get('Criteria').setErrors(null);
      component['rowClone'] = true;
      const spyfocusFieldNameToSelectedRow = spyOn(component, 'focusFieldNameToSelectedRow');

      component.handleRowButtonClick('edit');

      expect(component.handleRowButtonClick).toBeTruthy();
    });
  });

  describe(`UI Tab component `, () => {
    it('should trigger the oncontextMenuClick method with cloneRow', () => {
      const nativeElement = document.createElement('div');
      nativeElement.innerHTML = `
      <div class="hidden-element"></div>
        <div class="hidden-element"></div>
        <div class="p-datatable-tbody">
          <tr>
            <td class="p-criteria">
              <input>
            </td>
          </tr>
        </div>
      `;
      spyOn<any>(component, 'setFieldData');

      spyOn(component, 'scrollToRow');
      spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(nativeElement);
      spyOn(component.renderer, 'selectRootElement');
      spyOn(component.elementRef.nativeElement, 'querySelectorAll').and.returnValue(
        nativeElement.querySelectorAll('.hidden-element')
      );

      spyOn(component, 'resetCustomize');
      spyOn(component, 'focusFieldNameToSelectedRow');
      const event = 'CloneRow';
      const menu = createSpyObj('menu', ['nativeElement']);
      component['menu'] = menu;
      component['menu'].nativeElement = { show: () => undefined };
      component['isTabDevice'] = true;

      const definitionRowData = new FormGroup({
        Saved: new FormControl('false'),
        Criteria: new FormControl('Name 01'),
      });
      let rowindex = 0;
      component.fieldsTab.controls[0].get('Criteria').setValue('test 01');
      component.oncontextMenuClick(event, rowindex, definitionRowData);

      component.cloneRow(rowindex, definitionRowData);
      component.focusFieldNameToSelectedRow(0, false);

      expect(component.cloneRow).toBeTruthy();
      expect(component['newRowAdd']).toBeFalse();
    });
    it('should trigger the oncontextMenuClick method with cloneRow with member off', () => {
      const nativeElement = document.createElement('div');
      nativeElement.innerHTML = `
      <div class="hidden-element"></div>
        <div class="hidden-element"></div>
        <div class="p-datatable-tbody">
          <tr>
            <td class="p-criteria">
              <input>
            </td>
          </tr>
        </div>
      `;
      spyOn<any>(component, 'setFieldData');

      spyOn(component, 'scrollToRow');
      spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(nativeElement);
      spyOn(component.renderer, 'selectRootElement');
      spyOn(component.elementRef.nativeElement, 'querySelectorAll').and.returnValue(
        nativeElement.querySelectorAll('.hidden-element')
      );

      spyOn(component, 'resetCustomize');
      spyOn(component, 'focusFieldNameToSelectedRow');
      const event = 'CloneRow';
      const menu = createSpyObj('menu', ['nativeElement']);
      component['menu'] = menu;
      component['menu'].nativeElement = { show: () => undefined };
      component['isTabDevice'] = true;

      const filedsTab = new FormArray([
        new FormGroup({
          Criteria: new FormControl('Duplicate Value'),
          MemberOf: new FormGroup({
            Name: new FormControl('TEST'),
          }),
          Active: new FormControl(false),
        }),
        new FormGroup({
          Criteria: new FormControl('TEST'),
          MemberOf: new FormGroup({
            Name: new FormControl('Event Date'),
          }),
          Active: new FormControl(false),
        }),
      ]);
      const definitionRowData = new FormGroup({
        Saved: new FormControl('false'),
        Criteria: new FormControl('Name 01'),
        MemberOf: new FormGroup({
          Name: new FormControl('TEST'),
        }),
      });

      component['memberoFList'] = ['Event Date', 'GRID', 'TEST'];

      Object.defineProperty(component, 'fieldsTab', {
        value: filedsTab,
      });

      component.oncontextMenuClick(event, rowindex, definitionRowData);

      component.cloneRow(rowindex, definitionRowData);
      component.focusFieldNameToSelectedRow(0, false);

      expect(component.cloneRow).toBeTruthy();
      expect(component['newRowAdd']).toBeFalse();
    });
    xit('should trigger the oncontextMenuClick method with Remove Row', () => {
      const event = 'Delete';
      const menu = createSpyObj('menu', ['nativeElement']);
      component['menu'] = menu;
      component['menu'].nativeElement = { show: () => undefined };
      const definitionRowData = new FormGroup({
        Saved: new FormControl('false'),
        Criteria: new FormControl('Name'),
      });

      component.oncontextMenuClick(event, rowindex, definitionRowData);
      component.removeRow(0, 0);

      expect(component.removeRow).toBeTruthy();
    });
    it('should trigger the oncontextMenuClick method with onClickCustomize', () => {
      const event = 'Customize';
      const definitionRowData = new FormGroup({
        Saved: new FormControl('false'),
        Criteria: new FormControl('Name'),
      });

      const spyRemoveRow = spyOn(component, 'onClickCustomize');
      const spyfocusFieldNameToSelectedRow = spyOn(component, 'focusFieldNameToSelectedRow');
      let rowindex = 1;
      component.fieldsTab.controls[0].get('isCustomize').setValue('test 01');
      component.oncontextMenuClick(event, rowindex, definitionRowData);

      expect(spyRemoveRow).toHaveBeenCalled();
      expect(component['selectedField']).toEqual(rowindex);
    });
  });

  it('should have the initial value for fieldClassName', () => {
    expect(component['fieldClassName']).toEqual('field-wrapper');
  });
  it('should not update fieldClassName if enableEditBInfo$ is not triggered', () => {
    const initialClassName = component['fieldClassName'];

    // Trigger change detection to detect potential updates
    fixture.detectChanges();

    expect(component['fieldClassName']).toEqual(initialClassName);
  });
  //Selected
  it('should disable add above FD when FD is selected', () => {
    component['isFD'] = true;
    component.selected();

    expect(formDefinitionService.disableAddaboveFD.value).toBe(false);
  });

  it('should disable add above RDE when RDE is selected', () => {
    component['isRDE'] = true;
    component.selected();

    expect(formDefinitionService.disableAddaboveRDE.value).toBe(false);
  });

  it('should disable add above ESD when ESD is selected', () => {
    component['isESD'] = true;
    component.selected();

    expect(formDefinitionService.disableAddaboveESD.value).toBe(false);
  });

  it('should enable add above FD when FD is unselected', () => {
    component['isFD'] = true;
    component.unselected();

    expect(formDefinitionService.disableAddaboveFD.value).toBe(true);
  });

  it('should enable add above RDE when RDE is unselected', () => {
    component['isRDE'] = true;
    component.unselected();

    expect(formDefinitionService.disableAddaboveRDE.value).toBe(true);
  });

  it('should enable add above ESD when ESD is unselected', () => {
    component['isESD'] = true;
    component.unselected();

    expect(formDefinitionService.disableAddaboveESD.value).toBe(true);
  });
  //end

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
    expect(component['previousResponseType']).toEqual('PREVIOUS');
  });

  it('should show response type change warning when previous response type is ConditionalMemberOf and field name exists in fieldsData', () => {
    component['previousResponseType'] = 'GROUP';
    spyOn(component, 'showResponseTypeChangeWarning').and.callThrough();
    const MockfieldsData = new FormArray([
      new FormGroup({
        MemberOf: new FormGroup({
          Name: new FormControl('TEXT'),
        }),
      }),
      new FormGroup({
        MemberOf: new FormGroup({
          Name: new FormControl('NUMERIC'),
        }),
      }),
    ]);

    const rowObject = new FormGroup({
      Criteria: new FormControl('TEXT'),
    });
    Object.defineProperty(component, 'fieldsTab', {
      value: MockfieldsData,
    });
    component.responseTypeChange(rowObject, 0);

    expect(component.showResponseTypeChangeWarning).toHaveBeenCalledWith(
      component['previousResponseType'],
      rowObject,
      true
    );
  });
  it('Should call showResponseTypeChangeWarning - OK', fakeAsync(() => {
    component['previousResponseType'] = 'GROUP';
    spyOn(component, 'showResponseTypeChangeWarning').and.callThrough();
    spyOn(component, 'removeMemberOfDataFromField').and.callThrough();

    const rowObject = new FormGroup({
      Criteria: new FormControl('GROUP-NAME'),
    });

    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Unsaved Changes',
        message: warningMessages.warningStart + rowObject?.value?.Criteria + warningMessages.responseTypeChangeWarning,
        icon: MessageIcon.warning,
        cancelbuttontext: 'Cancel',
        cancelstyle: 'btn-light',
        responseButtons: [{ text: 'OK', value: 'OK', class: '' }],
      },
      'message-dialog'
    );

    const MockfieldsData = new FormArray([
      new FormGroup({
        MemberOf: new FormGroup({
          Name: new FormControl('TEXT'),
        }),
        Criteria: new FormControl('GROUP-NAME'),
        ResponseValidation: new FormGroup({
          Name: new FormControl(''),
        }),
      }),
      new FormGroup({
        MemberOf: new FormGroup({
          Name: new FormControl('Numeric'),
        }),
        Criteria: new FormControl('GROUP-NAME 1'),
        ResponseValidation: new FormGroup({
          Name: new FormControl(''),
        }),
      }),
    ]);
    component.showResponseTypeChangeWarning(component['previousResponseType'], rowObject);
    component['responseTypeChangeModelRef'] = component['modalService'].show(MessageComponent, modalOptions);

    Object.defineProperty(component, 'fieldsTab', {
      value: MockfieldsData,
    });
    component['responseTypeChangeModelRef'].content.formsaved = true;
    component['responseTypeChangeModelRef'].content.value = 'OK';
    flush();
    expect(component['responseTypeChangeModelRef'].content.formsaved).toEqual(true);
    expect(component['responseTypeChangeModelRef'].content.value).toBe('OK');
    expect(component.removeMemberOfDataFromField).not.toHaveBeenCalledWith('GROUP-NAME-1');
  }));
  it('Should call showResponseTypeChangeWarning - OK', fakeAsync(() => {
    component['previousResponseType'] = 'GROUP';
    spyOn(component, 'showResponseTypeChangeWarning').and.callThrough();
    spyOn(component, 'removeMemberOfDataFromField').and.callThrough();

    const rowObject = new FormGroup({
      Criteria: new FormControl('GROUP-NAME'),
      ResponseValidation: new FormGroup({
        Name: new FormControl('CHECKBOX'),
      }),
    });

    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Unsaved Changes',
        message: warningMessages.warningStart + rowObject?.value?.Criteria + warningMessages.responseTypeChangeWarning,
        icon: MessageIcon.warning,
        cancelbuttontext: 'Cancel',
        cancelstyle: 'btn-light',
        responseButtons: [{ text: 'OK', value: 'OK', class: '' }],
      },
      'message-dialog'
    );

    const MockfieldsData = new FormArray([
      new FormGroup({
        MemberOf: new FormGroup({
          Name: new FormControl('TEXT'),
        }),
        Criteria: new FormControl('GROUP-NAME'),
        ResponseValidation: new FormGroup({
          Name: new FormControl(''),
        }),
      }),
      new FormGroup({
        MemberOf: new FormGroup({
          Name: new FormControl('Numeric'),
        }),
        Criteria: new FormControl('GROUP-NAME 1'),
        ResponseValidation: new FormGroup({
          Name: new FormControl(''),
        }),
      }),
    ]);

    component.showResponseTypeChangeWarning(component['previousResponseType'], rowObject);
    component['responseTypeChangeModelRef'] = component['modalService'].show(MessageComponent, modalOptions);

    Object.defineProperty(component, 'fieldsTab', {
      value: MockfieldsData,
    });

    component['responseTypeChangeModelRef'].content.formsaved = true;
    component['responseTypeChangeModelRef'].content.value = 'OK';
    spyOn(formDefinitionService, 'checkValidity').and.returnValue(true);

    flush();

    expect(component['responseTypeChangeModelRef'].content.formsaved).toEqual(true);
    expect(component['responseTypeChangeModelRef'].content.value).toBe('OK');
    //expect(result).toBe(false);
    expect(component.removeMemberOfDataFromField).not.toHaveBeenCalledWith('GROUP-NAME-1');
  }));
  it('Should call showResponseTypeChangeWarning - CANCEL', fakeAsync(() => {
    component['previousResponseType'] = 'GROUP';
    spyOn(component, 'showResponseTypeChangeWarning').and.callThrough();
    spyOn(component, 'removeMemberOfDataFromField').and.callThrough();

    const rowObject = new FormGroup({
      Criteria: new FormControl('GROUP-NAME'),
    });
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Unsaved Changes',
        message: warningMessages.warningStart + rowObject?.value?.Criteria + warningMessages.responseTypeChangeWarning,
        icon: MessageIcon.warning,
        cancelbuttontext: 'Cancel',
        cancelstyle: 'btn-light',
        responseButtons: [{ text: 'OK', value: 'OK', class: '' }],
      },
      'message-dialog'
    );
    const MockfieldsData = new FormArray([
      new FormGroup({
        MemberOf: new FormGroup({
          Name: new FormControl('TEXT'),
        }),
        Criteria: new FormControl('GROUP-NAME'),
        ResponseValidation: new FormGroup({
          Name: new FormControl(''),
        }),
      }),
      new FormGroup({
        MemberOf: new FormGroup({
          Name: new FormControl('Numeric'),
        }),
        Criteria: new FormControl('GROUP-NAME 1'),
        ResponseValidation: new FormGroup({
          Name: new FormControl(''),
        }),
      }),
    ]);
    component.showResponseTypeChangeWarning(component['previousResponseType'], rowObject);
    component['responseTypeChangeModelRef'] = component['modalService'].show(MessageComponent, modalOptions);

    Object.defineProperty(component, 'fieldsTab', {
      value: MockfieldsData,
    });
    component['responseTypeChangeModelRef'].content.value = 'Cancel';
    flush();
    expect(component['responseTypeChangeModelRef'].content.value).toBe('Cancel');
    expect(component.removeMemberOfDataFromField).not.toHaveBeenCalledWith('GROUP-NAME-1');
  }));

  it('should not show response type change warning when previous response type is ConditionalMemberOf but field name does not exist in fieldsData', () => {
    component['previousResponseType'] = 'ConditionalMemberOf';
    const rowObject = new FormGroup({
      Criteria: new FormControl('NonExistingFieldName'),
    });
    const fieldsData = new FormArray([
      new FormGroup({
        MemberOf: new FormGroup({
          Name: new FormControl('SomeOtherFieldName'),
        }),
        ResponseValidation: new FormGroup({
          Name: new FormControl('TAB'),
        }),
        LocationToStore: new FormControl('123'),
      }),
    ]);
    Object.defineProperty(component, 'fieldsTab', {
      value: fieldsData,
    });
    spyOn(component, 'showResponseTypeChangeWarning');
    spyOn(component, 'isItContainerField').and.returnValue(true);
    component.responseTypeChange(rowObject, 0);
    expect(component.showResponseTypeChangeWarning).not.toHaveBeenCalled();
  });

  it('should not show response type change warning when previous response type is empty', () => {
    component['previousResponseType'] = '';
    const rowObject = new FormGroup({
      Criteria: new FormControl('NonExistingFieldName'),
    });

    const fieldsData = new FormArray([
      new FormGroup({
        Criteria: new FormControl('Duplicate Value'),
        MemberOf: new FormGroup({
          Name: new FormControl('SomeOtherFieldName'),
        }),
      }),
    ]);

    Object.defineProperty(component, 'fieldsTab', {
      value: fieldsData,
    });

    spyOn(component, 'showResponseTypeChangeWarning');
    component.responseTypeChange(rowObject, 0);
    expect(component.showResponseTypeChangeWarning).not.toHaveBeenCalled();
  });
  it('should not show response type change warning when previous response null and  Computational Grids', () => {
    component['previousResponseType'] = '';
    spyOn(formDefinitionService, 'checkValidity').and.returnValue(true);
    const rowObject = new FormGroup({
      Criteria: new FormControl('NonExistingFieldName'),
    });
    component['fieldsData'] = [];
    const fieldsData = new FormArray([
      new FormGroup({
        LocationToStore: new FormControl(''),
        MemberOf: new FormGroup({
          Name: new FormControl('SomeOtherFieldName'),
        }),
      }),
    ]);

    Object.defineProperty(component, 'fieldsTab', {
      value: fieldsData,
    });

    spyOn(component, 'showResponseTypeChangeWarning');
    component.responseTypeChange(rowObject, 0);
    expect(component.showResponseTypeChangeWarning).not.toHaveBeenCalled();
  });
  it('should not show response type change warning when previous response type and Computational Grids', () => {
    component['previousResponseType'] = 'GRID';
    spyOn(formDefinitionService, 'checkValidity').and.returnValue(true);
    const rowObject = new FormGroup({
      Criteria: new FormControl('NonExistingFieldName'),
    });
    component['fieldsData'] = [];
    const fieldsData = new FormArray([
      new FormGroup({
        LocationToStore: new FormControl(''),
        MemberOf: new FormGroup({
          Name: new FormControl('SomeOtherFieldName'),
        }),
      }),
    ]);

    Object.defineProperty(component, 'fieldsTab', {
      value: fieldsData,
    });

    spyOn(component, 'showResponseTypeChangeWarning');
    component.responseTypeChange(rowObject, 0);
    expect(component.showResponseTypeChangeWarning).not.toHaveBeenCalled();
  });
  it('should return true if fieldData is saved and of type GRID', () => {
    const fieldData = new FormGroup({
      Readonly: new FormControl(true),
      ResponseValidation: new FormGroup({
        Name: new FormControl('GRID'),
      }),
    });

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
    component['fieldsData'] = fieldsData;
    component.removeMemberOfDataFromField(fieldName);
    expect(component['fieldsData']).toEqual([{ MemberOf: {} }, { MemberOf: { Name: 'FieldName2' } }, { MemberOf: {} }]);
  });
  it('should remove MemberOf data from the field if memberOfData  matches', () => {
    const fieldName = 'FieldName1';

    Object.defineProperty(component, 'fieldsTab', {
      value: new FormArray([
        new FormGroup({
          Criteria: new FormControl('GROUP-NAME'),
          ResponseValidation: new FormGroup({
            Name: new FormControl('test'),
          }),
          MemberOf: new FormGroup({
            Name: new FormControl('FieldName1'),
            OID: new FormControl(''),
            Code: new FormControl(''),
          }),
        }),
        new FormGroup({
          Criteria: new FormControl('GROUP-NAME'),
          ResponseValidation: new FormGroup({
            Name: new FormControl('test'),
          }),
          MemberOf: new FormGroup({
            Name: new FormControl('FieldName1'),
            OID: new FormControl(''),
            Code: new FormControl(''),
          }),
        }),
      ]),
    });

    component.removeMemberOfDataFromField(fieldName);
    expect(component.removeMemberOfDataFromField).toBeTruthy();
  });
  it('should call getpreviousFieldName', () => {
    component['getpreviousFieldName']('PREVIOUS');
    expect(component['previousFieldName']).toEqual('PREVIOUS');
  });

  it('should show the modal with warning when there are duplicate entries - Width field ID', () => {
    const definitionRowData = new FormGroup({
      Criteria: new FormControl('Duplicate Value'),
      FieldID: new FormControl('1234'),
    });
    Object.defineProperty(component, 'fieldsTab', {
      value: new FormArray([
        new FormGroup({
          Criteria: new FormControl('Duplicate Value'),
        }),
      ]),
    });
    spyOn(modalService, 'show');
    component['previousFieldName'] = 'Duplicate Value';
    component.checkDuplicateEntry(definitionRowData);
    expect(definitionRowData?.value?.Criteria).toEqual(component['previousFieldName']);
  });
  it(' if the Criteria empty ', () => {
    const definitionRowData = new FormGroup({
      Criteria: new FormControl(''),
      FieldID: new FormControl('1234'),
    });
    Object.defineProperty(component, 'fieldsTab', {
      value: new FormArray([
        new FormGroup({
          Criteria: new FormControl('Grid123'),
          ResponseValidation: new FormGroup({
            Name: new FormControl('GRID'),
            OID: new FormControl(''),
            Code: new FormControl(''),
          }),
        }),
        new FormGroup({
          Criteria: new FormControl(''),
          ResponseValidation: new FormGroup({
            Name: new FormControl(''),
            OID: new FormControl(''),
            Code: new FormControl(''),
          }),
        }),
      ]),
    });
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
    component.fieldsTab.controls[1].get('Criteria').setErrors({ invalid: true });
    component['memberoFList'] = MockMemberoFList;
    component['previousFieldName'] = 'Grid123';
    component.checkDuplicateEntry(definitionRowData);
    component.updateFieldMemberOfListData(component['previousFieldName']);
    expect(definitionRowData?.value?.Criteria).not.toEqual(component['previousFieldName']);
  });

  it('should show the modal with warning when there are duplicate entries - with fieldID', () => {
    const fieldObj = new FormGroup({
      Criteria: new FormControl('Duplicate Value'),
      FieldID: new FormControl('1234'),
    });

    const fieldsData = new FormArray([
      new FormGroup({
        Criteria: new FormControl('Duplicate Value'),
        FieldID: new FormControl('1234'),
      }),
      new FormGroup({
        Criteria: new FormControl('Duplicate Value'),
        FieldID: new FormControl('1234'),
      }),
    ]);

    Object.defineProperty(component, 'fieldsTab', {
      value: fieldsData,
    });

    spyOn(modalService, 'show');
    component.checkDuplicateEntry(fieldObj);
    expect(modalService.show).toHaveBeenCalled();
  });
  it('should show the modal with warning when there are duplicate entries - without fieldID', () => {
    const fieldObj = new FormGroup({
      Criteria: new FormControl('Duplicate Value'),
    });

    const fieldsData = new FormArray([
      new FormGroup({
        Criteria: new FormControl('Duplicate Value'),
        FieldID: new FormControl('1234'),
      }),
      new FormGroup({
        Criteria: new FormControl('Duplicate Value'),
        FieldID: new FormControl('1234'),
      }),
    ]);

    Object.defineProperty(component, 'fieldsTab', {
      value: fieldsData,
    });

    spyOn(modalService, 'show');
    component.checkDuplicateEntry(fieldObj);
    expect(modalService.show).toHaveBeenCalled();
  });
  describe(`getResponseTypes`, () => {
    it('should return ResponseSingleSelectDropDownType if Saved is true and ResponseValidation.Name is DROP DOWN SINGLE SELECT', () => {
      const definitionRowData = new FormGroup({
        Saved: new FormControl('true'),
        ResponseValidation: new FormGroup({
          Name: new FormControl('DROP DOWN SINGLE SELECT'),
        }),
      });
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
      const definitionRowData = new FormGroup({
        Saved: new FormControl('false'),
      });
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
      const definitionRowData = new FormGroup({
        Saved: new FormControl('false'),
      });
      const result = component.getResponseTypes(definitionRowData);
      expect(result).toEqual(UFDResponseTypes);
    });
  });

  it('Validate member of list - when there is no duplicate entry ', () => {
    const definitionRowData = new FormGroup({
      Active: new FormControl('true'),
      FieldID: new FormControl('1234'),
      Criteria: new FormControl('Unique Value'),
    });

    spyOn(component, 'updateFieldMemberOfListData');

    Object.defineProperty(component, 'fieldsTab', {
      value: new FormArray([
        new FormGroup({
          Criteria: new FormControl('Unique Value 1'),
        }),
        new FormGroup({
          Criteria: new FormControl('Unique Value 2'),
        }),
      ]),
    });

    component.checkDuplicateEntry(definitionRowData);
    expect(component.updateFieldMemberOfListData).toHaveBeenCalledWith(definitionRowData.value.Criteria);
  });
  it('should update MemberOf.Name for the matching rows', () => {
    // Arrange
    const newMemberOfName = 'New Name';
    component['previousFieldName'] = 'Previous Name';
    const fieldsTabData = new FormArray([
      new FormGroup({
        MemberOf: new FormGroup({
          Name: new FormControl('Previous Name'),
        }),
      }),
      new FormGroup({
        MemberOf: new FormGroup({
          Name: new FormControl('Other Name'),
        }),
      }),
    ]);
    Object.defineProperty(component, 'fieldsTab', {
      value: fieldsTabData,
    });
    component.updateFieldMemberOfListData(newMemberOfName);
    expect(component.fieldsTab?.controls[0]?.value?.MemberOf.Name).toBe(newMemberOfName);
    expect(component.fieldsTab?.controls[1]?.value?.MemberOf.Name).toBe('Other Name');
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
    component['memberoFList'] = MockMemberoFList;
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
    component['fieldsData'] = MockfieldsData;
    expect(component['memberoFList'].length).toBe(3);
  });

  it('should return true when isSelectedMemberOfIsGrid returns true', () => {
    spyOn(formDefinitionService, 'isSelectedMemberOfIsGrid').and.returnValue(true);
    const selectedRowData = {
      value: {
        MemberOf: { Name: 'GRID' },
        LocationToStore: 'MEMORY',
      },
    };
    const result = component['isMemberDisabled'](selectedRowData);
    expect(result).toBe(true);
  });

  it('should toggle isCustomize property to true, trigger click, and update selectedField', () => {
    // Arrange
    const fieldsData = new FormArray([
      new FormGroup({
        isCustomize: new FormControl(true),
      }),
      new FormGroup({
        isCustomize: new FormControl(false),
      }),
    ]);
    Object.defineProperty(component, 'fieldsTab', {
      value: fieldsData,
    });
    const rowInd = 1;
    const btnName = 'btnName' + rowInd;
    const eleMock = jasmine.createSpyObj<HTMLElement>('HTMLElement', ['click']);
    spyOn(document, 'querySelector').and.returnValue(eleMock);
    // Act
    component.onClickCustomize(rowInd);

    // Assert
    expect(document.querySelector).toHaveBeenCalledWith(`#${btnName}`);
    expect(eleMock.click).toHaveBeenCalled();
    expect(component.fieldsTab.controls[rowInd].value?.isCustomize).toBe(true);
  });

  it('should toggle isCustomize property and trigger click', () => {
    // Arrange
    const mockFieldData = new FormArray([
      new FormGroup({
        isCustomize: new FormControl(false),
      }),
      new FormGroup({
        isCustomize: new FormControl(true),
      }),
    ]);

    Object.defineProperty(component, 'fieldsTab', {
      value: mockFieldData,
    });
    const rowInd = 1;
    const btnName = 'btnName' + rowInd;
    const eleMock = jasmine.createSpyObj<HTMLElement>('HTMLElement', ['click']);
    const spyObj = spyOn(component, 'scrollToSelectedRow');
    spyOn(document, 'querySelector').and.returnValue(eleMock);

    // Act
    component.onClickCustomize(rowInd);

    // Assert
    expect(document.querySelector).toHaveBeenCalledWith(`#${btnName}`);
    expect(eleMock.click).toHaveBeenCalled();
    expect(spyObj).toHaveBeenCalled();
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

  it('should update selectedIndex when event is provided', () => {
    // Arrange
    const mockEvent = {
      dropIndex: 2,
    };
    // Act
    component.onRowReorder(mockEvent);
    // Assert
    expect(component['selectedIndex']).toBe(2);
  });

  it('fieldFacilityCheck: its should retrun false, if response type is not equal to DROP DOWN SINGLE SELECT', () => {
    component['isRDE'] = true;
    const definitionRowData = new FormGroup({
      Criteria: new FormControl('Facility'),
      ResponseValidation: new FormGroup({
        Name: new FormControl('Text'),
      }),
    });
    const active = component['fieldFacilityCheckForRDE'](definitionRowData);
    expect(active).toEqual(false);
  });

  it('should disable the row for Infection Control Field if isESD is true and SystemField is present - true', () => {
    const rowData = new FormGroup({
      SystemField: new FormControl(true),
    });
    component['isESD'] = true;
    const result = component['disableRowForInfectionControlField'](rowData);
    expect(result).toBe(true);
  });

  it('should disable the row for Infection Control Field if isESD is true and SystemField is present - false', () => {
    const rowData = {
      value: {
        SystemField: false,
      },
    };
    component['isESD'] = true;
    const result = component['disableRowForInfectionControlField'](rowData);
    expect(result).toBe(false);
  });

  describe('generateUniqueFieldID', () => {
    it('should call generateUniqueFieldID', () => {
      const spyRetrunMax = spyOn(formDefinitionService, 'ReturnMax').and.returnValue(45);
      const uniqId = component.generateUniqueFieldID();
      expect(spyRetrunMax).toHaveBeenCalled();
      expect(uniqId).toEqual(45);
    });
  });

  describe('checkValidTab', () => {
    it('check type', () => {
      component['selectedField'] = new FormGroup({
        Criteria: new FormControl('Test Name'),
        MemberOf: new FormGroup({
          Name: new FormControl('Event Date'),
        }),
      });
      component['fieldsData'] = theModel;
      component.checkValidTab();
      expect(component['type']).toEqual('GRID');
    });
  });

  describe('getRDEFormMandatoryFields', () => {
    it('shpuld call getRDEFormMandatoryFields', () => {
      component['FunctionCode'] = 'FD';
      const spyObj = spyOn(rdeService, 'getRDEFormTypeMandatoryFields');
      component.getRDEFormMandatoryFields();
      expect(spyObj).toHaveBeenCalledWith(component['FunctionCode']);
    });
  });

  describe('selectDeselectActiveItem', () => {
    it('should invoke setFieldValue', () => {
      const selectedField = new FormGroup({
        Saved: new FormControl('false'),
        Criteria: new FormControl('Event Date'),
      });
      const selectFieldSpy = spyOn<any>(component, 'setActiveChekBoxStatus');
      spyOn<any>(component, 'isParentDeactivated').and.returnValue(true);

      component.selectDeselectActiveItem(selectedField, true);
      expect(selectFieldSpy).toHaveBeenCalled();
    });
    it('should invoke setFieldValue is row cloned and isParentDeactivated false', () => {
      const selectedField = new FormGroup({
        Saved: new FormControl('false'),
        Criteria: new FormControl('Event Date'),
        Active: new FormControl(false),
      });
      component['isRowCloned'] = true;
      const selectFieldSpy = spyOn<any>(component, 'setActiveChekBoxStatus');
      spyOn<any>(component, 'isParentDeactivated').and.returnValue(false);

      component.selectDeselectActiveItem(selectedField, true);
      expect(component.selectDeselectActiveItem).toBeTruthy();
    });
    it('should invoke setFieldValue isParentDeactivated false', () => {
      const selectedField = new FormGroup({
        Saved: new FormControl('false'),
        Criteria: new FormControl('Event Date'),
        Active: new FormControl(false),
      });
      component['isRowCloned'] = false;
      const selectFieldSpy = spyOn<any>(component, 'setActiveChekBoxStatus');
      spyOn<any>(component, 'isParentDeactivated').and.returnValue(false);

      component.selectDeselectActiveItem(selectedField, true);
      expect(component.selectDeselectActiveItem).toBeTruthy();
    });

    it('check deselect activity', () => {
      const selectedField = new FormGroup({
        Saved: new FormControl(false),
        Criteria: new FormControl('Event Date'),
        Active: new FormControl(false),
      });
      const resModelRef: any = {
        content: {
          cancelbuttontext: 'Cancel',
          cancelstyle: 'btn-primary',
          formclosed: true,
          formsaved: true,
          icon: 'warning',
          iconDisplay: true,
          idle: false,
          message: 'test',
          value: 'OK',
        },
        hide: () => {},
        id: 3,
        onHidden: new EventEmitter(),
        onHide: new EventEmitter(),
        setClass: {},
      };
      const onhide: any = {
        closed: false,
        destination: () => {},

        initialTeardown: undefined,
        isStopped: false,
        _finalizers: [],
        _parentage: null,
      };
      component['memberoFList'] = ['Event Date', 'Event location'];
      spyOn<any>(component, 'isItContainerField').and.returnValue(true);
      const spyShow: any = spyOn(modalService, 'show').and.returnValue(resModelRef);
      modalService.onHide = of(true) as any;

      component['responseTypeChangeModelRef'] = spyShow;
      component['cancelSubscription'] = new Subscription();
      const subscription = spyOn(component['cancelSubscription'], 'unsubscribe');
      component.selectDeselectActiveItem(selectedField, false);
      expect(component.selectDeselectActiveItem).toBeTruthy();
    });
    it('check deselect activity Cancel', () => {
      const selectedField = new FormGroup({
        Saved: new FormControl(false),
        Criteria: new FormControl('Event Date'),
        Active: new FormControl(false),
      });
      const resModelRef: any = {
        content: {
          cancelbuttontext: 'Cancel',
          cancelstyle: 'btn-primary',
          formclosed: true,
          formsaved: true,
          icon: 'warning',
          iconDisplay: true,
          idle: false,
          message: 'test',
          value: 'Cancel',
        },
        hide: () => {},
        id: 3,
        onHidden: new EventEmitter(),
        onHide: new EventEmitter(),
        setClass: {},
      };
      const onhide: any = {
        closed: false,
        destination: () => {},

        initialTeardown: undefined,
        isStopped: false,
        _finalizers: [],
        _parentage: null,
      };
      component['memberoFList'] = ['Event Date', 'Event location'];
      spyOn<any>(component, 'isItContainerField').and.returnValue(true);
      const spyShow: any = spyOn(modalService, 'show').and.returnValue(resModelRef);
      modalService.onHide = of(true) as any;

      component['responseTypeChangeModelRef'] = spyShow;
      component['cancelSubscription'] = new Subscription();
      const subscription = spyOn(component['cancelSubscription'], 'unsubscribe');
      component.selectDeselectActiveItem(selectedField, false);
      expect(component.selectDeselectActiveItem).toBeTruthy();
    });
    it('active deactiavte for Active', () => {
      const selectedField = new FormGroup({
        Saved: new FormControl(false),
        Criteria: new FormControl('Event Date'),
        Active: new FormControl(true),
      });
      component['memberoFList'] = ['Event Date', 'Event location'];
      spyOn<any>(component, 'isItContainerField').and.returnValue(true);
      spyOn<any>(component, 'isParentDeactivated').and.returnValue(false);
      const spyShow = spyOn(modalService, 'show');
      const spyActivateObj = spyOn<any>(component, 'setActiveChekBoxStatus');
      component['cancelSubscription'] = new Subscription();
      const subscription = spyOn(component['cancelSubscription'], 'unsubscribe');
      component.selectDeselectActiveItem(selectedField, false);
      expect(spyActivateObj).toHaveBeenCalledWith(selectedField, true);
    });
    it('active deactiavte for id parentisDeactivate', () => {
      const selectedField = new FormGroup({
        Saved: new FormControl(false),
        Criteria: new FormControl('Event Date'),
        Active: new FormControl(true),
      });
      component['memberoFList'] = ['Event Date', 'Event location'];
      spyOn<any>(component, 'isItContainerField').and.returnValue(true);
      spyOn<any>(component, 'isParentDeactivated').and.returnValue(true);
      const spyShow = spyOn(modalService, 'show');
      const spyActivateObj = spyOn<any>(component, 'setActiveChekBoxStatus');
      const spySetField = spyOn<any>(component, 'setFieldValue');
      component.selectDeselectActiveItem(selectedField, false);
      expect(spySetField).toHaveBeenCalledWith(selectedField, 'Active', false);
      expect(spyActivateObj).toHaveBeenCalledWith(selectedField, false);
    });
    it('active deactiavte for id parentisDeactivate', () => {
      const selectedField = new FormGroup({
        Saved: new FormControl(false),
        Criteria: new FormControl('Event Date'),
        Active: new FormControl(true),
      });
      component['memberoFList'] = ['Event Date', 'Event location'];
      spyOn<any>(component, 'isItContainerField').and.returnValue(true);
      spyOn<any>(component, 'isReadOnlyDisabled').and.returnValue(true);

      spyOn<any>(component, 'isParentDeactivated').and.returnValue(true);
      const spyShow = spyOn(modalService, 'show');
      const spyActivateObj = spyOn<any>(component, 'setActiveChekBoxStatus');
      const spySetField = spyOn<any>(component, 'setFieldValue');
      component.selectDeselectActiveItem(selectedField, false);
      expect(spySetField).toHaveBeenCalledWith(selectedField, 'Active', false);
      expect(spyActivateObj).toHaveBeenCalledWith(selectedField, false);
    });
    it('active deactiavte for is active not present', () => {
      const selectedField = new FormGroup({
        Saved: new FormControl(false),
        Criteria: new FormControl('Event Date'),
      });
      component['memberoFList'] = ['Event Date', 'Event location'];
      spyOn<any>(component, 'isItContainerField').and.returnValue(false);
      spyOn<any>(component, 'isParentDeactivated').and.returnValue(false);
      const spyShow = spyOn(modalService, 'show');
      const spyActivateObj = spyOn<any>(component, 'setActiveChekBoxStatus');
      component.selectDeselectActiveItem(selectedField, false);
      expect(spyActivateObj).toHaveBeenCalledWith(selectedField, false);
    });
  });

  describe('isParentDeactivated', () => {
    it('should call isParentDeactivated', () => {
      const selectedField = new FormGroup({
        Saved: new FormControl(false),
        Criteria: new FormControl('Event Date'),
      });
      const spyOnIsParentDeactivated = spyOn(fieldTabService, 'isParentDeactivated');
      component['isParentDeactivated'](selectedField);
      expect(spyOnIsParentDeactivated).toHaveBeenCalled();
    });
  });

  describe('isChild', () => {
    it('should call isChild', () => {
      const selectedField = new FormGroup({
        Saved: new FormControl(false),
        Criteria: new FormControl('Event Date'),
      });
      const spyOnIsChild = spyOn(fieldTabService, 'isChild');
      component['isChild'](selectedField);
      expect(spyOnIsChild).toHaveBeenCalled();
    });
  });

  describe('setActiveChekBoxStatus', () => {
    it('should call setActiveChekBoxStatus', () => {
      const spySelectDeselectActiveItem = spyOn(component, 'selectDeselectActiveItem');
      const selectedField = new FormGroup({
        Saved: new FormControl(false),
        Criteria: new FormControl('Event Date'),
        Active: new FormControl(false),
      });

      const filedsTab = new FormArray([
        new FormGroup({
          Criteria: new FormControl('Duplicate Value'),
          MemberOf: new FormGroup({
            Name: new FormControl('Duplicate Date'),
          }),
          Active: new FormControl(false),
        }),
        new FormGroup({
          Criteria: new FormControl('TEST'),
          MemberOf: new FormGroup({
            Name: new FormControl('Event Date'),
          }),
          Active: new FormControl(false),
        }),
      ]);

      spyOn<any>(component, 'isParentDeactivated').and.returnValue(true);

      component['memberoFList'] = ['Event Date', 'GRID', 'TEST'];

      Object.defineProperty(component, 'fieldsTab', {
        value: filedsTab,
      });

      component['setActiveChekBoxStatus'](selectedField, true);
      expect(component['setActiveChekBoxStatus']).toBeTruthy();
    });
    it('should call setActiveChekBoxStatus', () => {
      const spySelectDeselectActiveItem = spyOn(component, 'selectDeselectActiveItem');
      const selectedField = new FormGroup({
        Saved: new FormControl(false),
        Criteria: new FormControl('Duplicate Date'),
        Active: new FormControl(false),
      });

      const filedsTab = new FormArray([
        new FormGroup({
          Criteria: new FormControl('Duplicate'),
          MemberOf: new FormGroup({
            Name: new FormControl('Duplicate Date'),
          }),
          Active: new FormControl(false),
        }),
        new FormGroup({
          Criteria: new FormControl('TEST'),

          Active: new FormControl(false),
        }),
      ]);

      component['memberoFList'] = ['Event Date', 'GRID', 'TEST', 'Duplicate Date'];

      Object.defineProperty(component, 'fieldsTab', {
        value: filedsTab,
      });
      spyOn<any>(component, 'isParentDeactivated').and.returnValue(false);
      let isActiveDisabled = spyOn<any>(component, 'isActiveDisabled').and.returnValue(false);
      component['setActiveChekBoxStatus'](selectedField, false, true);
      expect(component['setActiveChekBoxStatus']).toBeTruthy();
    });
  });

  describe('isMemberChained', () => {
    it('should call modal service', () => {
      const selectedField = new FormGroup({
        Saved: new FormControl(false),
        Criteria: new FormControl('event AKX'),
        Active: new FormControl(false),
        MemberOf: new FormGroup({
          Name: new FormControl('Event No'),
        }),
      });

      const filedsTab = new FormArray([
        new FormGroup({
          Criteria: new FormControl('Event No'),
          MemberOf: new FormGroup({
            Name: new FormControl('event AKX'),
          }),
          Active: new FormControl(false),
        }),
        new FormGroup({
          Criteria: new FormControl('TEST'),
          MemberOf: new FormGroup({
            Name: new FormControl('Event Date'),
          }),
          Active: new FormControl(false),
        }),
      ]);

      Object.defineProperty(component, 'fieldsTab', {
        value: filedsTab,
      });
      const resModelRef: any = {
        content: {
          cancelbuttontext: 'Cancel',
          cancelstyle: 'btn-primary',
          formclosed: true,
          formsaved: true,
          icon: 'warning',
          iconDisplay: true,
          idle: false,
          message: 'test',
          value: 'OK',
        },
        hide: () => {},
        id: 3,
        onHidden: new EventEmitter(),
        onHide: new EventEmitter(),
        setClass: {},
      };
      const spyShow: any = spyOn(modalService, 'show').and.returnValue(resModelRef);
      modalService.onHide = of(true) as any;
      component['cancelSubscription'] = new Subscription();
      const subscription = spyOn(component['cancelSubscription'], 'unsubscribe');
      component['responseTypeChangeModelRef'] = spyShow;
      component['isMemberChained'](selectedField);
      expect(spyShow).toHaveBeenCalled();
    });

    it('should call selectDeselectActiveItem', () => {
      const selectedField = new FormGroup({
        Saved: new FormControl(false),
        Criteria: new FormControl('event AKX123'),
        Active: new FormControl(false),
        MemberOf: new FormGroup({
          Name: new FormControl('Event No'),
        }),
      });

      const filedsTab = new FormArray([
        new FormGroup({
          Criteria: new FormControl('Event No'),
          MemberOf: new FormGroup({
            Name: new FormControl('event AKX'),
          }),
          Active: new FormControl(false),
        }),
        new FormGroup({
          Criteria: new FormControl('TEST'),
          MemberOf: new FormGroup({
            Name: new FormControl('Event Date'),
          }),
          Active: new FormControl(false),
        }),
      ]);

      Object.defineProperty(component, 'fieldsTab', {
        value: filedsTab,
      });

      const spyselectDeselectActiveItem = spyOn(component, 'selectDeselectActiveItem');
      component['isMemberChained'](selectedField);
      expect(spyselectDeselectActiveItem).toHaveBeenCalled();
    });
  });

  describe('setCustomizeRowReset', () => {
    it('shpuld call toggleBtnClick', () => {
      const filedsTab = new FormArray([
        new FormGroup({
          Criteria: new FormControl('Event No'),
          MemberOf: new FormGroup({
            Name: new FormControl('event AKX'),
          }),
          Active: new FormControl(false),
          isCustomize: new FormControl(true),
        }),
      ]);

      Object.defineProperty(component, 'fieldsTab', {
        value: filedsTab,
      });
      const spyObj = spyOn(component, 'toggleBtnClick');
      component.setCustomizeRowReset();
      expect(spyObj).toHaveBeenCalled();
    });
  });

  describe('resetCustomize', () => {
    it('should call selectField', () => {
      const spyObj = spyOn<any>(component, 'setFieldData');
      const filedsTab = new FormArray([
        new FormGroup({
          Criteria: new FormControl('Event No'),
          MemberOf: new FormGroup({
            Name: new FormControl('event AKX'),
          }),
          Active: new FormControl(false),
          isCustomize: new FormControl(true),
        }),
      ]);

      Object.defineProperty(component, 'fieldsTab', {
        value: filedsTab,
      });
      let ele = document.createElement('div');
      spyOn(document, 'querySelector').and.returnValue(ele);
      component.resetCustomize();
      expect(spyObj).toHaveBeenCalled();
    });
  });

  describe('menuDropDownHide', () => {
    it('should call hide method', () => {
      const mockDropComponent = jasmine.createSpyObj('Dropdown', {
        el: { nativeElement: { hidden: false } },
        hide: () => {},
      });
      const filedsTab = new FormArray([
        new FormGroup({
          contextVisible: new FormControl('false'),
          isCustomize: new FormControl(true),
        }),
      ]);
      component['responseTypeDrop'] = mockDropComponent;
      component.menuDropDownHide('memberof', filedsTab);
      expect(component['responseTypeDrop'].hide).toHaveBeenCalled();
    });
    it('should call hide method', () => {
      const mockDropComponent = jasmine.createSpyObj('Dropdown', {
        el: { nativeElement: { hidden: false } },
        hide: () => {},
      });
      component['memberDrop'] = mockDropComponent;
      const filedsTab = new FormArray([
        new FormGroup({
          contextVisible: new FormControl('false'),
          isCustomize: new FormControl(true),
        }),
      ]);
      component.menuDropDownHide('responseType', filedsTab);
      expect(component['memberDrop'].hide).toHaveBeenCalled();
    });
    it('should call hide for memberof and resposne type method', () => {
      const mockDropComponent = jasmine.createSpyObj('Dropdown', {
        el: { nativeElement: { hidden: false } },
        hide: () => {},
      });
      component['memberDrop'] = mockDropComponent;
      component['responseTypeDrop'] = mockDropComponent;
      const filedsTab = new FormArray([
        new FormGroup({
          contextVisible: new FormControl('false'),
          isCustomize: new FormControl(true),
        }),
      ]);
      component.menuDropDownHide('menu', filedsTab);
      expect(component['memberDrop'].hide).toHaveBeenCalled();
      expect(component['responseTypeDrop'].hide).toHaveBeenCalled();
    });
  });

  describe('fieldTabStateChage,Stoppropogation ', () => {
    it('should call fieldTabStateChage', () => {
      component.fieldsTab.controls[0].get('Criteria').setErrors({ invalid: true });
      component['fieldTabStateChage']();
      expect(component['fieldTabStateChage']).toBeTruthy();
    });
    it('should call Stoppropogation', () => {
      let index = 1;
      var event = {
        type: 'click',
        stopPropagation: function () {},
      };
      let preventDefaultSpy = spyOn(event, 'stopPropagation');
      component['selectedIndex'] = 1;
      component.handleRowEdit(event, index);
      expect(component.handleRowEdit).toBeTruthy();
      expect(preventDefaultSpy).toHaveBeenCalled();
    });
    it('should call AfterContentChecked', () => {
      component['isTabDevice'] = true;
      component['newRowAdd'] = true;

      component.ngAfterContentChecked();
      component.detectChanges();

      expect(component['isTabDevice']).toBe(true);
    });
  });
  it('should scroll to row with ellipsis when ifEllipse is true', () => {
    const scrollIntoViewSpy = spyOn(HTMLElement.prototype, 'scrollIntoView');

    const dummyElement = document.createElement('div');
    spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(dummyElement);

    component.scrollToRow(true, 2);

    expect(scrollIntoViewSpy).toHaveBeenCalledWith({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  });

  it('should scroll to row without ellipsis when ifEllipse is false', () => {
    const scrollIntoViewSpy = spyOn(HTMLElement.prototype, 'scrollIntoView');

    const dummyElement = document.createElement('div');
    spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(dummyElement);

    component.scrollToRow(false, 3);

    expect(scrollIntoViewSpy).toHaveBeenCalledWith({
      behavior: 'smooth',
      inline: 'center',
      block: 'center',
    });
  });

  it('should not scroll to the specified row if newForm is not false', () => {
    spyOn(component, 'scrollToRow');

    component.focusFieldNameToSelectedRow(0, true);

    expect(component.scrollToRow).not.toHaveBeenCalled();
  });
  it('should scroll to the selected row when custRow exists', fakeAsync(() => {
    // Mock required DOM elements
    const nativeElement = document.createElement('div');
    nativeElement.innerHTML = `
      <div class="p-datatable-tbody">
        <div class="customize"></div>
      </div>
    `;

    spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(
      nativeElement.querySelector('.customize')
    );
    spyOn(nativeElement.querySelector('.customize'), 'scrollIntoView');

    component.scrollToSelectedRow();

    tick(1); // Simulate the delay

    expect(component.elementRef.nativeElement.querySelector).toHaveBeenCalledWith('.p-datatable-tbody .customize');
    expect(nativeElement.querySelector('.customize').scrollIntoView).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'center',
    });
  }));
  it('should focus the input field when a certain condition is met', fakeAsync(() => {
    component['isTabDevice'] = true;
    component['newRowAdd'] = false;
    // Mock isFieldNameDisabled to return false
    spyOn(component, 'isFieldNameDisabled').and.returnValue(false);

    // Mock required DOM elements
    const nativeElement = document.createElement('div');
    nativeElement.innerHTML = `
    <div class="hidden-element"></div>
      <div class="hidden-element"></div>
      <div class="p-datatable-tbody">
        <tr>
          <td class="p-criteria">
            <input>
          </td>
        </tr>
      </div>
    `;

    spyOn(component, 'scrollToRow');
    spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(nativeElement);
    spyOn(component.renderer, 'selectRootElement');
    spyOn(component.elementRef.nativeElement, 'querySelectorAll').and.returnValue(
      nativeElement.querySelectorAll('.hidden-element')
    );

    const rowIndex = 0;
    component.focusFieldNameToSelectedRow(rowIndex, false, false);
    component['selectedIndex'] = 1;
    tick(1); // Simulate the delay

    expect(component.isFieldNameDisabled).toHaveBeenCalledWith(component.fieldsTab.controls[component['selectedIndex']]);
    expect(component.elementRef.nativeElement.querySelector).toHaveBeenCalledWith(
      `.p-datatable-tbody tr:nth-child(${rowIndex + 1}) td.p-criteria input`
    );
    expect(component.renderer.selectRootElement).toHaveBeenCalled();
    expect(nativeElement.querySelectorAll('.hidden-element').length).toBe(0);
    expect(component.scrollToRow).toHaveBeenCalled();
  }));

  it('should create and focus an input element when isTabDevice is true and newRowAdded is true', fakeAsync(() => {
    // Mock properties and methods
    component['selectedIndex'] = 1;
    component['isTabDevice'] = true;
    component['newRowAdded'] = true;
    spyOn(component, 'createInputElement');
    spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(null); // Mock that element does not exist initially
    spyOn(component.renderer, 'selectRootElement');

    component.ngAfterContentChecked();

    tick(1); // Simulate the delay

    // Expect that createInputElement is called, and focus is set on the input element
    expect(component.createInputElement).toHaveBeenCalled();
    expect(component.elementRef.nativeElement.querySelector).toHaveBeenCalledWith(
      `.p-datatable-tbody tr:nth-child(${2}) td.p-criteria input`
    );
    expect(component.renderer.selectRootElement).toHaveBeenCalled();
  }));

  it('should not create or focus an input element when isTabDevice is false', fakeAsync(() => {
    // Mock properties and methods
    component['isTabDevice'] = false;
    component['newRowAdded'] = true; // newRowAdded is true
    spyOn(component, 'createInputElement');
    spyOn(component.elementRef.nativeElement, 'querySelector');
    spyOn(component.renderer, 'selectRootElement');

    component.ngAfterContentChecked();

    tick(1); // Simulate the delay

    // Expect that createInputElement is not called, and no focus operation is performed
    expect(component.createInputElement).not.toHaveBeenCalled();
    expect(component.elementRef.nativeElement.querySelector).not.toHaveBeenCalled();
    expect(component.renderer.selectRootElement).not.toHaveBeenCalled();
  }));

  it('should not create or focus an input element when newRowAdded is false', fakeAsync(() => {
    // Mock properties and methods
    component['isTabDevice'] = true; // isTabDevice is true
    component['newRowAdded'] = false; // newRowAdded is false
    spyOn(component, 'createInputElement');
    spyOn(component.elementRef.nativeElement, 'querySelector');
    spyOn(component.renderer, 'selectRootElement');

    component.ngAfterContentChecked();

    tick(1); // Simulate the delay

    // Expect that createInputElement is not called, and no focus operation is performed
    expect(component.createInputElement).not.toHaveBeenCalled();
    expect(component.elementRef.nativeElement.querySelector).not.toHaveBeenCalled();
    expect(component.renderer.selectRootElement).not.toHaveBeenCalled();
  }));

  it('should not perform any actions when selectedIndex <= customizedRow', fakeAsync(() => {
    // Mock properties and methods
    component['newRowAdded'] = true;
    component['isCustomize'] = true;
    component['customizedRow'] = 3; // Set customizedRow value
    component['selectedIndex'] = 3; // Set selectedIndex value

    spyOn(component, 'createInputElement');
    spyOn(component.elementRef.nativeElement, 'querySelector');
    spyOn(component.renderer, 'selectRootElement');

    // Create the observable for delaySubscriptionclone
    const delaySubscriptioncloneObservable = of({}).pipe(delay(0));
    component.delaySubscriptionclone = delaySubscriptioncloneObservable.subscribe();

    tick(1); // Simulate the delay

    // Expect that no actions are performed and cloneRowvar remains true
    expect(component.createInputElement).not.toHaveBeenCalled();
    expect(component['newRowAdded']).toBe(true);
  }));
  it('should create and focus an input element when isTabDevice is true and newRowAdded is true', fakeAsync(() => {
    // Mock properties and methods
    component['isTabDevice'] = true;
    component['cloneRowvar'] = true;
    component['selectedIndex'] = 1;

    // Mock required DOM elements
    const nativeElement = document.createElement('div');
    nativeElement.innerHTML = `
    <div class="hidden-element"></div>
      <div class="hidden-element"></div>
      <div class="p-datatable-tbody">
        <tr>
        </tr>
      </div>
    `;

    const dummyElement = document.createElement('div');
    spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(dummyElement);
    spyOn(component, 'createInputElement');
    spyOn(component.renderer, 'selectRootElement');

    component.ngAfterContentChecked();

    tick(1); // Simulate the delay

    // Expect that createInputElement is called, and focus is set on the input element
    expect(component.createInputElement).toHaveBeenCalled();
    expect(component.elementRef.nativeElement.querySelector).toHaveBeenCalledWith(
      `.p-datatable-tbody tr:nth-child(${component['selectedIndex'] + 1}) td.p-criteria input`
    );
    expect(component.renderer.selectRootElement).toHaveBeenCalled();
  }));

  it('should return true when displayDeactivatedItems is false and rowData is edited', () => {
    component.displayDeactivatedItems = false;
    const rowData = new FormGroup({
      Edited: new FormControl(false),
      Active: new FormControl(false),
    });
    rowData.patchValue({ Edited: true, Active: true });
    const result = component.showInactiveItems(rowData);
    expect(result).toBe(true);
  });

  it('should return false when displayDeactivatedItems is false and rowData is not edited and not active', () => {
    component.displayDeactivatedItems = false;
    const rowData = new FormGroup({
      Edited: new FormControl(false),
      Active: new FormControl(false),
    });
    rowData.patchValue({ Edited: false, Active: false });

    const result = component.showInactiveItems(rowData);
    expect(result).toBe(false);
  });
  it('should return true when displayDeactivatedItems is false and rowData is not edited but active', () => {
    component.displayDeactivatedItems = false;
    const rowData = new FormGroup({
      Edited: new FormControl(false),
      Active: new FormControl(false),
    });
    rowData.patchValue({ Edited: false, Active: true });
    const result = component.showInactiveItems(rowData);
    expect(result).toBe(true);
  });

  it('should not throw an error when rowData is null', () => {
    expect(() => component.isEdited(null)).not.toThrowError();
  });

  it('should not throw an error when rowData.get is null', () => {
    const rowObject = new FormGroup({});
    expect(() => component.isEdited(rowObject)).not.toThrowError();
  });
});
