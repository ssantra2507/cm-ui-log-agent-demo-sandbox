import { TestBed } from '@angular/core/testing';
import { FieldTabService } from './field-tab.service';
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';

describe('FieldTabService', () => {
  let service: FieldTabService;
  let cmValidators: CMValidators;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [FieldTabService, FormBuilder, CMValidators],
    });
    service = TestBed.inject(FieldTabService);
    cmValidators = TestBed.inject(CMValidators);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
  it('should return true when isRDE is false', () => {
    const responseType = 'GROUP';
    const isRDE = false;
    const result = service['isDBFields'](responseType, isRDE);
    expect(result).toBeTrue();
  });
  it('should return true when isRDE is true', () => {
    const responseType = 'GROUP';
    const isRDE = true;
    const result = service['isDBFields'](responseType, isRDE);
    expect(result).toBeTrue();
  });

  it('should create a FormGroup with correct form controls and validators', () => {
    const rowData = {
      Active: true,
      AddValidationResponseType: '',
      AgeRange: '',
      CategoricalSourceFieldID: '',
      Criteria: 'Date',
      CriteriaCode: 'DT01',
      DictionaryNo: 0,
      DictionaryNumber: 'None',
      DictTermsToUse: 'None',
      Display: '',
      DisplayOnGrid: false,
      DisplayOrder: '1',
      SubcritDisplayOrder: 'None',
      EndCombinedFieldID: '',
      EndDateFieldID: '',
      EndTimeFieldID: '',
      FieldID: 4,
      FieldValidation: '',
      FieldWidth: '100',
      FieldHeight: '',
      GroupID: '',
      HideInStandardReports: false,
      HTMLCode: '',
      ImageFile: '',
      LayoutColumn: '',
      LayoutRow: '',
      LocationToStore: '10721||104',
      Mandatory: true,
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
        OID: 5,
        Name: 'DATE',
        Code: 'DT',
      },
      Saved: true,
      SecureComments: false,
      Sex: '',
      StartCombinedFieldID: '',
      StartDateFieldID: '',
      StartTimeFieldID: '',
      SystemField: false,
      TabName: '',
      TextValidation: {
        OID: 0,
        Name: '',
        Code: '',
      },
    };
    const formGroup = service.populateFieldTable(rowData);

    expect(formGroup).toBeTruthy();
    expect(formGroup.get('promptEnabled')).toBeTruthy();
    expect(formGroup.get('contextVisible')).toBeTruthy();
    expect(formGroup.get('PromptWidth')).toBeTruthy();
    expect(formGroup.get('LayoutRow')).toBeTruthy();
    expect(formGroup.get('FieldWidth')).toBeTruthy();
    expect(formGroup.get('LayoutColumn')).toBeTruthy();
    expect(formGroup.get('FieldHeight')).toBeTruthy();
  });

  it('should have a populated form group', () => {
    const rowData = {
      Active: true,
      AddValidationResponseType: '',
      AgeRange: '',
      CategoricalSourceFieldID: '',
      Criteria: 'Date',
      CriteriaCode: 'DT01',
      DictionaryNo: 0,
      DictionaryNumber: 'None',
      DictTermsToUse: 'None',
      Display: '',
      DisplayOnGrid: false,
      DisplayOrder: '1',
      SubcritDisplayOrder: 'None',
      EndCombinedFieldID: '',
      EndDateFieldID: '',
      EndTimeFieldID: '',
      FieldID: 4,
      FieldValidation: '',
      FieldWidth: '100',
      FieldHeight: '',
      GroupID: '',
      HideInStandardReports: false,
      HTMLCode: '',
      ImageFile: '',
      LayoutColumn: '',
      LayoutRow: '',
      LocationToStore: '10721||104',
      Mandatory: true,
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
        OID: 5,
        Name: 'DATE',
        Code: 'DT',
      },
      Saved: true,
      SecureComments: false,
      Sex: '',
      StartCombinedFieldID: '',
      StartDateFieldID: '',
      StartTimeFieldID: '',
      SystemField: false,
      TabName: '',
      TextValidation: {
        OID: 0,
        Name: '',
        Code: '',
      },
    };
    const formGroup = service.populateFieldTable(rowData);

    expect(formGroup.get('Criteria')).toBeTruthy();
    expect(formGroup.get('ResponseValidation')).toBeTruthy();
  });

  it('should check RDE DB form fields correctly', () => {
    const rowData = { value: { LocationToStore: 'someLocation' } };
    const isRDE = true;
    const rdeMandatoryFields = { Fields: [{ LocatationToStore: 'someLocation' }] };

    const result = service.checkRDEDBFormFields(rowData, isRDE, rdeMandatoryFields);
    expect(result).toBeTruthy();
  });

  it('should set default menu items correctly', () => {
    const rowData = {
      Active: true,
      AddValidationResponseType: '',
      AgeRange: '',
      CategoricalSourceFieldID: '',
      Criteria: 'Date',
      CriteriaCode: 'DT01',
      DictionaryNo: 0,
      DictionaryNumber: 'None',
      DictTermsToUse: 'None',
      Display: '',
      DisplayOnGrid: false,
      DisplayOrder: '1',
      SubcritDisplayOrder: 'None',
      EndCombinedFieldID: '',
      EndDateFieldID: '',
      EndTimeFieldID: '',
      FieldID: 4,
      FieldValidation: '',
      FieldWidth: '100',
      FieldHeight: '',
      GroupID: '',
      HideInStandardReports: false,
      HTMLCode: '',
      ImageFile: '',
      LayoutColumn: '',
      LayoutRow: '',
      LocationToStore: '10721||104',
      Mandatory: true,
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
        OID: 5,
        Name: 'DATE',
        Code: 'DT',
      },
      Saved: true,
      SecureComments: false,
      Sex: '',
      StartCombinedFieldID: '',
      StartDateFieldID: '',
      StartTimeFieldID: '',
      SystemField: false,
      TabName: '',
      TextValidation: {
        OID: 0,
        Name: '',
        Code: '',
      },
    };
    const definitionGridData = service.populateFieldTable(rowData);
    const isInquiryMode = false;
    const isRDE = false;
    const rdeFormMandatoryFields = null;

    const defaultMenuItems = service.setDefaultMenuItems(
      definitionGridData,
      isInquiryMode,
      isRDE,
      rdeFormMandatoryFields
    );

    expect(defaultMenuItems).toBeDefined();
    expect(defaultMenuItems.length).toBe(3);
  });

  it('should correctly identify DB fields', () => {
    const responseType = 'someResponseType';
    const isRDE = true;

    const result = service.isDBFields(responseType, isRDE);
    expect(result).toBeFalsy();
  });
});
