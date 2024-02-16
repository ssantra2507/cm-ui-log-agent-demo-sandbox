import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { HelpService } from 'src/cm-help/service/help.service';
import { FocusDefnType, UserFormForm } from 'projects/cm-midas-api';
import { RdeService } from 'src/cm-services/core/rde.service';
import { AuthenticationService, CoreService, LogoutReason } from 'src/cm-services/public-api';
import { Subscription } from 'rxjs';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { ISymplMenuItem } from '@symplr-ux/alloy-components/dist/types/model/SymplMenuItem.model';

/** Focus (Unauthenticated) Component */
@Component({
  selector: 'lib-focus-unauth-home',
  templateUrl: './focus-unauth-home.component.html',
  styleUrls: ['./focus-unauth-home.component.scss'],
})

/** Export Class for Focus (Unauthenticated) Component */
export class FocusUnauthHomeComponent extends CleanUpComponent implements OnInit, OnDestroy {
  /** Form Object OID */
  formOID: number;
  /** Form Item object */
  formItem: UserFormForm;
  /** form title */
  formTitle = '';
  /** form type */
  formType: FocusDefnType;
  /** launchForm Subscription */
  launchFormSubscription: Subscription;
  /** symplr Tools Menu array */
  protected symplMenuItems: ISymplMenuItem[] = [];
  /**
   * Creates an instance of Focus (Unauthenticated) component.
   * @param authenticationService is the instance of AuthenticationService
   * @param coreService is the instance of CoreService
   * @param route is the instance of ActivatedRoute
   * @param router Router used for navigation and/or accessing navigation URL
   * @param rdeService - RdeService used for REST calls and core functionality
   * @param helpService is the instance of Help Service.
   */
  constructor(
    private authenticationService: AuthenticationService,
    private coreService: CoreService,
    private route: ActivatedRoute,
    public router: Router,
    public rdeService: RdeService,
    protected helpService: HelpService
  ) {
    super();
    this.rdeService.isReady.next(false);
    // Launches form based on app-footer-rde event
    this.launchFormSubscription = this.rdeService.launchForm.subscribe(() => {
      this.router.navigate(['/focus/forms/' + this.formOID]);
    });
  }

  /** destroy */
  ngOnDestroy(): void {
    this.rdeService.cleanupHeader();
    this.rdeService.stopTimeout();
    /** Destroy app-footer subscriptions */
    this.launchFormSubscription.unsubscribe();
    super.ngOnDestroy();
  }

  /** initialization of lists and forms */
  ngOnInit() {
    // Flag appropriate app-footer-rde buttons
    this.rdeService.formEntry = false;

    // reset selected patient if user reached this through redirect
    this.rdeService.selectedPatient = null;
    this.rdeService.startTimeout('FOCUS');

    // Get Form OID
    this.formOID = Number(this.route.snapshot.paramMap.get('FormOID'));

    // Form OID Required
    if (this.formOID) {
      // forces refresh
      this.router.routeReuseStrategy.shouldReuseRoute = () => false;
      // Get Form Item based on Focus OID
      const getParams = {
        BasicInfoOnly: true,
        FormOID: this.formOID,
      };
      this.subSink.sink = this.coreService.requestUserFormGet(getParams).subscribe(
        (formData) => {
          this.formItem = formData;
          this.formType = this.formItem.Type;
          // Protect against manual URL FormOID updates
          if (this.validateFormOID() === true) {
            // Set form title
            console.log('this.formType', this.formType);
            this.formTitle =
              this.formType === FocusDefnType.Patient ? 'Select a Patient' : 'Select a Patient and Encounter';
            this.rdeService.rdeFormName = this.formItem.Name;
            this.rdeService.showFormHeader(true);
            this.rdeService.isReady.next(true);
          }
        },
        // Error: Typically due to invalid FormOID
        () => {
          console.log('Check Focus ID in URL: May be invalid');
          this.authenticationService.logout(LogoutReason.Manual);
        }
      );
    } else {
      console.log('Check Focus ID in URL: May be required');
      this.authenticationService.logout(LogoutReason.Manual);
    }
    // Define symplr Tools Menu
    this.symplMenuItems = [
      {
        key: 'help',
        text: 'Help',
        icon: 'si-help-circle',
      },
    ];
  }

  /** symplr Tools Menu Selection */
  onToolsMenuClick(menuItemKey: string): void {
    switch (menuItemKey) {
      case 'help':
        this.loadHelpDocument();
        return;
    }
  }

  /** validate form and redirect user, if applicable */
  validateFormOID() {
    //  Redirect to /focus/ if form requires user authentication or if form is not a Patient or Encounter form
    if (
      this.formItem.AuthenticationRequired ||
      (this.formType !== FocusDefnType.Patient && this.formType !== FocusDefnType.Encounter)
    ) {
      console.log('Check Focus ID in URL: May require authorization or be invalid focus type');
      this.authenticationService.logout(LogoutReason.Manual);
      return false;
    }
    return true;
  }

  /**
   * Loads Help Documentation
   */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('Lookup_FocusLookup');
  }
}
