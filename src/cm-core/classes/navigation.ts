import { OpenitemsService, LockingService, AuthenticationService, EncounterService, NeonatalService } from 'src/cm-services/public-api';
import { ToastrService } from 'ngx-toastr';
import { Router } from '@angular/router';
import { take } from 'rxjs/operators';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CareManagementFunctions, CMFunctionsTree, FeatureLevel } from 'src/cm-model/classes/care-management-functions';
import { FormDefinitionCodes } from 'src/cm-model/form-definition';
import { MidasFunctions, UIUXLockStatus } from 'projects/cm-midas-api';
import { Utilities, ModalResponseButton } from 'src/cm-core/classes/utilities';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { QMService } from 'src/cm-services/qm/qm.service';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from '../modal/message/message.component';

/**
 * Sibling MidasFunctions codes per multi-tab shell (each tab has its own pill key). Add an entry here
 * for a new shell — don't match on DefaultRoute, it's reused by unrelated entries too.
 *
 * `mountedRoutePrefix`, when set, gates the in-place `pillTabSwitch` shortcut on that shell actually
 * being the currently active route: the shortcut only emits onto a live subscriber, so a shell whose
 * component can be unmounted (navigated away from, e.g. back to Home) needs this or the shortcut
 * silently no-ops — see the `siblingItem` handling below. Omit it (as Reports currently does) to keep
 * the always-in-place-switch behavior; add it once that shell is confirmed to need the same guard.
 */
const PILL_TAB_SWITCH_FUNCTION_CODE_GROUPS: {
  shell: string;
  codes: MidasFunctions[];
  mountedRoutePrefix?: string;
  /**
   * When true, `renavigate()` skips its **pre-navigation** lock check for every code in the group.
   *
   * For a shell with no `IDView`, that check is worse than useless: a "Record is Locked" / "Form is
   * Locked" modal shown there has no read-only function code to offer, so "Open as Read-Only" falls
   * back to the generic "Available in desktop application only" toast and the user never reaches the
   * screen at all. Such a shell answers read-only *itself*, from contention its own GET detects and
   * surfaces (CF-024) — which is also the only place contention can be detected when the lockable
   * record is chosen after the page is already open, as it is for Move Encounter.
   *
   * A group-level flag rather than a second hard-coded `const` per shell, so registering the next such
   * shell is a data change here and not another special case in `renavigate()`.
   */
  skipPreNavigationLockCheck?: boolean;
}[] =
  [
    { shell: 'Reports', codes: [MidasFunctions.RSPRE, MidasFunctions.SR, MidasFunctions.GRPT] },
    {
      shell: 'FilesAndInterfaces',
      codes: [MidasFunctions.FLOAD, MidasFunctions.LOAD, MidasFunctions.FM, MidasFunctions.IFDM, MidasFunctions.OUTB],
      mountedRoutePrefix: '/files-interfaces',
    },
    {
      shell: 'SystemSecurity',
      codes: [MidasFunctions.SD, MidasFunctions.SCM, MidasFunctions.CS],
      mountedRoutePrefix: '/system-security',
      skipPreNavigationLockCheck: true,
    },
    {
      // Patient / Encounter Data. Five codes — CFAC (Change Encounter Facility, 18.28), MVENC (Move
      // Encounter, 18.27), MG (Merge Patient, 18.26a), MGENC (Merge Encounter, 18.26b) and PTDEL
      // (Record Delete, 18.25). MGENC has no FunctionList entry of its own (auth is derived from MG —
      // see authentication.service.ts's groupAuthFunctions(['MG'], 'MGENC')) but it IS the componentKey
      // the mounted pill carries whenever the Merge Encounter tab is active, and Favorites can navigate
      // to it directly — it must be listed here or a Favorites click for it misses the sibling-shell
      // lookup below and falls through to routeToPage(), spawning a duplicate pill instead of switching
      // the mounted shell's active tab.
      //
      // CFAC belongs here for the same reason MVENC does: it is a `FeatureLevel.System` shell with no record
      // OID at page load, so the pre-navigation `lockCheck` has nothing to check, and the encounter lock is
      // taken later — by the row selection — which makes this shell the only place contention can be
      // detected and surfaced (it does so from its own GET's `LockMessage`, CF-024).
      shell: 'PatientDataManagement',
      //
      // SDUP (Suspected Duplicate, 18.29) belongs here for the same reason CFAC and MVENC do: a
      // `FeatureLevel.System` shell with no record OID at page load, whose own lockable record (here the
      // whole review queue) is locked by its own GET and surfaced from that GET's `LockMessage`.
      codes: [
        MidasFunctions.CFAC,
        MidasFunctions.MVENC,
        MidasFunctions.MG,
        MidasFunctions.MGENC,
        MidasFunctions.PTDEL,
        MidasFunctions.SDUP,
      ],
      mountedRoutePrefix: '/patient-data-management',
      skipPreNavigationLockCheck: true,
    },
    {
      // Rule & Indicator Processing (14.5): one page for STP (Indicator Processing) and STPW (Worklist/Rule
      // Processing), legacy IndicatorProc.vb. A launch with the sibling code while the pill is open must
      // focus that pill (on the code's opening option) rather than open a second one (CF-035) —
      // `mountedRoutePrefix` because the page can be navigated away from while its pill stays open.
      // `skipPreNavigationLockCheck`: legacy takes no lock on this form (decision T0.13) and there is no
      // IDView to fall back to, so the pre-navigation modal could only strand the user (CF-024).
      shell: 'RuleIndicatorProcessing',
      codes: [MidasFunctions.STP, MidasFunctions.STPW],
      mountedRoutePrefix: '/rule-indicator-processing',
      skipPreNavigationLockCheck: true,
    },
    {
      // Worklist / Rule Definition (14.4, STDW). Single code — no sibling to switch to, so this entry
      // exists only for `skipPreNavigationLockCheck`. Unlike MPS/`ProcessorStatusMonitor`, whose
      // `GlobalReference` is the fictitious string 'MPS' that nothing ever locks, this shell's
      // `GlobalReference: ['MIDIC']` (care-management-functions.ts `WorklistRuleDefinition`) is the
      // REAL legacy global `SmarTrackDefnGet` locks on `^MIDIC(136)` when a rule is opened. Without the
      // skip, the pre-navigation check tests whether SmarTrackRules OID 1 is locked under that same
      // global/MidFMNumber pair — a false positive whenever any session (Angular or the legacy client)
      // genuinely has rule OID 1 open — and with no IDView to fall back to, "Open as Read-Only" only
      // offers the generic "Available in desktop application only" toast and strands the launch. The
      // rule actually chosen is picked inside the page, after launch, so this page answers lock
      // contention itself from its own GET's `LockMessage` (CF-024), same as PatientDataManagement above.
      shell: 'WorklistRuleDefinition',
      codes: [MidasFunctions.STDW],
      skipPreNavigationLockCheck: true,
    },
  ];

