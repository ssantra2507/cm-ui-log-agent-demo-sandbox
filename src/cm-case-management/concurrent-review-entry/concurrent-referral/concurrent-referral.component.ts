import { Component, CUSTOM_ELEMENTS_SCHEMA, Input, OnInit } from '@angular/core';
import { Utilities } from 'src/cm-core/classes/utilities';
import { AbstractControl, FormGroup } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { DictFilter, Dictionary } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
@Component({
  selector: 'cm-app-concurrent-referral',
  standalone: true,
  templateUrl: './concurrent-referral.component.html',
  styleUrl: './concurrent-referral.component.scss',
  imports: [CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ConcurrentReferralComponent implements OnInit {
  @Input() referralForm: FormGroup;
  constructor(
    private utilities: Utilities,
    private uiControlService: UIControlComponentService,
    private cmValidators: CMValidators
  ) {}

  ngOnInit() {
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

  public checkSpelling(): void {
    Utilities.refreshKeyotiControls();
  }
  public validationError(validate: AbstractControl): string | boolean {
    return Utilities.validationError(validate);
  }
  public CalculateElapsedTime(): void {
    let paDate = this.referralForm?.get('DateToPA')?.value;
    let paTime = this.referralForm?.get('PATime')?.value;
    let disDate = this.referralForm?.get('DispositionDate')?.value;
    let disTime = this.referralForm?.get('DispositionTime')?.value;
    let today = new Date();
    let currentDateTime = today.toLocaleString()?.replace(',', '#');
    let paDateTime = `${paDate}# ${paTime}`;

    let toTime = today.toLocaleString('en-US', { hour: 'numeric', minute: 'numeric', hour12: true });
    let DispositionTime = disTime ? disTime : toTime;
    let disDateTime = `${disDate}#${DispositionTime}`;
    let setDispoTimeDate = disDate ? disDateTime : currentDateTime;
    if (!paTime || !paDate) {
      // eslint-disable-next-line @typescript-eslint/no-unused-expressions
      !paDate ? this.setFieldData('DispositionDate', '') : '';
      this.setFieldData('ElapsedTimePAToDspositn', '0:00');
    } else if (paTime && !disDate) {
      this.noDispositionTime(paDate, paTime);
    } else {
      let cpadate = new Date(paDate);
      let cdisDate = new Date(disDate);
      if (cpadate?.toLocaleDateString() === cdisDate?.toLocaleDateString()) {
        let todaytime = this.cmValidators.convertToMinutes(toTime);
        let PTime = this.cmValidators.convertToMinutes(paTime);
        if (PTime > todaytime && !disTime) {
          this.setFieldData('ElapsedTimePAToDspositn', '0:00');
        } else {
          let elapsedDays = this.utilities?.elapsedDateTimeFromString(paDateTime, setDispoTimeDate, true);
          this.setFieldData('ElapsedTimePAToDspositn', elapsedDays);
        }
      } else {
        let elapsedDays = this.utilities?.elapsedDateTimeFromString(paDateTime, setDispoTimeDate, true);
        this.setFieldData('ElapsedTimePAToDspositn', elapsedDays);
      }
    }
  }
  private noDispositionTime(paDate, paTime) {
    let today = new Date();
    let cpadate = new Date(paDate);
    let paDateTime = `${paDate}# ${paTime}`;
    let toTime = today.toLocaleString('en-US', { hour: 'numeric', minute: 'numeric', hour12: true });
    let localDate = today.toLocaleDateString();
    let setDispoTimeDate = `${localDate}# ${toTime}`;
    if (today?.toLocaleDateString() < cpadate?.toLocaleDateString()) {
      this.setFieldData('ElapsedTimePAToDspositn', '0:00');
    } else if (today?.toLocaleDateString() > cpadate?.toLocaleDateString()) {
      let elapsedDays = this.utilities?.elapsedDateTimeFromString(paDateTime, setDispoTimeDate, true);
      this.setFieldData('ElapsedTimePAToDspositn', elapsedDays);
    } else {
      let todaytime = this.cmValidators.convertToMinutes(toTime);
      let PTime = this.cmValidators.convertToMinutes(paTime);
      if (PTime > todaytime) {
        this.setFieldData('ElapsedTimePAToDspositn', '0:00');
      } else {
        let elapsedDays = this.utilities?.elapsedDateTimeFromString(paDateTime, setDispoTimeDate, true);
        this.setFieldData('ElapsedTimePAToDspositn', elapsedDays);
      }
    }
  }
  private setFieldData(fieldName, fieldValue) {
    this.referralForm?.get(fieldName)?.setValue(fieldValue);
  }
}
