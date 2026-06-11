import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, SecurityContext } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { DomSanitizer } from '@angular/platform-browser';
import { of, throwError } from 'rxjs';

import { CareportLaunchComponent } from './careport-launch.component';
import { AuthenticationService, PatientService } from 'src/cm-services/public-api';
import { HCMService } from 'projects/cm-midas-api';
import { MidasUser, Patient } from 'src/cm-model/public-api';

describe('CareportLaunchComponent', () => {
  let component: CareportLaunchComponent;
  let fixture: ComponentFixture<CareportLaunchComponent>;

  let mockHcmService: jasmine.SpyObj<HCMService>;
  let mockModalRef: jasmine.SpyObj<BsModalRef>;
  let mockAuthenticationService: jasmine.SpyObj<AuthenticationService>;
  let mockPatientService: jasmine.SpyObj<PatientService>;
  let mockSanitizer: jasmine.SpyObj<DomSanitizer>;

  const mockUser = { Code: 'USER01' } as MidasUser;
  const mockPatient = {
    Info: {
      PatientOID: 123,
      EncounterOID: 456,
    },
  } as Patient;

  beforeEach(async () => {
    mockHcmService = jasmine.createSpyObj('HCMService', ['getHCMCarePortLaunchURL']);
    mockModalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    mockAuthenticationService = jasmine.createSpyObj('AuthenticationService', ['getUser']);
    mockPatientService = jasmine.createSpyObj('PatientService', ['getPatient']);
    mockSanitizer = jasmine.createSpyObj('DomSanitizer', ['sanitize', 'bypassSecurityTrustResourceUrl']);

    mockAuthenticationService.getUser.and.returnValue(mockUser);
    mockPatientService.getPatient.and.returnValue(mockPatient);

    await TestBed.configureTestingModule({
      imports: [CareportLaunchComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: HCMService, useValue: mockHcmService },
        { provide: BsModalRef, useValue: mockModalRef },
        { provide: AuthenticationService, useValue: mockAuthenticationService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: DomSanitizer, useValue: mockSanitizer },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CareportLaunchComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('initial state', () => {
    it('should have careportURL as empty string', () => {
      expect(component.careportURL).toBe('');
    });

    it('should have functionCode undefined by default', () => {
      expect(component.functionCode).toBeUndefined();
    });

    it('should have disableFields undefined by default', () => {
      expect(component.disableFields).toBeUndefined();
    });

    it('should accept functionCode as input', () => {
      component.functionCode = 'CM';
      expect(component.functionCode).toBe('CM');
    });

    it('should accept disableFields as input', () => {
      component.disableFields = true;
      expect(component.disableFields).toBeTrue();
    });
  });

  describe('close()', () => {
    it('should call modalRef.hide()', () => {
      component.close();
      expect(mockModalRef.hide).toHaveBeenCalledTimes(1);
    });
  });

  describe('launchCareport()', () => {
    const mockUrl = 'https://careport.example.com/launch?token=abc123';
    const sanitizedUrl = 'https://careport.example.com/launch?token=abc123';

    beforeEach(() => {
      component.functionCode = 'CM';
    });

    it('should get user from authentication service', () => {
      mockHcmService.getHCMCarePortLaunchURL.and.returnValue(of(mockUrl as any));
      mockSanitizer.sanitize.and.returnValue(sanitizedUrl);
      spyOn(window, 'open');

      component.launchCareport();

      expect(mockAuthenticationService.getUser).toHaveBeenCalledTimes(1);
      expect(component.user).toEqual(mockUser);
    });

    it('should get patient from patient service', () => {
      mockHcmService.getHCMCarePortLaunchURL.and.returnValue(of(mockUrl as any));
      mockSanitizer.sanitize.and.returnValue(sanitizedUrl);
      spyOn(window, 'open');

      component.launchCareport();

      expect(mockPatientService.getPatient).toHaveBeenCalledTimes(1);
      expect(component.patient).toEqual(mockPatient);
    });

    it('should call API with correct parameters', () => {
      mockHcmService.getHCMCarePortLaunchURL.and.returnValue(of(mockUrl as any));
      mockSanitizer.sanitize.and.returnValue(sanitizedUrl);
      spyOn(window, 'open');

      component.launchCareport();

      expect(mockHcmService.getHCMCarePortLaunchURL).toHaveBeenCalledWith(
        mockUser.Code,
        mockPatient.Info.PatientOID,
        mockPatient.Info.EncounterOID,
        'CM'
      );
    });

    describe('success with response', () => {
      beforeEach(() => {
        mockHcmService.getHCMCarePortLaunchURL.and.returnValue(of(mockUrl as any));
        mockSanitizer.sanitize.and.returnValue(sanitizedUrl);
      });

      it('should set careportURL to the response', () => {
        spyOn(window, 'open');

        component.launchCareport();

        expect(component.careportURL).toBe(mockUrl);
      });

      it('should sanitize the URL with SecurityContext.URL', () => {
        spyOn(window, 'open');

        component.launchCareport();

        expect(mockSanitizer.sanitize).toHaveBeenCalledWith(SecurityContext.URL, mockUrl);
      });

      it('should open sanitized URL in a new window with noreferrer', () => {
        spyOn(window, 'open');

        component.launchCareport();

        expect(window.open).toHaveBeenCalledWith(sanitizedUrl, '_blank', 'noreferrer');
      });
    });

    describe('empty response', () => {
      it('should set careportURL to error message when response is empty string', () => {
        mockHcmService.getHCMCarePortLaunchURL.and.returnValue(of('' as any));

        component.launchCareport();

        expect(component.careportURL).toBe('Problem in launching Careport URL');
      });

      it('should set careportURL to error message when response is null', () => {
        mockHcmService.getHCMCarePortLaunchURL.and.returnValue(of(null as any));

        component.launchCareport();

        expect(component.careportURL).toBe('Problem in launching Careport URL');
      });

      it('should not call window.open when response is empty', () => {
        mockHcmService.getHCMCarePortLaunchURL.and.returnValue(of('' as any));
        spyOn(window, 'open');

        component.launchCareport();

        expect(window.open).not.toHaveBeenCalled();
      });
    });

    describe('API error', () => {
      it('should handle error gracefully', () => {
        const errorMessage = 'Server error';
        mockHcmService.getHCMCarePortLaunchURL.and.returnValue(throwError(() => errorMessage));
        spyOn(console, 'log');

        component.launchCareport();

        expect(console.log).toHaveBeenCalledWith(errorMessage);
      });

      it('should not set careportURL on error', () => {
        mockHcmService.getHCMCarePortLaunchURL.and.returnValue(throwError(() => 'error'));
        spyOn(console, 'log');

        component.launchCareport();

        expect(component.careportURL).toBe('');
      });
    });
  });
});
