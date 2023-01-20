import { Component, OnInit, VERSION, SecurityContext } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { MidasUser, Patient, CMComponent } from 'src/cm-model/public-api';
import { DomSanitizer } from '@angular/platform-browser';
import { AuthenticationService, OpenitemsService, HomeService, PatientService } from 'src/cm-services/public-api';
import { DeviceDetectorService } from 'ngx-device-detector';
import { SystemInfo } from 'projects/cm-midas-api';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { environment } from '../../environments/environment';

/** About component represents the Information about the CM Angular Application */
@Component({
  selector: 'app-cm-about',
  templateUrl: './about.component.html',
  styleUrls: ['./about.component.scss'],
})
/**
 * AboutComponent serves as the main class for the About Component.
 */
export class AboutComponent extends CleanUpComponent implements OnInit {
  /** the title of the form */
  title = 'About Midas Care Management';
  /** aboutInfo string representing the complete information about the System */
  aboutInfo: string;
  /** Care Management Version : For ex: 10.1.2 */
  careMgmtVersion: string;
  /** temp variable to hold the info */
  info: string;
  /** Midas Plus URL */
  midasPlusURL: string;
  /** Conduent URL */
  conduentURL: string;
  /** System Details */
  systemDetails: SystemInfo;
  /** Midas User */
  user: MidasUser;
  /** Patient */
  patient: Patient;
  /** Non Patient Name */
  nonPatient: string;
  /** counter */
  c: number;
  /** Machine IP address */
  machineIP: string;
  /** List of CM Open Items */
  openItems: CMComponent[];
  /** Array to hold the patient infomation from openitems */
  patInfo: string[];
  /** Device Type */
  deviceType: string;

