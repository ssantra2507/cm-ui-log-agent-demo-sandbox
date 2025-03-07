import { Component, OnInit, OnDestroy, SecurityContext, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule, UntypedFormBuilder, Validators } from '@angular/forms';
import { MidasUser } from 'src/cm-model/public-api';
import { AuthenticationService } from 'src/cm-services/public-api';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { AuthResult, AuthService, MidasAppMode, PasswordChangeResult, SecurityDefn } from 'projects/cm-midas-api';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { forkJoin } from 'rxjs';
import { DomSanitizer } from '@angular/platform-browser';
import { constantRDE } from 'src/cm-core/classes/constant';
import { CommonModule } from '@angular/common';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { ISymplFooterLink } from '@symplr-ux/alloy-components/dist/types/model/SymplFooterLink.model';

@Component({
  selector: 'cm-app-resetpassword',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './resetpassword.component.html',
  styleUrl: './resetpassword.component.scss',
})
export class ResetpasswordComponent extends CleanUpComponent implements OnInit, OnDestroy {
  public copyright = Utilities.getCopyRightLabel;
  public cptCopyright$ = this.commonPropertiesService.getLoginCPTCopyrightNotice();
  /** Back-end Server IP address */
  server: string = this.authenticationService?.Config?.DBServerName;
  /** Cache Namespace */
  namespace: string = this.authenticationService?.Config?.DBServerNameSpace;
  /** Version of CareManagement software */
  version: string = this.authenticationService?.Config?.AppVersion;

  /** Old password */
  changepassword: string;
  /** New password, first instance */
  newpassword: string;
  /** New password second instance */
  reEnterNewpassword: string;
  /** Object containing password parameters (min/max length, complexity, expiration) */
  passwordInfo: SecurityDefn;
  /** User's preferences */
  midasUser: MidasUser;
  /** object containing message panel */
  messageRef;
  /** Flag indicating whether an error text is to be displayed */
  passwordError = false;
  /** Flag indicating whether an error occurred during the login attempt */
  loginError = false;
  /** Status of login attempt (success, account locked, account (almost) expired) */
  loginStatus: string;
  /** Error text to be displayed */
  passwordMessage = '';
  /** Error text displayed after result from "Save" is back */
  passwordSaveMessage = '';
  /** title for window */
  title: string;
  /** user name (code) */
  username: string;

  /** Error Message */
  errorMessage = '';
  userName: string = 'Darshan';

  /** Form data object */
  cpPasswordForm = this.fb.group({
    newPassword: ['', [Validators.required]],
    reEnterNewpassword: ['', [Validators.required]],
  });

  /** Construct modal panel for Change Password feature
   * @param authenticationService is the authentication service used to manage user authentication and preferences
   * @param modalService is the service that manages modal windows
   * @param fb is the formbuilder
   *  @param helpService is the instance of Help Service.
   */
  constructor(
    public authenticationService: AuthenticationService,
    private modalService: BsModalService,
    private fb: UntypedFormBuilder,
    protected helpService: HelpService,
    private santizer: DomSanitizer,
    public commonPropertiesService: CommonPropertiesService,
    public authservice: AuthService
  ) {
    super();
  }

  /** Initialize Change Password panel */
  ngOnInit() {
    this.getPasswordInfo();
    if (this.authenticationService.resetPasswordToken === null) {
      this.passwordMessage = 'No Valid Token Available.';
      // this.passwordError = true;
    } else {
      this.loginUserWithPassword('', '', 'FOCUSRDE');
    }

    this.subSink.sink = this.authservice
      ?.validateForgetPasswordToken(this.authenticationService.resetPasswordToken)
      .subscribe((response) => {
        if (response.Status === 1) {
          this.userName = response.Message;
        }
      });
  }

  private async loginUserWithPassword(username: string, password: string, appMode: MidasAppMode): Promise<void> {
    this.processLogin(await this.authenticationService.userLogin(username, password, appMode, false));
  }

  /** Processes the login response
   * @param loginResult: the response from the login request
   */
  private processLogin(loginResult: AuthResult): void {
    switch (loginResult.LoginStatus) {
      case 'OK': {
        this.loginError = false;
        break;
      }
      case 'Failed': {
        this.loginStatus = 'Failed';
        this.loginError = true;
        break;
      }
      default: {
        this.loginStatus = 'Other';
        this.loginError = true;
        break;
      }
    }
  }

