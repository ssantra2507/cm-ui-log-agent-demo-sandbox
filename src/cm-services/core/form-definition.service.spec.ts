import { HttpClientTestingModule } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FormDefinitionService } from './form-definition.service';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HomeService as ApiHomeService,
  FocusService as ApiFocusService,
  RDEService,
  FocusService,
  MidasFunctions,
  DictLookupParameters,
} from 'projects/cm-midas-api';
import { SelectItem } from 'primeng/api';
import { ExcludeList } from 'src/cm-model/form-definition';
import { Component } from '@angular/core';
import { Observable, of } from 'rxjs';

describe('RdeDefinitionService', () => {
  let service: FormDefinitionService;
  let serviceFocus: FocusService;
  let rdeService: RDEService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [ApiHomeService, ApiCoreService, ApiAuthService, ApiFocusService, RDEService],
    });
    service = TestBed.inject(FormDefinitionService);
    serviceFocus = TestBed.inject(FocusService);
    rdeService = TestBed.inject(RDEService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
  describe(`isRdeFormExist check`, () => {
    it(`should find the Focus ID`, () => {
      // Arrange
      const isRdeFormExistSpy = spyOn(rdeService, 'userFormDefnCheckName').and.callThrough();

      // Act
      service.isRdeFormExist('TEST');

      // Assert
      expect(isRdeFormExistSpy).toHaveBeenCalled();
    });
  });
  describe(`getRdeUserFormData`, () => {
    it(`should find the Focus ID`, () => {
      // Arrange
      const getRdeUserFormData = spyOn(serviceFocus, 'getUserFormDefinition').and.callThrough();

      // Act
      service.getRdeUserFormData(200);

      // Assert
      expect(getRdeUserFormData).toHaveBeenCalled();
    });
  });
  describe(`getFormOptions`, () => {
    it(`getFormOptions data`, () => {
      // Arrange
      const getRdeUserFormData = spyOn(rdeService, 'getFormOptions').and.callThrough();

      // Act
      service.getFormOptions(200);

      // Assert
      expect(getRdeUserFormData).toHaveBeenCalled();
    });
  });
  describe(`setRdeParameter`, () => {
    const RDEParameters = {
      EventDateHelpText: 'abc',
      FacilityIsDictionary: true,
      OccurredOnHelpText: 'rr',
      RDERiskScreen: true,
      RDEPatrelScreen: true,
      RDEEmployeeScreen: true,
    };
    it(`setRdeParameter`, () => {
      // Arrange
      const getRdeUserFormData = spyOn(rdeService, 'saveParameters').and.callThrough();

      // Act
      service.setRdeParameter(RDEParameters);

      // Assert
      expect(getRdeUserFormData).toHaveBeenCalled();
    });
  });
  it('should update the enableEditBInfoSubject with the provided class name', () => {
    const className = 'new-class-name';

    // Call the function to update the class name
    service.updateClassNamefield(className);

    // Get the latest value from the enableEditBInfo$ observable
    service.enableEditBInfo$.subscribe((value) => {
      // Expect that the value should be equal to the provided class name
      expect(value).toEqual(className);
    });
  });
  it('should update the PreviewClassSubject with the provided class name', () => {
    const className = 'new-preview-class';

    // Call the function to update the preview class name
    service.updateClassNameprev(className);

    // Get the latest value from the PreviewClass$ observable
    service.PreviewClass$.subscribe((value) => {
      // Expect that the value should be equal to the provided class name
      expect(value).toEqual(className);
    });
  });

  it('should trigger addtopRow', () => {
    spyOn(service.addtopRow, 'next');
    service.triggerAddtopRow();
    expect(service.addtopRow.next).toHaveBeenCalled();
  });

  it('should trigger addbottomRow', () => {
    spyOn(service.addbottomRow, 'next');
    service.triggerAddbottomRow();
    expect(service.addbottomRow.next).toHaveBeenCalled();
  });

  it('should trigger addaboveSelectedRow', () => {
    spyOn(service.addaboveSelectedRow, 'next');
    service.triggerAddaboveselectedRow();
    expect(service.addaboveSelectedRow.next).toHaveBeenCalled();
  });
  it('should trigger FavouriteClass', () => {
    spyOn(service.FavouriteClass, 'next');
    service.triggerClassToggleFav();
    expect(service.FavouriteClass.next).toHaveBeenCalled();
  });

  // it('should toggle addAbove', () => {
  //   spyOn(service.disableAddabove, 'next');
  //   const newValue = true;
  //   service.toggleAddAbove(newValue);
  //   expect(service.disableAddabove.next).toHaveBeenCalledWith(newValue);
  // });

  it('should toggle add above FD', () => {
    let initialValue = false;
    service.disableAddabove.next(initialValue);
  });

  it('should filter memberList correctly when rowData is Saved', () => {
    const rowData = {
      Active: true,
      Criteria: 'yesno',
      CriteriaCode: 'YB01',
      LocationToStore: 'locationStore',
      Mandatory: false,
      ResponseValidation: {
        OID: 19,
        Name: 'YES/NO',
        Code: 'YB',
      },
      Saved: true,
      MemberOf: {
        OID: 6,
        Name: 'Grid',
        Code: '',
      },
    };
    const MockMemberoFList: SelectItem[] = [
      {
        value: 'Grid',
      },
      {
        value: 'Group',
      },
      {
        value: 'Tab',
      },
    ];

    const MockfieldsData = [
      {
        Active: true,
        Criteria: 'yesno',
        LocationToStore: 'locationStore',
        ResponseValidation: {
          OID: 19,
          Name: 'YES/NO',
          Code: 'YB',
        },
        Saved: true,
        MemberOf: {
          OID: 6,
          Name: 'Grid',
          Code: '',
        },
      },
      {
        Active: true,
        Criteria: 'yesnoblank',
        LocationToStore: 'locationStore',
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
        LocationToStore: 'locationStore',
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
        LocationToStore: 'locationStore',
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
        LocationToStore: 'locationStore',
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
        Criteria: 'Grid',
        CriteriaCode: 'GD01',
        LocationToStore: 'locationStore',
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
        LocationToStore: 'locationStore',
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
        LocationToStore: 'locationStore',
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

    const filteredData = service.validateMemberOfList(rowData, MockMemberoFList, MockfieldsData);
    expect(filteredData.length).toEqual(4);
  });
  it('should filter memberList correctly when rowData is Saved', () => {
    const rowData = {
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
      LocationToStore: 'locationStore',
      MemberOf: {
        OID: 6,
        Name: 'Grid',
        Code: '',
      },
    };
    const MockMemberoFList: SelectItem[] = [
      {
        value: 'Grid',
      },
      {
        value: 'Group',
      },
      {
        value: 'Tab',
      },
    ];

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
        LocationToStore: 'locationStore',
        MemberOf: {
          OID: 6,
          Name: 'Grid',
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
        LocationToStore: 'locationStore',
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
        LocationToStore: 'locationStore',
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
        LocationToStore: 'locationStore',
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
        LocationToStore: 'locationStore',
        MemberOf: {},
      },
      {
        Active: true,
        Criteria: 'Grid',
        CriteriaCode: 'GD01',
        ResponseValidation: {
          OID: 28,
          Name: 'GRID',
          Code: 'GD',
        },
        Saved: true,
        LocationToStore: 'locationStore',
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
        LocationToStore: 'locationStore',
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
        LocationToStore: 'locationStore',
        MemberOf: {},
      },
    ];
    const filteredData = service.validateMemberOfList(rowData, MockMemberoFList, MockfieldsData);
    expect(filteredData.some((item) => item['value'] === 'GRID')).toBe(false);
  });

  it('should filter memberList correctly when rowData is not Saved', () => {
    const rowData = {
      Active: true,
      Criteria: 'yesno',
      CriteriaCode: 'YB01',
      Mandatory: false,
      ResponseValidation: {
        OID: 19,
        Name: 'YES/NO',
        Code: 'YB',
      },
      Saved: false,
      LocationToStore: '',
      MemberOf: {
        OID: 6,
        Name: 'Grid',
        Code: '',
      },
    };
    const MockMemberoFList: SelectItem[] = [
      {
        value: 'Grid',
      },
      {
        value: 'Group',
      },
      {
        value: 'Tab',
      },
    ];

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
        LocationToStore: 'locationStore',
        MemberOf: {
          OID: 6,
          Name: 'Grid',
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
        LocationToStore: 'locationStore',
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
        LocationToStore: 'locationStore',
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
        LocationToStore: 'locationStore',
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
        LocationToStore: 'locationStore',
        MemberOf: {},
      },
      {
        Active: true,
        Criteria: 'Grid',
        CriteriaCode: 'GD01',
        ResponseValidation: {
          OID: 28,
          Name: 'GRID',
          Code: 'GD',
        },
        Saved: true,
        LocationToStore: 'locationStore',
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
        LocationToStore: 'locationStore',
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
        LocationToStore: 'locationStore',
        MemberOf: {},
      },
    ];

    const filteredData = service.validateMemberOfList(rowData, MockMemberoFList, MockfieldsData);
    expect(filteredData.some((item) => item['value'] === 'GRID')).toBe(false);
  });

  it('should return true if memberOfItem matches the Criteria and ResponseValidation Name in fieldData', () => {
    // Arrange
    const memberOfItem = 'grid1';
    const type = 'GRID';
    const fieldData = [
      {
        Criteria: 'grid1',
        ResponseValidation: {
          Name: 'GRID',
        },
      },
      {
        Criteria: 'grid2',
        ResponseValidation: {
          Name: 'GROUP',
        },
      },
    ];
    const result = service.isSelectedMemberOfIsGrid(memberOfItem, fieldData, type);
    expect(result).toBe(true);
  });

  it('should return false if memberOfItem does not match the Criteria in fieldData', () => {
    const memberOfItem = 'grid3';
    const type = 'GRID';
    const fieldData = [
      {
        Criteria: 'grid1',
        ResponseValidation: {
          Name: 'GRID',
        },
      },
      {
        Criteria: 'grid2',
        ResponseValidation: {
          Name: 'GROUP',
        },
      },
    ];
    const result = service.isSelectedMemberOfIsGrid(memberOfItem, fieldData, type);
    expect(result).toBe(false);
  });

  it('should return false if memberOfItem matches the Criteria but type does not match ResponseValidation Name in fieldData', () => {
    const memberOfItem = 'grid1';
    const type = 'GROUP';
    const fieldData = [
      {
        Criteria: 'grid1',
        ResponseValidation: {
          Name: 'GRID',
        },
      },
      {
        Criteria: 'grid2',
        ResponseValidation: {
          Name: 'GROUP',
        },
      },
    ];
    const result = service.isSelectedMemberOfIsGrid(memberOfItem, fieldData, type);
    expect(result).toBe(false);
  });

  it('should return false if fieldData is empty', () => {
    const memberOfItem = 'grid1';
    const type = 'GRID';
    const fieldData = [];

    const result = service.isSelectedMemberOfIsGrid(memberOfItem, fieldData, type);
    expect(result).toBe(false);
  });

  it('should return filtered data when checkCondition is false', () => {
    const type = 'someType';
    const selectedRowData = { Criteria: 'criteriaValue' };
    const MockMemberoFList: SelectItem[] = [
      {
        value: 'GROUP1',
      },
      {
        value: 'TAB1',
      },
    ];
    const fieldData = [
      {
        Criteria: 'GROUP1',
        ResponseValidation: {
          Name: 'GROUP',
        },
      },
      {
        Criteria: 'TAB1',
        ResponseValidation: {
          Name: 'TAB',
        },
      },
    ];
    const checkCondition = false;

    const result: SelectItem<any>[] = service['extractDataFromTheList'](
      type,
      selectedRowData,
      MockMemberoFList,
      fieldData,
      checkCondition
    );
    expect(result).toEqual([{ value: 'GROUP1' }, { value: 'TAB1' }]);
  });

  it('should return filtered data when checkCondition is true', () => {
    const type = 'GRID';
    const selectedRowData = { Criteria: 'Group1' };
    const MockMemberoFList: SelectItem[] = [
      {
        value: 'GROUP',
      },
      {
        value: 'TAB',
      },
    ];
    const fieldData = [
      {
        Criteria: 'Group1',
        ResponseValidation: {
          Name: 'GROUP',
        },
      },
      {
        Criteria: 'Tab1',
        ResponseValidation: {
          Name: 'TAB',
        },
      },
    ];
    const checkCondition = true;
    const result = service['extractDataFromTheList'](
      type,
      selectedRowData,
      MockMemberoFList,
      fieldData,
      checkCondition
    );
    expect(result).toEqual([{ value: 'GROUP' }, { value: 'TAB' }]);
  });

  it('should return true if resType is in the exclude list', () => {
    const resType = 'excludedType';
    const filterList = 'filterA';
    ExcludeList[filterList] = ['excludedType'];
    const result = service.checkValidity(resType, filterList);
    expect(result).toBe(true);
  });
  it('should return false if resType is not in the exclude list', () => {
    const resType = 'nonExcludedType';
    const filterList = 'filterA';
    ExcludeList[filterList] = ['excludedType'];
    const result = service.checkValidity(resType, filterList);
    expect(result).toBe(false);
  });

  describe('ReturnMax', () => {
    it('should return the max FieldID + 1', () => {
      const fieldsData = [{ FieldID: 1 }, { FieldID: 5 }, { FieldID: 3 }];
      const result = service.ReturnMax(fieldsData);
      expect(result).toEqual(6);
    });

    it('should return the max FieldID + 1 when IDs are not sequential', () => {
      const fieldsData = [{ FieldID: 100 }, { FieldID: 53 }, { FieldID: 200 }];
      const result = service.ReturnMax(fieldsData);
      expect(result).toEqual(201);
    });
  });

  describe('updateFormDefType', () => {
    it('should set Risk', () => {
      const actual = 'Risk';
      const formDefinitionType = service.getFormDefinitionType('RDEDR');
      expect(formDefinitionType).toEqual(actual);
    });
    it('should set Employee Health', () => {
      const actual = 'Employee Health';
      const formDefinitionType = service.getFormDefinitionType('RDEEHE');
      expect(formDefinitionType).toEqual(actual);
    });
    it('should set Patient Relations', () => {
      const actual = 'Patient Relations';
      const formDefinitionType = service.getFormDefinitionType('RDEDP');
      expect(formDefinitionType).toEqual(actual);
    });
    it('should set Patient Relations', () => {
      const actual = 'Patient Relations';
      const formDefinitionType = service.getFormDefinitionType('RDEDPI');
      expect(formDefinitionType).toEqual(actual);
    });

    it('should set form response data', () => {
      const actual = 'process';
      const res = {
        Type: 'process',
      };
      const formDefinitionType = service.getFormDefinitionType('FD', res);
      expect(formDefinitionType).toEqual(actual);
    });

    it('should set form response data', () => {
      const actual = 'encounter';
      const res = {
        Type: 'encounter',
      };
      const formDefinitionType = service.getFormDefinitionType('FDI', res);
      expect(formDefinitionType).toEqual(actual);
    });
  });

  // describe('', () => {
  //   const formOID = 1;
  //   it('should set header items for activation', () => {
  //     const result = service.setHeaderItems(true, formOID, 'FD');

  //     expect(result.length).toBe(2); // Two items in the array
  //     expect(result[0]).toBe['Activate form']; // Check the first item
  //     expect(result[1]).toBe['View qualifying criteria']; // Check the second item
  //   });

  //   it('should set header items for deactivation', () => {
  //     const result = service.setHeaderItems(false, formOID, 'FD');

  //     expect(result.length).toBe(2); // Two items in the array
  //     expect(result[0]).toBe['Deactivate form']; // Check the first item
  //     expect(result[1]).toBe['View qualifying criteria']; // Check the second item
  //   });

  //   it('should set header items with hide state when formname is empty', () => {
  //     const result = service.setHeaderItems(true, 0, 'OtherFunctionCode');

  //     expect(result.length).toBe(0); // Two items in the array
  //   });

  //   it('should not include activation item when functionCode is ESD', () => {
  //     const result = service.setHeaderItems(true, formOID, 'ESD');
  //     expect(result.length).toBe(0); // No items in the array
  //   });

  //   it('should not include activation item when functionCode is ESDI', () => {
  //     const result = service.setHeaderItems(true, formOID, 'ESDI');
  //     expect(result.length).toBe(1); // No items in the array
  //   });

  //   it('should not include qualifying criteria item if functionCode is not FD', () => {
  //     const result = service.setHeaderItems(true, formOID, 'OtherFunctionCode');

  //     expect(result.length).toBe(1); // Only one item in the array
  //     expect(result[0]).toBe['Activate form']; // Check the first item
  //   });
  // });

  it('should return Observable<DictLookupResults> for FocusDefnLabelTypes', () => {
    const functionCode = MidasFunctions.RDEDR; // Replace with the appropriate value
    const expectedFilter = 'FocusDefnLabelTypes';
    spyOn(service['coreservice'], 'dictionaryLookup').and.returnValue(new Observable()); // Replace 'coreservice' with the actual service/method being called

    const result = service.getResponseType(functionCode);

    expect(result).toBeDefined();
    expect(service['coreservice'].dictionaryLookup).toHaveBeenCalledWith(
      jasmine.objectContaining<DictLookupParameters>({
        DictNum: 'CriteriaRespValid_94',
        Filter: expectedFilter,
        FunctionCode: functionCode,
      })
    );
  });

  it('should use existing data from sessionStorage for a functionCode that does not trigger API calls', () => {
    const existingData = { RDEDP: 'Existing RDEDP Data', Single: 'Existing Single Data' };
    spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(existingData));
    spyOn(sessionStorage, 'setItem');
    spyOn(service, 'getResponseType');

    service.ResponseType(MidasFunctions.RDEDP);

    expect(sessionStorage.setItem).not.toHaveBeenCalled();
    expect(service.getResponseType).not.toHaveBeenCalled();
  });

  it('should update sessionStorage for FD functionCode', (done) => {
    spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify({}));
    spyOn(sessionStorage, 'setItem');
    spyOn(service, 'getResponseType').and.returnValue(of({ Results: { Dict: 'FD Response' } }));
    //spyOn(service, 'forkJoin').and.returnValue(of([{ Results: { Dict: 'RDEDP Response' } }, { Results: { Dict: 'Single Response' } }]));

    service.ResponseType(MidasFunctions.FD);

    setTimeout(() => {
      expect(sessionStorage.setItem).toHaveBeenCalledWith(
        'responseType',
        JSON.stringify({ FD: 'FD Response', Single: 'FD Response' })
      );
      done();
    }, 0);
  });

  it('should trigger response type change with a valid response type', () => {
    // Spy on the subject or service method being called
    spyOn(service.updateReponseType, 'next');

    // Trigger the method
    service.triggerReponseTypeChange('');

    // Expectations
    expect(service.updateReponseType.next).toHaveBeenCalled();
  });
});
