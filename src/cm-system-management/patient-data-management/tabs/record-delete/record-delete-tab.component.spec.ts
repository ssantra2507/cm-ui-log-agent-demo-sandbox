import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { BehaviorSubject, of, Subject } from 'rxjs';

import { AccessLogAction } from 'projects/cm-midas-api';
import { CMComponent } from 'src/cm-model/public-api';
import { PatientLookupDetails } from 'src/cm-model/patient';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { RecordDeleteDataService } from 'src/cm-services/system-management/record-delete.service';

import { RecordDeleteTabComponent } from './record-delete-tab.component';
import {
  NONE_SELECTED_MESSAGE,
  OTHER_WINDOWS_OPEN_MESSAGE,
  WORKLIST_OPEN_MESSAGE,
} from './record-delete.constants';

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
  let fixture: ComponentFixture<RecordDeleteTabComponent>;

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
  };

  const mockAccessLogService = {
    setAccessLogAction: jasmine.createSpy('setAccessLogAction'),
    addAuditLog: jasmine.createSpy('addAuditLog').and.returnValue(of(1)),
  };

  const mockAuthenticationService = {
    isUserLoggedIn: jasmine.createSpy('isUserLoggedIn').and.returnValue(true),
    loggedIn: true,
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

  /** The open-pill registry. `getItemList` is the only member the gate touches. */
  const mockOpenItems = {
    getItemList: jasmine.createSpy('getItemList').and.returnValue([] as CMComponent[]),
  };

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

  beforeEach(async () => {
    patientLookupDetails = new BehaviorSubject<PatientLookupDetails | null>(null);

    Object.values(mockRecordDelete).forEach((spy) => (spy as jasmine.Spy).calls.reset());
    mockOpenItems.getItemList.calls.reset();
    mockOpenItems.getItemList.and.returnValue([]);
    mockBsModalService.show.calls.reset();
    mockBsModalService.show.and.returnValue({ content: {}, hide: () => undefined });
    mockAccessLogService.setAccessLogAction.calls.reset();
    mockAccessLogService.setAccessLogAction.and.returnValue({ Action: AccessLogAction.Modify } as never);
    mockAccessLogService.addAuditLog.calls.reset();
    mockAccessLogService.addAuditLog.and.returnValue(of(1));
    mockToastService.ErrorToast.calls.reset();
    mockRouter.navigate.calls.reset();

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
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(RecordDeleteTabComponent);
    component = fixture.componentInstance;
    component.isInquiry = false;

    // The template hosts a PrimeNG p-table, which throws on `scrollHeight` in ChromeHeadless. These are
    // logic tests, so change detection is stubbed rather than the template rendered.
    spyOn((component as unknown as { cd: { detectChanges: () => void } }).cd, 'detectChanges').and.stub();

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
      expect(lastMessageArgs().message).toBe(OTHER_WINDOWS_OPEN_MESSAGE);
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
