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

  // it('should toggle addAbove', () => {
  //   spyOn(service.disableAddabove, 'next');
  //   const newValue = true;
  //   service.toggleAddAbove(newValue);
  //   expect(service.disableAddabove.next).toHaveBeenCalledWith(newValue);
  // });

  it('should toggle add above FD', () => {
    let initialValue = false;
    service.disableAddaboveFD.next(initialValue);

    service.toggleAddAboveFD(true);
    expect(service.disableAddaboveFD.value).toBe(true);

    service.toggleAddAboveFD(false);
    expect(service.disableAddaboveFD.value).toBe(false);
  });

  it('should toggle add above ESD', () => {
    let initialValue = true;
    service.disableAddaboveESD.next(initialValue);

    service.toggleAddAboveESD(false);
    expect(service.disableAddaboveESD.value).toBe(false);

    service.toggleAddAboveESD(true);
    expect(service.disableAddaboveESD.value).toBe(true);
  });

  it('should toggle add above RDE', () => {
    let initialValue = false;
    service.disableAddaboveRDE.next(initialValue);

    service.toggleAddAboveRDE(true);
    expect(service.disableAddaboveRDE.value).toBe(true);

    service.toggleAddAboveRDE(false);
    expect(service.disableAddaboveRDE.value).toBe(false);
  });
});
