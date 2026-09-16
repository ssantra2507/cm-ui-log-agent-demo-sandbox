import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Subject } from 'rxjs';

import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { StaffTabComponent } from './staff-tab.component';

/**
 * Surgery Staff tab — hosts the shared staff grid twice (SurgTeam / HospSupport). It owns no fields of
 * its own; the one piece of logic is routing each grid's expanded-row event to the shared grid-state
 * service under THAT grid's name, so the two grids keep independent expansion state.
 */
describe('StaffTabComponent', () => {
  let component: StaffTabComponent;
  let fixture: ComponentFixture<StaffTabComponent>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockCaseManagementService: jasmine.SpyObj<CmCaseManagementService>;
  let fb: UntypedFormBuilder;

  beforeEach(async () => {
    fb = new UntypedFormBuilder();

    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    (mockModalService as unknown as { onHidden: Subject<unknown> }).onHidden = new Subject();

    mockCaseManagementService = jasmine.createSpyObj('CmCaseManagementService', ['updateGridSelection']);

    await TestBed.configureTestingModule({
      declarations: [StaffTabComponent],
      imports: [ReactiveFormsModule],
      providers: [
        { provide: BsModalService, useValue: mockModalService },
        { provide: CmCaseManagementService, useValue: mockCaseManagementService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(StaffTabComponent, { set: { template: '' } })
      .compileComponents();

    fixture = TestBed.createComponent(StaffTabComponent);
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

    // Verifies the expanded-row state input starts unset — the parent supplies it from its store.
    it('should start with no customTableSelection', () => {
      expect(component.customTableSelection).toBeUndefined();
    });

    // Verifies no grid-state update happens on construction.
    it('should not touch the grid-state service on construction', () => {
      expect(mockCaseManagementService.updateGridSelection).not.toHaveBeenCalled();
    });
  });

  // === @Input binding ===
  describe('customTableSelection', () => {
    // Verifies the expanded-row state for BOTH grids passes through to be handed down to each grid.
    it('should hold the expanded-row state for both staff grids', () => {
      const selection = {
        SurgTeam: { ID: 1, Status: true },
        HospSupport: { ID: -1, Status: false },
      } as never;

      component.customTableSelection = selection;

      expect(component.customTableSelection).toBe(selection);
    });
  });

  // === onGridExpandedRowChanged ===
  describe('onGridExpandedRowChanged', () => {
    // Verifies the event is routed to the shared grid-state service keyed by the grid name carried in
    // the event itself — this is what keeps the two staff grids' expansion independent.
    it('should update grid selection using the grid name from the event', () => {
      const event = { ID: 1, Status: true, gridname: 'SurgTeam' };

      component.onGridExpandedRowChanged(event);

      expect(mockCaseManagementService.updateGridSelection).toHaveBeenCalledWith(event, 'SurgTeam');
    });

    // Verifies the other grid routes under its own name, not the first grid's.
    it('should route the HospSupport grid under its own name', () => {
      const event = { ID: 0, Status: true, gridname: 'HospSupport' };

      component.onGridExpandedRowChanged(event);

      expect(mockCaseManagementService.updateGridSelection).toHaveBeenCalledWith(event, 'HospSupport');
    });

    // Verifies row 0 expanding is forwarded — a falsy-index guard here would break the first row.
    it('should forward an ID of 0', () => {
      component.onGridExpandedRowChanged({ ID: 0, Status: true, gridname: 'SurgTeam' });

      expect(mockCaseManagementService.updateGridSelection.calls.mostRecent().args[0].ID).toBe(0);
    });

    // Verifies the collapse event is forwarded too, so a collapsed row is remembered as collapsed
    // rather than reopening on the next change detection pass.
    it('should forward the collapse event', () => {
      const event = { ID: -1, Status: false, gridname: 'HospSupport' };

      component.onGridExpandedRowChanged(event);

      expect(mockCaseManagementService.updateGridSelection).toHaveBeenCalledWith(event, 'HospSupport');
    });

    // Verifies each event produces exactly one service call — a double update would fight the store.
    it('should call the grid-state service once per event', () => {
      component.onGridExpandedRowChanged({ ID: 1, Status: true, gridname: 'SurgTeam' });
      component.onGridExpandedRowChanged({ ID: 2, Status: true, gridname: 'HospSupport' });

      expect(mockCaseManagementService.updateGridSelection).toHaveBeenCalledTimes(2);
    });

    // Verifies the tab does not depend on a bound form to route the event.
    it('should not require a bound form', () => {
      component.theForm = fb.group({});

      expect(() => component.onGridExpandedRowChanged({ ID: 1, Status: true, gridname: 'SurgTeam' })).not.toThrow();
    });
  });
});
