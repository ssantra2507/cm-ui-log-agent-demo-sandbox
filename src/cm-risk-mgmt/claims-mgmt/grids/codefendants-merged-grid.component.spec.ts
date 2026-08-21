import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { Subject } from 'rxjs';
import { ClaimsCoDefendantsMergedGridComponent } from './codefendants-merged-grid.component';

describe('ClaimsCoDefendantsMergedGridComponent', () => {
  let component: ClaimsCoDefendantsMergedGridComponent;
  let fixture: ComponentFixture<ClaimsCoDefendantsMergedGridComponent>;
  let fb: UntypedFormBuilder;
  let modalService: { show: jasmine.Spy; onHide: Subject<unknown> };
  let modalRefStub: { content: { value?: string }; hide: jasmine.Spy };

  /** Simulates the user confirming the shared "Delete X?" modal (confirmDeleteRow resolves off
   *  modalService.onHide, reading `confirmed` from the modal ref's own content.value). */
  const confirmDelete = () => {
    modalRefStub.content = { value: 'OK' };
    modalService.onHide.next(null);
  };

  function buildProviderRow(): UntypedFormGroup {
    return fb.group({ ProviderDefendant: [{ OID: 0, Code: '', Name: 'Dr Who' }], Notes: [''] });
  }

  /** The Other rows carry the free-text `OtherDefendant`; a blank value makes the row invalid. */
  function buildOtherRow(defendant = 'Acme Corp'): UntypedFormGroup {
    return fb.group({ OtherDefendant: [defendant, Validators.required], Notes: [''] });
  }

  beforeEach(async () => {
    modalRefStub = { content: {}, hide: jasmine.createSpy('hide') };
    modalService = { show: jasmine.createSpy('show').and.returnValue(modalRefStub as any), onHide: new Subject() };

    await TestBed.configureTestingModule({
      imports: [ClaimsCoDefendantsMergedGridComponent, ReactiveFormsModule],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fb = TestBed.inject(UntypedFormBuilder);
    fixture = TestBed.createComponent(ClaimsCoDefendantsMergedGridComponent);
    component = fixture.componentInstance;
    // CmCoreModule imports ngx-bootstrap's ModalModule.forRoot(), which registers its own real
    // BsModalService and wins over a TestBed-level provider override — assign the mock directly.
    (component as any).modalService = modalService;
    component.providerRows = fb.array([]);
    component.otherRows = fb.array([]);
    component.isInquiry = false;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should default expandedKey to empty (all rows collapsed)', () => {
      expect(component.expandedKey).toBe('');
    });

    it('should default blockedRowErrors to false', () => {
      expect(component.blockedRowErrors).toBeFalse();
    });
  });

  describe('gridInvalid — spans BOTH backing arrays', () => {
    it('should be false when both arrays are valid', () => {
      component.providerRows.push(buildProviderRow());
      component.otherRows.push(buildOtherRow());

      expect(component.gridInvalid).toBeFalse();
    });

    it('should be true when an Other row is invalid, so "Add Provider" is blocked too', () => {
      component.providerRows.push(buildProviderRow());
      component.otherRows.push(buildOtherRow(''));

      expect(component.gridInvalid).toBeTrue();
    });
  });

  describe('hasHiddenInvalidRow', () => {
    it('should be true when a row loaded invalid and nothing is open', () => {
      component.otherRows.push(buildOtherRow(''));

      expect(component.hasHiddenInvalidRow).toBeTrue();
    });

    it('should be false once the offending row is open', () => {
      component.otherRows.push(buildOtherRow(''));
      component.expandedKey = 'Other:0';

      expect(component.hasHiddenInvalidRow).toBeFalse();
    });
  });

  describe('toggleRow', () => {
    it('should leave expandedKey unchanged when the open row is invalid', () => {
      component.otherRows.push(buildOtherRow(''));
      component.expandedKey = 'Other:0';

      component.toggleRow(component.mergedRows[0]);

      expect(component.expandedKey).toBe('Other:0');
      expect(modalService.show).toHaveBeenCalledTimes(1);
      expect(component.blockedRowErrors).toBeTrue();
    });

    it('should emit collapseAttempted when it blocks', () => {
      const emitted = jasmine.createSpy('collapseAttempted');
      component.collapseAttempted.subscribe(emitted);
      component.otherRows.push(buildOtherRow(''));
      component.expandedKey = 'Other:0';

      component.toggleRow(component.mergedRows[0]);

      expect(emitted).toHaveBeenCalled();
    });

    it('should collapse a valid open row', () => {
      component.otherRows.push(buildOtherRow());
      component.expandedKey = 'Other:0';

      component.toggleRow(component.mergedRows[0]);

      expect(component.expandedKey).toBe('');
    });

    it('should still expand a collapsed invalid row when nothing is open', () => {
      component.otherRows.push(buildOtherRow(''));

      component.toggleRow(component.mergedRows[0]);

      expect(component.expandedKey).toBe('Other:0');
      expect(modalService.show).not.toHaveBeenCalled();
    });
  });

  describe('onAddProvider / onAddOther', () => {
    it('should refuse "Add Provider" while an Other row is invalid (cross-array gate)', () => {
      component.otherRows.push(buildOtherRow(''));
      const emitted = jasmine.createSpy('addProvider');
      component.addProvider.subscribe(emitted);

      component.onAddProvider();

      expect(emitted).not.toHaveBeenCalled();
    });

    it('should refuse "Add Other" while an Other row is invalid', () => {
      component.otherRows.push(buildOtherRow(''));
      const emitted = jasmine.createSpy('addOther');
      component.addOther.subscribe(emitted);

      component.onAddOther();

      expect(emitted).not.toHaveBeenCalled();
    });

    it('should refuse in inquiry mode', () => {
      component.isInquiry = true;
      const emitted = jasmine.createSpy('addProvider');
      component.addProvider.subscribe(emitted);

      component.onAddProvider();

      expect(emitted).not.toHaveBeenCalled();
    });

    it('should emit and open the new Other row when both arrays are valid', () => {
      const emitted = jasmine.createSpy('addOther').and.callFake(() => component.otherRows.push(buildOtherRow()));
      component.addOther.subscribe(emitted);

      component.onAddOther();

      expect(emitted).toHaveBeenCalled();
      expect(component.expandedKey).toBe('Other:0');
    });
  });

  describe('onDuplicate', () => {
    it('should not emit for an invalid source row', () => {
      component.otherRows.push(buildOtherRow(''));
      component.expandedKey = 'Other:0';
      const emitted = jasmine.createSpy('duplicateOther');
      component.duplicateOther.subscribe(emitted);

      component.onDuplicate(component.mergedRows[0]);

      expect(emitted).not.toHaveBeenCalled();
      expect(component.expandedKey).toBe('Other:0');
    });

    it('should emit and move the editor to the copy for a valid source row', () => {
      component.otherRows.push(buildOtherRow());
      component.expandedKey = 'Other:0';
      const emitted = jasmine.createSpy('duplicateOther');
      component.duplicateOther.subscribe(emitted);

      component.onDuplicate(component.mergedRows[0]);

      expect(emitted).toHaveBeenCalledWith(0);
      expect(component.expandedKey).toBe('Other:1');
    });
  });

  describe('onRemove — the escape hatch', () => {
    it('should still emit for an invalid row and clear the blocked state once confirmed', () => {
      component.otherRows.push(buildOtherRow(''));
      component.expandedKey = 'Other:0';
      component.blockedRowErrors = true;
      const emitted = jasmine.createSpy('removeOther');
      component.removeOther.subscribe(emitted);

      component.onRemove(component.mergedRows[0]);
      confirmDelete();

      expect(emitted).toHaveBeenCalledWith(0);
      expect(component.expandedKey).toBe('');
      expect(component.blockedRowErrors).toBeFalse();
    });
  });

  describe('hasError force-surfacing', () => {
    it('should show a lone required error once blocked, without waiting for a save attempt', () => {
      const row = buildOtherRow('');
      component.submittedInvalid = false;

      // toBeFalsy, not toBeFalse: Utilities.hasError returns undefined on the hidden-required path.
      expect(component.hasError(row.get('OtherDefendant'))).toBeFalsy();

      component.blockedRowErrors = true;

      expect(component.hasError(row.get('OtherDefendant'))).toBeTrue();
    });
  });
});
