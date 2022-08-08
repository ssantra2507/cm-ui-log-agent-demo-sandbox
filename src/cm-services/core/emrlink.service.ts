import { Injectable } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api';

/** injectable definition, provided in root */
@Injectable({
  providedIn: 'root',
})

/** Export class for the EMR link service. This service is used to provide EMR Linking functionality for RDE */
export class EMRLinkService {
  /** emrlink URL used */
  public originalSource = false;

  /** emr service calls completed */
  public isReady = new BehaviorSubject<boolean>(false);

  /** siteParameters - A JSON object containing all of the site parameters, all instantiated to false */
  public siteParameters = {
    EnableEMRLinking: false,
    EnableEMRLinkingFacilityEventDate: false,
    EnableEMRLinkingFormID: false,
    EnableEMRLinkingPatLookup: false,
    EnableEMRLinkingPatVerificationBypass: false,
  };

  /** urlParameters - A JSON object containing all of the parameters that can be received in a URL Querystring
   * all instantiated to 'null' with exception of 'InternalID' which needs to be set immediately for automation within rde-home component
   */
  public urlParameters = {
    InternalID: this.route.snapshot.queryParamMap.get('InternalID'),
    FacilityOID: '',
    FacilityName: '',
    IDNumber: '',
    LastName: '',
    FirstName: '',
  };

  /** bypassOptions - A JSON object containing bypass options for RDE Form Entry, all instantiated to false */
  public bypassOptions = {
    facilityEventDateLookup: false,
    encounterLookup: false,
    encounterSelect: false,
  };

  /** Constructor for EMRLinking Service
   * @param route - The activated route to pull querystrings from
   * @param router - router, used to navigate
   * @param apiCoreService - Core Service, used to access Cache backend through API.
   */
  public constructor(private route: ActivatedRoute, private router: Router, private apiCoreService: ApiCoreService) {
    this.loadParameters();
  }

  /** get URL Query and EMR Linking site parameter values */
  private loadParameters(): void {
    //  NOTE: Site Parameter 'ENABLE EMR LINKING FORM ID' is not necessary for Angular implementation.
    //        Excluded to minimize number of REST calls
    this.apiCoreService.getSiteParameter('ENABLE EMR LINKING').subscribe((parameter) => {
      // URL Parameters
      //  Note: After API refactor url parameters were being reset when called separately due to this subscription being
      //        executed twice.  First pass url parameters were set, Second they were reset (to null)
      //        Can research why, but for now moving forward.
      this.loadURLParameters();
      // Site Parameters
      if (parameter === 'Y') {
        this.siteParameters.EnableEMRLinking = true;

        // Get all other EMR Link parameters if ENABLE EMR LINKING is true
        //  These are nested within one another to ensure all values returned before updating isReady observable
        //  This can be adjusted if/when a single REST service is made for retrieving all parameter values
        this.apiCoreService.getSiteParameter('ENABLE EMR LINKING FACILITY/EVENT DATE').subscribe((param1) => {
          if (param1 === 'Y') {
            this.siteParameters.EnableEMRLinkingFacilityEventDate = true;
            // set EMR Link Bypass Option #1 (Bypass Facility and Event Date Entry)
            if (this.urlParameters.FacilityName) {
              this.bypassOptions.facilityEventDateLookup = true;
            }
          }
          // nested
          this.apiCoreService.getSiteParameter('ENABLE EMR LINKING PAT LOOKUP').subscribe((param2) => {
            if (param2 === 'Y') {
              this.siteParameters.EnableEMRLinkingPatLookup = true;
              // set EMR Link Bypass Option #2 (Lokup Encounters)
              if (this.urlParameters.IDNumber || (this.urlParameters.LastName && this.urlParameters.FirstName)) {
                this.bypassOptions.encounterLookup = true;
              }
            }
            // nested
            this.apiCoreService.getSiteParameter('ENABLE EMR LINKING PAT VERIFICATION BYPASS').subscribe((param3) => {
              if (param3 === 'Y') {
                this.siteParameters.EnableEMRLinkingPatVerificationBypass = true;
                // set EMR Link Bypass Option #3 (Auto Select Encounter)
                if (
                  this.urlParameters.FacilityName ||
                  this.urlParameters.IDNumber ||
                  (this.urlParameters.LastName && this.urlParameters.FirstName)
                ) {
                  this.bypassOptions.encounterSelect = true;
                }
              }
              // All Site Parameters returned
              this.isReady.next(true);
            });
          });
        });
      }
    });
  }

  /** get URL Query Parameters */
  private loadURLParameters(): void {
    this.urlParameters.InternalID = this.route.snapshot.queryParamMap.get('InternalID');
    this.urlParameters.FacilityOID = this.route.snapshot.queryParamMap.get('FacilityOID');
    this.urlParameters.FacilityName = this.route.snapshot.queryParamMap.get('FacilityName');
    this.urlParameters.IDNumber = this.route.snapshot.queryParamMap.get('IDNumber');
    this.urlParameters.LastName = this.route.snapshot.queryParamMap.get('LastName');
    this.urlParameters.FirstName = this.route.snapshot.queryParamMap.get('FirstName');
    // Update originalSource if any encounter-identifying parameter sent
    if (
      this.urlParameters.IDNumber ||
      this.urlParameters.FacilityName ||
      (this.urlParameters.LastName && this.urlParameters.FirstName)
    ) {
      this.originalSource = true;
    }
  }

  /** reset URL and Site Parameters
   *  used primarily for allowing users to reset RDE form after inital data entry from EMR Link
   */
  public resetParameters(): void {
    this.siteParameters.EnableEMRLinking = false;
    this.siteParameters.EnableEMRLinkingFacilityEventDate = false;
    this.siteParameters.EnableEMRLinkingFormID = false;
    this.siteParameters.EnableEMRLinkingPatLookup = false;
    this.siteParameters.EnableEMRLinkingPatVerificationBypass = false;

    this.urlParameters.InternalID = '';
    this.urlParameters.FacilityOID = '';
    this.urlParameters.FacilityName = '';
    this.urlParameters.IDNumber = '';
    this.urlParameters.LastName = '';
    this.urlParameters.FirstName = '';

    this.bypassOptions.facilityEventDateLookup = false;
    this.bypassOptions.encounterLookup = false;
    this.bypassOptions.encounterSelect = false;

    this.originalSource = false;
  }
}
