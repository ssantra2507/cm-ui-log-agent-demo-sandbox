import { HttpClientTestingModule } from '@angular/common/http/testing';
import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalRef, BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { TabsModule } from 'ngx-bootstrap/tabs';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { ToastrModule } from 'ngx-toastr';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  HomeService as ApiHomeService,
  PatientService as ApiPatientService,
} from 'projects/cm-midas-api';
import { MidasUser } from 'src/cm-model/public-api';
import { AuthenticationService, HomeService } from 'src/cm-services/public-api';
import { of, throwError } from 'rxjs';
import { SettingsComponent } from './settings.component';

const midasUser: MidasUser = {
  LastLoginDate: '1',
  LastLoginTime: '1',
  AuthFunctions: [],
  AuthFunctionsObj: {},
  WorklistFunctions: [],
  WorklistFunctionsObj: {},
  Code: '',
  OID: 1,
  Name: 'Test',
  NetworkID: '',
  GraceLoginsRemaining: 0,
  PasswordExpired: false,
  FailedLoginAttempts: 0,
  LockedOut: false,
  AllowPasswordChange: false,
  SessionID: 1,
  DebugEnabled: false,
  AllowFieldHelpDefine: false,
  Preferences: {
    AreaCode: '',
    CertPersonExt: '',
    CertPersonName: '',
    CertPersonPhone: '',
    CertPersonTitle: '',
    CertUserID: '',
    CheckSpellingAsYouType: false,
    ChildFormsMaximized: false,
    City: '',
    ClientsOnlyPassword: '',
    ClientsOnlyUsername: '',
    Country: '',
    County: { OID: 1, Name: 'Test' },
    DefaultIDLookup: { OID: 1, Name: 'Test' },
    DefaultImageFormat: '',
    DefaultReviewer: { OID: 1, Name: 'Test' },
    DemoPanelFullHeight: false,
    DocumentListDaysBack: 1,
    ECFMGURL: '',
    Feed: {
      EnableFeed: false,
      Address: '',
      URL: { OID: 1, Name: 'Test' },
    },
    FilterAgencyLookupByPayer: false,
    FilterAgencyLookupByRegion: false,
    FilterAgencyLookupByService: false,
    FilterAgencyLookupByType: false,
    GMELookupDisplayBy: 1,
    NavigatorFormHeight: 1,
    NavigatorFormSplitterLeft: 1,
    NavigatorFormWidth: 1,
    OID: 1,
    ProviderLookupDisplayBy: 1,
    RecentProviders: [1],
    State: { OID: 1, Name: 'Test' },
    TooltipFieldHelpActive: false,
    TooltipFieldHelpAutopopDelay: 1,
    TooltipFieldHelpInitialDelay: 1,
    TooltipFieldHelpReshowDelay: 1,
    UseExpandedDictionaryLookup: false,
    UseProviderAdvancedSearch: false,
    UseSpecialAgencyLookup: false,
    UseTabbedMDI: false,
    ViewDictionaryCodeAndDesc: false,
    WorklistStartup: false,
  },
  PrimaryFacility: { OID: 1, Name: 'Test' },
  PrimaryOrganization: { OID: 1, Name: 'Test' },
  DefaultLookupIDType: { OID: 1, Name: 'Test' },
  Favorites: {
    Items: [
      {
        ButtonText: 'test',
        FunctionCode: null,
        FunctionMenuText: 'test',
        FunctionOID: 1,
        Focus: { OID: 1, Name: 'test' },
        _Function: { OID: 1, Name: 'test' },
        SubreportOID: 1,
      },
    ],
    WorklistRule: '',
    Facility: { OID: 1, Name: 'Test' },
  },
  HomePageBackground: {
    OID: 1,
    Name: '',
    DateModified: '',
    DateModifiedDisplay: '',
    FileSize: 1,
    FileSizeDisplay: '',
  },
  HomePageImage: {
    OID: 1,
    Name: '',
    DateModified: '',
    DateModifiedDisplay: '',
    FileSize: 1,
    FileSizeDisplay: '',
  },
  Employee: { OID: 1, Name: 'Test' },
  AllowEmergencyAccess: false,
  EmailAddress: '',
};

