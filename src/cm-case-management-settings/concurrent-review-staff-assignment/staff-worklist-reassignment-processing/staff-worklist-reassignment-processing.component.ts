import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, OnDestroy, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import {
  DictTerm,
  HCMService,
  HCMStaffWorkReassign,
  HCMStaffWorkReassignResults,
  HCMStaffWorkReassignReview,
} from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { SubSink } from 'subsink';
import { tap } from 'rxjs/operators';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

@Component({
  selector: 'cm-staff-worklist-reassignment-processing',
  templateUrl: './staff-worklist-reassignment-processing.component.html',
  styleUrls: ['./staff-worklist-reassignment-processing.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
})
export class StaffWorklistReassignmentProcessingComponent
  extends MidasTabComponent<unknown>
  implements OnInit, OnDestroy
{
  @Output() closeRequested = new EventEmitter<void>();

  override theForm: FormGroup;

  reviewerTemplate = { Reviewer: [null] };

  public reassignedReviewsSidebarEnabled: boolean = false;

  private reassignedReviews: HCMStaffWorkReassignReview[] = [];

  private bsModalRef: BsModalRef<DictLookupComponent>;

  private reassignSubSink = new SubSink();

  constructor(
    private fb: FormBuilder,
    modalService: BsModalService,
    private hcmApiService: HCMService,
    private toastService: ToastNotificationService,
    private sidebarCommentsService: SidebarCommentsService,
    private authenticationService: AuthenticationService
  ) {
    super(modalService);
  }

  override ngOnInit(): void {
    this.theForm = this.fb.group({
      StartDate: [null, Validators.required],
      OriginalReviewers: this.fb.array([]),
    });
    this.registerForSidebarReassignedReviews();
  }

  override ngOnDestroy(): void {
    this.sidebarCommentsService.setReassignedReviewsSidebarStatus(false);
    this.reassignSubSink.unsubscribe();
    super.ngOnDestroy();
  }

  get originalReviewersArray(): FormArray {
    return this.theForm.get('OriginalReviewers') as FormArray;
  }

  getOriginalReviewerControls(): AbstractControl[] {
    return this.originalReviewersArray.controls;
  }

  get reassignDisabled(): boolean {
    if (!this.theForm) {
      return true;
    }
    return this.theForm.invalid || this.originalReviewersArray?.length === 0;
  }

  openAddReviewerLookup(): void {
    const modalOptions = Utilities.getModalOptions<DictLookupComponent>(
      {
        dictionary: DictionaryEnum.Employees,
        lookuptitle: null,
        fieldLabelText: 'Original Reviewer',
        selectionMode: 'multiple',
        searchSelectors: ['Code', 'Description'],
        ignoreList: this.originalReviewersArray.controls
          .map((c) => (c.get('Reviewer').value as DictTerm)?.OID)
          .filter((oid): oid is number => oid != null),
        addlParams: { LookupID: '17203' },
      },
      'dictionary-lookup-modal',
      false
    );
    this.bsModalRef = this.modalService.show(DictLookupComponent, modalOptions);

    const finishedSubscriber = this.modalService.onHide.subscribe(() => {
      finishedSubscriber.unsubscribe();
      const selected: DictTerm[] = this.bsModalRef.content?.selectedData ?? [];
      selected.forEach((item) => this.addReviewer(item));
      if (selected.length) {
        this.theForm.markAsDirty();
      }
    });
  }

  selectReviewer(): void {
    this.openReassignedReviewsSidebar();
  }

  removeReviewer(index: number): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Delete reviewer?',
        message: 'Are you sure you want to delete this reviewer?',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Delete', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    modalOptions.ignoreBackdropClick = true;
    const modalRef = this.modalService.show(MessageComponent, modalOptions);
    const sub = this.modalService.onHide.subscribe(() => {
      sub.unsubscribe();
      if (modalRef?.content?.value === 'OK') {
        this.originalReviewersArray.removeAt(index);
        this.theForm.markAsDirty();
      }
    });
  }

  reassign(): void {
    this.theForm.markAllAsTouched();
    if (this.reassignDisabled || this.theForm.invalid) {
      return;
    }

    const startDate = this.theForm.get('StartDate').value as string;
    const request: HCMStaffWorkReassign = {
      StartDate: startDate,
      Reviewers: this.originalReviewersArray.controls
        .map((c) => c.get('Reviewer').value as DictTerm)
        .filter((r): r is DictTerm => !!r)
        .map((Reviewer) => ({ Reviewer })),
    };

    this.hcmApiService.hCMStaffWorkReassignSet(request).subscribe({
      next: (response: HCMStaffWorkReassignResults) => {
        const merged = [...this.reassignedReviews, ...(response?.Reviews ?? [])];
        const seen = new Map<string, HCMStaffWorkReassignReview>();
        for (const review of merged) {
          if (review.Reviewer != null) {
                    seen.set(review.Reviewer, review);
                  }
        }
        this.reassignedReviews = Array.from(seen.values());
        this.originalReviewersArray.clear();
        this.theForm.get('StartDate')?.reset();
        this.theForm.markAsPristine();
        if (!this.reassignedReviewsSidebarEnabled) {
          this.toggleReassignedReviewsSidebar();
        } else {
          this.sidebarCommentsService.setReassignedReviewsDetails({
            title: 'Reassigned Reviews',
            reviews: this.reassignedReviews,
          });
        }
      },
      error: (err) => this.toastService.ErrorToast('Unable to reassign', err?.message ?? 'An error occurred'),
    });
  }

  reassignAndClose(): void {
    this.theForm.markAllAsTouched();
    if (this.reassignDisabled || this.theForm.invalid) {
      return;
    }

    const startDate = this.theForm.get('StartDate').value as string;
    const request: HCMStaffWorkReassign = {
      StartDate: startDate,
      Reviewers: this.originalReviewersArray.controls
        .map((c) => c.get('Reviewer').value as DictTerm)
        .filter((r): r is DictTerm => !!r)
        .map((Reviewer) => ({ Reviewer })),
    };

    this.hcmApiService.hCMStaffWorkReassignSet(request).subscribe({
      next: () => this.closeRequested.emit(),
      error: (err) => this.toastService.ErrorToast('Unable to reassign', err?.message ?? 'An error occurred'),
    });
  }

  toggleReassignedReviewsSidebar(): void {
    if (!this.authenticationService.getSideBarState()) {
      this.authenticationService.setSideBarState(true, false);
    }
    this.sidebarCommentsService.setReassignedReviewsSidebarStatus(!this.reassignedReviewsSidebarEnabled);
  }

  public registerForSidebarReassignedReviews(): void {
    this.reassignSubSink.sink = this.sidebarCommentsService
      .getReassignedReviewsSidebarStatus()
      .pipe(
        tap((status: boolean) => {
          this.reassignedReviewsSidebarEnabled = status;
          if (status) {
            this.sidebarCommentsService.setReassignedReviewsDetails({
              title: 'Reassigned Reviews',
              reviews: this.reassignedReviews,
            });
          }
        })
      )
      .subscribe();
  }

  private openReassignedReviewsSidebar(): void {
    if (this.reassignedReviewsSidebarEnabled) {
      this.sidebarCommentsService.setReassignedReviewsDetails({
        title: 'Reassigned Reviews',
        reviews: this.reassignedReviews,
      });
      return;
    }
    this.toggleReassignedReviewsSidebar();
  }

  private addReviewer(item: DictTerm): void {
    const alreadyAdded = this.originalReviewersArray.controls.some(
      (c) => (c.get('Reviewer').value as DictTerm)?.OID === item.OID
    );
    if (alreadyAdded) {
      return;
    }
    this.originalReviewersArray.push(this.fb.group({ Reviewer: [item] }));
  }
}