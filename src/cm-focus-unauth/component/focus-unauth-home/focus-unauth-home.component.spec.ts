/* eslint-disable @typescript-eslint/no-unused-vars */
import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { FocusUnauthHomeComponent } from './focus-unauth-home.component';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { Keepalive } from '@ng-idle/keepalive';
import { CmCoreModule } from 'src/cm-core/public_api';
import { Injectable, NO_ERRORS_SCHEMA } from '@angular/core';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { HelpService } from 'src/cm-help/service/help.service';
import { of, throwError } from 'rxjs';
import { ToastrModule } from 'ngx-toastr';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { FocusDefnCriteriaOrigin, FocusDefnType } from 'projects/cm-midas-api';
import {
  PatientService as ApiPatientService,
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  EncounterService as ApiEncounterService,
  WorklistService as ApiWorklistService,
  RDEService as ApiRDEService,
  FocusService as ApiFocusService,
} from 'projects/cm-midas-api';

const formItem = {
  OID: 1213,
  Name: 'TLB FOCUS PATIENT',
  HasSpecialValidation: false,
  SessionID: 104094,
  WorkID: 1,
  HelpText: 'Help Text for Patient Focus',
  Type: FocusDefnType.Process,
  FocusOID: 1213,
  AuthenticationRequired: true,
  Draft: false,
  Origin: FocusDefnCriteriaOrigin.Focus,
};

@Injectable()
class MockAuthenticationService extends AuthenticationService {
  logout() {}
}

@Injectable()
class MockExpiry extends IdleExpiry {
  public lastDate: Date;
  public mockNow: Date;

  last(value?: Date): Date {
    if (value !== void 0) {
      this.lastDate = value;
    }

    return this.lastDate;
  }

  now(): Date {
    return this.mockNow || new Date();
  }
}

describe('FocusUnauthHomeComponent', () => {
  let component: FocusUnauthHomeComponent;
  let fixture: ComponentFixture<FocusUnauthHomeComponent>;
  let coreService: CoreService;
  let helpService: HelpService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        RouterTestingModule,
        CmCoreModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [FocusUnauthHomeComponent],
      providers: [
        Keepalive,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        IdleExpiry,
        HelpService,
        {
          provide: AuthenticationService,
          useClass: MockAuthenticationService,
        },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({
                FormOID: '1',
              }),
            },
          },
        },
        ApiPatientService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiEncounterService,
        ApiWorklistService,
        ApiRDEService,
        ApiFocusService,
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FocusUnauthHomeComponent);
    coreService = TestBed.get(CoreService);
    helpService = TestBed.get(HelpService);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`ngOnInit`, () => {
    it(`should initialize default properties`, () => {
      // Arrange
      // Act
      component.ngOnInit();
      // Assert
      expect(component.rdeService.formEntry).toEqual(false);
      expect(component.rdeService.selectedPatient).toEqual(null);
      expect(component.formOID).toEqual(1);
    });

    // it(`should get url parameters`, () => {
    //   // Arrange
    //   // Act
    //   component.ngOnInit();
    //   // Assert
    //   expect(component.formOID).toEqual(1);
    // });

    it(`should start timeout`, () => {
      // Arrange
      const timeoutSpy = spyOn(component.rdeService, 'startTimeout').and.callThrough();
      // Act
      component.ngOnInit();
      // Assert
      expect(timeoutSpy).toHaveBeenCalled();
    });

    it(`should request user form item (get)`, () => {
      // Arrange
      const userFormGetSpy = spyOn(coreService, 'requestUserFormGet').and.callThrough();
      // Act
      component.ngOnInit();
      // Assert
      expect(userFormGetSpy).toHaveBeenCalled();
    });

    it(`should validate form oid`, () => {
      // Arrange
      const userFormGetSpy = spyOn(coreService, 'requestUserFormGet').and.callFake(() =>
        of({ Type: FocusDefnType.Patient })
      );
      const validateFormSpy = spyOn(component, 'validateFormOID').and.callThrough();

      // Act
      component.ngOnInit();

      // Assert
      expect(validateFormSpy).toHaveBeenCalled();
    });

    it(`should set form title for patient-based forms`, () => {
      // Arrange
      const userFormGetSpy = spyOn(coreService, 'requestUserFormGet').and.callFake(() =>
        of({ Type: FocusDefnType.Patient })
      );
      spyOn(component, 'validateFormOID').and.callFake(() => true);

      // Act
      component.ngOnInit();

      // Assert
      expect(component.formTitle).toEqual('Select a Patient');
    });

    it(`should set form title for encounter-based forms`, () => {
      // Arrange
      const userFormGetSpy = spyOn(coreService, 'requestUserFormGet').and.callFake(() =>
        of({ Type: FocusDefnType.Encounter })
      );
      // Act
      component.ngOnInit();
      // Assert
      expect(component.formTitle).toEqual('Select a Patient and Encounter');
    });

    it(`should show form header`, () => {
      // Arrange
      const formItem = {
        AuthenticationRequired: false,
      };
      const userFormGetSpy = spyOn(coreService, 'requestUserFormGet').and.callFake(() =>
        of({ Type: FocusDefnType.Process })
      );
      const showFormHeaderSpy = spyOn(component.rdeService, 'showFormHeader').and.callThrough();
      component.formItem = formItem;
      component.formType = 'Process';
      spyOn(component, 'validateFormOID').and.callFake(() => true);

      // Act
      component.ngOnInit();

      // Assert
      expect(showFormHeaderSpy).toHaveBeenCalled();
    });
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
