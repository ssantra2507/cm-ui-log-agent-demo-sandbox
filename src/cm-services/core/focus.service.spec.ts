import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FocusService } from './focus.service';
import { HttpClient } from '@angular/common/http';
import * as testData from 'src/cm-app/app/test-data/variables';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HomeService as ApiHomeService,
  FocusService as ApiFocusService,
} from 'projects/cm-midas-api';

describe('FocusService', () => {
  let service: FocusService;
  let http: HttpClient;
  let apiFocusService: ApiFocusService;
  let apiCoreService: ApiCoreService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [ApiHomeService, ApiCoreService, ApiAuthService, ApiFocusService],
    });
    service = TestBed.inject(FocusService);
    http = TestBed.inject(HttpClient);
    apiFocusService = TestBed.inject(ApiFocusService);
    apiCoreService = TestBed.inject(ApiCoreService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe(`findFocusID`, () => {
    it(`should find the Focus ID`, () => {
      // Arrange
      const focusLookupByIDAllTypesSpy = spyOn(apiFocusService, 'focusLookupByIDAllTypes').and.callThrough();

      // Act
      service.findFocusID('1', true);

      // Assert
      expect(focusLookupByIDAllTypesSpy).toHaveBeenCalled();
    });
  });

  describe(`autoAssignFocusID`, () => {
    it(`should get a new focus ID`, () => {
      // Arrange
      const focusIDAutoAssignSpy = spyOn(apiFocusService, 'focusIDAutoAssign').and.callThrough();

      // Act
      service.autoAssignFocusID('01/01/2020');

      // Assert
      expect(focusIDAutoAssignSpy).toHaveBeenCalled();
    });
  });

  describe(`getUserFieldDefinitionList`, () => {
    it(`should get User field definition`, () => {
      // Arrange
      const userFieldDefinitionSpy = spyOn(apiFocusService, 'getUserFieldDefinitionList').and.callThrough();

      // Act
      service.getUserFieldDefinitionList();

      // Assert
      expect(userFieldDefinitionSpy).toHaveBeenCalled();
    });
  });

  describe(`checkForDuplicateFocusID`, () => {
    it(`should determine if a form exists`, () => {
      // Arrange
      const duplicateIDCheckSpy = spyOn(apiFocusService, 'duplicateIDCheck').and.callThrough();

      // Act
      service.checkForDuplicateFocusID('20-172', 861, 0);
      // Assert
      expect(duplicateIDCheckSpy).toHaveBeenCalled();
    });
  });

  describe(`saveFocusEntry`, () => {
    it(`should save the focus form`, () => {
      // Arrange
      const saveUserFormSpy = spyOn(apiCoreService, 'saveUserForm').and.callThrough();

      // Act
      service.saveFocusEntry(testData.FocusEncounterEntry);

      // Assert
      expect(saveUserFormSpy).toHaveBeenCalled();
    });
  });

  describe(`deleteFocusProcessEntry`, () => {
    it(`should delete the Focus Process Entry`, () => {
      // Arrange
      const focusDeleteSpy = spyOn(apiFocusService, 'focusDelete').and.callThrough();

      // Act
      service.saveFocusEntry(testData.FocusEncounterEntry);
      service.deleteFocusProcessEntry(1830, 3);

      // Assert
      expect(focusDeleteSpy).toHaveBeenCalled();
    });
  });

  describe(`getFocusFiles`, () => {
    it(`should get the focus files`, () => {
      // Arrange
      const getFocusFilesSpy = spyOn(apiFocusService, 'getFocusFiles').and.callThrough();

      // Act
      service.getFocusFiles({});

      // Assert
      expect(getFocusFilesSpy).toHaveBeenCalled();
    });
  });

  describe(`setFocusFiles`, () => {
    it(`should set the focus files`, () => {
      // Arrange
      const setFocusFilesSpy = spyOn(apiFocusService, 'setFocusFiles').and.callThrough();

      // Act
      service.setFocusFiles([], {});

      // Assert
      expect(setFocusFilesSpy).toHaveBeenCalled();
    });
  });

  describe(`getProcessFocusLookupControlType`, () => {
    it(`should return correct form control type (null)`, () => {
      // Arrange
      // Act
      const ControlTypeValue = service.getProcessFocusLookupControlType(null);
      // Assert
      expect(ControlTypeValue).toEqual('');
    });

    it(`should return correct form control type ('')`, () => {
      // Arrange
      // Act
      const ControlTypeValue = service.getProcessFocusLookupControlType('');
      // Assert
      expect(ControlTypeValue).toEqual('');
    });

    it(`should return correct form control type (CombinedDateTime)`, () => {
      // Arrange
      // Act
      const ControlTypeValue = service.getProcessFocusLookupControlType('CombinedDateTime');
      // Assert
      expect(ControlTypeValue).toEqual('4FR');
    });

    it(`should return correct form control type (ElapsedCombinedDateTime)`, () => {
      // Arrange
      // Act
      const ControlTypeValue = service.getProcessFocusLookupControlType('ElapsedCombinedDateTime');
      // Assert
      expect(ControlTypeValue).toEqual('4FR');
    });

    it(`should return correct form control type (ElapsedTime)`, () => {
      // Arrange
      // Act
      const ControlTypeValue = service.getProcessFocusLookupControlType('ElapsedTime');
      // Assert
      expect(ControlTypeValue).toEqual('4FR');
    });

    it(`should return correct form control type (DateField)`, () => {
      // Arrange
      // Act
      const ControlTypeValue = service.getProcessFocusLookupControlType('DateField');
      // Assert
      expect(ControlTypeValue).toEqual('2FRFW');
    });

    it(`should return correct form control type (Computed)`, () => {
      // Arrange
      // Act
      const ControlTypeValue = service.getProcessFocusLookupControlType('Computed');
      // Assert
      expect(ControlTypeValue).toEqual('2FR');
    });

    it(`should return correct form control type (ElapsedDays)`, () => {
      // Arrange
      // Act
      const ControlTypeValue = service.getProcessFocusLookupControlType('ElapsedDays');
      // Assert
      expect(ControlTypeValue).toEqual('2FR');
    });

    it(`should return correct form control type (Numeric)`, () => {
      // Arrange
      // Act
      const ControlTypeValue = service.getProcessFocusLookupControlType('Numeric');
      // Assert
      expect(ControlTypeValue).toEqual('2FR');
    });

    it(`should return correct form control type (TimeField)`, () => {
      // Arrange
      // Act
      const ControlTypeValue = service.getProcessFocusLookupControlType('TimeField');
      // Assert
      expect(ControlTypeValue).toEqual('2FR');
    });

    it(`should return correct form control type (TextSingle)`, () => {
      // Arrange
      // Act
      const ControlTypeValue = service.getProcessFocusLookupControlType('TextSingle');
      // Assert
      expect(ControlTypeValue).toEqual('TXT');
    });

    it(`should return correct form control type (Categorical)`, () => {
      // Arrange
      // Act
      const ControlTypeValue = service.getProcessFocusLookupControlType('Categorical');
      // Assert
      expect(ControlTypeValue).toEqual('DDL');
    });

    it(`should return correct form control type (CheckBox)`, () => {
      // Arrange
      // Act
      const ControlTypeValue = service.getProcessFocusLookupControlType('CheckBox');
      // Assert
      expect(ControlTypeValue).toEqual('DDL');
    });

    it(`should return correct form control type (RadioGroup)`, () => {
      // Arrange
      // Act
      const ControlTypeValue = service.getProcessFocusLookupControlType('RadioGroup');
      // Assert
      expect(ControlTypeValue).toEqual('DDL');
    });

    it(`should return correct form control type (YesNo)`, () => {
      // Arrange
      // Act
      const ControlTypeValue = service.getProcessFocusLookupControlType('YesNo');
      // Assert
      expect(ControlTypeValue).toEqual('DDL');
    });

    it(`should return correct form control type (YesNoBlank)`, () => {
      // Arrange
      // Act
      const ControlTypeValue = service.getProcessFocusLookupControlType('YesNoBlank');
      // Assert
      expect(ControlTypeValue).toEqual('DDL');
    });

    it(`should return correct form control type (YesNoNABlank)`, () => {
      // Arrange
      // Act
      const ControlTypeValue = service.getProcessFocusLookupControlType('YesNoNABlank');
      // Assert
      expect(ControlTypeValue).toEqual('DDL');
    });

    it(`should return correct form control type (YesNoUnknown)`, () => {
      // Arrange
      // Act
      const ControlTypeValue = service.getProcessFocusLookupControlType('YesNoUnknown');
      // Assert
      expect(ControlTypeValue).toEqual('DDL');
    });

    it(`should return correct form control type (YesNoUnknownBlank)`, () => {
      // Arrange
      // Act
      const ControlTypeValue = service.getProcessFocusLookupControlType('YesNoUnknownBlank');
      // Assert
      expect(ControlTypeValue).toEqual('DDL');
    });

    it(`should return correct form control type (SelectSingleFromLookup)`, () => {
      // Arrange
      // Act
      const ControlTypeValue = service.getProcessFocusLookupControlType('SelectSingleFromLookup');
      // Assert
      expect(ControlTypeValue).toEqual('DIC');
    });

    it(`should return correct form control type (SelectSingleFromList)`, () => {
      // Arrange
      // Act
      const ControlTypeValue = service.getProcessFocusLookupControlType('SelectSingleFromList');
      // Assert
      expect(ControlTypeValue).toEqual('DIC');
    });
  });

  describe(`getProcessFocusLookupControlWidth`, () => {
    it(`should return correct form control width (null)`, () => {
      // Arrange
      // Act
      const ControlTypeWidth = service.getProcessFocusLookupControlWidth(null);
      // Assert
      expect(ControlTypeWidth).toEqual(0);
    });

    it(`should return correct form control width ('')`, () => {
      // Arrange
      // Act
      const ControlTypeWidth = service.getProcessFocusLookupControlWidth('');
      // Assert
      expect(ControlTypeWidth).toEqual(0);
    });

    it(`should return correct form control width (CombinedDateTime)`, () => {
      // Arrange
      // Act
      const ControlTypeWidth = service.getProcessFocusLookupControlWidth('CombinedDateTime');
      // Assert
      expect(ControlTypeWidth).toEqual(12);
    });

    it(`should return correct form control width (ElapsedCombinedDateTime)`, () => {
      // Arrange
      // Act
      const ControlTypeWidth = service.getProcessFocusLookupControlWidth('ElapsedCombinedDateTime');
      // Assert
      expect(ControlTypeWidth).toEqual(12);
    });

    it(`should return correct form control width (ElapsedTime)`, () => {
      // Arrange
      // Act
      const ControlTypeWidth = service.getProcessFocusLookupControlWidth('ElapsedTime');
      // Assert
      expect(ControlTypeWidth).toEqual(12);
    });

    it(`should return correct form control width (DateField)`, () => {
      // Arrange
      // Act
      const ControlTypeWidth = service.getProcessFocusLookupControlWidth('DateField');
      // Assert
      expect(ControlTypeWidth).toEqual(12);
    });

    it(`should return correct form control width (Computed)`, () => {
      // Arrange
      // Act
      const ControlTypeWidth = service.getProcessFocusLookupControlWidth('Computed');
      // Assert
      expect(ControlTypeWidth).toEqual(6);
    });

    it(`should return correct form control width (ElapsedDays)`, () => {
      // Arrange
      // Act
      const ControlTypeWidth = service.getProcessFocusLookupControlWidth('ElapsedDays');
      // Assert
      expect(ControlTypeWidth).toEqual(6);
    });

    it(`should return correct form control width (Numeric)`, () => {
      // Arrange
      // Act
      const ControlTypeWidth = service.getProcessFocusLookupControlWidth('Numeric');
      // Assert
      expect(ControlTypeWidth).toEqual(6);
    });

    it(`should return correct form control width (TimeField)`, () => {
      // Arrange
      // Act
      const ControlTypeWidth = service.getProcessFocusLookupControlWidth('TimeField');
      // Assert
      expect(ControlTypeWidth).toEqual(6);
    });

    it(`should return correct form control width (TextSingle)`, () => {
      // Arrange
      // Act
      const ControlTypeWidth = service.getProcessFocusLookupControlWidth('TextSingle');
      // Assert
      expect(ControlTypeWidth).toEqual(6);
    });

    it(`should return correct form control width (Categorical)`, () => {
      // Arrange
      // Act
      const ControlTypeWidth = service.getProcessFocusLookupControlWidth('Categorical');
      // Assert
      expect(ControlTypeWidth).toEqual(6);
    });

    it(`should return correct form control width (CheckBox)`, () => {
      // Arrange
      // Act
      const ControlTypeWidth = service.getProcessFocusLookupControlWidth('CheckBox');
      // Assert
      expect(ControlTypeWidth).toEqual(6);
    });

    it(`should return correct form control width (RadioGroup)`, () => {
      // Arrange
      // Act
      const ControlTypeWidth = service.getProcessFocusLookupControlWidth('RadioGroup');
      // Assert
      expect(ControlTypeWidth).toEqual(6);
    });

    it(`should return correct form control width (YesNo)`, () => {
      // Arrange
      // Act
      const ControlTypeWidth = service.getProcessFocusLookupControlWidth('YesNo');
      // Assert
      expect(ControlTypeWidth).toEqual(6);
    });

    it(`should return correct form control width (YesNoBlank)`, () => {
      // Arrange
      // Act
      const ControlTypeWidth = service.getProcessFocusLookupControlWidth('YesNoBlank');
      // Assert
      expect(ControlTypeWidth).toEqual(6);
    });

    it(`should return correct form control width (YesNoNABlank)`, () => {
      // Arrange
      // Act
      const ControlTypeWidth = service.getProcessFocusLookupControlWidth('YesNoNABlank');
      // Assert
      expect(ControlTypeWidth).toEqual(6);
    });

    it(`should return correct form control width (YesNoUnknown)`, () => {
      // Arrange
      // Act
      const ControlTypeWidth = service.getProcessFocusLookupControlWidth('YesNoUnknown');
      // Assert
      expect(ControlTypeWidth).toEqual(6);
    });

    it(`should return correct form control width (YesNoUnknownBlank)`, () => {
      // Arrange
      // Act
      const ControlTypeWidth = service.getProcessFocusLookupControlWidth('YesNoUnknownBlank');
      // Assert
      expect(ControlTypeWidth).toEqual(6);
    });

    it(`should return correct form control width (SelectSingleFromLookup)`, () => {
      // Arrange
      // Act
      const ControlTypeWidth = service.getProcessFocusLookupControlWidth('SelectSingleFromLookup');
      // Assert
      expect(ControlTypeWidth).toEqual(6);
    });

    it(`should return correct form control width (SelectSingleFromList)`, () => {
      // Arrange
      // Act
      const ControlTypeWidth = service.getProcessFocusLookupControlWidth('SelectSingleFromList');
      // Assert
      expect(ControlTypeWidth).toEqual(6);
    });
  });
});
