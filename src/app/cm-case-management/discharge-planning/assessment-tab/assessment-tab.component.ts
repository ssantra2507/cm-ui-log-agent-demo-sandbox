import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  Input,
  OnDestroy,
  OnInit,
  ViewEncapsulation,
} from '@angular/core';
import { CmCoreModule } from 'src/app/cm-core/cm-core.module';
import { BsModalService } from 'ngx-bootstrap/modal';
import { HCMDischPlanning, HCMService, PatientService } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/app/cm-core/classes/tab-push-component';
import { FormGroup, UntypedFormGroup } from '@angular/forms';
import { AuthenticationService } from 'src/app/cm-services/public-api';
import { CommonModule } from '@angular/common';
import { DictLookupAndLookupResults } from 'src/app/cm-core/classes/dictionaries';
@Component({
  selector: 'cm-assessment-tab',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  templateUrl: './assessment-tab.component.html',
  styleUrl: './assessment-tab.component.scss',
  imports: [CmCoreModule, CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class AssessmentTabComponent
  extends MidasTabPushComponent<HCMDischPlanning>
  implements OnInit, OnDestroy, AfterViewInit
{
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;

  public encounterID: number;
  public patientID: number;
  currentFormGroup: UntypedFormGroup = null;

  /** local dictionary arrays. */
  @Input() agencyDataDict: DictLookupAndLookupResults;
  @Input() agencyTypeDataDict: DictLookupAndLookupResults;
  /** grid templates. */
  @Input() currentAgencyTemplate;

  constructor(
    protected modalService: BsModalService,
    protected apiHCMService: HCMService,
    protected authenticationService: AuthenticationService,
    public patientService: PatientService,
    public cdRef: ChangeDetectorRef
  ) {
    super(modalService, cdRef);
  }
}
