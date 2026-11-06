import { CUSTOM_ELEMENTS_SCHEMA, Component, Input, OnInit, SecurityContext, ViewEncapsulation, ChangeDetectionStrategy } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { MidasUser, Patient } from 'src/cm-model/public-api';
import { DomSanitizer } from '@angular/platform-browser';
import { AuthenticationService, PatientService } from 'src/cm-services/public-api';
import { HCMService } from 'projects/cm-midas-api';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';

import { CmCoreModule } from 'src/cm-core/cm-core.module';

/** About component represents the Information about the CM Angular Application */
@Component({
  selector: 'app-hcm-careport-launch',
  templateUrl: './careport-launch.component.html',
  styleUrls: ['./careport-launch.component.scss'],
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CmCoreModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  encapsulation: ViewEncapsulation.None,
})
/**
 * AboutComponent serves as the main class for the About Component.
 */
export class CareportLaunchComponent extends CleanUpComponent implements OnInit {
  user: MidasUser;
  /** Patient */
  patient: Patient;
  careportURL: string = '';
  @Input() functionCode: string;
  @Input() disableFields: Boolean;

  /** class constructor
   * @param homeService is the service that manages the Home Page
   * @param modalRef  Modal Object Reference which is the NGX-Bootstrap object for this modal.
   * @param authenticationService  authentication service - needs to be public for unit tests.
   * @param modalService  Modal Service
   * @param openitemsService  Open Items Service
   * @param patientService is the instance of Patient Service
   * @param deviceDetectService is the instance of DeviceDetector Service
   */
  constructor(
    private hcmApiService: HCMService,
    public modalRef: BsModalRef,
    public authenticationService: AuthenticationService,
    private patientService: PatientService,
    private sanitizer: DomSanitizer
  ) {
    super();
  }

  /** ngOnInit - initializes the form   */
  ngOnInit() {}

  /**  close - closes the modal  */
  close() {
    this.modalRef.hide();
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
        this.functionCode
      )
      .subscribe({
        next: (response: string) => {
          if (response) {
            this.careportURL = response;
            window.open(this.sanitizer.sanitize(SecurityContext.URL, response), '_blank', 'noreferrer');
          } else {
            this.careportURL = 'Problem in launching Careport URL';
          }
        },
        error: (err) => console.log(err),
      });
  }
}
