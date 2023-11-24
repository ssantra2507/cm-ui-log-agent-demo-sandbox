import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ChangeDetectorRef, SimpleChanges } from '@angular/core';

import { InstructionsTabComponent } from './instructions-tab.component';

describe('InstructionsTabComponent', () => {
  let component: InstructionsTabComponent;
  let fixture: ComponentFixture<InstructionsTabComponent>;
  let modalService: BsModalService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [InstructionsTabComponent],
      providers: [BsModalService, ChangeDetectorRef],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(InstructionsTabComponent);
    component = fixture.componentInstance;
    modalService = TestBed.inject(BsModalService);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`ngOnInit`, () => {
    it(`should Initialize Page Tracking`, () => {
      component.ngOnInit();
    });
  });

  xdescribe(`ngOnChanges`, () => {
    it(`should handle changes detection`, () => {
      const changes: SimpleChanges = {
        theModel: {
          currentValue: {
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
            SecureComments: false,
          },
          firstChange: true,
          previousValue: undefined,
          isFirstChange: undefined,
        },
      };
      component.theModel = {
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
        SecureComments: false,
      };
      fixture.detectChanges();
      component.ngOnChanges(changes);
    });
  });
});
