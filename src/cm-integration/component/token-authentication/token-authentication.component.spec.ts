import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { AuthenticationService } from 'src/cm-services/public-api';
import { TokenAuthenticationComponent } from './token-authentication.component';

describe('TokenAuthenticationComponent', () => {
  let component: TokenAuthenticationComponent;
  let fixture: ComponentFixture<TokenAuthenticationComponent>;

  let integrationStatusSubject: BehaviorSubject<string>;

  const routeMock = {
    snapshot: {
      paramMap: {
        get: jasmine.createSpy('get'),
      },
    },
  };

  const routerMock = {
    navigate: jasmine.createSpy('navigate'),
  };

  let authServiceMock: {
    validateToken: jasmine.Spy;
    clearStatus: jasmine.Spy;
    integrationStatus$: BehaviorSubject<string>;
  };

  beforeEach(async () => {
    integrationStatusSubject = new BehaviorSubject<string>('');

    authServiceMock = {
      validateToken: jasmine.createSpy('validateToken'),
      clearStatus: jasmine.createSpy('clearStatus'),
      integrationStatus$: integrationStatusSubject,
    };

    // Reset route spies before each test
    routeMock.snapshot.paramMap.get.calls.reset();
    routerMock.navigate.calls.reset();
    authServiceMock.validateToken.calls.reset();
    authServiceMock.clearStatus.calls.reset();

    await TestBed.configureTestingModule({
      declarations: [TokenAuthenticationComponent],
      providers: [
        { provide: ActivatedRoute, useValue: routeMock },
        { provide: Router, useValue: routerMock },
        { provide: AuthenticationService, useValue: authServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TokenAuthenticationComponent);
    component = fixture.componentInstance;
  });

  // ─── INITIAL STATE ──────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });
  });

  // ─── ngOnInit – token + user present ────────────────────────────────────────

  describe('ngOnInit – when token AND user are present in route params', () => {
    beforeEach(() => {
      routeMock.snapshot.paramMap.get.and.callFake((key: string) => {
        if (key === 'token') return 'abc123';
        if (key === 'usercode') return 'jsmith';
        return null;
      });
    });

    it('should call validateToken with token, user, route, and router', () => {
      component.ngOnInit();

      expect(authServiceMock.validateToken).toHaveBeenCalledWith(
        'abc123',
        'jsmith',
        routeMock as any,
        routerMock as any
      );
    });

    it('should read "token" from route snapshot paramMap', () => {
      component.ngOnInit();

      expect(routeMock.snapshot.paramMap.get).toHaveBeenCalledWith('token');
    });

    it('should read "usercode" from route snapshot paramMap', () => {
      component.ngOnInit();

      expect(routeMock.snapshot.paramMap.get).toHaveBeenCalledWith('usercode');
    });
  });

  // ─── ngOnInit – token missing ────────────────────────────────────────────────

  describe('ngOnInit – when token is missing', () => {
    beforeEach(() => {
      routeMock.snapshot.paramMap.get.and.callFake((key: string) => {
        if (key === 'token') return null;
        if (key === 'usercode') return 'jsmith';
        return null;
      });
    });

    it('should NOT call validateToken', () => {
      component.ngOnInit();

      expect(authServiceMock.validateToken).not.toHaveBeenCalled();
    });
  });

  // ─── ngOnInit – user missing ─────────────────────────────────────────────────

  describe('ngOnInit – when user (usercode) is missing', () => {
    beforeEach(() => {
      routeMock.snapshot.paramMap.get.and.callFake((key: string) => {
        if (key === 'token') return 'abc123';
        if (key === 'usercode') return null;
        return null;
      });
    });

    it('should NOT call validateToken', () => {
      component.ngOnInit();

      expect(authServiceMock.validateToken).not.toHaveBeenCalled();
    });
  });

  // ─── ngOnInit – both missing ─────────────────────────────────────────────────

  describe('ngOnInit – when both token and user are missing', () => {
    beforeEach(() => {
      routeMock.snapshot.paramMap.get.and.returnValue(null);
    });

    it('should NOT call validateToken', () => {
      component.ngOnInit();

      expect(authServiceMock.validateToken).not.toHaveBeenCalled();
    });
  });

  // ─── ngOnInit – integrationStatus$ subscription ──────────────────────────────

  describe('ngOnInit – integrationStatus$ subscription', () => {
    beforeEach(() => {
      routeMock.snapshot.paramMap.get.and.returnValue(null);
    });

    it('should subscribe to authenticationService.integrationStatus$', () => {
      spyOn(authServiceMock.integrationStatus$, 'subscribe').and.callThrough();

      component.ngOnInit();

      expect(authServiceMock.integrationStatus$.subscribe).toHaveBeenCalled();
    });

    it('should call clearStatus and navigate to /login when status has length > 0', () => {
      component.ngOnInit();

      integrationStatusSubject.next('some-error-status');

      expect(authServiceMock.clearStatus).toHaveBeenCalled();
      expect(routerMock.navigate).toHaveBeenCalledWith(['/login']);
    });

    it('should NOT call clearStatus when status is empty string', () => {
      component.ngOnInit();

      integrationStatusSubject.next('');

      expect(authServiceMock.clearStatus).not.toHaveBeenCalled();
      expect(routerMock.navigate).not.toHaveBeenCalled();
    });

    it('should NOT call clearStatus when status is null', () => {
      component.ngOnInit();

      integrationStatusSubject.next(null);

      expect(authServiceMock.clearStatus).not.toHaveBeenCalled();
      expect(routerMock.navigate).not.toHaveBeenCalled();
    });

    it('should call clearStatus and navigate each time status emits a non-empty value', () => {
      component.ngOnInit();

      integrationStatusSubject.next('error-1');
      integrationStatusSubject.next('error-2');

      expect(authServiceMock.clearStatus).toHaveBeenCalledTimes(2);
      expect(routerMock.navigate).toHaveBeenCalledTimes(2);
    });
  });

  // ─── ngOnDestroy – SubSink cleanup ───────────────────────────────────────────

  describe('ngOnDestroy', () => {
    beforeEach(() => {
      routeMock.snapshot.paramMap.get.and.returnValue(null);
    });

    it('should unsubscribe from integrationStatus$ on destroy', () => {
      component.ngOnInit();

      component.ngOnDestroy();

      // After destroy, new emissions should not trigger side effects
      integrationStatusSubject.next('post-destroy-status');

      expect(authServiceMock.clearStatus).not.toHaveBeenCalled();
    });
  });
});