/** Navigation class used for centralizing navigation functionality. */
export class Navigation {
  /** function code */
  functioncode: MidasFunctions;
  /** message reference */
  messageRef: BsModalRef;
  /** modal reference */
  modalRef: BsModalRef;
  /** patient OID */
  patientOID = null as number;
  /** encounter OID */
  encounterOID = null as number;
  /** episode OID */
  episodeOID = null as number;
  /** nonpatient Name */
  nonpatientName = '';
  /** Parameters to pass though navigation */
  navParams = {};
  /** form OID */
  formOID: number;
  /**
   * Set once the user answers a lock modal with `Open as Read-Only` on a form that has no inquiry
   * function code (the definition screens). It survives only until the navigation completes: it makes
   * the second `renavigate()` pass skip the lock check that just failed — otherwise the same modal
   * re-opens forever — and is handed to the page as `navParams.readOnly`.
   */
  private openReadOnly = false;
  /** Care Management class for database references */
  cmFunctions: CareManagementFunctions;
  /** User selected Definition value */

  /** navigation class constructor.
   * @param toastr the toast service
   * @param router the routing service
   * @param authservice the authentication service
   * @param modalService the modal service
   * @param openitemsService the open items service
   * @param lockingService the locking service
   * @param encounterService the encounter service
   */
  constructor(
    private toastr: ToastrService,
    private toastService: ToastNotificationService,
    private router: Router,
    public authservice: AuthenticationService,
    private modalService: BsModalService,
    private openitemsService: OpenitemsService,
    private lockingService: LockingService,
    private encounterService: EncounterService,
    // Optional so the ~16 existing call sites that don't pass it keep compiling. When supplied (the
    // patient-lookup launch path), it enables the Obstetrics male/baby eligibility gate to run BEFORE
    // navigation so an ineligible patient is refused at the lookup and the OB form never opens.
    private qmService?: QMService,
    // Optional, same rationale. When supplied (the patient-lookup launch path), it enables the Neonatal
    // mother eligibility gate to run BEFORE navigation so a mother is refused at the lookup and the
    // Neonatal form never opens (mirrors the Obstetrics male/baby gate above).
    private neonatalService?: NeonatalService
  ) {
    // Populate the cmFunctions property with the Care Management function list
    this.cmFunctions = new CareManagementFunctions();
  }

