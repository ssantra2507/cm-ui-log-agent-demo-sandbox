import { waitForAsync, ComponentFixture, TestBed, fakeAsync, tick, flush } from '@angular/core/testing';
import { DictionaryComponent } from 'src/cm-core/controls/dictionary/dictionary.component';
import { BsModalService, BsModalRef, ModalModule } from 'ngx-bootstrap/modal';
import { ToastrService, ToastrModule } from 'ngx-toastr';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { UntypedFormBuilder, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import * as testData from 'src/cm-app/app/test-data/variables';
import { HelpService } from 'src/cm-help/service/help.service';
import { RemoteDataentryLookupComponent } from './openremotedataentry.component';
import { AccessLogService } from 'src/cm-services/public-api';
import {
  AccessLog,
  AccessLogAction,
  CoreService,
  DictFilter,
  EncounterService,
  FocusDefnCriteriaOrigin,
  FocusService,
  MidasFunctions,
  NeonatalService,
  QMService,
  RDEService,
} from 'projects/cm-midas-api';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  EncounterService as ApiEncounterService,
  FocusService as ApiFocusService,
  HomeService as ApiHomeService,
} from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { UntypedFormControl, Validators } from '@angular/forms';
import { of } from 'rxjs/internal/observable/of';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { LockingService, OpenitemsService } from 'src/cm-services/public-api';
import { MessageComponent, MessageIcon } from '../message/message.component';
import { constantFocusDefinition, constantRDE } from 'src/cm-core/classes/constant';
import { Subject, throwError } from 'rxjs';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

