import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, Subject, throwError } from 'rxjs';

import { AccessLogAction } from 'projects/cm-midas-api';
import { MessageIcon } from 'src/cm-core/modal/message/message.component';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  SuspectDuplicate,
  SuspectDuplicateDataService,
} from 'src/cm-services/system-management/suspect-duplicate.service';

import { SuspectDuplicateState } from '../../models/patient-data-management-tab';
import { emptySuspectDuplicateState, SuspectDuplicateTabComponent } from './suspect-duplicate-tab.component';
import {
  CLEAR_REQUESTS_MESSAGE,
  CLEAR_REQUESTS_TITLE,
  CONFIRM_MERGE_HEADER,
  NO_PENDING_REQUESTS_MESSAGE,
  NO_SUSPECTED_DUPLICATES_MESSAGE,
  PROCESS_FAILED_MESSAGE,
  PROCESS_FAILED_TITLE,
  PROCESS_SUCCEEDED_HEADER,
  QUEUE_LOAD_FAILED_MESSAGE,
  QUEUE_LOAD_FAILED_TITLE,
  QUEUED_REMOVE_MESSAGE,
  REQUEST_ALREADY_QUEUED_MESSAGE,
  SUSPECT_DUPLICATE_TITLE,
  VIEW_NO_PERMISSION_MESSAGE,
  VIEW_UNRESOLVED_MESSAGE,
} from './suspect-duplicate.constants';

/**
 * Specs for the **Suspected Duplicate** tab (task 18.29).
 *
 * Shape mirrors the shipped sibling's spec (`../merge-encounter/merge-encounter-tab.component.spec.ts`):
 * plain object mocks, `BsModalService.show`/`onHide` inspected via `lastMessageArgs()`/`answerModal()` to
 * assert *which* message was raised and *which* answer was given, rather than rendering the real
 * `MessageComponent`.
 *
 * The emphasis is the behaviour the template can't show: the per-*patient* (not per-pair) queue key, the
 * lock-vs-no-lock payload branches, the facility-filter draft/apply/clear round trip, and the merged
 * aggregate-vs-single-facility request shape.
 */