  /** navigate - Navigate to a form.
   * @param functioncode the functioncode to nav to
   * @param patientOID the patient oid
   * @param encounterOID the encounter oid
   * @param episodeOID the episode OID
   * @param nonpatientName the non-patient name
   * @param messageRef the message reference from BSModalRef for the locking message dialog
   * @param modalRef if the navigation happens from a modal dialog this is the reference to that modal dialog so that we can close it on navigation.
   * @param navParams if there are additional navigation params they are captured here.
   * @param formOID the form OID
   */
  navigate(
    functioncode: MidasFunctions,
    patientOID: number,
    encounterOID: number,
    episodeOID: number,
    nonpatientName: string,
    messageRef: BsModalRef,
    modalRef?: BsModalRef,
    navParams?: {},
    formOID = 0
  ) {
    this.messageRef = messageRef;
    this.functioncode = functioncode;
    this.patientOID = patientOID;
    this.encounterOID = encounterOID ? encounterOID : 0;
    this.episodeOID = episodeOID;
    this.nonpatientName = nonpatientName ? nonpatientName : '0';
    this.navParams = navParams ? navParams : {};
    this.formOID = formOID ? formOID : 0;
    // Reset per navigation: callers hold one long-lived `Navigation` instance (the listing builds it
    // once in its constructor), so a read-only open would otherwise leave the flag set and make the
    // *next* open skip its lock check.
    this.openReadOnly = false;
    if (modalRef) {
      this.modalRef = modalRef;
    }

    this.renavigate();
  }

