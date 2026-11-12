import { Component, Input, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { UntypedFormGroup } from '@angular/forms';
import { AuthenticationService } from 'src/cm-services/public-api';
import { Utilities } from '../../classes/utilities';

/** component declarator for the Comments Component */
@Component({
  standalone: false,
  selector: 'cm-tab-comments',
  templateUrl: './comments.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./comments.component.scss'],
})

/** comments component is the class used to manage the components tab on theForm */
export class CommentsComponent implements OnInit {
  /** theForm is the form object for the Form */
  @Input() theForm: UntypedFormGroup;
  /** Flag that indicates whether secure comments may be modified */
  @Input() secureOverride: boolean;
  /** Flag that indicates whether Abstracts are secure */
  @Input() secureAbstract: boolean;
  /** Flag that indicates whether secure comments may be edited */
  @Input() isInquiryMode: boolean;
  /** commentField allows the field for the comment to be overridden but defaults it to Abstract */
  @Input() commentField = '_Abstract';
  /** Used to disable form by user permissions. */
  @Input() disableCommentsForm: boolean;

  /** spellCheckerInit - boolean to determine whether or not to run spellchecker */
  spellCheckerInit = false;

  /** constructor method for the Comments Component
   * @param authenticationService is the authentication service
   */
  constructor(private authenticationService: AuthenticationService) {}

  /** Run spellcheck on init */
  ngOnInit(): void {
    this.checkSpelling();
  }
  /** check spelling */
  checkSpelling() {
    if (!this.spellCheckerInit) {
      Utilities.refreshKeyotiControls();
      this.spellCheckerInit = true;
    }
  }
}
