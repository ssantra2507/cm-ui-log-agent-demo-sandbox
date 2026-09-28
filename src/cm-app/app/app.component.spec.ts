import { TestBed, ComponentFixture } from '@angular/core/testing';
import { AppComponent } from './app.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { Router, NavigationEnd, NavigationStart } from '@angular/router';
import { Subject } from 'rxjs';
import { AuthenticationService } from 'src/cm-services/public-api';
import { EnvironmentService } from 'src/cm-services/core/environment.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { AuthService } from 'projects/cm-midas-api';
import { TooltipConfig } from 'ngx-bootstrap/tooltip';
import { Utilities } from 'src/cm-core/classes/utilities';

describe('AppComponent', () => {
  let component: AppComponent;
  let fixture: ComponentFixture<AppComponent>;

  const routerEvents$ = new Subject<any>();

  const mockRouter = {
    events: routerEvents$.asObservable(),
    navigate: jasmine.createSpy('navigate'),
    url: '/home',
  };

  const mockAuthService = {
    isAuthenticated: jasmine.createSpy('isAuthenticated').and.returnValue(true),
  };

  const mockEnvironmentService = {
    Config: { ApiToken: '' } as any,
    PurgeLockURL: 'http://test/api/Core/PurgeLock',
  };

  const mockFieldRulesService = {
    setHasRules: jasmine.createSpy('setHasRules'),
    setShowRules: jasmine.createSpy('setShowRules'),
  };

  const mockRulesService = {
    clearWarnings: jasmine.createSpy('clearWarnings'),
  };

  const mockSessionStorageService = {
    getItem: jasmine.createSpy('getItem'),
    setItem: jasmine.createSpy('setItem'),
  };

  const mockApiAuthService = {};

  const mockTooltipConfig = new TooltipConfig();

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [AppComponent],
      providers: [
        { provide: Router, useValue: mockRouter },
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: EnvironmentService, useValue: mockEnvironmentService },
        { provide: FieldRulesService, useValue: mockFieldRulesService },
        { provide: RulesService, useValue: mockRulesService },
        { provide: SessionStorageService, useValue: mockSessionStorageService },
        { provide: AuthService, useValue: mockApiAuthService },
        { provide: TooltipConfig, useValue: mockTooltipConfig },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(AppComponent);
    component = fixture.componentInstance;

    // Reset spies
    mockAuthService.isAuthenticated.calls.reset();
    mockFieldRulesService.setHasRules.calls.reset();
    mockFieldRulesService.setShowRules.calls.reset();
    mockRulesService.clearWarnings.calls.reset();
    mockRouter.url = '/home';
  });

  describe('INITIAL STATE', () => {
    it('should create the app', () => {
      expect(component).toBeTruthy();
    });

    it('should have title set to cm-app', () => {
      expect(component.title).toBe('cm-app');
    });

    it('should set tooltip delay to 750 in constructor', () => {
      // TooltipConfig is provided at component level, so we access it via the injector
      const tooltipConfig = fixture.debugElement.injector.get(TooltipConfig);
      expect(tooltipConfig.delay).toBe(750);
    });
  });

  describe('ngOnInit', () => {
    it('should reset field rules on NavigationEnd', () => {
      component.ngOnInit();

      routerEvents$.next(new NavigationEnd(1, '/home', '/home'));

      expect(mockFieldRulesService.setHasRules).toHaveBeenCalledWith(false);
      expect(mockFieldRulesService.setShowRules).toHaveBeenCalledWith(false);
    });

    it('should clear warnings on NavigationStart', () => {
      component.ngOnInit();

      routerEvents$.next(new NavigationStart(1, '/login'));

      expect(mockRulesService.clearWarnings).toHaveBeenCalled();
    });

    it('should not call field rules service on non-NavigationEnd events', () => {
      component.ngOnInit();

      routerEvents$.next(new NavigationStart(1, '/test'));

      expect(mockFieldRulesService.setHasRules).not.toHaveBeenCalled();
      expect(mockFieldRulesService.setShowRules).not.toHaveBeenCalled();
    });

    it('should not call clearWarnings on non-NavigationStart events', () => {
      component.ngOnInit();

      routerEvents$.next(new NavigationEnd(1, '/home', '/home'));

      expect(mockRulesService.clearWarnings).not.toHaveBeenCalled();
    });
  });

  describe('isAuthenticated', () => {
    it('should return true when authentication service returns true', () => {
      mockAuthService.isAuthenticated.and.returnValue(true);
      expect(component.isAuthenticated()).toBeTrue();
      expect(mockAuthService.isAuthenticated).toHaveBeenCalled();
    });

    it('should return false when authentication service returns false', () => {
      mockAuthService.isAuthenticated.and.returnValue(false);
      expect(component.isAuthenticated()).toBeFalse();
    });
  });

  describe('pageHideHandler', () => {
    it('should call Utilities.sendBeacon when ApiToken is truthy', () => {
      spyOn(Utilities, 'sendBeacon');
      mockEnvironmentService.Config = { ApiToken: 'test-token' };

      component.pageHideHandler();

      expect(Utilities.sendBeacon).toHaveBeenCalledWith('http://test/api/Core/PurgeLock', 'test-token');
    });

    it('should not call Utilities.sendBeacon when ApiToken is empty', () => {
      spyOn(Utilities, 'sendBeacon');
      mockEnvironmentService.Config = { ApiToken: '' };

      component.pageHideHandler();

      expect(Utilities.sendBeacon).not.toHaveBeenCalled();
    });

    it('should not call Utilities.sendBeacon when Config is null', () => {
      spyOn(Utilities, 'sendBeacon');
      mockEnvironmentService.Config = null;

      component.pageHideHandler();

      expect(Utilities.sendBeacon).not.toHaveBeenCalled();
    });

    it('should not call Utilities.sendBeacon when the route is document-viewer', () => {
      spyOn(Utilities, 'sendBeacon');
      mockEnvironmentService.Config = { ApiToken: 'test-token' };
      mockRouter.url = '/document-viewer';

      component.pageHideHandler();

      expect(Utilities.sendBeacon).not.toHaveBeenCalled();
    });

    it('should not call Utilities.sendBeacon when the route is pdf-viewer', () => {
      spyOn(Utilities, 'sendBeacon');
      mockEnvironmentService.Config = { ApiToken: 'test-token' };
      mockRouter.url = '/pdf-viewer';

      component.pageHideHandler();

      expect(Utilities.sendBeacon).not.toHaveBeenCalled();
    });

    it('should not call Utilities.sendBeacon when the route is report-compile-viewer', () => {
      spyOn(Utilities, 'sendBeacon');
      mockEnvironmentService.Config = { ApiToken: 'test-token' };
      mockRouter.url = '/report-compile-viewer';

      component.pageHideHandler();

      expect(Utilities.sendBeacon).not.toHaveBeenCalled();
    });

    it('should not call Utilities.sendBeacon when a viewer route is followed by a query string', () => {
      spyOn(Utilities, 'sendBeacon');
      mockEnvironmentService.Config = { ApiToken: 'test-token' };
      mockRouter.url = '/document-viewer?sessionID=123&userId=456';

      component.pageHideHandler();

      expect(Utilities.sendBeacon).not.toHaveBeenCalled();
    });

    it('should call Utilities.sendBeacon when the route only contains a viewer name as a substring, not as its own segment', () => {
      spyOn(Utilities, 'sendBeacon');
      mockEnvironmentService.Config = { ApiToken: 'test-token' };
      mockRouter.url = '/document-viewer-history';

      component.pageHideHandler();

      expect(Utilities.sendBeacon).toHaveBeenCalledWith('http://test/api/Core/PurgeLock', 'test-token');
    });

    it('should call Utilities.sendBeacon when a viewer name only appears inside a query-string value', () => {
      spyOn(Utilities, 'sendBeacon');
      mockEnvironmentService.Config = { ApiToken: 'test-token' };
      mockRouter.url = '/home?returnUrl=/document-viewer';

      component.pageHideHandler();

      expect(Utilities.sendBeacon).toHaveBeenCalledWith('http://test/api/Core/PurgeLock', 'test-token');
    });

    it('should call Utilities.sendBeacon for a non-viewer route', () => {
      spyOn(Utilities, 'sendBeacon');
      mockEnvironmentService.Config = { ApiToken: 'test-token' };
      mockRouter.url = '/member-relations';

      component.pageHideHandler();

      expect(Utilities.sendBeacon).toHaveBeenCalledWith('http://test/api/Core/PurgeLock', 'test-token');
    });
  });
});
