import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UserFieldsDefinitionComponent } from './user-fields-definition.component';
import { AccessLogAction, EncounterService, FocusService } from 'projects/cm-midas-api';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { HelpService } from 'src/cm-help/service/help.service';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { ToastrModule, ToastrService } from 'ngx-toastr';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HomeService as ApiHomeService,
  FocusService as ApiFocusService,
  HelpService as ApiHelpService,
} from 'projects/cm-midas-api';
import { UserFieldDefinitionService } from 'src/cm-services/user-field-definition/user-field-definition.service';
import { of } from 'rxjs';
import { AccessLogService } from 'src/cm-services/public-api';
import { ReactiveFormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

describe('UserFieldsDefinitionComponent', () => {
  let component: UserFieldsDefinitionComponent;
  let fixture: ComponentFixture<UserFieldsDefinitionComponent>;
  let userFieldDefinitionService: UserFieldDefinitionService;
  let helpService: HelpService;
  let modalRef: BsModalRef;
  let accessLogService: AccessLogService;
  let toastr: ToastrService;
  let toastService: ToastNotificationService;

  const userFieldItemsMock = {
    UserFieldItems: [
      { Name: 'RISK MANAGEMENT USER FIELDS', OID: 102, StandardFileNumber: 19011 },
      { Name: 'EMPLOYEE HEALTH USER FIELDS', OID: 103, StandardFileNumber: 19012 },
    ],
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [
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
        ReactiveFormsModule,
      ],
      declarations: [UserFieldsDefinitionComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        FocusService,
        ApiHomeService,
        ApiCoreService,
        ApiAuthService,
        ApiFocusService,
        HelpService,
        BsModalRef,
        PositioningService,
        BsModalService,
        ApiHelpService,
        ComponentLoaderFactory,
        EncounterService,
      ],
    });
    userFieldDefinitionService = TestBed.inject(UserFieldDefinitionService);
    accessLogService = TestBed.inject(AccessLogService);
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(UserFieldsDefinitionComponent);
    component = fixture.componentInstance;
    helpService = TestBed.inject(HelpService);
    toastr = TestBed.inject(ToastrService);
    toastService = TestBed.inject(ToastNotificationService);
    modalRef = TestBed.inject(BsModalRef);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should call getUserFieldDefinitionList', () => {
      const spy = spyOn(userFieldDefinitionService, 'getUserFieldDefinitionList').and.returnValue(of(userFieldItemsMock));
      component.ngOnInit();
      expect(spy).toHaveBeenCalled();
    });

    it('should sort and assign user field items and select first', () => {
      spyOn(userFieldDefinitionService, 'getUserFieldDefinitionList').and.returnValue(of(userFieldItemsMock));
      component.ngOnInit();

      expect(component.userFieldItems.length).toBe(2);
      // Sorted alphabetically
      expect(component.userFieldItems[0].Name).toBe('EMPLOYEE HEALTH USER FIELDS');
      expect(component.selectedUFD).toBe(103);
      expect(component.selectedUFDName).toBe('EMPLOYEE HEALTH USER FIELDS');
      expect(component.isDataLoaded).toBeTrue();
    });
  });

  describe('submitUFD', () => {
    beforeEach(() => {
      spyOn(component, 'accessLogAdd').and.callFake(() => {});
    });

    it('should call accessLogAdd', () => {
      component.submitUFD();
      expect(component.accessLogAdd).toHaveBeenCalled();
    });

    it('should show error toast when selectedUFD is null', () => {
      const toastSpy = spyOn(toastService, 'genericToast');
      component.selectedUFD = null;
      component.submitUFD();
      expect(toastSpy).toHaveBeenCalledWith('Please select a User Field Definition', '', 'error');
    });

    it('should show error toast when selectedUFD is undefined', () => {
      const toastSpy = spyOn(toastService, 'genericToast');
      component.selectedUFD = undefined;
      component.submitUFD();
      expect(toastSpy).toHaveBeenCalledWith('Please select a User Field Definition', '', 'error');
    });

    it('should not show error toast when selectedUFD is 0', () => {
      const toastSpy = spyOn(toastService, 'genericToast');
      component.selectedUFD = 0;
      component.userFieldItems = userFieldItemsMock.UserFieldItems as any;
      component.selectedUFDName = 'RISK MANAGEMENT USER FIELDS';
      const navSpy = spyOn(component.nv, 'navigate');
      const closeSpy = spyOn(component, 'close');

      component.submitUFD();

      expect(toastSpy).not.toHaveBeenCalled();
    });

    it('should navigate and close when selectedUFD is valid', () => {
      component.userFieldItems = userFieldItemsMock.UserFieldItems as any;
      component.selectedUFDName = 'RISK MANAGEMENT USER FIELDS';
      component.selectedUFD = 102;
      const navSpy = spyOn(component.nv, 'navigate');
      const closeSpy = spyOn(component, 'close');

      component.submitUFD();

      expect(navSpy).toHaveBeenCalled();
      expect(closeSpy).toHaveBeenCalled();
    });
  });

  describe('accessLogAdd', () => {
    it('should call addAuditLog and set accessLogID', () => {
      const addAuditLogSpy = spyOn(accessLogService, 'addAuditLog').and.returnValue(of(42));
      component.functioncode = 'UFD' as any;

      component.accessLogAdd(AccessLogAction.Access, {} as any);

      expect(addAuditLogSpy).toHaveBeenCalled();
      expect(component.accessLogID).toBe(42);
    });
  });

  describe('close', () => {
    it('should hide modal and clear toasts', () => {
      component.modalRef = new BsModalRef();
      const hideSpy = spyOn(component.modalRef, 'hide').and.callThrough();
      (toastr as any).toasts = [];

      component.close();

      expect(hideSpy).toHaveBeenCalled();
    });

    it('should clear existing toasts on close', () => {
      component.modalRef = new BsModalRef();
      spyOn(component.modalRef, 'hide').and.callThrough();
      const clearSpy = spyOn(toastr, 'clear');
      (toastr as any).toasts = [{ toastId: 1 }, { toastId: 2 }];

      component.close();

      expect(clearSpy).toHaveBeenCalledTimes(2);
    });
  });

  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument', () => {
      const helpSpy = spyOn(helpService, 'loadHelpDocument').and.callFake(() => null);
      component.loadHelpDocument();
      expect(helpSpy).toHaveBeenCalledWith('');
    });
  });
});
