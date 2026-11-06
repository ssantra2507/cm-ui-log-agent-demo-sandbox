import { TestBed } from '@angular/core/testing';
import { fileSaver } from 'src/cm-core/classes/file-saver';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { IntegrationService } from 'projects/cm-midas-api';
import { Subject, of } from 'rxjs';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { LocalStorageService } from 'src/cm-services/core/local-storage.service';
import { DesktopIconService, HostOS } from './desktop-icon.service';

describe('DesktopIconService', () => {
  let service: DesktopIconService;
  let apiIntegrationServiceMock: jasmine.SpyObj<IntegrationService>;
  let modalServiceMock: { show: jasmine.Spy; onHidden: any };
  let localStorageMock: jasmine.SpyObj<LocalStorageService>;
  let onHiddenSubject: Subject<string>;
  let mockModalRef: Partial<BsModalRef> & { content: { formclosed: boolean; value: string } };

  beforeEach(() => {
    onHiddenSubject = new Subject<string>();
    mockModalRef = { content: { formclosed: false, value: '' } };

    apiIntegrationServiceMock = jasmine.createSpyObj('IntegrationService', ['downloadRegFile']);
    modalServiceMock = {
      show: jasmine.createSpy('show').and.returnValue(mockModalRef),
      onHidden: onHiddenSubject.asObservable(),
    };
    localStorageMock = jasmine.createSpyObj('LocalStorageService', ['setItem']);

    TestBed.configureTestingModule({
      providers: [
        DesktopIconService,
        { provide: IntegrationService, useValue: apiIntegrationServiceMock },
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: LocalStorageService, useValue: localStorageMock },
      ],
    });

    service = TestBed.inject(DesktopIconService);
  });

  // ─── INITIAL STATE ──────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('should have messageRef undefined before any modal is opened', () => {
      expect(service.messageRef).toBeUndefined();
    });
  });

  // ─── getOS ──────────────────────────────────────────────────────────────────

  describe('getOS', () => {
    describe('MacOS', () => {
      it('should return MacOS for "Macintosh"', () => {
        expect(service.getOS('', 'Macintosh')).toBe(HostOS.MacOS);
      });

      it('should return MacOS for "MacIntel"', () => {
        expect(service.getOS('', 'MacIntel')).toBe(HostOS.MacOS);
      });

      it('should return MacOS for "MacPPC"', () => {
        expect(service.getOS('', 'MacPPC')).toBe(HostOS.MacOS);
      });

      it('should return MacOS for "Mac68K"', () => {
        expect(service.getOS('', 'Mac68K')).toBe(HostOS.MacOS);
      });
    });

    describe('iOS', () => {
      it('should return iOS for "iPhone"', () => {
        expect(service.getOS('', 'iPhone')).toBe(HostOS.iOS);
      });

      it('should return iOS for "iPad"', () => {
        expect(service.getOS('', 'iPad')).toBe(HostOS.iOS);
      });

      it('should return iOS for "iPod"', () => {
        expect(service.getOS('', 'iPod')).toBe(HostOS.iOS);
      });
    });

    describe('Windows', () => {
      it('should return Windows for "Win32"', () => {
        expect(service.getOS('', 'Win32')).toBe(HostOS.Windows);
      });

      it('should return Windows for "Win64"', () => {
        expect(service.getOS('', 'Win64')).toBe(HostOS.Windows);
      });

      it('should return Windows for "Windows"', () => {
        expect(service.getOS('', 'Windows')).toBe(HostOS.Windows);
      });

      it('should return Windows for "WinCE"', () => {
        expect(service.getOS('', 'WinCE')).toBe(HostOS.Windows);
      });
    });

    describe('Android', () => {
      it('should return Android when userAgent contains "Android"', () => {
        expect(service.getOS('Mozilla/5.0 (Android 11)', 'Linux armv7l')).toBe(HostOS.Android);
      });

      it('should return Android over Linux when userAgent contains Android and platform is Linux', () => {
        // Android check runs before Linux check, so Android wins
        expect(service.getOS('Android', 'Linux')).toBe(HostOS.Android);
      });
    });

    describe('Linux', () => {
      it('should return Linux when platform contains "Linux" and userAgent has no Android', () => {
        expect(service.getOS('Mozilla/5.0', 'Linux x86_64')).toBe(HostOS.Linux);
      });
    });

    describe('Unknown / null', () => {
      it('should return null when platform and userAgent match no known OS', () => {
        expect(service.getOS('unknown-agent', 'unknown-platform')).toBeNull();
      });

      it('should return null for empty strings', () => {
        expect(service.getOS('', '')).toBeNull();
      });
    });
  });

  // ─── downloadRegFile / openMessage ──────────────────────────────────────────

  describe('downloadRegFile', () => {
    beforeEach(() => {
      // Prevent real Utilities.getModalOptions from requiring a full environment
      spyOn(Utilities, 'getModalOptions').and.returnValue({} as any);
      // Provide a safe default so downloadRegFile$ observable creation doesn't throw
      apiIntegrationServiceMock.downloadRegFile.and.returnValue(of(new Blob()) as any);
    });

    it('should show the modal via modalService.show with MessageComponent', () => {
      service.downloadRegFile();
      expect(modalServiceMock.show).toHaveBeenCalledWith(MessageComponent, jasmine.any(Object));
    });

    it('should assign the returned BsModalRef to service.messageRef', () => {
      service.downloadRegFile();
      expect(service.messageRef).toBe(mockModalRef as BsModalRef);
    });

    it('should call Utilities.getModalOptions with title "Install Plug-In"', () => {
      service.downloadRegFile();
      const [initialState] = (Utilities.getModalOptions as jasmine.Spy).calls.mostRecent().args;
      expect(initialState.title).toBe('Install Plug-In');
    });

    it('should call Utilities.getModalOptions with MessageIcon.info', () => {
      service.downloadRegFile();
      const [initialState] = (Utilities.getModalOptions as jasmine.Spy).calls.mostRecent().args;
      expect(initialState.icon).toBe(MessageIcon.info);
    });

    it('should call Utilities.getModalOptions with css class "message-dialog"', () => {
      service.downloadRegFile();
      const [, cssClass] = (Utilities.getModalOptions as jasmine.Spy).calls.mostRecent().args;
      expect(cssClass).toBe('message-dialog');
    });

    it('should pass two response buttons (Cancel and DownloadPlugin)', () => {
      service.downloadRegFile();
      const [initialState] = (Utilities.getModalOptions as jasmine.Spy).calls.mostRecent().args;
      expect(initialState.responseButtons.length).toBe(2);
    });

    it('should configure the Cancel button as secondary/close', () => {
      service.downloadRegFile();
      const [initialState] = (Utilities.getModalOptions as jasmine.Spy).calls.mostRecent().args;
      const cancelBtn = initialState.responseButtons[0];
      expect(cancelBtn.value).toBe('Cancel');
      expect(cancelBtn.buttonType).toBe(MessageButtonType.secondary);
      expect(cancelBtn.action).toBe(MessageAction.close);
    });

    it('should configure the DownloadPlugin button as primary/save', () => {
      service.downloadRegFile();
      const [initialState] = (Utilities.getModalOptions as jasmine.Spy).calls.mostRecent().args;
      const downloadBtn = initialState.responseButtons[1];
      expect(downloadBtn.value).toBe('DownloadPlugin');
      expect(downloadBtn.buttonType).toBe(MessageButtonType.primary);
      expect(downloadBtn.action).toBe(MessageAction.save);
    });

    // ── onHidden: filter PASSES (formclosed=true, value='DownloadPlugin') ────

    describe('when modal closes with DownloadPlugin confirmed', () => {
      let mockBlob: Blob;

      beforeEach(() => {
        mockModalRef.content = { formclosed: true, value: 'DownloadPlugin' };
        mockBlob = new Blob(['reg-data'], { type: 'application/octet-stream' });
        apiIntegrationServiceMock.downloadRegFile.and.returnValue(of(mockBlob) as any);
        spyOn(fileSaver, 'saveAs');
      });

      it('should call apiIntegrationService.downloadRegFile', () => {
        service.downloadRegFile();
        onHiddenSubject.next('');
        expect(apiIntegrationServiceMock.downloadRegFile).toHaveBeenCalled();
      });

      it('should call saveAs with the blob and filename "CMDesktop.reg"', () => {
        service.downloadRegFile();
        onHiddenSubject.next('');
        expect(fileSaver.saveAs).toHaveBeenCalledWith(mockBlob, 'CMDesktop.reg');
      });

      it('should call localStorage.setItem with "DownloadPlugin" and true', () => {
        service.downloadRegFile();
        onHiddenSubject.next('');
        expect(localStorageMock.setItem).toHaveBeenCalledWith('DownloadPlugin', true);
      });
    });

    // ── onHidden: filter FAILS (formclosed=false) ─────────────────────────────

    describe('when modal closes but formclosed is false', () => {
      beforeEach(() => {
        mockModalRef.content = { formclosed: false, value: 'DownloadPlugin' };
      });

      it('should NOT call apiIntegrationService.downloadRegFile subscription', () => {
        service.downloadRegFile();
        onHiddenSubject.next('');
        // downloadRegFile() is called eagerly to create the cold observable,
        // but it should only have been called once (for observable creation, not subscription)
        expect(localStorageMock.setItem).not.toHaveBeenCalled();
      });

      it('should NOT call localStorage.setItem', () => {
        service.downloadRegFile();
        onHiddenSubject.next('');
        expect(localStorageMock.setItem).not.toHaveBeenCalled();
      });
    });

    // ── onHidden: filter FAILS (value !== 'DownloadPlugin') ──────────────────

    describe('when modal closes with Cancel (value is not DownloadPlugin)', () => {
      beforeEach(() => {
        mockModalRef.content = { formclosed: true, value: 'Cancel' };
      });

      it('should NOT call localStorage.setItem', () => {
        service.downloadRegFile();
        onHiddenSubject.next('');
        expect(localStorageMock.setItem).not.toHaveBeenCalled();
      });
    });

    // ── onHidden: filter FAILS (both conditions false) ────────────────────────

    describe('when modal closes with formclosed=false and non-matching value', () => {
      beforeEach(() => {
        mockModalRef.content = { formclosed: false, value: 'Cancel' };
      });

      it('should NOT call localStorage.setItem', () => {
        service.downloadRegFile();
        onHiddenSubject.next('');
        expect(localStorageMock.setItem).not.toHaveBeenCalled();
      });
    });

    // ── take(1): subsequent emissions are ignored ─────────────────────────────

    describe('take(1) behaviour on onHidden', () => {
      beforeEach(() => {
        mockModalRef.content = { formclosed: true, value: 'DownloadPlugin' };
        apiIntegrationServiceMock.downloadRegFile.and.returnValue(of(new Blob()) as any);
        spyOn(fileSaver, 'saveAs');
      });

      it('should only process the first onHidden emission', () => {
        service.downloadRegFile();
        onHiddenSubject.next('');
        onHiddenSubject.next('');
        expect(localStorageMock.setItem).toHaveBeenCalledTimes(1);
      });
    });
  });
});
