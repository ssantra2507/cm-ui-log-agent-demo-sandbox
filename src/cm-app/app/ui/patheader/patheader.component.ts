import { Component, OnInit, AfterViewInit, ChangeDetectorRef, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { Patient } from 'src/cm-model/public-api';
import { AuthenticationService, PatientService } from 'src/cm-services/public-api';
import { EmployeeHeaderDetail } from 'src/cm-services/core/patient.service';
import { Router, ActivatedRoute } from '@angular/router';
import { fieldMarkupText, Utilities } from 'src/cm-core/classes/utilities';
import { Subscription } from 'rxjs';

/** component declaration for the patient header */
@Component({
  standalone: false,
  selector: 'app-patheader',
  templateUrl: './patheader.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./patheader.component.scss'],
})

/** patient header component declaration */
export class PatHeaderComponent implements OnInit, AfterViewInit, OnDestroy {
  /** patient is the current active patient. */
  patient: Patient;

  /** patientSub is the active subscription to Patient Service. */
  patientSub: Subscription;

  /** fieldMarkupText function to be local so that template can use it */
  fieldMarkupText = fieldMarkupText;

  /** constructor for the patient header component
   * @param authenticationService is the authentication service used to manage user authentication and preferences
   * @param patientService is the service used for loading the patient information into this component
   * @param route is the current active route
   * @param router is the router
   */
  constructor(
    public authenticationService: AuthenticationService,
    public patientService: PatientService,
    public route: ActivatedRoute,
    public router: Router,
    private cd: ChangeDetectorRef,
    public utils: Utilities
  ) {
    this.patientSub = patientService.patientChange.subscribe((value) => {
      this.patient = value;
    });
  }

  /** ngOnInit initializes the patient header, and gets the initial patient. */
  ngOnInit() {
    if (this.patientService.isPatientSelected()) {
      this.patient = this.patientService.getPatient();
    }
    this.patientService.initializeExpansion();
    this.isPatientExplorerRoute();
  }

  /** ngOnDestroy to unsubscribe from the patientService */
  ngOnDestroy() {
    this.patientSub.unsubscribe();
  }

  /** ngAfterViewInit is used to check the status of the NonPatientName and Expansion to format the header correctly */
  ngAfterViewInit() {
    if (this.patientService.getNonPatientName() && this.getExpansion()) {
      this.patientService.toggleExpansion();
    }
    this.cd.detectChanges();
  }

  /** toggleExpansion - Hides and shows the expanded view of the patient header */
  toggleExpansion() {
    this.patientService.toggleExpansion();
  }

  /** gets the current expansion state of the patient header
   * @return boolean with true if the header is expanded, false if its contracted
   */
  getExpansion() {
    return this.patientService.expanded;
  }

  /** removeMarkup removes special characters from data in the string sent into this function
   * @param input string to be cleaned up
   * @return cleaned up string
   */
  removeMarkup(input: string): string {
    if (input) {
      return input.replace(/([^a-zA-Z])+$/, '');
    } else {
      return '';
    }
  }
  /** getfieldMarkup will remove the contents of the field if it is blocked for privacy
   * and show -- if the field is empty.  Additionally, it will run the text through removeMarkup if needed.
   * @param field is the name of the field to reference.
   * @return value of the field if it is public, emptystring if it is private, -- if it is null, empty if it is not found.
   */
  fieldMarkup(field: string) {
    const patient = this.patientService.getPatient();
    let value = null;
    if (patient) {
      if (patient.PrivacyProfileInfo) {
        if (field.indexOf('.') > 0) {
          const splitted = field.split('.');
          let fld = patient.PrivacyProfileInfo;
          for (const item of splitted) {
            fld = fld[item];
            value = fld;
            if (fld === null) {
              break;
            }
          }
        } else {
          value = patient.PrivacyProfileInfo[field];
        }
        return fieldMarkupText(value);
      }
    }
    return '';
  }

  /** isPrivate returns true if the field value is a private value.
   * @param field is the name of the field to reference.
   * @return boolean true if the field is private, false if it is not.
   */
  isPrivate(field: string) {
    const patient = this.patientService.getPatient();

    let value = null;
    if (patient) {
      if (patient.PrivacyProfileInfo) {
        if (field.indexOf('.') > 0) {
          const splitted = field.split('.');
          let fld = patient.PrivacyProfileInfo;
          for (const item of splitted) {
            fld = fld[item];
            value = fld;
            if (fld === null) {
              break;
            }
          }
        } else {
          value = patient.PrivacyProfileInfo[field];
        }
        return value === '<Blocked>';
      }
    }
  }

  /** isNewPatient returns true if this is a new patient.
   * @return boolean true if the patient is a new patient, false if it is not.
   */
  isNewPatient(): boolean {
    const patient = this.patientService.getPatient();
    return patient?.PrivacyProfileInfo?.PatientOID === 0;
  }

  /** isEmployeeFieldBlocked returns true if the employee field value is blocked by privacy profile.
   * @param value the field value to check
   * @return boolean true if the value is '<Blocked>', false otherwise
   */
  isEmployeeFieldBlocked(value: string | undefined): boolean {
    return value === '<Blocked>';
  }

  /** Checks if current route is Patient Explorer, used to toggle the disabled state of the E button */
  isPatientExplorerRoute() {
    /*
    if (!this.route.snapshot.firstChild) {
      return false;
    }
    return this.route.snapshot.firstChild.url[0].path === 'pt-explorer';*/
    return this.patientService.inExplorer;
  }

  /** handlePTLink is used to determine where in patient explorer to open the tree to */
  handlePTLink() {
    const fromPatHeader = true;
    let eoid = this.patient.Info.EpisodeOID;
    let functioncode = '';
    if (this.router.url.split('/')[2] === 'medical-history' || this.router.url.split('/')[2] === 'member-relations') {
      functioncode = this.router.url.split('/')[3];
    } else if (this.router.url.split('/')[1] === 'registration') {
      functioncode = this.router.url.split('/')[2];
    } else {
      functioncode = this.router.url.split('/')[3];
      if (eoid === undefined) {
        eoid = Number(this.router.url.split('/')[6]); // 6 will be episodeOId  '/risk-mgmt/event/RE/247567/19419/1442/0
      }
    }

    const focusName = this.patient.FocusName;

    this.router.navigate(['/pt-explorer/', 'NAV', this.patient.Info.PatientOID, this.patient.Info.EncounterOID], {
      queryParams: { fromPatHeader, eoid, functioncode, focusName },
    });
  }

  /** Return if it is a Focus Process */
  isFocusProcess() {
    return this.patientService.focusProcess;
  }

  /** hasEmployee returns true when the header is showing an employee-keyed context (Workers Comp /
   *  Employee Health). Tightly guards the employee rendering branch so normal patient/encounter and
   *  plain non-patient headers are unaffected. */
  hasEmployee(): boolean {
    return !!this.patientService.getEmployeeDetail();
  }

  /** employee returns the current employee detail for the collapsible Employee bar (or null). */
  get employee(): EmployeeHeaderDetail | null {
    return this.patientService.getEmployeeDetail();
  }
}
