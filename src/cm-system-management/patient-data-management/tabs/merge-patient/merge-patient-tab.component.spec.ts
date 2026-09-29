import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';

import { AccessLogAction, PatMergeInfo, UIUXLockStatus } from 'projects/cm-midas-api';
import { PatientLookupDetails } from 'src/cm-model/patient';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { OpenitemsService } from 'src/cm-services/public-api';
import { EncMoveDataService } from 'src/cm-services/system-management/enc-move.service';
import { PatMergeDataService } from 'src/cm-services/system-management/pat-merge.service';

import { MergePatientState } from '../../models/patient-data-management-tab';
import { emptyMergePatientState, MergePatientTabComponent } from './merge-patient-tab.component';
import {
  CONFIRM_MERGE_HEADER,
  MERGE_PATIENT_TITLE,
  MERGE_SUCCEEDED_HEADER,
  NO_DESTINATION_SELECTED_MESSAGE,
  NO_PATIENTS_SELECTED_MESSAGE,
  NO_SOURCE_SELECTED_MESSAGE,
  SAME_PATIENT_MESSAGE,
} from './merge-patient.constants';

/**
 * Specs for the **Merge Patient** tab (task 18.26a).
 *
 * Shape mirrors the shipped sibling's spec (`../merge-encounter/merge-encounter-tab.component.spec.ts`):
 * plain object mocks rather than `SpyObj`, a real `BehaviorSubject` standing in for
 * `patientService.patientLookupDetails` so the `skip(1)` pipeline is exercised for real, and
 * `BsModalService.show`/`onHide` inspected to assert *which* message was raised and to drive the
 * confirm-then-merge flow.
 *
 * The emphasis is the behaviour that cannot be seen by reading the template: picking either patient runs
 * NO check at all; clicking Merge runs, in order, the `MPT`/`MENC` record-lock check (never a take), then
 * the D-12 Patient-Explorer-open refusal, then the CF-008 confirm — each gate named with the legacy
 * `PatEncMerge.vb` wording — plus the source-before-destination enable chain, the CF-024 refusal messages
 * for every failed precondition, and the no-PHI shape of the persisted state.
 */
