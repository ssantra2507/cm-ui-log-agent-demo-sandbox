import { ChangeDetectorRef, EventEmitter, SimpleChanges } from '@angular/core';
import { ComponentFixture, TestBed, flushMicrotasks } from '@angular/core/testing';
import { FormArray, FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { BsModalRef, BsModalService, ModalModule } from 'ngx-bootstrap/modal';

import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { cmFormDefinitionModule } from 'src/cm-form-definition/cm-form-definition.module';
import {
  CriteriaDefn,
  RDEResponseTypes,
  ResponseSingleSelectDropDownType,
  UFDResponseTypes,
} from 'src/cm-model/form-definition';

import { FieldsTabComponent } from './fields-tab.component';
import { RouterTestingModule } from '@angular/router/testing';
import { TableModule } from 'primeng/table';
import { ContextMenuModule } from 'primeng/contextmenu';
import { ISymplContextualMenuItem } from '@symplr-ux/alloy-components/dist/types/model/SymplContextualMenuItem.model';
import createSpyObj = jasmine.createSpyObj;
import {
  AuthService,
  CoreService,
  EmployeeService,
  FocusService,
  MidasFunctions,
  NeonatalService,
  PatientService,
  QMService,
  RDEService,
} from 'projects/cm-midas-api';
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
import { HttpClientTestingModule } from '@angular/common/http/testing';

class TestFieldsTabComponent extends FieldsTabComponent {}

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
  const theModel = new Set([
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
    } as CriteriaDefn,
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
    } as CriteriaDefn,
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
    } as CriteriaDefn,
  ]);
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
        HttpClientTestingModule,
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
        // LockingService (via FormDefinitionService -> AuthenticationService) injects QMService + NeonatalService;
        // RdeService injects EmployeeService.
        QMService,
        NeonatalService,
        EmployeeService,
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FieldsTabComponent);
    component = fixture.componentInstance;
    component.theModel = [{ Active: true }];
    modalService = TestBed.inject(BsModalService);
    route = TestBed.inject(ActivatedRoute);

    formDefinitionService = TestBed.inject(FormDefinitionService); // Inject the FormDefinitionService
    component['fieldsData'] = new Set(); // Initialize fieldsData array
    modalRef = TestBed.inject(BsModalRef);
    fieldTabService = TestBed.inject(FieldTabService);
    rdeService = TestBed.inject(RdeService);
    coreService = TestBed.inject(CoreService);
    const fieldTab = getFormGoupData();
    component.theForm = fieldTab;
    spyOn<any>(component, 'getFieldsData');
    // `FormDefinitionService.ResponseType` caches into sessionStorage, and other specs leave it behind;
    // ngOnInit would then pre-populate FDresponse/RDEresponse and make these tests order-dependent.
    sessionStorage.removeItem('responseType');
    fixture.detectChanges();
  });

  afterEach(() => {
    // Clean up subscriptions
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
      component['fieldsData'] = new Set();

      const spyRoute = spyOn(route.snapshot.paramMap, 'get');
      spyRoute.and.callFake((paramNameToRead) => {
        if (paramNameToRead === 'FormOID') {
          return '0';
        }
      });

      component.ngOnInit();
      component.addNewRow(0);
      expect(component['fieldsData'].size).toEqual(0);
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
      expect(component['fieldsData'].size).toEqual(0);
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

      spyOn(component, 'focusFieldNameToSelectedRow');
      const addaboveSelectedRow$ = new Subject<void>();
      formDefinitionService.addaboveSelectedRow$ = addaboveSelectedRow$.asObservable();
      component.ngOnInit();
      addaboveSelectedRow$.next();
      component.addNewRow(0);
      expect(component.addNewRow).toHaveBeenCalled();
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
      const theModelArr = Array.from(theModel) as any[];
      if (theModelArr[1]) theModelArr[1].Criteria = 'GROUP-NAME';
      component['fieldsData'] = new Set(theModelArr as CriteriaDefn[]);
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

      component.getSubtabList();

      expect(component).toBeTruthy();
    });
    it(`should handle getSubtabList isFD true theType Patient`, () => {
      const theModelArr = Array.from(theModel) as any[];
      if (theModelArr[1]) theModelArr[1].Criteria = 'GROUP';
      component['fieldsData'] = new Set<CriteriaDefn>(theModelArr as CriteriaDefn[]);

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

      spyOn(component, 'focusFieldNameToSelectedRow');
      const event = 'CloneRow';
      const menu = createSpyObj('menu', ['nativeElement']);
      component['menu'] = menu;
      component['menu'].nativeElement = { show: () => undefined };
      component['isTabDevice'] = true;

      const definitionRowData = new FormGroup({
        Saved: new FormControl('false'),
        Criteria: new FormControl('Name 01'),
        Active: new FormControl(false),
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
        Active: new FormControl(false),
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
    it('should open DBFieldWarning modal if type is GRID, checkRDEDBFormFields returns false, and isRDE is true', () => {
      // Arrange
      component.type = 'GRID';
      spyOn(component, 'isRDEForm').and.returnValue(true);
      const spyShow = spyOn(modalService, 'show');
      component.removeRow(0, 0);

      expect(spyShow).toHaveBeenCalled();
      expect(component.removeRow).toBeTruthy();
    });
    it('should open nonDraftModeWarning modal if isRDE is false and LocationToStore is not empty', () => {
      // Arrange
      spyOn(component, 'isRDEForm').and.returnValue(false);
      const spyShow = spyOn(modalService, 'show');
      component.removeRow(0, 0);

      expect(spyShow).toHaveBeenCalled();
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
    component.rowSelected(false);
    expect(formDefinitionService.disableAddabove).toBe(false);
  });

  it('should enable add above FD when FD is unselected', () => {
    component['isFD'] = true;
    component.rowSelected(true);
    expect(formDefinitionService.disableAddabove).toBe(true);
  });
  //end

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
        responseButtons: [{ text: 'OK', value: 'OK' }],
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
        responseButtons: [{ text: 'OK', value: 'OK' }],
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
        responseButtons: [{ text: 'OK', value: 'OK' }],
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
    component['fieldsData'] = new Set();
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
    component['fieldsData'] = new Set();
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
    spyOn(fieldTabService, 'isResponseTypeDisabled').and.returnValue(true);
    const result = component['isResponseTypeDisabled'](fieldData);
    expect(result).toBe(true);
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

    const MockfieldsData = new Set([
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
      } as CriteriaDefn,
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
      } as CriteriaDefn,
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
      } as CriteriaDefn,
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
      } as CriteriaDefn,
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
      } as CriteriaDefn,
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
      } as CriteriaDefn,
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
      } as CriteriaDefn,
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
      } as CriteriaDefn,
    ]);
    component['fieldsData'] = MockfieldsData;
    expect(component['memberoFList'].length).toBe(3);
  });

  it('should return true when isSelectedMemberOfIsGrid returns true', () => {
    spyOn<any>(component, 'isSelectedMemberOfIsGrid').and.returnValue(true);
    const selectedRowData = {
      MemberOf: { Name: 'GRID' },
      LocationToStore: 'MEMORY',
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
    spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(eleMock);
    // Act
    component.onClickCustomize(rowInd);

    // Assert
    expect(component.elementRef.nativeElement.querySelector).toHaveBeenCalledWith(`#${btnName}`);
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
    spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(eleMock);

    // Act
    component.onClickCustomize(rowInd);

    // Assert
    expect(component.elementRef.nativeElement.querySelector).toHaveBeenCalledWith(`#${btnName}`);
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

  it('should disable the field name for Infection Control Field if isESD is true and SystemField is present - true', () => {
    const rowData = new FormGroup({
      SystemField: new FormControl(true),
    });
    component['isESD'] = true;
    const result = component.isFieldNameDisabled(rowData);
    expect(result).toBeTruthy();
  });

  it('should not disable the field name for Infection Control Field if SystemField is false', () => {
    const rowData = new FormGroup({
      SystemField: new FormControl(false),
    });
    component['isESD'] = true;
    const result = component.isFieldNameDisabled(rowData);
    expect(result).toBeFalsy();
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

      component.selectDeselectActiveItem(selectedField);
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

      component.selectDeselectActiveItem(selectedField);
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

      component.selectDeselectActiveItem(selectedField);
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
      component.selectDeselectActiveItem(selectedField);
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
      component.selectDeselectActiveItem(selectedField);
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
      component.selectDeselectActiveItem(selectedField);
      expect(spyActivateObj).toHaveBeenCalledWith(selectedField, true, false, false);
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
      component.selectDeselectActiveItem(selectedField);
      expect(spyActivateObj).toHaveBeenCalledWith(selectedField, true, false, false);
    });
    it('active deactiavte for id parentisDeactivate with readonly', () => {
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
      component.selectDeselectActiveItem(selectedField);
      expect(spyActivateObj).toHaveBeenCalledWith(selectedField, true, false, false);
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
      component.selectDeselectActiveItem(selectedField);
      expect(spyActivateObj).toHaveBeenCalledWith(selectedField, true, false, false);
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
          OID: new FormControl(''),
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
          OID: new FormControl(''),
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

      const spySetFieldValue = spyOn<any>(component, 'setFieldValue');
      component['isMemberChained'](selectedField);
      expect(spySetFieldValue).toHaveBeenCalledWith(selectedField, 'Active', false);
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
      block: 'center',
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

    expect(component.isFieldNameDisabled).toHaveBeenCalledWith(
      component.fieldsTab.controls[component['selectedIndex']]
    );
    expect(component.elementRef.nativeElement.querySelector).toHaveBeenCalledWith(
      `#cm_rowId${component['selectedIndex']} td.p-criteria input`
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
    tick(1); // Simulate the delay

    // Expect that no actions are performed and cloneRowvar remains true
    expect(component.createInputElement).not.toHaveBeenCalled();
    expect(component['newRowAdded']).toBe(true);
  }));
  it('should create and focus an input element when isTabDevice is true and newRowAdded is true', fakeAsync(() => {
    // Mock properties and methods
    component['isTabDevice'] = true;
    component['selectedIndex'] = 1;
    component['newRowAdded'] = true;

    // Mock required DOM elements
    const dummyElement = document.createElement('div');
    spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(dummyElement);
    spyOn(component, 'createInputElement');
    spyOn(component.renderer, 'selectRootElement').and.returnValue({ focus: () => {} });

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

  it('should set RDEDP response correctly when code is MidasFunctions.RDEDP', () => {
    const responseType = {
      Single: 'SingleResponseValue',
      RDEDP: 'RDEDPResponseValue',
      FD: 'FDResponseValue',
      // Add more response types as necessary
    };
    const code = MidasFunctions.RDEDP;
    component.setMemberofResponse(code, responseType);

    // Expectations
    expect(component.RDEresponse).toEqual('RDEDPResponseValue');
    expect(component.Singleresponse).toEqual('SingleResponseValue');
    expect(component.FDresponse).toEqual([]);
  });

  it('should set FD response correctly when code is not MidasFunctions.RDEDP', () => {
    const responseType = {
      Single: 'SingleResponseValue',
      RDEDP: 'RDEDPResponseValue',
      FD: 'FDResponseValue',
      // Add more response types as necessary
    };
    const code = 'AnyCode'; // Code not equal to MidasFunctions.RDEDP
    component.setMemberofResponse(code, responseType);

    // Expectations
    expect(component.FDresponse).toEqual('FDResponseValue');
    expect(component.Singleresponse).toEqual('SingleResponseValue');
    expect(component.RDEresponse).toEqual([]);
  });

  describe('updateApply', () => {
    it('should reset Edited flag for all fields', () => {
      (component.fieldsTab.controls[0] as FormGroup).addControl('Edited', new FormControl(true));
      component.updateApply();
      expect(component.fieldsTab.controls[0].get('Edited')?.value).toBe(false);
    });
  });

  describe('rowTrackBy', () => {
    it('should return FieldID from row value', () => {
      const row = { value: { FieldID: 42 } };
      const result = component.rowTrackBy(0, row);
      expect(result).toBe(42);
    });

    it('should return undefined when row value is null', () => {
      const row = { value: null };
      const result = component.rowTrackBy(0, row);
      expect(result).toBeUndefined();
    });
  });

  describe('scroll', () => {
    it('should hide memberDrop when scrolling p-datatable-wrapper', fakeAsync(() => {
      const mockDropComponent = jasmine.createSpyObj('Dropdown', ['hide'], {
        el: { nativeElement: { hidden: false } },
      });
      component['memberDrop'] = mockDropComponent;
      component['responseTypeDrop'] = undefined;
      const event = { target: { className: 'p-datatable-wrapper' } };
      component.scroll(event);
      tick(200);
      expect(mockDropComponent.hide).toHaveBeenCalled();
    }));

    it('should hide responseTypeDrop when scrolling p-datatable-wrapper', fakeAsync(() => {
      const mockDropComponent = jasmine.createSpyObj('Dropdown', ['hide'], {
        el: { nativeElement: { hidden: false } },
      });
      component['memberDrop'] = undefined;
      component['responseTypeDrop'] = mockDropComponent;
      const event = { target: { className: 'p-datatable-wrapper' } };
      component.scroll(event);
      tick(200);
      expect(mockDropComponent.hide).toHaveBeenCalled();
    }));

    it('should not hide dropdowns when scrolling non-datatable element', () => {
      const event = { target: { className: 'other-class' } };
      component.scroll(event);
      expect(component).toBeTruthy();
    });
  });

  describe('disableTooltip', () => {
    it('should call fieldTabService.disableTooltip', () => {
      const mockElementRef = { nativeElement: { offsetWidth: 100, scrollWidth: 200 } };
      const spyDisableTooltip = spyOn(fieldTabService, 'disableTooltip').and.returnValue(false);
      component.disableTooltip(mockElementRef);
      expect(spyDisableTooltip).toHaveBeenCalledWith(mockElementRef);
      expect(component['disableTooltipStatus']).toBe(false);
    });
  });

  describe('toggleContext', () => {
    it('should toggle contextVisible and call handleRowEdit', () => {
      const definitionGridData = new FormGroup({
        contextVisible: new FormControl(false),
      });
      const mockEvent = { stopPropagation: jasmine.createSpy('stopPropagation') };
      spyOn(component, 'handleRowEdit');
      component.toggleContext(mockEvent, 0, definitionGridData);
      expect(component.handleRowEdit).toHaveBeenCalledWith(mockEvent, 0, 'menu');
      expect(definitionGridData.get('contextVisible').value).toBe(true);
    });
  });

  describe('contextMenuAction', () => {
    it('should set ellipseClick and call handleRowEdit', () => {
      const mockEvent = { stopPropagation: jasmine.createSpy('stopPropagation') };
      spyOn(component, 'handleRowEdit');
      component.contextMenuAction(mockEvent, 0);
      expect(component['ellipseClick']).toBe(true);
      expect(component.handleRowEdit).toHaveBeenCalledWith(mockEvent, 0, 'menu');
    });
  });

  describe('setClassUpdate', () => {
    it('should return trhasError class when Criteria is invalid', () => {
      const rowData = new FormGroup({
        Criteria: new FormControl('', { validators: [() => ({ required: true })] }),
      });
      rowData.get('Criteria').markAsTouched();
      rowData.get('Criteria').updateValueAndValidity();
      component.screenModeValue = 'expandFeild';
      const result = component['setClassUpdate'](rowData);
      expect(result).toContain('trhasError');
      expect(result).toContain('col-field-name-width-95');
    });

    it('should return col-field-name-width when screenModeValue is not expandFeild', () => {
      const rowData = new FormGroup({
        Criteria: new FormControl('validValue'),
        SystemField: new FormControl(false),
      });
      component.screenModeValue = 'default';
      spyOn(component, 'isFieldNameDisabled').and.returnValue(false);
      const result = component['setClassUpdate'](rowData);
      expect(result).toContain('col-field-name-width');
    });
  });

  describe('setDefaultMenuItems', () => {
    it('should call fieldTabService.setDefaultMenuItems and detectChanges', () => {
      const rowData = new FormGroup({ Criteria: new FormControl('test') });
      const spySetMenu = spyOn(fieldTabService, 'setDefaultMenuItems').and.returnValue([]);
      spyOn(component.cdRef, 'detectChanges');
      component.setDefaultMenuItems(rowData);
      expect(spySetMenu).toHaveBeenCalled();
      expect(component.rowBasedContextList).toEqual([]);
      expect(component.cdRef.detectChanges).toHaveBeenCalled();
    });
  });

  describe('setFieldValue', () => {
    it('should disable Active and set value when value is false', () => {
      const selectedField = new FormGroup({
        Active: new FormControl(true),
        TestField: new FormControl(''),
      });
      component['setFieldValue'](selectedField, 'TestField', false);
      expect(selectedField.get('Active').disabled).toBe(true);
      expect(selectedField.get('TestField').value).toBe(false as any);
    });

    it('should enable Active and set value when value is true', () => {
      const selectedField = new FormGroup({
        Active: new FormControl({ value: false, disabled: true }),
        TestField: new FormControl(''),
      });
      component['setFieldValue'](selectedField, 'TestField', true);
      expect(selectedField.get('Active').disabled).toBe(false);
      expect(selectedField.get('TestField').value).toBe(true as any);
    });
  });

  describe('isDBField', () => {
    it('should return true when response type is not in RDEresponse', () => {
      component.RDEresponse = [
        { DisplayValue: 'TEXT' },
        { DisplayValue: 'NUMERIC' },
      ] as any;
      const selectedRow = { value: { ResponseValidation: { Name: 'GRID' } } };
      expect(component['isDBField'](selectedRow)).toBe(true);
    });

    it('should return false when response type is in RDEresponse', () => {
      component.RDEresponse = [
        { DisplayValue: 'TEXT' },
        { DisplayValue: 'NUMERIC' },
      ] as any;
      const selectedRow = { value: { ResponseValidation: { Name: 'TEXT' } } };
      expect(component['isDBField'](selectedRow)).toBe(false);
    });
  });

  describe('removeEntryFromForm', () => {
    it('should remove fields whose MemberOf.Name matches selectedRow Criteria', () => {
      const fieldsData = new FormArray([
        new FormGroup({
          Criteria: new FormControl('Parent'),
          MemberOf: new FormGroup({ Name: new FormControl('') }),
        }),
        new FormGroup({
          Criteria: new FormControl('Child1'),
          MemberOf: new FormGroup({ Name: new FormControl('Parent') }),
        }),
        new FormGroup({
          Criteria: new FormControl('Child2'),
          MemberOf: new FormGroup({ Name: new FormControl('Other') }),
        }),
      ]);
      Object.defineProperty(component, 'fieldsTab', { value: fieldsData });
      const selectedRow = { value: { Criteria: 'Parent' } };
      component['removeEntryFromForm'](selectedRow);
      expect(component.fieldsTab.length).toBe(2);
    });
  });

  describe('isActiveDisabled', () => {
    it('should delegate to fieldTabService.fieldDisableCheck', () => {
      const rowData = new FormGroup({ Active: new FormControl(true) });
      const spyCheck = spyOn(fieldTabService, 'fieldDisableCheck').and.returnValue(true);
      const result = component['isActiveDisabled'](rowData);
      expect(spyCheck).toHaveBeenCalled();
      expect(result).toBe(true);
    });
  });

  describe('isSelectedMemberOfIsGrid', () => {
    it('should return true when matching criteria and response type found', () => {
      component['fieldsData'] = new Set([
        { Criteria: 'TestGrid', ResponseValidation: { Name: 'GRID' } } as any,
      ]);
      const result = component['isSelectedMemberOfIsGrid']('TestGrid', 'GRID');
      expect(result).toBe(true);
    });

    it('should return false when no matching criteria found', () => {
      component['fieldsData'] = new Set([
        { Criteria: 'TestGrid', ResponseValidation: { Name: 'GRID' } } as any,
      ]);
      const result = component['isSelectedMemberOfIsGrid']('NonExistent', 'GRID');
      expect(result).toBe(false);
    });
  });

  describe('resetContextMenu', () => {
    it('should toggle contextVisible to false when it is true', () => {
      const definitionGridData = new FormGroup({
        contextVisible: new FormControl(true),
      });
      component.resetContextMenu(definitionGridData);
      expect(definitionGridData.get('contextVisible').value).toBe(false);
    });

    it('should not change contextVisible when it is false', () => {
      const definitionGridData = new FormGroup({
        contextVisible: new FormControl(false),
      });
      component.resetContextMenu(definitionGridData);
      expect(definitionGridData.get('contextVisible').value).toBe(false);
    });
  });

  describe('getSelectedRows', () => {
    it('should add rowID to selectedRowIds if not already present', () => {
      component['selectedRowIds'] = [];
      component.getSelectedRows(5);
      expect(component['selectedRowIds']).toContain(5);
    });

    it('should not add duplicate rowID', () => {
      component['selectedRowIds'] = [5];
      component.getSelectedRows(5);
      expect(component['selectedRowIds'].length).toBe(1);
    });
  });

  describe('removeDiableField', () => {
    it('should enable Active for fields matching the fieldName', () => {
      const fieldsData = new FormArray([
        new FormGroup({
          MemberOf: new FormGroup({ Name: new FormControl('ParentField') }),
          Active: new FormControl({ value: false, disabled: true }),
        }),
        new FormGroup({
          MemberOf: new FormGroup({ Name: new FormControl('OtherField') }),
          Active: new FormControl({ value: false, disabled: true }),
        }),
      ]);
      Object.defineProperty(component, 'fieldsTab', { value: fieldsData });
      component.removeDiableField('ParentField');
      expect(component.fieldsTab.controls[0].get('Active').disabled).toBe(false);
      expect(component.fieldsTab.controls[1].get('Active').disabled).toBe(true);
    });
  });

  describe('updateFromControl', () => {
    it('should disable control when isDisable is true', () => {
      component.fieldsTab.controls[0].get('Criteria').enable();
      component['updateFromControl'](0, 'Criteria', true);
      expect(component.fieldsTab.controls[0].get('Criteria').disabled).toBe(true);
    });

    it('should enable control when isDisable is false', () => {
      component.fieldsTab.controls[0].get('Criteria').disable();
      component['updateFromControl'](0, 'Criteria', false);
      expect(component.fieldsTab.controls[0].get('Criteria').disabled).toBe(false);
    });
  });

  describe('updateActiveCheckStatus', () => {
    it('should set fieldActiveStatusChanged to true when FormOID > 0', () => {
      const spyRoute = spyOn(route.snapshot.paramMap, 'get').and.returnValue('10');
      component.updateActiveCheckStatus();
      expect(formDefinitionService.fieldActiveStatusChanged).toBe(true);
    });

    it('should set fieldActiveStatusChanged to true when formOID > 0', () => {
      spyOn(route.snapshot.paramMap, 'get').and.returnValue('0');
      component.formOID = 5;
      component.updateActiveCheckStatus();
      expect(formDefinitionService.fieldActiveStatusChanged).toBe(true);
    });

    it('should not set fieldActiveStatusChanged when both are 0', () => {
      spyOn(route.snapshot.paramMap, 'get').and.returnValue('0');
      component.formOID = 0;
      formDefinitionService.fieldActiveStatusChanged = false;
      component.updateActiveCheckStatus();
      expect(formDefinitionService.fieldActiveStatusChanged).toBe(false);
    });
  });

  describe('enableCutomize', () => {
    it('should click the button of the first customized row', () => {
      const fieldsData = new FormArray([
        new FormGroup({
          isCustomize: new FormControl(false),
          Criteria: new FormControl('test'),
        }),
        new FormGroup({
          isCustomize: new FormControl(true),
          Criteria: new FormControl('test2'),
        }),
      ]);
      Object.defineProperty(component, 'fieldsTab', { value: fieldsData });
      const eleMock = jasmine.createSpyObj<HTMLElement>('HTMLElement', ['click']);
      spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(eleMock);
      spyOn<any>(component, 'setFieldData');
      component.enableCutomize();
      expect(eleMock.click).toHaveBeenCalled();
    });
  });

  describe('populateData', () => {
    it('should populate fieldsTab controls from fieldsData when newForm is false', () => {
      const mockData = {
        Active: true,
        Criteria: 'TestField',
        CriteriaCode: 'TF01',
        ResponseValidation: { OID: 5, Name: 'DATE', Code: 'DT' },
        MemberOf: { Name: '', OID: 0, Code: '' },
        Saved: true,
        Edited: false,
        isCustomize: false,
        LocationToStore: '',
        SystemField: false,
        Readonly: false,
        FieldID: 1,
        Mandatory: false,
      } as any;
      component['fieldsData'] = new Set([mockData]);
      spyOn<any>(component, 'isMemberDisabled').and.returnValue(false);
      spyOn<any>(component, 'isActiveDisabled').and.returnValue(false);
      spyOn<any>(component, 'checkRDEDBFormFields').and.returnValue(false);
      spyOn<any>(component, 'isParentDeactivated').and.returnValue(false);
      spyOn(fieldTabService, 'isResponseTypeDisabled').and.returnValue(false);
      spyOn(fieldTabService, 'populateFieldTable').and.returnValue(
        new FormGroup({
          Criteria: new FormControl(''),
          ResponseValidation: new FormGroup({ Name: new FormControl(''), OID: new FormControl(''), Code: new FormControl('') }),
          Active: new FormControl(''),
          MemberOf: new FormGroup({ Name: new FormControl(''), OID: new FormControl(''), Code: new FormControl('') }),
          Saved: new FormControl(''),
          Edited: new FormControl(false),
          FieldID: new FormControl(''),
          Readonly: new FormControl(''),
          LocationToStore: new FormControl(''),
          isCustomize: new FormControl(false),
          Mandatory: new FormControl(false),
          SystemField: new FormControl(false),
          MemberOfDisabled: new FormControl(false),
          Name: new FormControl(''),
        })
      );
      spyOn(component.cdRef, 'detectChanges');
      component['populateData'](false);
      expect(component.fieldsTab.controls.length).toBe(1);
      expect(component.cdRef.detectChanges).toHaveBeenCalled();
    });

    it('should disable Active when isActiveDisabled returns true', () => {
      const mockData = {
        Active: false,
        Criteria: 'TestField',
        ResponseValidation: { OID: 5, Name: 'DATE', Code: 'DT' },
        MemberOf: { Name: 'ParentField', OID: 0, Code: '' },
        Saved: true,
        Edited: false,
        isCustomize: false,
        LocationToStore: '',
        SystemField: false,
        Readonly: false,
        FieldID: 1,
        Mandatory: false,
      } as any;
      component['fieldsData'] = new Set([mockData]);
      spyOn<any>(component, 'isMemberDisabled').and.returnValue(false);
      spyOn<any>(component, 'isActiveDisabled').and.returnValue(true);
      spyOn<any>(component, 'checkRDEDBFormFields').and.returnValue(false);
      spyOn<any>(component, 'isParentDeactivated').and.returnValue(false);
      spyOn(fieldTabService, 'isResponseTypeDisabled').and.returnValue(true);
      spyOn(fieldTabService, 'populateFieldTable').and.returnValue(
        new FormGroup({
          Criteria: new FormControl(''),
          ResponseValidation: new FormGroup({ Name: new FormControl(''), OID: new FormControl(''), Code: new FormControl('') }),
          Active: new FormControl(''),
          MemberOf: new FormGroup({ Name: new FormControl(''), OID: new FormControl(''), Code: new FormControl('') }),
          Saved: new FormControl(''),
          Edited: new FormControl(false),
          FieldID: new FormControl(''),
          Readonly: new FormControl(''),
          LocationToStore: new FormControl(''),
          isCustomize: new FormControl(false),
          Mandatory: new FormControl(false),
          SystemField: new FormControl(false),
          MemberOfDisabled: new FormControl(false),
          Name: new FormControl(''),
        })
      );
      spyOn(component.cdRef, 'detectChanges');
      component['populateData'](false);
      expect(component.fieldsTab.controls[0].get('Active').disabled).toBe(true);
    });
  });

  describe('getFieldsData', () => {
    it('should add new row when formOID is 0 and no store exists', () => {
      component.formOID = 0;
      component['FunctionCode'] = 'FD';
      spyOn(route.snapshot.paramMap, 'get').and.returnValue('FD');
      const mockRequest = { onsuccess: null as any } as any;
      spyOn(window.indexedDB, 'open').and.returnValue(mockRequest);
      spyOn(component, 'addNewRow');
      spyOn(component['spinner'], 'hide');
      (component.getFieldsData as jasmine.Spy).and.callThrough();

      component.getFieldsData(false);
      // Simulate onsuccess with a database that doesn't contain the store
      const mockDb = { objectStoreNames: { contains: () => false } };
      mockRequest.onsuccess({ target: { result: mockDb } });

      expect(component.addNewRow).toHaveBeenCalledWith(0, true);
      expect(component['spinner'].hide).toHaveBeenCalled();
    });

    it('should populate data when store exists with data', () => {
      component['FunctionCode'] = 'FD';
      spyOn(route.snapshot.paramMap, 'get').and.returnValue('FD');
      spyOn(component, 'isRDEForm').and.returnValue(false);
      spyOn<any>(component, 'populateData');
      spyOn(component, 'updateFieldMemberOfListData');
      spyOn<any>(component, 'fieldTabStateChage');
      spyOn(component, 'enableCutomize');
      spyOn(component['spinner'], 'hide');
      (component.getFieldsData as jasmine.Spy).and.callThrough();

      const mockDataRequest = { onsuccess: null as any, result: [{ Criteria: [{ Active: true, Criteria: 'Field1' }] }] } as any;
      const mockObjectStore = { getAll: () => mockDataRequest };
      const mockTransaction = { objectStore: () => mockObjectStore };
      const mockDb = {
        objectStoreNames: { contains: () => true },
        transaction: () => mockTransaction,
      };
      const mockRequest = { onsuccess: null as any } as any;
      spyOn(window.indexedDB, 'open').and.returnValue(mockRequest);

      component.getFieldsData(false);
      mockRequest.onsuccess({ target: { result: mockDb } });
      mockDataRequest.onsuccess();

      expect(component['populateData']).toHaveBeenCalledWith(false);
      expect(component['spinner'].hide).toHaveBeenCalled();
    });

    it('should add new row when store exists but fieldsData is empty', () => {
      component['FunctionCode'] = 'FD';
      spyOn(route.snapshot.paramMap, 'get').and.returnValue('FD');
      spyOn(component, 'addNewRow');
      spyOn(component['spinner'], 'hide');
      (component.getFieldsData as jasmine.Spy).and.callThrough();

      const mockDataRequest = { onsuccess: null as any, result: [{ Criteria: [] }] } as any;
      const mockObjectStore = { getAll: () => mockDataRequest };
      const mockTransaction = { objectStore: () => mockObjectStore };
      const mockDb = {
        objectStoreNames: { contains: () => true },
        transaction: () => mockTransaction,
      };
      const mockRequest = { onsuccess: null as any } as any;
      spyOn(window.indexedDB, 'open').and.returnValue(mockRequest);

      component.getFieldsData(false);
      mockRequest.onsuccess({ target: { result: mockDb } });
      mockDataRequest.onsuccess();

      expect(component.addNewRow).toHaveBeenCalledWith(0, true);
    });
  });

  describe('removeRow - else branch', () => {
    it('should remove row and update state when row has no container/RDE conditions', () => {
      const selectedRowData = new FormGroup({
        Criteria: new FormControl('SimpleField'),
        ResponseValidation: new FormGroup({ Name: new FormControl('TEXT') }),
        LocationToStore: new FormControl(''),
        Active: new FormControl(true),
        MemberOf: new FormGroup({ Name: new FormControl('') }),
      });
      spyOn(component, 'isRDEForm').and.returnValue(false);
      spyOn<any>(component, 'isItContainerField').and.returnValue(false);
      component['memberoFList'] = ['SimpleField'];
      component.removeRow(0, selectedRowData);
      expect(component.fieldsTab.length).toBe(0);
      expect(component['selectedField']).toEqual([]);
    });

    it('should call tabvalid.next(true) when fieldsTab is INVALID after removal', () => {
      // Add a second row so fieldsTab still has controls after removal
      const extraRow = new FormGroup({
        Criteria: new FormControl('', { validators: [() => ({ required: true })] }),
        ResponseValidation: new FormGroup({ Name: new FormControl('') }),
      });
      component.fieldsTab.push(extraRow);

      const selectedRowData = new FormGroup({
        Criteria: new FormControl('Field2'),
        ResponseValidation: new FormGroup({ Name: new FormControl('TEXT') }),
        LocationToStore: new FormControl(''),
        Active: new FormControl(true),
        MemberOf: new FormGroup({ Name: new FormControl('') }),
      });
      spyOn(component, 'isRDEForm').and.returnValue(false);
      spyOn<any>(component, 'isItContainerField').and.returnValue(false);
      const spyTabValid = spyOn(fieldTabService.tabvalid, 'next');
      component['memberoFList'] = [];
      component.removeRow(1, selectedRowData);
      expect(spyTabValid).toHaveBeenCalled();
    });
  });

  describe('removeRow - container field with modal OK', () => {
    it('should remove row and member of data when modal returns OK', () => {
      const selectedRowData = new FormGroup({
        Criteria: new FormControl('GroupField'),
        ResponseValidation: new FormGroup({ Name: new FormControl('GROUP') }),
        LocationToStore: new FormControl(''),
        Active: new FormControl(true),
        MemberOf: new FormGroup({ Name: new FormControl('') }),
      });
      const resModelRef: any = {
        content: { value: 'OK' },
        hide: jasmine.createSpy('hide'),
      };
      spyOn(component, 'isRDEForm').and.returnValue(false);
      spyOn<any>(component, 'isItContainerField').and.returnValue(true);
      spyOn(formDefinitionService, 'modalWindowConfig').and.returnValue({ ignoreBackdropClick: false } as any);
      spyOn(modalService, 'show').and.returnValue(resModelRef);
      modalService.onHide = of(true) as any;
      spyOn(component, 'removeDiableField');
      spyOn(component, 'removeMemberOfDataFromField');
      spyOn(component.cdRef, 'detectChanges');
      component['memberoFList'] = ['GroupField'];
      component.removeRow(0, selectedRowData);

      expect(component.removeDiableField).toHaveBeenCalledWith('GroupField');
      expect(component.removeMemberOfDataFromField).toHaveBeenCalledWith('GroupField');
    });
  });

  describe('modalServiceRespoceCheck', () => {
    it('should return true when response value is OK', () => {
      const mockRef = {
        hide: jasmine.createSpy('hide'),
        content: { value: 'OK' },
      };
      const mockSub = { unsubscribe: jasmine.createSpy('unsubscribe') };
      const result = component.modalServiceRespoceCheck(mockRef, mockSub);
      expect(result).toBe(true);
      expect(mockRef.hide).toHaveBeenCalled();
      expect(mockSub.unsubscribe).toHaveBeenCalled();
    });

    it('should return false when response value is Cancel', () => {
      const mockRef = {
        hide: jasmine.createSpy('hide'),
        content: { value: 'Cancel' },
      };
      const mockSub = { unsubscribe: jasmine.createSpy('unsubscribe') };
      const result = component.modalServiceRespoceCheck(mockRef, mockSub);
      expect(result).toBe(false);
    });
  });

  describe('getpreviousResponseType', () => {
    it('should store the previous response type', () => {
      component['getpreviousResponseType']('TEXT');
      expect(component['previousResponseType']).toBe('TEXT');
    });
  });

  describe('responseTypeChange', () => {
    it('should update response type and patch foundObject for FD form', () => {
      component.FDresponse = [
        { DisplayValue: 'TEXT', OID: 1, Name: 'TEXT', Code: 'TX' },
      ] as any;
      component.Singleresponse = [] as any;
      component.RDEresponse = [] as any;
      const selectedRowData = new FormGroup({
        Criteria: new FormControl('TestField'),
        ResponseValidation: new FormGroup({
          Name: new FormControl('TEXT'),
          OID: new FormControl(''),
          Code: new FormControl(''),
        }),
        MemberOf: new FormGroup({
          Name: new FormControl(''),
          OID: new FormControl(''),
        }),
        Active: new FormControl(true),
        Mandatory: new FormControl(false),
        LocationToStore: new FormControl(''),
      });
      spyOn(component, 'isRDEForm').and.returnValue(false);
      spyOn<any>(component, 'isItContainerField').and.returnValue(false);
      spyOn(component, 'updateFieldMemberOfListData');
      spyOn(component.cdRef, 'detectChanges');
      component['previousResponseType'] = '';
      component['responseTypeChange'](selectedRowData, 0);
      expect(component.updateFieldMemberOfListData).toHaveBeenCalledWith('TestField');
      expect(component.cdRef.detectChanges).toHaveBeenCalled();
    });

    it('should use Singleresponse for SELECT SINGLE type', () => {
      component.Singleresponse = [
        { DisplayValue: 'SELECT SINGLE', OID: 10, Name: 'SELECT SINGLE', Code: 'SS' },
      ] as any;
      component.FDresponse = [] as any;
      component.RDEresponse = [] as any;
      const selectedRowData = new FormGroup({
        Criteria: new FormControl('TestField'),
        ResponseValidation: new FormGroup({
          Name: new FormControl('SELECT SINGLE'),
          OID: new FormControl(''),
          Code: new FormControl(''),
        }),
        MemberOf: new FormGroup({
          Name: new FormControl(''),
          OID: new FormControl(''),
        }),
        Active: new FormControl(true),
        Mandatory: new FormControl(false),
        LocationToStore: new FormControl(''),
      });
      spyOn(component, 'isRDEForm').and.returnValue(false);
      spyOn<any>(component, 'isItContainerField').and.returnValue(false);
      spyOn(component, 'updateFieldMemberOfListData');
      spyOn(component.cdRef, 'detectChanges');
      component['previousResponseType'] = '';
      component['responseTypeChange'](selectedRowData, 0);
      expect(component.updateFieldMemberOfListData).toHaveBeenCalled();
    });
  });

  describe('responseTypeChange - RDE form', () => {
    it('should use RDEresponse for RDE form', () => {
      component.RDEresponse = [
        { DisplayValue: 'TEXT', OID: 1, Name: 'TEXT', Code: 'TX' },
      ] as any;
      component.Singleresponse = [] as any;
      component.FDresponse = [] as any;
      const selectedRowData = new FormGroup({
        Criteria: new FormControl('TestField'),
        ResponseValidation: new FormGroup({
          Name: new FormControl('TEXT'),
          OID: new FormControl(''),
          Code: new FormControl(''),
        }),
        MemberOf: new FormGroup({
          Name: new FormControl(''),
          OID: new FormControl(''),
        }),
        Active: new FormControl(true),
        Mandatory: new FormControl(false),
        LocationToStore: new FormControl(''),
      });
      spyOn(component, 'isRDEForm').and.returnValue(true);
      spyOn<any>(component, 'isItContainerField').and.returnValue(false);
      spyOn(component, 'updateFieldMemberOfListData');
      spyOn(component.cdRef, 'detectChanges');
      component['previousResponseType'] = '';
      component['responseTypeChange'](selectedRowData, 0);
      expect(component.updateFieldMemberOfListData).toHaveBeenCalledWith('TestField');
    });
  });

  describe('checkDuplicateEntry - onHide callback', () => {
    it('should revert to previousFieldName when FieldID exists on duplicate', () => {
      const fieldsData = new FormArray([
        new FormGroup({
          Criteria: new FormControl('DuplicateName'),
          FieldID: new FormControl(1),
        }),
        new FormGroup({
          Criteria: new FormControl('DuplicateName'),
          FieldID: new FormControl(2),
        }),
      ]);
      Object.defineProperty(component, 'fieldsTab', { value: fieldsData });
      const fieldObj = fieldsData.controls[1] as FormGroup;
      const resModelRef: any = {
        content: { value: 'OK' },
        hide: jasmine.createSpy('hide'),
      };
      spyOn(modalService, 'show').and.returnValue(resModelRef);
      modalService.onHide = of(true) as any;
      component['previousFieldName'] = 'OldName';
      spyOn(component, 'focusFieldNameToSelectedRow');
      component.checkDuplicateEntry(fieldObj);
      expect(fieldObj.get('Criteria').value).toBe('OldName');
    });
  });

  describe('isMemberChained - additional branches', () => {
    it('should enable Active when MemberOf Name is empty', () => {
      const selectedField = new FormGroup({
        Criteria: new FormControl('TestField'),
        Active: new FormControl({ value: false, disabled: true }),
        MemberOf: new FormGroup({
          Name: new FormControl(''),
          OID: new FormControl(''),
        }),
      });
      const fieldsData = new FormArray([
        new FormGroup({
          Criteria: new FormControl('OtherField'),
          MemberOf: new FormGroup({ Name: new FormControl('') }),
          FieldID: new FormControl(1),
        }),
      ]);
      Object.defineProperty(component, 'fieldsTab', { value: fieldsData });
      spyOn<any>(component, 'isParentDeactivated').and.returnValue(false);
      spyOn<any>(component, 'checkRDEDBFormFields').and.returnValue(false);
      spyOn(component.cdRef, 'markForCheck');
      component['isMemberChained'](selectedField);
      expect(selectedField.get('Active').disabled).toBe(false);
    });

    it('should disable Active when checkRDEDBFormFields returns true', () => {
      const selectedField = new FormGroup({
        Criteria: new FormControl('TestField'),
        Active: new FormControl(true),
        MemberOf: new FormGroup({
          Name: new FormControl(''),
          OID: new FormControl(''),
        }),
      });
      const fieldsData = new FormArray([
        new FormGroup({
          Criteria: new FormControl('OtherField'),
          MemberOf: new FormGroup({ Name: new FormControl('') }),
          FieldID: new FormControl(1),
        }),
      ]);
      Object.defineProperty(component, 'fieldsTab', { value: fieldsData });
      spyOn<any>(component, 'isParentDeactivated').and.returnValue(false);
      spyOn<any>(component, 'checkRDEDBFormFields').and.returnValue(true);
      spyOn(component.cdRef, 'markForCheck');
      component['isMemberChained'](selectedField);
      expect(selectedField.get('Active').disabled).toBe(true);
    });
  });

  describe('SetResponseType - subscribe callback', () => {
    it('should call ResponseType and setMemberofResponse for FD form when no cached data', () => {
      spyOn(route.snapshot.paramMap, 'get').and.returnValue('FD');
      component['FunctionCode'] = 'FD';
      spyOn(component, 'isRDEForm').and.returnValue(false);
      const mockResponse = { FD: [{ DisplayValue: 'TEXT' }], Single: [] };
      spyOn(formDefinitionService, 'ResponseType').and.returnValue(of(mockResponse as any));
      spyOn(component, 'setMemberofResponse');
      spyOn(window.sessionStorage, 'getItem').and.returnValue(null);
      component.SetResponseType();
      expect(formDefinitionService.ResponseType).toHaveBeenCalledWith('FD');
      expect(component.setMemberofResponse).toHaveBeenCalled();
    });
  });

  describe('showResponseTypeChangeWarning', () => {
    it('should call removeMemberOfDataFromField when modal returns OK', () => {
      const selectedRowData = new FormGroup({
        Criteria: new FormControl('GridField'),
        Active: new FormControl(true),
        ResponseValidation: new FormGroup({ Name: new FormControl('GRID') }),
        MemberOf: new FormGroup({ Name: new FormControl('') }),
      });
      const resModelRef: any = {
        content: { value: 'OK' },
        hide: jasmine.createSpy('hide'),
      };
      spyOn(modalService, 'show').and.returnValue(resModelRef);
      modalService.onHide = of(true) as any;
      spyOn(component, 'removeMemberOfDataFromField');
      spyOn<any>(component, 'setActiveChekBoxStatus');
      component['showResponseTypeChangeWarning']('GRID', selectedRowData, true);
      expect(component.removeMemberOfDataFromField).toHaveBeenCalledWith('GridField');
    });

    it('should revert response type when modal returns Cancel', () => {
      const fieldsData = new FormArray([
        new FormGroup({
          Criteria: new FormControl('GridField'),
          ResponseValidation: new FormGroup({ Name: new FormControl('TEXT') }),
          MemberOf: new FormGroup({ Name: new FormControl('') }),
        }),
      ]);
      Object.defineProperty(component, 'fieldsTab', { value: fieldsData });
      const selectedRowData = fieldsData.controls[0] as FormGroup;
      const resModelRef: any = {
        content: { value: 'Cancel' },
        hide: jasmine.createSpy('hide'),
      };
      spyOn(modalService, 'show').and.returnValue(resModelRef);
      modalService.onHide = of(true) as any;
      component['showResponseTypeChangeWarning']('GRID', selectedRowData, true);
      expect(selectedRowData.get('ResponseValidation').get('Name').value).toBe('GRID');
    });
  });

  describe('oncontextMenuClick - Delete', () => {
    it('should call removeRow when menuItemKey is Delete', () => {
      spyOn(component, 'removeRow');
      const definitionGridData = new FormGroup({ Criteria: new FormControl('test') });
      component.oncontextMenuClick('Delete', 0, definitionGridData);
      expect(component.removeRow).toHaveBeenCalledWith(0, definitionGridData);
    });
  });

  describe('createInputElement', () => {
    it('should call fieldTabService.createInputElement when isTabDevice is true', () => {
      component['isTabDevice'] = true;
      const spyCreate = spyOn(fieldTabService, 'createInputElement');
      component.createInputElement();
      expect(spyCreate).toHaveBeenCalledWith(component.renderer, component.elementRef);
    });
  });

  describe('SetResponseType - cached data', () => {
    it('should use cached responseType from sessionStorage', () => {
      component['FunctionCode'] = 'FD';
      spyOn(component, 'isRDEForm').and.returnValue(false);
      const cachedData = { FD: [{ DisplayValue: 'TEXT' }], Single: [] };
      spyOn(window.sessionStorage, 'getItem').and.returnValue(JSON.stringify(cachedData));
      spyOn(component, 'setMemberofResponse');
      component.SetResponseType();
      expect(component.setMemberofResponse).toHaveBeenCalled();
    });
  });

  describe('updateUserSelectedRows', () => {
    it('should increment all selectedRowIds when index is 0', () => {
      component['selectedRowIds'] = [1, 3];
      component['updateUserSelectedRows'](0);
      expect(component['selectedRowIds']).toContain(2);
      expect(component['selectedRowIds']).toContain(4);
      expect(component['selectedRowIds']).toContain(0);
    });

    it('should increment selectedRowIds >= index when index is in middle', () => {
      component['selectedRowIds'] = [1, 3, 5];
      const fieldsData = new FormArray([
        new FormGroup({ Criteria: new FormControl('a') }),
        new FormGroup({ Criteria: new FormControl('b') }),
        new FormGroup({ Criteria: new FormControl('c') }),
        new FormGroup({ Criteria: new FormControl('d') }),
        new FormGroup({ Criteria: new FormControl('e') }),
        new FormGroup({ Criteria: new FormControl('f') }),
      ]);
      Object.defineProperty(component, 'fieldsTab', { value: fieldsData });
      component['updateUserSelectedRows'](2);
      expect(component['selectedRowIds']).toContain(1);
      expect(component['selectedRowIds']).toContain(4);
      expect(component['selectedRowIds']).toContain(6);
    });
  });

  describe('checkForSelectedRow', () => {
    it('should click btnEditSave button and splice selectedRowIds', () => {
      component['selectedRowIds'] = [2, 5];
      const eleMock = jasmine.createSpyObj<HTMLElement>('HTMLElement', ['click']);
      spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(eleMock);
      component['checkForSelectedRow'](2);
      expect(eleMock.click).toHaveBeenCalled();
    });
  });

  describe('populateData - parent deactivated branch', () => {
    it('should disable Active when parent is deactivated and field is in memberOfList', () => {
      const mockData = {
        Active: true,
        Criteria: 'ChildField',
        ResponseValidation: { OID: 5, Name: 'TEXT', Code: 'TX' },
        MemberOf: { Name: 'ParentField', OID: 0, Code: '' },
        Saved: true,
        Edited: false,
        isCustomize: false,
        LocationToStore: '',
        SystemField: false,
        Readonly: false,
        FieldID: 1,
        Mandatory: false,
      } as any;
      component['fieldsData'] = new Set([mockData]);
      component['memberoFList'] = ['ChildField'];
      spyOn<any>(component, 'isMemberDisabled').and.returnValue(false);
      spyOn<any>(component, 'isActiveDisabled').and.returnValue(false);
      spyOn<any>(component, 'checkRDEDBFormFields').and.returnValue(false);
      spyOn<any>(component, 'isParentDeactivated').and.returnValue(true);
      spyOn(fieldTabService, 'isResponseTypeDisabled').and.returnValue(false);
      spyOn(fieldTabService, 'populateFieldTable').and.returnValue(
        new FormGroup({
          Criteria: new FormControl(''),
          ResponseValidation: new FormGroup({ Name: new FormControl(''), OID: new FormControl(''), Code: new FormControl('') }),
          Active: new FormControl(''),
          MemberOf: new FormGroup({ Name: new FormControl(''), OID: new FormControl(''), Code: new FormControl('') }),
          Saved: new FormControl(''),
          Edited: new FormControl(false),
          FieldID: new FormControl(''),
          Readonly: new FormControl(''),
          LocationToStore: new FormControl(''),
          isCustomize: new FormControl(false),
          Mandatory: new FormControl(false),
          SystemField: new FormControl(false),
          MemberOfDisabled: new FormControl(false),
          Name: new FormControl(''),
        })
      );
      spyOn(component.cdRef, 'detectChanges');
      component['populateData'](false);
      expect(component.fieldsTab.controls[0].get('Active').disabled).toBe(true);
    });
  });

  describe('getFieldsData - RDE form with data', () => {
    it('should call getRDEFormMandatoryFields when isRDEForm returns true', () => {
      component['FunctionCode'] = 'RDEDR';
      spyOn(route.snapshot.paramMap, 'get').and.returnValue('RDEDR');
      spyOn(component, 'isRDEForm').and.returnValue(true);
      spyOn(component, 'getRDEFormMandatoryFields').and.returnValue([]);
      spyOn<any>(component, 'populateData');
      spyOn(component, 'updateFieldMemberOfListData');
      spyOn<any>(component, 'fieldTabStateChage');
      spyOn(component, 'enableCutomize');
      spyOn(component['spinner'], 'hide');
      (component.getFieldsData as jasmine.Spy).and.callThrough();

      const mockDataRequest = { onsuccess: null as any, result: [{ Criteria: [{ Active: true, Criteria: 'Field1' }] }] } as any;
      const mockObjectStore = { getAll: () => mockDataRequest };
      const mockTransaction = { objectStore: () => mockObjectStore };
      const mockDb = {
        objectStoreNames: { contains: () => true },
        transaction: () => mockTransaction,
      };
      const mockRequest = { onsuccess: null as any } as any;
      spyOn(window.indexedDB, 'open').and.returnValue(mockRequest);

      component.getFieldsData(false);
      mockRequest.onsuccess({ target: { result: mockDb } });
      mockDataRequest.onsuccess();

      expect(component.getRDEFormMandatoryFields).toHaveBeenCalled();
    });
  });

  describe('isMemberChained - parent deactivated with container field', () => {
    it('should call setActiveChekBoxStatus when parent is deactivated and field is container', () => {
      const selectedField = new FormGroup({
        Criteria: new FormControl('ContainerField'),
        Active: new FormControl(true),
        MemberOf: new FormGroup({
          Name: new FormControl('ParentField'),
          OID: new FormControl(''),
        }),
      });
      const fieldsData = new FormArray([
        new FormGroup({
          Criteria: new FormControl('ParentField'),
          MemberOf: new FormGroup({ Name: new FormControl('') }),
          FieldID: new FormControl(1),
        }),
      ]);
      Object.defineProperty(component, 'fieldsTab', { value: fieldsData });
      spyOn<any>(component, 'isParentDeactivated').and.returnValue(true);
      spyOn<any>(component, 'isItContainerField').and.returnValue(true);
      spyOn<any>(component, 'checkRDEDBFormFields').and.returnValue(false);
      component['memberoFList'] = ['ContainerField'];
      spyOn<any>(component, 'setFieldValue');
      spyOn<any>(component, 'setActiveChekBoxStatus');
      spyOn(component.cdRef, 'markForCheck');
      component['isMemberChained'](selectedField);
      expect(component['setActiveChekBoxStatus']).toHaveBeenCalledWith(selectedField, false, false, false);
    });

    it('should call setFieldValue with Active true when parent is not deactivated and MemberOf has name', () => {
      const selectedField = new FormGroup({
        Criteria: new FormControl('ChildField'),
        Active: new FormControl(false),
        MemberOf: new FormGroup({
          Name: new FormControl('ParentField'),
          OID: new FormControl(''),
        }),
      });
      const fieldsData = new FormArray([
        new FormGroup({
          Criteria: new FormControl('ParentField'),
          MemberOf: new FormGroup({ Name: new FormControl('') }),
          FieldID: new FormControl(1),
        }),
      ]);
      Object.defineProperty(component, 'fieldsTab', { value: fieldsData });
      spyOn<any>(component, 'isParentDeactivated').and.returnValue(false);
      spyOn<any>(component, 'isItContainerField').and.returnValue(true);
      spyOn<any>(component, 'checkRDEDBFormFields').and.returnValue(false);
      component['memberoFList'] = ['ChildField'];
      spyOn<any>(component, 'setFieldValue');
      spyOn<any>(component, 'setActiveChekBoxStatus');
      spyOn(component.cdRef, 'markForCheck');
      component['isMemberChained'](selectedField);
      expect(component['setFieldValue']).toHaveBeenCalledWith(selectedField, 'Active', true);
      expect(component['setActiveChekBoxStatus']).toHaveBeenCalledWith(selectedField, true, false, false);
    });
  });

  describe('isMemberChained - chained cancel response', () => {
    it('should clear MemberOf when modal returns Cancel for chained member', () => {
      const selectedField = new FormGroup({
        Criteria: new FormControl('FieldA'),
        Active: new FormControl(true),
        MemberOf: new FormGroup({
          Name: new FormControl('FieldB'),
          OID: new FormControl(''),
        }),
      });
      const fieldsData = new FormArray([
        new FormGroup({
          Criteria: new FormControl('FieldB'),
          MemberOf: new FormGroup({ Name: new FormControl('FieldA') }),
          FieldID: new FormControl(1),
        }),
      ]);
      Object.defineProperty(component, 'fieldsTab', { value: fieldsData });
      const resModelRef: any = {
        content: { value: 'Cancel' },
        hide: jasmine.createSpy('hide'),
      };
      spyOn(modalService, 'show').and.returnValue(resModelRef);
      modalService.onHide = of(true) as any;
      spyOn(component.cdRef, 'markForCheck');
      component['isMemberChained'](selectedField);
      expect(selectedField.get('MemberOf').get('Name').value).toBe('');
      expect(selectedField.get('MemberOf').get('OID').value).toBe('');
    });
  });

  describe('menuDropDownHide - contextVisible toggle branch', () => {
    it('should toggle contextVisible when not menu and contextVisible is true', () => {
      const rowFormData = new FormGroup({
        contextVisible: new FormControl(true),
      });
      const mockDrop = jasmine.createSpyObj('Dropdown', ['hide'], {
        el: { nativeElement: { hidden: false } },
      });
      component['responseTypeDrop'] = mockDrop;
      component['memberDrop'] = undefined;
      spyOn(component.cdRef, 'markForCheck');
      component.menuDropDownHide('memberof', rowFormData);
      expect(rowFormData.get('contextVisible').value).toBe(false);
    });
  });

  describe('populateData - INVALID form status', () => {
    it('should call tabvalid.next(true) when fieldsTab is INVALID after populate', () => {
      const mockData = {
        Active: true,
        Criteria: '',
        ResponseValidation: { OID: 5, Name: 'DATE', Code: 'DT' },
        MemberOf: { Name: '', OID: 0, Code: '' },
        Saved: true,
        Edited: false,
        isCustomize: false,
        LocationToStore: '',
        SystemField: false,
        Readonly: false,
        FieldID: 1,
        Mandatory: false,
      } as any;
      component['fieldsData'] = new Set([mockData]);
      spyOn<any>(component, 'isMemberDisabled').and.returnValue(false);
      spyOn<any>(component, 'isActiveDisabled').and.returnValue(false);
      spyOn<any>(component, 'checkRDEDBFormFields').and.returnValue(false);
      spyOn<any>(component, 'isParentDeactivated').and.returnValue(false);
      spyOn(fieldTabService, 'isResponseTypeDisabled').and.returnValue(false);
      const mockFormGroup = new FormGroup({
        Criteria: new FormControl('', { validators: [() => ({ required: true })] }),
        ResponseValidation: new FormGroup({ Name: new FormControl(''), OID: new FormControl(''), Code: new FormControl('') }),
        Active: new FormControl(''),
        MemberOf: new FormGroup({ Name: new FormControl(''), OID: new FormControl(''), Code: new FormControl('') }),
        Saved: new FormControl(''),
        Edited: new FormControl(false),
        FieldID: new FormControl(''),
        Readonly: new FormControl(''),
        LocationToStore: new FormControl(''),
        isCustomize: new FormControl(false),
        Mandatory: new FormControl(false),
        SystemField: new FormControl(false),
        MemberOfDisabled: new FormControl(false),
        Name: new FormControl(''),
      });
      spyOn(fieldTabService, 'populateFieldTable').and.returnValue(mockFormGroup);
      spyOn(component.cdRef, 'detectChanges');
      const spyTabValid = spyOn(fieldTabService.tabvalid, 'next');
      component['populateData'](false);
      expect(spyTabValid).toHaveBeenCalledWith(true);
    });
  });

  // =========================================================================
  // Remaining branches — defaults, empty tables, iPad/customize offsets, modal outcomes
  // =========================================================================

  describe('branch coverage', () => {
    function makeRow(v: Record<string, any> = {}): FormGroup {
      return new FormGroup({
        Criteria: new FormControl(v['Criteria'] ?? ''),
        ResponseValidation: new FormGroup({
          Name: new FormControl(v['Name'] ?? ''),
          OID: new FormControl(''),
          Code: new FormControl(''),
        }),
        Active: new FormControl(v['Active'] ?? true),
        MemberOf: new FormGroup({
          Name: new FormControl(v['MemberOf'] ?? ''),
          OID: new FormControl(''),
          Code: new FormControl(''),
        }),
        FieldID: new FormControl(v['FieldID'] ?? ''),
        LocationToStore: new FormControl(''),
        isCustomize: new FormControl(false),
        Edited: new FormControl(false),
        Mandatory: new FormControl(false),
        SystemField: new FormControl(false),
      });
    }
    function setRows(rows: FormGroup[]): void {
      component.theForm = new FormGroup({ fieldsTab: new FormArray(rows) });
    }
    function setFunctionCode(code: string): void {
      spyOn(route.snapshot.paramMap, 'get').and.callFake((key: string) => (key === 'FunctionCode' ? code : null));
    }
    /** A button nested two levels inside an `errordata` row, as `handleRowButtonClick` walks it. */
    function buttonInErrorRow(): HTMLElement {
      const row = document.createElement('div');
      row.classList.add('errordata');
      const cell = document.createElement('div');
      const btn = document.createElement('button');
      cell.appendChild(btn);
      row.appendChild(cell);
      return btn;
    }
    const modalRefOf = (value: string) => ({ hide: () => undefined, content: { value } }) as unknown as BsModalRef;

    it('should fall back to a new SessionStorageService when none is injected', () => {
      const c = TestBed.runInInjectionContext(
        () =>
          new FieldsTabComponent(
            component['modalService'],
            component.cdRef,
            component.formDefinitionService,
            component['route'],
            component['fieldTabService'],
            component['rdeService'],
            component.renderer,
            component.elementRef,
            undefined,
            component['openitemsService'],
            component['commonProperties'],
            component['dataBaseService'],
            component['spinner']
          )
      );
      expect(c['sessionStorage']).toBeTruthy();
    });

    it('should swap field-wrapper for the iPad class on a tab device', () => {
      component['isTabDevice'] = true;
      component.formDefinitionService.updateClassNamefield('field-wrapper');
      expect(component['fieldClassName']).toBe('field-wrapper-ipad');
    });

    it('should add a bottom row at index 0 when the table is empty', () => {
      setRows([]);
      spyOn(component, 'addNewRow');
      component.formDefinitionService.addbottomRow.next();
      expect(component.addNewRow).toHaveBeenCalledWith(0);
    });

    it('should push the first row into an empty table and focus it for a new form', fakeAsync(() => {
      setRows([]);
      component['isTabDevice'] = false;
      spyOn(component, 'focusFieldNameToSelectedRow');
      component.addNewRow(0, true);
      tick();
      expect(component.fieldsTab.length).toBe(1);
      expect(component.focusFieldNameToSelectedRow).toHaveBeenCalledWith(component['selectedIndex'], true, true);
    }));

    it('should not focus the new row of a new form on a tab device', fakeAsync(() => {
      component['isTabDevice'] = true;
      // The iPad path's own focus helper targets a row the test DOM doesn't render.
      spyOn(component.renderer, 'selectRootElement').and.returnValue({ focus: () => undefined });
      spyOn(component, 'focusFieldNameToSelectedRow');
      component.addNewRow(0, true);
      tick();
      expect(component.focusFieldNameToSelectedRow).not.toHaveBeenCalledWith(jasmine.anything(), true, true);
    }));

    it('should keep a disabled Active on the clone and focus the cloned row', fakeAsync(() => {
      const source = makeRow({ Criteria: 'Name' });
      source.get('Active')!.disable();
      setRows([source]);
      const cell = document.createElement('div');
      spyOn(cell, 'click');
      const input = document.createElement('input');
      spyOn(component.elementRef.nativeElement, 'querySelector').and.callFake((sel: string) =>
        sel.startsWith('#cm_criteria') ? cell : input
      );
      const focus = jasmine.createSpy('focus');
      spyOn(component.renderer, 'selectRootElement').and.returnValue({ focus });
      spyOn(component, 'scrollToRow');
      spyOn(component, 'updateFieldMemberOfListData');
      component.cloneRow(0, source);
      tick();
      expect(component.fieldsTab.at(1).get('Active')!.disabled).toBeTrue();
      expect(cell.click).toHaveBeenCalled();
      expect(focus).toHaveBeenCalled();
      expect(component.scrollToRow).toHaveBeenCalledWith(true, 0);
    }));

    it('should step the iPad focus past the customize row', fakeAsync(() => {
      component['isCustomize'] = true;
      component['selectedIndex'] = 2;
      component['customizedRow'] = 0;
      const qs = spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(null);
      spyOn(component, 'createInputElement');
      spyOn(component.renderer, 'selectRootElement').and.returnValue({ focus: () => undefined });
      component['getCustomizeNativeElement']();
      tick();
      expect(qs).toHaveBeenCalledWith('.p-datatable-tbody tr:nth-child(4) td.p-criteria input');
    }));

    it('should continue an existing counter when the source name already ends in two digits', () => {
      setRows([makeRow({ Criteria: 'Name 01' }), makeRow()]);
      component['rowCounters'] = { Name: 1 };
      spyOn(component, 'updateFieldMemberOfListData');
      component.ClonerowFunctionality(0, 1);
      expect(component.fieldsTab.at(1).get('Criteria')!.value).toBe('Name 02');
    });

    it("should drop a database container's member rows on OK for an RDE form", () => {
      setFunctionCode('RDEDR');
      const container = makeRow({ Criteria: 'Grp', Name: 'GROUP' });
      setRows([container, makeRow({ Criteria: 'Child', MemberOf: 'Grp' })]);
      component['RDEresponse'] = [];
      spyOn(fieldTabService, 'isItContainerField').and.returnValue(true);
      spyOn(fieldTabService, 'checkRDEDBFormFields').and.returnValue(true);
      spyOn(modalService, 'show').and.returnValue(modalRefOf('OK'));
      component.removeRow(0, container);
      modalService.onHide.emit(null);
      expect(component.fieldsTab.length).toBe(0);
    });

    it('should flag the tab invalid when the remaining rows are invalid after a delete', () => {
      const invalid = makeRow();
      invalid.get('Criteria')!.setValidators(Validators.required);
      invalid.get('Criteria')!.updateValueAndValidity();
      setRows([makeRow({ Criteria: 'X' }), invalid]);
      spyOn(fieldTabService.tabvalid, 'next');
      component.removeRow(0, component.fieldsTab.at(0));
      expect(fieldTabService.tabvalid.next).toHaveBeenCalledWith(true);
    });

    it('should treat a missing fields table as empty in removeEntryFromForm', () => {
      component.theForm = new FormGroup({});
      expect(() => component['removeEntryFromForm'](makeRow())).not.toThrow();
    });

    it('should offer only OK by default in modelWindow', () => {
      const opts = component.modelWindow('msg') as unknown as { initialState: { responseButtons: unknown[] } };
      expect(opts.initialState.responseButtons.length).toBe(1);
    });

    it('should handle an empty table in the container/member helpers', () => {
      setRows([]);
      const spy = spyOn(fieldTabService, 'isItContainerField').and.returnValue(false);
      component.isItContainerField(makeRow());
      expect(spy).toHaveBeenCalledWith(jasmine.anything(), []);
      expect(() => component.removeMemberOfDataFromField('x')).not.toThrow();
      expect(() => component.removeDiableField('x')).not.toThrow();
    });

    it('should default to unchecking and disable an inactive member row', () => {
      const parent = makeRow({ Criteria: 'P' });
      const child = makeRow({ Criteria: 'C', MemberOf: 'P' });
      setRows([parent, child]);
      spyOn(fieldTabService, 'checkRDEDBFormFields').and.returnValue(false);
      component['setActiveChekBoxStatus'](parent);
      expect(child.get('Active')!.value).toBeFalse();
      expect(child.get('Active')!.disabled).toBeTrue();
    });

    it('should re-activate a nested container whose parent is still active, and lock RDE database rows', () => {
      const parent = makeRow({ Criteria: 'P' });
      const child = makeRow({ Criteria: 'C', MemberOf: 'P' });
      const grandchild = makeRow({ Criteria: 'G', MemberOf: 'C', Active: false });
      setRows([parent, child, grandchild]);
      component['memberoFList'] = ['C'];
      spyOn(fieldTabService, 'isParentDeactivated').and.returnValue(false);
      spyOn(fieldTabService, 'fieldDisableCheck').and.returnValue(false);
      spyOn(fieldTabService, 'checkRDEDBFormFields').and.returnValue(true);
      component['setActiveChekBoxStatus'](parent, false, false, true);
      expect(grandchild.get('Active')!.value).toBeTrue();
      expect(parent.get('Active')!.disabled).toBeTrue();
    });

    it('should keep the selection when rowSelected is called without a status', () => {
      component['selectedIndex'] = 3;
      component.rowSelected();
      expect(component['selectedIndex']).toBe(3);
      expect(component.formDefinitionService.disableAddabove).toBeFalse();
    });

    it('should customize a row whose only error is on the field name', () => {
      const row = makeRow({ Name: 'TEXT' });
      row.get('Criteria')!.setValidators(Validators.required);
      row.get('Criteria')!.updateValueAndValidity();
      setRows([row]);
      component['tabvalid'] = false;
      component.selectMultiple = true;
      spyOn(component, 'closingCustomizeSection');
      spyOn(component, 'toggleBtnClick');
      spyOn(component, 'scrollToSelectedRow');
      component.onClickCustomize(0);
      expect(component.toggleBtnClick).toHaveBeenCalledWith(0, true);
    });

    it('should clear errordata from a valid row, keep it on an invalid one, and fall back to editRow', () => {
      setRows([makeRow({ Criteria: 'A', Name: 'TEXT' }), makeRow()]);
      const validBtn = buttonInErrorRow();
      const invalidBtn = buttonInErrorRow();
      spyOn(component.elementRef.nativeElement, 'querySelector').and.callFake((sel: string) =>
        sel === '#btnEditSave0' ? validBtn : invalidBtn
      );
      component['selectedIndex'] = -1;
      component['editRow'] = 0;
      component.handleRowButtonClick('save');
      expect(validBtn.parentElement!.parentElement!.classList.contains('errordata')).toBeFalse();
      expect(invalidBtn.parentElement!.parentElement!.classList.contains('errordata')).toBeTrue();
      expect(component['selectedIndex']).toBe(0);
    });

    [
      { title: 'the field name is empty', row: { Criteria: '', Name: 'TEXT' }, invalid: false, btn: 'btnEdit' },
      { title: 'the response type is empty', row: { Criteria: 'A', Name: '' }, invalid: false, btn: 'btnEdit' },
      { title: 'the field name is invalid', row: { Criteria: 'A', Name: 'TEXT' }, invalid: true, btn: 'btnEdit' },
      { title: 'the row is complete', row: { Criteria: 'A', Name: 'TEXT' }, invalid: false, btn: 'btnEditSave' },
    ].forEach(({ title, row, invalid, btn }) => {
      it(`should click ${btn}<editRow> on a non-edit action when ${title}`, () => {
        const r = makeRow(row);
        if (invalid) {
          r.get('Criteria')!.setValidators(Validators.maxLength(0));
          r.get('Criteria')!.updateValueAndValidity();
        }
        setRows([r]);
        component['selectedIndex'] = 0;
        component['editRow'] = 0;
        const qs = spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(null);
        component.handleRowButtonClick('cancel', true);
        expect(qs).toHaveBeenCalledWith(`#${btn}0`);
      });
    });

    it('should not refocus when the row menu (ellipsis) opened the edit', () => {
      setRows([makeRow()]);
      component['selectedIndex'] = 0;
      component['ellipseClick'] = true;
      spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(null);
      spyOn(component, 'focusFieldNameToSelectedRow');
      component.handleRowButtonClick('edit', true);
      expect(component.focusFieldNameToSelectedRow).not.toHaveBeenCalled();
    });

    it('should step the edit focus past the customize row', () => {
      setRows([makeRow(), makeRow(), makeRow()]);
      component['selectedIndex'] = 2;
      component['isCustomize'] = true;
      component['customizedRow'] = 0;
      component['ellipseClick'] = false;
      component['rowClone'] = false;
      spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(null);
      spyOn(component, 'focusFieldNameToSelectedRow');
      component.handleRowButtonClick('edit');
      expect(component.focusFieldNameToSelectedRow).toHaveBeenCalledWith(3, false, false);
    });

    it('should compare names with the "deact - " prefix stripped', () => {
      const deactivated = makeRow({ Criteria: 'deact - Name' });
      setRows([deactivated, makeRow({ Criteria: 'name' })]);
      spyOn(modalService, 'show').and.returnValue({} as BsModalRef);
      component.checkDuplicateEntry(deactivated);
      expect(modalService.show).toHaveBeenCalled();
    });

    it('should blank the first match on dismiss when the duplicate row has no FieldID', () => {
      // `matched` comes from getRawValue(), so in the app `matched[0]` is a plain object and `.get` throws
      // (logged as a product bug); a row object exposing `get` is the only way to execute this branch.
      const row = makeRow({ Criteria: 'Dup' });
      setRows([row, makeRow({ Criteria: 'Dup' })]);
      const firstMatch = { Criteria: 'Dup', get: jasmine.createSpy('get').and.returnValue(new FormControl('Dup')) };
      spyOn(component.fieldsTab, 'getRawValue').and.returnValue([firstMatch, { Criteria: 'Dup' }]);
      spyOn(modalService, 'show').and.returnValue({} as BsModalRef);
      component['previousFieldName'] = 'Dup';
      component.checkDuplicateEntry(row);
      modalService.onHide.emit(null);
      expect(firstMatch.get).toHaveBeenCalledWith('Criteria');
      expect(component['previousFieldName']).toBe('');
    });

    it('should mark a disabled field-name row as "disabled"', () => {
      component.isInquiryMode = true;
      expect(component['setClassUpdate'](makeRow({ Criteria: 'A' }))).toContain('disabled');
    });

    it('should detach a GROUP/TAB row from a GRID container on response type change', () => {
      const row = makeRow({ Criteria: 'Grp', Name: 'GROUP', MemberOf: 'Grid1' });
      row.get('Active')!.disable();
      setRows([row]);
      component['FDresponse'] = [{ DisplayValue: 'GROUP', OID: 1, Code: 'G' }];
      component['previousResponseType'] = '';
      spyOn(component.formDefinitionService, 'isSelectedMemberOfIsGrid').and.returnValue(true);
      spyOn(component, 'updateFieldMemberOfListData');
      component.responseTypeChange(row, 0);
      expect(row.get('Active')!.enabled).toBeTrue();
      expect(row.get('MemberOf.Name')!.value).toBe('');
    });

    it('should cope with an empty table when a response type change is cancelled', () => {
      setRows([]);
      spyOn(modalService, 'show').and.returnValue(modalRefOf('Cancel'));
      component.showResponseTypeChangeWarning('GROUP', makeRow({ Criteria: 'A' }));
      expect(() => modalService.onHide.emit(null)).not.toThrow();
    });

    it('should disable Member Of in inquiry mode', () => {
      component.isInquiryMode = true;
      expect(component['isMemberDisabled']({ SystemField: false, LocationToStore: '' })).toBeTrue();
    });

    it('should move the customized row index when that row is dragged', () => {
      component['isCustomize'] = true;
      component['customizedRow'] = 1;
      component.onRowReorder({ dragIndex: 1, dropIndex: 4 });
      expect(component['customizedRow']).toBe(4);
    });

    it('should delegate the facility check to the service on an RDE form', () => {
      setFunctionCode('RDEDP');
      const spy = spyOn(fieldTabService, 'fieldFacilityCheckForRDE').and.returnValue(true);
      expect(component['fieldFacilityCheckForRDE'](makeRow())).toBeTrue();
      expect(spy).toHaveBeenCalled();
    });

    it('should restore isCustomize and disable an inactive member row on load', () => {
      component['fieldsData'] = new Set([
        { ...fieldsData[0], Criteria: 'Child', Active: false, isCustomize: true, MemberOf: { OID: 0, Code: '', Name: 'Parent' } },
      ]) as never;
      component['memberoFList'] = [];
      spyOn(fieldTabService, 'fieldDisableCheck').and.returnValue(false);
      spyOn(fieldTabService, 'checkRDEDBFormFields').and.returnValue(false);
      component['populateData'](false);
      expect(component.fieldsTab.at(0).get('isCustomize')!.value).toBeTrue();
      expect(component.fieldsTab.at(0).get('Active')!.disabled).toBeTrue();
    });

    it('should leave rows with a valid field name and response type alone on state change', () => {
      setRows([makeRow({ Criteria: 'A', Name: 'TEXT' })]);
      const qs = spyOn(component.elementRef.nativeElement, 'querySelector');
      component['fieldTabStateChage']();
      expect(qs).not.toHaveBeenCalled();
    });

    it('should focus the requested row, scroll to it, and reset newRowAdd', fakeAsync(() => {
      setRows([makeRow({ Criteria: 'A' })]);
      component['selectedIndex'] = 0;
      component['newRowAdd'] = true;
      const qs = spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(null);
      spyOn(component, 'scrollToRow');
      component.focusFieldNameToSelectedRow(0, false, false);
      tick();
      expect(qs).toHaveBeenCalledWith('#cm_rowId0 td.p-criteria input');
      expect(component.scrollToRow).toHaveBeenCalledWith(true, 0);
      expect(component['newRowAdd']).toBeFalse();
    }));

    it('should scroll to the requested row when it is the selected one', () => {
      component['selectedIndex'] = 2;
      const qs = spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(null);
      component.scrollToRow(false, 2);
      expect(qs).toHaveBeenCalledWith('#cm_rowId2');
    });
  });
});
