import { Component, Inject, OnInit } from '@angular/core';
import { ActivatedRoute, NavigationExtras, Router } from '@angular/router';
import { GlobalErrorHandler, RollbarService } from 'src/cm-core/classes/errorhandler';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { OpenitemsService, PatientService } from 'src/cm-services/public-api';
import * as Rollbar from 'rollbar';

/** Component declaration for the security/error component */
@Component({
  selector: 'app-criticalerror',
  templateUrl: './criticalerror.component.html',
  styleUrls: ['./criticalerror.component.scss'],
})
export class CriticalErrorComponent implements OnInit {
  /** identifies the textual string for the dialog title. */
  public title = '';
  /** identifies the textual string for the dialog message */
  public message = ' ';
  /** Additional error details */
  public detailedMessage: string;
  /** identifies the icon to use for the dialog.  Currently this can be set to warning or error */
  private icon: MessageIcon;
  /** Extra information passed via router */
  private extras: NavigationExtras;

  /** constructor for the CriticalError component
   */
  constructor(
    private route: ActivatedRoute,
    private openItemsService: OpenitemsService,
    private patientService: PatientService,
    public router: Router,
    @Inject(RollbarService) private rollbar: Rollbar
  ) {
    this.extras = this.router.getCurrentNavigation()?.extras;
    if (this.extras?.state?.error) {
      GlobalErrorHandler.logError(JSON.parse(this.extras.state.error), this.rollbar, false);
    }
  }

  /** ngOnInit boilerplate method. Assigns basic properties */
  ngOnInit(): void {
    // Deselect all items before loading page. Hides favorites bar.
    this.openItemsService.selectItem(0);
    this.icon = MessageIcon.error;
    this.title = 'Something Went Wrong';
    let errorType: string = this.extras?.state?.errorType;
    if (this.route.snapshot.queryParamMap.get('access')) {
      errorType = 'access';
    }

    switch (errorType) {
      case 'access': {
        this.title = 'Access Denied';
        this.icon = MessageIcon.warning;
        this.message = 'You do not have access to this item.';
        break;
      }
      case 'load': {
        this.message = 'An error occurred and the item cannot be opened.';
        break;
      }
      default: {
        this.message = 'An unknown error occurred. Cannot continue.';
      }
    }

    if (this.extras?.state?.error) {
      const error = JSON.parse(this.extras.state.error);
      this.detailedMessage = error.error?.Error ?? error.message;
    }

    this.clearPatientHeader();
  }

  /** getIcon gets the class for the icon being used in this.icon.
   * @returns string - The set of classes for the icon.
   */
  public getIcon(): string {
    return MessageComponent.getIconClass(this.icon);
  }

  /** Closes the error page and returns to the last active page. */
  public close(): void {
    const returnRoute = this.openItemsService.getItemProp(
      this.openItemsService.getPreviousAvailablePill(-1),
      'route'
    ) as string;
    this.router.navigate([returnRoute]);
  }
  /** Clear or hide the Patient/Non Patient Information from Patient Header */
  private clearPatientHeader(): void {
    this.patientService.clearPatient();
    this.patientService.clearNonPatient();
  }
}
