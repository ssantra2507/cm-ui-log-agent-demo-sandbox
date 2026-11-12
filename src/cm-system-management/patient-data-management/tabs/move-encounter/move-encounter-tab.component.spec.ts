import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TooltipDirective } from 'ngx-bootstrap/tooltip';
import { SortEvent } from 'primeng/api';
import { BehaviorSubject, defer, of, Subject, throwError } from 'rxjs';

import { AccessLogAction, MidasFunctions } from 'projects/cm-midas-api';
import { EncMove } from 'projects/cm-midas-api/model/encMove';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { PatientLookupDetails } from 'src/cm-model/patient';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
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
  MOVE_SUCCEEDED_HEADER,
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
    // AB#1763182 (reopened): `registerRecentPatientAccess` fires this as a side effect on every
    // source/destination patient pick — see that method's own comment.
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

  let moveEncounterCloseRequest$: Subject<void>;
  let showMoveEncounterSidebar: BehaviorSubject<boolean>;
  const mockSidebarCommentsService = {
    get moveEncounterCloseRequest$() {
      return moveEncounterCloseRequest$;
    },
    get showMoveEncounterSidebar() {
      return showMoveEncounterSidebar;
    },
    setMoveEncounterSidebarStatus: jasmine.createSpy('setMoveEncounterSidebarStatus'),
    requestCloseMoveEncounterSidebar: jasmine.createSpy('requestCloseMoveEncounterSidebar'),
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
    moveEncounterCloseRequest$ = new Subject<void>();
    showMoveEncounterSidebar = new BehaviorSubject<boolean>(false);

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

    mockSidebarCommentsService.setMoveEncounterSidebarStatus.calls.reset();
    mockSidebarCommentsService.requestCloseMoveEncounterSidebar.calls.reset();

    mockPatientService.getPatDemo.calls.reset();
    mockPatientService.getPatDemo.and.returnValue(of({}));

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
        { provide: SidebarCommentsService, useValue: mockSidebarCommentsService },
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
      expect(component.sourcePatientMrnLabel()).toBe('MRN / ID');
      expect(component.encounters()).toEqual([]);
      expect(component.selectedEncounterOID()).toBe(0);
      expect(component.encounter()).toBeNull();
      expect(component.lockId()).toBe(0);
      expect(component.lockMessage()).toBe('');
      expect(component.destinationPatientOID()).toBe(0);
      expect(component.destinationPatientMrnLabel()).toBe('MRN / ID');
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
        sourcePatientMrnLabel: 'MRN / ID',
        encounters: [],
        selectedEncounterOID: 0,
        encounter: null,
        lockId: 0,
        lockMessage: '',
        destinationPatientOID: 0,
        destinationPatientLabel: '',
        destinationPatientDOB: '',
        destinationPatientMRN: '',
        destinationPatientMrnLabel: 'MRN / ID',
        panelOpen: false,
      });
    });
  });

  describe('COMPUTED SIGNALS', () => {
    describe('isPanelInquiry', () => {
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

      it('should leave diagnosis as an empty string, not an em dash, when there is none', () => {
        component.encounters.set([{ ...sourceRow, Diagnosis: '' }]);
        component.selectedEncounterOID.set(sourceRow.OID);

        expect(component.sourceSummary()?.diagnosis).toBe('');
        expect(component.sourceSummary()?.diagnosisBlocked).toBeFalse();
      });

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

      it("should prefer the full EncType name from encounter() over the row's raw code", () => {
        component.encounters.set([sourceRow]);
        component.selectedEncounterOID.set(sourceRow.OID);
        component.encounter.set({ EncType: { Code: 'I', Name: 'Inpatient' } } as EncMove);

        expect(component.sourceSummary()?.typeAndFacility).toBe('Inpatient · Midas Medical Center');
      });

      it("should fall back to the row's own value when encounter() has no EncType name", () => {
        component.encounters.set([sourceRow]);
        component.selectedEncounterOID.set(sourceRow.OID);
        component.encounter.set({ EncType: {} } as EncMove);

        expect(component.sourceSummary()?.typeAndFacility).toBe('I · Midas Medical Center');
      });

      it("should fall back to the row's own value when encounter() is null (GET not yet returned)", () => {
        component.encounters.set([sourceRow]);
        component.selectedEncounterOID.set(sourceRow.OID);
        component.encounter.set(null);

        expect(component.sourceSummary()?.typeAndFacility).toBe('I · Midas Medical Center');
      });
    });
  });

  describe('CONSTRUCTOR & LIFECYCLE', () => {
    it('should set up the sidebar status effect in constructor', () => {
      component.panelOpen.set(true);
      fixture.detectChanges();
      expect(mockSidebarCommentsService.setMoveEncounterSidebarStatus).toHaveBeenCalledWith(true);
    });
  });

  describe('ngOnInit', () => {
    it('should NOT apply any state when restoredState is null', () => {
      component.restoredState = null;
      component.ngOnInit();
      expect(component.sourcePatientOID()).toBe(0);
    });

    it('should apply restoredState onto the signals', () => {
      const state: MoveEncounterState = {
        sourcePatientOID: 100,
        sourcePatientLabel: 'Richards,Irving',
        sourcePatientDOB: '12/2/1971',
        sourcePatientMRN: '557-11-8580',
        sourcePatientMrnLabel: 'MRN / ID',
        encounters: [sourceRow],
        selectedEncounterOID: 10,
        encounter: { LockID: 5, LockMessage: '' } as EncMove,
        lockId: 5,
        lockMessage: '',
        destinationPatientOID: 200,
        destinationPatientLabel: 'Dee,Laura',
        destinationPatientDOB: '5/13/1958',
        destinationPatientMRN: '365-44-8699',
        destinationPatientMrnLabel: 'MRN / ID',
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

    it('should emit stateChange after applying restoredState', () => {
      const state: MoveEncounterState = {
        sourcePatientOID: 100,
        sourcePatientLabel: 'Richards,Irving',
        sourcePatientDOB: '12/2/1971',
        sourcePatientMRN: '557-11-8580',
        sourcePatientMrnLabel: 'MRN / ID',
        encounters: [sourceRow],
        selectedEncounterOID: 10,
        encounter: { LockID: 5, LockMessage: '' } as EncMove,
        lockId: 5,
        lockMessage: '',
        destinationPatientOID: 200,
        destinationPatientLabel: 'Dee,Laura',
        destinationPatientDOB: '5/13/1958',
        destinationPatientMRN: '365-44-8699',
        destinationPatientMrnLabel: 'MRN / ID',
        panelOpen: true,
      };
      component.restoredState = state;

      const emissions: MoveEncounterState[] = [];
      component.stateChange.subscribe((emittedState) => emissions.push(emittedState));

      component.ngOnInit();

      expect(emissions.length).toBe(1);
      expect(emissions[0].panelOpen).toBeTrue();
      expect(emissions[0].selectedEncounterOID).toBe(10);
      expect(emissions[0].destinationPatientOID).toBe(200);
    });

    it('should coerce a non-positive restored lockId to 0', () => {
      component.restoredState = { ...emptyMoveEncounterState(), lockId: -5 };
      component.ngOnInit();
      expect(component.lockId()).toBe(0);
    });

    it('should coerce a non-array restored encounters list to an empty array', () => {
      component.restoredState = { ...emptyMoveEncounterState(), encounters: 'not-an-array' as any };
      component.ngOnInit();
      expect(component.encounters()).toEqual([]);
    });

    it('should subscribe to moveEncounterCloseRequest$ and close panel when it emits', () => {
      spyOn(component, 'closePanel');
      component.ngOnInit();
      moveEncounterCloseRequest$.next();
      expect(component.closePanel).toHaveBeenCalled();
    });
  });

  describe('ngOnDestroy', () => {
    it('should release the lock when panel is open without clearing state', () => {
      component.panelOpen.set(true);
      component.lockId.set(77);
      const emissions: MoveEncounterState[] = [];
      component.stateChange.subscribe((state) => emissions.push(state));

      component.ngOnDestroy();

      expect(mockEncMove.releaseLock).toHaveBeenCalledWith(77);
      expect(mockSidebarCommentsService.setMoveEncounterSidebarStatus).toHaveBeenCalledWith(false);
      // Should NOT emit state - preserves state for pill restore
      expect(emissions.length).toBe(0);
      // Should NOT clear panelOpen - preserves state for pill restore
      expect(component.panelOpen()).toBeTrue();
    });

    it('should reset sidebar status even when panel is closed', () => {
      component.panelOpen.set(false);
      component.ngOnDestroy();
      expect(mockSidebarCommentsService.setMoveEncounterSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should not release lock when no lock is held', () => {
      component.panelOpen.set(true);
      component.lockId.set(0);
      component.ngOnDestroy();
      expect(mockEncMove.releaseLock).not.toHaveBeenCalled();
    });

    it('should call super.ngOnDestroy', () => {
      spyOn(Object.getPrototypeOf(MoveEncounterTabComponent.prototype), 'ngOnDestroy');
      component.ngOnDestroy();
      expect(Object.getPrototypeOf(MoveEncounterTabComponent.prototype).ngOnDestroy).toHaveBeenCalled();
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
      expect(component.encounters()).toEqual([sourceRow]);
    });

    // The lookup payload's own `IDNumber1` is never used — both the label and the value come from
    // `patientdemographics`' `PrivacyProfileInfo` instead (see `resolveMrnIdDisplay`), via `getPatDemo` below.
    it('should populate sourcePatientMRN/sourcePatientMrnLabel from patientdemographics’ PatientID1 pair when no encounter is combo’d', () => {
      mockPatientService.getPatDemo.and.returnValue(
        of({ PrivacyProfileInfo: { PatientID1: '557-11-8580', PatientID1Label: 'SSN:' } })
      );
      component.openSourcePatientLookup();

      patientLookupDetails.next(selectSourcePatientDetails());

      expect(mockPatientService.getPatDemo).toHaveBeenCalledWith(100, 0);
      expect(component.sourcePatientMRN()).toBe('557-11-8580');
      expect(component.sourcePatientMrnLabel()).toBe('SSN');
    });

    // CF-025: `Info` is not privacy-filtered — only `PrivacyProfileInfo` substitutes the `'<Blocked>'`
    // sentinel for a field the user's privacy profile hides, exactly as `patheader.component.ts`'s own
    // `isPrivate`/`fieldMarkup` read only `PrivacyProfileInfo`, never `Info`.
    it('should read the blocked sentinel from PrivacyProfileInfo, never the unfiltered value on Info', () => {
      mockPatientService.getPatDemo.and.returnValue(
        of({
          Info: { PatientID1: '557-11-8580' },
          PrivacyProfileInfo: { PatientID1: '<Blocked>' },
        })
      );
      component.openSourcePatientLookup();

      patientLookupDetails.next(selectSourcePatientDetails());

      expect(component.sourcePatientMRN()).toBe('<Blocked>');
      expect(component.sourcePatientMRN()).not.toBe('557-11-8580');
    });

    // This card always shows *patient* information, never a per-encounter one — even when the pick
    // already carries a combo'd encounter, and even if the response also carries an EncLevelID pair.
    it('should still use the PatientID1 pair, never EncLevelID, when the pick already carries a combo’d encounter', () => {
      mockPatientService.getPatDemo.and.returnValue(
        of({
          PrivacyProfileInfo: {
            PatientID1: '557-11-8580',
            PatientID1Label: 'SSN:',
            EncLevelID: 'ACC-9001',
            EncLevelIDLabel: 'Account Number:',
          },
        })
      );

      component.openSourcePatientLookup();
      patientLookupDetails.next(selectSourcePatientDetails({ SelectedEncounter: { OID: 10 } as any }));

      expect(mockPatientService.getPatDemo).toHaveBeenCalledWith(100, 10);
      expect(component.sourcePatientMRN()).toBe('557-11-8580');
      expect(component.sourcePatientMrnLabel()).toBe('SSN');
    });

    it('should NOT call getPatDemo for the source MRN/ID when the picked patient has no OID', () => {
      component.openSourcePatientLookup();
      patientLookupDetails.next(selectSourcePatientDetails({ OID: 0 }));

      expect(mockPatientService.getPatDemo).not.toHaveBeenCalled();
    });

    // AB#1763182 (reopened): a patient picked here never showed up in the lookup modal's own "Recent
    // Patients" list on a later open. `ModuleComponent.beforeOnInit()`'s `getPatDemo` call is what a
    // navigating module fires (and what the server-side "recent" cache is keyed off), and this
    // patient-less shell skips `beforeOnInit()` entirely — so the pick must register itself explicitly.
    it('should register the picked source patient for the "recent" cache via getPatDemo', () => {
      component.openSourcePatientLookup();
      patientLookupDetails.next(selectSourcePatientDetails());

      expect(mockPatientService.getPatDemo).toHaveBeenCalledWith(100, 0);
    });

    it('should NOT register a recent access when the picked patient has no OID', () => {
      component.openSourcePatientLookup();
      patientLookupDetails.next(selectSourcePatientDetails({ OID: 0 }));

      expect(mockPatientService.getPatDemo).not.toHaveBeenCalled();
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

      // AB#1763182 (reopened): a SECOND emission follows the first, once the MRN fetch (mocked
      // synchronous here via `of(...)`) resolves — see the next test.
      expect(emissions.length).toBe(2);
      expect(emissions[0].sourcePatientOID).toBe(100);
    });

    // AB#1763182 (reopened): switching pills stores/restores whatever `stateChange` last emitted.
    // Without a second `emitState()` after the demographics fetch resolves, that snapshot was taken
    // BEFORE the fetch completed and always carried a blank MRN — so a pill switch away and back
    // showed no MRN even though the card itself displayed the right value a moment earlier.
    it('should re-emit stateChange with the resolved MRN/ID once patientdemographics completes', () => {
      mockPatientService.getPatDemo.and.returnValue(of({ PrivacyProfileInfo: { PatientID1: '123-45-6789' } }));
      const emissions: MoveEncounterState[] = [];
      component.stateChange.subscribe((state) => emissions.push(state));

      component.openSourcePatientLookup();
      patientLookupDetails.next(selectSourcePatientDetails());

      expect(emissions.length).toBe(2);
      expect(emissions[0].sourcePatientMRN).toBe('');
      expect(emissions[1].sourcePatientMRN).toBe('123-45-6789');
    });

    it('should default missing encounter row fields to empty/0', () => {
      component.openSourcePatientLookup();
      patientLookupDetails.next(selectSourcePatientDetails({ Encounters: [{} as any] }));

      expect(component.encounters()).toEqual([
        {
          OID: 0,
          StartDate: '',
          EndDate: '',
          EncounterType: '',
          FacilityName: '',
          Diagnosis: '',
          AdmittingPhys: '',
          AttendingPhys: '',
        },
      ]);
    });
  });

  describe('openPatientExplorer', () => {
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

    // AB#1763182 (reopened): same "recent" cache registration as the source pick — see the
    // `registerRecentPatientAccess` comment above `applySourcePatient`.
    it('should register the picked destination patient for the "recent" cache via getPatDemo', () => {
      component.openDestinationPatientLookup();
      patientLookupDetails.next({ OID: 200, Name: 'Dee,Laura' } as PatientLookupDetails);

      expect(mockPatientService.getPatDemo).toHaveBeenCalledWith(200, 0);
    });

    it('should NOT register a recent access when the destination pick is rejected (no OID / same patient)', () => {
      component.sourcePatientOID.set(100);

      component.openDestinationPatientLookup();
      patientLookupDetails.next({ OID: 0, Name: '' } as PatientLookupDetails);
      patientLookupDetails.next({ OID: 100, Name: 'Richards,Irving' } as PatientLookupDetails);

      expect(mockPatientService.getPatDemo).not.toHaveBeenCalled();
    });

    it('should apply the destination patient and fetch the four To-side fields onto encounter()', () => {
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

    // Label and value both come from `patientdemographics`' `PrivacyProfileInfo` instead of the lookup payload's own
    // `IDNumber1` — the destination is always picked at patient level, so this is always the
    // whole-patient `PatientID1Label`/`PatientID1` pair (see `resolveMrnIdDisplay`).
    it('should populate destinationPatientMRN/destinationPatientMrnLabel from patientdemographics’ PatientID1 pair', () => {
      mockPatientService.getPatDemo.and.returnValue(
        of({ PrivacyProfileInfo: { PatientID1: '365-44-8699', PatientID1Label: 'SSN:' } })
      );

      component.openDestinationPatientLookup();
      patientLookupDetails.next({
        OID: 200,
        Name: 'Dee,Laura',
        BirthDate: '5/13/1958',
        IDNumber1: '365-44-8699',
      } as PatientLookupDetails);

      expect(mockPatientService.getPatDemo).toHaveBeenCalledWith(200, 0);
      expect(component.destinationPatientMRN()).toBe('365-44-8699');
      expect(component.destinationPatientMrnLabel()).toBe('SSN');
    });

    it('should blank destinationPatientMRN/destinationPatientMrnLabel when patientdemographics returns no Info', () => {
      mockPatientService.getPatDemo.and.returnValue(of({}));

      component.openDestinationPatientLookup();
      patientLookupDetails.next({ OID: 200, Name: 'Dee,Laura' } as PatientLookupDetails);

      expect(component.destinationPatientMRN()).toBe('');
      expect(component.destinationPatientMrnLabel()).toBe('MRN / ID');
    });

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
    it('should unsubscribe the still-armed source-lookup subscription when a destination lookup opens next', () => {
      component.sourcePatientOID.set(0);
      component.openSourcePatientLookup();
      component.openDestinationPatientLookup();

      patientLookupDetails.next({ OID: 555, Name: 'Only The Destination' } as PatientLookupDetails);

      expect(component.sourcePatientOID()).toBe(0);
      expect(component.destinationPatientOID()).toBe(555);
    });
  });

  describe('selectEncounter', () => {
    it('should do nothing when isInquiry is true', () => {
      component.isInquiry = true;
      component.selectEncounter(10);
      expect(mockEncMove.getEncounter).not.toHaveBeenCalled();
    });

    it('should do nothing when a GET is already in flight', () => {
      component.loadingEncounter.set(true);
      component.selectEncounter(10);
      expect(mockEncMove.getEncounter).not.toHaveBeenCalled();
    });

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

    // `sourcePatientMRN` is NOT sourced from `getEncounter`'s `MRNFrom` — it comes from
    // `patientdemographics` instead, always the whole-patient PatientID1 pair (see
    // `resolveMrnIdDisplay`): selecting an encounter re-confirms the same pair, never switches to
    // anything encounter-level, even if the response also carries an EncLevelID pair.
    it('should re-confirm the PatientID1 pair, never EncLevelID, when an encounter is selected', () => {
      mockPatientService.getPatDemo.and.returnValue(
        of({ PrivacyProfileInfo: { PatientID1: '999-99-9999', PatientID1Label: 'SSN:' } })
      );
      component.openSourcePatientLookup();
      patientLookupDetails.next(selectSourcePatientDetails());
      expect(component.sourcePatientMRN()).toBe('999-99-9999');
      expect(component.sourcePatientMrnLabel()).toBe('SSN');

      mockEncMove.getEncounter.and.returnValue(
        of({ LockID: 5, LockMessage: '', MRNFrom: 'should-be-ignored' } as EncMove)
      );
      mockPatientService.getPatDemo.and.returnValue(
        of({
          PrivacyProfileInfo: {
            PatientID1: '999-99-9999',
            PatientID1Label: 'SSN:',
            EncLevelID: 'ACC-9001',
            EncLevelIDLabel: 'Account Number:',
          },
        })
      );
      component.selectEncounter(10);

      expect(component.sourcePatientMRN()).toBe('999-99-9999');
      expect(component.sourcePatientMrnLabel()).toBe('SSN');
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

    it('should NOT show the lock-contention modal when LockMessage is empty', () => {
      mockEncMove.getEncounter.and.returnValue(of({ LockID: 5, LockMessage: '' } as EncMove));

      component.selectEncounter(10);

      expect(mockBsModalService.show).not.toHaveBeenCalled();
    });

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

    it('should clear destination patient when selecting a new encounter', () => {
      component.destinationPatientOID.set(200);
      component.destinationPatientLabel.set('Dee,Laura');
      mockEncMove.getEncounter.and.returnValue(of({ LockID: 5, LockMessage: '' } as EncMove));

      component.selectEncounter(10);

      expect(component.destinationPatientOID()).toBe(0);
      expect(component.destinationPatientLabel()).toBe('');
    });

    it('should show an error toast and stop loading when the GET fails on both attempts', (done) => {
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

  describe('clearSourcePatient', () => {
    it('should show a confirmation modal and NOT reset until answered', () => {
      component.sourcePatientOID.set(100);

      component.clearSourcePatient();

      expect(mockBsModalService.show).toHaveBeenCalled();
      expect(component.sourcePatientOID()).toBe(100);
    });

    it('should release the current lock and reset to the empty state when the user confirms Yes', () => {
      component.lockId.set(77);
      component.sourcePatientOID.set(100);
      component.panelOpen.set(true);

      component.clearSourcePatient();
      answerClearConfirmWith(true, 'Yes');

      expect(mockEncMove.releaseLock).toHaveBeenCalledWith(77);
      expect(component.sourcePatientOID()).toBe(0);
      expect(component.panelOpen()).toBeFalse();
    });

    it('should NOT reset when the user answers No', () => {
      component.sourcePatientOID.set(100);

      component.clearSourcePatient();
      answerClearConfirmWith(true, 'No');

      expect(component.sourcePatientOID()).toBe(100);
      expect(mockEncMove.releaseLock).not.toHaveBeenCalled();
    });

    it('should emit stateChange with the empty state once confirmed', () => {
      const emissions: MoveEncounterState[] = [];
      component.stateChange.subscribe((state) => emissions.push(state));

      component.clearSourcePatient();
      answerClearConfirmWith(true, 'Yes');

      expect(emissions.length).toBe(1);
      expect(emissions[0]).toEqual(emptyMoveEncounterState());
    });
  });

  describe('clearDestinationPatient', () => {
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

    it('should show NO_ENCOUNTER_SELECTED_MESSAGE when no encounter is selected', () => {
      setMovable();
      component.selectedEncounterOID.set(0);

      component.moveEncounter();

      expect(lastMessageArgs().message).toBe(NO_ENCOUNTER_SELECTED_MESSAGE);
      expect(mockEncMove.moveEncounter).not.toHaveBeenCalled();
    });

    it('should show NO_DESTINATION_SELECTED_MESSAGE when no destination is selected', () => {
      setMovable();
      component.destinationPatientOID.set(0);

      component.moveEncounter();

      expect(lastMessageArgs().message).toBe(NO_DESTINATION_SELECTED_MESSAGE);
    });

    it('should show SAME_PATIENT_MESSAGE when destination equals source', () => {
      setMovable();
      component.destinationPatientOID.set(100);

      component.moveEncounter();

      expect(lastMessageArgs().message).toBe(SAME_PATIENT_MESSAGE);
    });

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
      expect(component.moving()).toBeFalse();
    });

    describe('on success (Succeeded: true)', () => {
      it('should filter the moved encounter from the table and keep the pill open', () => {
        setMovable();
        component.encounters.set([
          { OID: 10, StartDate: '1/1/2024', EncounterType: 'IP' } as MoveEncounterRow,
          { OID: 20, StartDate: '2/1/2024', EncounterType: 'OP' } as MoveEncounterRow,
        ]);
        component.panelOpen.set(true);

        component.moveEncounter();

        // The moved encounter (OID 10) should be removed from the table
        expect(component.encounters().length).toBe(1);
        expect(component.encounters()[0].OID).toBe(20);

        // Lock should be zeroed
        expect(component.lockId()).toBe(0);
        expect(component.lockMessage()).toBe('');

        // Selection should be cleared
        expect(component.selectedEncounterOID()).toBe(0);
        expect(component.encounter()).toBeNull();

        // Panel should be closed
        expect(component.panelOpen()).toBeFalse();

        // Destination patient should be cleared
        expect(component.destinationPatientOID()).toBe(0);
        expect(component.destinationPatientLabel()).toBe('');

        // Source patient should remain (NOT reset to empty state)
        expect(component.sourcePatientOID()).toBe(100);
      });

      it('should show the success toast', () => {
        setMovable();
        component.moveEncounter();
        expect(mockToastService.genericToast).toHaveBeenCalledWith(
          MOVE_SUCCEEDED_HEADER,
          MOVE_SUCCEEDED_MESSAGE,
          'success'
        );
      });

      it('should NOT emit moveSucceeded (pill stays open)', () => {
        setMovable();
        let emitted = false;
        component.moveSucceeded.subscribe(() => (emitted = true));

        component.moveEncounter();

        expect(emitted).toBeFalse();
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
        sourcePatientMrnLabel: 'MRN / ID',
        encounters: [sourceRow],
        selectedEncounterOID: 10,
        encounter: null,
        lockId: 5,
        lockMessage: '',
        destinationPatientOID: 200,
        destinationPatientLabel: '',
        destinationPatientDOB: '',
        destinationPatientMRN: '',
        destinationPatientMrnLabel: 'MRN / ID',
        panelOpen: true,
      });
    });
  });

  describe('trackRow', () => {
    it('should return the row OID for p-table tracking', () => {
      expect(component.trackRow(0, sourceRow)).toBe(sourceRow.OID);
    });
  });

  describe('TEMPLATE — encounters grid cells', () => {
    function renderRowTooltips(row: MoveEncounterRow): string[] {
      component.sourcePatientOID.set(100);
      component.encounters.set([row]);
      fixture.detectChanges();

      // Scoped to the grid row itself: `sourcePatientOID.set(100)` above also renders the
      // "Selected patient" card, which (AB#1763182 reopened) now carries its own tooltip on the
      // MRN/ID value — an unscoped query would pick that up too and shift every index below.
      return fixture.debugElement
        .queryAll(By.css('tr.encounter-row'))
        .flatMap((row) => row.queryAll(By.directive(TooltipDirective)))
        .map((cell) => cell.injector.get(TooltipDirective).tooltip() as string);
    }

    it('should bind every data cell its own full value as a tooltip', () => {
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

    it('should render the Start date column with full date and time when the payload carries a time', () => {
      const tooltips = renderRowTooltips({ ...sourceRow, StartDate: '6/16/2010 14:30' });
      const firstCell = (fixture.nativeElement as HTMLElement).querySelector('tr.encounter-row td');

      expect(firstCell?.textContent?.trim()).toBe('6/16/2010 14:30');
      expect(tooltips[0]).toBe('6/16/2010 14:30');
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

  describe('TEMPLATE — sympl-tertiary-button elements', () => {
    it('should render sympl-tertiary-button for "Open in Patient Explorer"', () => {
      component.sourcePatientOID.set(100);
      fixture.detectChanges();

      const btn = (fixture.nativeElement as HTMLElement).querySelector('sympl-tertiary-button[text="Open in Patient Explorer"]');
      expect(btn).toBeTruthy();
      expect(btn?.getAttribute('type')).toBe('button');
    });

    it('should render sympl-tertiary-button for "Change patient"', () => {
      component.sourcePatientOID.set(100);
      fixture.detectChanges();

      const btn = (fixture.nativeElement as HTMLElement).querySelector('sympl-tertiary-button[text="Change patient"]');
      expect(btn).toBeTruthy();
      expect(btn?.getAttribute('type')).toBe('button');
    });

    // AB#1762452 (issue 3): the card's own `gap` only spaces its inner fields, so the row that holds the
    // card and the "Change patient" link needs its own gap — without `patient-info-row` the link sits
    // flush against the card border, unlike the prototype.
    it('should put the patient card and "Change patient" in a gapped patient-info-row', () => {
      component.sourcePatientOID.set(100);
      fixture.detectChanges();

      const host = fixture.nativeElement as HTMLElement;
      const row = host.querySelector('.patient-info-row');
      expect(row).toBeTruthy();
      expect(row?.querySelector('.patient-info-card')).toBeTruthy();
      expect(row?.querySelector('sympl-tertiary-button[text="Change patient"]')).toBeTruthy();
    });

    // AB#1763182 (reopened): an overlong MRN/ID must ellipsize rather than break the card's layout,
    // and carry the untruncated value in a tooltip.
    it('should ellipsize the source card’s MRN/ID and carry the full value in a tooltip', () => {
      const longMrn = '6453219876543212345678908';
      component.sourcePatientOID.set(100);
      component.sourcePatientMRN.set(longMrn);
      fixture.detectChanges();

      const host = fixture.nativeElement as HTMLElement;
      const valueEl = host.querySelector('.patient-info-mrn-value');
      expect(valueEl?.textContent?.trim()).toBe(longMrn);

      const tooltipDirective = fixture.debugElement
        .query(By.css('.patient-info-mrn-value'))
        ?.injector.get(TooltipDirective);
      expect(tooltipDirective?.tooltip()).toBe(longMrn);
    });

    it('should disable "Change patient" button when isInquiry is true', () => {
      component.sourcePatientOID.set(100);
      component.isInquiry = true;
      fixture.detectChanges();

      const btn = (fixture.nativeElement as HTMLElement).querySelector('sympl-tertiary-button[text="Change patient"]') as any;
      expect(btn?.disabled).toBe(true);
    });

    it('should render a "Clear" button beside "Change patient" and reset the tab once confirmed', () => {
      component.sourcePatientOID.set(100);
      component.selectedEncounterOID.set(10);
      fixture.detectChanges();

      const btn = (fixture.nativeElement as HTMLElement).querySelector('sympl-tertiary-button[text="Clear"]');
      expect(btn).toBeTruthy();

      btn?.dispatchEvent(new Event('click'));
      answerClearConfirmWith(true, 'Yes');

      expect(component.sourcePatientOID()).toBe(0);
      expect(component.selectedEncounterOID()).toBe(0);
    });

    it('should disable the "Clear" button when isInquiry is true', () => {
      component.sourcePatientOID.set(100);
      component.isInquiry = true;
      fixture.detectChanges();

      const btn = (fixture.nativeElement as HTMLElement).querySelector('sympl-tertiary-button[text="Clear"]') as any;
      expect(btn?.disabled).toBe(true);
    });

    it('should render sympl-tertiary-button for "Move Encounter" in table rows', () => {
      component.sourcePatientOID.set(100);
      component.encounters.set([sourceRow]);
      fixture.detectChanges();

      const btn = (fixture.nativeElement as HTMLElement).querySelector('sympl-tertiary-button[text="Move Encounter"]');
      expect(btn).toBeTruthy();
      expect(btn?.getAttribute('type')).toBe('button');
    });

    it('should disable "Move Encounter" button when isInquiry is true', () => {
      component.sourcePatientOID.set(100);
      component.encounters.set([sourceRow]);
      component.isInquiry = true;
      fixture.detectChanges();

      const btn = (fixture.nativeElement as HTMLElement).querySelector('sympl-tertiary-button[text="Move Encounter"]') as any;
      expect(btn?.disabled).toBe(true);
    });

    it('should disable "Move Encounter" button when loadingEncounter is true', () => {
      component.sourcePatientOID.set(100);
      component.encounters.set([sourceRow]);
      component.loadingEncounter.set(true);
      fixture.detectChanges();

      const btn = (fixture.nativeElement as HTMLElement).querySelector('sympl-tertiary-button[text="Move Encounter"]') as any;
      expect(btn?.disabled).toBe(true);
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
    it('should show the full date and time from the payload value', () => {
      expect(component.dateText('6/16/2010 14:30')).toBe('6/16/2010 14:30');
      expect(component.dateText('2010-06-16T14:30:00')).toBe('2010-06-16T14:30:00');
    });

    it('should leave a date-only value untouched', () => {
      expect(component.dateText('6/16/2010')).toBe('6/16/2010');
    });

    it('should show the em dash for an empty date and nothing for a blocked one', () => {
      expect(component.dateText('')).toBe('—');
      expect(component.dateText(null)).toBe('—');
      expect(component.dateText('<Blocked>')).toBe('');
    });

    it('should tooltip the full date and time, and Private for a blocked date', () => {
      expect(component.dateTooltip('6/16/2010 14:30')).toBe('6/16/2010 14:30');
      expect(component.dateTooltip('<Blocked>')).toBe('Private');
      expect(component.dateTooltip('')).toBe('');
      expect(component.dateTooltip(null)).toBe('');
    });
  });

  describe('sortEncounters (p-table [customSort] handler)', () => {
    function row(overrides: Partial<MoveEncounterRow>): MoveEncounterRow {
      return { ...sourceRow, ...overrides };
    }

    describe('date fields (StartDate / EndDate)', () => {
      it('should sort StartDate chronologically ascending, not lexicographically', () => {
        const rows = [row({ OID: 1, StartDate: '9/15/2026' }), row({ OID: 2, StartDate: '10/30/2023' })];
        const event: SortEvent = { data: rows, field: 'StartDate', order: 1 };

        component.sortEncounters(event);

        expect(event.data?.map((r) => r.OID)).toEqual([2, 1]);
      });

      it('should sort StartDate descending when order is -1', () => {
        const rows = [row({ OID: 1, StartDate: '10/30/2023' }), row({ OID: 2, StartDate: '9/15/2026' })];
        const event: SortEvent = { data: rows, field: 'StartDate', order: -1 };

        component.sortEncounters(event);

        expect(event.data?.map((r) => r.OID)).toEqual([2, 1]);
      });

      it('should sort an empty EndDate to the front on ascending order, without corrupting the rest', () => {
        const rows = [
          row({ OID: 1, EndDate: '6/18/2010' }),
          row({ OID: 2, EndDate: '' }),
          row({ OID: 3, EndDate: '6/16/2009' }),
        ];
        const event: SortEvent = { data: rows, field: 'EndDate', order: 1 };

        component.sortEncounters(event);

        expect(event.data?.map((r) => r.OID)).toEqual([2, 3, 1]);
      });

      it('should sort an empty EndDate to the back on descending order', () => {
        const rows = [
          row({ OID: 1, EndDate: '6/18/2010' }),
          row({ OID: 2, EndDate: '' }),
          row({ OID: 3, EndDate: '6/16/2009' }),
        ];
        const event: SortEvent = { data: rows, field: 'EndDate', order: -1 };

        component.sortEncounters(event);

        expect(event.data?.map((r) => r.OID)).toEqual([1, 3, 2]);
      });

      it('should treat two empty EndDates as equal (stable relative order)', () => {
        const rows = [row({ OID: 1, EndDate: '' }), row({ OID: 2, EndDate: '' })];
        const event: SortEvent = { data: rows, field: 'EndDate', order: 1 };

        component.sortEncounters(event);

        expect(event.data?.map((r) => r.OID)).toEqual([1, 2]);
      });

      it('should handle null date values', () => {
        const rows = [
          row({ OID: 1, StartDate: '6/18/2010' }),
          row({ OID: 2, StartDate: null as any }),
          row({ OID: 3, StartDate: '6/16/2009' }),
        ];
        const event: SortEvent = { data: rows, field: 'StartDate', order: 1 };

        component.sortEncounters(event);

        expect(event.data?.map((r) => r.OID)).toEqual([2, 3, 1]);
      });
    });

    describe('non-date fields', () => {
      it('should sort a string field alphabetically ascending', () => {
        const rows = [row({ OID: 1, FacilityName: 'St. Mary' }), row({ OID: 2, FacilityName: 'Gladden Hospital' })];
        const event: SortEvent = { data: rows, field: 'FacilityName', order: 1 };

        component.sortEncounters(event);

        expect(event.data?.map((r) => r.OID)).toEqual([2, 1]);
      });

      it('should sort a string field descending when order is -1', () => {
        const rows = [row({ OID: 1, FacilityName: 'Gladden Hospital' }), row({ OID: 2, FacilityName: 'St. Mary' })];
        const event: SortEvent = { data: rows, field: 'FacilityName', order: -1 };

        component.sortEncounters(event);

        expect(event.data?.map((r) => r.OID)).toEqual([2, 1]);
      });

      it('should sort an empty string field to the front on ascending order', () => {
        const rows = [row({ OID: 1, Diagnosis: 'Appendicitis' }), row({ OID: 2, Diagnosis: '' })];
        const event: SortEvent = { data: rows, field: 'Diagnosis', order: 1 };

        component.sortEncounters(event);

        expect(event.data?.map((r) => r.OID)).toEqual([2, 1]);
      });

      it('should handle non-string values gracefully', () => {
        const rows = [row({ OID: 1, Diagnosis: 'Appendicitis' }), row({ OID: 2, Diagnosis: null as any })];
        const event: SortEvent = { data: rows, field: 'Diagnosis', order: 1 };

        component.sortEncounters(event);

        expect(event.data?.map((r) => r.OID)).toEqual([2, 1]);
      });
    });

    it('should default to ascending order when event.order is not set', () => {
      const rows = [row({ OID: 1, StartDate: '9/15/2026' }), row({ OID: 2, StartDate: '10/30/2023' })];
      const event: SortEvent = { data: rows, field: 'StartDate' };

      component.sortEncounters(event);

      expect(event.data?.map((r) => r.OID)).toEqual([2, 1]);
    });

    it('should do nothing when event.data is undefined', () => {
      const event: SortEvent = { field: 'StartDate', order: 1 };
      expect(() => component.sortEncounters(event)).not.toThrow();
    });

    it('should handle rows with missing field values', () => {
      const rows = [row({ OID: 1, Diagnosis: 'Test' }), { OID: 2 } as any];
      const event: SortEvent = { data: rows, field: 'Diagnosis', order: 1 };

      component.sortEncounters(event);

      expect(event.data?.map((r) => r.OID)).toEqual([2, 1]);
    });
  });
});