describe('SettingsComponent', () => {
  let authService: AuthenticationService;
  let homeService: HomeService;
  let component: SettingsComponent;
  let fixture: ComponentFixture<SettingsComponent>;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [SettingsComponent],
      imports: [
        FormsModule,
        RouterTestingModule,
        HttpClientTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ModalModule.forRoot(),
        TooltipModule.forRoot(),
        TypeaheadModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        CmCoreModule,
        TabsModule.forRoot(),
      ],
      providers: [
        BsModalService,
        BsModalRef,
        HttpClientTestingModule,
        HelpService,
        ApiCoreService,
        ApiAuthService,
        ApiHomeService,
        ApiPatientService,
        ApiHelpService,
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(SettingsComponent);
    component = fixture.componentInstance;
    authService = TestBed.get(AuthenticationService);
    homeService = TestBed.get(HomeService);
    fixture.detectChanges();

    spyOn(authService, 'getUser').and.callFake(() => midasUser);

    // component.userSettings = {
    //   primaryFacility: { OID: 0, Name: '', Code: '' },
    //   defaultId: { OID: 0, Name: '', Code: '' },
    //   defaultReviewer: { OID: 0, Name: '', Code: '' },
    //   enableSpellChecker: true,
    //   openWorklist: false,
    //   defaultImageFormat: '',
    //   // TODO: where do we get the other ones? Fake them for now...
    //   expandPatientHeader: true,
    //   showFavorites: true,
    //   showReminderNotes: true,
    // };
    component.midasUser = {
      LastLoginDate: '0',
      LastLoginTime: '0',
      AuthFunctions: [],
      AuthFunctionsObj: {},
      WorklistFunctions: [],
      WorklistFunctionsObj: {},
      Code: '',
      OID: 0,
      Name: '',
      NetworkID: '',
      GraceLoginsRemaining: 0,
      PasswordExpired: false,
      FailedLoginAttempts: 0,
      LockedOut: false,
      AllowPasswordChange: true,
      SessionID: 0,
      DebugEnabled: false,
      AllowFieldHelpDefine: true,
      Preferences: {
        AreaCode: '',
        CertPersonExt: '',
        CertPersonName: '',
        CertPersonPhone: '',
        CertPersonTitle: '',
        CertUserID: '',
        CheckSpellingAsYouType: false,
        ChildFormsMaximized: false,
        City: '',
        ClientsOnlyPassword: '',
        ClientsOnlyUsername: '',
        Country: '',
        County: { OID: 0, Name: '', Code: '' },
        DefaultIDLookup: { OID: 0, Name: '', Code: '' },
        DefaultImageFormat: '',
        DefaultReviewer: { OID: 0, Name: '', Code: '' },
        DemoPanelFullHeight: false,
        DocumentListDaysBack: 0,
        ECFMGURL: '',
        Feed: {
          EnableFeed: false,
          Address: '',
          URL: { OID: 0, Name: '', Code: '' },
        },
        FilterAgencyLookupByPayer: false,
        FilterAgencyLookupByRegion: false,
        FilterAgencyLookupByService: false,
        FilterAgencyLookupByType: false,
        GMELookupDisplayBy: 0,
        NavigatorFormHeight: 0,
        NavigatorFormSplitterLeft: 0,
        NavigatorFormWidth: 0,
        OID: 0,
        ProviderLookupDisplayBy: 0,
        RecentProviders: [],
        State: { OID: 0, Name: '', Code: '' },
        TooltipFieldHelpActive: false,
        TooltipFieldHelpAutopopDelay: 0,
        TooltipFieldHelpInitialDelay: 0,
        TooltipFieldHelpReshowDelay: 0,
        UseExpandedDictionaryLookup: false,
        UseProviderAdvancedSearch: false,
        UseSpecialAgencyLookup: false,
        UseTabbedMDI: false,
        ViewDictionaryCodeAndDesc: false,
        WorklistStartup: false,
      },
      PrimaryFacility: { OID: 0, Name: '', Code: '' },
      PrimaryOrganization: { OID: 0, Name: '', Code: '' },
      PrivacyProfile: {
        OID: 0,
        Name: '',
        Code: '',
        BlockLookupByName: false,
        BlockLookupByNumber: false,
        BlockEncDispPatLevelFunc: false,
        BlockContainsLookup: false,
        BlockHasDataLookup: false,
        BlockNonPatLookup: false,
        MinCharsLastName: 0,
        MinCharsFirstName: 0,
        SeekerBlockContainsLookup: false,
        SeekerBlockLookupByName: false,
        SeekerBlockLookupByProviderID: false,
        SeekerBlockLookupByOrgStaffID: false,
        SeekerBlockLookupByCurOnStaff: false,
        SeekerBlockLookupByNotCurOnStaf: false,
        SeekerBlockOrgsInBioFunctions: false,
        SeekerBlockPracticeData: false,
        SeekerBlockProviderTypes: [],
        SeekerBlockPrimarySvcDept: [],
        SeekerBlockSpecialties: [],
      },
      DefaultLookupIDType: { OID: 0, Name: '', Code: '' },
      Favorites: {
        Items: [],
        WorklistRule: '',
        Facility: { OID: 0, Name: '', Code: '' },
      },
      HomePageBackground: {
        OID: 0,
        Name: '',
        DateModified: '',
        DateModifiedDisplay: '',
        FileSize: 0,
        FileSizeDisplay: '',
      },
      HomePageImage: {
        OID: 0,
        Name: '',
        DateModified: '',
        DateModifiedDisplay: '',
        FileSize: 0,
        FileSizeDisplay: '',
      },
      Employee: { OID: 0, Name: '', Code: '' },
      AllowEmergencyAccess: false,
      EmailAddress: '',
    };
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  xdescribe(`save`, () => {
    it(`should save`, () => {
      // Arrange
      spyOn(homeService, 'saveHomePreferences').and.callFake(() => of(true));
      const closeSpy = spyOn(component, 'close').and.callFake(() => null);

      // Act
      component.save();

      // Assert
      expect(closeSpy).toHaveBeenCalled();
    });
  });

  describe(`save`, () => {
    it(`should save`, () => {
      // Arrange
      spyOn(homeService, 'saveHomePreferences').and.callFake(() => of(true));
      const closeSpy = spyOn(component, 'close').and.callFake(() => null);

      // Act
      component.save();

      // Assert
      expect(closeSpy).toHaveBeenCalled();
    });

    it(`should make sidebar not visible`, () => {
      // Arrange
      component.userSettings.showFavorites = false;
      component.userSettings.showReminderNotes = false;
      spyOn(homeService, 'saveHomePreferences').and.callFake(() => of(true));
      const setSideBarStateSpy = spyOn(authService, 'setSideBarState').and.callThrough();

      // Act
      component.save();

      // Assert
      expect(setSideBarStateSpy).toHaveBeenCalled();
    });

    it(`should settings message`, () => {
      // Arrange
      component.settingsMessage = 'test';
      const saveHomePreferencesSpy = spyOn(homeService, 'saveHomePreferences').and.callFake(() => of(true));

      // Act
      component.save();

      // Assert
      expect(saveHomePreferencesSpy).not.toHaveBeenCalled();
    });
  });
  describe('SCSS Verification', () => {
    it('.website-cred-label should have specified typography styles', () => {
      const websiteCredLabelStyles = getComputedStyle(
        fixture?.debugElement?.nativeElement?.querySelector('.website-cred-label')
      );

      expect(websiteCredLabelStyles.fontFamily).toBe('Lato');
      expect(websiteCredLabelStyles.fontSize).toBe('12px');
      expect(websiteCredLabelStyles.lineHeight).toBe('16px');
      expect(websiteCredLabelStyles.fontWeight).toBe('700');
      expect(websiteCredLabelStyles.color).toBe('rgb(45, 68, 96)');
      expect(websiteCredLabelStyles.paddingLeft).toBe('10px');
    });
  });
});
