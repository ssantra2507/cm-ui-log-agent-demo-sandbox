import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject } from 'rxjs';
import { PatHeaderComponent } from './patheader.component';
import { AuthenticationService, PatientService } from 'src/cm-services/public-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { Patient } from 'src/cm-model/public-api';

describe('PatHeaderComponent', () => {
  let component: PatHeaderComponent;
  let fixture: ComponentFixture<PatHeaderComponent>;

  const patientChangeSubject = new Subject<Patient>();

  const mockPatient: any = {
    Info: {
      PatientOID: 17777,
      EncounterOID: 245137,
      EpisodeOID: 100,
      Name: 'Gold,Monica',
      DOB: '02/17/1950',
      Age: '60Y',
      Sex: 'F',
    },
    PrivacyProfileInfo: {
      PatientOID: 17777,
      EncounterOID: 245137,
      Name: 'Gold,Monica',
      DOB: '02/17/1950',
      Age: '<Blocked>',
      Sex: 'F',
      EncFacility: { OID: 0, Name: '<Blocked>' },
    },
    FocusName: 'TestFocus',
  };

  const mockPatientService = {
    patientChange: patientChangeSubject.asObservable(),
    isPatientSelected: jasmine.createSpy('isPatientSelected').and.returnValue(true),
    getPatient: jasmine.createSpy('getPatient').and.returnValue(mockPatient),
    initializeExpansion: jasmine.createSpy('initializeExpansion'),
    getNonPatientName: jasmine.createSpy('getNonPatientName').and.returnValue(''),
    toggleExpansion: jasmine.createSpy('toggleExpansion'),
    getPatientType: jasmine.createSpy('getPatientType').and.returnValue(''),
    // The template's employee bar (Workers Comp / Employee Health) calls hasEmployee() -> getEmployeeDetail().
    getEmployeeDetail: jasmine.createSpy('getEmployeeDetail').and.returnValue(null),
    expanded: false,
    inExplorer: false,
    focusProcess: false,
  };

  const mockAuthService = {};

  const mockRouter = {
    navigate: jasmine.createSpy('navigate'),
    url: '/case-management/CM/247567/19419/1442/0',
  };

  const mockRoute = {};

  const mockCd = {
    detectChanges: jasmine.createSpy('detectChanges'),
  };

  const mockUtils = {};

  beforeEach(async () => {
    mockPatientService.isPatientSelected.calls.reset();
    mockPatientService.isPatientSelected.and.returnValue(true);
    mockPatientService.getPatient.calls.reset();
    mockPatientService.getPatient.and.returnValue(mockPatient);
    mockPatientService.initializeExpansion.calls.reset();
    mockPatientService.getNonPatientName.calls.reset();
    mockPatientService.getNonPatientName.and.returnValue('');
    mockPatientService.toggleExpansion.calls.reset();
    mockPatientService.getEmployeeDetail.calls.reset();
    mockPatientService.getEmployeeDetail.and.returnValue(null);
    mockPatientService.expanded = false;
    mockPatientService.inExplorer = false;
    mockPatientService.focusProcess = false;
    mockRouter.navigate.calls.reset();
    mockRouter.url = '/case-management/CM/247567/19419/1442/0';
    mockCd.detectChanges.calls.reset();

    await TestBed.configureTestingModule({
      declarations: [PatHeaderComponent],
      providers: [
        { provide: PatientService, useValue: mockPatientService },
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: Router, useValue: mockRouter },
        { provide: ActivatedRoute, useValue: mockRoute },
        { provide: ChangeDetectorRef, useValue: mockCd },
        { provide: Utilities, useValue: mockUtils },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(PatHeaderComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('constructor', () => {
    it('should subscribe to patientChange and update patient on emission', () => {
      const newPatient = { Info: { Name: 'New,Patient' } } as any;
      patientChangeSubject.next(newPatient);
      expect(component.patient).toEqual(newPatient);
    });
  });

  describe('ngOnInit', () => {
    it('should set patient when patientService.isPatientSelected returns true', () => {
      component.ngOnInit();
      expect(mockPatientService.getPatient).toHaveBeenCalled();
      expect(component.patient).toEqual(mockPatient);
    });

    it('should not set patient when patientService.isPatientSelected returns false', () => {
      mockPatientService.isPatientSelected.and.returnValue(false);
      component.patient = undefined as any;
      component.ngOnInit();
      expect(component.patient).toBeUndefined();
    });

    it('should call initializeExpansion', () => {
      component.ngOnInit();
      expect(mockPatientService.initializeExpansion).toHaveBeenCalled();
    });

    it('should call isPatientExplorerRoute', () => {
      const spy = spyOn(component, 'isPatientExplorerRoute');
      component.ngOnInit();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('ngOnDestroy', () => {
    it('should unsubscribe from patientSub', () => {
      const unsubSpy = spyOn(component.patientSub, 'unsubscribe');
      component.ngOnDestroy();
      expect(unsubSpy).toHaveBeenCalled();
    });
  });

  describe('ngAfterViewInit', () => {
    it('should call toggleExpansion when nonPatientName is truthy and expanded is true', () => {
      mockPatientService.getNonPatientName.and.returnValue('NonPatient, Test');
      mockPatientService.expanded = true;
      component.ngAfterViewInit();
      expect(mockPatientService.toggleExpansion).toHaveBeenCalled();
    });

    it('should not call toggleExpansion when nonPatientName is falsy', () => {
      mockPatientService.getNonPatientName.and.returnValue('');
      mockPatientService.expanded = true;
      component.ngAfterViewInit();
      expect(mockPatientService.toggleExpansion).not.toHaveBeenCalled();
    });

    it('should not call toggleExpansion when expansion is false', () => {
      mockPatientService.getNonPatientName.and.returnValue('NonPatient, Test');
      mockPatientService.expanded = false;
      component.ngAfterViewInit();
      expect(mockPatientService.toggleExpansion).not.toHaveBeenCalled();
    });

    it('should call cd.detectChanges', () => {
      const cdSpy = spyOn(component['cd'], 'detectChanges');
      component.ngAfterViewInit();
      expect(cdSpy).toHaveBeenCalled();
    });
  });

  describe('toggleExpansion', () => {
    it('should call patientService.toggleExpansion', () => {
      component.toggleExpansion();
      expect(mockPatientService.toggleExpansion).toHaveBeenCalled();
    });
  });

  describe('getExpansion', () => {
    it('should return patientService.expanded value', () => {
      mockPatientService.expanded = true;
      expect(component.getExpansion()).toBeTrue();
    });

    it('should return false when not expanded', () => {
      mockPatientService.expanded = false;
      expect(component.getExpansion()).toBeFalse();
    });
  });

  describe('removeMarkup', () => {
    it('should remove trailing non-alpha characters', () => {
      expect(component.removeMarkup('hello!!')).toBe('hello');
    });

    it('should return unchanged string when no trailing non-alpha chars', () => {
      expect(component.removeMarkup('hello')).toBe('hello');
    });

    it('should return empty string for null input', () => {
      expect(component.removeMarkup(null as any)).toBe('');
    });

    it('should return empty string for undefined input', () => {
      expect(component.removeMarkup(undefined as any)).toBe('');
    });

    it('should return empty string for empty string input', () => {
      expect(component.removeMarkup('')).toBe('');
    });

    it('should handle string with numbers at end', () => {
      expect(component.removeMarkup('test123')).toBe('test');
    });
  });

  describe('fieldMarkup', () => {
    it('should return fieldMarkupText value for simple field', () => {
      const result = component.fieldMarkup('Name');
      expect(result).toBe('Gold,Monica');
    });

    it('should return empty string for <Blocked> field', () => {
      const result = component.fieldMarkup('Age');
      expect(result).toBe('');
    });

    it('should return -- for null/undefined field value', () => {
      mockPatientService.getPatient.and.returnValue({
        PrivacyProfileInfo: { SomeField: null },
      });
      const result = component.fieldMarkup('SomeField');
      expect(result).toBe('--');
    });

    it('should handle dotted field path (nested property)', () => {
      const result = component.fieldMarkup('EncFacility.Name');
      expect(result).toBe('');  // '<Blocked>' becomes ''
    });

    it('should handle dotted field path with null intermediate value', () => {
      mockPatientService.getPatient.and.returnValue({
        PrivacyProfileInfo: { Level1: null },
      });
      const result = component.fieldMarkup('Level1.Level2');
      expect(result).toBe('--');
    });

    it('should return empty string when patient is null', () => {
      mockPatientService.getPatient.and.returnValue(null);
      const result = component.fieldMarkup('Name');
      expect(result).toBe('');
    });

    it('should return empty string when PrivacyProfileInfo is null', () => {
      mockPatientService.getPatient.and.returnValue({ PrivacyProfileInfo: null });
      const result = component.fieldMarkup('Name');
      expect(result).toBe('');
    });

    it('should handle simple field with no dot (indexOf returns -1)', () => {
      const result = component.fieldMarkup('Sex');
      expect(result).toBe('F');
    });
  });

  describe('isPrivate', () => {
    it('should return true when field value is <Blocked>', () => {
      expect(component.isPrivate('Age')).toBeTrue();
    });

    it('should return false when field value is not <Blocked>', () => {
      expect(component.isPrivate('Name')).toBeFalse();
    });

    it('should handle dotted field path returning <Blocked>', () => {
      expect(component.isPrivate('EncFacility.Name')).toBeTrue();
    });

    it('should handle dotted field path with null intermediate value', () => {
      mockPatientService.getPatient.and.returnValue({
        PrivacyProfileInfo: { Level1: null },
      });
      expect(component.isPrivate('Level1.Level2')).toBeFalse();
    });

    it('should return undefined when patient is null', () => {
      mockPatientService.getPatient.and.returnValue(null);
      expect(component.isPrivate('Name')).toBeUndefined();
    });

    it('should return undefined when PrivacyProfileInfo is null', () => {
      mockPatientService.getPatient.and.returnValue({ PrivacyProfileInfo: null });
      expect(component.isPrivate('Name')).toBeUndefined();
    });

    it('should handle simple field with no dot', () => {
      expect(component.isPrivate('Sex')).toBeFalse();
    });
  });

  describe('isNewPatient', () => {
    it('should return true when PatientOID is 0', () => {
      mockPatientService.getPatient.and.returnValue({
        PrivacyProfileInfo: { PatientOID: 0 },
      });
      expect(component.isNewPatient()).toBeTrue();
    });

    it('should return false when PatientOID is non-zero', () => {
      expect(component.isNewPatient()).toBeFalse();
    });

    it('should return false when patient is null', () => {
      mockPatientService.getPatient.and.returnValue(null);
      expect(component.isNewPatient()).toBeFalsy();
    });

    it('should return false when PrivacyProfileInfo is null', () => {
      mockPatientService.getPatient.and.returnValue({ PrivacyProfileInfo: null });
      expect(component.isNewPatient()).toBeFalsy();
    });
  });

  describe('isPatientExplorerRoute', () => {
    it('should return patientService.inExplorer value', () => {
      mockPatientService.inExplorer = true;
      expect(component.isPatientExplorerRoute()).toBeTrue();
    });

    it('should return false when not in explorer', () => {
      mockPatientService.inExplorer = false;
      expect(component.isPatientExplorerRoute()).toBeFalse();
    });
  });

  describe('handlePTLink', () => {
    beforeEach(() => {
      component.patient = mockPatient;
    });

    it('should navigate to pt-explorer with correct params for non-registration route', () => {
      // URL: /module/submodule/functioncode/... -> split('/')[3] = 'CM'
      mockRouter.url = '/case-management/entry/CM/247567/19419/1442/0';
      component.handlePTLink();
      expect(mockRouter.navigate).toHaveBeenCalledWith(
        ['/pt-explorer/', 'NAV', 17777, 245137],
        jasmine.objectContaining({
          queryParams: jasmine.objectContaining({
            fromPatHeader: true,
            functioncode: 'CM',
            focusName: 'TestFocus',
          }),
        })
      );
    });

    it('should use url segment [2] as functioncode for registration route', () => {
      mockRouter.url = '/registration/REG/247567/19419';
      component.handlePTLink();
      expect(mockRouter.navigate).toHaveBeenCalledWith(
        ['/pt-explorer/', 'NAV', 17777, 245137],
        jasmine.objectContaining({
          queryParams: jasmine.objectContaining({
            functioncode: 'REG',
          }),
        })
      );
    });

    it('should use url segment [6] as eoid when EpisodeOID is undefined for non-registration route', () => {
      component.patient = {
        ...mockPatient,
        Info: { ...mockPatient.Info, EpisodeOID: undefined },
      };
      mockRouter.url = '/risk-mgmt/event/RE/247567/19419/1442/0';
      component.handlePTLink();
      expect(mockRouter.navigate).toHaveBeenCalledWith(
        ['/pt-explorer/', 'NAV', 17777, 245137],
        jasmine.objectContaining({
          queryParams: jasmine.objectContaining({
            eoid: 1442,
          }),
        })
      );
    });

    it('should use patient EpisodeOID as eoid when it is defined', () => {
      mockRouter.url = '/case-management/entry/CM/247567/19419/1442/0';
      component.handlePTLink();
      expect(mockRouter.navigate).toHaveBeenCalledWith(
        jasmine.any(Array),
        jasmine.objectContaining({
          queryParams: jasmine.objectContaining({
            eoid: 100,
          }),
        })
      );
    });
  });

  describe('isFocusProcess', () => {
    it('should return true when focusProcess is true', () => {
      mockPatientService.focusProcess = true;
      expect(component.isFocusProcess()).toBeTrue();
    });

    it('should return false when focusProcess is false', () => {
      mockPatientService.focusProcess = false;
      expect(component.isFocusProcess()).toBeFalse();
    });
  });
});
