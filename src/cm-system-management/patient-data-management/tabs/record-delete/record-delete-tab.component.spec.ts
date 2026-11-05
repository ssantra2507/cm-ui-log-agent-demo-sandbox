import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';

import { AccessLogAction, MidasFunctions } from 'projects/cm-midas-api';
import { MessageButtonType } from 'src/cm-core/modal/message/message.component';
import { CMComponent } from 'src/cm-model/public-api';
import { PatientLookupDetails } from 'src/cm-model/patient';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { EncounterService } from 'src/cm-services/encounter/encounter.service';
import { RecordDeleteDataService } from 'src/cm-services/system-management/record-delete.service';

import { DeleteScope } from './delete-scope';
import { RecordDeleteTabComponent } from './record-delete-tab.component';
import {
  DELETE_TRANSPORT_ERROR_MESSAGE,
  NONE_SELECTED_MESSAGE,
  OTHER_WINDOWS_OPEN_MESSAGE,
  UNKNOWN_FAILURE_REASON,
  WORKLIST_OPEN_MESSAGE,
  activeSiblingTabsMessage,
  deletionFailedMessage,
  messageToHtml,
} from './record-delete.constants';

// ---------------------------------------------------------------------------
// Shared harness
// ---------------------------------------------------------------------------

/** The patient this tab is loaded for, i.e. legacy's `FormPatientInfo.PatientOID`. */
const THIS_PATIENT = 100;

const mockRouter = { navigate: jasmine.createSpy('navigate') };

const mockRecordDelete = {
  getRecordTree: jasmine.createSpy('getRecordTree').and.returnValue(of({})),
  getRecordTreeDetails: jasmine.createSpy('getRecordTreeDetails').and.returnValue(of({})),
  deletePatient: jasmine.createSpy('deletePatient').and.returnValue(of({ Succeeded: true, Message: '' })),
  deleteEncounter: jasmine.createSpy('deleteEncounter').and.returnValue(of({ Succeeded: true, Message: '' })),
  deleteEpisodes: jasmine.createSpy('deleteEpisodes').and.returnValue(of({ Succeeded: true, Message: '' })),
  deleteSingleEpisode: jasmine.createSpy('deleteSingleEpisode').and.returnValue(of({ Succeeded: true, Message: '' })),
  releaseLock: jasmine.createSpy('releaseLock').and.returnValue(of(true)),
};

let patientLookupDetails: BehaviorSubject<PatientLookupDetails | null>;
const mockPatientService = {
  get patientLookupDetails() {
    return patientLookupDetails;
  },
  // AB#1763182 (reopened): registerRecentPatientAccess fires this as a side effect on every patient
  // pick — see that method's own comment.
  getPatDemo: jasmine.createSpy('getPatDemo').and.returnValue(of({})),
};

const mockAccessLogService = {
  setAccessLogAction: jasmine.createSpy('setAccessLogAction'),
  addAuditLog: jasmine.createSpy('addAuditLog').and.returnValue(of(1)),
};

const mockAuthenticationService = {
  isUserLoggedIn: jasmine.createSpy('isUserLoggedIn').and.returnValue(true),
  loggedIn: true,
  /** Defaults to granted; the `NAV`-gating tests set it to false explicitly. */
  hasFunctionOrWorklistFunctionSecurity: jasmine
    .createSpy('hasFunctionOrWorklistFunctionSecurity')
    .and.returnValue(true),
};

const mockToastService = {
  ErrorToast: jasmine.createSpy('ErrorToast'),
  genericToast: jasmine.createSpy('genericToast'),
  successToast: jasmine.createSpy('successToast'),
};

const mockBsModalService = {
  show: jasmine.createSpy('show').and.returnValue({ content: {}, hide: () => undefined }),
  onHide: new Subject<void>(),
  onHidden: new Subject<void>(),
};

/** The open-pill registry. `getItemList` is the only member the D-5 gate touches. */
const mockOpenItems = {
  getItemList: jasmine.createSpy('getItemList').and.returnValue([] as CMComponent[]),
};

/**
 * Only ever handed to `new Navigation(...)` inside {@link RecordDeleteTabComponent.navigateToFunction} —
 * no test here drives that path (it belongs to `PdmRecordTreeComponent`'s spec via `onOpenEpisodeRequested`
 * / `Navigation`'s own spec), so these three exist purely to satisfy the tab's constructor-time `inject()`
 * calls. Shape does not matter; presence does.
 */
const mockToastr = jasmine.createSpyObj('ToastrService', ['clear']);
const mockLockingService = {};
const mockEncounterService = {};

/**
 * One open pill. Defaults to *live* (`isHidden: false`) and to an unrelated module on an unrelated
 * patient, so each test states only the one attribute it is about.
 */
function pill(overrides: Partial<CMComponent> = {}): CMComponent {
  return {
    componentKey: `RE|999|0|0`,
    route: '/risk-mgmt/event',
    isHidden: false,
    ...overrides,
  } as CMComponent;
}

/** The title/message/icon the last `openMessage` call pushed into the modal. */
function lastMessageArgs(): { title: string; message: string } {
  return mockBsModalService.show.calls.mostRecent().args[1].initialState;
}

/** Every mock back to its default. Called by each suite's own `beforeEach`. */
function resetMocks(): void {
  patientLookupDetails = new BehaviorSubject<PatientLookupDetails | null>(null);

  Object.values(mockRecordDelete).forEach((spy) => {
    (spy as jasmine.Spy).calls.reset();
  });
  mockRecordDelete.getRecordTree.and.returnValue(of({}));
  mockRecordDelete.getRecordTreeDetails.and.returnValue(of({}));
  mockRecordDelete.deletePatient.and.returnValue(of({ Succeeded: true, Message: '' }));
  mockRecordDelete.deleteEncounter.and.returnValue(of({ Succeeded: true, Message: '' }));
  mockRecordDelete.deleteEpisodes.and.returnValue(of({ Succeeded: true, Message: '' }));
  mockRecordDelete.deleteSingleEpisode.and.returnValue(of({ Succeeded: true, Message: '' }));
  mockRecordDelete.releaseLock.and.returnValue(of(true));

  mockOpenItems.getItemList.calls.reset();
  mockOpenItems.getItemList.and.returnValue([]);
  mockPatientService.getPatDemo.calls.reset();
  mockPatientService.getPatDemo.and.returnValue(of({}));
  mockBsModalService.show.calls.reset();
  mockBsModalService.show.and.returnValue({ content: {}, hide: () => undefined });
  mockAccessLogService.setAccessLogAction.calls.reset();
  mockAccessLogService.setAccessLogAction.and.returnValue({ Action: AccessLogAction.Modify } as never);
  mockAccessLogService.addAuditLog.calls.reset();
  mockAccessLogService.addAuditLog.and.returnValue(of(1));
  mockToastService.ErrorToast.calls.reset();
  mockToastService.genericToast.calls.reset();
  mockRouter.navigate.calls.reset();
  mockAuthenticationService.hasFunctionOrWorklistFunctionSecurity.calls.reset();
  mockAuthenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
}

/**
 * Builds the tab with every dependency mocked.
 *
 * `cd.detectChanges` is stubbed rather than the template rendered: the template hosts a PrimeNG
 * `p-table`, which throws on `scrollHeight` in ChromeHeadless. These are logic tests.
 */
async function createTab(): Promise<ComponentFixture<RecordDeleteTabComponent>> {
  await TestBed.configureTestingModule({
    imports: [RecordDeleteTabComponent],
    providers: [
      { provide: Router, useValue: mockRouter },
      { provide: RecordDeleteDataService, useValue: mockRecordDelete },
      { provide: PatientService, useValue: mockPatientService },
      { provide: AccessLogService, useValue: mockAccessLogService },
      { provide: AuthenticationService, useValue: mockAuthenticationService },
      { provide: ToastNotificationService, useValue: mockToastService },
      { provide: BsModalService, useValue: mockBsModalService },
      { provide: OpenitemsService, useValue: mockOpenItems },
      { provide: ToastrService, useValue: mockToastr },
      { provide: LockingService, useValue: mockLockingService },
      { provide: EncounterService, useValue: mockEncounterService },
    ],
    schemas: [CUSTOM_ELEMENTS_SCHEMA],
  }).compileComponents();

  const fixture = TestBed.createComponent(RecordDeleteTabComponent);
  fixture.componentInstance.isInquiry = false;
  spyOn(
    (fixture.componentInstance as unknown as { cd: { detectChanges: () => void } }).cd,
    'detectChanges'
  ).and.stub();
  return fixture;
}

