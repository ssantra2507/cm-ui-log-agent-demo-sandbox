import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  OnDestroy,
  OnInit,
  ViewEncapsulation,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { GridsterConfig, GridsterItem } from 'angular-gridster2';
import { from } from 'linq-to-typescript';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { FunctionLevel, MidasFunctions } from 'projects/cm-midas-api';
import { Navigation } from 'src/cm-core/classes/navigation';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { CareManagementFunctions, CMFunctionsTree, FeatureLevel } from 'src/cm-model/classes/care-management-functions';
import { PillEntity } from 'src/cm-model/public-api';
import { DashboardService, WidgetType } from 'src/cm-services/app/dashboard.service';
import {
  AuthenticationService,
  CoreService,
  EncounterService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { AddWidgetComponent } from './dashboard/addwidget.component';

/** Hyperlink Object Interface */
interface HyperlinkObject {
  /** Hyperlink Object */
  functionCode: MidasFunctions;
  patientOID: number;
  encounterOID: number;
  episodeOID: number;
  nonpatientName: string;
  focusOID: number;
}

/** component declaration for the home component. */
@Component({
  // tslint:disable-next-line: component-selector
  selector: 'cm-app-home',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.scss'],
})

/** Properties for the Home Page */
export class HomeComponent extends OpenComponent<PillEntity> implements OnInit, OnDestroy {
  /** object containing modal panel */
  private bsModalRef: BsModalRef;

  private isInEditMode: boolean = false;

  public editModeChangeEvent: EventEmitter<boolean> = new EventEmitter<boolean>();

  public get showEditor(): boolean {
    return this.isInEditMode;
  }

  public set showEditor(value: boolean) {
    this.isInEditMode = value;
    this.dashboardOptions.draggable.enabled = this.isInEditMode;
    this.dashboardOptions.resizable.enabled = this.isInEditMode;

    if (this.dashboardOptions?.api?.optionsChanged) {
      this.dashboardOptions.api.optionsChanged();
    }
    this.editModeChangeEvent.emit(this.isInEditMode);
    // if (!this.isInEditMode) {
    //   this.dashboardService.saveActiveDashboard();
    // }
  }

  public resizeEvent: EventEmitter<GridsterItem> = new EventEmitter<GridsterItem>();

  public dashboardOptions: GridsterConfig;

  /** Construct Home Page
   * @param authenticationService is the service that manages authentication
   * @param coreService is the service that manages core application functionality
   * @param ptService is the service that manages patient information
   * @param modalService is the service that manages modal pop-ups
   * @param openItemsService is the service that manages open items
   * @param route is the activated route to gather parameters from the url
   * @param router is the router
   * @param toastr is the instance of Toaster Service
   * @param lockingService is the instance of the locking service, necessary to check for locks for various features and instances
   * @param encounterService is the encounter service, needed for getting and setting encounter/discharge data. Passed to navigation.
   */
  constructor(
    private authenticationService: AuthenticationService,
    private coreService: CoreService,
    private ptService: PatientService,
    protected modalService: BsModalService,
    protected openItemsService: OpenitemsService,
    private route: ActivatedRoute,
    protected router: Router,
    private toastr: ToastrService,
    private lockingService: LockingService,
    private encounterService: EncounterService,
    public dashboardService: DashboardService,
    private changeDetector: ChangeDetectorRef
  ) {
    super(openItemsService, modalService, router);
  }

  /** Initialize Home Page */
  ngOnInit() {
    this.dashboardOptions = this.dashboardService.getDashboardOptions();
    this.dashboardOptions.itemResizeCallback = (item) => {
      this.resizeEvent.emit(item);
    };

    this.dashboardOptions.itemRemovedCallback = () => {
      setTimeout(() => {
        let elements = document.body.getElementsByTagName('gridster-preview');
        if (elements?.length > 0) {
          elements[0].remove(); //this is workaround of bug in gridster to display "preview" when widget removed.
          //May cause issues in other places but did not see any so far.
        }
      }, 50);
    };

    this.initializePageTracking();
    this.ptService.clearPatient();
    this.ptService.clearLastPatient(); // clear the last patient so that when we're on the home page the patient lookup doesn't show a current patient.

    if (this.authenticationService.loggingOut) {
      this.authenticationService.logout();
    }

    if (this.route.snapshot.paramMap.get('AccessGUID')) {
      this.processAccessGUID(this.route.snapshot.paramMap.get('AccessGUID'));
    }

    this.subSink.sink = this.authenticationService.sideBarVisibilityChanged.subscribe(() => {
      if (this.dashboardOptions?.api?.resize) {
        this.dashboardOptions.api.resize();
      }
    });

    this.subSink.sink = this.dashboardService.activeDashboardChanged.subscribe(() => {
      if (this.dashboardOptions?.api?.resize) {
        this.dashboardOptions.api.resize();
      }
    });
  }

  /** Destroy method clears anything that needs to go away when the page closes */
  ngOnDestroy() {
    if (this.bsModalRef) {
      this.bsModalRef.hide();
    }

    this.dashboardOptions.itemResizeCallback = null;
  }

  public editDashboardClick(): void {
    this.showEditor = !this.showEditor;
  }

  public addWidgetClick(): void {
    const modalOptions = Utilities.getModalOptions<AddWidgetComponent>({}, 'patient-lookup-modal');

    this.bsModalRef = this.modalService.show(AddWidgetComponent, modalOptions);

    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (this.modalService.getModalsCount() === 0) {
        finishedSubscriber.unsubscribe();
        if (this.bsModalRef.content.formSaved && this.bsModalRef.content.selectedWidgetType) {
          let widgetType: WidgetType = this.bsModalRef.content.selectedWidgetType;
          // if (!this.dashboardService.activeDashboard.Widgets) {
          //   this.dashboardService.activeDashboard.Widgets = [];
          // }
          // this.dashboardService.activeDashboard.Widgets.push({
          //   x: 0,
          //   y: 0,
          //   cols: 1,
          //   rows: 1,
          //   type: widgetType,
          //   options: JSON.stringify(this.bsModalRef.content.selectedWidgetOptions),
          // });

          setTimeout(() => {
            this.changeDetector.detectChanges();
            this.editModeChangeEvent.emit(this.isInEditMode);
          }, 300);
        }
      }
    });
  }

  /** initializePageTracking is used to update open items tabs, gather data from session, and set up local variables
   */
  initializePageTracking() {
    this.getOrInitializePill({
      Name: 'Home',
      Description: 'Home',
      Route: '/home',
      componentKey: 'Home',
    });
    // Special case for the homepage - its tab is never visible. Home can be selected by clicking the top level home button.
    this.hideSelf();
  }

  protected getDataToStore() {
    return null;
  }

  /** processAccessGUID - Checks to see if there is an access GUID and if so, queries the database to see if the login information is valid.
   * If so, routes to destination. If not, rejects redirect attempt.
   * @param accessGUID - String - The Hexadecimal GUID from an e-mail (or potential other future project) to securely access features in CM
   */
  private processAccessGUID(accessGUID: string): void {
    this.subSink.sink = this.authenticationService
      .getHyperLinkFromEmailAccessToken(accessGUID)
      .subscribe((GUIDHyperLink) => {
        if (GUIDHyperLink) {
          if (GUIDHyperLink.ErrorMessage) {
            // Pop up error message;
            this.showGUIDLoadError(GUIDHyperLink.ErrorTitle, GUIDHyperLink.ErrorMessage);
          } else if (GUIDHyperLink.FunctionCode) {
            const guidHyperlinkObject = {
              functionCode: GUIDHyperLink.FunctionCode,
              patientOID: GUIDHyperLink.PatientOID || 0,
              encounterOID: GUIDHyperLink.EncounterOID || 0,
              episodeOID: GUIDHyperLink.EpisodeOID || 0,
              nonpatientName: GUIDHyperLink.NonPatientName || '',
              focusOID: GUIDHyperLink.FocusOID || 0,
            } as HyperlinkObject;

            switch (
              new CareManagementFunctions().getFunctionFromFunctionCode(guidHyperlinkObject.functionCode)?.FeatureLevel
            ) {
              case FeatureLevel.Patient:
                this.subSink.sink = this.coreService
                  .userHasSecurityForPatient(guidHyperlinkObject.functionCode, guidHyperlinkObject.patientOID)
                  .subscribe((response) => {
                    // eslint-disable-next-line no-extra-boolean-cast
                    if (!!response) {
                      // There is a message regarding Security For Patient
                      const errMessage =
                        response === 'Invalid patient.'
                          ? 'The item has been deleted or you do not have security to access it.'
                          : response;
                      this.showGUIDLoadError('Cannot Access Link', errMessage ?? 'The item has been deleted.');
                    } else {
                      this.launchFeature(guidHyperlinkObject);
                    }
                  });
                break;
              case FeatureLevel.Encounter:
                this.subSink.sink = this.coreService
                  .userHasSecurityForEncounter(guidHyperlinkObject.functionCode, guidHyperlinkObject.encounterOID)
                  .subscribe((response) => {
                    if (response) {
                      // eslint-disable-next-line no-extra-boolean-cast
                      if (!!response.Message) {
                        const errMessage =
                          response.Message === 'Invalid patient.'
                            ? 'The item has been deleted or you do not have security to access it.'
                            : response.Message;
                        this.showGUIDLoadError('Cannot Access Link', errMessage ?? 'The item has been deleted.');
                      } else {
                        this.launchFeature(guidHyperlinkObject);
                      }
                    }
                  });
                break;
              case FeatureLevel.Episode:
                {
                  // Set additional properties for episode lookup
                  let addlParams;
                  if (guidHyperlinkObject.focusOID > 0) {
                    addlParams = {
                      MatchString: '',
                      Level: this.getFocusLevel(guidHyperlinkObject.functionCode),
                      InquiryMode:
                        this.authenticationService.cmFunctions
                          .getViewFunctions()
                          .findIndex((dbKey) => dbKey === guidHyperlinkObject.functionCode) >= 0,
                    };
                  }
                  if (guidHyperlinkObject.nonpatientName !== '0') {
                    addlParams = {
                      NonPatientName: guidHyperlinkObject.nonpatientName,
                    };
                  }
                  // Focus Process doesn't use sub level security
                  if (
                    guidHyperlinkObject.functionCode === CMFunctionsTree.FocusStudyProcess.IDEdit ||
                    guidHyperlinkObject.functionCode === CMFunctionsTree.FocusStudyProcess.IDView
                  ) {
                    if (
                      this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
                        guidHyperlinkObject.functionCode,
                        true,
                        true
                      )
                    ) {
                      this.launchFeature(guidHyperlinkObject);
                    } else {
                      this.showGUIDLoadError(
                        'Cannot Access Link',
                        'The item has been deleted or you do not have security to access it.'
                      );
                    }
                  } else {
                    this.subSink.sink = this.coreService
                      .getEpisodes(
                        guidHyperlinkObject.functionCode,
                        guidHyperlinkObject.encounterOID,
                        guidHyperlinkObject.patientOID,
                        this.authenticationService.getUser().OID,
                        guidHyperlinkObject.focusOID,
                        false,
                        addlParams
                      )
                      .subscribe((response) => {
                        let episodeResult = null;

                        if (response?.Episodes) {
                          episodeResult = from(response?.Episodes)
                            .where((episode) => episode.OID === guidHyperlinkObject.episodeOID)
                            .firstOrDefault();
                        }

                        if (!episodeResult?.OID) {
                          this.showGUIDLoadError(
                            'Cannot Access Link',
                            'The item has been deleted or you do not have security to access it.'
                          );
                        } else {
                          // Get the "best" function code the user has access to.
                          let accessFunctionCode = guidHyperlinkObject.functionCode;
                          if (episodeResult.IsSecured) {
                            if (
                              this.authenticationService.allowLookupForSecuredEntry(guidHyperlinkObject.functionCode)
                            ) {
                              accessFunctionCode = this.authenticationService.cmFunctions.getViewFromEdit(
                                guidHyperlinkObject.functionCode
                              );
                              guidHyperlinkObject.functionCode = accessFunctionCode;
                              this.launchFeature(guidHyperlinkObject);
                            } else {
                              this.showGUIDLoadError(
                                'Cannot Access Link',
                                'The item has been deleted or you do not have security to access it.'
                              );
                            }
                          } else {
                            this.launchFeature(guidHyperlinkObject);
                          }
                        }
                      });
                  }
                }
                break;
            }
          }
        }
      });
  }

  private getFocusLevel(focusCode: string): FunctionLevel {
    switch (focusCode) {
      case MidasFunctions.FPRE:
      case MidasFunctions.FPRI:
        return FunctionLevel.Process;
      case MidasFunctions.FPE:
      case MidasFunctions.FCI:
        return FunctionLevel.Patient;
      case MidasFunctions.FEE:
        return FunctionLevel.Encounter;
    }
  }

  /**
   * launchFeature navigates to the appropriate feature. Called after checking for presence of data.
   * @param featureObject - HyperlinkObject - A JSON object containing all necessary OID values to navigate to a destination
   */
  private launchFeature(featureObject: HyperlinkObject): void {
    // Any other access will be handled with the Feature Access Guard
    const nv = new Navigation(
      this.toastr,
      this.router,
      this.authenticationService,
      this.modalService,
      this.openItemsService,
      this.lockingService,
      this.encounterService
    );
    // GUID navigation is driven by worklist rules, so mark this as a "worklist navigation"
    this.markTraversal();
    if (featureObject.focusOID > 0) {
      // Initialize Focus Form and redirect

      const initParams = {
        PatientOID: featureObject.patientOID,
        EncounterOID: featureObject.encounterOID,
        FormOID: featureObject.focusOID,
        EpisodeOID: featureObject.episodeOID,
        ProviderOID: 0,
        OrganizationOID: 0,
        WorkID: 0,
        InquiryMode:
          this.authenticationService.cmFunctions
            .getViewFunctions()
            .findIndex((dbKey) => dbKey === featureObject.functionCode) >= 0,
      };
      this.subSink.sink = this.coreService.requestUserFormInit(initParams).subscribe((initResponse) => {
        if (initResponse) {
          nv.navigate(
            featureObject.functionCode,
            featureObject.patientOID,
            featureObject.encounterOID,
            featureObject.episodeOID,
            featureObject.nonpatientName,
            this.bsModalRef,
            null,
            { initParams, initResponse },
            featureObject.focusOID
          );
        }
      });
    } else {
      nv.navigate(
        featureObject.functionCode,
        featureObject.patientOID,
        featureObject.encounterOID,
        featureObject.episodeOID,
        featureObject.nonpatientName,
        this.bsModalRef
      );
    }
  }

  /** Show error message derived from a bad GUID Load
   * @param errorTitle - string - The title of the error modal
   * @param errorMessage - string - The message in the error modal
   */
  showGUIDLoadError(errorTitle: string, errorMessage: string) {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: errorTitle,
        message: errorMessage,
        icon: MessageIcon.warning,
        cancelbuttontext: 'Close',
        cancelstyle: 'btn-primary',
        responseButtons: [],
      },
      'message-dialog'
    );
    // If coming from a place where modals are closing, we may need to wait out that logic loop.
    setTimeout(() => {
      this.bsModalRef = this.modalService.show(MessageComponent, modalOptions);
    }, 500);
  }
}
