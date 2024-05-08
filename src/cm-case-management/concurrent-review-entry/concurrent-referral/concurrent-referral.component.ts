import { Component, CUSTOM_ELEMENTS_SCHEMA, Input, OnInit } from '@angular/core';
import { Utilities } from 'src/cm-core/classes/utilities';
import { AbstractControl, FormGroup } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { DictFilter, Dictionary } from 'projects/cm-midas-api';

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
  constructor(private utilities: Utilities, private uiControlService: UIControlComponentService) {}

  ngOnInit() {
    this.uiControlService?.setTemplateParams({
      showTemplateSelection: true,
      templateOrigin: Dictionary?.HCMCommentsTemplates531,
      filterTemplates: DictFilter?.HCMReferralComments,
      templateFunction: 'HCMReferralComments',
      inSidebar: false,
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
    let currentDateTime = new Date().toLocaleString()?.replace(',', '#');
    let paDateTime = `${paDate}# ${paTime}`;
    let disDateTime = `${disDate}#${disTime}`;
    let setDispoTimeDate = disDate ? disDateTime : currentDateTime;
    if (paTime) {
      let elapsedDays = this.utilities?.elapsedDateTimeFromString(paDateTime, setDispoTimeDate, true);
      this.referralForm?.get('ElapsedTimePAToDspositn')?.setValue(elapsedDays);
    } else {
      this.referralForm?.get('ElapsedTimePAToDspositn')?.setValue('0:00');
    }
  }
}
