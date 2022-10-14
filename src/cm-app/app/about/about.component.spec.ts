import { HttpClientTestingModule } from '@angular/common/http/testing';
import { async, ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { BsModalRef, BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { DeviceDetectorService } from 'ngx-device-detector';
import { ToastrModule } from 'ngx-toastr';
import { AboutComponent } from 'src/cm-app/app/about/about.component';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HomeService as ApiHomeService,
  PatientService as ApiPatientService,
} from 'projects/cm-midas-api';
import { CMComponent } from 'src/cm-model/public-api';
import {
  AuthenticationService,
  CoreService,
  HomeService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';

describe('AboutComponent', () => {
  let component: AboutComponent;
  let modalRef: BsModalRef;
  let modalService: BsModalService;
  let coreService: CoreService;
  let patientService: PatientService;
  let homeService: HomeService;
  let authenticationService: AuthenticationService;
  let openItemsService: OpenitemsService;
  let fixture: ComponentFixture<AboutComponent>;
  let openitems: CMComponent;
  let deviceDetectService: DeviceDetectorService;
  let sanitizer: DomSanitizer;

  beforeEach(async() => {
    await TestBed.configureTestingModule({
      declarations: [AboutComponent],
      imports: [
        BrowserAnimationsModule,
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ModalModule.forRoot(),
        FormsModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      providers: [
        BsModalService,
        BsModalRef,
        ComponentLoaderFactory,
        DeviceDetectorService,
        ApiCoreService,
        ApiHomeService,
        ApiAuthService,
        ApiPatientService,
        AuthenticationService
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(AboutComponent);
    component = fixture.componentInstance;
    authenticationService = TestBed.inject(AuthenticationService);
    modalRef = TestBed.inject(BsModalRef);
    modalService = TestBed.inject(BsModalService);
    coreService = TestBed.inject(CoreService);
    homeService = TestBed.inject(HomeService);
    patientService = TestBed.inject(PatientService);
    openItemsService = TestBed.inject(OpenitemsService);
    deviceDetectService = TestBed.inject(DeviceDetectorService);

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call on close button clicked', fakeAsync(() => {
    spyOn(component, 'close');
  
    let button = fixture.debugElement.nativeElement.querySelector('button');
    button.click();
    tick();
    expect(component.close).toHaveBeenCalled();
  
  }));

//   it('should call ngOnInit getUser from authentication service', fakeAsync(() => {
  
//   const service = fixture.debugElement.injector.get(AuthenticationService);
//   const spy_getPostDetails = spyOn(service,"getUser").and.callFake(()=>null);

//   component.ngOnInit();
//   tick();
//   expect(spy_getPostDetails).toHaveBeenCalled();
// }));

  describe(`ngOnInit`, () => {
    it('should call getAboutInfo', () => {
      // Arrange
      const aboutInfoSpy = spyOn(component, 'getAboutInfo').and.callFake(() => null);
      // Act
      component.ngOnInit();
      // Assert
      expect(aboutInfoSpy).toHaveBeenCalled();
    });

    it(`should call getLastPatient`, () => {
      // Arrange//
      // component.authenticationService.setUser(testData.midasUser);
      const patServiceSpy = spyOn(patientService, 'getLastPatient').and.callFake(() => null);
      // Act //
      component.ngOnInit();
      // Assert
      expect(patServiceSpy).toHaveBeenCalled();
    });

    it(`should call getNonPatientName`, () => {
      // Arrange//
      // component.authenticationService.setUser(testData.midasUser);
      patientService.setNonPatient('NonPatient, Test');
      const patServiceSpy = spyOn(patientService, 'getNonPatientName').and.callThrough();
      // Act //
      component.ngOnInit();
      // Assert
      expect(patServiceSpy).toHaveBeenCalled();
      expect(component.nonPatient).toEqual('NonPatient, Test');
    });
  });


});
