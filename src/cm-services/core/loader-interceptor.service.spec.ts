import { TestBed } from '@angular/core/testing';
import { BehaviorSubject, Subject } from 'rxjs';
import { HttpRequest, HttpResponse, HttpHandler, HttpEvent } from '@angular/common/http';

import { LoaderInterceptor } from './loader-interceptor.service';
import { LoaderService } from './loader.service';
import { ToastNotificationService } from './toast-notification.service';

// ─── helpers ──────────────────────────────────────────────────────────────────

function makeReq(url: string = '/api/test'): HttpRequest<any> {
  return new HttpRequest('GET', url);
}

function makeHandler(subject: Subject<HttpEvent<any>>): HttpHandler {
  return { handle: jasmine.createSpy('handle').and.returnValue(subject.asObservable()) } as any;
}

// ─── describe ─────────────────────────────────────────────────────────────────

describe('LoaderInterceptor', () => {
  let interceptor: LoaderInterceptor;
  let loaderService: { isLoading: BehaviorSubject<boolean> };
  let toastSpy: jasmine.SpyObj<ToastNotificationService>;

  beforeEach(() => {
    loaderService = { isLoading: new BehaviorSubject<boolean>(false) };
    toastSpy = jasmine.createSpyObj<ToastNotificationService>('ToastNotificationService', ['genericToast']);

    TestBed.configureTestingModule({
      providers: [
        LoaderInterceptor,
        { provide: LoaderService,             useValue: loaderService },
        { provide: ToastNotificationService,  useValue: toastSpy      },
      ],
    });

    interceptor = TestBed.inject(LoaderInterceptor);
  });

  // ─── INITIAL STATE ─────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(interceptor).toBeTruthy();
    });
    it('requests list starts empty', () => {
      expect(interceptor['requests'].length).toBe(0);
    });
  });

  // ─── removeRequest ─────────────────────────────────────────────────────────

  describe('removeRequest', () => {
    it('should splice the request from the list when found', () => {
      const req = makeReq();
      interceptor['requests'] = [req];
      interceptor.removeRequest(req);
      expect(interceptor['requests'].length).toBe(0);
    });

    it('should not modify the list when the request is not found', () => {
      const req1 = makeReq('/a');
      const req2 = makeReq('/b');
      interceptor['requests'] = [req1];
      interceptor.removeRequest(req2); // req2 is NOT in the list
      expect(interceptor['requests'].length).toBe(1);
    });

    it('should emit false on isLoading when requests list becomes empty', () => {
      const req = makeReq();
      interceptor['requests'] = [req];
      interceptor.removeRequest(req);
      expect(loaderService.isLoading.getValue()).toBeFalse();
    });

    it('should emit true on isLoading when other requests still remain', () => {
      const req1 = makeReq('/a');
      const req2 = makeReq('/b');
      interceptor['requests'] = [req1, req2];
      interceptor.removeRequest(req1);
      expect(loaderService.isLoading.getValue()).toBeTrue();
    });

    it('should emit false on isLoading when list was already empty (not found)', () => {
      interceptor['requests'] = [];
      interceptor.removeRequest(makeReq());
      expect(loaderService.isLoading.getValue()).toBeFalse();
    });

    it('should remove only the matching request, leaving others intact', () => {
      const req1 = makeReq('/a');
      const req2 = makeReq('/b');
      const req3 = makeReq('/c');
      interceptor['requests'] = [req1, req2, req3];
      interceptor.removeRequest(req2);
      expect(interceptor['requests']).toEqual([req1, req3]);
    });
  });

  // ─── intercept — URL routing branches ──────────────────────────────────────

  describe('intercept — URL routing', () => {
    it('should set isLoading to false and NOT push request for "integration" URLs', () => {
      const req = makeReq('/api/integration/data');
      const subject = new Subject<HttpEvent<any>>();
      const next = makeHandler(subject);

      interceptor.intercept(req, next).subscribe();

      expect(interceptor['requests']).not.toContain(req);
      expect(loaderService.isLoading.getValue()).toBeFalse();
    });

    it('should set isLoading to false and NOT push request for "keepsessionalive" URLs', () => {
      const req = makeReq('/api/keepsessionalive');
      const subject = new Subject<HttpEvent<any>>();
      const next = makeHandler(subject);

      interceptor.intercept(req, next).subscribe();

      expect(interceptor['requests']).not.toContain(req);
      expect(loaderService.isLoading.getValue()).toBeFalse();
    });

    it('should push the request and set isLoading to true for normal URLs', () => {
      const req = makeReq('/api/patients');
      const subject = new Subject<HttpEvent<any>>();
      const next = makeHandler(subject);

      interceptor.intercept(req, next).subscribe();

      expect(interceptor['requests']).toContain(req);
      expect(loaderService.isLoading.getValue()).toBeTrue();
    });

    it('should call next.handle with the original request', () => {
      const req = makeReq('/api/data');
      const subject = new Subject<HttpEvent<any>>();
      const next = makeHandler(subject);

      interceptor.intercept(req, next).subscribe();

      expect((next.handle as jasmine.Spy)).toHaveBeenCalledWith(req);
    });
  });

  // ─── intercept — HttpResponse event ────────────────────────────────────────

  describe('intercept — HttpResponse event', () => {
    it('should call removeRequest and emit the event when HttpResponse received', () => {
      const req = makeReq('/api/data');
      const subject = new Subject<HttpEvent<any>>();
      const next = makeHandler(subject);
      const removeReqSpy = spyOn(interceptor, 'removeRequest').and.callThrough();
      const emittedEvents: HttpEvent<any>[] = [];

      interceptor.intercept(req, next).subscribe(e => emittedEvents.push(e));

      const response = new HttpResponse({ status: 200, body: { data: 'ok' } });
      subject.next(response);

      expect(removeReqSpy).toHaveBeenCalledWith(req);
      expect(emittedEvents).toContain(response);
    });

    it('should NOT call removeRequest or emit for non-HttpResponse events', () => {
      const req = makeReq('/api/data');
      const subject = new Subject<HttpEvent<any>>();
      const next = makeHandler(subject);
      const removeReqSpy = spyOn(interceptor, 'removeRequest').and.callThrough();
      const emittedEvents: any[] = [];

      interceptor.intercept(req, next).subscribe(e => emittedEvents.push(e));

      // Emit a plain event (not HttpResponse)
      subject.next({ type: 0 } as any); // HttpSentEvent

      expect(removeReqSpy).not.toHaveBeenCalled();
      expect(emittedEvents.length).toBe(0);
    });
  });

  // ─── intercept — error handling ────────────────────────────────────────────

  describe('intercept — error path', () => {
    it('should call removeRequest and observer.error() on HTTP error', () => {
      const req = makeReq('/api/data');
      const subject = new Subject<HttpEvent<any>>();
      const next = makeHandler(subject);
      const removeReqSpy = spyOn(interceptor, 'removeRequest').and.callThrough();
      let errorReceived = false;

      interceptor.intercept(req, next).subscribe({
        error: () => { errorReceived = true; },
      });

      subject.error({ statusText: 'Internal Server Error', url: '/api/data' });

      expect(removeReqSpy).toHaveBeenCalledWith(req);
      expect(errorReceived).toBeTrue();
    });

    it('should call ToastNotification.genericToast when err has statusText', () => {
      const req = makeReq('/api/fail');
      const subject = new Subject<HttpEvent<any>>();
      const next = makeHandler(subject);

      interceptor.intercept(req, next).subscribe({ error: () => {} });

      subject.error({ statusText: 'Bad Gateway', url: '/api/fail' });

      expect(toastSpy.genericToast).toHaveBeenCalledWith(
        'Server Error',
        jasmine.stringContaining('Bad Gateway'),
        'error',
        jasmine.any(String),
        jasmine.any(Object)
      );
    });

    it('should call ToastNotification.genericToast when err has url only (no statusText)', () => {
      const req = makeReq('/api/fail');
      const subject = new Subject<HttpEvent<any>>();
      const next = makeHandler(subject);

      interceptor.intercept(req, next).subscribe({ error: () => {} });

      subject.error({ url: '/api/fail' }); // statusText is falsy

      expect(toastSpy.genericToast).toHaveBeenCalled();
    });

    it('should NOT call ToastNotification.genericToast when err has neither statusText nor url', () => {
      const req = makeReq('/api/fail');
      const subject = new Subject<HttpEvent<any>>();
      const next = makeHandler(subject);

      interceptor.intercept(req, next).subscribe({ error: () => {} });

      subject.error({}); // no statusText, no url

      expect(toastSpy.genericToast).not.toHaveBeenCalled();
    });

    it('should NOT call ToastNotification.genericToast when err is null', () => {
      const req = makeReq('/api/fail');
      const subject = new Subject<HttpEvent<any>>();
      const next = makeHandler(subject);

      interceptor.intercept(req, next).subscribe({ error: () => {} });

      subject.error(null);

      expect(toastSpy.genericToast).not.toHaveBeenCalled();
    });
  });

  // ─── intercept — complete ───────────────────────────────────────────────────

  describe('intercept — complete', () => {
    it('should call removeRequest and observer.complete() on stream completion', () => {
      const req = makeReq('/api/data');
      const subject = new Subject<HttpEvent<any>>();
      const next = makeHandler(subject);
      const removeReqSpy = spyOn(interceptor, 'removeRequest').and.callThrough();
      let completed = false;

      interceptor.intercept(req, next).subscribe({ complete: () => { completed = true; } });

      subject.complete();

      expect(removeReqSpy).toHaveBeenCalledWith(req);
      expect(completed).toBeTrue();
    });
  });

  // ─── intercept — teardown / cancellation ───────────────────────────────────

  describe('intercept — teardown (subscription cancel)', () => {
    it('should call removeRequest when the returned subscription is unsubscribed', () => {
      const req = makeReq('/api/data');
      const subject = new Subject<HttpEvent<any>>();
      const next = makeHandler(subject);
      const removeReqSpy = spyOn(interceptor, 'removeRequest').and.callThrough();

      const sub = interceptor.intercept(req, next).subscribe();
      sub.unsubscribe();

      expect(removeReqSpy).toHaveBeenCalledWith(req);
    });

    it('should call unsubscribe on the inner subscription when outer is cancelled', () => {
      const req = makeReq('/api/data');
      const subject = new Subject<HttpEvent<any>>();
      const next = makeHandler(subject);

      const sub = interceptor.intercept(req, next).subscribe();

      // After unsubscribing, the subject should have no observers
      sub.unsubscribe();

      expect(subject.observers.length).toBe(0);
    });
  });

  // ─── integration: full intercept flow ──────────────────────────────────────

  describe('intercept — full flow', () => {
    it('should show spinner on request and hide on HttpResponse', () => {
      const req = makeReq('/api/patients');
      const subject = new Subject<HttpEvent<any>>();
      const next = makeHandler(subject);

      interceptor.intercept(req, next).subscribe();
      expect(loaderService.isLoading.getValue()).toBeTrue();

      subject.next(new HttpResponse({ status: 200 }));
      expect(loaderService.isLoading.getValue()).toBeFalse();
    });

    it('should hide spinner on error', () => {
      const req = makeReq('/api/patients');
      const subject = new Subject<HttpEvent<any>>();
      const next = makeHandler(subject);

      interceptor.intercept(req, next).subscribe({ error: () => {} });
      expect(loaderService.isLoading.getValue()).toBeTrue();

      subject.error({});
      expect(loaderService.isLoading.getValue()).toBeFalse();
    });

    it('should maintain spinner while multiple requests are pending', () => {
      const req1 = makeReq('/api/a');
      const req2 = makeReq('/api/b');
      const subject1 = new Subject<HttpEvent<any>>();
      const subject2 = new Subject<HttpEvent<any>>();

      interceptor.intercept(req1, makeHandler(subject1)).subscribe();
      interceptor.intercept(req2, makeHandler(subject2)).subscribe();

      expect(interceptor['requests'].length).toBe(2);
      expect(loaderService.isLoading.getValue()).toBeTrue();

      // Complete req1 — spinner should stay on (req2 still pending)
      subject1.next(new HttpResponse({ status: 200 }));
      expect(loaderService.isLoading.getValue()).toBeTrue();

      // Complete req2 — spinner should now turn off
      subject2.next(new HttpResponse({ status: 200 }));
      expect(loaderService.isLoading.getValue()).toBeFalse();
    });
  });
});
