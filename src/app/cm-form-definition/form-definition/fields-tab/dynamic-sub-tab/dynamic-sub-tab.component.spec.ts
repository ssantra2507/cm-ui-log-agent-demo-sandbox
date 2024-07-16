import { ComponentFixture, TestBed } from '@angular/core/testing';
import * as focusCriteriaDefnCriteriaMock from '../../../../cm-mock/focusCriteriaDefnCriteriaMock';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';

import { DynamicSubTabComponent } from './dynamic-sub-tab.component';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ChangeDetectorRef, SimpleChanges } from '@angular/core';
import { FormBuilder } from '@angular/forms';

describe('DynamicSubTabComponent', () => {
  let component: DynamicSubTabComponent;
  let fixture: ComponentFixture<DynamicSubTabComponent>;
  let modalService: BsModalService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [DynamicSubTabComponent],
      providers: [BsModalService, PositioningService, ChangeDetectorRef, FormBuilder, ComponentLoaderFactory],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(DynamicSubTabComponent);
    component = fixture.componentInstance;
    modalService = TestBed.inject(BsModalService);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`ngOnInit`, () => {
    it(`should Initialize Page Tracking`, () => {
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
        Criteria: 'XYZ',
        CriteriaCode: 'TX01',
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
        DisplayOrder: '3',
        SubcritDisplayOrder: 'None',
        StartCombinedFieldID: '',
        EndCombinedFieldID: '',
        StartDateFieldID: '',
        EndDateFieldID: '',
        StartTimeFieldID: '',
        EndTimeFieldID: '',
        FieldHeight: '',
        FieldID: 3,
        FieldValidation: '',
        FieldWidth: '210',
        GroupID: '',
        HideInStandardReports: false,
        HTMLCode: '',
        ImageFile: '',
        LayoutColumn: '',
        LayoutRow: '',
        LocationToStore: '19015||103',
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
          OID: 4,
          Name: 'TEXT',
          Code: 'TX',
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
      component.subTab = 'Text';
      component.ngOnInit();
    });
  });

  xdescribe(`buildSelectTypeModel`, () => {
    it(`should show/hide required fields when response type is Text`, () => {
      // Arrange
      const data = focusCriteriaDefnCriteriaMock.mockTestName;

      // Act
      component.buildSelectTypeModel(data);

      // Assert
      expect(component.selectedDisplay).toEqual(data.SubcritDisplayOrder);
      expect(component.dictionary).toEqual(data.MidicDictionary.Name);
      expect(component.theForm.value.dictionary).toEqual('FOCUS-SUBCRITERIA');
      expect(component.termsModel).toEqual(data.DictTermsToUse);
      expect(component.selectColumns).toEqual([ 'Subcriteria - tttt' ]);
      expect(component.selectSubCriteria).toEqual(data.SubCriteria);
    });
  });

  describe(`buildSelectTypeModel`, () => {
    it(`should show/hide required fields when response type is Text`, () => {
      // Arrange
      const data = focusCriteriaDefnCriteriaMock.mockTestName;

      // Act
      component.buildRadioModel(data);

      // Assert
      expect(component.selectSubCriteria).toEqual(data.RadioGroups);
    });
  });
});
