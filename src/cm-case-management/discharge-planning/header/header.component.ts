import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component, EventEmitter, Input, Output } from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { HelpService } from 'src/cm-help/service/help.service';
import { OutSideClickDirective } from 'src/cm-core/directives/hide-on-click-outside.directive';
import { HCMService, MidasFunctions } from 'projects/cm-midas-api';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { MidasUser, Patient } from 'src/cm-model/public-api';
import { AuthenticationService, PatientService } from 'src/cm-services/public-api';
import { DomSanitizer } from '@angular/platform-browser';
@Component({
  selector: 'cm-app-header',
  standalone: true,
  imports: [CommonModule, CmCoreModule, OutSideClickDirective],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
})
export class HeaderComponent extends CleanUpComponent {
  protected showReview = false;
  /** attachModalRef is the BSModalRef for the Attachments dialog */
  private attachModalRef: BsModalRef;
  /** Inquiry mode (always false) */
  isInquiryMode = false;
  /** Constructor for current instance
  * @param helpService is the instance of Help service
  /** Focus Entry Form */
  theForm: UntypedFormGroup = this.getDefaultForm();

  @Input() isInquiry: boolean;
  @Input() disableFields: boolean;
 @Output() toggleSidebarEvent = new EventEmitter();
  constructor(
    protected modalService: BsModalService,
    protected hcmApiService: HCMService,
    protected fb: UntypedFormBuilder,
    protected helpService: HelpService,
    protected authenticationService: AuthenticationService,
    protected patientService: PatientService,
    private sanitizer: DomSanitizer
  ) {
    super();
  }

  /** getDefaultForm - Returns the default form, so it can be moved out of the variable declarations above
   * @return Returns the default form
   */

  private getDefaultForm() {
    return this.fb.group({
      Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
    });
  }

  /** countFiles */
  public CountFiles() {
    const f = new Filefunctions();
    return this.theForm ? f.CountFiles(this.theForm) : 0;
  }

  /** Get System Info, OpenItems Info, Currnt Patient/NonPatient Name, Encounter and Episode OID */
  launchCareport() {
    this.user = this.authenticationService.getUser();
    this.patient = this.patientService.getPatient();
    this.subSink.sink = this.hcmApiService
      .getHCMCarePortLaunchURL(
        this.user?.Code,
        this.patient?.Info?.PatientOID,
        this.patient?.Info?.EncounterOID,
        MidasFunctions.URC
      )
      .subscribe(
        (response) => {
          if (response) {
            this.careportURL = response;
            window.open(this.sanitizer.sanitize(SecurityContext.URL, response), '_blank', 'noreferrer');
          } else {
            this.careportURL = 'Problem in launching Careport URL';
          }
        },
        (err) => console.log(err)
      );
  }
  /**
   * Loads Help Documentation
   */
  public loadHelpDocument(): void {
    this.helpService?.loadHelpDocument('HCMDischargePlanning');
  }

  public emitSidebarChange() {
    this.toggleSidebarEvent.emit();
  }
}
