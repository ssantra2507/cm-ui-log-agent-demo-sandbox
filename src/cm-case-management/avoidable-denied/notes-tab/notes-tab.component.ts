import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  Input,
  OnChanges,
  OnInit,
  SimpleChanges,
  ViewEncapsulation,
  ChangeDetectionStrategy
} from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictFilter, Dictionary } from 'projects/cm-midas-api';
import { AbstractControl, FormGroup, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';

import { Utilities } from 'src/cm-core/classes/utilities';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { SubSink } from 'subsink';
import { delay, filter, tap } from 'rxjs/operators';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
@Component({
  selector: 'cm-notes-tab',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  templateUrl: './notes-tab.component.html',
  styleUrl: './notes-tab.component.scss',
  imports: [CmCoreModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class NotesTabComponent implements OnInit, OnChanges {
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  @Input() selectedRow: number;
  visibleNotes: boolean = true;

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
    private cmCaseManagementService: CmCaseManagementService
  ) {}
  ngOnInit(): void {
    this.getSecureComments();
    this.getTabInfo();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.selectedRow) {
      this.setCommentsTemplate(this.selectedRow);
    }
  }

  /** getControls gets the list of controls on a dynamic form
   * @param form is the form object being investigated.
   * @param fieldName is the name of the field being searched for
   * @return the controls in the form array
   */
  getControls(form, fieldName): AbstractControl[] {
    const fa = form?.get(fieldName) as UntypedFormArray;
    if (fa) {
      return fa.controls;
    }
    return;
  }
  /**
   * This method is used to fetch comment template section for history controls
   * @param index - ID identifier for each row/comment field
   */
  private setCommentsTemplate(index) {
    this.uiControlService?.setTemplateParams({
      showTemplateSelection: true,
      templateOrigin: Dictionary?.HCMCommentsTemplates531,
      filterTemplates: DictFilter?.AvoidableDeniedDaysDetailsNotes,
      templateFunction: 'AvoidableDeniedDaysDetailsNotes',
      inSidebar: false,
      showNewCommentLabel: true,
      id: 'DetailsNotes' + index,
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
  private getTabInfo(): void {
    this.subSink.sink = this.cmCaseManagementService
      .getIsTabSwitched()
      .pipe(
        filter((value) => value === 'Notes'),
        tap(() => {
          this.visibleNotes = false;
        }),
        delay(0)
      )
      .subscribe(() => {
        this.visibleNotes = true;
        this.setCommentsTemplate(this.selectedRow);
      });
  }
}
