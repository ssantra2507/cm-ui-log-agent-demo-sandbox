import { ChangeDetectorRef, Component, HostListener, OnDestroy, OnInit, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { AfterViewChecked } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Subscription } from 'rxjs';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { RdeService } from 'src/cm-services/core/rde.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { AuthenticationService, LogoutReason, PatientService } from 'src/cm-services/public-api';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import {
  FormPreviewFormComponent,
  PreviewLoadFailure,
} from '../form-preview-form/form-preview-form.component';

/**
 * Shell for the standalone (unauthenticated, WinForms-embedded) form definition preview route.
 *
 * Owns only what is specific to that shell: the RDE header/footer coupling, the session timeout
 * screen, the sidebar state, `logout()` on an unusable URL, and the close/save plumbing the RDE
 * footer drives. The form itself is rendered by `cm-form-preview-form`, which is shared with the
 * in-app Form Definition preview modal.
 */
@Component({
  standalone: false,
  selector: 'lib-cm-form-preview',
  templateUrl: './form-preview.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['../../../cm-focus/focus-entry/focus-entry.component.scss', './form-preview.component.scss'],
})
export class FormPreviewComponent extends CleanUpComponent implements OnInit, OnDestroy, AfterViewChecked {
  /** The shared renderer, used to delegate save / dirty checks from the RDE footer */
  @ViewChild(FormPreviewFormComponent) public previewForm: FormPreviewFormComponent;
  /** Form OID */
  public formOID = null as number;
  /** modal reference for Close Form message */
  public closeFormRef: BsModalRef;
  /** flag for redirecting user upon save success */
  public redirectOnSaveSuccess = false;
  /** route for redirecting users when applicable */
  public returnRoute = '/login';
  /** Logout Reason enum */
  public LogoutReason = LogoutReason;
  /** saveForm Subscription */
  private saveFormSubscription: Subscription;
  /** closeForm Subscription */
  private closeFormSubscription: Subscription;
  /** toggleFormComplete Subscription */
  private toggleFormCompleteSubscription: Subscription;

  /** used to remove lock on browser close */
  @HostListener('window:pagehide') public pagehideHandler(): void {
    this.authenticationService.logout();
  }

  /**
   * Creates an instance of Focus (Unauthenticated) Form Entry component.
   * @param route - ActivatedRoute - Used to navigate
   * @param router - Router
   * @param rdeService - RdeService used for REST calls and core functionality
   * @param authenticationService is the instance of AuthenticationService
   * @param patientService - PatientService used for setting a patient in context and gathering patient data
   * @param modalService is the service that manages modal windows
   * @param rulesService is the instance of Rules Service
   * @param changeDetectorRef is the change detector
   * @param toastService is the toast notification service
   */
  constructor(
    public route: ActivatedRoute,
    public router: Router,
    public rdeService: RdeService,
    private authenticationService: AuthenticationService,
    public patientService: PatientService,
    public modalService: BsModalService,
    private rulesService: RulesService,
    protected changeDetectorRef: ChangeDetectorRef,
    protected toastService: ToastNotificationService
  ) {
    super();
    this.rdeService.isReady.next(false);
    // app-footer-rde events
    this.closeFormSubscription = this.rdeService.closeForm.subscribe(() => {
      this.closeForm();
    });
    this.saveFormSubscription = this.rdeService.saveForm.subscribe(() => {
      this.previewForm?.saveForm();
    });
    this.toggleFormCompleteSubscription = this.rdeService.toggleFormComplete.subscribe(() => {
      this.toggleFormComplete();
    });
  }

  /** Initialization */
  public ngOnInit(): void {
    this.rulesService.setValidationDisplayStatus(false);
    this.rulesService.setclikedsaveformStatus(false);
    // Remove side bar to allow CSS to render properly
    this.authenticationService.setSideBarState(false, false);
    // Flag appropriate app-footer-rde buttons
    this.rdeService.displayCloseFormModal = true;
    this.rdeService.formEntry = true;
    this.rdeService.formCompleted = false;
    this.rdeService.formPreviewMode = true;

    // Get Form OID
    this.formOID = Number(this.route.snapshot.paramMap.get('FormOID'));

    // Form OID Required
    if (!this.formOID) {
      console.log('Check Focus ID in URL: May be required');
      this.authenticationService.logout(LogoutReason.Manual);
    }
  }

