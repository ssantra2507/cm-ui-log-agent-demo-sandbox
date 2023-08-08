import { Component, OnInit, OnDestroy } from '@angular/core';
import { UntypedFormBuilder, Validators } from '@angular/forms';
import { MidasUser } from 'src/cm-model/public-api';
import { AuthenticationService } from 'src/cm-services/public-api';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { PasswordChangeResult, SecurityDefn } from 'projects/cm-midas-api';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';

/** component declarator for the change password control. */
@Component({
  // tslint:disable-next-line: component-selector
  selector: 'cm-changepassword',
  templateUrl: './changepassword.component.html',
  styleUrls: ['./changepassword.component.scss'],
})

/** Export class definition for Change Password */
export class ChangepasswordComponent extends CleanUpComponent implements OnInit, OnDestroy {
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
  /** Error text to be displayed */
  passwordMessage = '';
  /** Error text displayed after result from "Save" is back */
  passwordSaveMessage = '';
  /** title for window */
  title: string;
  /** user name (code) */
  username: string;
  /** formsaved is set whenever a response button is clicked.  True indicates a response button was clicked */
  formSaved = null;
  /** formclosed is set whenever the form is hidden through normal means. */
  formClosed = null;
  /** Error Message */
  errorMessage = '';

  /** Form data object */
  cpPasswordForm = this.fb.group({
    oldPassword: ['', [Validators.required]],
    newPassword: ['', [Validators.required]],
    reEnterNewpassword: ['', [Validators.required]],
  });

  /** Construct modal panel for Change Password feature
   * @param changepwdRef is the modal panel for Change Password
   * @param authenticationService is the authentication service used to manage user authentication and preferences
   * @param modalService is the service that manages modal windows
   * @param fb is the formbuilder
   *  @param helpService is the instance of Help Service.
   */
  constructor(
    public changepwdRef: BsModalRef,
    private authenticationService: AuthenticationService,
    private modalService: BsModalService,
    private fb: UntypedFormBuilder,
    protected helpService: HelpService
  ) {
    super();
  }

  /** Initialize Change Password panel */
  ngOnInit() {
    if (this.authenticationService.loggedIn) {
      this.midasUser = this.authenticationService.getUser();
    }
    this.getPasswordInfo();
  }

