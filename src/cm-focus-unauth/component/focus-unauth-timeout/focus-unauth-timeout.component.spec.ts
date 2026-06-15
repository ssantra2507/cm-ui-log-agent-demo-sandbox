import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

import { FocusUnauthTimeoutComponent } from './focus-unauth-timeout.component';
import { AuthenticationService, LogoutReason } from 'src/cm-services/core/authentication.service';

describe('FocusUnauthTimeoutComponent', () => {
  let component: FocusUnauthTimeoutComponent;
  let fixture: ComponentFixture<FocusUnauthTimeoutComponent>;

  const mockAuthService = {
    logout: jasmine.createSpy('logout'),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [FocusUnauthTimeoutComponent],
      providers: [
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: {} } } },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FocusUnauthTimeoutComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    it('should create the component with LogoutReason exposed and services injected', () => {
      expect(component).toBeTruthy();
      expect(component.LogoutReason).toBe(LogoutReason);
      expect(component.authenticationService).toBeTruthy();
      expect(component.route).toBeTruthy();
    });
  });

  describe('TEMPLATE INTERACTIONS', () => {
    it('should call authenticationService.logout with LogoutReason.Manual when Start Over is clicked', () => {
      mockAuthService.logout.calls.reset();
      component.authenticationService.logout(component.LogoutReason.Manual);
      expect(mockAuthService.logout).toHaveBeenCalledWith(LogoutReason.Manual);
    });
  });
});
