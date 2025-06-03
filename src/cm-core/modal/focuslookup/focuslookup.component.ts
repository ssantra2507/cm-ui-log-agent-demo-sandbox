import { Component, OnInit, ViewChild } from '@angular/core';
import { NgModel } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import {
  DictTerm,
  FocusDefnType,
  FocusLookupByIDAllTypesResult,
  FunctionLevel,
  MidasFunctions,
  PatLUResultsFunctionSpecific,
  PatLUResultsPatient,
} from 'projects/cm-midas-api';
import { Observable, of } from 'rxjs';
import { map, switchMap, take, tap } from 'rxjs/operators';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { FocusService } from 'src/cm-services/core/focus.service';
import {
  AuthenticationService,
  CoreService,
  DictionaryService,
  EncounterService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { MidasUser } from 'src/cm-model/user';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { PillEntity } from 'src/cm-model/core';
import { ISymplrBreadCrumb } from 'src/cm-model/breadCrumb.model';
import { Navigation } from '../../classes/navigation';
import { isIOSDevice, Utilities } from '../../classes/utilities';
import { PatientlookupComponent } from '../patientlookup/patientlookup.component';
import { ProcesslookupComponent } from '../processlookup/processlookup.component';
import { SelectfocusComponent } from '../selectfocus/selectfocus.component';
export interface FocusSearchEntity extends PillEntity {
  Title: string;
}

type InitParams = {
  PatientOID: number;
  EncounterOID: number;
  FormOID: number;
  EpisodeOID: number;
};
/**
 * Focus Lookup component represents the page that comes up from the top level menu and allows the user to search for
 * a focus study.  This will allow bringing up module forms.
 */
@Component({
  selector: 'cm-core-focuslookup',
  templateUrl: './focuslookup.component.html',
  styleUrls: ['./focuslookup.component.scss'],
})
/**
 * FocuslookupComponent serves as the main class for the Focus Lookup Component.
 */
export class FocuslookupComponent extends OpenComponent<FocusSearchEntity> implements OnInit {
  protected breadCrumbData: ISymplrBreadCrumb[] = [{ key: 'Focus Studies', text: 'Focus Studies' }]; // Default values need to set

  /** the search form element */
  @ViewChild('searchForm') searchForm: NgModel;
  /** object containing message panel */
  messageRef: BsModalRef;
  /** episodeSelectRef is the object used for any focus instance or episode selections */
  episodeSelectRef: BsModalRef;
  /** the title of the form */
  title = 'Focus Entry Lookup';
  /**  Facility: Used as a search parameter  */
  focus: DictTerm = null;
  /**  Focus ID: Used as a search parameter  */
  focusId = '';
  /**  Previous Focus ID: Used as a search parameter  */
  previousFocusId = '';
  /** Error Message */
  focusIdErrorMessage = '';
  /** object containing Lookup ref */
  lookupRef: BsModalRef;
  /** nv - navigation Variable for navigating to other features */
  nv: Navigation;
  /** Parameters to pass though navigation */
  navParams = {};
  /** User Focus Permissions */
  userFocusPermissions: string = '';
  /** UI Function Code (CM Focus combines multiple database Function Codes in new UI) */
  uiFunctionCode: string;
  /** DB Function Code is the database function code */
  dbFunctionCode: MidasFunctions;
  /** Boolean going to form */
  goingToForm = false;
  /** isInquiry Determines whether or not the loaded form is in inquiry mode */
  isInquiry = false;
  /** selectedEncounter - When coming to focus lookup from worklist, an encounter may be selected */
  selectedEncounter: {};
  /** selectedPatient - When coming to focus lookup from worklist, a patient may be selected */
  selectedPatient: PatLUResultsPatient;
  /** selectedPatientText - When coming to focus lookup from worklist, text to show. */
  selectedPatientText: string;
  /** FocusType - A string indicating whether this is an encounter or patient focus selection */
  focusType = '';
  cmFunction: CMFunction;
  entryResponse: boolean;
  inquiryResponse: unknown;
  entryFunctionCode: string;
  inquiryFunctionCode: string;
  hasEntryAccess: boolean;
  hasInquiryAccess: boolean;
  newInquiryResponse: number;
  newFocusId: number;
  functionCode: string;
  public isIOSDevice = isIOSDevice;
  /** class constructor
   * @param modalRef - Modal Object Reference which is the NGX-Bootstrap object for this modal.
   * @param patientservice - Patient Service
   * @param authservice - authentication service - needs to be public for unit tests.
   * @param toastr - Toaster Service
   * @param router - Router
   * @param modalService - Modal Service
   * @param openitemsService - Open Items Service
   * @param helpService is the instance of Help Service
   */
  constructor(
    public modalRef: BsModalRef,
    private toastr: ToastrService,
    protected router: Router,
    private patientservice: PatientService,
    public authservice: AuthenticationService,
    protected modalService: BsModalService,
    private openitemsService: OpenitemsService,
    private lockingService: LockingService,
    private focusService: FocusService,
    private coreService: CoreService,
    private encounterService: EncounterService,
    protected helpService: HelpService,
    private dictService: DictionaryService,
    protected toastService: ToastNotificationService,
    private route: ActivatedRoute
  ) {
    super(openitemsService, modalService, router);
    this.nv = new Navigation(
      this.toastr,
      this.toastService,
      this.router,
      this.authservice,
      this.modalService,
      this.openitemsService,
      this.lockingService,
      this.encounterService
    );
  }
  protected getDataToStore(): string | FocusSearchEntity {
    return {
      Title: this.title,
    };
  }
  /** ngOnInit - initializes the form   */
  ngOnInit(): void {
    const user = this.authservice.getUser();
    // this.midasUser = this.authenticationService.getUser();
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode');
    // clear patient
    this.patientservice.clearPatient();
    // Set up to properly call initializePageTracking
    if (user?.SessionID) {
      this.initializePageTracking({ functionCode: this.functionCode });
    }
    // Get Title
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    this.cmFunction?.FunctionCode === MidasFunctions.FD && this.cmFunction?.DisplayName === 'Focus Definition'
      ? (this.title = `${this.cmFunction?.DisplayName}`)
      : (this.title = 'Focus lookup');
    // Handle Permissions
    if (this.uiFunctionCode === 'WKLST') {
      this.focusType = this.userFocusPermissions === 'E,' ? 'Encounter ' : 'Patient ';
    } else if (this.uiFunctionCode === 'ANGFE') {
      if (this.authservice.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.FEE, true, false)) {
        this.userFocusPermissions += 'E,';
      }
      // FPE - Focus Patient
      if (this.authservice.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.FPE, true, false)) {
        this.userFocusPermissions += 'P,';
      }
      // FPRE - Focus Process
      if (this.authservice.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.FPRE, true, false)) {
        this.userFocusPermissions += 'PR,';
      }
      // FCI - Patient or Encounter Inquiry (for mixed security permission cases)
      if (this.authservice.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.FCI, true, false, false)) {
        if (!this.userFocusPermissions.includes('P,')) this.userFocusPermissions += 'P,';
        if (!this.userFocusPermissions.includes('E,')) this.userFocusPermissions += 'E,';
      }
    } else if (this.uiFunctionCode === 'ANGFI') {
      this.isInquiry = true;
      // Inquiry Function code for Encounter/Patient Type focus is FCI so we need to allow both Encounter and Patient Focus Lookup
      if (this.authservice.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.FCI, true, false, false)) {
        if (!this.userFocusPermissions.includes('P,')) this.userFocusPermissions += 'P,';
        if (!this.userFocusPermissions.includes('E,')) this.userFocusPermissions += 'E,';
      }
      // FPRI is the code for inquiry for process
      if (this.authservice.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.FPRI, true, false, false)) {
        if (!this.userFocusPermissions.includes('PR,')) this.userFocusPermissions += 'PR,';
      }
    } else {
      // Critical Error
    }
    /* The below line of code is added to the userFocusPermissions which is a FilterParameter to the Focus
       Dictionary FocusCriteriaDefn_27.This will filter out the Focus lookups by User Security permissions */
    this.userFocusPermissions = `${this.userFocusPermissions}^${user.OID}`;
  }

  /**  close - closes the modal  */
  close() {
    this.modalRef.hide();
  }

  /** Go next */
  goNext(event) {
    if (this.cmFunction?.FunctionCode === MidasFunctions.FD && this.cmFunction?.DisplayName === 'Focus Definition') {
      const formId = parseInt(event.OID);
      this.modalRef.hide();
      this.nv.navigate(
        this.cmFunction?.FunctionCode,
        0,
        0,
        0,
        '',
        this.messageRef,
        this.modalRef,
        this.navParams,
        formId
      );
    } else {
      if (this.focus.OID !== 0) {
        const getParams = {
          BasicInfoOnly: true,
          FormOID: this.focus.OID,
        };

        this.subSink.sink = this.coreService.requestUserFormGet(getParams).subscribe((response) => {
          this.modalRef.hide();
          if (this.uiFunctionCode === 'ANGFI') {
            this.dbFunctionCode = this.getFunctionCode(response.Type, this.uiFunctionCode);
          } else {
            this.dbFunctionCode = this.getFunctionCodeFromFocusType(response.Type);
          }
          let copiedFunction = Object.assign({}, this.cmFunction);
          copiedFunction.FunctionCode = this.dbFunctionCode;
          const modalOptions = Utilities.getModalOptions<PatientlookupComponent | ProcesslookupComponent>(
            {
              functioncode: this.dbFunctionCode,
              focusDefn: this.focus,
              focusType: response.Type as FunctionLevel,
              enteringPatientOID: this.selectedPatient?.OID,
              cmFunction: copiedFunction,
            },
            this.dbFunctionCode !== 'FEE' ? 'patient-lookup-modal' : 'encounter-lookup-modal'
          );

          if (!this.lookupRef) {
            switch (this.dbFunctionCode) {
              case MidasFunctions.FPRE:
              case MidasFunctions.FPRI:
                this.lookupRef = this.modalService.show<PatientlookupComponent | ProcesslookupComponent>(
                  ProcesslookupComponent,
                  modalOptions
                );
                break;
              case MidasFunctions.FEE:
                if (this.selectedPatient) {
                  if (this.selectedEncounter) {
                    this.openFocusForm(
                      {
                        functioncode: this.dbFunctionCode,
                        focusDefn: this.focus,
                        focusType: response.Type as FunctionLevel,
                      },
                      this.selectedPatient,
                      this.selectedEncounter
                    );
                  } else {
                    // Need to go into patient lookup to establish encounter
                    this.lookupRef = this.modalService.show(PatientlookupComponent, modalOptions);
                  }
                } else {
                  this.lookupRef = this.modalService.show(PatientlookupComponent, modalOptions);
                }
                break;
              case MidasFunctions.FPE:
              case MidasFunctions.FCI:
                if (this.selectedPatient) {
                  this.openFocusForm(
                    {
                      functioncode: this.dbFunctionCode,
                      focusDefn: this.focus,
                      focusType: response.Type as FunctionLevel,
                    },
                    this.selectedPatient
                  );
                } else {
                  this.lookupRef = this.modalService.show(PatientlookupComponent, modalOptions);
                }
            }
          }
        });
      }
    }
  }

  /** Go to form */
  findFocusForm() {
    this.goingToForm = true;
    this.focusIdErrorMessage = '';
    this.previousFocusId = '' + this.focusId;

    // Get Function Code from Focus
    this.subSink.sink = this.focusService
      .findFocusID(this.focusId, this.isInquiry)
      .pipe(
        take(1),
        switchMap((response) => this.lookUpByFunctionCode(response))
      )
      .subscribe(
        () => {},
        () => this.failedToFindFocus()
      );
  }

  /**
   * lookUpByFunctionCode
   * @param response - api response of findFocusID
   * @returns - observable of the api lookUpByFunction or blank
   */
  private lookUpByFunctionCode(response: FocusLookupByIDAllTypesResult): Observable<unknown> {
    if (response?.FunctionCode) {
      const securityFunctionCode = response?.FunctionCode === 'FPRI' ? 'FPRE' : response?.FunctionCode;

      return this.patientservice.lookUpByFunction(securityFunctionCode, this.focusId).pipe(
        tap((lookupResponse: FocusLookupByIDAllTypesResult) => {
          let newResponses =
            lookupResponse?.FocusOID && lookupResponse?.PatientOID && lookupResponse?.EpisodeOID
              ? lookupResponse
              : response;
          this.newFocusId = newResponses?.FocusOID;
          if (newResponses?.FocusOID && newResponses?.FunctionCode) {
            let newResponseType;
            let typeCodeFun;
            const getParams = {
              BasicInfoOnly: true,
              FormOID: this.newFocusId,
            };
            this.subSink.sink = this.coreService.requestUserFormGet(getParams).subscribe((respons) => {
              newResponseType = respons.Type === 'Encounter' ? ('FEE ' as MidasFunctions) : ('FPE ' as MidasFunctions);

              typeCodeFun = newResponseType;
            });
            this.subSink.sink = this.encounterService
              ?.getEncounter(newResponses?.EncounterOID, newResponses?.PatientOID, newResponses?.FunctionCode)
              ?.pipe(
                switchMap((encounterResponse) => {
                  const newFacility = encounterResponse?.Data?.Facility?.Name;
                  return this.isFacilityRestricted(newFacility).pipe(
                    tap((inquiryResponse) => {
                      this.newInquiryResponse = inquiryResponse.reason;
                      if (
                        inquiryResponse.reason === 3 ||
                        inquiryResponse.reason === 4 ||
                        (typeCodeFun.trim() === 'FPE' && inquiryResponse.reason === 1)
                      ) {
                        this.actionAfterLookUpByFunction(newResponses, response, typeCodeFun);
                      } else {
                        this.actionAfterLookUpByFunction(lookupResponse, response, typeCodeFun);
                      }
                    })
                  );
                })
              )
              .subscribe();
          }
        })
      );
    } else {
      this.failedToFindFocus();
    }

    return of(null);
  }

  isFacilityRestricted(selectedFacility): Observable<{ isRestricted: boolean; reason: number }> {
    if (!selectedFacility) {
      // Reason 1: No facility selected
      return of({ isRestricted: false, reason: 1 });
    }

    return this.dictService
      .getDictionary('Facility_501', {
        Input: selectedFacility,
        SearchColumn: 'Description',
      })
      .pipe(
        switchMap((response) => {
          const facilityOID = response?.Results?.Dict?.[0]?.OID;
          if (!facilityOID) {
            // Reason 2: Facility OID not found
            return of({ isRestricted: false, reason: 2 });
          }

          return this.coreService.userHasSecurityForFacility('Entry', facilityOID).pipe(
            switchMap((entryResponse) => {
              this.entryResponse = entryResponse;

              if (entryResponse) {
                // Reason 3: User has entry permission
                return of({ isRestricted: false, reason: 3 });
              }

              // If no entry permission, check inquiry permission
              return this.coreService.userHasSecurityForFacility('Inquiry', facilityOID).pipe(
                map((inquiryResponse) => {
                  this.inquiryResponse = inquiryResponse;

                  if (inquiryResponse) {
                    // Reason 4: User has inquiry permission
                    return { isRestricted: false, reason: 4 };
                  }

                  // Reason 5: No permissions (entry or inquiry)
                  return { isRestricted: true, reason: 5 };
                })
              );
            })
          );
        })
      );
  }

  /**
   * actionAfterLookUpByFunction - check for secured entry , and perform actions
   * @param lookupResponse - api response of lookUpByFunction
   * @param response - api response of findFocusID
   */
  private actionAfterLookUpByFunction(
    lookupResponse: PatLUResultsFunctionSpecific,
    response: FocusLookupByIDAllTypesResult,
    type: MidasFunctions
  ) {
    if (lookupResponse?.EpisodeOID > 0) {
      // Episode found
      const initParams: InitParams = {
        PatientOID: lookupResponse.PatientOID,
        EncounterOID: lookupResponse.EncounterOID,
        FormOID: lookupResponse.FocusOID,
        EpisodeOID: lookupResponse.EpisodeOID,
      };
      // Check sub-level securities
      if (lookupResponse.IsSecured) {
        // If secured, check if user should be re-directed to lookup function
        if (this.authservice.allowLookupForSecuredEntry(response?.FunctionCode)) {
          // Redirect user to Focus Lookup
          const lookupFunctionCode = this.authservice.cmFunctions.getViewFromEdit(response?.FunctionCode);
          this.goToForm(lookupFunctionCode, initParams);
          this.focusIdErrorMessage = '';
        } else {
          // Episode is blocked by sub-level securities
          this.failedToFindFocus();
        }
      } else {
        // Launch Focus
        let lookupFunctionCode;
        let newfunctionCode;
        let functionCode = response?.FunctionCode;
        if (response?.FunctionCode.endsWith('I')) {
          newfunctionCode = this.authservice.cmFunctions.getEditFromView(response?.FunctionCode) as MidasFunctions;
          functionCode = newfunctionCode;
        }

        const accessRights = this.checkFunctionAccess(type);
        this.entryFunctionCode = accessRights.entryFunctionCode;
        this.inquiryFunctionCode = accessRights.inquiryFunctionCode;
        this.hasEntryAccess = accessRights.hasEntryAccess;
        if (!this.hasEntryAccess) {
          this.hasInquiryAccess = true;
        } else {
          this.hasInquiryAccess = accessRights.hasInquiryAccess;
        }
        let newestString: string = type.trim();
        if (newestString) {
          if (
            response?.FunctionCode !== 'FPRI' && // Exclude 'FPRI'
            !this.hasEntryAccess &&
            this.hasInquiryAccess &&
            (this.newInquiryResponse === 4 ||
              this.newInquiryResponse === 3 ||
              (newestString.trim() === 'FPE' && this.newInquiryResponse === 1))
          ) {
            lookupFunctionCode = this.authservice.cmFunctions.getViewFromEdit(newestString.trim() as MidasFunctions);
          } else if (
            (this.hasEntryAccess && !this.hasInquiryAccess && this.newInquiryResponse === 4) ||
            (this.hasEntryAccess && this.hasInquiryAccess && this.newInquiryResponse === 4)
          ) {
            lookupFunctionCode = this.authservice.cmFunctions.getViewFromEdit(newestString.trim() as MidasFunctions);
          }
          if (
            !this.hasEntryAccess &&
            this.hasInquiryAccess &&
            newestString.trim() === 'FPE' &&
            response?.FunctionCode === 'FPRI'
          ) {
            lookupFunctionCode = response?.FunctionCode;
          }
        }

        this.goToForm(lookupFunctionCode ?? functionCode, initParams);
        this.focusIdErrorMessage = '';
      }
    } else {
      // Episode not found
      this.failedToFindFocus();
    }
  }

  public checkFunctionAccess(type: MidasFunctions): {
    hasEntryAccess: boolean;
    hasInquiryAccess: boolean;
    inquiryFunctionCode: MidasFunctions;
    entryFunctionCode: MidasFunctions;
  } {
    let funcCode;
    // const isFocusCodeMatch = funcCode === ('FEE,FPE' as MidasFunctions);
    // if (isFocusCodeMatch) {
    funcCode = type;
    //   // this.cmFunction.FunctionCode = funcCode;
    // }

    const midasUser = JSON.parse(sessionStorage.getItem('MidasUser')) as MidasUser;
    const inquiryFunctionCode = this.authservice.cmFunctions.getViewFromEdit(funcCode.trim());
    let entryFunctionCode = funcCode.trim();

    return {
      hasEntryAccess: midasUser?.AuthFunctions?.some((item) => item?.FuncCode === funcCode.trim()) ?? false,
      hasInquiryAccess: midasUser?.AuthFunctions?.some((item) => item?.FuncCode === inquiryFunctionCode) ?? false,
      inquiryFunctionCode,
      entryFunctionCode,
    };
  }

  /** Failed to find focus by id */
  private failedToFindFocus(): void {
    this.focusIdErrorMessage = 'Focus ID not found.';
    this.goingToForm = false;
  }

  /** openFocusForm gathers the episodes together and potentially opens a focus form.
   * @param focusParams - { functioncode; focusDefn; focusType } - Composite Focus Data, Function Code, Focus Defn, Focus Type
   * @param patientOID - number - patient OID
   * @param encounterOID - number - encounter OID if present, otherwise zero
   */
  openFocusForm(
    focusParams: { functioncode: MidasFunctions; focusDefn; focusType: FunctionLevel },
    selectedPatient: PatLUResultsPatient,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    selectedEncounter: any = {}
  ) {
    const UserOID = this.authservice.getUser().OID;
    const addlParams = {
      MatchString: '',
      Level: focusParams.focusType,
      InquiryMode: focusParams.functioncode === 'FCI',
    };

    return this.coreService
      .getEpisodes(
        focusParams.functioncode,
        selectedEncounter?.OID || 0,
        selectedPatient?.OID,
        UserOID,
        focusParams.focusDefn.OID,
        false,
        addlParams
      )
      .subscribe(
        (response) => {
          if (response.Episodes) {
            // direct user to appropriate episode select modal if any episodes are available, given sub-level securities
            //  otherwise, skip selection screen and open form
            const episodes = response.Episodes;
            if (episodes.length >= 0) {
              const modalOptions = Utilities.getModalOptions<SelectfocusComponent>(
                {
                  functioncode: focusParams.functioncode,
                  focusDefn: focusParams.focusDefn,
                  focusResults: response,
                  selectedPatient: selectedPatient ? selectedPatient : this.selectedPatient,
                  selectedEncounter:
                    focusParams.functioncode !== 'FEE'
                      ? null
                      : selectedEncounter
                      ? selectedEncounter
                      : this.selectedEncounter,
                },
                'select-focus-modal'
              );
              setTimeout(() => {
                this.episodeSelectRef = this.modalService.show(SelectfocusComponent, modalOptions);
                const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
                  finishedSubscriber.unsubscribe();
                  if (this.episodeSelectRef.content.formResult) {
                    this.navParams = this.episodeSelectRef.content.formResult;
                    this.nv.navigate(
                      focusParams.functioncode,
                      selectedPatient?.OID ?? 0,
                      selectedEncounter?.OID ?? 0,
                      this.episodeSelectRef.content.episodeOID,
                      '',
                      this.messageRef,
                      this.modalRef,
                      this.navParams,
                      focusParams.focusDefn.OID
                    );
                    this.close();
                  }
                });
              }, 1000); // Necessary because modals are opening modals.
            } else {
              const initParams = {
                PatientOID: selectedPatient?.OID,
                EncounterOID: selectedEncounter?.OID,
                FormOID: focusParams.focusDefn.OID,
                EpisodeOID: 0,
              };
              this.goToForm(focusParams.functioncode, initParams);
            }
          } else {
            if (focusParams.functioncode === 'FCI') {
              this.toastService.genericToast(
                'No Items to Display',
                `No focuses for the Patient found for ${focusParams.focusDefn.Name}`,
                'warning'
              );
            } else {
              const initParams = {
                PatientOID: selectedPatient?.OID,
                EncounterOID: selectedEncounter?.OID,
                FormOID: focusParams.focusDefn.OID,
                EpisodeOID: 0,
              };
              this.goToForm(focusParams.functioncode, initParams);
            }
          }
        },
        () => {
          this.toastService.genericToast('Unable to get episode information.', '', 'warning');
        }
      );
  }

  OnTextBoxEnter() {
    this.findFocusForm();
  }
  /**
   * goToForm - Performs actual Focus Form navigation
   * @param functionCode - string - Function Code determining what kind of focus form it is
   * @param initParams - {} - JSON object containing initial parameters for navigation.
   */
  goToForm(functionCode: MidasFunctions, initParams: InitParams) {
    const fixedParams = {
      ProviderOID: 0,
      OrganizationOID: 0,
      WorkID: 0,
      InquiryMode: this.cmFunction?.LookupOptions?.ReadOnly,
    };
    initParams = { ...initParams, ...fixedParams };
    this.subSink.sink = this.coreService.requestUserFormInit(initParams).subscribe((initResponse) => {
      if (initResponse) {
        this.navParams = { initParams, initResponse };
        this.nv.navigate(
          functionCode,
          initResponse.PatientOID || 0,
          initResponse.EncounterOID || 0,
          initResponse.EpisodeOID,
          '',
          this.messageRef,
          this.modalRef,
          this.navParams,
          initParams.FormOID
        );
        this.goingToForm = false;
        this.modalRef.hide();
      }
    });
  }
  getFunctionCode(featureCode: FocusDefnType, accessType: string) {
    if (accessType === 'ANGFI') {
      return featureCode === FocusDefnType.Process ? 'FPRI' : 'FCI';
    } else {
      switch (featureCode) {
        case FocusDefnType.Encounter:
          return 'FEE';
        case FocusDefnType.Patient:
          return 'FPE';
        case FocusDefnType.Process:
          return 'FPRE';
      }
    }
  }
  initializePageTracking(parameters) {
    const route = '/focusstudy/' + parameters.functionCode;
    const pillParams = {
      Name: this.title,
      Description: '',
      Route: route,
      componentKey: parameters.functionCode + '|',
    };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.title = storedData.Title;
      }
    } else {
      this.openItemsService.setItemRoute(this.footerItemIndex, route);
    }
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.closeForm();
      }
    });
  }
  /** closeForm is called when closing the worklist from the pill. */
  closeForm() {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }
  loadHelpDocument() {
    this.helpService.loadHelpDocument('FocusPatient_WebFocusEntry');
  }
  newFocusStudy() {
    this.router.navigate(['/focusstudy', this.functionCode, 'focusStudySearch']);
  }
  /** The purpose of this function is to check if the User has access to the Selected Focus Type and return the appropriate functionCode
   *  As part of Mega Menu feature, We are combining all the Focus Study Functionality to one Menu and
   * we need to open the selected Focus type either in Entry or /Inquiry mode based on the Security Permissiosn
   */
  getFunctionCodeFromFocusType(focusType: FocusDefnType): MidasFunctions {
    switch (focusType) {
      case FocusDefnType.Encounter:
        if (this.authservice.hasFunctionOrWorklistFunctionSecurity('FEE', true, true, false)) return MidasFunctions.FEE;
        else if (this.authservice.hasFunctionOrWorklistFunctionSecurity('FCI', true, true, false))
          return MidasFunctions.FCI;
      case FocusDefnType.Patient:
        if (this.authservice.hasFunctionOrWorklistFunctionSecurity('FPE', true, true, false)) return MidasFunctions.FPE;
        else if (this.authservice.hasFunctionOrWorklistFunctionSecurity('FCI', true, true, false))
          return MidasFunctions.FCI;
      case FocusDefnType.Process:
        if (this.authservice.hasFunctionOrWorklistFunctionSecurity('FPRE', true, true, false, false))
          return MidasFunctions.FPRE;
        else if (this.authservice.hasFunctionOrWorklistFunctionSecurity('FPRI', true, true, false, false))
          return MidasFunctions.FPRI;
    }
  }
}