  /** Destroy method clears anything that needs to go away when the page closes */
  ngOnDestroy() {
    super.ngOnDestroy();
  }

  /** Determine whether new password and re-entered new password are equal */
  passwordsNotEqual(): boolean {
    return this.cpPasswordForm.controls.newPassword.value !== this.cpPasswordForm.controls.reEnterNewpassword.value;
  }

  /** Add a text to the error message, insert a line-break when needed
   * @param old is the current value of the error message
   * @param add is the text to be added
   */
  private addText(old: string, add: string): string {
    if (old !== '') {
      old = old + '<br/>';
    }
    return old + add;
  }

  /** Hide error message */
  hideError(): void {
    // if (this.authenticationService.resetPasswordToken !== null)
    this.passwordError = false;
  }

  /** Create error message (client-side part) */
  public createErrorMessage(): void {
    this.passwordMessage = '';

    if (!this.passwordInfo) {
      return;
    }
    const lengthText =
      'The password must be between ' +
      this.passwordInfo.MinNumberChars +
      ' and ' +
      this.passwordInfo.MaxNumberChars +
      ' characters.';
    const complexText =
      'New password must contain at least: 2 Upper case letters,' + ' 2 Lower case letters and 2 digits.';
    let lengthTextUsed = false;
    if (
      (this.cpPasswordForm.controls.newPassword.value.length < this.passwordInfo.MinNumberChars ||
        this.cpPasswordForm.controls.newPassword.value.length > this.passwordInfo.MaxNumberChars) &&
      !lengthTextUsed
    ) {
      this.passwordMessage = this.addText(this.passwordMessage, lengthText);
      lengthTextUsed = true;
    }
    if (this.passwordInfo.RequireComplexPasswords && this.NotComplex(this.cpPasswordForm.controls.newPassword.value)) {
      this.passwordMessage = this.addText(this.passwordMessage, complexText);
    }
    if (
      (this.cpPasswordForm.controls.reEnterNewpassword.value.length < this.passwordInfo.MinNumberChars ||
        this.cpPasswordForm.controls.reEnterNewpassword.value.length > this.passwordInfo.MaxNumberChars) &&
      !lengthTextUsed
    ) {
      this.passwordMessage = this.addText(this.passwordMessage, lengthText);
      lengthTextUsed = true;
    }

    if (
      this.cpPasswordForm.controls.newPassword.value.length > 0 &&
      this.cpPasswordForm.controls.reEnterNewpassword.value.length > 0 &&
      this.cpPasswordForm.controls.newPassword.value !== this.cpPasswordForm.controls.reEnterNewpassword.value
    ) {
      this.passwordMessage = this.addText(this.passwordMessage, 'The new passwords do not match.');
    }
    this.passwordError = this.passwordMessage !== '';
  }

  /** Determine whether Save button can be active
   * @return boolean flag that indicates that Save button should be inactive
   */
  NoCanSave(): boolean {
    const notvalid =
      this.cpPasswordForm.controls.newPassword.value === '' ||
      this.cpPasswordForm.controls.reEnterNewpassword.value === '' ||
      this.authenticationService.resetPasswordToken === null;
    return notvalid;
  }

  /** Determine whether new password is suffciently conplex
   * @param password is the password to be checked for complexity
   * @return boolean flag that indicates that the password is not complex enough
   */
  NotComplex(password: string): boolean {
    // Criteria are:
    // At least 2 each of Upper Case, Lower Case, Digit
    let uppercase = 0;
    let lowercase = 0;
    let digits = 0;
    let control = 0;
    let ii = 0;
    let lettercode = 0;
    for (ii = 0; ii < password.length; ii++) {
      lettercode = password.charCodeAt(ii);
      if (lettercode > 64 && lettercode < 91) {
        uppercase++;
      }
      if (lettercode > 96 && lettercode < 123) {
        lowercase++;
      }
      if (lettercode > 47 && lettercode < 58) {
        digits++;
      }
      if ((lettercode >= 0 && lettercode < 32) || lettercode > 126) {
        control++;
      }
    }
    return !(uppercase > 1 && lowercase > 1 && digits > 1 && control < 1);
  }

