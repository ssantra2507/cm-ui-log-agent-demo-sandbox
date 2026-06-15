import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { UntypedFormArray, UntypedFormBuilder, UntypedFormGroup, ReactiveFormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, throwError } from 'rxjs';
import { CoreService, DictTerm } from 'projects/cm-midas-api';
import { PatientService, RiskEventService } from 'src/cm-services/public-api';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { GeneralComponent } from './general.component';

describe('GeneralComponent', () => {
  let component: GeneralComponent;
  let fixture: ComponentFixture<GeneralComponent>;
  let fb: UntypedFormBuilder;
  let riskEventService: jasmine.SpyObj<RiskEventService>;
  let patientService: jasmine.SpyObj<PatientService>;
  let coreService: jasmine.SpyObj<CoreService>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let uiControlComponentService: jasmine.SpyObj<UIControlComponentService>;

  beforeEach(async () => {
    riskEventService = jasmine.createSpyObj('RiskEventService', ['createIncident']);
    patientService = jasmine.createSpyObj('PatientService', ['calculateMidasAge']);
    coreService = jasmine.createSpyObj('CoreService', ['riskMgmtIncTypeClass']);
    modalService = jasmine.createSpyObj('BsModalService', ['show']);
    uiControlComponentService = jasmine.createSpyObj('UIControlComponentService', [
      'addUIControlNameToList',
      'clearUIControlList',
      'onUIControlValueChange',
    ]);

    await TestBed.configureTestingModule({
      declarations: [GeneralComponent],
      imports: [ReactiveFormsModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: RiskEventService, useValue: riskEventService },
        { provide: PatientService, useValue: patientService },
        { provide: CoreService, useValue: coreService },
        { provide: BsModalService, useValue: modalService },
        { provide: UIControlComponentService, useValue: uiControlComponentService },
      ],
    }).compileComponents();

    fb = new UntypedFormBuilder();
  });

  function createForm(): UntypedFormGroup {
    return fb.group({
      OID: [''],
      PatientOID: [''],
      EncounterOID: [''],
      Facility: [''],
      DateReceived: [''],
      DateOfEvent: [''],
      EventNo: [''],
      Location: [''],
      Type: [''],
      EnteredBy: [''],
      RiskParameters: new UntypedFormArray([]),
      InfoSource: [''],
      Time: [''],
      Shift: [''],
      Significance: [null],
      Room: [''],
      Quantity: [''],
      physiciannotified: [false],
      NotifiedPhysician: [null],
      Status: [null],
      potentialliability: [false],
      DateClosed: [''],
      NonPTDOB: [''],
      NonPTAge: [null],
    });
  }

  function setupComponent(): void {
    fixture = TestBed.createComponent(GeneralComponent);
    component = fixture.componentInstance;
    component.theForm = createForm();
    component.theModel = {} as any;
    component.disableGeneralForm = false;
    component.disableFacilityField = false;
    component.btnCopytoQMClicked = false;
    component.isEventDetailLoaded = true;
    component.EventNoValidation = false;
  }

  beforeEach(() => {
    setupComponent();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should subscribe to nonPTDOB valueChanges and update DateOfEvent validity', fakeAsync(() => {
      const dateOfEventControl = component.theForm.get('DateOfEvent');
      const updateSpy = spyOn(dateOfEventControl, 'updateValueAndValidity');
      component.ngOnInit();

      component.theForm.get('NonPTDOB').setValue('01/01/2000');
      tick();

      expect(updateSpy).toHaveBeenCalled();
    }));

    it('should subscribe to DateOfEvent valueChanges and calculate age when nonPTDOB has value', fakeAsync(() => {
      patientService.calculateMidasAge.and.returnValue('25Y');
      component.ngOnInit();

      component.theForm.get('NonPTDOB').setValue('01/01/2000');
      tick();
      component.theForm.get('DateOfEvent').setValue('01/01/2025');
      tick();

      expect(patientService.calculateMidasAge).toHaveBeenCalledWith('01/01/2025', '01/01/2000');
      expect(component.theForm.get('NonPTAge').value).toBe('25Y');
    }));

    it('should not calculate age when DateOfEvent is empty', fakeAsync(() => {
      patientService.calculateMidasAge.calls.reset();
      component.ngOnInit();

      component.theForm.get('DateOfEvent').setValue('');
      tick();

      expect(patientService.calculateMidasAge).not.toHaveBeenCalled();
    }));

    it('should not calculate age when nonPTDOB has no value', fakeAsync(() => {
      patientService.calculateMidasAge.calls.reset();
      component.ngOnInit();

      component.theForm.get('NonPTDOB').setValue('');
      tick();
      component.theForm.get('DateOfEvent').setValue('01/01/2025');
      tick();

      expect(patientService.calculateMidasAge).not.toHaveBeenCalled();
    }));

    it('should disable Facility when disableFacilityField is true', () => {
      component.disableFacilityField = true;
      component.ngOnInit();

      expect(component.theForm.get('Facility').disabled).toBeTrue();
    });

    it('should enable Facility when disableFacilityField is false', () => {
      component.disableFacilityField = false;
      component.ngOnInit();

      expect(component.theForm.get('Facility').enabled).toBeTrue();
    });

    it('should call disableFacilityFieldFn on nonPTDOB valueChanges', fakeAsync(() => {
      component.disableFacilityField = true;
      component.ngOnInit();

      expect(component.theForm.get('Facility').disabled).toBeTrue();

      component.disableFacilityField = false;
      component.theForm.get('NonPTDOB').setValue('05/05/2000');
      tick();

      expect(component.theForm.get('Facility').enabled).toBeTrue();
    }));

    it('should call disableFacilityFieldFn on DateOfEvent valueChanges', fakeAsync(() => {
      component.disableFacilityField = true;
      component.ngOnInit();

      component.disableFacilityField = false;
      component.theForm.get('DateOfEvent').setValue('01/01/2025');
      tick();

      expect(component.theForm.get('Facility').enabled).toBeTrue();
    }));

    it('should handle form without NonPTDOB control', () => {
      component.theForm.removeControl('NonPTDOB');
      expect(() => component.ngOnInit()).not.toThrow();
    });
  });

  describe('updateEventNumber', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should call createIncident and set EventNo when conditions are met', fakeAsync(() => {
      riskEventService.createIncident.and.returnValue(of('EVT-001'));
      component.isLoading = false;
      component.isEventDetailLoaded = true;
      component.theForm.get('DateOfEvent').setValue('01/01/2025');
      component.theForm.get('EventNo').setValue('');

      component.updateEventNumber();
      tick();

      expect(riskEventService.createIncident).toHaveBeenCalledWith('01/01/2025');
      expect(component.theForm.get('EventNo').value).toBe('EVT-001');
    }));

    it('should not call createIncident when isLoading is true', () => {
      component.isLoading = true;
      component.isEventDetailLoaded = true;
      component.theForm.get('DateOfEvent').setValue('01/01/2025');
      component.theForm.get('EventNo').setValue('');

      component.updateEventNumber();

      expect(riskEventService.createIncident).not.toHaveBeenCalled();
    });

    it('should not call createIncident when isEventDetailLoaded is false', () => {
      component.isLoading = false;
      component.isEventDetailLoaded = false;
      component.theForm.get('DateOfEvent').setValue('01/01/2025');
      component.theForm.get('EventNo').setValue('');

      component.updateEventNumber();

      expect(riskEventService.createIncident).not.toHaveBeenCalled();
    });

    it('should not call createIncident when DateOfEvent is empty', () => {
      component.isLoading = false;
      component.isEventDetailLoaded = true;
      component.theForm.get('DateOfEvent').setValue('');

      component.updateEventNumber();

      expect(riskEventService.createIncident).not.toHaveBeenCalled();
    });

    it('should not call createIncident when DateOfEvent is invalid', () => {
      component.isLoading = false;
      component.isEventDetailLoaded = true;
      const dateControl = component.theForm.get('DateOfEvent');
      dateControl.setValue('01/01/2025');
      dateControl.setErrors({ invalid: true });

      component.updateEventNumber();

      expect(riskEventService.createIncident).not.toHaveBeenCalled();
    });

    it('should not call createIncident when EventNo already has a value', () => {
      component.isLoading = false;
      component.isEventDetailLoaded = true;
      component.theForm.get('DateOfEvent').setValue('01/01/2025');
      component.theForm.get('EventNo').setValue('EXISTING-001');

      component.updateEventNumber();

      expect(riskEventService.createIncident).not.toHaveBeenCalled();
    });

    it('should log error when createIncident fails', fakeAsync(() => {
      const logSpy = spyOn(console, 'log');
      const error = new Error('API error');
      riskEventService.createIncident.and.returnValue(throwError(() => error));
      component.isLoading = false;
      component.isEventDetailLoaded = true;
      component.theForm.get('DateOfEvent').setValue('01/01/2025');
      component.theForm.get('EventNo').setValue('');

      component.updateEventNumber();
      tick();

      expect(logSpy).toHaveBeenCalledWith(error);
    }));

    it('should update DateReceived validity', () => {
      const dateReceivedControl = component.theForm.get('DateReceived');
      const spy = spyOn(dateReceivedControl, 'updateValueAndValidity');
      component.isLoading = true;

      component.updateEventNumber();

      expect(spy).toHaveBeenCalled();
    });

    it('should update DateClosed validity', () => {
      const dateClosedControl = component.theForm.get('DateClosed');
      const spy = spyOn(dateClosedControl, 'updateValueAndValidity');
      component.isLoading = true;

      component.updateEventNumber();

      expect(spy).toHaveBeenCalled();
    });

    it('should update NonPTDOB validity', () => {
      const nonPTDOBControl = component.theForm.get('NonPTDOB');
      const spy = spyOn(nonPTDOBControl, 'updateValueAndValidity');
      component.isLoading = true;

      component.updateEventNumber();

      expect(spy).toHaveBeenCalled();
    });

    it('should handle missing DateReceived control gracefully', () => {
      component.theForm.removeControl('DateReceived');
      component.isLoading = true;

      expect(() => component.updateEventNumber()).not.toThrow();
    });

    it('should handle missing DateClosed control gracefully', () => {
      component.theForm.removeControl('DateClosed');
      component.isLoading = true;

      expect(() => component.updateEventNumber()).not.toThrow();
    });

    it('should handle missing NonPTDOB control gracefully', () => {
      component.theForm.removeControl('NonPTDOB');
      component.isLoading = true;

      expect(() => component.updateEventNumber()).not.toThrow();
    });
  });

  describe('onEventDateChange', () => {
    it('should call updateEventNumber', () => {
      component.ngOnInit();
      const spy = spyOn(component, 'updateEventNumber');

      component.onEventDateChange();

      expect(spy).toHaveBeenCalled();
    });
  });

  describe('onEventTypeChange', () => {
    it('should set filter to RiskMgmtIncParams and riskEventTypeClass when response is not empty', fakeAsync(() => {
      coreService.riskMgmtIncTypeClass.and.returnValue(of('TypeClass123') as any);
      const eventType = { OID: 1, Code: 'ET1', Description: 'Event Type 1' } as DictTerm;

      component.onEventTypeChange(eventType);
      tick();

      expect(coreService.riskMgmtIncTypeClass).toHaveBeenCalledWith(1);
      expect(component.filter).toBe('RiskMgmtIncParams');
      expect(component.riskEventTypeClass).toBe('TypeClass123');
    }));

    it('should set filter to null when response is empty string', fakeAsync(() => {
      coreService.riskMgmtIncTypeClass.and.returnValue(of('') as any);
      const eventType = { OID: 2, Code: 'ET2', Description: 'Event Type 2' } as DictTerm;

      component.onEventTypeChange(eventType);
      tick();

      expect(component.filter).toBeNull();
      expect(component.riskEventTypeClass).toBe('');
    }));

    it('should handle null eventType', fakeAsync(() => {
      coreService.riskMgmtIncTypeClass.and.returnValue(of('') as any);

      component.onEventTypeChange(null);
      tick();

      expect(coreService.riskMgmtIncTypeClass).toHaveBeenCalledWith(undefined);
    }));

    it('should handle undefined eventType', fakeAsync(() => {
      coreService.riskMgmtIncTypeClass.and.returnValue(of('') as any);

      component.onEventTypeChange(undefined);
      tick();

      expect(coreService.riskMgmtIncTypeClass).toHaveBeenCalledWith(undefined);
    }));
  });

  describe('Input properties', () => {
    it('should have default values for riskParameterTemplate', () => {
      expect(component.riskParameterTemplate).toEqual({ Parameter: [''], ParameterName: '' });
    });

    it('should have default empty string for riskEventTypeClass', () => {
      expect(component.riskEventTypeClass).toBe('');
    });

    it('should have default empty string for filter', () => {
      expect(component.filter).toBe('');
    });

    it('should have default false for btnCopytoQMClicked', () => {
      expect(component.btnCopytoQMClicked).toBe(false);
    });

    it('should have default false for EventNoValidation', () => {
      expect(component.EventNoValidation).toBe(false);
    });

    it('should accept disableGeneralForm input', () => {
      component.disableGeneralForm = true;
      expect(component.disableGeneralForm).toBeTrue();
    });

    it('should accept disableFacilityField input', () => {
      component.disableFacilityField = true;
      expect(component.disableFacilityField).toBeTrue();
    });

    it('should accept isEventDetailLoaded input', () => {
      component.isEventDetailLoaded = true;
      expect(component.isEventDetailLoaded).toBeTrue();
    });

    it('should have active.facility default to false', () => {
      expect(component.active).toEqual({ facility: false });
    });
  });

  describe('disableFacilityFieldFn via ngOnInit', () => {
    it('should toggle facility enable/disable based on disableFacilityField across DOB changes', fakeAsync(() => {
      component.disableFacilityField = true;
      component.ngOnInit();
      expect(component.theForm.get('Facility').disabled).toBeTrue();

      component.disableFacilityField = false;
      component.theForm.get('NonPTDOB').setValue('02/02/2000');
      tick();
      expect(component.theForm.get('Facility').enabled).toBeTrue();

      component.disableFacilityField = true;
      component.theForm.get('NonPTDOB').setValue('03/03/2000');
      tick();
      expect(component.theForm.get('Facility').disabled).toBeTrue();
    }));

    it('should toggle facility enable/disable based on disableFacilityField across DateOfEvent changes', fakeAsync(() => {
      component.disableFacilityField = false;
      component.ngOnInit();
      expect(component.theForm.get('Facility').enabled).toBeTrue();

      component.disableFacilityField = true;
      component.theForm.get('DateOfEvent').setValue('06/06/2025');
      tick();
      expect(component.theForm.get('Facility').disabled).toBeTrue();
    }));
  });
});
