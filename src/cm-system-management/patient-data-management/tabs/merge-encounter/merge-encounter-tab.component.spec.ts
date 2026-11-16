import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';

import { AccessLogAction, PatMergeInfo } from 'projects/cm-midas-api';
import { PatientLookupDetails } from 'src/cm-model/patient';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { OpenitemsService } from 'src/cm-services/public-api';
import { EncMergeDataService } from 'src/cm-services/system-management/enc-merge.service';

import { MergeEncounterState } from '../../models/patient-data-management-tab';
import { emptyMergeEncounterState, MergeEncounterTabComponent } from './merge-encounter-tab.component';
import {
  CONFIRM_MERGE_ENC_HEADER,
  DIFFERENT_PATIENT_MESSAGE,
  MERGE_ENCOUNTER_TITLE,
  MERGE_SUCCEEDED_HEADER,
  NO_DUPLICATE_SELECTED_MESSAGE,
  NO_KEEPER_SELECTED_MESSAGE,
  NO_MERGEABLE_ENCOUNTER_MESSAGE,
  NO_PATIENT_FOR_MERGE_MESSAGE,
  NO_PATIENT_SELECTED_MESSAGE,
  PATIENT_FORMS_OPEN_MESSAGE,
  SAME_ENCOUNTER_MESSAGE,
  SELECT_DUPLICATE_FIRST_MESSAGE,
} from './merge-encounter.constants';

/**
 * Specs for the **Merge Encounter** tab (task 18.26b).
 *
 * Shape mirrors the shipped sibling's spec (`../move-encounter/move-encounter-tab.component.spec.ts`):
 * plain object mocks rather than `SpyObj`, a real `BehaviorSubject` standing in for
 * `patientService.patientLookupDetails` so the `skip(1)` pipeline is exercised for real, and
 * `BsModalService.show` inspected to assert *which* message was raised.
 *
 * The emphasis is the behaviour that cannot be seen by reading the template: the derive-then-scope pick
 * order (D-2), the fail-closed pre-check, the gate ordering in `mergeEncounter` (notably that the D-12
 * Explorer refusal happens **before** any POST), and the no-PHI state contract.
 */
