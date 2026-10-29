import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { BehaviorSubject, Subject } from 'rxjs';
import { RdeService } from 'src/cm-services/core/rde.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { AuthenticationService, LogoutReason, PatientService } from 'src/cm-services/public-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { PreviewLoadFailure } from '../form-preview-form/form-preview-form.component';
import { FormPreviewComponent } from './form-preview.component';

/**
 * The renderer this shell hosts is covered separately, in
 * `../form-preview-form/form-preview-form.component.spec.ts`. Everything the shell used to own and no
 * longer does — the header strip's form and validators, the three load requests, the trial save, the
 * Qualifying Criteria / Attachments dialogs, Help — moved there with the component, so the
 * expectations for them did too. What is left here is the standalone route's own concerns: the RDE
 * header/footer coupling, the session timeout screen, the sidebar state, `logout()` on an unusable
 * URL, and the close plumbing the RDE footer drives.
 */
describe('FormPreviewComponent', () => {
  let component: FormPreviewComponent;
  let fixture: ComponentFixture<FormPreviewComponent>;
  let rdeService: any;
  let authenticationService: jasmine.SpyObj<AuthenticationService>;
  let rulesService: jasmine.SpyObj<RulesService>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let router: jasmine.SpyObj<Router>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let changeDetectorRef: jasmine.SpyObj<ChangeDetectorRef>;

  /** the renderer's public surface, as the shell uses it */
  let previewForm: { saveForm: jasmine.Spy; isDirty: jasmine.Spy };

  // Create fresh subjects per test to avoid cross-test leaking
  let mockCloseForm: Subject<void>;
  let mockSaveForm: Subject<void>;
  let mockToggleFormComplete: Subject<void>;

  beforeEach(async () => {
    mockCloseForm = new Subject<void>();
    mockSaveForm = new Subject<void>();
    mockToggleFormComplete = new Subject<void>();

    rdeService = {
      isReady: new BehaviorSubject<boolean>(false),
      closeForm: mockCloseForm,
      saveForm: mockSaveForm,
      toggleFormComplete: mockToggleFormComplete,
      displayCloseFormModal: true,
      formEntry: false,
      formCompleted: false,
      formPreviewMode: false,
      timeoutExpired: false,
      hideFormCompleteToggle: false,
      cleanupHeader: jasmine.createSpy('cleanupHeader'),
      startTimeout: jasmine.createSpy('startTimeout'),
      stopTimeout: jasmine.createSpy('stopTimeout'),
      toggleTimeoutCheck: jasmine.createSpy('toggleTimeoutCheck'),
    };

    authenticationService = jasmine.createSpyObj('AuthenticationService', ['logout', 'setSideBarState'], {
      showSwitchSitesMenu: true,
    });

    rulesService = jasmine.createSpyObj('RulesService', ['setValidationDisplayStatus', 'setclikedsaveformStatus']);
    modalService = jasmine.createSpyObj('BsModalService', ['show', 'hide', 'getModalsCount'], {
      onHidden: new Subject<void>(),
    });
    router = jasmine.createSpyObj('Router', ['navigate']);
    toastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
    changeDetectorRef = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges']);

    await TestBed.configureTestingModule({
      declarations: [FormPreviewComponent],
      imports: [ReactiveFormsModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ FormOID: '100' }) } },
        },
        { provide: Router, useValue: router },
        { provide: RdeService, useValue: rdeService },
        { provide: AuthenticationService, useValue: authenticationService },
        { provide: PatientService, useValue: jasmine.createSpyObj('PatientService', ['setPatient']) },
        { provide: ToastrService, useValue: jasmine.createSpyObj('ToastrService', ['error']) },
        { provide: BsModalService, useValue: modalService },
        { provide: RulesService, useValue: rulesService },
        { provide: ChangeDetectorRef, useValue: changeDetectorRef },
        { provide: ToastNotificationService, useValue: toastService },
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FormPreviewComponent);
    component = fixture.componentInstance;
    // `NO_ERRORS_SCHEMA` leaves `cm-form-preview-form` unresolved, so the `@ViewChild` is never
    // populated. The shell only ever asks the renderer two things, so stand in for both.
    previewForm = {
      saveForm: jasmine.createSpy('saveForm'),
      isDirty: jasmine.createSpy('isDirty').and.returnValue(false),
    };
    component.previewForm = previewForm as any;
  });

  afterEach(() => {
    // Complete subjects to clean up subscriptions
    mockCloseForm.complete();
    mockSaveForm.complete();
    mockToggleFormComplete.complete();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should set isReady to false in constructor', () => {
    expect(rdeService.isReady.value).toBeFalse();
  });

  it('should subscribe to rdeService.closeForm in constructor', () => {
    const closeFormSpy = spyOn(component, 'closeForm');
    mockCloseForm.next();
    expect(closeFormSpy).toHaveBeenCalled();
  });

  it('should delegate the RDE footer Save to the renderer', () => {
    mockSaveForm.next();
    expect(previewForm.saveForm).toHaveBeenCalled();
  });

  it('should subscribe to rdeService.toggleFormComplete in constructor', () => {
    const spy = spyOn(component, 'toggleFormComplete');
    mockToggleFormComplete.next();
    expect(spy).toHaveBeenCalled();
  });

  describe('pagehideHandler', () => {
    it('should call logout on pagehide', () => {
      component.pagehideHandler();
      expect(authenticationService.logout).toHaveBeenCalled();
    });
  });

  describe('ngOnInit', () => {
    it('should set default properties', () => {
      component.ngOnInit();

      expect(rulesService.setValidationDisplayStatus).toHaveBeenCalledWith(false);
      expect(rulesService.setclikedsaveformStatus).toHaveBeenCalledWith(false);
      expect(authenticationService.setSideBarState).toHaveBeenCalledWith(false, false);
      expect(rdeService.displayCloseFormModal).toBeTrue();
      expect(rdeService.formEntry).toBeTrue();
      expect(rdeService.formCompleted).toBeFalse();
      expect(rdeService.formPreviewMode).toBeTrue();
    });

    it('should parse FormOID from route params', () => {
      component.ngOnInit();
      expect(component.formOID).toBe(100);
    });

    it('should logout when formOID is 0 (falsy)', () => {
      const logSpy = spyOn(console, 'log');
      (component.route as any) = { snapshot: { paramMap: convertToParamMap({ FormOID: '0' }) } };

      component.ngOnInit();

      expect(logSpy).toHaveBeenCalledWith('Check Focus ID in URL: May be required');
      expect(authenticationService.logout).toHaveBeenCalledWith(LogoutReason.Manual);
    });
  });

  describe('ngOnDestroy', () => {
    it('should cleanup header', () => {
      component.ngOnDestroy();
      expect(rdeService.cleanupHeader).toHaveBeenCalled();
    });

    it('should unsubscribe from all subscriptions', () => {
      const saveSpy = spyOn((component as any).saveFormSubscription, 'unsubscribe');
      const closeSpy = spyOn((component as any).closeFormSubscription, 'unsubscribe');
      const toggleSpy = spyOn((component as any).toggleFormCompleteSubscription, 'unsubscribe');

      component.ngOnDestroy();

      expect(saveSpy).toHaveBeenCalled();
      expect(closeSpy).toHaveBeenCalled();
      expect(toggleSpy).toHaveBeenCalled();
    });
  });

  describe('checkTimeout', () => {
    it('should return false when timeout not expired', () => {
      rdeService.timeoutExpired = false;
      expect(component.checkTimeout()).toBeFalse();
    });

    it('should return true and close modals when timeout expired', () => {
      rdeService.timeoutExpired = true;
      modalService.getModalsCount.and.returnValue(3);

      expect(component.checkTimeout()).toBeTrue();
      expect(modalService.hide).toHaveBeenCalledTimes(3);
    });

    it('should not call hide when no modals are open', () => {
      rdeService.timeoutExpired = true;
      modalService.getModalsCount.and.returnValue(0);

      component.checkTimeout();
      expect(modalService.hide).not.toHaveBeenCalled();
    });
  });

  describe('onFormType', () => {
    it('should hide the Form complete toggle for non-Focus forms', () => {
      component.onFormType('RDE');
      expect(rdeService.hideFormCompleteToggle).toBeTrue();
    });

    it('should leave the Form complete toggle alone for Focus forms', () => {
      component.onFormType('Focus');
      expect(rdeService.hideFormCompleteToggle).toBeFalse();
    });
  });

  describe('onPreviewReady', () => {
    it('should flag the RDE header/footer as ready', () => {
      component.onPreviewReady();
      expect(rdeService.isReady.value).toBeTrue();
    });
  });

  describe('onPreviewLoadFailed', () => {
    it('should logout when the definition itself could not be read', () => {
      const logSpy = spyOn(console, 'log');

      component.onPreviewLoadFailed({ stage: 'basicInfo', message: 'm', detail: 'd' } as PreviewLoadFailure);

      expect(logSpy).toHaveBeenCalledWith('Check Focus ID in URL: May be invalid');
      expect(authenticationService.logout).toHaveBeenCalledWith(LogoutReason.Manual);
      expect(toastService.genericToast).not.toHaveBeenCalled();
    });

    it('should toast the later stages rather than logging out', () => {
      component.onPreviewLoadFailed({ stage: 'init', message: 'm', detail: 'd' } as PreviewLoadFailure);

      expect(toastService.genericToast).toHaveBeenCalledWith('m', 'd', 'error');
      expect(authenticationService.logout).not.toHaveBeenCalled();
    });

    it('should toast a failed Get', () => {
      component.onPreviewLoadFailed({ stage: 'get', message: 'm', detail: 'd' } as PreviewLoadFailure);
      expect(toastService.genericToast).toHaveBeenCalledWith('m', 'd', 'error');
    });
  });

  describe('closeForm', () => {
    it('should navigate to returnRoute when the renderer reports no edits', () => {
      rdeService.displayCloseFormModal = true;
      previewForm.isDirty.and.returnValue(false);
      component.returnRoute = '/login';

      component.closeForm();

      expect(router.navigate).toHaveBeenCalledWith(['/login']);
    });

    it('should logout when displayCloseFormModal is false', () => {
      rdeService.displayCloseFormModal = false;

      component.closeForm();

      expect(authenticationService.logout).toHaveBeenCalledWith(LogoutReason.Manual);
    });

    it('should show unsaved changes modal when the renderer reports edits', () => {
      rdeService.displayCloseFormModal = true;
      previewForm.isDirty.and.returnValue(true);

      component.closeForm();

      expect(modalService.show).toHaveBeenCalled();
    });

    it('should save and redirect on Save action from modal', fakeAsync(() => {
      rdeService.displayCloseFormModal = true;
      previewForm.isDirty.and.returnValue(true);
      const mockModalRef = { content: { formclosed: true, value: 'Save' } } as BsModalRef;
      modalService.show.and.returnValue(mockModalRef);

      component.closeForm();
      (modalService.onHidden as Subject<void>).next();
      tick();

      expect(component.redirectOnSaveSuccess).toBeTrue();
      expect(previewForm.saveForm).toHaveBeenCalled();
    }));

    it('should navigate on Discard action from modal', fakeAsync(() => {
      rdeService.displayCloseFormModal = true;
      previewForm.isDirty.and.returnValue(true);
      component.returnRoute = '/test-route';
      const mockModalRef = { content: { formclosed: true, value: 'Discard' } } as BsModalRef;
      modalService.show.and.returnValue(mockModalRef);

      component.closeForm();
      (modalService.onHidden as Subject<void>).next();
      tick();

      expect(router.navigate).toHaveBeenCalledWith(['/test-route']);
    }));

    it('should neither save nor navigate for Cancel', fakeAsync(() => {
      rdeService.displayCloseFormModal = true;
      previewForm.isDirty.and.returnValue(true);
      const mockModalRef = { content: { formclosed: true, value: 'Cancel' } } as BsModalRef;
      modalService.show.and.returnValue(mockModalRef);

      component.closeForm();
      (modalService.onHidden as Subject<void>).next();
      tick();

      expect(router.navigate).not.toHaveBeenCalled();
      expect(previewForm.saveForm).not.toHaveBeenCalled();
    }));

    it('should not act while formclosed is false', fakeAsync(() => {
      rdeService.displayCloseFormModal = true;
      previewForm.isDirty.and.returnValue(true);
      const mockModalRef = { content: { formclosed: false, value: 'Save' } } as BsModalRef;
      modalService.show.and.returnValue(mockModalRef);

      component.closeForm();
      (modalService.onHidden as Subject<void>).next();
      tick();

      expect(component.redirectOnSaveSuccess).toBeFalse();
    }));
  });

  describe('toggleFormComplete', () => {
    it('should toggle formCompleted', () => {
      rdeService.formCompleted = true;
      component.toggleFormComplete();
      expect(rdeService.formCompleted).toBeFalse();
    });

    it('should set displayCloseFormModal to true', () => {
      rdeService.displayCloseFormModal = false;
      component.toggleFormComplete();
      expect(rdeService.displayCloseFormModal).toBeTrue();
    });
  });

  describe('navigateToReturnRoute', () => {
    it('should navigate with menu=0 query param when showSwitchSitesMenu is false', () => {
      // showSwitchSitesMenu defaults to true via spy properties; override via the private ref
      (component as any).authenticationService = { ...authenticationService, showSwitchSitesMenu: false };
      (component as any).router = router;
      component.returnRoute = '/test';

      component.navigateToReturnRoute();

      expect(router.navigate).toHaveBeenCalledWith(['/test'], { queryParams: { menu: 0 } });
    });

    it('should navigate without query params when showSwitchSitesMenu is true', () => {
      (component as any).authenticationService = { ...authenticationService, showSwitchSitesMenu: true };
      (component as any).router = router;
      component.returnRoute = '/test';

      component.navigateToReturnRoute();

      expect(router.navigate).toHaveBeenCalledWith(['/test']);
    });
  });

  describe('ngAfterViewChecked', () => {
    it('should call detectChanges when changeDetectorRef exists', () => {
      const cdRef = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges']);
      (component as any).changeDetectorRef = cdRef;

      component.ngAfterViewChecked();

      expect(cdRef.detectChanges).toHaveBeenCalled();
    });

    it('should not throw when changeDetectorRef is null', () => {
      (component as any).changeDetectorRef = null;
      expect(() => component.ngAfterViewChecked()).not.toThrow();
    });
  });
});