describe('MergePatientTabComponent', () => {
  let component: MergePatientTabComponent;
  let fixture: ComponentFixture<MergePatientTabComponent>;

  const mockRouter = { navigate: jasmine.createSpy('navigate') };

  const notLocked: UIUXLockStatus = { Result: 'Not Locked' };

  const sourceInfo: PatMergeInfo = {
    PatientOID: 100,
    PatientName: 'Richards,Irving',
    EncounterOID: 0,
    Facility: { OID: 1, Name: 'Midas Medical Center', Code: 'MMC' },
    Items: [{ Prompt: 'SSN', Value: '123-45-6789' }],
  };

  const destinationInfo: PatMergeInfo = {
    PatientOID: 200,
    PatientName: 'Richards,Irv',
    EncounterOID: 0,
    Facility: { OID: 1, Name: 'Midas Medical Center', Code: 'MMC' },
    Items: [{ Prompt: 'SSN', Value: '123-45-6789' }],
  };

  const mockPatMerge = {
    getPatient: jasmine.createSpy('getPatient').and.returnValue(of(sourceInfo)),
    mergePatient: jasmine.createSpy('mergePatient').and.returnValue(of({ Succeeded: true, Message: '' })),
  };

  const mockEncMove = {
    getDestinationPatient: jasmine.createSpy('getDestinationPatient').and.returnValue(of({ MRNTo: '' })),
  };

  const mockLockingService = {
    lockCheck: jasmine.createSpy('lockCheck').and.returnValue(of(notLocked)),
  };

  type MockPill = { componentKey: string; description?: string; name?: string; isHidden: boolean };
  const mockOpenItemsService: {
    cmItemList: { OpenItems: MockPill[] };
    getItemIndexByProp: jasmine.Spy;
    removeItem: jasmine.Spy;
  } = {
    cmItemList: { OpenItems: [] },
    getItemIndexByProp: jasmine.createSpy('getItemIndexByProp').and.callFake((property: string, value: string) =>
      mockOpenItemsService.cmItemList.OpenItems.findIndex(
        (item) => !item.isHidden && item[property as keyof MockPill] === value
      )
    ),
    removeItem: jasmine.createSpy('removeItem').and.callFake((index: number) => {
      if (mockOpenItemsService.cmItemList.OpenItems[index]) {
        mockOpenItemsService.cmItemList.OpenItems[index].isHidden = true;
      }
    }),
  };

  let patientLookupDetails: BehaviorSubject<PatientLookupDetails | null>;
  const mockPatientService = {
    get patientLookupDetails() {
      return patientLookupDetails;
    },
    // AB#1763182 (reopened): registerRecentPatientAccess fires this as a side effect on every
    // source/destination patient pick — see that method's own comment.
    getPatDemo: jasmine.createSpy('getPatDemo').and.returnValue(of({})),
  };

  const mockToastService = {
    ErrorToast: jasmine.createSpy('ErrorToast'),
    genericToast: jasmine.createSpy('genericToast'),
  };

  const mockAccessLogService = {
    setAccessLogAction: jasmine.createSpy('setAccessLogAction').and.returnValue({ Action: AccessLogAction.Access } as any),
    addAuditLog: jasmine.createSpy('addAuditLog').and.returnValue(of(1)),
  };

  const mockAuthenticationService = {
    isUserLoggedIn: jasmine.createSpy('isUserLoggedIn').and.returnValue(true),
    loggedIn: true,
  };

  const mockBsModalService = {
    show: jasmine.createSpy('show').and.returnValue({ content: {} as { formsaved?: boolean; value?: string } }),
    onHide: new Subject<void>(),
    onHidden: new Subject<void>(),
  };

  /**
   * The `initialState` of the most recent `modalService.show(...)` — how a raised message is asserted.
   *
   * ⚠ The keys are `title` / `message` / `icon`, **not** `openMessage`'s own parameter names
   * (`titleText` / `messageText`): `openMessage` re-keys them when it builds the modal options
   * (`tab-component.ts:178-186`). Asserting the parameter names instead silently reads `undefined`.
   */
  function lastMessageArgs(): { title: string; message: string; icon: unknown } {
    return mockBsModalService.show.calls.mostRecent().args[1].initialState;
  }

  /** Pushes a lookup result through the shared subject, the way the real modal's OK button does. */
  function emitLookupResult(details: Partial<PatientLookupDetails>): void {
    patientLookupDetails.next(details as PatientLookupDetails);
  }

  /** Completes the Duplicate-record (source) pick — the precondition every destination-pick test needs. */
  function pickSource(oid = 100, name = 'Richards,Irving'): void {
    component.openSourcePatientLookup();
    emitLookupResult({ OID: oid, Name: name, BirthDate: '1/1/1950', IDNumber1: 'MRN-1' });
  }

  /** Completes the Record-to-keep (destination) pick, on top of an already-completed source pick. */
  function pickDestination(oid = 200, name = 'Richards,Irv'): void {
    component.openDestinationPatientLookup();
    emitLookupResult({ OID: oid, Name: name, BirthDate: '1/1/1955', IDNumber1: 'MRN-2' });
  }

  /**
   * Answers the open confirmation exactly the way legacy's own "Merge patients" click does.
   *
   * `content.formsaved`/`content.value` are set on the object the mocked `show` already returned,
   * because `openMessage` captured that same object into `messageRef` — the same indirection
   * `mergePatient()`'s own read-back goes through.
   */
  function answerConfirmWith(formsaved: boolean, value?: string): void {
    const ref = mockBsModalService.show.calls.mostRecent().returnValue as {
      content: { formsaved?: boolean; value?: string };
    };
    ref.content.formsaved = formsaved;
    ref.content.value = value;
    mockBsModalService.onHide.next();
  }

  beforeEach(async () => {
    patientLookupDetails = new BehaviorSubject<PatientLookupDetails | null>(null);

    mockPatMerge.getPatient.calls.reset();
    mockPatMerge.mergePatient.calls.reset();
    mockPatMerge.getPatient.and.callFake((oid: number) => of(oid === 200 ? destinationInfo : sourceInfo));
    mockPatMerge.mergePatient.and.returnValue(of({ Succeeded: true, Message: '' }));

    mockEncMove.getDestinationPatient.calls.reset();
    mockEncMove.getDestinationPatient.and.callFake((oid: number) => of({ MRNTo: `MRN-${oid}` }));

    mockPatientService.getPatDemo.calls.reset();
    mockPatientService.getPatDemo.and.returnValue(of({}));

    mockLockingService.lockCheck.calls.reset();
    mockLockingService.lockCheck.and.returnValue(of(notLocked));

    mockOpenItemsService.cmItemList = { OpenItems: [] };
    mockOpenItemsService.getItemIndexByProp.calls.reset();
    mockOpenItemsService.removeItem.calls.reset();

    mockToastService.ErrorToast.calls.reset();
    mockToastService.genericToast.calls.reset();
    mockRouter.navigate.calls.reset();

    mockAccessLogService.setAccessLogAction.calls.reset();
    mockAccessLogService.setAccessLogAction.and.returnValue({ Action: AccessLogAction.Access } as any);
    mockAccessLogService.addAuditLog.calls.reset();
    mockAccessLogService.addAuditLog.and.returnValue(of(1));

    mockAuthenticationService.isUserLoggedIn.calls.reset();
    mockAuthenticationService.isUserLoggedIn.and.returnValue(true);

    mockBsModalService.onHide = new Subject<void>();
    mockBsModalService.show.calls.reset();
    mockBsModalService.show.and.returnValue({ content: {} as { formsaved?: boolean; value?: string } });

    await TestBed.configureTestingModule({
      imports: [MergePatientTabComponent],
      providers: [
        { provide: Router, useValue: mockRouter },
        { provide: PatMergeDataService, useValue: mockPatMerge },
        { provide: EncMoveDataService, useValue: mockEncMove },
        { provide: LockingService, useValue: mockLockingService },
        { provide: OpenitemsService, useValue: mockOpenItemsService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: AccessLogService, useValue: mockAccessLogService },
        { provide: AuthenticationService, useValue: mockAuthenticationService },
        { provide: BsModalService, useValue: mockBsModalService },
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(MergePatientTabComponent);
    component = fixture.componentInstance;
  });

  it('should be created', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should default every signal to the empty state', () => {
      expect(component.sourcePatientOID()).toBe(0);
      expect(component.sourcePatient()).toBeNull();
      expect(component.destinationPatientOID()).toBe(0);
      expect(component.destinationPatient()).toBeNull();
      expect(component.merging()).toBeFalse();
      expect(component.loadingCard()).toBeFalse();
      expect(component.checkingMerge()).toBeFalse();
      expect(component.hasValidPair()).toBeFalse();
      expect(component.canMerge()).toBeFalse();
    });

    it('emptyMergePatientState() should return exactly the six persisted fields', () => {
      expect(emptyMergePatientState()).toEqual({
        sourcePatientOID: 0,
        sourcePatient: null,
        destinationPatientOID: 0,
        destinationPatient: null,
        lockHeld: false,
        lockMessage: '',
      });
    });

    it('should NOT open either lookup automatically on a fresh tab', () => {
      component.ngOnInit();

      expect(mockBsModalService.show).not.toHaveBeenCalled();
    });
  });

  describe('SOURCE PICK — Duplicate record, picked first', () => {
    it('should not open the lookup on a read-only tab', () => {
      component.isInquiry = true;

      component.openSourcePatientLookup();

      expect(mockBsModalService.show).not.toHaveBeenCalled();
    });

    it('should set the source OID and load its card from the server, without checking anything', () => {
      pickSource();

      expect(component.sourcePatientOID()).toBe(100);
      expect(mockPatMerge.getPatient).toHaveBeenCalledWith(100);
      expect(component.sourcePatient()).toEqual({
        patientOID: 100,
        patientName: 'Richards,Irving',
        facilityName: 'Midas Medical Center',
        dob: '1/1/1950',
        mrn: 'MRN-100',
        items: [{ prompt: 'SSN', value: '123-45-6789' }],
        encounterOID: 0,
      });
      expect(mockLockingService.lockCheck).not.toHaveBeenCalled();
    });

    it('should refuse a lookup result carrying no patient', () => {
      component.openSourcePatientLookup();
      emitLookupResult({ Name: 'Richards,Irving' });

      expect(component.sourcePatientOID()).toBe(0);
      expect(lastMessageArgs().message).toBe(NO_SOURCE_SELECTED_MESSAGE);
    });

    it('should refuse picking the already-chosen destination patient as the source', () => {
      pickSource(100);
      pickDestination(200);
      mockBsModalService.show.calls.reset();

      component.openSourcePatientLookup();
      emitLookupResult({ OID: 200, Name: 'Richards,Irv' });

      // Unchanged — the collision is refused, not silently applied.
      expect(component.sourcePatientOID()).toBe(100);
      expect(lastMessageArgs().message).toBe(SAME_PATIENT_MESSAGE);
    });

    // AB#1763182 (reopened): a patient picked here never showed up in the lookup modal's own "Recent
    // Patients" list on a later open — see `registerRecentPatientAccess`'s own comment.
    it('should register the picked source patient for the "recent" cache via getPatDemo', () => {
      pickSource(100);

      expect(mockPatientService.getPatDemo).toHaveBeenCalledWith(100, 0);
    });

    it('should NOT register a recent access when the picked source has no OID', () => {
      component.openSourcePatientLookup();
      emitLookupResult({ Name: 'Richards,Irving' });

      expect(mockPatientService.getPatDemo).not.toHaveBeenCalled();
    });
  });

  describe('DESTINATION PICK — Record to keep, can be picked in any order', () => {
    it('should open the lookup even when no source patient is picked (selection order is flexible)', () => {
      component.openDestinationPatientLookup();

      expect(mockBsModalService.show).toHaveBeenCalled();
      expect(mockBsModalService.show).toHaveBeenCalledWith(
        jasmine.anything(),
        jasmine.objectContaining({
          initialState: jasmine.objectContaining({
            cmFunction: jasmine.objectContaining({
              LookupOptions: jasmine.objectContaining({
                LookupTitle: 'Record to keep',
              }),
            }),
          }),
        })
      );
    });

    it('should not open the lookup on a read-only tab', () => {
      component.isInquiry = true;

      component.openDestinationPatientLookup();

      expect(mockBsModalService.show).not.toHaveBeenCalled();
    });

    it('should set the destination OID and load its card without checking anything', () => {

      pickDestination();

      expect(component.destinationPatientOID()).toBe(200);
      expect(mockPatMerge.getPatient).toHaveBeenCalledWith(200);
      expect(component.destinationPatient()?.patientName).toBe('Richards,Irv');
      expect(mockLockingService.lockCheck).not.toHaveBeenCalled();
      // canMerge() is false because source is not picked yet (both patients required)
      expect(component.canMerge()).toBeFalse();
    });

    it('should refuse a lookup result carrying no patient', () => {
      pickSource();
      component.openDestinationPatientLookup();
      emitLookupResult({ Name: 'Richards,Irv' });

      expect(component.destinationPatientOID()).toBe(0);
      expect(lastMessageArgs().message).toBe(NO_DESTINATION_SELECTED_MESSAGE);
    });

    it('should refuse picking the same patient already chosen as the source', () => {
      pickSource(100);

      component.openDestinationPatientLookup();
      emitLookupResult({ OID: 100, Name: 'Richards,Irving' });

      expect(component.destinationPatientOID()).toBe(0);
      expect(lastMessageArgs().message).toBe(SAME_PATIENT_MESSAGE);
    });

    // AB#1763182 (reopened): same "recent" cache registration as the source pick — see
    // `registerRecentPatientAccess`'s own comment above `applySourcePatient`.
    it('should register the picked destination patient for the "recent" cache via getPatDemo', () => {
      pickSource(100);
      pickDestination(200);

      expect(mockPatientService.getPatDemo).toHaveBeenCalledWith(200, 0);
    });

    it('should NOT register a recent access when the destination pick is rejected (same patient)', () => {
      pickSource(100);
      mockPatientService.getPatDemo.calls.reset();

      component.openDestinationPatientLookup();
      emitLookupResult({ OID: 100, Name: 'Richards,Irving' });

      expect(mockPatientService.getPatDemo).not.toHaveBeenCalled();
    });
  });

  describe('CARD LOADING — toCard() defaults and the getPatient() error path', () => {
    it('should fall back to empty demographics when the server payload is missing pieces', () => {
      mockPatMerge.getPatient.and.returnValue(of(null));

      pickSource();

      expect(component.sourcePatient()).toEqual({
        patientOID: 100,
        patientName: '',
        facilityName: '',
        dob: '1/1/1950',
        mrn: 'MRN-100',
        items: [],
        encounterOID: 0,
      });
    });

    it('should fall back to empty demographics when Facility/Items are present but empty', () => {
      mockPatMerge.getPatient.and.returnValue(
        of({ PatientOID: 100, PatientName: '', EncounterOID: 0, Facility: null, Items: null } as never)
      );

      pickSource();

      expect(component.sourcePatient()?.facilityName).toBe('');
      expect(component.sourcePatient()?.items).toEqual([]);
    });

    it('should carry the encounter OID onto the card, for the merge-time encounter lock check', () => {
      mockPatMerge.getPatient.and.returnValue(of({ ...sourceInfo, EncounterOID: 777 }));

      pickSource();

      expect(component.sourcePatient()?.encounterOID).toBe(777);
    });

    it('should toast and leave no card when the server read fails', () => {
      mockPatMerge.getPatient.and.returnValue(throwError(() => new Error('boom')));

      pickSource();

      expect(component.sourcePatient()).toBeNull();
      expect(component.loadingCard()).toBeFalse();
      expect(mockToastService.ErrorToast).toHaveBeenCalled();
    });
  });

  describe('MRN — real value fetched via EncMoveDataService (AB#1763182), never the lookup\'s IDNumber1', () => {
    it('should fetch the real MRN for the source patient once its card loads', () => {
      pickSource(100);

      expect(mockEncMove.getDestinationPatient).toHaveBeenCalledWith(100);
      expect(component.sourcePatient()?.mrn).toBe('MRN-100');
    });

    it('should fetch the real MRN for the destination patient once its card loads', () => {
      pickSource(100);
      pickDestination(200);

      expect(mockEncMove.getDestinationPatient).toHaveBeenCalledWith(200);
      expect(component.destinationPatient()?.mrn).toBe('MRN-200');
    });

    it('should never show the lookup payload\'s IDNumber1 under the MRN label', () => {
      // The lookup result's IDNumber1 ('MRN-1'/'MRN-2', set by pickSource/pickDestination) is whatever a
      // site configured as its FIRST id slot — not guaranteed to be MRN — so it must never reach the card.
      pickSource(100);

      expect(component.sourcePatient()?.mrn).not.toBe('MRN-1');
    });

    it('should show a blank MRN while the fetch is still in flight, not the lookup payload', () => {
      const pending = new Subject<{ MRNTo: string }>();
      mockEncMove.getDestinationPatient.and.returnValue(pending);

      pickSource(100);

      expect(component.sourcePatient()?.mrn).toBe('');

      pending.next({ MRNTo: 'MRN-100' });

      expect(component.sourcePatient()?.mrn).toBe('MRN-100');
    });

    it('should default to blank when the server omits MRNTo', () => {
      mockEncMove.getDestinationPatient.and.returnValue(of({}));

      pickSource(100);

      expect(component.sourcePatient()?.mrn).toBe('');
    });

    it('should log and leave the MRN blank, without touching the rest of the card, when the fetch errors', () => {
      mockEncMove.getDestinationPatient.and.returnValue(throwError(() => new Error('boom')));
      spyOn(console, 'error');

      pickSource(100);

      expect(component.sourcePatient()?.mrn).toBe('');
      expect(component.sourcePatient()?.patientName).toBe('Richards,Irving');
      expect(console.error).toHaveBeenCalled();
    });

    it('should NOT apply a stale MRN once the user has picked a different patient into the same side', () => {
      // Each OID's own fetch is independent (a real GET would be) — the point under test is that the
      // FIRST pick's fetch resolving late, after the SECOND pick already rendered its own card, must not
      // overwrite that second card's MRN.
      const pendingFor100 = new Subject<{ MRNTo: string }>();
      mockEncMove.getDestinationPatient.and.callFake((oid: number) =>
        oid === 100 ? pendingFor100 : of({ MRNTo: `MRN-${oid}` })
      );

      pickSource(100);
      mockPatMerge.getPatient.and.returnValue(of({ ...sourceInfo, PatientOID: 300, PatientName: 'Other,Patient' }));
      pickSource(300, 'Other,Patient');

      // The late-arriving fetch for the OLD pick (100) must not overwrite the NEW card (300).
      pendingFor100.next({ MRNTo: 'MRN-100' });

      expect(component.sourcePatient()?.patientOID).toBe(300);
      expect(component.sourcePatient()?.mrn).toBe('MRN-300');
    });
  });

  describe('MERGE — precondition messages when canMerge() is false (CF-024)', () => {
    it('should explain when both patients are not selected', () => {
      // Neither source nor destination selected
      component.mergePatient();

      expect(lastMessageArgs().message).toBe(NO_PATIENTS_SELECTED_MESSAGE);
      expect(mockLockingService.lockCheck).not.toHaveBeenCalled();
      expect(mockPatMerge.mergePatient).not.toHaveBeenCalled();
    });

    it('should explain a missing source when only destination is selected', () => {
      // Only destination selected, source missing
      pickDestination(200);

      component.mergePatient();

      expect(lastMessageArgs().message).toBe(NO_SOURCE_SELECTED_MESSAGE);
      expect(mockPatMerge.mergePatient).not.toHaveBeenCalled();
    });

    it('should explain a missing destination when only source is selected', () => {
      // Only source selected, destination missing
      pickSource();

      component.mergePatient();

      expect(lastMessageArgs().message).toBe(NO_DESTINATION_SELECTED_MESSAGE);
      expect(mockPatMerge.mergePatient).not.toHaveBeenCalled();
    });

    it('should explain a same-patient pair (defensive — the pickers already refuse this)', () => {
      pickSource(100);
      pickDestination(200);
      component.destinationPatientOID.set(100);

      component.mergePatient();

      expect(lastMessageArgs().message).toBe(SAME_PATIENT_MESSAGE);
    });

    it('should not open the confirm modal at all when blocked', () => {
      component.mergePatient();

      expect(lastMessageArgs().title).not.toBe(CONFIRM_MERGE_HEADER);
    });

    it('should raise no message at all when blocked only by an in-flight operation', () => {
      // A valid pair with `merging()` true fails `canMerge()` but matches none of
      // `explainWhyMergeIsBlocked`'s named preconditions — the fall-through-with-no-action branch.
      pickSource(100);
      pickDestination(200);
      mockBsModalService.show.calls.reset();
      component.merging.set(true);

      component.mergePatient();

      expect(mockBsModalService.show).not.toHaveBeenCalled();
      expect(mockLockingService.lockCheck).not.toHaveBeenCalled();
    });
  });

  describe('MERGE — Gate 0: refuse outright if any OTHER pill already references either patient', () => {
    beforeEach(() => {
      pickSource(100);
      pickDestination(200);
      mockBsModalService.show.calls.reset();
    });

    it('should refuse, naming the source patient, when another pill (e.g. Registration) has it open', () => {
      mockOpenItemsService.cmItemList = {
        OpenItems: [{ componentKey: 'REG|100|0|0', isHidden: false }],
      };

      component.mergePatient();

      expect(lastMessageArgs().title).toBe(MERGE_PATIENT_TITLE);
      expect(lastMessageArgs().message).toBe(
        'To protect against data corruption, please close all other Midas+ windows and forms that are referencing Patient: Richards,Irving before attempting this merge.'
      );
      expect(mockPatMerge.mergePatient).not.toHaveBeenCalled();
      // Runs before any check that talks to the server — neither later gate should even start.
      expect(mockLockingService.lockCheck).not.toHaveBeenCalled();
    });

    it('should refuse, naming the destination patient, when another pill has it open', () => {
      mockOpenItemsService.cmItemList = {
        OpenItems: [{ componentKey: 'MENC|200|0|0', isHidden: false }],
      };

      component.mergePatient();

      expect(lastMessageArgs().message).toContain('Patient: Richards,Irv ');
    });

    it('should NOT refuse for a pill open on an unrelated patient', () => {
      mockOpenItemsService.cmItemList = {
        OpenItems: [{ componentKey: 'REG|999|0|0', isHidden: false }],
      };

      component.mergePatient();

      expect(mockLockingService.lockCheck).toHaveBeenCalled();
    });

    it('should NOT refuse for a pill the user has already closed (isHidden true)', () => {
      mockOpenItemsService.cmItemList = {
        OpenItems: [{ componentKey: 'REG|100|0|0', isHidden: true }],
      };

      component.mergePatient();

      expect(mockLockingService.lockCheck).toHaveBeenCalled();
    });

    it('should NOT refuse for a Patient Explorer (NAV) pill — that one gets its own Yes/No gate instead', () => {
      mockOpenItemsService.cmItemList = {
        OpenItems: [{ componentKey: 'NAV|100', isHidden: false }],
      };

      component.mergePatient();

      // Falls through past gate 0 into gate 1 (and, once that clears, gate 2's own Explorer Yes/No).
      expect(mockLockingService.lockCheck).toHaveBeenCalled();
    });

    it('should show only "OK" — refusal only, never a Yes/No, for a non-Explorer pill', () => {
      mockOpenItemsService.cmItemList = {
        OpenItems: [{ componentKey: 'REG|100|0|0', isHidden: false }],
      };

      component.mergePatient();

      const options = mockBsModalService.show.calls.mostRecent().args[1] as { initialState: unknown };
      const initialState = options.initialState as { responseButtons?: { text: string }[] };
      expect(initialState.responseButtons?.length ?? 1).toBe(1);
    });
  });

  describe('MERGE — Gate 1: the MPT/MENC record-lock check, run fresh on every click', () => {
    beforeEach(() => {
      pickSource(100);
      pickDestination(200);
      mockBsModalService.show.calls.reset();
    });

    it('should check the MPT lock on both patients when Merge is clicked', () => {
      component.mergePatient();

      expect(mockLockingService.lockCheck).toHaveBeenCalledWith('MPT', 100);
      expect(mockLockingService.lockCheck).toHaveBeenCalledWith('MPT', 200);
    });

    it('should also check the MENC lock on either side that has a current encounter', () => {
      component.sourcePatient.set({ ...component.sourcePatient(), encounterOID: 123 } as never);
      component.destinationPatient.set({ ...component.destinationPatient(), encounterOID: 456 } as never);

      component.mergePatient();

      expect(mockLockingService.lockCheck).toHaveBeenCalledWith('MENC', 123);
      expect(mockLockingService.lockCheck).toHaveBeenCalledWith('MENC', 456);
    });

    it('should NOT check an MENC lock for a side with no current encounter', () => {
      component.mergePatient();

      expect(mockLockingService.lockCheck).not.toHaveBeenCalledWith('MENC', jasmine.anything());
    });

    it('should set checkingMerge while the check is in flight and prevent re-entry', () => {
      const pending = new Subject<UIUXLockStatus>();
      mockLockingService.lockCheck.and.returnValue(pending);

      component.mergePatient();

      expect(component.checkingMerge()).toBeTrue();
      // Button stays enabled (canMerge returns true) but method guards against re-entry
      expect(component.canMerge()).toBeTrue();

      // Attempt to merge again while checking - should be blocked by the method guard
      mockLockingService.lockCheck.calls.reset();
      component.mergePatient();
      expect(mockLockingService.lockCheck).not.toHaveBeenCalled();

      pending.next(notLocked);
      pending.complete();

      expect(component.checkingMerge()).toBeFalse();
      expect(component.canMerge()).toBeTrue();
    });

    it('should refuse with the legacy "referencing windows" wording, naming the locked patient', () => {
      mockLockingService.lockCheck.and.callFake((_globref: string, oid: number) =>
        of(oid === 100 ? { Result: 'Locked', UserName: 'JSMITH' } : notLocked)
      );

      component.mergePatient();

      expect(lastMessageArgs().title).toBe(MERGE_PATIENT_TITLE);
      expect(lastMessageArgs().message).toBe(
        'To protect against data corruption, please close all other Midas+ windows and forms that are referencing Patient: Richards,Irving before attempting this merge.'
      );
      expect(mockPatMerge.mergePatient).not.toHaveBeenCalled();
    });

    it('should name the destination when IT is the side found locked', () => {
      mockLockingService.lockCheck.and.callFake((_globref: string, oid: number) =>
        of(oid === 200 ? { Result: 'Locked', UserName: 'JSMITH' } : notLocked)
      );

      component.mergePatient();

      expect(lastMessageArgs().message).toContain('Patient: Richards,Irv ');
    });

    it('should treat anything other than "Not Locked" as contention, not just "Locked"', () => {
      mockLockingService.lockCheck.and.returnValue(of({ Result: 'Form is Locked', UserName: 'JSMITH' }));

      component.mergePatient();

      expect(lastMessageArgs().message).toContain('To protect against data corruption');
    });

    it('should NOT open the confirm modal when the lock check finds contention', () => {
      mockLockingService.lockCheck.and.returnValue(of({ Result: 'Locked', UserName: 'JSMITH' }));

      component.mergePatient();

      expect(lastMessageArgs().title).not.toBe(CONFIRM_MERGE_HEADER);
    });

    it('should fail OPEN and proceed to the next gate when the check errors', () => {
      mockLockingService.lockCheck.and.returnValue(throwError(() => new Error('boom')));

      component.mergePatient();

      // Falls through to the confirm modal (gate 2's Explorer check also passes, nothing open) rather than
      // leaving the user stuck — the merge endpoint still enforces the real lock server-side at commit.
      expect(lastMessageArgs().title).toBe(CONFIRM_MERGE_HEADER);
      expect(component.checkingMerge()).toBeFalse();
    });
  });

  describe('MERGE — Gate 2: Yes/No when a Patient Explorer pill is open, auto-close on Yes', () => {
    beforeEach(() => {
      pickSource(100);
      pickDestination(200);
      mockBsModalService.show.calls.reset();
    });

    it('should ask, naming the source patient, when the source has an open Explorer pill', () => {
      mockOpenItemsService.cmItemList = {
        OpenItems: [{ componentKey: 'NAV|100', description: 'Patient Explorer', isHidden: false }],
      };

      component.mergePatient();

      expect(lastMessageArgs().title).toBe(MERGE_PATIENT_TITLE);
      expect(lastMessageArgs().message).toBe(
        'You cannot merge patients while the Patient Explorer window for Patient: Richards,Irving is ' +
          'open. Would you like to close it and proceed with the merge?'
      );
      expect(mockPatMerge.mergePatient).not.toHaveBeenCalled();
    });

    it('should ask, naming the destination patient, when the destination has an open Explorer pill', () => {
      mockOpenItemsService.cmItemList = {
        OpenItems: [{ componentKey: 'NAV|200', description: 'Patient Explorer', isHidden: false }],
      };

      component.mergePatient();

      expect(lastMessageArgs().message).toContain('Patient: Richards,Irv is open');
    });

    it('should NOT ask about an Explorer pill open on an unrelated patient', () => {
      mockOpenItemsService.cmItemList = {
        OpenItems: [{ componentKey: 'NAV|999', description: 'Patient Explorer', isHidden: false }],
      };

      component.mergePatient();

      expect(lastMessageArgs().title).toBe(CONFIRM_MERGE_HEADER);
    });

    it('should NOT ask about an Explorer pill the user has already closed (isHidden true)', () => {
      mockOpenItemsService.cmItemList = {
        OpenItems: [{ componentKey: 'NAV|100', description: 'Patient Explorer', isHidden: true }],
      };

      component.mergePatient();

      expect(lastMessageArgs().title).toBe(CONFIRM_MERGE_HEADER);
    });

    it('should proceed straight to the confirm modal when neither gate finds anything', () => {
      component.mergePatient();

      expect(lastMessageArgs().title).toBe(CONFIRM_MERGE_HEADER);
    });

    it('should do nothing when the user answers No', () => {
      mockOpenItemsService.cmItemList = {
        OpenItems: [{ componentKey: 'NAV|100', description: 'Patient Explorer', isHidden: false }],
      };

      component.mergePatient();
      answerConfirmWith(false, 'No');

      expect(mockOpenItemsService.removeItem).not.toHaveBeenCalled();
      expect(mockPatMerge.mergePatient).not.toHaveBeenCalled();
    });

    it('should do nothing when the dialog is dismissed without a value (Escape / backdrop)', () => {
      mockOpenItemsService.cmItemList = {
        OpenItems: [{ componentKey: 'NAV|100', description: 'Patient Explorer', isHidden: false }],
      };

      component.mergePatient();
      answerConfirmWith(false, undefined);

      expect(mockOpenItemsService.removeItem).not.toHaveBeenCalled();
    });

    it('should close the offending pill and call the merge API directly on Yes — skipping the CF-008 confirm', () => {
      mockOpenItemsService.cmItemList = {
        OpenItems: [{ componentKey: 'NAV|100', description: 'Patient Explorer', isHidden: false }],
      };

      component.mergePatient();
      answerConfirmWith(true, 'Yes');

      expect(mockOpenItemsService.removeItem).toHaveBeenCalledWith(0);
      expect(mockOpenItemsService.cmItemList.OpenItems[0].isHidden).toBeTrue();
      expect(mockPatMerge.mergePatient).toHaveBeenCalledWith(100, 200, 0);
      // No CF-008 "Merge these patients?" confirm in between — the Yes/No above already served that role.
      const titles = mockBsModalService.show.calls.allArgs().map((args) => (args[1].initialState as { title: string }).title);
      expect(titles).not.toContain(CONFIRM_MERGE_HEADER);
    });

    it('should ask about the destination pill too when BOTH patients have one open', () => {
      mockOpenItemsService.cmItemList = {
        OpenItems: [
          { componentKey: 'NAV|100', description: 'Patient Explorer', isHidden: false },
          { componentKey: 'NAV|200', description: 'Patient Explorer', isHidden: false },
        ],
      };

      component.mergePatient();
      answerConfirmWith(true, 'Yes');

      // The source pill is closed and merge is not yet called — the destination's own Yes/No is next.
      expect(mockOpenItemsService.cmItemList.OpenItems[0].isHidden).toBeTrue();
      expect(mockPatMerge.mergePatient).not.toHaveBeenCalled();
      expect(lastMessageArgs().message).toContain('Patient: Richards,Irv is open');

      answerConfirmWith(true, 'Yes');

      expect(mockOpenItemsService.cmItemList.OpenItems[1].isHidden).toBeTrue();
      expect(mockPatMerge.mergePatient).toHaveBeenCalledWith(100, 200, 0);
    });
  });

  describe('MERGE — the confirm gate (CF-008) and the write', () => {
    beforeEach(() => {
      pickSource(100);
      pickDestination(200);
      mockBsModalService.show.calls.reset();
    });

    it('should open a confirmation naming the irreversible action and both selected patients', () => {
      component.mergePatient();

      expect(lastMessageArgs().title).toBe(CONFIRM_MERGE_HEADER);
      expect(lastMessageArgs().message).toBe(
        'This permanently combines Richards,Irving into Richards,Irv and cannot be undone.'
      );
      expect(mockPatMerge.mergePatient).not.toHaveBeenCalled();
    });

    it('should fall back to generic wording if a card somehow has no patient name', () => {
      component.sourcePatient.set({ ...component.sourcePatient(), patientName: '' } as never);
      component.destinationPatient.set({ ...component.destinationPatient(), patientName: '' } as never);

      component.mergePatient();

      expect(lastMessageArgs().message).toBe(
        'This permanently combines the duplicate record into the record to keep and cannot be undone.'
      );
    });

    it('should merge only when the answer is formsaved AND the value is exactly "Merge"', () => {
      component.mergePatient();

      answerConfirmWith(true, 'Merge');

      expect(mockPatMerge.mergePatient).toHaveBeenCalledWith(100, 200, 0);
    });

    it('should NOT merge when the dialog is cancelled', () => {
      component.mergePatient();

      answerConfirmWith(false, 'Cancel');

      expect(mockPatMerge.mergePatient).not.toHaveBeenCalled();
    });

    it('should NOT merge when the dialog is dismissed without a value at all (Escape / backdrop)', () => {
      // The failure mode `formsaved` exists to catch: `onHide` fires on every dismissal, so an absent
      // answer must read as cancel and never fall through to the write.
      component.mergePatient();

      answerConfirmWith(false, undefined);

      expect(mockPatMerge.mergePatient).not.toHaveBeenCalled();
    });

    it('should NOT merge when formsaved is true but the value is not "Merge"', () => {
      component.mergePatient();

      answerConfirmWith(true, 'Cancel');

      expect(mockPatMerge.mergePatient).not.toHaveBeenCalled();
    });

    it('should pass the shell-provided accessLogID through to the merge call', () => {
      component.accessLogID = 555;

      component.mergePatient();
      answerConfirmWith(true, 'Merge');

      expect(mockPatMerge.mergePatient).toHaveBeenCalledWith(100, 200, 555);
    });

    it('should clear both selections and toast success, but NOT emit mergeSucceeded from the in-tab button (closeOnSuccess defaults to false)', () => {
      const succeeded = jasmine.createSpy('mergeSucceeded');
      component.mergeSucceeded.subscribe(succeeded);

      component.mergePatient();
      answerConfirmWith(true, 'Merge');

      expect(component.sourcePatientOID()).toBe(0);
      expect(component.sourcePatient()).toBeNull();
      expect(component.destinationPatientOID()).toBe(0);
      expect(component.destinationPatient()).toBeNull();
      expect(mockToastService.genericToast).toHaveBeenCalledWith(MERGE_SUCCEEDED_HEADER, jasmine.any(String), 'success');
      // The pill must NOT close on an ordinary in-tab merge — only the shell's Save Changes path
      // (mergePatient(true)) should ever cause the shell to close/navigate away.
      expect(succeeded).not.toHaveBeenCalled();
      expect(component.canMerge()).toBeFalse();
    });

    it('should emit mergeSucceeded when the shell drives the merge via mergePatient(true)', () => {
      const succeeded = jasmine.createSpy('mergeSucceeded');
      component.mergeSucceeded.subscribe(succeeded);

      component.mergePatient(true);
      answerConfirmWith(true, 'Merge');

      expect(succeeded).toHaveBeenCalled();
    });

    it('should show the server refusal message and keep the selections when Succeeded is false', () => {
      mockPatMerge.mergePatient.and.returnValue(of({ Succeeded: false, Message: 'Patients could not be merged.' }));

      component.mergePatient();
      answerConfirmWith(true, 'Merge');

      expect(component.sourcePatientOID()).toBe(100);
      expect(component.destinationPatientOID()).toBe(200);
      expect(lastMessageArgs().message).toBe('Patients could not be merged.');
    });

    it('should fall back to a generic refusal message when the server sends none', () => {
      mockPatMerge.mergePatient.and.returnValue(of({ Succeeded: false, Message: '' }));

      component.mergePatient();
      answerConfirmWith(true, 'Merge');

      expect(lastMessageArgs().message).toBe('The patients could not be merged.');
    });

    it('should toast and keep the selections when the merge call errors', () => {
      mockPatMerge.mergePatient.and.returnValue(throwError(() => new Error('boom')));

      component.mergePatient();
      answerConfirmWith(true, 'Merge');

      expect(component.merging()).toBeFalse();
      expect(component.sourcePatientOID()).toBe(100);
      expect(mockToastService.ErrorToast).toHaveBeenCalled();
    });

    it('should not re-merge if the shared onHide fires again after the answer was handled', () => {
      // `onHide` is the modal service's, not this dialog's: a later modal anywhere in the shell emits on
      // it too. The handler unsubscribes itself (`take(1)`), and this is what proves it.
      component.mergePatient();

      answerConfirmWith(true, 'Merge');
      mockBsModalService.onHide.next();
      mockBsModalService.onHide.next();

      expect(mockPatMerge.mergePatient).toHaveBeenCalledTimes(1);
    });
  });

  describe('STATE PLUMBING', () => {
    it('currentState() should carry exactly the six persisted fields, with lockHeld/lockMessage always empty', () => {
      pickSource(100);
      pickDestination(200);

      const state = component.currentState();

      expect(Object.keys(state).sort()).toEqual(
        [
          'destinationPatient',
          'destinationPatientOID',
          'lockHeld',
          'lockMessage',
          'sourcePatient',
          'sourcePatientOID',
        ].sort()
      );
      expect(state.sourcePatientOID).toBe(100);
      expect(state.destinationPatientOID).toBe(200);
      expect(state.lockHeld).toBeFalse();
      expect(state.lockMessage).toBe('');
    });

    it('should emit state on every transition', () => {
      const emissions: MergePatientState[] = [];
      component.stateChange.subscribe((s) => emissions.push(s));

      pickSource(100);

      expect(emissions.length).toBeGreaterThan(0);
      expect(emissions[emissions.length - 1].sourcePatientOID).toBe(100);
    });

    it('should apply restored state and echo it back to the shell, without checking anything', () => {
      component.restoredState = {
        sourcePatientOID: 100,
        sourcePatient: sourceInfo as never,
        destinationPatientOID: 200,
        destinationPatient: destinationInfo as never,
        lockHeld: false,
        lockMessage: '',
      };
      const emitted = jasmine.createSpy('stateChange');
      component.stateChange.subscribe(emitted);

      component.ngOnInit();

      expect(component.sourcePatientOID()).toBe(100);
      expect(component.destinationPatientOID()).toBe(200);
      expect(emitted).toHaveBeenCalled();
      expect(mockLockingService.lockCheck).not.toHaveBeenCalled();
      expect(component.canMerge()).toBeTrue();
    });

    it('should coerce a tampered negative source OID to zero', () => {
      component.restoredState = { ...emptyMergePatientState(), sourcePatientOID: -5 };

      component.ngOnInit();

      expect(component.sourcePatientOID()).toBe(0);
    });

    it('should coerce a tampered negative destination OID to zero', () => {
      component.restoredState = { ...emptyMergePatientState(), destinationPatientOID: -5 };

      component.ngOnInit();

      expect(component.destinationPatientOID()).toBe(0);
    });

    it('should never read a restored lockHeld/lockMessage back onto any signal', () => {
      component.restoredState = { ...emptyMergePatientState(), lockHeld: true as never, lockMessage: 'stale' };

      component.ngOnInit();

      expect(component.currentState().lockHeld).toBeFalse();
      expect(component.currentState().lockMessage).toBe('');
    });

    it('should not touch anything when there is no restored state (fresh open)', () => {
      component.ngOnInit();

      expect(component.sourcePatientOID()).toBe(0);
    });
  });

  describe('PATIENT EXPLORER LINK', () => {
    it('should navigate with the given patient OID', () => {
      component.openPatientExplorer(100);

      expect(mockRouter.navigate).toHaveBeenCalledWith(['/pt-explorer/', 'NAV', 100, 0]);
    });

    it('should not navigate for an unresolved (zero) OID', () => {
      component.openPatientExplorer(0);

      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });
  });

  describe('DISPLAY HELPERS — CF-025 blocked demographics, CF-022 truncation tooltip', () => {
    it('isBlocked() should recognise only the exact server sentinel', () => {
      expect(component.isBlocked('<Blocked>')).toBeTrue();
      expect(component.isBlocked('Regular value')).toBeFalse();
      expect(component.isBlocked(null)).toBeFalse();
      expect(component.isBlocked(undefined)).toBeFalse();
    });

    it('cellText() should render nothing for a blocked value, never the literal sentinel', () => {
      expect(component.cellText('<Blocked>')).toBe('');
    });

    it('cellText() should render an em dash for a genuinely empty value', () => {
      expect(component.cellText('')).toBe('—');
      expect(component.cellText(null)).toBe('—');
    });

    it('cellText() should pass an ordinary value through untouched', () => {
      expect(component.cellText('123-45-6789')).toBe('123-45-6789');
    });

    it('cellTooltip() should read "Private" for a blocked value, never the literal sentinel', () => {
      expect(component.cellTooltip('<Blocked>')).toBe('Private');
    });

    it('cellTooltip() should read blank for a genuinely empty value', () => {
      expect(component.cellTooltip('')).toBe('');
      expect(component.cellTooltip(null)).toBe('');
    });

    it('cellTooltip() should carry the full value for a truncation candidate', () => {
      expect(component.cellTooltip('A very long demographic value')).toBe('A very long demographic value');
    });

    it('trackItem() should key on index and prompt, stable across a reload of the same row', () => {
      const key1 = component.trackItem(0, { prompt: 'SSN' });
      const key2 = component.trackItem(0, { prompt: 'SSN' });

      expect(key1).toBe(key2);
      expect(component.trackItem(1, { prompt: 'SSN' })).not.toBe(key1);
    });

    it('trackItem() should tolerate a row with no prompt', () => {
      expect(component.trackItem(2, { prompt: undefined as never })).toBe('2-');
    });
  });

  describe('clearPatients', () => {
    it('should do nothing when isInquiry is true', () => {
      component.isInquiry = true;
      component.sourcePatientOID.set(100);

      component.clearPatients();

      expect(component.sourcePatientOID()).toBe(100);
    });

    it('should show a confirmation modal and NOT reset until answered', () => {
      component.sourcePatientOID.set(100);

      component.clearPatients();

      expect(mockBsModalService.show).toHaveBeenCalled();
      expect(component.sourcePatientOID()).toBe(100);
    });

    it('should reset both cards to the empty state when the user confirms Yes', () => {
      component.sourcePatientOID.set(100);
      component.destinationPatientOID.set(200);

      component.clearPatients();
      answerConfirmWith(true, 'Yes');

      expect(component.sourcePatientOID()).toBe(0);
      expect(component.destinationPatientOID()).toBe(0);
      expect(component.sourcePatient()).toBeNull();
      expect(component.destinationPatient()).toBeNull();
    });

    it('should NOT reset when the user answers No', () => {
      component.sourcePatientOID.set(100);

      component.clearPatients();
      answerConfirmWith(true, 'No');

      expect(component.sourcePatientOID()).toBe(100);
    });

    it('should reset the source card alone when only source was picked', () => {
      component.sourcePatientOID.set(100);

      component.clearPatients();
      answerConfirmWith(true, 'Yes');

      expect(component.sourcePatientOID()).toBe(0);
      expect(component.destinationPatientOID()).toBe(0);
    });

    it('should emit stateChange once confirmed', () => {
      const emissions: unknown[] = [];
      component.stateChange.subscribe((state) => emissions.push(state));
      component.sourcePatientOID.set(100);

      component.clearPatients();
      answerConfirmWith(true, 'Yes');

      expect(emissions.length).toBe(1);
    });
  });
});
