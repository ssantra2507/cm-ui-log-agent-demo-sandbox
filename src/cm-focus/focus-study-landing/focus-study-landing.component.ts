import { Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule, NgModel } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import {
  FocusLookupByIDAllTypesResult,
  FunctionLevel,
  MidasFunctions,
  PatLUResultsFunctionSpecific,
} from 'projects/cm-midas-api';
import { forkJoin, Observable, of } from 'rxjs';
import { map, switchMap, take, tap } from 'rxjs/operators';
import { Navigation } from 'src/cm-core/classes/navigation';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { HelpService } from 'src/cm-help/service/help.service';
import { ISymplBreadcrumbItem } from '@symplr-ux/alloy-components';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { PillEntity } from 'src/cm-model/core';
import { MidasUser } from 'src/cm-model/user';
import { FocusService } from 'src/cm-services/core/focus.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  AuthenticationService,
  CoreService,
  DictionaryService,
  EncounterService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { PatientSecurityResult } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';

export interface FocusSearchEntity extends PillEntity {
  focusId: string;
  focusIdErrorMessage: string;
}
type InitParams = {
  PatientOID: number;
  EncounterOID: number;
  FormOID: number;
  EpisodeOID: number;
};
@Component({
  selector: 'cm-app-focus-study-landing',
  standalone: true,
  imports: [FormsModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './focus-study-landing.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './focus-study-landing.component.scss',
})
export class FocusStudyLandingComponent extends OpenComponent<FocusSearchEntity> implements OnInit, OnDestroy {
  public breadCrumbData: ISymplBreadcrumbItem[] = [{ key: 'Focus Studies', text: 'Focus Studies' }]; // Default values need to set
  /** the search form element */
  @ViewChild('searchForm') searchForm: NgModel;
  /** object containing user information and preferences */
  midasUser: MidasUser;
  // Dashboard Title
  title: string = 'Focus Entry Lookup';
  /** Error Message */
  focusIdErrorMessage = '';
  /**  Focus ID: Used as a search parameter  */
  focusId = '';
  functionCode: string;
  /** Boolean going to form */
  private securityModalOptions = Utilities.getModalOptions<MessageComponent>(
    {
      title: '',
      icon: MessageIcon.warning,
      responseButtons: [
        { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close },
      ],
    },
    'message-dialog'
  );
  goingToForm = false;
  /**  Previous Focus ID: Used as a search parameter  */
  previousFocusId = '';
  /** isInquiry Determines whether or not the loaded form is in inquiry mode */
  isInquiry = false;
  cmFunction: CMFunction;
  newFocusId: number;
  newInquiryResponse: number;
  entryResponse: boolean;
  inquiryResponse: unknown;
  entryFunctionCode: string;
  inquiryFunctionCode: string;
  hasEntryAccess: boolean;
  hasInquiryAccess: boolean;
  /** Parameters to pass though navigation */
  navParams = {};
  /** nv - navigation Variable for navigating to other features */
  nv: Navigation;
  /** object containing message panel */
  messageRef: BsModalRef;
  focusType: FunctionLevel;

  /**
   * Creates an instance of TokenAuthenticationComponent.
   * @param modalService is the service handling modal pop-ups
   * @param router to access current Router
   * @param route to access current ActivatedRoute.
   * @param authenticationService service to control the business logic for the token validation.
   * @param patientService is the patient service
   * @param openItemsService is the Open Items service
   */
  constructor(
    public modalRef: BsModalRef,
    protected modalService: BsModalService,
    protected router: Router,
    private route: ActivatedRoute,
    private authenticationService: AuthenticationService,
    protected patientService: PatientService,
    protected openItemsService: OpenitemsService,
    protected helpService: HelpService,
    private focusService: FocusService,
    private coreService: CoreService,
    private encounterService: EncounterService,
    private dictService: DictionaryService,
    private toastr: ToastrService,
    protected toastService: ToastNotificationService,
    private lockingService: LockingService,
    protected spinner: NgxSpinnerService
  ) {
    super(openItemsService, modalService, router);
    this.nv = new Navigation(
      this.toastr,
      this.toastService,
      this.router,
      this.authenticationService,
      this.modalService,
      this.openItemsService,
      this.lockingService,
      this.encounterService
    );
  }
  /** on init */
  ngOnInit() {
    this.midasUser = this.authenticationService.getUser();
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode');
    // clear patient
    this.patientService.clearPatient();
    // Set up to properly call initializePageTracking
    if (this.midasUser?.SessionID) {
      this.initializePageTracking({ functionCode: this.functionCode });
    }
  }

  /** ngOnDestroy - Destroy current instance */
  ngOnDestroy() {
    // Store data in session to restore when coming back to this page, unless logging out.
    if (this.authenticationService.getUser()) {
      this.saveDataToSessionStorage();
    }

    // Remove patient from patient service
    this.patientService.clearPatient();

    // Hide Modals
    this.closeAllModals();
    this.spinner?.hide();

    super.ngOnDestroy();
  }

  protected getDataToStore(): string | FocusSearchEntity {
    return {
      focusId: this.focusId,
      focusIdErrorMessage: this.focusIdErrorMessage,
    };
  }

  /** initializePageTracking is used to update open items tabs, gather data from session, and set up local variables
   * @params parameters - JSON object of parameters from URL.
   */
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
        this.focusId = storedData.focusId;
        this.focusIdErrorMessage = storedData.focusIdErrorMessage;
      }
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
  /**
   * Loads Help Documentation
   */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('FocusStudy_SelectingFocus');
  }
  newFocusStudy() {
    this.router.navigate(['/focusstudy', this.functionCode, 'focusStudySearch']);
  }
  OnTextBoxEnter() {
    this.findFocusForm();
  }
  findFocusForm() {
    this.goingToForm = true;
    this.focusIdErrorMessage = '';
    this.previousFocusId = '' + this.focusId;

    // Get Function Code from Focus
    this.subSink.sink = this.focusService
      .findFocusID(this.focusId, this.isInquiry, true)
      .pipe(
        take(1),
        switchMap((response) => this.lookUpByFunctionCode(response))
      )
      .subscribe(
        () => {},
        () => this.failedToFindFocus()
      );
  }
  /** Failed to find focus by id */
  private failedToFindFocus(): void {
    this.focusIdErrorMessage = 'Focus ID not found';
    this.goingToForm = false;
  }

  checkPatientSecurity(
    patientOID: number,
    entryFunctionCode: MidasFunctions,
    inquiryFunctionCode: MidasFunctions,
    hasEntryAccess: boolean,
    hasInquiryAccess: boolean
  ): Observable<PatientSecurityResult> {
    const messages: Observable<string>[] = [];

    if (entryFunctionCode) {
      messages.push(this.coreService.userHasSecurityForPatient(entryFunctionCode, patientOID));
    }

    if (inquiryFunctionCode) {
      messages.push(this.coreService.userHasSecurityForPatient(inquiryFunctionCode, patientOID));
    }

    if (messages.length === 0) {
      // No function codes available
      return of({
        hasEntryAccess: false,
        hasInquiryAccess: false,
        entrySecurityMessage: null,
        inquirySecurityMessage: null,
        recommendedFunctionCode: null,
      });
    }

    return forkJoin(messages).pipe(
      map((responses) => {
        let entrySecurityMessage = '';
        let inquirySecurityMessage = '';

        let responseIndex = 0;
        if (entryFunctionCode) {
          entrySecurityMessage = responses[responseIndex++];
        }
        if (inquiryFunctionCode) {
          inquirySecurityMessage = responses[responseIndex];
        }

        return {
          hasEntryAccess: hasEntryAccess && entryFunctionCode && entrySecurityMessage === '',
          hasInquiryAccess: hasInquiryAccess && inquiryFunctionCode && inquirySecurityMessage === '',
          entrySecurityMessage,
          inquirySecurityMessage,
        };
      })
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
      const accessRights = this.checkFunctionAccess(response?.FunctionCode);
      this.hasEntryAccess = accessRights.hasEntryAccess;
      this.hasInquiryAccess = accessRights.hasInquiryAccess;
      return this.patientService.lookUpByFunction(securityFunctionCode, this.focusId).pipe(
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
              if (respons.Type === 'Process') {
                typeCodeFun = 'FPRE' as MidasFunctions;
              }
              this.coreService.focusFunctionCode.next(typeCodeFun);
            });
            this.subSink.sink = this.encounterService
              ?.getEncounter(newResponses?.EncounterOID, newResponses?.PatientOID, newResponses?.FunctionCode)
              ?.pipe(
                switchMap((encounterResponse) => {
                  const newFacility = encounterResponse?.Data?.Facility?.Name;
                  return forkJoin(
                    this.isFacilityRestricted(newFacility),
                    this.checkPatientSecurity(
                      response.PatientOID,
                      accessRights.entryFunctionCode,
                      accessRights.inquiryFunctionCode,
                      this.hasEntryAccess,
                      this.hasInquiryAccess
                    )
                  ).pipe(
                    tap(([inquiryResponse, security]) => {
                      let payerRestriction: boolean = false;
                      if (!security.hasEntryAccess && !security.hasInquiryAccess && typeCodeFun !== 'FPRE') {
                        this.securityModalOptions.initialState.title =
                          security.entrySecurityMessage || security.inquirySecurityMessage;
                        this.messageRef = this.modalService.show(MessageComponent, this.securityModalOptions);
                        return;
                      }
                      if (this.hasEntryAccess && !security.entrySecurityMessage && typeCodeFun !== 'FPRE') {
                        typeCodeFun = accessRights.entryFunctionCode;
                        payerRestriction = true;
                      } else if (!security.inquirySecurityMessage && typeCodeFun !== 'FPRE') {
                        typeCodeFun = accessRights.inquiryFunctionCode;
                        payerRestriction = true;
                      }
                      this.newInquiryResponse = inquiryResponse.reason;
                      if (
                        inquiryResponse.reason === 3 ||
                        inquiryResponse.reason === 4 ||
                        (typeCodeFun?.trim() === 'FPE' && inquiryResponse.reason === 1)
                      ) {
                        this.actionAfterLookUpByFunction(newResponses, response, typeCodeFun, payerRestriction);
                      } else {
                        this.actionAfterLookUpByFunction(lookupResponse, response, typeCodeFun, payerRestriction);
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
    type: MidasFunctions,
    payerRestriction?: Boolean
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
        if (this.authenticationService.allowLookupForSecuredEntry(response?.FunctionCode)) {
          // Redirect user to Focus Lookup
          const lookupFunctionCode = this.authenticationService.cmFunctions.getViewFromEdit(response?.FunctionCode);
          this.goToForm(lookupFunctionCode, initParams);
          this.purgeSelf();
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
          newfunctionCode = this.authenticationService.cmFunctions.getEditFromView(
            response?.FunctionCode
          ) as MidasFunctions;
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
            lookupFunctionCode = this.authenticationService.cmFunctions.getViewFromEdit(
              newestString.trim() as MidasFunctions
            );
          } else if (
            (this.hasEntryAccess && !this.hasInquiryAccess && this.newInquiryResponse === 4) ||
            (this.hasEntryAccess && this.hasInquiryAccess && this.newInquiryResponse === 4)
          ) {
            lookupFunctionCode = this.authenticationService.cmFunctions.getViewFromEdit(
              newestString.trim() as MidasFunctions
            );
          } else if (
            !this.hasEntryAccess &&
            this.hasInquiryAccess &&
            newestString.trim() === 'FPRE' &&
            this.newInquiryResponse === 1
          ) {
            lookupFunctionCode = this.authenticationService.cmFunctions.getViewFromEdit(
              newestString.trim() as MidasFunctions
            );
          } else if (newestString.trim() === 'FCI' && payerRestriction) {
            lookupFunctionCode = newestString;
          }
          if (
            !this.hasEntryAccess &&
            this.hasInquiryAccess &&
            newestString.trim() === 'FPE' &&
            response?.FunctionCode === 'FPRI'
          ) {
            lookupFunctionCode = response?.FunctionCode;
          } else if (
            !this.hasEntryAccess &&
            this.hasInquiryAccess &&
            (newestString.trim() === 'FPE' || newestString.trim() === 'FEE') &&
            response?.FunctionCode === 'FCI'
          ) {
            lookupFunctionCode = response?.FunctionCode;
          }
        }

        this.goToForm(lookupFunctionCode ?? functionCode, initParams);
        this.purgeSelf();
        this.focusIdErrorMessage = '';
      }
    } else {
      // Episode not found
      this.failedToFindFocus();
    }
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
  public checkFunctionAccess(type: MidasFunctions): {
    hasEntryAccess: boolean;
    hasInquiryAccess: boolean;
    inquiryFunctionCode: MidasFunctions;
    entryFunctionCode: MidasFunctions;
  } {
    let funcCode;
    funcCode = type;

    const midasUser = JSON.parse(sessionStorage.getItem('MidasUser')) as MidasUser;
    const inquiryFunctionCode = funcCode.endsWith('I')
      ? funcCode.trim()
      : this.authenticationService.cmFunctions.getViewFromEdit(funcCode.trim());
    let entryFunctionCode = !funcCode.endsWith('I')
      ? funcCode.trim()
      : this.authenticationService.cmFunctions.getEditFromView(funcCode.trim());
    entryFunctionCode =
      this.focusType === FunctionLevel.Patient ? ('FPE' as MidasFunctions) : ('FEE' as MidasFunctions);
    return {
      hasEntryAccess: midasUser?.AuthFunctions?.some((item) => item?.FuncCode === funcCode.trim()) ?? false,
      hasInquiryAccess: midasUser?.AuthFunctions?.some((item) => item?.FuncCode === inquiryFunctionCode) ?? false,
      inquiryFunctionCode,
      entryFunctionCode,
    };
  }
}
