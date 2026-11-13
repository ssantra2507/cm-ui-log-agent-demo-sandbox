import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ChangeDetectorRef, NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { of, throwError, Subject } from 'rxjs';
import { AccessLogAction } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  LockingService,
  ObservationService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { ObservationTabs } from 'src/cm-model/observation';
import { ObservationComponent } from './observation.component';

describe('ObservationComponent', () => {
  let component: ObservationComponent;
  let fixture: ComponentFixture<ObservationComponent>;

  let observationServiceMock: any;
  let accessLogServiceMock: any;
  let coreServiceMock: any;
  let authServiceMock: any;
  let helpServiceMock: any;
  let toastServiceMock: any;
  let sidebarServiceMock: any;
  let openItemsServiceMock: any;

  beforeEach(async () => {
    observationServiceMock = jasmine.createSpyObj('ObservationService', ['getObservation', 'setObservation']);
    observationServiceMock.getObservation.and.returnValue(of({ Data: { OID: 0 }, ExtScreenData: {} }));
    observationServiceMock.setObservation.and.returnValue(of(1));

    accessLogServiceMock = jasmine.createSpyObj('AccessLogService', ['addAccessLog', 'setAccessLogAction']);
    accessLogServiceMock.setAccessLogAction.and.callFake((_action: any, _id: any, log: any) => log);

    coreServiceMock = jasmine.createSpyObj('CoreService', ['getSecureComment']);
    coreServiceMock.getSecureComment.and.returnValue(of({ Secured: false }));
    // countOfDocument is a signal read by the constructor's countEffect (effect(() => ... countOfDocument())).
    // Without a callable + .set() mock here, that effect throws on any change-detection flush.
    coreServiceMock.countOfDocument = jasmine.createSpy('countOfDocument').and.returnValue(false);
    coreServiceMock.countOfDocument.set = jasmine.createSpy('countOfDocument.set');

    authServiceMock = jasmine.createSpyObj('AuthenticationService', ['hasFunctionOrWorklistFunctionSecurity']);
    authServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
    authServiceMock.loggingOut = false;

    helpServiceMock = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);
    toastServiceMock = jasmine.createSpyObj('ToastNotificationService', ['successToast', 'ErrorToast', 'genericToast']);

    sidebarServiceMock = jasmine.createSpyObj('SidebarCommentsService', [
      'setCommentSidebarStatus', 'getCommentSidebarStatus', 'setCommentDetails', 'getCommentDetails',
      'setDocumentSidebarStatus', 'getDocumentSidebarStatus', 'setDocumentDetails',
    ]);
    sidebarServiceMock.getCommentSidebarStatus.and.returnValue(new Subject());
    sidebarServiceMock.getCommentDetails.and.returnValue(new Subject());
    sidebarServiceMock.getDocumentSidebarStatus.and.returnValue(of(false));

    openItemsServiceMock = jasmine.createSpyObj('OpenitemsService', {
      setItemIsDirty: undefined,
      cameFromWorklist: false,
      getItemList: [],
      registerItem: 0,
      getItemIndexByProp: -1,
      selectItem: undefined,
      setItemRoute: undefined,
      removeItem: undefined,
    });
    openItemsServiceMock.accessArray = [];
    openItemsServiceMock.pillCloseEvent = new Subject();
    openItemsServiceMock.pendingCancelPillIndex = null;

    await TestBed.configureTestingModule({
      imports: [ReactiveFormsModule],
      providers: [
        UntypedFormBuilder,
        CMValidators,
        { provide: ObservationService, useValue: observationServiceMock },
        { provide: AccessLogService, useValue: accessLogServiceMock },
        { provide: CoreService, useValue: coreServiceMock },
        { provide: AuthenticationService, useValue: authServiceMock },
        { provide: HelpService, useValue: helpServiceMock },
        { provide: ToastNotificationService, useValue: toastServiceMock },
        { provide: SidebarCommentsService, useValue: sidebarServiceMock },
        { provide: PatientService, useValue: { expanded: false } },
        {
          provide: Router,
          useValue: Object.assign(jasmine.createSpyObj('Router', ['navigate']), {
            events: new Subject(),
          }),
        },
        { provide: ToastrService, useValue: {} },
        { provide: BsModalService, useValue: {} },
        { provide: OpenitemsService, useValue: openItemsServiceMock },
        { provide: LockingService, useValue: {} },
        { provide: ChangeDetectorRef, useValue: jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges', 'markForCheck']) },
        { provide: FieldRulesService, useValue: { showRules$: new Subject() } },
        { provide: LoaderService, useValue: { isLoading: new Subject() } },
        { provide: RulesService, useValue: { getInterQualValue: () => new Subject() } },
        { provide: NgxSpinnerService, useValue: jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']) },
        { provide: DocumentService, useValue: {} },
        { provide: UIControlComponentService, useValue: {} },
        { provide: CommonPropertiesService, useValue: {} },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ PatientOID: '1', EncounterOID: '2', FunctionCode: 'OBSVE' }),
            },
          },
        },
      ],
      schemas: [NO_ERRORS_SCHEMA],
      teardown: { destroyAfterEach: false, rethrowErrors: false },
    })
      // Strip the component's CmCoreModule + child-tab imports and template so the parent
      // component's own logic can be unit-tested without the full DI/render tree.
      .overrideComponent(ObservationComponent, {
        set: { imports: [ReactiveFormsModule], schemas: [NO_ERRORS_SCHEMA], template: '' },
      })
      .compileComponents();

    // Prevent heavy base-class initialization during construction/onInit.
    spyOn(ObservationComponent.prototype, 'ngOnInit').and.callFake(() => Promise.resolve());

    fixture = TestBed.createComponent(ObservationComponent);
    component = fixture.componentInstance;

    // Build the real reactive form and wire the minimal state the methods rely on.
    component.theForm = (component as any).getReactiveForm();
    component['functionCode'] = 'OBSVE' as any;
    component.encounterOID = 2;
    component['patientOID'] = 1;
    component['theData'] = { OID: 0 } as any;
  });

  // Verifies the component is created
  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    // Verifies default component flags
    it('should have default flags', () => {
      expect(component.sidebarEnabled).toBeFalse();
      expect(component['formName']).toBe('Observation');
      expect(component.multiSelectData).toEqual({ DischargeDiagnosis: [], Procedures: [] });
    });

    // AB#1709891 — isSaving still tracks the in-flight save for internal use, but it no
    // longer gates the footer: Save / Save & close are always enabled in entry mode.
    it('should start with isSaving false', () => {
      expect(component.isSaving).toBeFalse();
    });
  });

  describe('getReactiveForm', () => {
    // Verifies the form is built with all Observation controls
    it('should build a form group with all expected controls', () => {
      const form = (component as any).getReactiveForm() as UntypedFormGroup;

      expect(form.get('OID')).toBeTruthy();
      expect(form.get('StartDate')).toBeTruthy();
      expect(form.get('StartTime')).toBeTruthy();
      expect(form.get('EndDate')).toBeTruthy();
      expect(form.get('EndTime')).toBeTruthy();
      expect(form.get('ElapsedTime')).toBeTruthy();
      expect(form.get('AttendingPhysician')).toBeTruthy();
      expect(form.get('AdmittingPhysician')).toBeTruthy();
      expect(form.get('Disposition')).toBeTruthy();
      expect(form.get('Location')).toBeTruthy();
      expect(form.get('Room')).toBeTruthy();
      expect(form.get('PrincipalPayer')).toBeTruthy();
      expect(form.get('SecondaryPayer')).toBeTruthy();
      expect(form.get('Complaint')).toBeTruthy();
      expect(form.get('DischargeDiagnosis') instanceof UntypedFormArray).toBeTrue();
      expect(form.get('Procedures') instanceof UntypedFormArray).toBeTrue();
    });

    // Verifies Start Date is required (mandatory field)
    it('should make Start Date required', () => {
      const form = (component as any).getReactiveForm() as UntypedFormGroup;
      form.get('StartDate').setValue('');
      expect(form.get('StartDate').valid).toBeFalse();
      form.get('StartDate').setValue('01/01/2026');
      expect(form.get('StartDate').valid).toBeTrue();
    });

    // Verifies Elapsed Time and payers start disabled (read-only)
    it('should start ElapsedTime, PrincipalPayer and SecondaryPayer disabled', () => {
      const form = (component as any).getReactiveForm() as UntypedFormGroup;
      expect(form.get('ElapsedTime').disabled).toBeTrue();
      expect(form.get('PrincipalPayer').disabled).toBeTrue();
      expect(form.get('SecondaryPayer').disabled).toBeTrue();
    });
  });

  describe('elapsedTime computed signal', () => {
    // Verifies blank string when Start Date is missing
    it('should return blank string when Start Date is empty', () => {
      component.theForm.get('StartDate').setValue('');
      component.theForm.get('StartTime').setValue('10:00 AM');
      component.theForm.get('EndDate').setValue('01/01/2026');
      component.theForm.get('EndTime').setValue('12:00 PM');
      component.onDateTimeChanged();
      expect(component.elapsedTime()).toBe('');
    });

    // Verifies blank string when Start Time is missing
    it('should return blank string when Start Time is empty', () => {
      component.theForm.get('StartDate').setValue('01/01/2026');
      component.theForm.get('StartTime').setValue('');
      component.theForm.get('EndDate').setValue('01/01/2026');
      component.theForm.get('EndTime').setValue('12:00 PM');
      component.onDateTimeChanged();
      expect(component.elapsedTime()).toBe('');
    });

    // Verifies blank string when End Date is missing
    it('should return blank string when End Date is empty', () => {
      component.theForm.get('StartDate').setValue('01/01/2026');
      component.theForm.get('StartTime').setValue('10:00 AM');
      component.theForm.get('EndDate').setValue('');
      component.theForm.get('EndTime').setValue('12:00 PM');
      component.onDateTimeChanged();
      expect(component.elapsedTime()).toBe('');
    });

    // Verifies blank string when End Time is missing
    it('should return blank string when End Time is empty', () => {
      component.theForm.get('StartDate').setValue('01/01/2026');
      component.theForm.get('StartTime').setValue('10:00 AM');
      component.theForm.get('EndDate').setValue('01/01/2026');
      component.theForm.get('EndTime').setValue('');
      component.onDateTimeChanged();
      expect(component.elapsedTime()).toBe('');
    });

    // Verifies elapsed time between an explicit start and end (H:MM format) when all four fields are present
    it('should compute elapsed time from start and end date/time when all four fields are present', () => {
      component.theForm.get('StartDate').setValue('01/01/2026');
      component.theForm.get('StartTime').setValue('10:00 AM');
      component.theForm.get('EndDate').setValue('01/01/2026');
      component.theForm.get('EndTime').setValue('12:30 PM');
      component.onDateTimeChanged();
      expect(component.elapsedTime()).toBe('2:30');
    });

    // Verifies minutes are zero-padded to two digits
    it('should zero-pad minutes to two digits', () => {
      component.theForm.get('StartDate').setValue('01/01/2026');
      component.theForm.get('StartTime').setValue('10:00 AM');
      component.theForm.get('EndDate').setValue('01/01/2026');
      component.theForm.get('EndTime').setValue('11:05 AM');
      component.onDateTimeChanged();
      expect(component.elapsedTime()).toBe('1:05');
    });

    // Verifies negative deltas are clamped to 0:00 (end before start)
    it('should return "0:00" when end is before start', () => {
      component.theForm.get('StartDate').setValue('01/02/2026');
      component.theForm.get('StartTime').setValue('10:00 AM');
      component.theForm.get('EndDate').setValue('01/01/2026');
      component.theForm.get('EndTime').setValue('09:00 AM');
      component.onDateTimeChanged();
      expect(component.elapsedTime()).toBe('0:00');
    });

    // Verifies AM->PM spans are computed correctly (regression: 12-hour time was parsed as 24-hour)
    it('should compute elapsed time across the AM/PM boundary', () => {
      component.theForm.get('StartDate').setValue('01/01/2026');
      component.theForm.get('StartTime').setValue('11:00 AM');
      component.theForm.get('EndDate').setValue('01/01/2026');
      component.theForm.get('EndTime').setValue('1:00 PM');
      component.onDateTimeChanged();
      expect(component.elapsedTime()).toBe('2:00');
    });

    // Verifies invalid date/time strings return blank string
    it('should return blank string when the parsed dates are invalid', () => {
      component.theForm.get('StartDate').setValue('not-a-date');
      component.theForm.get('StartTime').setValue('99:99');
      component.theForm.get('EndDate').setValue('not-a-date');
      component.theForm.get('EndTime').setValue('99:99');
      component.onDateTimeChanged();
      expect(component.elapsedTime()).toBe('');
    });
  });

  describe('getTabReferences', () => {
    // Verifies the observation tab-reference map is returned
    it('should return the observation tab references', () => {
      const refs = (component as any).getTabReferences();
      expect(refs).toBeTruthy();
      expect(refs.ByField).toBeTruthy();
      expect(refs.ByField.StartDate).toBe(ObservationTabs.GeneralTab);
      expect(refs.ByField.DischargeDiagnosis).toBe(ObservationTabs.DxProceduresTab);
    });
  });

  describe('loadTheData', () => {
    // Verifies data is loaded and defaults for encounter/patient are applied
    it('should load observation and default EncounterOID/PatientOID', () => {
      observationServiceMock.getObservation.and.returnValue(
        of({ Data: { OID: 5, EncounterOID: 0, PatientOID: 0, Comments: 'note' }, ExtScreenData: { RootField: {} } })
      );
      spyOn(component as any, 'assignFields').and.callFake(() => {});

      (component as any).loadTheData();

      expect(observationServiceMock.getObservation).toHaveBeenCalledWith(2, 'OBSVE' as any);
      expect(component['theData'].EncounterOID).toBe(2);
      expect(component['theData'].PatientOID).toBe(1);
      expect(component['hasOldComments']).toBeTrue();
      expect((component as any).assignFields).toHaveBeenCalledWith(false);
    });

    // Verifies multi-select seed arrays are populated from the loaded data
    it('should seed multiSelectData from the response arrays', () => {
      observationServiceMock.getObservation.and.returnValue(
        of({ Data: { OID: 5, DischargeDiagnosis: [{ x: 1 }], Procedures: [{ y: 2 }] }, ExtScreenData: {} })
      );
      spyOn(component as any, 'assignFields').and.callFake(() => {});

      (component as any).loadTheData();

      expect(component.multiSelectData.DischargeDiagnosis.length).toBe(1);
      expect(component.multiSelectData.Procedures.length).toBe(1);
    });

    // Verifies a null response body is defaulted to an empty object
    it('should default theData to an empty object when response has no Data', () => {
      observationServiceMock.getObservation.and.returnValue(of({}));
      spyOn(component as any, 'assignFields').and.callFake(() => {});

      (component as any).loadTheData();

      expect(component['theData']).toEqual({ EncounterOID: 2, PatientOID: 1 } as any);
    });
  });

  describe('onAssignedField', () => {
    beforeEach(() => {
      spyOn(component as any, 'setInquiryMode').and.callFake(() => {});
      spyOn(component as any, 'accessLogAdd').and.callFake(() => {});
    });

    // Verifies payer and elapsed controls are disabled and elapsed time recomputed
    it('should disable payers and ElapsedTime and recompute elapsed time', () => {
      const tickSpy = spyOn(component, 'onDateTimeChanged').and.callThrough();
      component['theData'] = { OID: 3 } as any;

      (component as any).onAssignedField(false);

      expect(component.theForm.get('PrincipalPayer').disabled).toBeTrue();
      expect(component.theForm.get('SecondaryPayer').disabled).toBeTrue();
      expect(component.theForm.get('ElapsedTime').disabled).toBeTrue();
      expect(tickSpy).toHaveBeenCalled();
    });

    // Verifies an access log is written for an existing record loaded fresh (not from storage)
    it('should add an Access audit log when loading an existing record not from storage', () => {
      component['theData'] = { OID: 3 } as any;

      (component as any).onAssignedField(false);

      expect((component as any).accessLogAdd).toHaveBeenCalledWith(
        AccessLogAction.Access, component.accessLog, 'OBSVE' as any, component['theData']
      );
    });

    // Verifies no access log when restoring from storage
    it('should NOT add an audit log when restoring from storage', () => {
      component['theData'] = { OID: 3 } as any;

      (component as any).onAssignedField(true);

      expect((component as any).accessLogAdd).not.toHaveBeenCalled();
    });

    // Verifies no access log for a brand-new record (OID 0)
    it('should NOT add an audit log for a new record (OID 0)', () => {
      component['theData'] = { OID: 0 } as any;

      (component as any).onAssignedField(false);

      expect((component as any).accessLogAdd).not.toHaveBeenCalled();
    });
  });

  describe('getDataToStore', () => {
    // Verifies the storage entity captures the current form/context
    it('should return a storage entity with form context', () => {
      spyOn(component as any, 'updateModelFromForm').and.callFake(() => {});
      component['patient'] = { Info: {} } as any;
      component.extScreenData = { RootField: {} } as any;
      component.sidebarEnabled = true;

      const result = component.getDataToStore() as any;

      expect((component as any).updateModelFromForm).toHaveBeenCalled();
      expect(result.functionCode).toBe('OBSVE');
      expect(result.encounterOID).toBe(2);
      expect(result.patientOID).toBe(1);
      expect(result.commentSidebarState).toBeTrue();
    });

    // AB#1736153: persists the ngOnDestroy snapshot, not the live (already-reset) flag — getDataToStore
    // is called from super.ngOnDestroy(), which runs AFTER this component's own ngOnDestroy body has
    // already reset documentSidebarEnabled to false.
    it('should persist documentSidebarState from lastDocumentStatus, not the live flag', () => {
      spyOn(component as any, 'updateModelFromForm').and.callFake(() => {});
      (component as any).lastDocumentStatus = true;
      component.documentSidebarEnabled = false;

      const result = component.getDataToStore() as any;

      expect(result.documentSidebarState).toEqual(true);
    });

    it('should persist documentSidebarState as false when the panel was closed on destroy', () => {
      spyOn(component as any, 'updateModelFromForm').and.callFake(() => {});
      (component as any).lastDocumentStatus = false;

      const result = component.getDataToStore() as any;

      expect(result.documentSidebarState).toEqual(false);
    });
  });

  describe('assignDataFromStorage', () => {
    // Verifies stored data is restored onto the component
    it('should restore theData, patient and multi-select seeds from storage', () => {
      const stored = {
        theData: { OID: 9, DischargeDiagnosis: [{ a: 1 }], Procedures: [] },
        extScreenData: { RootField: {} },
        patient: { Info: { Name: 'X' } },
        commentSidebarState: true,
      } as any;

      (component as any).assignDataFromStorage(stored);

      expect(component['theData'].OID).toBe(9);
      expect(component['patient']).toEqual(stored.patient);
      expect(component.sidebarEnabled).toBeTrue();
      expect(component.multiSelectData.DischargeDiagnosis.length).toBe(1);
    });

    // Verifies missing stored data does not throw
    it('should not throw when storedData is null', () => {
      expect(() => (component as any).assignDataFromStorage(null)).not.toThrow();
    });

    // AB#1736153: restores the flag only — reopening the panel here (before the record is hydrated,
    // since assignDataFromStorage runs before ngAfterViewInit's registerForSidebarDocument) is what
    // caused the "panel opens but the list is empty" regression.
    it('should restore documentSidebarEnabled from storedData without reopening the panel', () => {
      const stored = {
        theData: { OID: 9, DischargeDiagnosis: [], Procedures: [] },
        extScreenData: { RootField: {} },
        patient: { Info: { Name: 'X' } },
        documentSidebarState: true,
      } as any;

      (component as any).assignDataFromStorage(stored);

      expect(component.documentSidebarEnabled).toEqual(true);
      expect(sidebarServiceMock.setDocumentSidebarStatus).not.toHaveBeenCalled();
    });

    it('should default documentSidebarEnabled to false when storedData has no documentSidebarState', () => {
      const stored = {
        theData: { OID: 9, DischargeDiagnosis: [], Procedures: [] },
        extScreenData: { RootField: {} },
        patient: { Info: { Name: 'X' } },
      } as any;

      (component as any).assignDataFromStorage(stored);

      expect(component.documentSidebarEnabled).toEqual(false);
    });
  });

  // registerForSidebarDocument is called from ngAfterViewInit's setTimeout, after assignDataFromStorage
  // has already restored documentSidebarEnabled — the reopen is deferred to here so it fires against a
  // hydrated record instead of mounting the sidebar's DocumentListComponent against stale @Inputs.
  describe('registerForSidebarDocument', () => {
    it('should reopen the panel when documentSidebarEnabled was restored true', () => {
      sidebarServiceMock.getDocumentSidebarStatus.and.returnValue(of(false));
      component.documentSidebarEnabled = true;

      component.registerForSidebarDocument();

      expect(sidebarServiceMock.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should not reopen the panel when documentSidebarEnabled was not restored', () => {
      sidebarServiceMock.getDocumentSidebarStatus.and.returnValue(of(false));
      component.documentSidebarEnabled = false;

      component.registerForSidebarDocument();

      expect(sidebarServiceMock.setDocumentSidebarStatus).not.toHaveBeenCalled();
    });

    it('should republish setDocumentDetails against the now-hydrated record when reopening', () => {
      sidebarServiceMock.getDocumentSidebarStatus.and.returnValue(of(true));
      component.documentSidebarEnabled = true;

      component.registerForSidebarDocument();

      expect(sidebarServiceMock.setDocumentDetails).toHaveBeenCalledWith(
        jasmine.objectContaining({ documentList: component.theForm.get('documentList') })
      );
    });
  });

  describe('saveForm', () => {
    beforeEach(() => {
      spyOn(component as any, 'beforeSave').and.callFake(() => {});
      spyOn(component as any, 'updateModelFromForm').and.callFake(() => {});
      spyOn(component as any, 'isUserFieldsValid').and.returnValue(Promise.resolve(true));
      spyOn(component as any, 'accessLogAdd').and.callFake(() => {});
      spyOn(component as any, 'prepCommentForSave').and.callFake((c: string) => c);
      component.theForm.get('StartDate').setValue('01/01/2026');
    });

    // Verifies a valid save with a new record logs Create and calls saveData
    it('should log Create and save when valid and OID is 0', fakeAsync(() => {
      const saveDataSpy = spyOn(component as any, 'saveData').and.callFake(() => {});
      component['theData'] = { OID: 0 } as any;

      component.saveForm(false);
      tick();

      expect((component as any).accessLogAdd).toHaveBeenCalledWith(
        AccessLogAction.Create, component.accessLog, 'OBSVE' as any, component['theData']
      );
      expect(saveDataSpy).toHaveBeenCalled();
    }));

    // Verifies a valid save with an existing record logs Modify
    it('should log Modify when valid and OID > 0', fakeAsync(() => {
      spyOn(component as any, 'saveData').and.callFake(() => {});
      component['theData'] = { OID: 7 } as any;

      component.saveForm(true);
      tick();

      expect((component as any).accessLogAdd).toHaveBeenCalledWith(
        AccessLogAction.Modify, component.accessLog, 'OBSVE' as any, component['theData']
      );
    }));

    // Verifies an invalid form routes to processInvalidSave instead of saving
    it('should call processInvalidSave when the form is invalid', fakeAsync(() => {
      const saveDataSpy = spyOn(component as any, 'saveData').and.callFake(() => {});
      const invalidSpy = spyOn(component as any, 'processInvalidSave').and.callFake(() => {});
      component.theForm.get('StartDate').setValue('');

      component.saveForm(false);
      tick();

      expect(invalidSpy).toHaveBeenCalledWith(ObservationTabs);
      expect(saveDataSpy).not.toHaveBeenCalled();
    }));

    // Verifies missing patient/encounter OIDs are backfilled before save
    it('should backfill PatientOID and EncounterOID when missing', fakeAsync(() => {
      spyOn(component as any, 'saveData').and.callFake(() => {});
      component['theData'] = { OID: 0 } as any;

      component.saveForm(false);
      tick();

      expect(component['theData'].PatientOID).toBe(1);
      expect(component['theData'].EncounterOID).toBe(2);
    }));
  });

  describe('saveData', () => {
    beforeEach(() => {
      spyOn(component as any, 'afterSuccessfulSave').and.callFake(() => {});
      component['theData'] = { OID: 0 } as any;
    });

    // Verifies a successful save stores the returned OID and shows a success toast
    it('should set OID from response and show success toast on standalone save', () => {
      observationServiceMock.setObservation.and.returnValue(of(42));
      component['saveAndCloseStatus'] = false;

      (component as any).saveData();

      expect(component['theData'].OID).toBe(42);
      expect((component as any).afterSuccessfulSave).toHaveBeenCalledWith(true, true);
      expect(toastServiceMock.successToast).toHaveBeenCalled();
    });

    // Verifies save-and-close also raises the success toast (regression: toast was suppressed on save & close)
    it('should show success toast when saving and closing', () => {
      observationServiceMock.setObservation.and.returnValue(of(42));
      component['saveAndCloseStatus'] = true;

      (component as any).saveData();

      expect(toastServiceMock.successToast).toHaveBeenCalled();
    });

    // Verifies the success toast is NOT raised when a document-generate action is pending
    it('should not show success toast when a document generate is pending', () => {
      observationServiceMock.setObservation.and.returnValue(of(42));
      component['documentGenerateSelected'] = 'singleDocument';

      (component as any).saveData();

      expect(toastServiceMock.successToast).not.toHaveBeenCalled();
    });

    // Verifies a -1 response surfaces an error toast
    it('should show error toast when response is -1', () => {
      observationServiceMock.setObservation.and.returnValue(of(-1));

      (component as any).saveData();

      expect(toastServiceMock.ErrorToast).toHaveBeenCalled();
    });

    // Verifies a thrown error is routed to handleError
    it('should call handleError on save failure', () => {
      observationServiceMock.setObservation.and.returnValue(throwError(() => 'boom'));
      const handleErrorSpy = spyOn(component as any, 'handleError').and.callFake(() => {});

      (component as any).saveData();

      expect(handleErrorSpy).toHaveBeenCalledWith('boom', 'Unable to save the form');
    });

    // Verifies secure-comment $C(4) markers are stripped from the posted ExtScreenData only, not from component state
    it('should strip secure-comment markers from the saved ExtScreenData but keep them on the component', () => {
      observationServiceMock.setObservation.and.returnValue(of(42));
      component.extScreenData = {
        RootField: { Fields: [] },
        Data: [
          { FieldID: 'SC1', DisplayValue: '\u0004--- hdr ---\nnew text' },
          { FieldID: 'T1', DisplayValue: 'plain' },
        ],
      } as any;

      (component as any).saveData();

      const sentExt = observationServiceMock.setObservation.calls.mostRecent().args[1] as any;
      expect(sentExt.Data[0].DisplayValue).toBe('--- hdr ---\nnew text');
      expect(sentExt.Data[1].DisplayValue).toBe('plain');
      expect(component.extScreenData.Data[0].DisplayValue.startsWith('\u0004')).toBeTrue();
    });
  });

  describe('cleanUpForm', () => {
    // Verifies empty multi-select rows are stripped for both arrays
    it('should clear empty Discharge Diagnosis and Procedures arrays', () => {
      const clearSpy = spyOn(component as any, 'clearEmptyArrays').and.returnValue([]);
      component['theData'] = { DischargeDiagnosis: [{}], Procedures: [{}] } as any;

      (component as any).cleanUpForm();

      expect(clearSpy).toHaveBeenCalledTimes(2);
      expect(clearSpy).toHaveBeenCalledWith([{}] as any, ['DischargeDiagnosisName']);
      expect(clearSpy).toHaveBeenCalledWith([{}] as any, ['ProceduresName']);
    });
  });

  describe('toggleCommentSidebar', () => {
    // Verifies the sidebar is toggled open when comments control is valid
    it('should toggle the comment sidebar status', () => {
      component.sidebarEnabled = false;

      component.toggleCommentSidebar();

      expect(sidebarServiceMock.setCommentSidebarStatus).toHaveBeenCalledWith(true);
    });

    // Verifies toggle is blocked when an enabled Comments control is invalid while sidebar open
    it('should not toggle when Comments is enabled, invalid and the sidebar is open', () => {
      component.sidebarEnabled = true;
      component.theForm.addControl('Comments', component['fb'].control('', () => ({ invalid: true })));
      component.theForm.get('Comments').updateValueAndValidity();

      component.toggleCommentSidebar();

      expect(sidebarServiceMock.setCommentSidebarStatus).not.toHaveBeenCalled();
    });
  });

  describe('loadHelpDocument', () => {
    // Verifies the help document key is requested
    it('should load the Encounter help document', () => {
      component.loadHelpDocument();
      expect(helpServiceMock.loadHelpDocument).toHaveBeenCalledWith('Encounter_Encounter');
    });
  });

  describe('ngOnDestroy', () => {
    // Verifies the comment sidebar is closed on destroy
    it('should close the comment sidebar on destroy', () => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'ngOnDestroy').and.callFake(() => {});

      component.ngOnDestroy();

      expect(sidebarServiceMock.setCommentSidebarStatus).toHaveBeenCalledWith(false);
    });

    // AB#1736153: getDataToStore() runs from super.ngOnDestroy(), called at the END of this method, so
    // the live flag is already reset to false by then. lastDocumentStatus must capture it first.
    it('should snapshot documentSidebarEnabled into lastDocumentStatus before resetting it', () => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'ngOnDestroy').and.callFake(() => {});
      component.documentSidebarEnabled = true;

      component.ngOnDestroy();

      expect((component as any).lastDocumentStatus).toEqual(true);
      expect(component.documentSidebarEnabled).toEqual(false);
    });

    it('should snapshot a closed panel as false when the panel was never opened', () => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'ngOnDestroy').and.callFake(() => {});
      component.documentSidebarEnabled = false;

      component.ngOnDestroy();

      expect((component as any).lastDocumentStatus).toEqual(false);
    });
  });
});
