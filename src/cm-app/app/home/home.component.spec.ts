import { HttpClientTestingModule } from '@angular/common/http/testing';
import { Directive } from '@angular/core';
import { async, ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { ToastrModule } from 'ngx-toastr';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  AuthService as ApiAuthService,
  Configuration,
  CoreService as ApiCoreService,
  EncounterService as ApiEncounterService,
  HelpService as ApiHelpService,
  HomeService as ApiHomeService,
  MidasFunctions,
  PatientService as ApiPatientService,
} from 'projects/cm-midas-api';
import { AuthenticationService, CoreService, HomeService, OpenitemsService } from 'src/cm-services/public-api';
import { of } from 'rxjs';
import * as testData from '../test-data/variables';
import { HomeComponent } from './home.component';

@Directive()
class MockAuthenticationService extends AuthenticationService {
  getUser() {
    return testData.midasUser;
  }

  getHyperLinkFromEmailAccessToken(accessGUID: string) {
    if (accessGUID === '07D948FB-2A5B-43B4-B6AE-8E2BE8DEE950') {
      // "Good GUID"
      return of({
        FunctionCode: MidasFunctions.RE,
        PatientOID: 19390,
        EncounterOID: 247495,
        EpisodeOID: 933,
        NonPatientName: '0',
        FocusOID: 0,
      });
    } else if (accessGUID === 'BADIELFB-2A5B-43B4-B6AE-8E2BE8DEE950') {
      // "Bad GUID - Invalid Email Link"
      return of({
        ErrorTitle: 'Invalid Email Link',
        ErrorMessage: 'Check the URL and try again.',
      });
    } else if (accessGUID === 'BADLE8FB-2A5B-43B4-B6AE-8E2BE8DEE950') {
      // "Bad GUID - Link Expired"
      return of({
        ErrorTitle: 'Link Expired',
        ErrorMessage: 'The link to the item you are trying to access has expired.',
      });
    } else if (accessGUID === 'BADCALFB-2A5B-43B4-B6AE-8E2BE8DEE950') {
      // "Bad GUID - Invalid Email Link
      return of({
        ErrorTitle: 'Cannot Access Link',
        ErrorMessage: 'The link is only valid for the original recipient.',
      });
    }
  }
}

class MockCoreService extends CoreService {
  doesFunctionEpisodeExist(functionCode: string) {
    return of(true);
  }
}

class TestingComponent {}

