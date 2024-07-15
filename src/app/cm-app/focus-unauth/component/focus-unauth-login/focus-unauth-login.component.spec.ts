import { AuthenticationService } from 'src/app/cm-services/core/authentication.service';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import * as testData from 'src/app/cm-app/test-data/variables';
import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { UntypedFormBuilder } from '@angular/forms';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { FocusUnauthLoginComponent } from './focus-unauth-login.component';
import { CMValidators } from 'src/app/cm-core/classes/validators';
import { ToastrModule } from 'ngx-toastr';
import { BsModalRef, BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { HelpService } from 'src/app/cm-help/service/help.service';
import { Directive } from '@angular/core';
import { of } from 'rxjs';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  PatientService as ApiPatientService,
  RDEService as ApiRDEService,
  HelpService as ApiHelpService,
} from 'projects/cm-midas-api';

// Set test midasUser
@Directive()
class MockAuthenticationService extends AuthenticationService {
  loadUser() {
    return of(testData.midasUser);
  }
}

describe('FocusUnauthLoginComponent', () => {
  let component: FocusUnauthLoginComponent;
  let fixture: ComponentFixture<FocusUnauthLoginComponent>;
  let helpService: HelpService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [FocusUnauthLoginComponent],
      imports: [
        RouterTestingModule,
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
      providers: [
        {
          provide: AuthenticationService,
          useClass: MockAuthenticationService,
        },
        UntypedFormBuilder,
        CMValidators,
        HelpService,
        ApiCoreService,
        ApiAuthService,
        ApiPatientService,
        ApiRDEService,
        ApiHelpService,
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FocusUnauthLoginComponent);
    helpService = TestBed.get(HelpService);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`loadHelpDocument`, () => {
    it(`should load help document`, () => {
      // Arrange
      const helpSpy = spyOn(helpService, 'loadHelpDocument').and.callFake(() => null);
      // Act
      component.loadHelpDocument();
      // Assert
      expect(helpSpy).toHaveBeenCalled();
    });
  });
});
