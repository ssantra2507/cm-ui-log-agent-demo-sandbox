import { ChangeDetectorRef, SimpleChanges } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import * as focusCriteriaDefnCriteriaMock from '../../../../cm-mock/focusCriteriaDefnCriteriaMock';

import { PromptTabComponent } from './prompt-tab.component';

describe('PromptTabComponent', () => {
  let component: PromptTabComponent;
  let fixture: ComponentFixture<PromptTabComponent>;
  let modalService: BsModalService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [PromptTabComponent],
      providers: [BsModalService, ChangeDetectorRef, ComponentLoaderFactory, PositioningService],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(PromptTabComponent);
    component = fixture.componentInstance;
    modalService = TestBed.inject(BsModalService);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`ngOnChanges`, () => {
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
              Name: 'TAB',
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
          Name: 'TAB',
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
      fixture.detectChanges();
      component.ngOnChanges(changes);
    });
  });

  describe(`checkFieldsToShow`, () => {
    it(`should hide alignment fields when response type is TAB or GRID`, () => {
      // Arrange
      component.theModel = focusCriteriaDefnCriteriaMock.mockTabName;
      component.theModel = focusCriteriaDefnCriteriaMock.mockGridName;

      // Act
      component.checkFieldsToShow();

      // Assert
      expect(component.fieldsToShow).toEqual(
        (component.fieldsToShow = {
          alignment : false
        })
      );
    });
  });

  it(`should show alignment fields when response type is anything else`, () => {
    // Arrange
    component.theModel = focusCriteriaDefnCriteriaMock.mockTestName;

    // Act
    component.checkFieldsToShow();

    // Assert
    expect(component.fieldsToShow).toEqual(
      (component.fieldsToShow = {
        alignment : true
      })
    );
  });
});