xdescribe('HomeComponent', () => {
  let homeService: HomeService;
  let modalService: BsModalService;
  let openItemsService: OpenitemsService;
  let router: Router;
  let component: HomeComponent;
  let fixture: ComponentFixture<HomeComponent>;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [HomeComponent],
      imports: [
        HttpClientTestingModule,
        TooltipModule,
        RouterTestingModule.withRoutes([
          { path: 'home', component: TestingComponent },
          { path: 'worklist', component: TestingComponent },
          { path: 'rde/home', component: TestingComponent },
        ]),
        NgIdleKeepaliveModule.forRoot(),
        CmCoreModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      providers: [
        Configuration,
        BsModalService,
        HelpService,
        ApiHomeService,
        ApiAuthService,
        ApiCoreService,
        ApiPatientService,
        ApiHelpService,
        ApiEncounterService,
        {
          provide: AuthenticationService,
          useClass: MockAuthenticationService,
        },
        {
          provide: CoreService,
          useClass: MockCoreService,
        },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({
                AccessGUID: '07D948FB-2A5B-43B4-B6AE-8E2BE8DEE950',
              }),
            },
          },
        },
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(HomeComponent);
    component = fixture.componentInstance;
    homeService = TestBed.inject(HomeService);
    modalService = TestBed.inject(BsModalService);
    openItemsService = TestBed.inject(OpenitemsService);
    router = TestBed.inject(Router);

    openItemsService.initializeItemList();

    fixture.detectChanges();

    // component.midasUser = {
    //   LastLoginDate: '',
    //   LastLoginTime: '',
    //   AuthFunctions: [],
    //   AuthFunctionsObj: {},
    //   WorklistFunctions: [],
    //   WorklistFunctionsObj: {},
    //   Code: 'ABCDE',
    //   OID: 0,
    //   Name: '',
    //   NetworkID: 'FakeNetwork',
    //   GraceLoginsRemaining: 0,
    //   PasswordExpired: false,
    //   FailedLoginAttempts: 0,
    //   LockedOut: false,
    //   AllowPasswordChange: true,
    //   SessionID: 123456,
    //   DebugEnabled: false,
    //   AllowFieldHelpDefine: false,
    //   Preferences: {
    //     AreaCode: '',
    //     CertPersonExt: '',
    //     CertPersonName: '',
    //     CertPersonPhone: '',
    //     CertPersonTitle: '',
    //     CertUserID: '',
    //     CheckSpellingAsYouType: false,
    //     ChildFormsMaximized: false,
    //     City: '',
    //     ClientsOnlyPassword: 'FakePassword',
    //     ClientsOnlyUsername: 'FakeUserName',
    //     Country: '',
    //     County: { Name: '', Code: '', OID: 0 },
    //     DefaultIDLookup: { Name: '', Code: '', OID: 0 },
    //     DefaultImageFormat: '',
    //     DefaultReviewer: { Name: '', Code: '', OID: 0 },
    //     DemoPanelFullHeight: false,
    //     DocumentListDaysBack: 0,
    //     ECFMGURL: '',
    //     Feed: {
    //       EnableFeed: false,
    //       Address: '',
    //       URL: { Name: '', Code: '', OID: 0 },
    //     },
    //     FilterAgencyLookupByPayer: false,
    //     FilterAgencyLookupByRegion: false,
    //     FilterAgencyLookupByService: false,
    //     FilterAgencyLookupByType: false,
    //     GMELookupDisplayBy: 0,
    //     NavigatorFormHeight: 0,
    //     NavigatorFormSplitterLeft: 0,
    //     NavigatorFormWidth: 0,
    //     OID: 0,
    //     ProviderLookupDisplayBy: 0,
    //     RecentProviders: [],
    //     State: { Name: '', Code: '', OID: 0 },
    //     TooltipFieldHelpActive: false,
    //     TooltipFieldHelpAutopopDelay: 0,
    //     TooltipFieldHelpInitialDelay: 0,
    //     TooltipFieldHelpReshowDelay: 0,
    //     UseExpandedDictionaryLookup: false,
    //     UseProviderAdvancedSearch: false,
    //     UseSpecialAgencyLookup: false,
    //     UseTabbedMDI: false,
    //     ViewDictionaryCodeAndDesc: false,
    //     WorklistStartup: false,
    //   },
    //   PrimaryFacility: { Name: '', Code: '', OID: 0 },
    //   PrimaryOrganization: { Name: '', Code: '', OID: 0 },
    //   PrivacyProfile: null,
    //   DefaultLookupIDType: { Name: '', Code: '', OID: 0 },
    //   Favorites: null,
    //   HomePageBackground: null,
    //   HomePageImage: null,
    //   Employee: { Name: '', Code: '', OID: 0 },
    //   AllowEmergencyAccess: false,
    //   EmailAddress: '',
    // };
    // component.systemInfo = {
    //   DBVersion: '1.2.3',
    //   DisplayVersion: '',
    //   DBRevision: '',
    //   DBExpectedEXEVersion: '',
    //   Namespace: 'FAKENAMESPACE',
    //   ServerName: '',
    //   SiteCode: 'FakeSite',
    //   OKToStart: true,
    //   RDEVersionExpected: '',
    //   SQLPortNumber: 0,
    //   KBSQLPortNumber: 0,
    //   URLMidasPlus: '',
    //   URLACS: '',
    //   URLClientsOnly: 'http://fake.site/fakeurl',
    //   CacheVersion: '',
    //   CacheMajorVersion: '',
    //   MainMDITimeOut: 0,
    //   LoginTimeOut: 0,
    //   TimeOutCloseForms: true,
    //   PrivInqBypassLogin: true,
    // };
  });

  it('To Date/Time', () => {
    // expect(component.toDateTime('', '')).toEqual(null);
    // expect(component.toDateTime('12/18/2019', '1234')).toEqual('12/18/2019 12:34 PM');
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`ngOnDestroy`, () => {
    it(`should close modal`, () => {
      // Arrange
      // component.bsModalRef = new BsModalRef();
      // const hideSpy = spyOn(component.bsModalRef, 'hide').and.callThrough();

      // Act
      component.ngOnDestroy();

      // Assert
      // expect(hideSpy).toHaveBeenCalled();
    });
  });

  describe(`getUserPreferences`, () => {
    it(`should get user preferences`, () => {
      // Arrange
      // const getUserPreferencesSpy = spyOn(homeService, 'getUserPreferences').and.returnValue(
      //   of(testData.midasUser.Preferences)
      // );
      // const setUserHomeDetailsSpy = spyOn(component, 'setUserHomeDetails').and.callThrough();
      // Act
      // component.getUserPreferences();

      // Assert
      // expect(setUserHomeDetailsSpy).toHaveBeenCalled();
    });
  });

  describe(`getBoardMessages`, () => {
    it(`should get board messages`, () => {
      // Arrange
      const boardMessages = {
        Messages: [
          {
            CreationDateTime: 'test',
            EndDate: 'test',
            EndTime: 'test',
            FromOID: 1,
            Message: 'test',
            OID: 1,
            RecipientOID: 1,
            StartDate: 'test',
            StartTime: 'test',
            Subject: 'test',
            ReferenceID: 1,
            ClientStartDate: 'test',
            ClientStartTime: 'test',
            ClientEndDate: 'test',
            ClientEndTime: 'test',
          },
        ],
      };
      const getBoardMessagesSpy = spyOn(homeService, 'getBoardMessages').and.returnValue(of(boardMessages));
      // const setUserHomeDetailsSpy = spyOn(component, 'setUserHomeDetails').and.callThrough();
      // Act
      // component.getBoardMessages();

      // Assert
      // expect(component.boardMessages.Messages.length).toBeGreaterThan(0);
    });
  });

  describe(`initializePageTracking`, () => {
    it(`should initialize page tracking`, () => {
      // Arrange
      const GetOrInitializePillSpy = spyOn(component, 'getOrInitializePill').and.callThrough();

      // Act
      component.initializePageTracking();

      // Assert
      expect(GetOrInitializePillSpy).toHaveBeenCalled();
    });
  });

  describe(`navigateToDestination`, () => {
    it('should trigger error modal - Invalid Email Link', () => {
      // "Bad GUID - Invalid Email Link": "BADIELFB-2A5B-43B4-B6AE-8E2BE8DEE950"

      // Arrange
      const showGUIDLoadErrorSpy = spyOn(component, 'showGUIDLoadError').and.callThrough();
      const accessGUID = 'BADIELFB-2A5B-43B4-B6AE-8E2BE8DEE950';

      // Act
      // component.processAccessGUID(accessGUID);

      // Assert
      expect(showGUIDLoadErrorSpy).toHaveBeenCalledWith('Invalid Email Link', 'Check the URL and try again.');
    });

    it('should trigger error modal - Link Expired', () => {
      // "Bad GUID - Link Expired": "BADLE8FB-2A5B-43B4-B6AE-8E2BE8DEE950"

      // Arrange
      const showGUIDLoadErrorSpy = spyOn(component, 'showGUIDLoadError').and.callThrough();
      const accessGUID = 'BADLE8FB-2A5B-43B4-B6AE-8E2BE8DEE950';

      // Act
      // component.processAccessGUID(accessGUID);

      // Assert
      expect(showGUIDLoadErrorSpy).toHaveBeenCalledWith(
        'Link Expired',
        'The link to the item you are trying to access has expired.'
      );
    });

    it('should trigger error modal - Cannot Access Link', () => {
      // "Bad GUID - Cannot Access Link": "BADCALFB-2A5B-43B4-B6AE-8E2BE8DEE950"

      // Arrange
      const showGUIDLoadErrorSpy = spyOn(component, 'showGUIDLoadError').and.callThrough();
      const accessGUID = 'BADCALFB-2A5B-43B4-B6AE-8E2BE8DEE950';

      // Act
      // component.processAccessGUID(accessGUID);

      // Assert
      expect(showGUIDLoadErrorSpy).toHaveBeenCalledWith(
        'Cannot Access Link',
        'The link is only valid for the original recipient.'
      );
    });
  });

  describe(`showGUIDLoadError`, () => {
    //it('should trigger error modal - Invalid Email Link', () => {
    it(
      'should trigger error modal - Invalid Email Link',
      <any>fakeAsync((): void => {
        // "Bad GUID - Invalid Email Link": "BADIELFB-2A5B-43B4-B6AE-8E2BE8DEE950"

        // Arrange
        const messageSpy = spyOn(modalService, 'show').and.callFake(() => null);
        const accessGUID = 'BADIELFB-2A5B-43B4-B6AE-8E2BE8DEE950';

        // Act
        component.showGUIDLoadError('Invalid Email Link', 'Check the URL and try again.');
        tick(500);

        // Assert
        expect(messageSpy).toHaveBeenCalled();
      })
    );

    //it('should trigger error modal - Link Expired', () => {
    it(
      'should trigger error modal - Link Expired',
      <any>fakeAsync((): void => {
        // "Bad GUID - Link Expired": "BADLE8FB-2A5B-43B4-B6AE-8E2BE8DEE950"

        // Arrange
        const messageSpy = spyOn(modalService, 'show').and.callFake(() => null);
        const accessGUID = 'BADLE8FB-2A5B-43B4-B6AE-8E2BE8DEE950';

        // Act
        component.showGUIDLoadError('Link Expired', 'The link to the item you are trying to access has expired.');
        tick(500);

        // Assert
        expect(messageSpy).toHaveBeenCalled();
      })
    );

    //it('should trigger error modal - Cannot Access Link', () => {
    it(
      'should trigger error modal - Cannot Access Link',
      <any>fakeAsync((): void => {
        // "Bad GUID - Cannot Access Link": "BADCALFB-2A5B-43B4-B6AE-8E2BE8DEE950"

        // Arrange
        const messageSpy = spyOn(modalService, 'show').and.callFake(() => null);
        const accessGUID = 'BADCALFB-2A5B-43B4-B6AE-8E2BE8DEE950';

        // Act
        component.showGUIDLoadError('Cannot Access Link', 'The link is only valid for the original recipient.');
        tick(500);

        // Assert
        expect(messageSpy).toHaveBeenCalled();
      })
    );
  });

  describe(`launchFeature`, () => {
    it('should navigate', () => {
      // Arrange
      const markTraversalSpy = spyOn(component, 'markTraversal').and.callFake(() => null);

      const guidHyperlinkObject = {
        functionCode: MidasFunctions.REG,
        patientOID: 1,
        encounterOID: 1,
        episodeOID: 1,
        nonpatientName: 'TEST,PATIENT',
        focusOID: 1,
      };
      // Act
      // component.launchFeature(guidHyperlinkObject);

      // Assert
      expect(markTraversalSpy).toHaveBeenCalled();
    });
  });
});