describe('MergeEncounterTabComponent', () => {
  let component: MergeEncounterTabComponent;
  let fixture: ComponentFixture<MergeEncounterTabComponent>;

  const mockRouter = { navigate: jasmine.createSpy('navigate') };

  const duplicateInfo: PatMergeInfo = {
    PatientOID: 100,
    PatientName: 'Richards,Irving',
    EncounterOID: 10,
    Facility: { OID: 1, Name: 'Midas Medical Center', Code: 'MMC' },
    Items: [{ Prompt: 'Start date', Value: '6/16/2010' }],
  };

  const keeperInfo: PatMergeInfo = {
    PatientOID: 100,
    PatientName: 'Richards,Irving',
    EncounterOID: 20,
    Facility: { OID: 1, Name: 'Midas Medical Center', Code: 'MMC' },
    Items: [{ Prompt: 'Start date', Value: '7/2/2010' }],
  };

  const patientInfo: PatMergeInfo = {
    PatientOID: 100,
    PatientName: 'Richards,Irving',
    EncounterOID: 0,
    Facility: { OID: 1, Name: 'Midas Medical Center', Code: 'MMC' },
    Items: [],
  };

  /** Minimum two-encounter payload that satisfies the duplicate-pick count gate (< 2 → blocked). */
  const twoEncounters = [{ OID: 10 } as never, { OID: 11 } as never];

  const mockEncMerge = {
    getEncounterMergeInfo: jasmine.createSpy('getEncounterMergeInfo').and.returnValue(of(duplicateInfo)),
    getEncounterPatientInfo: jasmine.createSpy('getEncounterPatientInfo').and.returnValue(of(patientInfo)),
    checkEligible: jasmine.createSpy('checkEligible').and.returnValue(of(true)),
    mergeEncounter: jasmine.createSpy('mergeEncounter').and.returnValue(of({ Succeeded: true, Message: '' })),
    releaseLock: jasmine.createSpy('releaseLock').and.returnValue(of(true)),
  };

  let patientLookupDetails: BehaviorSubject<PatientLookupDetails | null>;
  const mockPatientService = {
    get patientLookupDetails() {
      return patientLookupDetails;
    },
    // The patient chip's MRN/ID label + value, and the AB#1763182 (reopened) "recent" cache
    // registration, both come from this call — see `refreshPickedPatientMRN`'s own comment.
    getPatDemo: jasmine.createSpy('getPatDemo').and.returnValue(of({})),
  };

  const mockAccessLogService = {
    setAccessLogAction: jasmine.createSpy('setAccessLogAction'),
    addAuditLog: jasmine.createSpy('addAuditLog').and.returnValue(of(true)),
  };

  const mockAuthenticationService = {
    isUserLoggedIn: jasmine.createSpy('isUserLoggedIn').and.returnValue(true),
    loggedIn: true,
  };

  const mockToastService = {
    ErrorToast: jasmine.createSpy('ErrorToast'),
    genericToast: jasmine.createSpy('genericToast'),
  };

  const mockBsModalService = {
    show: jasmine.createSpy('show').and.returnValue({}),
    onHide: new Subject<void>(),
    onHidden: new Subject<void>(),
  };

  /**
   * `removeItem` / `getItemIndexByProp` are spies because the D-12 Explorer gate's "Yes" branch
   * soft-closes the offending pill through them — the same pair Merge Patient's spec mocks.
   * `getItemIndexByProp` resolves against the live `OpenItems` array, so a test only sets up the pills
   * and the index follows, rather than hardcoding one per test.
   */
  const mockOpenItemsService = {
    cmItemList: { OpenItems: [] as unknown[] },
    removeItem: jasmine.createSpy('removeItem'),
    getItemIndexByProp: jasmine
      .createSpy('getItemIndexByProp')
      .and.callFake((property: string, value: string) =>
        (mockOpenItemsService.cmItemList?.OpenItems ?? []).findIndex(
          (item) => (item as Record<string, unknown>)?.[property] === value
        )
      ),
  };

  /**
   * The `initialState` of the most recent `modalService.show(...)` — how a raised message is asserted.
   *
   * ⚠ The keys are `title` / `message` / `icon`, **not** `openMessage`'s own parameter names
   * (`titleText` / `messageText`): `openMessage` re-keys them when it builds the modal options
   * (`tab-component.ts:177-186`). Asserting the parameter names instead silently reads `undefined`.
   */
  function lastMessageArgs(): { title: string; message: string; icon: unknown } {
    return mockBsModalService.show.calls.mostRecent().args[1].initialState;
  }

  /** Pushes a lookup result through the shared subject, the way the real modal's OK button does. */
  function emitLookupResult(details: Partial<PatientLookupDetails>): void {
    patientLookupDetails.next(details as PatientLookupDetails);
  }

  /**
   * Completes stage 0 — the patient pick every encounter lookup is now gated on.
   *
   * Written as a helper rather than repeated, because the gate is a *precondition* of the encounter
   * suites below, not the thing they assert; the patient-pick suite tests it directly.
   */
  function pickPatient(patientOID = 100, name = 'Richards,Irving'): void {
    component.openPatientPicker();
    emitLookupResult({ OID: patientOID, Name: name });
  }

  beforeEach(async () => {
    patientLookupDetails = new BehaviorSubject<PatientLookupDetails | null>(null);
    mockOpenItemsService.cmItemList = { OpenItems: [] };
    mockOpenItemsService.removeItem.calls.reset();
    // `.and.stub()` as well as `calls.reset()`: one D-12 test installs a `callFake` that empties
    // `OpenItems`, and a spy *strategy* outlives `calls.reset()` on a module-level spy — leaving it in
    // place made the following test's pill vanish on its own and silently pass for the wrong reason.
    mockOpenItemsService.removeItem.and.stub();
    mockOpenItemsService.getItemIndexByProp.calls.reset();

    Object.values(mockEncMerge).forEach((spy) => (spy as jasmine.Spy).calls.reset());
    mockEncMerge.getEncounterMergeInfo.and.returnValue(of(duplicateInfo));
    mockEncMerge.getEncounterPatientInfo.and.returnValue(of(patientInfo));
    mockEncMerge.checkEligible.and.returnValue(of(true));
    mockEncMerge.mergeEncounter.and.returnValue(of({ Succeeded: true, Message: '' }));
    mockEncMerge.releaseLock.and.returnValue(of(true));

    mockPatientService.getPatDemo.calls.reset();
    mockPatientService.getPatDemo.and.returnValue(of({}));

    mockAccessLogService.setAccessLogAction.calls.reset();
    mockAccessLogService.setAccessLogAction.and.callFake((action: AccessLogAction) => ({ Action: action }));
    mockAccessLogService.addAuditLog.calls.reset();
    mockAccessLogService.addAuditLog.and.returnValue(of(true));

    mockAuthenticationService.isUserLoggedIn.calls.reset();
    mockAuthenticationService.isUserLoggedIn.and.returnValue(true);
    mockAuthenticationService.loggedIn = true;

    mockToastService.ErrorToast.calls.reset();
    mockToastService.genericToast.calls.reset();
    mockBsModalService.show.calls.reset();
    mockRouter.navigate.calls.reset();

    await TestBed.configureTestingModule({
      imports: [MergeEncounterTabComponent],
      providers: [
        { provide: Router, useValue: mockRouter },
        { provide: EncMergeDataService, useValue: mockEncMerge },
        { provide: PatientService, useValue: mockPatientService },
        { provide: AccessLogService, useValue: mockAccessLogService },
        { provide: AuthenticationService, useValue: mockAuthenticationService },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: BsModalService, useValue: mockBsModalService },
        { provide: OpenitemsService, useValue: mockOpenItemsService },
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(MergeEncounterTabComponent);
    component = fixture.componentInstance;
  });

  it('should be created', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should default every signal to the empty state', () => {
      expect(component.duplicateEncounterOID()).toBe(0);
      expect(component.keeperEncounterOID()).toBe(0);
      expect(component.patientOID()).toBe(0);
      expect(component.duplicateEncounter()).toBeNull();
      expect(component.keeperEncounter()).toBeNull();
      expect(component.encounterPatient()).toBeNull();
      expect(component.keeperPickAllowed()).toBeFalse();
      expect(component.refusalMessage()).toBe('');
      expect(component.mergeLockHeld()).toBeFalse();
      expect(component.merging()).toBeFalse();
      expect(component.reconciliationNotice()).toBe('');
    });

    it('emptyMergeEncounterState() should return exactly the persisted fields', () => {
      expect(emptyMergeEncounterState()).toEqual({
        duplicateEncounterOID: 0,
        keeperEncounterOID: 0,
        patientOID: 0,
        keeperPickAllowed: false,
        refusalMessage: '',
        mergeLockHeld: false,
        pickedPatientDOB: '',
        pickedPatientMRN: '',
        pickedPatientMrnLabel: 'MRN / ID',
        selectedDuplicateLookup: null,
        selectedKeeperLookup: null,
      });
    });
  });

  describe('PATIENT PICK — stage 0, the flow legacy starts with (D-2 revised)', () => {
    it('should NOT open the patient lookup automatically on a fresh tab (manual select-patient flow)', () => {
      // ngOnInit no longer auto-opens the lookup — the user must click "Select patient" (D-2 revised).
      component.ngOnInit();

      expect(mockBsModalService.show).not.toHaveBeenCalled();
    });

    it('should not open the lookup on a pill restore', () => {
      component.restoredState = { ...emptyMergeEncounterState(), patientOID: 100, duplicateEncounterOID: 10 };

      component.ngOnInit();

      expect(mockBsModalService.show).not.toHaveBeenCalled();
    });

    it('should not open the lookup on a read-only tab', () => {
      component.isInquiry = true;

      component.ngOnInit();

      expect(mockBsModalService.show).not.toHaveBeenCalled();
    });

    it('should set the patient OID and name/DOB from the lookup payload, but blank MRN/ID until patientdemographics resolves', () => {
      // Label and value both come from `patientdemographics`, fetched below — never the lookup
      // payload's own IDNumber1.
      component.openPatientPicker();
      emitLookupResult({ OID: 100, Name: 'Richards,Irving', BirthDate: '8/3/1970', IDNumber1: '999-99-9999' });

      expect(component.patientOID()).toBe(100);
      expect(component.pickedPatientDOB()).toBe('8/3/1970');
      expect(component.patientName()).toBe('Richards,Irving');
    });

    // Label and value both come from `patientdemographics`' `PrivacyProfileInfo` — always the whole-patient
    // `PatientID1Label`/`PatientID1` pair, since this chip is never shown for a specific encounter.
    // Supersedes the `PatMergePatInfoGet.Items` `Prompt`-text heuristic this tab used to fall back to.
    describe('MRN/ID — fetched via patientdemographics, never the lookup\'s IDNumber1 nor a PatMergePatInfoGet.Items heuristic', () => {
      it('should NOT populate pickedPatientMRN from the lookup payload\'s IDNumber1', () => {
        mockPatientService.getPatDemo.and.returnValue(of({}));
        component.openPatientPicker();
        emitLookupResult({ OID: 100, Name: 'Richards,Irving', IDNumber1: '557-11-8580' } as PatientLookupDetails);

        expect(component.pickedPatientMRN()).toBe('');
        expect(component.pickedPatientMrnLabel()).toBe('MRN / ID');
      });

      it('should fetch and display the real MRN/ID via patientdemographics when a patient is picked', () => {
        mockPatientService.getPatDemo.and.returnValue(
          of({ PrivacyProfileInfo: { PatientID1: '123-45-6789', PatientID1Label: 'SSN:' } })
        );

        pickPatient();

        expect(mockPatientService.getPatDemo).toHaveBeenCalledWith(100, 0);
        expect(component.pickedPatientMRN()).toBe('123-45-6789');
        expect(component.pickedPatientMrnLabel()).toBe('SSN');
      });

      // CF-025: `Info` is not privacy-filtered — only `PrivacyProfileInfo` substitutes the `'<Blocked>'`
      // sentinel for a field the user's privacy profile hides, exactly as `patheader.component.ts`'s
      // own `isPrivate`/`fieldMarkup` read only `PrivacyProfileInfo`, never `Info`.
      it('should read the blocked sentinel from PrivacyProfileInfo, never the unfiltered value on Info', () => {
        mockPatientService.getPatDemo.and.returnValue(
          of({
            Info: { PatientID1: '123-45-6789' },
            PrivacyProfileInfo: { PatientID1: '<Blocked>' },
          })
        );

        pickPatient();

        expect(component.pickedPatientMRN()).toBe('<Blocked>');
        expect(component.pickedPatientMRN()).not.toBe('123-45-6789');
      });

      it('should ignore a PatMergePatInfoGet.Items row even if it looks MRN-like', () => {
        const infoWithMRN: PatMergeInfo = {
          ...patientInfo,
          Items: [{ Prompt: 'MRN', Value: 'MRN-12345' }, { Prompt: 'Facility', Value: 'MMC' }],
        };
        mockEncMerge.getEncounterPatientInfo.and.returnValue(of(infoWithMRN));
        mockPatientService.getPatDemo.and.returnValue(of({ PrivacyProfileInfo: { PatientID1: '999-99-9999' } }));

        pickPatient();
        component.openDuplicateLookup();
        emitLookupResult({ OID: 100, SelectedEncounter: { OID: 10 } as never, Encounters: twoEncounters });

        expect(component.pickedPatientMRN()).toBe('999-99-9999');
      });

      it('should re-emit state once the MRN/ID fetch resolves, so a pill saved right after does not persist a blank', () => {
        const pending = new Subject<{ PrivacyProfileInfo: { PatientID1: string } }>();
        mockPatientService.getPatDemo.and.returnValue(pending);
        const emissions: string[] = [];
        component.stateChange.subscribe((state) => emissions.push(state.pickedPatientMRN));

        pickPatient();
        pending.next({ PrivacyProfileInfo: { PatientID1: '123-45-6789' } });

        expect(emissions.length).toBeGreaterThanOrEqual(2);
        expect(emissions[emissions.length - 1]).toBe('123-45-6789');
      });

      it('should cancel a still-in-flight MRN/ID fetch for the previous patient before starting the next one', () => {
        const patientA = new Subject<{ PrivacyProfileInfo: { PatientID1: string } }>();
        const patientB = new Subject<{ PrivacyProfileInfo: { PatientID1: string } }>();
        mockPatientService.getPatDemo.and.returnValues(patientA, patientB);

        pickPatient(1, 'Patient A');
        pickPatient(2, 'Patient B');

        patientB.next({ PrivacyProfileInfo: { PatientID1: 'B-MRN' } });
        patientA.next({ PrivacyProfileInfo: { PatientID1: 'A-MRN' } });

        expect(component.pickedPatientMRN()).toBe('B-MRN');
      });

      it('should register the picked patient for the "recent" cache via getPatDemo', () => {
        pickPatient();

        expect(mockPatientService.getPatDemo).toHaveBeenCalledWith(100, 0);
      });

      it('should NOT register a recent access when no patient is picked (OID 0)', () => {
        component.openPatientPicker();
        emitLookupResult({ Name: 'Richards,Irving' });

        expect(mockPatientService.getPatDemo).not.toHaveBeenCalled();
      });
    });

    it('should open the duplicate pick only once a patient exists', () => {
      expect(component.canPickDuplicate()).toBeFalse();

      pickPatient();

      expect(component.canPickDuplicate()).toBeTrue();
    });

    it('should not open the duplicate lookup at all while no patient is picked', () => {
      mockBsModalService.show.calls.reset();

      component.openDuplicateLookup();

      expect(mockBsModalService.show).not.toHaveBeenCalled();
    });

    it('should refuse a lookup result carrying no patient', () => {
      component.openPatientPicker();
      emitLookupResult({ Name: 'Richards,Irving' });

      expect(component.patientOID()).toBe(0);
      expect(lastMessageArgs().message).toBe(NO_PATIENT_SELECTED_MESSAGE);
    });

    it('should destroy BOTH encounter selections when the patient is re-picked', () => {
      pickPatient();
      component.duplicateEncounterOID.set(10);
      component.duplicateEncounter.set(duplicateInfo);
      component.keeperEncounterOID.set(20);
      component.keeperEncounter.set(keeperInfo);
      component.keeperPickAllowed.set(true);

      pickPatient(200, 'Other,Patient');

      expect(component.patientOID()).toBe(200);
      expect(component.duplicateEncounterOID()).toBe(0);
      expect(component.duplicateEncounter()).toBeNull();
      expect(component.keeperEncounterOID()).toBe(0);
      expect(component.keeperEncounter()).toBeNull();
      expect(component.keeperPickAllowed()).toBeFalse();
    });
  });

  describe('DUPLICATE PICK — scoped to the picked patient', () => {
    beforeEach(() => {
      pickPatient();
      component.openDuplicateLookup();
      emitLookupResult({ OID: 100, Name: 'Richards,Irving', SelectedEncounter: { OID: 10 } as never, Encounters: twoEncounters });
    });

    it('should set the duplicate OID and keep the patient picked at stage 0', () => {
      expect(component.duplicateEncounterOID()).toBe(10);
      expect(component.patientOID()).toBe(100);
      expect(component.duplicateEncounter()).toBe(duplicateInfo);
    });

    it('should pass patientOID to getEncounterMergeInfo so the WebAPI uses a single EncounterGet call', () => {
      // The component passes patientOID alongside encounterOID so the WebAPI can call
      // EncounterGet(patientOID, encOID, InquiryMode=true) directly — one IRIS call instead of two.
      expect(mockEncMerge.getEncounterMergeInfo).toHaveBeenCalledWith(10, 100);
    });

    it('should refuse a duplicate from a different patient on the lookup payload alone', () => {
      component.openDuplicateLookup();
      emitLookupResult({ OID: 999, SelectedEncounter: { OID: 11 } as never });

      expect(component.duplicateEncounterOID()).toBe(10);
      expect(lastMessageArgs().message).toBe(DIFFERENT_PATIENT_MESSAGE);
    });

    it('should refuse again when the loaded card reports a different patient', () => {
      mockEncMerge.getEncounterMergeInfo.and.returnValue(of({ ...duplicateInfo, PatientOID: 999 }));

      component.openDuplicateLookup();
      // The payload's own OID matches, so only the loaded card can catch this.
      emitLookupResult({ OID: 100, SelectedEncounter: { OID: 11 } as never, Encounters: twoEncounters });

      expect(component.duplicateEncounterOID()).toBe(0);
      expect(component.duplicateEncounter()).toBeNull();
      expect(lastMessageArgs().message).toBe(DIFFERENT_PATIENT_MESSAGE);
    });

    it('should run the eligibility pre-check and open the keeper pick when it passes', () => {
      expect(mockEncMerge.checkEligible).toHaveBeenCalledWith(10);
      expect(component.keeperPickAllowed()).toBeTrue();
      expect(component.canPickKeeper()).toBeTrue();
    });

    it('should destroy an existing keeper selection when the duplicate is re-picked', () => {
      component.keeperEncounterOID.set(20);
      component.keeperEncounter.set(keeperInfo);

      component.openDuplicateLookup();
      emitLookupResult({ OID: 100, SelectedEncounter: { OID: 11 } as never, Encounters: twoEncounters });

      expect(component.duplicateEncounterOID()).toBe(11);
      expect(component.keeperEncounterOID()).toBe(0);
      expect(component.keeperEncounter()).toBeNull();
    });

    it('should refuse a lookup result carrying no encounter', () => {
      mockBsModalService.show.calls.reset();
      component.openDuplicateLookup();
      emitLookupResult({ OID: 100, Name: 'Richards,Irving', Encounters: [] });

      expect(lastMessageArgs().message).toBe(NO_DUPLICATE_SELECTED_MESSAGE);
    });

    it('should block the pick and show the no-merge modal when the patient has fewer than 2 encounters', () => {
      // api/Patient/lookup returns only 1 encounter — not enough for a merge (needs duplicate + keeper).
      mockBsModalService.show.calls.reset();
      component.openDuplicateLookup();
      emitLookupResult({
        OID: 100,
        SelectedEncounter: { OID: 11 } as never,
        Encounters: [{ OID: 11 } as never],
      });

      expect(component.duplicateEncounterOID()).toBe(10); // previous pick unchanged
      expect(lastMessageArgs().message).toBe(NO_MERGEABLE_ENCOUNTER_MESSAGE);
    });

    it('should allow the pick when the patient has 2 or more encounters', () => {
      component.openDuplicateLookup();
      emitLookupResult({
        OID: 100,
        SelectedEncounter: { OID: 11 } as never,
        Encounters: [{ OID: 11 } as never, { OID: 12 } as never],
      });

      expect(component.duplicateEncounterOID()).toBe(11);
    });

    it('should leave stage 0\'s patient intact when the card reports no PatientOID (D-10 / CF-024)', () => {
      // A server card with PatientOID 0 is not an instruction to zero the patient — the merge lock is
      // taken with that OID, so losing it would turn a valid merge into `PatMergeLock(0, 0, …)`.
      mockEncMerge.getEncounterMergeInfo.and.returnValue(of({ ...duplicateInfo, PatientOID: 0 }));

      component.openDuplicateLookup();
      emitLookupResult({ OID: 100, SelectedEncounter: { OID: 12 } as never, Encounters: twoEncounters });

      expect(component.duplicateEncounterOID()).toBe(12);
      expect(component.patientOID()).toBe(100);
    });
  });

  describe('ELIGIBILITY PRE-CHECK', () => {
    it('should surface the standing refusal (not an error) when the facility has nothing to merge', () => {
      mockEncMerge.checkEligible.and.returnValue(of(false));

      pickPatient();
      component.openDuplicateLookup();
      emitLookupResult({ OID: 100, SelectedEncounter: { OID: 10 } as never, Encounters: twoEncounters });

      expect(component.keeperPickAllowed()).toBeFalse();
      expect(component.refusalMessage()).toBe(NO_MERGEABLE_ENCOUNTER_MESSAGE);
      expect(component.canPickKeeper()).toBeFalse();
    });

    it('should fail CLOSED when the pre-check errors', () => {
      mockEncMerge.checkEligible.and.returnValue(throwError(() => new Error('boom')));

      pickPatient();
      component.openDuplicateLookup();
      emitLookupResult({ OID: 100, SelectedEncounter: { OID: 10 } as never, Encounters: twoEncounters });

      expect(component.keeperPickAllowed()).toBeFalse();
      expect(mockToastService.ErrorToast).toHaveBeenCalled();
    });

    it('should enable the keeper pick even when loadCard resolves before checkEligible (race condition)', () => {
      // Simulate race: checkEligible resolves AFTER loadCard has already set duplicateEncounter.
      // The fix: checkEligibility checks duplicateEncounter() !== null and sets keeperPickAllowed.
      const eligibleSubject = new Subject<boolean>();
      mockEncMerge.checkEligible.and.returnValue(eligibleSubject.asObservable());

      pickPatient();
      component.openDuplicateLookup();
      emitLookupResult({ OID: 100, SelectedEncounter: { OID: 10 } as never, Encounters: twoEncounters });

      // At this point loadCard has synchronously resolved (of(duplicateInfo)) but
      // checkEligible hasn't emitted yet — keeperPickAllowed is still false.
      expect(component.keeperPickAllowed()).toBeFalse();

      // Now eligibility resolves — the race-condition guard should set keeperPickAllowed.
      eligibleSubject.next(true);
      eligibleSubject.complete();

      expect(component.keeperPickAllowed()).toBeTrue();
    });
  });

  describe('KEEPER PICK — scoped to the picked patient', () => {
    beforeEach(() => {
      pickPatient();
      component.openDuplicateLookup();
      emitLookupResult({ OID: 100, SelectedEncounter: { OID: 10 } as never, Encounters: twoEncounters });
      mockEncMerge.getEncounterMergeInfo.and.returnValue(of(keeperInfo));
      mockBsModalService.show.calls.reset();
    });

    it('should accept an encounter belonging to the same patient', () => {
      component.openKeeperLookup();
      emitLookupResult({ OID: 100, SelectedEncounter: { OID: 20 } as never });

      expect(component.keeperEncounterOID()).toBe(20);
      expect(component.keeperEncounter()).toBe(keeperInfo);
      expect(component.canMerge()).toBeTrue();
    });

    it('should post the Entry access log on the keeper pick, not on load or the duplicate pick', () => {
      component.openKeeperLookup();
      emitLookupResult({ OID: 100, SelectedEncounter: { OID: 20 } as never });

      expect(mockAccessLogService.setAccessLogAction).toHaveBeenCalledWith(
        AccessLogAction.Access,
        0,
        jasmine.anything()
      );
      const logged = mockAccessLogService.addAuditLog.calls.mostRecent().args[0];
      expect(logged.EntryLog).toBeTrue();
      expect(logged.PatientEncMerge).toBe('E');
      expect(logged.EncounterOID).toBe(20);
      // IncorrectEncounterOID is deliberately NOT set in the Entry log — legacy does not
      // include it here (PatEncMerge.vb:1938-1948). It belongs only in the Modify log.
    });

    it('should refuse a keeper from a different patient on the lookup payload alone', () => {
      component.openKeeperLookup();
      emitLookupResult({ OID: 999, SelectedEncounter: { OID: 20 } as never });

      expect(component.keeperEncounterOID()).toBe(0);
      expect(lastMessageArgs().message).toBe(DIFFERENT_PATIENT_MESSAGE);
    });

    it('should refuse again when the loaded card reports a different patient', () => {
      mockEncMerge.getEncounterMergeInfo.and.returnValue(of({ ...keeperInfo, PatientOID: 999 }));

      component.openKeeperLookup();
      // The payload's own OID matches, so only the loaded card can catch this.
      emitLookupResult({ OID: 100, SelectedEncounter: { OID: 20 } as never });

      expect(component.keeperEncounterOID()).toBe(0);
      expect(component.keeperEncounter()).toBeNull();
      expect(lastMessageArgs().message).toBe(DIFFERENT_PATIENT_MESSAGE);
    });

    it('should refuse the duplicate encounter as its own keeper', () => {
      component.openKeeperLookup();
      emitLookupResult({ OID: 100, SelectedEncounter: { OID: 10 } as never, Encounters: twoEncounters });

      expect(component.keeperEncounterOID()).toBe(0);
      expect(lastMessageArgs().message).toBe(SAME_ENCOUNTER_MESSAGE);
    });

    it('should show SELECT_DUPLICATE_FIRST_MESSAGE when e1 is clicked with no d1 selected', () => {
      // e1 button is always enabled — clicking it before d1 is selected shows a specific message
      // "Please select 'Encounter to keep'" rather than silently doing nothing.
      component.duplicateEncounterOID.set(0);
      mockBsModalService.show.calls.reset();

      component.openKeeperLookup();

      expect(lastMessageArgs().message).toBe(SELECT_DUPLICATE_FIRST_MESSAGE);
    });

    it('should surface the standing refusal message when eligibility pre-check failed', () => {
      // keeperPickAllowed = false because PatMergeCheckEncounter returned false — the refusal
      // message from that gate is already set. Clicking e1 should show it rather than silently
      // returning, so the user understands why the lookup did not open.
      component.keeperPickAllowed.set(false);
      component.refusalMessage.set(NO_MERGEABLE_ENCOUNTER_MESSAGE);
      mockBsModalService.show.calls.reset();

      component.openKeeperLookup();

      expect(lastMessageArgs().message).toBe(NO_MERGEABLE_ENCOUNTER_MESSAGE);
    });

    it('should not open the keeper lookup when the eligibility pre-check has not passed and no refusal message', () => {
      // keeperPickAllowed = false but no refusalMessage — silently return (e.g. async not yet resolved).
      component.keeperPickAllowed.set(false);
      component.refusalMessage.set('');
      mockBsModalService.show.calls.reset();

      component.openKeeperLookup();

      // No message modal and no lookup modal opened.
      const calls = mockBsModalService.show.calls.all();
      const lookupCall = calls.find((c) => c.args[1]?.initialState?.cmFunction);
      expect(lookupCall).toBeUndefined();
    });
  });

  describe('MERGE — gate order and payload', () => {
    beforeEach(() => {
      component.duplicateEncounterOID.set(10);
      component.keeperEncounterOID.set(20);
      component.patientOID.set(100);
      component.keeperPickAllowed.set(true);
      component.keeperEncounter.set(keeperInfo);
      mockBsModalService.show.calls.reset();
    });

    it('should POST From/To with the same patient OID on both sides', () => {
      component.mergeEncounter();
      confirmMerge();

      expect(mockEncMerge.mergeEncounter).toHaveBeenCalledWith({
        FromPatOID: 100,
        FromEncOID: 10,
        ToPatOID: 100,
        ToEncOID: 20,
      });
    });

    it('should reset the selections, notify and set the reconciliation notice on success', () => {
      component.mergeEncounter();
      confirmMerge();

      expect(component.duplicateEncounterOID()).toBe(0);
      expect(component.keeperEncounterOID()).toBe(0);
      expect(component.patientOID()).toBe(0);
      expect(component.mergeLockHeld()).toBeFalse();
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        MERGE_SUCCEEDED_HEADER,
        jasmine.any(String),
        'success'
      );
      expect(component.reconciliationNotice()).toContain('Midas Medical Center');
    });

    it('should post the Modify audit row with both survivors and both folded-in OIDs', () => {
      // The keeper-pick entry row's id: the Modify closes that row (EntryLog false, OID = its id).
      component['entryAccessLogId'] = 555;
      component.mergeEncounter();
      confirmMerge();

      const logged = mockAccessLogService.addAuditLog.calls.mostRecent().args[0];
      expect(logged.EntryLog).toBeFalse();
      expect(logged.OID).toBe(555);
      expect(logged.PatientEncMerge).toBe('E');
      expect(logged.EncounterOID).toBe(20);
      expect(logged.PatientOID).toBe(100);
      expect(logged.IncorrectEncounterOID).toBe(10);
      expect(logged.IncorrectPatientOID).toBe(100);
    });

    it('should post the Modify as its own entry row when the keeper-pick entry id never arrived (AB#1778958)', () => {
      component['entryAccessLogId'] = 0;
      component.mergeEncounter();
      confirmMerge();

      const logged = mockAccessLogService.addAuditLog.calls.mostRecent().args[0];
      expect(logged.EntryLog).toBeTrue();
      expect(logged.OID).toBe(0);
      expect(logged.PatientEncMerge).toBe('E');
    });

    it('should NOT emit mergeSucceeded on the plain path, so the D-13 notice survives', () => {
      const emitted = jasmine.createSpy('mergeSucceeded');
      component.mergeSucceeded.subscribe(emitted);

      component.mergeEncounter();
      confirmMerge();

      expect(emitted).not.toHaveBeenCalled();
    });

    it('should emit mergeSucceeded when the shell save path asked to close', () => {
      const emitted = jasmine.createSpy('mergeSucceeded');
      component.mergeSucceeded.subscribe(emitted);

      component.mergeEncounter(true);
      confirmMerge();

      expect(emitted).toHaveBeenCalled();
    });

    it('should announce a refusal and NOT treat an empty Message as success (CF-008)', () => {
      mockEncMerge.mergeEncounter.and.returnValue(of({ Succeeded: false, Message: '' }));

      component.mergeEncounter();
      confirmMerge();

      expect(component.duplicateEncounterOID()).toBe(10);
    });

    it('should surface the server lock message verbatim — no hardcoded prefix (Gate 2)', () => {
      // The API returns the lock holder name; Angular must show it exactly, with no UI prefix prepended.
      mockEncMerge.mergeEncounter.and.returnValue(
        of({ Succeeded: false, Message: 'Locked by SMITHJ on WORKSTATION12.' })
      );

      component.mergeEncounter();
      confirmMerge();

      expect(component.refusalMessage()).toBe('Locked by SMITHJ on WORKSTATION12.');
      expect(lastMessageArgs().message).toBe('Locked by SMITHJ on WORKSTATION12.');
    });

    it('should refuse before POSTing when another module is open for this patient (Gate 1)', () => {
      // Gate 1 — any non-Explorer, non-MGENC pill open for the patient blocks the merge (legacy
      // OpenFormsForPatientFind). Message is hardcoded UI with the patient name substituted.
      component.pickedPatientName.set('Richards,Irving');
      mockOpenItemsService.cmItemList = {
        OpenItems: [{ componentKey: 'URE|100|0|0', description: 'Concurrent Review', isHidden: false }],
      };

      component.mergeEncounter();

      expect(mockEncMerge.mergeEncounter).not.toHaveBeenCalled();
      // The patient name is substituted into the hardcoded template.
      expect(lastMessageArgs().message).toContain('Richards,Irving');
      expect(lastMessageArgs().message).toContain('before attempting this procedure');
    });

    /**
     * D-12 — the Patient-Explorer-open gate is a **Yes/No offer to close the pill**, not a bare refusal.
     *
     * These assertions are deliberately the mirror of Merge Patient's own
     * *"Gate 1: Yes/No when a Patient Explorer pill is open, auto-close on Yes"* suite
     * (`../merge-patient/merge-patient-tab.component.spec.ts`), down to the exact message text: the two
     * tabs are the two halves of one legacy form (`SystemManager/PatEncMerge.vb`), so a divergence in
     * wording or button set is a bug. The message is asserted **in full**, not with `toContain`, because
     * the previous implementation passed a `toContain('Patient Explorer')` check while saying something
     * else entirely and offering only a Close button.
     */
    it('should ask Yes/No, naming the patient, when Patient Explorer is open on this patient (D-12)', () => {
      // This suite sets the OIDs directly, so no name has been resolved yet; the prompt interpolates the
      // patient NAME (legacy's `sName`), so set one here. The fallback is covered separately below.
      component.pickedPatientName.set('Richards,Irving');
      mockOpenItemsService.cmItemList = {
        OpenItems: [{ componentKey: 'NAV|100', description: 'Patient Explorer', isHidden: false }],
      };

      component.mergeEncounter();

      expect(lastMessageArgs().title).toBe(MERGE_ENCOUNTER_TITLE);
      expect(lastMessageArgs().message).toBe(
        'You cannot merge encounters while the Patient Explorer window for Patient: Richards,Irving is ' +
          'open. Would you like to close it and proceed with the merge?'
      );
      expect(mockEncMerge.mergeEncounter).not.toHaveBeenCalled();
    });

    it('should fall back to "this patient" in the D-12 prompt when no name has resolved yet', () => {
      mockOpenItemsService.cmItemList = {
        OpenItems: [{ componentKey: 'NAV|100', description: 'Patient Explorer', isHidden: false }],
      };

      component.mergeEncounter();

      // Never the raw `{name}` placeholder, and never the pill title.
      expect(lastMessageArgs().message).toContain('Patient: this patient is open');
      expect(lastMessageArgs().message).not.toContain('{name}');
    });

    it('should offer exactly No and Yes — never a lone Close — on the D-12 prompt', () => {
      mockOpenItemsService.cmItemList = {
        OpenItems: [{ componentKey: 'NAV|100', description: 'Patient Explorer', isHidden: false }],
      };

      component.mergeEncounter();

      // `responseButtons`, not `buttons` — `openMessage` re-keys its `responsebuttons` parameter when it
      // builds the modal options (`tab-component.ts:183`). Asserting `buttons` reads `undefined`.
      const buttons = mockBsModalService.show.calls.mostRecent().args[1].initialState
        .responseButtons as { text: string }[];
      expect(buttons.map((b) => b.text)).toEqual(['No', 'Yes']);
    });

    it('should NOT leave a standing refusal banner for the D-12 prompt — it is a question, not a refusal', () => {
      mockOpenItemsService.cmItemList = {
        OpenItems: [{ componentKey: 'NAV|100', description: 'Patient Explorer', isHidden: false }],
      };

      component.mergeEncounter();

      expect(component.refusalMessage()).toBe('');
    });

    it('should NOT ask about an Explorer pill open on an unrelated patient', () => {
      mockOpenItemsService.cmItemList = {
        OpenItems: [{ componentKey: 'NAV|999', description: 'Patient Explorer', isHidden: false }],
      };

      component.mergeEncounter();

      expect(lastMessageArgs().title).toBe(CONFIRM_MERGE_ENC_HEADER);
    });

    it('should NOT ask about an Explorer pill the user has already closed (isHidden true)', () => {
      mockOpenItemsService.cmItemList = {
        OpenItems: [{ componentKey: 'NAV|100', description: 'Patient Explorer', isHidden: true }],
      };

      component.mergeEncounter();

      expect(lastMessageArgs().title).toBe(CONFIRM_MERGE_ENC_HEADER);
    });

    it('should do nothing when the user answers No to the D-12 prompt', () => {
      mockOpenItemsService.cmItemList = {
        OpenItems: [{ componentKey: 'NAV|100', description: 'Patient Explorer', isHidden: false }],
      };

      component.mergeEncounter();
      answerExplorerPromptWith(false, 'No');

      expect(mockOpenItemsService.removeItem).not.toHaveBeenCalled();
      expect(mockEncMerge.mergeEncounter).not.toHaveBeenCalled();
    });

    it('should do nothing when the D-12 prompt is dismissed without a value (Escape / backdrop)', () => {
      mockOpenItemsService.cmItemList = {
        OpenItems: [{ componentKey: 'NAV|100', description: 'Patient Explorer', isHidden: false }],
      };

      component.mergeEncounter();
      answerExplorerPromptWith(false, undefined);

      expect(mockOpenItemsService.removeItem).not.toHaveBeenCalled();
      expect(mockEncMerge.mergeEncounter).not.toHaveBeenCalled();
    });

    it('should close the offending pill and call the merge API directly on Yes — skipping the confirm', () => {
      mockOpenItemsService.cmItemList = {
        OpenItems: [{ componentKey: 'NAV|100', description: 'Patient Explorer', isHidden: false }],
      };

      component.mergeEncounter();
      // Yes closes the pill; the pill must be gone before the gate re-checks, or it would loop.
      mockOpenItemsService.removeItem.and.callFake(() => (mockOpenItemsService.cmItemList.OpenItems = []));
      answerExplorerPromptWith(true, 'Yes');

      expect(mockOpenItemsService.removeItem).toHaveBeenCalledWith(0);
      // Matches Merge Patient: agreeing to close the Explorer pill IS agreeing to proceed with the merge,
      // so the ordinary "Merge these encounters?" confirmation is skipped entirely (`:699-711` in Merge
      // Patient). Showing it was the second-popup bug reported in the screenshot.
      expect(mockEncMerge.mergeEncounter).toHaveBeenCalled();
    });

    it('should re-ask rather than proceed if the pill is somehow still open after Yes', () => {
      mockOpenItemsService.cmItemList = {
        OpenItems: [{ componentKey: 'NAV|100', description: 'Patient Explorer', isHidden: false }],
      };

      component.mergeEncounter();
      // removeItem is a no-op here — the pill survives, so the gate must not fall through to the merge.
      answerExplorerPromptWith(true, 'Yes');

      expect(lastMessageArgs().title).toBe(MERGE_ENCOUNTER_TITLE);
      expect(lastMessageArgs().message).toContain('Would you like to close it');
      expect(mockEncMerge.mergeEncounter).not.toHaveBeenCalled();
    });

    it('should refuse with the keeper message when no keeper is selected', () => {
      component.keeperEncounterOID.set(0);

      component.mergeEncounter();

      expect(mockEncMerge.mergeEncounter).not.toHaveBeenCalled();
      expect(lastMessageArgs().message).toBe(NO_KEEPER_SELECTED_MESSAGE);
    });

    it('should refuse with the eligibility message when the pre-check never passed', () => {
      component.keeperPickAllowed.set(false);

      component.mergeEncounter();

      expect(mockEncMerge.mergeEncounter).not.toHaveBeenCalled();
      expect(lastMessageArgs().message).toBe(NO_MERGEABLE_ENCOUNTER_MESSAGE);
    });

    it('should refuse with the patient message when no patient is selected', () => {
      component.patientOID.set(0);

      component.mergeEncounter();

      expect(mockEncMerge.mergeEncounter).not.toHaveBeenCalled();
      expect(lastMessageArgs().message).toBe(NO_PATIENT_FOR_MERGE_MESSAGE);
    });

    it('should do nothing in inquiry mode', () => {
      component.isInquiry = true;

      component.mergeEncounter();

      expect(mockEncMerge.mergeEncounter).not.toHaveBeenCalled();
    });

    it('should not merge twice on a double click', () => {
      mockEncMerge.mergeEncounter.and.returnValue(new Subject());

      component.mergeEncounter();
      confirmMerge();
      // Second click while merging is in flight — no new confirm modal, gate blocks silently.
      component.mergeEncounter();

      expect(mockEncMerge.mergeEncounter).toHaveBeenCalledTimes(1);
    });

    it('should clear the lock flag and warn, without resetting the selection, when the POST errors', () => {
      mockEncMerge.mergeEncounter.and.returnValue(throwError(() => new Error('network')));

      component.mergeEncounter();
      confirmMerge();

      expect(component.mergeLockHeld()).toBeFalse();
      expect(component.duplicateEncounterOID()).toBe(10);
      expect(mockToastService.ErrorToast).toHaveBeenCalled();
    });
  });

  // CF-025: the patient chip's MRN/ID can arrive as the `'<Blocked>'` sentinel under the user's privacy
  // profile — same pattern as the sibling tabs' encounter-grid cells, and patheader's own isPrivate.
  describe('DISPLAY HELPERS — CF-025 blocked MRN/ID', () => {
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

  describe('STATE PLUMBING', () => {
    it('currentState() should carry the persisted fields and NO unstructured PatMergeInfo payload', () => {
      component.duplicateEncounterOID.set(10);
      component.keeperEncounterOID.set(20);
      component.patientOID.set(100);
      component.keeperPickAllowed.set(true);
      component.duplicateEncounter.set(duplicateInfo);
      component.encounterPatient.set(patientInfo);

      const state = component.currentState();

      expect(Object.keys(state).sort()).toEqual([
        'duplicateEncounterOID',
        'keeperEncounterOID',
        'keeperPickAllowed',
        'mergeLockHeld',
        'patientOID',
        'pickedPatientDOB',
        'pickedPatientMRN',
        'pickedPatientMrnLabel',
        'refusalMessage',
        'selectedDuplicateLookup',
        'selectedKeeperLookup',
      ]);
      expect(JSON.stringify(state)).not.toContain('Richards');
    });

    it('should emit state on every transition', () => {
      const emissions: MergeEncounterState[] = [];
      component.stateChange.subscribe((s) => emissions.push(s));

      pickPatient();
      component.openDuplicateLookup();
      emitLookupResult({ OID: 100, SelectedEncounter: { OID: 10 } as never, Encounters: twoEncounters });

      expect(emissions.length).toBeGreaterThan(1);
      expect(emissions[emissions.length - 1].duplicateEncounterOID).toBe(10);
    });

    it('should apply restored state, echo it back to the shell and re-GET the cards', () => {
      component.restoredState = {
        ...emptyMergeEncounterState(),
        duplicateEncounterOID: 10,
        keeperEncounterOID: 20,
        patientOID: 100,
        keeperPickAllowed: true,
      };
      const emitted = jasmine.createSpy('stateChange');
      component.stateChange.subscribe(emitted);

      component.ngOnInit();

      expect(component.duplicateEncounterOID()).toBe(10);
      expect(component.keeperEncounterOID()).toBe(20);
      expect(emitted).toHaveBeenCalled();
      // patientOID (100) is passed alongside the encounter OID so the WebAPI can use
      // EncounterGet directly (single IRIS call) instead of two calls.
      expect(mockEncMerge.getEncounterMergeInfo).toHaveBeenCalledWith(10, 100);
      expect(mockEncMerge.getEncounterMergeInfo).toHaveBeenCalledWith(20, 100);
      expect(mockEncMerge.getEncounterPatientInfo).toHaveBeenCalledWith(100);
    });

    it('should not let a tampered keeperPickAllowed open the pick without a resolved duplicate', () => {
      component.restoredState = {
        ...emptyMergeEncounterState(),
        keeperPickAllowed: true,
      };

      component.ngOnInit();

      expect(component.keeperPickAllowed()).toBeFalse();
    });

    it('should coerce a tampered negative OID to zero', () => {
      component.restoredState = { ...emptyMergeEncounterState(), patientOID: -5 };

      component.ngOnInit();

      expect(component.patientOID()).toBe(0);
    });
  });

  describe('LOCK RELEASE', () => {
    it('should release on destroy when the flag is held', () => {
      component.mergeLockHeld.set(true);

      component.ngOnDestroy();

      expect(mockEncMerge.releaseLock).toHaveBeenCalled();
      expect(component.mergeLockHeld()).toBeFalse();
    });

    it('should not call the server when no lock was ever taken', () => {
      component.ngOnDestroy();

      expect(mockEncMerge.releaseLock).not.toHaveBeenCalled();
    });

    it('should NOT emit cleared state on destroy — a tab switch must round-trip the selection', () => {
      component.duplicateEncounterOID.set(10);
      const emitted = jasmine.createSpy('stateChange');
      component.stateChange.subscribe(emitted);

      component.ngOnDestroy();

      expect(emitted).not.toHaveBeenCalled();
    });
  });

  describe('LOOKUP NAME PRE-FILL (buildInitialNameOptions)', () => {
    it('should split "LAST,FIRST" into InitialLastName and InitialFirstName when autoLoadPatientOID > 0', () => {
      component.patientOID.set(100);
      component.pickedPatientName.set('Richards,Irving');
      component.duplicateEncounterOID.set(10);
      component.keeperPickAllowed.set(true);

      component.openKeeperLookup();

      const options = mockBsModalService.show.calls.mostRecent()?.args[1]?.initialState?.cmFunction?.LookupOptions;
      expect(options?.InitialLastName).toBe('Richards');
      expect(options?.InitialFirstName).toBe('Irving');
    });

    it('should handle a name with no comma by using the whole string as LastName', () => {
      component.patientOID.set(100);
      component.pickedPatientName.set('Richards');
      component.keeperPickAllowed.set(true);
      component.duplicateEncounterOID.set(10);

      component.openKeeperLookup();

      const options = mockBsModalService.show.calls.mostRecent()?.args[1]?.initialState?.cmFunction?.LookupOptions;
      expect(options?.InitialLastName).toBe('Richards');
      expect(options?.InitialFirstName).toBeUndefined();
    });

    it('should use encounterPatient.PatientName after a pill restore when pickedPatientName is blank', () => {
      // After restore, applyState blanks pickedPatientName (PHI not persisted). The name instead
      // comes from rehydrateCards() → loadPatientChip() → encounterPatient. patientName() prefers
      // encounterPatient over pickedPatientName, so the lookup still gets the name pre-filled.
      component.patientOID.set(100);
      component.pickedPatientName.set(''); // blank — as set by applyState on pill restore
      component.encounterPatient.set({ ...patientInfo, PatientName: 'Richards,Irving' });
      component.duplicateEncounterOID.set(10);
      component.keeperPickAllowed.set(true);

      component.openKeeperLookup();

      const options = mockBsModalService.show.calls.mostRecent()?.args[1]?.initialState?.cmFunction?.LookupOptions;
      expect(options?.InitialLastName).toBe('Richards');
      expect(options?.InitialFirstName).toBe('Irving');
    });

    it('should not add name options when autoLoadPatientOID is 0 (patient pick)', () => {
      component.openPatientPicker();

      const options = mockBsModalService.show.calls.mostRecent()?.args[1]?.initialState?.cmFunction?.LookupOptions;
      expect(options?.InitialLastName).toBeUndefined();
      expect(options?.InitialFirstName).toBeUndefined();
    });
  });

  /**
   * Answers the "Clear this tab?" confirmation exactly the way a real button click does — see the
   * identical helper on the CFAC sibling spec for why `content` is set on the object `show` returned.
   */
  function answerClearConfirmWith(formsaved: boolean, value?: string): void {
    const ref = mockBsModalService.show.calls.mostRecent().returnValue as {
      content: { formsaved?: boolean; value?: string };
    };
    ref.content = { formsaved, value };
    mockBsModalService.onHide.next();
  }

  /**
   * Answers the D-12 "…Would you like to close it and proceed with the merge?" Yes/No — same pattern as
   * `answerClearConfirmWith`. Pass `(false, undefined)` to simulate an Escape / backdrop dismissal.
   */
  function answerExplorerPromptWith(formsaved: boolean, value?: string): void {
    const ref = mockBsModalService.show.calls.mostRecent().returnValue as {
      content: { formsaved?: boolean; value?: string };
    };
    ref.content = { formsaved, value };
    mockBsModalService.onHide.next();
  }

  /**
   * Answers the "Merge these encounters?" confirmation — same pattern as answerClearConfirmWith.
   * Must be called after component.mergeEncounter() to trigger performMerge().
   */
  function confirmMerge(): void {
    const ref = mockBsModalService.show.calls.mostRecent().returnValue as {
      content: { formsaved?: boolean; value?: string };
    };
    ref.content = { formsaved: true, value: 'Merge' };
    mockBsModalService.onHide.next();
  }

  describe('clearPatient', () => {
    it('should do nothing when isInquiry is true', () => {
      component.isInquiry = true;
      component.patientOID.set(100);

      component.clearPatient();

      expect(component.patientOID()).toBe(100);
    });

    it('should show a confirmation modal and NOT reset until answered', () => {
      component.patientOID.set(100);

      component.clearPatient();

      expect(mockBsModalService.show).toHaveBeenCalled();
      expect(component.patientOID()).toBe(100);
    });

    it('should reset the patient and both encounter picks to the empty state when the user confirms Yes', () => {
      component.patientOID.set(100);
      component.duplicateEncounterOID.set(10);
      component.keeperEncounterOID.set(20);

      component.clearPatient();
      answerClearConfirmWith(true, 'Yes');

      expect(component.patientOID()).toBe(0);
      expect(component.duplicateEncounterOID()).toBe(0);
      expect(component.keeperEncounterOID()).toBe(0);
    });

    it('should NOT reset when the user answers No', () => {
      component.patientOID.set(100);

      component.clearPatient();
      answerClearConfirmWith(true, 'No');

      expect(component.patientOID()).toBe(100);
    });

    it('should release the merge lock when held, once confirmed', () => {
      component.patientOID.set(100);
      component.mergeLockHeld.set(true);

      component.clearPatient();
      answerClearConfirmWith(true, 'Yes');

      expect(mockEncMerge.releaseLock).toHaveBeenCalled();
    });

    it('should NOT release the merge lock when none is held', () => {
      component.patientOID.set(100);
      component.mergeLockHeld.set(false);

      component.clearPatient();
      answerClearConfirmWith(true, 'Yes');

      expect(mockEncMerge.releaseLock).not.toHaveBeenCalled();
    });

    it('should emit stateChange once confirmed', () => {
      const emissions: unknown[] = [];
      component.stateChange.subscribe((state) => emissions.push(state));
      component.patientOID.set(100);

      component.clearPatient();
      answerClearConfirmWith(true, 'Yes');

      expect(emissions.length).toBe(1);
    });
  });

  describe('TEMPLATE — "Clear" button beside "Change patient"', () => {
    it('should render a "Clear" button and reset the tab once confirmed', () => {
      component.patientOID.set(100);
      component.duplicateEncounterOID.set(10);
      fixture.detectChanges();

      const btn = (fixture.nativeElement as HTMLElement).querySelector('sympl-tertiary-button[text="Clear"]');
      expect(btn).toBeTruthy();

      btn?.dispatchEvent(new Event('click'));
      answerClearConfirmWith(true, 'Yes');

      expect(component.patientOID()).toBe(0);
      expect(component.duplicateEncounterOID()).toBe(0);
    });

    it('should disable the "Clear" button when isInquiry is true', () => {
      component.patientOID.set(100);
      component.isInquiry = true;
      fixture.detectChanges();

      const btn = (fixture.nativeElement as HTMLElement).querySelector('sympl-tertiary-button[text="Clear"]') as any;
      expect(btn?.disabled).toBe(true);
    });
  });

  // ─── ENCOUNTER TYPE DISPLAY (duplicateDisplayItems / keeperDisplayItems) ─────

  describe('ENCOUNTER TYPE DISPLAY', () => {
    const encWithType = { OID: 10, EncounterType: 'I', FacilityName: 'MMC', Diagnosis: 'Flu' } as never;

    beforeEach(() => {
      pickPatient();
      component.openDuplicateLookup();
      emitLookupResult({ OID: 100, SelectedEncounter: encWithType, Encounters: twoEncounters });
    });

    it('shows the full encounter type name from EncTypeName when PatMergeEncInfoGet responds', () => {
      // EncTypeName is populated by the WebAPI (EncounterGet.EncounterTypeCurrent.Name).
      const infoWithTypeName = { ...duplicateInfo, EncTypeName: 'Inpatient' };
      component.duplicateEncounter.set(infoWithTypeName);

      const items = component.duplicateDisplayItems();
      const typeItem = items?.find((i) => i.Prompt === 'Type');
      expect(typeItem?.Value).toBe('Inpatient');
    });

    it('shows null (not raw code) for Type while PatMergeEncInfoGet is still in flight', () => {
      // duplicateEncounter is null before the API response — Type must not flash the raw code.
      component.duplicateEncounter.set(null);
      component.selectedDuplicateLookup.set(encWithType);

      const items = component.duplicateDisplayItems();
      const typeItem = items?.find((i) => i.Prompt === 'Type');
      expect(typeItem?.Value).toBeNull();
    });

    it('prefers EncType.Name over EncTypeName when both are present', () => {
      const infoWithBoth = { ...duplicateInfo, EncType: { OID: 1, Code: 'I', Name: 'Inpatient (DictTerm)' }, EncTypeName: 'Inpatient (fallback)' };
      component.duplicateEncounter.set(infoWithBoth as never);

      const items = component.duplicateDisplayItems();
      expect(items?.find((i) => i.Prompt === 'Type')?.Value).toBe('Inpatient (DictTerm)');
    });

    it('still shows Facility and Diagnosis from the lookup payload', () => {
      component.duplicateEncounter.set({ ...duplicateInfo, EncTypeName: 'Inpatient' });

      const items = component.duplicateDisplayItems();
      expect(items?.find((i) => i.Prompt === 'Facility')?.Value).toBe('MMC');
      expect(items?.find((i) => i.Prompt === 'Diagnosis')?.Value).toBe('Flu');
    });

    // Deliberately no MRN/ID row on either encounter card — that is the patient chip's own field, and
    // repeating it per encounter card would be additional, redundant data.
    it('does NOT include an MRN/ID row on the duplicate card', () => {
      mockPatientService.getPatDemo.and.returnValue(of({ PrivacyProfileInfo: { PatientID1: '557-11-8580', PatientID1Label: 'SSN:' } }));
      pickPatient();
      component.openDuplicateLookup();
      emitLookupResult({ OID: 100, SelectedEncounter: encWithType, Encounters: twoEncounters });

      const items = component.duplicateDisplayItems();
      expect(items?.find((i) => i.Prompt === 'SSN')).toBeUndefined();
    });

    it('does NOT include an MRN/ID row on the keeper card', () => {
      mockPatientService.getPatDemo.and.returnValue(of({ PrivacyProfileInfo: { PatientID1: '557-11-8580', PatientID1Label: 'SSN:' } }));
      pickPatient();
      component.openDuplicateLookup();
      emitLookupResult({ OID: 100, SelectedEncounter: encWithType, Encounters: twoEncounters });
      component.openKeeperLookup();
      emitLookupResult({ OID: 100, SelectedEncounter: { OID: 20 } as never, Encounters: twoEncounters });

      const items = component.keeperDisplayItems();
      expect(items?.find((i) => i.Prompt === 'SSN')).toBeUndefined();
    });
  });

  describe('PATIENT EXPLORER LINK', () => {
    it('should navigate with the card own encounter OID', () => {
      component.patientOID.set(100);

      component.openPatientExplorer(20);

      expect(mockRouter.navigate).toHaveBeenCalledWith(['/pt-explorer/', 'NAV', 100, 20]);
    });

    it('should not navigate without a resolved patient', () => {
      component.openPatientExplorer(20);

      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });
  });
});
