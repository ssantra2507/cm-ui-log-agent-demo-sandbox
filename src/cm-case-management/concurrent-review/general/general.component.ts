import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input, OnInit } from '@angular/core';
import { UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { DictTerm, HCMConcurrentReview, MidasFunctions } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { HCMService } from 'src/cm-services/hcm/hcm.service';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'cm-concurrent-review-general',
  templateUrl: './general.component.html',
  styleUrls: ['./general.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HCMConcurrentReviewGeneralComponent extends MidasTabPushComponent<HCMConcurrentReview> implements OnInit {
  /** the model containing all of the data being stored */
  @Input() theModel: HCMConcurrentReview;
  /** the form containing all of the inputs */
  @Input() theForm: UntypedFormGroup;
  /** boolean variable to determine if the form has been submitted with validation errors */
  @Input() submittedInvalid: boolean;
  /** function code is the function code for this form.  It is used to determine inquiry mode. */
  @Input() functionCode: MidasFunctions;
  /** Used to determine inquiry mode. */
  @Input() isInquiry: boolean;
  /** Episode OID */
  episodeOID: number;

  constructor(
    modalService: BsModalService,
    cdRef: ChangeDetectorRef,
    protected hcmService: HCMService,
    private toastr: ToastrService,
    protected route: ActivatedRoute
  ) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {
    this.episodeOID = Number(this.route.snapshot.paramMap.get('EpisodeOID'));
  }
  /**
   * When you change a DRG option in the list, we need to retrieve its
   * values for Length of Stay from the cache server to display in
   * read-only fields.
   *
   * @param selection The choice selected in the DRG list
   */
  onDrgHcmChanged(selection: DictTerm) {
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
}
