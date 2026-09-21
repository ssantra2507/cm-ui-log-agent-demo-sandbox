import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TooltipDirective } from 'ngx-bootstrap/tooltip';
import { BehaviorSubject, defer, of, Subject, throwError } from 'rxjs';

import { AccessLogAction, MidasFunctions } from 'projects/cm-midas-api';
import { EncMove } from 'projects/cm-midas-api/model/encMove';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { PatientLookupDetails } from 'src/cm-model/patient';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { EncMoveDataService } from 'src/cm-services/system-management/enc-move.service';

import { MoveEncounterRow, MoveEncounterState } from '../../models/patient-data-management-tab';
import { emptyMoveEncounterState, MoveEncounterTabComponent } from './move-encounter-tab.component';
import {
  LOCK_CONTENTION_PREFIX,
  MOVE_ENCOUNTER_TITLE,
  MOVE_SUCCEEDED_MESSAGE,
  NO_DESTINATION_SELECTED_MESSAGE,
  NO_ENCOUNTER_SELECTED_MESSAGE,
  SAME_PATIENT_MESSAGE,
} from './move-encounter.constants';

describe('MoveEncounterTabComponent', () => {
  let component: MoveEncounterTabComponent;
  let fixture: ComponentFixture<MoveEncounterTabComponent>;

  const mockRouter = { navigate: jasmine.createSpy('navigate') };

  const mockEncMove = {
    getEncounter: jasmine.createSpy('getEncounter').and.returnValue(of({} as EncMove)),
    getDestinationPatient: jasmine.createSpy('getDestinationPatient').and.returnValue(of({} as EncMove)),
    moveEncounter: jasmine.createSpy('moveEncounter').and.returnValue(of({ Succeeded: true, Message: '' })),
    releaseLock: jasmine.createSpy('releaseLock').and.returnValue(of(true)),
  };

  let patientLookupDetails: BehaviorSubject<PatientLookupDetails | null>;
  const mockPatientService = {
    get patientLookupDetails() {
      return patientLookupDetails;
    },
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

  function lastMessageArgs(): { title: string; message: string; icon: unknown; responseButtons: unknown } {
    const call = mockBsModalService.show.calls.mostRecent();
    return call.args[1].initialState;
  }

  const sourceRow: MoveEncounterRow = {
    OID: 10,
    StartDate: '6/16/2010',
    EndDate: '6/18/2010',
    EncounterType: 'I',
    FacilityName: 'Midas Medical Center',
    Diagnosis: 'Delayed delivery',
    AdmittingPhys: 'Young,Marcus',
    AttendingPhys: '',
  };

  function selectSourcePatientDetails(overrides: Partial<PatientLookupDetails> = {}): PatientLookupDetails {
    return {
      OID: 100,
      Name: 'Richards,Irving',
      BirthDate: '12/2/1971',
      IDNumber1: '557-11-8580',
      Encounters: [sourceRow],
      ...overrides,
    } as PatientLookupDetails;
  }

  beforeEach(async () => {
    patientLookupDetails = new BehaviorSubject<PatientLookupDetails | null>(null);

    Object.values(mockEncMove).forEach((spy) => (spy as jasmine.Spy).calls.reset());
    mockEncMove.getEncounter.and.returnValue(of({} as EncMove));
    mockEncMove.getDestinationPatient.and.returnValue(of({} as EncMove));
    mockEncMove.moveEncounter.and.returnValue(of({ Succeeded: true, Message: '' }));
    mockEncMove.releaseLock.and.returnValue(of(true));

    mockAccessLogService.setAccessLogAction.calls.reset();
    mockAccessLogService.setAccessLogAction.and.returnValue({ Action: AccessLogAction.Modify } as any);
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
      imports: [MoveEncounterTabComponent],
      providers: [
        { provide: Router, useValue: mockRouter },
        { provide: EncMoveDataService, useValue: mockEncMove },
        { provide: PatientService, useValue: mockPatientService },
        { provide: AccessLogService, useValue: mockAccessLogService },
        { provide: AuthenticationService, useValue: mockAuthenticationService },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: BsModalService, useValue: mockBsModalService },
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(MoveEncounterTabComponent);
    component = fixture.componentInstance;
  });

  it('should be created', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should default every signal to the empty state', () => {
      expect(component.sourcePatientOID()).toBe(0);
      expect(component.sourcePatientLabel()).toBe('');
      expect(component.sourcePatientDOB()).toBe('');
      expect(component.sourcePatientMRN()).toBe('');
      expect(component.encounters()).toEqual([]);
      expect(component.selectedEncounterOID()).toBe(0);
      expect(component.encounter()).toBeNull();
      expect(component.lockId()).toBe(0);
      expect(component.lockMessage()).toBe('');
      expect(component.destinationPatientOID()).toBe(0);
      expect(component.panelOpen()).toBeFalse();
      expect(component.moving()).toBeFalse();
      expect(component.loadingEncounter()).toBeFalse();
    });

    it('should default restoredState to null', () => {
      expect(component.restoredState).toBeNull();
    });

    it('emptyMoveEncounterState() should return the fully-zeroed shape', () => {
      expect(emptyMoveEncounterState()).toEqual({
        sourcePatientOID: 0,
        sourcePatientLabel: '',
        sourcePatientDOB: '',
        sourcePatientMRN: '',
        encounters: [],
        selectedEncounterOID: 0,
        encounter: null,
        lockId: 0,
        lockMessage: '',
        destinationPatientOID: 0,
        destinationPatientLabel: '',
        destinationPatientDOB: '',
        destinationPatientMRN: '',
        panelOpen: false,
      });
    });
  });

  describe('COMPUTED SIGNALS', () => {
    describe('isPanelInquiry', () => {
      // `!!this.lockMessage() || !!this.isInquiry` — both sides of the `||`, and both false.
      it('should be false when there is no lock contention and isInquiry is falsy', () => {
        component.lockMessage.set('');
        component.isInquiry = false;
        expect(component.isPanelInquiry()).toBeFalse();
      });

      it('should be true when lockMessage is set, regardless of isInquiry', () => {
        component.lockMessage.set('Locked by another session.');
        component.isInquiry = false;
        expect(component.isPanelInquiry()).toBeTrue();
      });

      it('should be true when isInquiry is true, regardless of lockMessage', () => {
        component.lockMessage.set('');
        component.isInquiry = true;
        expect(component.isPanelInquiry()).toBeTrue();
      });

      it('should be true when both lockMessage and isInquiry are set', () => {
        component.lockMessage.set('Locked.');
        component.isInquiry = true;
        expect(component.isPanelInquiry()).toBeTrue();
      });
    });

    describe('lockBanner', () => {
      it('should be empty when lockMessage is empty', () => {
        component.lockMessage.set('');
        expect(component.lockBanner()).toBe('');
      });

      it('should prefix the lock message with LOCK_CONTENTION_PREFIX when set', () => {
        component.lockMessage.set('Record currently being processed by Nijin NT.');
        expect(component.lockBanner()).toBe(`${LOCK_CONTENTION_PREFIX} Record currently being processed by Nijin NT.`);
      });
    });

    describe('canMove', () => {
      function setAllTrue(): void {
        component.lockMessage.set('');
        component.isInquiry = false;
        component.moving.set(false);
        component.selectedEncounterOID.set(1);
        component.lockId.set(99);
        component.destinationPatientOID.set(2);
        component.sourcePatientOID.set(1);
      }

      it('should be true when every condition is satisfied', () => {
        setAllTrue();
        expect(component.canMove()).toBeTrue();
      });

      it('should be false when the panel is in inquiry mode', () => {
        setAllTrue();
        component.lockMessage.set('Locked.');
        expect(component.canMove()).toBeFalse();
      });

      it('should be false while a move is already in flight', () => {
        setAllTrue();
        component.moving.set(true);
        expect(component.canMove()).toBeFalse();
      });

      it('should be false when no encounter is selected', () => {
        setAllTrue();
        component.selectedEncounterOID.set(0);
        expect(component.canMove()).toBeFalse();
      });

      it('should be false when no lock is held (CF-024)', () => {
        setAllTrue();
        component.lockId.set(0);
        expect(component.canMove()).toBeFalse();
      });

      it('should be false when no destination patient is selected', () => {
        setAllTrue();
        component.destinationPatientOID.set(0);
        expect(component.canMove()).toBeFalse();
      });

      it('should be false when the destination equals the source patient', () => {
        setAllTrue();
        component.destinationPatientOID.set(1);
        component.sourcePatientOID.set(1);
        expect(component.canMove()).toBeFalse();
      });
    });

    describe('sourceSummary', () => {
      it('should be null when no row matches selectedEncounterOID', () => {
        component.encounters.set([sourceRow]);
        component.selectedEncounterOID.set(999);
        expect(component.sourceSummary()).toBeNull();
      });

      it('should build date / type-and-facility / diagnosis from the matching row', () => {
        component.encounters.set([sourceRow]);
        component.selectedEncounterOID.set(sourceRow.OID);

        expect(component.sourceSummary()).toEqual({
          date: '6/16/2010',
          typeAndFacility: 'I · Midas Medical Center',
          diagnosis: 'Delayed delivery',
          diagnosisBlocked: false,
        });
      });

      it('should fall back to an em dash when date is empty', () => {
        component.encounters.set([{ ...sourceRow, StartDate: '' }]);
        component.selectedEncounterOID.set(sourceRow.OID);

        expect(component.sourceSummary()?.date).toBe('—');
      });

      // No placeholder for diagnosis: the confirmed design only renders that line at all when a real
      // diagnosis exists (`PatientDataManagementPage.tsx`'s panel-encounter block) — an empty encounter
      // must produce an empty string the sidebar's own `@if` can hide, not a dash it would show.
      it('should leave diagnosis as an empty string, not an em dash, when there is none', () => {
        component.encounters.set([{ ...sourceRow, Diagnosis: '' }]);
        component.selectedEncounterOID.set(sourceRow.OID);

        expect(component.sourceSummary()?.diagnosis).toBe('');
        expect(component.sourceSummary()?.diagnosisBlocked).toBeFalse();
      });

      // The sentinel must never reach the screen, but the line still has to render — the lock glyph is
      // all that is left of it, and the sidebar keeps the line on this flag, not on the emptied text.
      it('should empty a blocked diagnosis and flag it, so the panel shows the lock and not the sentinel', () => {
        component.encounters.set([{ ...sourceRow, Diagnosis: '<Blocked>' }]);
        component.selectedEncounterOID.set(sourceRow.OID);

        expect(component.sourceSummary()?.diagnosis).toBe('');
        expect(component.sourceSummary()?.diagnosisBlocked).toBeTrue();
      });

      it('should join type and facility with only the parts that are present', () => {
        component.encounters.set([{ ...sourceRow, EncounterType: '', FacilityName: 'Midas Medical Center' }]);
        component.selectedEncounterOID.set(sourceRow.OID);

        expect(component.sourceSummary()?.typeAndFacility).toBe('Midas Medical Center');
      });

      it('should prefer the full EncType name from encounter() over the row\'s raw code', () => {
        component.encounters.set([sourceRow]);
        component.selectedEncounterOID.set(sourceRow.OID);
        component.encounter.set({ EncType: { Code: 'I', Name: 'Inpatient' } } as EncMove);

        expect(component.sourceSummary()?.typeAndFacility).toBe('Inpatient · Midas Medical Center');
      });

      it('should fall back to the row\'s own value when encounter() has no EncType name', () => {
        component.encounters.set([sourceRow]);
        component.selectedEncounterOID.set(sourceRow.OID);
        component.encounter.set({ EncType: {} } as EncMove);

        expect(component.sourceSummary()?.typeAndFacility).toBe('I · Midas Medical Center');
      });
    });
  });

  describe('ngOnInit', () => {
    // Branch: no restoredState — signals stay at their defaults.
    it('should NOT apply any state when restoredState is null', () => {
      component.restoredState = null;
      component.ngOnInit();
      expect(component.sourcePatientOID()).toBe(0);
    });

    // Branch: restoredState present — applyState (private) runs via the public ngOnInit entry point.
    it('should apply restoredState onto the signals', () => {
      const state: MoveEncounterState = {
        sourcePatientOID: 100,
        sourcePatientLabel: 'Richards,Irving',
        sourcePatientDOB: '12/2/1971',
        sourcePatientMRN: '557-11-8580',
        encounters: [sourceRow],
        selectedEncounterOID: 10,
        encounter: { LockID: 5, LockMessage: '' } as EncMove,
        lockId: 5,
        lockMessage: '',
        destinationPatientOID: 200,
        destinationPatientLabel: 'Dee,Laura',
        destinationPatientDOB: '5/13/1958',
        destinationPatientMRN: '365-44-8699',
        panelOpen: true,
      };
      component.restoredState = state;

      component.ngOnInit();

      expect(component.sourcePatientOID()).toBe(100);
      expect(component.sourcePatientLabel()).toBe('Richards,Irving');
      expect(component.encounters()).toEqual([sourceRow]);
      expect(component.selectedEncounterOID()).toBe(10);
      expect(component.lockId()).toBe(5);
      expect(component.destinationPatientOID()).toBe(200);
      expect(component.panelOpen()).toBeTrue();
    });

    // applyState's defensive coercion: a tampered/non-positive lockId must never survive the restore.
    it('should coerce a non-positive restored lockId to 0', () => {
      component.restoredState = { ...emptyMoveEncounterState(), lockId: -5 };
      component.ngOnInit();
      expect(component.lockId()).toBe(0);
    });

    // applyState's defensive coercion: a non-array restored `encounters` must never reach the table.
    it('should coerce a non-array restored encounters list to an empty array', () => {
      component.restoredState = { ...emptyMoveEncounterState(), encounters: 'not-an-array' as any };
      component.ngOnInit();
      expect(component.encounters()).toEqual([]);
    });
  });

  describe('openSourcePatientLookup / applySourcePatient', () => {
    it('should show the patient-lookup modal', () => {
      component.openSourcePatientLookup();
      expect(mockBsModalService.show).toHaveBeenCalled();
    });

    it('should apply the picked patient and its encounters when the lookup emits a selection', () => {
      component.openSourcePatientLookup();

      patientLookupDetails.next(selectSourcePatientDetails());

      expect(component.sourcePatientOID()).toBe(100);
      expect(component.sourcePatientLabel()).toBe('Richards,Irving');
      expect(component.sourcePatientDOB()).toBe('12/2/1971');
      expect(component.sourcePatientMRN()).toBe('557-11-8580');
      expect(component.encounters()).toEqual([sourceRow]);
    });

    it('should reset the encounter/destination selection and keep the panel closed on a new source pick', () => {
      component.selectedEncounterOID.set(10);
      component.destinationPatientOID.set(200);
      component.panelOpen.set(true);

      component.openSourcePatientLookup();
      patientLookupDetails.next(selectSourcePatientDetails());

      expect(component.selectedEncounterOID()).toBe(0);
      expect(component.destinationPatientOID()).toBe(0);
      expect(component.panelOpen()).toBeFalse();
    });

    it('should release a previously held lock when a new source patient is picked', () => {
      component.lockId.set(77);

      component.openSourcePatientLookup();
      patientLookupDetails.next(selectSourcePatientDetails());

      expect(mockEncMove.releaseLock).toHaveBeenCalledWith(77);
      expect(component.lockId()).toBe(0);
    });

    it('should emit stateChange with the applied source patient', () => {
      const emissions: MoveEncounterState[] = [];
      component.stateChange.subscribe((state) => emissions.push(state));

      component.openSourcePatientLookup();
      patientLookupDetails.next(selectSourcePatientDetails());

      expect(emissions.length).toBe(1);
      expect(emissions[0].sourcePatientOID).toBe(100);
    });

    // Defensive mapping: a missing OID/StartDate/etc. on an encounter row must not become `undefined`.
    it('should default missing encounter row fields to empty/0', () => {
      component.openSourcePatientLookup();
      patientLookupDetails.next(selectSourcePatientDetails({ Encounters: [{} as any] }));

      expect(component.encounters()).toEqual([
        { OID: 0, StartDate: '', EndDate: '', EncounterType: '', FacilityName: '', Diagnosis: '', AdmittingPhys: '', AttendingPhys: '' },
      ]);
    });
  });

  describe('openPatientExplorer', () => {
    // Guard: no source patient selected — must never navigate with a 0 OID.
    it('should NOT navigate when no source patient is selected', () => {
      component.sourcePatientOID.set(0);
      component.openPatientExplorer();
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });

    it('should navigate to the Patient Explorer route with the source patient OID and encounter 0', () => {
      component.sourcePatientOID.set(100);
      component.openPatientExplorer();
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/pt-explorer/', 'NAV', 100, 0]);
    });
  });

  describe('openDestinationPatientLookup / applyDestinationPatient', () => {
    // Guard: the panel is locked/read-only — the destination picker must not open at all.
    it('should NOT open the modal when isPanelInquiry is true', () => {
      component.lockMessage.set('Locked.');
      component.openDestinationPatientLookup();
      expect(mockBsModalService.show).not.toHaveBeenCalled();
    });

    it('should show the modal when the panel is not in inquiry mode', () => {
      component.openDestinationPatientLookup();
      expect(mockBsModalService.show).toHaveBeenCalled();
    });

    it('should show an error and NOT apply the destination when no patient is picked (OID 0)', () => {
      component.openDestinationPatientLookup();
      patientLookupDetails.next({ OID: 0, Name: '' } as PatientLookupDetails);

      // A `filter` inside `openPatientLookup` rejects an emission with no OID/Name at all, so use a
      // Name-only pick to reach `applyDestinationPatient`'s own OID<=0 guard specifically.
      patientLookupDetails.next({ OID: 0, Name: 'No OID Patient' } as PatientLookupDetails);

      expect(lastMessageArgs().message).toBe(NO_DESTINATION_SELECTED_MESSAGE);
      expect(component.destinationPatientOID()).toBe(0);
    });

    it('should show an error and NOT apply the destination when it matches the source patient', () => {
      component.sourcePatientOID.set(100);

      component.openDestinationPatientLookup();
      patientLookupDetails.next({ OID: 100, Name: 'Richards,Irving' } as PatientLookupDetails);

      expect(lastMessageArgs().message).toBe(SAME_PATIENT_MESSAGE);
      expect(component.destinationPatientOID()).toBe(0);
    });

    it('should apply the destination patient and fetch the four To-side fields', () => {
      mockEncMove.getDestinationPatient.and.returnValue(
        of({ MRNTo: 'M1', PatientNameTo: 'Dee,Laura', SSNTo: '365-44-8699', UniversalIDTo: 'U1' } as EncMove)
      );
      component.sourcePatientOID.set(100);
      component.encounter.set({ LockID: 5, LockMessage: '' } as EncMove);

      component.openDestinationPatientLookup();
      patientLookupDetails.next({
        OID: 200,
        Name: 'Dee,Laura',
        BirthDate: '5/13/1958',
        IDNumber1: '365-44-8699',
      } as PatientLookupDetails);

      expect(component.destinationPatientOID()).toBe(200);
      expect(component.destinationPatientLabel()).toBe('Dee,Laura');
      expect(mockEncMove.getDestinationPatient).toHaveBeenCalledWith(200);
      expect(component.encounter()?.MRNTo).toBe('M1');
      expect(component.encounter()?.PatientNameTo).toBe('Dee,Laura');
      expect(component.encounter()?.UniversalIDTo).toBe('U1');
    });

    // Security fix: the real SSN must never be merged onto the persisted state, even though the API
    // response carries it.
    it('should blank SSNTo instead of merging the value the API returns', () => {
      mockEncMove.getDestinationPatient.and.returnValue(of({ SSNTo: '365-44-8699' } as EncMove));
      component.encounter.set({ LockID: 5, LockMessage: '' } as EncMove);

      component.openDestinationPatientLookup();
      patientLookupDetails.next({ OID: 200, Name: 'Dee,Laura' } as PatientLookupDetails);

      expect(component.encounter()?.SSNTo).toBe('');
    });

    it('should NOT merge the To-side fields when encounter() is null', () => {
      mockEncMove.getDestinationPatient.and.returnValue(of({ MRNTo: 'M1' } as EncMove));
      component.encounter.set(null);

      component.openDestinationPatientLookup();
      patientLookupDetails.next({ OID: 200, Name: 'Dee,Laura' } as PatientLookupDetails);

      expect(component.encounter()).toBeNull();
    });

    it('should show an error toast when getDestinationPatient fails', () => {
      mockEncMove.getDestinationPatient.and.returnValue(throwError(() => new Error('network error')));

      component.openDestinationPatientLookup();
      patientLookupDetails.next({ OID: 200, Name: 'Dee,Laura' } as PatientLookupDetails);

      expect(mockToastService.ErrorToast).toHaveBeenCalled();
    });
  });

  describe('LOOKUP RACE FIX (CF: concurrent take(1) on a shared BehaviorSubject)', () => {
    // Opening the SOURCE lookup and then, before it ever emits, opening the DESTINATION lookup must
    // leave only ONE live subscription — otherwise a single pick would satisfy both and apply the same
    // details as source AND destination.
    it('should unsubscribe the still-armed source-lookup subscription when a destination lookup opens next', () => {
      component.sourcePatientOID.set(0);
      component.openSourcePatientLookup();
      // The first lookup never emitted (e.g. the user cancelled it without a value the filter accepts).
      component.openDestinationPatientLookup();

      patientLookupDetails.next({ OID: 555, Name: 'Only The Destination' } as PatientLookupDetails);

      // Only applyDestinationPatient should have run — the source patient must be untouched.
      expect(component.sourcePatientOID()).toBe(0);
      expect(component.destinationPatientOID()).toBe(555);
    });
  });

  describe('selectEncounter', () => {
    // Guard: inquiry mode — must never call the server, which would take a lock nobody can release.
    it('should do nothing when isInquiry is true', () => {
      component.isInquiry = true;
      component.selectEncounter(10);
      expect(mockEncMove.getEncounter).not.toHaveBeenCalled();
    });

    // Guard: a GET already in flight — a double click must not take two locks.
    it('should do nothing when a GET is already in flight', () => {
      component.loadingEncounter.set(true);
      component.selectEncounter(10);
      expect(mockEncMove.getEncounter).not.toHaveBeenCalled();
    });

    // CF-024: a zero/absent OID must never reach the server call that locks.
    it('should show an error and NOT call the server when encounterOID is 0', () => {
      component.selectEncounter(0);
      expect(mockEncMove.getEncounter).not.toHaveBeenCalled();
      expect(lastMessageArgs().message).toBe(NO_ENCOUNTER_SELECTED_MESSAGE);
    });

    it('should call getEncounter with the encounter OID and open the panel on success', () => {
      mockEncMove.getEncounter.and.returnValue(of({ LockID: 5, LockMessage: '' } as EncMove));

      component.selectEncounter(10);

      expect(mockEncMove.getEncounter).toHaveBeenCalledWith(10);
      expect(component.selectedEncounterOID()).toBe(10);
      expect(component.lockId()).toBe(5);
      expect(component.panelOpen()).toBeTrue();
      expect(component.loadingEncounter()).toBeFalse();
    });

    it('should release any previously held lock before selecting a new encounter', () => {
      component.lockId.set(77);
      mockEncMove.getEncounter.and.returnValue(of({ LockID: 5, LockMessage: '' } as EncMove));

      component.selectEncounter(10);

      expect(mockEncMove.releaseLock).toHaveBeenCalledWith(77);
    });

    it('should blank SSNFrom on the stored encounter payload', () => {
      mockEncMove.getEncounter.and.returnValue(of({ LockID: 5, LockMessage: '', SSNFrom: '557-11-8580' } as EncMove));

      component.selectEncounter(10);

      expect(component.encounter()?.SSNFrom).toBe('');
    });

    it('should set encounter() to null when the response is falsy', () => {
      mockEncMove.getEncounter.and.returnValue(of(null));

      component.selectEncounter(10);

      expect(component.encounter()).toBeNull();
      expect(component.lockId()).toBe(0);
    });

    it('should emit stateChange on a successful load', () => {
      mockEncMove.getEncounter.and.returnValue(of({ LockID: 5, LockMessage: '' } as EncMove));
      const emissions: MoveEncounterState[] = [];
      component.stateChange.subscribe((state) => emissions.push(state));

      component.selectEncounter(10);

      expect(emissions.length).toBe(1);
      expect(emissions[0].selectedEncounterOID).toBe(10);
    });

    // Branch: LockMessage empty — no contention modal.
    it('should NOT show the lock-contention modal when LockMessage is empty', () => {
      mockEncMove.getEncounter.and.returnValue(of({ LockID: 5, LockMessage: '' } as EncMove));

      component.selectEncounter(10);

      expect(mockBsModalService.show).not.toHaveBeenCalled();
    });

    // Branch: LockMessage set — the one-time contention modal fires (D-4).
    it('should show the lock-contention modal when LockMessage is set', () => {
      mockEncMove.getEncounter.and.returnValue(
        of({ LockID: 5, LockMessage: 'Record currently being processed by Nijin NT.' } as EncMove)
      );

      component.selectEncounter(10);

      expect(mockBsModalService.show).toHaveBeenCalled();
      expect(lastMessageArgs().message).toContain('Record currently being processed by Nijin NT.');
      expect(lastMessageArgs().message).toContain('Every action in this panel is disabled except Cancel.');
      expect(lastMessageArgs().title).toBe(`${MOVE_ENCOUNTER_TITLE} is locked`);
    });

    it('should set lockMessage from the response even when a lock is held', () => {
      mockEncMove.getEncounter.and.returnValue(
        of({ LockID: 5, LockMessage: 'Record currently being processed by Nijin NT.' } as EncMove)
      );

      component.selectEncounter(10);

      expect(component.lockMessage()).toBe('Record currently being processed by Nijin NT.');
      expect(component.isPanelInquiry()).toBeTrue();
    });

    it('should show an error toast and stop loading when the GET fails on both attempts', (done) => {
      // `retry({ delay: 300 })` waits out the delay before resubscribing, so the final error only
      // reaches the `error` callback after that — asserting synchronously here would run before either
      // attempt has actually failed all the way through.
      mockEncMove.getEncounter.and.returnValue(throwError(() => new Error('network error')));

      component.selectEncounter(10);

      setTimeout(() => {
        expect(mockToastService.ErrorToast).toHaveBeenCalled();
        expect(component.loadingEncounter()).toBeFalse();
        expect(component.panelOpen()).toBeFalse();
        done();
      }, 400);
    });

    it('should recover via the automatic retry when the first attempt fails and the second succeeds', (done) => {
      // `retry` resubscribes to the SAME observable `getEncounter` returns — it does not call
      // `getEncounter` again — so the per-subscription behaviour has to vary via `defer`, not via a
      // counter on the outer spy call.
      let subscriptionCount = 0;
      mockEncMove.getEncounter.and.returnValue(
        defer(() => {
          subscriptionCount++;
          return subscriptionCount === 1
            ? throwError(() => new Error('transient'))
            : of({ LockID: 5, LockMessage: '' } as EncMove);
        })
      );

      component.selectEncounter(10);

      setTimeout(() => {
        expect(subscriptionCount).toBe(2);
        expect(component.lockId()).toBe(5);
        expect(mockToastService.ErrorToast).not.toHaveBeenCalled();
        done();
      }, 400);
    });
  });

  describe('clearSourcePatient', () => {
    it('should release the current lock and reset to the empty state', () => {
      component.lockId.set(77);
      component.sourcePatientOID.set(100);
      component.panelOpen.set(true);

      component.clearSourcePatient();

      expect(mockEncMove.releaseLock).toHaveBeenCalledWith(77);
      expect(component.sourcePatientOID()).toBe(0);
      expect(component.panelOpen()).toBeFalse();
    });

    it('should emit stateChange with the empty state', () => {
      const emissions: MoveEncounterState[] = [];
      component.stateChange.subscribe((state) => emissions.push(state));

      component.clearSourcePatient();

      expect(emissions.length).toBe(1);
      expect(emissions[0]).toEqual(emptyMoveEncounterState());
    });
  });

  describe('clearDestinationPatient', () => {
    // Guard: the panel is locked/read-only — clearing must be a no-op.
    it('should do nothing when isPanelInquiry is true', () => {
      component.lockMessage.set('Locked.');
      component.destinationPatientOID.set(200);

      component.clearDestinationPatient();

      expect(component.destinationPatientOID()).toBe(200);
    });

    it('should reset the destination fields and blank the To-side encounter fields', () => {
      component.destinationPatientOID.set(200);
      component.destinationPatientLabel.set('Dee,Laura');
      component.encounter.set({ MRNTo: 'M1', PatientNameTo: 'Dee,Laura', SSNTo: 'x', UniversalIDTo: 'U1' } as EncMove);

      component.clearDestinationPatient();

      expect(component.destinationPatientOID()).toBe(0);
      expect(component.destinationPatientLabel()).toBe('');
      expect(component.encounter()).toEqual({ MRNTo: '', PatientNameTo: '', SSNTo: '', UniversalIDTo: '' } as EncMove);
    });

    it('should leave encounter() as null when it was already null', () => {
      component.encounter.set(null);
      component.clearDestinationPatient();
      expect(component.encounter()).toBeNull();
    });

    it('should emit stateChange', () => {
      const emissions: MoveEncounterState[] = [];
      component.stateChange.subscribe((state) => emissions.push(state));

      component.clearDestinationPatient();

      expect(emissions.length).toBe(1);
    });
  });

  describe('moveEncounter', () => {
    function setMovable(): void {
      component.selectedEncounterOID.set(10);
      component.lockId.set(5);
      component.sourcePatientOID.set(100);
      component.destinationPatientOID.set(200);
      component.lockMessage.set('');
      component.isInquiry = false;
      component.moving.set(false);
    }

    // canMove() false, no encounter selected — the specific message branch fires.
    it('should show NO_ENCOUNTER_SELECTED_MESSAGE when no encounter is selected', () => {
      setMovable();
      component.selectedEncounterOID.set(0);

      component.moveEncounter();

      expect(lastMessageArgs().message).toBe(NO_ENCOUNTER_SELECTED_MESSAGE);
      expect(mockEncMove.moveEncounter).not.toHaveBeenCalled();
    });

    // canMove() false, no destination selected — the specific message branch fires.
    it('should show NO_DESTINATION_SELECTED_MESSAGE when no destination is selected', () => {
      setMovable();
      component.destinationPatientOID.set(0);

      component.moveEncounter();

      expect(lastMessageArgs().message).toBe(NO_DESTINATION_SELECTED_MESSAGE);
    });

    // canMove() false, destination === source — the specific message branch fires.
    it('should show SAME_PATIENT_MESSAGE when destination equals source', () => {
      setMovable();
      component.destinationPatientOID.set(100);

      component.moveEncounter();

      expect(lastMessageArgs().message).toBe(SAME_PATIENT_MESSAGE);
    });

    // canMove() false for a reason NONE of the three explicit checks catch (e.g. no lock held) — no
    // message opens at all; this documents that fall-through, it does not just assume it.
    it('should show no message when canMove is false for a reason none of the three checks name', () => {
      setMovable();
      component.lockId.set(0);

      component.moveEncounter();

      expect(mockBsModalService.show).not.toHaveBeenCalled();
      expect(mockEncMove.moveEncounter).not.toHaveBeenCalled();
    });

    it('should POST the command with the legacy field shape when canMove is true', () => {
      setMovable();

      component.moveEncounter();

      expect(mockEncMove.moveEncounter).toHaveBeenCalledWith({
        EncounterOID: 10,
        DestinationPatientOID: 200,
        SourcePatientOID: 100,
        LockID: 5,
      });
    });

    it('should set moving to true immediately and back to false on the response', () => {
      setMovable();
      component.moveEncounter();
      expect(component.moving()).toBeFalse(); // of(...) resolves synchronously in this suite
    });

    describe('on success (Succeeded: true)', () => {
      it('should reset to the empty state and zero the lock', () => {
        setMovable();
        component.moveEncounter();

        expect(component.lockId()).toBe(0);
        expect(component.lockMessage()).toBe('');
        expect(component.selectedEncounterOID()).toBe(0);
      });

      it('should show the success toast', () => {
        setMovable();
        component.moveEncounter();
        expect(mockToastService.genericToast).toHaveBeenCalledWith(MOVE_SUCCEEDED_MESSAGE, '', 'success');
      });

      // The shell's saveForm()-driven close (Unsaved-Changes modal -> Save) has no other way to learn
      // that THIS specific attempt succeeded, since stateChange alone looks the same as a plain Cancel.
      it('should emit moveSucceeded', () => {
        setMovable();
        let emitted = false;
        component.moveSucceeded.subscribe(() => (emitted = true));

        component.moveEncounter();

        expect(emitted).toBeTrue();
      });

      it('should log the Modify audit entry with the correct From/To OIDs', () => {
        setMovable();
        component.moveEncounter();

        expect(mockAccessLogService.setAccessLogAction).toHaveBeenCalledWith(AccessLogAction.Modify, 0, jasmine.anything());
        const logged = mockAccessLogService.addAuditLog.calls.mostRecent().args[0];
        expect(logged.FunctionCode).toBe(MidasFunctions.MVENC);
        expect(logged.EncounterOID).toBe(10);
        expect(logged.PatientOID).toBe(200);
        expect(logged.IncorrectPatientOID).toBe(100);
      });

      // Guard: not logged in — the audit POST must not fire at all.
      it('should NOT log an audit entry when the user is not logged in', () => {
        mockAuthenticationService.isUserLoggedIn.and.returnValue(false);
        mockAuthenticationService.loggedIn = false;
        setMovable();

        component.moveEncounter();

        expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
      });

      it('should still log when isUserLoggedIn is false but the loggedIn flag is true', () => {
        mockAuthenticationService.isUserLoggedIn.and.returnValue(false);
        mockAuthenticationService.loggedIn = true;
        setMovable();

        component.moveEncounter();

        expect(mockAccessLogService.addAuditLog).toHaveBeenCalled();
      });

      // Guard: setAccessLogAction can return an entry with a null Action — the POST must not fire.
      it('should NOT log an audit entry when accessLog.Action is null', () => {
        mockAccessLogService.setAccessLogAction.and.returnValue({ Action: null } as any);
        setMovable();

        component.moveEncounter();

        expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
      });
    });

    describe('on refusal (Succeeded: false)', () => {
      it('should show the server message', () => {
        mockEncMove.moveEncounter.and.returnValue(of({ Succeeded: false, Message: 'Both patients are the same.' }));
        setMovable();

        component.moveEncounter();

        expect(lastMessageArgs().message).toBe('Both patients are the same.');
      });

      it('should fall back to a generic message when the server sends none', () => {
        mockEncMove.moveEncounter.and.returnValue(of({ Succeeded: false, Message: '' }));
        setMovable();

        component.moveEncounter();

        expect(lastMessageArgs().message).toBe('The encounter could not be moved.');
      });

      it('should set moving back to false without resetting the selection', () => {
        mockEncMove.moveEncounter.and.returnValue(of({ Succeeded: false, Message: 'Refused.' }));
        setMovable();

        component.moveEncounter();

        expect(component.moving()).toBeFalse();
        expect(component.selectedEncounterOID()).toBe(10);
      });

      it('should NOT emit moveSucceeded', () => {
        mockEncMove.moveEncounter.and.returnValue(of({ Succeeded: false, Message: 'Refused.' }));
        setMovable();
        let emitted = false;
        component.moveSucceeded.subscribe(() => (emitted = true));

        component.moveEncounter();

        expect(emitted).toBeFalse();
      });
    });

    describe('on transport error', () => {
      it('should show an error toast and reset moving, without changing the selection', () => {
        mockEncMove.moveEncounter.and.returnValue(throwError(() => new Error('network error')));
        setMovable();

        component.moveEncounter();

        expect(mockToastService.ErrorToast).toHaveBeenCalled();
        expect(component.moving()).toBeFalse();
        expect(component.selectedEncounterOID()).toBe(10);
      });

      it('should NOT emit moveSucceeded', () => {
        mockEncMove.moveEncounter.and.returnValue(throwError(() => new Error('network error')));
        setMovable();
        let emitted = false;
        component.moveSucceeded.subscribe(() => (emitted = true));

        component.moveEncounter();

        expect(emitted).toBeFalse();
      });
    });
  });

  describe('closePanel', () => {
    it('should release the lock and reset the panel/encounter/destination state', () => {
      component.lockId.set(5);
      component.panelOpen.set(true);
      component.selectedEncounterOID.set(10);
      component.encounter.set({} as EncMove);
      component.destinationPatientOID.set(200);
      component.lockMessage.set('Locked.');

      component.closePanel();

      expect(mockEncMove.releaseLock).toHaveBeenCalledWith(5);
      expect(component.panelOpen()).toBeFalse();
      expect(component.selectedEncounterOID()).toBe(0);
      expect(component.encounter()).toBeNull();
      expect(component.destinationPatientOID()).toBe(0);
      expect(component.lockMessage()).toBe('');
    });

    // A zero/already-released lock id is a server-side no-op — the call must not even be attempted.
    it('should NOT call releaseLock when no lock is held', () => {
      component.lockId.set(0);
      component.closePanel();
      expect(mockEncMove.releaseLock).not.toHaveBeenCalled();
    });

    it('should emit stateChange', () => {
      const emissions: MoveEncounterState[] = [];
      component.stateChange.subscribe((state) => emissions.push(state));

      component.closePanel();

      expect(emissions.length).toBe(1);
      expect(emissions[0].panelOpen).toBeFalse();
    });
  });

  describe('currentState', () => {
    it('should reflect every signal at the time it is called', () => {
      component.sourcePatientOID.set(100);
      component.sourcePatientLabel.set('Richards,Irving');
      component.encounters.set([sourceRow]);
      component.selectedEncounterOID.set(10);
      component.lockId.set(5);
      component.destinationPatientOID.set(200);
      component.panelOpen.set(true);

      expect(component.currentState()).toEqual({
        sourcePatientOID: 100,
        sourcePatientLabel: 'Richards,Irving',
        sourcePatientDOB: '',
        sourcePatientMRN: '',
        encounters: [sourceRow],
        selectedEncounterOID: 10,
        encounter: null,
        lockId: 5,
        lockMessage: '',
        destinationPatientOID: 200,
        destinationPatientLabel: '',
        destinationPatientDOB: '',
        destinationPatientMRN: '',
        panelOpen: true,
      });
    });
  });

  describe('trackRow', () => {
    it('should return the row OID for p-table tracking', () => {
      expect(component.trackRow(0, sourceRow)).toBe(sourceRow.OID);
    });
  });

  // CF-022: the requirement is every column, not just the truncating ones — a cell with no tooltip
  // binding is the regression these two guard against.
  describe('TEMPLATE — encounters grid cells', () => {
    /** Renders one row and returns each data cell's bound tooltip text, in column order. */
    function renderRowTooltips(row: MoveEncounterRow): string[] {
      component.sourcePatientOID.set(100);
      component.encounters.set([row]);
      fixture.detectChanges();

      return fixture.debugElement
        .queryAll(By.directive(TooltipDirective))
        .map((cell) => cell.injector.get(TooltipDirective).tooltip as string);
    }

    it('should bind every data cell its own full value as a tooltip', () => {
      // AttendingPhys is '' on this row: an empty tooltip is what suppresses the popup over the em dash.
      expect(renderRowTooltips(sourceRow)).toEqual([
        '6/16/2010',
        'I',
        'Midas Medical Center',
        'Delayed delivery',
        'Young,Marcus',
        '',
        '6/18/2010',
      ]);
    });

    it('should render the Start date column as the date alone when the payload carries a time', () => {
      const tooltips = renderRowTooltips({ ...sourceRow, StartDate: '6/16/2010 14:30' });
      const firstCell = (fixture.nativeElement as HTMLElement).querySelector('tr.encounter-row td');

      expect(firstCell?.textContent?.trim()).toBe('6/16/2010');
      expect(tooltips[0]).toBe('6/16/2010');
    });

    it('should render every blocked field as the lock glyph and a Private tooltip, never the sentinel', () => {
      const tooltips = renderRowTooltips({
        OID: sourceRow.OID,
        StartDate: '<Blocked>',
        EndDate: '<Blocked>',
        EncounterType: '<Blocked>',
        FacilityName: '<Blocked>',
        Diagnosis: '<Blocked>',
        AdmittingPhys: '<Blocked>',
        AttendingPhys: '<Blocked>',
      });
      const host = fixture.nativeElement as HTMLElement;

      expect(tooltips).toEqual(['Private', 'Private', 'Private', 'Private', 'Private', 'Private', 'Private']);
      expect(host.querySelectorAll('tr.encounter-row span.private').length).toBe(7);
      expect(host.textContent).not.toContain('Blocked');
    });
  });

  describe('BLOCKED (privacy-profile) CELLS', () => {
    it('should recognise the lookup payload sentinel, and nothing else', () => {
      expect(component.isBlocked('<Blocked>')).toBeTrue();
      expect(component.isBlocked('Pneumonia')).toBeFalse();
      expect(component.isBlocked('')).toBeFalse();
    });

    it('should render no text for a blocked cell, so only the .private lock glyph shows', () => {
      expect(component.cellText('<Blocked>')).toBe('');
    });

    it('should render an em dash for an empty cell and the value for a readable one', () => {
      expect(component.cellText('')).toBe('—');
      expect(component.cellText('Pneumonia')).toBe('Pneumonia');
    });

    it('should tooltip a blocked cell as Private rather than leaking the sentinel', () => {
      expect(component.cellTooltip('<Blocked>')).toBe('Private');
      expect(component.cellTooltip('Pneumonia')).toBe('Pneumonia');
    });

    // Every field on the lookup payload is optional and `applyState` restores rows from client-writable
    // session storage, so a null must never reach `[tooltip]` — ngx-bootstrap would hover "null".
    it('should tooltip a null or undefined value as empty, never as the literal text', () => {
      expect(component.cellTooltip(null)).toBe('');
      expect(component.cellTooltip(undefined)).toBe('');
      expect(component.cellTooltip('')).toBe('');
    });

    it('should treat a null or undefined value as neither blocked nor displayable text', () => {
      expect(component.isBlocked(null)).toBeFalse();
      expect(component.isBlocked(undefined)).toBeFalse();
      expect(component.cellText(null)).toBe('—');
      expect(component.cellText(undefined)).toBe('—');
    });
  });

  describe('DATE CELLS', () => {
    it('should drop a time component from the payload value', () => {
      expect(component.dateText('6/16/2010 14:30')).toBe('6/16/2010');
      expect(component.dateText('2010-06-16T14:30:00')).toBe('2010-06-16');
    });

    it('should leave a date-only value untouched', () => {
      expect(component.dateText('6/16/2010')).toBe('6/16/2010');
    });

    it('should show the em dash for an empty date and nothing for a blocked one', () => {
      expect(component.dateText('')).toBe('—');
      expect(component.dateText(null)).toBe('—');
      expect(component.dateText('<Blocked>')).toBe('');
    });

    // The tooltip must not reveal the time the column deliberately drops.
    it('should tooltip the date only, and Private for a blocked date', () => {
      expect(component.dateTooltip('6/16/2010 14:30')).toBe('6/16/2010');
      expect(component.dateTooltip('<Blocked>')).toBe('Private');
      expect(component.dateTooltip('')).toBe('');
      expect(component.dateTooltip(null)).toBe('');
    });
  });
});
