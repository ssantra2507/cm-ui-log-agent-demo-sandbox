import { Component, CUSTOM_ELEMENTS_SCHEMA, HostListener, Input, OnDestroy, OnInit } from '@angular/core';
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
    let dispositionValue:string =  '';
    this.DispositionSub =this.referralForm?.get('HCMDisposition')?.valueChanges.subscribe((resp) => {
      if (resp && this.referralForm.dirty && resp !== dispositionValue) {
        dispositionValue = resp;
        this.CalculateElapsedTime('Disposition');
      }
    });
    this.getTabInfo();
  }

  public checkSpelling(): void {
    Utilities.refreshKeyotiControls();
  }
  public validationError(validate: AbstractControl): string | boolean {
    return Utilities.validationError(validate);
  }
  public CalculateElapsedTime(field:string = ''): void {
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
    const today = new Date();
    let toTime = today.toLocaleString('en-US', { hour: 'numeric', minute: 'numeric', hour12: true });
    const paCompainDateTime = `${paDate} ${paTime}`;
    const dispositionField = this.referralForm?.get('HCMDisposition')?.value?.Name;
    const disPosCombainDateTime = `${today.toLocaleDateString()} ${toTime}`;
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    paDate
      ? this.checkReviewDate()
      : (this.setFieldData('DispositionDate', ''),
        this.setFieldData('DispositionTime', ''),
        this.setFieldData('ElapsedTimePAToDspositn', '0:00'));
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    paTime ? '' : this.setFieldData('ElapsedTimePAToDspositn', '0:00');

    if (paDate && ( paTime  || dispositionField)) {
      const paDateTimeToCheck = this.parseDateTime(paCompainDateTime);
      const dispoDateTimeToCheck = this.parseDateTime(disPosCombainDateTime);
      if (paDateTimeToCheck > dispoDateTimeToCheck) {
        this.setFieldData('ElapsedTimePAToDspositn', '0:00');
        this.setFieldData('PAToDispositionElapsedNumber', 0);
      } else if (paDateTimeToCheck < dispoDateTimeToCheck) {
        const paDateTime = paCompainDateTime.replace(' ', '#');
        const setDispoTimeDate = disPosCombainDateTime.replace(' ', '#');
        const elapsedDays = this.utilities?.elapsedDateTimeFromString(paDateTime, setDispoTimeDate, true);
        this.setFieldData('ElapsedTimePAToDspositn', elapsedDays);
        this.setFieldData('PAToDispositionElapsedNumber', parseInt(elapsedDays.split(':')[0]) ?? 0);
      } else {
        this.setFieldData('ElapsedTimePAToDspositn', '0:00');
        this.setFieldData('PAToDispositionElapsedNumber', 0);
      }
      //Only disposition value is selected then date should be current date.
      if (dispositionField && field === 'Disposition'){
        this.setFieldData('DispositionDate',today.toLocaleDateString());
        this.setFieldData('DispositionTime',toTime);
      }
    }
  }

  private parseDateTime(dateTimeString) {
    const [date, time, modifier] = dateTimeString.split(' ');
    const [month, day, year] = date.split('/');
    let [hours, minutes] = time.split(':');
    const monthInt = parseInt(month, 10) - 1;
    const dayInt = parseInt(day, 10);
    const yearInt = parseInt(year, 10);
    let hoursInt = parseInt(hours, 10);
    const minutesInt = parseInt(minutes, 10);
    if (modifier === 'PM' && hoursInt < 12) {
      hoursInt += 12;
    } else if (modifier === 'AM' && hoursInt === 12) {
      hoursInt = 0;
    }
    return new Date(yearInt, monthInt, dayInt, hoursInt, minutesInt);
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
