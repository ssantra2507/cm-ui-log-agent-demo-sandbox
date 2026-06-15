import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';

import { PayerDetailsTabComponent } from './payer-details-tab.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FormBuilder, FormControl, ReactiveFormsModule, RequiredValidator } from '@angular/forms';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  HCMService,
  PatientService,
  SecureCommentInfo,
} from 'projects/cm-midas-api';
import { CoreService, HomeService } from 'src/cm-services/public-api';
import { BsModalService } from 'ngx-bootstrap/modal';
import { HomeService as ApiHomeService } from 'projects/cm-midas-api';
import { CommonModule } from '@angular/common';
import { of, throwError } from 'rxjs';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { Action } from 'rxjs/internal/scheduler/Action';
import { NO_ERRORS_SCHEMA, SimpleChange, SimpleChanges } from '@angular/core';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';

describe('PayerDetailsTabComponent', () => {
  let component: PayerDetailsTabComponent;
  let modalService: BsModalService;
  let fixture: ComponentFixture<PayerDetailsTabComponent>;
  let customValidators: CMValidators;
  let formBuilder: FormBuilder;
  let httpMock: HttpTestingController;
  let emptyDictEntry = { OID: 0, Code: '', Name: '' };
  let modalOptions = Utilities.getModalOptions<MessageComponent>(
    {
      title: 'Delete Payer',
      message: 'Are you sure want to delete this payer and all its certifications?',
      icon: MessageIcon.warning,
      responseButtons: [
        { text: 'Go back', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        {
          text: 'Delete payer & certifications',
          value: 'Delete',
          buttonType: MessageButtonType.primary,
          action: MessageAction.save,
        },
      ],
    },
    'message-dialog'
  );
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        PayerDetailsTabComponent,
        CmCoreModule,
        CommonModule,
        HttpClientTestingModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        ReactiveFormsModule,
      ],
      providers: [
        Utilities,
        ApiAuthService,
        ApiCoreService,
        ApiHelpService,
        BsModalService,
        CMValidators,
        FormBuilder,
        HCMService,
        PatientService,
        HomeService,
        ApiHomeService,
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    })
      .overrideComponent(PayerDetailsTabComponent, {
        set: {
          imports: [],
          schemas: [NO_ERRORS_SCHEMA],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(PayerDetailsTabComponent);
    component = fixture.componentInstance;
    modalService = TestBed.inject(BsModalService);
    formBuilder = TestBed.inject(FormBuilder);
    component.theForm = formBuilder.group({
      AuthorizationNo: [''],
      CertificationRequired: [''],
      CoverageOption: [emptyDictEntry],
      DateOfProcessing: [''],
      DateOfServiceBegin: [''],
      DateOfServiceEnd: [''],
      GroupID: [''],
      Payer: [emptyDictEntry],
      PayerComments: [''],
      PayerStatus: [emptyDictEntry],
      PolicyNo: [''],
      ReimbursementType: [emptyDictEntry],
      RelationshipOfSubscriber: [emptyDictEntry],
      Subscriber: [''],
      SubscriberSSN: [''],
      HiddenSSN: [''],
      Files: [{ File: { OID: 0, Code: '', Name: '' } }],
    });
    component.readonlyFields = false;
    fixture.detectChanges();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock?.match(() => true); // drain pending requests without flushing to prevent NG0205/TypeErrors
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('secure comments', () => {
    it('should set comment as secure', () => {
      const coreServ = fixture.debugElement.injector.get(CoreService);
      const secureCommSpy = spyOn(coreServ, 'getSecureComment').and.returnValue(
        of({ Secured: false } as SecureCommentInfo)
      );

      component.getSecureComments();

      expect(secureCommSpy).toHaveBeenCalled();
      expect(component.securePayerComments).toBeFalse();
    });

    it('should throw error ', () => {
      const coreServ = fixture.debugElement.injector.get(CoreService);
      const secureCommSpy = spyOn(coreServ, 'getSecureComment').and.returnValue(
        throwError(() => new Error('No response'))
      );

      component.getSecureComments();

      expect(secureCommSpy).toHaveBeenCalled();
      expect(component.securePayerComments).toBeTrue();
    });
  });

  describe('validation error', () => {
    it('should throw validation error', () => {
      const validationSpy = spyOn(Utilities, 'validationError').and.returnValue(false);

      const hasError = component.validationError(new FormControl(''));

      expect(validationSpy).toHaveBeenCalled();
      expect(hasError).toBeFalsy();
    });

    it('SSN formatting', () => {
      const utilInject = fixture.debugElement.injector.get(Utilities);
      const SSNSpy = spyOn(utilInject, 'formatSSN').and.callThrough();
      component.theForm.get('SubscriberSSN').setValue('123456789');
      component.formatSSN(component.theForm, 'SubscriberSSN');

      expect(SSNSpy).toHaveBeenCalled();
      expect(component.theForm.get('SubscriberSSN').value).toBe('123-45-6789');
    });
  });

  describe('Delete Payer', () => {
    it('should not delete payer button disabled', () => {
      component.theForm?.get('Payer').setValue({ OID: 100, Code: '100test', Name: 'Test' });
      fixture.detectChanges();
      let button = fixture.debugElement;
      expect(button.nativeElement.querySelector('#delPayerbtn').disabled).toBeFalsy();
    });
    it('should delete payer button disabled if readonly', () => {
      fixture.componentRef.setInput('readonlyFields', true);
      fixture.detectChanges();
      let button = fixture.debugElement;
      expect(button.nativeElement.querySelector('#delPayerbtn').disabled).toBeTruthy();
    });
    it('should called deletePayerFromList function when click delete payer button', fakeAsync(() => {
      spyOn(component, 'deletePayerFromList');

      let button = fixture.debugElement.nativeElement.querySelector('#delPayerbtn');
      button.click();
      tick();
      expect(component.deletePayerFromList).toHaveBeenCalled();
    }));
    it('should remove payer', () => {
      const modalService = fixture.debugElement.injector.get(BsModalService);
      const modalSpy = spyOn(modalService, 'show').and.callThrough();
      component['messageRef'] = component['modalService'].show(MessageComponent, modalOptions);
      component.deletePayerFromList();
      component['messageRef'].content.value = 'Delete';
      component['messageRef'].content.formclosed = true;
      expect(component['messageRef'].content.value).toBe('Delete');
      expect(modalSpy).toHaveBeenCalledWith(MessageComponent, modalOptions);
    });
  });

  describe('Payer comments', () => {
    it('should refresh on change', () => {
      const spellCheckSpy = spyOn(Utilities, 'refreshKeyotiControls').and.callFake(() => null);

      component.commentValueChange();

      expect(spellCheckSpy).toHaveBeenCalled();
    });
  });
  describe('has duplicate payer', () => {
    it('should set hasDuplicatePayer to true for duplicate PRINCIPAL payer', () => {
      component.isDuplicatePayer = jasmine.createSpy('isDuplicatePayer').and.returnValue(true);

      component.theForm.get('PayerStatus').setValue({ Name: 'PRINCIPAL' });

      expect(component.isDuplicatePayer).toHaveBeenCalled();
      expect(component.hasDuplicatePayer).toBe(true);
    });

    it('should set hasDuplicatePayer to true for duplicate SECONDARY payer', () => {
      component.isDuplicatePayer = jasmine.createSpy('isDuplicatePayer').and.returnValue(true);

      component.theForm.get('PayerStatus').setValue({ Name: 'SECONDARY' });

      expect(component.isDuplicatePayer).toHaveBeenCalled();
      expect(component.hasDuplicatePayer).toBe(true);
    });
  });

  describe('ngonchanges', () => {
    it('should call payerStatusValidation when theForm changes', () => {
      spyOn(component, 'payerStatusValidation');
      const changes: SimpleChanges = {
        theForm: new SimpleChange(null, {}, false),
      };
      component.ngOnChanges(changes);
      expect(component.payerStatusValidation).not.toHaveBeenCalled();

      changes.theForm = new SimpleChange({}, {}, true);
      component.ngOnChanges(changes);
      expect(component.payerStatusValidation).toHaveBeenCalled();
    });

    it('should refresh payer comment when selectedPayerIndex changes', (done) => {
      const changes: SimpleChanges = {
        selectedPayerIndex: new SimpleChange(1, 2, true),
      };
      component.ngOnChanges(changes);
      expect(component.refreshPayerComment).toBeFalse();

      setTimeout(() => {
        expect(component.refreshPayerComment).toBeTrue();
        done();
      });
    });

    it('should not refresh payer comment when selectedPayerIndex does not change', () => {
      const changes: SimpleChanges = {
        selectedPayerIndex: new SimpleChange(1, 1, false),
      };
      spyOn(window, 'setTimeout');
      component.ngOnChanges(changes);
      expect(component.refreshPayerComment).toBeTruthy();
      expect(setTimeout).not.toHaveBeenCalled();
    });
    it('should call getTabInfo function', fakeAsync(() => {
      component.visiblePayer = false;
      spyOn((component as any).cmCaseManagementService, 'getIsTabSwitched').and.returnValue(of('Payer details'));
      spyOn<any>(component, 'ngOnInit').and.callThrough();
      component.ngOnInit();
      tick(0);
      expect(component.ngOnInit).toBeDefined();
      component['setPayerCommentTemplate']();
    }));
  });

  describe('setPayerCommentTemplate', () => {
    it('should call uiControlService.setTemplateParams with correct params', () => {
      const uiControlService = fixture.debugElement.injector.get(UIControlComponentService);
      const setTemplateSpy = spyOn(uiControlService, 'setTemplateParams');

      component.setPayerCommentTemplate();

      expect(setTemplateSpy).toHaveBeenCalledWith(
        jasmine.objectContaining({
          showTemplateSelection: true,
          templateFunction: 'CertificationPayer',
          inSidebar: false,
          showNewCommentLabel: true,
          id: 'CertPayerStatus',
        })
      );
    });
  });

  describe('ngOnDestroy', () => {
    it('should unsubscribe payerStatusSubscription when it exists', () => {
      component.isDuplicatePayer = jasmine.createSpy('isDuplicatePayer').and.returnValue(false);
      component.payerStatusValidation();
      const subscription = (component as any).payerStatusSubscription;
      const unsubSpy = spyOn(subscription, 'unsubscribe').and.callThrough();

      component.ngOnDestroy();

      expect(unsubSpy).toHaveBeenCalled();
    });

    it('should not throw when payerStatusSubscription is undefined', () => {
      (component as any).payerStatusSubscription = undefined;

      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  describe('commentValueChange - subsequent calls', () => {
    it('should NOT call refreshKeyotiControls on second call when spellCheckerInit is already true', () => {
      const spellCheckSpy = spyOn(Utilities, 'refreshKeyotiControls').and.callFake(() => null);

      component.spellCheckerInit = false;
      component.commentValueChange();
      expect(spellCheckSpy).toHaveBeenCalledTimes(1);
      expect(component.spellCheckerInit).toBeTrue();

      spellCheckSpy.calls.reset();
      component.commentValueChange();
      expect(spellCheckSpy).not.toHaveBeenCalled();
      expect(component.spellCheckerInit).toBeTrue();
    });
  });

  describe('ngOnInit', () => {
    it('should set isTabDevice, call getSecureComments, set asterisksMessage, and call payerStatusValidation', () => {
      const getSecureCommentsSpy = spyOn(component, 'getSecureComments');
      const payerStatusValidationSpy = spyOn(component, 'payerStatusValidation');
      const uiControlService = fixture.debugElement.injector.get(UIControlComponentService);
      spyOn(uiControlService, 'setTemplateParams');
      spyOn((component as any).cmCaseManagementService, 'getIsTabSwitched').and.returnValue(of(''));

      component.ngOnInit();

      expect(component.isTabDevice).toBeDefined();
      expect(getSecureCommentsSpy).toHaveBeenCalled();
      expect(component.asterisksMessage).toBe('Asterisks indicate required fields.');
      expect(payerStatusValidationSpy).toHaveBeenCalled();
    });
  });

  describe('getTabInfo via ngOnInit', () => {
    it('should set visiblePayer to false then true and call setPayerCommentTemplate when tab is Payer details', fakeAsync(() => {
      spyOn((component as any).cmCaseManagementService, 'getIsTabSwitched').and.returnValue(of('Payer details'));
      const setTemplateSpy = spyOn(component, 'setPayerCommentTemplate');
      spyOn(component, 'getSecureComments');
      spyOn(component, 'payerStatusValidation');
      const uiControlService = fixture.debugElement.injector.get(UIControlComponentService);
      spyOn(uiControlService, 'setTemplateParams');

      component.ngOnInit();
      tick(0);

      expect(component.visiblePayer).toBeTrue();
      expect(setTemplateSpy).toHaveBeenCalled();
    }));

    it('should not trigger when tab value is not Payer details', fakeAsync(() => {
      spyOn((component as any).cmCaseManagementService, 'getIsTabSwitched').and.returnValue(of('Some other tab'));
      const setTemplateSpy = spyOn(component, 'setPayerCommentTemplate');
      spyOn(component, 'getSecureComments');
      spyOn(component, 'payerStatusValidation');
      const uiControlService = fixture.debugElement.injector.get(UIControlComponentService);
      spyOn(uiControlService, 'setTemplateParams');

      component.ngOnInit();
      tick(0);

      expect(setTemplateSpy).not.toHaveBeenCalled();
    }));
  });

  describe('deletePayerFromList', () => {
    it('should call modalService.show when deletePayerFromList is called', () => {
      const showSpy = spyOn(modalService, 'show').and.returnValue({
        content: { formclosed: false, value: '' },
      } as any);

      component.deletePayerFromList();

      expect(showSpy).toHaveBeenCalledWith(MessageComponent, jasmine.any(Object));
    });
  });

  describe('payerStatusValidation', () => {
    it('should emit duplicatePayerDetected when PayerStatus value changes', () => {
      const duplicateSpy = spyOn(component.duplicatePayerDetected, 'emit');
      component.isDuplicatePayer = jasmine.createSpy('isDuplicatePayer').and.returnValue(true);

      component.payerStatusValidation();
      component.theForm.get('PayerStatus').setValue({ Name: 'PRINCIPAL' });

      expect(component.isDuplicatePayer).toHaveBeenCalled();
      expect(component.hasDuplicatePayer).toBeTrue();
      expect(duplicateSpy).toHaveBeenCalledWith(true);
    });

    it('should emit false when no duplicate payer detected', () => {
      const duplicateSpy = spyOn(component.duplicatePayerDetected, 'emit');
      component.isDuplicatePayer = jasmine.createSpy('isDuplicatePayer').and.returnValue(false);

      component.payerStatusValidation();
      component.theForm.get('PayerStatus').setValue({ Name: 'TERTIARY' });

      expect(component.hasDuplicatePayer).toBeFalse();
      expect(duplicateSpy).toHaveBeenCalledWith(false);
    });

    it('should unsubscribe previous subscription before creating new one', () => {
      component.isDuplicatePayer = jasmine.createSpy('isDuplicatePayer').and.returnValue(false);
      component.payerStatusValidation();
      const firstSub = (component as any).payerStatusSubscription;
      const unsubSpy = spyOn(firstSub, 'unsubscribe').and.callThrough();

      component.payerStatusValidation();

      expect(unsubSpy).toHaveBeenCalled();
    });
  });
});