  /** destroy */
  public override ngOnDestroy(): void {
    this.rdeService.cleanupHeader();

    /** Destroy app-footer subscriptions */
    this.saveFormSubscription.unsubscribe();
    this.closeFormSubscription.unsubscribe();
    this.toggleFormCompleteSubscription.unsubscribe();
    super.ngOnDestroy();
  }

  /** Used by DOM to close any open modals when timeout expires
   * @returns timeout boolean
   */
  public checkTimeout(): boolean {
    if (this.rdeService.timeoutExpired) {
      for (let i = 1; i <= this.modalService.getModalsCount(); i++) {
        this.modalService.hide(i);
      }
      return true;
    }
    return false;
  }

  /** The 'Form complete' toggle only applies to Focus forms.
   * @param formType - resolved form type
   */
  public onFormType(formType: string): void {
    if (formType !== 'Focus') {
      this.rdeService.hideFormCompleteToggle = true;
    }
  }

  /** The renderer has the definition's basic info, so the RDE header/footer can render. */
  public onPreviewReady(): void {
    this.rdeService.isReady.next(true);
  }

  /**
   * The renderer could not load. On the standalone route an unreadable definition is unrecoverable
   * (there is no host screen to fall back to), so the basic-info failure keeps the historical
   * logout; the two later stages, which previously failed silently, now surface a toast.
   * @param failure - which stage failed and the copy to show
   */
  public onPreviewLoadFailed(failure: PreviewLoadFailure): void {
    if (failure.stage === 'basicInfo') {
      console.log('Check Focus ID in URL: May be invalid');
      this.authenticationService.logout(LogoutReason.Manual);
      return;
    }
    this.toastService.genericToast(failure.message, failure.detail, 'error');
  }

  /** Closes Form - Save | Discard | Cancel popup, if applicable
   * (DEACTIVATED FOR FORM PREVIEW) */
  public closeForm(): void {
    // 'CLOSE' BUTTON ACTIVE
    if (this.rdeService.displayCloseFormModal) {
      // 'CLOSE' - FORM HAS BEEN UPDATED
      if (this.previewForm?.isDirty()) {
        const modalOptions = Utilities.getModalOptions<MessageComponent>(
          {
            title: 'Unsaved Changes',
            message: 'Would you like to save your latest changes before closing this form?',
            icon: MessageIcon.warning,
            responseButtons: [
              { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
              {
                text: 'Discard Changes',
                value: 'Discard',
                buttonType: MessageButtonType.secondary,
                action: MessageAction.save,
              },
              {
                text: 'Save Changes',
                value: 'Save',
                buttonType: MessageButtonType.primary,
                action: MessageAction.save,
              },
            ],
          },
          'message-dialog'
        );
        this.closeFormRef = this.modalService.show(MessageComponent, modalOptions);

        const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
          if (this.closeFormRef.content.formclosed) {
            finishedSubscriber.unsubscribe();
            if (this.closeFormRef.content.value === 'Save') {
              // qualify for redirection
              this.redirectOnSaveSuccess = true;
              this.previewForm?.saveForm();
            }
            if (this.closeFormRef.content.value === 'Discard') {
              this.router.navigate([this.returnRoute]);
            }
          }
        });
      } else {
        // 'CLOSE' - FORM HAS NOT BEEN UPDATED
        this.router.navigate([this.returnRoute]);
      }
    } else {
      // 'DONE' BUTTON ACTIVE (previously saved, not dirty)
      this.authenticationService.logout(LogoutReason.Manual);
    }
  }

  /** Toggles Form Completed */
  public toggleFormComplete(): void {
    this.rdeService.formCompleted = !this.rdeService.formCompleted;
    this.rdeService.displayCloseFormModal = true;
  }

  /**
   * Navigates user to the Return Route
   */
  public navigateToReturnRoute(): void {
    if (!this.authenticationService.showSwitchSitesMenu) {
      this.router.navigate([this.returnRoute], { queryParams: { menu: 0 } });
    } else {
      this.router.navigate([this.returnRoute]);
    }
  }

  /**
   * After View Checked lifecycle event
   */
  public ngAfterViewChecked(): void {
    if (this.changeDetectorRef) {
      this.changeDetectorRef.detectChanges();
    }
  }
}
