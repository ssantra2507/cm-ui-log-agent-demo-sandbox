import { Component, ChangeDetectionStrategy } from '@angular/core';
import { AuthenticationService } from 'src/cm-services/public-api';
import { RdeService } from 'src/cm-services/core/rde.service';
import { ISymplFooterLink } from '@symplr-ux/alloy-components/dist/types/model/SymplFooterLink.model';

/** component declaration for the footer */
@Component({
  standalone: false,
  selector: 'app-footer-rde',
  templateUrl: './footer-rde.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: [
    '../../../../../src/cm-focus/focus-entry/focus-entry.component.scss',
    '../footer/footer.component.scss',
    './footer-rde.component.scss',
  ],
})
export class FooterRdeComponent {
  /** Back-end Server IP address */
  server: string = this.authenticationService?.Config?.DBServerName;
  /** Cache Namespace */
  namespace: string = this.authenticationService?.Config?.DBServerNameSpace;
  /** Version of CareManagement software */
  version: string = this.authenticationService?.Config?.AppVersion;

  /** symplr Footer Links array */
  public symplFooterlinks: ISymplFooterLink[] = [
    {
      key: 'contact',
      text: 'Contact Us',
    },
  ];

  /** constructor for the Footer component (open items)
   * @param router is the router object for the application
   * @param authenticationService is the service that maintains user-related information
   * @param rdeService is the service used to manage RDE REST Apis
   */
  constructor(public authenticationService: AuthenticationService, public rdeService: RdeService) {}

  /** Trigger Event Emitter to Launch Focus (Unauthenticated) Form */
  launchForm() {
    this.rdeService.launchForm.emit();
  }

  /** Trigger Event Emitter to Close Focus (Unauthenticated) Form */
  closeForm() {
    this.rdeService.closeForm.emit();
  }

  /** Trigger Event Emitter to Save Focus (Unauthenticated) Form */
  saveForm() {
    this.rdeService.saveForm.emit();
  }

  /** Trigger Event Emitter to Toggle Form Completed Property */

  toggleFormComplete() {
    this.rdeService.toggleFormComplete.emit();
  }

  /** Trigger Event Emitter to Submit RDE Form */
  submitForm() {
    this.rdeService.submitForm.emit();
  }

  /** Trigger Event Emitter to Cancel RDE Form */
  cancelForm() {
    this.rdeService.cancelForm.emit();
  }

  /** Handles footer link navigation */
  footerLinkClicked(customEvent): void {
    let url = 'http://www.symplr.com';
    if (customEvent.detail === 'contact') {
      url = url + '/customer-support';
    }
    window.open(url, '_blank');
  }
}
