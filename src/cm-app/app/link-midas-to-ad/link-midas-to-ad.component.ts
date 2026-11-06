import { Component, OnInit, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { UntypedFormBuilder, Validators } from '@angular/forms';
import { AuthenticationService } from 'src/cm-services/public-api';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';

/** component declarator for LinkMidasToADComponent.
 *  This component is used to accept the Midas account user name and password for the linking process.
 */
@Component({
  standalone: false,
  // tslint:disable-next-line: component-selector
  selector: 'cm-link-midas-to-ad',
  templateUrl: './link-midas-to-ad.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./link-midas-to-ad.component.scss'],
})

/** Export class definition for Link Midas to AD */
export class LinkMidasToADComponent extends CleanUpComponent implements OnInit, OnDestroy {
  /** Care Management user name */
  username: string;
  /** Care Management account password */
  password: string;
  /** object containing the message panel */
  messageRef;
  /** Flag indicating whether an error occurred during the login attempt */
  loginError = false;
  /** Status of login attempt (success, account locked, account (almost) expired) */
  loginStatus: string;
  /** Title of the modal window */
  title: string;
  /** formSaved is set whenever a response button is clicked. True indicates a response button was clicked */
  formSaved = null;
  /** formclosed is set whenever the form is hidden through normal means. */
  formClosed = null;
  /** loginForm is the form group for the login controls */
  loginForm = this.fb.group({
    username: ['', [Validators.required]],
    password: ['', [Validators.required]],
  });

  /** Construct modal panel for Link Midas to Active Directory
   * @param linkmidasRef is the modal panel for Link Midas to AD
   * @param authenticationService is the authentication service used to manage user authentication and preferences
   * @param modalService is the service that manages modal windows
   * @param fb is the formbuilder
   */
  constructor(
    public linkmidasRef: BsModalRef,
    private authenticationService: AuthenticationService,
    private fb: UntypedFormBuilder
  ) {
    super();
  }

  /** ngOnInit not used for this component */
  ngOnInit(): void {}

  /** Destroy method clears anything that needs to go away when the page closes */
  ngOnDestroy() {
    if (this.messageRef) {
      this.messageRef.hide();
    }
    super.ngOnDestroy();
  }

  /** Hide error message */
  public hideError(): void {
    this.loginError = false;
  }

  /** login handles logging in */
  public login(): void {
    this.username = this.loginForm.value.username;
    this.password = this.loginForm.value.password;
    this.validateUserPass(this.username, this.password.trim());
  }

  /** Validates the Username and Password against the Midas db
   * @param username the Care Management user name
   * @param password the Care Management account password
   */
  private validateUserPass(username: string, password: string): void {
    this.subSink.sink = this.authenticationService.actDirUsernameVerify(username, password).subscribe((response) => {
      switch (response) {
        case 0: {
          this.setStatus('Success');
          this.close();
          break;
        }
        case 1: {
          this.setStatus('Invalid username and/or password');
          break;
        }
        case 2: {
          this.setStatus('Your account is locked.<br/>Contact your System Manager for Assistance.');
          break;
        }
        default: {
          this.setStatus(`Unknown login status: ${response}. Contact your System Manager for Assistance`);
        }
      }
    });
  }

  /** closes the modal */
  public close(): void {
    this.formClosed = true;
    this.linkmidasRef.hide();
  }

  /** sets the login status and the login error to true if the status !== 'Success'
   *  @param status string status of the login
   */
  private setStatus(status: string): void {
    this.loginStatus = status;
    this.loginError = status !== 'Success';
  }
}
