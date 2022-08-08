import { Component, OnInit, OnDestroy } from '@angular/core';
import { AuthenticationService, PatientService } from 'src/cm-services/public-api';
import { RdeService } from 'src/cm-services/core/rde.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';

/** component selector for the layout component */
@Component({
  selector: 'app-layout',
  templateUrl: './layout.component.html',
  styleUrls: ['./layout.component.scss'],
})

/** layout component is the main container which manages the website's layout.  It contains
 * a header, footer, sidebar, and a main window.
 */
export class LayoutComponent implements OnInit, OnDestroy {
  /** we'll use this flag to show/hide the rde form grey header */
  showRdeFormHeader = false;

  /** constructor for the layout component
   * @param authenticationService is the authentication service used for user information and authentication
   * @param patientService is the patient service used for the Patient Header
   * @param rdeService is the RDE Service used to manage core RDE functionality
   * @param commonProperties is the instance of commonProperties
   */
  constructor(
    public authenticationService: AuthenticationService,
    private patientService: PatientService,
    public rdeService: RdeService,
    private commonProperties: CommonPropertiesService
  ) {}

  /** ngOnInit checks for the body width and sets the open or closed status for the sidebar */
  ngOnInit() {
    setTimeout(() => {
      if (
        this.authenticationService?.isAppModeRDE() ||
        this.authenticationService?.isAppModeFOCUSRDE() ||
        (!this.commonProperties.getShowFavorites() && !this.commonProperties.getShowReminderNotes()) ||
        document.documentElement.clientWidth < 968
      ) {
        this.authenticationService.setSideBarState(false, false);
      } else {
        this.authenticationService.updateSideBarState();
      }
    }, 10);

    this.rdeService.notifyFormHeader.subscribe((selectedForm) => {
      this.showRdeFormHeader = selectedForm;
      if (selectedForm) {
        this.authenticationService.setSideBarState(false, false);
      }
    });
  }

  /** used to unsubscribe listeners */
  ngOnDestroy() {
    this.rdeService.notifyFormHeader.unsubscribe();
  }

  /** resize form is a dummy call, but causes the DOM to be updated when called. */
  resizeForm() {
    // Do Nothing
  }

  /** isAuthenticated tells whether or not the application is authenticated
   * @return boolean flag to determine if the application is authenticated
   */
  isAuthenticated() {
    return this.authenticationService.isAuthenticated();
  }

  /** isPatientSelected tells whether or not a patient is currently selected
   * @return boolean flag which tells whether or not there's an active patient in the patient header
   */
  isPatientSelected() {
    return this.authenticationService.isAuthenticated() && this.patientService.isPatientSelected();
  }

  /** toggleSideNav toggles the state of the sidebar (collapsed or expanded) */
  toggleSideNav() {
    this.authenticationService.setSideBarState(!this.authenticationService.getSideBarState(), true);
  }

  /** onSidebarTogglerClicked calls the toggleSideNav
   * @param event is the event which is sent in when the sidebar is toggled, currently doing nothing with this.
   */
  onSidebarTogglerClicked() {
    this.toggleSideNav();
  }
}
