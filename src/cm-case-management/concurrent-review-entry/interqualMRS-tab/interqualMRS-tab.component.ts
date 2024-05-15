import { CUSTOM_ELEMENTS_SCHEMA, ChangeDetectorRef, Component, Input, ViewEncapsulation } from '@angular/core';
import { AbstractControl, FormGroup, UntypedFormArray } from '@angular/forms';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { HCMConcurrentReview, HCMService } from 'projects/cm-midas-api';
import { BsModalService } from 'ngx-bootstrap/modal';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { DomSanitizer } from '@angular/platform-browser';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'cm-app-interqualMRS-tab',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  templateUrl: './interqualMRS-tab.component.html',
  styleUrls: ['./interqualMRS-tab.component.scss'],
  imports: [CmCoreModule, CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class InterqualMRSTabComponent extends MidasTabPushComponent<HCMConcurrentReview> {
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  public encounterID: number;
  public patientID: number;
  /** Monitors dictionary array. */
  @Input() interQualEpisodeDayDataDict: DictLookupAndLookupResults;
  @Input() interQualCritSubSetDataDict: DictLookupAndLookupResults;
  @Input() interQualCritStatusDataDict: DictLookupAndLookupResults;
  @Input() interQualReviewStatusDataDict: DictLookupAndLookupResults;
  @Input() interQualReviewSourceDataDict: DictLookupAndLookupResults;

  /** Monitors grid template. */
  @Input() interQualMRSTemplate;

  // public iqConnect: InterQualConnect = new InterQualConnect();
  public attributes = new Map<string, string>();
  public interqualPath: string = '';

  constructor(
    protected modalService: BsModalService,
    protected apiHCMService: HCMService,
    protected authenticationService: AuthenticationService,
    public patientService: PatientService,
    public cdRef: ChangeDetectorRef,
    private sanitizer: DomSanitizer
  ) {
    super(modalService, cdRef);
  }

  getControls(form, fieldName): AbstractControl[] {
    const fa = form.get(fieldName) as UntypedFormArray;
    if (fa) {
      return fa.controls;
    }
    return;
  }
  public startInterqualMRS() {}
}
