import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { By } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TooltipDirective } from 'ngx-bootstrap/tooltip';
import { ToastrModule } from 'ngx-toastr';
import { SortEvent } from 'primeng/api';
import { BehaviorSubject, defer, of, Subject, throwError } from 'rxjs';

import {
  AccessLogAction,
  ChangeEncounterFacilityResult,
  EncFacilityChange,
  MidasFunctions,
  NeonatalService,
  QMService,
} from 'projects/cm-midas-api';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api/api/core.service';
import { PatientLookupDetails } from 'src/cm-model/patient';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { EncFacilityChangeDataService } from 'src/cm-services/system-management/enc-facility-change.service';

import { EncFacilityChangeRow, EncFacilityChangeState } from '../../models/patient-data-management-tab';
import {
  ChangeEncounterFacilityTabComponent,
  emptyEncFacilityChangeState,
} from './change-encounter-facility-tab.component';
import {
  CHANGE_FACILITY_SUCCEEDED_HEADER,
  CHANGE_FACILITY_SUCCEEDED_MESSAGE,
  CHANGE_FACILITY_TITLE,
  LOCK_CONTENTION_PREFIX,
  NEW_FACILITY_REQUIRED_MESSAGE,
  NO_ENCOUNTER_SELECTED_MESSAGE,
  NO_LOCK_HELD_MESSAGE,
  SAME_FACILITY_MESSAGE,
} from './change-encounter-facility.constants';

