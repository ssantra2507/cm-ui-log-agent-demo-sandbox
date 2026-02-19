import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, HostListener, Input, OnDestroy, OnInit, Output } from '@angular/core';
import { isIOSDevice, Utilities } from 'src/cm-core/classes/utilities';
import { AbstractControl, FormGroup } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { DictFilter, Dictionary } from 'projects/cm-midas-api';
import { PatientService } from 'src/cm-services/public-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CommonModule } from '@angular/common';
import { delay, filter, tap } from 'rxjs/operators';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { SubSink } from 'subsink';
import { Subscription } from 'rxjs';
@Component({
  selector: 'cm-app-concurrent-referral',
  standalone: true,
  templateUrl: './concurrent-referral.component.html',
  styleUrl: './concurrent-referral.component.scss',
  imports: [CmCoreModule, CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ConcurrentReferralComponent implements OnInit, OnDestroy {
  @Input() referralForm: FormGroup;
  @Input() disableFields: boolean;
  @Input() isInquiry: boolean;
  @Output() formValueChange = new EventEmitter<{ fieldname: string; value: string }>();
  private patientData;
  public reviewDateBeforeCareDate: boolean = false;
  public isPortrait: boolean = false;
  DispositionSub: Subscription;
  public visibleReferral: boolean = true;
  protected subSink = new SubSink();
  constructor(
    private utilities: Utilities,
    private uiControlService: UIControlComponentService,
    private cmValidators: CMValidators,
    private patientService: PatientService,
    private cmCaseManagementService: CmCaseManagementService
  ) {}

  ngOnInit() {
    this.setReferralCommentTemplate();
    this.capturePotrait();
    let dispositionValue: string = '';
    this.DispositionSub = this.referralForm?.get('HCMDisposition')?.valueChanges.subscribe((resp) => {
      if (resp && this.referralForm.dirty && resp !== dispositionValue) {
        dispositionValue = resp;
        this.CalculateElapsedTime('Disposition');
      }
    });
    this.loadForm('DispositionDate');
    this.loadForm('DispositionTime');
    this.getTabInfo();
  }

  private loadForm(fieldName: string = ''): void {
    let previousValue = this.referralForm.get(fieldName)?.value;
    let field = '';
    this.subSink.sink = this.referralForm.get(fieldName).valueChanges.subscribe((currValue) => {
      if (currValue !== previousValue) {
        field = fieldName === 'DispositionTime' ? 'HCMCONCURRENTREVIEWS:DispositionDate/Time' : fieldName;
        currValue = this.referralForm.get('DispositionDate').value || this.referralForm.get('DispositionTime').value;
        this.formValueChange.emit({ fieldname: field , value: currValue });
        previousValue = currValue;
      }
    });
  }

  public checkSpelling(): void {
    Utilities.refreshKeyotiControls();
  }
  public validationError(validate: AbstractControl): string | boolean {
    return Utilities.validationError(validate);
  }
  public CalculateElapsedTime(field: string = ''): void {
    // eslint-disable-next-line @typescript-eslint/dot-notation
    this.referralForm?.controls['DispositionDate']?.updateValueAndValidity();
    // eslint-disable-next-line @typescript-eslint/dot-notation
    this.referralForm?.controls['DispositionTime']?.updateValueAndValidity();
    // eslint-disable-next-line @typescript-eslint/dot-notation
    this.referralForm?.controls['DateToPA']?.updateValueAndValidity();
    // eslint-disable-next-line @typescript-eslint/dot-notation
    this.referralForm?.controls['PATime']?.updateValueAndValidity();

    const paDate = this.referralForm?.get('DateToPA')?.value;
    const paTime = this.referralForm?.get('PATime')?.value;
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    const dispoDate = this.referralForm?.get('DispositionDate')?.value;
    const dispoTime = this.referralForm?.get('DispositionTime')?.value;
    const dispositionField = this.referralForm?.get('HCMDisposition')?.value?.Name;
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    paDate
      ? this.checkReviewDate()
      : (this.setFieldData('DispositionDate', ''),
        this.setFieldData('DispositionTime', ''),
        this.setFieldData('ElapsedTimePAToDspositn', '0:00'));
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    paTime ? '' : this.setFieldData('ElapsedTimePAToDspositn', '0:00');
    if (!paDate || !paTime) {
      this.setFieldData('ElapsedTimePAToDspositn', '0:00');
      this.setFieldData('PAToDispositionElapsedNumber', 0);
      return;
    }

    const paDateTime = this.combineDateAndTime(paDate, paTime);
    const now = new Date();
    const dispoDateTime = dispoDate && dispoTime ? this.combineDateAndTime(dispoDate, dispoTime) : now;

    if (paDateTime > dispoDateTime) {
      this.setFieldData('ElapsedTimePAToDspositn', '0:00');
      this.setFieldData('PAToDispositionElapsedNumber', 0);
    } else {
      const diffMs = dispoDateTime.getTime() - paDateTime.getTime();
      const totalMinutes = Math.floor(diffMs / 60000);
      const hours = Math.floor(totalMinutes / 60);
      const minutes = totalMinutes % 60;
      const elapsedStr = `${hours}:${minutes.toString().padStart(2, '0')}`;
      this.setFieldData('ElapsedTimePAToDspositn', elapsedStr);
      this.setFieldData('PAToDispositionElapsedNumber', hours);
    }

    if (dispositionField && field === 'Disposition') {
      const dateStr = now.toLocaleDateString();
      const timeStr = now.toLocaleString('en-US', { hour: 'numeric', minute: 'numeric', hour12: true });
      this.setFieldData('DispositionDate', dateStr);
      this.setFieldData('DispositionTime', timeStr);
    }
  }
  private combineDateAndTime(dateStr: string, timeStr: string): Date {
    return new Date(`${dateStr} ${timeStr}`);
  }
  private setFieldData(fieldName, fieldValue) {
    this.referralForm?.get(fieldName)?.setValue(fieldValue);
  }
  protected checkReviewDate(): void {
    this.patientData = this.patientService?.getPatient();
    if (this.patientData?.Info?.EncStartDate) {
      const dateToPaSubscribe = this.referralForm?.get('DateToPA')?.valueChanges?.subscribe((value) => {
        this.reviewDateBeforeCareDate =
          new Date(value) < new Date(this.patientData?.Info?.EncStartDate) && value ? true : false;
        dateToPaSubscribe.unsubscribe();
      });
    }
  }
  @HostListener('window:resize', ['$event'])
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  onResize(event: Event) {
    this.capturePotrait();
  }
  private capturePotrait() {
    if (isIOSDevice() && window?.innerWidth < window?.innerHeight) {
      this.isPortrait = true;
    } else {
      this.isPortrait = false;
    }
  }
  public setReferralCommentTemplate() {
    this.uiControlService?.setTemplateParams({
      showTemplateSelection: true,
      templateOrigin: Dictionary?.HCMCommentsTemplates531,
      filterTemplates: DictFilter?.HCMReferralComments,
      templateFunction: 'HCMReferralComments',
      inSidebar: false,
      showNewCommentLabel: true,
      id: 'refferal',
    });
  }
  private getTabInfo(): void {
    this.subSink.sink = this.cmCaseManagementService
      .getIsTabSwitched()
      .pipe(
        filter((value) => value === 'Referral'),
        tap(() => {
          this.visibleReferral = false;
        }),
        delay(0)
      )
      .subscribe(() => {
        this.visibleReferral = true;
        this.setReferralCommentTemplate();
      });
  }

  ngOnDestroy(): void {
    this.DispositionSub.unsubscribe();
  }
}
