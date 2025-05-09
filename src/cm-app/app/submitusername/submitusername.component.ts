import { Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, Renderer2 } from '@angular/core';
import { AbstractControl, ReactiveFormsModule, UntypedFormBuilder } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { AuthenticationService } from 'src/cm-services/public-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule } from '@angular/common';
import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';

@Component({
  selector: 'cm-app-submitusername',
  standalone: true,
  imports: [CommonModule, CmCoreModule, ReactiveFormsModule, SelectFirstInvalidDirective],
  templateUrl: './submitusername.component.html',
  styleUrl: './submitusername.component.scss',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class SubmitusernameComponent extends CleanUpComponent {
  public validUsername = false;
  selectInvalidField = false;
  public userNameForm = this.fb.group({
    userName: [''],
  });
  public invalidUsername: boolean = false;
  constructor(
    public submitUsernameRef: BsModalRef,
    private fb: UntypedFormBuilder,
    public elementRef: ElementRef,
    private renderer: Renderer2,
    protected authenticationService: AuthenticationService
  ) {
    super();
  }

  public validationError(validate: AbstractControl): string | boolean {
    return Utilities?.validationError(validate);
  }

  public editUsername() {
    this.validUsername = this.invalidUsername = false;
  }

  loadHelpDocument() {}

  public close(): void {
    this.submitUsernameRef.hide();
  }

  public triggerResetPasswordMail() {
    if (this.userNameForm?.get('userName')?.value) {
      // this.subSink.sink = this.authenticationService
      //   ?.sendForgetPasswordMail(this.userNameForm?.get('userName')?.value, 1)
      //   .subscribe((response) => {
      //     if (response === 1) {
      //       this.validUsername = true;
      //       this.invalidUsername = false;
      //       this.userNameForm?.get('userName')?.disable();
      //     } else {
      //       this.invalidUsername = true;
      //       this.validUsername = false;
      //     }
      //   });
    } else {
      this.userNameForm?.get('userName')?.setErrors({ required: true });
      this.selectInvalidField = true;
    }
  }
}
