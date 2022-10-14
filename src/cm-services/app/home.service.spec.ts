import { HttpClient } from '@angular/common/http';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DomSanitizer } from '@angular/platform-browser';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { AuthenticationService, HomeService } from 'src/cm-services/public-api';
import { of, throwError } from 'rxjs';
import * as testData from 'src/cm-app/app/test-data/variables';
import { Directive } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ToastrModule } from 'ngx-toastr';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HomeService as ApiHomeService,
} from 'projects/cm-midas-api';

@Directive()
class MockAuthenticationService extends AuthenticationService {
  getUser() {
    return testData.midasUser;
  }
}

describe('HomeService', () => {
  let service: HomeService;
  let http: HttpClient;
  let authService: AuthenticationService;
  let sanitizer: DomSanitizer;
  let apiCoreService: ApiCoreService;
  let apiHomeService: ApiHomeService;

  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      providers: [
        {
          provide: AuthenticationService,
          useClass: MockAuthenticationService,
        },
        BsModalService,
        ComponentLoaderFactory,
        PositioningService,
        ApiHomeService,
        ApiCoreService,
        ApiAuthService,
      ],
    })
  );

  beforeEach(() => {
    service = TestBed.inject(HomeService);
    http = TestBed.inject(HttpClient);
    authService = TestBed.inject(AuthenticationService);
    sanitizer = TestBed.inject(DomSanitizer);
    apiCoreService = TestBed.inject(ApiCoreService);
    apiHomeService = TestBed.inject(ApiHomeService);
  });

  it('should be created', () => {
    const service: HomeService = TestBed.inject(HomeService);
    expect(service).toBeTruthy();
  });

  it('getWorkListLabel', () => {
    const service: HomeService = TestBed.inject(HomeService);
    expect(service.getWorkListLabel()).toEqual('');
  });

  describe(`getSystemInfo`, () => {
    it(`should get System Info`, () => {
      // Arrange
      const getSystemInfoSpy = spyOn(apiCoreService, 'getSystemInfo').and.callThrough();

      // Act
      service.getSystemInfo();

      // Assert
      expect(getSystemInfoSpy).toHaveBeenCalled();
    });
  });

  describe(`getIPAddress`, () => {
    it(`should get IP Address`, () => {
      // Arrange
      const getUserIPAddressSpy = spyOn(apiCoreService, 'getUserIPAddress').and.callThrough();

      // Act
      service.getIPAddress();

      // Assert
      expect(getUserIPAddressSpy).toHaveBeenCalled();
    });
  });

  describe(`getBoardMessages`, () => {
    it(`should get Board Messages`, () => {
      // Arrange
      const getMessageBoardMessagesSpy = spyOn(apiHomeService, 'getMessageBoardMessages').and.callThrough();

      // Act
      service.getBoardMessages();

      // Assert
      expect(getMessageBoardMessagesSpy).toHaveBeenCalled();
    });
  });

  describe(`getUserPreferences`, () => {
    // it(`should get User Preferences`, () => {
    //   // Arrange
    //   const getPreferencesSpy = spyOn(apiHomeService, 'getPreferences').and.callThrough();

    //   // Act
    //   // service.getUserPreferences();

    //   // Assert
    //   expect(getPreferencesSpy).toHaveBeenCalled();
    // });
  });

  describe(`saveUserPreferences`, () => {
    // it(`should save User Preferences`, () => {
    //   // Arrange
    //   const setPreferencesSpy = spyOn(apiHomeService, 'setPreferences').and.callThrough();
    //   const userSettings = {
    //     primaryFacility: { OID: 1, Name: 'test' },
    //     defaultId: { OID: 1, Name: 'test' },
    //     defaultReviewer: { OID: 1, Name: 'test' },
    //     defaultImageFormat: 'test',
    //     openWorklist: true,
    //     enableSpellChecker: true,
    //     expandPatientHeader: true,
    //     showFavorites: true,
    //     showReminderNotes: true,
    //   };

    //   // Act
    //   service.saveUserPreferences(true, { OID: 1, Name: 'test' }, 'test', 'test');

    //   // Assert
    //   expect(setPreferencesSpy).toHaveBeenCalled();
    // });
  });

  describe(`saveHomePreferences`, () => {
    it(`should save Home Preferences`, () => {
      // Arrange
      const setPreferencesSpy = spyOn(apiHomeService, 'setPreferences').and.callThrough();
      const userSettings:any = {
        primaryFacility: { OID: 1, Name: 'test' },
        defaultId: { OID: 1, Name: 'test' },
        defaultReviewer: { OID: 1, Name: 'test' },
        defaultImageFormat: 'test',
        openWorklist: true,
        enableSpellChecker: true,
        expandPatientHeader: true,
        showFavorites: true,
        showReminderNotes: true,
      };

      // Act
      service.saveHomePreferences(userSettings);

      // Assert
      expect(setPreferencesSpy).toHaveBeenCalled();
    });
  });

  describe(`getRSSContents`, () => {
    it(`should get RSS Contents`, () => {
      // Assert
      expect(service.getRSSContents({})).toBeTruthy();
    });
  });

  // describe(`getRSSFeedAddress`, () => {
  //   it(`should get RSS Feed Address`, () => {
  //     // Arrange
  //     const getUserDefnRSSFeedAddressSpy = spyOn(apiHomeService, 'getUserDefnRSSFeedAddress').and.callThrough();

  //     // Act
  //     // service.getRSSFeedAddress(1);
  //     // Assert
  //     expect(getUserDefnRSSFeedAddressSpy).toHaveBeenCalled();
  //   });
  // });

  describe(`deleteReminderNote`, () => {
    it(`should delete Reminder Note`, () => {
      // Arrange
      const deleteReminderNoteSpy = spyOn(apiHomeService, 'deleteReminderNote').and.callThrough();

      // Act
      service.deleteReminderNote(1);

      // Assert
      expect(deleteReminderNoteSpy).toHaveBeenCalled();
    });
  });

  describe(`saveReminderNote`, () => {
    it(`should save Reminder Note`, () => {
      // Arrange
      const setReminderNoteSpy = spyOn(apiHomeService, 'setReminderNote').and.callThrough();
      const reminderNote = {
        CreationDateTime: 'test',
        CreationDate: 'test',
        CreationTime: 'test',
        Message: 'test',
        Subject: 'test',
        NoteOID: 1,
        OID: 1,
        UserOID: 1,
        Select: true,
        OpenItemIndex: 1,
      };

      // Act
      service.saveReminderNote(reminderNote);

      // Assert
      expect(setReminderNoteSpy).toHaveBeenCalled();
    });
  });
});