describe('SuspectDuplicateTabComponent', () => {
  let component: SuspectDuplicateTabComponent;
  let fixture: ComponentFixture<SuspectDuplicateTabComponent>;

  const mockRouter = { navigate: jasmine.createSpy('navigate') };

  const basePatient: SuspectDuplicate = {
    NumberOfPatients: 3,
    PatientReviewMsg: 'There are 3 patients left to review.',
    SelectedPatMPTOID: 0,
    SelectedPatName: 'Anderson,Mark',
    SelectedPatDOB: '1/13/1980',
    SelectedPatSex: 'M',
    SelectedPatSSN: '568-92-1319',
    SelectedPatUNVID: 'U-18101',
    SelectedPatAddress1: '5491 West Broadway #45',
    SelectedPatAddress2: '',
    SelectedPatCity: 'Tucson',
    SelectedPatState: 'AZ',
    SelectedPatHomeZIP: '85747',
    SelectedPatHomePhone: '520-663-0241',
    SelectedPatIDNumbers: [],
    SelectedPatTPOOID: 1,
    SuspectedDupPatMPTOID: 0,
    SuspectedDuplicates: [
      {
        SuspectedDupPatName: '*Anderson,Mark T.',
        SuspectedDupPatDOB: '1/13/1980',
        SuspectedDupPatSex: 'M',
        SuspectedDupPatSSN: '*568-98-1265',
        SuspectedDupPatUNVID: '*U-18100',
        SuspectedDupPatAddress1: '5491 West Broadway #45',
        SuspectedDupPatAddress2: '',
        SuspectedDupPatCity: 'Tucson',
        SuspectedDupPatState: 'AZ',
        SuspectedDupPatHomeZIP: '85747',
        SuspectedDupPatHomePhone: '520-663-0241',
        SuspectedDupPatIDNumbers: [],
        SuspectedDupMPIRule: 'similar name, sex and bdt match',
      },
    ],
    SelectedPatNumberDups: 1,
    MergeData: [],
    RemoveData: [],
    LockID: 55,
    LockMessage: '',
  } as unknown as SuspectDuplicate;

  const facilityDictResponse = {
    Results: {
      Dict: [
        { OID: '1', Description: 'Memorial Hospital' },
        { OID: '2', Description: 'Midas General Hospital' },
        { OID: 0, Description: 'should be filtered out' },
      ],
    },
  };

  const mockSuspectDuplicate = {
    getQueue: jasmine.createSpy('getQueue').and.returnValue(of(basePatient)),
    navigate: jasmine.createSpy('navigate').and.returnValue(of(basePatient)),
    resolveOIDs: jasmine.createSpy('resolveOIDs').and.returnValue(of({})),
    processRequests: jasmine
      .createSpy('processRequests')
      .and.returnValue(
        of({ Succeeded: true, Message: '', ServerMessage: '', MergeRequestsProcessed: 0, RemoveRequestsProcessed: 0 })
      ),
    releaseLock: jasmine.createSpy('releaseLock').and.returnValue(of(true)),
  };

  const mockDictionaryService = {
    getDictionary: jasmine.createSpy('getDictionary').and.returnValue(of(facilityDictResponse)),
  };

  const mockToastService = {
    ErrorToast: jasmine.createSpy('ErrorToast'),
    genericToast: jasmine.createSpy('genericToast'),
  };

  const mockAccessLogService = {
    setAccessLogAction: jasmine.createSpy('setAccessLogAction'),
    addAuditLog: jasmine.createSpy('addAuditLog').and.returnValue(of(true)),
  };

  const mockAuthenticationService = {
    isUserLoggedIn: jasmine.createSpy('isUserLoggedIn').and.returnValue(true),
    loggedIn: true,
    getSubLevelSecurityLevelForFunction: jasmine.createSpy('getSubLevelSecurityLevelForFunction').and.returnValue(1),
  };

  const mockBsModalService = {
    show: jasmine.createSpy('show').and.returnValue({}),
    onHide: new Subject<void>(),
    onHidden: new Subject<void>(),
    getModalsCount: jasmine.createSpy('getModalsCount').and.returnValue(0),
  };

  /**
   * The `initialState` of the most recent `modalService.show(...)` — how a raised message is asserted.
   * Keys are `title`/`message`/`icon` (`openMessage`'s re-keyed shape, `tab-component.ts:178-186`).
   */
  function lastMessageArgs(): { title: string; message: string; icon: unknown } {
    return mockBsModalService.show.calls.mostRecent().args[1].initialState;
  }

  /** Answers the most recently opened confirmation modal, the way a real button click does. */
  function answerModal(formsaved: boolean, value?: string): void {
    const ref = mockBsModalService.show.calls.mostRecent().returnValue as {
      content: { formsaved?: boolean; value?: string };
    };
    ref.content = { formsaved, value };
    mockBsModalService.onHide.next();
  }

  /**
   * Resets `ensureLoaded`'s one-time guard and re-runs `ngOnInit` — simulates "this component sees a
   * different server response", which in real usage never happens via a second `ngOnInit` (Angular only
   * calls it once per instance; a second real load goes through `ngOnChanges`/`isActive`, already
   * covered by the LAZY LOAD ON ACTIVATION suite). This is purely a test convenience for asserting how a
   * given response shape is handled, without constructing a brand new fixture per case.
   */
  function reload(): void {
    (component as unknown as { hasLoadedOnce: boolean }).hasLoadedOnce = false;
    component.ngOnInit();
  }

  beforeEach(async () => {
    mockSuspectDuplicate.getQueue.calls.reset();
    mockSuspectDuplicate.getQueue.and.returnValue(of(basePatient));
    mockSuspectDuplicate.navigate.calls.reset();
    mockSuspectDuplicate.navigate.and.returnValue(of(basePatient));
    mockSuspectDuplicate.resolveOIDs.calls.reset();
    mockSuspectDuplicate.resolveOIDs.and.returnValue(of({}));
    mockSuspectDuplicate.processRequests.calls.reset();
    mockSuspectDuplicate.processRequests.and.returnValue(
      of({ Succeeded: true, Message: '', ServerMessage: '', MergeRequestsProcessed: 0, RemoveRequestsProcessed: 0 })
    );
    mockSuspectDuplicate.releaseLock.calls.reset();
    mockSuspectDuplicate.releaseLock.and.returnValue(of(true));

    mockDictionaryService.getDictionary.calls.reset();
    mockDictionaryService.getDictionary.and.returnValue(of(facilityDictResponse));

    mockToastService.ErrorToast.calls.reset();
    mockToastService.genericToast.calls.reset();
    mockAccessLogService.setAccessLogAction.calls.reset();
    mockAccessLogService.setAccessLogAction.and.callFake((action: AccessLogAction) => ({ Action: action }));
    mockAccessLogService.addAuditLog.calls.reset();
    mockAccessLogService.addAuditLog.and.returnValue(of(true));
    mockAuthenticationService.isUserLoggedIn.calls.reset();
    mockAuthenticationService.isUserLoggedIn.and.returnValue(true);
    mockAuthenticationService.loggedIn = true;
    mockAuthenticationService.getSubLevelSecurityLevelForFunction.calls.reset();
    mockAuthenticationService.getSubLevelSecurityLevelForFunction.and.returnValue(1);
    mockBsModalService.show.calls.reset();
    mockBsModalService.getModalsCount.calls.reset();
    mockBsModalService.getModalsCount.and.returnValue(0);
    mockRouter.navigate.calls.reset();

    await TestBed.configureTestingModule({
      imports: [SuspectDuplicateTabComponent],
      providers: [
        { provide: Router, useValue: mockRouter },
        { provide: SuspectDuplicateDataService, useValue: mockSuspectDuplicate },
        { provide: DictionaryService, useValue: mockDictionaryService },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: AccessLogService, useValue: mockAccessLogService },
        { provide: AuthenticationService, useValue: mockAuthenticationService },
        { provide: BsModalService, useValue: mockBsModalService },
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(SuspectDuplicateTabComponent);
    component = fixture.componentInstance;
    // Active by default — every test below is exercising queue/lock/paging/etc. behaviour that
    // presupposes the tab has already loaded. The "LAZY LOAD ON ACTIVATION" suite below is the one place
    // that deliberately overrides this back to `false` to test the gating itself.
    component.isActive = true;
  });

  it('should be created', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should default every signal to the empty state', () => {
      expect(component.queue()).toBeNull();
      expect(component.numberOfPatients()).toBe(0);
      expect(component.reviewMessage()).toBe('');
      expect(component.lockMessage()).toBe('');
      expect(component.lockId()).toBe(0);
      expect(component.selectedDupNumOID()).toBe(1);
      expect(component.facilityOIDs()).toEqual([]);
      expect(component.facilityNames()).toEqual([]);
      expect(component.facilityOptions()).toEqual([]);
      expect(component.draftFacilityOptions()).toEqual([]);
      expect(component.facilityFilterOpen()).toBeFalse();
      expect(component.loading()).toBeFalse();
      expect(component.processing()).toBeFalse();
      expect(component.pendingMerge()).toEqual([]);
      expect(component.pendingRemove()).toEqual([]);
    });

    it('emptySuspectDuplicateState() should return exactly the eleven persisted fields', () => {
      expect(emptySuspectDuplicateState()).toEqual({
        facilityOIDs: [],
        facilityNames: [],
        lockId: 0,
        lockMessage: '',
        selectedPatTPOOID: 0,
        anchorPatientName: '',
        numberOfPatients: 0,
        selectedDupNumOID: 1,
        pendingMerge: [],
        pendingRemove: [],
        lockContentionModalShown: false,
      });
    });

    it('facilityFilterButtonLabel() should read "Filter" with nothing applied', () => {
      expect(component.facilityFilterButtonLabel()).toBe('Filter');
    });

    it('facilityFilterButtonLabel() should fold the count in once facilities are applied', () => {
      component.facilityOIDs.set([1, 2]);
      expect(component.facilityFilterButtonLabel()).toBe('Filter · 2');
    });
  });

  describe('ngOnInit — fresh load', () => {
    it('should load the facility list and the queue with no facility filter', () => {
      component.ngOnInit();

      expect(mockDictionaryService.getDictionary).toHaveBeenCalledWith(
        'Facility_501',
        { Filter: 'FacilitiesForUser', FilterParameter: 'E', MaxToReturn: 9999 },
        false
      );
      expect(mockSuspectDuplicate.getQueue).toHaveBeenCalledWith([]);
    });

    it('should NOT call the facility dictionary when the initial load comes back locked', () => {
      mockSuspectDuplicate.getQueue.and.returnValue(
        of({ NumberOfPatients: 0, LockID: 0, LockMessage: 'Locked by SMITHJ.' } as SuspectDuplicate)
      );

      component.ngOnInit();

      expect(mockSuspectDuplicate.getQueue).toHaveBeenCalled();
      expect(mockDictionaryService.getDictionary).not.toHaveBeenCalled();
    });

    it('should NOT call the facility dictionary when the initial load errors', () => {
      mockSuspectDuplicate.getQueue.and.returnValue(throwError(() => new Error('network')));

      component.ngOnInit();

      expect(mockDictionaryService.getDictionary).not.toHaveBeenCalled();
    });

    it('should still call the facility dictionary on a restored pill whose re-load comes back unlocked', () => {
      component.restoredState = {
        ...emptySuspectDuplicateState(),
        facilityOIDs: [1],
        facilityNames: ['Memorial Hospital'],
      };

      component.ngOnInit();

      expect(mockDictionaryService.getDictionary).toHaveBeenCalled();
    });

    it('should NOT call the facility dictionary on a restored pill whose re-load comes back locked', () => {
      mockSuspectDuplicate.getQueue.and.returnValue(
        of({ NumberOfPatients: 0, LockID: 0, LockMessage: 'Locked by SMITHJ.' } as SuspectDuplicate)
      );
      component.restoredState = {
        ...emptySuspectDuplicateState(),
        facilityOIDs: [1],
        facilityNames: ['Memorial Hospital'],
      };

      component.ngOnInit();

      expect(mockDictionaryService.getDictionary).not.toHaveBeenCalled();
    });

    it('a re-filter (applyFacilityFilter) should never re-call the facility dictionary, locked or not', () => {
      component.ngOnInit();
      mockDictionaryService.getDictionary.calls.reset();

      component.toggleFacilityFilterPopup();
      component.onFacilityCheckChange(1);
      component.applyFacilityFilter();

      expect(mockDictionaryService.getDictionary).not.toHaveBeenCalled();
    });

    it('should populate the queue signals from a successful load', () => {
      component.ngOnInit();

      expect(component.queue()).toBe(basePatient);
      expect(component.numberOfPatients()).toBe(3);
      expect(component.reviewMessage()).toBe('There are 3 patients left to review.');
      expect(component.lockMessage()).toBe('');
      expect(component.lockId()).toBe(55);
    });

    it('should emit state after a successful load', () => {
      const emitted = jasmine.createSpy('stateChange');
      component.stateChange.subscribe(emitted);

      component.ngOnInit();

      expect(emitted).toHaveBeenCalled();
    });

    it('should clear the pair and leave numberOfPatients/lockId set when the queue is refused by a lock', () => {
      mockSuspectDuplicate.getQueue.and.returnValue(
        of({ ...basePatient, LockMessage: 'Locked by SMITHJ.', LockID: 0 } as SuspectDuplicate)
      );

      component.ngOnInit();

      expect(component.queue()).toBeNull();
      expect(component.lockMessage()).toBe('Locked by SMITHJ.');
      expect(component.hasPair()).toBeFalse();
    });

    it('should raise a one-time lock-contention modal (D-12), matching Move Encounter/Change Encounter Facility', () => {
      mockSuspectDuplicate.getQueue.and.returnValue(
        of({ ...basePatient, LockMessage: 'Locked by SMITHJ.', LockID: 0 } as SuspectDuplicate)
      );

      component.ngOnInit();

      expect(lastMessageArgs().title).toBe('Suspected Duplicates is locked');
      expect(lastMessageArgs().message).toBe('Locked by SMITHJ. Every action on this screen is disabled.');
      expect(lastMessageArgs().icon).toBe(MessageIcon.warning);
    });

    it('should NOT raise the modal again on a later re-filter while still locked — once per session', () => {
      mockSuspectDuplicate.getQueue.and.returnValue(
        of({ ...basePatient, LockMessage: 'Locked by SMITHJ.', LockID: 0 } as SuspectDuplicate)
      );
      component.ngOnInit();
      mockBsModalService.show.calls.reset();

      component.toggleFacilityFilterPopup();
      component.onFacilityCheckChange(1);
      component.applyFacilityFilter();

      // The banner (lockMessage()) still updates — only the one-time popup is suppressed on repeat.
      expect(component.lockMessage()).toBe('Locked by SMITHJ.');
      expect(mockBsModalService.show).not.toHaveBeenCalled();
    });

    it('currentState() should report lockContentionModalShown true once the modal has fired (AB#1771383)', () => {
      mockSuspectDuplicate.getQueue.and.returnValue(
        of({ ...basePatient, LockMessage: 'Locked by SMITHJ.', LockID: 0 } as SuspectDuplicate)
      );

      component.ngOnInit();

      expect(component.currentState().lockContentionModalShown).toBeTrue();
    });

    it('should NOT re-raise the modal on a pill restore whose state already shows it was dismissed, even though the fresh load is still locked (AB#1771383)', () => {
      mockSuspectDuplicate.getQueue.and.returnValue(
        of({ ...basePatient, LockMessage: 'Locked by SMITHJ.', LockID: 0 } as SuspectDuplicate)
      );
      component.restoredState = {
        ...emptySuspectDuplicateState(),
        lockMessage: 'Locked by SMITHJ.',
        lockContentionModalShown: true,
      };

      component.ngOnInit();

      // This is the exact scenario a plain instance-field guard cannot survive: a brand-new component
      // instance (pill destroy/recreate — tab switch, Favorites reopen, leaving the module and
      // returning), still locked by the same contention, must not re-pop a modal the reviewer already
      // dismissed in the previous instance.
      expect(mockBsModalService.show).not.toHaveBeenCalled();
      expect(component.lockMessage()).toBe('Locked by SMITHJ.');
    });

    it('should raise the modal on a pill restore when the restored state never saw one shown (fresh contention, AB#1771383)', () => {
      mockSuspectDuplicate.getQueue.and.returnValue(
        of({ ...basePatient, LockMessage: 'Locked by SMITHJ.', LockID: 0 } as SuspectDuplicate)
      );
      component.restoredState = {
        ...emptySuspectDuplicateState(),
        lockMessage: '',
        lockContentionModalShown: false,
      };

      component.ngOnInit();

      expect(mockBsModalService.show).toHaveBeenCalled();
    });

    it('should reset lockContentionModalShown to false once a load/re-filter clears the lock, so a LATER contention still interrupts once (AB#1771383)', () => {
      component.restoredState = {
        ...emptySuspectDuplicateState(),
        lockMessage: 'Locked by SMITHJ.',
        lockContentionModalShown: true,
      };

      // Fresh load comes back uncontended — the restored "already shown" flag must not survive it.
      component.ngOnInit();

      expect(component.currentState().lockContentionModalShown).toBeFalse();
    });

    it('should NOT raise the lock-contention modal on a successful (unlocked) load', () => {
      component.ngOnInit();

      expect(mockBsModalService.show).not.toHaveBeenCalled();
    });

    it('should treat NumberOfPatients 0 as a successful empty queue, not an error', () => {
      mockSuspectDuplicate.getQueue.and.returnValue(
        of({ NumberOfPatients: 0, PatientReviewMsg: '', LockID: 0, LockMessage: '' } as SuspectDuplicate)
      );

      component.ngOnInit();

      expect(component.isQueueEmpty()).toBeTrue();
      expect(mockToastService.ErrorToast).not.toHaveBeenCalled();
    });

    it('should toast and clear the loading flag when the queue load errors', () => {
      mockSuspectDuplicate.getQueue.and.returnValue(throwError(() => new Error('network')));

      component.ngOnInit();

      expect(component.loading()).toBeFalse();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith(QUEUE_LOAD_FAILED_TITLE, QUEUE_LOAD_FAILED_MESSAGE);
    });

    it('should jump straight to the candidate a queued decision was recorded against (WhichDup)', () => {
      component.pendingMerge.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'left' }]);
      mockSuspectDuplicate.getQueue.and.returnValue(
        of({
          ...basePatient,
          SuspectedDuplicates: [
            { ...basePatient.SuspectedDuplicates![0] },
            { ...basePatient.SuspectedDuplicates![0], SuspectedDupPatName: 'Second,Candidate' },
          ],
        } as SuspectDuplicate)
      );
      component.pendingMerge.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 2, MergeOption: 'left' }]);

      component.ngOnInit();

      expect(component.selectedDupNumOID()).toBe(2);
    });

    it('should clamp a queued candidate index that no longer fits the returned candidate list', () => {
      component.pendingMerge.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 5, MergeOption: 'left' }]);

      component.ngOnInit();

      expect(component.selectedDupNumOID()).toBe(1);
    });
  });

  describe('ngOnInit — restored from a pill', () => {
    const restored: SuspectDuplicateState = {
      ...emptySuspectDuplicateState(),
      facilityOIDs: [1],
      facilityNames: ['Memorial Hospital'],
      lockId: 10,
      selectedPatTPOOID: 3,
      anchorPatientName: 'Anderson,Mark',
      numberOfPatients: 5,
      pendingMerge: [{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'left' }],
      pendingRemove: [{ SelectedPatTPOOID: 2, SuspectedDupNumOID: 1 }],
    };

    it('should apply the restored state before issuing the reload', () => {
      component.restoredState = restored;

      component.ngOnInit();

      expect(component.facilityOIDs()).toEqual([1]);
      expect(component.pendingMerge()).toEqual([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'left' }]);
      expect(component.pendingRemove()).toEqual([{ SelectedPatTPOOID: 2, SuspectedDupNumOID: 1 }]);
    });

    it('should reload the queue filtered by the restored facility', () => {
      component.restoredState = restored;

      component.ngOnInit();

      expect(mockSuspectDuplicate.getQueue).toHaveBeenCalledWith([1]);
    });

    it('should walk forward via Next to the restored position when it is ahead of the default landing', () => {
      // The default landing (position 1, from `getQueue`'s mock) is BEHIND the restored target
      // (position 3) here, so the restore walks forward one `Next` call at a time — see
      // `walkToPosition`'s own doc comment for why this can never use a single `Selected`-lookup jump.
      component.restoredState = restored;
      let currentPosition = 1;
      mockSuspectDuplicate.navigate.and.callFake(() => {
        currentPosition += 1;
        return of({ ...basePatient, SelectedPatTPOOID: currentPosition } as SuspectDuplicate);
      });

      component.ngOnInit();

      expect(mockSuspectDuplicate.navigate).toHaveBeenCalledWith('Anderson,Mark', 1, 1);
      expect(mockSuspectDuplicate.navigate).toHaveBeenCalledWith('Anderson,Mark', 1, 2);
      expect(component.selectedPatTPOOID()).toBe(3);
    });

    it('should jump directly via the exact-name Selected lookup when the restored position is behind the default landing', () => {
      // The default landing here (position 5, from `getQueue`'s mock) is AHEAD of the restored target
      // (position 3) — `Previous` cannot reach it (confirmed broken live from a fresh anchor; see
      // `walkToPosition`'s own doc comment), so the restore jumps directly instead.
      mockSuspectDuplicate.getQueue.and.returnValue(of({ ...basePatient, SelectedPatTPOOID: 5 } as SuspectDuplicate));
      mockSuspectDuplicate.navigate.and.returnValue(
        of({ ...basePatient, SelectedPatTPOOID: 3, SelectedPatName: 'Anderson,Mark' } as SuspectDuplicate)
      );
      component.restoredState = restored;

      component.ngOnInit();

      expect(mockSuspectDuplicate.navigate).toHaveBeenCalledWith('Anderson,Mark', 0, 3);
      expect(component.selectedPatTPOOID()).toBe(3);
    });

    it('should stay on the default landing when the exact-name jump does not echo back the expected patient', () => {
      // A resolver that comes back for a different patient than the one named must never be trusted —
      // see `jumpToPosition`'s own doc comment on why this is verified, not assumed.
      mockSuspectDuplicate.getQueue.and.returnValue(of({ ...basePatient, SelectedPatTPOOID: 5 } as SuspectDuplicate));
      mockSuspectDuplicate.navigate.and.returnValue(
        of({ ...basePatient, SelectedPatTPOOID: 3, SelectedPatName: 'Someone,Else' } as SuspectDuplicate)
      );
      component.restoredState = restored;

      component.ngOnInit();

      expect(component.selectedPatTPOOID()).toBe(5);
    });

    it('should re-assert the restored candidate index once a forward walk reaches the target', () => {
      // `applyPatient`'s own queued-decision-or-1 default would otherwise overwrite the just-restored
      // index the moment the walk's final step lands (AB#1779544).
      component.restoredState = { ...restored, selectedPatTPOOID: 2, selectedDupNumOID: 2 };
      mockSuspectDuplicate.navigate.and.returnValue(
        of({
          ...basePatient,
          SelectedPatTPOOID: 2,
          SuspectedDuplicates: [basePatient.SuspectedDuplicates[0], basePatient.SuspectedDuplicates[0]],
        } as SuspectDuplicate)
      );

      component.ngOnInit();

      expect(component.selectedDupNumOID()).toBe(2);
    });

    it('should fall back to the default candidate when the restored index no longer fits the reloaded list', () => {
      component.restoredState = { ...restored, selectedPatTPOOID: 2, selectedDupNumOID: 5 };
      mockSuspectDuplicate.navigate.and.returnValue(of({ ...basePatient, SelectedPatTPOOID: 2 } as SuspectDuplicate));

      component.ngOnInit();

      expect(component.selectedDupNumOID()).toBe(1);
    });

    it('should restore the candidate index with no position walk when already at the default landing', () => {
      // Default landing (position 1, from `getQueue`'s mock) already matches the restored target, so
      // no walk/jump fires — but the candidate pager within that one patient must still be re-asserted.
      mockSuspectDuplicate.getQueue.and.returnValue(
        of({
          ...basePatient,
          SelectedPatTPOOID: 1,
          SuspectedDuplicates: [basePatient.SuspectedDuplicates[0], basePatient.SuspectedDuplicates[0]],
        } as SuspectDuplicate)
      );
      component.restoredState = { ...restored, selectedPatTPOOID: 1, selectedDupNumOID: 2 };

      component.ngOnInit();

      expect(mockSuspectDuplicate.navigate).not.toHaveBeenCalled();
      expect(component.selectedDupNumOID()).toBe(2);
    });

    it('currentState() should report the pending restore anchor, not 0, while the reload is still in flight', () => {
      // `ngOnInit`'s own synchronous emit (via `applyRestoredStateOnce`) fires before this GET resolves.
      // Without the fallback, that emit broadcasts position 0 as the "last seen" position — and a
      // reviewer who navigated away again before the reload finished would have that 0 persisted,
      // breaking the NEXT restore too (AB#1779544, 3rd pass).
      const pending = new Subject<SuspectDuplicate>();
      mockSuspectDuplicate.getQueue.and.returnValue(pending.asObservable());
      component.restoredState = restored;

      component.ngOnInit();

      expect(component.currentState().selectedPatTPOOID).toBe(3);

      pending.next(basePatient);
      pending.complete();
    });

    it('should NOT issue an extra navigate when the restored position is 1 or less', () => {
      component.restoredState = { ...restored, selectedPatTPOOID: 1 };

      component.ngOnInit();

      expect(mockSuspectDuplicate.navigate).not.toHaveBeenCalled();
    });

    it('should NOT issue an extra navigate when the reloaded queue comes back locked', () => {
      mockSuspectDuplicate.getQueue.and.returnValue(of({ ...basePatient, LockMessage: 'Locked.' } as SuspectDuplicate));
      component.restoredState = restored;

      component.ngOnInit();

      expect(mockSuspectDuplicate.navigate).not.toHaveBeenCalled();
    });

    it('should re-check the facility boxes named by the restored OIDs once the option list resolves', () => {
      component.restoredState = restored;

      component.ngOnInit();

      const memorial = component.facilityOptions().find((f) => f.OID === 1);
      const general = component.facilityOptions().find((f) => f.OID === 2);
      expect(memorial?.checked).toBeTrue();
      expect(general?.checked).toBeFalse();
    });
  });

  describe('LAZY LOAD ON ACTIVATION', () => {
    it('should NOT call the queue or facility-list APIs while isActive is false at construction', () => {
      component.isActive = false;

      component.ngOnInit();

      expect(mockSuspectDuplicate.getQueue).not.toHaveBeenCalled();
      expect(mockDictionaryService.getDictionary).not.toHaveBeenCalled();
    });

    it('should still restore the non-network pill state (facility picks, pending queue) while inactive', () => {
      component.isActive = false;
      component.restoredState = {
        ...emptySuspectDuplicateState(),
        pendingMerge: [{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'left' }],
      };

      component.ngOnInit();

      expect(component.pendingMerge()).toEqual([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'left' }]);
      expect(mockSuspectDuplicate.getQueue).not.toHaveBeenCalled();
    });

    it('should load exactly once when isActive flips to true via ngOnChanges', () => {
      component.isActive = false;
      component.ngOnInit();
      mockSuspectDuplicate.getQueue.calls.reset();
      mockDictionaryService.getDictionary.calls.reset();

      component.isActive = true;
      component.ngOnChanges({
        isActive: { currentValue: true, previousValue: false, firstChange: false, isFirstChange: () => false },
      });

      expect(mockSuspectDuplicate.getQueue).toHaveBeenCalledTimes(1);
      expect(mockDictionaryService.getDictionary).toHaveBeenCalledTimes(1);
    });

    it('should not reload on a second activation — same component instance, once per lifetime', () => {
      component.isActive = false;
      component.ngOnInit();
      component.isActive = true;
      component.ngOnChanges({
        isActive: { currentValue: true, previousValue: false, firstChange: false, isFirstChange: () => false },
      });
      mockSuspectDuplicate.getQueue.calls.reset();

      // Switch away and back — ngOnChanges fires again (Angular calls it on every input change,
      // including a no-op true→true), but `hasLoadedOnce` must still block a second GET.
      component.ngOnChanges({
        isActive: { currentValue: true, previousValue: true, firstChange: false, isFirstChange: () => false },
      });

      expect(mockSuspectDuplicate.getQueue).not.toHaveBeenCalled();
    });

    it('should load immediately from ngOnInit when isActive is already true at construction (landing directly on this tab)', () => {
      component.isActive = true;

      component.ngOnInit();

      expect(mockSuspectDuplicate.getQueue).toHaveBeenCalledTimes(1);
    });

    it('ngOnChanges should ignore an unrelated input change', () => {
      component.isActive = false;

      component.ngOnChanges({
        accessLogID: { currentValue: 5, previousValue: 0, firstChange: false, isFirstChange: () => false },
      });

      expect(mockSuspectDuplicate.getQueue).not.toHaveBeenCalled();
    });

    it('should restore facilityOIDs before the GET fires even when ngOnChanges runs before ngOnInit', () => {
      // Angular calls ngOnChanges BEFORE ngOnInit on first creation whenever an input (isActive) arrives
      // already true — exactly the case of a pill restore landing directly on this tab. Without
      // `applyRestoredStateOnce` guaranteeing the restore applies first, this GET would read the
      // facility filter's un-restored default (empty) instead of the one the reviewer had applied
      // (AB#1779544).
      component.restoredState = {
        ...emptySuspectDuplicateState(),
        facilityOIDs: [2],
        facilityNames: ['Midas General Hospital'],
      };
      component.isActive = true;

      component.ngOnChanges({
        isActive: { currentValue: true, previousValue: undefined, firstChange: true, isFirstChange: () => true },
      });

      expect(mockSuspectDuplicate.getQueue).toHaveBeenCalledWith([2]);

      // ngOnInit then runs, in Angular's real order — must not double-apply the restore or double-load.
      component.ngOnInit();

      expect(mockSuspectDuplicate.getQueue).toHaveBeenCalledTimes(1);
    });
  });

  describe('FACILITY FILTER PANEL', () => {
    beforeEach(() => component.ngOnInit());

    it('should load every facility, filtering out a non-positive OID', () => {
      expect(component.facilityOptions()).toEqual([
        { OID: 1, Name: 'Memorial Hospital', checked: false },
        { OID: 2, Name: 'Midas General Hospital', checked: false },
      ]);
    });

    it('should fall back to Name when Description is absent', () => {
      mockDictionaryService.getDictionary.and.returnValue(
        of({ Results: { Dict: [{ OID: 9, Name: 'Fallback Facility' }] } })
      );

      reload();

      expect(component.facilityOptions()).toEqual([{ OID: 9, Name: 'Fallback Facility', checked: false }]);
    });

    it('should not throw when the facility list fails to load', () => {
      mockDictionaryService.getDictionary.and.returnValue(throwError(() => new Error('network')));

      expect(() => component.ngOnInit()).not.toThrow();
    });

    it('toggle should open the panel on a draft copy of the applied selection', () => {
      component.facilityOptions.update((opts) => opts.map((o) => (o.OID === 1 ? { ...o, checked: true } : o)));

      component.toggleFacilityFilterPopup();

      expect(component.facilityFilterOpen()).toBeTrue();
      expect(component.draftFacilityOptions().find((o) => o.OID === 1)?.checked).toBeTrue();
    });

    it('toggle should close the panel again on a second call', () => {
      component.toggleFacilityFilterPopup();
      component.toggleFacilityFilterPopup();

      expect(component.facilityFilterOpen()).toBeFalse();
    });

    it('closeFacilityFilterPopup should discard an unapplied draft and close', () => {
      component.toggleFacilityFilterPopup();
      component.onFacilityCheckChange(1);

      component.closeFacilityFilterPopup();

      expect(component.facilityFilterOpen()).toBeFalse();
      expect(component.draftFacilityOptions().find((o) => o.OID === 1)?.checked).toBeFalse();
    });

    it('onFacilityCheckChange should toggle only the matching draft row', () => {
      component.toggleFacilityFilterPopup();

      component.onFacilityCheckChange(1);

      const draft = component.draftFacilityOptions();
      expect(draft.find((o) => o.OID === 1)?.checked).toBeTrue();
      expect(draft.find((o) => o.OID === 2)?.checked).toBeFalse();
    });

    it('applyFacilityFilter should commit the checked draft rows and re-filter the queue', () => {
      component.toggleFacilityFilterPopup();
      component.onFacilityCheckChange(1);
      component.onFacilityCheckChange(2);
      mockSuspectDuplicate.getQueue.calls.reset();

      component.applyFacilityFilter();

      expect(component.facilityOIDs()).toEqual([1, 2]);
      expect(component.facilityNames()).toEqual(['Memorial Hospital', 'Midas General Hospital']);
      expect(component.facilityFilterOpen()).toBeFalse();
      expect(mockSuspectDuplicate.getQueue).toHaveBeenCalledWith([1, 2]);
    });

    it('applyFacilityFilter should sync the applied facilityOptions checked flags, not just the draft', () => {
      component.toggleFacilityFilterPopup();
      component.onFacilityCheckChange(1);

      component.applyFacilityFilter();

      expect(component.facilityOptions().find((o) => o.OID === 1)?.checked).toBeTrue();
      expect(component.facilityOptions().find((o) => o.OID === 2)?.checked).toBeFalse();
    });

    it('applyFacilityFilter should do nothing in inquiry mode', () => {
      component.isInquiry = true;
      component.toggleFacilityFilterPopup();
      component.onFacilityCheckChange(1);
      mockSuspectDuplicate.getQueue.calls.reset();

      component.applyFacilityFilter();

      expect(component.facilityOIDs()).toEqual([]);
      expect(mockSuspectDuplicate.getQueue).not.toHaveBeenCalled();
    });

    it('clearFacilityFilter should empty the selection and re-filter to the unfiltered queue', () => {
      component.toggleFacilityFilterPopup();
      component.onFacilityCheckChange(1);
      component.applyFacilityFilter();
      mockSuspectDuplicate.getQueue.calls.reset();

      component.toggleFacilityFilterPopup();
      component.clearFacilityFilter();

      expect(component.facilityOIDs()).toEqual([]);
      expect(component.facilityFilterOpen()).toBeFalse();
      expect(mockSuspectDuplicate.getQueue).toHaveBeenCalledWith([]);
    });
  });

  describe('PAGING — patient', () => {
    beforeEach(() => component.ngOnInit());

    it('canGoPreviousPatient should be false on the first patient', () => {
      expect(component.canGoPreviousPatient()).toBeFalse();
    });

    it('canGoNextPatient should be true before the last patient', () => {
      expect(component.canGoNextPatient()).toBeTrue();
    });

    it('canGoNextPatient should be false on the last patient', () => {
      mockSuspectDuplicate.getQueue.and.returnValue(
        of({ ...basePatient, SelectedPatTPOOID: 3, NumberOfPatients: 3 } as SuspectDuplicate)
      );
      reload();

      expect(component.canGoNextPatient()).toBeFalse();
    });

    it('nextPatient should navigate forward from the current anchor', () => {
      component.nextPatient();

      expect(mockSuspectDuplicate.navigate).toHaveBeenCalledWith('Anderson,Mark', 1, 1);
    });

    it('previousPatient should do nothing when disabled', () => {
      component.previousPatient();

      expect(mockSuspectDuplicate.navigate).not.toHaveBeenCalled();
    });

    it('previousPatient should navigate backward when enabled', () => {
      mockSuspectDuplicate.getQueue.and.returnValue(of({ ...basePatient, SelectedPatTPOOID: 2 } as SuspectDuplicate));
      reload();

      component.previousPatient();

      expect(mockSuspectDuplicate.navigate).toHaveBeenCalledWith('Anderson,Mark', 2, 2);
    });

    it('a successful navigate should apply the patient without touching the held lock', () => {
      mockSuspectDuplicate.navigate.and.returnValue(
        of({ ...basePatient, SelectedPatTPOOID: 2, LockID: 0, LockMessage: '' } as SuspectDuplicate)
      );

      component.nextPatient();

      expect(component.lockId()).toBe(55); // unchanged — navigate carries no lock
      expect(component.selectedPatTPOOID()).toBe(2);
    });

    it('a failed navigate should leave the current pair on screen', () => {
      mockSuspectDuplicate.navigate.and.returnValue(throwError(() => new Error('boom')));

      component.nextPatient();

      expect(component.loading()).toBeFalse();
      expect(component.queue()).toBe(basePatient);
    });
  });

  describe('PAGING — candidate', () => {
    const twoCandidates = {
      ...basePatient,
      SuspectedDuplicates: [
        { ...basePatient.SuspectedDuplicates![0] },
        { ...basePatient.SuspectedDuplicates![0], SuspectedDupPatName: 'Second,Candidate' },
      ],
    } as SuspectDuplicate;

    beforeEach(() => {
      mockSuspectDuplicate.getQueue.and.returnValue(of(twoCandidates));
      component.ngOnInit();
    });

    it('canGoPreviousDuplicate should be false on the first candidate', () => {
      expect(component.canGoPreviousDuplicate()).toBeFalse();
    });

    it('canGoNextDuplicate should be true before the last candidate', () => {
      expect(component.canGoNextDuplicate()).toBeTrue();
    });

    it('nextDuplicate should advance and emit state, with no server round trip', () => {
      mockSuspectDuplicate.navigate.calls.reset();
      const emitted = jasmine.createSpy('stateChange');
      component.stateChange.subscribe(emitted);

      component.nextDuplicate();

      expect(component.selectedDupNumOID()).toBe(2);
      expect(mockSuspectDuplicate.navigate).not.toHaveBeenCalled();
      expect(emitted).toHaveBeenCalled();
    });

    it('nextDuplicate should do nothing on the last candidate', () => {
      component.selectedDupNumOID.set(2);

      component.nextDuplicate();

      expect(component.selectedDupNumOID()).toBe(2);
    });

    it('previousDuplicate should retreat', () => {
      component.selectedDupNumOID.set(2);

      component.previousDuplicate();

      expect(component.selectedDupNumOID()).toBe(1);
    });

    it('previousDuplicate should do nothing on the first candidate', () => {
      component.previousDuplicate();

      expect(component.selectedDupNumOID()).toBe(1);
    });
  });

  // AB#1776173. queuedMergeForPatient/queuedRemoveForPatient used to key on SelectedPatTPOOID
  // alone, so a decision queued against candidate 1 left candidate 2's cards showing the same
  // stale "Queued: …"/disabled chrome after paging with nextDuplicate(). Both computeds now also
  // match on SuspectedDupNumOID (the candidate index), matching legacy's own candidate-pager
  // re-check (SuspectDuplicate.vb btnPrevDup_Click/btnNextDup_Click).
  describe('QUEUEING — candidate-scoped state (AB#1776173)', () => {
    const twoCandidates = {
      ...basePatient,
      SuspectedDuplicates: [
        { ...basePatient.SuspectedDuplicates![0] },
        { ...basePatient.SuspectedDuplicates![0], SuspectedDupPatName: 'Second,Candidate' },
      ],
    } as SuspectDuplicate;

    beforeEach(() => {
      mockSuspectDuplicate.getQueue.and.returnValue(of(twoCandidates));
      component.ngOnInit();
    });

    it('queuedMergeForPatient should return the row for the displayed candidate only', () => {
      component.pendingMerge.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'left' }]);

      expect(component.queuedMergeForPatient()).not.toBeNull();

      component.nextDuplicate();

      expect(component.queuedMergeForPatient()).toBeNull();
    });

    it('queuedRemoveForPatient should return the row for the displayed candidate only', () => {
      component.pendingRemove.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1 }]);

      expect(component.queuedRemoveForPatient()).not.toBeNull();

      component.nextDuplicate();

      expect(component.queuedRemoveForPatient()).toBeNull();
    });

    it('hasQueuedRequestForPatient should clear after paging to a candidate with no decision of its own', () => {
      component.pendingMerge.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'right' }]);
      expect(component.hasQueuedRequestForPatient()).toBeTrue();

      component.nextDuplicate();

      expect(component.hasQueuedRequestForPatient()).toBeFalse();
    });

    it('hasQueuedRequestForPatient should re-show the decision when paging back to the candidate it was recorded against', () => {
      component.pendingMerge.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'right' }]);
      component.nextDuplicate();
      expect(component.hasQueuedRequestForPatient()).toBeFalse();

      component.previousDuplicate();

      expect(component.hasQueuedRequestForPatient()).toBeTrue();
    });

    it('hasPatientSideDecision should only be true for the candidate the left-card merge was queued against', () => {
      component.pendingMerge.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'left' }]);
      expect(component.hasPatientSideDecision()).toBeTrue();

      component.nextDuplicate();

      expect(component.hasPatientSideDecision()).toBeFalse();
    });

    it('hasDuplicateSideDecision should only be true for the candidate the right-card merge was queued against', () => {
      component.pendingMerge.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'right' }]);
      expect(component.hasDuplicateSideDecision()).toBeTrue();

      component.nextDuplicate();

      expect(component.hasDuplicateSideDecision()).toBeFalse();
    });

    it('hasDuplicateSideDecision should only be true for the candidate Mark as Different was queued against', () => {
      component.pendingRemove.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1 }]);
      expect(component.hasDuplicateSideDecision()).toBeTrue();

      component.nextDuplicate();

      expect(component.hasDuplicateSideDecision()).toBeFalse();
    });

    it('canQueueDecision should allow queuing against a different candidate of the same patient that already has a decision', () => {
      component.pendingMerge.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'left' }]);
      component.nextDuplicate();
      mockBsModalService.show.calls.reset();

      component.queueMarkAsDifferent();

      expect(component.pendingRemove()).toEqual([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 2 }]);
      // The first candidate's own decision must survive untouched.
      expect(component.pendingMerge()).toEqual([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'left' }]);
    });

    it('canQueueDecision should still refuse a second decision against the SAME candidate', () => {
      component.pendingMerge.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'left' }]);

      component.queueMarkAsDifferent();

      expect(lastMessageArgs().message).toBe(REQUEST_ALREADY_QUEUED_MESSAGE);
      expect(component.pendingRemove()).toEqual([]);
    });

    it('cancelQueuedRequest should drop only the displayed candidate\'s row, leaving a different candidate\'s row for the same patient intact', () => {
      component.pendingMerge.set([
        { SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'left' },
        { SelectedPatTPOOID: 1, SuspectedDupNumOID: 2, MergeOption: 'right' },
      ]);

      component.cancelQueuedRequest();

      expect(component.pendingMerge()).toEqual([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 2, MergeOption: 'right' }]);
    });
  });

  describe('QUEUEING — merge', () => {
    beforeEach(() => component.ngOnInit());

    it('queueMergeKeepingPatient should confirm with the duplicate retired into the patient (left)', () => {
      component.queueMergeKeepingPatient();

      expect(lastMessageArgs().title).toBe(CONFIRM_MERGE_HEADER);
      expect(lastMessageArgs().message).toContain('Mark T. to Mark Anderson'.split(' ')[0]); // sanity: message built
    });

    it('should add to pendingMerge only once Continue is answered', () => {
      component.queueMergeKeepingPatient();
      answerModal(true, 'Continue');

      expect(component.pendingMerge()).toEqual([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'left' }]);
    });

    it('should NOT queue anything when Cancel is answered', () => {
      component.queueMergeKeepingPatient();
      answerModal(true, 'Cancel');

      expect(component.pendingMerge()).toEqual([]);
    });

    it('should NOT queue when formsaved is false, even if the value looks like Continue', () => {
      component.queueMergeKeepingPatient();
      answerModal(false, 'Continue');

      expect(component.pendingMerge()).toEqual([]);
    });

    it('queueMergeKeepingDuplicate should record MergeOption "right"', () => {
      component.queueMergeKeepingDuplicate();
      answerModal(true, 'Continue');

      expect(component.pendingMerge()[0].MergeOption).toBe('right');
    });

    it('should refuse with an error message when the patient already has a queued decision', () => {
      component.pendingRemove.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1 }]);
      mockBsModalService.show.calls.reset();

      component.queueMergeKeepingPatient();

      expect(lastMessageArgs().message).toBe(REQUEST_ALREADY_QUEUED_MESSAGE);
      expect(component.pendingMerge()).toEqual([]);
    });

    it('should do nothing in inquiry mode', () => {
      component.isInquiry = true;
      mockBsModalService.show.calls.reset();

      component.queueMergeKeepingPatient();

      expect(mockBsModalService.show).not.toHaveBeenCalled();
    });

    it('should do nothing without a loaded pair', () => {
      mockSuspectDuplicate.getQueue.and.returnValue(
        of({ NumberOfPatients: 0, LockID: 0, LockMessage: '' } as SuspectDuplicate)
      );
      reload();
      mockBsModalService.show.calls.reset();

      component.queueMergeKeepingPatient();

      expect(mockBsModalService.show).not.toHaveBeenCalled();
    });

    it('should emit state once the merge is queued', () => {
      const emitted = jasmine.createSpy('stateChange');
      component.stateChange.subscribe(emitted);

      component.queueMergeKeepingPatient();
      answerModal(true, 'Continue');

      expect(emitted).toHaveBeenCalled();
    });
  });

  describe('QUEUEING — mark as different', () => {
    beforeEach(() => component.ngOnInit());

    it('should queue a removal with NO confirmation modal', () => {
      component.queueMarkAsDifferent();

      expect(mockBsModalService.show).not.toHaveBeenCalled();
      expect(component.pendingRemove()).toEqual([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1 }]);
    });

    it('should refuse when the patient already has a queued decision', () => {
      component.pendingMerge.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'left' }]);

      component.queueMarkAsDifferent();

      expect(lastMessageArgs().message).toBe(REQUEST_ALREADY_QUEUED_MESSAGE);
    });

    it('should do nothing in inquiry mode', () => {
      component.isInquiry = true;

      component.queueMarkAsDifferent();

      expect(component.pendingRemove()).toEqual([]);
    });
  });

  describe('QUEUEING — cancel / clear', () => {
    beforeEach(() => component.ngOnInit());

    it('cancelQueuedRequest should drop the merge decision for the displayed patient', () => {
      component.pendingMerge.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'left' }]);

      component.cancelQueuedRequest();

      expect(component.pendingMerge()).toEqual([]);
    });

    it('cancelQueuedRequest should drop the remove decision for the displayed patient', () => {
      component.pendingRemove.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1 }]);

      component.cancelQueuedRequest();

      expect(component.pendingRemove()).toEqual([]);
    });

    it('cancelQueuedRequest should do nothing when nothing is queued for this patient', () => {
      component.cancelQueuedRequest();

      expect(component.pendingMerge()).toEqual([]);
    });

    it('cancelQueuedRequest should do nothing in inquiry mode', () => {
      component.pendingRemove.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1 }]);
      component.isInquiry = true;

      component.cancelQueuedRequest();

      expect(component.pendingRemove()).toEqual([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1 }]);
    });

    it('clearAllRequests should show an error when nothing is queued', () => {
      component.clearAllRequests();

      expect(lastMessageArgs().message).toBe(NO_PENDING_REQUESTS_MESSAGE);
    });

    it('clearAllRequests should confirm then empty both queues on Yes', () => {
      component.pendingMerge.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'left' }]);
      component.pendingRemove.set([{ SelectedPatTPOOID: 2, SuspectedDupNumOID: 1 }]);

      component.clearAllRequests();

      expect(lastMessageArgs().title).toBe(CLEAR_REQUESTS_TITLE);
      expect(lastMessageArgs().message).toBe(CLEAR_REQUESTS_MESSAGE);

      answerModal(true, 'Yes');

      expect(component.pendingMerge()).toEqual([]);
      expect(component.pendingRemove()).toEqual([]);
    });

    it('clearAllRequests should leave the queues intact on No', () => {
      component.pendingMerge.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'left' }]);

      component.clearAllRequests();
      answerModal(true, 'No');

      expect(component.pendingMerge().length).toBe(1);
    });

    it('clearAllRequests should do nothing in inquiry mode', () => {
      component.isInquiry = true;
      component.pendingMerge.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'left' }]);
      mockBsModalService.show.calls.reset();

      component.clearAllRequests();

      expect(mockBsModalService.show).not.toHaveBeenCalled();
    });
  });

  describe('PROCESS REQUESTS', () => {
    beforeEach(() => component.ngOnInit());

    it('should show an error and not call the server when nothing is queued', () => {
      component.processRequests();

      expect(lastMessageArgs().message).toBe(NO_PENDING_REQUESTS_MESSAGE);
      expect(mockSuspectDuplicate.processRequests).not.toHaveBeenCalled();
    });

    it('should do nothing in inquiry mode', () => {
      component.isInquiry = true;
      component.pendingMerge.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'left' }]);

      component.processRequests();

      expect(mockSuspectDuplicate.processRequests).not.toHaveBeenCalled();
    });

    it('should not process twice while already in flight', () => {
      mockSuspectDuplicate.processRequests.and.returnValue(new Subject());
      component.pendingMerge.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'left' }]);

      component.processRequests();
      component.processRequests();

      expect(mockSuspectDuplicate.processRequests).toHaveBeenCalledTimes(1);
    });

    it('on success: should empty both queues, toast, log Modify, and reload the queue', () => {
      component.pendingMerge.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'left' }]);
      component.pendingRemove.set([{ SelectedPatTPOOID: 2, SuspectedDupNumOID: 1 }]);
      mockSuspectDuplicate.getQueue.calls.reset();

      component.processRequests();

      expect(component.pendingMerge()).toEqual([]);
      expect(component.pendingRemove()).toEqual([]);
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        PROCESS_SUCCEEDED_HEADER,
        jasmine.any(String),
        'success'
      );
      expect(mockAccessLogService.addAuditLog).toHaveBeenCalled();
      expect(mockSuspectDuplicate.getQueue).toHaveBeenCalled();
    });

    it('on success with closeOnSuccess=true: should emit processedSuccessfully and NOT reload', () => {
      component.pendingMerge.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'left' }]);
      const emitted = jasmine.createSpy('processedSuccessfully');
      component.processedSuccessfully.subscribe(emitted);
      mockSuspectDuplicate.getQueue.calls.reset();

      component.processRequests(true);

      expect(emitted).toHaveBeenCalled();
      expect(mockSuspectDuplicate.getQueue).not.toHaveBeenCalled();
    });

    it('should NOT log Modify when the user session is not logged in', () => {
      mockAuthenticationService.isUserLoggedIn.and.returnValue(false);
      mockAuthenticationService.loggedIn = false;
      component.pendingMerge.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'left' }]);

      component.processRequests();

      expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    it('on a reported failure: should show the server message and leave the queue intact', () => {
      mockSuspectDuplicate.processRequests.and.returnValue(
        of({ Succeeded: false, Message: 'Locked by another session.' })
      );
      component.pendingMerge.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'left' }]);

      component.processRequests();

      expect(lastMessageArgs().title).toBe(PROCESS_FAILED_TITLE);
      expect(lastMessageArgs().message).toBe('Locked by another session.');
      expect(component.pendingMerge().length).toBe(1);
    });

    it('on a reported failure with no message: should fall back to the generic failure text (CF-008)', () => {
      mockSuspectDuplicate.processRequests.and.returnValue(of({ Succeeded: false, Message: '' }));
      component.pendingMerge.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'left' }]);

      component.processRequests();

      expect(lastMessageArgs().message).toBe(PROCESS_FAILED_MESSAGE);
    });

    it('on a network error: should toast and clear the processing flag', () => {
      mockSuspectDuplicate.processRequests.and.returnValue(throwError(() => new Error('network')));
      component.pendingMerge.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'left' }]);

      component.processRequests();

      expect(component.processing()).toBeFalse();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith(PROCESS_FAILED_TITLE, PROCESS_FAILED_MESSAGE);
    });
  });

  describe('TRAVERSE / VIEW', () => {
    beforeEach(() => component.ngOnInit());

    it('should do nothing without a loaded pair', () => {
      mockSuspectDuplicate.getQueue.and.returnValue(
        of({ NumberOfPatients: 0, LockID: 0, LockMessage: '' } as SuspectDuplicate)
      );
      reload();

      component.openPatientInExplorer();

      expect(mockSuspectDuplicate.resolveOIDs).not.toHaveBeenCalled();
    });

    it('should refuse with a permission message when the user lacks Navigator (CF-026)', () => {
      // `canOpenPatientExplorer` is a `computed()` over a plain (non-signal) service call, so it caches
      // permanently on first read for the life of the component instance. The describe's own
      // `beforeEach` already triggered that first read (via `loadQueue`'s success-path
      // `cd.detectChanges()`, which forces the template's `[disabled]` binding to evaluate) with the
      // default mock still in place — so the mock has to be set *before a fresh component exists*,
      // not after, which means a new fixture here rather than reusing the describe-level one.
      mockAuthenticationService.getSubLevelSecurityLevelForFunction.and.returnValue(-1);
      const freshFixture = TestBed.createComponent(SuspectDuplicateTabComponent);
      const freshComponent = freshFixture.componentInstance;
      freshComponent.isActive = true;
      freshComponent.ngOnInit();

      freshComponent.openPatientInExplorer();

      expect(lastMessageArgs().message).toBe(VIEW_NO_PERMISSION_MESSAGE);
      expect(mockSuspectDuplicate.resolveOIDs).not.toHaveBeenCalled();
    });

    it('openPatientInExplorer should navigate using SelectedPatMPTOID', () => {
      mockSuspectDuplicate.resolveOIDs.and.returnValue(of({ SelectedPatMPTOID: 500, SuspectedDupPatMPTOID: 600 }));

      component.openPatientInExplorer();

      expect(mockSuspectDuplicate.resolveOIDs).toHaveBeenCalledWith(1, 1);
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/pt-explorer/', 'NAV', 500, 0]);
    });

    it('openDuplicateInExplorer should navigate using SuspectedDupPatMPTOID', () => {
      mockSuspectDuplicate.resolveOIDs.and.returnValue(of({ SelectedPatMPTOID: 500, SuspectedDupPatMPTOID: 600 }));

      component.openDuplicateInExplorer();

      expect(mockRouter.navigate).toHaveBeenCalledWith(['/pt-explorer/', 'NAV', 600, 0]);
    });

    it('should refuse when the resolved OID is 0', () => {
      mockSuspectDuplicate.resolveOIDs.and.returnValue(of({ SelectedPatMPTOID: 0, SuspectedDupPatMPTOID: 0 }));

      component.openPatientInExplorer();

      expect(lastMessageArgs().message).toBe(VIEW_UNRESOLVED_MESSAGE);
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });

    it('should refuse when the resolve call errors', () => {
      mockSuspectDuplicate.resolveOIDs.and.returnValue(throwError(() => new Error('boom')));

      component.openPatientInExplorer();

      expect(lastMessageArgs().message).toBe(VIEW_UNRESOLVED_MESSAGE);
    });
  });

  describe('LOCKING', () => {
    it('releaseCurrentLock should do nothing when no lock is held', () => {
      component.releaseCurrentLock();

      expect(mockSuspectDuplicate.releaseLock).not.toHaveBeenCalled();
    });

    it('releaseCurrentLock should release and zero the held lock', () => {
      component.ngOnInit(); // lockId -> 55

      component.releaseCurrentLock();

      expect(mockSuspectDuplicate.releaseLock).toHaveBeenCalledWith(55);
      expect(component.lockId()).toBe(0);
    });

    it('releaseCurrentLock should swallow a release error rather than throw', () => {
      mockSuspectDuplicate.releaseLock.and.returnValue(throwError(() => new Error('network')));
      component.ngOnInit();

      expect(() => component.releaseCurrentLock()).not.toThrow();
    });

    it('loadQueue should release any held lock before re-taking a new one', () => {
      component.ngOnInit(); // takes lock 55
      mockSuspectDuplicate.releaseLock.calls.reset();

      component.applyFacilityFilter(); // re-filters -> loadQueue again

      expect(mockSuspectDuplicate.releaseLock).toHaveBeenCalledWith(55);
    });
  });

  describe('STATE PLUMBING', () => {
    it('currentState() should carry exactly the eleven persisted fields and no demographics', () => {
      component.ngOnInit();
      component.facilityOIDs.set([1]);
      component.facilityNames.set(['Memorial Hospital']);

      const state = component.currentState();

      expect(Object.keys(state).sort()).toEqual(
        [
          'anchorPatientName',
          'facilityNames',
          'facilityOIDs',
          'lockContentionModalShown',
          'lockId',
          'lockMessage',
          'numberOfPatients',
          'pendingMerge',
          'pendingRemove',
          'selectedDupNumOID',
          'selectedPatTPOOID',
        ].sort()
      );
      expect(JSON.stringify(state)).not.toContain('568-92-1319'); // no SSN
    });

    it('applyState should coerce a tampered negative lockId to zero before the reload overwrites it', () => {
      // lockId/numberOfPatients are immediately superseded by the reload's real response (by design —
      // a restore always re-reads live), so the coercion is only observable on the lock-refused path,
      // where applyQueuePayload never reaches the branch that would overwrite a stray tampered value.
      mockSuspectDuplicate.getQueue.and.returnValue(
        of({ NumberOfPatients: 0, LockID: 0, LockMessage: 'Locked by SMITHJ.' } as SuspectDuplicate)
      );
      component.restoredState = { ...emptySuspectDuplicateState(), lockId: -5 };

      component.ngOnInit();

      expect(component.lockId()).toBe(0);
    });

    it('applyState should coerce a tampered negative selectedDupNumOID to the default of 1', () => {
      component.restoredState = { ...emptySuspectDuplicateState(), selectedDupNumOID: -3 };

      component.ngOnInit();

      expect(component.selectedDupNumOID()).toBe(1);
    });

    it('applyState should drop a pendingMerge row with an invalid MergeOption', () => {
      component.restoredState = {
        ...emptySuspectDuplicateState(),
        pendingMerge: [{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'sideways' }],
      };

      component.ngOnInit();

      expect(component.pendingMerge()).toEqual([]);
    });

    it('applyState should drop a pendingMerge/Remove row missing a position or candidate index', () => {
      component.restoredState = {
        ...emptySuspectDuplicateState(),
        pendingMerge: [{ SelectedPatTPOOID: 0, SuspectedDupNumOID: 1, MergeOption: 'left' }],
        pendingRemove: [{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 0 }],
      };

      component.ngOnInit();

      expect(component.pendingMerge()).toEqual([]);
      expect(component.pendingRemove()).toEqual([]);
    });

    it('applyState should tolerate a null pendingMerge/pendingRemove/facilityOIDs array', () => {
      component.restoredState = {
        ...emptySuspectDuplicateState(),
        pendingMerge: null as unknown as [],
        pendingRemove: null as unknown as [],
        facilityOIDs: null as unknown as number[],
      };

      expect(() => component.ngOnInit()).not.toThrow();
      expect(component.pendingMerge()).toEqual([]);
      expect(component.facilityOIDs()).toEqual([]);
    });

    it('applyState should pad a short facilityNames array with blanks rather than throw', () => {
      component.restoredState = {
        ...emptySuspectDuplicateState(),
        facilityOIDs: [1, 2],
        facilityNames: ['Only One'],
      };

      component.ngOnInit();

      expect(component.facilityNames()).toEqual(['Only One', '']);
    });

    it('should re-emit state on every mutation', () => {
      component.ngOnInit();
      const emissions: SuspectDuplicateState[] = [];
      component.stateChange.subscribe((s) => emissions.push(s));

      component.queueMarkAsDifferent();

      expect(emissions.length).toBeGreaterThan(0);
      expect(emissions[emissions.length - 1].pendingRemove.length).toBe(1);
    });
  });

  describe('DISPLAY HELPERS', () => {
    it('cellText should return an em dash for a falsy value', () => {
      expect(component.cellText('')).toBe('—');
      expect(component.cellText(null)).toBe('—');
      expect(component.cellText(undefined)).toBe('—');
      expect(component.cellText('x')).toBe('x');
    });

    it('cellTooltip should return the raw value, blank for falsy', () => {
      expect(component.cellTooltip(null)).toBe('');
      expect(component.cellTooltip('full value')).toBe('full value');
    });

    it('trackFieldRow should key by row.key, falling back to index', () => {
      expect(component.trackFieldRow(2, { key: 'ssn' } as never)).toBe('ssn');
      expect(component.trackFieldRow(2, null as never)).toBe('2');
    });

    it('patientCardTitle should show the position, or "-" when nothing is loaded', () => {
      component.ngOnInit();
      expect(component.patientCardTitle()).toBe('Patient #1');

      mockSuspectDuplicate.getQueue.and.returnValue(
        of({ NumberOfPatients: 0, LockID: 0, LockMessage: '' } as SuspectDuplicate)
      );
      reload();
      expect(component.patientCardTitle()).toBe('Patient #-');
    });

    it('duplicateCardTitle should show "N of M", or "-" when there are no candidates', () => {
      component.ngOnInit();
      expect(component.duplicateCardTitle()).toBe('Suspected Duplicates 1 of 1');

      mockSuspectDuplicate.getQueue.and.returnValue(
        of({ NumberOfPatients: 0, LockID: 0, LockMessage: '' } as SuspectDuplicate)
      );
      reload();
      expect(component.duplicateCardTitle()).toBe('Suspected Duplicates - of -');
    });

    it('fieldRows should render the full labelled list with blank values when nothing is loaded', () => {
      mockSuspectDuplicate.getQueue.and.returnValue(
        of({ NumberOfPatients: 0, LockID: 0, LockMessage: '' } as SuspectDuplicate)
      );
      component.ngOnInit();

      const rows = component.fieldRows();

      expect(rows.length).toBe(7);
      expect(rows.every((r) => r.patientValue === '' && r.duplicateValue === '' && !r.differs)).toBeTrue();
    });

    it('fieldRows should flag a differing SSN but not an identical address', () => {
      component.ngOnInit();

      const rows = component.fieldRows();

      expect(rows.find((r) => r.key === 'ssn')?.differs).toBeTrue();
      expect(rows.find((r) => r.key === 'address1')?.differs).toBeFalse();
    });

    it('fieldRows birthdate/sex should join DOB and sex with one space', () => {
      component.ngOnInit();

      const row = component.fieldRows().find((r) => r.key === 'birthdate-sex');

      expect(row?.patientValue).toBe('1/13/1980 M');
    });

    it('fieldRows city/state/zip should omit the comma when state is blank', () => {
      mockSuspectDuplicate.getQueue.and.returnValue(
        of({
          ...basePatient,
          SelectedPatCity: 'Tucson',
          SelectedPatState: '',
          SelectedPatHomeZIP: '85747',
        } as SuspectDuplicate)
      );
      component.ngOnInit();

      const row = component.fieldRows().find((r) => r.key === 'city-state-zip');

      expect(row?.patientValue).toBe('Tucson 85747');
    });

    it('nameDiffers should strip the leading asterisk before comparing', () => {
      component.ngOnInit();

      // Names are "Anderson,Mark" vs "*Anderson,Mark T." — stripped, these genuinely differ.
      expect(component.nameDiffers()).toBeTrue();
      expect(component.patientName()).toBe('Anderson,Mark');
      expect(component.duplicateName()).toBe('Anderson,Mark T.');
    });

    it('nameDiffers should be false for identical names once the asterisk is stripped', () => {
      mockSuspectDuplicate.getQueue.and.returnValue(
        of({
          ...basePatient,
          SuspectedDuplicates: [{ ...basePatient.SuspectedDuplicates![0], SuspectedDupPatName: '*Anderson,Mark' }],
        } as SuspectDuplicate)
      );
      component.ngOnInit();

      expect(component.nameDiffers()).toBeFalse();
    });

    it('matchRule should uppercase SuspectedDupMPIRule', () => {
      component.ngOnInit();

      expect(component.matchRule()).toBe('SIMILAR NAME, SEX AND BDT MATCH');
    });

    it('queuedBanner should show the merge message, direction-correct, when a merge is queued', () => {
      component.ngOnInit();
      component.pendingMerge.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'right' }]);

      expect(component.queuedBanner()).toContain('Anderson,Mark to Anderson,Mark T.');
      expect(component.queuedBannerIsMerge()).toBeTrue();
    });

    it('queuedBanner should show the standing remove message when a removal is queued', () => {
      component.ngOnInit();
      component.pendingRemove.set([{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1 }]);

      expect(component.queuedBanner()).toBe(QUEUED_REMOVE_MESSAGE);
      expect(component.queuedBannerIsMerge()).toBeFalse();
    });

    it('queuedBanner should be blank when nothing is queued for the displayed patient', () => {
      component.ngOnInit();

      expect(component.queuedBanner()).toBe('');
    });

    it('isQueueEmpty should be false while a lock refusal is showing', () => {
      mockSuspectDuplicate.getQueue.and.returnValue(
        of({ NumberOfPatients: 0, LockMessage: 'Locked.', LockID: 0 } as SuspectDuplicate)
      );
      component.ngOnInit();

      expect(component.isQueueEmpty()).toBeFalse();
    });

    it('emptyQueueMessage should be the verbatim legacy information text', () => {
      expect(component.emptyQueueMessage).toBe(NO_SUSPECTED_DUPLICATES_MESSAGE);
    });

    it('differsLegend should be exposed from the shared constant', () => {
      expect(component.differsLegend).toBeTruthy();
    });

    it('testIds should be exposed for the template bindings', () => {
      expect(component.testIds.tab).toBeTruthy();
    });
  });

  describe('canOpenPatientExplorer', () => {
    it('should be true for a non-negative sub-level security value', () => {
      mockAuthenticationService.getSubLevelSecurityLevelForFunction.and.returnValue(0);

      expect(component.canOpenPatientExplorer()).toBeTrue();
    });

    it('should be false for a negative sub-level security value', () => {
      mockAuthenticationService.getSubLevelSecurityLevelForFunction.and.returnValue(-1);

      expect(component.canOpenPatientExplorer()).toBeFalse();
    });
  });

  describe('TEMPLATE — filter button + panel wiring', () => {
    it('should open the panel from the rendered Filter button and show the facility checkboxes', () => {
      component.ngOnInit();
      fixture.detectChanges();

      const button = (fixture.nativeElement as HTMLElement).querySelector(
        '[data-testid="suspect-duplicate-facility-filter-button"]'
      ) as HTMLButtonElement;
      button.click();
      fixture.detectChanges();

      const panel = (fixture.nativeElement as HTMLElement).querySelector(
        '[data-testid="suspect-duplicate-facility-filter-panel"]'
      );
      expect(panel).toBeTruthy();
    });

    it('should disable the Filter button in inquiry mode', () => {
      component.isInquiry = true;
      fixture.detectChanges();

      const button = (fixture.nativeElement as HTMLElement).querySelector(
        '[data-testid="suspect-duplicate-facility-filter-button"]'
      ) as HTMLButtonElement;
      expect(button.disabled).toBeTrue();
    });
  });
});
