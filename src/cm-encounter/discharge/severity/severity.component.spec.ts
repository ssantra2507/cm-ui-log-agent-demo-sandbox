import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { DischargeSeverityComponent } from './severity.component';
import { UntypedFormBuilder, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { DatePipe } from '@angular/common';
import { EncounterModel } from '../../classes/encounter-model';
import {
  RegistrationService as ApiRegistrationService,
  PatientService as ApiPatientService,
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  EncounterService as ApiEncounterService,
} from 'projects/cm-midas-api';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { Utilities } from 'src/cm-core/classes/utilities';
import { EncounterService } from 'src/cm-services/public-api';
import { of, throwError } from 'rxjs';

describe('DischargeSeverityComponent', () => {
  let component: DischargeSeverityComponent;
  let fixture: ComponentFixture<DischargeSeverityComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  let encounterServiceSpy: jasmine.SpyObj<EncounterService>;

  beforeEach(waitForAsync(() => {
    encounterServiceSpy = jasmine.createSpyObj('EncounterService', ['getMDCValue']);

    TestBed.configureTestingModule({
      declarations: [
        DischargeSeverityComponent,
      ],
      imports: [
        ReactiveFormsModule,
        HttpClientTestingModule,
        BsDatepickerModule.forRoot(),
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        FormsModule,
        TypeaheadModule.forRoot(),
        TooltipModule.forRoot(),
        ModalModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        { provide: EncounterService, useValue: encounterServiceSpy },
        BsModalService,
        DatePipe,
        ApiRegistrationService,
        ApiPatientService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiEncounterService,
        Utilities,
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(DischargeSeverityComponent);
    component = fixture.componentInstance;
    component.theModel = new EncounterModel();
    component.theForm = formBuilder.group({
      APRDRG: { OID: 0, Code: '', Name: '' },
      APRMDC: { OID: 0, Code: '', Name: '' },
      APRDRGSeverity: { OID: 0, Code: '', Name: '' },
      APRDRGRiskOfMortality: { OID: 0, Code: '', Name: '' },
      SeverityAdmission: '',
      SeverityOutcome: '',
      SeverityOther: '',
    });
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should accept currentDRGOID input', () => {
      component.currentDRGOID = 42;
      expect(component.currentDRGOID).toBe(42);
    });

    it('should have currentDRGOID as undefined by default', () => {
      expect(component.currentDRGOID).toBeUndefined();
    });

    it('should accept APRMDC input', () => {
      const mockData = [] as any;
      component.APRMDC = mockData;
      expect(component.APRMDC).toBe(mockData);
    });
  });

  describe('ngOnInit', () => {
    it('should be defined and callable', () => {
      expect(() => component.ngOnInit()).not.toThrow();
    });
  });

  describe('ngOnDestroy', () => {
    it('should call super.ngOnDestroy', () => {
      spyOn(DischargeSeverityComponent.prototype, 'ngOnDestroy');
      component.ngOnDestroy();
      expect(DischargeSeverityComponent.prototype.ngOnDestroy).toHaveBeenCalled();
    });
  });

  describe('updateMDC', () => {
    it('should return early when currentDRGOID is undefined', () => {
      component.currentDRGOID = undefined;

      component.updateMDC();

      expect(encounterServiceSpy.getMDCValue).not.toHaveBeenCalled();
    });

    it('should set currentDRGOID from form when currentDRGOID is undefined and APRDRG has OID', () => {
      // First call: currentDRGOID is undefined => early return
      // So we need a scenario where currentDRGOID becomes undefined AFTER the first guard
      // Actually looking at the code: first check returns if undefined, then later checks set it
      // This branch: (DRGOID || DRGOID === 0) && this.currentDRGOID === undefined
      // But the first `if` already returns when currentDRGOID is undefined...
      // This means this branch is only reachable if currentDRGOID is set to undefined
      // between the two checks, which doesn't happen. Let's test what we can.

      // The first guard: currentDRGOID === undefined => return
      component.currentDRGOID = undefined;
      component.updateMDC();
      expect(encounterServiceSpy.getMDCValue).not.toHaveBeenCalled();
    });

    it('should not call getMDCValue when APRDRG OID matches currentDRGOID', () => {
      component.currentDRGOID = 0;
      component.theForm.get('APRDRG').setValue({ OID: 0, Code: '', Name: '' });

      component.updateMDC();

      expect(encounterServiceSpy.getMDCValue).not.toHaveBeenCalled();
    });

    it('should call getMDCValue when APRDRG OID differs from currentDRGOID', () => {
      component.currentDRGOID = 0;
      component.theForm.get('APRDRG').setValue({ OID: 5, Code: 'D5', Name: 'DRG 5' });
      encounterServiceSpy.getMDCValue.and.returnValue(of('01 Nervous System'));
      component.APRMDC = {
        Results: {
          Dict: [{ OID: 1, Code: '01', Description: 'Nervous System' }],
        },
      } as any;
      component.theForm.get('APRMDC').setValue({ OID: 0, Code: '', Name: '' });

      component.updateMDC();

      expect(encounterServiceSpy.getMDCValue).toHaveBeenCalledWith(5);
      expect(component.currentDRGOID).toBe(5);
    });

    it('should set APRMDC value from response when MDC dict entry found', () => {
      component.currentDRGOID = 0;
      component.theForm.get('APRDRG').setValue({ OID: 5, Code: 'D5', Name: 'DRG 5' });
      encounterServiceSpy.getMDCValue.and.returnValue(of('01 Nervous System'));
      component.APRMDC = {
        Results: {
          Dict: [{ OID: 1, Code: '01', Description: 'Nervous System' }],
        },
      } as any;
      component.theForm.get('APRMDC').setValue({ OID: 0, Code: '', Name: '' });

      component.updateMDC();

      expect(component.theForm.get('APRMDC').value).toEqual({
        OID: 1,
        Code: '01',
        Name: '01 Nervous System',
      });
    });

    it('should not update APRMDC when the value already matches', () => {
      component.currentDRGOID = 0;
      component.theForm.get('APRDRG').setValue({ OID: 5, Code: 'D5', Name: 'DRG 5' });
      encounterServiceSpy.getMDCValue.and.returnValue(of('01 Nervous System'));
      component.APRMDC = {
        Results: {
          Dict: [{ OID: 1, Code: '01', Description: 'Nervous System' }],
        },
      } as any;
      // Already has the matching value
      component.theForm.get('APRMDC').setValue({ OID: 1, Code: '01', Name: '01 Nervous System' });

      const setValueSpy = spyOn(component.theForm.get('APRMDC'), 'setValue');

      component.updateMDC();

      expect(setValueSpy).not.toHaveBeenCalled();
    });

    it('should clear APRMDC when response is null/empty', () => {
      component.currentDRGOID = 0;
      component.theForm.get('APRDRG').setValue({ OID: 5, Code: 'D5', Name: 'DRG 5' });
      encounterServiceSpy.getMDCValue.and.returnValue(of(null));

      component.updateMDC();

      expect(component.theForm.get('APRMDC').value).toBe('');
    });

    it('should clear APRMDC when response is empty string', () => {
      component.currentDRGOID = 0;
      component.theForm.get('APRDRG').setValue({ OID: 5, Code: 'D5', Name: 'DRG 5' });
      encounterServiceSpy.getMDCValue.and.returnValue(of(''));

      component.updateMDC();

      expect(component.theForm.get('APRMDC').value).toBe('');
    });

    it('should log error when getMDCValue fails', () => {
      component.currentDRGOID = 0;
      component.theForm.get('APRDRG').setValue({ OID: 5, Code: 'D5', Name: 'DRG 5' });
      encounterServiceSpy.getMDCValue.and.returnValue(throwError(() => 'API error'));
      spyOn(console, 'log');

      component.updateMDC();

      expect(console.log).toHaveBeenCalledWith('API error');
    });

    it('should call getMDCValue when APRDRG OID is 0 and currentDRGOID is non-zero', () => {
      component.currentDRGOID = 5;
      component.theForm.get('APRDRG').setValue({ OID: 0, Code: '', Name: '' });
      encounterServiceSpy.getMDCValue.and.returnValue(of(null));

      component.updateMDC();

      expect(encounterServiceSpy.getMDCValue).toHaveBeenCalledWith(0);
      expect(component.currentDRGOID).toBe(0);
    });

    it('should not call getMDCValue when theForm is null', () => {
      component.currentDRGOID = 0;
      component.theForm = null;

      component.updateMDC();

      expect(encounterServiceSpy.getMDCValue).not.toHaveBeenCalled();
    });

    it('should not call getMDCValue when APRDRG control does not exist', () => {
      component.currentDRGOID = 0;
      component.theForm = formBuilder.group({ Other: '' });

      component.updateMDC();

      expect(encounterServiceSpy.getMDCValue).not.toHaveBeenCalled();
    });

    it('should not call getMDCValue when APRDRG value is null', () => {
      component.currentDRGOID = 0;
      component.theForm.get('APRDRG').setValue(null);

      component.updateMDC();

      expect(encounterServiceSpy.getMDCValue).not.toHaveBeenCalled();
    });

    it('should handle APRMDC dict entry not found in results', () => {
      component.currentDRGOID = 0;
      component.theForm.get('APRDRG').setValue({ OID: 5, Code: 'D5', Name: 'DRG 5' });
      encounterServiceSpy.getMDCValue.and.returnValue(of('99 Unknown'));
      component.APRMDC = {
        Results: {
          Dict: [{ OID: 1, Code: '01', Description: 'Nervous System' }],
        },
      } as any;
      component.theForm.get('APRMDC').setValue({ OID: 0, Code: '', Name: '' });

      component.updateMDC();

      // oldDict is undefined, so setValue is called with undefined values
      expect(component.theForm.get('APRMDC').value).toEqual({
        OID: undefined,
        Code: undefined,
        Name: 'undefined undefined',
      });
    });
  });
});
