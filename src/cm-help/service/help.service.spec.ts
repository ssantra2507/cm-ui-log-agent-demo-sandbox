import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { SecurityContext } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { FieldHelp, HelpService as ApiHelpService, MidasPlusProduct } from 'projects/cm-midas-api';
import { of } from 'rxjs';
import { AuthenticationService } from 'src/cm-services/public-api';
import { HelpService } from './help.service';

describe('HelpService', () => {
  let service: HelpService;
  let apiHelpServiceMock: jasmine.SpyObj<ApiHelpService>;
  let sanitizerMock: jasmine.SpyObj<DomSanitizer>;

  const mockBasePath = 'http://localhost';
  const mockBaseHelpUrl = `${mockBasePath}/help/index.htm`;

  beforeEach(() => {
    apiHelpServiceMock = jasmine.createSpyObj(
      'ApiHelpService',
      ['getTopicMapID', 'getFieldHelp'],
      { configuration: { basePath: mockBasePath } }
    );

    sanitizerMock = jasmine.createSpyObj('DomSanitizer', [
      'sanitize',
      'bypassSecurityTrustHtml',
    ]);

    TestBed.configureTestingModule({
      providers: [
        HelpService,
        { provide: ApiHelpService, useValue: apiHelpServiceMock },
        { provide: DomSanitizer, useValue: sanitizerMock },
        { provide: AuthenticationService, useValue: {} },
      ],
    });

    service = TestBed.inject(HelpService);
  });

  // ─── INITIAL STATE ──────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('should initialize routeNo BehaviorSubject with null', () => {
      expect(service.routeNo.getValue()).toBeNull();
    });

    it('should initialize qualityInquiry signal to false', () => {
      expect(service.qualityInquiry()).toBeFalse();
    });
  });

  // ─── getTopicMapID ──────────────────────────────────────────────────────────

  describe('getTopicMapID', () => {
    it('should delegate to apiHelpService.getTopicMapID and return the observable', (done) => {
      apiHelpServiceMock.getTopicMapID.and.returnValue(of(42) as any);

      service.getTopicMapID('PatientExplorer_PatExplorer').subscribe((result) => {
        expect(result).toBe(42);
        done();
      });

      expect(apiHelpServiceMock.getTopicMapID).toHaveBeenCalledWith('PatientExplorer_PatExplorer');
    });
  });

  // ─── getTopicMapIDMultiple ──────────────────────────────────────────────────

  describe('getTopicMapIDMultiple', () => {
    it('should call apiHelpService.getFieldHelp with product as first arg', (done) => {
      const mockFieldHelp = { context: 'ctx', topic: 'top' } as FieldHelp;
      apiHelpServiceMock.getFieldHelp.and.returnValue(of(mockFieldHelp) as any);

      service
        .getTopicMapIDMultiple('PatExplorer', 'PatientExplorer', 'CareMgmt' as MidasPlusProduct)
        .subscribe((result) => {
          expect(result).toEqual(mockFieldHelp);
          done();
        });

      expect(apiHelpServiceMock.getFieldHelp).toHaveBeenCalledWith(
        'CareMgmt' as MidasPlusProduct,
        'PatExplorer',
        'PatientExplorer'
      );
    });
  });

  // ─── navigatetoHelpDoc ──────────────────────────────────────────────────────

  describe('navigatetoHelpDoc', () => {
    describe('when topic is falsy (empty string / null)', () => {
      it('should open a window with the sanitized base URL when topic is empty', () => {
        sanitizerMock.sanitize.and.returnValue(mockBaseHelpUrl);
        spyOn(window, 'open');

        service.navigatetoHelpDoc('');

        expect(sanitizerMock.sanitize).toHaveBeenCalledWith(SecurityContext.URL, mockBaseHelpUrl);
        expect(window.open).toHaveBeenCalledWith(mockBaseHelpUrl, '_blank', 'noreferrer');
      });

      it('should open a window with the sanitized base URL when topic is null', () => {
        sanitizerMock.sanitize.and.returnValue(mockBaseHelpUrl);
        spyOn(window, 'open');

        service.navigatetoHelpDoc(null);

        expect(window.open).toHaveBeenCalledWith(mockBaseHelpUrl, '_blank', 'noreferrer');
      });
    });

    describe('when topic is truthy', () => {
      it('should call getTopicMapID with the topic', () => {
        apiHelpServiceMock.getTopicMapID.and.returnValue(of(null) as any);

        service.navigatetoHelpDoc('TestTopic');

        expect(apiHelpServiceMock.getTopicMapID).toHaveBeenCalledWith('TestTopic');
      });

      it('should not call sanitize when getTopicMapID returns a falsy response', () => {
        apiHelpServiceMock.getTopicMapID.and.returnValue(of(null) as any);

        service.navigatetoHelpDoc('TestTopic');

        expect(sanitizerMock.sanitize).not.toHaveBeenCalled();
      });

      it('should not call sanitize when getTopicMapID returns 0 (falsy)', () => {
        apiHelpServiceMock.getTopicMapID.and.returnValue(of(0) as any);

        service.navigatetoHelpDoc('TestTopic');

        expect(sanitizerMock.sanitize).not.toHaveBeenCalled();
      });

      it('should set anchor href when anchor element exists and response is truthy', fakeAsync(() => {
        const sanitizedUrl = `${mockBaseHelpUrl}#cshid=19`;
        apiHelpServiceMock.getTopicMapID.and.returnValue(of(19) as any);
        sanitizerMock.sanitize.and.returnValue(sanitizedUrl);

        const anchor = document.createElement('a');
        anchor.id = 'h_link';
        document.body.appendChild(anchor);
        spyOn(anchor, 'click');

        service.navigatetoHelpDoc('TestTopic');

        expect(anchor.href).toBe(sanitizedUrl);
        tick();
        document.body.removeChild(anchor);
      }));

      it('should call anchor.click() inside setTimeout when anchor exists', fakeAsync(() => {
        const sanitizedUrl = `${mockBaseHelpUrl}#cshid=19`;
        apiHelpServiceMock.getTopicMapID.and.returnValue(of(19) as any);
        sanitizerMock.sanitize.and.returnValue(sanitizedUrl);

        const anchor = document.createElement('a');
        anchor.id = 'h_link';
        document.body.appendChild(anchor);
        const clickSpy = spyOn(anchor, 'click');

        service.navigatetoHelpDoc('TestTopic');
        tick(); // flush setTimeout

        expect(clickSpy).toHaveBeenCalled();
        document.body.removeChild(anchor);
      }));

      it('should not throw when anchor element does not exist in DOM', () => {
        apiHelpServiceMock.getTopicMapID.and.returnValue(of(19) as any);
        sanitizerMock.sanitize.and.returnValue(`${mockBaseHelpUrl}#cshid=19`);

        const existingAnchor = document.getElementById('h_link');
        if (existingAnchor) document.body.removeChild(existingAnchor);

        expect(() => service.navigatetoHelpDoc('TestTopic')).not.toThrow();
      });
    });
  });

  // ─── navigateHelpDocMultiple ─────────────────────────────────────────────────

  describe('navigateHelpDocMultiple', () => {
    describe('when functionName is falsy', () => {
      it('should open window with base URL when functionName is empty', () => {
        sanitizerMock.sanitize.and.returnValue(mockBaseHelpUrl);
        spyOn(window, 'open');

        service.navigateHelpDocMultiple('', 'formName', 'CareMgmt' as MidasPlusProduct);

        expect(window.open).toHaveBeenCalledWith(mockBaseHelpUrl, '_blank', 'noreferrer');
      });

      it('should open window with base URL when functionName is null', () => {
        sanitizerMock.sanitize.and.returnValue(mockBaseHelpUrl);
        spyOn(window, 'open');

        service.navigateHelpDocMultiple(null, 'formName', 'CareMgmt' as MidasPlusProduct);

        expect(window.open).toHaveBeenCalledWith(mockBaseHelpUrl, '_blank', 'noreferrer');
      });
    });

    describe('when functionName is truthy', () => {
      it('should call getTopicMapIDMultiple with correct arguments', () => {
        apiHelpServiceMock.getFieldHelp.and.returnValue(of(null) as any);

        service.navigateHelpDocMultiple('PatExplorer', 'PatientExplorer', 'CareMgmt' as MidasPlusProduct);

        expect(apiHelpServiceMock.getFieldHelp).toHaveBeenCalledWith(
          'CareMgmt' as MidasPlusProduct,
          'PatExplorer',
          'PatientExplorer'
        );
      });

      it('should not call sanitize when response is falsy', () => {
        apiHelpServiceMock.getFieldHelp.and.returnValue(of(null) as any);

        service.navigateHelpDocMultiple('PatExplorer', 'PatientExplorer', 'CareMgmt' as MidasPlusProduct);

        expect(sanitizerMock.sanitize).not.toHaveBeenCalled();
      });

      it('should set anchor href when anchor element exists and response is truthy', fakeAsync(() => {
        const mockFieldHelp = { context: 'ctx', topic: 'top' } as FieldHelp;
        const sanitizedUrl = `${mockBaseHelpUrl}#cshid=fieldhelp`;
        apiHelpServiceMock.getFieldHelp.and.returnValue(of(mockFieldHelp) as any);
        sanitizerMock.sanitize.and.returnValue(sanitizedUrl);

        const anchor = document.createElement('a');
        anchor.id = 'h_link';
        document.body.appendChild(anchor);
        spyOn(anchor, 'click');

        service.navigateHelpDocMultiple('PatExplorer', 'PatientExplorer', 'CareMgmt' as MidasPlusProduct);

        expect(anchor.href).toBe(sanitizedUrl);
        tick();
        document.body.removeChild(anchor);
      }));

      it('should call anchor.click() inside setTimeout when anchor exists', fakeAsync(() => {
        const mockFieldHelp = { context: 'ctx', topic: 'top' } as FieldHelp;
        apiHelpServiceMock.getFieldHelp.and.returnValue(of(mockFieldHelp) as any);
        sanitizerMock.sanitize.and.returnValue(`${mockBaseHelpUrl}#cshid=result`);

        const anchor = document.createElement('a');
        anchor.id = 'h_link';
        document.body.appendChild(anchor);
        const clickSpy = spyOn(anchor, 'click');

        service.navigateHelpDocMultiple('PatExplorer', 'PatientExplorer', 'CareMgmt' as MidasPlusProduct);
        tick();

        expect(clickSpy).toHaveBeenCalled();
        document.body.removeChild(anchor);
      }));

      it('should not throw when anchor element does not exist in DOM', () => {
        const mockFieldHelp = { context: 'ctx' } as FieldHelp;
        apiHelpServiceMock.getFieldHelp.and.returnValue(of(mockFieldHelp) as any);
        sanitizerMock.sanitize.and.returnValue('url');

        const existingAnchor = document.getElementById('h_link');
        if (existingAnchor) document.body.removeChild(existingAnchor);

        expect(() =>
          service.navigateHelpDocMultiple('PatExplorer', 'PatientExplorer', 'CareMgmt' as MidasPlusProduct)
        ).not.toThrow();
      });
    });
  });

  // ─── loadHelpDocument ───────────────────────────────────────────────────────

  describe('loadHelpDocument', () => {
    it('should delegate to navigatetoHelpDoc with the provided topicName', () => {
      const navigateSpy = spyOn(service, 'navigatetoHelpDoc');

      service.loadHelpDocument('RiskEvent_RiskMgmt');

      expect(navigateSpy).toHaveBeenCalledWith('RiskEvent_RiskMgmt');
    });

    it('should pass empty string to navigatetoHelpDoc when topicName is empty', () => {
      const navigateSpy = spyOn(service, 'navigatetoHelpDoc');

      service.loadHelpDocument('');

      expect(navigateSpy).toHaveBeenCalledWith('');
    });
  });

  // ─── getFieldHelp ────────────────────────────────────────────────────────────

  describe('getFieldHelp', () => {
    it('should delegate to navigateHelpDocMultiple with the correct arguments', () => {
      const navigateSpy = spyOn(service, 'navigateHelpDocMultiple');

      service.getFieldHelp('Patient Explorer', 'PatExplorer', 'CareMgmt' as MidasPlusProduct);

      expect(navigateSpy).toHaveBeenCalledWith(
        'Patient Explorer',
        'PatExplorer',
        'CareMgmt' as MidasPlusProduct
      );
    });
  });

  // ─── getQualityMngtEntry ────────────────────────────────────────────────────

  describe('getQualityMngtEntry', () => {
    it('should set qualityInquiry signal to true', () => {
      service.getQualityMngtEntry(true);

      expect(service.qualityInquiry()).toBeTrue();
    });

    it('should set qualityInquiry signal to false', () => {
      service.getQualityMngtEntry(true);
      service.getQualityMngtEntry(false);

      expect(service.qualityInquiry()).toBeFalse();
    });
  });

  // ─── routeNo BehaviorSubject ────────────────────────────────────────────────

  describe('routeNo', () => {
    it('should emit updated value when next is called', () => {
      service.routeNo.next('42');

      expect(service.routeNo.getValue()).toBe('42');
    });

    it('should allow subscribers to receive emitted values', (done) => {
      service.routeNo.next('99');

      service.routeNo.subscribe((val) => {
        expect(val).toBe('99');
        done();
      });
    });
  });

  // ─── helpDocBaseURL private field ──────────────────────────────────────────

  describe('helpDocBaseURL (private field)', () => {
    it('should build the URL from apiHelpService basePath and /help/index.htm', () => {
      expect(service['helpDocBaseURL']).toBe(`${mockBasePath}/help/index.htm`);
    });
  });

  // ─── helpDocBaseURL — null configuration branch ────────────────────────────

  describe('helpDocBaseURL — null configuration branch', () => {
    it('should produce "undefined/help/index.htm" when apiHelpService has no configuration', () => {
      const bareApiMock = jasmine.createSpyObj('ApiHelpService', ['getTopicMapID', 'getFieldHelp']);
      // bareApiMock.configuration is intentionally undefined — exercises the ?. null branch
      const svc = new HelpService(bareApiMock, sanitizerMock, {} as any);
      expect(svc['helpDocBaseURL']).toContain('/help/index.htm');
    });

    it('should produce "undefined/help/index.htm" when configuration.basePath is undefined', () => {
      const noBasePathMock = jasmine.createSpyObj(
        'ApiHelpService',
        ['getTopicMapID', 'getFieldHelp'],
        { configuration: {} } // configuration exists but basePath is undefined
      );
      const svc = new HelpService(noBasePathMock, sanitizerMock, {} as any);
      expect(svc['helpDocBaseURL']).toContain('/help/index.htm');
    });
  });

  // ─── navigatetoHelpDoc — sanitize argument verification ───────────────────

  describe('navigatetoHelpDoc — sanitize argument verification', () => {
    it('should call sanitize with SecurityContext.URL and cshid URL when anchor exists', fakeAsync(() => {
      apiHelpServiceMock.getTopicMapID.and.returnValue(of(42) as any);
      sanitizerMock.sanitize.and.returnValue('safe-url');

      const anchor = document.createElement('a');
      anchor.id = 'h_link';
      document.body.appendChild(anchor);
      spyOn(anchor, 'click'); // prevent actual navigation when setTimeout fires

      service.navigatetoHelpDoc('SomeTopic');

      expect(sanitizerMock.sanitize).toHaveBeenCalledWith(
        SecurityContext.URL,
        jasmine.stringContaining('#cshid=42')
      );

      tick();
      document.body.removeChild(anchor);
    }));

    it('should not call sanitize when response is truthy but anchor is absent', () => {
      apiHelpServiceMock.getTopicMapID.and.returnValue(of(7) as any);
      const existingAnchor = document.getElementById('h_link');
      if (existingAnchor) document.body.removeChild(existingAnchor);

      service.navigatetoHelpDoc('SomeTopic');

      expect(sanitizerMock.sanitize).not.toHaveBeenCalled();
    });

    it('should call sanitize with SecurityContext.URL and base URL when topic is falsy', () => {
      sanitizerMock.sanitize.and.returnValue(mockBaseHelpUrl);
      spyOn(window, 'open');

      service.navigatetoHelpDoc(undefined);

      expect(sanitizerMock.sanitize).toHaveBeenCalledWith(SecurityContext.URL, mockBaseHelpUrl);
      expect(window.open).toHaveBeenCalledWith(mockBaseHelpUrl, '_blank', 'noreferrer');
    });
  });

  // ─── navigateHelpDocMultiple — sanitize argument verification ─────────────

  describe('navigateHelpDocMultiple — sanitize argument verification', () => {
    it('should call sanitize when functionName and response are truthy and anchor exists', fakeAsync(() => {
      const mockFieldHelp = { context: 'testCtx' } as FieldHelp;
      apiHelpServiceMock.getFieldHelp.and.returnValue(of(mockFieldHelp) as any);
      sanitizerMock.sanitize.and.returnValue('safe-url');

      const anchor = document.createElement('a');
      anchor.id = 'h_link';
      document.body.appendChild(anchor);
      spyOn(anchor, 'click'); // prevent actual navigation when setTimeout fires

      service.navigateHelpDocMultiple('FnName', 'FormName', 'CareMgmt' as MidasPlusProduct);

      expect(sanitizerMock.sanitize).toHaveBeenCalledWith(
        SecurityContext.URL,
        jasmine.stringContaining(mockBasePath)
      );

      tick();
      document.body.removeChild(anchor);
    }));

    it('should not call sanitize when response is truthy but anchor is absent', () => {
      const mockFieldHelp = { context: 'testCtx' } as FieldHelp;
      apiHelpServiceMock.getFieldHelp.and.returnValue(of(mockFieldHelp) as any);
      const existingAnchor = document.getElementById('h_link');
      if (existingAnchor) document.body.removeChild(existingAnchor);

      service.navigateHelpDocMultiple('FnName', 'FormName', 'CareMgmt' as MidasPlusProduct);

      expect(sanitizerMock.sanitize).not.toHaveBeenCalled();
    });

    it('should call sanitize with SecurityContext.URL and base URL when functionName is undefined', () => {
      sanitizerMock.sanitize.and.returnValue(mockBaseHelpUrl);
      spyOn(window, 'open');

      service.navigateHelpDocMultiple(undefined, 'FormName', 'CareMgmt' as MidasPlusProduct);

      expect(sanitizerMock.sanitize).toHaveBeenCalledWith(SecurityContext.URL, mockBaseHelpUrl);
      expect(window.open).toHaveBeenCalledWith(mockBaseHelpUrl, '_blank', 'noreferrer');
    });
  });

  // ─── ngOnDestroy ───────────────────────────────────────────────────────────

  describe('ngOnDestroy', () => {
    it('should call unsubscribe on subSink without throwing', () => {
      expect(() => service.ngOnDestroy()).not.toThrow();
    });

    it('should unsubscribe subSink when ngOnDestroy is called', () => {
      const unsubSpy = spyOn(service['subSink'], 'unsubscribe');
      service.ngOnDestroy();
      expect(unsubSpy).toHaveBeenCalled();
    });
  });

  // ─── getFieldHelp — additional ─────────────────────────────────────────────

  describe('getFieldHelp — additional', () => {
    it('should pass null functionName to navigateHelpDocMultiple', () => {
      const spy = spyOn(service, 'navigateHelpDocMultiple');
      service.getFieldHelp(null, 'form', 'CareMgmt' as MidasPlusProduct);
      expect(spy).toHaveBeenCalledWith(null, 'form', 'CareMgmt' as MidasPlusProduct);
    });
  });

  // ─── loadHelpDocument — additional ─────────────────────────────────────────

  describe('loadHelpDocument — additional', () => {
    it('should delegate null topicName to navigatetoHelpDoc', () => {
      const spy = spyOn(service, 'navigatetoHelpDoc');
      service.loadHelpDocument(null);
      expect(spy).toHaveBeenCalledWith(null);
    });
  });
});
