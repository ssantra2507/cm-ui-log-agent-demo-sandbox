import { ChangeDetectionStrategy, Component, OnInit, ViewEncapsulation } from '@angular/core';
import { UntypedFormGroup, UntypedFormArray } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { PatientService } from 'src/cm-services/public-api';
import { EncounterModel } from '../../classes/encounter-model';
import { OtherTestIds } from './other.testids';

/** Other tab component declarator */
@Component({
  standalone: false,
  selector: 'cm-encounter-other',
  templateUrl: './other.component.html',
  styleUrls: ['./other.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
})

/** CM Encounter Other Component Class Definition */
export class CMEncounterOtherComponent extends MidasTabComponent<EncounterModel> implements OnInit {
  readonly testIds: Readonly<Record<string, string>> = OtherTestIds;


  /** complaintsError holds the complaint error for the complaint multi-text control */
  complaintError = '';
  /** complaint template holds the template for new complaints for the multitext control */
  complaintTemplate = { Complaint: ['', this.customValidators.noInvalidCacheCharacters()] };
  /** Payer Modal Reference for HTML page */
  payermodal: BsModalRef;
  /** reusable class from utils */
  public onKeyPress = Utilities.onKeyPress;
  /** constructor for CMEncounterOtherComponent
   * @param modalService BsModalService is the service that manages modal pop-ups
   * @param patientService patientService is the service that allows the tab to determine what patient is in context
   * @param uiControlComponentService is the instance of uiControlComponentService which is used to emit changeevent for custom control
   */
  constructor(
    protected modalService: BsModalService,
    public patientService: PatientService,
    protected uiControlComponentService: UIControlComponentService
  ) {
    super(modalService, uiControlComponentService);
  }

  /** On Init function for CMEncounter Other Component */
  ngOnInit() {}

  /** getComplaintError returns back the complaint error if it fails validation for the multitext control
   * @param errorName - String indicating the name of the validation error to search for
   * @return string of erroring characters.
   */
  getComplaintError(errorName: string): boolean {
    const fa = this.theForm.get('Complaints') as UntypedFormArray;
    if (fa.hasError(errorName)) {
      this.complaintError = fa.getError(errorName);
      return true;
    } else {
      for (const control of fa.controls) {
        if (control.hasError(errorName)) {
          this.complaintError = fa.getError(errorName);
          return true;
        } else {
          const fg = control as UntypedFormGroup;
          const key = 'Complaint';
          if (fg.controls[key].errors) {
            this.complaintError = fg.controls[key].getError(errorName);
            return true;
          }
        }
      }
    }
    return false;
  }
}
