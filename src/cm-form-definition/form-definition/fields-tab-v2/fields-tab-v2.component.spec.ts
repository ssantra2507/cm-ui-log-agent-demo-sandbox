import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { NgxSpinnerService } from 'ngx-spinner';
import { BsModalService } from 'ngx-bootstrap/modal';
import { BehaviorSubject, Subject, of } from 'rxjs';

import { FieldsTabV2Component } from './fields-tab-v2.component';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { RdeService } from 'src/cm-services/core/rde.service';

/**
 * These tests pin the parts that would break silently:
 *  1. the save contract — rows are built by the shared service, so the FormArray shape (and the
 *     `Mandatory` control the Required column binds) must be what the legacy tab produced;
 *  2. the in-memory rules — membership, duplicate detection and delete-cascade resolve from the
 *     FormArray, not from rendered rows, so they stay correct outside the grid's virtual window;
 *  3. the grid/form boundary — DevExtreme is a renderer, so `rows` must track the FormArray and a
 *     drag must be translated back into array order.
 *
 * The grid itself is not instantiated (CUSTOM_ELEMENTS_SCHEMA), so these exercise the component's
 * event handlers exactly as DevExtreme would call them.
 */
describe('FieldsTabV2Component', () => {
  let component: FieldsTabV2Component;
  let fixture: ComponentFixture<FieldsTabV2Component>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let addtopRow: Subject<void>;
  let addbottomRow: Subject<void>;
  let addaboveSelectedRow: Subject<void>;
  let tabvalid: BehaviorSubject<boolean>;
  /**
   * `BsModalService.onHide` is how the confirmation modal reports its outcome — the component
   * subscribes to it and only then acts. It must therefore be a Subject the test can emit on: a bare
   * `of()` completes without emitting, so the callback never runs and a delete test would pass
   * vacuously whatever the component did.
   */
  let onHide: Subject<void>;

  /**
   * Stand-in for the row FormGroup that `FieldTabService.populateFieldTable()` builds — only the
   * controls this component reads. Deliberately includes `Mandatory`, since the whole premise of the
   * Required column is that the control already exists on the persisted row.
   */
  interface RowSeed {
    Criteria?: string;
    Active?: boolean;
    Mandatory?: boolean;
    FieldID?: number;
    SystemField?: boolean;
    ResponseType?: string;
    MemberOf?: string;
  }

  const realRow = (values: RowSeed = {}): FormGroup =>
    new FormGroup({
      Criteria: new FormControl(values.Criteria ?? ''),
      Active: new FormControl(values.Active ?? true),
      Mandatory: new FormControl(values.Mandatory ?? false),
      Edited: new FormControl(false),
      FieldID: new FormControl(values.FieldID ?? 1),
      SystemField: new FormControl(values.SystemField ?? false),
      isCustomize: new FormControl(false),
      LocationToStore: new FormControl(''),
      MemberOfDisabled: new FormControl(false),
      ResponseValidation: new FormGroup({
        Name: new FormControl(values.ResponseType ?? ''),
        OID: new FormControl(''),
        Code: new FormControl(''),
      }),
      MemberOf: new FormGroup({
        Name: new FormControl(values.MemberOf ?? ''),
        OID: new FormControl(''),
        Code: new FormControl(''),
      }),
    });

  /** Push seeded rows and bring `rows` / the Member Of cache in step, as a real mutation would. */
  const seedRows = (...seeds: RowSeed[]): FormGroup[] => {
    const built = seeds.map((seed) => realRow(seed));
    built.forEach((row) => component.fieldsTab.push(row));
    // `onActiveChange` is the cheapest public entry point that resyncs both.
    component.onActiveChange(built[0]);
    built[0].get('Edited')?.setValue(false);
    return built;
  };

  beforeEach(async () => {
    onHide = new Subject<void>();
    modalService = jasmine.createSpyObj<BsModalService>('BsModalService', ['show'], {
      onHide: onHide.asObservable() as never,
    });
    addtopRow = new Subject<void>();
    addbottomRow = new Subject<void>();
    addaboveSelectedRow = new Subject<void>();
    tabvalid = new BehaviorSubject<boolean>(false);

    await TestBed.configureTestingModule({
      declarations: [FieldsTabV2Component],
      imports: [ReactiveFormsModule],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
      providers: [
        { provide: BsModalService, useValue: modalService },
        // The shell doesn't bind functionCode; the component resolves it from this route param.
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: new Map([['FunctionCode', 'FD']]) } },
        },
        {
          provide: FieldTabService,
          useValue: {
            populateFieldTable: (rowData: RowSeed) => realRow(rowData ?? {}),
            isRDEForm: () => false,
            modalServiceResposeCheck: () => true,
            fieldDisableCheck: () => false,
            checkRDEDBFormFields: () => false,
            isParentDeactivated: () => false,
            isResponseTypeDisabled: () => false,
            fieldFacilityCheckForRDE: () => false,
            // Backs the row's sympl-quick-menu (rowMenuItemsFor); the real builder is exercised by
            // field-tab.service.spec.ts, so a stub list is enough here.
            setDefaultMenuItems: () => [
              { text: 'Copy & paste row', icon: 'pi si-copy', key: 'CloneRow' },
              { text: 'Customize row', icon: 'pi si-edit', key: 'Customize' },
              { text: 'Delete row', icon: 'pi si-trash-2', key: 'Delete' },
            ],
            tabvalid,
            selectMultiple: new BehaviorSubject<boolean>(false),
          },
        },
        {
          provide: FormDefinitionService,
          useValue: {
            ResponseType: () => of({ FD: [{ DisplayValue: 'TEXT' }], Single: [] }),
            validateMemberOfList: () => ['Tab A'],
            modalWindowConfig: () => ({ ignoreBackdropClick: false }),
            isSelectedMemberOfIsGrid: () => false,
            ReturnMax: (rows: { FieldID?: number }[]) =>
              (rows ?? []).reduce((max, row) => Math.max(max, row?.FieldID ?? 0), 0) + 1,
            addtopRow$: addtopRow.asObservable(),
            addbottomRow$: addbottomRow.asObservable(),
            addaboveSelectedRow$: addaboveSelectedRow.asObservable(),
            // Reads the definition chosen in the "Copy fields from" lookup; tests that care override it.
            getRdeUserFormData: () => of({ Criteria: [] }),
          },
        },
        { provide: RdeService, useValue: { getRDEFormTypeMandatoryFields: () => [] } },
        { provide: NgxSpinnerService, useValue: jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']) },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FieldsTabV2Component);
    component = fixture.componentInstance;
    component.theForm = new FormGroup({ fieldsTab: new FormArray([]) });
    component.displayDeactivatedItems = true;
    // ngOnInit hydrates from IndexedDB; every test drives the FormArray directly instead, so the
    // store read is neutralised rather than mocked out per test.
    spyOn(component, 'getFieldsData').and.stub();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('row shape / save contract', () => {
    it('builds new rows through the shared service so the save payload is unchanged', () => {
      component.addRow();
      const row = component.fieldsTab.at(0);
      // The Required column is only legitimate because Mandatory already exists on the row.
      expect(row.get('Mandatory')).toBeTruthy();
      expect(row.get('Active')).toBeTruthy();
      expect(row.get('ResponseValidation')?.get('Name')).toBeTruthy();
      expect(row.get('MemberOf')?.get('Name')).toBeTruthy();
    });

    it('assigns a non-colliding FieldID to each new row', () => {
      seedRows({ FieldID: 7 });
      component.addRow();
      expect(component.fieldsTab.at(1).get('FieldID')?.value).toBe(8);
    });

    it('does not flag a freshly inserted row as Edited', () => {
      // DevExtreme editors raise onValueChanged for programmatic writes too; without the suppression
      // guard every insert would dirty the row and be sent back to the server as a change.
      component.addRow();
      expect(component.fieldsTab.at(0).get('Edited')?.value).toBeFalse();
    });
  });

  describe('grid data source', () => {
    it('mirrors the FormArray so the grid renders the live controls, not copies', () => {
      const [first] = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
      expect(component.rows.length).toBe(2);
      expect(component.rows[0]).toBe(first);
    });

    it('withholds deactivated rows unless the user opted to show them', () => {
      component.displayDeactivatedItems = false;
      seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'Off', FieldID: 2, Active: false });
      expect(component.rows.length).toBe(1);
      expect(component.rows[0].get('Criteria')?.value).toBe('A');
    });
  });

  describe('empty state', () => {
    it('shows for a definition with no fields', () => {
      // A brand-new definition no longer opens with a pre-inserted blank row, so this is also what a
      // new form looks like — the design asks for the "copy fields from / start fresh" prompt there.
      expect(component.rows.length).toBe(0);
      expect(component.hasNoFields).toBeTrue();
    });

    it('gives way as soon as a field exists', () => {
      seedRows({ Criteria: 'A', FieldID: 1 });
      expect(component.hasNoFields).toBeFalse();
    });

    it('shows when the only fields are deactivated ones the user has hidden', () => {
      // Keyed off the rendered rows rather than the FormArray: the grid is empty even though the
      // definition is not, and a table with a header and nothing under it needs the prompt too.
      component.displayDeactivatedItems = false;
      seedRows({ Criteria: 'Off', FieldID: 1, Active: false });
      expect(component.fieldsTab.length).toBe(1);
      expect(component.hasNoFields).toBeTrue();
    });

    it('adds the first row from its own Add Row action', () => {
      component.addRow();
      expect(component.fieldsTab.length).toBe(1);
      expect(component.hasNoFields).toBeFalse();
    });

  });

  describe('copy fields from another definition', () => {
    let formDefinitionService: FormDefinitionService;

    /** Stand in for the lookup modal, which reports its result by leaving it on the modal instance. */
    const lookupReturning = (selectedData: unknown[]): void => {
      modalService.show.and.returnValue({ content: { selectedData } } as never);
    };

    beforeEach(() => {
      formDefinitionService = TestBed.inject(FormDefinitionService);
    });

    it('opens the focus-definition dictionary', () => {
      // Dictionary 27 is the focus definition dictionary — the same one the focus login screen picks a
      // study from. Asserted by value because a wrong dictionary still opens a working-looking modal.
      lookupReturning([]);
      component.openCopyFieldsLookup();
      const [modalComponent, options] = modalService.show.calls.mostRecent().args as [
        unknown,
        { initialState: { dictionary: string; selectionMode: string } },
      ];
      expect(modalComponent).toBe(DictLookupComponent);
      expect(options.initialState.dictionary).toBe(DictionaryEnum.FocusCriteriaDefn);
      expect(options.initialState.selectionMode).toBe('single');
    });

    it('stays shut in inquiry mode', () => {
      component.isInquiryMode = true;
      component.openCopyFieldsLookup();
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('copies the chosen definition’s fields in as new fields', () => {
      spyOn(formDefinitionService, 'getRdeUserFormData').and.returnValue(
        of({
          Criteria: [
            { Criteria: 'Source A', FieldID: 11, LocationToStore: 'UDF1' },
            { Criteria: 'Source B', FieldID: 12, LocationToStore: 'UDF2' },
          ],
        }) as never,
      );
      lookupReturning([{ OID: 42 }]);

      component.openCopyFieldsLookup();
      onHide.next();

      expect(formDefinitionService.getRdeUserFormData).toHaveBeenCalledWith(42);
      expect(component.fieldsTab.getRawValue().map((row) => row.Criteria)).toEqual(['Source A', 'Source B']);
      // Fresh IDs and no stored location: a copy is a new field, not a second reference to the
      // source definition's storage — the same rule `duplicateRow` follows.
      expect(component.fieldsTab.getRawValue().map((row) => row.LocationToStore)).toEqual(['', '']);
      expect(component.fieldsTab.at(0).get('FieldID')?.value).not.toBe(11);
      expect(component.fieldsTab.at(0).get('FieldID')?.value).not.toBe(
        component.fieldsTab.at(1).get('FieldID')?.value,
      );
      expect(component.hasNoFields).toBeFalse();
    });

    it('repoints a copied member at its copied container, not at the source FieldID', () => {
      // MemberOf.OID holds the container's FieldID, and reissuing the IDs would otherwise leave it
      // pointing into the definition that was copied from.
      spyOn(formDefinitionService, 'getRdeUserFormData').and.returnValue(
        of({
          Criteria: [
            { Criteria: 'Container', FieldID: 11 },
            { Criteria: 'Member', FieldID: 12, MemberOf: { Name: 'Container', OID: 11 } },
          ],
        }) as never,
      );
      lookupReturning([{ OID: 42 }]);

      component.openCopyFieldsLookup();
      onHide.next();

      const containerId = component.fieldsTab.at(0).get('FieldID')?.value;
      expect(component.fieldsTab.at(1).get('MemberOf')?.get('OID')?.value).toBe(containerId);
      expect(component.fieldsTab.at(1).get('MemberOf')?.get('Name')?.value).toBe('Container');
    });

    it('copies nothing when the lookup is dismissed without a selection', () => {
      spyOn(formDefinitionService, 'getRdeUserFormData').and.callThrough();
      lookupReturning([]);

      component.openCopyFieldsLookup();
      onHide.next();

      expect(formDefinitionService.getRdeUserFormData).not.toHaveBeenCalled();
      expect(component.fieldsTab.length).toBe(0);
    });
  });

  describe('reorder', () => {
    it('applies a downward drag to the FormArray, since field order is array order', () => {
      seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 }, { Criteria: 'C', FieldID: 3 });
      component.onReorder({ fromIndex: 0, toIndex: 1 });
      expect(component.fieldsTab.getRawValue().map((row) => row.Criteria)).toEqual(['B', 'A', 'C']);
      expect(component.fieldsTab.dirty).toBeTrue();
    });

    it('applies an upward drag', () => {
      seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 }, { Criteria: 'C', FieldID: 3 });
      component.onReorder({ fromIndex: 2, toIndex: 0 });
      expect(component.fieldsTab.getRawValue().map((row) => row.Criteria)).toEqual(['C', 'A', 'B']);
    });

    it('maps grid positions through the row objects when deactivated rows are hidden', () => {
      component.displayDeactivatedItems = false;
      seedRows(
        { Criteria: 'A', FieldID: 1 },
        { Criteria: 'Hidden', FieldID: 2, Active: false },
        { Criteria: 'C', FieldID: 3 },
      );
      // The grid only knows about A and C, so its indices are 0 and 1 — not 0 and 2.
      component.onReorder({ fromIndex: 1, toIndex: 0 });
      expect(component.fieldsTab.getRawValue().map((row) => row.Criteria)).toEqual(['C', 'A', 'Hidden']);
    });

    it('hands the grid its drag config as one object', () => {
      // Angular blocks `[onReorder]`/`[onDragStart]` property bindings (NG0306), so the handlers can
      // only reach DevExtreme through this object — if it stops being populated, dragging goes dead
      // silently rather than failing to compile.
      component.isInquiryMode = false;
      component.ngOnInit();
      expect(component.rowDragging.allowReordering).toBeTrue();
      expect(component.rowDragging.onReorder).toBe(component.onReorder);
      expect(component.rowDragging.onDragStart).toBe(component.onDragStart);
    });

    it('restricts dragging to the grip glyph', () => {
      // Rows are click-to-edit, so the whole row must not be a drag surface — and the handle selector
      // has to keep matching the class the template puts on the `si-grip-vertical` icon.
      component.isInquiryMode = false;
      component.ngOnInit();
      expect(component.rowDragging.showDragIcons).toBeFalse();
      expect(component.rowDragging.handle).toBe('.fields-tab-v2__drag-handle');
    });

    it('refuses to drag a system field', () => {
      const event = { fromData: realRow({ SystemField: true }), cancel: false };
      component.onDragStart(event);
      expect(event.cancel).toBeTrue();
    });
  });

  describe('duplicate row', () => {
    it('inserts the copy directly beneath the source with a fresh FieldID', () => {
      seedRows({ Criteria: 'Alpha', FieldID: 3 }, { Criteria: 'Beta', FieldID: 4 });
      component.duplicateRow(0);
      expect(component.fieldsTab.length).toBe(3);
      expect(component.fieldsTab.at(1).get('Criteria')?.value).toBe('Alpha Copy');
      expect(component.fieldsTab.at(1).get('FieldID')?.value).toBe(5);
      expect(component.fieldsTab.at(2).get('Criteria')?.value).toBe('Beta');
    });

    it('names the copy after its source, suffixed, so it arrives valid', () => {
      // Without the suffix the copy carried the source's exact name, which failed the uniqueness check on
      // both rows and blocked Save before the user had touched anything.
      seedRows({ Criteria: 'Alpha', FieldID: 1 });
      component.duplicateRow(0);
      expect(component.fieldsTab.at(1).get('Criteria')?.value).toBe('Alpha Copy');
      expect(component.fieldsTab.at(1).get('Criteria')?.errors).toBeNull();
      expect(component.fieldsTab.at(0).get('Criteria')?.errors).toBeNull();
    });

    it('keeps the suffixed name inside the 80 characters Criteria allows', () => {
      // Appending blind would hand back a row that is invalid for a reason the user cannot reach: the
      // editor caps typing at 80, so the overflow could not be deleted.
      seedRows({ Criteria: 'N'.repeat(80), FieldID: 1 });
      component.duplicateRow(0);
      const copied = component.fieldsTab.at(1).get('Criteria');
      expect(copied?.value).toBe(`${'N'.repeat(75)} Copy`);
      expect(copied?.value.length).toBe(80);
      expect(copied?.errors).toBeNull();
    });

    it('clears LocationToStore so the copy is a new field, not a second reference', () => {
      const [source] = seedRows({ Criteria: 'Alpha' });
      source.get('LocationToStore')?.setValue('SOMEWHERE');
      component.duplicateRow(0);
      expect(component.fieldsTab.at(1).get('LocationToStore')?.value).toBe('');
    });

    it('resolves the row from the grid cell rather than a rendered position', () => {
      // The actions cell only has the FormGroup, and the grid may be showing a filtered subset, so
      // the command has to be addressed by FormArray index derived from the row object.
      const [, second] = seedRows({ Criteria: 'Alpha', FieldID: 1 }, { Criteria: 'Beta', FieldID: 2 });
      component.duplicateRow(component.indexOf(second));
      expect(component.fieldsTab.at(2).get('Criteria')?.value).toBe('Beta Copy');
    });

    /*
     * CF-021 — cloning an invalid row turns one failing row into two, and since `Criteria` validates for
     * uniqueness the clone's likeliest defect is the one the clone itself creates.
     */
    it('refuses to clone an invalid row', () => {
      const [source] = seedRows({ Criteria: '' });
      source.get('Criteria')?.setErrors({ required: true });

      component.duplicateRow(0);

      expect(component.fieldsTab.length).toBe(1);
    });

    it('surfaces the source row errors when it refuses, so the refusal is not silent', () => {
      // The inline messages are gated on `touched`. Without markAllAsTouched the user sees the menu item
      // do nothing at all, which is the failure mode this assertion exists to prevent.
      const [source] = seedRows({ Criteria: '' });
      source.get('Criteria')?.setErrors({ required: true });

      component.duplicateRow(0);

      expect(source.get('Criteria')?.touched).toBeTrue();
      expect(component.selectedIndex).toBe(0);
    });

    it('still clones a valid row after an invalid one has been refused', () => {
      const [first, second] = seedRows({ Criteria: '', FieldID: 1 }, { Criteria: 'Beta', FieldID: 2 });
      first.get('Criteria')?.setErrors({ required: true });

      component.duplicateRow(0);
      expect(component.fieldsTab.length).toBe(2);

      component.duplicateRow(component.indexOf(second));
      expect(component.fieldsTab.length).toBe(3);
      expect(component.fieldsTab.at(2).get('Criteria')?.value).toBe('Beta Copy');
    });

    // The shared builder calls this "Copy & paste row"; nothing is put on a clipboard and nothing is
    // pasted, and every other grid in the app calls the same action "Duplicate row".
    it('calls the clone item "Duplicate row" without touching its key or the other items', () => {
      const [row] = seedRows({ Criteria: 'Alpha', FieldID: 1 });
      const items = component.rowMenuItemsFor(row);
      expect(items.find((item) => item.key === 'CloneRow')?.text).toBe('Duplicate row');
      expect(items.map((item) => item.text)).toEqual(['Duplicate row', 'Customize row', 'Delete row']);
    });
  });

  describe('delete row', () => {
    it('removes the row and any rows that are members of it', () => {
      seedRows(
        { Criteria: 'Tab A', FieldID: 1 },
        { Criteria: 'Child 1', FieldID: 2, MemberOf: 'Tab A' },
        { Criteria: 'Unrelated', FieldID: 3 },
      );
      modalService.show.and.returnValue({ content: {} } as never);

      component.deleteRow(0);
      // Nothing may be removed until the user has actually confirmed.
      expect(component.fieldsTab.length).toBe(3);
      onHide.next();

      expect(component.fieldsTab.length).toBe(1);
      expect(component.fieldsTab.at(0).get('Criteria')?.value).toBe('Unrelated');
    });

    it('does not delete a system field', () => {
      seedRows({ Criteria: 'System', SystemField: true });
      component.deleteRow(0);
      expect(component.fieldsTab.length).toBe(1);
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('hides the delete button for a system field', () => {
      expect(component.isRowLocked(realRow({ SystemField: true }))).toBeTrue();
      expect(component.isRowLocked(realRow())).toBeFalse();
    });
  });

  describe('duplicate name detection', () => {
    it('flags a duplicate name against the whole array, including virtualised rows', () => {
      seedRows({ Criteria: 'Alpha', FieldID: 1 }, { Criteria: 'Alpha', FieldID: 2 });
      component.refreshDuplicateNames();
      expect(component.fieldsTab.at(1).get('Criteria')?.errors?.duplicateName).toBeTrue();
    });

    // The legacy tab flags only the row being renamed, which leaves the other half of the clash
    // looking valid and gives the user no way to tell which two names collided.
    it('flags both sides of a clash, not just the row last edited', () => {
      seedRows({ Criteria: 'Alpha', FieldID: 1 }, { Criteria: 'Alpha', FieldID: 2 });
      component.refreshDuplicateNames();
      expect(component.fieldsTab.at(0).get('Criteria')?.errors?.duplicateName).toBeTrue();
      expect(component.fieldsTab.at(1).get('Criteria')?.errors?.duplicateName).toBeTrue();
    });

    it('clears the survivor once the other side is renamed', () => {
      const rows = seedRows({ Criteria: 'Alpha', FieldID: 1 }, { Criteria: 'Alpha', FieldID: 2 });
      component.refreshDuplicateNames();
      rows[1].get('Criteria')?.setValue('Beta');
      component.refreshDuplicateNames();
      expect(component.fieldsTab.at(0).get('Criteria')?.errors?.duplicateName).toBeUndefined();
      expect(component.fieldsTab.at(1).get('Criteria')?.errors?.duplicateName).toBeUndefined();
    });

    it('is case- and whitespace-insensitive', () => {
      seedRows({ Criteria: 'Alpha', FieldID: 1 }, { Criteria: '  alpha ', FieldID: 2 });
      component.refreshDuplicateNames();
      expect(component.fieldsTab.at(1).get('Criteria')?.errors?.duplicateName).toBeTrue();
    });

    // A deactivated field keeps its name behind a `deact - ` prefix; reusing that name is still a
    // clash, and one the save would otherwise be the first thing to reject.
    it('sees through the deactivated-name prefix', () => {
      seedRows({ Criteria: 'deact - Alpha', FieldID: 1 }, { Criteria: 'Alpha', FieldID: 2 });
      component.refreshDuplicateNames();
      expect(component.fieldsTab.at(1).get('Criteria')?.errors?.duplicateName).toBeTrue();
    });

    it('ignores blank names, which `required` already covers', () => {
      seedRows({ Criteria: '', FieldID: 1 }, { Criteria: '', FieldID: 2 });
      component.refreshDuplicateNames();
      expect(component.fieldsTab.at(0).get('Criteria')?.errors?.duplicateName).toBeUndefined();
      expect(component.fieldsTab.at(1).get('Criteria')?.errors?.duplicateName).toBeUndefined();
    });

    it('clears only its own error key when the name becomes unique', () => {
      seedRows({ Criteria: 'Alpha' });
      const control = component.fieldsTab.at(0).get('Criteria');
      control?.setErrors({ duplicateName: true, required: true });
      component.refreshDuplicateNames();
      expect(control?.errors?.duplicateName).toBeUndefined();
      expect(control?.errors?.required).toBeTrue();
    });

    it('reports the tab invalid so the shell blocks Save', () => {
      seedRows({ Criteria: 'Alpha', FieldID: 1 }, { Criteria: 'Alpha', FieldID: 2 });
      component.refreshDuplicateNames();
      expect(component.fieldsTab.status).toBe('INVALID');
    });

    // The shell names these in the "Cannot Save Form" toast, so the user knows which field to fix.
    it('returns the offending names once each, in their first casing', () => {
      seedRows(
        { Criteria: 'Checkbox', FieldID: 1 },
        { Criteria: 'checkbox', FieldID: 2 },
        { Criteria: 'CHECKBOX', FieldID: 3 },
        { Criteria: 'Unique', FieldID: 4 },
      );
      expect(component.refreshDuplicateNames()).toEqual(['Checkbox']);
    });

    it('returns nothing when the definition is clean', () => {
      seedRows({ Criteria: 'Alpha', FieldID: 1 }, { Criteria: 'Beta', FieldID: 2 });
      expect(component.refreshDuplicateNames()).toEqual([]);
    });

    // The row tint is gated on `touched`; a copied or cloned row the user never visited would
    // otherwise fail validation with nothing on screen to show it.
    it('marks the offending rows touched so the failure is visible', () => {
      seedRows({ Criteria: 'Alpha', FieldID: 1 }, { Criteria: 'Alpha', FieldID: 2 });
      component.refreshDuplicateNames();
      expect(component.fieldsTab.at(0).get('Criteria')?.touched).toBeTrue();
      expect(component.fieldsTab.at(1).get('Criteria')?.touched).toBeTrue();
    });

    // One duplicate is clean now (it is named "… Copy"); a second one off the same source is not, and that
    // is the case the scoring still has to catch.
    it('flags the clash a second duplicate of the same row creates', () => {
      seedRows({ Criteria: 'Alpha', ResponseType: 'TEXT', FieldID: 1 });
      component.duplicateRow(0);
      expect(component.fieldsTab.at(1).get('Criteria')?.errors).toBeNull();

      component.duplicateRow(0);

      expect(component.fieldsTab.length).toBe(3);
      expect(component.fieldsTab.at(1).get('Criteria')?.errors?.duplicateName).toBeTrue();
      expect(component.fieldsTab.at(2).get('Criteria')?.errors?.duplicateName).toBeTrue();
      expect(component.fieldsTab.at(0).get('Criteria')?.errors).toBeNull();
    });

    it('flags a name a copied-in field collides with', () => {
      seedRows({ Criteria: 'Alpha', FieldID: 1 });
      component['appendCopiedFields']([{ Criteria: 'Alpha', FieldID: 9 }]);
      expect(component.fieldsTab.length).toBe(2);
      expect(component.fieldsTab.at(1).get('Criteria')?.errors?.duplicateName).toBeTrue();
    });
  });

  describe('row locking', () => {
    it('locks a system field and an inquiry-mode row', () => {
      const system = realRow({ SystemField: true });
      const normal = realRow();
      expect(component.isRowLocked(system)).toBeTrue();
      expect(component.isRowLocked(normal)).toBeFalse();
      component.isInquiryMode = true;
      expect(component.isRowLocked(normal)).toBeTrue();
    });

    it('locks the field name of a system field', () => {
      expect(component.isFieldNameLocked(realRow({ SystemField: true }))).toBeTrue();
      expect(component.isFieldNameLocked(realRow())).toBeFalse();
    });
  });

  /**
   * `isRowActive` is what decides whether a cell renders an editor or plain text — the design's
   * display/edit split. If it ever returned true for everything, the grid would silently go back to
   * being a wall of input boxes, which is exactly the look the redesign moved away from.
   */
  describe('display / edit mode', () => {
    it('activates only the selected row', () => {
      const [a, b] = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });

      component.onSelectionChanged({ selectedRowsData: [b] });

      expect(component.isRowActive(b)).toBeTrue();
      expect(component.isRowActive(a)).toBeFalse();
    });

    it('leaves every row inactive when the selection is cleared', () => {
      const [a, b] = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });

      component.onSelectionChanged({ selectedRowsData: [] });

      // `selectedIndex` is -1 here, which must not be read as "row at index -1" and match something.
      expect(component.isRowActive(a)).toBeFalse();
      expect(component.isRowActive(b)).toBeFalse();
    });

    /**
     * Opening a row's Customizations panel makes that row read-only. Expanding a row also *selects* it,
     * so this is the case that would silently regress: the selection clause alone would keep the
     * editors up and the row would be editable next to a panel editing the same field.
     */
    it('deactivates a row while its config panel is open, even though expanding it selects it', () => {
      const [a, b] = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
      component.onSelectionChanged({ selectedRowsData: [a] });
      component.onRowExpanded({ key: a });

      expect(component.isRowActive(a)).toBeFalse();
      expect(component.isRowReadOnly(a)).toBeTrue();

      // Only the open row: everything else still edits normally.
      component.onSelectionChanged({ selectedRowsData: [b] });
      expect(component.isRowActive(b)).toBeTrue();
      expect(component.isRowReadOnly(b)).toBeFalse();
    });

    it('makes the row editable again once the panel is closed', () => {
      const [a] = seedRows({ Criteria: 'A', FieldID: 1 });
      component.onSelectionChanged({ selectedRowsData: [a] });
      component.onRowExpanded({ key: a });
      component.onRowCollapsed({ key: a });

      expect(component.isRowActive(a)).toBeTrue();
      expect(component.isRowReadOnly(a)).toBeFalse();
    });

    it('refuses to drag the row whose panel is open', () => {
      const [a] = seedRows({ Criteria: 'A', FieldID: 1 });
      component.onRowExpanded({ key: a });

      const event: { fromData: FormGroup; cancel?: boolean } = { fromData: a };
      component.onDragStart(event);

      expect(event.cancel).toBeTrue();
    });

    /**
     * Inquiry mode. Selecting a row is still allowed — it is the grid highlight, and the way into the
     * Customizations panel to read it — so the selection clause alone handed a read-only definition a
     * full set of editors.
     */
    it('activates no row in inquiry mode, even the selected one', () => {
      const [a] = seedRows({ Criteria: 'A', FieldID: 1 });
      component.isInquiryMode = true;

      component.onSelectionChanged({ selectedRowsData: [a] });

      expect(component.isRowActive(a)).toBeFalse();
      expect(component.isRowReadOnly(a)).toBeTrue();
    });

    /**
     * A system field is *not* wholesale inactive: only its name and response type are fixed, and those
     * editors lock themselves. Pinned because gating `isRowActive` on `isRowLocked` — which folds
     * `SystemField` in with inquiry mode — would look like the same fix and quietly strip the editors
     * off every system row.
     */
    it('still activates a selected system field', () => {
      const [system] = seedRows({ Criteria: 'System', FieldID: 1, SystemField: true });

      component.onSelectionChanged({ selectedRowsData: [system] });

      expect(component.isRowActive(system)).toBeTrue();
    });

    it('is false for a row the grid no longer holds', () => {
      expect(component.isRowActive(realRow({ Criteria: 'Detached' }))).toBeFalse();
      expect(component.isRowActive(undefined as never)).toBeFalse();
    });
  });

  /**
   * The shell disables `theForm` once, when the definition is assigned (`setInquiryMode`). These rows
   * are pushed in later, from an IndexedDB callback — and an enabled child un-disables its ancestors —
   * so without re-applying it the whole Fields tab, and `theForm` with it, came back out of read-only.
   * That is what left the Customizations panel's controls live in a read-only definition.
   */
  describe('inquiry mode', () => {
    /** `populateData` is private and IndexedDB-driven; this is the same call it makes at the end. */
    const hydrateInInquiryMode = (): void => {
      component.isInquiryMode = true;
      component['applyInquiryLock']();
    };

    it('disables the hydrated rows even though the shell disabled the form before they existed', () => {
      // Real order: the shell disables the form first, hydration pushes the rows in afterwards.
      component.theForm.disable();
      const [a] = seedRows({ Criteria: 'A', FieldID: 1 });
      // The push itself is what broke it — an enabled child takes its ancestors back out of DISABLED.
      // Re-checked here so this stays a regression test rather than a tautology.
      expect(component.fieldsTab.disabled).toBeFalse();
      expect(component.theForm.disabled).toBeFalse();

      hydrateInInquiryMode();

      expect(component.fieldsTab.disabled).toBeTrue();
      expect(a.disabled).toBeTrue();
      // The Customizations panel binds this same control as its Required checkbox.
      expect(a.get('Mandatory')?.disabled).toBeTrue();
      expect(component.theForm.disabled).toBeTrue();
    });

    it('leaves the rows alone outside inquiry mode', () => {
      const [a] = seedRows({ Criteria: 'A', FieldID: 1 });
      component['applyInquiryLock']();
      expect(a.enabled).toBeTrue();
    });

    it('does not mark rows edited while locking them', () => {
      // `disable()` raises valueChanges on every control by default, which is what `markRowEdited`
      // rides on — a definition opened read-only must not come back looking dirty.
      const [a] = seedRows({ Criteria: 'A', FieldID: 1 });
      hydrateInInquiryMode();
      expect(a.get('Edited')?.value).toBeFalse();
    });

    it('keeps the rows out of the shell’s invalid-tab treatment', () => {
      // A disabled FormArray reports DISABLED, not VALID. `tabvalid` is inverted — true means "there is
      // a problem" — so reporting it would flag a definition the user is only reading.
      seedRows({ Criteria: 'A', FieldID: 1 });
      hydrateInInquiryMode();
      component['publishTabValidity']();
      expect(tabvalid.value).toBeFalse();
    });
  });

  describe('config panel (master detail)', () => {
    it('mirrors the expanded row onto isCustomize and collapses the previous one', () => {
      const [a, b] = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
      component.onRowExpanded({ key: a });
      expect(a.get('isCustomize')?.value).toBeTrue();
      component.onRowExpanded({ key: b });
      expect(a.get('isCustomize')?.value).toBeFalse();
      expect(b.get('isCustomize')?.value).toBeTrue();
    });

    it('clears isCustomize on collapse', () => {
      const [a] = seedRows({ Criteria: 'A' });
      component.onRowExpanded({ key: a });
      component.onRowCollapsed({ key: a });
      expect(a.get('isCustomize')?.value).toBeFalse();
    });

    it('routes the chevron through the grid rather than setting isCustomize itself', () => {
      // The built-in detailExpand column is hidden, so the chevron is the only way in — and grid
      // expansion and `isCustomize` must not be allowed to disagree.
      const [a] = seedRows({ Criteria: 'A' });
      const grid = { collapseAll: jasmine.createSpy('collapseAll'), expandRow: jasmine.createSpy('expandRow') };
      component['grid'] = { instance: grid } as never;

      component.toggleConfig(a);

      expect(grid.collapseAll).toHaveBeenCalled();
      expect(grid.expandRow).toHaveBeenCalledWith(a);
      expect(a.get('isCustomize')?.value).toBeFalse();
    });

    it('does not flag the row as Edited just for expanding it', () => {
      const [a] = seedRows({ Criteria: 'A' });
      component.onRowExpanded({ key: a });
      expect(a.get('Edited')?.value).toBeFalse();
    });

    /**
     * The open row swaps its "..." overflow menu for a close button (`actionsCell`), so which of the two
     * a row shows is `isConfigOpen`'s answer and the button's own handler is the existing toggle.
     */
    it('reports the open row, and only that row, as having its config panel open', () => {
      const [a, b] = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });

      expect(component.isConfigOpen(a)).toBeFalse();
      expect(component.isConfigOpen(b)).toBeFalse();

      component.onRowExpanded({ key: a });

      expect(component.isConfigOpen(a)).toBeTrue();
      expect(component.isConfigOpen(b)).toBeFalse();

      component.onRowCollapsed({ key: a });

      expect(component.isConfigOpen(a)).toBeFalse();
    });

    // The cell template calls it for every rendered row, including while the grid recycles rows.
    it('treats a missing row as closed rather than throwing', () => {
      expect(component.isConfigOpen(null)).toBeFalse();
    });

    it('collapses through the grid when the open row is toggled again', () => {
      // The path the close button takes. Collapsing must not clear `isCustomize` here — `onRowCollapsed`
      // owns that, and doing it in both places would leave the flag off for a collapse the grid refused.
      const [a] = seedRows({ Criteria: 'A' });
      a.get('isCustomize')?.setValue(true);
      const grid = {
        collapseRow: jasmine.createSpy('collapseRow'),
        collapseAll: jasmine.createSpy('collapseAll'),
        expandRow: jasmine.createSpy('expandRow'),
      };
      component['grid'] = { instance: grid } as never;

      component.toggleConfig(a);

      expect(grid.collapseRow).toHaveBeenCalledWith(a);
      expect(grid.expandRow).not.toHaveBeenCalled();
      expect(a.get('isCustomize')?.value).toBeTrue();
    });
  });

  /**
   * Switching pills destroys this component and re-creates it, so everything the tab shows has to come
   * back out of the persisted rows. `isCustomize` is the one piece of view state that rides along with
   * them; grid expansion and selection are DevExtreme's own and have to be replayed.
   */
  describe('pill state restore', () => {
    // Must be installed *after* any call that runs change detection: the real grid is never
    // instantiated (CUSTOM_ELEMENTS_SCHEMA), so a detectChanges re-runs the @ViewChild query and
    // replaces the stub with undefined.
    const stubGrid = () => {
      const grid = {
        collapseAll: jasmine.createSpy('collapseAll'),
        expandRow: jasmine.createSpy('expandRow'),
        selectRows: jasmine.createSpy('selectRows'),
      };
      component['grid'] = { instance: grid } as never;
      return grid;
    };

    it('reopens the Customizations panel the user left open', () => {
      const [, b] = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
      b.get('isCustomize')?.setValue(true);
      const grid = stubGrid();

      component['queueOpenConfigRestore']();

      expect(grid.expandRow).toHaveBeenCalledWith(b);
      expect(grid.selectRows).toHaveBeenCalledWith([b], false);
      // Selection is what "add above selected" and the row highlight both key off.
      expect(component.selectedIndex).toBe(1);
    });

    it('does nothing when no panel was open', () => {
      seedRows({ Criteria: 'A', FieldID: 1 });
      const grid = stubGrid();

      component['queueOpenConfigRestore']();

      expect(grid.expandRow).not.toHaveBeenCalled();
      expect(grid.selectRows).not.toHaveBeenCalled();
    });

    // Hydration is an IndexedDB callback, so it can finish before the grid exists. The restore has to
    // wait rather than be dropped.
    it('defers the restore until the grid is up', () => {
      const [a] = seedRows({ Criteria: 'A', FieldID: 1 });
      a.get('isCustomize')?.setValue(true);

      component['grid'] = undefined as never;
      component['queueOpenConfigRestore']();

      const grid = stubGrid();
      component.ngAfterViewInit();

      expect(grid.expandRow).toHaveBeenCalledWith(a);
    });

    it('restores once, not on every later view pass', () => {
      const [a] = seedRows({ Criteria: 'A', FieldID: 1 });
      a.get('isCustomize')?.setValue(true);
      const grid = stubGrid();

      component['queueOpenConfigRestore']();
      component.ngAfterViewInit();
      component.ngAfterViewInit();

      expect(grid.expandRow).toHaveBeenCalledTimes(1);
    });
  });

  describe('virtualisation', () => {
    it('stays off below the threshold and turns on above it', () => {
      for (let i = 0; i < component.virtualThreshold; i++) {
        component.fieldsTab.push(realRow({ FieldID: i }));
      }
      expect(component.enableVirtualScroll).toBeFalse();
      component.fieldsTab.push(realRow({ FieldID: 999 }));
      expect(component.enableVirtualScroll).toBeTrue();
    });
  });

  describe('response types', () => {
    it('loads the FD list for a non-RDE definition', () => {
      sessionStorage.removeItem('responseType');
      component.functionCode = 'FD' as never;
      component.ngOnInit();
      expect(component.responseTypes.length).toBe(1);
      expect(component.responseTypes[0].DisplayValue).toBe('TEXT');
    });

    it('falls back to the route FunctionCode when the shell does not bind it', () => {
      sessionStorage.removeItem('responseType');
      component.functionCode = undefined as never;
      component.ngOnInit();
      // Without the route fallback this stays empty and the editor is permanently blank.
      expect(component.functionCode).toBe('FD' as never);
      expect(component.responseTypes.length).toBe(1);
    });

    it('restricts a stored single-select row to the single-select list', () => {
      component.singleResponseTypes = [{ DisplayValue: 'SELECT SINGLE' }];
      component.responseTypes = [{ DisplayValue: 'TEXT' }];
      const row = realRow({ ResponseType: 'SELECT SINGLE' });
      row.get('LocationToStore')?.setValue('STORED');
      expect(component.responseTypeOptionsFor(row)).toBe(component.singleResponseTypes);
    });

    it('patches OID and Code back onto ResponseValidation, not just the display name', () => {
      component.responseTypes = [{ DisplayValue: 'TEXT', OID: '12', Code: 'TXT' }];
      const [row] = seedRows({});
      row.get('ResponseValidation')?.get('Name')?.setValue('TEXT');

      component.onResponseTypeChange(row);

      // A Name without its OID/Code is rejected by SetUserFormDefinition.
      expect(row.get('ResponseValidation')?.get('OID')?.value).toBe('12');
      expect(row.get('ResponseValidation')?.get('Code')?.value).toBe('TXT');
      expect(row.get('Edited')?.value).toBeTrue();
    });

    it('leaves the row untouched when the selection matches no known option', () => {
      component.responseTypes = [{ DisplayValue: 'TEXT', OID: '12' }];
      const [row] = seedRows({});
      row.get('ResponseValidation')?.get('Name')?.setValue('NOT A TYPE');

      component.onResponseTypeChange(row);

      expect(row.get('ResponseValidation')?.get('OID')?.value).toBe('');
    });
  });

  describe('toolbar add row button', () => {
    it('appends a blank row at the end', () => {
      seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
      component.addRow();
      expect(component.fieldsTab.length).toBe(3);
      expect(component.fieldsTab.at(2).get('Criteria')?.value).toBe('');
    });
  });

  describe('shell-driven add row', () => {
    beforeEach(() => {
      component.ngOnInit();
      seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
    });

    it('inserts at the top for the shell "add to top" menu item', () => {
      addtopRow.next();
      expect(component.fieldsTab.length).toBe(3);
      expect(component.fieldsTab.at(0).get('Criteria')?.value).toBe('');
      expect(component.fieldsTab.at(1).get('Criteria')?.value).toBe('A');
    });

    it('appends for the shell "add to bottom" menu item', () => {
      addbottomRow.next();
      expect(component.fieldsTab.at(2).get('Criteria')?.value).toBe('');
    });

    it('inserts above the selected row for "add above selected"', () => {
      component.onSelectionChanged({ selectedRowsData: [component.fieldsTab.at(1) as FormGroup] });
      addaboveSelectedRow.next();
      expect(component.fieldsTab.length).toBe(3);
      expect(component.fieldsTab.at(1).get('Criteria')?.value).toBe('');
      expect(component.fieldsTab.at(2).get('Criteria')?.value).toBe('B');
    });
  });

  describe('field rename', () => {
    it('repoints members at the renamed container', () => {
      const [container, child] = seedRows(
        { Criteria: 'Tab A', FieldID: 1, ResponseType: 'TAB' },
        { Criteria: 'Child', FieldID: 2, MemberOf: 'Tab A' },
      );

      component.onFieldNameFocus(container);
      container.get('Criteria')?.setValue('Tab Renamed');
      component.onFieldNameChange(container);

      // Without this the child silently references a container that no longer exists.
      expect(child.get('MemberOf')?.get('Name')?.value).toBe('Tab Renamed');
    });

    it('does not repoint anything when the new name is blank', () => {
      const [container, child] = seedRows(
        { Criteria: 'Tab A', FieldID: 1, ResponseType: 'TAB' },
        { Criteria: 'Child', FieldID: 2, MemberOf: 'Tab A' },
      );

      component.onFieldNameFocus(container);
      container.get('Criteria')?.setValue('');
      component.onFieldNameChange(container);

      expect(child.get('MemberOf')?.get('Name')?.value).toBe('Tab A');
    });
  });

  describe('member of', () => {
    it('binds the container FieldID into MemberOf.OID', () => {
      const [, child] = seedRows(
        { Criteria: 'Tab A', FieldID: 9, ResponseType: 'TAB' },
        { Criteria: 'Child', FieldID: 2 },
      );

      child.get('MemberOf')?.get('Name')?.setValue('Tab A');
      component.onMemberOfChange(child);

      expect(child.get('MemberOf')?.get('OID')?.value).toBe(9);
    });

    it('rejects a circular membership and clears the selection', () => {
      const [, b] = seedRows(
        { Criteria: 'A', FieldID: 1, ResponseType: 'TAB', MemberOf: 'B' },
        { Criteria: 'B', FieldID: 2, ResponseType: 'TAB' },
      );
      modalService.show.and.returnValue({ content: {} } as never);

      b.get('MemberOf')?.get('Name')?.setValue('A');
      component.onMemberOfChange(b);

      expect(modalService.show).toHaveBeenCalled();
      expect(b.get('MemberOf')?.get('Name')?.value).toBe('');
      expect(b.get('MemberOf')?.get('OID')?.value).toBe('');
    });

    it('scopes the option list from the container list, not from its own previous result', () => {
      const [container, child] = seedRows(
        { Criteria: 'Tab A', FieldID: 1, ResponseType: 'TAB' },
        { Criteria: 'Child', FieldID: 2 },
      );
      component.onFieldNameFocus(container);
      component.onFieldNameChange(container);

      const first = component.memberOfOptionsFor(child);
      component.onMemberOfChange(child);

      // Recomputing must not progressively narrow the list.
      expect(component.memberOfOptionsFor(child)).toEqual(first);
      expect(component.memberOfOptionsFor(child)).toEqual(['Tab A']);
    });
  });

  describe('parent shell contract', () => {
    it('exposes updateApply, which clears the per-row edited flags', () => {
      const [row] = seedRows({ Criteria: 'A' });
      row.get('Edited')?.setValue(true);

      component.updateApply();

      expect(row.get('Edited')?.value).toBeFalse();
    });

    it('publishes tab validity so the shell can gate Apply/Save', () => {
      component.ngOnInit();
      seedRows({ Criteria: 'A' });
      component.fieldsTab.at(0).get('Criteria')?.setErrors({ required: true });
      component.addRow();
      expect(tabvalid.value).toBeTrue();
    });
  });
});
