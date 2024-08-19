import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  Input,
  OnInit,
  ViewEncapsulation,
} from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictFilter, Dictionary } from 'projects/cm-midas-api';
import { FormGroup, UntypedFormGroup } from '@angular/forms';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { CommonModule } from '@angular/common';
import { Utilities } from 'src/cm-core/classes/utilities';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { SubSink } from 'subsink';
@Component({
  selector: 'cm-notes-tab',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  templateUrl: './notes-tab.component.html',
  styleUrl: './notes-tab.component.scss',
  imports: [CmCoreModule, CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class NotesTabComponent implements OnInit
{
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;

  public encounterID: number;
  public patientID: number;
  currentFormGroup: UntypedFormGroup = null;
  public securePayerComments: boolean = true;
  public commentOverride: boolean = false;
  private subSink = new SubSink();

  constructor(
    protected authenticationService: AuthenticationService,
    public coreService: CoreService,
    private uiControlService: UIControlComponentService,
  ) {
  }
  ngOnInit(): void {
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
