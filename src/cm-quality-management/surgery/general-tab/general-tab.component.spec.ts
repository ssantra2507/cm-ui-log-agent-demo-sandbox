import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Subject } from 'rxjs';

import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { GeneralTabComponent } from './general-tab.component';

/**
 * Surgery General tab — case identity, the responsible clinicians and the two procedure grids.
 *
 * It owns no business logic: the specialty prefill, the duplicate guard and the NNIS re-score all live
 * in the parent. What it DOES own, and what these tests pin, is:
 *   - the nine dictionary KEY names (CF-015 — passing the `_NN` value instead resolves to nothing, so a
 *     wrong key silently yields an empty picker)
 *   - three distinct outputs, so the parent can tell a surgeon change (specialty prefill) from an NNIS
 *     operand change (re-score) from a procedure pick (dup check + re-score)
 *   - `encounterProcsReadOnly` as a SEPARATE input from inquiry mode (D-13 / CF-014)
 */
describe('GeneralTabComponent', () => {
  let component: GeneralTabComponent;
  let fixture: ComponentFixture<GeneralTabComponent>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockCaseManagementService: jasmine.SpyObj<CmCaseManagementService>;
  let fb: UntypedFormBuilder;

  beforeEach(async () => {
    fb = new UntypedFormBuilder();

    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    (mockModalService as unknown as { onHidden: Subject<unknown> }).onHidden = new Subject();

    mockCaseManagementService = jasmine.createSpyObj('CmCaseManagementService', ['updateGridSelection']);

    await TestBed.configureTestingModule({
      declarations: [GeneralTabComponent],
      imports: [ReactiveFormsModule],
      providers: [
        { provide: BsModalService, useValue: mockModalService },
        { provide: CmCaseManagementService, useValue: mockCaseManagementService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(GeneralTabComponent, { set: { template: '' } })
      .compileComponents();

    fixture = TestBed.createComponent(GeneralTabComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // === INITIAL STATE ===
  describe('INITIAL STATE', () => {
    // Verifies the base class supplies an empty form group so the tab renders before the parent binds.
    it('should start with an empty form group from the base class', () => {
      expect(component.theForm instanceof UntypedFormGroup).toBeTrue();
      expect(Object.keys(component.theForm.controls).length).toBe(0);
    });

    // Verifies the Encounter Procedures grid opens EDITABLE by default — the D-13 gate is an explicit
    // decision by the parent, never the tab's default posture.
    it('should default encounterProcsReadOnly to false', () => {
      expect(component.encounterProcsReadOnly).toBeFalse();
    });

    // Verifies the expanded-row state input starts unset — supplied by the parent's store.
    it('should start with no customTableSelection', () => {
      expect(component.customTableSelection).toBeUndefined();
    });

    // Verifies nothing is emitted or stored on construction.
    it('should not touch the grid-state service on construction', () => {
      expect(mockCaseManagementService.updateGridSelection).not.toHaveBeenCalled();
    });
  });

  // === Dictionary keys (CF-015) ===
  describe('dictionary keys', () => {
    // Verifies the Surgery-specific term sets use their KEY names, not the `_NN` enum values —
    // cm-dictionary resolves DictionaryEnum[<value>], so a numeric value yields an empty picker.
    it('should expose the Surgery-specific dictionary key names', () => {
      expect(component.patientStatusDictionary).toBe('SurgPatientStatus');
      expect(component.orRoomDictionary).toBe('SurgOperatingRooms');
      expect(component.surgicalClassDictionary).toBe('SurgicalClass');
      expect(component.surgeryProceduresDictionary).toBe('SurgSurgicalProcedures');
    });

    // Verifies the shared clinician/anesthesia dictionaries.
    it('should expose the shared clinician and anesthesia dictionary key names', () => {
      expect(component.providersDictionary).toBe('Providers');
      expect(component.specialtiesDictionary).toBe('Specialties');
      expect(component.anesthesiaTypesDictionary).toBe('AnesthesiaTypes');
      expect(component.anesthesiaRiskDictionary).toBe('AnesthesiaRisk');
    });

    // Verifies the Encounter Procedures lookup is the SESSION-BUILT dictionary name (built by
    // SurgBuildProcedureDictLU), not a static term set — the parent must call buildProcedureLookup
    // before this picker can resolve anything.
    it('should point the Encounter Procedures picker at the session-built lookup', () => {
      expect(component.encounterProceduresDictionary).toBe('EncounterProcedures');
    });

    // Verifies none of the keys is numeric or `_NN`-suffixed — the exact CF-015 failure shape.
    it('should not use numeric or _NN-suffixed dictionary keys', () => {
      const keys = [
        component.patientStatusDictionary,
        component.providersDictionary,
        component.specialtiesDictionary,
        component.orRoomDictionary,
        component.surgicalClassDictionary,
        component.anesthesiaTypesDictionary,
        component.anesthesiaRiskDictionary,
        component.surgeryProceduresDictionary,
        component.encounterProceduresDictionary,
      ];

      expect(keys.length).toBe(9);
      for (const key of keys) {
        expect(typeof key).toBe('string');
        expect(key).not.toMatch(/_\d+$/);
        expect(key).not.toMatch(/^\d+$/);
      }
    });
  });

  // === encounterProcsReadOnly (D-13 / CF-014) ===
  describe('encounterProcsReadOnly', () => {
    // Verifies the gate is a plain input the parent computes — it must be settable to true
    // independently of inquiry mode, since bHasProcs is a separate condition (CF-014).
    it('should accept the read-only gate independently of inquiry mode', () => {
      component.encounterProcsReadOnly = true;

      expect(component.encounterProcsReadOnly).toBeTrue();
    });

    // Verifies the gate does not disable the tab's other behaviour — the Surgery Procedures grid and
    // the NNIS operands stay live when only the Encounter grid is gated.
    it('should still relay events while the Encounter grid is gated', () => {
      component.encounterProcsReadOnly = true;
      const spy = jasmine.createSpy('procedureChanged');
      component.procedureChanged.subscribe(spy);

      component.onProcedureChanged({ grid: 'Procedures', index: 0 });

      expect(spy).toHaveBeenCalledWith({ grid: 'Procedures', index: 0 });
    });
  });

  // === onGridExpandedRowChanged ===
  describe('onGridExpandedRowChanged', () => {
    // Verifies the expansion state is stored under the grid name the CALLER supplies (this tab passes
    // it from the template, unlike staff-tab which reads it off the event) — this is what keeps the
    // two procedure grids' expansion independent.
    it('should update grid selection under the supplied grid name', () => {
      const event = { ID: 1, Status: true };

      component.onGridExpandedRowChanged(event, 'Procedures');

      expect(mockCaseManagementService.updateGridSelection).toHaveBeenCalledWith(event, 'Procedures');
    });

    // Verifies the second grid stores under its own name.
    it('should update the EncounterProcedures grid under its own name', () => {
      const event = { ID: 2, Status: true };

      component.onGridExpandedRowChanged(event, 'EncounterProcedures');

      expect(mockCaseManagementService.updateGridSelection).toHaveBeenCalledWith(event, 'EncounterProcedures');
    });

    // Verifies row 0 expanding is forwarded rather than dropped as falsy.
    it('should forward an ID of 0', () => {
      component.onGridExpandedRowChanged({ ID: 0, Status: true }, 'Procedures');

      expect(mockCaseManagementService.updateGridSelection.calls.mostRecent().args[0].ID).toBe(0);
    });

    // Verifies the collapse event is forwarded so a collapsed row stays collapsed.
    it('should forward the collapse event', () => {
      const event = { ID: -1, Status: false };

      component.onGridExpandedRowChanged(event, 'Procedures');

      expect(mockCaseManagementService.updateGridSelection).toHaveBeenCalledWith(event, 'Procedures');
    });
  });

  // === OUTPUTS ===
  describe('onSurgeonChanged', () => {
    // Verifies the surgeon change is relayed so the parent can prefill Specialty when it is empty and
    // the SURG-DEFAULT SPECIALTY FROM PHYS site parameter is on.
    it('should emit surgeonChanged so the parent can prefill the specialty', () => {
      const spy = jasmine.createSpy('surgeonChanged');
      component.surgeonChanged.subscribe(spy);

      component.onSurgeonChanged();

      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy).toHaveBeenCalledWith(undefined);
    });

    // Verifies the surgeon event does NOT also fire the NNIS re-score — Surgeon is not an NNIS
    // operand, and conflating the two would trigger a needless round trip per surgeon pick.
    it('should not emit nnisInputChanged', () => {
      const nnisSpy = jasmine.createSpy('nnisInputChanged');
      component.nnisInputChanged.subscribe(nnisSpy);

      component.onSurgeonChanged();

      expect(nnisSpy).not.toHaveBeenCalled();
    });
  });

  describe('onNnisInputChanged', () => {
    // Verifies an NNIS operand change (Surgery Class, Anesthesia Risk, Patient Status) is relayed so
    // the parent re-scores every procedure row.
    it('should emit nnisInputChanged so the parent re-scores NNIS', () => {
      const spy = jasmine.createSpy('nnisInputChanged');
      component.nnisInputChanged.subscribe(spy);

      component.onNnisInputChanged();

      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy).toHaveBeenCalledWith(undefined);
    });

    // Verifies each operand edit is relayed with no deduping — otherwise a second operand change
    // would leave a stale score.
    it('should emit once per operand change', () => {
      const spy = jasmine.createSpy('nnisInputChanged');
      component.nnisInputChanged.subscribe(spy);

      component.onNnisInputChanged();
      component.onNnisInputChanged();

      expect(spy).toHaveBeenCalledTimes(2);
    });

    // Verifies the NNIS event does not masquerade as a surgeon change.
    it('should not emit surgeonChanged', () => {
      const surgeonSpy = jasmine.createSpy('surgeonChanged');
      component.surgeonChanged.subscribe(surgeonSpy);

      component.onNnisInputChanged();

      expect(surgeonSpy).not.toHaveBeenCalled();
    });
  });

  describe('onProcedureChanged', () => {
    // Verifies the grid name and row index are relayed UNCHANGED — the parent needs the grid name to
    // pick the isICD9 flag and to apply the duplicate rule to the Encounter grid only.
    it('should relay the grid name and row index unchanged', () => {
      const spy = jasmine.createSpy('procedureChanged');
      component.procedureChanged.subscribe(spy);

      component.onProcedureChanged({ grid: 'EncounterProcedures', index: 3 });

      expect(spy).toHaveBeenCalledWith({ grid: 'EncounterProcedures', index: 3 });
    });

    // Verifies index 0 survives the relay — a falsy-index bug would skip the first row's re-score.
    it('should relay index 0', () => {
      const spy = jasmine.createSpy('procedureChanged');
      component.procedureChanged.subscribe(spy);

      component.onProcedureChanged({ grid: 'Procedures', index: 0 });

      expect(spy).toHaveBeenCalledWith({ grid: 'Procedures', index: 0 });
    });

    // Verifies both grids relay through the SAME output, distinguished only by the grid name — the
    // parent, not the tab, decides which rule applies to which grid.
    it('should relay both grids through the same output', () => {
      const spy = jasmine.createSpy('procedureChanged');
      component.procedureChanged.subscribe(spy);

      component.onProcedureChanged({ grid: 'Procedures', index: 1 });
      component.onProcedureChanged({ grid: 'EncounterProcedures', index: 1 });

      expect(spy).toHaveBeenCalledTimes(2);
      expect(spy.calls.allArgs()).toEqual([
        [{ grid: 'Procedures', index: 1 }],
        [{ grid: 'EncounterProcedures', index: 1 }],
      ]);
    });

    // Verifies the tab performs NO duplicate check of its own — the guard is the parent's, applied to
    // the Encounter grid only, so the tab must not filter or swallow the event.
    it('should relay a repeated pick on the same row without filtering it', () => {
      component.theForm = fb.group({});
      const spy = jasmine.createSpy('procedureChanged');
      component.procedureChanged.subscribe(spy);

      component.onProcedureChanged({ grid: 'EncounterProcedures', index: 0 });
      component.onProcedureChanged({ grid: 'EncounterProcedures', index: 0 });

      expect(spy).toHaveBeenCalledTimes(2);
    });
  });
});
