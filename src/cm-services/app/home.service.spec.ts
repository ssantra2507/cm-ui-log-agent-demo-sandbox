import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { of, throwError } from 'rxjs';
import { HomeService } from './home.service';
import { AuthenticationService } from '../core/authentication.service';
import { CommonPropertiesService } from '../core/common-properties.service';
import {
  CoreService as ApiCoreService,
  HomeService as ApiHomeService,
  HomePageUpdate,
  MidasPlusProduct,
} from 'projects/cm-midas-api';
import { ReminderNote, UserSettings } from 'src/cm-model/public-api';

describe('HomeService', () => {
  let service: HomeService;
  let httpMock: HttpTestingController;

  const mockDictTerm = { OID: 1, Name: 'test', Code: 'T' };

  const mockPreferences: any = {
    AreaCode: '',
    ClientsOnlyPassword: 'pass',
    ClientsOnlyUsername: 'user',
    DefaultIDLookup: mockDictTerm,
    DefaultImageFormat: '',
    DefaultReviewer: mockDictTerm,
    Feed: {
      EnableFeed: false,
      Address: '',
      URL: { OID: 1, Name: 'test', Code: '' },
    },
  };

  const mockMidasUser: any = {
    OID: 1,
    Name: 'test',
    Preferences: { ...mockPreferences },
    PrimaryFacility: mockDictTerm,
  };

  const apiHomeServiceMock = {
    getMessageBoardMessages: jasmine.createSpy('getMessageBoardMessages').and.returnValue(of({})),
    getPreferences: jasmine.createSpy('getPreferences').and.returnValue(of({})),
    setPreferences: jasmine.createSpy('setPreferences').and.returnValue(of(true)),
    getReminderNotes: jasmine.createSpy('getReminderNotes').and.returnValue(of({})),
    getUserRSSFeed: jasmine.createSpy('getUserRSSFeed').and.returnValue(of('<rss></rss>')),
    deleteReminderNote: jasmine.createSpy('deleteReminderNote').and.returnValue(of(true)),
    setReminderNote: jasmine.createSpy('setReminderNote').and.returnValue(of(true)),
    getHomePage: jasmine.createSpy('getHomePage').and.returnValue(of({})),
    getUserDefnRSSFeedAddress: jasmine.createSpy('getUserDefnRSSFeedAddress').and.returnValue(of('http://feed.url')),
  };

  const apiCoreServiceMock = {
    getSystemInfo: jasmine.createSpy('getSystemInfo').and.returnValue(of({})),
    getUserIPAddress: jasmine.createSpy('getUserIPAddress').and.returnValue(of('127.0.0.1')),
  };

  const authServiceMock = {
    getUser: jasmine.createSpy('getUser').and.returnValue(JSON.parse(JSON.stringify(mockMidasUser))),
    getSideBarState: jasmine.createSpy('getSideBarState').and.returnValue(false),
    setSideBarState: jasmine.createSpy('setSideBarState'),
  };

  const commonPropertiesMock = {
    setMidasUser: jasmine.createSpy('setMidasUser'),
  };

  const sanitizerMock = {
    sanitize: jasmine.createSpy('sanitize').and.callFake((_ctx: any, value: string) => value),
    bypassSecurityTrustHtml: jasmine.createSpy('bypassSecurityTrustHtml').and.callFake((v: string) => v),
  };

  beforeEach(() => {
    // Reset all spies before each test
    Object.values(apiHomeServiceMock).forEach((spy: any) => spy.calls?.reset());
    Object.values(apiCoreServiceMock).forEach((spy: any) => spy.calls?.reset());
    Object.values(authServiceMock).forEach((spy: any) => spy.calls?.reset());
    Object.values(commonPropertiesMock).forEach((spy: any) => spy.calls?.reset());
    Object.values(sanitizerMock).forEach((spy: any) => spy.calls?.reset());

    // Reset default return values
    authServiceMock.getUser.and.returnValue(JSON.parse(JSON.stringify(mockMidasUser)));
    authServiceMock.getSideBarState.and.returnValue(false);

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        HomeService,
        { provide: ApiHomeService, useValue: apiHomeServiceMock },
        { provide: ApiCoreService, useValue: apiCoreServiceMock },
        { provide: AuthenticationService, useValue: authServiceMock },
        { provide: DomSanitizer, useValue: sanitizerMock },
        { provide: CommonPropertiesService, useValue: commonPropertiesMock },
      ],
    });

    service = TestBed.inject(HomeService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('should initialize holdLatestRSSFeeds with loading HTML', () => {
      expect(service.holdLatestRSSFeeds.value).toBe('<div class="happytext">Loading...</div>');
    });

    it('should initialize holdLatestHomePage with null', () => {
      expect(service.holdLatestHomePage.value).toBeNull();
    });

    it('should initialize notificationIndicatorOn as false', () => {
      expect(service.notificationIndicatorOn).toBeFalse();
    });

    it('should initialize sidebarRSSFeedOn as false', () => {
      expect(service.sidebarRSSFeedOn).toBeFalse();
    });

    it('should set activeIcon to empty string when sidebar is not active', () => {
      expect(service.activeIcon).toBe('');
    });
  });

  describe('getSystemInfo', () => {
    it('should call apiCoreService.getSystemInfo', () => {
      service.getSystemInfo();
      expect(apiCoreServiceMock.getSystemInfo).toHaveBeenCalled();
    });
  });

  describe('getIPAddress', () => {
    it('should call apiCoreService.getUserIPAddress', () => {
      service.getIPAddress();
      expect(apiCoreServiceMock.getUserIPAddress).toHaveBeenCalled();
    });
  });

  describe('getBoardMessages', () => {
    it('should call apiHomeService.getMessageBoardMessages', () => {
      service.getBoardMessages();
      expect(apiHomeServiceMock.getMessageBoardMessages).toHaveBeenCalled();
    });
  });

  describe('getUserPreferences', () => {
    it('should call apiHomeService.getPreferences', () => {
      service.getUserPreferences();
      expect(apiHomeServiceMock.getPreferences).toHaveBeenCalled();
    });
  });

  describe('setUserPreferences', () => {
    it('should call apiHomeService.setPreferences with given preferences', () => {
      const prefs: any = { AreaCode: '123' };
      service.setUserPreferences(prefs);
      expect(apiHomeServiceMock.setPreferences).toHaveBeenCalledWith(prefs);
    });
  });

  describe('saveUserCOWPreferences', () => {
    it('should update ClientsOnly credentials on midasUser and call setPreferences', () => {
      service.saveUserCOWPreferences('newUser', 'newPass');

      expect(authServiceMock.getUser).toHaveBeenCalled();
      expect(commonPropertiesMock.setMidasUser).toHaveBeenCalled();
      expect(apiHomeServiceMock.setPreferences).toHaveBeenCalled();

      const calledPrefs = apiHomeServiceMock.setPreferences.calls.mostRecent().args[0];
      expect(calledPrefs.ClientsOnlyUsername).toBe('newUser');
      expect(calledPrefs.ClientsOnlyPassword).toBe('newPass');
    });
  });

  describe('saveHomePreferences', () => {
    const mockUserSettings: UserSettings = {
      primaryFacility: { OID: 2, Name: 'Facility' },
      defaultId: { OID: 3, Name: 'ID' },
      defaultReviewer: { OID: 4, Name: 'Reviewer' },
      defaultImageFormat: 'PNG',
      openWorklist: true,
      enableSpellChecker: true,
      expandPatientHeader: false,
      showFavorites: true,
      showReminderNotes: true,
      clientUsername: 'cowUser',
      clientPassword: 'cowPass',
      rssFeed: { OID: 5, Name: 'Feed' },
      showFeed: true,
    };

    it('should return null when midasUser is null', () => {
      authServiceMock.getUser.and.returnValue(null);
      const result = service.saveHomePreferences(mockUserSettings);
      expect(result).toBeNull();
    });

    it('should map all userSettings fields to midasUser preferences', () => {
      // Use user with existing Feed
      apiHomeServiceMock.getHomePage.and.returnValue(of({ HasWorklistEntries: {} }));
      service.saveHomePreferences(mockUserSettings);

      expect(apiHomeServiceMock.setPreferences).toHaveBeenCalled();
      expect(commonPropertiesMock.setMidasUser).toHaveBeenCalled();

      const calledPrefs = apiHomeServiceMock.setPreferences.calls.mostRecent().args[0];
      expect(calledPrefs.DefaultIDLookup).toEqual(mockUserSettings.defaultId);
      expect(calledPrefs.DefaultReviewer).toEqual(mockUserSettings.defaultReviewer);
      expect(calledPrefs.CheckSpellingAsYouType).toEqual(mockUserSettings.enableSpellChecker);
      expect(calledPrefs.WorklistStartup).toEqual(mockUserSettings.openWorklist);
      expect(calledPrefs.DefaultImageFormat).toEqual(mockUserSettings.defaultImageFormat);
      expect(calledPrefs.DemoPanelFullHeight).toEqual(mockUserSettings.expandPatientHeader);
      expect(calledPrefs.ClientsOnlyUsername).toEqual(mockUserSettings.clientUsername);
      expect(calledPrefs.ClientsOnlyPassword).toEqual(mockUserSettings.clientPassword);
      expect(calledPrefs.Feed.EnableFeed).toEqual(mockUserSettings.showFeed);
      expect(calledPrefs.Feed.URL).toEqual(mockUserSettings.rssFeed);
    });

    it('should create Feed object when midasUser.Preferences.Feed is null', () => {
      const userWithoutFeed = JSON.parse(JSON.stringify(mockMidasUser));
      userWithoutFeed.Preferences.Feed = null;
      authServiceMock.getUser.and.returnValue(userWithoutFeed);
      apiHomeServiceMock.getHomePage.and.returnValue(of({ HasWorklistEntries: {} }));

      service.saveHomePreferences(mockUserSettings);

      expect(apiHomeServiceMock.setPreferences).toHaveBeenCalled();
      const calledPrefs = apiHomeServiceMock.setPreferences.calls.mostRecent().args[0];
      expect(calledPrefs.Feed).toBeTruthy();
      expect(calledPrefs.Feed.EnableFeed).toBe(true);
    });

    it('should include PrimaryFacility in the preferences payload', () => {
      apiHomeServiceMock.getHomePage.and.returnValue(of({ HasWorklistEntries: {} }));
      service.saveHomePreferences(mockUserSettings);

      const calledPrefs = apiHomeServiceMock.setPreferences.calls.mostRecent().args[0];
      expect(calledPrefs.PrimaryFacility).toEqual(mockUserSettings.primaryFacility);
    });

    it('should call setHomePageDetails with DefaultReviewer', () => {
      spyOn(service, 'setHomePageDetails');
      service.saveHomePreferences(mockUserSettings);
      expect(service.setHomePageDetails).toHaveBeenCalledWith(mockUserSettings.defaultReviewer);
    });
  });

  describe('getReminderNotes', () => {
    it('should call apiHomeService.getReminderNotes', () => {
      service.getReminderNotes();
      expect(apiHomeServiceMock.getReminderNotes).toHaveBeenCalled();
    });
  });

  describe('getRSSContents', () => {
    it('should return not-configured message when feedOid is falsy and user has no feed', async () => {
      const userNoFeed = JSON.parse(JSON.stringify(mockMidasUser));
      userNoFeed.Preferences.Feed.URL.OID = 0;
      authServiceMock.getUser.and.returnValue(userNoFeed);

      const result = await service.getRSSContents(null);
      expect(result).toContain('RSS feed is not configured');
    });

    it('should use dictionary OID when dictionary is provided and process RSS', async () => {
      const xmlData = '<?xml version="1.0"?><rss><channel><title>Test</title></channel></rss>';
      const xsltData = '<?xml version="1.0"?><xsl:stylesheet xmlns:xsl="http://www.w3.org/1999/XSL/Transform" version="1.0"><xsl:template match="/"><div>output</div></xsl:template></xsl:stylesheet>';

      apiHomeServiceMock.getUserRSSFeed.and.returnValue(of(xmlData));
      spyOn<any>(service, 'getWebContent').and.returnValue(of(xsltData));

      const result = await service.getRSSContents({ OID: 99, Name: 'test' });
      expect(result).toBeTruthy();
      expect(apiHomeServiceMock.getUserRSSFeed).toHaveBeenCalledWith(99);
    });

    it('should use user preference feed OID when dictionary is null', async () => {
      // User has feed OID = 1
      apiHomeServiceMock.getUserRSSFeed.and.returnValue(throwError(() => new Error('fail')));

      const result = await service.getRSSContents(null);
      expect(result).toContain('Failed to load News Service');
    });

    it('should return error message when getUserRSSFeed fails', async () => {
      apiHomeServiceMock.getUserRSSFeed.and.returnValue(throwError(() => new Error('Network error')));

      const result = await service.getRSSContents({ OID: 5, Name: 'test' });
      expect(result).toContain('Failed to load News Service');
    });

    it('should update holdLatestRSSFeeds on error', async () => {
      apiHomeServiceMock.getUserRSSFeed.and.returnValue(throwError(() => new Error('fail')));
      spyOn(service, 'updateLatestRSSFeeds');

      await service.getRSSContents({ OID: 5, Name: 'test' });
      expect(service.updateLatestRSSFeeds).toHaveBeenCalledWith(
        jasmine.stringContaining('Failed to load News Service')
      );
    });

    it('should update holdLatestRSSFeeds with not-configured when no feedOid', async () => {
      authServiceMock.getUser.and.returnValue({
        Preferences: { Feed: { URL: { OID: 0 } } },
      });
      spyOn(service, 'updateLatestRSSFeeds');

      await service.getRSSContents(null);
      expect(service.updateLatestRSSFeeds).toHaveBeenCalledWith(
        jasmine.stringContaining('RSS feed is not configured')
      );
    });
  });

  describe('deleteReminderNote', () => {
    it('should call apiHomeService.deleteReminderNote with correct OID', () => {
      service.deleteReminderNote(42);
      expect(apiHomeServiceMock.deleteReminderNote).toHaveBeenCalledWith(42);
    });
  });

  describe('saveReminderNote', () => {
    it('should call apiHomeService.setReminderNote with mapped fields', () => {
      const note: ReminderNote = {
        Message: 'msg',
        Subject: 'subj',
        OID: 10,
        Select: false,
        OpenItemIndex: 0,
      } as any;

      service.saveReminderNote(note);
      expect(apiHomeServiceMock.setReminderNote).toHaveBeenCalledWith({
        Message: 'msg',
        Subject: 'subj',
        NoteOID: 10,
      });
    });
  });

  describe('getWorkListLabel', () => {
    it('should return empty string by default', () => {
      expect(service.getWorkListLabel()).toBe('');
    });
  });

  describe('worklistButtonShown', () => {
    it('should return false by default', () => {
      expect(service.worklistButtonShown()).toBeFalse();
    });
  });

  describe('setHomePageDetails', () => {
    it('should set workListLabel to "You have worklist entries." when HasDefaultReviewer and HasEntries are true', () => {
      const response: any = {
        HasWorklistEntries: { HasDefaultReviewer: true, HasEntries: true },
      };
      apiHomeServiceMock.getHomePage.and.returnValue(of(response));

      service.setHomePageDetails({ OID: 1, Name: 'Reviewer' });

      expect(service.getWorkListLabel()).toBe('You have worklist entries.');
      expect(service.worklistButtonShown()).toBeTrue();
    });

    it('should set workListLabel to "You do not have worklist entries." when HasDefaultReviewer is true but HasEntries is false', () => {
      const response: any = {
        HasWorklistEntries: { HasDefaultReviewer: true, HasEntries: false },
      };
      apiHomeServiceMock.getHomePage.and.returnValue(of(response));

      service.setHomePageDetails({ OID: 1, Name: 'Reviewer' });

      expect(service.getWorkListLabel()).toBe('You do not have worklist entries.');
      expect(service.worklistButtonShown()).toBeFalse();
    });

    it('should set workListLabel to "No default reviewer assigned." when HasDefaultReviewer is false', () => {
      const response: any = {
        HasWorklistEntries: { HasDefaultReviewer: false },
      };
      apiHomeServiceMock.getHomePage.and.returnValue(of(response));

      service.setHomePageDetails({ OID: 1, Name: 'Reviewer' });

      expect(service.getWorkListLabel()).toBe('No default reviewer assigned.');
      expect(service.worklistButtonShown()).toBeFalse();
    });

    it('should update holdLatestHomePage with response', () => {
      const response: any = { HasWorklistEntries: {} };
      apiHomeServiceMock.getHomePage.and.returnValue(of(response));

      service.setHomePageDetails({ OID: 1, Name: 'Reviewer' });

      expect(service.holdLatestHomePage.value).toEqual(response);
    });

    it('should call setNotificationIndicator with response', () => {
      const response: any = { HasWorklistEntries: {} };
      apiHomeServiceMock.getHomePage.and.returnValue(of(response));
      spyOn(service, 'setNotificationIndicator');

      service.setHomePageDetails({ OID: 1, Name: 'Reviewer' });

      expect(service.setNotificationIndicator).toHaveBeenCalledWith(response);
    });

    it('should handle null DefaultReviewer using optional chaining', () => {
      const response: any = { HasWorklistEntries: {} };
      apiHomeServiceMock.getHomePage.and.returnValue(of(response));

      service.setHomePageDetails(null);

      // null?.OID is undefined, getHomePageUpdate defaults reviewerOID=0
      expect(apiHomeServiceMock.getHomePage).toHaveBeenCalled();
    });
  });

  describe('getHomePageUpdate', () => {
    it('should call apiHomeService.getHomePage with defaults', () => {
      service.getHomePageUpdate();
      expect(apiHomeServiceMock.getHomePage).toHaveBeenCalledWith(0, 'CareMgmt');
    });

    it('should call apiHomeService.getHomePage with provided arguments', () => {
      service.getHomePageUpdate(5, 'MidasPlus' as MidasPlusProduct);
      expect(apiHomeServiceMock.getHomePage).toHaveBeenCalledWith(5, 'MidasPlus');
    });
  });

  describe('saveUserPreferences', () => {
    it('should update Feed and COW credentials and call setPreferences', () => {
      const rssFeed = { OID: 10, Name: 'MyFeed' };
      service.saveUserPreferences(true, rssFeed as any, 'cowUser', 'cowPass');

      expect(apiHomeServiceMock.setPreferences).toHaveBeenCalled();
      const calledPrefs = apiHomeServiceMock.setPreferences.calls.mostRecent().args[0];
      expect(calledPrefs.Feed.EnableFeed).toBeTrue();
      expect(calledPrefs.Feed.URL).toEqual(rssFeed);
      expect(calledPrefs.ClientsOnlyUsername).toBe('cowUser');
      expect(calledPrefs.ClientsOnlyPassword).toBe('cowPass');
    });

    it('should create Feed object when Preferences.Feed is null', () => {
      const userNoFeed = JSON.parse(JSON.stringify(mockMidasUser));
      userNoFeed.Preferences.Feed = null;
      authServiceMock.getUser.and.returnValue(userNoFeed);

      const rssFeed = { OID: 10, Name: 'MyFeed' };
      service.saveUserPreferences(false, rssFeed as any, 'u', 'p');

      const calledPrefs = apiHomeServiceMock.setPreferences.calls.mostRecent().args[0];
      expect(calledPrefs.Feed).toBeTruthy();
      expect(calledPrefs.Feed.EnableFeed).toBeFalse();
    });
  });

  describe('getRSSFeedAddress', () => {
    it('should call apiHomeService.getUserDefnRSSFeedAddress with feedOID', () => {
      service.getRSSFeedAddress(7);
      expect(apiHomeServiceMock.getUserDefnRSSFeedAddress).toHaveBeenCalledWith(7);
    });
  });

  describe('loadRSSContents', () => {
    it('should call getRSSContents with the provided data', () => {
      spyOn(service, 'getRSSContents');
      const rssData = { OID: 1, Name: 'feed' };
      service.loadRSSContents(rssData);
      expect(service.getRSSContents).toHaveBeenCalledWith(rssData);
    });
  });

  describe('updateLatestRSSFeeds', () => {
    it('should emit the provided value on holdLatestRSSFeeds', () => {
      service.updateLatestRSSFeeds('<div>New Feed</div>');
      expect(service.holdLatestRSSFeeds.value).toBe('<div>New Feed</div>');
    });
  });

  describe('sidebarToggleRSSFeed', () => {
    it('should toggle sidebarRSSFeedOn from false to true', () => {
      service.sidebarRSSFeedOn = false;
      service.sidebarToggleRSSFeed();
      expect(service.sidebarRSSFeedOn).toBeTrue();
      expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, true);
    });

    it('should toggle sidebarRSSFeedOn from true to false', () => {
      service.sidebarRSSFeedOn = true;
      service.sidebarToggleRSSFeed();
      expect(service.sidebarRSSFeedOn).toBeFalse();
      expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, true);
    });
  });

  describe('updateLatestHomePage', () => {
    it('should emit the provided value on holdLatestHomePage', () => {
      const data = { test: 'data' };
      service.updateLatestHomePage(data);
      expect(service.holdLatestHomePage.value).toEqual(data);
    });
  });

  describe('setNotificationIndicator', () => {
    it('should set notificationIndicatorOn to true when HasEntries is true', () => {
      const update: any = {
        HasWorklistEntries: { HasEntries: true },
        MessageBoardMessages: { Messages: [] },
      };
      service.setNotificationIndicator(update);
      expect(service.notificationIndicatorOn).toBeTrue();
    });

    it('should set notificationIndicatorOn to true when MessageBoardMessages has messages', () => {
      const update: any = {
        HasWorklistEntries: { HasEntries: false },
        MessageBoardMessages: { Messages: [{ text: 'hello' }] },
      };
      service.setNotificationIndicator(update);
      expect(service.notificationIndicatorOn).toBeTrue();
    });

    it('should set notificationIndicatorOn to false when no entries and no messages', () => {
      const update: any = {
        HasWorklistEntries: { HasEntries: false },
        MessageBoardMessages: { Messages: [] },
      };
      service.setNotificationIndicator(update);
      expect(service.notificationIndicatorOn).toBeFalse();
    });

    it('should set notificationIndicatorOn to false when homePageUpdate is null', () => {
      service.notificationIndicatorOn = true;
      service.setNotificationIndicator(null);
      expect(service.notificationIndicatorOn).toBeFalse();
    });

    it('should handle missing HasWorklistEntries', () => {
      const update: any = {
        MessageBoardMessages: { Messages: [{ text: 'msg' }] },
      };
      service.setNotificationIndicator(update);
      expect(service.notificationIndicatorOn).toBeTrue();
    });

    it('should handle missing MessageBoardMessages', () => {
      const update: any = {
        HasWorklistEntries: { HasEntries: true },
      };
      service.setNotificationIndicator(update);
      expect(service.notificationIndicatorOn).toBeTrue();
    });
  });

  describe('getNotificationIndicator', () => {
    it('should return current notificationIndicatorOn value', () => {
      service.notificationIndicatorOn = true;
      expect(service.getNotificationIndicator()).toBeTrue();

      service.notificationIndicatorOn = false;
      expect(service.getNotificationIndicator()).toBeFalse();
    });
  });
});