  /** Destroy method clears anything that needs to go away when the page closes */
  ngOnDestroy() {
    if (this.messageRef) {
      this.messageRef.hide();
    }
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
      this.cpPasswordForm.controls.oldPassword.value.length < this.passwordInfo.MinNumberChars ||
      this.cpPasswordForm.controls.oldPassword.value.length > this.passwordInfo.MaxNumberChars
    ) {
      this.passwordMessage = this.addText(this.passwordMessage, lengthText);
      lengthTextUsed = true;
    }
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
      this.cpPasswordForm.controls.oldPassword.value !== '' &&
      this.cpPasswordForm.controls.newPassword.value === this.cpPasswordForm.controls.oldPassword.value
    ) {
      this.passwordMessage = this.addText(this.passwordMessage, 'The new password is the same as the old one.');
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
      this.cpPasswordForm.controls.oldPassword.value === '' ||
      this.cpPasswordForm.controls.newPassword.value === '' ||
      this.cpPasswordForm.controls.reEnterNewpassword.value === '';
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
    let oldEncryptedPwd: string;
    let newEncryptedPwd: string;
    let flag: boolean = false;
    this.createErrorMessage();
    if (this.passwordMessage !== '') {
      this.passwordError = true;
    } else {
      if (this.midasUser) {
        this.subSink.sink = this.authenticationService
          .encryptString(this.cpPasswordForm.controls.oldPassword.value)
          .subscribe({
            next: (result) => {
              oldEncryptedPwd = result;
            },
            complete: () => {
              if (
                oldEncryptedPwd !== null &&
                newEncryptedPwd !== null &&
                oldEncryptedPwd !== undefined &&
                newEncryptedPwd !== undefined &&
                !flag
              ) {
                flag = this.savePasswordChange(oldEncryptedPwd, newEncryptedPwd);
              }
            },
          });
        this.subSink.sink = this.authenticationService
          .encryptString(this.cpPasswordForm.controls.newPassword.value)
          .subscribe({
            next: (result) => {
              newEncryptedPwd = result;
            },
            complete: () => {
              if (
                oldEncryptedPwd !== null &&
                newEncryptedPwd !== null &&
                oldEncryptedPwd !== undefined &&
                newEncryptedPwd !== undefined &&
                !flag
              ) {
                flag = this.savePasswordChange(oldEncryptedPwd, newEncryptedPwd);
              }
            },
          });
      } else {
        this.subSink.sink = this.authenticationService
          .encryptString(this.cpPasswordForm.controls.oldPassword.value)
          .subscribe({
            next: (result) => {
              oldEncryptedPwd = result;
            },
            complete: () => {
              if (
                oldEncryptedPwd !== null &&
                newEncryptedPwd !== null &&
                oldEncryptedPwd !== undefined &&
                newEncryptedPwd !== undefined &&
                !flag
              ) {
                flag = this.saveChangedExpiredPassword(this.username, oldEncryptedPwd, newEncryptedPwd);
              }
            },
          });
        this.subSink.sink = this.authenticationService
          .encryptString(this.cpPasswordForm.controls.newPassword.value)
          .subscribe({
            next: (result) => {
              newEncryptedPwd = result;
            },
            complete: () => {
              if (
                oldEncryptedPwd !== null &&
                newEncryptedPwd !== null &&
                oldEncryptedPwd !== undefined &&
                newEncryptedPwd !== undefined &&
                !flag
              ) {
                flag = this.saveChangedExpiredPassword(this.username, oldEncryptedPwd, newEncryptedPwd);
              }
            },
          });
      }
    }
  }

  private savePasswordChange(oldEncryptedPwd: string, newEncryptedPwd: string): boolean {
    let result = false;
    this.subSink.sink = this.authenticationService.saveChangedPassword(oldEncryptedPwd, newEncryptedPwd).subscribe(
      (response) => {
        this.handlePasswordChangeResult(response);
        result = true;
      },
      (err) => {
        this.passwordMessage = 'Error while updating password';
        this.passwordSaveMessage = this.passwordMessage;
        this.passwordError = this.passwordMessage.length > 0;
        this.errorMessage = err;
        console.log(err);
      }
    );
    return result;
  }
  private saveChangedExpiredPassword(username: string, oldEncryptedPwd: string, newEncryptedPwd: string): boolean {
    let result = false;
    this.subSink.sink = this.authenticationService
      .saveChangedExpiredPassword(username, oldEncryptedPwd, newEncryptedPwd)
      .subscribe(
        (response) => {
          this.handlePasswordChangeResult(response);
          result = true;
        },
        (err) => {
          this.passwordMessage = 'Error while updating password';
          this.passwordSaveMessage = this.passwordMessage;
          this.passwordError = true;
          this.errorMessage = this.passwordSaveMessage;
          console.log(err);
        }
      );
    return result;
  }

  private handlePasswordChangeResult(response: PasswordChangeResult): void {
    switch (response) {
      case PasswordChangeResult.OK: {
        this.openMessage('Password Sucessfully Changed.', MessageIcon.success, 'btn-primary', true);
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

  /** Close Save Password panel */
  public close(): void {
    this.formClosed = true;
    this.changepwdRef.hide();
  }

  /** Open message box with info/warning/error message
   * @param titleText is the title for the message box
   * @param messageText is the text of the message in the box
   * @param iconType is the type of icon on top of the box (success, info, warning or error)
   * @param cancelStyle is the style in which the cancel button is to be displayed
   */
  openMessage(titleText: string, iconType: MessageIcon, cancelStyle: string, confirmSave: boolean = false) {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: titleText,
        message: '',
        icon: iconType,
        cancelbuttontext: 'Close',
        cancelstyle: cancelStyle,
        responseButtons: [],
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);
    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (this.messageRef.content.formclosed) {
        finishedSubscriber.unsubscribe();
        if (confirmSave) {
          this.formSaved = true;
          this.formClosed = true;
          this.close();
        }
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
  /**
   * Loads Help Documentation
   */
  public loadHelpDocument() {
    this.helpService.loadHelpDocument('', '', 'CareMgmt');
  }
}
