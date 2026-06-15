import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { CoreService, ModelError, SystemInfo } from 'projects/cm-midas-api';
import { AuthenticationService, HomeService } from 'src/cm-services/public-api';
import { CoreService as CommonService } from 'src/cm-services/core/core.service';
import { ErrorLoggingService } from './errorLogging.service';

// ─── UA helpers ──────────────────────────────────────────────────────────────

function setNavigatorUA(ua: string): void {
  Object.defineProperty(navigator, 'userAgent', { get: () => ua, configurable: true });
}

// ─── Main describe ────────────────────────────────────────────────────────────

describe('ErrorLoggingService', () => {
  let service: ErrorLoggingService;
  let coreServiceSpy: jasmine.SpyObj<CoreService>;
  let authServiceSpy: jasmine.SpyObj<AuthenticationService>;
  let commonServiceSpy: jasmine.SpyObj<CommonService>;
  let homeServiceSpy: jasmine.SpyObj<HomeService>;

  const defaultCodes = { patientOID: 1, encounterOID: 2, episodeOID: 3, functionCode: 'TESTFUNC' as any };
  const defaultUser  = { OID: 100, Name: 'TestUser', Code: 'tuser', AuthFunctionsObj: {}, WorklistFunctionsObj: {} };

  beforeEach(() => {
    coreServiceSpy    = jasmine.createSpyObj('CoreService',          ['saveErrorEntry']);
    authServiceSpy    = jasmine.createSpyObj('AuthenticationService', ['getUser', 'getSessionId']);
    commonServiceSpy  = jasmine.createSpyObj('CommonService',         ['getCommonCodes']);
    homeServiceSpy    = jasmine.createSpyObj('HomeService',           ['getSystemInfo']);

    // Safe defaults — constructor will call getSystemDetails()
    coreServiceSpy.saveErrorEntry.and.returnValue(of(1) as any);
    authServiceSpy.getUser.and.returnValue(defaultUser);
    authServiceSpy.getSessionId.and.returnValue(42);
    commonServiceSpy.getCommonCodes.and.returnValue(defaultCodes);
    homeServiceSpy.getSystemInfo.and.returnValue(of(null));

    TestBed.configureTestingModule({
      providers: [
        ErrorLoggingService,
        { provide: CoreService,          useValue: coreServiceSpy   },
        { provide: AuthenticationService, useValue: authServiceSpy   },
        { provide: CommonService,         useValue: commonServiceSpy },
        { provide: HomeService,           useValue: homeServiceSpy   },
      ],
    });

    service = TestBed.inject(ErrorLoggingService);
  });

  // ─── INITIAL STATE ──────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('should call getSystemDetails in the constructor', () => {
      expect(homeServiceSpy.getSystemInfo).toHaveBeenCalled();
    });
  });

  // ─── getSystemDetails ───────────────────────────────────────────────────────

  describe('getSystemDetails', () => {
    it('should set systemDetails and build full info string when response is truthy', () => {
      const sysInfo = {
        ServerName: 'TestServer',
        Namespace: 'TestNS',
        CacheVersion: '2020.1',
        Patchlevel: 'P1',
        DictUpdVersion: 'D5',
      } as SystemInfo;
      homeServiceSpy.getSystemInfo.and.returnValue(of(sysInfo));

      service.getSystemDetails();

      expect(service.systemDetails).toEqual(sysInfo);
      expect(service.info).toContain('testserver'); // ServerName lowercased
      expect(service.info).toContain('TestNS');
      expect(service.info).toContain('2020.1');
      expect(service.info).toContain('P1');
      expect(service.info).toContain('D5');
    });

    it('should lowercase ServerName in the info string', () => {
      homeServiceSpy.getSystemInfo.and.returnValue(
        of({ ServerName: 'UPPERCASE', Namespace: '', CacheVersion: '', Patchlevel: '', DictUpdVersion: '' } as any)
      );
      service.getSystemDetails();
      expect(service.info).toContain('uppercase');
    });

    it('should handle null ServerName gracefully (falls back to empty string)', () => {
      homeServiceSpy.getSystemInfo.and.returnValue(
        of({ ServerName: null, Namespace: 'NS', CacheVersion: '1', Patchlevel: 'P', DictUpdVersion: 'D' } as any)
      );
      service.getSystemDetails();
      expect(service.info).toContain('Cache Server: ');
    });

    it('should handle undefined optional fields gracefully', () => {
      homeServiceSpy.getSystemInfo.and.returnValue(
        of({ ServerName: 'srv', Namespace: undefined, CacheVersion: undefined, Patchlevel: undefined, DictUpdVersion: undefined } as any)
      );
      service.getSystemDetails();
      // Should not throw; info built with empty strings for missing fields
      expect(service.info).toMatch(/testserver|srv/);
    });

    it('should set info to error message when response is falsy (null)', () => {
      homeServiceSpy.getSystemInfo.and.returnValue(of(null));
      service.getSystemDetails();
      expect(service.info).toBe('Problem in getting the System Data');
    });

    it('should log error via console.log when getSystemInfo emits an error', () => {
      spyOn(console, 'log');
      homeServiceSpy.getSystemInfo.and.returnValue(throwError(() => new Error('network fail')));
      service.getSystemDetails();
      expect(console.log).toHaveBeenCalled();
    });
  });

  // ─── rememberKeyForAWhile (private) ────────────────────────────────────────

  describe('rememberKeyForAWhile (private)', () => {
    it('should add the key to recentKeys immediately', () => {
      service['rememberKeyForAWhile']('test-key');
      expect(service['recentKeys'].has('test-key')).toBeTrue();
    });

    it('should remove the key from recentKeys after dedupeWindowMs (5000 ms)', fakeAsync(() => {
      service['rememberKeyForAWhile']('expiring-key');
      expect(service['recentKeys'].has('expiring-key')).toBeTrue();
      tick(5000);
      expect(service['recentKeys'].has('expiring-key')).toBeFalse();
    }));

    it('should NOT remove the key before dedupeWindowMs has elapsed', fakeAsync(() => {
      service['rememberKeyForAWhile']('persistent-key');
      tick(4999);
      expect(service['recentKeys'].has('persistent-key')).toBeTrue();
      tick(1); // cleanup
    }));
  });

  // ─── logErrorToBE ───────────────────────────────────────────────────────────

  describe('logErrorToBE', () => {
    const browserInfo = { name: 'Chrome', version: '100', browserAgent: 'TestAgent' };

    beforeEach(() => {
      // Pin getFullBrowserInfo so tests run fast and predictably
      spyOn(service, 'getFullBrowserInfo').and.returnValue(Promise.resolve(browserInfo));
    });

    // ── Early return guards ────────────────────────────────────────────────

    describe('early return guards', () => {
      it('should return without calling saveErrorEntry when error is null', async () => {
        await service.logErrorToBE(null);
        expect(coreServiceSpy.saveErrorEntry).not.toHaveBeenCalled();
      });

      it('should return without calling saveErrorEntry when error is undefined', async () => {
        await service.logErrorToBE(undefined);
        expect(coreServiceSpy.saveErrorEntry).not.toHaveBeenCalled();
      });
    });

    // ── Deduplication ─────────────────────────────────────────────────────

    describe('deduplication', () => {
      it('should call saveErrorEntry once for a new error', async () => {
        await service.logErrorToBE({ message: 'new error' });
        expect(coreServiceSpy.saveErrorEntry).toHaveBeenCalledTimes(1);
      });

      it('should skip an identical error within the dedupeWindow', async () => {
        const error = { message: 'dup', url: '/api/dup', status: 400 };
        await service.logErrorToBE(error);
        await service.logErrorToBE(error);
        expect(coreServiceSpy.saveErrorEntry).toHaveBeenCalledTimes(1);
      });

      it('should log a console.warn when a duplicate is skipped', async () => {
        spyOn(console, 'warn');
        const error = { message: 'dup2', url: '/api/dup2' };
        await service.logErrorToBE(error);
        await service.logErrorToBE(error);
        expect(console.warn).toHaveBeenCalledWith('Duplicate error (windowed) skipped');
      });

      it('should NOT skip errors with different messages', async () => {
        await service.logErrorToBE({ message: 'error A' });
        await service.logErrorToBE({ message: 'error B' });
        expect(coreServiceSpy.saveErrorEntry).toHaveBeenCalledTimes(2);
      });
    });

    // ── ContextInfo branch ─────────────────────────────────────────────────

    describe('ContextInfo', () => {
      it('should set ContextInfo to "API Error" when error has a url', async () => {
        await service.logErrorToBE({ message: 'err', url: '/api/test' });
        const arg = coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError;
        expect(arg.ContextInfo).toBe('API Error');
      });

      it('should set ContextInfo to "Runtime Error" when error has no url', async () => {
        await service.logErrorToBE({ message: 'err' });
        const arg = coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError;
        expect(arg.ContextInfo).toBe('Runtime Error');
      });
    });

    // ── ModelError field fallbacks ─────────────────────────────────────────

    describe('ModelError field — Message', () => {
      it('should use error.message when present', async () => {
        await service.logErrorToBE({ message: 'custom message' });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).Message).toBe('custom message');
      });

      it('should default to "NA" when error.message is absent', async () => {
        await service.logErrorToBE({});
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).Message).toBe('NA');
      });
    });

    describe('ModelError field — StackTrace', () => {
      it('should use error.StackTrace when present', async () => {
        await service.logErrorToBE({ message: 'e', StackTrace: 'custom stack trace' });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).StackTrace).toBe('custom stack trace');
      });

      it('should fall back to error.stack when StackTrace is absent', async () => {
        await service.logErrorToBE({ message: 'e', stack: 'js native stack' });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).StackTrace).toBe('js native stack');
      });

      it('should default to "NA" when both StackTrace and stack are absent', async () => {
        await service.logErrorToBE({ message: 'e' });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).StackTrace).toBe('NA');
      });
    });

    describe('ModelError field — Source', () => {
      it('should use error.source when present', async () => {
        await service.logErrorToBE({ message: 'e', source: 'my-source' });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).Source).toBe('my-source');
      });

      it('should default to "NA" when error.source is absent', async () => {
        await service.logErrorToBE({ message: 'e' });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).Source).toBe('NA');
      });
    });

    describe('ModelError field — InnerException', () => {
      it('should use error.InnerException when present', async () => {
        await service.logErrorToBE({ message: 'e', InnerException: 'inner ex detail' });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).InnerException).toBe('inner ex detail');
      });

      it('should default to "NA" when error.InnerException is absent', async () => {
        await service.logErrorToBE({ message: 'e' });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).InnerException).toBe('NA');
      });
    });

    describe('ModelError field — Queued', () => {
      it('should use error.Queued when present (true)', async () => {
        await service.logErrorToBE({ message: 'e', Queued: true });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).Queued).toBeTrue();
      });

      it('should default to false when error.Queued is absent', async () => {
        await service.logErrorToBE({ message: 'e' });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).Queued).toBeFalse();
      });
    });

    describe('ModelError field — StatusCode', () => {
      it('should use error.status when present', async () => {
        await service.logErrorToBE({ message: 'e', status: 404 });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).StatusCode).toBe(404);
      });

      it('should default to 0 when error.status is absent', async () => {
        await service.logErrorToBE({ message: 'e' });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).StatusCode).toBe(0);
      });
    });

    describe('ModelError field — ErrorID', () => {
      it('should use error.ErrorID when present', async () => {
        await service.logErrorToBE({ message: 'e', ErrorID: 77 });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).ErrorID).toBe(77);
      });

      it('should default to 0 when error.ErrorID is absent', async () => {
        await service.logErrorToBE({ message: 'e' });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).ErrorID).toBe(0);
      });
    });

    describe('ModelError field — APIUrlInfo', () => {
      it('should use error.url when present', async () => {
        await service.logErrorToBE({ message: 'e', url: '/api/test' });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).APIUrlInfo).toBe('/api/test');
      });

      it('should default to "NA" when error.url is absent', async () => {
        await service.logErrorToBE({ message: 'e' });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).APIUrlInfo).toBe('NA');
      });
    });

    describe('ModelError field — OtherInfo', () => {
      it('should use service.info when set', async () => {
        service.info = 'Cache Server: srv';
        await service.logErrorToBE({ message: 'e' });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).OtherInfo).toBe('Cache Server: srv');
      });

      it('should default to "NA" when service.info is empty', async () => {
        service.info = '';
        await service.logErrorToBE({ message: 'e' });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).OtherInfo).toBe('NA');
      });
    });

    // ── Authentication fields ─────────────────────────────────────────────

    describe('ModelError field — UserOID', () => {
      it('should use user.OID when getUser returns a user with OID', async () => {
        authServiceSpy.getUser.and.returnValue({ ...defaultUser, OID: 999 });
        await service.logErrorToBE({ message: 'e' });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).UserOID).toBe(999);
      });

      it('should default to 0 when getUser returns null', async () => {
        authServiceSpy.getUser.and.returnValue(null);
        await service.logErrorToBE({ message: 'e' });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).UserOID).toBe(0);
      });
    });

    describe('ModelError field — AuthenticationSource', () => {
      it('should use user.Name when getUser returns a user with Name', async () => {
        authServiceSpy.getUser.and.returnValue({ ...defaultUser, Name: 'JohnDoe' });
        await service.logErrorToBE({ message: 'e' });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).AuthenticationSource).toBe('JohnDoe');
      });

      it('should default to "NA" when getUser returns null', async () => {
        authServiceSpy.getUser.and.returnValue(null);
        await service.logErrorToBE({ message: 'e' });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).AuthenticationSource).toBe('NA');
      });
    });

    describe('ModelError field — SessionID', () => {
      it('should use the value from getSessionId', async () => {
        authServiceSpy.getSessionId.and.returnValue(555);
        await service.logErrorToBE({ message: 'e' });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).SessionID).toBe(555);
      });

      it('should default to 0 when getSessionId returns null', async () => {
        authServiceSpy.getSessionId.and.returnValue(null);
        await service.logErrorToBE({ message: 'e' });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).SessionID).toBe(0);
      });
    });

    // ── Common codes fields ───────────────────────────────────────────────

    describe('ModelError fields — common codes', () => {
      it('should set PatientOID from commonCodes.patientOID', async () => {
        commonServiceSpy.getCommonCodes.and.returnValue({ ...defaultCodes, patientOID: 88 });
        await service.logErrorToBE({ message: 'e' });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).PatientOID).toBe(88);
      });

      it('should default PatientOID to 0 when patientOID is 0', async () => {
        commonServiceSpy.getCommonCodes.and.returnValue({ ...defaultCodes, patientOID: 0 });
        await service.logErrorToBE({ message: 'e' });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).PatientOID).toBe(0);
      });

      it('should set EncounterOID from commonCodes.encounterOID', async () => {
        commonServiceSpy.getCommonCodes.and.returnValue({ ...defaultCodes, encounterOID: 55 });
        await service.logErrorToBE({ message: 'e' });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).EncounterOID).toBe(55);
      });

      it('should set EpisodeOID from commonCodes.episodeOID', async () => {
        commonServiceSpy.getCommonCodes.and.returnValue({ ...defaultCodes, episodeOID: 77 });
        await service.logErrorToBE({ message: 'e' });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).EpisodeOID).toBe(77);
      });

      it('should set FuncCode from commonCodes.functionCode', async () => {
        commonServiceSpy.getCommonCodes.and.returnValue({ ...defaultCodes, functionCode: 'MYFUNC' as any });
        await service.logErrorToBE({ message: 'e' });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).FuncCode).toBe('MYFUNC');
      });
    });

    // ── Fixed/device fields ───────────────────────────────────────────────

    describe('ModelError fixed fields', () => {
      it('should set ProductInfo to "CMANGULAR"', async () => {
        await service.logErrorToBE({ message: 'e' });
        expect((coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError).ProductInfo).toBe('CMANGULAR');
      });

      it('should build BrowserInfo from getFullBrowserInfo result', async () => {
        await service.logErrorToBE({ message: 'e' });
        const arg = coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError;
        expect(arg.BrowserInfo).toBe('Browser: Chrome, Version: 100');
      });

      it('should build DeviceInfo from navigator.platform and screen dimensions', async () => {
        await service.logErrorToBE({ message: 'e' });
        const arg = coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError;
        expect(arg.DeviceInfo).toContain(navigator.platform);
      });

      it('should include a valid ISO DateTime string', async () => {
        await service.logErrorToBE({ message: 'e' });
        const arg = coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0] as ModelError;
        expect(new Date(arg.DateTime).toISOString()).toBe(arg.DateTime);
      });

      it('should call coreService.saveErrorEntry with a ModelError', async () => {
        await service.logErrorToBE({ message: 'payload' });
        expect(coreServiceSpy.saveErrorEntry).toHaveBeenCalledWith(jasmine.objectContaining({ Message: 'payload' }));
      });
    });
  });

  // ─── detectBrowser ─────────────────────────────────────────────────────────

  describe('detectBrowser', () => {
    // Capture the real UA before any test overrides it
    const realUserAgent = navigator.userAgent;

    afterEach(() => {
      // Restore to the actual UA string — using navigator.userAgent here would recurse infinitely
      Object.defineProperty(navigator, 'userAgent', {
        get: () => realUserAgent,
        configurable: true,
      });
    });

    it('should detect Opera when userAgent contains "Opera"', () => {
      setNavigatorUA('Mozilla/5.0 (compatible; MSIE 9.0) Opera/9.80');
      const result = service.detectBrowser();
      expect(result.name).toBe('Opera');
    });

    it('should detect Opera when userAgent contains "OPR"', () => {
      setNavigatorUA('Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 OPR/88.0.4412.93');
      const result = service.detectBrowser();
      expect(result.name).toBe('Opera');
      expect(result.version).toMatch(/\d+\.\d+/);
    });

    it('should detect Edge (Chromium) when userAgent contains "Edg"', () => {
      setNavigatorUA('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Edg/91.0.864.41');
      const result = service.detectBrowser();
      expect(result.name).toBe('Edge');
      expect(result.version).toMatch(/\d+\.\d+/);
    });

    it('should detect Chrome when userAgent contains "Chrome" (no Edge/Opera)', () => {
      setNavigatorUA('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/91.0.4472.124 Safari/537.36');
      const result = service.detectBrowser();
      expect(result.name).toBe('Chrome');
      expect(result.version).toMatch(/\d+\.\d+/);
    });

    it('should detect Safari when userAgent contains "Safari" (no Chrome/Edge/Opera)', () => {
      setNavigatorUA('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/14.1.1 Safari/605.1.15');
      const result = service.detectBrowser();
      expect(result.name).toBe('Safari');
      expect(result.version).toMatch(/\d+\.\d+/);
    });

    it('should detect Firefox when userAgent contains "Firefox"', () => {
      setNavigatorUA('Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:89.0) Gecko/20100101 Firefox/89.0');
      const result = service.detectBrowser();
      expect(result.name).toBe('Firefox');
      expect(result.version).toMatch(/\d+\.\d+/);
    });

    it('should detect Internet Explorer when userAgent contains "MSIE"', () => {
      setNavigatorUA('Mozilla/4.0 (compatible; MSIE 10.0; Windows NT 6.1; Trident/6.0)');
      const result = service.detectBrowser();
      expect(result.name).toBe('Internet Explorer');
      expect(result.version).toMatch(/\d+\.\d+/);
    });

    it('should detect Internet Explorer when userAgent contains "Trident" (no MSIE)', () => {
      setNavigatorUA('Mozilla/5.0 (Windows NT 6.1; Trident/7.0; rv:11.0) like Gecko');
      const result = service.detectBrowser();
      expect(result.name).toBe('Internet Explorer');
    });

    it('should return "Unknown Browser" for an unrecognised userAgent', () => {
      setNavigatorUA('CustomAgent/1.0');
      const result = service.detectBrowser();
      expect(result.name).toBe('Unknown Browser');
      expect(result.version).toBe('Unknown Version');
    });

    it('should always include browserAgent in the result', () => {
      setNavigatorUA('CustomAgent/1.0');
      const result = service.detectBrowser();
      expect(result.browserAgent).toBeDefined();
    });
  });

  // ─── getFullBrowserInfo ─────────────────────────────────────────────────────

  describe('getFullBrowserInfo', () => {
    let savedUserAgentDataDescriptor: PropertyDescriptor | undefined;

    beforeEach(() => {
      savedUserAgentDataDescriptor = Object.getOwnPropertyDescriptor(navigator, 'userAgentData');
    });

    afterEach(() => {
      // Restore userAgentData
      if (savedUserAgentDataDescriptor) {
        Object.defineProperty(navigator, 'userAgentData', savedUserAgentDataDescriptor);
      } else {
        try {
          Object.defineProperty(navigator, 'userAgentData', { value: undefined, configurable: true, writable: true });
        } catch { /* ignore if not configurable */ }
      }
    });

    it('should fall back to detectBrowser() when navigator.userAgentData is absent', async () => {
      Object.defineProperty(navigator, 'userAgentData', { value: undefined, configurable: true, writable: true });
      spyOn(service, 'detectBrowser').and.returnValue({ name: 'FallbackBrowser', version: '1', browserAgent: 'UA' });

      const result = await service.getFullBrowserInfo();

      expect(service.detectBrowser).toHaveBeenCalled();
      expect(result.name).toBe('FallbackBrowser');
    });

    it('should use primary brand name and version from getHighEntropyValues', async () => {
      const mockHighEntropy = {
        fullVersionList: [{ brand: 'MyBrowser', version: '99.0' }],
        uaFullVersion: '99.0',
      };
      Object.defineProperty(navigator, 'userAgentData', {
        value: { getHighEntropyValues: jasmine.createSpy().and.returnValue(Promise.resolve(mockHighEntropy)) },
        configurable: true,
        writable: true,
      });

      const result = await service.getFullBrowserInfo();

      expect(result.name).toBe('MyBrowser');
      expect(result.version).toBe('99.0');
      expect(result.browserAgent).toBe(JSON.stringify(mockHighEntropy.fullVersionList));
    });

    it('should fall back to uaFullVersion when primaryBrand.version is absent', async () => {
      const mockHighEntropy = {
        fullVersionList: [{ brand: 'MyBrowser' }],
        uaFullVersion: '88.0',
      };
      Object.defineProperty(navigator, 'userAgentData', {
        value: { getHighEntropyValues: jasmine.createSpy().and.returnValue(Promise.resolve(mockHighEntropy)) },
        configurable: true,
        writable: true,
      });

      const result = await service.getFullBrowserInfo();

      expect(result.version).toBe('88.0');
    });

    it('should default brand to "Unknown Browser" when fullVersionList is empty', async () => {
      const mockHighEntropy = { fullVersionList: [], uaFullVersion: '77.0' };
      Object.defineProperty(navigator, 'userAgentData', {
        value: { getHighEntropyValues: jasmine.createSpy().and.returnValue(Promise.resolve(mockHighEntropy)) },
        configurable: true,
        writable: true,
      });

      const result = await service.getFullBrowserInfo();

      expect(result.name).toBe('Unknown Browser');
      expect(result.version).toBe('77.0');
    });

    it('should default version to "Unknown Version" when no version data is available', async () => {
      const mockHighEntropy = { fullVersionList: [], uaFullVersion: undefined };
      Object.defineProperty(navigator, 'userAgentData', {
        value: { getHighEntropyValues: jasmine.createSpy().and.returnValue(Promise.resolve(mockHighEntropy)) },
        configurable: true,
        writable: true,
      });

      const result = await service.getFullBrowserInfo();

      expect(result.version).toBe('Unknown Version');
    });

    it('should fall back to detectBrowser() when getHighEntropyValues throws', async () => {
      Object.defineProperty(navigator, 'userAgentData', {
        // callFake defers rejection creation until getHighEntropyValues is actually called
        // (inside the try/catch), preventing Zone.js from seeing an unhandled rejection
        value: { getHighEntropyValues: jasmine.createSpy().and.callFake(() => Promise.reject(new Error('blocked'))) },
        configurable: true,
        writable: true,
      });
      spyOn(service, 'detectBrowser').and.returnValue({ name: 'FallbackAfterError', version: '1', browserAgent: 'UA' });
      spyOn(console, 'error');

      const result = await service.getFullBrowserInfo();

      expect(service.detectBrowser).toHaveBeenCalled();
      expect(result.name).toBe('FallbackAfterError');
    });

    it('should call console.error when getHighEntropyValues throws', async () => {
      const err = new Error('privacy-blocked');
      Object.defineProperty(navigator, 'userAgentData', {
        // callFake defers rejection creation until inside the service's try/catch
        value: { getHighEntropyValues: jasmine.createSpy().and.callFake(() => Promise.reject(err)) },
        configurable: true,
        writable: true,
      });
      spyOn(console, 'error');

      await service.getFullBrowserInfo();

      expect(console.error).toHaveBeenCalledWith('Error getting high-entropy values:', err);
    });
  });
});
