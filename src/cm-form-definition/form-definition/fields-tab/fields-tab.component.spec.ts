import { ChangeDetectorRef, SimpleChanges } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ActivatedRoute } from '@angular/router';
import { cmFormDefinitionModule } from 'src/cm-form-definition/cm-form-definition.module';
import { ResponseDropDownType, UFDResponseTypes } from 'src/cm-model/form-definition';

import { FieldsTabComponent } from './fields-tab.component';

describe('FieldsTabComponent', () => {
  let component: FieldsTabComponent;
  let fixture: ComponentFixture<FieldsTabComponent>;
  let modalService: BsModalService;
  let route: ActivatedRoute;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [FieldsTabComponent],
      imports: [ReactiveFormsModule, cmFormDefinitionModule, ModalModule.forRoot()],
      providers: [BsModalService, ChangeDetectorRef, Utilities],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FieldsTabComponent);
    component = fixture.componentInstance;
    component.columns = ['Field Name', 'Response Type', 'Active', 'Mandatory', 'Member Of'];
    component.theModel = [{ Active: true }];
    modalService = TestBed.inject(BsModalService);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
    expect(component.ngOnInit).toHaveBeenCalled();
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

  describe(`ngOnChanges`, () => {
    it(`should handle changes detection`, () => {
      component.fieldsData = component.theModel;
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
      component.theModel = [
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
      component.displayDeactivatedItems = true;

      component.ngOnChanges(changes);
    });
  });

  describe(`getSubtabList`, () => {
    it(`should handle getSubtabList`, () => {
      const unselect: boolean = true;
      component.selectedField = null;
      const eventdata: any = {
        data: {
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
      };

      fixture.detectChanges();
      component.getSubtabList(eventdata, unselect);
    });
  });

  describe(`checkDynamicTab`, () => {
    it(`should handle checkDynamicTab`, () => {
      const subTab: string = 'test';
      component.checkDynamicTab(subTab);
    });
  });

  describe(`getResponseTypes`, () => {
    it(`should handle getResponseTypes`, () => {
      const eventdata: any = {
        data: {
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
            Name: 'SELECT SINGLE',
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
      };
      const actualResult = component.getResponseTypes(eventdata);
      expect(actualResult).toEqual(ResponseDropDownType);
    });
    it(`should handle getResponseTypes select multiple`, () => {
      const eventdata: any = {
        data: {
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
            Name: 'SELECT MULTIPLE',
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
      };
      const actualResult = component.getResponseTypes(eventdata);
      expect(actualResult).toBe(ResponseDropDownType);
    });

    it(`should handle getResponseTypes `, () => {
      const eventdata: any = {
        data: {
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
        },
      };
      const actualResult = component.getResponseTypes(eventdata);
      expect(actualResult).toBe(UFDResponseTypes);
    });
  });
});
