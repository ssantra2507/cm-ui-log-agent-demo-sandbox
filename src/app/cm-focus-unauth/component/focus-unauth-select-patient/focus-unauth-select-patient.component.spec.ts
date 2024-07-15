import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { FocusUnauthSelectPatientComponent } from './focus-unauth-select-patient.component';

import { AuthenticationService } from 'src/app/cm-services/core/authentication.service';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import * as testData from 'src/app/cm-app/test-data/variables';
import { RouterTestingModule } from '@angular/router/testing';
import { Keepalive } from '@ng-idle/keepalive';
import { ListboxModule } from 'primeng/listbox';
import { CmCoreModule } from 'src/app/cm-core/public_api';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA, Directive, Injectable } from '@angular/core';
import { CMValidators } from 'src/app/cm-core/classes/validators';
import { DatePipe } from '@angular/common';
import { ToastrModule } from 'ngx-toastr';
import { Idle, IdleExpiry } from '@ng-idle/core';
import {
  PatientService as ApiPatientService,
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  EncounterService as ApiEncounterService,
  WorklistService as ApiWorklistService,
  RDEService as ApiRDEService,
} from 'projects/cm-midas-api';

// Set test midasUser
@Directive()
class MockAuthenticationService extends AuthenticationService {
  getUser() {
    return testData.midasUser;
  }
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

describe('FocusUnauthSelectPatientComponent', () => {
  let component: FocusUnauthSelectPatientComponent;
  let fixture: ComponentFixture<FocusUnauthSelectPatientComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        RouterTestingModule,
        ListboxModule,
        CmCoreModule,
        FormsModule,
        ReactiveFormsModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [FocusUnauthSelectPatientComponent],
      providers: [
        {
          provide: AuthenticationService,
          useClass: MockAuthenticationService,
        },
        Keepalive,
        CMValidators,
        DatePipe,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        ApiPatientService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiEncounterService,
        ApiWorklistService,
        ApiRDEService,
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FocusUnauthSelectPatientComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // [[ METHOD ]]
  describe(`toggleLookup`, () => {
    it(`should switch search by mode`, () => {
      // Arrange
      component.searchByName = true;

      // Act
      component.toggleLookup();

      // Assert
      expect(component.searchByName).toEqual(false);
    });

    it(`should call setFormValidators method`, () => {
      // Arrange
      const setFormValidatorsSpy = spyOn(component, 'setFormValidators').and.callThrough();

      // Act
      component.toggleLookup();

      // Assert
      expect(setFormValidatorsSpy).toHaveBeenCalled();
    });
  });

  // [[ METHOD ]]
  xdescribe('showPatientLookup', () => {
    it('should set table header for result based on NAME search', () => {
      // Arrange
      component.searchByName = true;
      component.focusForm.get('LastName').setValue('Baker-Boi');
      // Act
      component.showPatientLookup();
      // Assert
      expect(component.tableHeader).toEqual(`Results for 'Baker-Boi'`);
    });

    it('should set table header for result based on NUMBER search', () => {
      // Arrange
      component.searchByName = false;
      component.focusForm.get('IDNumber').setValue('867-5309');
      // Act
      component.showPatientLookup();
      // Assert
      expect(component.tableHeader).toEqual(`Results for '867-5309'`);
    });

    it('should set selectedPatient to null', () => {
      // Arrange
      // Act
      component.showPatientLookup();
      // Assert
      expect(component.rdeService.selectedPatient).toBeNull();
    });

    it('should call patientLookup method', () => {
      // Arrange
      const patientLookupSpy = spyOn(component, 'patientLookup').and.callThrough();
      // Act
      component.showPatientLookup();
      // Assert
      expect(patientLookupSpy).toHaveBeenCalled();
    });
  });
});
