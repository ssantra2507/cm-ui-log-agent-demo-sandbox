import { TestBed } from '@angular/core/testing';
import { CoreService } from 'projects/cm-midas-api';
import { of } from 'rxjs';
import { MidasUser } from 'src/cm-model/user';
import { LocalStorageService } from './local-storage.service';
import { SessionStorageService } from './session-storage.service';
import { CommonPropertiesService } from './common-properties.service';

describe('CommonPropertiesService', () => {
  let service: CommonPropertiesService;
  let coreServiceMock: jasmine.SpyObj<CoreService>;
  let localStorageMock: jasmine.SpyObj<LocalStorageService>;
  let sessionStorageMock: jasmine.SpyObj<SessionStorageService>;

  // Default CPT notice value used across tests
  const defaultNotice = 'First Line<br>Second Line\\Module Section';

  function createService(noticeValue: string = defaultNotice): void {
    coreServiceMock = jasmine.createSpyObj('CoreService', ['getSiteParameter']);
    localStorageMock = jasmine.createSpyObj('LocalStorageService', ['getItemAsValue', 'setItem']);
    sessionStorageMock = jasmine.createSpyObj('SessionStorageService', ['getItemAsValue', 'setItem']);

    // CPTCopyrightNotice$ is initialised at field-declaration time, so the
    // spy must return a value *before* the service is instantiated.
    coreServiceMock.getSiteParameter.and.returnValue(of(noticeValue) as any);

    TestBed.configureTestingModule({
      providers: [
        CommonPropertiesService,
        { provide: CoreService, useValue: coreServiceMock },
        { provide: LocalStorageService, useValue: localStorageMock },
        { provide: SessionStorageService, useValue: sessionStorageMock },
      ],
    });

    service = TestBed.inject(CommonPropertiesService);
  }

  beforeEach(() => createService());

  // ─── INITIAL STATE ──────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('inlineError should initialise as a BehaviorSubject emitting false', () => {
      expect(service.inlineError.getValue()).toBeFalse();
    });

    it('commentTextArea should be an observable (truthy)', () => {
      expect(service.commentTextArea).toBeTruthy();
    });

    it('should call coreService.getSiteParameter with "CPT Copyright Notice" on instantiation', () => {
      expect(coreServiceMock.getSiteParameter).toHaveBeenCalledWith('CPT Copyright Notice');
    });
  });

  // ─── inlineError BehaviorSubject ────────────────────────────────────────────

  describe('inlineError', () => {
    it('should allow subscribers to receive emitted values', () => {
      let received: boolean;
      service.inlineError.subscribe((v) => (received = v));
      service.inlineError.next(true);
      expect(received).toBeTrue();
    });

    it('should track the latest value via getValue()', () => {
      service.inlineError.next(true);
      expect(service.inlineError.getValue()).toBeTrue();

      service.inlineError.next(false);
      expect(service.inlineError.getValue()).toBeFalse();
    });
  });

  // ─── setCommentTextArea / commentTextArea ───────────────────────────────────

  describe('setCommentTextArea', () => {
    it('should emit the provided HTMLTextAreaElement on commentTextArea observable', () => {
      const textarea = document.createElement('textarea') as HTMLTextAreaElement;
      let received: HTMLTextAreaElement;

      service.commentTextArea.subscribe((el) => (received = el));
      service.setCommentTextArea(textarea);

      expect(received).toBe(textarea);
    });

    it('should emit each subsequent call independently', () => {
      const first = document.createElement('textarea') as HTMLTextAreaElement;
      const second = document.createElement('textarea') as HTMLTextAreaElement;
      const received: HTMLTextAreaElement[] = [];

      service.commentTextArea.subscribe((el) => received.push(el));
      service.setCommentTextArea(first);
      service.setCommentTextArea(second);

      expect(received.length).toBe(2);
      expect(received[0]).toBe(first);
      expect(received[1]).toBe(second);
    });
  });

  // ─── getLoginCPTCopyrightNotice ─────────────────────────────────────────────

  describe('getLoginCPTCopyrightNotice', () => {
    it('should return an observable', () => {
      expect(service.getLoginCPTCopyrightNotice()).toBeTruthy();
    });

    describe('should return only the first segment (before first backslash)', () => {
      beforeEach(() => { TestBed.resetTestingModule(); createService('LoginPart\\ModulePart'); });
      it('returns LoginPart', (done) => {
        service.getLoginCPTCopyrightNotice().subscribe((val) => {
          expect(val).toBe('LoginPart');
          done();
        });
      });
    });

    describe('should replace <br> (lowercase) with " | "', () => {
      beforeEach(() => { TestBed.resetTestingModule(); createService('Line1<br>Line2\\module'); });
      it('replaces <br>', (done) => {
        service.getLoginCPTCopyrightNotice().subscribe((val) => {
          expect(val).toContain(' | ');
          expect(val).not.toContain('<br>');
          done();
        });
      });
    });

    describe('should replace <BR> (uppercase) with " | " (case-insensitive)', () => {
      beforeEach(() => { TestBed.resetTestingModule(); createService('Line1<BR>Line2\\module'); });
      it('replaces <BR>', (done) => {
        service.getLoginCPTCopyrightNotice().subscribe((val) => {
          expect(val).toContain(' | ');
          expect(val).not.toContain('<BR>');
          done();
        });
      });
    });

    describe('should replace mixed-case <Br> with " | "', () => {
      beforeEach(() => { TestBed.resetTestingModule(); createService('Line1<Br>Line2\\module'); });
      it('replaces <Br>', (done) => {
        service.getLoginCPTCopyrightNotice().subscribe((val) => {
          expect(val).toContain(' | ');
          done();
        });
      });
    });

    describe('should return the full string when there is no backslash separator', () => {
      beforeEach(() => { TestBed.resetTestingModule(); createService('Only One Part'); });
      it('returns full string', (done) => {
        service.getLoginCPTCopyrightNotice().subscribe((val) => {
          expect(val).toBe('Only One Part');
          done();
        });
      });
    });

    describe('should return empty string when notice is empty', () => {
      beforeEach(() => { TestBed.resetTestingModule(); createService(''); });
      it('returns empty string', (done) => {
        service.getLoginCPTCopyrightNotice().subscribe((val) => {
          expect(val).toBe('');
          done();
        });
      });
    });

    describe('should replace multiple <br> tags in the login segment', () => {
      beforeEach(() => { TestBed.resetTestingModule(); createService('A<br>B<br>C\\module'); });
      it('replaces all <br> tags', (done) => {
        service.getLoginCPTCopyrightNotice().subscribe((val) => {
          expect(val).toBe('A | B | C');
          done();
        });
      });
    });
  });

  // ─── getModuleCPTCopyrightNotice ────────────────────────────────────────────

  describe('getModuleCPTCopyrightNotice', () => {
    it('should return an observable', () => {
      expect(service.getModuleCPTCopyrightNotice()).toBeTruthy();
    });

    describe('should return only the last segment (after last backslash)', () => {
      beforeEach(() => { TestBed.resetTestingModule(); createService('LoginPart\\ModulePart'); });
      it('returns ModulePart', (done) => {
        service.getModuleCPTCopyrightNotice().subscribe((val) => {
          expect(val).toBe('ModulePart');
          done();
        });
      });
    });

    describe('should return the last segment when there are multiple backslashes', () => {
      beforeEach(() => { TestBed.resetTestingModule(); createService('First\\Second\\Third'); });
      it('returns Third', (done) => {
        service.getModuleCPTCopyrightNotice().subscribe((val) => {
          expect(val).toBe('Third');
          done();
        });
      });
    });

    describe('should return the full string when there is no backslash separator', () => {
      beforeEach(() => { TestBed.resetTestingModule(); createService('Only One Part'); });
      it('returns full string', (done) => {
        service.getModuleCPTCopyrightNotice().subscribe((val) => {
          expect(val).toBe('Only One Part');
          done();
        });
      });
    });

    describe('should return empty string when notice is empty', () => {
      beforeEach(() => { TestBed.resetTestingModule(); createService(''); });
      it('returns empty string', (done) => {
        service.getModuleCPTCopyrightNotice().subscribe((val) => {
          expect(val).toBe('');
          done();
        });
      });
    });
  });

  // ─── getExpandHeader / setExpandHeader ─────────────────────────────────────

  describe('getExpandHeader', () => {
    it('should delegate to localStorage.getItemAsValue with key and default true', () => {
      localStorageMock.getItemAsValue.and.returnValue(true);
      const result = service.getExpandHeader();
      expect(localStorageMock.getItemAsValue).toHaveBeenCalledWith('ExpandPatientHeader', true);
      expect(result).toBeTrue();
    });

    it('should return false when localStorage returns false', () => {
      localStorageMock.getItemAsValue.and.returnValue(false);
      expect(service.getExpandHeader()).toBeFalse();
    });
  });

  describe('setExpandHeader', () => {
    it('should delegate to localStorage.setItem with correct key and value', () => {
      service.setExpandHeader(false);
      expect(localStorageMock.setItem).toHaveBeenCalledWith('ExpandPatientHeader', false);
    });

    it('should persist true value', () => {
      service.setExpandHeader(true);
      expect(localStorageMock.setItem).toHaveBeenCalledWith('ExpandPatientHeader', true);
    });
  });

  // ─── getShowFavorites / setShowFavorites ────────────────────────────────────

  describe('getShowFavorites', () => {
    it('should delegate to localStorage.getItemAsValue with key and default true', () => {
      localStorageMock.getItemAsValue.and.returnValue(true);
      const result = service.getShowFavorites();
      expect(localStorageMock.getItemAsValue).toHaveBeenCalledWith('ShowFavorites', true);
      expect(result).toBeTrue();
    });

    it('should return false when localStorage returns false', () => {
      localStorageMock.getItemAsValue.and.returnValue(false);
      expect(service.getShowFavorites()).toBeFalse();
    });
  });

  describe('setShowFavorites', () => {
    it('should delegate to localStorage.setItem with correct key and value', () => {
      service.setShowFavorites(false);
      expect(localStorageMock.setItem).toHaveBeenCalledWith('ShowFavorites', false);
    });

    it('should persist true value', () => {
      service.setShowFavorites(true);
      expect(localStorageMock.setItem).toHaveBeenCalledWith('ShowFavorites', true);
    });
  });

  // ─── getShowReminderNotes / setShowReminderNotes ────────────────────────────

  describe('getShowReminderNotes', () => {
    it('should delegate to localStorage.getItemAsValue with key and default true', () => {
      localStorageMock.getItemAsValue.and.returnValue(true);
      const result = service.getShowReminderNotes();
      expect(localStorageMock.getItemAsValue).toHaveBeenCalledWith('ShowReminderNotes', true);
      expect(result).toBeTrue();
    });

    it('should return false when localStorage returns false', () => {
      localStorageMock.getItemAsValue.and.returnValue(false);
      expect(service.getShowReminderNotes()).toBeFalse();
    });
  });

  describe('setShowReminderNotes', () => {
    it('should delegate to localStorage.setItem with correct key and value', () => {
      service.setShowReminderNotes(false);
      expect(localStorageMock.setItem).toHaveBeenCalledWith('ShowReminderNotes', false);
    });

    it('should persist true value', () => {
      service.setShowReminderNotes(true);
      expect(localStorageMock.setItem).toHaveBeenCalledWith('ShowReminderNotes', true);
    });
  });

  // ─── getMidasCareManagementWLFP / setMidasCareManagementWLFP ───────────────

  describe('getMidasCareManagementWLFP', () => {
    it('should delegate to localStorage.getItemAsValue with correct key', () => {
      localStorageMock.getItemAsValue.and.returnValue(5);
      const result = service.getMidasCareManagementWLFP();
      expect(localStorageMock.getItemAsValue).toHaveBeenCalledWith('MidasCareManagementWLFP');
      expect(result).toBe(5);
    });

    it('should return undefined when localStorage has no stored value', () => {
      localStorageMock.getItemAsValue.and.returnValue(undefined);
      expect(service.getMidasCareManagementWLFP()).toBeUndefined();
    });
  });

  describe('setMidasCareManagementWLFP', () => {
    it('should delegate to localStorage.setItem with correct key and value', () => {
      service.setMidasCareManagementWLFP(10);
      expect(localStorageMock.setItem).toHaveBeenCalledWith('MidasCareManagementWLFP', 10);
    });

    it('should persist zero as a valid freeze point', () => {
      service.setMidasCareManagementWLFP(0);
      expect(localStorageMock.setItem).toHaveBeenCalledWith('MidasCareManagementWLFP', 0);
    });
  });

  // ─── getMidasUser / setMidasUser ────────────────────────────────────────────

  describe('getMidasUser', () => {
    it('should delegate to sessionStorage.getItemAsValue with key "MidasUser"', () => {
      const mockUser = { Code: 'TESTUSER' } as MidasUser;
      sessionStorageMock.getItemAsValue.and.returnValue(mockUser);

      const result = service.getMidasUser();

      expect(sessionStorageMock.getItemAsValue).toHaveBeenCalledWith('MidasUser');
      expect(result).toBe(mockUser);
    });

    it('should return null when sessionStorage has no stored user', () => {
      sessionStorageMock.getItemAsValue.and.returnValue(null);
      expect(service.getMidasUser()).toBeNull();
    });
  });

  describe('setMidasUser', () => {
    it('should delegate to sessionStorage.setItem with key "MidasUser" and provided user', () => {
      const mockUser = { Code: 'TESTUSER', Name: 'Test' } as MidasUser;
      service.setMidasUser(mockUser);
      expect(sessionStorageMock.setItem).toHaveBeenCalledWith('MidasUser', mockUser);
    });
  });
});
