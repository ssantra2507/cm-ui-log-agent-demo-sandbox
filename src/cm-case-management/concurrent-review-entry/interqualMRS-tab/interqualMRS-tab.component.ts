import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectorRef,
  Component,
  Input,
  OnDestroy,
  OnInit,
  ViewEncapsulation,
} from '@angular/core';
import { FormGroup, UntypedFormGroup } from '@angular/forms';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { HCMConcurrentReview, HCMService } from 'projects/cm-midas-api';
import { BsModalService } from 'ngx-bootstrap/modal';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { DomSanitizer } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { Utilities } from 'src/cm-core/classes/utilities';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';

@Component({
  selector: 'cm-app-interqualMRS-tab',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  templateUrl: './interqualMRS-tab.component.html',
  styleUrls: ['./interqualMRS-tab.component.scss'],
  imports: [CmCoreModule, CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class InterqualMRSTabComponent
  extends MidasTabPushComponent<HCMConcurrentReview>
  implements OnInit, OnDestroy, AfterViewInit
{
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  public encounterID: number;
  public patientID: number;
  currentFormGroup: UntypedFormGroup = null;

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
    private sanitizer: DomSanitizer,
    private utilities: Utilities,
    private uiControlService: UIControlComponentService
  ) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {
    this.setCurrentRow(0);
  }

  /** gets the row detail label which is dependant on the values of the relevant form fields in the selected row. */
  getRowDetailLabel() {
    let rowlabel = '';

    const fa = this.getControls(this.theForm, 'InterQualMRS');
    const currentFormGroup = fa[this.currentRow] as UntypedFormGroup;
    if (currentFormGroup) {
      const thedate = currentFormGroup.get('INTERQUALEpisodeDay');
      if (thedate !== null && thedate !== undefined) {
        rowlabel = thedate?.value ? thedate.value : '';
      }
      if (rowlabel === '') {
        rowlabel = 'Details for ...';
      } else {
        rowlabel = 'Details for ' + rowlabel;
      }
    }
    return rowlabel;
  }

  /** sets the current row for the Referrals grid */
  setCurrentRow(index) {
    this.currentRow = index;
    const fa = this.getControls(this.theForm, 'InterQualMRS');
    this.currentFormGroup = fa[this.currentRow] as UntypedFormGroup;
  }
  public startInterqualMRS() {}
}
