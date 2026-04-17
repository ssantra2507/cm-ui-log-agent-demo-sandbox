import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { of, throwError } from 'rxjs';
import { ReadmissionhistoryComponent } from './readmissionhistory.component';
import { AuthenticationService, WorklistService } from 'src/cm-services/public-api';
import { HelpService } from 'src/cm-help/service/help.service';

describe('ReadmissionhistoryComponent', () => {
  let component: ReadmissionhistoryComponent;
  let fixture: ComponentFixture<ReadmissionhistoryComponent>;

  const mockMidasUser = { UserOID: 1, UserName: 'TestUser' } as any;

  const mockAdmissions = [
    {
      AdmitDate: '2024-01-01',
      Facility: 'Hospital A',
      DischargeDate: '2024-01-05',
      LengthOfStay: '4',
      EncounterType: 'Inpatient',
      PrincipalPayer: 'Insurance',
      AttendingPhysician: 'Dr. Smith',
      DischargeDisposition: 'Home',
      PrincipalDiagnosis: 'Diagnosis A',
      PrincipalProcedure: 'Procedure A',
      FederalDRG: 'DRG001',
    },
  ];

  const mockModalRef = {
    hide: jasmine.createSpy('hide'),
  };

  const mockAuthService = {
    getUser: jasmine.createSpy('getUser').and.returnValue(mockMidasUser),
  };

  const mockWorklistService = {
    getAdmissionHistory: jasmine.createSpy('getAdmissionHistory').and.returnValue(
      of({ Admissions: mockAdmissions })
    ),
  };

  const mockHelpService = {
    loadHelpDocument: jasmine.createSpy('loadHelpDocument'),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ReadmissionhistoryComponent],
      providers: [
        { provide: BsModalRef, useValue: mockModalRef },
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: WorklistService, useValue: mockWorklistService },
        { provide: HelpService, useValue: mockHelpService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ReadmissionhistoryComponent);
    component = fixture.componentInstance;
    component.patientOID = 100;
    component.encounterOID = 200;
    component.patientName = 'John Doe';
  });

  beforeEach(() => {
    mockModalRef.hide.calls.reset();
    mockAuthService.getUser.calls.reset();
    mockWorklistService.getAdmissionHistory.calls.reset();
    mockWorklistService.getAdmissionHistory.and.returnValue(of({ Admissions: mockAdmissions }));
    mockHelpService.loadHelpDocument.calls.reset();
  });

  describe('INITIAL STATE', () => {
    it('should create with correct default property values', () => {
      expect(component).toBeTruthy();
      expect(component.title).toBe('Readmission History - ');
      expect(component.shown).toBeFalse();
      expect(component.viewDiagnosis).toBeFalse();
      expect(component.isEmpty).toBeDefined();
    });

    it('should have @Input properties set from test setup', () => {
      expect(component.patientOID).toBe(100);
      expect(component.encounterOID).toBe(200);
      expect(component.patientName).toBe('John Doe');
    });
  });

  describe('ngOnInit', () => {
    it('should initialize user, title, columns, frozenCols and load admission history', () => {
      component.ngOnInit();

      expect(mockAuthService.getUser).toHaveBeenCalled();
      expect(component.midasUser).toEqual(mockMidasUser);
      expect(component.title).toBe('Readmission History - John Doe');
      expect(mockWorklistService.getAdmissionHistory).toHaveBeenCalledWith(100, 200);
      expect(component.admissions).toEqual(mockAdmissions);
    });

    it('should configure cols with 11 columns all having height 30 and admissionHistoryTD class', () => {
      component.ngOnInit();

      expect(component.cols.length).toBe(11);
      const expectedFields = [
        'AdmitDate', 'Facility', 'DischargeDate', 'LengthOfStay', 'EncounterType',
        'PrincipalPayer', 'AttendingPhysician', 'DischargeDisposition',
        'PrincipalDiagnosis', 'PrincipalProcedure', 'FederalDRG',
      ];
      component.cols.forEach((col, i) => {
        expect(col.field).toBe(expectedFields[i]);
        expect(col.height).toBe(30);
        expect(col.class).toBe('admissionHistoryTD');
      });
    });

    it('should configure frozenCols with one entry', () => {
      component.ngOnInit();

      expect(component.frozenCols.length).toBe(1);
      expect(component.frozenCols[0]).toEqual({ field: '', header: '', height: 30 });
    });
  });

  describe('close', () => {
    it('should set shown to false and hide the modal', () => {
      component.shown = true;
      component.close();

      expect(component.shown).toBeFalse();
      expect(mockModalRef.hide).toHaveBeenCalled();
    });
  });

  describe('getAdmissionHistory', () => {
    it('should return false when midasUser is not set', () => {
      component.midasUser = undefined;
      const result = component.getAdmissionHistory();
      expect(result).toBeFalse();
    });

    it('should call worklistService and set admissions on success', () => {
      component.midasUser = mockMidasUser;
      component.getAdmissionHistory();

      expect(mockWorklistService.getAdmissionHistory).toHaveBeenCalledWith(100, 200);
      expect(component.admissions).toEqual(mockAdmissions);
    });

    it('should set error message when admissions response is falsy', () => {
      mockWorklistService.getAdmissionHistory.and.returnValue(of(null));
      component.midasUser = mockMidasUser;
      component.getAdmissionHistory();

      expect(component.admissionHistoryloaderror).toBe('No Admission History found.');
    });

    it('should log error on subscription failure', () => {
      const consoleSpy = spyOn(console, 'log');
      mockWorklistService.getAdmissionHistory.and.returnValue(throwError(() => 'API Error'));
      component.midasUser = mockMidasUser;
      component.getAdmissionHistory();

      expect(consoleSpy).toHaveBeenCalledWith('API Error');

      // Reset for other tests
      mockWorklistService.getAdmissionHistory.and.returnValue(of({ Admissions: mockAdmissions }));
    });
  });

  describe('getWorklistHeight', () => {
    it('should return 30px', () => {
      expect(component.getWorklistHeight()).toBe('30px');
    });
  });

  describe('resetViewDiagnosis', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should toggle class from admissionHistoryTD to viewAdmissionHistoryTD', fakeAsync(() => {
      component.cols[5].class = 'admissionHistoryTD';
      const el = document.createElement('div');
      const mockEvent = { target: el };
      component.resetViewDiagnosis(mockEvent, 5);

      expect(component.cols[5].height).toBe(30);
      expect(component.cols[5].class).toBe('viewAdmissionHistoryTD');
      tick(50);
    }));

    it('should toggle class from viewAdmissionHistoryTD back to admissionHistoryTD', fakeAsync(() => {
      component.cols[5].class = 'viewAdmissionHistoryTD';
      const el = document.createElement('div');
      const mockEvent = { target: el };
      component.resetViewDiagnosis(mockEvent, 5);

      expect(component.cols[5].class).toBe('admissionHistoryTD');
      tick(50);
    }));

    it('should update height from computed style after timeout', fakeAsync(() => {
      const el = document.createElement('div');
      Object.defineProperty(el, 'offsetHeight', { value: 60 });
      const mockEvent = { target: el };

      spyOn(window, 'getComputedStyle').and.returnValue({
        getPropertyValue: (prop: string) => {
          if (prop === 'margin-top') return '5';
          if (prop === 'margin-bottom') return '10';
          return '0';
        },
      } as any);

      component.resetViewDiagnosis(mockEvent, 3);
      tick(50);

      expect(component.cols[3].height).toBe(75); // 60 + 5 + 10
    }));
  });

  describe('setDash', () => {
    it('should return "-" for empty/null/undefined values', () => {
      expect(component.setDash(null)).toBe('-');
      expect(component.setDash(undefined)).toBe('-');
      expect(component.setDash('')).toBe('-');
    });

    it('should return the field value when not empty', () => {
      expect(component.setDash('Hello')).toBe('Hello');
      expect(component.setDash('Some Value')).toBe('Some Value');
    });
  });

  describe('getFieldLength', () => {
    it('should return 0 for empty/null/undefined values', () => {
      expect(component.getFieldLength(null)).toBe(0);
      expect(component.getFieldLength(undefined)).toBe(0);
      expect(component.getFieldLength('')).toBe(0);
    });

    it('should return the string length when not empty', () => {
      expect(component.getFieldLength('Hello')).toBe(5);
      expect(component.getFieldLength('AB')).toBe(2);
    });
  });

  describe('loadHelpDocument', () => {
    it('should call helpService with Worklist_SmartTrackWorklist', () => {
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('Worklist_SmartTrackWorklist');
    });
  });
});
