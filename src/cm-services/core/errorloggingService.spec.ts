import { TestBed } from '@angular/core/testing';

import { CoreService, MidasFunctions, ModelError } from 'projects/cm-midas-api';
import { AuthenticationService } from 'src/cm-services/public-api';
import { CoreService as CommonService } from 'src/cm-services/core/core.service';
import { of } from 'rxjs';
import { HttpResponse } from '@angular/common/http';
import { ErrorLoggingService } from './errorLogging.service';

describe('ErrorLoggingService', () => {
  let service: ErrorLoggingService;
  let coreServiceSpy: jasmine.SpyObj<CoreService>;
  let authServiceSpy: jasmine.SpyObj<AuthenticationService>;
  let commonServiceSpy: jasmine.SpyObj<CommonService>;

  beforeEach(() => {
    coreServiceSpy = jasmine.createSpyObj('CoreService', ['saveErrorEntry']);
    authServiceSpy = jasmine.createSpyObj('AuthenticationService', ['getUser', 'getSessionId']);
    commonServiceSpy = jasmine.createSpyObj('CoreService', ['getCommonCodes']);

    TestBed.configureTestingModule({
      providers: [
        ErrorLoggingService,
        { provide: CoreService, useValue: coreServiceSpy },
        { provide: AuthenticationService, useValue: authServiceSpy },
        { provide: CommonService, useValue: commonServiceSpy }
      ]
    });

    service = TestBed.inject(ErrorLoggingService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should call saveErrorEntry with ModelError', () => {
    // Arrange
    const error = { message: 'Test error', code: 'E1', url: '/api/test', status: 500 };
    const user = { OID: 123 };
    const sessionId = 456;
    const commonCodes = { patientOID: 1, encounterOID: 2, episodeOID: 3, functionCode: MidasFunctions.AUR };

    authServiceSpy.getSessionId.and.returnValue(sessionId);
    commonServiceSpy.getCommonCodes.and.returnValue(commonCodes);
    coreServiceSpy.saveErrorEntry.and.returnValue(of(new HttpResponse({ body: 1 })));

    // Act
    service.logErrorToBE(error);

    // Assert
    expect(coreServiceSpy.saveErrorEntry).toHaveBeenCalled();
    const modelErrorArg = coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError;
    expect(modelErrorArg.Message).toBe('Test error');
    expect(modelErrorArg.ErrorID).toBe(0);
    expect(modelErrorArg.APIUrlInfo).toBe('/api/test');
    expect(modelErrorArg.StatusCode).toBe(500);
    expect(modelErrorArg.UserOID).toBe(123);
    expect(modelErrorArg.SessionID).toBe(456);
    expect(modelErrorArg.PatientOID).toBe(1);
    expect(modelErrorArg.EncounterOID).toBe(2);
    expect(modelErrorArg.EpisodeOID).toBe(3);
    expect(modelErrorArg.FuncCode).toBe('FUNC');
    expect(modelErrorArg.BrowserInfo).toContain(navigator.userAgent);
    expect(modelErrorArg.DeviceInfo).toContain(navigator.platform);
  });

  it('should deduplicate errors within the dedupe window', () => {
    const error = { message: 'Duplicate error', code: 'E2', url: '/api/dup', status: 400 };
      const user = {
          OID: 123,
          AuthFunctionsObj: {},      
          WorklistFunctionsObj: {}
      };
    const sessionId = 456;
    const commonCodes = { patientOID: 1, encounterOID: 2, episodeOID: 3, functionCode: MidasFunctions.AUR };

    authServiceSpy.getUser.and.returnValue(user);
    authServiceSpy.getSessionId.and.returnValue(sessionId);
    commonServiceSpy.getCommonCodes.and.returnValue(commonCodes);
    coreServiceSpy.saveErrorEntry.and.returnValue(of(new HttpResponse({ body: 1 })));

    service.logErrorToBE(error);
    service.logErrorToBE(error);

    expect(coreServiceSpy.saveErrorEntry).toHaveBeenCalledTimes(1);
  });
});