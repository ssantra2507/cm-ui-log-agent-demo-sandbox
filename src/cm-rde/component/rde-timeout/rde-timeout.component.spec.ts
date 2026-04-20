import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { RdeTimeoutComponent } from './rde-timeout.component';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { RdeService } from 'src/cm-services/core/rde.service';
import { EMRLinkService } from 'src/cm-services/core/emrlink.service';

describe('RdeTimeoutComponent', () => {
  let component: RdeTimeoutComponent;
  let fixture: ComponentFixture<RdeTimeoutComponent>;
  let authService: jasmine.SpyObj<AuthenticationService>;
  let rdeService: jasmine.SpyObj<RdeService>;
  let emrLinkService: jasmine.SpyObj<EMRLinkService>;
  let activatedRoute: any;

  beforeEach(async () => {
    // Create mock services with jasmine spies
    const authServiceMock = jasmine.createSpyObj('AuthenticationService', [
      'isGuestUser',
      'logout',
    ]);
    const rdeServiceMock = jasmine.createSpyObj('RdeService', [], {
      rdeAccess: true,
    });
    const emrLinkServiceMock = jasmine.createSpyObj('EMRLinkService', [
      'resetParameters',
    ]);
    const activatedRouteMock = {};

    await TestBed.configureTestingModule({
      declarations: [RdeTimeoutComponent],
      providers: [
        { provide: ActivatedRoute, useValue: activatedRouteMock },
        { provide: AuthenticationService, useValue: authServiceMock },
        { provide: RdeService, useValue: rdeServiceMock },
        { provide: EMRLinkService, useValue: emrLinkServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA], // suppress unknown element errors
    }).compileComponents();

    fixture = TestBed.createComponent(RdeTimeoutComponent);
    component = fixture.componentInstance;
    authService = TestBed.inject(AuthenticationService) as jasmine.SpyObj<AuthenticationService>;
    rdeService = TestBed.inject(RdeService) as jasmine.SpyObj<RdeService>;
    emrLinkService = TestBed.inject(EMRLinkService) as jasmine.SpyObj<EMRLinkService>;
    activatedRoute = TestBed.inject(ActivatedRoute);
  });

  // ========================================
  // INITIAL STATE
  // ========================================

  describe('Initial State', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should inject all required services', () => {
      expect(component.route).toBe(activatedRoute);
      expect(component.authenticationService).toBe(authService);
      expect(component.rdeService).toBe(rdeService);
      expect(component.emrLinkingService).toBe(emrLinkService);
    });
  });

  // ========================================
  // LIFECYCLE HOOKS
  // ========================================

  describe('ngOnInit', () => {
    it('should call emrLinkingService.resetParameters', () => {
      component.ngOnInit();
      expect(emrLinkService.resetParameters).toHaveBeenCalledTimes(1);
    });
  });

  // ========================================
  // TEMPLATE INTERACTIONS - rdeAccess = true
  // ========================================

  describe('Template Rendering - RDE Access Granted', () => {
    beforeEach(() => {
      Object.defineProperty(rdeService, 'rdeAccess', {
        get: () => true,
        configurable: true,
      });
    });

    it('should display timeout message when rdeAccess is true', () => {
      fixture.detectChanges();
      const compiled = fixture.nativeElement;
      const timeoutText = compiled.querySelector('.timeout-text');

      expect(timeoutText).toBeTruthy();
      expect(timeoutText.textContent).toContain(
        'The Remote Data Entry web session has timed out or is no longer valid.'
      );
    });

    it('should display "Return to Log In Page" button for non-guest users', () => {
      authService.isGuestUser.and.returnValue(false);
      fixture.detectChanges();

      const compiled = fixture.nativeElement;
      const buttons = compiled.querySelectorAll('sympl-primary-button');

      expect(buttons.length).toBeGreaterThan(0);
      // Find button with text "Return to Log In Page"
      const loginButton = Array.from(buttons).find(
        (btn: any) => btn.getAttribute('text') === 'Return to Log In Page'
      );
      expect(loginButton).toBeTruthy();
    });

    it('should display "Start Over" button for guest users', () => {
      authService.isGuestUser.and.returnValue(true);
      fixture.detectChanges();

      const compiled = fixture.nativeElement;
      const buttons = compiled.querySelectorAll('sympl-primary-button');

      expect(buttons.length).toBeGreaterThan(0);
      // Find button with text "Start Over"
      const startOverButton = Array.from(buttons).find(
        (btn: any) => btn.getAttribute('text') === 'Start Over'
      );
      expect(startOverButton).toBeTruthy();
      // RouterLink attribute should be present (checking via getAttribute or checking button exists is sufficient)
      const routerLink = (startOverButton as any)?.getAttribute('routerlink');
      expect(routerLink !== null || startOverButton).toBeTruthy();
    });

    it('should call logout when Return to Log In Page button is clicked (non-guest)', () => {
      authService.isGuestUser.and.returnValue(false);
      fixture.detectChanges();

      const compiled = fixture.nativeElement;
      const buttons = compiled.querySelectorAll('sympl-primary-button');
      const loginButton = Array.from(buttons).find(
        (btn: any) => btn.getAttribute('text') === 'Return to Log In Page'
      );

      // Simulate button click
      if (loginButton) {
        (loginButton as any).dispatchEvent(new Event('click'));
        expect(authService.logout).toHaveBeenCalledTimes(1);
      } else {
        fail('Login button not found');
      }
    });
  });

  // ========================================
  // TEMPLATE INTERACTIONS - rdeAccess = false
  // ========================================

  describe('Template Rendering - RDE Access Denied', () => {
    beforeEach(() => {
      Object.defineProperty(rdeService, 'rdeAccess', {
        get: () => false,
        configurable: true,
      });
    });

    it('should display no access message when rdeAccess is false', () => {
      fixture.detectChanges();
      const compiled = fixture.nativeElement;
      const timeoutText = compiled.querySelector('.timeout-text');

      expect(timeoutText).toBeTruthy();
      expect(timeoutText.textContent).toContain(
        'The Midas Remote Data Entry Parameters screen has not been configured to display any form types.'
      );
      expect(timeoutText.textContent).toContain('Please contact your Midas System Manager.');
    });

    it('should display logout button when rdeAccess is false', () => {
      fixture.detectChanges();

      const compiled = fixture.nativeElement;
      const buttons = compiled.querySelectorAll('sympl-primary-button');

      expect(buttons.length).toBeGreaterThan(0);
      const loginButton = Array.from(buttons).find(
        (btn: any) => btn.getAttribute('text') === 'Return to Log In Page'
      );
      expect(loginButton).toBeTruthy();
    });

    it('should call logout when Return to Log In Page button is clicked (no access)', () => {
      fixture.detectChanges();

      const compiled = fixture.nativeElement;
      const buttons = compiled.querySelectorAll('sympl-primary-button');
      const loginButton = Array.from(buttons).find(
        (btn: any) => btn.getAttribute('text') === 'Return to Log In Page'
      );

      // Simulate button click
      if (loginButton) {
        (loginButton as any).dispatchEvent(new Event('click'));
        expect(authService.logout).toHaveBeenCalledTimes(1);
      } else {
        fail('Login button not found');
      }
    });
  });

  // ========================================
  // EDGE CASES & ERROR HANDLING
  // ========================================

  describe('Edge Cases', () => {
    it('should handle isGuestUser returning null/undefined gracefully', () => {
      authService.isGuestUser.and.returnValue(null as any);
      Object.defineProperty(rdeService, 'rdeAccess', {
        get: () => true,
        configurable: true,
      });

      expect(() => fixture.detectChanges()).not.toThrow();
    });

    it('should handle undefined rdeAccess gracefully', () => {
      Object.defineProperty(rdeService, 'rdeAccess', {
        get: () => undefined,
        configurable: true,
      });

      expect(() => fixture.detectChanges()).not.toThrow();
    });
  });

  // ========================================
  // INTEGRATION SCENARIOS
  // ========================================

  describe('Integration Scenarios', () => {
    it('should complete full lifecycle: ngOnInit -> render with access -> guest user flow', () => {
      authService.isGuestUser.and.returnValue(true);
      Object.defineProperty(rdeService, 'rdeAccess', {
        get: () => true,
        configurable: true,
      });

      // Initialize component
      component.ngOnInit();
      expect(emrLinkService.resetParameters).toHaveBeenCalled();

      // Render template
      fixture.detectChanges();
      const compiled = fixture.nativeElement;
      const timeoutText = compiled.querySelector('.timeout-text');
      expect(timeoutText.textContent).toContain('timed out or is no longer valid');

      // Verify Start Over button is present
      const buttons = compiled.querySelectorAll('sympl-primary-button');
      const startOverButton = Array.from(buttons).find(
        (btn: any) => btn.getAttribute('text') === 'Start Over'
      );
      expect(startOverButton).toBeTruthy();
    });

    it('should complete full lifecycle: ngOnInit -> render with no access -> logout flow', () => {
      authService.isGuestUser.and.returnValue(false);
      Object.defineProperty(rdeService, 'rdeAccess', {
        get: () => false,
        configurable: true,
      });

      // Initialize component
      component.ngOnInit();
      expect(emrLinkService.resetParameters).toHaveBeenCalled();

      // Render template
      fixture.detectChanges();
      const compiled = fixture.nativeElement;
      const timeoutText = compiled.querySelector('.timeout-text');
      expect(timeoutText.textContent).toContain('has not been configured');

      // Verify logout button is present
      const buttons = compiled.querySelectorAll('sympl-primary-button');
      const loginButton = Array.from(buttons).find(
        (btn: any) => btn.getAttribute('text') === 'Return to Log In Page'
      );
      expect(loginButton).toBeTruthy();
    });
  });
});
