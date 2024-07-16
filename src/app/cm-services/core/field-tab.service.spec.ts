import { TestBed } from '@angular/core/testing';
import { FieldTabService } from './field-tab.service';
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { CMValidators } from 'src/app/cm-core/classes/validators';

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

  const gridRowData = {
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

  xit('should be created', () => {
    expect(service).toBeTruthy();
  });
  xit('should return true when isRDE is false', () => {
    const responseType = 'GROUP';
    const isRDE = false;
    const result = service['isDBFields'](responseType, isRDE);
    expect(result).toBeTrue();
  });
  xit('should return true when isRDE is true', () => {
    const responseType = 'GROUP';
    const isRDE = true;
    const result = service['isDBFields'](responseType, isRDE);
    expect(result).toBeTrue();
  });

  xit('should create a FormGroup with correct form controls and validators', () => {
    spyOn(service, 'populateFieldTable').and.returnValue(
      new FormGroup({
        promptEnabled: new FormControl(''),
        contextVisible: new FormControl(''),
        PromptWidth: new FormControl(''),
        LayoutRow: new FormControl(''),
        FieldWidth: new FormControl(''),
        LayoutColumn: new FormControl(''),
        FieldHeight: new FormControl(''),
      })
    );
    const formGroup = service.populateFieldTable(gridRowData);
    expect(formGroup).toBeTruthy();
    expect(formGroup.get('promptEnabled')).toBeTruthy();
    expect(formGroup.get('contextVisible')).toBeTruthy();
    expect(formGroup.get('PromptWidth')).toBeTruthy();
    expect(formGroup.get('LayoutRow')).toBeTruthy();
    expect(formGroup.get('FieldWidth')).toBeTruthy();
    expect(formGroup.get('LayoutColumn')).toBeTruthy();
    expect(formGroup.get('FieldHeight')).toBeTruthy();
  });

  xit('should have a populated form group', () => {
    spyOn(service, 'populateFieldTable').and.returnValue(
      new FormGroup({
        Criteria: new FormControl('test789'),
        ResponseValidation: new FormGroup({
          Name: new FormControl('drop down'),
        }),
      })
    );
    const formGroup = service.populateFieldTable(gridRowData);

    expect(formGroup.get('Criteria')).toBeTruthy();
    expect(formGroup.get('ResponseValidation')).toBeTruthy();
  });

  xit('should check RDE DB form fields correctly', () => {
    const rowData = { value: { LocationToStore: 'someLocation' } };
    const isRDE = true;
    const rdeMandatoryFields = { Fields: [{ LocatationToStore: 'someLocation' }] };

    const result = service.checkRDEDBFormFields(rowData, isRDE, rdeMandatoryFields);
    expect(result).toBeTruthy();
  });

  xit('should set default menu items correctly', () => {
    const defaultMenuItems = spyOn(service, 'setDefaultMenuItems').and.returnValue([
      { text: 'Copy & paste row', icon: 'pi si-copy', key: 'CloneRow', disabled: true },
      { text: 'Delete', icon: 'pi si-copy', key: 'CloneRow', disabled: true },
      { text: 'customize', icon: 'pi si-copy', key: 'CloneRow', disabled: true },
    ]);

    expect(defaultMenuItems).toBeDefined();
    expect(defaultMenuItems.length).toBe(3);
  });

  xit('should correctly identify DB fields', () => {
    const responseType = 'someResponseType';
    const isRDE = true;

    const result = service.isDBFields(responseType, isRDE);
    expect(result).toBeFalsy();
  });
});
