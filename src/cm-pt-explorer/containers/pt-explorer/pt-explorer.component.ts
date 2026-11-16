import {
  AfterViewChecked,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import moment from 'moment';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { TreeNode } from 'primeng/api';
import { Table } from 'primeng/table';
import { Tree } from 'primeng/tree';
import {
  AccessLog,
  AccessLogAction,
  MidasFunctions,
  PatExplorerDetailsRecord,
  PatExplorerNode,
} from 'projects/cm-midas-api';
import { Observable, Subscription } from 'rxjs';
import { Navigation } from 'src/cm-core/classes/navigation';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { fieldMarkupText } from 'src/cm-core/classes/utilities';
import { HelpService } from 'src/cm-help/service/help.service';
import { CareManagementFunctions, CMFunctionsTree, FeatureLevel } from 'src/cm-model/classes/care-management-functions';
import {
  PatientExplorerStorageEntity,
  PtExploreRecord,
  PtExplorerDetailsQuery,
  PtSelectedEncounter,
} from 'src/cm-model/pt-explorer';
import { GetDefaultAccessLog, MidasUser, Patient } from 'src/cm-model/public-api';
import {
  AccessLogService,
  AuthenticationService,
  closePillEventData,
  CoreService,
  EncounterService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

interface PtExplorerCol {
  index?: number;
  header?: string;
  field?: string;
  width?: number;
}

/** component declarator for the patient explorer component */
@Component({
  standalone: false,
  selector: 'pt-explorer',
  templateUrl: './pt-explorer.component.html',
  styleUrls: ['./pt-explorer.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
})

/** Export class for patient explorer component */
export class PtExplorerComponent
  extends OpenComponent<PatientExplorerStorageEntity>
  implements OnInit, AfterViewChecked, OnDestroy
{
  /** patientName is the title for the TreeView header  */
  patientName: string;
  /** patientData is the raw Patient data from API  */
  patientData: PatExplorerNode;
  /** Current Patient */
  patient: Patient[];
  /** formattedData is the parsed Patient data to display */
  formattedData: PatExplorerNode[];
  /** dataTree is the data for PrimeNG Tree component */
  dataTree: TreeNode[];
  /** selected node is the node selected on click */
  selectedNode: TreeNode;
  /** selected Encounter is the child node selected on click, holds the required params to get encounter details */
  selectedEncounter = {} as PtSelectedEncounter;
  /** patientOID is the variable for the Patient OID */
  patientOID: number;
  /** encounterOID is the variable for the Encounter OID - only set when selecting node (load/refresh should reflect patient selection only) */
  encounterOID: number = 0;
  /** focusOID is the variable for the Focus OID */
  focusOID: number;
  /** episode from search result */
  episodeOID = null as number;
  /** functionCode user is requesting */
  functioncode: MidasFunctions;
  /** object containing user information and preferences */
  midasUser: MidasUser;
  /** loading controls the loading state of tree  */
  loading: boolean;
  /** Nav Subscription, used to keep track of different instances on pills */
  navSubscription;
  /** Close Event Subscription, used to keep track of the close event from an active pill */
  closeEventSubscription;
  /** columnDefs is the column definitions for encounters table */
  columnDefs: {}[];
  /** records is the array of records from encounter */
  records: PtExploreRecord[];
  /** selectedRecord is the selected record from table on right side */
  selectedRecord: {};
  /** preventSingleClick, timer and delay are variables used to control doubleClick events */
  preventSingleClick = false;
  /** timer is used to prevent double clicks from triggering 2 single clicks events */
  timer: ReturnType<typeof setTimeout>;
  /** delay is also used to prevent double clicks from triggering 2 single clicks events */
  delay: number;
  /** isLegacyOnly is a flag used to determine if the feature is still not part of this angular app  */
  isLegacyOnly = false;
  /** Selected HTML Element is used to ensure that the parent container is highlited too */
  selectedHTMLElement: Element;
  /** object containing message panel */
  messageRef: BsModalRef;
  /** Count the clicks */
  clickTimeOut = null;
  /** accessLog used for audit logs */
  accessLog: AccessLog = GetDefaultAccessLog();
  /** accessLogID returned by auditlog */
  accessLogID: number;
  /** closeEvent used for access logs to know, if we are closing browser or logging out */
  closeEvent: string;
  /** Allow access to Field markup text local to the component template */
  fieldMarkupText = fieldMarkupText;
  /** Expanding Data Tree view child used to display each node from Patient Data */
  @ViewChild('expandingTree') expandingTree: Tree;
  /** Selected Data Table view child used to display data from selected node */
  @ViewChild('selectedDataTable') selectedDataTable: Table;
  /** This ViewChild is used to check encounter table width */
  @ViewChild('eContainer') container: ElementRef;
  /** Unload handler to store data on refresh */
  /*formName- Name of the Form. For ex: Patient Explorer, RiskMgmt
  These form Names are part of CM Legacy Application and the Help tool used in that App
  For now, we are hard coding the FormNames and when a different Help tool is used in CM Angular, then
  we will change this implementation
  */
  formName: string;
  /** Function name comes from MidasObj.CurrentFunction.Name and equal to DisplayName */
  functionName: string;
  /** Focus Name if coming from a Focus Entry */
  focusName: string;
  /** Boolean to track whether navigation is from Patient Header */
  fromPatHeader = false;
  // Patient Security Message
  patientSecurityMessage = '';
  // Patient Inquiry Security Message
  patientInquirySecurityMessage = '';

  /** Care Management class for database references */
  cmFunctions: CareManagementFunctions;

  /** Arguments of the fetch that produced the current `records`, replayed when a pill is restored */
  lastDetailsQuery: PtExplorerDetailsQuery;

  toastSubscribe: Subscription;

  /** Host Listener method */
  @HostListener('window:pagehide') pagehideHandler() {
    this.saveDataToSessionStorage();
    this.closeEvent = 'Destroy';
    // AB#1778958: no exit on pagehide - a refresh restores the pill with this row, which closes it later
  }

  /** Constructor for current instance
   * @param authenticationService is the Authentication Service
   * @param patientService is the Patient Service
   * @param route Activated Route
   * @param router Router
   * @param toastr is the Toastr Service
   * @param openItemsService is the Open Items Service
   * @param modalService - Modal Service
   * @param lockingService - Locking Service
   * @param cdRef - ChangeDetectorRef, provides change detection functionality
   * @param accessLogService - Access log service for audit logs
   * @param helpService is the instance of Help Service.
   * @param coreService is the instance of Core Service.
   * @param encounterService is the instance of Encounter Service.
   */

  constructor(
    private authenticationService: AuthenticationService,
    public patientService: PatientService,
    private route: ActivatedRoute,
    protected router: Router,
    private toastr: ToastrService,
    protected openItemsService: OpenitemsService,
    protected modalService: BsModalService,
    private lockingService: LockingService,
    private cdRef: ChangeDetectorRef,
    private encounterService: EncounterService,
    private accessLogService: AccessLogService,
    protected helpService: HelpService,
    protected coreService: CoreService,
    private toastService: ToastNotificationService
  ) {
    super(openItemsService, modalService, router);
    this.subSink.sink = route.queryParams.subscribe((params) => (this.fromPatHeader = Boolean(params.fromPatHeader)));
    this.subSink.sink = route.queryParams.subscribe((params) => (this.episodeOID = Number(params.eoid)));
    this.subSink.sink = route.queryParams.subscribe(
      (params) => (this.functioncode = params.functioncode as MidasFunctions)
    );

    // Populate the cmFunctions property with the Care Management function list
    this.cmFunctions = new CareManagementFunctions();
    this.subSink.sink = route.queryParams.subscribe((params) => (this.focusName = String(params.focusName)));
  }

  /** Initialize component, gets values from URL, triggers loading state, gets data,
   * calls initializePageTracking() to create or load a pill and opens the patient header
   */
  ngOnInit() {
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    // this.router.navigate(this.router.url as any, { queryParams: {}});
    this.midasUser = this.authenticationService.getUser();
    this.patientOID = Number(this.route.snapshot.paramMap.get('patientOID'));

    this.loading = true;
    this.formName = 'PatExplorer';
    this.functionName = 'Patient Explorer';
    if (this.fromPatHeader) {
      this.encounterOID = Number(this.route.snapshot.paramMap.get('encounterOID'));
    }
    this.initializePageTracking();

    // Check if user has access to Patient Registration
    this.subSink.sink = this.coreService
      .userHasSecurityForPatient(CMFunctionsTree.Registration.IDEdit, this.patientOID)
      .subscribe((response) => {
        this.patientSecurityMessage = response;
      });

    // Check if user has Inquiry access to Patient Registration
    this.subSink.sink = this.coreService
      .userHasSecurityForPatient(CMFunctionsTree.Registration.IDView, this.patientOID)
      .subscribe((response) => {
        this.patientInquirySecurityMessage = response;
      });

    setTimeout(() => {
      this.accessLogAdd(AccessLogAction.Access, this.accessLog);
    }, 100); // RR audit logs are added once per patient
    this.toastSubscribe = this.encounterService.newToastTrigger.subscribe((resp) => {
      if (resp) {
        this.toastService.genericToast('Warning!', 'Available in desktop application only', 'warning');
        this.encounterService.newToastTrigger.next(false);
      }
    });
  }

  /**ngAfterViewChecked - called after view checked in angular life cycle
   * Removing this causes the data to not load properly
   */
  ngAfterViewChecked() {
    this.cdRef.detectChanges();
  }

  /** Destroy current instance */
  ngOnDestroy() {
    this.encounterService.newToastTrigger.next(null);
    this.toastSubscribe?.unsubscribe();
    // Store data in session to restore when coming back to this page, unless logging out.
    if (this.authenticationService.getUser()) {
      this.saveDataToSessionStorage();
    }
    if (this.navSubscription) {
      this.navSubscription.unsubscribe();
    }
    if (this.closeEventSubscription) {
      this.closeEventSubscription.unsubscribe();
    }

    if (this.closeEvent !== 'gotoepisode') {
      this.closeEvent = 'Destroy';
    }

    this.patientService.leaveExplorer();
    // AB#1778958: no exit here - a pill switch keeps the row (restored with the pill); cleanupPage closes it
    super.ngOnDestroy();
  }

  /** Expand all nodes in data tree */
  expandAll() {
    this.dataTree.forEach((node) => {
      this.expandRecursive(node, true);
    });
  }

  /** Collapse all nodes in data tree */
  collapseAll() {
    this.dataTree.forEach((node) => {
      this.expandRecursive(node, false);
    });
  }

  /** Gets selected tree node into view */
  scrollSelection() {
    setTimeout(() => {
      // Scope to the tree — an auto-selected <p-table> row also matches .p-highlight, and passing one to
      // handleSelection() would tint a table row's ancestors instead of the tree node.
      const classElement = document.querySelectorAll('.pt-explorer-tree .p-highlight');
      const uiTreeElement = document.querySelectorAll('.p-tree-container');
      if (classElement.length > 0) {
        // Not handleSelection(): it expects a click event target and tints an ancestor, so given this
        // .p-treenode-content div it wipes the tree and highlights nothing visible. On a pill restore
        // formatData() does not run afterwards to repair that, leaving the selected node bare.
        this.heighLightNodeSelection();
        classElement[0].scrollIntoView({ block: 'center' });
      }
      if (uiTreeElement.length > 0) {
        setTimeout(() => (uiTreeElement[0].scrollLeft = -26), 10);
      }
    });
  }

  /** Get Patient Explorer Data
   * @returns reference to http service that obtains patient information, then calls formarData to
   * parse the response.
   */
  getPtExplorerData() {
    this.subSink.sink = this.patientService.patientExplorerGet(this.patientOID).subscribe(
      (response) => {
        this.formatData(response);
      },
      (err) => this.handleCriticalError('load', err)
    );
  }

  /** Get Patient Explorer Details
   * @returns the response from patientExplorerGetDetails service containing the encounter data,
   * then calls the functions that build the columns and rows to display on encounter table.
   */
  getPtExplorerDetails(
    patient: number,
    encounter: number,
    level: string,
    global: string,
    listOfEncounterOIDs: string = ''
  ) {
    if (patient && encounter >= 0 && level && global) {
      encounter.toString();
      // Remember what produced this list so a pill restore can replay it. It cannot be re-derived from
      // selectedEncounter, which stays on the parent encounter when a module node is auto-selected.
      this.lastDetailsQuery = {
        PatientOID: patient,
        EncounterOID: encounter,
        Level: level,
        Global: global,
        ListOfEncounterOIDs: listOfEncounterOIDs,
      };
      this.subSink.sink = this.patientService
        .patientExplorerGetDetails(patient, encounter, level, global, listOfEncounterOIDs)
        .subscribe(
          (response) => {
            if (response) {
              this.columnDefs = this.buildColumns(response.ColumnHeaders, response.ColumnWidths);
              if (response.Records) {
                this.records = this.buildRows(response.Records, response.ColumnHeaders);
                // Each response is authoritative for the selection. Clear first so a record left over
                // from an earlier response (several fetches can be in flight for this panel) can't
                // linger as a selection that no longer exists in `records`.
                // buildRows() returns new objects, so remember the outgoing row by OID to re-apply below.
                const previousSelection = this.selectedRecord as PtExploreRecord;
                this.selectedRecord = null;
                for (const eachRecord of this.records) {
                  // Select Risk record
                  if (
                    eachRecord.episodeOID === this.episodeOID &&
                    (this.functioncode === CMFunctionsTree.PatientRisk.IDEdit ||
                      this.functioncode === CMFunctionsTree.PatientRisk.IDView)
                  ) {
                    this.selectedRecord = eachRecord;
                  }
                  // Select Patient Relations record
                  if (
                    eachRecord.episodeOID === this.episodeOID &&
                    (this.functioncode === CMFunctionsTree.PatientRelations.IDEdit ||
                      this.functioncode === CMFunctionsTree.PatientRelations.IDView)
                  ) {
                    this.selectedRecord = eachRecord;
                  }
                  // Select Claims Management record
                  if (
                    eachRecord.episodeOID === this.episodeOID &&
                    (this.functioncode === CMFunctionsTree.ClaimsManagement.IDEdit ||
                      this.functioncode === CMFunctionsTree.ClaimsManagement.IDView)
                  ) {
                    this.selectedRecord = eachRecord;
                  }
                  // Select Blood Bank record (episode-level, check episodeOID only)
                  if (
                    eachRecord.episodeOID === this.episodeOID &&
                    (this.functioncode === CMFunctionsTree.BloodBank.IDEdit ||
                      this.functioncode === CMFunctionsTree.BloodBank.IDView)
                  ) {
                    this.selectedRecord = eachRecord;
                  }
                  // Select Critical Care record (episode-level, check episodeOID only)
                  if (
                    eachRecord.episodeOID === this.episodeOID &&
                    (this.functioncode === CMFunctionsTree.CriticalCare.IDEdit ||
                      this.functioncode === CMFunctionsTree.CriticalCare.IDView)
                  ) {
                    this.selectedRecord = eachRecord;
                  }
                  // Select Discharge
                  if (
                    eachRecord.encounterOID === this.encounterOID &&
                    (this.functioncode === CMFunctionsTree.Discharge.IDEdit ||
                      this.functioncode === CMFunctionsTree.Discharge.IDView)
                  ) {
                    this.selectedRecord = eachRecord;
                  }
                  // Select Quality Management
                  if (
                    eachRecord.encounterOID === this.encounterOID &&
                    eachRecord.episodeOID === this.episodeOID &&
                    (this.functioncode === CMFunctionsTree.QualityManagement.IDEdit ||
                      this.functioncode === CMFunctionsTree.QualityManagement.IDView)
                  ) {
                    this.selectedRecord = eachRecord;
                  }
                  // Select Quality Management Review
                  if (
                    eachRecord.encounterOID === this.encounterOID &&
                    eachRecord.episodeOID === this.episodeOID &&
                    (this.functioncode === CMFunctionsTree.QualityReview.IDEdit ||
                      this.functioncode === CMFunctionsTree.QualityReview.IDView)
                  ) {
                    this.selectedRecord = eachRecord;
                  }
                  // Select Encounter Focus
                  if (
                    eachRecord.episodeOID === this.episodeOID &&
                    (this.functioncode === CMFunctionsTree.FocusStudyEncounter.IDEdit ||
                      this.functioncode === CMFunctionsTree.FocusStudyEncounter.IDView)
                  ) {
                    this.selectedRecord = eachRecord;
                  }
                  // Select Patient Focus
                  if (
                    eachRecord.episodeOID === this.episodeOID &&
                    (this.functioncode === CMFunctionsTree.FocusStudyPatient.IDEdit ||
                      this.functioncode === CMFunctionsTree.FocusStudyPatient.IDView)
                  ) {
                    this.selectedRecord = eachRecord;
                  }

                  if (
                    eachRecord.episodeOID === this.episodeOID &&
                    (this.functioncode === CMFunctionsTree.ConcurrentReview.IDEdit ||
                      this.functioncode === CMFunctionsTree.ConcurrentReview.IDView)
                  ) {
                    this.selectedRecord = eachRecord;
                  }

                  if (
                    eachRecord.episodeOID === this.episodeOID &&
                    (this.functioncode === CMFunctionsTree.Certification.IDEdit ||
                      this.functioncode === CMFunctionsTree.Certification.IDView)
                  ) {
                    this.selectedRecord = eachRecord;
                  }

                  //Support Service
                  if (
                    eachRecord.episodeOID === this.episodeOID &&
                    (this.functioncode === CMFunctionsTree.SupportServices.IDEdit ||
                      this.functioncode === CMFunctionsTree.SupportServices.IDView)
                  ) {
                    this.selectedRecord = eachRecord;
                  }
                  if (
                    eachRecord.episodeOID === this.episodeOID &&
                    (this.functioncode === CMFunctionsTree.AvoidableDeniedDays.IDEdit ||
                      this.functioncode === CMFunctionsTree.AvoidableDeniedDays.IDView)
                  ) {
                    this.selectedRecord = eachRecord;
                  }
                  // Select Infection Control record
                  if (
                    eachRecord.episodeOID === this.episodeOID &&
                    (this.functioncode === CMFunctionsTree.InfectionControl.IDEdit ||
                      this.functioncode === CMFunctionsTree.InfectionControl.IDView)
                  ) {
                    this.selectedRecord = eachRecord;
                  }
                  if (
                    eachRecord.encounterOID === this.encounterOID &&
                    (this.functioncode === CMFunctionsTree.DischargePlanning.IDEdit ||
                      this.functioncode === CMFunctionsTree.DischargePlanning.IDView)
                  ) {
                    this.selectedRecord = eachRecord;
                  }
                  if (
                    eachRecord.episodeOID === this.episodeOID &&
                    (this.functioncode === CMFunctionsTree.Surgery.IDEdit ||
                      this.functioncode === CMFunctionsTree.Surgery.IDView)
                  ) {
                    this.selectedRecord = eachRecord;
                  }
                  if (
                    eachRecord.encounterOID === this.encounterOID &&
                    (this.functioncode === CMFunctionsTree.Obstetrics.IDEdit ||
                      this.functioncode === CMFunctionsTree.Obstetrics.IDView)
                  ) {
                    this.selectedRecord = eachRecord;
                  }
                  // Select Neonatal (Encounter-scoped, no episode - same pattern as Discharge above)
                  if (
                    eachRecord.encounterOID === this.encounterOID &&
                    (this.functioncode === CMFunctionsTree.Neonatal.IDEdit ||
                      this.functioncode === CMFunctionsTree.Neonatal.IDView)
                  ) {
                    this.selectedRecord = eachRecord;
                  }
                  // Select Microbiology Result (episodeOID holds the micro result's own OID)
                  if (
                    eachRecord.episodeOID === this.episodeOID &&
                    (this.functioncode === CMFunctionsTree.MicroResult.IDEdit ||
                      this.functioncode === CMFunctionsTree.MicroResult.IDView)
                  ) {
                    this.selectedRecord = eachRecord;
                  }
                }
                // The branches above only cover the modules they enumerate; without this, reloading any
                // other node would drop the user's row and land on row 0.
                if (!this.selectedRecord && previousSelection) {
                  this.selectedRecord =
                    this.records.find(
                      (eachRecord) =>
                        eachRecord.episodeOID === previousSelection.episodeOID &&
                        eachRecord.encounterOID === previousSelection.encounterOID
                    ) ?? null;
                }
                // Legacy parity: PatExplorer.vb LoadEpisodes() (:570-573) selects the first row
                // unconditionally once the list is loaded, with no function-code test. The blocks above
                // only refine that default for modules that can pinpoint a specific record, so fall back
                // to row 0 whenever none of them matched — that keeps the panel from rendering with no
                // selection at all for any function the chain doesn't enumerate.
                if (!this.selectedRecord && this.records.length > 0) {
                  this.selectedRecord = this.records[0];
                }
                if (this.selectedEncounter) {
                  if (
                    ['MIDRSK(', 'MIDCR(', 'DISCHARGE'].indexOf(this.selectedEncounter.Global) >= 0 ||
                    (this.selectedEncounter.Global &&
                      (this.selectedEncounter.Global.startsWith('MENC(') ||
                        this.selectedEncounter.Global.startsWith('MIDQ(') ||
                        this.selectedEncounter.Global.startsWith('MIDQR(') ||
                        this.selectedEncounter.Global.startsWith('MIDFOC(') ||
                        this.selectedEncounter.Global.startsWith('MIDINF(') ||
                        this.selectedEncounter.Global.startsWith('MIDINFE(')))
                  ) {
                    this.isLegacyOnly = false;
                  } else {
                    if (this.selectedEncounter.Global) {
                      this.isLegacyOnly = true;
                    }
                    // If displaying secured entries, then the legacy only banner shouldn't show - JAV 4/15/20.
                    if (Object.values(this.records[0]).indexOf('<Secured Entry>') > -1) {
                      this.isLegacyOnly = false;
                    }
                  }
                }
              }
            }
          },
          (err) => this.handleCriticalError('load', err)
        );
    }
  }

  /** Format Data takes the patient data and sets the patient name, and updates pills footer with
   * an unique id andThen parses and formats it for display in data tree.
   * @param patData the response from Patient Service
   * @returns eachNode to display on data tree
   */
  formatData(patData: PatExplorerNode) {
    this.functioncode = this.route.snapshot.queryParamMap.get('functioncode') as MidasFunctions;
    this.patientData = patData;
    this.patientName = this.patientData.Nodes[0].Description.replace('Patient: ', '');
    this.updateMyFooter({ componentKey: 'NAV|' + this.patientOID, description: this.patientName });
    // ** If parent node includes children, format for data tree */
    if (this.patientData.Nodes[0].Nodes) {
      // Microbiology History is not implemented in Angular yet — strip it before it's built into the
      // tree/highlight logic below (confirmed with product to drop it, not just hide it).
      const parentNode = this.patientData.Nodes[0].Nodes.filter(
        (eachNode) => eachNode.Description !== 'Microbiology History'
      );
      const formattedParentNode = parentNode.map((eachNode) => {
        /** Use the "Description" property name as "Label" on tree */
        if (eachNode.hasOwnProperty('Description')) {
          let treeNode = eachNode as TreeNode;
          treeNode.label = eachNode.Description;
          delete eachNode.Description;
          treeNode.key = this.getUniqueId();

          // Select Patient Focus
          if (
            treeNode.label.toLocaleLowerCase() === ('Focus ' + this.focusName).toLocaleLowerCase() &&
            (this.functioncode === CMFunctionsTree.FocusStudyPatient.IDEdit ||
              this.functioncode === CMFunctionsTree.FocusStudyPatient.IDView)
          ) {
            this.selectedNode = treeNode;
            this.heighLightNodeSelection();
            this.getPtExplorerDetails(eachNode.PatientOID, eachNode.EncounterOID, eachNode.Level, eachNode.Global);
            this.isLegacyOnly = false;
          }

          // Get Encounters for right side table.
          // Skipped when we arrived on a specific encounter (fromPatHeader): in that case an encounter or
          // module node below is selected and fetches that node's own details. This call lists EVERY
          // encounter for the patient, so leaving it in place raced the node fetch on the shared
          // `records`/`selectedRecord` — the panel would end up showing the full encounter list (and a row
          // selected from it) instead of the arrived-on encounter. Legacy has no equivalent eager call:
          // PatExplorer.vb populates the list only from tvwPatEnc_AfterSelect (:750), i.e. per selected node.
          if (
            eachNode.ListOfEncounterOIDs &&
            this.functioncode &&
            !(
              this.functioncode === CMFunctionsTree.Registration.IDEdit ||
              this.functioncode === CMFunctionsTree.Registration.IDView ||
              this.functioncode === CMFunctionsTree.MedicalHistory.IDEdit ||
              this.functioncode === CMFunctionsTree.MedicalHistory.IDView ||
              this.functioncode === CMFunctionsTree.MemberRelations.IDEdit ||
              this.functioncode === CMFunctionsTree.MemberRelations.IDView
            ) &&
            !(this.fromPatHeader && this.encounterOID)
          ) {
            this.getPtExplorerDetails(
              this.patientOID,
              this.encounterOID,
              eachNode.Level,
              eachNode.Global,
              eachNode.ListOfEncounterOIDs
            );
          }

          // ** Add children nodes and corresponding icons when available */
          if (eachNode.Nodes) {
            treeNode.children = eachNode.Nodes as TreeNode[];
            treeNode.collapsedIcon = 'si-plus-square ps-1';
            treeNode.expandedIcon = 'si-minus-square ps-1';
            treeNode.styleClass = 'text-dark font-weight-bold';
            treeNode.expanded = true;
            for (const eachChild of eachNode.Nodes) {
              let childTreeNode = eachChild as TreeNode;
              // Select the encounter we arrived on.
              // Legacy parity: PatExplorer.vb LoadTreeView() (:427-429) selects the encounter node on
              // `nodeEncLevel.EncounterOID = miTraverseEncOID` alone — no function-code test. miTraverseEncOID
              // is set for a traverse from ANY form, including the patient-header "E" button (:281). Gating
              // this on Encounter (EE/EI) meant arriving from any other module selected no node at all, so
              // the tree showed no highlight and the right panel fell through to listing every encounter.
              // A matching grandchild (module) node found below still overrides this, so the encounter node
              // acts as the default and the specific function node wins when there is one.
              if (eachChild.EncounterOID === this.encounterOID) {
                this.selectedEncounter = eachChild;
                this.selectedNode = childTreeNode;
                this.heighLightNodeSelection();
                this.isLegacyOnly = false;

                // Only fetch this encounter's own details when no module node below it will claim the
                // selection. Both fetches target the same `records`/`selectedRecord`, so firing both would
                // race on the response and the panel would show whichever HTTP call happened to land last.
                const hasModuleNode = (eachChild.Nodes ?? []).some((grandChild) =>
                  this.isSelectedGrandChild(
                    grandChild.Description,
                    this.functioncode,
                    this.encounterOID,
                    grandChild.EncounterOID
                  )
                );
                if (!hasModuleNode) {
                  setTimeout(() => {
                    this.getPtExplorerDetails(
                      eachChild.PatientOID,
                      eachChild.EncounterOID,
                      eachChild.Level,
                      eachChild.Global
                    );
                  }, 100);
                }
              }

              // Expand the corresponding encounter.
              if (eachChild.EncounterOID === this.encounterOID) {
                childTreeNode.expanded = true;
              } else {
                childTreeNode.expanded = false;
              }

              childTreeNode.label = eachChild.Description;
              childTreeNode.children = eachChild.Nodes as TreeNode[];
              childTreeNode.collapsedIcon = 'si-plus-square';
              childTreeNode.key = this.getUniqueId();
              if (eachChild.Nodes) {
                childTreeNode.collapsedIcon = 'si-plus-square';
                childTreeNode.expandedIcon = 'si-minus-square';
                childTreeNode.styleClass = 'encounters';
                for (const eachGrandChild of eachChild.Nodes) {
                  let grandChildTreeNode = eachGrandChild as TreeNode;
                  grandChildTreeNode.label = eachGrandChild.Description;
                  delete eachGrandChild.Description;
                  grandChildTreeNode.styleClass = 'encounters shift-right';
                  grandChildTreeNode.key = this.getUniqueId();
                  if (
                    this.isSelectedGrandChild(
                      grandChildTreeNode.label,
                      this.functioncode,
                      this.encounterOID,
                      eachGrandChild.EncounterOID
                    )
                  ) {
                    this.selectedNode = grandChildTreeNode;
                    this.heighLightNodeSelection();

                    setTimeout(() => {
                      this.getPtExplorerDetails(
                        this.patientOID,
                        this.encounterOID,
                        eachGrandChild.Level,
                        eachGrandChild.Global,
                        this.selectedEncounter.ListOfEncounterOIDs
                      );
                    }, 100);

                    this.isLegacyOnly = false;
                  }
                }
              }
            }
          }
        }
        return eachNode;
      });
      this.loading = false;
      this.formattedData = formattedParentNode;
      this.dataTree = this.formattedData as TreeNode[];
      // The auto-select branches above run while building the tree, i.e. before dataTree is assigned and
      // <p-tree> has rendered, so their heighLightNodeSelection() call finds no .p-highlight yet.
      // Re-apply once the tree exists so the auto-selected node is actually tinted.
      if (this.selectedNode) {
        this.heighLightNodeSelection();
      }
    } else {
      this.loading = false;
    }
  }

  /** Tints the selected tree node.
   * @param retriesLeft - remaining attempts to find the rendered node before giving up
   * @param delay - ms before this attempt
   */
  heighLightNodeSelection(retriesLeft = 6, delay = 0) {
    setTimeout(() => {
      // Scope to the tree: <p-table> rows also carry .p-highlight, and a selected row must not steal
      // the tint intended for the tree node.
      const classElement = document.querySelectorAll('.pt-explorer-tree .p-highlight');
      if (classElement.length > 0) {
        classElement[0].parentElement.style.backgroundColor = 'transparent';
        classElement[0].setAttribute('style', 'background-color:var(--alloy-comp-color-table-background-light)');
      } else if (this.selectedNode && retriesLeft > 0) {
        // <p-tree> renders .p-highlight from selectedNode.key, which on a restore can land after this
        // timeout — retry rather than leave the node bare, since nothing else re-tints it.
        this.heighLightNodeSelection(retriesLeft - 1, 50);
      }
    }, delay);
  }
  /** isSelectedGrandChild */
  isSelectedGrandChild(label, functioncode, encounterOID, grandChildEncounterOID) {
    if (encounterOID === grandChildEncounterOID) {
      if (
        label === 'Risk Management' &&
        (functioncode === CMFunctionsTree.PatientRisk.IDEdit || functioncode === CMFunctionsTree.PatientRisk.IDView)
      ) {
        return true;
      } else if (
        label === 'Patient Relations' &&
        (functioncode === CMFunctionsTree.PatientRelations.IDEdit ||
          functioncode === CMFunctionsTree.PatientRelations.IDView)
      ) {
        return true;
      } else if (
        label === 'Claims Management' &&
        (functioncode === CMFunctionsTree.ClaimsManagement.IDEdit ||
          functioncode === CMFunctionsTree.ClaimsManagement.IDView)
      ) {
        return true;
      } else if (
        label === 'Blood Bank' &&
        (functioncode === CMFunctionsTree.BloodBank.IDEdit || functioncode === CMFunctionsTree.BloodBank.IDView)
      ) {
        return true;
      } else if (
        label === 'Critical Care' &&
        (functioncode === CMFunctionsTree.CriticalCare.IDEdit ||
          functioncode === CMFunctionsTree.CriticalCare.IDView)
      ) {
        return true;
      } else if (
        label === 'Discharge' &&
        (functioncode === CMFunctionsTree.Discharge.IDEdit || functioncode === CMFunctionsTree.Discharge.IDView)
      ) {
        return true;
      } else if (
        label === 'Registration' &&
        (functioncode === CMFunctionsTree.Registration.IDEdit || functioncode === CMFunctionsTree.Registration.IDView)
      ) {
        return true;
      } else if (
        label === 'Quality Management' &&
        (functioncode === CMFunctionsTree.QualityManagement.IDEdit ||
          functioncode === CMFunctionsTree.QualityManagement.IDView)
      ) {
        return true;
      } else if (
        label === 'Quality Management Reviews' &&
        (functioncode === CMFunctionsTree.QualityReview.IDEdit || functioncode === CMFunctionsTree.QualityReview.IDView)
      ) {
        return true;
      } else if (
        label === 'HCM Concurrent Review' &&
        (functioncode === CMFunctionsTree.ConcurrentReview.IDEdit ||
          functioncode === CMFunctionsTree.ConcurrentReview.IDView)
      ) {
        return true;
      } else if (
        label === 'HCM Certification' &&
        (functioncode === CMFunctionsTree.Certification.IDEdit || functioncode === CMFunctionsTree.Certification.IDView)
      ) {
        return true;
      } else if (
        label === 'HCM Avoid Denied Days' &&
        (functioncode === CMFunctionsTree.AvoidableDeniedDays.IDEdit ||
          functioncode === CMFunctionsTree.AvoidableDeniedDays.IDView)
      ) {
        return true;
      } else if (
        label === 'HCM Disch Planning' &&
        (functioncode === CMFunctionsTree.DischargePlanning.IDEdit ||
          functioncode === CMFunctionsTree.DischargePlanning.IDView)
      ) {
        return true;
      } else if (
        label === 'HCM Support' &&
        (functioncode === CMFunctionsTree.SupportServices.IDEdit ||
          functioncode === CMFunctionsTree.SupportServices.IDView)
      ) {
        return true;
      } else if (
        label === 'Emergency Room' &&
        (functioncode === CMFunctionsTree.EmergencyRoom.IDEdit || functioncode === CMFunctionsTree.EmergencyRoom.IDView)
      ) {
        return true;
      } else if (
        label === 'Observation' &&
        (functioncode === CMFunctionsTree.Observation.IDEdit || functioncode === CMFunctionsTree.Observation.IDView)
      ) {
        return true;
      } else if (
        label.toLocaleLowerCase() === ('Focus ' + this.focusName).toLocaleLowerCase() &&
        (functioncode === CMFunctionsTree.FocusStudyEncounter.IDEdit ||
          functioncode === CMFunctionsTree.FocusStudyEncounter.IDView)
      ) {
        return true;
      } else if (
        label === 'Obstetrics' &&
        (functioncode === CMFunctionsTree.Obstetrics.IDEdit || functioncode === CMFunctionsTree.Obstetrics.IDView)
      ) {
        return true;
      } else if (
        label === 'Neonatal' &&
        (functioncode === CMFunctionsTree.Neonatal.IDEdit || functioncode === CMFunctionsTree.Neonatal.IDView)
      ) {
        return true;
      } else if (
        label === 'Microbiology Results' &&
        (functioncode === CMFunctionsTree.MicroResult.IDEdit || functioncode === CMFunctionsTree.MicroResult.IDView)
      ) {
        return true;
      } else if (
        label === 'Infection Control' &&
        (functioncode === CMFunctionsTree.InfectionControl.IDEdit ||
          functioncode === CMFunctionsTree.InfectionControl.IDView)
      ) {
        return true;
      } else if (
        label === 'Surgery' &&
        (functioncode === CMFunctionsTree.Surgery.IDEdit || functioncode === CMFunctionsTree.Surgery.IDView)
      ) {
        return true;
      } else {
        return false;
      }
    }
  }

  /** topLevelPatientShow ensures top level patient info is displayed on table when clicked */
  topLevelPatientShow() {
    // Remove selected styles nodes from tree
    document
      .querySelectorAll('.li.p-treenode, .p-treenode-label, .p-treenode-content')
      .forEach((el: HTMLElement) => (el.style.backgroundColor = 'transparent'));
    document
      .querySelectorAll('.p-treenode-selectable')
      .forEach((el: HTMLElement) => el.classList.remove('.p-treenode-content-selected'));
    this.records = null;
    this.selectedRecord = null;
    this.isLegacyOnly = false;
    // Reset encounterOID in order to remove encounter header and update with patient header.
    this.encounterOID = 0;
    this.openPatientHeader(false);
  }

  /** buildColumns - Builds the column definitions for use in display grid
   * @param columns - Array of the columns to populate table
   * @param widths - Optional array of widths for columns parameter
   */
  buildColumns(columns: string[], widths?: number[]): PtExplorerCol[] {
    const cols: PtExplorerCol[] = [];
    for (let i = 0; i < columns?.length; i++) {
      if (widths?.length === columns.length && widths[i] < 9999) {
        cols.push({ index: i, header: columns[i], field: columns[i], width: widths[i] * 100 });
      } else {
        cols.push({ index: i, header: columns[i], field: columns[i] });
      }
    }
    return cols;
  }

  /** buildRows - Builds the rows definitions for use in display table
   * @param rows - Array of objects that make the rows to populate table
   * @param headers - Array of strings that make the headers and column widths
   */
  public buildRows(rows: PatExplorerDetailsRecord[], headers: string[]): PtExploreRecord[] {
    const parsedRows: PtExploreRecord[] = [];
    let placeHolderObj: PtExploreRecord;
    for (let row of rows) {
      for (let j = 0; j < row.Fields.length; j++) {
        for (let k = 0; k < headers.length; k++) {
          if (j === k) {
            placeHolderObj = { ...placeHolderObj, ...{ [headers[k]]: row.Fields[j] } };
          }
        }
        placeHolderObj.episodeOID = row.EpisodeOID;
        placeHolderObj.encounterOID = row.EncounterOID;
        placeHolderObj.focusOID = row.FocusOID;
        placeHolderObj.functionCodeEntry = row.FunctionCodeEntry;
        placeHolderObj.functionCodeInquiry = row.FunctionCodeInquiry;
        placeHolderObj.isInquiryOnly = row.IsInquiryOnly;
        placeHolderObj.isSecured = row.IsSecured;
      }

      // Set isReadOnly property. It is readonly if user has inquiry, but not entry access.
      placeHolderObj.isReadOnly = this.midasUser.AuthFunctionsObj.hasOwnProperty(placeHolderObj.functionCodeInquiry);

      parsedRows.push(placeHolderObj);
    }
    return parsedRows;
  }

  /** Node Select
   * @returns when clicking on each tree node we gather the necessary params to make a
   * request to the HTTP service
   */
  nodeSelect(event) {
    // Ensure Encounters Label remains in bold text.
    this.selectedHTMLElement = event.originalEvent.target;
    const children = this.selectedHTMLElement.children;
    if (children[0] && (children[0] as HTMLTableElement).innerText === 'Encounters') {
      children[0].classList.add('font-weight-bold');
    }
    this.selectedEncounter = event.node;
    this.isLegacyOnly = false;
    // toggle node if user clicked on +/- favicon
    if (event.originalEvent.target.classList.contains('p-treenode-icon')) {
      this.toggleNode();
    }
    // clear the table first, selection included — a new node is a new context, so getPtExplorerDetails()
    // must not re-match the previous node's row into it.
    this.records = [];
    this.columnDefs = [];
    this.selectedRecord = null;

    // add a short delay to allow browser to differenciate between single and double clicks
    this.preventSingleClick = false;
    const delay = 200;
    this.timer = setTimeout(() => {
      this.encounterOID = event.node.EncounterOID;
      this.openPatientHeader(true);

      if (!this.preventSingleClick) {
        this.handleSelection(this.selectedHTMLElement);
        if (this.selectedEncounter) {
          // Make sure service does not get called when selecting encounters parent node
          this.getPtExplorerDetails(
            this.patientOID,
            this.encounterOID,
            this.selectedEncounter.Level,
            this.selectedEncounter.Global,
            this.selectedEncounter.ListOfEncounterOIDs
          );
        }
      }
    }, delay);
  }

  /** Handle Selection clears selected style from all nodes then applies it to newly selected one  */
  handleSelection(selectedNode) {
    // Apply deselected styles
    document
      .querySelectorAll('li.p-treenode, .p-treenode-label, .p-treenode-content')
      .forEach((el: HTMLElement) => (el.style.backgroundColor = 'transparent'));
    // Check for encounters node.
    if (
      (selectedNode.children[0] && selectedNode.children[0].innerText === 'Encounters') ||
      selectedNode.parentNode.parentNode.classList.contains('encounters')
    ) {
      // Add background color to parent of selected node
      selectedNode.parentNode.style.backgroundColor = 'var(--alloy-comp-color-table-background-light)';
    } else {
      // Add background color to grand-parent of each encounter event
      selectedNode.parentNode.parentNode.style.backgroundColor = 'var(--alloy-comp-color-table-background-light)';
    }
  }

  /** Toggle Node  clears the timer that controls single click events and expands or contracts expandable nodes */
  toggleNode() {
    this.preventSingleClick = true;
    clearTimeout(this.timer);
    // Toggle expanded state of selected node if available
    if (this.selectedEncounter.hasOwnProperty('Nodes')) {
      this.selectedEncounter.expanded = !this.selectedEncounter.expanded;
    }
  }

  /** Open Patient Header
   * @returns reference to http service that obtains patient information
   */
  openPatientHeader(nodeSelected: boolean) {
    const patientOID = this.patientOID;
    const encounterOID = nodeSelected ? this.encounterOID : 0;
    return this.patientService.getPatDemo(patientOID, encounterOID).subscribe(
      (response) => {
        this.patientService.setPatient(response);
        this.patient = [this.patientService.getPatient()];
      },
      (err) => this.handleCriticalError('load', err)
    );
  }

  /** initializePageTracking is used to update open items tabs, gather data from session, and set up local variables
   * @params parameters - JSON object of parameters from URL.
   */
  initializePageTracking() {
    let componentKey = CMFunctionsTree.PatientExplorer.GetPillKey(
      CMFunctionsTree.PatientExplorer.IDView,
      this.patientOID
    );
    let route = CMFunctionsTree.PatientExplorer.GetRouteParams(
      CMFunctionsTree.PatientExplorer.DefaultRoute,
      CMFunctionsTree.PatientExplorer.IDView,
      this.patientOID,
      this.encounterOID
    );

    const pillParams = { Name: 'Patient Explorer', Description: '', Route: route.join('/'), componentKey };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage && !this.fromPatHeader) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.patientName = storedData.PatientName;
        this.patientOID = storedData.PatientOID;
        this.encounterOID = storedData.EncounterOID;
        this.patient = storedData.Patient;
        this.patientService.setPatient(this?.patient[0]);
        this.columnDefs = storedData.ColumnDefs;
        this.records = storedData.Records;
        this.selectedRecord = storedData.SelectedRecord;
        this.selectedEncounter = storedData.SelectedEncounter;
        this.dataTree = storedData.DataTree;
        this.isLegacyOnly = storedData.IsLegacyOnly;
        this.loading = false;
        this.selectedNode = storedData.SelectedNode;
        this.selectedHTMLElement = this.openItemsService.getStateObject(`${this.footerItemIndex}.selectedHTMLElement`);
        this.accessLogID = storedData.accessLogID;
        // A pill switch-back has no query params, so restore the identifiers the selection branches in
        // getPtExplorerDetails() match on. Only fill what the URL did not supply, so an explicit re-open
        // from the patient header still wins with its own context.
        if (!this.functioncode) {
          this.functioncode = storedData.Functioncode;
        }
        if (!Number.isFinite(Number(this.episodeOID))) {
          this.episodeOID = storedData.EpisodeOID;
        }
        this.lastDetailsQuery = storedData.DetailsQuery;
        this.heighLightNodeSelection();
        // Replay the stored query, not one rebuilt from selectedEncounter — that returns a different
        // record set when a module node was auto-selected, so the selected row is never in it.
        if (this.records && this.lastDetailsQuery) {
          this.getPtExplorerDetails(
            this.lastDetailsQuery.PatientOID,
            this.lastDetailsQuery.EncounterOID,
            this.lastDetailsQuery.Level,
            this.lastDetailsQuery.Global,
            this.lastDetailsQuery.ListOfEncounterOIDs
          );
        }
      }
    } else {
      this.getPtExplorerData();
      this.openPatientHeader(false);
    }
    this.scrollSelection();
    this.patientService.enterExplorer();
    this.closeEventSubscription = this.openItemsService.pillCloseEvent.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.cleanupPage();
        this.router.navigate([this.getReturnRoute()]);
      }
    });
  }

  protected getDataToStore() {
    const data = {
      functionCode: 'NAV',
      PatientName: this.patientName,
      PatientOID: this.patientOID,
      EncounterOID:
        this.encounterOID !== 0 ? this.encounterOID : Number(this.route.snapshot.paramMap.get('encounterOID')),
      Patient: this.patient,
      ColumnDefs: this.columnDefs,
      Records: this.records,
      SelectedRecord: this.selectedRecord,
      SelectedEncounter: this.selectedEncounter,
      DataTree: this.dataTree,
      IsLegacyOnly: this.isLegacyOnly,
      SelectedNode: this.selectedNode,
      accessLogID: this.accessLogID,
      // Only ever arrive as query params, which a pill switch-back does not have — persist them or the
      // restored panel has nothing to re-select with. goToEpisode() assigns episodeOID as a string.
      Functioncode: this.functioncode,
      EpisodeOID: Number.isFinite(Number(this.episodeOID)) ? Number(this.episodeOID) : null,
      DetailsQuery: this.lastDetailsQuery,
    };

    this.openItemsService.setStateObject(`${this.footerItemIndex}.selectedHTMLElement`, this.selectedHTMLElement);

    return JSON.stringify({ ...data }, (key, value) => {
      if (key === 'parent') {
        return null;
      } else {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-return
        return value;
      }
    });
  }

  /** canDeactivate - implemented per requirement from canDeactivate guard. Forces the page to store data if the user is not logging out and leaves the page
   *  @return Observable (boolean), or boolean. Hardcoded to true as this is logic to fire, but does not change page behavior.
   */
  canDeactivate(): Observable<boolean> | boolean {
    // Better way is if we can detect logout
    if (this.authenticationService.getUser()) {
      this.saveDataToSessionStorage();
    }
    return true;
  }

  /**
   * setClickTimeout -sets the click timeout and takes a callback for what operations
   * you want to complete when the click timeout completes
   * @param callback - Function - Callback Function
   */
  private setClickTimeout(callback: Function) {
    clearTimeout(this.clickTimeOut);
    this.clickTimeOut = setTimeout(() => {
      this.clickTimeOut = null;
      callback();
    }, 1000);
  }

  /**
   * singleClick handling single click
   * @param event - Single Click event
   */
  public singleClick(event: Event) {
    if (this.clickTimeOut) {
      this.setClickTimeout(() => {});
    } else {
      this.setClickTimeout(() => {
        this.goToEpisode(event);
      });
    }
  }

  /** Goto Episode gets called on table row select and redirects to event, if available.
   * @param event is the event to load.
   */
  goToEpisode(event) {
    // No event.data object means this is the link to registration.
    if (!event.data) {
      if (
        this.midasUser.AuthFunctionsObj.hasOwnProperty(CMFunctionsTree.Registration.IDEdit) &&
        !this.patientSecurityMessage
      ) {
        this.functioncode = CMFunctionsTree.Registration.IDEdit;
      } else if (!this.patientInquirySecurityMessage) {
        this.functioncode = CMFunctionsTree.Registration.IDView;
      }
    } else if (this.selectedEncounter.Global && this.selectedEncounter.Global.startsWith('MIDFOC(')) {
      this.goToForm(event);
      return;
    } else {
      this.encounterOID = event.data.encounterOID.toString();
      this.episodeOID = event.data.episodeOID.toString();
      if (event.data[Object.keys(event.data)[0]] !== '<Secured Entry>') {
        if (this.midasUser.AuthFunctionsObj.hasOwnProperty(event.data.functionCodeInquiry)) {
          this.functioncode = event.data.functionCodeInquiry;
        }
        const midasUser = JSON.parse(sessionStorage.getItem('MidasUser')) as MidasUser;

        let functionCode =
          this.authenticationService.cmFunctions.getEditFromView(event.data.functionCodeEntry) ||
          event.data.functionCodeEntry;
        let hasEntryAccess = midasUser?.AuthFunctions?.some((item) => item?.FuncCode === functionCode);

        if (hasEntryAccess && !event.data.isSecured) {
          this.functioncode = event.data.functionCodeEntry;
        }
      }
    }

    if (this.functioncode) {
      let navParam = {};
      // For support service,  need to load selected entry from list.
      let moduleFunction = this.cmFunctions.getFunctionFromFunctionCode(this.functioncode);
      if (moduleFunction?.FeatureLevel === FeatureLevel.Encounter) {
        navParam = {
          episodeOID: this.episodeOID,
        };
      }

      const nv = new Navigation(
        this.toastr,
        this.toastService,
        this.router,
        this.authenticationService,
        this.modalService,
        this.openItemsService,
        this.lockingService,
        this.encounterService
      );
      this.preNavigate();
      nv.navigate(
        this.functioncode,
        this.patientOID,
        this.encounterOID,
        this.episodeOID,
        null,
        this.messageRef,
        null,
        navParam
      );
    }
  }

  /** getUniqueId - generate groups of 4 random characters
   * @example getUniqueId(1) : 607f
   * @example getUniqueId(2) : 95ca-361a
   */
  getUniqueId(): string {
    // eslint-disable-next-line no-bitwise
    return (((1 + Math.random()) * 0x10000) | 0).toString(16).substring(1);
  }

  /** Reload Page */
  reload() {
    this.getPtExplorerData();
  }

  /** Toggle expanded state value for all nodes */
  private expandRecursive(node: TreeNode, isExpand: boolean) {
    node.expanded = isExpand;
    if (node.children) {
      node.children.forEach((childNode) => {
        this.expandRecursive(childNode, isExpand);
      });
    }
  }

  /** accessLogAdd - adds an entry to the audit trails
   *
   * @param action C:CREATE;M:MODIFY;A:ACCESS;D:DELETE
   * @param accessLog accesslog to work with
   * @param functionCode functioncode
   * @param fromStorage was item loaded from storage
   */

  accessLogAdd(action: AccessLogAction, accessLog: AccessLog) {
    if (this.accessLogID && this.closeEvent !== 'Destroy') {
      return;
    }
    accessLog = this.accessLogService.setAccessLogAction(action, this.accessLogID, accessLog);

    accessLog.GenericID = '0';
    accessLog.EncounterOID = 0;
    accessLog.PatientOID = this.patientOID;
    accessLog.FunctionCode = 'NAV';
    accessLog.NonPatientName = this.patientName;

    // AB#1778958: not on subSink - the close is posted as the page is torn down
    this.accessLogService.addAuditLog(accessLog).subscribe((response) => {
      if (!this.accessLogID && action !== AccessLogAction.Cancel) {
        this.accessLogID = response;
      }
    });
  }

  /** Clean Up Page */
  cleanupPage() {
    // AB#1778958: the pill is closing - exit its NAV row (Access / Data Saved No), once
    if (this.accessLogID > 0) {
      this.closeEvent = 'Destroy';
      this.accessLogAdd(AccessLogAction.Cancel, this.accessLog);
      this.accessLogID = 0;
    }
    // Close pill and remove pill tracking data from session
    this.purgeSelf();
    // Remove patient from patient service
    this.patientService.clearPatient();
  }
  /**
   * Loads Help Documentation
   */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('PatientExplorer_PatExplorer');
  }

  /** Go to form */
  goToForm(event) {
    if (
      event?.data &&
      event.data.encounterOID != null &&
      event.data.focusOID &&
      event.data.functionCodeEntry &&
      event.data.functionCodeInquiry
    ) {
      this.episodeOID = event.data.episodeOID;
      this.encounterOID = event.data.encounterOID;
      this.focusOID = event.data.focusOID;
      // It is inquiry if the user does not have the Entry Code or if the event is secured and readonly.
      const isInquiryMode =
        !this.midasUser.AuthFunctionsObj.hasOwnProperty(event.data.functionCodeEntry) ||
        (event?.data?.isSecured && event?.data?.isReadOnly);
      this.functioncode = isInquiryMode ? event.data.functionCodeInquiry : event.data.functionCodeEntry;

      const initParams = {
        PatientOID: this.patientOID,
        EncounterOID: this.encounterOID,
        FormOID: Number(this.focusOID),
        EpisodeOID: Number(this.episodeOID),
        ProviderOID: 0,
        OrganizationOID: 0,
        WorkID: 0,
        InquiryMode: isInquiryMode,
      };
      this.subSink.sink = this.coreService.requestUserFormInit(initParams).subscribe(
        (initResponse) => {
          if (initResponse) {
            const nv = new Navigation(
              this.toastr,
              this.toastService,
              this.router,
              this.authenticationService,
              this.modalService,
              this.openItemsService,
              this.lockingService,
              this.encounterService
            );

            const navParams = { initParams, initResponse };
            this.preNavigate();
            nv.navigate(
              this.functioncode,
              initResponse.PatientOID || 0,
              initResponse.EncounterOID || 0,
              initResponse.EpisodeOID,
              'nonpatientName',
              this.messageRef,
              null,
              navParams,
              this.focusOID
            );
          }
        },
        () => {
          this.toastService.ErrorToast('Focus ID lookup failed');
        }
      );
    }
  }

  /**
   * Pre navigate common logic.
   */
  preNavigate() {
    this.markTraversal();
    this.closeEvent = 'gotoepisode';
  }

  /**
   * Return Privacy Style
   *
   * @param fieldValue - Text that may indicate whether it is secured
   * @param isSecured - Boolean indicating secured
   * @param index - Index of column
   * @param isReadOnly - Boolean indicating whether the user has read-only access
   *
   */
  returnPrivacyStyle(fieldValue: string, isSecured: boolean, index: number, isReadOnly: boolean): string {
    let styleString = '';
    if (fieldValue === '<Secured Entry>') {
      styleString = 'private private-content text-nowrap secured-episode';
    } else if (isSecured && index === 0) {
      if (!isReadOnly) {
        styleString = 'private-content text-nowrap secured-episode';
      } else {
        styleString = 'readonlyitem readonlyitem-content text-nowrap';
      }
    } else if (isSecured && !isReadOnly) {
      styleString = 'text-nowrap secured-episode';
    }

    return styleString;
  }

  /**
   * Return Tooltip based on conditions
   *
   * @param isSecured
   * @param isReadOnly
   * @param reviewDate
   */
  returnSecurityTooltip(isSecured: boolean, isReadOnly: boolean, reviewDate: string): string {
    // Check if the review date is in the future
    if (this.isFutureConcurrentReview(reviewDate)) {
      return 'You may not perform a review with a future review date.';
    }

    // Check if the event is not secured
    if (!isSecured) {
      return '';
    }

    // Check if the event is read-only
    if (isReadOnly) {
      return 'Read-Only';
    }

    // Default case: event is secured and not read-only
    return 'No security to open this Event';
  }

  /** isFutureConcurrentReview determines whether or not an HCM Concurrent Review episode is for a future Review Date
   * @param reviewDate Review date
   * @returns boolean
   */
  isFutureConcurrentReview(reviewDate: string): boolean {
    if (this.selectedEncounter?.label === 'HCM Concurrent Review' && reviewDate) {
      return moment(reviewDate).isAfter(moment());
    }
    return false;
  }
}
