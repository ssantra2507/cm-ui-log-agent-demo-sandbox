import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { DictTerm, HCMConcurrentReview, MidasFunctions } from 'projects/cm-midas-api';

import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { HCMService } from 'src/cm-services/hcm/hcm.service';

@Component({
  selector: 'cm-concurrent-review-general',
  templateUrl: './general.component.html',
  styleUrls: ['./general.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HCMConcurrentReviewGeneralComponent extends MidasTabPushComponent<HCMConcurrentReview> {
  intensityOfServiceTemplate = { IntensityOfService: [''], IntensityOfServiceName: '' };
  severitiesOfIllnessTemplate = { SeverityOfIllness: [''], SeverityOfIllnessName: '' };
  reasonsTemplate = { Reason: [''], ReasonName: '' };

  @Input() theModel: HCMConcurrentReview;
  @Input() theForm: FormGroup;
  /** boolean variable to determine if the form has been submitted with validation errors */
  @Input() submittedInvalid: boolean;
  /** function code is the function code for this form.  It is used to determine inquiry mode. */
  @Input() functionCode: MidasFunctions;
  /** Used to determine inquiry mode. */
  @Input() isInquiry: boolean;

  constructor(
    modalService: BsModalService,
    cdRef: ChangeDetectorRef,
    protected hcmService: HCMService,
    private toastr: ToastrService
  ) {
    super(modalService, cdRef);
  }

  async onDrgHcmChanged(selection: DictTerm) {
    const fieldLosGeometric = this.theForm?.get('LOSGeometric');
    const fieldLos = this.theForm?.get('LOS');

    fieldLosGeometric?.setValue('');
    fieldLos?.setValue('');

    if (selection?.OID > 0) {
      // Get the updated LOS Items from server and set into fields
      this.hcmService.getHCMEntryDRGLOS(selection.OID).subscribe((response) => {
        if (response !== -1) {
          fieldLosGeometric?.setValue(response?.GeometricLengthOfStay);
          fieldLos?.setValue(response?.AverageLengthOfStay);
        } else {
          this.toastr.error('A communication error occurred while trying to retrieve the LOS items.');
        }
      });
    }
  }

  async warnIfCareDateBeforeEncounterDate() {
    // TODO: Needs to be implemented when full functionality is complete.
    // Encounter Date is not part of the original response, so it will need to be retrieved.
    // Additionally, I would rethink using a "YES/NO" modal and instead use either an inline text warning
    // because it's not REQUIRED that Care Date >= Enc Date
  }
}