/**
 * Covers **D-5**, legacy's `FormsOpenForPatient` gate (`PatDelete.vb:482-527`).
 *
 * This gate has now shipped broken three times, every time invisibly to the compiler and to a green
 * build: first absent entirely (closed on the false premise that the browser has no open-window
 * registry); then reading the *selection's* patient OID instead of the *tab's*, which made it a no-op in
 * the single case that matters most — nothing selected; then patient-scoped at all, when legacy's step 4
 * is a tautology that refuses on **any** other open window. Hence these tests.
 *
 * The tautology, since it is the contract these assertions encode:
 * `OpenFormsForPatientFind` (`FormCollection.vb:134-152`) scans `FormsCollection.Forms` with no ignore
 * list and no caller exclusion, and `PatDelete` is in that collection — it inherits `PatExplorer`
 * (`Navigator/PatExplorer.vb:9-11`) → `ModuleBaseForm`, whose constructor runs
 * `FormsCollection.Forms.Add(Me)` (`ModuleBaseForm.vb:206-208`). The scan finds the form itself, compares
 * its own `PatientOID` with the value it was just handed, and returns `True` unconditionally.
 */
describe('RecordDeleteTabComponent — D-5 open-windows gate', () => {
  let component: RecordDeleteTabComponent;

  beforeEach(async () => {
    resetMocks();
    component = (await createTab()).componentInstance;

    // A patient is loaded, and nothing is selected in the tree or the list — the state the earlier
    // patient-scoped implementations silently skipped the gate in. The gate no longer reads either, and
    // several cases below assert exactly that.
    component.patientOID.set(THIS_PATIENT);
  });

  it('proceeds when no other window is open', () => {
    mockOpenItems.getItemList.and.returnValue([]);

    expect(component.openWindowsRefusal()).toBe('');
  });

  it('refuses with the Worklist message when a SmarTrack Worklist pill is open, whatever patient it is for', () => {
    // Legacy `:505-513` is deliberately NOT patient-scoped — note the unrelated patient in the key.
    mockOpenItems.getItemList.and.returnValue([pill({ componentKey: 'STW|999|0|0', route: '/smartrack/worklist' })]);

    expect(component.openWindowsRefusal()).toBe(WORKLIST_OPEN_MESSAGE);
  });

  it('refuses with the Worklist message even when another blocking pill is also open', () => {
    // Ordering is observable: legacy tests the worklist at `:505-513`, before `:516-520`, and its message
    // is the more specific of the two.
    mockOpenItems.getItemList.and.returnValue([
      pill({ componentKey: `RE|${THIS_PATIENT}|0|0` }),
      pill({ componentKey: 'STW|999|0|0', route: '/smartrack/worklist' }),
    ]);

    expect(component.openWindowsRefusal()).toBe(WORKLIST_OPEN_MESSAGE);
  });

  it('refuses with the data-corruption message for a same-patient pill even when NOTHING is selected', () => {
    // `resolveDeleteScope` returns NO_DELETE_SCOPE (patOID 0) with no selection, so a gate reading the
    // *scope's* patient skipped this entirely and the delete proceeded.
    mockOpenItems.getItemList.and.returnValue([pill({ componentKey: `RE|${THIS_PATIENT}|0|0` })]);
    expect(component.selectedNode()).toBeNull();
    expect(component.selectedRow()).toBeNull();
    expect(component.scope().patOID).toBe(0);

    expect(component.openWindowsRefusal()).toBe(OTHER_WINDOWS_OPEN_MESSAGE);
  });

  it('refuses when the open pill is on a DIFFERENT patient', () => {
    // The user-reported bug: "I can able to delete items when i open other modules". Legacy's step 4
    // self-matches `PatDelete`'s own collection entry and so refuses regardless of patient — see the
    // tautology note above. A patient-scoped reading let this case through.
    mockOpenItems.getItemList.and.returnValue([pill({ componentKey: `RE|${THIS_PATIENT + 1}|0|0` })]);

    expect(component.openWindowsRefusal()).toBe(OTHER_WINDOWS_OPEN_MESSAGE);
  });

  it('refuses for a patient-less system-level pill, whose key is the bare function code', () => {
    // 35 entries in care-management-functions.ts key as `CODE` with no delimiter, so there is no patient
    // slot to compare at all. Legacy blocks on these too — `OpenFormsFind` at step 2 counts any form
    // outside the ignore list, patient or not.
    mockOpenItems.getItemList.and.returnValue([
      pill({ componentKey: 'SD', route: '/system-security' }),
      pill({ componentKey: 'DICT|0', route: '/dictionaries' }),
    ]);

    expect(component.openWindowsRefusal()).toBe(OTHER_WINDOWS_OPEN_MESSAGE);
  });

  it("proceeds when the only open pill is this shell's own, even on the same patient", () => {
    // Excluded on route, not function code: MVENC and PTDEL share one mountedRoutePrefix, so a sibling
    // tab's pill must not block. Both codes are asserted here.
    mockOpenItems.getItemList.and.returnValue([
      pill({ componentKey: `PTDEL|${THIS_PATIENT}|0|0`, route: '/patient-data-management/PTDEL' }),
      pill({ componentKey: `MVENC|${THIS_PATIENT}|0|0`, route: '/patient-data-management/MVENC' }),
    ]);

    expect(component.openWindowsRefusal()).toBe('');
  });

  // Step 5 — the sibling-tab gap the class doc describes: Change Encounter Facility, Move Encounter,
  // Merge Patient and Merge Encounter share this shell's one pill, so the Step 1 route filter above
  // always excludes them from the pill scan regardless of what state they hold. `activeSiblingTabNames`
  // is the shell's own signal — the display name(s) of whichever of those four tabs still has a patient
  // picked, empty when none does.
  it('refuses with the named-tab message when a sibling tab has activity, even with no pill open', () => {
    mockOpenItems.getItemList.and.returnValue([]);
    component.activeSiblingTabNames = ['Move Encounter'];

    expect(component.openWindowsRefusal()).toBe(activeSiblingTabsMessage(['Move Encounter']));
  });

  it('names every active sibling tab in one message when more than one has activity', () => {
    mockOpenItems.getItemList.and.returnValue([]);
    component.activeSiblingTabNames = ['Change Encounter Facility', 'Merge Encounter'];

    expect(component.openWindowsRefusal()).toBe(
      activeSiblingTabsMessage(['Change Encounter Facility', 'Merge Encounter'])
    );
  });

  it('proceeds when no sibling tab has activity and no other pill is open', () => {
    mockOpenItems.getItemList.and.returnValue([]);
    component.activeSiblingTabNames = [];

    expect(component.openWindowsRefusal()).toBe('');
  });

  it('refuses on the Worklist message, not the sibling-tab message, when both conditions hold', () => {
    // The worklist branch still runs first — sibling-tab activity is checked last (Step 5), only once
    // the pill scan itself found nothing to refuse on.
    mockOpenItems.getItemList.and.returnValue([pill({ componentKey: 'STW|999|0|0', route: '/smartrack/worklist' })]);
    component.activeSiblingTabNames = ['Move Encounter'];

    expect(component.openWindowsRefusal()).toBe(WORKLIST_OPEN_MESSAGE);
  });

  it('proceeds when the Home pill is open on the same patient', () => {
    mockOpenItems.getItemList.and.returnValue([pill({ componentKey: `HOME|${THIS_PATIENT}|0|0`, route: '/home' })]);

    expect(component.openWindowsRefusal()).toBe('');
  });

  it('proceeds when a same-patient pill is CLOSED (isHidden true)', () => {
    // A closed pill lingers in the list. Treating it as open would refuse every delete after the first.
    mockOpenItems.getItemList.and.returnValue([pill({ componentKey: `RE|${THIS_PATIENT}|0|0`, isHidden: true })]);

    expect(component.openWindowsRefusal()).toBe('');
  });

  it('does not throw on a pill with no componentKey, and still refuses when no patient is loaded yet', () => {
    // `isSameEncounter` splits `componentKey` unguarded; an exception here would abort the delete through
    // a stack trace instead of a message. The refusal does not depend on a patient being loaded.
    component.patientOID.set(0);
    mockOpenItems.getItemList.and.returnValue([pill({ componentKey: undefined as unknown as string })]);

    expect(() => component.openWindowsRefusal()).not.toThrow();
    expect(component.openWindowsRefusal()).toBe(OTHER_WINDOWS_OPEN_MESSAGE);
  });

  describe('through requestDelete()', () => {
    it('raises the data-corruption message, NOT "None selected", when nothing is selected', () => {
      // Ordering proof: the gate must win over checkAllowDelete. Before the fix this reported
      // NONE_SELECTED_MESSAGE — the wrong message for the actual condition.
      mockOpenItems.getItemList.and.returnValue([pill({ componentKey: `RE|${THIS_PATIENT}|0|0` })]);

      component.requestDelete();

      expect(component.refusalMessage()).toBe(OTHER_WINDOWS_OPEN_MESSAGE);
      expect(lastMessageArgs().message).toBe(messageToHtml(OTHER_WINDOWS_OPEN_MESSAGE));
      expect(component.refusalMessage()).not.toBe(NONE_SELECTED_MESSAGE);
    });

    it('takes no lock and issues no delete when the gate refuses', () => {
      mockOpenItems.getItemList.and.returnValue([pill({ componentKey: `RE|${THIS_PATIENT}|0|0` })]);

      component.requestDelete();

      expect(mockRecordDelete.deletePatient).not.toHaveBeenCalled();
      expect(mockRecordDelete.deleteEncounter).not.toHaveBeenCalled();
      expect(mockRecordDelete.deleteEpisodes).not.toHaveBeenCalled();
      expect(mockRecordDelete.deleteSingleEpisode).not.toHaveBeenCalled();
      expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    it('falls through to the selection matrix when no other window is open', () => {
      mockOpenItems.getItemList.and.returnValue([]);

      component.requestDelete();

      expect(component.refusalMessage()).toBe(NONE_SELECTED_MESSAGE);
    });
  });
});

/**
 * The cross-form launch to Patient Explorer, gated on the **target's** function code.
 *
 * `launch-paths-pattern.md` §5: an affordance that launches another secured function is an entry point
 * into that function, so it is gated on `NAV` — holding `PTDEL` says nothing about holding Patient
 * Explorer. Offering the link and letting the route's own guard bounce the user is a worse outcome than
 * not offering it, and it is the behaviour two sibling call sites still have
 * (`move-encounter-tab.component.ts:341`, `patheader.component.ts:193` both navigate to
 * `/pt-explorer/NAV/…` with no check) — which is why this is asserted here rather than assumed.
 *
 * The template `@if` is the same predicate as the method, but it is not exercised here: rendering this
 * template needs `patientOID > 0`, which mounts the PrimeNG `p-table` that throws in ChromeHeadless.
 * What these tests cover is the *control*, which is the half that has to hold.
 */
describe('RecordDeleteTabComponent — Patient Explorer launch gating (NAV)', () => {
  let component: RecordDeleteTabComponent;

  beforeEach(async () => {
    resetMocks();
    component = (await createTab()).componentInstance;
    component.patientOID.set(THIS_PATIENT);
  });

  it('asks about NAV with the mega menu`s own argument shape', () => {
    component.canOpenPatientExplorer();

    // `menu.service.ts traverseCMFunctionForAccess`: checkAuth on, checkWorklist off (this is not a
    // worklist launch), checkEditFromView off, moduleFunction on so an unlicensed module hides the link.
    expect(mockAuthenticationService.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith(
      MidasFunctions.NAV,
      true,
      false,
      false,
      true
    );
  });

  it('gates on NAV, not on this tab`s own PTDEL', () => {
    mockAuthenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
    expect(component.canOpenPatientExplorer()).toBeFalse();

    mockAuthenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
    expect(component.canOpenPatientExplorer()).toBeTrue();
    expect(mockAuthenticationService.hasFunctionOrWorklistFunctionSecurity.calls.mostRecent().args[0]).toBe(
      MidasFunctions.NAV
    );
  });

  it('does not navigate when NAV is denied, even if the handler is called directly', () => {
    // The regression: the gate lived only in the template, so a keyboard path, a stale reference or a
    // future caller reached the navigate anyway.
    mockAuthenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);

    component.openPatientExplorer();

    expect(mockRouter.navigate).not.toHaveBeenCalled();
  });

  it('navigates to the patient`s Patient Explorer route when NAV is granted', () => {
    component.openPatientExplorer();

    // Same route shape as `patheader.component.ts handlePTLink()`. No encounter is implied, hence 0.
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/pt-explorer/', 'NAV', THIS_PATIENT, 0]);
  });

  it('does not navigate before a patient is selected, however the permission stands', () => {
    component.patientOID.set(0);

    component.openPatientExplorer();

    expect(mockRouter.navigate).not.toHaveBeenCalled();
  });
});

/**
 * The patient card's MRN/ID — always the whole-patient `PatientID1Label`/`PatientID1` pair from
 * `patientdemographics`' `PrivacyProfileInfo` (see `resolveMrnIdDisplay`), never the patient-lookup payload's own
 * `IDNumber1`: this screen's browse surface is the whole patient's record tree, never a specific
 * encounter, so there is no Encounter-level pair to switch to here.
 */
describe('RecordDeleteTabComponent — MRN/ID fetch via patientdemographics', () => {
  let component: RecordDeleteTabComponent;

  const pickedPatient = {
    OID: THIS_PATIENT,
    Name: 'Doe, Jane',
    BirthDate: '01/02/1980',
    IDNumber1: '999-88-7777', // The site's slot-1 id on the lookup payload — never read for this card.
  } as PatientLookupDetails;

  function pickPatient(details: PatientLookupDetails = pickedPatient): void {
    component.openPatientLookup();
    patientLookupDetails.next(details);
  }

  beforeEach(async () => {
    resetMocks();
    component = (await createTab()).componentInstance;
  });

  it('never shows the patient-lookup payload’s IDNumber1 under the MRN/ID label', () => {
    mockPatientService.getPatDemo.and.returnValue(of({ PrivacyProfileInfo: { PatientID1: '12345678' } }));

    pickPatient();

    expect(component.patientMRN()).not.toBe(pickedPatient.IDNumber1);
    expect(component.patientMRN()).toBe('12345678');
  });

  it('fetches the real MRN/ID by patient OID via patientdemographics', () => {
    pickPatient();

    expect(mockPatientService.getPatDemo).toHaveBeenCalledWith(THIS_PATIENT, 0);
  });

  // CF-025: `Info` is not privacy-filtered — only `PrivacyProfileInfo` substitutes the `'<Blocked>'`
  // sentinel for a field the user's privacy profile hides, exactly as `patheader.component.ts`'s own
  // `isPrivate`/`fieldMarkup` read only `PrivacyProfileInfo`, never `Info`.
  it('reads the blocked sentinel from PrivacyProfileInfo, never the unfiltered value on Info', () => {
    mockPatientService.getPatDemo.and.returnValue(
      of({
        Info: { PatientID1: '12345678' },
        PrivacyProfileInfo: { PatientID1: '<Blocked>' },
      })
    );

    pickPatient();

    expect(component.patientMRN()).toBe('<Blocked>');
    expect(component.patientMRN()).not.toBe('12345678');
  });

  it('leaves the MRN/ID blank rather than wrong while the fetch is in flight', () => {
    const pending = new Subject<{ PrivacyProfileInfo: { PatientID1: string } }>();
    mockPatientService.getPatDemo.and.returnValue(pending);

    pickPatient();

    expect(component.patientMRN()).toBe('');

    pending.next({ PrivacyProfileInfo: { PatientID1: '12345678' } });

    expect(component.patientMRN()).toBe('12345678');
  });

  it('re-emits state once the MRN/ID fetch resolves, so a pill saved right after does not persist a blank', () => {
    const pending = new Subject<{ PrivacyProfileInfo: { PatientID1: string } }>();
    mockPatientService.getPatDemo.and.returnValue(pending);
    const emissions: string[] = [];
    component.stateChange.subscribe((state) => emissions.push(state.patientMRN));

    pickPatient();
    pending.next({ PrivacyProfileInfo: { PatientID1: '12345678' } });

    expect(emissions.length).toBeGreaterThanOrEqual(2);
    expect(emissions[emissions.length - 1]).toBe('12345678');
  });

  it('does not fetch when no patient is picked (OID 0)', () => {
    mockPatientService.getPatDemo.calls.reset();
    pickPatient({ OID: 0, Name: '', BirthDate: '', IDNumber1: '' } as PatientLookupDetails);

    expect(mockPatientService.getPatDemo).not.toHaveBeenCalled();
  });

  it('logs and leaves the MRN/ID blank on a transport failure, without throwing', () => {
    mockPatientService.getPatDemo.and.returnValue(throwError(() => new Error('network')));

    expect(() => pickPatient()).not.toThrow();
    expect(component.patientMRN()).toBe('');
  });

  it('never logs the raw HTTP error object — its body/URL can carry PHI (name, MRN, OID)', () => {
    const errorSpy = spyOn(console, 'error');
    const phiBearingError = {
      status: 404,
      url: '/api/Patient/patientdemographics/100/0',
      error: { PatientName: 'Doe, Jane' },
    };
    mockPatientService.getPatDemo.and.returnValue(throwError(() => phiBearingError));

    pickPatient();

    expect(errorSpy).toHaveBeenCalled();
    for (const call of errorSpy.calls.allArgs()) {
      expect(call).not.toContain(phiBearingError);
      expect(JSON.stringify(call)).not.toContain('Doe, Jane');
    }
  });

  it('cancels a still-in-flight fetch for the previously picked patient before starting the next one', () => {
    // The user picks patient A, then quickly picks patient B before A's response has landed. A's
    // response arriving AFTER B's must not overwrite B's MRN/ID on screen or in the emitted state.
    const patientA = new Subject<{ PrivacyProfileInfo: { PatientID1: string } }>();
    const patientB = new Subject<{ PrivacyProfileInfo: { PatientID1: string } }>();
    mockPatientService.getPatDemo.and.returnValues(patientA, patientB);

    pickPatient({ ...pickedPatient, OID: 1 } as PatientLookupDetails);
    pickPatient({ ...pickedPatient, OID: 2 } as PatientLookupDetails);

    // B resolves first (the realistic case), then A's stale response lands late.
    patientB.next({ PrivacyProfileInfo: { PatientID1: 'B-MRN' } });
    patientA.next({ PrivacyProfileInfo: { PatientID1: 'A-MRN' } });

    expect(component.patientMRN()).toBe('B-MRN');
  });

  it('restores the persisted MRN/ID from the pill state without re-fetching it', () => {
    mockPatientService.getPatDemo.calls.reset();
    component.restoredState = { patientOID: 0, patientMRN: '12345678', patientMrnLabel: 'MRN / ID' } as never;

    component.ngOnInit();

    expect(component.patientMRN()).toBe('12345678');
    expect(mockPatientService.getPatDemo).not.toHaveBeenCalled();
  });

  // AB#1763182 (reopened): a patient picked here never showed up in the lookup modal's own "Recent
  // Patients" list on a later open — see `refreshPatientMRN`'s own comment.
  it('registers the picked patient for the "recent" cache via getPatDemo', () => {
    pickPatient();

    expect(mockPatientService.getPatDemo).toHaveBeenCalledWith(THIS_PATIENT, 0);
  });

  it('does not register a recent access when no patient is picked (OID 0)', () => {
    mockPatientService.getPatDemo.calls.reset();
    pickPatient({ OID: 0, Name: '', BirthDate: '', IDNumber1: '' } as PatientLookupDetails);

    expect(mockPatientService.getPatDemo).not.toHaveBeenCalled();
  });
});

// CF-025: the info card's MRN/ID can arrive as the `'<Blocked>'` sentinel under the user's privacy
// profile — same pattern as the sibling tabs' encounter-grid cells, and patheader's own isPrivate.
describe('RecordDeleteTabComponent — CF-025 blocked MRN/ID', () => {
  let component: RecordDeleteTabComponent;

  beforeEach(async () => {
    resetMocks();
    component = (await createTab()).componentInstance;
  });

  it('isBlocked() should recognise only the exact server sentinel', () => {
    expect(component.isBlocked('<Blocked>')).toBeTrue();
    expect(component.isBlocked('123-45-6789')).toBeFalse();
    expect(component.isBlocked('')).toBeFalse();
    expect(component.isBlocked(undefined)).toBeFalse();
  });

  it('cellText() should render nothing for a blocked value, never the literal sentinel', () => {
    expect(component.cellText('<Blocked>')).toBe('');
  });

  it('cellText() should render an em dash for a genuinely empty value', () => {
    expect(component.cellText('')).toBe('—');
  });

  it('cellTooltip() should read "Private" for a blocked value, never the literal sentinel', () => {
    expect(component.cellTooltip('<Blocked>')).toBe('Private');
  });

  it('cellTooltip() should carry the full value for a non-blocked value', () => {
    expect(component.cellTooltip('123-45-6789')).toBe('123-45-6789');
  });
});

/**
 * How a *failed* delete is presented — legacy has **two** presentations, not one.
 *
 * `PatDelete.vb:188-192` puts `PatMergeLock`'s refusal ("this patient is in use by …") straight into the
 * dialog, verbatim. `:281-285` is the other case: a `PatDel*` routine that actually ran and came back
 * with a reason, which legacy wraps as "Deletion failed. / Reason: … / Notify Midas+ Support of this
 * problem." Collapsing the two told a user whose colleague simply had the patient open to report a
 * product fault. `RecordDeleteResult.IsRefusal` is the server's discriminator for which one this is.
 */
describe('RecordDeleteTabComponent — failure presentation (IsRefusal)', () => {
  let component: RecordDeleteTabComponent;

  /** A single-episode scope, which dispatches to `deleteSingleEpisode`. */
  const episodeScope: DeleteScope = {
    source: 'list',
    kind: 'episode',
    patOID: THIS_PATIENT,
    encOID: 5678,
    epOID: 91011,
    epInfo: '67,1,2,',
    global: 'MIDFOC(70,',
    globalName: 'MIDFOC',
    level: 'E',
    functionCode: 'FS',
    canDelete: true,
    isSecured: false,
    nodeText: 'Focus Studies',
    rowText: '01/02/2026',
    columnZeroHeader: 'Date',
    description: 'Episode: 01/02/2026',
  };

  /**
   * Straight into the dispatcher. The matrix and the D-5 gate are covered above; what is under test
   * here is only the mapping from a server result onto what the user is told.
   */
  function performDelete(scope: DeleteScope = episodeScope): void {
    (component as unknown as { performDelete: (s: DeleteScope) => void }).performDelete(scope);
  }

  beforeEach(async () => {
    resetMocks();
    component = (await createTab()).componentInstance;
    component.patientOID.set(THIS_PATIENT);
  });

  it('shows a refusal verbatim, with no "Deletion failed" wrapper', () => {
    const refusal = 'This patient is in use by SMITHJ on terminal 42.  The deletion cannot be completed.';
    mockRecordDelete.deleteSingleEpisode.and.returnValue(of({ Succeeded: false, Message: refusal, IsRefusal: true }));

    performDelete();

    expect(component.refusalMessage()).toBe(refusal);
    // The inline bar keeps the string verbatim; the modal gets the `[innerHTML]`-safe rendering of the
    // same string, which is what preserves this message's double space after "42." in the dialog.
    expect(lastMessageArgs().message).toBe(messageToHtml(refusal));
    expect(lastMessageArgs().message).toContain('&nbsp;');
    expect(component.refusalMessage()).not.toContain('Notify');
  });

  it('wraps a genuine routine failure in the "Deletion failed" text', () => {
    const reason = 'Unable to remove episode 70.';
    mockRecordDelete.deleteSingleEpisode.and.returnValue(of({ Succeeded: false, Message: reason, IsRefusal: false }));

    performDelete();

    expect(component.refusalMessage()).toBe(deletionFailedMessage(reason));
    expect(component.refusalMessage()).toContain(reason);
    expect(lastMessageArgs().message).toBe(messageToHtml(deletionFailedMessage(reason)));
    // Three legacy lines survive into the dialog as three lines, not one reflowed run.
    expect(lastMessageArgs().message).toContain('<br>');
  });

  it('treats a result with no IsRefusal at all as a routine failure', () => {
    // Back-compat with any payload predating the discriminator: the *wrapped* form is the safe default,
    // because it is the one that tells the user to report the problem.
    const reason = 'Unable to remove episode 70.';
    mockRecordDelete.deleteSingleEpisode.and.returnValue(of({ Succeeded: false, Message: reason }));

    performDelete();

    expect(component.refusalMessage()).toBe(deletionFailedMessage(reason));
  });

  it('substitutes a reason when the server sent none, rather than showing an empty dialog', () => {
    mockRecordDelete.deleteSingleEpisode.and.returnValue(of({ Succeeded: false, Message: '' }));

    performDelete();

    expect(component.refusalMessage()).toBe(deletionFailedMessage(UNKNOWN_FAILURE_REASON));
  });

  it('writes no audit row at all on a failed/refused delete — only on success', () => {
    // Per explicit product direction (superseding legacy's own entry+exit pairing): the access-log API
    // is invoked only once the delete API itself reports success. A failed or refused attempt shows
    // the dialog and leaves no access-log entry.
    mockRecordDelete.deleteSingleEpisode.and.returnValue(of({ Succeeded: false, Message: 'nope', IsRefusal: true }));

    const order: string[] = [];
    mockAccessLogService.addAuditLog.and.callFake(() => {
      order.push('audit');
      return of(1);
    });
    mockBsModalService.show.and.callFake(() => {
      order.push('modal');
      return { content: {}, hide: () => undefined };
    });

    performDelete();

    expect(order).toEqual(['modal']);
  });

  it('reads Succeeded, not Message — an empty Message is how every PatDel* routine reports success', () => {
    // D-6: the success test is `Succeeded` alone. A `!Message` test would read every failure carrying no
    // reason as a success, and this screen's failures are permanent either way.
    mockRecordDelete.deleteSingleEpisode.and.returnValue(of({ Succeeded: true, Message: '' }));

    performDelete();

    expect(component.refusalMessage()).toBe('');
    expect(mockToastService.genericToast).toHaveBeenCalled();
  });

  it('releases the shared lock and reports a transport failure without claiming a reason', () => {
    // A request that never reached the server's `finally` may have left `PatMergeLock` held; the merge
    // tabs contend for the same session-scoped globref.
    mockRecordDelete.deleteSingleEpisode.and.returnValue(throwError(() => new Error('network')));

    performDelete();

    expect(component.refusalMessage()).toBe(DELETE_TRANSPORT_ERROR_MESSAGE);
    expect(mockToastService.ErrorToast).toHaveBeenCalled();
    expect(mockRecordDelete.releaseLock).toHaveBeenCalled();
  });
});

/**
 * The delete audit row (`logDeleteOutcome`). `PatientOID` is always `scope.patOID` (the real OID);
 * `OID` is always zero — see the method's own doc comment for why those two differ. For encounter/
 * episodes/episode scopes the log posts *after* a successful delete, unchanged. For a **whole-patient**
 * delete, `performDelete` posts the log *first* and only calls `deletePatient` once that log call
 * succeeds.
 */
describe('RecordDeleteTabComponent — audit log (logDeleteOutcome)', () => {
  let component: RecordDeleteTabComponent;

  function performDelete(scope: DeleteScope): void {
    (component as unknown as { performDelete: (s: DeleteScope) => void }).performDelete(scope);
  }

  function loggedAccessLog(): { PatientOID: number; EncounterOID: number; OID: number } {
    return mockAccessLogService.addAuditLog.calls.mostRecent().args[0];
  }

  const baseScope = {
    source: 'list' as const,
    patOID: THIS_PATIENT,
    epOID: 91011,
    epInfo: '67,1,2,',
    global: 'MIDFOC(70,',
    globalName: 'MIDFOC',
    level: 'E',
    functionCode: 'FS',
    canDelete: true,
    isSecured: false,
    nodeText: 'Focus Studies',
    rowText: '01/02/2026',
    columnZeroHeader: 'Date',
    description: 'Episode: 01/02/2026',
  };

  beforeEach(async () => {
    resetMocks();
    component = (await createTab()).componentInstance;
    component.patientOID.set(THIS_PATIENT);
    component.patientLabel.set('Doe, John');
  });

  describe('whole-patient delete — log first, delete gated on log success', () => {
    it('posts the Delete log BEFORE calling deletePatient, with the real PatientOID and OID zeroed', () => {
      mockAccessLogService.addAuditLog.and.returnValue(of(1));
      mockRecordDelete.deletePatient.and.returnValue(of({ Succeeded: true, Message: '' }));
      const patientScope: DeleteScope = { ...baseScope, kind: 'patient', encOID: 0 };

      performDelete(patientScope);

      expect(mockAccessLogService.addAuditLog).toHaveBeenCalledTimes(1);
      expect(loggedAccessLog().PatientOID).toBe(THIS_PATIENT);
      expect(loggedAccessLog().OID).toBe(0);
      expect(loggedAccessLog().EncounterOID).toBe(0);
      expect(mockRecordDelete.deletePatient).toHaveBeenCalledTimes(1);
    });

    it('does NOT proceed to the delete when the pre-delete log call errors', () => {
      mockAccessLogService.addAuditLog.and.returnValue(throwError(() => new Error('audit transport failure')));
      const patientScope: DeleteScope = { ...baseScope, kind: 'patient', encOID: 0 };

      performDelete(patientScope);

      // `deleteRequestFor` calls `deletePatient` to BUILD the request object — the spy registers that
      // call immediately, before anything subscribes — so a call count here proves nothing about
      // whether the actual delete ran. What proves it never ran: no success toast/reset fired, and the
      // transport-error path (which only `performDelete`'s pre-delete-log `error:` branch takes) did.
      expect(mockToastService.genericToast).not.toHaveBeenCalled();
      expect(component.deleting()).toBeFalse();
      expect(component.refusalMessage()).toBe(DELETE_TRANSPORT_ERROR_MESSAGE);
      expect(mockToastService.ErrorToast).toHaveBeenCalled();
    });

    it('does not double-log when the delete itself then succeeds', () => {
      mockAccessLogService.addAuditLog.and.returnValue(of(1));
      mockRecordDelete.deletePatient.and.returnValue(of({ Succeeded: true, Message: '' }));
      const patientScope: DeleteScope = { ...baseScope, kind: 'patient', encOID: 0 };

      performDelete(patientScope);

      expect(mockAccessLogService.addAuditLog).toHaveBeenCalledTimes(1);
    });
  });

  it('carries the real PatientOID, zeroes OID, and still zeroes EncounterOID on a whole-encounter delete (post-delete, unchanged)', () => {
    const encounterScope: DeleteScope = { ...baseScope, kind: 'encounter', encOID: 5678 };
    mockRecordDelete.deleteEncounter.and.returnValue(of({ Succeeded: true, Message: '' }));

    performDelete(encounterScope);

    expect(mockRecordDelete.deleteEncounter).toHaveBeenCalledTimes(1);
    expect(loggedAccessLog().PatientOID).toBe(THIS_PATIENT);
    expect(loggedAccessLog().OID).toBe(0);
    expect(loggedAccessLog().EncounterOID).toBe(0);
  });

  it('carries the real PatientOID, zeroes OID, but carries EncounterOID on an episodes-of-type delete (post-delete, unchanged)', () => {
    const episodesScope: DeleteScope = { ...baseScope, kind: 'episodes', encOID: 5678 };
    mockRecordDelete.deleteEpisodes.and.returnValue(of({ Succeeded: true, Message: '' }));

    performDelete(episodesScope);

    expect(loggedAccessLog().PatientOID).toBe(THIS_PATIENT);
    expect(loggedAccessLog().OID).toBe(0);
    expect(loggedAccessLog().EncounterOID).toBe(5678);
  });

  it('carries the real PatientOID, zeroes OID, but carries EncounterOID on a single-episode delete (post-delete, unchanged)', () => {
    const episodeScope: DeleteScope = { ...baseScope, kind: 'episode', encOID: 5678 };
    mockRecordDelete.deleteSingleEpisode.and.returnValue(of({ Succeeded: true, Message: '' }));

    performDelete(episodeScope);

    expect(loggedAccessLog().PatientOID).toBe(THIS_PATIENT);
    expect(loggedAccessLog().OID).toBe(0);
    expect(loggedAccessLog().EncounterOID).toBe(5678);
  });

  it('posts no audit row at all when a non-patient delete fails/is refused', () => {
    const episodeScope: DeleteScope = { ...baseScope, kind: 'episode', encOID: 5678 };
    mockRecordDelete.deleteSingleEpisode.and.returnValue(of({ Succeeded: false, Message: 'nope', IsRefusal: true }));

    performDelete(episodeScope);

    expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
  });
});

/**
 * The restore path's input is session storage, which is client-writable — so on this screen it is a
 * client-writable *delete target*.
 *
 * The unit-level coercion rules live in `delete-scope.spec.ts` (`sanitizeDeleteScope`). What is asserted
 * here is the wiring: that the tab actually routes the persisted scope through it instead of assigning
 * the parsed object onto `restoredScope`, which is what it did before.
 */
describe('RecordDeleteTabComponent — restored state is coerced, not trusted', () => {
  let component: RecordDeleteTabComponent;

  beforeEach(async () => {
    resetMocks();
    component = (await createTab()).componentInstance;
  });

  it('coerces a tampered canDelete/isSecured pair out of the restored scope', () => {
    component.restoredState = {
      patientOID: 0, // 0 so `ngOnInit` does not refetch the tree; the scope is what is under test.
      scope: {
        kind: 'episode',
        source: 'list',
        canDelete: 'true',
        isSecured: 'false',
        epInfo: '67,1,2,',
        global: 'MIDFOC(70,',
      },
    } as never;

    component.ngOnInit();

    const scope = component.scope();
    expect(scope.canDelete).toBeFalse();
    expect(scope.isSecured).toBeTrue();
    // ...and the one field that must never be coerced the other way.
    expect(scope.epInfo).toBe('67,1,2,');
  });

  it('makes a restored scope with an unknown kind inert', () => {
    component.restoredState = {
      patientOID: 0,
      scope: { kind: 'everything', source: 'api', canDelete: true },
    } as never;

    component.ngOnInit();

    expect(component.scope().kind).toBe('none');
    expect(component.scope().source).toBe('none');
  });

  it('restores nothing when the snapshot carried no scope', () => {
    component.restoredState = { patientOID: 0, scope: null } as never;

    component.ngOnInit();

    expect(component.scope().kind).toBe('none');
  });
});

/**
 * **Restoring a pill must not *widen* the delete target.**
 *
 * The bug this suite pins down was invisible three ways over: it compiled, it threw nothing, and the
 * screen looked restored. `loadTree` re-selected the persisted node via `selectNodeByKey`, which
 * re-enters the tab through the child's `nodeSelected` output, and `onNodeSelected` — correctly, for a
 * user's click — clears `selectedRow`/`selectedRowIndex` before starting the details load. On a restore
 * that destroyed the very index the restore existed to re-apply, so `loadDetails`' `reselectRowIndex`
 * branch was unreachable from production code and a pill left with **one episode row** selected came
 * back with its **parent node** as the target. The user then pressed the same Delete button against a
 * scope one level wider than the one they left, with nothing on screen saying so.
 *
 * So the assertion that matters is not "a row is selected again" but `scope().kind === 'episode'`: this
 * is a permanent delete, and the only safe restore of a narrow scope is the same narrow scope.
 *
 * The child is faked rather than rendered (`createTab` stubs `detectChanges`, so the real `ViewChild`
 * never resolves), and the fake mirrors the one behaviour under test — that `selectNodeByKey` emits
 * synchronously, before `loadTree`'s subscriber resumes.
 */
describe('RecordDeleteTabComponent — pill restore keeps the row scope', () => {
  let component: RecordDeleteTabComponent;

  const NODE_KEY = 'n-0-1';

  const nodeSelection = {
    description: 'Encounters',
    nodeText: 'Encounters',
    global: 'MIDENC(70,',
    level: 'ENCOUNTER',
    patientOID: 7788,
    encounterOID: 70,
    encounterType: 'I',
    listOfEncounterOIDs: '70,71,',
    canDelete: true,
    isInquiryOnly: false,
  };

  const rowSelection = {
    rowText: '01/02/2026 Infection',
    columnZeroHeader: 'Episode',
    global: 'MIDINF(70,',
    level: 'EPISODE',
    functionCodeEntry: '',
    functionCodeInquiry: '',
    patientOID: 7788,
    encounterOID: 70,
    episodeOID: 5,
    focusOID: 0,
    canDelete: true,
    isSecured: false,
    isInquiryOnly: false,
  };

  /** Calls recorded by the fake child, so each test can assert on the handover rather than on state. */
  let nodeKeysAsked: string[];
  let rowIndexesAsked: number[];
  /** Keys the fake child claims to hold. A key outside this set models a node another session deleted. */
  let knownKeys: string[];

  function installFakeTree(): void {
    nodeKeysAsked = [];
    rowIndexesAsked = [];
    knownKeys = [NODE_KEY];

    (component as unknown as { recordTree: unknown }).recordTree = {
      selectNodeByKey: (key: string) => {
        nodeKeysAsked.push(key);
        if (!knownKeys.includes(key)) {
          return false;
        }
        // Synchronous re-entry, exactly as the real child does (`pdm-record-tree.component.ts:314-325`
        // → `onTreeSelectionChange`). This ordering is the whole reason the handover field exists.
        component.onNodeSelected({ key, selection: nodeSelection } as never);
        return true;
      },
      selectRowByIndex: (index: number) => {
        rowIndexesAsked.push(index);
        component.onRowSelected({ index, selection: rowSelection } as never);
        return true;
      },
      selectDefaultNode: () => false,
      getExpandedKeys: () => [],
      applyExpandedKeys: () => undefined,
    };
  }

  beforeEach(async () => {
    resetMocks();
    mockRecordDelete.getRecordTree.and.returnValue(of({ Nodes: [] }));
    mockRecordDelete.getRecordTreeDetails.and.returnValue(of({ ColumnHeaders: ['Episode'], Records: [] }));
    component = (await createTab()).componentInstance;
    installFakeTree();
  });

  function restoreWith(overrides: Record<string, unknown>): void {
    component.restoredState = {
      patientOID: 7788,
      selectedNodeKey: NODE_KEY,
      source: 'list',
      scope: null,
      ...overrides,
    } as never;
    component.ngOnInit();
  }

  it('re-applies the persisted row index once the episode list lands', () => {
    restoreWith({ selectedRowIndex: 3 });

    expect(nodeKeysAsked).toEqual([NODE_KEY]);
    expect(rowIndexesAsked).toEqual([3]);
  });

  it('comes back with the episode scope it was left with, not the parent node’s', () => {
    restoreWith({ selectedRowIndex: 3 });

    expect(component.scope().kind).toBe('episode');
    expect(component.source()).toBe('list');
    expect(component.selectedRowIndex()).toBe(3);
  });

  it('re-selects no row when the pill was left on a node, not a row', () => {
    restoreWith({ selectedRowIndex: -1, source: 'tree' });

    expect(nodeKeysAsked).toEqual([NODE_KEY]);
    expect(rowIndexesAsked).toEqual([]);
    expect(component.source()).toBe('tree');
  });

  it('re-selects no row when the node itself is gone — never against a different node’s list', () => {
    knownKeys = [];

    restoreWith({ selectedRowIndex: 3 });

    expect(rowIndexesAsked).toEqual([]);
    expect(component.scope().kind).toBe('none');
  });

  /**
   * The handover is a mutable field, so the failure mode after fixing the first bug is the mirror of
   * it: a stale index leaking into the user's *next* click and re-selecting a row they did not pick.
   */
  it('does not let a consumed index leak into the user’s next node click', () => {
    restoreWith({ selectedRowIndex: 3 });
    expect(rowIndexesAsked).toEqual([3]);

    component.onNodeSelected({ key: 'n-2', selection: nodeSelection } as never);

    expect(rowIndexesAsked).toEqual([3]);
    expect(component.selectedRowIndex()).toBe(-1);
    expect(component.source()).toBe('tree');
  });
});

/**
 * **CF-008 — the confirmation's cancel path.**
 *
 * The one test this suite exists for is the boring one: *No* must delete nothing. Everything about the
 * surrounding code makes that easy to get wrong and impossible to notice from a green build —
 * `openMessage` returns the modal service's shared `onHide`, which fires on *every* dismissal (the No
 * button, the Yes button, Escape, a backdrop click), so the handler is reached identically in all four
 * cases and the only thing separating a cancel from a permanent delete is the `messageRef.content.value`
 * read-back. A sentinel that came back `undefined` — or an `if (!value) delete` written the other way
 * round — would delete on cancel, and the user would have no way to tell that is what happened.
 *
 * So the assertions are on the *absence* of the four `PatDel*` calls and of the audit row, not on a
 * return value. There is nothing to return: cancel is defined by nothing having happened.
 */
describe('RecordDeleteTabComponent — CF-008 confirmation read-back', () => {
  let component: RecordDeleteTabComponent;

  /** A tree-node selection on `MIDINF(123)` — `globalName` `MIDINF`, `epOID` 0, so `kind` is `episodes`. */
  const INFECTION_NODE = {
    description: 'Infection',
    nodeText: 'Infection',
    global: 'MIDINF(123)',
    level: 'SERVER',
    patientOID: THIS_PATIENT,
    encounterOID: 70,
    encounterType: 'I',
    listOfEncounterOIDs: '',
    canDelete: true,
    isInquiryOnly: false,
  };

  /** Total across all four delete routines — the dispatch mapping is asserted elsewhere. */
  function deleteCallCount(): number {
    return (
      mockRecordDelete.deletePatient.calls.count() +
      mockRecordDelete.deleteEncounter.calls.count() +
      mockRecordDelete.deleteEpisodes.calls.count() +
      mockRecordDelete.deleteSingleEpisode.calls.count()
    );
  }

  /**
   * Answers the open confirmation.
   *
   * `content.value` is set on the object the mocked `show` already returned, because `openMessage`
   * captured that same object into `messageRef` — which is exactly the indirection the production read
   * goes through.
   */
  function dismissConfirmWith(value: string | undefined): void {
    const ref = mockBsModalService.show.calls.mostRecent().returnValue as { content: { value?: string } };
    ref.content.value = value;
    mockBsModalService.onHide.next();
  }

  beforeEach(async () => {
    resetMocks();
    // A fresh emitter per test: `onHide` is shared by every `openMessage` call in the suite, and a
    // subscription left behind by a previous test would fire on this test's `next()`.
    mockBsModalService.onHide = new Subject<void>();
    mockBsModalService.show.and.returnValue({ content: {} as { value?: string }, hide: () => undefined });

    component = (await createTab()).componentInstance;
    component.patientOID.set(THIS_PATIENT);
    // No other window open, so the D-5 gate passes and the flow reaches the confirmation.
    mockOpenItems.getItemList.and.returnValue([]);
    component.selectedNode.set(INFECTION_NODE);
    component.source.set('tree');
  });

  it('reaches a confirmation rather than an outright allow or refusal', () => {
    expect(component.scope().kind).toBe('episodes');
    expect(component.openWindowsRefusal()).toBe('');

    component.requestDelete();

    // Nothing has been deleted yet: the delete is behind the dialog, not beside it.
    expect(deleteCallCount()).toBe(0);
    expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
  });

  it('offers No as secondary and Yes as primary, matching every sibling Patient Data Management tab', () => {
    // AB#1774826. `message.component.html:23-36` renders `buttonType` as a pure style choice
    // (`sympl-primary-button` vs `sympl-secondary-button`) with no autofocus tied to either —
    // neither button carries `autofocus`/`cdkFocusInitial`, and both render `type="button"`, so
    // nothing here makes stray-Enter behavior depend on `buttonType`. This no longer asserts a
    // "default-focused" claim the component never actually implemented; it asserts the one thing
    // that is real: Record Delete's Yes/No styling now matches Change Encounter Facility, Move
    // Encounter, Merge Patient, Suspect Duplicate and Merge Encounter's own Clear/Delete confirms
    // (all `No: secondary`, `Yes: primary`) instead of being the sole outlier.
    component.requestDelete();

    const buttons = mockBsModalService.show.calls.mostRecent().args[1].initialState.responseButtons;
    expect(buttons.map((button) => button.value)).toEqual(['no', 'yes']);
    expect(buttons[0].text).toBe('No');
    expect(buttons[0].buttonType).toBe(MessageButtonType.secondary);
    expect(buttons[1].text).toBe('Yes');
    expect(buttons[1].buttonType).toBe(MessageButtonType.primary);
  });

  it('issues NO delete and writes NO audit row when the answer is No', () => {
    component.requestDelete();

    dismissConfirmWith('no');

    expect(deleteCallCount()).toBe(0);
    expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
    // A cancel is not a refusal either — nothing to explain, so the inline bar stays empty.
    expect(component.refusalMessage()).toBe('');
    expect(component.deleting()).toBeFalse();
  });

  it('issues NO delete when the dialog is dismissed without a value at all (Escape / backdrop)', () => {
    // The failure mode the `'no'` sentinel exists for: `onHide` fires on every dismissal, so an absent
    // value must read as cancel and never fall through to the delete.
    component.requestDelete();

    dismissConfirmWith(undefined);

    expect(deleteCallCount()).toBe(0);
    expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
  });

  it('issues NO delete for an empty-string value — `` is not the cancel sentinel, but it is not Yes', () => {
    component.requestDelete();

    dismissConfirmWith('');

    expect(deleteCallCount()).toBe(0);
  });

  it('deletes exactly once when the answer is Yes, through the routine the scope selected', () => {
    component.requestDelete();

    dismissConfirmWith('yes');

    expect(deleteCallCount()).toBe(1);
    expect(mockRecordDelete.deleteEpisodes).toHaveBeenCalledTimes(1);
    // The audit row precedes the delete, so an audit failure aborts rather than leaving an unrecorded
    // permanent deletion.
    expect(mockAccessLogService.addAuditLog).toHaveBeenCalled();
  });

  it('does not re-delete if the shared onHide fires again after the answer was handled', () => {
    // `onHide` is the modal service's, not this dialog's: a later modal anywhere in the shell emits on
    // it too. The handler unsubscribes itself, and this is what proves it.
    component.requestDelete();

    dismissConfirmWith('yes');
    mockBsModalService.onHide.next();
    mockBsModalService.onHide.next();

    expect(deleteCallCount()).toBe(1);
  });

  it('does not delete when the cancelled confirmation is followed by an unrelated dismissal', () => {
    component.requestDelete();

    dismissConfirmWith('no');
    // The user then answers Yes to some *other* dialog. The cancelled delete must stay cancelled.
    dismissConfirmWith('yes');

    expect(deleteCallCount()).toBe(0);
  });
});

/**
 * The "Clear" button beside "Change patient" — resets this tab back to its own default state, reachable
 * directly by the user rather than only as a side effect of a successful whole-patient delete
 * (`onDeleteSucceeded`'s own reset to the same `emptyRecordDeleteState()` target).
 */
describe('RecordDeleteTabComponent — clearPatient', () => {
  let component: RecordDeleteTabComponent;

  /**
   * Answers the "Clear this tab?" confirmation — mirrors `confirmThenDelete`'s own read-back
   * (`messageRef.content.value === 'yes'`), not the `formsaved`-based pattern the sibling tabs use.
   */
  function answerClearConfirmWith(value: string | undefined): void {
    const ref = mockBsModalService.show.calls.mostRecent().returnValue as { content: { value?: string } };
    ref.content.value = value;
    mockBsModalService.onHide.next();
  }

  beforeEach(async () => {
    resetMocks();
    mockBsModalService.onHide = new Subject<void>();
    mockBsModalService.show.and.returnValue({ content: {} as { value?: string }, hide: () => undefined });
    component = (await createTab()).componentInstance;
    component.patientOID.set(THIS_PATIENT);
    component.patientLabel.set('Doe, John');
  });

  it('should do nothing when isInquiry is true', () => {
    component.isInquiry = true;

    component.clearPatient();

    expect(component.patientOID()).toBe(THIS_PATIENT);
  });

  it('should show a confirmation modal and NOT reset until answered', () => {
    component.clearPatient();

    expect(mockBsModalService.show).toHaveBeenCalled();
    expect(component.patientOID()).toBe(THIS_PATIENT);
  });

  it('should reset the patient fields to the empty state when the user confirms Yes', () => {
    component.clearPatient();
    answerClearConfirmWith('yes');

    expect(component.patientOID()).toBe(0);
    expect(component.patientLabel()).toBe('');
  });

  it('should NOT reset when the user answers No', () => {
    component.clearPatient();
    answerClearConfirmWith('no');

    expect(component.patientOID()).toBe(THIS_PATIENT);
  });

  it('should clear the tree and details signals once confirmed', () => {
    component.tree.set({ Nodes: [] } as any);
    component.details.set({ ColumnHeaders: [], Records: [] } as any);

    component.clearPatient();
    answerClearConfirmWith('yes');

    expect(component.tree()).toBeNull();
    expect(component.details()).toBeNull();
  });

  it('should preserve deletionCount across the reset, so a later delete keeps chaining off the same entry log', () => {
    component.deletionCount.set(2);

    component.clearPatient();
    answerClearConfirmWith('yes');

    expect(component.deletionCount()).toBe(2);
  });

  it('should release the session lock once confirmed', () => {
    component.clearPatient();
    answerClearConfirmWith('yes');

    expect(mockRecordDelete.releaseLock).toHaveBeenCalled();
  });

  it('should emit stateChange once confirmed', () => {
    const emissions: unknown[] = [];
    component.stateChange.subscribe((state) => emissions.push(state));

    component.clearPatient();
    answerClearConfirmWith('yes');

    expect(emissions.length).toBe(1);
  });

  // Security fix: releasing the session lock here previously left no audit record at all — a silent
  // gap in the PHI audit trail. `logClearAccess` posts an Access exit log mirroring `logDeleteOutcome`'s
  // own shape.
  describe('audit trail (logClearAccess)', () => {
    it('should post an Access exit log for the patient that was loaded, once confirmed', () => {
      component.clearPatient();
      answerClearConfirmWith('yes');

      expect(mockAccessLogService.setAccessLogAction).toHaveBeenCalledWith(
        AccessLogAction.Access,
        jasmine.any(Number),
        jasmine.anything()
      );
      const logged = mockAccessLogService.addAuditLog.calls.mostRecent().args[0];
      expect(logged.FunctionCode).toBe(MidasFunctions.PTDEL);
      expect(logged.EntryLog).toBeFalse();
      expect(logged.DataSaved).toBeFalse();
      expect(logged.PatientOID).toBe(THIS_PATIENT);
    });

    it('should NOT post an audit log when no patient was loaded', () => {
      component.patientOID.set(0);
      mockAccessLogService.addAuditLog.calls.reset();

      component.clearPatient();
      answerClearConfirmWith('yes');

      expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    it('should NOT post an audit log when the user is not logged in', () => {
      mockAuthenticationService.isUserLoggedIn.and.returnValue(false);
      Object.defineProperty(mockAuthenticationService, 'loggedIn', { value: false, configurable: true });
      mockAccessLogService.addAuditLog.calls.reset();

      component.clearPatient();
      answerClearConfirmWith('yes');

      expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();

      // Restore for later tests in this file.
      Object.defineProperty(mockAuthenticationService, 'loggedIn', { value: true, configurable: true });
      mockAuthenticationService.isUserLoggedIn.and.returnValue(true);
    });

    it('should NOT post an audit log when accessLog.Action is null', () => {
      mockAccessLogService.setAccessLogAction.and.returnValue({ Action: null } as any);
      mockAccessLogService.addAuditLog.calls.reset();

      component.clearPatient();
      answerClearConfirmWith('yes');

      expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
    });
  });
});

/**
 * The `[innerHTML]` rendering of a legacy string.
 *
 * These are not cosmetic assertions. D-9 holds that every refusal is reproduced character for character
 * from `PatDelete.vb`, and the shared `cm-message` modal renders its body through `[innerHTML]`
 * (`cm-core/modal/message/message.component.html:14`), where HTML's own whitespace collapsing destroys
 * both the line structure and the space runs — regardless of any CSS. So "verbatim" on that surface has
 * to be *re-expressed* in markup, and this suite is what holds it in place.
 */
describe('messageToHtml', () => {
  it('turns each newline into a line break so a three-line legacy message stays three lines', () => {
    expect(messageToHtml('one\ntwo\nthree')).toBe('one<br>two<br>three');
  });

  it('preserves a legacy double space, which is the part `pre-line` would also have lost', () => {
    // `LOCK_REFUSAL_SUFFIX` really is '.  The deletion cannot be completed.' — two spaces. The first
    // stays a real space (so the line can still wrap there); only the second becomes `&nbsp;`, which is
    // what stops HTML collapsing the pair into one.
    expect(messageToHtml('done.  Next')).toBe('done. &nbsp;Next');
  });

  it('keeps a single space an ordinary, wrappable space', () => {
    expect(messageToHtml('a b c')).toBe('a b c');
  });

  it('expands a longer run to one real space plus n-1 non-breaking spaces', () => {
    expect(messageToHtml('a    b')).toBe('a &nbsp;&nbsp;&nbsp;b');
  });

  it('escapes markup a server reason or patient name could carry, rather than letting it be parsed', () => {
    expect(messageToHtml('Patient <Doe> & "co"')).toBe('Patient &lt;Doe&gt; &amp; &quot;co&quot;');
  });

  it('escapes before introducing the breaks, so its own <br> is not double-escaped', () => {
    // The ordering bug this guards against turns every line break into a literal '&lt;br&gt;'.
    expect(messageToHtml('a\nb')).not.toContain('&lt;br&gt;');
    expect(messageToHtml('a\nb')).toContain('<br>');
  });

  it('does not let a pre-existing entity double-escape into visible noise', () => {
    // '&amp;' arriving from the server renders as '&amp;amp;' — deliberate. An HTML sink has to be fed
    // text, and the alternative (leaving '&' alone) is the injection this escape exists to prevent.
    expect(messageToHtml('a &amp; b')).toBe('a &amp;amp; b');
  });

  it('returns an empty string for a null or undefined message instead of printing "null"', () => {
    expect(messageToHtml(null as unknown as string)).toBe('');
    expect(messageToHtml(undefined as unknown as string)).toBe('');
  });
});