describe('ChangeEncounterFacilityTabComponent', () => {
  let component: ChangeEncounterFacilityTabComponent;
  let fixture: ComponentFixture<ChangeEncounterFacilityTabComponent>;

  const mockRouter = { navigate: jasmine.createSpy('navigate') };

  const mockEncFacilityChange = {
    getEncounter: jasmine.createSpy('getEncounter').and.returnValue(of({} as EncFacilityChange)),
    changeFacility: jasmine
      .createSpy('changeFacility')
      .and.returnValue(of({ Succeeded: true, Message: '' } as ChangeEncounterFacilityResult)),
    releaseLock: jasmine.createSpy('releaseLock').and.returnValue(of(true)),
  };

  let patientLookupDetails: BehaviorSubject<PatientLookupDetails | null>;
  const mockPatientService = {
    get patientLookupDetails() {
      return patientLookupDetails;
    },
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

  let encFacilityChangeCloseRequest$: Subject<void>;
  const mockSidebarCommentsService = {
    get encFacilityChangeCloseRequest$() {
      return encFacilityChangeCloseRequest$;
    },
    setEncFacilityChangeSidebarStatus: jasmine.createSpy('setEncFacilityChangeSidebarStatus'),
    requestCloseEncFacilityChangeSidebar: jasmine.createSpy('requestCloseEncFacilityChangeSidebar'),
  };

  function lastMessageArgs(): { title: string; message: string; icon: unknown; responseButtons: unknown } {
    const call = mockBsModalService.show.calls.mostRecent();
    return call.args[1].initialState;
  }

  const sourceRow: EncFacilityChangeRow = {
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
    encFacilityChangeCloseRequest$ = new Subject<void>();

    Object.values(mockEncFacilityChange).forEach((spy) => (spy as jasmine.Spy).calls.reset());
    mockEncFacilityChange.getEncounter.and.returnValue(of({} as EncFacilityChange));
    mockEncFacilityChange.changeFacility.and.returnValue(
      of({ Succeeded: true, Message: '' } as ChangeEncounterFacilityResult)
    );
    mockEncFacilityChange.releaseLock.and.returnValue(of(true));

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

    mockSidebarCommentsService.setEncFacilityChangeSidebarStatus.calls.reset();
    mockSidebarCommentsService.requestCloseEncFacilityChangeSidebar.calls.reset();

    mockPatientService.getPatDemo.calls.reset();
    mockPatientService.getPatDemo.and.returnValue(of({}));

    await TestBed.configureTestingModule({
      // `PatientlookupComponent` (opened via `openSourcePatientLookup`) is a real component whose own
      // constructor injects ngx-toastr's `ToastrService` directly, plus `OpenitemsService` /
      // `LockingService` / the generated `CoreService` — `ToastrModule.forRoot({})` +
      // `HttpClientTestingModule` are the same fixes that component's own spec uses to satisfy that DI
      // chain rather than mocking each service individually.
      imports: [ChangeEncounterFacilityTabComponent, ToastrModule.forRoot({}), HttpClientTestingModule],
      providers: [
        { provide: Router, useValue: mockRouter },
        { provide: EncFacilityChangeDataService, useValue: mockEncFacilityChange },
        { provide: PatientService, useValue: mockPatientService },
        { provide: AccessLogService, useValue: mockAccessLogService },
        { provide: AuthenticationService, useValue: mockAuthenticationService },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: BsModalService, useValue: mockBsModalService },
        { provide: SidebarCommentsService, useValue: mockSidebarCommentsService },
        // Generated API services use a bare `@Injectable()` (no `providedIn: 'root'`) — real app code
        // relies on `ApiModule`'s explicit `providers` array for this. `PatientlookupComponent`'s own
        // `OpenitemsService -> LockingService -> (CoreService, QMService, NeonatalService)` chain needs
        // real instances to construct; `patientlookup.component.spec.ts` uses the identical fix.
        ApiCoreService,
        QMService,
        NeonatalService,
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    })
      // CmCoreModule's ModalModule.forRoot() shadows the BsModalService provider above.
      .overrideProvider(BsModalService, { useValue: mockBsModalService })
      .compileComponents();

    fixture = TestBed.createComponent(ChangeEncounterFacilityTabComponent);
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
      expect(component.lockId()).toBe(0);
      expect(component.lockMessage()).toBe('');
      expect(component.currentFacilityOID()).toBe(0);
      expect(component.currentFacilityName()).toBe('');
      expect(component.newFacilityOID()).toBe(0);
      expect(component.newFacilityName()).toBe('');
      expect(component.newFacilityCode()).toBe('');
      expect(component.panelOpen()).toBeFalse();
      expect(component.changing()).toBeFalse();
      expect(component.loadingEncounter()).toBeFalse();
      expect(component.newFacilityError()).toBe('');
    });

    it('should default restoredState to null', () => {
      expect(component.restoredState).toBeNull();
    });

    it('emptyEncFacilityChangeState() should return the fully-zeroed shape', () => {
      expect(emptyEncFacilityChangeState()).toEqual({
        sourcePatientOID: 0,
        sourcePatientLabel: '',
        sourcePatientDOB: '',
        sourcePatientMRN: '',
        sourcePatientMrnLabel: 'MRN / ID',
        encounters: [],
        selectedEncounterOID: 0,
        lockId: 0,
        lockMessage: '',
        currentFacilityOID: 0,
        currentFacilityName: '',
        newFacilityOID: 0,
        newFacilityName: '',
        newFacilityCode: '',
        newFacilityError: '',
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
  });

  describe('CONSTRUCTOR & LIFECYCLE', () => {
    it('should set up the sidebar status effect in constructor', () => {
      component.panelOpen.set(true);
      fixture.detectChanges();
      expect(mockSidebarCommentsService.setEncFacilityChangeSidebarStatus).toHaveBeenCalledWith(true);
    });
  });

  describe('ngOnInit', () => {
    it('should NOT apply any state when restoredState is null', () => {
      component.restoredState = null;
      component.ngOnInit();
      expect(component.sourcePatientOID()).toBe(0);
    });

    it('should apply restoredState onto the signals', () => {
      const state: EncFacilityChangeState = {
        sourcePatientOID: 100,
        sourcePatientLabel: 'Richards,Irving',
        sourcePatientDOB: '12/2/1971',
        sourcePatientMRN: '557-11-8580',
        sourcePatientMrnLabel: 'MRN / ID',
        encounters: [sourceRow],
        selectedEncounterOID: 10,
        lockId: 5,
        lockMessage: '',
        currentFacilityOID: 1,
        currentFacilityName: 'Memorial Hospital',
        newFacilityOID: 2,
        newFacilityName: 'City Hospital',
        newFacilityCode: 'CITY',
        newFacilityError: '',
        panelOpen: true,
      };
      component.restoredState = state;

      component.ngOnInit();

      expect(component.sourcePatientOID()).toBe(100);
      expect(component.sourcePatientLabel()).toBe('Richards,Irving');
      expect(component.encounters()).toEqual([sourceRow]);
      expect(component.selectedEncounterOID()).toBe(10);
      expect(component.lockId()).toBe(5);
      expect(component.currentFacilityOID()).toBe(1);
      expect(component.newFacilityOID()).toBe(2);
      expect(component.panelOpen()).toBeTrue();
    });

    it('should restore a pending newFacilityError instead of clearing it, and set submittedInvalid so the control\'s error styling comes back too', () => {
      const state: EncFacilityChangeState = {
        ...emptyEncFacilityChangeState(),
        selectedEncounterOID: 10,
        panelOpen: true,
        newFacilityError: NEW_FACILITY_REQUIRED_MESSAGE,
      };
      component.restoredState = state;

      component.ngOnInit();

      expect(component.newFacilityError()).toBe(NEW_FACILITY_REQUIRED_MESSAGE);
      expect(component.submittedInvalid).toBeTrue();
    });

    it('should NOT set submittedInvalid when the restored newFacilityError is empty', () => {
      const state: EncFacilityChangeState = { ...emptyEncFacilityChangeState(), panelOpen: true };
      component.restoredState = state;

      component.ngOnInit();

      expect(component.newFacilityError()).toBe('');
      expect(component.submittedInvalid).toBeFalsy();
    });

    it('should synchronously push the restored panelOpen onto the shared sidebar-status subject, not rely on the constructor effect to flush in time', () => {
      const state: EncFacilityChangeState = { ...emptyEncFacilityChangeState(), panelOpen: true };
      component.restoredState = state;

      component.ngOnInit();

      expect(mockSidebarCommentsService.setEncFacilityChangeSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should NOT call setEncFacilityChangeSidebarStatus when there is no restoredState', () => {
      component.restoredState = null;

      component.ngOnInit();

      expect(mockSidebarCommentsService.setEncFacilityChangeSidebarStatus).not.toHaveBeenCalled();
    });

    it('should emit stateChange after applying restoredState', () => {
      const state: EncFacilityChangeState = { ...emptyEncFacilityChangeState(), selectedEncounterOID: 10, panelOpen: true };
      component.restoredState = state;

      const emissions: EncFacilityChangeState[] = [];
      component.stateChange.subscribe((emittedState) => emissions.push(emittedState));

      component.ngOnInit();

      expect(emissions.length).toBe(1);
      expect(emissions[0].panelOpen).toBeTrue();
      expect(emissions[0].selectedEncounterOID).toBe(10);
    });

    it('should coerce a non-positive restored lockId to 0', () => {
      component.restoredState = { ...emptyEncFacilityChangeState(), lockId: -5 };
      component.ngOnInit();
      expect(component.lockId()).toBe(0);
    });

    it('should coerce a non-array restored encounters list to an empty array', () => {
      component.restoredState = { ...emptyEncFacilityChangeState(), encounters: 'not-an-array' as any };
      component.ngOnInit();
      expect(component.encounters()).toEqual([]);
    });

    it('should subscribe to encFacilityChangeCloseRequest$ and close panel when it emits', () => {
      spyOn(component, 'closePanel');
      component.ngOnInit();
      encFacilityChangeCloseRequest$.next();
      expect(component.closePanel).toHaveBeenCalled();
    });
  });

  describe('ngOnDestroy', () => {
    it('should release the lock when panel is open', () => {
      component.panelOpen.set(true);
      component.lockId.set(77);

      component.ngOnDestroy();

      expect(mockEncFacilityChange.releaseLock).toHaveBeenCalledWith(77);
      expect(mockSidebarCommentsService.setEncFacilityChangeSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should reset sidebar status even when panel is closed', () => {
      component.panelOpen.set(false);
      component.ngOnDestroy();
      expect(mockSidebarCommentsService.setEncFacilityChangeSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should not release lock when panel is closed', () => {
      component.panelOpen.set(false);
      component.lockId.set(77);
      component.ngOnDestroy();
      expect(mockEncFacilityChange.releaseLock).not.toHaveBeenCalled();
    });

    it('should not release lock when no lock is held even if panel is open', () => {
      component.panelOpen.set(true);
      component.lockId.set(0);
      component.ngOnDestroy();
      expect(mockEncFacilityChange.releaseLock).not.toHaveBeenCalled();
    });

    it('should call super.ngOnDestroy', () => {
      spyOn(Object.getPrototypeOf(ChangeEncounterFacilityTabComponent.prototype), 'ngOnDestroy');
      component.ngOnDestroy();
      expect(Object.getPrototypeOf(ChangeEncounterFacilityTabComponent.prototype).ngOnDestroy).toHaveBeenCalled();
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

    // AB#1763182's narrower fix (showing only the value from EncMoveGetPatData's MRNTo under a fixed
    // "MRN / ID" caption) has been superseded: the label and value are now both read from the same
    // `patientdemographics` field, so the caption and the data it names always agree, at the cost of
    // the caption no longer being a fixed "MRN / ID" — see `resolveMrnIdDisplay`.
    it('should populate sourcePatientMRN/sourcePatientMrnLabel from patientdemographics’ PatientID1 pair when no encounter is combo’d', () => {
      mockPatientService.getPatDemo.and.returnValue(
        of({ PrivacyProfileInfo: { PatientID1: '557-11-8580', PatientID1Label: 'SSN:' } })
      );

      component.openSourcePatientLookup();
      patientLookupDetails.next(selectSourcePatientDetails());

      expect(component.sourcePatientMRN()).toBe('557-11-8580');
      expect(component.sourcePatientMrnLabel()).toBe('SSN');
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

    it('should fall back to the default "MRN / ID" label when patientdemographics has no label for the slot', () => {
      mockPatientService.getPatDemo.and.returnValue(of({ PrivacyProfileInfo: {} }));

      component.openSourcePatientLookup();
      patientLookupDetails.next(selectSourcePatientDetails());

      expect(component.sourcePatientMrnLabel()).toBe('MRN / ID');
      expect(component.sourcePatientMRN()).toBe('');
    });

    // CF-025: `Info` is not privacy-filtered — only `PrivacyProfileInfo` substitutes the `'<Blocked>'`
    // sentinel for a field the user's privacy profile hides, exactly as `patheader.component.ts`'s own
    // `isPrivate`/`fieldMarkup` read only `PrivacyProfileInfo`, never `Info`. Reading `Info` instead
    // would leak a blocked patient's real MRN/ID.
    it('should read the blocked sentinel from PrivacyProfileInfo, never the unfiltered value on Info', () => {
      mockPatientService.getPatDemo.and.returnValue(
        of({
          Info: { PatientID1: '557-11-8580', PatientID1Label: 'SSN:' },
          PrivacyProfileInfo: { PatientID1: '<Blocked>', PatientID1Label: 'SSN:' },
        })
      );

      component.openSourcePatientLookup();
      patientLookupDetails.next(selectSourcePatientDetails());

      expect(component.sourcePatientMRN()).toBe('<Blocked>');
      expect(component.sourcePatientMRN()).not.toBe('557-11-8580');
    });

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

    it('should reset the encounter selection and current facility, and keep the panel closed on a new source pick', () => {
      component.selectedEncounterOID.set(10);
      component.currentFacilityOID.set(1);
      component.panelOpen.set(true);

      component.openSourcePatientLookup();
      patientLookupDetails.next(selectSourcePatientDetails());

      expect(component.selectedEncounterOID()).toBe(0);
      expect(component.currentFacilityOID()).toBe(0);
      expect(component.panelOpen()).toBeFalse();
    });

    it('should reset the New Facility pick on a new source pick', () => {
      component.newFacilityOID.set(2);
      component.newFacilityName.set('City Hospital');

      component.openSourcePatientLookup();
      patientLookupDetails.next(selectSourcePatientDetails());

      expect(component.newFacilityOID()).toBe(0);
      expect(component.newFacilityName()).toBe('');
    });

    it('should release a previously held lock when a new source patient is picked', () => {
      component.lockId.set(77);

      component.openSourcePatientLookup();
      patientLookupDetails.next(selectSourcePatientDetails());

      expect(mockEncFacilityChange.releaseLock).toHaveBeenCalledWith(77);
      expect(component.lockId()).toBe(0);
    });

    it('should emit stateChange with the applied source patient', () => {
      const emissions: EncFacilityChangeState[] = [];
      component.stateChange.subscribe((state) => emissions.push(state));

      component.openSourcePatientLookup();
      patientLookupDetails.next(selectSourcePatientDetails());

      // A second emission follows once the MRN fetch (mocked synchronous here via `of(...)`) resolves.
      expect(emissions.length).toBe(2);
      expect(emissions[0].sourcePatientOID).toBe(100);
    });

    it('should re-emit stateChange with the resolved MRN/ID once patientdemographics completes', () => {
      mockPatientService.getPatDemo.and.returnValue(of({ PrivacyProfileInfo: { PatientID1: '123-45-6789' } }));
      const emissions: EncFacilityChangeState[] = [];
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

  describe('LOOKUP RACE FIX (CF: concurrent take(1) on a shared BehaviorSubject)', () => {
    it('should unsubscribe a still-armed previous lookup subscription when a new one opens', () => {
      component.openSourcePatientLookup();
      component.openSourcePatientLookup();

      patientLookupDetails.next(selectSourcePatientDetails({ OID: 555, Name: 'Second Lookup Only' }));

      expect(component.sourcePatientOID()).toBe(555);
    });
  });

  describe('selectEncounter', () => {
    it('should do nothing when isInquiry is true', () => {
      component.isInquiry = true;
      component.selectEncounter(10);
      expect(mockEncFacilityChange.getEncounter).not.toHaveBeenCalled();
    });

    it('should do nothing when a GET is already in flight', () => {
      component.loadingEncounter.set(true);
      component.selectEncounter(10);
      expect(mockEncFacilityChange.getEncounter).not.toHaveBeenCalled();
    });

    it('should show an error and NOT call the server when encounterOID is 0', () => {
      component.selectEncounter(0);
      expect(mockEncFacilityChange.getEncounter).not.toHaveBeenCalled();
      expect(lastMessageArgs().message).toBe(NO_ENCOUNTER_SELECTED_MESSAGE);
    });

    it('should call getEncounter with the encounter OID and open the panel on success', () => {
      mockEncFacilityChange.getEncounter.and.returnValue(of({ LockID: 5, LockMessage: '' } as EncFacilityChange));

      component.selectEncounter(10);

      expect(mockEncFacilityChange.getEncounter).toHaveBeenCalledWith(10);
      expect(component.selectedEncounterOID()).toBe(10);
      expect(component.lockId()).toBe(5);
      expect(component.panelOpen()).toBeTrue();
      expect(component.loadingEncounter()).toBeFalse();
    });

    it('should release any previously held lock before selecting a new encounter', () => {
      component.lockId.set(77);
      mockEncFacilityChange.getEncounter.and.returnValue(of({ LockID: 5, LockMessage: '' } as EncFacilityChange));

      component.selectEncounter(10);

      expect(mockEncFacilityChange.releaseLock).toHaveBeenCalledWith(77);
    });

    it('should reset a previously picked New Facility before selecting a new encounter', () => {
      component.newFacilityOID.set(2);
      mockEncFacilityChange.getEncounter.and.returnValue(of({ LockID: 5, LockMessage: '' } as EncFacilityChange));

      component.selectEncounter(10);

      expect(component.newFacilityOID()).toBe(0);
    });

    it('should emit stateChange on a successful load', () => {
      mockEncFacilityChange.getEncounter.and.returnValue(of({ LockID: 5, LockMessage: '' } as EncFacilityChange));
      const emissions: EncFacilityChangeState[] = [];
      component.stateChange.subscribe((state) => emissions.push(state));

      component.selectEncounter(10);

      expect(emissions.length).toBe(1);
      expect(emissions[0].selectedEncounterOID).toBe(10);
    });

    it('should NOT show the lock-contention modal when LockMessage is empty', () => {
      mockEncFacilityChange.getEncounter.and.returnValue(of({ LockID: 5, LockMessage: '' } as EncFacilityChange));

      component.selectEncounter(10);

      expect(mockBsModalService.show).not.toHaveBeenCalled();
    });

    it('should show the lock-contention modal when LockMessage is set', () => {
      mockEncFacilityChange.getEncounter.and.returnValue(
        of({ LockID: 5, LockMessage: 'Record currently being processed by Nijin NT.' } as EncFacilityChange)
      );

      component.selectEncounter(10);

      expect(mockBsModalService.show).toHaveBeenCalled();
      expect(lastMessageArgs().message).toContain('Record currently being processed by Nijin NT.');
      expect(lastMessageArgs().message).toContain('Every action in this panel is disabled except Cancel.');
      expect(lastMessageArgs().title).toBe(`${CHANGE_FACILITY_TITLE} is locked`);
    });

    it('should set lockMessage from the response even when a lock is held', () => {
      mockEncFacilityChange.getEncounter.and.returnValue(
        of({ LockID: 5, LockMessage: 'Record currently being processed by Nijin NT.' } as EncFacilityChange)
      );

      component.selectEncounter(10);

      expect(component.lockMessage()).toBe('Record currently being processed by Nijin NT.');
      expect(component.isPanelInquiry()).toBeTrue();
    });

    it('should show an error toast and stop loading when the GET fails on both attempts', (done) => {
      mockEncFacilityChange.getEncounter.and.returnValue(throwError(() => new Error('network error')));

      component.selectEncounter(10);

      setTimeout(() => {
        expect(mockToastService.ErrorToast).toHaveBeenCalled();
        expect(component.loadingEncounter()).toBeFalse();
        done();
      }, 400);
    });

    it('should recover via the automatic retry when the first attempt fails and the second succeeds', (done) => {
      let subscriptionCount = 0;
      mockEncFacilityChange.getEncounter.and.returnValue(
        defer(() => {
          subscriptionCount++;
          return subscriptionCount === 1
            ? throwError(() => new Error('transient'))
            : of({ LockID: 5, LockMessage: '' } as EncFacilityChange);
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

    describe('loadCurrentFacility (fired after a successful selectEncounter)', () => {
      beforeEach(() => {
        component.sourcePatientOID.set(100);
        component.encounters.set([sourceRow]);
        mockEncFacilityChange.getEncounter.and.returnValue(of({ LockID: 5, LockMessage: '' } as EncFacilityChange));
      });

      it('should set currentFacilityOID/Name from the demographics payload', () => {
        mockPatientService.getPatDemo.and.returnValue(
          of({ Info: { EncFacility: { OID: 1, Name: 'Memorial Hospital' } } })
        );

        component.selectEncounter(sourceRow.OID);

        expect(mockPatientService.getPatDemo).toHaveBeenCalledWith(100, sourceRow.OID);
        expect(component.currentFacilityOID()).toBe(1);
        expect(component.currentFacilityName()).toBe('Memorial Hospital');
      });

      it('should fall back to the grid row’s FacilityName when the demographics payload has no facility name', () => {
        mockPatientService.getPatDemo.and.returnValue(of({ Info: { EncFacility: {} } }));

        component.selectEncounter(sourceRow.OID);

        expect(component.currentFacilityOID()).toBe(0);
        expect(component.currentFacilityName()).toBe(sourceRow.FacilityName);
      });

      it('should fall back to the grid row’s FacilityName and leave OID at 0 when the demographics call fails', () => {
        mockPatientService.getPatDemo.and.returnValue(throwError(() => new Error('network error')));

        component.selectEncounter(sourceRow.OID);

        expect(component.currentFacilityOID()).toBe(0);
        expect(component.currentFacilityName()).toBe(sourceRow.FacilityName);
      });

      it('should NOT call getPatDemo for the current facility when no source patient is selected', () => {
        component.sourcePatientOID.set(0);
        mockPatientService.getPatDemo.calls.reset();

        component.selectEncounter(sourceRow.OID);

        expect(mockPatientService.getPatDemo).not.toHaveBeenCalled();
      });

      // Re-confirms the same whole-patient pair `applySourcePatient` already set — never switches to
      // EncLevelID, even though a specific encounter is now in context.
      it('should re-confirm the PatientID1 pair, never EncLevelID, once an encounter is selected', () => {
        component.sourcePatientMrnLabel.set('SSN');
        component.sourcePatientMRN.set('557-11-8580');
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

        component.selectEncounter(sourceRow.OID);

        expect(component.sourcePatientMrnLabel()).toBe('SSN');
        expect(component.sourcePatientMRN()).toBe('557-11-8580');
      });

      // Bug fix: `applySourcePatient`'s fetch and `loadCurrentFacility`'s own fetch both write
      // sourcePatientMrnLabel/sourcePatientMRN. Without a shared cancel-token, picking a patient and
      // then quickly selecting one of its encounters leaves both HTTP requests alive, and a stale
      // response landing after a fresher one would overwrite the card with outdated data.
      it('should cancel a still-in-flight fetch from applySourcePatient when an encounter is selected right after, so a stale response cannot overwrite the fresher one', () => {
        const pendingFromPatientPick = new Subject<{ PrivacyProfileInfo: { PatientID1: string } }>();
        mockPatientService.getPatDemo.and.returnValues(
          pendingFromPatientPick,
          of({ PrivacyProfileInfo: { PatientID1: '557-11-8580', PatientID1Label: 'SSN:' } })
        );

        component.openSourcePatientLookup();
        patientLookupDetails.next(selectSourcePatientDetails());

        component.selectEncounter(sourceRow.OID);

        expect(component.sourcePatientMrnLabel()).toBe('SSN');
        expect(component.sourcePatientMRN()).toBe('557-11-8580');

        // The stale response from the patient pick arrives late — it must be ignored because
        // selectEncounter's own fetch already unsubscribed it.
        pendingFromPatientPick.next({ PrivacyProfileInfo: { PatientID1: '999-99-9999' } });

        expect(component.sourcePatientMrnLabel()).toBe('SSN');
        expect(component.sourcePatientMRN()).toBe('557-11-8580');
      });
    });
  });

  /**
   * Answers the "Clear this tab?" confirmation exactly the way a real button click does.
   *
   * `content` is set on the object the mocked `show` already returned, because `openMessage` captured
   * that same object into `messageRef` — the same indirection `clearSourcePatient()`'s own read-back
   * goes through.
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

      expect(mockEncFacilityChange.releaseLock).toHaveBeenCalledWith(77);
      expect(component.sourcePatientOID()).toBe(0);
      expect(component.panelOpen()).toBeFalse();
    });

    it('should NOT reset when the user answers No', () => {
      component.sourcePatientOID.set(100);

      component.clearSourcePatient();
      answerClearConfirmWith(true, 'No');

      expect(component.sourcePatientOID()).toBe(100);
      expect(mockEncFacilityChange.releaseLock).not.toHaveBeenCalled();
    });

    it('should NOT reset when the dialog is dismissed without an answer (formsaved false)', () => {
      component.sourcePatientOID.set(100);

      component.clearSourcePatient();
      answerClearConfirmWith(false);

      expect(component.sourcePatientOID()).toBe(100);
    });

    it('should emit stateChange with the empty state once confirmed', () => {
      const emissions: EncFacilityChangeState[] = [];
      component.stateChange.subscribe((state) => emissions.push(state));

      component.clearSourcePatient();
      answerClearConfirmWith(true, 'Yes');

      expect(emissions.length).toBe(1);
      expect(emissions[0]).toEqual(emptyEncFacilityChangeState());
    });
  });

  describe('onNewFacilityChanged', () => {
    it('should set newFacilityOID/Name/Code and clear any existing error on a valid pick', () => {
      component.newFacilityError.set('A new facility must be selected.');

      component.onNewFacilityChanged({ OID: 2, Code: 'CITY', Name: 'City Hospital' } as any);

      expect(component.newFacilityOID()).toBe(2);
      expect(component.newFacilityName()).toBe('City Hospital');
      expect(component.newFacilityCode()).toBe('CITY');
      expect(component.newFacilityError()).toBe('');
    });

    it('should refuse and reset the field when the picked facility equals the current facility', () => {
      component.currentFacilityOID.set(1);

      component.onNewFacilityChanged({ OID: 1, Code: 'MEM', Name: 'Memorial Hospital' } as any);

      expect(lastMessageArgs().message).toBe(SAME_FACILITY_MESSAGE);
      expect(component.newFacilityOID()).toBe(0);
    });

    it('should NOT refuse when currentFacilityOID is 0 (not yet known)', () => {
      component.currentFacilityOID.set(0);

      component.onNewFacilityChanged({ OID: 1, Code: 'MEM', Name: 'Memorial Hospital' } as any);

      expect(mockBsModalService.show).not.toHaveBeenCalled();
      expect(component.newFacilityOID()).toBe(1);
    });

    it('should treat a non-positive OID as unpicked (0), never refusing', () => {
      component.currentFacilityOID.set(0);

      component.onNewFacilityChanged({ OID: 0, Code: '', Name: '' } as any);

      expect(mockBsModalService.show).not.toHaveBeenCalled();
      expect(component.newFacilityOID()).toBe(0);
    });

    it('should emit stateChange', () => {
      const emissions: EncFacilityChangeState[] = [];
      component.stateChange.subscribe((state) => emissions.push(state));

      component.onNewFacilityChanged({ OID: 2, Code: 'CITY', Name: 'City Hospital' } as any);

      expect(emissions.length).toBe(1);
      expect(emissions[0].newFacilityOID).toBe(2);
    });
  });

  describe('onNewFacilityCleared', () => {
    it('should reset the New Facility fields', () => {
      component.newFacilityOID.set(2);
      component.newFacilityName.set('City Hospital');
      component.newFacilityError.set('A new facility must be selected.');

      component.onNewFacilityCleared();

      expect(component.newFacilityOID()).toBe(0);
      expect(component.newFacilityName()).toBe('');
      expect(component.newFacilityError()).toBe('');
    });

    it('should emit stateChange', () => {
      const emissions: EncFacilityChangeState[] = [];
      component.stateChange.subscribe((state) => emissions.push(state));

      component.onNewFacilityCleared();

      expect(emissions.length).toBe(1);
    });
  });

  describe('changeFacility', () => {
    function setChangeable(): void {
      component.selectedEncounterOID.set(10);
      component.lockId.set(5);
      component.currentFacilityOID.set(1);
      component.newFacilityOID.set(2);
      component.newFacilityName.set('City Hospital');
      component.lockMessage.set('');
      component.isInquiry = false;
      component.changing.set(false);
    }

    it('should do nothing when isPanelInquiry is true', () => {
      setChangeable();
      component.lockMessage.set('Locked.');

      component.changeFacility();

      expect(mockEncFacilityChange.changeFacility).not.toHaveBeenCalled();
    });

    it('should do nothing while a change is already in flight', () => {
      setChangeable();
      component.changing.set(true);

      component.changeFacility();

      expect(mockEncFacilityChange.changeFacility).not.toHaveBeenCalled();
    });

    it('should show NO_ENCOUNTER_SELECTED_MESSAGE when no encounter is selected', () => {
      setChangeable();
      component.selectedEncounterOID.set(0);

      component.changeFacility();

      expect(lastMessageArgs().message).toBe(NO_ENCOUNTER_SELECTED_MESSAGE);
      expect(mockEncFacilityChange.changeFacility).not.toHaveBeenCalled();
    });

    it('should show NO_LOCK_HELD_MESSAGE when no lock is held (CF-024)', () => {
      setChangeable();
      component.lockId.set(0);

      component.changeFacility();

      expect(lastMessageArgs().message).toBe(NO_LOCK_HELD_MESSAGE);
      expect(mockEncFacilityChange.changeFacility).not.toHaveBeenCalled();
    });

    it('should set the inline error and mark the form submitted-invalid when no New Facility is picked', () => {
      setChangeable();
      component.newFacilityOID.set(0);

      component.changeFacility();

      expect(component.newFacilityError()).toBe(NEW_FACILITY_REQUIRED_MESSAGE);
      expect(component.submittedInvalid).toBeTrue();
      expect(mockBsModalService.show).not.toHaveBeenCalled();
      expect(mockEncFacilityChange.changeFacility).not.toHaveBeenCalled();
    });

    it('should emit the error onto stateChange, so the shell persists it across a navigate-away-and-back', () => {
      setChangeable();
      component.newFacilityOID.set(0);

      const emissions: EncFacilityChangeState[] = [];
      component.stateChange.subscribe((emittedState) => emissions.push(emittedState));

      component.changeFacility();

      expect(emissions.length).toBe(1);
      expect(emissions[0].newFacilityError).toBe(NEW_FACILITY_REQUIRED_MESSAGE);
    });

    it('should show SAME_FACILITY_MESSAGE and reset the pick when the new facility equals the current one', () => {
      setChangeable();
      component.newFacilityOID.set(1);

      component.changeFacility();

      expect(lastMessageArgs().message).toBe(SAME_FACILITY_MESSAGE);
      expect(component.newFacilityOID()).toBe(0);
      expect(mockEncFacilityChange.changeFacility).not.toHaveBeenCalled();
    });

    it('should POST the command with the legacy field shape when every prerequisite is satisfied', () => {
      setChangeable();

      component.changeFacility();

      expect(mockEncFacilityChange.changeFacility).toHaveBeenCalledWith({
        EncounterOID: 10,
        NewFacilityOID: 2,
        CurrentFacilityOID: 1,
        LockID: 5,
      });
    });

    it('should set changing back to false on the response', () => {
      setChangeable();
      component.changeFacility();
      expect(component.changing()).toBeFalse();
    });

    describe('on success (Succeeded: true)', () => {
      it('should update the changed row’s FacilityName and keep the source patient loaded', () => {
        setChangeable();
        component.sourcePatientOID.set(100);
        component.encounters.set([
          { ...sourceRow, OID: 10, FacilityName: 'Memorial Hospital' },
          { ...sourceRow, OID: 20, FacilityName: 'Gladden Hospital' },
        ]);

        component.changeFacility();

        const updatedRow = component.encounters().find((row) => row.OID === 10);
        expect(updatedRow?.FacilityName).toBe('City Hospital');
        expect(component.encounters().find((row) => row.OID === 20)?.FacilityName).toBe('Gladden Hospital');
        expect(component.sourcePatientOID()).toBe(100);
      });

      it('should close the panel and reset the selection/lock/current-facility/new-facility state', () => {
        setChangeable();
        component.panelOpen.set(true);

        component.changeFacility();

        expect(component.panelOpen()).toBeFalse();
        expect(component.selectedEncounterOID()).toBe(0);
        expect(component.lockId()).toBe(0);
        expect(component.lockMessage()).toBe('');
        expect(component.currentFacilityOID()).toBe(0);
        expect(component.currentFacilityName()).toBe('');
        expect(component.newFacilityOID()).toBe(0);
        expect(component.submittedInvalid).toBeFalse();
      });

      it('should NOT release the lock — EncFacilityChangeSet already released it server-side', () => {
        setChangeable();
        component.changeFacility();
        expect(mockEncFacilityChange.releaseLock).not.toHaveBeenCalled();
      });

      it('should show the success toast with the server message when supplied', () => {
        mockEncFacilityChange.changeFacility.and.returnValue(
          of({ Succeeded: true, Message: 'Facility changed.' } as ChangeEncounterFacilityResult)
        );
        setChangeable();

        component.changeFacility();

        expect(mockToastService.genericToast).toHaveBeenCalledWith(
          CHANGE_FACILITY_SUCCEEDED_HEADER,
          'Facility changed.',
          'success'
        );
      });

      it('should fall back to the generic success message when the server sends none', () => {
        mockEncFacilityChange.changeFacility.and.returnValue(
          of({ Succeeded: true, Message: '' } as ChangeEncounterFacilityResult)
        );
        setChangeable();

        component.changeFacility();

        expect(mockToastService.genericToast).toHaveBeenCalledWith(
          CHANGE_FACILITY_SUCCEEDED_HEADER,
          CHANGE_FACILITY_SUCCEEDED_MESSAGE,
          'success'
        );
      });

      it('should NOT emit changeSucceeded — the pill stays open, not the shell’s save-then-leave flow', () => {
        setChangeable();
        let emitted = false;
        component.changeSucceeded.subscribe(() => (emitted = true));

        component.changeFacility();

        expect(emitted).toBeFalse();
      });

      it('should log the Modify audit entry with the previous facility OID', () => {
        setChangeable();
        component.sourcePatientOID.set(100);

        component.changeFacility();

        expect(mockAccessLogService.setAccessLogAction).toHaveBeenCalledWith(AccessLogAction.Modify, 0, jasmine.anything());
        const logged = mockAccessLogService.addAuditLog.calls.mostRecent().args[0];
        expect(logged.FunctionCode).toBe(MidasFunctions.CFAC);
        expect(logged.EncounterOID).toBe(10);
        expect(logged.PatientOID).toBe(100);
        expect(logged.IncorrectFacilityOID).toBe(1);
        expect(logged.DataSaved).toBeTrue();
      });

      it('should NOT log an audit entry when the user is not logged in', () => {
        mockAuthenticationService.isUserLoggedIn.and.returnValue(false);
        mockAuthenticationService.loggedIn = false;
        setChangeable();

        component.changeFacility();

        expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
      });

      it('should still log when isUserLoggedIn is false but the loggedIn flag is true', () => {
        mockAuthenticationService.isUserLoggedIn.and.returnValue(false);
        mockAuthenticationService.loggedIn = true;
        setChangeable();

        component.changeFacility();

        expect(mockAccessLogService.addAuditLog).toHaveBeenCalled();
      });

      it('should NOT log an audit entry when accessLog.Action is null', () => {
        mockAccessLogService.setAccessLogAction.and.returnValue({ Action: null } as any);
        setChangeable();

        component.changeFacility();

        expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
      });
    });

    describe('on refusal (Succeeded: false)', () => {
      it('should show the server message', () => {
        mockEncFacilityChange.changeFacility.and.returnValue(
          of({ Succeeded: false, Message: 'New Facility must be different from Current Facility.' } as ChangeEncounterFacilityResult)
        );
        setChangeable();

        component.changeFacility();

        expect(lastMessageArgs().message).toBe('New Facility must be different from Current Facility.');
      });

      it('should fall back to a generic message when the server sends none', () => {
        mockEncFacilityChange.changeFacility.and.returnValue(
          of({ Succeeded: false, Message: '' } as ChangeEncounterFacilityResult)
        );
        setChangeable();

        component.changeFacility();

        expect(lastMessageArgs().message).toBe('The facility could not be changed.');
      });

      it('should set changing back to false without resetting the selection', () => {
        mockEncFacilityChange.changeFacility.and.returnValue(
          of({ Succeeded: false, Message: 'Refused.' } as ChangeEncounterFacilityResult)
        );
        setChangeable();

        component.changeFacility();

        expect(component.changing()).toBeFalse();
        expect(component.selectedEncounterOID()).toBe(10);
      });

      it('should NOT emit changeSucceeded', () => {
        mockEncFacilityChange.changeFacility.and.returnValue(
          of({ Succeeded: false, Message: 'Refused.' } as ChangeEncounterFacilityResult)
        );
        setChangeable();
        let emitted = false;
        component.changeSucceeded.subscribe(() => (emitted = true));

        component.changeFacility();

        expect(emitted).toBeFalse();
      });
    });

    describe('on transport error', () => {
      it('should show an error toast and reset changing, without changing the selection', () => {
        mockEncFacilityChange.changeFacility.and.returnValue(throwError(() => new Error('network error')));
        setChangeable();

        component.changeFacility();

        expect(mockToastService.ErrorToast).toHaveBeenCalled();
        expect(component.changing()).toBeFalse();
        expect(component.selectedEncounterOID()).toBe(10);
      });

      it('should NOT emit changeSucceeded', () => {
        mockEncFacilityChange.changeFacility.and.returnValue(throwError(() => new Error('network error')));
        setChangeable();
        let emitted = false;
        component.changeSucceeded.subscribe(() => (emitted = true));

        component.changeFacility();

        expect(emitted).toBeFalse();
      });
    });
  });

  describe('closePanel', () => {
    it('should release the lock and reset the panel/selection/facility state', () => {
      component.lockId.set(5);
      component.panelOpen.set(true);
      component.selectedEncounterOID.set(10);
      component.currentFacilityOID.set(1);
      component.newFacilityOID.set(2);
      component.lockMessage.set('Locked.');

      component.closePanel();

      expect(mockEncFacilityChange.releaseLock).toHaveBeenCalledWith(5);
      expect(component.panelOpen()).toBeFalse();
      expect(component.selectedEncounterOID()).toBe(0);
      expect(component.currentFacilityOID()).toBe(0);
      expect(component.newFacilityOID()).toBe(0);
      expect(component.lockMessage()).toBe('');
    });

    it('should NOT call releaseLock when no lock is held', () => {
      component.lockId.set(0);
      component.closePanel();
      expect(mockEncFacilityChange.releaseLock).not.toHaveBeenCalled();
    });

    it('should emit stateChange', () => {
      const emissions: EncFacilityChangeState[] = [];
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
      component.currentFacilityOID.set(1);
      component.newFacilityOID.set(2);
      component.panelOpen.set(true);

      expect(component.currentState()).toEqual({
        sourcePatientOID: 100,
        sourcePatientLabel: 'Richards,Irving',
        sourcePatientDOB: '',
        sourcePatientMRN: '',
        sourcePatientMrnLabel: 'MRN / ID',
        encounters: [sourceRow],
        selectedEncounterOID: 10,
        lockId: 5,
        lockMessage: '',
        currentFacilityOID: 1,
        currentFacilityName: '',
        newFacilityOID: 2,
        newFacilityName: '',
        newFacilityCode: '',
        newFacilityError: '',
        panelOpen: true,
      });
    });
  });

  describe('trackRow', () => {
    it('should return the row OID for p-table tracking', () => {
      expect(component.trackRow(0, sourceRow)).toBe(sourceRow.OID);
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
    function row(overrides: Partial<EncFacilityChangeRow>): EncFacilityChangeRow {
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

  describe('TEMPLATE — encounters grid cells', () => {
    function renderRowTooltips(row: EncFacilityChangeRow): string[] {
      component.sourcePatientOID.set(100);
      component.encounters.set([row]);
      fixture.detectChanges();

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
    });

    it('should render sympl-tertiary-button for "Change patient"', () => {
      component.sourcePatientOID.set(100);
      fixture.detectChanges();

      const btn = (fixture.nativeElement as HTMLElement).querySelector('sympl-tertiary-button[text="Change patient"]');
      expect(btn).toBeTruthy();
    });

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

    it('should render sympl-tertiary-button for "Change facility" in table rows', () => {
      component.sourcePatientOID.set(100);
      component.encounters.set([sourceRow]);
      fixture.detectChanges();

      const btn = (fixture.nativeElement as HTMLElement).querySelector('sympl-tertiary-button[text="Change facility"]');
      expect(btn).toBeTruthy();
    });

    it('should disable "Change facility" button when isInquiry is true', () => {
      component.sourcePatientOID.set(100);
      component.encounters.set([sourceRow]);
      component.isInquiry = true;
      fixture.detectChanges();

      const btn = (fixture.nativeElement as HTMLElement).querySelector('sympl-tertiary-button[text="Change facility"]') as any;
      expect(btn?.disabled).toBe(true);
    });

    it('should disable "Change facility" button when loadingEncounter is true', () => {
      component.sourcePatientOID.set(100);
      component.encounters.set([sourceRow]);
      component.loadingEncounter.set(true);
      fixture.detectChanges();

      const btn = (fixture.nativeElement as HTMLElement).querySelector('sympl-tertiary-button[text="Change facility"]') as any;
      expect(btn?.disabled).toBe(true);
    });
  });
});
