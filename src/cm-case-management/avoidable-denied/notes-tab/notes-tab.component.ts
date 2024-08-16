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
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DictFilter, Dictionary, HCMConcurrentReview } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { FormGroup, UntypedFormGroup } from '@angular/forms';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { CommonModule } from '@angular/common';
import { Utilities } from 'src/cm-core/classes/utilities';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
@Component({
  selector: 'cm-notes-tab',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  templateUrl: './notes-tab.component.html',
  styleUrl: './notes-tab.component.scss',
  imports: [CmCoreModule, CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class NotesTabComponent
  extends MidasTabPushComponent<HCMConcurrentReview>
  implements OnInit, OnDestroy, AfterViewInit
{
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;

  public encounterID: number;
  public patientID: number;
  currentFormGroup: UntypedFormGroup = null;
  public securePayerComments: boolean = true;
  public commentOverride: boolean = false;

  constructor(
    protected modalService: BsModalService,
    protected authenticationService: AuthenticationService,
    public cdRef: ChangeDetectorRef,
    public coreService: CoreService,
    private uiControlService: UIControlComponentService,
  ) {
    super(modalService, cdRef);
  }
  ngOnInit(): void {
    console.log(this.theForm);
    this.getSecureComments();
    this.uiControlService?.setTemplateParams({
      showTemplateSelection: true,
      templateOrigin: Dictionary?.HCMCommentsTemplates531,
      filterTemplates: DictFilter?.AvoidableDeniedDaysDetailsNotes,
      templateFunction: 'AvoidableDeniedDaysDetailsNotes',
      inSidebar: false,
      showNewCommentLabel: true,
      id: 'DetailsNotes',
    });
  }
  public checkSpelling(): void {
    Utilities.refreshKeyotiControls();
  }
   /** Get the various flags that indicate whether comments are secured */
   getSecureComments() {
    this.commentOverride = this.authenticationService?.hasFunctionOrWorklistFunctionSecurity(
      'ESCM',
      true,
      false,
      true,
      false
    );

    this.subSink.sink = this.coreService
      ?.getSecureComment('HCMAVOIDDENIEDDAYS_AVOIDABLEDENIEDDAYS.DETAILSNOTES')
      .subscribe({
        next: (response) => {
          this.securePayerComments = response?.Secured;
        },
        error: (err) => console.log(err),
      });
  }
}