describe('RemoteDataentryLookupComponent', () => {
  let component: RemoteDataentryLookupComponent;
  let modalRef: BsModalRef;
  let toastr: ToastrService;
  let modalService: BsModalService;
  let fixture: ComponentFixture<RemoteDataentryLookupComponent>;
  let rdeDefinitionService: FormDefinitionService;
  let helpService: HelpService;
  let accessLogService: AccessLogService;
  let openitemsService: OpenitemsService;
  let toastService: ToastNotificationService;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  const customValidators = new CMValidators();

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [RemoteDataentryLookupComponent],
      imports: [
        ReactiveFormsModule,
        BrowserAnimationsModule,
        HttpClientTestingModule,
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
        ApiPatientService,
        CMValidators,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiEncounterService,
        FormDefinitionService,
        SessionStorageService,
        RDEService,
        ApiFocusService,
        ApiHomeService,
        AccessLogService,
        // `LockingService` (via AuthenticationService -> OpenitemsService) injects these; without them every
        // test in this file failed at TestBed with NG0201.
        QMService,
        NeonatalService,
      ],
      schemas: [NO_ERRORS_SCHEMA],
      teardown: { destroyAfterEach: false },
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(RemoteDataentryLookupComponent);
    component = fixture.componentInstance;
    component.authservice.setUser(testData.midasUser);
    component.remote = null;
    modalRef = TestBed.inject(BsModalRef);
    toastr = TestBed.inject(ToastrService);
    modalService = TestBed.inject(BsModalService);
    rdeDefinitionService = TestBed.inject(FormDefinitionService);
    helpService = TestBed.inject(HelpService);
    accessLogService = TestBed.inject(AccessLogService);
    openitemsService = TestBed.inject(OpenitemsService);
    toastService = TestBed.inject(ToastNotificationService);
    component.theForm = formBuilder.group({
      rdeName: '',
      rdeSearch: '',
      focusDefnType: null,
    });
    component.cmFunction = {
      ClickAction: 'openFormDefinitionLookup',
      DisplayName: 'Risk Remote Data Entry Definition',
      FunctionCode: 'RDEDR',
      LookupOptions: {
        FormLevel: 'Encounter',
        LookupTitle: 'Risk Remote Data Entry Definition',
        ReadOnly: true,
      },
    };
    fixture.detectChanges();
  });

  afterEach(() => {
    (component as any).subSink.unsubscribe();
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should call dynamicValueChange and set userRemotePermissions', () => {
      const spy = spyOn(component, 'dynamicValueChange').and.callFake(() => {});
      component.ngOnInit();
      expect(spy).toHaveBeenCalled();
      expect(component.userRemotePermissions).toContain('^');
    });
  });

  describe('dynamicValueChange', () => {
    it('should set RDEDR values', () => {
      component.cmFunction.FunctionCode = 'RDEDR';
      component.dynamicValueChange({});
      expect(component.title).toEqual(constantRDE.riskRDE);
      expect(component.filterparam).toEqual(constantRDE.FocusDefnRisk);
      expect(component.labelInfo).toEqual(constantRDE.Name);
      expect(component.labelInfoToolTip).toEqual(constantRDE.RdeNameToolTip);
    });

    it('should set RDEEHE values', () => {
      component.cmFunction.FunctionCode = 'RDEEHE';
      component.dynamicValueChange({});
      expect(component.title).toEqual(constantRDE.employeeHealthRDE);
      expect(component.filterparam).toEqual(constantRDE.FocusDefnEmpHealth);
    });

    it('should set RDEDP values', () => {
      component.cmFunction.FunctionCode = 'RDEDP';
      component.dynamicValueChange({});
      expect(component.title).toEqual(constantRDE.patrelRDE);
      expect(component.filterparam).toEqual(constantRDE.FocusDefnPatRelations);
    });

    it('should set FD values and call toloadFocusdictUserFocusPermission', () => {
      component.cmFunction.FunctionCode = 'FD';
      const spy = spyOn(component, 'toloadFocusdictUserFocusPermission').and.callFake(() => {});
      const accessSpy = spyOn(component, 'accessLogAdd').and.callFake(() => {});
      component.dynamicValueChange({ OID: 1470 });
      expect(component.title).toEqual(`${component.cmFunction.DisplayName}`);
      expect(component.filterparam).toEqual(DictFilter.FocusDefnFocusCM);
      expect(component.labelInfo).toEqual(constantFocusDefinition.PrimaryLabel);
      expect(spy).toHaveBeenCalled();
      expect(accessSpy).toHaveBeenCalled();
    });

    it('should set default (empty) values for unknown function code', () => {
      component.cmFunction.FunctionCode = 'UNKNOWN' as any;
      component.dynamicValueChange({});
      expect(component.title).toEqual('');
      expect(component.filterparam).toEqual('');
    });
  });

  describe('validationError', () => {
    it('should return empty string for valid field', () => {
      const myField = new UntypedFormControl('123', [Validators.required, Validators.maxLength(30)]);
      myField.updateValueAndValidity();
      expect(component.validationError(myField, 'myField')).toEqual('');
    });
  });

  describe('addRemoteData', () => {
    it('should set newPageStatus and navigate', () => {
      const navSpy = spyOn(component.nv, 'navigate');
      component.addRemoteData();
      expect(openitemsService.newPageStatus).toBeTrue();
      expect(navSpy).toHaveBeenCalled();
    });
  });

  describe('saveRemoteDataEntry', () => {
    it('should call duplicatevaluemodel when IsDuplicate is true', () => {
      component.theForm.value.rdeName = 'Test';
      const goToFormSpy = spyOn(rdeDefinitionService, 'isRdeFormExist').and.returnValue(of({ IsDuplicate: true }));
      const dupSpy = spyOn(component, 'duplicatevaluemodel').and.callFake(() => {});
      component.saveRemoteDataEntry();
      expect(goToFormSpy).toHaveBeenCalled();
      expect(dupSpy).toHaveBeenCalled();
    });

    it('hands the check response to duplicatevaluemodel so the message can name its origin (AB#1794480)', () => {
      component.theForm.get('rdeName').setValue('Test');
      const check = { IsDuplicate: true, FocusOrigin: FocusDefnCriteriaOrigin.Focus };
      spyOn(rdeDefinitionService, 'isRdeFormExist').and.returnValue(of(check));
      const dupSpy = spyOn(component, 'duplicatevaluemodel').and.callFake(() => {});
      component.saveRemoteDataEntry();
      expect(dupSpy).toHaveBeenCalledWith('Test', check);
    });

    it('should hide modal and navigate when IsDuplicate is false', () => {
      component.theForm.value.rdeName = 'Test';
      spyOn(rdeDefinitionService, 'isRdeFormExist').and.returnValue(of({ IsDuplicate: false }));
      const hideSpy = spyOn(modalRef, 'hide').and.callFake(() => null);
      const navSpy = spyOn(component.nv, 'navigate');
      component.saveRemoteDataEntry();
      expect(hideSpy).toHaveBeenCalled();
      expect(navSpy).toHaveBeenCalled();
    });

    it('should show error toast on error', () => {
      component.theForm.value.rdeName = 'Test';
      spyOn(rdeDefinitionService, 'isRdeFormExist').and.returnValue(throwError({ status: 404 }));
      const toastSpy = spyOn(toastService, 'genericToast');
      component.saveRemoteDataEntry();
      expect(toastSpy).toHaveBeenCalledWith('Something went wrong, please try after sometime.', '', 'error');
    });

    it('should set userSelectedValue and userSelectedFocusDefTypeValue', () => {
      component.theForm.controls['rdeName'].setValue('MyForm');
      component.theForm.controls['focusDefnType'].setValue('Encounter');
      spyOn(rdeDefinitionService, 'isRdeFormExist').and.returnValue(of({ IsDuplicate: false }));
      spyOn(modalRef, 'hide');
      spyOn(component.nv, 'navigate');
      component.saveRemoteDataEntry();
      expect(openitemsService.userSelectedValue).toBe('MyForm');
      expect(openitemsService.userSelectedFocusDefTypeValue).toBe('Encounter');
    });
  });

  describe('goNext', () => {
    it('should navigate when OID is not 0', () => {
      const event = { OID: 345, Name: 'Test', Code: '' };
      const hideSpy = spyOn(modalRef, 'hide').and.callFake(() => null);
      const navSpy = spyOn(component.nv, 'navigate');
      const accessSpy = spyOn(component, 'accessLogAdd').and.callFake(() => {});
      component.goNext(event);
      expect(hideSpy).toHaveBeenCalled();
      expect(navSpy).toHaveBeenCalled();
      expect(accessSpy).toHaveBeenCalled();
      expect(component.remote).toEqual(event);
    });

    it('should not navigate when OID is 0', () => {
      const event = { OID: 0, Name: 'Test', Code: '' };
      const hideSpy = spyOn(modalRef, 'hide');
      component.goNext(event);
      expect(hideSpy).not.toHaveBeenCalled();
    });
  });

  describe('duplicatevaluemodel', () => {
    it('should show message modal with FD message', () => {
      component.cmFunction.FunctionCode = 'FD';
      const showSpy = spyOn(modalService, 'show').and.callThrough();
      component.duplicatevaluemodel('TestName');
      expect(showSpy).toHaveBeenCalled();
    });

    it('should show message modal with RDE message for non-FD', () => {
      component.cmFunction.FunctionCode = 'RDEDR';
      const showSpy = spyOn(modalService, 'show').and.callThrough();
      component.duplicatevaluemodel('TestName');
      expect(showSpy).toHaveBeenCalled();
    });

    // AB#1794480: the message names the existing definition's origin, whatever screen this is.
    describe('message wording (AB#1794480)', () => {
      const shownMessage = (showSpy: jasmine.Spy): string => showSpy.calls.mostRecent().args[1].initialState.message;

      it('says "Focus" on an RDE screen when a Focus definition owns the name', () => {
        component.cmFunction.FunctionCode = 'RDEDR';
        const showSpy = spyOn(modalService, 'show').and.returnValue({ hide: () => {} } as any);
        component.duplicatevaluemodel('TestName', { IsDuplicate: true, FocusOrigin: FocusDefnCriteriaOrigin.Focus });
        expect(shownMessage(showSpy)).toBe('TestName is an existing Focus name. Use another name.');
      });

      it('says "Remote Data Entry" on the FD screen when an RDE definition owns the name', () => {
        component.cmFunction.FunctionCode = 'FD';
        const showSpy = spyOn(modalService, 'show').and.returnValue({ hide: () => {} } as any);
        component.duplicatevaluemodel('TestName', {
          IsDuplicate: true,
          FocusOrigin: FocusDefnCriteriaOrigin.RiskRdeEmphealth,
        });
        expect(shownMessage(showSpy)).toBe('TestName is an existing Remote Data Entry name. Use another name.');
      });

      it('falls back to "Focus" when no check response is passed', () => {
        const showSpy = spyOn(modalService, 'show').and.returnValue({ hide: () => {} } as any);
        component.duplicatevaluemodel('TestName');
        expect(shownMessage(showSpy)).toBe('TestName is an existing Focus name. Use another name.');
      });
    });
  });

  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument', () => {
      const helpSpy = spyOn(helpService, 'loadHelpDocument').and.callFake(() => null);
      component.loadHelpDocument();
      expect(helpSpy).toHaveBeenCalledWith('');
    });
  });

  describe('selectFocusDefnType', () => {
    it('should show alert when rdeName is empty and disableFocusDefnTypeList is true', () => {
      component.theForm.get('rdeName').setValue('');
      component.disableFocusDefnTypeList = true;
      const alertSpy = spyOn(component, 'alertUserModal').and.callFake(() => {});
      component.selectFocusDefnType();
      expect(alertSpy).toHaveBeenCalled();
    });

    it('should return false when disableFocusDefnTypeList is false', () => {
      component.disableFocusDefnTypeList = false;
      const result = component.selectFocusDefnType();
      expect(result).toBeFalse();
    });

    it('should show alert when rdeName has only whitespace', () => {
      component.theForm.get('rdeName').setValue('   ');
      component.disableFocusDefnTypeList = true;
      const alertSpy = spyOn(component, 'alertUserModal').and.callFake(() => {});
      component.selectFocusDefnType();
      expect(alertSpy).toHaveBeenCalled();
    });
  });

  describe('closeAddFocusDefinitionModal', () => {
    it('should show unsaved changes modal when form is dirty with value', () => {
      component.theForm.get('rdeName').markAsDirty();
      component.theForm.get('rdeName').setValue('test');
      const alertSpy = spyOn(component, 'alertUserModal').and.callFake(() => {});
      const accessSpy = spyOn(component, 'accessLogAdd').and.callFake(() => {});
      component.closeAddFocusDefinitionModal();
      expect(alertSpy).toHaveBeenCalled();
      expect(accessSpy).toHaveBeenCalled();
    });

    it('should hide modal when rdeName is empty and not functionCodeFocusDefinition', () => {
      component.theForm.get('rdeName').setValue('');
      component.functionCodeFocusDefinition = false;
      const hideSpy = spyOn(modalRef, 'hide');
      const accessSpy = spyOn(component, 'accessLogAdd').and.callFake(() => {});
      component.closeAddFocusDefinitionModal();
      expect(hideSpy).toHaveBeenCalled();
      expect(accessSpy).toHaveBeenCalled();
    });

    it('should reset functionCodeFocusDefinition when it is true and rdeName is empty', () => {
      component.theForm.get('rdeName').setValue('');
      component.functionCodeFocusDefinition = true;
      const accessSpy = spyOn(component, 'accessLogAdd').and.callFake(() => {});
      component.closeAddFocusDefinitionModal();
      expect(component.functionCodeFocusDefinition).toBeFalse();
      expect(component.labelInfo).toBe(constantFocusDefinition.PrimaryLabel);
      expect(accessSpy).toHaveBeenCalled();
    });
  });

  describe('alertUserModal', () => {
    it('should show modal and call executeResposeButtonActions for warning with buttons', () => {
      const data = {
        icon: 'warning',
        responseButtons: [{ text: 'Save', value: 'Save' }],
        message: 'test',
      };
      const showSpy = spyOn(modalService, 'show').and.callThrough();
      const execSpy = spyOn(component, 'executeResposeButtonActions').and.callFake(() => {});
      component.alertUserModal(data, 'message-dialog');
      expect(showSpy).toHaveBeenCalled();
      expect(execSpy).toHaveBeenCalled();
    });

    it('should show modal without executeResposeButtonActions for non-warning', () => {
      const data = {
        icon: 'info',
        responseButtons: [],
        message: 'test',
      };
      const showSpy = spyOn(modalService, 'show').and.callThrough();
      const execSpy = spyOn(component, 'executeResposeButtonActions');
      component.alertUserModal(data, 'message-dialog');
      expect(showSpy).toHaveBeenCalled();
      expect(execSpy).not.toHaveBeenCalled();
    });

    it('should not call executeResposeButtonActions for warning with empty responseButtons', () => {
      const data = {
        icon: 'warning',
        responseButtons: [],
        message: 'test',
      };
      const execSpy = spyOn(component, 'executeResposeButtonActions');
      spyOn(modalService, 'show').and.callThrough();
      component.alertUserModal(data, 'message-dialog');
      expect(execSpy).not.toHaveBeenCalled();
    });
  });

  describe('executeResposeButtonActions', () => {
    it('should call saveRemoteDataEntry when Save and form is valid', fakeAsync(() => {
      const onHiddenSubject = new Subject<void>();
      (modalService as any).onHidden = onHiddenSubject.asObservable();
      const saveSpy = spyOn(component, 'saveRemoteDataEntry').and.callFake(() => {});
      const closeFormRef = { content: { formclosed: true, value: 'Save' } } as any;

      // Make form valid
      component.theForm.get('rdeName').setValue('Test');
      component.theForm.get('rdeName').setValidators([]);
      component.theForm.get('rdeName').updateValueAndValidity();

      component.executeResposeButtonActions(closeFormRef);
      onHiddenSubject.next();

      expect(saveSpy).toHaveBeenCalled();
      flush();
    }));

    it('should show warning when Save and form is invalid', fakeAsync(() => {
      const onHiddenSubject = new Subject<void>();
      (modalService as any).onHidden = onHiddenSubject.asObservable();
      const alertSpy = spyOn(component, 'alertUserModal').and.callFake(() => {});
      const closeFormRef = { content: { formclosed: true, value: 'Save' } } as any;

      // Make form invalid
      component.theForm.get('rdeName').setValidators([Validators.required]);
      component.theForm.get('rdeName').setValue('');
      component.theForm.get('rdeName').updateValueAndValidity();

      component.executeResposeButtonActions(closeFormRef);
      onHiddenSubject.next();

      expect(alertSpy).toHaveBeenCalled();
      flush();
    }));

    it('should clear form and call closeAddFocusDefinitionModal on Discard', fakeAsync(() => {
      const onHiddenSubject = new Subject<void>();
      (modalService as any).onHidden = onHiddenSubject.asObservable();
      const closeSpy = spyOn(component, 'closeAddFocusDefinitionModal').and.callFake(() => {});
      const closeFormRef = { content: { formclosed: true, value: 'Discard' } } as any;

      component.theForm.get('rdeName').setValue('Something');
      component.theForm.get('focusDefnType').setValue('Encounter');

      component.executeResposeButtonActions(closeFormRef);
      onHiddenSubject.next();

      expect(component.theForm.get('rdeName').value).toBe('');
      expect(component.theForm.get('focusDefnType').value).toBeNull();
      expect(closeSpy).toHaveBeenCalled();
      flush();
    }));

    it('should do nothing when formclosed is false', fakeAsync(() => {
      const onHiddenSubject = new Subject<void>();
      (modalService as any).onHidden = onHiddenSubject.asObservable();
      const saveSpy = spyOn(component, 'saveRemoteDataEntry');
      const closeFormRef = { content: { formclosed: false } } as any;

      component.executeResposeButtonActions(closeFormRef);
      onHiddenSubject.next();

      expect(saveSpy).not.toHaveBeenCalled();
      flush();
    }));
  });

  describe('toloadFocusdictUserFocusPermission', () => {
    it('should set focusType for WKLST with E permissions', () => {
      component.uiFunctionCode = 'WKLST';
      component.userFocusPermissions = 'E,';
      component.toloadFocusdictUserFocusPermission({ OID: 1 });
      expect(component.focusType).toBe('Encounter ');
    });

    it('should set focusType for WKLST without E permissions', () => {
      component.uiFunctionCode = 'WKLST';
      component.userFocusPermissions = 'P,';
      component.toloadFocusdictUserFocusPermission({ OID: 1 });
      expect(component.focusType).toBe('Patient ');
    });

    it('should check FEE, FPE, FPRE when ReadOnly is false', () => {
      component.uiFunctionCode = '';
      component.cmFunction.LookupOptions.ReadOnly = false;
      const secSpy = spyOn(component.authservice, 'hasFunctionOrWorklistFunctionSecurity').and.returnValue(true);
      component.toloadFocusdictUserFocusPermission({ OID: 1 });
      expect(component.userFocusPermissions).toContain('E,');
      expect(component.userFocusPermissions).toContain('P,');
      expect(component.userFocusPermissions).toContain('PR,');
    });

    it('should check FCI, FPRI when ReadOnly is true', () => {
      component.uiFunctionCode = '';
      component.cmFunction.LookupOptions.ReadOnly = true;
      const secSpy = spyOn(component.authservice, 'hasFunctionOrWorklistFunctionSecurity').and.returnValue(true);
      component.toloadFocusdictUserFocusPermission({ OID: 1 });
      expect(component.isInquiry).toBeTrue();
      expect(component.userFocusPermissions).toContain('E,P,');
      expect(component.userFocusPermissions).toContain('PR,');
    });

    it('should not add permissions when security check returns false (ReadOnly false)', () => {
      component.uiFunctionCode = '';
      component.cmFunction.LookupOptions.ReadOnly = false;
      component.userFocusPermissions = '';
      spyOn(component.authservice, 'hasFunctionOrWorklistFunctionSecurity').and.returnValue(false);
      component.toloadFocusdictUserFocusPermission({ OID: 1 });
      expect(component.userFocusPermissions).not.toContain('E,');
      expect(component.userFocusPermissions).not.toContain('P,');
      expect(component.userFocusPermissions).not.toContain('PR,');
    });

    it('should not add permissions when security check returns false (ReadOnly true)', () => {
      component.uiFunctionCode = '';
      component.cmFunction.LookupOptions.ReadOnly = true;
      component.userFocusPermissions = '';
      spyOn(component.authservice, 'hasFunctionOrWorklistFunctionSecurity').and.returnValue(false);
      component.toloadFocusdictUserFocusPermission({ OID: 1 });
      expect(component.isInquiry).toBeTrue();
      expect(component.userFocusPermissions).not.toContain('E,P,');
    });

    it('should append user OID to permissions', () => {
      component.uiFunctionCode = '';
      component.cmFunction.LookupOptions.ReadOnly = false;
      spyOn(component.authservice, 'hasFunctionOrWorklistFunctionSecurity').and.returnValue(false);
      component.toloadFocusdictUserFocusPermission({ OID: 1470 });
      expect(component.userFocusPermissions).toContain('^1470');
    });
  });

  describe('accessLogAdd', () => {
    it('should call addAuditLog and set accessLogID on success', () => {
      const accessdata: AccessLog = {} as any;
      spyOn(accessLogService, 'addAuditLog').and.returnValue(of(123456));
      component.accessLogAdd(AccessLogAction.Create, accessdata, 'RDEDR', { OID: 1, Name: 'Test' });
      expect(accessLogService.addAuditLog).toHaveBeenCalled();
      expect(component.accessLogID).toBe(123456);
    });

    it('should log error on failure', () => {
      const accessdata: AccessLog = {} as any;
      spyOn(accessLogService, 'addAuditLog').and.returnValue(throwError({ status: 404 }));
      const consoleSpy = spyOn(console, 'log');
      component.accessLogAdd(AccessLogAction.Create, accessdata, 'RDEDR', '');
      expect(consoleSpy).toHaveBeenCalled();
    });

    it('should set EncounterOID and FocusName from theData', () => {
      const accessdata: AccessLog = {
        GenericID: '',
        EncounterOID: 0,
        FunctionCode: '',
        FocusName: '',
      } as any;
      spyOn(accessLogService, 'addAuditLog').and.returnValue(of(1));
      component.accessLogAdd(AccessLogAction.Access, accessdata, 'RDEDR', { OID: 99, Name: 'FocusName' });
      expect(accessdata.EncounterOID).toBe(99);
      expect(accessdata.FocusName).toBe('FocusName');
    });
  });

  describe('closeAccessLog', () => {
    it('should call accessLogAdd with Access action', () => {
      const spy = spyOn(component, 'accessLogAdd').and.callFake(() => {});
      component.closeAccessLog();
      expect(spy).toHaveBeenCalledWith(AccessLogAction.Access, component.accessLog, component.cmFunction?.FunctionCode);
    });
  });

  describe('ngOnDestroy', () => {
    it('should call closeAccessLog', () => {
      const spy = spyOn(component, 'closeAccessLog').and.callFake(() => {});
      component.ngOnDestroy();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('validationError - default parameter', () => {
    it('should work when called without fieldLabel argument', () => {
      const myField = new UntypedFormControl('123', [Validators.required, Validators.maxLength(30)]);
      myField.updateValueAndValidity();
      expect(component.validationError(myField)).toEqual('');
    });
  });

  describe('close', () => {
    it('should hide modal when addRemoteDataEntryButton is false', () => {
      component.addRemoteDataEntryButton = false;
      const hideSpy = spyOn(modalRef, 'hide').and.callFake(() => null);
      component.close();
      expect(hideSpy).toHaveBeenCalled();
    });

    it('should reset form when addRemoteDataEntryButton is true but form is not dirty', () => {
      component.addRemoteDataEntryButton = true;
      component.theForm.controls['rdeName'].setValue('test');
      // not dirty
      component.close();
      expect(component.addRemoteDataEntryButton).toBeFalse();
      expect(component.theForm.get('rdeName').value).toBe('');
    });

    it('should show message dialog when addRemoteDataEntryButton true and rdeName dirty', fakeAsync(() => {
      component.addRemoteDataEntryButton = true;
      component.theForm.controls['rdeName'].markAsDirty();
      const showSpy = spyOn(modalService, 'show').and.callThrough();
      component.close();
      expect(showSpy).toHaveBeenCalled();
      flush();
    }));

    it('should call saveRemoteDataEntry on Save response', fakeAsync(() => {
      component.addRemoteDataEntryButton = true;
      component.theForm.controls['rdeName'].markAsDirty();
      const onHiddenSubject = new Subject<void>();
      spyOn(modalService, 'show').and.callThrough();
      (modalService as any).onHidden = onHiddenSubject.asObservable();
      const saveSpy = spyOn(component, 'saveRemoteDataEntry').and.callFake(() => {});

      component.close();

      component.closeFormRef = { content: { formclosed: true, value: 'Save' } } as any;
      onHiddenSubject.next();

      expect(saveSpy).toHaveBeenCalled();
      flush();
    }));

    it('should reset on Discard response', fakeAsync(() => {
      component.addRemoteDataEntryButton = true;
      component.theForm.controls['rdeName'].markAsDirty();
      const onHiddenSubject = new Subject<void>();
      spyOn(modalService, 'show').and.callThrough();
      (modalService as any).onHidden = onHiddenSubject.asObservable();

      component.close();

      component.closeFormRef = { content: { formclosed: true, value: 'Discard' } } as any;
      onHiddenSubject.next();

      expect(component.addRemoteDataEntryButton).toBeFalse();
      expect(component.theForm.get('rdeName').value).toBe('');
      flush();
    }));

    it('should do nothing when formclosed is false', fakeAsync(() => {
      component.addRemoteDataEntryButton = true;
      component.theForm.controls['rdeName'].markAsDirty();
      const onHiddenSubject = new Subject<void>();
      spyOn(modalService, 'show').and.callThrough();
      (modalService as any).onHidden = onHiddenSubject.asObservable();
      const saveSpy = spyOn(component, 'saveRemoteDataEntry');

      component.close();

      component.closeFormRef = { content: { formclosed: false } } as any;
      onHiddenSubject.next();

      expect(saveSpy).not.toHaveBeenCalled();
      flush();
    }));

    it('should reset addRemoteDataEntryButton when button is true but form is not dirty', () => {
      component.addRemoteDataEntryButton = true;
      // Form is not dirty (pristine)
      component.theForm.get('rdeName').setValue('');
      component.theForm.get('rdeName').markAsPristine();

      component.close();

      expect(component.addRemoteDataEntryButton).toBeFalse();
      expect(component.theForm.get('rdeName').value).toBe('');
    });
  });
});
