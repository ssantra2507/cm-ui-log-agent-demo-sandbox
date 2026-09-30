import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Subject } from 'rxjs';
import { Table } from 'primeng/table';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { AuthService, CoreService as ApiCoreService, HomeService } from 'projects/cm-midas-api';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { withRowId } from 'src/cm-core/classes/expandable-row';
import { EhExpandableGridComponent } from './eh-expandable-grid.component';

describe('EhExpandableGridComponent', () => {
  let component: EhExpandableGridComponent;
  let fixture: ComponentFixture<EhExpandableGridComponent>;
  let fb: FormBuilder;
  let httpMock: HttpTestingController;
  let modalServiceMock: { show: jasmine.Spy; onHide: Subject<unknown> };
  let modalRefStub: { content: { value?: string }; hide: jasmine.Spy };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        EhExpandableGridComponent,
        ReactiveFormsModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [FormBuilder, HomeService, CoreService, ApiCoreService, AuthService, AuthenticationService],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(EhExpandableGridComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fb = new FormBuilder();
    component.theForm = fb.group({
      Immunizations: fb.array([]),
    });
    component.arrayName = 'Immunizations';
    component.isInquiry = false;
    component.columnCount = 5;
    component.rowBuilder = () => fb.group({ Immunization: [{ OID: 0, Code: '', Name: '' }], Files: fb.array([]) });
    // CmCoreModule imports ngx-bootstrap's ModalModule.forRoot(), which registers its own real
    // BsModalService — assign a mock directly onto the component so confirmDeleteRow's modal-confirm
    // flow (added since these tests were written) actually resolves in a test.
    modalRefStub = { content: {}, hide: jasmine.createSpy('hide') };
    modalServiceMock = { show: jasmine.createSpy('show').and.returnValue(modalRefStub as any), onHide: new Subject() } as any;
    (component as unknown as { modalService: BsModalService }).modalService = modalServiceMock as unknown as BsModalService;
  });

  /** Simulates the user confirming the shared "Delete X?" modal (confirmDeleteRow resolves off
   *  modalService.onHide, reading `confirmed` from the modal ref's own content.value). */
  function confirmDelete(): void {
    modalRefStub.content = { value: 'OK' };
    modalServiceMock.onHide.next(null);
  }

  afterEach(() => {
    httpMock?.match(() => true);
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    // no row starts expanded; the HCM Certification pattern tracks a single transient expanded index
    it('should default expandedRowIndex to -1 (no row expanded)', () => {
      expect(component.expandedRowIndex).toEqual(-1);
    });

    // The redesign added an opt-in chevron-collapsible title header. It must default OFF so the four
    // pre-existing flat-header EH consumers (Injuries, CommunicableExposures, Interviews, StdDxTests)
    // keep rendering exactly as before without passing the new @Input.
    it('should default the collapsible @Input to false (flat header preserved for existing consumers)', () => {
      expect(component.collapsible).toBeFalse();
    });

    // Starts open so the very first render of a collapsible grid still shows its rows — a default of
    // false would present every collapsible grid as empty until the user clicked the chevron.
    it('should default sectionOpen to true so a collapsible grid renders its body on first paint', () => {
      expect(component.sectionOpen).toBeTrue();
    });
  });

  // verifies the collapsible @Input's two template contracts: which header variant renders, and whether
  // the grid body is gated on sectionOpen. The toggle itself is an inline template expression
  // (`sectionOpen = !sectionOpen` on click and keydown.enter), so it is exercised through the DOM.
  describe('collapsible section header', () => {
    /** The collapsible header variant, present only while `collapsible` is true. */
    const collapsibleHeader = (): HTMLElement =>
      fixture.nativeElement.querySelector('header.section-title-collapsible');

    it('should not render the collapsible header when collapsible is false', () => {
      component.collapsible = false;
      fixture.detectChanges();
      expect(collapsibleHeader()).toBeNull();
    });

    it('should render the collapsible header when collapsible is true', () => {
      component.collapsible = true;
      fixture.detectChanges();
      expect(collapsibleHeader()).not.toBeNull();
    });

    it('should close the section when the collapsible header is clicked', () => {
      component.collapsible = true;
      fixture.detectChanges();

      collapsibleHeader().click();

      expect(component.sectionOpen).toBeFalse();
    });

    it('should re-open the section on a second click (toggle, not one-way close)', () => {
      component.collapsible = true;
      fixture.detectChanges();

      collapsibleHeader().click();
      fixture.detectChanges();
      collapsibleHeader().click();

      expect(component.sectionOpen).toBeTrue();
    });

    // Keyboard parity — the header is tabindex=0, so Enter must do what the click does.
    it('should toggle the section on Enter for keyboard users', () => {
      component.collapsible = true;
      fixture.detectChanges();

      collapsibleHeader().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

      expect(component.sectionOpen).toBeFalse();
    });

    it('should hide the grid body while a collapsible section is closed', () => {
      component.collapsible = true;
      component.sectionOpen = false;
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('p-table')).toBeNull();
    });

    it('should show the grid body while a collapsible section is open', () => {
      component.collapsible = true;
      component.sectionOpen = true;
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('p-table')).not.toBeNull();
    });

    // The `!collapsible || sectionOpen` guard: a non-collapsible grid must ignore sectionOpen entirely,
    // otherwise a stray false would blank out the four existing flat-header grids.
    it('should show the grid body for a non-collapsible grid even when sectionOpen is false', () => {
      component.collapsible = false;
      component.sectionOpen = false;
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('p-table')).not.toBeNull();
    });
  });

  // verifies getArray resolves the FormArray named by the arrayName @Input off the parent-owned theForm
  describe('getArray', () => {
    it('should return the FormArray named by arrayName', () => {
      expect(component.getArray()).toBe(component.theForm.get('Immunizations') as any);
    });
  });

  // verifies rowExpand toggles the underlying p-table row and tracks the newly-expanded index, and
  // emits rowExpanded so a tab (e.g. Interviews) can apply a row-level validator on expand
  describe('rowExpand', () => {
    it('should toggle the table row and set expandedRowIndex when the table has rows', () => {
      const toggleRowSpy = jasmine.createSpy('toggleRow');
      component.table = { value: [{}], toggleRow: toggleRowSpy } as any;

      component.rowExpand(0);

      expect(toggleRowSpy).toHaveBeenCalledWith({});
      expect(component.expandedRowIndex).toEqual(0);
    });

    it('should not toggle when the table has no rows (value.length === 0)', () => {
      const toggleRowSpy = jasmine.createSpy('toggleRow');
      component.table = { value: [], toggleRow: toggleRowSpy } as any;

      component.rowExpand(0);

      expect(toggleRowSpy).not.toHaveBeenCalled();
    });

    it('should not toggle when the table ViewChild is not yet resolved', () => {
      component.table = undefined;

      expect(() => component.rowExpand(0)).not.toThrow();
    });

    it('should emit rowExpanded with the given index regardless of whether the table toggled', () => {
      component.table = { value: [], toggleRow: jasmine.createSpy('toggleRow') } as any;
      let emitted: number | null = null;
      component.rowExpanded.subscribe((i: number) => (emitted = i));

      component.rowExpand(2);

      expect(emitted).toEqual(2);
    });

    // index 0 is falsy in JS — expanding the very first row must still work
    it('should correctly expand row index 0 (falsy-index guard)', () => {
      const toggleRowSpy = jasmine.createSpy('toggleRow');
      component.table = { value: [{}, {}], toggleRow: toggleRowSpy } as any;

      component.rowExpand(0);

      expect(component.expandedRowIndex).toEqual(0);
    });
  });

  // verifies expandCb (the bound callback exposed to projected summary templates, e.g. Immunizations'
  // click-to-expand columns) delegates to rowExpand
  describe('expandCb', () => {
    it('should delegate to rowExpand with the given index', () => {
      const rowExpandSpy = spyOn(component, 'rowExpand');

      component.expandCb(3);

      expect(rowExpandSpy).toHaveBeenCalledWith(3);
    });
  });

  // verifies closeRowExpansion toggles the row back closed and resets expandedRowIndex to -1
  describe('closeRowExpansion', () => {
    it('should toggle the table row and reset expandedRowIndex to -1 when the table has rows', () => {
      const toggleRowSpy = jasmine.createSpy('toggleRow');
      component.table = { value: [{}], toggleRow: toggleRowSpy } as any;
      component.expandedRowIndex = 0;

      component.closeRowExpansion(0);

      expect(toggleRowSpy).toHaveBeenCalledWith({});
      expect(component.expandedRowIndex).toEqual(-1);
    });

    it('should not toggle or reset when the table has no rows', () => {
      const toggleRowSpy = jasmine.createSpy('toggleRow');
      component.table = { value: [], toggleRow: toggleRowSpy } as any;
      component.expandedRowIndex = 0;

      component.closeRowExpansion(0);

      expect(toggleRowSpy).not.toHaveBeenCalled();
      expect(component.expandedRowIndex).toEqual(0);
    });
  });

  // verifies isNewRow reads the transient isNew flag stamped on a row by addRow (used to switch the
  // expanded-row header text between "Add X" and "Edit X")
  describe('isNewRow', () => {
    it('should return true for a row flagged isNew', () => {
      const row = component.rowBuilder();
      row.addControl('isNew', fb.control(true));
      component.getArray().push(row);

      expect(component.isNewRow(0)).toBeTrue();
    });

    it('should return false for a row without the isNew flag (existing/loaded row)', () => {
      component.getArray().push(component.rowBuilder());

      expect(component.isNewRow(0)).toBeFalse();
    });

    it('should return false when there is no row at the given index', () => {
      expect(component.isNewRow(0)).toBeFalse();
    });
  });

  // verifies addRow appends a blank row stamped isNew=true, marks the array dirty, and auto-expands
  // the new row for editing (per the spec-review "Add ..." button behavior)
  describe('addRow', () => {
    it('should append a new row stamped with isNew = true', () => {
      component.addRow();

      const row = component.getArray().at(0);
      expect(row.get('isNew').value).toBeTrue();
    });

    it('should mark the array dirty', () => {
      component.addRow();

      expect(component.getArray().dirty).toBeTrue();
    });

    it('should auto-expand the newly-added row asynchronously', (done) => {
      component.table = { value: [{}], toggleRow: jasmine.createSpy('toggleRow') } as any;
      const rowExpandSpy = spyOn(component, 'rowExpand');

      component.addRow();

      setTimeout(() => {
        expect(rowExpandSpy).toHaveBeenCalledWith(0);
        done();
      }, 10);
    });
  });

  // verifies duplicateRow clones in place, re-stamps _rowId (so PrimeNG's dataKey="_rowId" keeps the
  // clone independently expandable — AB#1715142), flags the clone as new, and respects inquiry mode
  describe('duplicateRow', () => {
    beforeEach(() => {
      component.rowBuilder = () =>
        withRowId(fb.group({ Immunization: [{ OID: 0, Code: '', Name: '' }], LotNo: [''], Files: fb.array([]) }));
      component.table = { value: [{}, {}], toggleRow: jasmine.createSpy('toggleRow') } as any;
    });

    it('should insert the clone directly after the source row', () => {
      component.addRow();
      component.getArray().at(0).get('LotNo').setValue('LOT-42');

      component.duplicateRow(0);

      expect(component.getArray().length).toEqual(2);
      expect(component.getArray().at(1).get('LotNo').value).toEqual('LOT-42');
    });

    it('should re-stamp the clone with its own _rowId so it does not expand with its source', () => {
      component.addRow();

      component.duplicateRow(0);

      const rowId = (index: number): number =>
        (component.getArray().at(index) as unknown as { _rowId: number })._rowId;
      expect(rowId(1)).toBeDefined();
      expect(rowId(1)).not.toEqual(rowId(0));
    });

    it('should flag the clone as a new row', () => {
      component.addRow();

      component.duplicateRow(0);

      expect(component.getArray().at(1).get('isNew').value).toBeTrue();
    });

    it('should mark the array dirty', () => {
      component.addRow();
      component.getArray().markAsPristine();

      component.duplicateRow(0);

      expect(component.getArray().dirty).toBeTrue();
    });

    it('should auto-expand the clone for editing', (done) => {
      component.addRow();
      const rowExpandSpy = spyOn(component, 'rowExpand');

      component.duplicateRow(0);

      setTimeout(() => {
        expect(rowExpandSpy).toHaveBeenCalledWith(1);
        done();
      }, 10);
    });

    it('should refuse to duplicate in inquiry mode', () => {
      component.addRow();
      component.isInquiry = true;

      component.duplicateRow(0);

      expect(component.getArray().length).toEqual(1);
    });
  });

  // verifies removeRow deletes the row at the given index (including index 0), marks the array dirty,
  // and clears expandedRowIndex if the removed row was the one currently expanded
  describe('removeRow', () => {
    it('should remove the row at the given index once the delete is confirmed', () => {
      component.addRow();
      component.addRow();

      component.removeRow(1);
      confirmDelete();

      expect(component.getArray().length).toEqual(1);
    });

    it('should remove index 0 correctly (falsy-index guard)', () => {
      component.addRow();

      component.removeRow(0);
      confirmDelete();

      expect(component.getArray().length).toEqual(0);
    });

    it('should mark the array dirty', () => {
      component.addRow();

      component.removeRow(0);
      confirmDelete();

      expect(component.getArray().dirty).toBeTrue();
    });

    it('should reset expandedRowIndex to -1 when removing the currently-expanded row', () => {
      component.addRow();
      component.expandedRowIndex = 0;

      component.removeRow(0);
      confirmDelete();

      expect(component.expandedRowIndex).toEqual(-1);
    });

    it('should leave expandedRowIndex untouched when removing a row that is not the expanded one', () => {
      component.addRow();
      component.addRow();
      component.expandedRowIndex = 1;

      component.removeRow(0);
      confirmDelete();

      expect(component.expandedRowIndex).toEqual(1);
    });
  });

  // verifies expandedColspan (the expanded-row/empty-row colspan) accounts for Files and Actions on
  // top of the caller's own columnCount, each toggled independently by hideFiles / isInquiry
  describe('expandedColspan', () => {
    it('should add 1 for Files and 1 for Actions by default', () => {
      expect(component.expandedColspan).toEqual(component.columnCount + 2);
    });

    it('should drop the Files column when hideFiles is set', () => {
      component.hideFiles = true;

      expect(component.expandedColspan).toEqual(component.columnCount + 1);
    });

    it('should drop the Actions column in inquiry mode', () => {
      component.isInquiry = true;

      expect(component.expandedColspan).toEqual(component.columnCount + 1);
    });

    it('should drop both Files and Actions when hideFiles and isInquiry are both set', () => {
      component.hideFiles = true;
      component.isInquiry = true;

      expect(component.expandedColspan).toEqual(component.columnCount);
    });
  });

  // verifies countRowFiles reports the file count for a specific row's own Files FormArray (each
  // expandable-grid row owns an independent Files array, unlike the episode-level header attachments)
  describe('countRowFiles', () => {
    it('should return the file count for the row at the given index', () => {
      component.getArray().push(component.rowBuilder());
      const row = component.getArray().at(0);
      (row.get('Files') as any).push(fb.control({ File: { OID: 5, Name: 'test.pdf', Code: '' } }));

      expect(component.countRowFiles(0)).toEqual(1);
    });

    it('should return 0 when there is no row at the given index', () => {
      expect(component.countRowFiles(0)).toEqual(0);
    });
  });

  // verifies attachRowFiles opens the shared attach-files modal scoped to the given row's own Files array
  describe('attachRowFiles', () => {
    it('should call AttachFile with the target row when a row exists at the index', () => {
      component.getArray().push(component.rowBuilder());
      const attachFileSpy = spyOn(component, 'AttachFile');

      component.attachRowFiles(0);

      expect(attachFileSpy).toHaveBeenCalled();
      expect(attachFileSpy.calls.mostRecent().args[0]).toBe(component.getArray().at(0));
    });

    it('should not call AttachFile when there is no row at the given index', () => {
      const attachFileSpy = spyOn(component, 'AttachFile');

      component.attachRowFiles(0);

      expect(attachFileSpy).not.toHaveBeenCalled();
    });
  });

  // verifies onRowMenuSelected (the sympl-quick-menu callback) dispatches to duplicateRow/removeRow
  // by key, and ignores any key it doesn't recognize
  describe('onRowMenuSelected', () => {
    it('should call duplicateRow for the Duplicate key', () => {
      const duplicateRowSpy = spyOn(component, 'duplicateRow');

      component.onRowMenuSelected('Duplicate', 2);

      expect(duplicateRowSpy).toHaveBeenCalledWith(2);
    });

    it('should call removeRow for the Delete key', () => {
      const removeRowSpy = spyOn(component, 'removeRow');

      component.onRowMenuSelected('Delete', 1);

      expect(removeRowSpy).toHaveBeenCalledWith(1);
    });

    it('should no-op for an unrecognized key', () => {
      const duplicateRowSpy = spyOn(component, 'duplicateRow');
      const removeRowSpy = spyOn(component, 'removeRow');

      expect(() => component.onRowMenuSelected('SomethingElse', 0)).not.toThrow();
      expect(duplicateRowSpy).not.toHaveBeenCalled();
      expect(removeRowSpy).not.toHaveBeenCalled();
    });
  });

  // verifies expandedRow resolves the row FormGroup at expandedRowIndex, and is null when nothing is open
  describe('expandedRow', () => {
    it('should return null when no row is expanded', () => {
      expect(component.expandedRow).toBeNull();
    });

    it('should return the FormGroup at expandedRowIndex when a row is expanded', () => {
      component.addRow();
      component.expandedRowIndex = 0;

      expect(component.expandedRow).toBe(component.getArray().at(0) as any);
    });
  });

  // verifies expandedRowInvalid mirrors the open row's own validity (false when nothing is open)
  describe('expandedRowInvalid', () => {
    it('should be false when no row is expanded', () => {
      expect(component.expandedRowInvalid).toBeFalse();
    });

    it('should be true when the expanded row is invalid', () => {
      const row = fb.group({ Immunization: ['', Validators.required], Files: fb.array([]) });
      component.getArray().push(row);
      component.expandedRowIndex = 0;

      expect(component.expandedRowInvalid).toBeTrue();
    });

    it('should be false when the expanded row is valid', () => {
      const row = fb.group({ Immunization: ['BCG', Validators.required], Files: fb.array([]) });
      component.getArray().push(row);
      component.expandedRowIndex = 0;

      expect(component.expandedRowInvalid).toBeFalse();
    });
  });

  // verifies hiddenInvalidRowMessage delegates to the shared grid-messages helper with this grid's entityLabel
  describe('hiddenInvalidRowMessage', () => {
    it('should include the entityLabel in the hint text', () => {
      component.entityLabel = 'Immunization';

      expect(component.hiddenInvalidRowMessage).toContain('Immunization');
    });
  });

  // verifies expandFirstInvalidRow re-surfaces a hidden invalid row on tab arrival, and is a safe no-op
  // otherwise (clean grid, or a row already mid-edit)
  describe('expandFirstInvalidRow', () => {
    beforeEach(() => {
      component.table = { value: [{}, {}], toggleRow: jasmine.createSpy('toggleRow') } as unknown as Table;
    });

    it('should do nothing when the grid has no hidden invalid row', () => {
      const rowExpandSpy = spyOn(component, 'rowExpand');

      component.expandFirstInvalidRow();

      expect(rowExpandSpy).not.toHaveBeenCalled();
    });

    it('should do nothing when an invalid row exists but one is already expanded', () => {
      const row = fb.group({ Immunization: ['', Validators.required], Files: fb.array([]) });
      component.getArray().push(row);
      component.expandedRowIndex = 0;
      const rowExpandSpy = spyOn(component, 'rowExpand');

      component.expandFirstInvalidRow();

      expect(rowExpandSpy).not.toHaveBeenCalled();
    });

    it('should expand the first invalid row when the grid has a hidden invalid row', () => {
      const validRow = fb.group({ Immunization: ['BCG', Validators.required], Files: fb.array([]) });
      const invalidRow = fb.group({ Immunization: ['', Validators.required], Files: fb.array([]) });
      component.getArray().push(validRow);
      component.getArray().push(invalidRow);
      const rowExpandSpy = spyOn(component, 'rowExpand');

      component.expandFirstInvalidRow();

      expect(rowExpandSpy).toHaveBeenCalledWith(1);
    });
  });

  // verifies ngOnChanges reacts to tabIsSelected transitioning to true (a pill-navigation arrival),
  // but ignores the initial binding so a fresh page load never auto-expands an invalid row
  describe('ngOnChanges (tabIsSelected)', () => {
    it('should call expandFirstInvalidRow when tabIsSelected becomes true on a later change', () => {
      const expandFirstInvalidRowSpy = spyOn(component, 'expandFirstInvalidRow');

      component.ngOnChanges({
        tabIsSelected: { previousValue: false, currentValue: true, firstChange: false, isFirstChange: () => false },
      });

      expect(expandFirstInvalidRowSpy).toHaveBeenCalled();
    });

    it('should not call expandFirstInvalidRow on the first change (initial binding)', () => {
      const expandFirstInvalidRowSpy = spyOn(component, 'expandFirstInvalidRow');

      component.ngOnChanges({
        tabIsSelected: { previousValue: undefined, currentValue: true, firstChange: true, isFirstChange: () => true },
      });

      expect(expandFirstInvalidRowSpy).not.toHaveBeenCalled();
    });

    it('should not call expandFirstInvalidRow when tabIsSelected becomes false', () => {
      const expandFirstInvalidRowSpy = spyOn(component, 'expandFirstInvalidRow');

      component.ngOnChanges({
        tabIsSelected: { previousValue: true, currentValue: false, firstChange: false, isFirstChange: () => false },
      });

      expect(expandFirstInvalidRowSpy).not.toHaveBeenCalled();
    });

    it('should not throw when a change unrelated to tabIsSelected fires', () => {
      expect(() =>
        component.ngOnChanges({
          columnCount: { previousValue: 5, currentValue: 6, firstChange: false, isFirstChange: () => false },
        })
      ).not.toThrow();
    });
  });

  // verifies the invalid-row containment contract: an invalid open row can be neither collapsed nor
  // swapped away from, and no fresh row can be stacked on top of it. Delete stays the escape hatch.
  describe('invalid-row containment', () => {
    let modalShowSpy: jasmine.Spy;

    /** Row with a mandatory control, so a blank value makes it invalid immediately (the real Interviews
     *  shape, where `personInterviewedRequired()` fires on a fresh row). */
    function pushInvalidRow(): void {
      const row = fb.group({ Immunization: ['', Validators.required], Files: fb.array([]) });
      component.getArray().push(row);
    }

    function pushValidRow(): void {
      const row = fb.group({ Immunization: ['BCG', Validators.required], Files: fb.array([]) });
      component.getArray().push(row);
    }

    beforeEach(() => {
      // modalService.show is already a jasmine spy (assigned in the outer beforeEach) — re-spying it
      // would throw "already spied upon", so just reference/reset the existing spy.
      modalShowSpy = modalServiceMock.show;
      modalShowSpy.calls.reset();
      component.table = { value: [{}, {}], toggleRow: jasmine.createSpy('toggleRow') } as unknown as Table;
    });

    it('should report gridInvalid when any row is invalid, even a collapsed one', () => {
      pushValidRow();
      pushInvalidRow();

      expect(component.gridInvalid).toBeTrue();
    });

    it('should report hasHiddenInvalidRow only while nothing is open', () => {
      pushInvalidRow();

      expect(component.hasHiddenInvalidRow).toBeTrue();

      component.expandedRowIndex = 0;

      expect(component.hasHiddenInvalidRow).toBeFalse();
    });

    it('should refuse addRow while any row is invalid (the push must not happen)', () => {
      pushInvalidRow();

      component.addRow();

      expect(component.getArray().length).toEqual(1);
    });

    it('should refuse addRow in inquiry mode', () => {
      component.isInquiry = true;

      component.addRow();

      expect(component.getArray().length).toEqual(0);
    });

    it('should refuse to close an invalid open row and raise the shared modal', () => {
      pushInvalidRow();
      component.expandedRowIndex = 0;

      component.closeRowExpansion(0);

      expect(component.expandedRowIndex).toEqual(0);
      expect(modalShowSpy).toHaveBeenCalledTimes(1);
      expect(component.blockedRowErrors).toBeTrue();
    });

    it('should mirror blockedRowErrors onto the host tab via blockedRowErrorsChange', () => {
      const emitted = jasmine.createSpy('blockedRowErrorsChange');
      component.blockedRowErrorsChange.subscribe(emitted);
      pushInvalidRow();
      component.expandedRowIndex = 0;

      component.closeRowExpansion(0);

      expect(emitted).toHaveBeenCalledWith(true);
    });

    it('should close a valid open row and clear the blocked state', () => {
      pushValidRow();
      component.expandedRowIndex = 0;
      component.blockedRowErrors = true;

      component.closeRowExpansion(0);

      expect(component.expandedRowIndex).toEqual(-1);
      expect(component.blockedRowErrors).toBeFalse();
    });

    it('should refuse a swap to a DIFFERENT row and not emit rowExpanded', () => {
      pushInvalidRow();
      pushValidRow();
      component.expandedRowIndex = 0;
      const emitted = jasmine.createSpy('rowExpanded');
      component.rowExpanded.subscribe(emitted);

      component.rowExpand(1);

      expect(component.expandedRowIndex).toEqual(0);
      expect(emitted).not.toHaveBeenCalled();
      expect(modalShowSpy).toHaveBeenCalledTimes(1);
    });

    it('should allow re-expanding the SAME invalid row, so the offender stays reachable', () => {
      pushInvalidRow();
      component.expandedRowIndex = 0;
      const emitted = jasmine.createSpy('rowExpanded');
      component.rowExpanded.subscribe(emitted);

      component.rowExpand(0);

      expect(emitted).toHaveBeenCalledWith(0);
      expect(modalShowSpy).not.toHaveBeenCalled();
    });

    it('should allow expanding a collapsed invalid row when nothing is open', () => {
      pushInvalidRow();

      component.rowExpand(0);

      expect(component.expandedRowIndex).toEqual(0);
      expect(modalShowSpy).not.toHaveBeenCalled();
    });

    it('should still remove an invalid row — Delete is never gated', () => {
      pushInvalidRow();
      component.expandedRowIndex = 0;
      component.blockedRowErrors = true;

      component.removeRow(0);
      confirmDelete();

      expect(component.getArray().length).toEqual(0);
      expect(component.blockedRowErrors).toBeFalse();
    });
  });
});
