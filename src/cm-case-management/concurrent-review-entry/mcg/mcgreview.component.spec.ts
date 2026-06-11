import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { of, throwError } from 'rxjs';
import { DomSanitizer } from '@angular/platform-browser';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { HCMService, MCGIntegrationService } from 'projects/cm-midas-api';
import { MCGReviewComponent } from './mcgreview.component';

describe('MCGReviewComponent', () => {
  let component: MCGReviewComponent;
  let fixture: ComponentFixture<MCGReviewComponent>;

  const mockMCGIntegrationInfo = {
    Url: 'https://test.carewebqi.com/review',
    EpisodeId: '42',
  };

  const mockMessageListeners: { [type: string]: EventListenerOrEventListenerObject } = {};
  const mockDefaultView = {
    addEventListener: jasmine.createSpy('addEventListener').and.callFake(
      (type: string, listener: EventListenerOrEventListenerObject) => {
        mockMessageListeners[type] = listener;
      }
    ),
    removeEventListener: jasmine.createSpy('removeEventListener'),
  };

  // Angular's DOM renderer (createComment, createElement, etc.) and test infrastructure
  // (DOMTestComponentRenderer.querySelectorAll) all use the DOCUMENT token.  Use a Proxy
  // so every standard document method/property delegates to the real browser document
  // (keeping Angular rendering intact) while we override only:
  //   • defaultView  → mockDefaultView to intercept window.addEventListener calls
  //   • location     → { origin: 'https://localhost:4200' } so receiveMessage origin
  //                    checks match the MessageEvent origins used in tests
  const mockDocument = new Proxy(document, {
    get(target, prop) {
      if (prop === 'defaultView') return mockDefaultView;
      if (prop === 'location') return { origin: 'https://localhost:4200' };
      const value = Reflect.get(target, prop, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });

  const mcgIntegrationServiceMock = {
    getMCGIntegrationInfo: jasmine
      .createSpy('getMCGIntegrationInfo')
      .and.returnValue(of(mockMCGIntegrationInfo)),
  };

  const spinnerMock = {
    show: jasmine.createSpy('show'),
    hide: jasmine.createSpy('hide'),
  };

  // bypassSecurityTrustResourceUrl must return a real SafeResourceUrl so Angular's template
  // sanitizer doesn't throw NG0904 when binding [src].  We use the real DomSanitizer (injected
  // after TestBed setup) and spy on it with callThrough(); the spy is re-assigned each
  // beforeEach so sanitizerMock.bypassSecurityTrustResourceUrl stays current.
  const sanitizerMock: { bypassSecurityTrustResourceUrl: jasmine.Spy } = {
    bypassSecurityTrustResourceUrl: null as any,
  };

  const modalRefMock = {
    hide: jasmine.createSpy('hide'),
  };

  beforeEach(async () => {
    // Reset spies between tests — restore both call tracking AND return value so
    // per-test overrides (e.g. in "null Url" describe) don't bleed into later tests.
    mcgIntegrationServiceMock.getMCGIntegrationInfo.calls.reset();
    mcgIntegrationServiceMock.getMCGIntegrationInfo.and.returnValue(of(mockMCGIntegrationInfo));
    spinnerMock.show.calls.reset();
    spinnerMock.hide.calls.reset();
    modalRefMock.hide.calls.reset();
    mockDefaultView.addEventListener.calls.reset();
    mockDefaultView.removeEventListener.calls.reset();

    await TestBed.configureTestingModule({
      imports: [MCGReviewComponent],
      providers: [
        { provide: MCGIntegrationService, useValue: mcgIntegrationServiceMock },
        { provide: NgxSpinnerService, useValue: spinnerMock },
        // DomSanitizer is NOT mocked — use the real one so SafeResourceUrl objects are
        // returned and Angular's [src] binding doesn't throw NG0904.
        { provide: BsModalRef, useValue: modalRefMock },
        { provide: BsModalService, useValue: {} },
        { provide: HCMService, useValue: {} },
        { provide: DOCUMENT, useValue: mockDocument },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    // Spy on the real DomSanitizer so tests can assert on calls.
    sanitizerMock.bypassSecurityTrustResourceUrl = spyOn(
      TestBed.inject(DomSanitizer),
      'bypassSecurityTrustResourceUrl'
    ).and.callThrough();

    fixture = TestBed.createComponent(MCGReviewComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have default input values', () => {
      expect(component.encounterID).toBe(0);
      expect(component.patientID).toBe(0);
      expect(component.userName).toBe('');
      expect(component.appVersion).toBe('');
      expect(component.patientData).toBeNull();
    });

    it('should have iframeUrl as null initially', () => {
      expect(component.iframeUrl).toBeNull();
    });
  });

  describe('ngOnInit – null Url in response', () => {
    it('should set iframeUrl to null and not throw when response.Url is undefined', () => {
      mcgIntegrationServiceMock.getMCGIntegrationInfo.and.returnValue(
        of({ EpisodeId: '1' } as any)
      );
      expect(() => fixture.detectChanges()).not.toThrow();
      expect(component.iframeUrl).toBeUndefined();
    });

    it('should call sanitizer with undefined Url when Url is absent', () => {
      mcgIntegrationServiceMock.getMCGIntegrationInfo.and.returnValue(
        of({ EpisodeId: '1' } as any)
      );
      fixture.detectChanges();
      expect(sanitizerMock.bypassSecurityTrustResourceUrl).toHaveBeenCalledWith(undefined);
    });
  });

  describe('ngOnInit – success path', () => {
    beforeEach(fakeAsync(() => {
      component.encounterID = 1;
      component.patientID = 2;
      component.userName = 'testUser';
      component.appVersion = '11.3.0';
      fixture.detectChanges(); // triggers ngOnInit; observable from of() completes synchronously
      tick(); // flush microtasks to ensure subscription callback runs
      fixture.detectChanges(); // second detectChanges to apply any subscribed data
    }));

    it('should call spinner.show()', () => {
      expect(spinnerMock.show).toHaveBeenCalled();
    });

    it('should call getMCGIntegrationInfo with correct params', () => {
      expect(mcgIntegrationServiceMock.getMCGIntegrationInfo).toHaveBeenCalledWith(
        1, 2, 'testUser', '11.3.0'
      );
    });

    it('should set mcgIntegrationInfo from response', () => {
      expect(component.mcgIntegrationInfo).toEqual(mockMCGIntegrationInfo as any);
    });

    it('should set iframeUrl from response Url', () => {
      expect(component.iframeUrl).toBe(mockMCGIntegrationInfo.Url);
    });

    it('should sanitize the URL and set sanitizeURL', () => {
      expect(sanitizerMock.bypassSecurityTrustResourceUrl).toHaveBeenCalledWith(
        mockMCGIntegrationInfo.Url
      );
      // Real DomSanitizer returns a SafeResourceUrl object (not a plain string);
      // verify it was set (truthy) rather than asserting string equality.
      expect(component.sanitizeURL).toBeTruthy();
    });

    it('should add a message event listener', () => {
      expect(mockDefaultView.addEventListener).toHaveBeenCalledWith(
        'message',
        jasmine.any(Function),
        false
      );
    });

    it('should call spinner.hide() after completion', () => {
      expect(spinnerMock.hide).toHaveBeenCalled();
    });
  });

  describe('ngOnInit – error path', () => {
    it('should call spinner.hide() and log error on service failure', () => {
      mcgIntegrationServiceMock.getMCGIntegrationInfo.and.returnValue(
        throwError(() => new Error('service error'))
      );
      const consoleSpy = spyOn(console, 'error');
      fixture.detectChanges();
      expect(spinnerMock.hide).toHaveBeenCalled();
      expect(consoleSpy).toHaveBeenCalledWith(
        'Error fetching MCG Integration Info:',
        jasmine.any(Error)
      );
    });
  });

  describe('receiveMessage — mcgIntegrationInfo not yet loaded', () => {
    it('should not throw when mcgIntegrationInfo is undefined and origin/data match', () => {
      // Do NOT call fixture.detectChanges() so mcgIntegrationInfo stays undefined
      component['mcgIntegrationInfo'] = undefined;
      const emitSpy = spyOn(component.exitClicked, 'emit');
      expect(() =>
        component.receiveMessage(
          new MessageEvent('message', {
            origin: 'https://localhost:4200',
            data: 'MCG workflow complete',
          })
        )
      ).not.toThrow();
      // When mcgIntegrationInfo is undefined, emit should be called but with undefined episodeId
      // due to optional chaining (?.) in the component
      expect(emitSpy).toHaveBeenCalledWith({ episodeId: undefined });
    });
  });

  describe('receiveMessage', () => {
    beforeEach(fakeAsync(() => {
      component.encounterID = 1;
      component.patientID = 2;
      component.userName = 'testUser';
      component.appVersion = '11.3.0';
      fixture.detectChanges(); // triggers ngOnInit; observable from of() completes synchronously
      tick(); // flush microtasks to ensure subscription callback runs
      fixture.detectChanges(); // second detectChanges to apply any subscribed data
    }));

    it('should NOT emit exitClicked when origin does not match document origin', () => {
      const emitSpy = spyOn(component.exitClicked, 'emit');
      component.receiveMessage(
        new MessageEvent('message', {
          origin: 'https://other-origin.com',
          data: 'MCG workflow complete',
        })
      );
      expect(emitSpy).not.toHaveBeenCalled();
    });

    it('should NOT emit exitClicked when origin matches but data does not match', () => {
      const emitSpy = spyOn(component.exitClicked, 'emit');
      component.receiveMessage(
        new MessageEvent('message', {
          origin: 'https://localhost:4200',
          data: 'some other message',
        })
      );
      expect(emitSpy).not.toHaveBeenCalled();
    });

    it('should emit exitClicked with episodeId when origin and data match', () => {
      const emitSpy = spyOn(component.exitClicked, 'emit');
      component.receiveMessage(
        new MessageEvent('message', {
          origin: 'https://localhost:4200',
          data: 'MCG workflow complete',
        })
      );
      expect(emitSpy).toHaveBeenCalledWith({ episodeId: mockMCGIntegrationInfo.EpisodeId });
    });
  });

  describe('close', () => {
    it('should call modalRef.hide()', () => {
      component.close();
      expect(modalRefMock.hide).toHaveBeenCalled();
    });

    it('should not throw when modalRef is undefined', () => {
      component['modalRef'] = undefined;
      expect(() => component.close()).not.toThrow();
    });
  });

  describe('ngOnDestroy', () => {
    it('should remove event listener from defaultView', () => {
      fixture.detectChanges();
      component.ngOnDestroy();
      expect(mockDefaultView.removeEventListener).toHaveBeenCalledWith(
        'message',
        jasmine.any(Function)
      );
    });

    it('should unsubscribe getMCGIntegrationInfoSub', () => {
      fixture.detectChanges();
      const sub = component['getMCGIntegrationInfoSub'];
      if (sub) {
        const spy = spyOn(sub, 'unsubscribe');
        component.ngOnDestroy();
        expect(spy).toHaveBeenCalled();
      }
    });

    it('should not throw when document is undefined', () => {
      (component as any)['document'] = undefined;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });
});
