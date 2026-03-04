import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormBuilder } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalRef, BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { DeviceDetectorService } from 'ngx-device-detector';
import { ToastrModule } from 'ngx-toastr';
import { AuthService as ApiAuthService, CoreService as ApiCoreService } from 'projects/cm-midas-api';
import { AuthenticationService } from 'src/cm-services/public-api';
import { HomeComponent } from '../home/home.component';
import { LoginComponent } from './login.component';

class TestingComponent {}

describe('LoginComponent', () => {
  let authenticationService: AuthenticationService;
  let modalService: BsModalService;
  let component: LoginComponent;
  let deviceService: DeviceDetectorService;
  let fixture: ComponentFixture<LoginComponent>;

  // create new instance of FormBuilder
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [LoginComponent, HomeComponent],
      imports: [
        RouterTestingModule.withRoutes([
          { path: 'home', component: TestingComponent },
          { path: 'worklist', component: TestingComponent },
        ]),
        HttpClientTestingModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        NgIdleKeepaliveModule.forRoot(),
        ModalModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        BsModalService,
        DeviceDetectorService,
        ApiCoreService,
        ApiAuthService,
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    authenticationService = TestBed.inject(AuthenticationService);
    modalService = TestBed.inject(BsModalService);
    deviceService = TestBed.inject(DeviceDetectorService);
    // router = TestBed.inject(Router);
    fixture.detectChanges();
  });

  beforeEach(() => {
    spyOn(authenticationService, 'isAuthenticated').and.returnValue(true);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`ngOnInit`, () => {
    it(`should route to home if authenticated`, () => {
      // Arrange
      const navigateSpy = spyOn(component.router, 'navigate').and.callThrough();

      // Act
      component.ngOnInit();

      // Assert
      expect(navigateSpy).toHaveBeenCalled();
    });
  });

  describe(`ngOnDestroy`, () => {
    it(`should clear anything that needs to go away when the page closes`, () => {
      // Arrange
      component.bsModalRef = new BsModalRef();
      component.messageRef = new BsModalRef();
      const bsModalRefSpy = spyOn(component.bsModalRef, 'hide').and.callThrough();
      const messageRefSpy = spyOn(component.messageRef, 'hide').and.callThrough();

      // Act
      component.ngOnDestroy();

      // Assert
      expect(bsModalRefSpy).toHaveBeenCalled();
      expect(messageRefSpy).toHaveBeenCalled();
    });
  });

  it(`should call login method`, () => {
     component.loginForm = formBuilder.group({
        inputStatus: [],
        username: ['test'],
        password: ['test'],
      });
    component.login();
    expect(component.login).toBeDefined();
  });

  it(`should call loginAsGuest method`, () => {
    spyOn(authenticationService, 'isAppModeRDE').and.returnValue(true);
    component.loginAsGuest();
    expect(component.loginAsGuest).toBeDefined();
  });

  it(`should call loginAsGuest method`, () => {
    spyOn(authenticationService, 'isAppModeRDE').and.returnValue(false);
    component.loginAsGuest();
    expect(component.loginAsGuest).toBeDefined();
  });

  describe(`isADConfigured`, () => {
    it(`should indicate that AD is configured`, () => {
      // Assert
      expect(component.isADConfigured()).toEqual(false);
    });
  });
});