  /** renavigate - Perform the actual navigation, it is called renavigate so that redirection from the locking can call this function */
  private renavigate(): void {
    let lockCheckID: number = null;

    let moduleFunction = this.cmFunctions.getFunctionFromFunctionCode(this.functioncode);

    const FMDictNo = moduleFunction?.MidFMNumber;

    const globref = moduleFunction?.GlobalReference?.length > 0 ? moduleFunction?.GlobalReference[0] : null;
    // Shells that opt out of the pre-navigation lock check (System Security's SD/SCM/CS, Patient /
    // Encounter Data's MVENC). They have no IDView, so a modal shown here ("Record is Locked" / "Form is
    // Locked") would fall back to the generic "Available in desktop application only" toast on "Open as
    // Read-Only" instead of ever reaching the screen — each already answers read-only itself, from lock
    // contention its own GET detects and surfaces (CF-024). See `skipPreNavigationLockCheck` above.
    const skipsPreNavigationLockCheck = PILL_TAB_SWITCH_FUNCTION_CODE_GROUPS.some(
      (group) => group.skipPreNavigationLockCheck && group.codes.includes(this.functioncode)
    );
    const checkLock = this.functioncode !== moduleFunction?.IDView && !skipsPreNavigationLockCheck;

    if (checkLock) {
      switch (moduleFunction?.FeatureLevel) {
        case FeatureLevel.System: {
          lockCheckID = 1;
          break;
        }
        case FeatureLevel.Encounter: {
          lockCheckID = this.encounterOID;
          break;
        }
        case FeatureLevel.Episode: {
          if (globref === 'MIDMR') {
            lockCheckID = this.episodeOID;
          } else if (globref === 'MIDPFC') {
            lockCheckID = this.formOID;
          } else if (globref === 'MIDUR') {
            lockCheckID = this.encounterOID;
          } else if (globref === 'MURSE') {
            lockCheckID = this.encounterOID;
          } else if (globref === 'MIDFOC') {
            // Get^mmFocus (mmFocus.MAC) locks on ELFN (EncounterOID) first, then PLFN (PatientOID),
            // then EpOID last: `S LOCKLFN=$S(ELFN:ELFN,PLFN:PLFN,1:EpOID)`. Medical Records is
            // Encounter-level, so EncounterOID is normally what's actually locked.
            lockCheckID = this.encounterOID || this.patientOID || this.episodeOID;
          } else {
            lockCheckID = this.episodeOID || this.encounterOID;
          }
          break;
        }
        case FeatureLevel.Patient: {
          if (
            globref === 'MIDMR' &&
            (this.functioncode === MidasFunctions.MRELE || this.functioncode === MidasFunctions.MRELI)
          ) {
            lockCheckID = this.episodeOID || this.patientOID;
          } else {
            lockCheckID = this.patientOID;
          }
          break;
        }
        case FeatureLevel.Employee: {
          // EmployeeOID rides the patientOID slot; Workers Comp's case OID (episodeOID slot) takes
          // priority when present so distinct WC cases for the same employee lock independently.
          lockCheckID = this.episodeOID || this.patientOID;
        }
      }
    }

    let pillkey = moduleFunction?.GetPillKey(
      this.functioncode,
      this.patientOID,
      this.encounterOID,
      this.episodeOID,
      this.formOID
    );

    let routeparams = moduleFunction?.GetRouteParams(
      moduleFunction.DefaultRoute,
      this.functioncode,
      this.patientOID,
      this.encounterOID,
      this.episodeOID,
      this.formOID,
      this.nonpatientName
    );

    let openPill = this.openitemsService.getItemByProp('componentKey', pillkey)?.route;

    // Medical Records Entry (MRE) and Inquiry (MRI) are the same underlying record, but GetPillKey bakes
    // the functioncode in, so navigating to the record in the other mode never matches the pill already
    // open for it. Try the exact key first, then the sibling mode's key.
    if (!openPill && (this.functioncode === MidasFunctions.MRE || this.functioncode === MidasFunctions.MRI)) {
      const alternateCode =
        this.functioncode === MidasFunctions.MRE
          ? this.cmFunctions.getViewFromEdit(this.functioncode)
          : (this.cmFunctions.getEditFromView(this.functioncode) as MidasFunctions);
      if (alternateCode) {
        const alternatePillKey = moduleFunction?.GetPillKey(
          alternateCode,
          this.patientOID,
          this.encounterOID,
          this.episodeOID,
          this.formOID
        );
        openPill = this.openitemsService.getItemByProp('componentKey', alternatePillKey)?.route;
      }
    }

    // Microbiology Entry (MICE) and Inquiry (MICI), and Infection Control Entry (IE) and Inquiry (II),
    // are the same underlying record — GetPillKey bakes the functioncode in, so navigating to the record
    // in the other mode never matches the pill already open for it (mirrors the HCM isSameEncounter
    // fallback lookup: try the exact key first, then the sibling).
    if (
      !openPill &&
      (this.functioncode === MidasFunctions.MICE ||
        this.functioncode === MidasFunctions.MICI ||
        this.functioncode === MidasFunctions.IE ||
        this.functioncode === MidasFunctions.II)
    ) {
      const alternateCode =
        this.functioncode === MidasFunctions.MICE || this.functioncode === MidasFunctions.IE
          ? this.cmFunctions.getViewFromEdit(this.functioncode)
          : (this.cmFunctions.getEditFromView(this.functioncode) as MidasFunctions);
      if (alternateCode) {
        const alternatePillKey = moduleFunction?.GetPillKey(
          alternateCode,
          this.patientOID,
          this.encounterOID,
          this.episodeOID,
          this.formOID
        );
        openPill = this.openitemsService.getItemByProp('componentKey', alternatePillKey)?.route;
      }
    }

    // Sibling tab of an already-open shell (Reports RSPRE/SR/GRPT, Files and Interfaces
    // FLOAD/LOAD/FM/IFDM/OUTB) switches in place via pillTabSwitch instead of opening a duplicate pill.
    const siblingShell = PILL_TAB_SWITCH_FUNCTION_CODE_GROUPS.find((group) => group.codes.includes(this.functioncode));
    const siblingItem =
      !openPill && !!siblingShell
        ? this.openitemsService.cmItemList?.OpenItems?.find(
            (item) => !item?.isHidden && siblingShell.codes.includes(item?.componentKey as MidasFunctions)
          )
        : undefined;

    if (siblingItem) {
      // A shell without a configured mountedRoutePrefix (e.g. Reports today) keeps the original
      // always-in-place-switch behavior. One that has it (e.g. FilesAndInterfaces) only takes that
      // shortcut while actually mounted there; from elsewhere (e.g. Home) pillTabSwitch has no live
      // subscriber and would silently no-op.
      const shellMounted =
        !siblingShell.mountedRoutePrefix || this.router.url.includes(siblingShell.mountedRoutePrefix);
      if (shellMounted) {
        this.openitemsService.pillTabSwitch?.next(this.functioncode);
      } else {
        // Re-navigate to the EXISTING pill's own route (not a route computed for this.functioncode) so
        // OpenComponent.getOrInitializePill (opencomponent.ts:73) matches it on re-mount instead of
        // registering a duplicate pill; OpenComponent captures navParams.pillTabSwitchFunctionCode from
        // nav state at construction (opencomponent.ts:41,57) and listenForSiblingTabSwitch
        // (opencomponent.ts:~300) replays it to land the shell on the requested sibling tab.
        this.router.navigate([siblingItem.route], {
          state: { navParams: { pillTabSwitchFunctionCode: this.functioncode } },
        });
      }
      this.close();
      return;
    }

    if (openPill) {
      this.router.navigate([openPill]);
      this.close();
    } else {
      if (
        this.functioncode === CMFunctionsTree.Discharge.IDEdit ||
        this.functioncode === CMFunctionsTree.Discharge.IDView
      ) {
        this.encounterService.isDischargeTypeOutpatient(this.encounterOID).subscribe((outOfPatient) => {
          if (outOfPatient) {
            this.showDischargeIsOutpatient();
          } else {
            this.navParams = { outpatientCheck: true, ...this.navParams };
            this.routeToPage(checkLock, lockCheckID, routeparams, globref, FMDictNo);
          }
        });
      } else {
        this.routeToPage(checkLock, lockCheckID, routeparams, globref, FMDictNo);
      }
    }
  }

