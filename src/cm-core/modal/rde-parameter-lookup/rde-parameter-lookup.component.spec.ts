import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ComponentFixture, fakeAsync, flush, TestBed } from '@angular/core/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule, ToastrService } from 'ngx-toastr';
import { AccessLog, AccessLogAction, RDEService } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { AccessLogService } from 'src/cm-services/public-api';
import { RdeParameterLookupComponent } from './rde-parameter-lookup.component';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  ReactiveFormsModule,
  FormsModule,
  UntypedFormBuilder,
} from '@angular/forms';
import { BsModalRef, BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { RDEParameters } from '../../../../projects/cm-midas-api';
import { FormDefinitionService } from '../../../cm-services/core/form-definition.service';
import { TabsetComponent } from 'ngx-bootstrap/tabs';
import { RouterTestingModule } from '@angular/router/testing';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  EncounterService as ApiEncounterService,
  FocusService as ApiFocusService,
} from 'projects/cm-midas-api';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { of } from 'rxjs/internal/observable/of';
import { Subject, throwError } from 'rxjs';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

describe('RdeParameterLookupComponent', () => {
  let component: RdeParameterLookupComponent;
  let fixture: ComponentFixture<RdeParameterLookupComponent>;
  let helpService: HelpService;
  let toastr: ToastrService;
  let bsmodalService: BsModalService;
  let bsModalRef: BsModalRef;
  let formdefinitionService: FormDefinitionService;
  let accessLogService: AccessLogService;
  let toastService: ToastNotificationService;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();

  const RDEOptions: RDEParameters = {
    EventDateHelpText: 'test',
    FacilityIsDictionary: true,
    FacilityHelpText: 'testing',
    OccurredOnHelpText: 'testing',
    RDERiskScreen: true,
    RDEPatrelScreen: false,
    RDEEmployeeScreen: false,
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      declarations: [RdeParameterLookupComponent],
      imports: [
        HttpClientTestingModule,
        ReactiveFormsModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        TooltipModule.forRoot(),
        ModalModule.forRoot(),
        FormsModule,
      ],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        BsModalService,
        BsModalRef,
        HelpService,
        CMValidators,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        AccessLogService,
        ApiEncounterService,
        FormDefinitionService,
        SessionStorageService,
        RDEService,
        ApiFocusService,
      ],
      schemas: [NO_ERRORS_SCHEMA],
      teardown: { destroyAfterEach: false },
    }).compileComponents();

    fixture = TestBed.createComponent(RdeParameterLookupComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    toastr = TestBed.inject(ToastrService);
    bsModalRef = TestBed.inject(BsModalRef);
    formdefinitionService = TestBed.inject(FormDefinitionService);
    bsmodalService = TestBed.inject(BsModalService);
    helpService = TestBed.inject(HelpService);
    accessLogService = TestBed.inject(AccessLogService);
    toastService = TestBed.inject(ToastNotificationService);
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should call getRdePaarameter', () => {
      const spy = spyOn(component, 'getRdePaarameter').and.callFake(() => {});
      component.ngOnInit();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument', () => {
      const helpSpy = spyOn(helpService, 'loadHelpDocument').and.callFake(() => null);
      component.loadHelpDocument();
      expect(helpSpy).toHaveBeenCalledWith('');
    });
  });

  describe('getRdePaarameter', () => {
    it('should load form options and call onAssignedField', () => {
      const spy = spyOn(formdefinitionService, 'getFormOptions').and.returnValue(of(RDEOptions));
      const assignSpy = spyOn(component, 'onAssignedField').and.callThrough();
      component.getRdePaarameter();
      expect(spy).toHaveBeenCalledWith(0);
      expect(assignSpy).toHaveBeenCalledWith(RDEOptions);
      expect(component.rdeParameters).toEqual(RDEOptions);
    });

    it('should handle null formOptions', () => {
      spyOn(formdefinitionService, 'getFormOptions').and.returnValue(of(null));
      component.getRdePaarameter();
      expect(component.rdeParameters).toEqual({});
    });

    it('should show warning toast on error', () => {
      spyOn(formdefinitionService, 'getFormOptions').and.returnValue(throwError({ status: 404 }));
      const toastSpy = spyOn(toastService, 'genericToast');
      component.getRdePaarameter();
      expect(toastSpy).toHaveBeenCalledWith('Something went wrong, please try after sometime.', '', 'warning');
    });
  });

  describe('onAssignedField', () => {
    it('should set textArea value and patch form', () => {
      const params = { FacilityHelpText: 'Hello World', RDERiskScreen: true };
      component.onAssignedField(params);
      expect(component.theForm.get('textArea').value).toBe('Hello World');
    });
  });

  describe('facilityChange', () => {
    beforeEach(() => {
      component.rdeParameters = { ...RDEOptions };
    });

    it('should handle Facility case', () => {
      component.previousField = 'EventDt';
      component.facilityChange('Facility');
      expect(component.previousField).toBe('Facility');
      expect(component.theForm.get('textArea').value).toBe(RDEOptions.FacilityHelpText);
      expect(component.isFieldDisable).toBeFalse();
    });

    it('should handle EventDt case', () => {
      component.previousField = 'Facility';
      component.facilityChange('EventDt');
      expect(component.previousField).toBe('EventDt');
      expect(component.theForm.get('textArea').value).toBe(RDEOptions.EventDateHelpText);
      expect(component.isFieldDisable).toBeTrue();
    });

    it('should handle AffectedInv case', () => {
      component.previousField = 'Facility';
      component.facilityChange('AffectedInv');
      expect(component.previousField).toBe('AffectedInv');
      expect(component.theForm.get('textArea').value).toBe(RDEOptions.OccurredOnHelpText);
      expect(component.isFieldDisable).toBeTrue();
    });

    it('should handle default case', () => {
      component.facilityChange('Unknown');
      expect(component.theForm.get('textArea').value).toBe('');
    });
  });

  describe('validationError', () => {
    it('should return empty string for valid field', () => {
      const ctrl = component.theForm.get('textArea');
      ctrl.setValue('valid');
      ctrl.updateValueAndValidity();
      expect(component.validationError(ctrl, 'textArea')).toEqual('');
    });
  });

  describe('assignFieldValue', () => {
    it('should set facility and textArea and previousField', () => {
      component.assignFieldValue('EventDt', 'Some help text');
      expect(component.theForm.controls.facility.value).toBe('EventDt');
      expect(component.theForm.get('textArea').value).toBe('Some help text');
      expect(component.previousField).toBe('EventDt');
    });

    it('should activate formTabs tab 1 if available', () => {
      const mockTab = { active: false };
      component.formTabs = { tabs: [{ active: true }, mockTab] } as any;
      component.assignFieldValue('Facility', 'text');
      expect(mockTab.active).toBeTrue();
    });

    it('should not fail when formTabs is undefined', () => {
      component.formTabs = undefined;
      expect(() => component.assignFieldValue('Facility', 'text')).not.toThrow();
    });
  });

  describe('saveRemoteDataEntryParameter', () => {
    it('should assign Facility and switch tab when FacilityHelpText has special chars', () => {
      component.rdeParameters.FacilityHelpText = '~testing';
      component.theForm.get('textArea').setValue('~testing');
      component.theForm.get('facility').setValue('Facility');
      const assignSpy = spyOn(component, 'assignFieldValue').and.callThrough();
      component.saveRemoteDataEntryParameter();
      expect(assignSpy).toHaveBeenCalledWith('Facility', '~testing');
    });

    it('should assign EventDt when EventDateHelpText has special chars', () => {
      component.rdeParameters.FacilityHelpText = 'clean';
      component.rdeParameters.EventDateHelpText = '^testing';
      const assignSpy = spyOn(component, 'assignFieldValue').and.callThrough();
      component.saveRemoteDataEntryParameter();
      expect(assignSpy).toHaveBeenCalledWith('EventDt', '^testing');
    });

    it('should assign AffectedInv when OccurredOnHelpText has special chars', () => {
      component.rdeParameters.FacilityHelpText = 'clean';
      component.rdeParameters.EventDateHelpText = 'clean';
      component.rdeParameters.OccurredOnHelpText = '\\testing';
      const assignSpy = spyOn(component, 'assignFieldValue').and.callThrough();
      component.saveRemoteDataEntryParameter();
      expect(assignSpy).toHaveBeenCalledWith('AffectedInv', '\\testing');
    });

    it('should call setRdeParameter and hide modal on success', () => {
      component.rdeParameters.FacilityHelpText = 'clean';
      component.rdeParameters.EventDateHelpText = 'clean';
      component.rdeParameters.OccurredOnHelpText = 'clean';
      const setRdeSpy = spyOn(formdefinitionService, 'setRdeParameter').and.returnValue(of(1));
      const hideSpy = spyOn(component.modalRef, 'hide');
      const accessLogSpy = spyOn(component, 'accessLogAdd');

      component.saveRemoteDataEntryParameter();

      expect(setRdeSpy).toHaveBeenCalled();
      expect(hideSpy).toHaveBeenCalled();
      expect(component.isSaved).toBeTrue();
      expect(accessLogSpy).toHaveBeenCalled();
    });

    it('should set OccurredOnHelpText via setHelpTextProperty when facility is AffectedInv (lines 315-316)', () => {
      component.rdeParameters = { ...RDEOptions, FacilityHelpText: 'clean', EventDateHelpText: 'clean', OccurredOnHelpText: 'clean' };
      component.theForm.get('textArea').setValue('new help');
      component.theForm.get('facility').setValue('AffectedInv');
      spyOn(formdefinitionService, 'setRdeParameter').and.returnValue(of(1));
      spyOn(component.modalRef, 'hide');
      spyOn(component, 'accessLogAdd');

      component.saveRemoteDataEntryParameter();

      expect(component.rdeParameters.OccurredOnHelpText).toBe('new help');
    });

    it('should set FacilityHelpText via setHelpTextProperty default case when facility is unknown (line 319)', () => {
      component.rdeParameters = { ...RDEOptions, FacilityHelpText: 'clean', EventDateHelpText: 'clean', OccurredOnHelpText: 'clean' };
      component.theForm.get('textArea').setValue('default help');
      component.theForm.get('facility').setValue('UnknownField');
      spyOn(formdefinitionService, 'setRdeParameter').and.returnValue(of(1));
      spyOn(component.modalRef, 'hide');
      spyOn(component, 'accessLogAdd');

      component.saveRemoteDataEntryParameter();

      expect(component.rdeParameters.FacilityHelpText).toBe('default help');
    });

    it('should handle null response from setRdeParameter', () => {
      component.rdeParameters.FacilityHelpText = 'clean';
      component.rdeParameters.EventDateHelpText = 'clean';
      component.rdeParameters.OccurredOnHelpText = 'clean';
      spyOn(formdefinitionService, 'setRdeParameter').and.returnValue(of(null));
      const hideSpy = spyOn(component.modalRef, 'hide');

      component.saveRemoteDataEntryParameter();

      expect(hideSpy).not.toHaveBeenCalled();
    });

    it('should show warning toast on error', () => {
      component.rdeParameters.FacilityHelpText = 'clean';
      component.rdeParameters.EventDateHelpText = 'clean';
      component.rdeParameters.OccurredOnHelpText = 'clean';
      spyOn(formdefinitionService, 'setRdeParameter').and.returnValue(throwError({ status: 500 }));
      const toastSpy = spyOn(toastService, 'genericToast');

      component.saveRemoteDataEntryParameter();

      expect(toastSpy).toHaveBeenCalledWith('Something went wrong, please try after sometime.', '', 'warning');
    });
  });

  describe('accessLogAdd', () => {
    it('should call addAuditLog and set accessLogID', () => {
      const accessdata: AccessLog = {
        Action: 'Create',
        DataDeletedUsingFunction: false,
        DataSaved: true,
        DeletedID: '',
        DictionaryOID: 0,
        EmerAccessActivateorEnd: false,
        EmergencyAccessReason: '',
        EmployeeOID: 0,
        EncounterOID: 0,
        EntryLog: false,
        FocusName: '',
        FunctionCode: 'RDEP',
        GenericID: '0',
        IncorrectEncounterOID: 0,
        IncorrectFacilityOID: 0,
        NonPatientName: '',
        OID: 431522,
        PatientOID: 0,
        ProfileName: '',
        RDEIPAddress: '',
        ReportName: '',
        UserDefinitionOID: 0,
      };
      spyOn(accessLogService, 'addAuditLog').and.returnValue(of(123456));
      component.accessLogAdd(AccessLogAction.Create, accessdata, 'RDEP');
      expect(accessLogService.addAuditLog).toHaveBeenCalled();
      expect(component.accessLogID).toBe(123456);
    });

    it('should handle error from addAuditLog', () => {
      const accessdata: AccessLog = {} as any;
      spyOn(accessLogService, 'addAuditLog').and.returnValue(throwError({ status: 404 }));
      const consoleSpy = spyOn(console, 'error');
      component.accessLogAdd(AccessLogAction.Create, accessdata, 'RDEP');
      expect(consoleSpy).toHaveBeenCalled();
    });
  });

  describe('trackById', () => {
    it('should return the id of the facility object', () => {
      const result = component.trackById(0, { id: 'abc', name: 'Test' });
      expect(result).toBe('abc');
    });
  });

  describe('closeAccessLog', () => {
    it('should call accessLogAdd with Create when isSaved is true', () => {
      component.isSaved = true;
      const spy = spyOn(component, 'accessLogAdd');
      component.closeAccessLog();
      expect(spy).toHaveBeenCalledWith(AccessLogAction.Create, component.accessLog, component.cmFunction?.FunctionCode);
    });

    it('should call accessLogAdd with Cancel when isSaved is false', () => {
      component.isSaved = false;
      const spy = spyOn(component, 'accessLogAdd');
      component.closeAccessLog();
      expect(spy).toHaveBeenCalledWith(AccessLogAction.Cancel, component.accessLog, component.cmFunction?.FunctionCode);
    });

    it('should call accessLogAdd with Cancel when isSaved is undefined', () => {
      component.isSaved = undefined;
      const spy = spyOn(component, 'accessLogAdd');
      component.closeAccessLog();
      expect(spy).toHaveBeenCalledWith(AccessLogAction.Cancel, component.accessLog, component.cmFunction?.FunctionCode);
    });
  });

  describe('ngOnDestroy', () => {
    it('should call closeAccessLog', () => {
      const spy = spyOn(component, 'closeAccessLog');
      component.ngOnDestroy();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('close', () => {
    it('should hide modal when form is not dirty', () => {
      const hideSpy = spyOn(component.modalRef, 'hide');
      component.close();
      expect(hideSpy).toHaveBeenCalled();
    });

    it('should show message dialog when form is dirty', () => {
      component.theForm.markAsDirty();
      const showSpy = spyOn(bsmodalService, 'show').and.callThrough();
      component.close();
      expect(showSpy).toHaveBeenCalled();
      expect(component.closeFormRef).toBeTruthy();
    });

    it('should save when user clicks Save with valid form', fakeAsync(() => {
      component.theForm.markAsDirty();
      const onHiddenSubject = new Subject<void>();
      spyOn(bsmodalService, 'show').and.callThrough();
      (bsmodalService as any).onHidden = onHiddenSubject.asObservable();
      const saveSpy = spyOn(component, 'saveRemoteDataEntryParameter').and.callFake(() => {});

      component.close();

      component.closeFormRef = { content: { formclosed: true, value: 'Save' } } as any;
      component.theForm.setErrors(null);
      onHiddenSubject.next();

      expect(saveSpy).toHaveBeenCalled();
      flush();
    }));

    it('should show error toast when user clicks Save with INVALID form', fakeAsync(() => {
      component.theForm.markAsDirty();
      const onHiddenSubject = new Subject<void>();
      spyOn(bsmodalService, 'show').and.callThrough();
      (bsmodalService as any).onHidden = onHiddenSubject.asObservable();
      const toastSpy = spyOn(toastService, 'genericToast');

      component.close();

      component.closeFormRef = { content: { formclosed: true, value: 'Save' } } as any;
      component.theForm.setErrors({ invalid: true });
      onHiddenSubject.next();

      expect(toastSpy).toHaveBeenCalledWith('Cannot Save Form', 'Problems found', 'error');
      flush();
    }));

    it('should activate tab 1 when Save fails validation and tab exists', fakeAsync(() => {
      component.theForm.markAsDirty();
      const onHiddenSubject = new Subject<void>();
      spyOn(bsmodalService, 'show').and.callThrough();
      (bsmodalService as any).onHidden = onHiddenSubject.asObservable();
      spyOn(toastService, 'genericToast');
      const mockTab = { active: false };
      component.formTabs = { tabs: [{ active: true }, mockTab] } as any;

      component.close();

      component.closeFormRef = { content: { formclosed: true, value: 'Save' } } as any;
      component.theForm.setErrors({ invalid: true });
      onHiddenSubject.next();

      expect(mockTab.active).toBeTrue();
      flush();
    }));

    it('should discard changes and hide modal on Discard', fakeAsync(() => {
      component.theForm.markAsDirty();
      const onHiddenSubject = new Subject<void>();
      spyOn(bsmodalService, 'show').and.callThrough();
      (bsmodalService as any).onHidden = onHiddenSubject.asObservable();
      const hideSpy = spyOn(component.modalRef, 'hide');

      component.close();

      component.closeFormRef = { content: { formclosed: true, value: 'Discard' } } as any;
      component.isSaved = undefined;
      onHiddenSubject.next();

      expect(component.saveClicked).toBeFalse();
      expect(hideSpy).toHaveBeenCalled();
      expect(component.isSaved).toBeFalse();
      flush();
    }));

    it('should not call accessLogAdd on Discard when isSaved is false', fakeAsync(() => {
      component.theForm.markAsDirty();
      const onHiddenSubject = new Subject<void>();
      spyOn(bsmodalService, 'show').and.callThrough();
      (bsmodalService as any).onHidden = onHiddenSubject.asObservable();
      spyOn(component.modalRef, 'hide');
      const accessLogSpy = spyOn(component, 'accessLogAdd');

      component.close();

      component.closeFormRef = { content: { formclosed: true, value: 'Discard' } } as any;
      component.isSaved = false;
      onHiddenSubject.next();

      expect(accessLogSpy).not.toHaveBeenCalled();
      flush();
    }));

    it('should call accessLogAdd on Discard when isSaved is not false', fakeAsync(() => {
      component.theForm.markAsDirty();
      const onHiddenSubject = new Subject<void>();
      spyOn(bsmodalService, 'show').and.callThrough();
      (bsmodalService as any).onHidden = onHiddenSubject.asObservable();
      spyOn(component.modalRef, 'hide');
      const accessLogSpy = spyOn(component, 'accessLogAdd');

      component.close();

      component.closeFormRef = { content: { formclosed: true, value: 'Discard' } } as any;
      component.isSaved = true;
      onHiddenSubject.next();

      expect(accessLogSpy).toHaveBeenCalled();
      flush();
    }));

    it('should do nothing when formclosed is falsy (Cancel)', fakeAsync(() => {
      component.theForm.markAsDirty();
      const onHiddenSubject = new Subject<void>();
      spyOn(bsmodalService, 'show').and.callThrough();
      (bsmodalService as any).onHidden = onHiddenSubject.asObservable();
      const hideSpy = spyOn(component.modalRef, 'hide');

      component.close();

      component.closeFormRef = { content: { formclosed: false } } as any;
      onHiddenSubject.next();

      expect(hideSpy).not.toHaveBeenCalled();
      flush();
    }));
  });

  describe('validationError - default parameter', () => {
    it('should work when called without fieldLabel argument', () => {
      const ctrl = component.theForm.get('textArea');
      ctrl.setValue('valid');
      ctrl.updateValueAndValidity();
      expect(component.validationError(ctrl)).toEqual('');
    });
  });

  describe('facilityDictionarySelection', () => {
    it('should set value and call facilityChange when controlName is facility', () => {
      const changeSpy = spyOn(component, 'facilityChange').and.callFake(() => {});
      component.theForm.controls.facility.setValue('Facility');
      component.facilityDictionarySelection({ detail: 'EventDt' }, 'facility');
      expect(component.theForm.controls.facility.value).toBe('EventDt');
      expect(changeSpy).toHaveBeenCalled();
    });

    it('should not call facilityChange when controlName is not facility', () => {
      const changeSpy = spyOn(component, 'facilityChange');
      component.facilityDictionarySelection({ detail: 'new value' }, 'textArea');
      expect(changeSpy).not.toHaveBeenCalled();
    });

    it('should not update if value matches event detail', () => {
      component.theForm.controls.facility.setValue('Facility');
      const markSpy = spyOn(component.theForm.controls.facility, 'markAsTouched');
      component.facilityDictionarySelection({ detail: 'Facility' }, 'facility');
      expect(markSpy).not.toHaveBeenCalled();
    });

    it('should mark control as touched and dirty', () => {
      component.theForm.controls.facility.setValue('Facility');
      component.facilityDictionarySelection({ detail: 'EventDt' }, 'facility');
      expect(component.theForm.controls.facility.touched).toBeTrue();
      expect(component.theForm.controls.facility.dirty).toBeTrue();
    });
  });
});
