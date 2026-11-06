import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  Input,
  OnDestroy,
  OnInit,
  ViewEncapsulation,
  ChangeDetectionStrategy
} from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { BsModalService } from 'ngx-bootstrap/modal';
import { HCMDischPlanning, HCMService, PatientService } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { FormGroup, UntypedFormGroup } from '@angular/forms';
import { AuthenticationService } from 'src/cm-services/public-api';
import { CommonModule } from '@angular/common';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
@Component({
  selector: 'cm-patient-care-tab',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  templateUrl: './patient-care-tab.component.html',
  styleUrl: './patient-care-tab.component.scss',
  imports: [CmCoreModule, CommonModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class PatientCareTabComponent
  extends MidasTabPushComponent<HCMDischPlanning>
  implements OnInit, OnDestroy, AfterViewInit
{
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;

  public encounterID: number;
  public patientID: number;
  currentFormGroup: UntypedFormGroup = null;

  /** local dictionary arrays. */
  @Input() dependentCareDataDict: DictLookupAndLookupResults;
  @Input() patientCareDataDict: DictLookupAndLookupResults;
  /** grid templates. */
  @Input() dependentCareTemplate;
  @Input() patientCareTemplate;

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