  /** routeToPage
   * Performs the router navigation to the appropriate page
   * @param checkLock - boolean - Whether or not to check for locks
   * @param lockCheckID - number - What unique value to check for a lock with
   * @param routeparams - any[] - routing parameters for navigation
   * @param globref - string - Global Reference in database
   * @param FMDictNo - string - fileMan dictionary ID (used to look at extended fields)
   */
  private routeToPage(
    checkLock: boolean,
    lockCheckID: number,
    routeparams: (string | number)[],
    globref: string,
    FMDictNo: number
  ): void {
    if (
      (globref === null || !this.authservice.isFunctionSupported(this.functioncode)) &&
      this.functioncode !== MidasFunctions.NAV
    ) {
      this.toastService.genericToast('Available in desktop application only', '', 'warning');
      return;
    }
    if (globref === 'MIDMR') {
      routeparams[3] = this.episodeOID;
    }
    // Form Definition (globref MIDPFC) uses formOID *as* the lock id. A non-positive value is either
    // the listing (0) or an unsaved definition's negative pill slot (-1, -2, …) — neither is a record,
    // so there is nothing to lock. Checking anyway would send 0/-1 to lockCheck (CF-024).
    const skipLockForUnsavedForm = globref === 'MIDPFC' && !(lockCheckID > 0);
    // `openReadOnly` is the flag equivalent of the trailing-`I` test on the same line: the user has
    // already been told the record is locked and chose to view it anyway, so re-checking the lock would
    // only re-raise the modal. Forms with a real inquiry code still take the `'I'` branch.
    if (
      this.functioncode?.substring(this.functioncode?.length - 1) === 'I' ||
      this.openReadOnly ||
      !checkLock ||
      skipLockForUnsavedForm
    ) {
      this.router.navigate(routeparams, {
        state: { navParams: this.navParams },
      });
      this.close();
    } else if (globref === 'MIDFOC' && this.functioncode !== MidasFunctions.MRE) {
      // Standard Focus Form launched via requestUserFormInit (focus-search / home / worklist paths).
      // initResponse carries the pre-navigation lock check result from UserForm_GetParams.
      //
      // Medical Records Entry (MRE) does NOT use requestUserFormInit, so it falls through to the
      // generic lockingService.lockCheck() branch below instead. Get^mmFocus (mmFocus.MAC) locks on
      // "MIDFOC("_FocOID — a global subscripted by the Focus DEFINITION OID (this.formOID), not plain
      // "MIDFOC" — which is why an earlier attempt at this (checking plain "MIDFOC" with the episode
      // OID) always came back "Not Locked" against a record FocusGet correctly reported as locked.

      const key = 'initResponse';
      const initResponse = this.navParams[key];
      if (initResponse) {
        if (initResponse?.LockID !== 0) {
          // Not Locked!
          this.close();
          this.router.navigate(routeparams, {
            state: { navParams: this.navParams },
          });
        } else {
          const lockTitle = this.lockingService.getFocusLockedTitle(initResponse?.LockMessage);
          if (initResponse?.EpisodeOID === 0) {
            // This is a new episode. Read only access is not allowed. Should only happen for process at this point.
            const lockMessage = this.lockingService.getFocusLockedMessage(initResponse?.LockMessage);
            this.openMessage(lockTitle, lockMessage, MessageIcon.warning, [
              { text: 'Close', value: 'Close', buttonType: MessageButtonType.primary, action: MessageAction.close },
            ]);
          } else {
            const lockMessage = initResponse?.LockMessage;
            this.openMessage(lockTitle, lockMessage, MessageIcon.warning, [
              { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
              {
                text: 'Open as Read-Only',
                value: 'oaro',
                buttonType: MessageButtonType.primary,
                action: MessageAction.save,
              },
            ]);
          }
        }
      }
    } else if (globref === 'MIDOB') {
      // Obstetrics male/baby eligibility gate (legacy OB.vb OBIsPatMaleOrBaby). Run it BEFORE the lock
      // check / navigation so a male or newborn patient is refused at the patient lookup itself — the OB
      // form is never opened and then immediately torn down. A non-empty string is the verbatim refusal.
      // If qmService wasn't provided (non-lookup launch paths) fall through to the pre-existing behavior.
      // The lock handling that follows (obstetricsLockCheckAndNavigate) is unchanged: the MIDOB lock is
      // keyed on the OB record OID (legacy mMomOID), so obstetricsLockCheck resolves it from the encounter
      // server-side; on 'Locked' the Cancel / Open-as-Read-Only modal fires and 'oaro' re-navigates OBE→OBI.
      if (this.qmService) {
        this.qmService.isPatMaleOrBaby(this.patientOID, this.encounterOID).subscribe(
          (message) => {
            if (message) {
              this.openMessage('Obstetrics', message, MessageIcon.warning, [
                { text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.close },
              ]);
              return;
            }
            this.obstetricsLockCheckAndNavigate(routeparams, FMDictNo);
          },
          () => this.obstetricsLockCheckAndNavigate(routeparams, FMDictNo)
        );
      } else {
        this.obstetricsLockCheckAndNavigate(routeparams, FMDictNo);
      }
    } else if (globref === 'MIDNEO') {
      // Neonatal mother eligibility gate (legacy Neonatal.vb NeonatalEncounterInOB / IsBabyAMother).
      // Run it BEFORE the lock check / navigation so a mother patient is refused at the patient lookup
      // itself — the Neonatal form is never opened and then immediately torn down. A non-empty string
      // means the encounter already exists in Obstetrics (the patient is a mother) and is the verbatim
      // refusal. If neonatalService wasn't provided (non-lookup launch paths) fall through to the
      // standard lock-check-and-navigate behavior; the component keeps its load-time gate as the
      // deep-link fallback.
      // The lock handling that follows (neonatalLockCheckAndNavigate) keys on the Neonatal record OID,
      // resolved from the encounter server-side (mirrors obstetricsLockCheckAndNavigate); on 'Locked' the
      // Cancel / Open-as-Read-Only modal fires before navigation and 'oaro' re-navigates NNE→NNI.
      if (this.neonatalService) {
        this.neonatalService.neonatalEncounterInOB(this.encounterOID).subscribe(
          (message) => {
            if (message) {
              this.openMessage('Neonatal', message, MessageIcon.warning, [
                { text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.close },
              ]);
              return;
            }
            this.neonatalLockCheckAndNavigate(routeparams);
          },
          () => this.neonatalLockCheckAndNavigate(routeparams)
        );
      } else {
        this.neonatalLockCheckAndNavigate(routeparams);
      }
    } else if (globref === 'MIDBB') {
      // Blood Bank record-lock gate (legacy Blood.vb:588-592 loads the record via BloodGet, THEN calls
      // HandleLockInfo — the popup must resolve BEFORE the form is shown). The MIDBB lock is keyed on the
      // Blood record's own OID, not encounterOID/episodeOID, so bloodBankLockCheck resolves it from the
      // encounter server-side (mirrors obstetricsLockCheckAndNavigate); on 'Locked' the Cancel /
      // Open-as-Read-Only modal fires before navigation, and 'oaro' re-navigates BE→BI.
      this.lockingService.bloodBankLockCheck(this.encounterOID).subscribe({
        next: (lockStatus) => {
          if (lockStatus.Result === 'Not Locked') {
            this.router.navigate(routeparams, { state: { navParams: this.navParams } });
            this.close();
          } else if (lockStatus.Result === 'Locked') {
            this.showRecordIsLockedMessage(lockStatus);
          } else {
            this.showFormIsLockedMessage(lockStatus);
          }
        },
        // Lock-check call failed (network/server error) — fall through to navigation rather than
        // leaving the modal stuck with no feedback, matching the MIDOB/MIDNEO fallback behavior.
        error: () => {
          this.router.navigate(routeparams, { state: { navParams: this.navParams } });
          this.close();
        },
      });
    } else if (globref === 'MIDCC') {
      // Critical Care record-lock gate (legacy CriticalCare.vb:1252-1257 loads the record via
      // CriticalCareGet, THEN calls HandleLockInfo — the popup must resolve BEFORE the form is shown).
      // The MIDCC lock is keyed on the critical-care record's own OID, not encounterOID/episodeOID, so
      // criticalCareLockCheck resolves it from BOTH OIDs server-side (mirrors the MIDBB arm above; unlike
      // Blood Bank it needs the episode too, because CriticalCareGet is episode-keyed). On 'Locked' the
      // Cancel / Open-as-Read-Only modal fires before navigation, and 'oaro' re-navigates CE->CI.
      // A new episode (episodeOID 0) resolves OID 0 server-side and reports 'Not Locked' WITHOUT looking at
      // the User Fields Definition lock, so check that first (mirrors obstetricsLockCheckAndNavigate) —
      // otherwise the refusal only surfaces after navigation, from the component's load-time gate.
      this.userFieldsDefinitionLockCheck('MIDCC', this.encounterOID, FMDictNo, () => {
        this.lockingService.criticalCareLockCheck(this.encounterOID, this.episodeOID ?? 0).subscribe({
          next: (lockStatus) => {
            if (lockStatus.Result === 'Not Locked') {
              this.router.navigate(routeparams, { state: { navParams: this.navParams } });
              this.close();
            } else if (lockStatus.Result === 'Locked') {
              this.showRecordIsLockedMessage(lockStatus);
            } else {
              this.showFormIsLockedMessage(lockStatus);
            }
          },
          // Lock-check call failed (network/server error) — fall through to navigation rather than leaving
          // the modal stuck with no feedback, matching the MIDBB/MIDOB/MIDNEO fallback behavior.
          error: () => {
            this.router.navigate(routeparams, { state: { navParams: this.navParams } });
            this.close();
          },
        });
      });
    } else if (this.functioncode === MidasFunctions.MICE) {
      // Microbiology record-lock gate: the MICE lock is keyed on the micro result OID (episodeOID),
      // but FeatureLevel.Encounter causes lockCheckID to resolve as encounterOID — the generic check
      // queries the wrong node. Use lockCheck with the episodeOID directly (mirrors bloodBankLockCheck).
      // When episodeOID is 0/null (new record), no existing lock is possible so skip to navigation.
      // Use explicit 'MIDMICR' constant rather than globref to prevent silent breakage if GlobalReference
      // array order changes (MIDMICR is the lock global, MIDMICRE is the extended fields global).
      if (!this.episodeOID || this.episodeOID === 0) {
        // New record has no record lock, but the User Fields Definition lock still applies.
        this.userFieldsDefinitionLockCheck('MIDMICR', this.encounterOID, FMDictNo, () => {
          this.router.navigate(routeparams, { state: { navParams: this.navParams } });
          this.close();
        });
      } else {
        this.lockingService.lockCheck('MIDMICR', this.episodeOID, null, FMDictNo).subscribe({
          next: (lockStatus) => {
            if (lockStatus.Result === 'Not Locked') {
              this.router.navigate(routeparams, { state: { navParams: this.navParams } });
              this.close();
            } else if (lockStatus.Result === 'Locked') {
              this.showRecordIsLockedMessage(lockStatus);
            } else {
              this.showFormIsLockedMessage(lockStatus);
            }
          },
          error: () => {
            this.router.navigate(routeparams, { state: { navParams: this.navParams } });
            this.close();
          },
        });
      }
    } else {
      // Employee Health's routing/menu global is 'MIDEH', but the server takes/reports its lock under
      // 'MIDEMP' (mmEmplHealth.MAC Lock^mmLock("MIDEMP", ...)) — checking 'MIDEH' always misses the real
      // lock. Remap only the global sent to the lock check; routing/menu wiring is unaffected.
      //
      // Medical Records' ^MIDFOC lock is subscripted by the Focus DEFINITION OID (Get^mmFocus:
      // `Lock^mmLock("MIDFOC("_FocOID, ...)` — see mmFocus.MAC), so the plain globref has to be
      // rewritten to "MIDFOC(<formOID>" here. Screen (FMDictNo) is meaningless for it too — Medical
      // Records carries no extended screen, and its MidFMNumber is an admitted 9999 placeholder — so 0
      // is sent instead of relying on that placeholder happening to match no real screen.
      const lockGlobref = globref === 'MIDEH' ? 'MIDEMP' : globref === 'MIDFOC' ? `MIDFOC(${this.formOID || 0}` : globref;
      const lockFMDictNo = globref === 'MIDFOC' ? 0 : FMDictNo;
      this.lockingService.lockCheck(lockGlobref, lockCheckID, null, lockFMDictNo).subscribe((lockStatus) => {
        if (lockStatus.Result === 'Not Locked') {
          this.router.navigate(routeparams, { state: { navParams: this.navParams } });
          this.close();
        } else if (lockStatus.Result === 'Locked') {
          this.showRecordIsLockedMessage(lockStatus);
        } else {
          this.showFormIsLockedMessage(lockStatus);
        }
      });
    }
  }

  /** neonatalLockCheckAndNavigate - runs the MIDNEO record-lock check and, if unlocked, navigates to the
   * Neonatal form. Extracted so it can run either directly or after the mother eligibility gate resolves.
   *
   * It uses neonatalLockCheck, NOT the generic lockCheck(globref, lockCheckID, …): the MIDNEO lock is keyed
   * on the Neonatal record's own OID (legacy Neonatal.vb:909-922 hands objNeo.LockID to HandleLockInfo),
   * while renavigate() supplies the encounterOID as lockCheckID for every FeatureLevel.Encounter form — so
   * the generic check queried the wrong node and never found the lock, letting a second user open a record
   * another user already had open in entry mode. The WebAPI resolves the record OID from the encounter
   * (mirrors obstetricsLockCheckAndNavigate).
   * @param routeparams the router navigation parameters resolved by renavigate()
   */
  private neonatalLockCheckAndNavigate(routeparams: (string | number)[]): void {
    this.lockingService.neonatalLockCheck(this.encounterOID).subscribe({
      next: (lockStatus) => {
        if (lockStatus.Result === 'Not Locked') {
          this.router.navigate(routeparams, { state: { navParams: this.navParams } });
          this.close();
        } else if (lockStatus.Result === 'Locked') {
          this.showRecordIsLockedMessage(lockStatus);
        } else {
          this.showFormIsLockedMessage(lockStatus);
        }
      },
      // Lock-check call failed (network/server error) — fall through to navigation rather than leaving the
      // lookup modal stuck with no feedback, matching the MIDBB branch and the eligibility-gate fallback.
      error: () => {
        this.router.navigate(routeparams, { state: { navParams: this.navParams } });
        this.close();
      },
    });
  }

  /** obstetricsLockCheckAndNavigate - runs the MIDOB record-lock check and, if unlocked, navigates to the
   * Obstetrics form. Extracted from routeToPage so it can run either directly or after the male/baby
   * eligibility gate resolves. Behavior is unchanged from the original inline block.
   * @param routeparams the router navigation parameters resolved by renavigate()
   */
  private obstetricsLockCheckAndNavigate(routeparams: (string | number)[], FMDictNo?: number): void {
    // obstetricsLockCheck cannot see the User Fields Definition lock, so check it first.
    this.userFieldsDefinitionLockCheck('MIDOB', this.encounterOID, FMDictNo, () => {
      this.lockingService.obstetricsLockCheck(this.encounterOID).subscribe((lockStatus) => {
        if (lockStatus.Result === 'Not Locked') {
          this.router.navigate(routeparams, { state: { navParams: this.navParams } });
          this.close();
        } else if (lockStatus.Result === 'Locked') {
          this.showRecordIsLockedMessage(lockStatus);
        } else {
          this.showFormIsLockedMessage(lockStatus);
        }
      });
    });
  }

  /** userFieldsDefinitionLockCheck - shows "Form is Locked" if the module's User Fields Definition is being modified, else runs `proceed` (also on error). */
  private userFieldsDefinitionLockCheck(globref: string, oid: number, FMDictNo: number, proceed: () => void): void {
    if (!FMDictNo) {
      proceed();
      return;
    }
    this.lockingService.lockCheck(globref, oid, null, FMDictNo).subscribe({
      next: (lockStatus) => {
        if (lockStatus.Result === 'Not Locked' || lockStatus.Result === 'Locked') {
          proceed();
        } else {
          this.showFormIsLockedMessage(lockStatus);
        }
      },
      error: () => proceed(),
    });
  }

  /** showDischargeIsOutpatient - opens up a modal informing user that encounter is oupatient type and can't be opened. */
  showDischargeIsOutpatient() {
    this.openMessage(
      'Outpatient Record',
      'You cannot use the Discharge function with an outpatient encounter type.',
      MessageIcon.warning,
      [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close }]
    );
  }

