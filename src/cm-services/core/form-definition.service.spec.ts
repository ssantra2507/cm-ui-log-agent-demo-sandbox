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
} from 'projects/cm-midas-api';

describe('RdeDefinitionService', () => {
  let service: FormDefinitionService;
  let serviceFocus: FocusService;
  let rdeService: RDEService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [ApiHomeService, ApiCoreService, ApiAuthService, ApiFocusService,RDEService],
    });
    service = TestBed.inject(FormDefinitionService);
    serviceFocus = TestBed.inject(FocusService);
    rdeService = TestBed.inject(RDEService)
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
      EventDateHelpText : "abc",
      FacilityIsDictionary : true,
      OccurredOnHelpText: "rr",
      RDERiskScreen: true,
      RDEPatrelScreen: true,
      RDEEmployeeScreen: true,
  }
    it(`setRdeParameter`, () => {
      // Arrange
      const getRdeUserFormData = spyOn(rdeService, 'saveParameters').and.callThrough();

      // Act
      service.setRdeParameter(RDEParameters);

      // Assert
      expect(getRdeUserFormData).toHaveBeenCalled();
    });
  });
});