  public buildTimeStamp: string = environment.timestamp;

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
    public homeService: HomeService,
    public modalRef: BsModalRef,
    private authenticationService: AuthenticationService,
    private openitemsService: OpenitemsService,
    private patientService: PatientService,
    private deviceDetectService: DeviceDetectorService,
    private sanitizer: DomSanitizer
  ) {
    super();
  }

  /** ngOnInit - initializes the form   */
  ngOnInit() {
    this.user = this.authenticationService.getUser();
    // Ideally this.openitems would be populated from a subscription and not need to be maintained
    this.openItems = this.openitemsService.getItemList();
    if (this.patientService?.getLastPatient) {
      this.patient = this.patientService.getLastPatient();
      this.nonPatient = this.patientService.getNonPatientName();
    }
    this.c = 0;
    this.deviceType = '';
    this.getAboutInfo();
  }

  /**  close - closes the modal  */
  close() {
    this.modalRef.hide();
  }

  /** Get the Information about CM Angular Application
   * This function has two nested service calls(subscriber).getIPAddress and getSystemDetails
   * In case of any exception to getIPAddress call, getSystemDetails should not be stopped
   * Making call to getAboutInfoError which will set the Machine IP value to'' and also call getSystemDetails
   */
  getAboutInfo() {
    this.subSink.sink = this.homeService.getIPAddress().subscribe(
      (response) => {
        if (response) {
          this.machineIP = response;
          this.getSystemDetails();
        } else {
          this.getAboutInfoError();
        }
      },
      (err) => {
        console.log(err);
        this.getAboutInfoError();
      }
    );
  }
  /** This method will be invoked whenever there is some error or exception in the getAboutInfo function  */
  getAboutInfoError() {
    this.machineIP = '';
    this.getSystemDetails();
  }

  /** Get System Info, OpenItems Info, Currnt Patient/NonPatient Name, Encounter and Episode OID */
  getSystemDetails() {
    this.subSink.sink = this.homeService.getSystemInfo().subscribe(
      (response) => {
        if (response) {
          this.systemDetails = response;
          this.careMgmtVersion = this.systemDetails.DisplayVersion ?? '';
          this.midasPlusURL = this.systemDetails.URLMidasPlus
            ? this.sanitizer.sanitize(SecurityContext.URL, 'https://' + this.systemDetails.URLMidasPlus)
            : '';
          this.info =
            'Copyright' +
            '\u00A9' +
            ' 1987-' +
            new Date().getFullYear() +
            ', Midas Healthcare Analytics Solutions.' +
            '\n' +
            'Midas' +
            '\u2122' +
            ' System ' +
            '\n' +
            'Certain restrictions may apply.';
          this.info += '\n' + '\n';
          this.info +=
            'Current User: ' + '  ' + this.user.Code + ', ' + this.user.Name + ', ' + 'OID =' + this.user.OID + '\n';
          this.info += 'SessionID: ' + this.authenticationService.getSessionId() + '\n';
          this.info += 'Cache Server: ' + this.systemDetails.ServerName.toLowerCase();
          this.info += this.systemDetails.ServerName ? '\n' : '';
          this.info += 'Cache Database: ' + this.systemDetails.Namespace;
          this.info += this.systemDetails.Namespace ? '\n' : '';
          this.info += 'Cache Version: ' + this.systemDetails.CacheVersion;
          this.info += this.systemDetails.CacheVersion ? '\n' : '';
          this.info += 'Midas Database Version: ' + this.systemDetails.DBVersion;
          this.info += this.systemDetails.DBVersion ? '\n' : '';
          this.info += 'Deployment Patch Level: ' + this.systemDetails.Patchlevel;
          this.info += this.systemDetails.Patchlevel ? '\n' : '';
          this.info += 'Keyoti Version: ' + this.authenticationService.Config.SpellCheckVersion + '\n';
          this.info += this.authenticationService.Config.SpellCheckVersion ? '\n' : '';
          this.info += 'System Environment Info: ' + '\n';
          this.info += 'Machine: ' + this.machineIP;
          this.info += this.machineIP ? '\n' : '';
          this.info += 'User Agent: ' + this.deviceDetectService.userAgent + '\n';
          this.info += 'Browser: ' + this.deviceDetectService.browser + '\n';
          this.info += 'Browser Version: ' + this.deviceDetectService.browser_version + '\n';
          this.info += 'OS: ' + this.deviceDetectService.os + '\n';
          this.info += 'OS Version: ' + this.deviceDetectService.os_version + '\n';
          if (this.deviceDetectService.isDesktop()) {
            this.deviceType = 'Desktop';
          } else if (this.deviceDetectService.isMobile()) {
            this.deviceType = 'Mobile';
          } else if (this.deviceDetectService.isTablet()) {
            this.deviceType = 'Tablet';
          }
          this.info += 'Device Type: ' + this.deviceType;
          this.info += this.deviceType ? '\n' : '';
          this.info += 'Angular Version: ' + VERSION.full + '\n';
          this.info += VERSION ? '\n' : '';
          this.info = this.getCurrentPatientInfo();
          this.info = this.getOpenPages();
          this.aboutInfo = this.info;
        } else {
          this.info = 'Problem in getting the System Data';
        }
      },
      (err) => console.log(err)
    );
  }

  /** getOpenPages */
  getOpenPages(): string {
    if (this.openItems) {
      this.info += '\n' + 'Open Pages:';
      for (const item of this.openItems) {
        if (!item.isHidden || item.name === 'Home') {
          if (this.c > 0) {
            this.info += ',';
          }
          this.info += item.name;
          this.c += 1;
        }
      }
    }
    return this.info;
  }

  /** get Current Patient or Non Patient Info */
  getCurrentPatientInfo(): string {
    if (this.openItems) {
      for (const item of this.openItems) {
        if (item.componentKey !== '') {
          this.patInfo = item.componentKey.split('|');
          if (this.patInfo?.length > 0) {
            if (item.selected) {
              this.info += this.patInfo[0] ? (this.info = 'Current Function:' + this.patInfo[0]) : (this.info = '');
              this.info += item.name ? (this.info = ',' + item.name + '\n') : (this.info = '');

              if (this.nonPatient && this.nonPatient !== '') {
                this.info += this.nonPatient
                  ? (this.info = 'Non Patient Name:' + this.nonPatient + '\n')
                  : (this.info = '');
                this.info += this.patInfo[3]
                  ? (this.info = 'Current Episode OID =' + this.patInfo[3] + '\n')
                  : (this.info = '');
              } else {
                if (this.patient?.Info) {
                  this.info += this.patient.Info.Name
                    ? (this.info = 'Current Patient Name:' + this.patient.Info.Name)
                    : (this.info = '');
                  this.info += this.patient.Info.PatientOID
                    ? (this.info = ',' + 'OID =' + this.patient.Info.PatientOID + '\n')
                    : (this.info = '');

                  this.info += this.patient.Info.EncounterOID
                    ? (this.info = 'Current Encounter: OID =' + this.patient.Info.EncounterOID + '\n')
                    : (this.info = '');
                  this.info += this.patient.Info.EpisodeOID
                    ? (this.info = 'Current Episode: OID =' + this.patient.Info.EpisodeOID + '\n')
                    : (this.info = '');
                }
              }
            }
          }
        }
      }
    }
    return this.info;
  }
}