  /** showRecordIsLockedMessage - opens up a modal with a 'Open read-only' or 'Cancel' option
   * @param lockStatus is the lock status of the resource
   * @param episodeStatus this will indicate whether its a new episode entry
   */
  private showRecordIsLockedMessage(lockStatus: UIUXLockStatus, episodeStatus: boolean = false): void {
    let message = ' and cannot be edited.';
    let buttonsObject = [
      { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
    ];
    if (episodeStatus) {
      message = ' and data cannot be entered at this time.';
    } else {
      buttonsObject.push({
        text: 'Open as Read-Only',
        value: 'oaro',
        buttonType: MessageButtonType.primary,
        action: MessageAction.save,
      });
    }
    this.openMessage(
      'Record is Locked',
      'The record is open in entry mode by ' + lockStatus.UserName + message,
      MessageIcon.warning,
      buttonsObject
    ); // The cancel button is white for this one
  }

  /** showFormIsLockedMessage - opens up a modal with a 'Open read-only' or 'Cancel' option
   * @param lockStatus is the lock status of the resource
   */
  showFormIsLockedMessage(lockStatus: UIUXLockStatus) {
    if (LockingService.isUserFieldsDefinitionLock(lockStatus.Result)) {
      // The module's User Fields Definition is open: the module can't be entered at all, read-only included.
      this.openMessage('Midas', lockStatus.Result + ' Data cannot be entered at this time.', MessageIcon.warning, [
        { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close },
      ]);
      // Nothing can be opened, so dismissing the message also closes the modal navigation came from (e.g. Patient Explorer).
      // Listens on this message's own ref, not the global modalService.onHidden, so other modals can't trigger it.
      this.messageRef?.onHidden?.pipe(take(1)).subscribe(() => this.close());
      return;
    }
    this.openMessage('Form is Locked', lockStatus.Result, MessageIcon.warning, [
      { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
      { text: 'Open as Read-Only', value: 'oaro', buttonType: MessageButtonType.primary, action: MessageAction.save },
    ]); // The cancel button is white for this one
  }

  /** openMessage
   * Generic logic to open a message box with info about login status
   * @param titleText is the text for the title of the box
   * @param messageText is the message text for the box
   * @param iconType is the type of icon (success, info, warning or error)
   * @param buttons is the array of texts and values for the other buttons, if any
   */
  openMessage(titleText: string, messageText: string, iconType: MessageIcon, buttons: ModalResponseButton[]) {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: titleText,
        message: messageText,
        icon: iconType,
        responseButtons: buttons,
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);

    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (this.messageRef.content.formclosed) {
        finishedSubscriber.unsubscribe();
        if (this.messageRef.content.value === 'oaro') {
          const inquiryCode = this.cmFunctions.getViewFromEdit(this.functioncode);
          if (inquiryCode) {
            // The form has a real inquiry function code — swap to it, as before.
            this.functioncode = inquiryCode;
          } else if (FormDefinitionCodes.includes(this.functioncode)) {
            // Definition screens have **no** inquiry code to swap to (`FD`/`ESD`/`RDE*` own only an
            // entry code; `FDI` is Focus Definition *Import*). Read-only is carried as a flag instead,
            // so the function code in the route — which `FeatureAccessGuard` gates on and which every
            // pill/session/IndexedDB key is built from — keeps meaning the screen, not the mode.
            this.openReadOnly = true;
            this.navParams = { ...this.navParams, readOnly: true };
          } else {
            // TODO: Implement other Forms.
            this.toastService.genericToast('Available in desktop application only', '', 'warning');
            return false;
          }
          this.renavigate();
        }
      }
    });
  }

  /** close method in case this navigation happens from a modal dialog box. */
  close() {
    if (this.modalRef) {
      this.modalRef.hide();
    }
    this.toastr.clear();
  }
}