  /** Save new password (may return server-side error message(s))
   * @return handle to authentication service
   */
  public savePassword(): void {
    // if (this.authenticationService.resetPasswordToken !== null) {
    //   this.subSink.sink = this.authservice
    //     .userPasswordChange(
    //       '58109B57-21BF-4C9D-A17F-F64F3C726BA5',
    //       this.userName,
    //       this.cpPasswordForm?.controls?.newPassword?.value
    //     )
    //     .subscribe(
    //       (response) => {
    //         //this.handlePasswordChangeResult(response);
    //         console.log(response);
    //       },
    //       (err) => {
    //         this.passwordMessage = 'Error while updating password';
    //         this.passwordSaveMessage = this.passwordMessage;
    //         this.passwordError = this.passwordMessage.length > 0;
    //         this.errorMessage = err;
    //       }
    //     );
    // }
    let newEncryptedPwd: string;
    this.createErrorMessage();
    let encNewPwd =
      this.passwordMessage === ''
        ? this.authenticationService.encryptString(this.cpPasswordForm?.controls?.newPassword?.value)
        : '';
    this.subSink.sink = forkJoin([encNewPwd]).subscribe((result) => {
      if (result[0] != null) {
        newEncryptedPwd = result[0];
        if (this.passwordMessage !== '') {
          this.passwordError = true;
        } else {
          if (this.authenticationService.resetPasswordToken !== null) {
            this.subSink.sink = this.authservice
              .userPasswordChange('58109B57-21BF-4C9D-A17F-F64F3C726BA5', this.userName, newEncryptedPwd)
              .subscribe(
                (response) => {
                  //this.handlePasswordChangeResult(response);
                  console.log(response);
                },
                (err) => {
                  this.passwordMessage = 'Error while updating password';
                  this.passwordSaveMessage = this.passwordMessage;
                  this.passwordError = this.passwordMessage.length > 0;
                  this.errorMessage = err;
                }
              );
          }
        }
      } else {
        this.passwordMessage = 'Error while Encrypt password';
        this.passwordSaveMessage = this.passwordMessage;
        this.passwordError = true;
        this.errorMessage = this.passwordSaveMessage;
      }
    });
  }

  private handlePasswordChangeResult(response: PasswordChangeResult): void {
    switch (response) {
      case PasswordChangeResult.OK: {
        this.openMessage?.(constantRDE?.passwordChanged, constantRDE?.passwordChangedMessage, MessageIcon.success);
        break;
      }
      case PasswordChangeResult.DoesNotMatch: {
        this.passwordMessage = 'Old password is incorrect.';
        break;
      }
      case PasswordChangeResult.ExistsInHistory: {
        this.passwordMessage = 'The new password cannot be the same as a previous password.';
        break;
      }
      case PasswordChangeResult.OlderThanMinAgeSiteParam: {
        this.passwordMessage =
          'The old password has not met the minimum age requirement and therefore cannot be changed.';
        break;
      }
      default: {
        this.passwordMessage = 'Unexpected response: ' + response;
      }
    }

    this.passwordSaveMessage = this.passwordMessage;
    this.passwordError = this.passwordMessage.length > 0;
  }

  /** Open message box with info/warning/error message
   * @param titleText is the title for the message box
   * @param messageText is the text of the message in the box
   * @param iconType is the type of icon on top of the box (success, info, warning or error)
   */
  openMessage(titleText: string, messageText: string, iconType: MessageIcon) {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: titleText,
        message: messageText,
        icon: iconType,
        responseButtons: [
          { text: 'Ok', value: 'Close', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);
    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (this.messageRef.content.formclosed) {
        finishedSubscriber.unsubscribe();
      }
    });
  }

  /** Get password parameters (min/max length, complexity, expiration)
   * @return void
   */
  private getPasswordInfo(): void {
    this.subSink.sink = this.authenticationService.getPasswordInfo().subscribe((response) => {
      this.passwordInfo = response;
    });
  }

  public sanitizeHTML(data) {
    return this.santizer.sanitize(SecurityContext?.HTML, data);
  }

  /** Handles footer link navigation */
  footerLinkClicked(customEvent): void {
    let url = 'http://www.symplr.com';
    if (customEvent.detail === 'contact') {
      url = url + '/customer-support';
    }
    window.open(url, '_blank');
  }

  public symplFooterlinks: ISymplFooterLink[] = [
    {
      key: 'contact',
      text: 'Contact Us',
    },
  ];
}
