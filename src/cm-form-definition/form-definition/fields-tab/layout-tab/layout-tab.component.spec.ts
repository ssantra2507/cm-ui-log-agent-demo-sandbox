import { ComponentFixture, TestBed } from '@angular/core/testing';
import * as focusCriteriaDefnCriteriaMock from '../../../../cm-mock/focusCriteriaDefnCriteriaMock';

import { BsModalService } from 'ngx-bootstrap/modal';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';

import { LayoutTabComponent } from './layout-tab.component';
import { SimpleChanges } from '@angular/core';

describe('LayoutTabComponent', () => {
  let component: LayoutTabComponent;
  let fixture: ComponentFixture<LayoutTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [LayoutTabComponent],
      providers: [BsModalService, ComponentLoaderFactory, PositioningService],
    }).compileComponents();

    fixture = TestBed.createComponent(LayoutTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`ngOnChanges`, () => {
    it(`should handle changes detection`, () => {
      // Arrange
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
      component.theModel = focusCriteriaDefnCriteriaMock.mockTextName;
      fixture.detectChanges();

      // Act
      component.ngOnChanges(changes);
    });
  });

  describe(`checkFieldsToShow`, () => {
    it(`should show/hide required fields when response type is Text`, () => {
      // Arrange
      component.theModel = focusCriteriaDefnCriteriaMock.mockTextName;

      // Act
      component.checkFieldsToShow();

      // Assert
      expect(component.fieldsToShow).toEqual(
        (component.fieldsToShow = {
          promptWidth: true,
          fieldWidth: true,
          fieldHeight: false,
          layoutRow: true,
          layoutColumn: true,
        })
      );
    });

    it(`should show/hide required fields when response type is html code`, () => {
      // Arrange
      component.theModel = focusCriteriaDefnCriteriaMock.mockHtmlCodeName;

      // Act
      component.checkFieldsToShow();

      // Assert
      expect(component.fieldsToShow).toEqual(
        (component.fieldsToShow = {
          promptWidth: false,
          fieldWidth: false,
          fieldHeight: false,
          layoutRow: true,
          layoutColumn: true,
        })
      );
    });

    it(`should show/hide required fields when response type is html code`, () => {
      // Arrange
      component.theModel = focusCriteriaDefnCriteriaMock.mockCommentsName;

      // Act
      component.checkFieldsToShow();

      // Assert
      expect(component.fieldsToShow).toEqual(
        (component.fieldsToShow = {
          promptWidth: true,
          fieldWidth: true,
          fieldHeight: true,
          layoutRow: true,
          layoutColumn: true,
        })
      );
    });

    it(`should show/hide required fields when response type is Label`, () => {
      // Arrange
      component.theModel = focusCriteriaDefnCriteriaMock.mockLabelName;

      // Act
      component.checkFieldsToShow();

      // Assert
      expect(component.fieldsToShow).toEqual(
        (component.fieldsToShow = {
          promptWidth: true,
          fieldWidth: false,
          fieldHeight: false,
          layoutRow: true,
          layoutColumn: true,
        })
      );
    });

    it(`should show/hide required fields when response type is anything else`, () => {
      // Arrange
      component.theModel = focusCriteriaDefnCriteriaMock.mockTestName;

      // Act
      component.checkFieldsToShow();

      // Assert
      expect(component.fieldsToShow).toEqual(
        (component.fieldsToShow = {
          promptWidth: false,
          fieldWidth: false,
          fieldHeight: true,
          layoutRow: false,
          layoutColumn: false,
        })
      );
    });
  });
});
