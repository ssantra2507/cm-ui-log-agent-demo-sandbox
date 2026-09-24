import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';

import { PatMergeInfo } from 'projects/cm-midas-api';
import { PatientLookupDetails } from 'src/cm-model/patient';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { PatMergeDataService } from 'src/cm-services/system-management/pat-merge.service';

import { MergePatientState } from '../../models/patient-data-management-tab';
import { emptyMergePatientState, MergePatientTabComponent } from './merge-patient-tab.component';
import {
  CONFIRM_MERGE_HEADER,
  CONFIRM_MERGE_MESSAGE,
  LOCK_CONTENTION_PREFIX,
  MERGE_PATIENT_TITLE,
  MERGE_RECONCILE_HEADER,
  MERGE_SUCCEEDED_HEADER,
  NO_DESTINATION_SELECTED_MESSAGE,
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
 * The emphasis is the behaviour that cannot be seen by reading the template: the source-before-
 * destination enable chain (repeated as a guard inside the handler, not trusted to the template's
 * `[disabled]` binding alone), the automatic lock-acquire once both cards resolve, the CF-024 refusal
 * messages for every failed precondition, the CF-008 cancel-sentinel confirm gate before the irreversible
 * write, and the no-PHI shape of the persisted state.
 */
describe('MergePatientTabComponent', () => {
  let component: MergePatientTabComponent;
  let fixture: ComponentFixture<MergePatientTabComponent>;

  const mockRouter = { navigate: jasmine.createSpy('navigate') };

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
    acquireLock: jasmine.createSpy('acquireLock').and.returnValue(of({ Locked: true, Message: '' })),
    mergePatient: jasmine.createSpy('mergePatient').and.returnValue(of({ Succeeded: true, Message: '' })),
    releaseLock: jasmine.createSpy('releaseLock').and.returnValue(of(true)),
  };

  let patientLookupDetails: BehaviorSubject<PatientLookupDetails | null>;
  const mockPatientService = {
    get patientLookupDetails() {
      return patientLookupDetails;
    },
  };

  const mockToastService = {
    ErrorToast: jasmine.createSpy('ErrorToast'),
    genericToast: jasmine.createSpy('genericToast'),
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

    Object.values(mockPatMerge).forEach((spy) => (spy as jasmine.Spy).calls.reset());
    mockPatMerge.getPatient.and.callFake((oid: number) => of(oid === 200 ? destinationInfo : sourceInfo));
    mockPatMerge.acquireLock.and.returnValue(of({ Locked: true, Message: '' }));
    mockPatMerge.mergePatient.and.returnValue(of({ Succeeded: true, Message: '' }));
    mockPatMerge.releaseLock.and.returnValue(of(true));

    mockToastService.ErrorToast.calls.reset();
    mockToastService.genericToast.calls.reset();
    mockRouter.navigate.calls.reset();

    mockBsModalService.onHide = new Subject<void>();
    mockBsModalService.show.calls.reset();
    mockBsModalService.show.and.returnValue({ content: {} as { formsaved?: boolean; value?: string } });

    await TestBed.configureTestingModule({
      imports: [MergePatientTabComponent],
      providers: [
        { provide: Router, useValue: mockRouter },
        { provide: PatMergeDataService, useValue: mockPatMerge },
        { provide: PatientService, useValue: mockPatientService },
        { provide: ToastNotificationService, useValue: mockToastService },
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
      expect(component.lockHeld()).toBeFalse();
      expect(component.lockMessage()).toBe('');
      expect(component.merging()).toBeFalse();
      expect(component.loadingCard()).toBeFalse();
      expect(component.acquiringLock()).toBeFalse();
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

    it('should set the source OID and load its card from the server', () => {
      pickSource();

      expect(component.sourcePatientOID()).toBe(100);
      expect(mockPatMerge.getPatient).toHaveBeenCalledWith(100);
      expect(component.sourcePatient()).toEqual({
        patientOID: 100,
        patientName: 'Richards,Irving',
        facilityName: 'Midas Medical Center',
        dob: '1/1/1950',
        mrn: 'MRN-1',
        items: [{ prompt: 'SSN', value: '123-45-6789' }],
      });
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

    it('should release the lock held on the old pair before applying a re-pick', () => {
      pickSource(100);
      pickDestination(200);
      expect(component.lockHeld()).toBeTrue();
      mockPatMerge.releaseLock.calls.reset();

      pickSource(300, 'Other,Patient');

      // The destination side is untouched, so 300/200 is immediately another valid, distinct pair and the
      // lock is re-acquired for IT — `lockHeld` ends up true again, which is why this asserts the release
      // call itself (the old pair's lock) rather than the flag settling on false.
      expect(mockPatMerge.releaseLock).toHaveBeenCalled();
      expect(mockPatMerge.acquireLock).toHaveBeenCalledWith(300, 200);
      expect(component.sourcePatientOID()).toBe(300);
    });
  });

  describe('DESTINATION PICK — Record to keep, gated on the source being picked first', () => {
    it('should NOT open the lookup at all while no source patient is picked (CF-024 handler guard)', () => {
      component.openDestinationPatientLookup();

      expect(mockBsModalService.show).not.toHaveBeenCalled();
    });

    it('should not open the lookup on a read-only tab even with a source already picked', () => {
      pickSource();
      component.isInquiry = true;
      mockBsModalService.show.calls.reset();

      component.openDestinationPatientLookup();

      expect(mockBsModalService.show).not.toHaveBeenCalled();
    });

    it('should set the destination OID and load its card once the source exists', () => {
      pickSource();

      pickDestination();

      expect(component.destinationPatientOID()).toBe(200);
      expect(mockPatMerge.getPatient).toHaveBeenCalledWith(200);
      expect(component.destinationPatient()?.patientName).toBe('Richards,Irv');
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
        mrn: 'MRN-1',
        items: [],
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

    it('should toast and leave no card when the server read fails', () => {
      mockPatMerge.getPatient.and.returnValue(throwError(() => new Error('boom')));

      pickSource();

      expect(component.sourcePatient()).toBeNull();
      expect(component.loadingCard()).toBeFalse();
      expect(mockToastService.ErrorToast).toHaveBeenCalled();
    });

    it('should NOT attempt the lock when the just-loaded side errors out', () => {
      pickSource(100);
      mockPatMerge.getPatient.and.returnValue(throwError(() => new Error('boom')));
      mockPatMerge.acquireLock.calls.reset();

      component.openDestinationPatientLookup();
      emitLookupResult({ OID: 200, Name: 'Richards,Irv' });

      expect(mockPatMerge.acquireLock).not.toHaveBeenCalled();
    });
  });

  describe('LOCK ACQUISITION — automatic once both cards resolve', () => {
    it('should take the lock as soon as a valid, distinct pair is loaded', () => {
      pickSource(100);
      pickDestination(200);

      expect(mockPatMerge.acquireLock).toHaveBeenCalledWith(100, 200);
      expect(component.lockHeld()).toBeTrue();
      expect(component.lockMessage()).toBe('');
      expect(component.canMerge()).toBeTrue();
    });

    it('should NOT attempt the lock after only the source resolves', () => {
      pickSource();

      expect(mockPatMerge.acquireLock).not.toHaveBeenCalled();
    });

    it('should surface contention on the banner and via a modal, and force the panel read-only', () => {
      mockPatMerge.acquireLock.and.returnValue(
        of({ Locked: false, Message: 'JSMITH has this patient locked.' })
      );

      pickSource(100);
      pickDestination(200);

      expect(component.lockHeld()).toBeFalse();
      expect(component.lockMessage()).toBe('JSMITH has this patient locked.');
      expect(component.lockBanner()).toBe(`${LOCK_CONTENTION_PREFIX} JSMITH has this patient locked.`);
      expect(component.isPanelInquiry()).toBeTrue();
      expect(component.canMerge()).toBeFalse();
      expect(lastMessageArgs().title).toBe(`${MERGE_PATIENT_TITLE} is locked`);
    });

    it('should default the contention message to empty when the server omits it', () => {
      mockPatMerge.acquireLock.and.returnValue(of({ Locked: false }));

      pickSource(100);
      pickDestination(200);

      // A falsy `Message` must default to '', never surface as a contention modal titled with
      // `undefined`, and never leave `lockMessage` itself `undefined`.
      expect(component.lockMessage()).toBe('');
      expect(component.lockBanner()).toBe('');
      expect(lastMessageArgs().title).not.toBe(`${MERGE_PATIENT_TITLE} is locked`);
    });

    it('should branch on `Locked`, not on an empty `Message` (CF-008)', () => {
      // A falsy Message with Locked: true must read as success, never as contention.
      mockPatMerge.acquireLock.and.returnValue(of({ Locked: true, Message: '' }));

      pickSource(100);
      pickDestination(200);

      expect(component.lockHeld()).toBeTrue();
      expect(component.lockMessage()).toBe('');
    });

    it('should fail closed and toast when the lock request errors', () => {
      mockPatMerge.acquireLock.and.returnValue(throwError(() => new Error('boom')));

      pickSource(100);
      pickDestination(200);

      expect(component.lockHeld()).toBeFalse();
      expect(component.acquiringLock()).toBeFalse();
      expect(mockToastService.ErrorToast).toHaveBeenCalled();
    });

    it('should never contact the server for the lock on a read-only restore, even with a valid pair', () => {
      component.isInquiry = true;
      component.restoredState = {
        sourcePatientOID: 100,
        sourcePatient: null,
        destinationPatientOID: 200,
        destinationPatient: null,
        lockHeld: true,
        lockMessage: '',
      };

      component.ngOnInit();

      expect(mockPatMerge.acquireLock).not.toHaveBeenCalled();
    });

    it('retryLock() should re-attempt the lock on the current pair', () => {
      mockPatMerge.acquireLock.and.returnValue(
        of({ Locked: false, Message: 'JSMITH has this patient locked.' })
      );
      pickSource(100);
      pickDestination(200);
      mockPatMerge.acquireLock.calls.reset();
      mockPatMerge.acquireLock.and.returnValue(of({ Locked: true, Message: '' }));

      component.retryLock();

      expect(mockPatMerge.acquireLock).toHaveBeenCalledWith(100, 200);
      expect(component.lockHeld()).toBeTrue();
    });

    it('retryLock() should explain rather than silently no-op without a valid pair', () => {
      component.retryLock();

      expect(lastMessageArgs().message).toBe(NO_SOURCE_SELECTED_MESSAGE);
      expect(mockPatMerge.acquireLock).not.toHaveBeenCalled();
    });

    it('retryLock() should never contact the server on a read-only tab, even with a valid pair', () => {
      pickSource(100);
      pickDestination(200);
      component.isInquiry = true;
      mockPatMerge.acquireLock.calls.reset();

      component.retryLock();

      expect(mockPatMerge.acquireLock).not.toHaveBeenCalled();
    });
  });

  describe('MERGE — precondition messages when canMerge() is false (CF-024)', () => {
    it('should explain a missing source', () => {
      component.mergePatient();

      expect(lastMessageArgs().message).toBe(NO_SOURCE_SELECTED_MESSAGE);
      expect(mockPatMerge.mergePatient).not.toHaveBeenCalled();
    });

    it('should explain a missing destination', () => {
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

    it('should re-show the lock contention modal rather than a generic message', () => {
      mockPatMerge.acquireLock.and.returnValue(
        of({ Locked: false, Message: 'JSMITH has this patient locked.' })
      );
      pickSource(100);
      pickDestination(200);
      mockBsModalService.show.calls.reset();

      component.mergePatient();

      expect(lastMessageArgs().title).toBe(`${MERGE_PATIENT_TITLE} is locked`);
    });

    it('should not open the confirm modal at all when blocked', () => {
      component.mergePatient();

      expect(lastMessageArgs().title).not.toBe(CONFIRM_MERGE_HEADER);
    });

    it('should raise no message at all when blocked only by an in-flight operation', () => {
      // A valid, locked pair with `merging()` true fails `canMerge()` but matches none of
      // `explainWhyMergeIsBlocked`'s named preconditions — the fall-through-with-no-action branch.
      pickSource(100);
      pickDestination(200);
      mockBsModalService.show.calls.reset();
      component.merging.set(true);

      component.mergePatient();

      expect(mockBsModalService.show).not.toHaveBeenCalled();
      expect(mockPatMerge.mergePatient).not.toHaveBeenCalled();
    });
  });

  describe('MERGE — the confirm gate (CF-008) and the write', () => {
    beforeEach(() => {
      pickSource(100);
      pickDestination(200);
      mockBsModalService.show.calls.reset();
    });

    it('should open a confirmation naming the irreversible action before doing anything', () => {
      component.mergePatient();

      expect(lastMessageArgs().title).toBe(CONFIRM_MERGE_HEADER);
      expect(lastMessageArgs().message).toBe(CONFIRM_MERGE_MESSAGE);
      expect(mockPatMerge.mergePatient).not.toHaveBeenCalled();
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

    it('should clear both selections, the lock, toast success, and raise the D-10 reconciliation notice', () => {
      const succeeded = jasmine.createSpy('mergeSucceeded');
      component.mergeSucceeded.subscribe(succeeded);

      component.mergePatient();
      answerConfirmWith(true, 'Merge');

      expect(component.sourcePatientOID()).toBe(0);
      expect(component.sourcePatient()).toBeNull();
      expect(component.destinationPatientOID()).toBe(0);
      expect(component.destinationPatient()).toBeNull();
      expect(component.lockHeld()).toBeFalse();
      expect(mockToastService.genericToast).toHaveBeenCalledWith(MERGE_SUCCEEDED_HEADER, jasmine.any(String), 'success');
      expect(lastMessageArgs().title).toBe(MERGE_RECONCILE_HEADER);
      expect(succeeded).toHaveBeenCalled();
    });

    it('should NOT call releaseLock on a successful merge — the server already released it', () => {
      mockPatMerge.releaseLock.calls.reset();

      component.mergePatient();
      answerConfirmWith(true, 'Merge');

      expect(mockPatMerge.releaseLock).not.toHaveBeenCalled();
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
    it('currentState() should carry exactly the six persisted fields', () => {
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
      expect(state.lockHeld).toBeTrue();
    });

    it('should emit state on every transition', () => {
      const emissions: MergePatientState[] = [];
      component.stateChange.subscribe((s) => emissions.push(s));

      pickSource(100);

      expect(emissions.length).toBeGreaterThan(0);
      expect(emissions[emissions.length - 1].sourcePatientOID).toBe(100);
    });

    it('should apply restored state, echo it back to the shell, and re-acquire the lock for a valid pair', () => {
      component.restoredState = {
        sourcePatientOID: 100,
        sourcePatient: sourceInfo as never,
        destinationPatientOID: 200,
        destinationPatient: destinationInfo as never,
        lockHeld: true,
        lockMessage: '',
      };
      const emitted = jasmine.createSpy('stateChange');
      component.stateChange.subscribe(emitted);

      component.ngOnInit();

      expect(component.sourcePatientOID()).toBe(100);
      expect(component.destinationPatientOID()).toBe(200);
      expect(emitted).toHaveBeenCalled();
      // A restored pill's `lockHeld: true` is not trusted — the session that took it may be gone, so the
      // lock is re-attempted rather than assumed.
      expect(mockPatMerge.acquireLock).toHaveBeenCalledWith(100, 200);
    });

    it('should NOT re-acquire the lock on restore without a valid, distinct pair', () => {
      component.restoredState = { ...emptyMergePatientState(), sourcePatientOID: 100 };

      component.ngOnInit();

      expect(mockPatMerge.acquireLock).not.toHaveBeenCalled();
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

    it('should coerce a tampered non-boolean lockHeld to a boolean', () => {
      component.restoredState = { ...emptyMergePatientState(), lockHeld: 'yes' as never };

      component.ngOnInit();

      expect(component.lockHeld()).toBeTrue();
    });

    it('should not touch anything when there is no restored state (fresh open)', () => {
      component.ngOnInit();

      expect(component.sourcePatientOID()).toBe(0);
      expect(mockPatMerge.acquireLock).not.toHaveBeenCalled();
    });
  });

  describe('LOCK RELEASE', () => {
    it('should release on destroy when the flag is held', () => {
      component.lockHeld.set(true);

      component.ngOnDestroy();

      expect(mockPatMerge.releaseLock).toHaveBeenCalled();
      expect(component.lockHeld()).toBeFalse();
    });

    it('should not call the server when no lock was ever taken', () => {
      component.ngOnDestroy();

      expect(mockPatMerge.releaseLock).not.toHaveBeenCalled();
    });

    it('should clear the lock message locally alongside the flag', () => {
      component.lockHeld.set(true);
      component.lockMessage.set('stale contention text');

      component.ngOnDestroy();

      expect(component.lockMessage()).toBe('');
    });

    it('releaseCurrentLock() is safe to call repeatedly (every exit path calls it unconditionally)', () => {
      component.lockHeld.set(true);

      component.releaseCurrentLock();
      component.releaseCurrentLock();

      expect(mockPatMerge.releaseLock).toHaveBeenCalledTimes(1);
    });

    it('should not throw when the release call itself errors — it is fire-and-forget', () => {
      mockPatMerge.releaseLock.and.returnValue(throwError(() => new Error('boom')));
      component.lockHeld.set(true);

      expect(() => component.releaseCurrentLock()).not.toThrow();
      expect(component.lockHeld()).toBeFalse();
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
});
