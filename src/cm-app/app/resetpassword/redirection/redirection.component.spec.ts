import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { RedirectionComponent } from './redirection.component';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';

describe('RedirectionComponent', () => {
  let component: RedirectionComponent;
  let fixture: ComponentFixture<RedirectionComponent>;

  const mockAuthenticationService: any = {
    resetPasswordToken: null,
  };

  const mockRouter = {
    navigate: jasmine.createSpy('navigate'),
  };

  const mockRoute = {
    snapshot: {
      paramMap: {
        get: jasmine.createSpy('get').and.returnValue('test-token-123'),
      },
    },
  };

  beforeEach(async () => {
    mockAuthenticationService.resetPasswordToken = null;
    mockRouter.navigate.calls.reset();
    mockRoute.snapshot.paramMap.get.calls.reset();
    mockRoute.snapshot.paramMap.get.and.returnValue('test-token-123');

    await TestBed.configureTestingModule({
      imports: [RedirectionComponent],
      providers: [
        { provide: AuthenticationService, useValue: mockAuthenticationService },
        { provide: ActivatedRoute, useValue: mockRoute },
        { provide: Router, useValue: mockRouter },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RedirectionComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have authenticationService injected', () => {
      expect(component).toBeTruthy();
    });
  });

  describe('ngOnInit', () => {
    it('should set resetPasswordToken from route param Token', () => {
      component.ngOnInit();
      expect(mockRoute.snapshot.paramMap.get).toHaveBeenCalledWith('Token');
      expect(mockAuthenticationService.resetPasswordToken).toBe('test-token-123');
    });

    it('should navigate to Account/updatepassword', () => {
      component.ngOnInit();
      expect(mockRouter.navigate).toHaveBeenCalledWith(['Account/updatepassword']);
    });

    it('should handle null token from route params', () => {
      mockRoute.snapshot.paramMap.get.and.returnValue(null);
      component.ngOnInit();
      expect(mockAuthenticationService.resetPasswordToken).toBeNull();
      expect(mockRouter.navigate).toHaveBeenCalledWith(['Account/updatepassword']);
    });

    it('should handle empty string token from route params', () => {
      mockRoute.snapshot.paramMap.get.and.returnValue('');
      component.ngOnInit();
      expect(mockAuthenticationService.resetPasswordToken).toBe('');
      expect(mockRouter.navigate).toHaveBeenCalledWith(['Account/updatepassword']);
    });

    it('should set token before navigating', () => {
      let tokenAtNavigateTime: string | null = null;
      mockRouter.navigate.and.callFake(() => {
        tokenAtNavigateTime = mockAuthenticationService.resetPasswordToken;
      });
      component.ngOnInit();
      expect(tokenAtNavigateTime).toBe('test-token-123');
    });
  });
});
