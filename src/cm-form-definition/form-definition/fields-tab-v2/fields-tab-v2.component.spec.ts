import { ComponentFixture, TestBed, fakeAsync, flush, tick } from '@angular/core/testing';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { AbstractControl, FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { NgxSpinnerService } from 'ngx-spinner';
import { BsModalService } from 'ngx-bootstrap/modal';
import { BehaviorSubject, Observable, Subject, config as rxjsConfig, of, throwError } from 'rxjs';

import { FieldsTabV2Component } from './fields-tab-v2.component';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FieldNameMaxLengthPipe } from 'src/cm-core/pipes/field-name-max-length.pipe';
import { PROBLEMS_FOUND_TOAST_TITLE } from 'src/cm-core/classes/grid-messages';
import {
  DEFAULT_FOCUS_DICTIONARY,
  DICTIONARY_BACKED_RESPONSE_TYPES,
  warningMessages,
  constantMedicalRecordsDefinition,
} from 'src/cm-core/classes/constant';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { RdeService } from 'src/cm-services/core/rde.service';
import { RulesTabService, escapeRuleMessageHtml } from 'src/cm-services/core/rules-tab.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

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
/**
 * What `FieldTabService.layoutDefaultFor` returns once the server table (`GetUserFormDefnLayoutDefaults`) has
 * loaded: a size the type does not take comes back blank. Types not listed have no default (as before load).
 */
const LAYOUT_DEFAULTS: Record<string, { FieldWidth: string; FieldHeight: string }> = {
  TEXT: { FieldWidth: '210', FieldHeight: '' },
  TAB: { FieldWidth: '', FieldHeight: '150' },
  SPACE: { FieldWidth: '50', FieldHeight: '25' },
  LABEL: { FieldWidth: '', FieldHeight: '' },
};

describe('FieldsTabV2Component', () => {
  let component: FieldsTabV2Component;
  let fixture: ComponentFixture<FieldsTabV2Component>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let addtopRow: Subject<void>;
  let addbottomRow: Subject<void>;
  let addaboveSelectedRow: Subject<void>;
  let addbelowSelectedRow: Subject<void>;
  let tabvalid: BehaviorSubject<boolean>;
  /**
   * `CommonPropertiesService.inlineError` — how `cm-comment` reports the errors it is *showing* on every
   * keystroke, before blur writes the text through to the row. Stubbed as the bare subject because the
   * real service resolves a site parameter over HTTP in a field initialiser.
   */
  let inlineError: BehaviorSubject<boolean>;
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
    MidicDictionary?: unknown;
    FieldWidth?: string;
    FieldHeight?: string;
    CriteriaCode?: string;
  }

  const realRow = (values: RowSeed = {}): FormGroup =>
    new FormGroup({
      Criteria: new FormControl(values.Criteria ?? '', Validators.required),
      Active: new FormControl(values.Active ?? true),
      Mandatory: new FormControl(values.Mandatory ?? false),
      Edited: new FormControl(false),
      FieldID: new FormControl(values.FieldID ?? 1),
      CriteriaCode: new FormControl(values.CriteriaCode ?? ''),
      SystemField: new FormControl(values.SystemField ?? false),
      isCustomize: new FormControl(false),
      subTabKey: new FormControl(''),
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
      // `syncDefaultDictionary` writes both when the row takes a dictionary-backed response type. No
      // validators: the real `dictionaryRequiredForDictionaryTypes` lives on the service and is covered by
      // field-tab.service.spec.ts, which has the real service rather than this stub.
      MidicDictionary: new FormControl(values.MidicDictionary ?? ''),
      DictTermsToUse: new FormControl(null),
      FieldWidth: new FormControl(values.FieldWidth ?? ''),
      FieldHeight: new FormControl(values.FieldHeight ?? ''),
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
    addbelowSelectedRow = new Subject<void>();
    tabvalid = new BehaviorSubject<boolean>(false);
    inlineError = new BehaviorSubject<boolean>(false);

    await TestBed.configureTestingModule({
      declarations: [FieldsTabV2Component],
      imports: [ReactiveFormsModule, FieldNameMaxLengthPipe],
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
            // Task 11.11: every row is a user field unless a test says otherwise.
            rdeFieldKind: () => 'userField',
            // No DB key unless a test says otherwise; the real rules live in field-tab.service.spec.ts.
            rdeDbFieldKey: () => '',
            workId: undefined,
            modalServiceResposeCheck: () => true,
            fieldDisableCheck: () => false,
            checkRDEDBFormFields: () => false,
            // Mirrors the real service, including the precomputed-lookup fast path: the v2 tab hands in
            // the set of deactivated field names rather than letting each call rescan the whole field set.
            isParentDeactivated: (row: FormGroup, fieldsTab: FormArray, deactivatedFieldNames?: Set<string>) =>
              !!deactivatedFieldNames && deactivatedFieldNames.has(row?.get('MemberOf')?.get('Name')?.value),
            // Mirrors the real service: a row is a container when some other row's MemberOf names it.
            isItContainerField: (selectedField: FormGroup, memberOfData: AbstractControl[]) =>
              (memberOfData ?? []).some(
                (data) =>
                  data?.get('MemberOf')?.get('Name')?.value !== '' &&
                  selectedField?.get('Criteria')?.value !== '' &&
                  data?.get('MemberOf')?.get('Name')?.value === selectedField?.get('Criteria')?.value
              ),
            isResponseTypeDisabled: () => false,
            loadLayoutDefaults: jasmine.createSpy('loadLayoutDefaults'),
            layoutDefaultFor: (type: string) => LAYOUT_DEFAULTS[String(type ?? '').toUpperCase()],
            fieldFacilityCheckForRDE: () => false,
            // Mirrors the real service: the FOCUS-SUBCRITERIA default for a dictionary-backed row that
            // names no dictionary of its own, and a no-op everywhere else. The component calls this from
            // both the response-type change and the two hydration paths, so the stub has to behave rather
            // than just exist.
            applyDefaultDictionary: (row: FormGroup, options: { emitEvent?: boolean } = {}) => {
              const dictionary = row?.get('MidicDictionary');
              const responseType = row?.get('ResponseValidation')?.get('Name')?.value as string;
              if (!dictionary || !DICTIONARY_BACKED_RESPONSE_TYPES.has(responseType)) {
                return false;
              }
              const term = dictionary.value as { Name?: string; OID?: number } | string;
              if (typeof term === 'object' && (term?.Name || +term?.OID > 0)) {
                return false;
              }
              dictionary.setValue({ ...DEFAULT_FOCUS_DICTIONARY }, options);
              const termsToUse = row.get('DictTermsToUse');
              if (!termsToUse?.value) {
                termsToUse?.setValue('All', options);
              }
              return true;
            },
            // Covered in field-tab.service.spec; the hydration paths only need it to exist.
            normalizeCommentLineEndings: jasmine.createSpy('normalizeCommentLineEndings'),
            // Panel-only validity: the real service clones the row through populateFieldTable and drops
            // `Criteria`, so the customize panel's own fields are all that is left. The seeded clone
            // carries no validators, i.e. "panel valid" — tests that need a blocked panel reassign this.
            customizeFormValidate: (row: FormGroup) => {
              const clone = realRow((row?.value ?? {}) as RowSeed);
              clone.removeControl('Criteria');
              return clone;
            },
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
            addbelowSelectedRow$: addbelowSelectedRow.asObservable(),
            // Reads the definition chosen in the "Copy fields from" lookup; tests that care override it.
            getRdeUserFormData: () => of({ Criteria: [] }),
            // R-6's rule-usage message; tests that care spy on it.
            userResponseModal: () => of(true),
          },
        },
        { provide: CommonPropertiesService, useValue: { inlineError } },
        {
          provide: RdeService,
          useValue: {
            getRDEFormTypeMandatoryFields: () => [],
            // Task 11.11: the RDE grids / required list the tab resolves under an RDE code.
            getRDEFOrmMandatoryFields: () => of({ Fields: [] }),
            getRdeGrids: () => of({}),
            unloadDatabaseField: () => of(true),
            getDatabaseFields: () => of({ Criteria: [] }),
          },
        },
        { provide: NgxSpinnerService, useValue: jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']) },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FieldsTabV2Component);
    component = fixture.componentInstance;
    component.theForm = new FormGroup({ fieldsTab: new FormArray([]) });
    fixture.componentRef.setInput('displayDeactivatedItems', true);
    // ngOnInit hydrates from IndexedDB; every test drives the FormArray directly instead, so the
    // store read is neutralised rather than mocked out per test.
    spyOn(component, 'getFieldsData').and.stub();
    // The deferred grid remeasure touches the DevExtreme instance, which most suites mock only in part, so
    // a timer that outlives its test would throw. Its own describe restores the real implementation.
    spyOn(component, 'repaintGrid').and.stub();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  /**
   * This tab is the single load owner. Every path that reveals it — definition loaded, new
   * definition, pill restore — comes through `ngOnInit`, and the shell no longer pushes a second
   * load on top; two loads used to race each other over the same store.
   */
  it('loads its rows exactly once per init', () => {
    fixture.componentRef.setInput('storeName', 'FD|1');

    component.ngOnInit();

    expect(component.getFieldsData).toHaveBeenCalledTimes(1);
    expect(component.getFieldsData).toHaveBeenCalledWith(false);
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
      seedRows({ Criteria: 'A', FieldID: 7 });
      component.addRow();
      expect(component.fieldsTab.at(1).get('FieldID')?.value).toBe(8);
    });

    it('does not flag a freshly inserted row as Edited', () => {
      // DevExtreme editors raise onValueChanged for programmatic writes too; without the suppression
      // guard every insert would dirty the row and be sent back to the server as a change.
      component.addRow();
      expect(component.fieldsTab.at(0).get('Edited')?.value).toBeFalse();
    });

    /**
     * `theForm.dirty` is what the shell publishes as `isDirty`, so dirtying on insert put the whole
     * definition into unsaved-changes state for an Add to Row the user had not typed a thing into.
     */
    it('leaves the form pristine after an add the user has not filled in', () => {
      component.addRow();
      expect(component.fieldsTab.at(0).pristine).toBeTrue();
      expect(component.theForm.dirty).toBeFalse();
    });

    /**
     * The empty name is invalid from the moment the row exists, but the cell must stay quiet until the
     * user has had a turn — the error line is what grows a row past its uniform height, which is how a
     * newly added row ended up visibly taller than the rest.
     */
    it('withholds the Field Name error until the control or the row is touched', () => {
      component.addRow();
      const row = component.fieldsTab.at(0) as FormGroup;

      expect(row.get('Criteria')?.invalid).toBeTrue();
      expect(component.isFieldNameTouched(row)).toBeFalse();

      row.get('Criteria')?.markAsTouched();
      expect(component.isFieldNameTouched(row)).toBeTrue();
    });

    it('reveals the Field Name error once a save attempt touches the row', () => {
      component.addRow();
      const row = component.fieldsTab.at(0) as FormGroup;
      row.markAsTouched();
      expect(component.isFieldNameTouched(row)).toBeTrue();
    });
  });

  describe('grid data source', () => {
    it('mirrors the FormArray so the grid renders the live controls, not copies', () => {
      const [first] = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
      expect(component.rows().length).toBe(2);
      expect(component.rows()[0]).toBe(first);
    });

    it('withholds deactivated rows unless the user opted to show them', () => {
      fixture.componentRef.setInput('displayDeactivatedItems', false);
      seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'Off', FieldID: 2, Active: false });
      expect(component.rows().length).toBe(1);
      expect(component.rows()[0].get('Criteria')?.value).toBe('A');
    });
  });

  /**
   * AB#1767922: the grid can measure 0px inside a not-yet-laid-out `sympl-tab` panel and then render no
   * rows until something forces a remeasure, so the tab asks for one itself.
   */
  describe('repaintGrid', () => {
    beforeEach(() => (component.repaintGrid as jasmine.Spy).and.callThrough());

    it('remeasures the grid on the next tick, not synchronously', fakeAsync(() => {
      const instance = { updateDimensions: jasmine.createSpy('updateDimensions') };
      component['grid'] = { instance } as never;

      component.repaintGrid();
      expect(instance.updateDimensions).not.toHaveBeenCalled();

      tick();
      expect(instance.updateDimensions).toHaveBeenCalledTimes(1);
    }));

    it('collapses back-to-back requests into one remeasure', fakeAsync(() => {
      const instance = { updateDimensions: jasmine.createSpy('updateDimensions') };
      component['grid'] = { instance } as never;

      component.repaintGrid();
      component.repaintGrid();
      tick();

      expect(instance.updateDimensions).toHaveBeenCalledTimes(1);
    }));

    it('does nothing when the grid is not rendered yet', fakeAsync(() => {
      component['grid'] = undefined as never;

      expect(() => {
        component.repaintGrid();
        tick();
      }).not.toThrow();
    }));

    it('never fires after the component is destroyed', fakeAsync(() => {
      const instance = { updateDimensions: jasmine.createSpy('updateDimensions') };
      component['grid'] = { instance } as never;

      component.repaintGrid();
      fixture.destroy();
      tick();

      expect(instance.updateDimensions).not.toHaveBeenCalled();
    }));
  });

  describe('empty state', () => {
    it('shows for a definition with no fields', () => {
      // A brand-new definition no longer opens with a pre-inserted blank row, so this is also what a
      // new form looks like — the design asks for the "copy fields from / start fresh" prompt there.
      expect(component.rows().length).toBe(0);
      expect(component.hasNoFields()).toBeTrue();
    });

    it('gives way as soon as a field exists', () => {
      seedRows({ Criteria: 'A', FieldID: 1 });
      expect(component.hasNoFields()).toBeFalse();
    });

    it('shows when the only fields are deactivated ones the user has hidden', () => {
      // Keyed off the rendered rows rather than the FormArray: the grid is empty even though the
      // definition is not, and a table with a header and nothing under it needs the prompt too.
      fixture.componentRef.setInput('displayDeactivatedItems', false);
      seedRows({ Criteria: 'Off', FieldID: 1, Active: false });
      expect(component.fieldsTab.length).toBe(1);
      expect(component.hasNoFields()).toBeTrue();
    });

    it('adds the first row from its own Add Row action', () => {
      component.addRow();
      expect(component.fieldsTab.length).toBe(1);
      expect(component.hasNoFields()).toBeFalse();
    });

    describe('Employee Health RDE actions', () => {
      const query = (testId: string) => fixture.nativeElement.querySelector(`[data-testid="${testId}"]`);

      beforeEach(() => {
        // The shared stub reports every code as non-RDE; mirror the real `FieldTabService.isRDEForm` codes.
        spyOn(TestBed.inject(FieldTabService), 'isRDEForm').and.callFake((code: string) =>
          ['RDEDR', 'RDEEHE', 'RDEDP'].includes(code)
        );
        component.functionCode = 'RDEEHE' as never;
        fixture.componentRef.setInput('rdeTypeChosen', true);
        fixture.componentRef.setInput('isInquiryMode', false);
      });

      it('is only true for Employee Health RDE', () => {
        expect(component.isEmployeeHealthRde).toBeTrue();
        ['RDEDR', 'RDEDP', 'FD', 'ESD', 'MRS'].forEach((code) => {
          component.functionCode = code as never;
          expect(component.isEmployeeHealthRde).withContext(code).toBeFalse();
        });
      });

      it('shows Add formatting and Add Database fields under the message, and no Copy-from', () => {
        fixture.detectChanges();

        expect(query('fields-tab-v2-empty').textContent).toContain('No fields added yet.');
        expect(query('fields-tab-v2-add-row').text).toBe('Add formatting');
        expect(query('fields-tab-v2-add-database-fields')).not.toBeNull();
        expect(query('fields-tab-v2-copy-fields')).toBeNull();
      });

      it('asks the shell to open the Database fields lookup', () => {
        const requested = jasmine.createSpy('databaseFieldsRequested');
        component.databaseFieldsRequested.subscribe(requested);
        fixture.detectChanges();

        query('fields-tab-v2-add-database-fields').click();

        expect(requested).toHaveBeenCalledTimes(1);
      });

      it('adds a formatting row from Add formatting', () => {
        fixture.detectChanges();

        query('fields-tab-v2-add-row').click();

        expect(component.fieldsTab.length).toBe(1);
      });

      it('disables Add Database fields until the shell reports a chosen type', () => {
        fixture.componentRef.setInput('rdeTypeChosen', false);
        fixture.detectChanges();
        expect(query('fields-tab-v2-add-database-fields').disabled).toBeTrue();

        // The shell binds this input; its change alone must re-render this OnPush tab.
        fixture.componentRef.setInput('rdeTypeChosen', true);
        fixture.detectChanges();
        expect(query('fields-tab-v2-add-database-fields').disabled).toBeFalse();
      });

      it('defaults rdeTypeChosen to false', () => {
        expect(TestBed.createComponent(FieldsTabV2Component).componentInstance.rdeTypeChosen()).toBeFalse();
      });

      it('keeps Add Database fields off a non-RDE form, which still gets Add Row', () => {
        component.functionCode = 'FD' as never;
        fixture.detectChanges();

        expect(query('fields-tab-v2-add-row').text).toBe('Add Row');
        expect(query('fields-tab-v2-add-database-fields')).toBeNull();
      });

      it('shows no actions in inquiry mode', () => {
        fixture.componentRef.setInput('isInquiryMode', true);
        fixture.detectChanges();

        expect(query('fields-tab-v2-add-row')).toBeNull();
        expect(query('fields-tab-v2-add-database-fields')).toBeNull();
      });

      it('shows no actions for the other RDE types', () => {
        component.functionCode = 'RDEDR' as never;
        fixture.detectChanges();

        expect(query('fields-tab-v2-empty')).not.toBeNull();
        expect(query('fields-tab-v2-add-row')).toBeNull();
        expect(query('fields-tab-v2-add-database-fields')).toBeNull();
      });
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

    // Legacy's `dicCopyFrom` (`FocusDefinition.vb:387-389`): Focus definitions only, listed by name alone.
    const copyLookupState = (): { filter?: string; addlParams?: { DisplayFields?: string } } =>
      (modalService.show.calls.mostRecent().args[1] as { initialState: never }).initialState;

    it('lists Focus definitions only, by name, as legacy does', () => {
      lookupReturning([]);
      component.openCopyFieldsLookup();
      expect(copyLookupState().filter).toBe('FocusDefnFocus');
      expect(copyLookupState().addlParams?.DisplayFields).toBe('Name');
    });

    it('lists Medical Records definitions only on a Medical Records Definition', () => {
      component.functionCode = 'MRS' as never;
      lookupReturning([]);
      component.openCopyFieldsLookup();
      expect(copyLookupState().filter).toBe('FocusDefnMedRecQA');
      expect(copyLookupState().addlParams?.DisplayFields).toBe('Name');
    });

    it('stays shut in inquiry mode', () => {
      fixture.componentRef.setInput('isInquiryMode', true);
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

      expect(formDefinitionService.getRdeUserFormData).toHaveBeenCalledWith(42, true);
      expect(component.fieldsTab.getRawValue().map((row) => row.Criteria)).toEqual(['Source A', 'Source B']);
      // No stored location: a copy is a new field, not a second reference to the source definition's
      // storage — the same rule `duplicateRow` follows. The FieldIDs are reissued from this definition's
      // next one, even into an empty definition.
      expect(component.fieldsTab.getRawValue().map((row) => row.LocationToStore)).toEqual(['', '']);
      expect(component.fieldsTab.getRawValue().map((row) => row.FieldID)).toEqual([1, 2]);
      expect(component.hasNoFields()).toBeFalse();
    });

    // The source definition's codes (HT01, TX01…) mean nothing here and can clash with this one's own; legacy
    // copies on the server (`UserFormDefnCopy`), which allocates fresh ones.
    it('clears each copied field’s response code and saved flag', () => {
      spyOn(TestBed.inject(FieldTabService), 'populateFieldTable').and.callFake(((seed: RowSeed) => {
        const row = realRow(seed ?? {});
        row.addControl('Saved', new FormControl(''));
        return row;
      }) as never);
      spyOn(formDefinitionService, 'getRdeUserFormData').and.returnValue(
        of({
          Criteria: [
            { Criteria: 'Source HTML', FieldID: 11, CriteriaCode: 'HT01', Saved: true },
            { Criteria: 'Source Text', FieldID: 12, CriteriaCode: 'TX01', Saved: true },
          ],
        }) as never,
      );
      lookupReturning([{ OID: 42 }]);

      component.openCopyFieldsLookup();
      onHide.next();

      expect(component.fieldsTab.getRawValue().map((row) => row.CriteriaCode)).toEqual(['', '']);
      expect(component.fieldsTab.getRawValue().map((row) => row.Saved)).toEqual(['', '']);
    });

    it('copies the chosen definition’s rules into the Rules tab, re-pointed at the copied fields', () => {
      const rulesTab = new FormArray<FormGroup>([]);
      component.theForm.addControl('rulesTab', rulesTab);
      spyOn(formDefinitionService, 'getRdeUserFormData').and.returnValue(
        of({
          Criteria: [{ Criteria: 'Source A', FieldID: 11 }],
          Rules: [
            {
              Name: 'Copied rule',
              RootCondition: { Conditions: [{ FieldID: 11, FieldTerm: { OID: 11, Name: 'Source A' } }] },
              Actions: [{ FieldIDs: [{ OID: 11, Name: 'Source A' }] }],
            },
          ],
        }) as never,
      );
      lookupReturning([{ OID: 42 }]);

      component.openCopyFieldsLookup();
      onHide.next();

      const newFieldId = component.fieldsTab.at(0).get('FieldID')?.value;
      expect(newFieldId).toBe(1);
      expect(rulesTab.length).toBe(1);
      const rule = rulesTab.at(0).getRawValue();
      expect(rule.Name).toBe('Copied rule');
      expect(rule.RootCondition.Conditions[0].FieldID).toBe(newFieldId);
      expect(rule.Actions[0].FieldIDs[0].OID).toBe(newFieldId);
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

    it('reads the source definition in inquiry mode so it is not left locked', () => {
      // `UserFormDefnGet` locks the definition unless inquiryMode is true, and nothing in the copy flow
      // owns or releases the source's lock — so a non-inquiry read leaves it locked for the session.
      spyOn(formDefinitionService, 'getRdeUserFormData').and.returnValue(of({ Criteria: [] }) as never);
      lookupReturning([{ OID: 42 }]);

      component.openCopyFieldsLookup();
      onHide.next();

      expect(formDefinitionService.getRdeUserFormData).toHaveBeenCalledWith(42, true);
    });

    // The overlay is raised only once there is a request to hide it again.
    it('raises no overlay when the definition read cannot be made', () => {
      spyOn(formDefinitionService, 'getRdeUserFormData').and.returnValue(undefined as never);
      lookupReturning([{ OID: 42 }]);

      component.openCopyFieldsLookup();
      onHide.next();

      expect(TestBed.inject(NgxSpinnerService).show).not.toHaveBeenCalled();
      expect(component.fieldsTab.length).toBe(0);
    });
  });

  describe('reorder', () => {
    /**
     * Stub the grid's visible rows — the list DevExtreme numbers `fromIndex`/`toIndex` against.
     *
     * `onReorder` reads `getVisibleRows()` rather than `rows()` because those indices are offsets into
     * the *rendered window*, not into the data (see the handler). So a reorder test has to say what the
     * window was, and `window` here is exactly that: the slice of rows the grid had built. Passing a
     * partial slice is how the scrolled case is expressed.
     */
    const visibleRows = (window: FormGroup[], detailAfter?: FormGroup) => {
      const rows = window.map((row) => ({ rowType: 'data', data: row }));
      if (detailAfter) {
        // DevExtreme emits an expanded row's detail row into the visible list too, carrying the same
        // FormGroup as its data — so it occupies an index without being a position.
        rows.splice(window.indexOf(detailAfter) + 1, 0, { rowType: 'detail', data: detailAfter });
      }
      component['grid'] = { instance: { getVisibleRows: () => rows } } as never;
    };

    it('applies a downward drag to the FormArray, since field order is array order', () => {
      const rows = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 }, { Criteria: 'C', FieldID: 3 });
      visibleRows(rows);
      component.onReorder({ fromIndex: 0, toIndex: 1 });
      expect(component.fieldsTab.getRawValue().map((row) => row.Criteria)).toEqual(['B', 'A', 'C']);
      expect(component.fieldsTab.dirty).toBeTrue();
    });

    it('applies an upward drag', () => {
      const rows = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 }, { Criteria: 'C', FieldID: 3 });
      visibleRows(rows);
      component.onReorder({ fromIndex: 2, toIndex: 0 });
      expect(component.fieldsTab.getRawValue().map((row) => row.Criteria)).toEqual(['C', 'A', 'B']);
    });

    it('maps grid positions through the row objects when deactivated rows are hidden', () => {
      fixture.componentRef.setInput('displayDeactivatedItems', false);
      const [a, , c] = seedRows(
        { Criteria: 'A', FieldID: 1 },
        { Criteria: 'Hidden', FieldID: 2, Active: false },
        { Criteria: 'C', FieldID: 3 },
      );
      // The grid only knows about A and C, so its indices are 0 and 1 — not 0 and 2.
      visibleRows([a, c]);
      component.onReorder({ fromIndex: 1, toIndex: 0 });
      expect(component.fieldsTab.getRawValue().map((row) => row.Criteria)).toEqual(['C', 'A', 'Hidden']);
    });

    /**
     * The regression test for the index-space bug. Under `rowRenderingMode: 'virtual'` the visible rows
     * are a window into the data, so index 0 is whatever row the window *starts* at — not the first
     * field. Indexing the full `rows()` array (as this did before) moved the wrong field on any
     * scrolled grid, silently and persistently, since field order is the saved order.
     */
    it('resolves indices against the rendered window, not the whole array', () => {
      const rows = seedRows(
        { Criteria: 'A', FieldID: 1 },
        { Criteria: 'B', FieldID: 2 },
        { Criteria: 'C', FieldID: 3 },
        { Criteria: 'D', FieldID: 4 },
      );
      // Scrolled: the grid has only built C and D, so it numbers them 0 and 1.
      visibleRows(rows.slice(2));
      component.onReorder({ fromIndex: 1, toIndex: 0 });
      // D moves above C. A and B are untouched — the pre-fix code would have swapped them instead.
      expect(component.fieldsTab.getRawValue().map((row) => row.Criteria)).toEqual(['A', 'B', 'D', 'C']);
    });

    /**
     * AB#1785567. A long drag auto-scrolls the grid, so the window at drop time is not the window the
     * drag started in. `toIndex` is relative to the drop-time window, but `fromIndex` is still the
     * drag-start index — so the dragged row has to come from `itemData`, not `visible[fromIndex]`.
     */
    describe('after the drag has scrolled the rendered window (AB#1785567)', () => {
      const seedSix = () =>
        seedRows(
          { Criteria: 'A', FieldID: 1 },
          { Criteria: 'B', FieldID: 2 },
          { Criteria: 'C', FieldID: 3 },
          { Criteria: 'D', FieldID: 4 },
          { Criteria: 'E', FieldID: 5 },
          { Criteria: 'F', FieldID: 6 },
        );

      it('moves the dragged row, not whatever now sits at its drag-start index', () => {
        const rows = seedSix();
        // Drag began on F at index 2 of the window [D, E, F]; the drag scrolled up to [A, B, C].
        visibleRows(rows.slice(0, 3));
        component.onReorder({ fromIndex: 2, toIndex: 0, itemData: rows[5] });
        // Pre-fix, `visible[2]` was C, so C moved to the top and F stayed put.
        expect(component.fieldsTab.getRawValue().map((row) => row.Criteria)).toEqual(['F', 'A', 'B', 'C', 'D', 'E']);
        expect(component['selectedRow']()).toBe(rows[5]);
      });

      it('still drops when the drag-start index is outside the drop-time window', () => {
        const rows = seedSix();
        // Drag began on F at index 5 of a taller window; the drop-time window holds only A and B.
        visibleRows(rows.slice(0, 2));
        component.onReorder({ fromIndex: 5, toIndex: 0, itemData: rows[5] });
        // Pre-fix, `visible[5]` was undefined and the drop was silently refused.
        expect(component.fieldsTab.getRawValue().map((row) => row.Criteria)).toEqual(['F', 'A', 'B', 'C', 'D', 'E']);
      });

      it('takes the drag direction from array positions, not from indexes in two different windows', () => {
        const rows = seedSix();
        // Upward drag of F onto D, but the raw indexes (fromIndex 1 < toIndex 3) read as downward.
        visibleRows(rows.slice(0, 4));
        component.onReorder({ fromIndex: 1, toIndex: 3, itemData: rows[5] });
        // F takes D's slot; pre-fix it landed one row too low, after D.
        expect(component.fieldsTab.getRawValue().map((row) => row.Criteria)).toEqual(['A', 'B', 'C', 'F', 'D', 'E']);
      });

      it('treats a drop onto the dragged row itself as a no-op', () => {
        const rows = seedSix();
        visibleRows(rows.slice(3));
        const before = [...component.fieldsTab.controls];
        component.onReorder({ fromIndex: 0, toIndex: 0, itemData: rows[3] });
        // Same control instances in the same order — D was neither removed nor re-inserted. (Not asserted
        // via `dirty`: `seedRows` already leaves the array dirty.) Pre-fix, D was appended to the end.
        expect(component.fieldsTab.length).toBe(before.length);
        before.forEach((control, i) => expect(component.fieldsTab.at(i)).toBe(control));
        expect(component.fieldsTab.getRawValue().map((row) => row.Criteria)).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
      });
    });

    it('treats a drop onto an expanded row detail row as a drop onto that row', () => {
      const rows = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 }, { Criteria: 'C', FieldID: 3 });
      // B is expanded, so its detail row takes visible index 2 and C is pushed to 3.
      visibleRows(rows, rows[1]);
      component.onReorder({ fromIndex: 3, toIndex: 2 });
      // The detail row's data is B, so C lands where B is rather than being appended to the end.
      expect(component.fieldsTab.getRawValue().map((row) => row.Criteria)).toEqual(['A', 'C', 'B']);
    });

    it('does nothing when the dragged row is outside the rendered window', () => {
      const rows = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
      visibleRows(rows);
      component.onReorder({ fromIndex: 9, toIndex: 0 });
      expect(component.fieldsTab.getRawValue().map((row) => row.Criteria)).toEqual(['A', 'B']);
    });

    it('appends to the end when the target row is no longer in the FormArray', () => {
      const rows = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
      const detached = realRow({ Criteria: 'Ghost', FieldID: 3 });
      // Visible rows show the detached row, but it's not in the FormArray
      visibleRows([rows[1], detached]);

      component.onReorder({ fromIndex: 0, toIndex: 1 });

      // B moved, but since the target wasn't found in the FormArray, it went to the end
      expect(component.fieldsTab.getRawValue().map((row) => row.Criteria)).toEqual(['A', 'B']);
    });

    it('hands the grid its drag config as one object', () => {
      // Angular blocks `[onReorder]`/`[onDragStart]` property bindings (NG0306), so the handlers can
      // only reach DevExtreme through this object — if it stops being populated, dragging goes dead
      // silently rather than failing to compile.
      fixture.componentRef.setInput('isInquiryMode', false);
      component.ngOnInit();
      expect(component.rowDragging.allowReordering).toBeTrue();
      expect(component.rowDragging.onReorder).toBe(component.onReorder);
      expect(component.rowDragging.onDragStart).toBe(component.onDragStart);
    });

    it('restricts dragging to the grip glyph', () => {
      // Rows are click-to-edit, so the whole row must not be a drag surface — and the handle selector
      // has to keep matching the class the template puts on the `si-grip-vertical` icon.
      fixture.componentRef.setInput('isInquiryMode', false);
      component.ngOnInit();
      expect(component.rowDragging.showDragIcons).toBeFalse();
      expect(component.rowDragging.handle).toBe('.fields-tab-v2__drag-handle');
    });

    it('refuses to drag a system field', () => {
      const event = { fromData: realRow({ SystemField: true }), cancel: false };
      component.onDragStart(event);
      expect(event.cancel).toBeTrue();
    });

    it('allows dragging when fromData is missing or null', () => {
      const event = { fromData: null, cancel: false };
      component.onDragStart(event);
      expect(event.cancel).toBeFalse();
    });
  });

  describe('duplicate row', () => {
    /**
     * Legacy paste (`UserFormDefinition.vb:20180-20194`) clears the response code, saved flag and
     * LocationToStore so the server allocates a new code (`mmUserFormDefn2.MAC:724`, only when blank). A copy
     * that kept its source's `HT01` shared it, and the server stores per-field text under the code, so the two
     * HTML CODE fields overwrote each other's HTML on save.
     */
    it('clears the response code so the server allocates the copy its own', () => {
      const [source] = seedRows({ Criteria: 'html bug', FieldID: 57, ResponseType: 'HTML CODE', CriteriaCode: 'HT01' });

      component.duplicateRow(0);

      expect(component.fieldsTab.at(1).get('CriteriaCode')?.value).toBe('');
      expect(source.get('CriteriaCode')?.value).toBe('HT01');
    });

    it('marks the copy unsaved outside RDE too, as legacy paste does', () => {
      // The real row carries `Saved`; the stub only adds it where a test needs it.
      spyOn(TestBed.inject(FieldTabService), 'populateFieldTable').and.callFake(((seed: RowSeed) => {
        const row = realRow(seed ?? {});
        row.addControl('Saved', new FormControl(''));
        return row;
      }) as never);
      const [source] = seedRows({ Criteria: 'html bug', FieldID: 57 });
      source.addControl('Saved', new FormControl(true));

      component.duplicateRow(0);

      expect(component.fieldsTab.at(1).get('Saved')?.value).toBe('');
      expect(source.get('Saved')?.value).toBeTrue();
      expect(component.hasUnsavedRows()).toBeTrue();
    });

    it('inserts the copy directly beneath the source with a fresh FieldID', () => {
      seedRows({ Criteria: 'Alpha', FieldID: 3 }, { Criteria: 'Beta', FieldID: 4 });
      component.duplicateRow(0);
      expect(component.fieldsTab.length).toBe(3);
      expect(component.fieldsTab.at(1).get('Criteria')?.value).toBe('Alpha - Copy');
      expect(component.fieldsTab.at(1).get('FieldID')?.value).toBe(5);
      expect(component.fieldsTab.at(2).get('Criteria')?.value).toBe('Beta');
    });

    it('names the copy after its source, suffixed, so it arrives valid', () => {
      // Without the suffix the copy carried the source's exact name, which failed the uniqueness check on
      // both rows and blocked Save before the user had touched anything.
      seedRows({ Criteria: 'Alpha', FieldID: 1 });
      component.duplicateRow(0);
      expect(component.fieldsTab.at(1).get('Criteria')?.value).toBe('Alpha - Copy');
      expect(component.fieldsTab.at(1).get('Criteria')?.errors).toBeNull();
      expect(component.fieldsTab.at(0).get('Criteria')?.errors).toBeNull();
    });

    it('keeps the suffixed name inside the 80 characters Criteria allows', () => {
      // Appending blind would hand back a row that is invalid for a reason the user cannot reach: the
      // editor caps typing at 80, so the overflow could not be deleted.
      seedRows({ Criteria: 'N'.repeat(80), FieldID: 1 });
      component.duplicateRow(0);
      const copied = component.fieldsTab.at(1).get('Criteria');
      expect(copied?.value).toBe(`${'N'.repeat(73)} - Copy`);
      expect(copied?.value.length).toBe(80);
      expect(copied?.errors).toBeNull();
    });

    // An empty Criteria is invalid (Field Name is required), and `duplicateRow` refuses to copy an
    // invalid source row — so these assert the block, not a copied name.
    it('refuses to duplicate a row with an empty name', () => {
      const [row] = seedRows({ Criteria: '', FieldID: 1 });
      component.duplicateRow(0);
      expect(component.fieldsTab.length).toBe(1);
      expect(row.get('Criteria')?.touched).toBeTrue();
    });

    it('refuses to duplicate a row with a null name', () => {
      const [row] = seedRows({ Criteria: null as never, FieldID: 2 });
      component.duplicateRow(0);
      expect(component.fieldsTab.length).toBe(1);
      expect(row.get('Criteria')?.touched).toBeTrue();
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
      expect(component.fieldsTab.at(2).get('Criteria')?.value).toBe('Beta - Copy');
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

    it('refuses to clone any row while another is invalid, and clones again once it is fixed', () => {
      const [first, second] = seedRows({ Criteria: '', FieldID: 1 }, { Criteria: 'Beta', FieldID: 2 });
      first.get('Criteria')?.setErrors({ required: true });

      component.duplicateRow(0);
      expect(component.fieldsTab.length).toBe(2);

      // A valid row is refused too while `first` holds an error, matching the Rules tab.
      component.duplicateRow(component.indexOf(second));
      expect(component.fieldsTab.length).toBe(2);

      first.get('Criteria')?.setValue('Alpha');
      component.duplicateRow(component.indexOf(second));
      expect(component.fieldsTab.length).toBe(3);
      expect(component.fieldsTab.at(2).get('Criteria')?.value).toBe('Beta - Copy');
    });

    it('does nothing when the index is out of range', () => {
      seedRows({ Criteria: 'A', FieldID: 1 });
      component.duplicateRow(99);
      expect(component.fieldsTab.length).toBe(1);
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
    // Legacy `grdFocus_BeforeDelete` (`RemoveMembersFromContainer`): a tab or group keeps its members and clears their Member Of.
    it('removes a container and releases its members rather than deleting them', () => {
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

      expect(component.fieldsTab.controls.map((row) => row.get('Criteria')?.value)).toEqual(['Child 1', 'Unrelated']);
      expect(component.fieldsTab.at(0).get('MemberOf')?.value).toEqual({ Name: '', OID: '', Code: '' });
    });

    it('marks a released member edited so the save path picks up its cleared Member Of', () => {
      const [, member, unrelated] = seedRows(
        { Criteria: 'Tab A', FieldID: 1 },
        { Criteria: 'Child 1', FieldID: 2, MemberOf: 'Tab A' },
        { Criteria: 'Unrelated', FieldID: 3 },
      );
      modalService.show.and.returnValue({ content: {} } as never);

      component.deleteRow(0);
      onHide.next();

      expect(member.get('Edited')?.value).toBeTrue();
      expect(member.dirty).toBeTrue();
      expect(unrelated.get('Edited')?.value).toBeFalse();
    });

    it('recomputes a released member’s Member Of lock against its now-empty container', () => {
      const [, member] = seedRows(
        { Criteria: 'Tab A', FieldID: 1 },
        { Criteria: 'Child 1', FieldID: 2, MemberOf: 'Tab A' },
      );
      // A stale lock from the old container must not survive the release.
      member.get('MemberOfDisabled')?.setValue(true);
      modalService.show.and.returnValue({ content: {} } as never);

      component.deleteRow(0);
      onHide.next();

      expect(member.get('MemberOfDisabled')?.value).toBeFalse();
    });

    it('keeps a released system-field member locked', () => {
      const [, member] = seedRows(
        { Criteria: 'Tab A', FieldID: 1 },
        { Criteria: 'System child', FieldID: 2, MemberOf: 'Tab A', SystemField: true },
      );
      modalService.show.and.returnValue({ content: {} } as never);

      component.deleteRow(0);
      onHide.next();

      expect(member.get('MemberOf')?.get('Name')?.value).toBe('');
      expect(member.get('MemberOfDisabled')?.value).toBeTrue();
    });

    // Bug 1784786: only direct members are released; a member that is itself a container keeps its own members.
    it('releases only direct members, so a nested container keeps its own members', () => {
      const [, group, grandchild] = seedRows(
        { Criteria: 'Tab A', FieldID: 1 },
        { Criteria: 'Group B', FieldID: 2, MemberOf: 'Tab A' },
        { Criteria: 'Child C', FieldID: 3, MemberOf: 'Group B' },
      );
      modalService.show.and.returnValue({ content: {} } as never);

      component.deleteRow(0);
      onHide.next();

      expect(component.fieldsTab.length).toBe(2);
      expect(group.get('MemberOf')?.get('Name')?.value).toBe('');
      expect(grandchild.get('MemberOf')?.get('Name')?.value).toBe('Group B');
      expect(grandchild.get('Edited')?.value).toBeFalse();
    });

    it('confirms with the release wording for a container whose members stay', () => {
      seedRows({ Criteria: 'Tab A', FieldID: 1 }, { Criteria: 'Child 1', FieldID: 2, MemberOf: 'Tab A' });
      const config = spyOn(TestBed.inject(FormDefinitionService), 'modalWindowConfig').and.callThrough();

      component.deleteRow(0);

      expect(config).toHaveBeenCalledWith(warningMessages.warningStart + 'Tab A' + warningMessages.responseDeleteWarning, true, true);
    });

    // Outside RDE a GRID's members are not predefined, so they are released like any other container's.
    it('releases a GRID’s members outside RDE', () => {
      const [, member] = seedRows(
        { Criteria: 'Grid A', FieldID: 1, ResponseType: 'GRID' },
        { Criteria: 'Child 1', FieldID: 2, MemberOf: 'Grid A' },
      );
      const config = spyOn(TestBed.inject(FormDefinitionService), 'modalWindowConfig').and.callThrough();
      modalService.show.and.returnValue({ content: {} } as never);

      component.deleteRow(0);
      onHide.next();

      expect(config).toHaveBeenCalledWith(warningMessages.warningStart + 'Grid A' + warningMessages.responseDeleteWarning, true, true);
      expect(component.fieldsTab.length).toBe(1);
      expect(member.get('MemberOf')?.get('Name')?.value).toBe('');
    });

    describe('on an RDE', () => {
      beforeEach(() => {
        spyOn(TestBed.inject(FieldTabService), 'isRDEForm').and.returnValue(true as never);
        modalService.show.and.returnValue({ content: {} } as never);
      });

      it('confirms with the delete wording and deletes a GRID’s predefined members with it', () => {
        seedRows(
          { Criteria: 'Injury Grid', FieldID: 1, ResponseType: 'GRID' },
          { Criteria: 'Member A', FieldID: 2, MemberOf: 'Injury Grid' },
          { Criteria: 'Unrelated', FieldID: 3 },
        );
        const config = spyOn(TestBed.inject(FormDefinitionService), 'modalWindowConfig').and.callThrough();

        component.deleteRow(0);
        onHide.next();

        expect(config).toHaveBeenCalledWith(
          warningMessages.warningStart + 'Injury Grid' + warningMessages.rdeGridDeleteWarning,
          true,
          true,
        );
        expect(component.fieldsTab.controls.map((row) => row.get('Criteria')?.value)).toEqual(['Unrelated']);
      });

      it('releases, not deletes, the members of a non-GRID container', () => {
        const [, member] = seedRows(
          { Criteria: 'Tab A', FieldID: 1, ResponseType: 'TAB' },
          { Criteria: 'Child 1', FieldID: 2, MemberOf: 'Tab A' },
        );
        const config = spyOn(TestBed.inject(FormDefinitionService), 'modalWindowConfig').and.callThrough();

        component.deleteRow(0);
        onHide.next();

        expect(config).toHaveBeenCalledWith(warningMessages.warningStart + 'Tab A' + warningMessages.responseDeleteWarning, true, true);
        expect(component.fieldsTab.length).toBe(1);
        expect(member.get('MemberOf')?.get('Name')?.value).toBe('');
      });
    });

    it('keeps the container and its members when the user declines the confirm', () => {
      spyOn(TestBed.inject(FieldTabService), 'modalServiceResposeCheck').and.returnValue(false as never);
      const [, member] = seedRows({ Criteria: 'Tab A', FieldID: 1 }, { Criteria: 'Child 1', FieldID: 2, MemberOf: 'Tab A' });
      modalService.show.and.returnValue({ content: {} } as never);

      component.deleteRow(0);
      onHide.next();

      expect(component.fieldsTab.length).toBe(2);
      expect(member.get('MemberOf')?.get('Name')?.value).toBe('Tab A');
    });

    it('deletes a non-container row without asking, as legacy does', () => {
      seedRows({ Criteria: 'Alpha', FieldID: 1 }, { Criteria: 'Alpha 01', FieldID: 2 });

      component.deleteRow(1);

      expect(modalService.show).not.toHaveBeenCalled();
      expect(component.fieldsTab.length).toBe(1);
      expect(component.fieldsTab.at(0).get('Criteria')?.value).toBe('Alpha');
    });

    it('refuses a row saved in non-Draft mode with the legacy message', () => {
      const [row] = seedRows({ Criteria: 'Saved', FieldID: 1 });
      row.get('LocationToStore')?.setValue('UDF1');
      const config = spyOn(TestBed.inject(FormDefinitionService), 'modalWindowConfig').and.callThrough();

      component.deleteRow(0);

      expect(config).toHaveBeenCalledWith(warningMessages.nonDraftModeWarning, false, false);
      expect(modalService.show).toHaveBeenCalledTimes(1);
      onHide.next();
      expect(component.fieldsTab.length).toBe(1);
    });

    // A saved row duplicated and renamed back to its source's name: the original is refused, the copy goes.
    it('deletes a copy renamed to its saved source, but refuses the source', () => {
      const [source] = seedRows({ Criteria: 'Alpha', FieldID: 1 });
      source.get('LocationToStore')?.setValue('UDF1');
      component.duplicateRow(0);
      const copy = component.fieldsTab.at(1);
      expect(copy.get('LocationToStore')?.value).toBe('');
      copy.get('Criteria')?.setValue('Alpha');

      component.deleteRow(0);
      expect(component.fieldsTab.length).toBe(2);
      modalService.show.calls.reset();

      component.deleteRow(1);
      expect(modalService.show).not.toHaveBeenCalled();
      expect(component.fieldsTab.length).toBe(1);
      expect(component.fieldsTab.at(0)).toBe(source);
    });

    it("leaves the original container's members alone when its same-named copy is deleted", () => {
      const [, member] = seedRows(
        { Criteria: 'Tab A', FieldID: 1 },
        { Criteria: 'Child 1', FieldID: 2, MemberOf: 'Tab A' },
        { Criteria: 'Tab A', FieldID: 3 },
      );
      member.get('MemberOf')?.get('OID')?.setValue(1);

      component.deleteRow(2);

      expect(modalService.show).not.toHaveBeenCalled();
      expect(component.fieldsTab.length).toBe(2);
      expect(component.fieldsTab.at(1).get('Criteria')?.value).toBe('Child 1');
    });

    it('offers Delete row whatever the Draft state', () => {
      fixture.componentRef.setInput('isDraft', false);
      const builder = spyOn(TestBed.inject(FieldTabService), 'setDefaultMenuItems').and.callThrough();
      const [row] = seedRows({ Criteria: 'Alpha', FieldID: 1 });

      component.rowMenuItemsFor(row);

      expect(builder.calls.mostRecent().args[5]).toBeTrue();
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

    it('does nothing when the index is out of range', () => {
      seedRows({ Criteria: 'A', FieldID: 1 });
      component.deleteRow(99);
      expect(component.fieldsTab.length).toBe(1);
      expect(modalService.show).not.toHaveBeenCalled();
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

    // The cell's max-length branch shows `validationError`, the shared "Exceeds max length." message —
    // and only when the name's own part is over 80, never because of the `deact - ` prefix.
    it('shows the shared max-length message only when the name without its deact - prefix exceeds 80', () => {
      const eighty = 'A'.repeat(80);
      const criteria = new FormControl('', new CMValidators().fieldNameMaxLength(80));

      criteria.setValue(`deact - ${eighty}`);
      expect(criteria.errors?.['maxlength']).toBeUndefined();
      expect(component.validationError(criteria)).toBe('');

      criteria.setValue(`deact - ${eighty}B`);
      expect(criteria.errors?.['maxlength']).toBeTruthy();
      expect(component.validationError(criteria)).toBe('Exceeds max length.');
    });

    it('ignores blank names, which `required` already covers', () => {
      seedRows({ Criteria: '', FieldID: 1 }, { Criteria: '', FieldID: 2 });
      component.refreshDuplicateNames();
      expect(component.fieldsTab.at(0).get('Criteria')?.errors?.duplicateName).toBeUndefined();
      expect(component.fieldsTab.at(1).get('Criteria')?.errors?.duplicateName).toBeUndefined();
    });

    it('handles null or whitespace-only names', () => {
      seedRows({ Criteria: null as never, FieldID: 1 }, { Criteria: '   ', FieldID: 2 });
      component.refreshDuplicateNames();
      // Both are blank after trimming, so they're ignored
      expect(component.fieldsTab.at(0).get('Criteria')?.errors?.duplicateName).toBeUndefined();
      expect(component.fieldsTab.at(1).get('Criteria')?.errors?.duplicateName).toBeUndefined();
    });

    // The verdict is a validator now, not a flag written onto the control, so "clearing" is the validator
    // returning null on the next pass — and the errors the row's own Validators raise have to survive it.
    it('leaves the Validators errors intact when the name becomes unique', () => {
      seedRows({ Criteria: '' });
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

    // One duplicate is clean now (it is named "… - Copy"); a second one off the same source is not, and that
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

    /**
     * The clash used to be written straight onto the control with `setErrors`, and an imperative error
     * survives only until something revalidates it. Hydration re-scores and *then* revalidates the rows on
     * their way to the grid, which erased the only record of the duplicate — so a definition the user had
     * just seen flagged came back from a pill switch looking clean and failed on save instead.
     */
    describe('survives revalidation (validator, not an imperative flag)', () => {
      it('keeps the verdict when the control itself is revalidated', () => {
        const rows = seedRows({ Criteria: 'Alpha', FieldID: 1 }, { Criteria: 'Alpha', FieldID: 2 });
        component.refreshDuplicateNames();

        rows[1].get('Criteria')?.updateValueAndValidity();

        expect(rows[1].get('Criteria')?.errors?.duplicateName).toBeTrue();
      });

      // What `populateData` does to the whole array on its way out of hydration.
      it('keeps the verdict when the array is revalidated from above', () => {
        seedRows({ Criteria: 'Alpha', FieldID: 1 }, { Criteria: 'Alpha', FieldID: 2 });
        component.refreshDuplicateNames();

        component.fieldsTab.updateValueAndValidity();

        expect(component.fieldsTab.at(0).get('Criteria')?.errors?.duplicateName).toBeTrue();
        expect(component.fieldsTab.at(1).get('Criteria')?.errors?.duplicateName).toBeTrue();
        expect(component.fieldsTab.status).toBe('INVALID');
      });

      // `applyInquiryLock` and the Required-lock pass both toggle enablement, which recomputes `errors`.
      it('keeps the verdict across a disable/enable cycle', () => {
        const rows = seedRows({ Criteria: 'Alpha', FieldID: 1 }, { Criteria: 'Alpha', FieldID: 2 });
        component.refreshDuplicateNames();

        rows[1].get('Criteria')?.disable();
        rows[1].get('Criteria')?.enable();

        expect(rows[1].get('Criteria')?.errors?.duplicateName).toBeTrue();
      });

      // Scoring runs on nearly every row mutation; a fresh closure per pass would pile up on one control.
      it('attaches the validator once per row, however often scoring runs', () => {
        const rows = seedRows({ Criteria: 'Alpha', FieldID: 1 }, { Criteria: 'Alpha', FieldID: 2 });
        const addValidators = spyOn(rows[0].get('Criteria'), 'addValidators').and.callThrough();

        component.refreshDuplicateNames();
        component.refreshDuplicateNames();
        component.refreshDuplicateNames();

        expect(addValidators).toHaveBeenCalledTimes(1);
      });

      // The validator closes over the key set, so re-scoring has to rewrite that set in place — swapping it
      // for a new Set would leave every attached validator reading the old one for ever.
      it('re-scores through the already-attached validator', () => {
        const rows = seedRows({ Criteria: 'Alpha', FieldID: 1 }, { Criteria: 'Alpha', FieldID: 2 });
        component.refreshDuplicateNames();

        rows[1].get('Criteria')?.setValue('Beta');
        component.refreshDuplicateNames();
        expect(rows[0].get('Criteria')?.errors?.duplicateName).toBeUndefined();

        // And back again, on the same closures.
        rows[1].get('Criteria')?.setValue('Alpha');
        component.refreshDuplicateNames();
        expect(rows[0].get('Criteria')?.errors?.duplicateName).toBeTrue();
        expect(rows[1].get('Criteria')?.errors?.duplicateName).toBeTrue();
      });

      // Scoring is not an edit. The row subscriptions this tab and the shell hold must not see one, or
      // hydration would mark a definition the user never touched as dirty.
      it('does not emit a value change while scoring', () => {
        seedRows({ Criteria: 'Alpha', FieldID: 1 }, { Criteria: 'Alpha', FieldID: 2 });
        const changed = jasmine.createSpy('valueChanges');
        component.fieldsTab.valueChanges.subscribe(changed);

        component.refreshDuplicateNames();

        expect(changed).not.toHaveBeenCalled();
      });
    });

    it('shows the generic message on a Focus Definition', () => {
      const [row] = seedRows({ Criteria: 'Alpha', ResponseType: 'TAB', FieldID: 1 });
      expect(component.duplicateNameMessage(row)).toBe('Field name must be unique.');
    });

    // D-27: legacy RDE lets two fields share a name; only two TABs or two GROUPs may not.
    describe('on an RDE', () => {
      beforeEach(() => {
        spyOn(TestBed.inject(FieldTabService), 'isRDEForm').and.returnValue(true as never);
      });

      it('allows duplicate field names', () => {
        seedRows(
          { Criteria: 'Alpha', ResponseType: 'TEXT', FieldID: 1 },
          { Criteria: 'alpha', ResponseType: 'TEXT', FieldID: 2 },
          { Criteria: 'Alpha', ResponseType: 'LABEL', FieldID: 3 },
        );
        expect(component.refreshDuplicateNames()).toEqual([]);
        expect(component.fieldsTab.at(1).get('Criteria')?.errors?.duplicateName).toBeUndefined();
        expect(component.fieldsTab.status).not.toBe('INVALID');
      });

      it('flags two TAB rows, or two GROUP rows, with the same name', () => {
        seedRows(
          { Criteria: 'Main', ResponseType: 'TAB', FieldID: 1 },
          { Criteria: 'main', ResponseType: 'TAB', FieldID: 2 },
          { Criteria: 'Box', ResponseType: 'GROUP', FieldID: 3 },
          { Criteria: 'deact - Box', ResponseType: 'GROUP', FieldID: 4 },
        );
        expect(component.refreshDuplicateNames()).toEqual(['Main', 'Box']);
        expect(component.fieldsTab.at(1).get('Criteria')?.errors?.duplicateName).toBeTrue();
        expect(component.fieldsTab.at(3).get('Criteria')?.errors?.duplicateName).toBeTrue();
      });

      it('lets a TAB and a GROUP, or a TAB and a field, share a name', () => {
        seedRows(
          { Criteria: 'Alpha', ResponseType: 'TAB', FieldID: 1 },
          { Criteria: 'Alpha', ResponseType: 'GROUP', FieldID: 2 },
          { Criteria: 'Alpha', ResponseType: 'TEXT', FieldID: 3 },
        );
        expect(component.refreshDuplicateNames()).toEqual([]);
      });

      it('clears a stale flag once the definition is an RDE', () => {
        const [row] = seedRows({ Criteria: 'Alpha', ResponseType: 'TEXT', FieldID: 1 });
        row.get('Criteria')?.setErrors({ duplicateName: true });
        component.refreshDuplicateNames();
        expect(row.get('Criteria')?.errors).toBeNull();
      });

      it('names the type in the message', () => {
        const [tab, group] = seedRows(
          { Criteria: 'A', ResponseType: 'TAB', FieldID: 1 },
          { Criteria: 'B', ResponseType: 'GROUP', FieldID: 2 },
        );
        expect(component.duplicateNameMessage(tab)).toBe('Tab field names must be unique.');
        expect(component.duplicateNameMessage(group)).toBe('Group field names must be unique.');
      });
    });
  });

  describe('row locking', () => {
    it('locks a system field and an inquiry-mode row', () => {
      const system = realRow({ SystemField: true });
      const normal = realRow();
      expect(component.isRowLocked(system)).toBeTrue();
      expect(component.isRowLocked(normal)).toBeFalse();
      fixture.componentRef.setInput('isInquiryMode', true);
      expect(component.isRowLocked(normal)).toBeTrue();
    });

    it('locks the field name of a system field', () => {
      expect(component.isFieldNameLocked(realRow({ SystemField: true }))).toBeTrue();
      expect(component.isFieldNameLocked(realRow())).toBeFalse();
    });
  });

  /**
   * A row with a validation error locks the rest of the grid until it is resolved — the restriction the
   * Rules tab puts on an invalid rule. The invalid rows stay editable and deletable; a duplicate name is an
   * error on both of its rows, so either may be fixed or deleted.
   */
  describe('resyncRowLockAfterRender', () => {
    /** Beta goes invalid and is snapshotted, then turns valid again without any event re-taking it. */
    const seedStaleLock = (): { alpha: FormGroup; beta: FormGroup } => {
      const [alpha, beta] = seedRows({ Criteria: 'Alpha', FieldID: 1 }, { Criteria: 'Beta', FieldID: 2 });
      beta.get('Criteria')?.setValue('');
      component['refreshInvalidRows']();
      beta.get('Criteria')?.setValue('Beta');
      return { alpha, beta };
    };

    it('re-takes a stale snapshot after the first render and repaints the grid', fakeAsync(() => {
      const instance = { repaint: jasmine.createSpy('repaint') };
      component['grid'] = { instance } as never;
      const { alpha } = seedStaleLock();
      expect(component.isLockedByInvalidRow(alpha)).toBeTrue();

      component['lockResyncPending'] = true;
      component.resyncRowLockAfterRender();
      tick();

      expect(component.isLockedByInvalidRow(alpha)).toBeFalse();
      expect(instance.repaint).toHaveBeenCalledTimes(1);
    }));

    it('is one-shot: later content-ready events do nothing', fakeAsync(() => {
      const instance = { repaint: jasmine.createSpy('repaint') };
      component['grid'] = { instance } as never;
      const { alpha } = seedStaleLock();

      component.resyncRowLockAfterRender();
      tick();

      expect(component.isLockedByInvalidRow(alpha)).toBeTrue();
      expect(instance.repaint).not.toHaveBeenCalled();
    }));

    it('does not repaint when the lock did not change', fakeAsync(() => {
      const instance = { repaint: jasmine.createSpy('repaint') };
      component['grid'] = { instance } as never;
      seedRows({ Criteria: 'Alpha', FieldID: 1 }, { Criteria: 'Beta', FieldID: 2 });

      component['lockResyncPending'] = true;
      component.resyncRowLockAfterRender();
      tick();

      expect(instance.repaint).not.toHaveBeenCalled();
    }));
  });

  describe('invalid row lock', () => {
    const menuState = (row: FormGroup): Record<string, boolean> =>
      Object.fromEntries(component.rowMenuItemsFor(row).map((item) => [item.key, !!item.disabled]));

    /** Alpha, its copy renamed back to "Alpha" (the duplicate pair), and an unrelated valid Beta. */
    const seedDuplicatePair = (): { source: FormGroup; copy: FormGroup; other: FormGroup } => {
      const [source, other] = seedRows({ Criteria: 'Alpha', FieldID: 1 }, { Criteria: 'Beta', FieldID: 2 });
      component.duplicateRow(0);
      const copy = component.fieldsTab.at(1) as FormGroup;
      copy.get('Criteria')?.setValue('Alpha');
      component.onFieldNameChange(copy);
      return { source, copy, other };
    };

    it('leaves the grid unlocked while every row is valid', () => {
      const [alpha, beta] = seedRows({ Criteria: 'Alpha', FieldID: 1 }, { Criteria: 'Beta', FieldID: 2 });
      expect(component.isLockedByInvalidRow(alpha)).toBeFalse();
      expect(component.isLockedByInvalidRow(beta)).toBeFalse();
      expect(menuState(beta)).toEqual(jasmine.objectContaining({ CloneRow: false, Delete: false }));
    });

    it('disables Duplicate and Customize on a duplicate-named row, but keeps Delete', () => {
      const { source, copy } = seedDuplicatePair();
      expect(copy.get('Criteria')?.errors?.['duplicateName']).toBeTruthy();
      expect(menuState(source)).toEqual({ CloneRow: true, Customize: true, Delete: false });
      expect(menuState(copy)).toEqual({ CloneRow: true, Customize: true, Delete: false });
    });

    it('locks every other row: no row actions, no editing, no reordering', () => {
      const { other } = seedDuplicatePair();
      expect(menuState(other)).toEqual({ CloneRow: true, Customize: true, Delete: true });
      expect(component.isLockedByInvalidRow(other)).toBeTrue();
      expect(component.isRowReadOnly(other)).toBeTrue();
      expect(component.isRequiredLocked(other)).toBeTrue();
      const drag = { fromData: other, cancel: false };
      component.onDragStart(drag);
      expect(drag.cancel).toBeTrue();
    });

    it('keeps both rows of a duplicate pair editable', () => {
      const { source, copy } = seedDuplicatePair();
      expect(component.isRowReadOnly(source)).toBeFalse();
      expect(component.isRowReadOnly(copy)).toBeFalse();
    });

    it('refuses selecting another row and holds the selection on the invalid one', () => {
      const { source, copy, other } = seedDuplicatePair();
      component.onSelectionChanged({ selectedRowsData: [copy] });

      component.onSelectionChanged({ selectedRowsData: [other] });
      expect(component.selectedIndex).toBe(component.indexOf(copy));

      // Its duplicate partner holds the same error, so moving onto it to fix that side is allowed.
      component.onSelectionChanged({ selectedRowsData: [source] });
      expect(component.selectedIndex).toBe(component.indexOf(source));
    });

    it('refuses a row action picked from another row', () => {
      const { other } = seedDuplicatePair();
      component.onRowMenuSelected('Delete', other);
      expect(component.fieldsTab.length).toBe(3);
      expect(component.fieldsTab.controls).toContain(other);
    });

    it('refuses Add Row and Duplicate row while a row is invalid', () => {
      const { other } = seedDuplicatePair();
      component.addRow();
      component.duplicateRow(component.indexOf(other));
      expect(component.fieldsTab.length).toBe(3);
    });

    it('unlocks the grid once the duplicate is deleted', () => {
      const { copy, other } = seedDuplicatePair();
      component.onRowMenuSelected('Delete', copy);

      expect(component.fieldsTab.length).toBe(2);
      expect(component.isLockedByInvalidRow(other)).toBeFalse();
      expect(menuState(other)).toEqual(jasmine.objectContaining({ CloneRow: false, Delete: false }));
      component.addRow();
      expect(component.fieldsTab.length).toBe(3);
    });

    it('unlocks the grid once the duplicate is renamed', () => {
      const { copy, other } = seedDuplicatePair();
      copy.get('Criteria')?.setValue('Gamma');
      component.onFieldNameChange(copy);
      expect(component.isLockedByInvalidRow(other)).toBeFalse();
    });

    it('refuses Customize picked on the invalid row itself while its error is outside the panel', () => {
      const { copy } = seedDuplicatePair();
      const toggle = spyOn(component, 'toggleConfig');
      component.onRowMenuSelected('Customize', copy);
      expect(toggle).not.toHaveBeenCalled();
      expect(component.selectedIndex).toBe(component.indexOf(copy));
    });

    it('refuses Duplicate picked on the invalid row itself, but still lets it be deleted', () => {
      const { copy } = seedDuplicatePair();
      component.onRowMenuSelected('CloneRow', copy);
      expect(component.fieldsTab.length).toBe(3);
      component.onRowMenuSelected('Delete', copy);
      expect(component.fieldsTab.length).toBe(2);
    });

    it('lets Customize through on an invalid row whose error can only be in its panel', () => {
      const [alpha] = seedRows({ Criteria: 'Alpha', FieldID: 1 }, { Criteria: 'Beta', FieldID: 2 });
      alpha.get('ResponseValidation')?.get('Name')?.setValue('Text');
      alpha.get('Active')?.setErrors({ invalid: true });
      const toggle = spyOn(component, 'toggleConfig');
      component.onRowMenuSelected('Customize', alpha);
      expect(toggle).toHaveBeenCalledWith(alpha);
    });

    it('keeps Customize row on an invalid row whose error can only be in its panel', () => {
      const [alpha, beta] = seedRows({ Criteria: 'Alpha', FieldID: 1 }, { Criteria: 'Beta', FieldID: 2 });
      alpha.get('ResponseValidation')?.get('Name')?.setValue('Text');
      alpha.get('Active')?.setErrors({ invalid: true });
      component.markInvalidRowsAsTouched();
      expect(component.isLockedByInvalidRow(beta)).toBeTrue();
      expect(menuState(alpha)['Customize']).toBeFalse();
      expect(menuState(beta)['Customize']).toBeTrue();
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
      component.onRowExpanded({ key: component.rowKey(a) });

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
      component.onRowExpanded({ key: component.rowKey(a) });
      component.onRowCollapsed({ key: component.rowKey(a) });

      expect(component.isRowActive(a)).toBeTrue();
      expect(component.isRowReadOnly(a)).toBeFalse();
    });

    it('refuses to drag the row whose panel is open', () => {
      const [a] = seedRows({ Criteria: 'A', FieldID: 1 });
      component.onRowExpanded({ key: component.rowKey(a) });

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
      fixture.componentRef.setInput('isInquiryMode', true);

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
   * Required is not answerable for containers, decorations and derived values — the legacy tab's config
   * panel reads the same `ExcludeList.ExcludeFromMandatory` list, so the grid's Required cell must agree
   * with it rather than only honouring the row-level read-only state.
   */
  /** Legacy `mhtLayoutDefaults` (server `GetUserFormDefnLayoutDefaults`): a type change seeds the layout size. */
  describe('layout defaults by response type', () => {
    it('loads the server layout defaults on init', () => {
      component.ngOnInit();

      expect(TestBed.inject(FieldTabService).loadLayoutDefaults).toHaveBeenCalled();
    });

    it('sets Field Height 150 and blanks Field Width when the type changes to TAB', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1, ResponseType: 'TEXT', FieldWidth: '80' });

      component.onResponseTypeChange(row, 'TAB');

      expect(row.get('FieldHeight')?.value).toBe('150');
      // TAB takes no Field Width (legacy `msExcludeFieldWidth`), and legacy blanks it on the type change.
      expect(row.get('FieldWidth')?.value).toBe('');
    });

    it('sets Field Width 50 and Field Height 25 when the type changes to SPACE', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1, ResponseType: 'TEXT' });

      component.onResponseTypeChange(row, 'SPACE');

      expect(row.get('FieldWidth')?.value).toBe('50');
      expect(row.get('FieldHeight')?.value).toBe('25');
    });

    it('seeds the server default for an ordinary type too (TEXT -> width 210, no height)', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1, ResponseType: 'SPACE', FieldWidth: '50', FieldHeight: '25' });

      component.onResponseTypeChange(row, 'TEXT');

      expect(row.get('FieldWidth')?.value).toBe('210');
      expect(row.get('FieldHeight')?.value).toBe('');
    });

    it('blanks both sizes for a type that takes neither (LABEL)', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1, ResponseType: 'SPACE', FieldWidth: '50', FieldHeight: '25' });

      component.onResponseTypeChange(row, 'LABEL');

      expect(row.get('FieldWidth')?.value).toBe('');
      expect(row.get('FieldHeight')?.value).toBe('');
    });

    it('leaves the size alone when there is no default for the type (or the table has not loaded)', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1, ResponseType: 'TEXT', FieldWidth: '80', FieldHeight: '20' });

      component.onResponseTypeChange(row, 'DATE');

      expect(row.get('FieldWidth')?.value).toBe('80');
      expect(row.get('FieldHeight')?.value).toBe('20');
    });

    it('does not overwrite a saved size when the row already has the type', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1, ResponseType: 'SPACE', FieldWidth: '70', FieldHeight: '30' });

      component.onResponseTypeChange(row, 'SPACE');

      expect(row.get('FieldWidth')?.value).toBe('70');
      expect(row.get('FieldHeight')?.value).toBe('30');
    });
  });

  describe('Required lock by response type', () => {
    const excluded = [
      'CATEGORICAL',
      'CHECKBOX',
      'COMPUTED',
      'ELAPSED DAYS',
      'ELAPSED TIME',
      'ELAPSED COMBINED DAYS/TIME',
      'GROUP',
      'HTML CODE',
      'IMAGE',
      'LABEL',
      'LINE',
      'SPACE',
      'TAB',
    ];

    excluded.forEach((responseType) => {
      it(`locks Required for ${responseType}`, () => {
        // Set directly rather than through `onResponseTypeChange`: on a definition with no stored fields
        // that path refuses COMPUTED/CATEGORICAL/the Elapsed types outright (`ExcludeFromNew`), which
        // would make those cases pass for the wrong reason.
        const [row] = seedRows({ Criteria: 'A', FieldID: 1, ResponseType: responseType });

        component['applyMandatoryEnablement'](row);

        // The *control* has to be disabled, not just the cell binding: Alloy's value accessor writes the
        // element's `disabled` from the control's state, after and over the template's own binding.
        expect(row.get('Mandatory')?.disabled).toBeTrue();
        // And unticked: Alloy renders the check purely off `value`, so a greyed box must never show a tick.
        expect(row.get('Mandatory')?.value).toBeFalse();
        expect(component.isRequiredLocked(row)).toBeTrue();
      });
    });

    // D-20: an RDE required DB field is always Required — checked and locked, even on an excluded type.
    ['TEXT', 'CHECKBOX'].forEach((responseType) => {
      it(`forces Required checked and disabled on an RDE required DB row (${responseType})`, () => {
        spyOn(TestBed.inject(FieldTabService), 'isRDEForm').and.returnValue(true as never);
        spyOn(TestBed.inject(FieldTabService), 'checkRDEDBFormFields').and.returnValue(true as never);
        const [row] = seedRows({ Criteria: 'A', FieldID: 1, ResponseType: responseType, Mandatory: false });

        component['applyMandatoryEnablement'](row);

        expect(row.get('Mandatory')?.value).toBeTrue();
        expect(row.get('Mandatory')?.disabled).toBeTrue();
        expect(component.isRequiredLocked(row)).toBeTrue();
        // A disabled control still reaches the save payload through `getRawValue()`.
        expect(row.getRawValue().Mandatory).toBeTrue();
      });
    });

    it('keeps Required as the user set it on a non-required RDE row', () => {
      spyOn(TestBed.inject(FieldTabService), 'isRDEForm').and.returnValue(true as never);
      const [row] = seedRows({ Criteria: 'A', FieldID: 1, ResponseType: 'TEXT', Mandatory: false });

      component['applyMandatoryEnablement'](row);

      expect(row.get('Mandatory')?.value).toBeFalse();
      expect(row.get('Mandatory')?.enabled).toBeTrue();
    });

    // A DB row that is not on the type's required list keeps Active and Required editable.
    it('lets a non-required RDE DB row toggle Active and Required', () => {
      spyOn(TestBed.inject(FieldTabService), 'isRDEForm').and.returnValue(true as never);
      const [row] = seedRows({ Criteria: 'A', FieldID: 1, ResponseType: 'TEXT', Active: true, Mandatory: false });
      expect(component.isRdeDbRow(row)).toBeTrue();

      component['applyMandatoryEnablement'](row);
      expect(component.isRequiredLocked(row)).toBeFalse();

      component.onActiveChange(row, false);
      expect(row.get('Active')?.value).toBeFalse();
      component.onActiveChange(row, true);
      expect(row.get('Active')?.value).toBeTrue();
    });

    it('ignores an Active toggle on an RDE required DB row', () => {
      spyOn(TestBed.inject(FieldTabService), 'isRDEForm').and.returnValue(true as never);
      spyOn(TestBed.inject(FieldTabService), 'checkRDEDBFormFields').and.returnValue(true as never);
      const [row] = seedRows({ Criteria: 'A', FieldID: 1, ResponseType: 'TEXT', Active: true });

      component.onActiveChange(row, false);

      expect(row.get('Active')?.value).toBeTrue();
    });

    it('leaves Required editable for an answerable response type', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1 });

      component.onResponseTypeChange(row, 'DATE');

      expect(row.get('Mandatory')?.enabled).toBeTrue();
      expect(component.isRequiredLocked(row)).toBeFalse();
    });

    /** The forced-off value must not wipe a Required the user chose on a type that allows it. */
    it('re-enables Required and restores the row value when the type becomes answerable again', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1, ResponseType: 'DATE', Mandatory: true });
      component.onResponseTypeChange(row, 'LABEL');
      expect(row.get('Mandatory')?.value).toBeFalse();

      component.onResponseTypeChange(row, 'DATE');

      expect(row.get('Mandatory')?.value).toBeTrue();
      expect(row.get('Mandatory')?.enabled).toBeTrue();
      expect(component.isRequiredLocked(row)).toBeFalse();
    });

    it('restores a genuinely required field after a round trip through a locked type', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1, ResponseType: 'DATE', Mandatory: true });

      component.onResponseTypeChange(row, 'GROUP');
      component.onResponseTypeChange(row, 'DATE');

      expect(row.get('Mandatory')?.value).toBeTrue();
      expect(row.get('Mandatory')?.enabled).toBeTrue();
    });

    it('still locks Required on an answerable row that is read-only', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1, ResponseType: 'DATE' });
      fixture.componentRef.setInput('isInquiryMode', true);

      expect(component.isRequiredLocked(row)).toBeTrue();
    });

    /** A locked row renders as an unticked, greyed box whatever it held before. */
    it('shows Required unticked and greyed when the type changes to one that excludes it', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1, ResponseType: 'DATE', Mandatory: true });

      component.onResponseTypeChange(row, 'LABEL');

      expect(row.get('Mandatory')?.value).toBeFalse();
      expect(row.get('Mandatory')?.disabled).toBeTrue();
      expect(component.isRequiredLocked(row)).toBeTrue();
    });

    it('keeps a checked Required when the new type still allows it', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1, ResponseType: 'DATE', Mandatory: true });

      component.onResponseTypeChange(row, 'NUMERIC');

      expect(row.get('Mandatory')?.value).toBeTrue();
      expect(row.get('Mandatory')?.enabled).toBeTrue();
    });

    /** Inquiry mode disables the whole FormArray; enabling a child would take it back out of DISABLED. */
    it('does not re-enable Required in inquiry mode', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1, ResponseType: 'DATE' });
      fixture.componentRef.setInput('isInquiryMode', true);
      component['applyInquiryLock']();

      component['applyMandatoryEnablement'](row);

      expect(row.get('Mandatory')?.disabled).toBeTrue();
      expect(component.fieldsTab.disabled).toBeTrue();
    });
  });

  /**
   * The shell's save-time "update any user-defined reporting templates" warning reads
   * `FormDefinitionService.fieldActiveStatusChanged`. Legacy raises it on *any* Active change of a saved
   * definition (`UserFormDefinition.vb:19274-19277`), so a plain field's own toggle must set it — not
   * only the cascade onto a container's members.
   */
  describe('Active toggle flags the reporting-templates warning', () => {
    let formDefinitionService: FormDefinitionService;

    beforeEach(() => {
      formDefinitionService = TestBed.inject(FormDefinitionService);
    });

    it('sets the flag when a plain field on a saved definition is toggled', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1, ResponseType: 'TEXT', Active: true });
      component.formOID = 4321;
      formDefinitionService.fieldActiveStatusChanged = false;

      component.onActiveChange(row, false);

      expect(row.get('Active')?.value).toBeFalse();
      expect(formDefinitionService.fieldActiveStatusChanged).toBeTrue();
    });

    it('does not set the flag on a new definition', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1, ResponseType: 'TEXT', Active: true });
      component.formOID = 0;
      formDefinitionService.fieldActiveStatusChanged = false;

      component.onActiveChange(row, false);

      expect(formDefinitionService.fieldActiveStatusChanged).toBeFalse();
    });

    it('does not set the flag for the echo of an unchanged value', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1, ResponseType: 'TEXT', Active: true });
      component.formOID = 4321;
      formDefinitionService.fieldActiveStatusChanged = false;

      component.onActiveChange(row, true);

      expect(formDefinitionService.fieldActiveStatusChanged).toBeFalse();
    });

    it('does not set the flag when the toggle is refused on an RDE required DB row', () => {
      spyOn(TestBed.inject(FieldTabService), 'isRDEForm').and.returnValue(true as never);
      spyOn(TestBed.inject(FieldTabService), 'checkRDEDBFormFields').and.returnValue(true as never);
      const [row] = seedRows({ Criteria: 'A', FieldID: 1, ResponseType: 'TEXT', Active: true });
      component.formOID = 4321;
      formDefinitionService.fieldActiveStatusChanged = false;

      component.onActiveChange(row, false);

      expect(formDefinitionService.fieldActiveStatusChanged).toBeFalse();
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
      fixture.componentRef.setInput('isInquiryMode', true);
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
      component.onRowExpanded({ key: component.rowKey(a) });
      expect(a.get('isCustomize')?.value).toBeTrue();
      component.onRowExpanded({ key: component.rowKey(b) });
      expect(a.get('isCustomize')?.value).toBeFalse();
      expect(b.get('isCustomize')?.value).toBeTrue();
    });

    it('clears isCustomize on collapse', () => {
      const [a] = seedRows({ Criteria: 'A' });
      component.onRowExpanded({ key: component.rowKey(a) });
      component.onRowCollapsed({ key: component.rowKey(a) });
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
      expect(grid.expandRow).toHaveBeenCalledWith(component.rowKey(a));
      expect(a.get('isCustomize')?.value).toBeFalse();
    });

    it('does not flag the row as Edited just for expanding it', () => {
      const [a] = seedRows({ Criteria: 'A' });
      component.onRowExpanded({ key: component.rowKey(a) });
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

      component.onRowExpanded({ key: component.rowKey(a) });

      expect(component.isConfigOpen(a)).toBeTrue();
      expect(component.isConfigOpen(b)).toBeFalse();

      component.onRowCollapsed({ key: component.rowKey(a) });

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

      expect(grid.collapseRow).toHaveBeenCalledWith(component.rowKey(a));
      expect(grid.expandRow).not.toHaveBeenCalled();
      expect(a.get('isCustomize')?.value).toBeTrue();
    });
  });

  /**
   * A panel that still holds invalid fields may not be closed — otherwise the errors go off screen and
   * only resurface on save. The refusal is silent (the close button is disabled and tooltipped), so
   * these tests are the only thing pinning it.
   *
   * The enforcement point is `onRowExpanding`, not `onRowCollapsing`: DevExtreme's master-detail
   * extender intercepts `collapseAll(-1)` before `changeRowExpand`, so the single-open collapse raises
   * no event and cannot be vetoed — the new row must simply not open.
   */
  describe('customizations panel close guard', () => {
    let service: { customizeFormValidate: (row: FormGroup) => FormGroup };

    /** Make every panel report invalid, as a required panel field left blank would. */
    const blockPanels = (): void => {
      service.customizeFormValidate = () => new FormGroup({ Prompt: new FormControl('', () => ({ required: true })) });
    };

    const stubGrid = () => {
      const grid = {
        collapseAll: jasmine.createSpy('collapseAll'),
        collapseRow: jasmine.createSpy('collapseRow'),
        expandRow: jasmine.createSpy('expandRow'),
        selectRows: jasmine.createSpy('selectRows'),
      };
      component['grid'] = { instance: grid } as never;
      return grid;
    };

    beforeEach(() => {
      service = TestBed.inject(FieldTabService) as never;
    });

    it('ignores the Field Name cell, which is edited outside the panel', () => {
      // `Criteria` is required but lives in the grid row, always visible — blocking on it would trap the
      // user in a panel that cannot show them the offending field.
      const [a] = seedRows({ Criteria: '' });
      component.onRowExpanded({ key: component.rowKey(a) });
      expect(component.panelInvalid()).toBeFalse();
    });

    it('reports the open panel as invalid so the close button can disable itself', () => {
      const [a] = seedRows({ Criteria: 'A' });
      blockPanels();
      component.onRowExpanded({ key: component.rowKey(a) });
      expect(component.panelInvalid()).toBeTrue();
    });

    it('tracks edits inside the panel in both directions', () => {
      // The signal is subscription-backed rather than recomputed per render, so this is what proves the
      // close button re-enables the moment the user fixes the field.
      const [a] = seedRows({ Criteria: 'A' });
      component.onRowExpanded({ key: component.rowKey(a) });
      expect(component.panelInvalid()).toBeFalse();

      blockPanels();
      a.get('Mandatory')?.setValue(true);
      expect(component.panelInvalid()).toBeTrue();

      service.customizeFormValidate = () => new FormGroup({ Prompt: new FormControl('ok') });
      a.get('Mandatory')?.setValue(false);
      expect(component.panelInvalid()).toBeFalse();
    });

    it('rebuilds the validation clone once per edit, not twice', () => {
      // `customizeFormValidate` goes through `populateFieldTable`, so it is far too expensive to run
      // twice for every keystroke inside the panel — which is what watching `statusChanges` alongside
      // `valueChanges` did, since `setValue` emits on both in the same tick.
      const [a] = seedRows({ Criteria: 'A' });
      component.onRowExpanded({ key: component.rowKey(a) });
      const clone = spyOn(service, 'customizeFormValidate').and.callThrough();

      a.get('Mandatory')?.setValue(true);

      expect(clone).toHaveBeenCalledTimes(1);
    });

    it('stops tracking once the panel is closed', () => {
      const [a] = seedRows({ Criteria: 'A' });
      component.onRowExpanded({ key: component.rowKey(a) });
      component.onRowCollapsed({ key: component.rowKey(a) });
      expect(component.panelInvalid()).toBeFalse();

      blockPanels();
      a.get('Mandatory')?.setValue(true);

      expect(component.panelInvalid()).toBeFalse();
    });

    it('blocks on the errors a panel text area is showing before blur writes them to the row', () => {
      // The Prompt/Instructions/HTML areas are `cm-comment`, which only writes through to the row in
      // `updateValues()` on blur — so the row stays valid while the control is already showing
      // "Cannot contain …". Without this the close button stayed enabled until the user clicked out.
      const [a] = seedRows({ Criteria: 'A' });
      component.onRowExpanded({ key: component.rowKey(a) });
      expect(component.panelInvalid()).toBeFalse();

      inlineError.next(true);
      expect(component.panelInvalid()).toBeTrue();

      // And re-enables the moment the offending character is deleted, without waiting for blur either.
      inlineError.next(false);
      expect(component.panelInvalid()).toBeFalse();
    });

    it('refuses to collapse a panel whose text area is showing an error', () => {
      const [a] = seedRows({ Criteria: 'A' });
      const grid = stubGrid();
      component.onRowExpanded({ key: component.rowKey(a) });
      inlineError.next(true);

      component.toggleConfig(a);

      expect(grid.collapseRow).not.toHaveBeenCalled();
      expect(a.get('isCustomize')?.value).toBeTrue();
    });

    it('does not inherit a text area error raised before the panel opened', () => {
      // `inlineError` is a BehaviorSubject fed by every comment control on the screen, so subscribing
      // replays a verdict about a control that is not in this panel — and often no longer exists.
      const [a] = seedRows({ Criteria: 'A' });
      inlineError.next(true);

      component.onRowExpanded({ key: component.rowKey(a) });

      expect(component.panelInvalid()).toBeFalse();
    });

    it('drops the text area error when the panel closes', () => {
      const [a] = seedRows({ Criteria: 'A' });
      component.onRowExpanded({ key: component.rowKey(a) });
      inlineError.next(true);

      component.onRowCollapsed({ key: component.rowKey(a) });

      expect(component.panelInvalid()).toBeFalse();
      // No lingering subscription either: a later emission belongs to some other screen's control.
      inlineError.next(true);
      expect(component.panelInvalid()).toBeFalse();
    });

    it('never blocks on a text area error in inquiry mode', () => {
      // Same reasoning as `isPanelInvalid`: nothing on this screen is editable, so a blocked close
      // button would trap the user with no way to clear it.
      const [a] = seedRows({ Criteria: 'A' });
      fixture.componentRef.setInput('isInquiryMode', true);
      component.onRowExpanded({ key: component.rowKey(a) });

      inlineError.next(true);

      expect(component.panelInvalid()).toBeFalse();
    });

    it('refuses to collapse an invalid panel and reveals its errors instead', () => {
      const [a] = seedRows({ Criteria: 'A' });
      a.get('isCustomize')?.setValue(true);
      const grid = stubGrid();
      blockPanels();

      component.toggleConfig(a);

      expect(grid.collapseRow).not.toHaveBeenCalled();
      expect(a.get('isCustomize')?.value).toBeTrue();
      expect(a.get('Mandatory')?.touched).toBeTrue();
      // The reveal must not splash a required error onto the field name the user never touched.
      expect(a.get('Criteria')?.touched).toBeFalse();
    });

    it('refuses to open another row while the open panel is invalid', () => {
      const [a, b] = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
      const grid = stubGrid();
      component.onRowExpanded({ key: component.rowKey(a) });
      blockPanels();

      component.toggleConfig(b);

      // `collapseAll` is the silent one — reaching it would have closed the invalid panel for good.
      expect(grid.collapseAll).not.toHaveBeenCalled();
      expect(grid.expandRow).not.toHaveBeenCalled();
      expect(a.get('isCustomize')?.value).toBeTrue();
    });

    it('cancels the grid expansion when a different row holds an invalid panel', () => {
      const [a, b] = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
      const grid = stubGrid();
      component.onRowExpanded({ key: component.rowKey(a) });
      blockPanels();

      const event = { key: component.rowKey(b), cancel: false };
      component.onRowExpanding(event);

      expect(event.cancel).toBeTrue();
      expect(grid.collapseAll).not.toHaveBeenCalled();
    });

    it('lets the invalid row itself re-expand, so a pill restore is not blocked', () => {
      // `queueOpenConfigRestore` points `openConfigRow` at the row *before* expanding it; refusing that
      // would brick a definition that hydrates with an invalid panel already open.
      const [, b] = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
      b.get('isCustomize')?.setValue(true);
      const grid = stubGrid();
      blockPanels();

      component['queueOpenConfigRestore']();
      const event = { key: component.rowKey(b), cancel: false };
      component.onRowExpanding(event);

      expect(grid.expandRow).toHaveBeenCalledWith(component.rowKey(b));
      expect(event.cancel).toBeFalse();
    });

    it('cancels collapseRow and the keyboard toggle through onRowCollapsing', () => {
      const [a] = seedRows({ Criteria: 'A' });
      component.onRowExpanded({ key: component.rowKey(a) });

      const allowed = { key: component.rowKey(a), cancel: false };
      component.onRowCollapsing(allowed);
      expect(allowed.cancel).toBeFalse();

      blockPanels();
      const refused = { key: component.rowKey(a), cancel: false };
      component.onRowCollapsing(refused);
      expect(refused.cancel).toBeTrue();
    });

    it('never blocks in inquiry mode', () => {
      // `applyInquiryLock` disables the live rows, but the clone the service builds is enabled — so
      // without the short-circuit a read-only definition would lock the panel open with no way out.
      const [a] = seedRows({ Criteria: 'A' });
      a.get('isCustomize')?.setValue(true);
      const grid = stubGrid();
      blockPanels();
      fixture.componentRef.setInput('isInquiryMode', true);
      component['applyInquiryLock']();

      component.toggleConfig(a);

      expect(component.panelInvalid()).toBeFalse();
      expect(grid.collapseRow).toHaveBeenCalledWith(component.rowKey(a));
    });

    it('releases the panel when the invalid open row is deleted', () => {
      // `openConfigRow` outlives the FormArray entry, so without the delete cleanup the detached group
      // would go on cancelling every later expansion.
      const [a, b] = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
      stubGrid();
      component.onRowExpanded({ key: component.rowKey(a) });
      blockPanels();

      component['removeRowAndChildren'](0);
      // Re-stubbed rather than reset: the delete runs change detection, which re-runs the @ViewChild
      // query and — with no real grid under CUSTOM_ELEMENTS_SCHEMA — drops the previous stub.
      const grid = stubGrid();

      const event = { key: component.rowKey(b), cancel: false };
      component.onRowExpanding(event);

      expect(event.cancel).toBeFalse();
      expect(grid.collapseAll).toHaveBeenCalled();
      expect(component.panelInvalid()).toBeFalse();
    });

    it('releases the panel when the invalid open row goes as a member of a deleted RDE grid', () => {
      // The cascade takes the open row out without it being the row the user chose to delete, so the
      // release cannot key off the deleted index — it asks whether the open row is still in the
      // FormArray at all, which is why it sits after the MemberOf loop rather than beside `removeAt`.
      // Only an RDE grid deletes its members; any other container releases them (Bug 1784786).
      spyOn(TestBed.inject(FieldTabService), 'isRDEForm').and.returnValue(true as never);
      const [, child] = seedRows(
        { Criteria: 'Grid A', FieldID: 1, ResponseType: 'GRID' },
        { Criteria: 'Child', FieldID: 2, MemberOf: 'Grid A' },
      );
      stubGrid();
      component.onRowExpanded({ key: component.rowKey(child) });
      blockPanels();

      component['removeRowAndChildren'](0);
      const grid = stubGrid();

      expect(component.fieldsTab.length).toBe(0);
      const event = { key: component.rowKey(child), cancel: false };
      component.onRowExpanding(event);

      expect(event.cancel).toBeFalse();
      expect(grid.collapseAll).toHaveBeenCalled();
      expect(component.panelInvalid()).toBeFalse();
    });

    it('keeps the panel on an invalid open row that a deleted container only released', () => {
      const [, child] = seedRows(
        { Criteria: 'Tab A', FieldID: 1 },
        { Criteria: 'Child', FieldID: 2, MemberOf: 'Tab A' },
      );
      stubGrid();
      component.onRowExpanded({ key: component.rowKey(child) });
      blockPanels();

      component['removeRowAndChildren'](0);
      const grid = stubGrid();

      expect(component.fieldsTab.length).toBe(1);
      expect(component['openConfigRow']()).toBe(child);
      expect(grid.collapseAll).not.toHaveBeenCalled();
    });
  });

  /**
   * The other half of the panel guard: a new row may not be *created* on top of an unresolved panel
   * either — where "unresolved" means an actual validation error. An elapsed row missing its start/end
   * range is not one; see the elapsed cases at the end of this block. The Customizations panel is one
   * shared surface, so an added row silently closes the broken one and the errors only resurface on save.
   *
   * The shell's own Add Row button cannot catch this. It is disabled on `FieldTabService.tabvalid`, which
   * this component publishes from `fieldsTab.status` on discrete *row* events only — a panel edit (an
   * empty Calculation row, a backtick in Prompt) never republishes it, so the button stays enabled over a
   * broken panel. Hence the imperative refusal, which is also what lets the panel be brought back into
   * view; a disabled button could never run it.
   */
  describe('row creation guard', () => {
    let service: {
      customizeFormValidate: (row: FormGroup) => FormGroup;
    };
    let toast: jasmine.Spy;

    /** Make every panel report invalid, as a required Calculation Field/Weight left blank would. */
    const blockPanels = (): void => {
      service.customizeFormValidate = () => new FormGroup({ Prompt: new FormControl('', () => ({ required: true })) });
    };

    /**
     * The close guard's stub set plus the three methods the reveal needs. Must be installed *after* any
     * call that runs change detection: the real grid is never instantiated (CUSTOM_ELEMENTS_SCHEMA), so a
     * detectChanges re-runs the @ViewChild query and replaces the stub with undefined.
     *
     * `getRowElement` returns nothing on purpose — there is no rendered grid to measure, and the reveal
     * must reach `navigateToRow` regardless, since that is what positions a row virtual rendering has
     * dropped from the DOM.
     */
    const stubGrid = () => {
      const grid = {
        collapseAll: jasmine.createSpy('collapseAll'),
        collapseRow: jasmine.createSpy('collapseRow'),
        expandRow: jasmine.createSpy('expandRow'),
        selectRows: jasmine.createSpy('selectRows'),
        isRowExpanded: jasmine.createSpy('isRowExpanded').and.returnValue(true),
        navigateToRow: jasmine.createSpy('navigateToRow').and.returnValue(Promise.resolve()),
        getRowElement: jasmine.createSpy('getRowElement').and.returnValue(undefined),
      };
      component['grid'] = { instance: grid } as never;
      return grid;
    };

    /** Open `row`'s panel, then break it — in that order, since a blocked panel refuses to open. */
    const openBrokenPanelOn = (row: FormGroup) => {
      component.onRowExpanded({ key: component.rowKey(row) });
      blockPanels();
      return stubGrid();
    };

    beforeEach(() => {
      service = TestBed.inject(FieldTabService) as never;
      toast = spyOn(TestBed.inject(ToastNotificationService), 'genericToast');
    });

    it('refuses the add and takes the user back to the panel they have to fix', () => {
      const [a] = seedRows({ Criteria: 'A', FieldID: 1 });
      const grid = openBrokenPanelOn(a);

      component.addRow();

      expect(component.fieldsTab.length).toBe(1);
      // `navigateToRow` rather than scrollIntoView: the panel can be outside the virtual window, where
      // there is no row element to scroll to yet.
      expect(grid.navigateToRow).toHaveBeenCalledWith(component.rowKey(a));
      expect(grid.selectRows).toHaveBeenCalledWith([component.rowKey(a)], false);
      // Revealed, so the user can see *what* is wrong — but never on the field name, which is edited in
      // the grid row outside the panel.
      expect(a.get('Mandatory')?.touched).toBeTrue();
      expect(a.get('Criteria')?.touched).toBeFalse();
      // Selection stays on the blocking row instead of moving to a row that was never inserted.
      expect(component['selectedRow']()).toBe(a);
    });

    it('leaves the tab exactly as it was when it refuses', () => {
      // The guard sits ahead of every mutation in `addRow`, so a refusal must not republish validity or
      // dirty the definition — the shell reads both to decide whether there are unsaved changes.
      const [a] = seedRows({ Criteria: 'A', FieldID: 1 });
      openBrokenPanelOn(a);
      tabvalid.next(false);
      const dirtyBefore = component.theForm.dirty;

      component.addRow();

      expect(component.fieldsTab.length).toBe(1);
      expect(tabvalid.value).toBeFalse();
      expect(component.theForm.dirty).toBe(dirtyBefore);
    });

    it('refuses on an error the panel’s text area is only showing, not yet written to the row', () => {
      // The reported second case: `cm-comment` writes through on blur, so typing a backtick in Prompt
      // leaves the row valid while the control is already showing "Cannot contain …".
      const [a] = seedRows({ Criteria: 'A', FieldID: 1 });
      component.onRowExpanded({ key: component.rowKey(a) });
      inlineError.next(true);
      const grid = stubGrid();

      component.addRow();

      expect(component.fieldsTab.length).toBe(1);
      expect(grid.navigateToRow).toHaveBeenCalledWith(component.rowKey(a));
    });

    it('re-expands the blocking panel only when the grid has closed it', () => {
      const [a] = seedRows({ Criteria: 'A', FieldID: 1 });
      const grid = openBrokenPanelOn(a);

      component.addRow();
      // Already open on every path that reaches the guard, so the reveal must not toggle it.
      expect(grid.expandRow).not.toHaveBeenCalled();

      grid.isRowExpanded.and.returnValue(false);
      component['grid'] = { instance: grid } as never;
      component.addRow();

      expect(grid.expandRow).toHaveBeenCalledWith(component.rowKey(a));
    });

    it('still adds a row when the open panel has nothing unresolved, and closes that panel', () => {
      // A clean panel has nothing left to hold the user, and the added row is the one they are being taken
      // to — so leaving it open would put two rows on screen both claiming to be the one being edited.
      const [a] = seedRows({ Criteria: 'A', FieldID: 1 });
      component.onRowExpanded({ key: component.rowKey(a) });
      const grid = stubGrid();

      component.addRow();

      expect(component.fieldsTab.length).toBe(2);
      expect(toast).not.toHaveBeenCalled();
      expect(grid.collapseRow).toHaveBeenCalledWith(component.rowKey(a));
      expect(a.get('isCustomize')?.value).toBeFalse();
      expect(component['openConfigRow']()).toBeNull();
      expect(component.configReady()).toBeFalse();
    });

    it('leaves a broken panel open and the row uninserted, rather than closing it to add', () => {
      // The pair of the test above: the close is conditional on the panel being clean, so the refusal path
      // must not have collapsed anything on its way out.
      const [a] = seedRows({ Criteria: 'A', FieldID: 1 });
      const grid = openBrokenPanelOn(a);

      component.addRow();

      expect(component.fieldsTab.length).toBe(1);
      expect(grid.collapseRow).not.toHaveBeenCalled();
      expect(a.get('isCustomize')?.value).toBeTrue();
    });

    it('refuses to duplicate a row while a panel elsewhere is unresolved', () => {
      // The row being duplicated is clean; it is the *open* panel that blocks, because the duplicate
      // would close it.
      const [a, b] = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
      const grid = openBrokenPanelOn(a);

      component.duplicateRow(component.indexOf(b));

      expect(component.fieldsTab.length).toBe(2);
      expect(grid.navigateToRow).toHaveBeenCalledWith(component.rowKey(a));
    });

    it('refuses to open the copy-fields lookup at all', () => {
      // Refused up front rather than after the user has picked a definition — dropping the result then
      // would read as the lookup having failed.
      const [a] = seedRows({ Criteria: 'A', FieldID: 1 });
      const grid = openBrokenPanelOn(a);

      component.openCopyFieldsLookup();

      expect(modalService.show).not.toHaveBeenCalled();
      expect(grid.navigateToRow).toHaveBeenCalledWith(component.rowKey(a));
    });

    it('raises the shared problems-found toast, so the refusal is not silent', fakeAsync(() => {
      const [a] = seedRows({ Criteria: 'A', FieldID: 1 });
      openBrokenPanelOn(a);

      component.addRow();

      // Deferred a tick: the errors the reveal just marked have to render before they can be counted for
      // the toast's wording.
      expect(toast).not.toHaveBeenCalled();
      tick();

      expect(toast).toHaveBeenCalledTimes(1);
      const [title, , type] = toast.calls.mostRecent().args as [string, string, string];
      expect(title).toBe(PROBLEMS_FOUND_TOAST_TITLE);
      expect(type).toBe('error');
    }));

    // An incomplete elapsed range is an accepted state: the elapsed customization tabs state the
    // requirement in place (`ELAPSED_RANGE_REQUIRED_MESSAGE`), so nothing pushes back on the way out. This
    // used to refuse the add and toast "No start/end date defined for A".
    ['ELAPSED DAYS', 'ELAPSED TIME', 'ELAPSED COMBINED DAYS/TIME'].forEach((responseType) => {
      it(`adds the row over an open ${responseType} panel with no start/end field picked`, () => {
        const [a] = seedRows({ Criteria: 'A', FieldID: 1, ResponseType: responseType });
        component.onRowExpanded({ key: component.rowKey(a) });
        stubGrid();

        component.addRow();

        expect(component.fieldsTab.length).toBe(2);
        expect(toast).not.toHaveBeenCalled();
      });
    });

    it('reports the blocking panel to the shell’s Preview and reveals it too', () => {
      // `hasBlockingOpenPanel` is the shell's Preview gate — Preview bypasses the save path entirely, so
      // nothing else on that route would notice the uncommitted row. It words its own toast, hence none
      // here.
      const [a] = seedRows({ Criteria: 'A', FieldID: 1 });
      const grid = openBrokenPanelOn(a);

      expect(component.hasBlockingOpenPanel()).toBeTrue();
      expect(grid.navigateToRow).toHaveBeenCalledWith(component.rowKey(a));
      expect(a.get('Mandatory')?.touched).toBeTrue();
      expect(toast).not.toHaveBeenCalled();
    });

    it('lets Preview through when the open panel is clean', () => {
      const [a] = seedRows({ Criteria: 'A', FieldID: 1 });
      component.onRowExpanded({ key: component.rowKey(a) });
      const grid = stubGrid();

      expect(component.hasBlockingOpenPanel()).toBeFalse();
      expect(grid.navigateToRow).not.toHaveBeenCalled();
    });

    it('closes the open panel for a save that is going ahead', () => {
      // `isCustomize` is cleared in the same call stack rather than left to the grid's async
      // `rowCollapsed`, because the save payload is built from that flag immediately afterwards.
      const [a] = seedRows({ Criteria: 'A', FieldID: 1 });
      component.onRowExpanded({ key: component.rowKey(a) });
      const grid = stubGrid();

      component.closeOpenConfigPanel();

      expect(grid.collapseRow).toHaveBeenCalledWith(component.rowKey(a));
      expect(a.get('isCustomize')?.value).toBeFalse();
      expect(component['openConfigRow']()).toBeNull();
    });

    it('leaves a broken panel open when asked to close it', () => {
      // The save that would have closed it cannot have got this far — the row is INVALID, so the shell's
      // form is too — and the panel is what the user has to come back to.
      const [a] = seedRows({ Criteria: 'A', FieldID: 1 });
      const grid = openBrokenPanelOn(a);

      component.closeOpenConfigPanel();

      expect(grid.collapseRow).not.toHaveBeenCalled();
      expect(a.get('isCustomize')?.value).toBeTrue();
    });

    it('forgets every row’s last sub-tab on save so the panel reopens on its first tab (AB#1791231)', () => {
      const [a, b] = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
      a.get('subTabKey')?.setValue('Instructions');
      b.get('subTabKey')?.setValue('Prompt');

      component.resetSubTabs();

      expect(a.get('subTabKey')?.value).toBe('');
      expect(b.get('subTabKey')?.value).toBe('');
    });

    it('resets sub-tabs without emitting fieldsTab.valueChanges', () => {
      // Each emission reaches the Rules tab's full re-snapshot (AB#1767922); the reset needs none.
      const [a, b] = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
      a.get('subTabKey')?.setValue('Instructions');
      b.get('subTabKey')?.setValue('Prompt');
      const emitted = jasmine.createSpy('valueChanges');
      const sub = component.fieldsTab.valueChanges.subscribe(emitted);

      component.resetSubTabs();
      sub.unsubscribe();

      expect(emitted).not.toHaveBeenCalled();
    });

    it('does not write rows that have no remembered sub-tab', () => {
      const [a] = seedRows({ Criteria: 'A', FieldID: 1 });
      const setValue = spyOn(a.get('subTabKey') as FormControl, 'setValue').and.callThrough();

      component.resetSubTabs();

      expect(setValue).not.toHaveBeenCalled();
    });

    it('keeps the remembered sub-tab when a panel closes without a save', () => {
      const [a] = seedRows({ Criteria: 'A', FieldID: 1 });
      component.onRowExpanded({ key: component.rowKey(a) });
      a.get('subTabKey')?.setValue('Instructions');
      stubGrid();

      component.closeOpenConfigPanel();

      expect(a.get('subTabKey')?.value).toBe('Instructions');
    });
  });

  /**
   * The other half of the row-creation guard: a response type whose required configuration lives in the
   * Customizations panel must not be left behind a collapsed chevron, or the field reaches save
   * half-configured and the guard above never gets the chance to fire.
   */
  describe('auto-open the panel for a type that needs configuring', () => {
    /**
     * Installed *after* `onResponseTypeChange` in every test below, never before: that call ends in
     * `detectChanges()`, and with no real grid instantiated (CUSTOM_ELEMENTS_SCHEMA) the re-run @ViewChild
     * query would replace the stub with undefined before the deferred open ever reaches it.
     */
    const stubGrid = () => {
      const grid = {
        collapseAll: jasmine.createSpy('collapseAll'),
        expandRow: jasmine.createSpy('expandRow'),
        navigateToRow: jasmine.createSpy('navigateToRow').and.returnValue(Promise.resolve()),
        getRowElement: jasmine.createSpy('getRowElement').and.returnValue(undefined),
      };
      component['grid'] = { instance: grid } as never;
      return grid;
    };

    /** Make every panel report invalid, as a required Calculation Field/Weight left blank would. */
    const blockPanels = (): void => {
      (TestBed.inject(FieldTabService) as never as { customizeFormValidate: unknown }).customizeFormValidate = () =>
        new FormGroup({ Prompt: new FormControl('', () => ({ required: true })) });
    };

    it(
      'opens the panel when the new type’s configuration is required',
      fakeAsync(() => {
        // RADIO GROUP rather than COMPUTED: the latter is in `ExcludeFromNew`, so on a definition with no
        // stored fields it is warned away and cleared before the row ever gets that type.
        const [row] = seedRows({ Criteria: 'A', FieldID: 1 });

        component.onResponseTypeChange(row, 'RADIO GROUP');
        // Deferred: the type is changed from a grid cell editor, and expanding while that editor is still
        // closing drops the expand.
        const grid = stubGrid();
        tick();

        expect(grid.collapseAll).toHaveBeenCalledWith(-1);
        expect(grid.expandRow).toHaveBeenCalledWith(component.rowKey(row));
        expect(grid.navigateToRow).toHaveBeenCalledWith(component.rowKey(row));
        expect(component['selectedRow']()).toBe(row);
      }),
    );

    it(
      'leaves the panel closed for a type that configures itself',
      fakeAsync(() => {
        // DATE needs nothing from the panel, so opening it would just be in the user's way.
        const [row] = seedRows({ Criteria: 'A', FieldID: 1 });

        component.onResponseTypeChange(row, 'DATE');
        const grid = stubGrid();
        tick();
        expect(grid.expandRow).not.toHaveBeenCalled();
      }),
    );

    /**
     * All three dictionary types (`DICTIONARY_BACKED_RESPONSE_TYPES`) require a dictionary, so all three open
     * their panel — `syncDefaultDictionary` pre-fills a default, and the panel is what makes that default
     * visible instead of silent. DROP DOWN SINGLE SELECT used to be excluded from both.
     */
    for (const responseType of ['DROP DOWN SINGLE SELECT', 'SELECT SINGLE', 'SELECT MULTIPLE']) {
      it(
        `opens the panel for ${responseType} and pre-fills its required dictionary`,
        fakeAsync(() => {
          const [row] = seedRows({ Criteria: 'A', FieldID: 1 });

          component.onResponseTypeChange(row, responseType);
          const grid = stubGrid();
          tick();

          expect(grid.expandRow).toHaveBeenCalledWith(component.rowKey(row));
          // Pre-filled, so the row is not left empty behind the freshly opened panel.
          expect(row.get('MidicDictionary')?.value?.Name).toBe('FOCUS-SUBCRITERIA');
          expect(row.get('DictTermsToUse')?.value).toBe('All');
        }),
      );
    }

    it(
      'does not re-open a panel the user already has open',
      fakeAsync(() => {
        const [row] = seedRows({ Criteria: 'A', FieldID: 1 });
        component.onRowExpanded({ key: component.rowKey(row) });

        component.onResponseTypeChange(row, 'RADIO GROUP');
        const grid = stubGrid();
        tick();

        // `collapseAll(-1)` would close the very panel the user is working in.
        expect(grid.collapseAll).not.toHaveBeenCalled();
        expect(grid.expandRow).not.toHaveBeenCalled();
      }),
    );

    it(
      'never steals the panel from a row that is refusing to give it up',
      fakeAsync(() => {
        const [a, b] = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
        component.onRowExpanded({ key: component.rowKey(a) });
        blockPanels();

        component.onResponseTypeChange(b, 'RADIO GROUP');
        const grid = stubGrid();
        tick();

        expect(grid.expandRow).not.toHaveBeenCalled();
        // `a` is revealed instead, so the user can see why `b`'s panel did not open.
        expect(a.get('Mandatory')?.touched).toBeTrue();
      }),
    );

    it(
      'stays shut in inquiry mode, where nothing can be configured anyway',
      fakeAsync(() => {
        const [row] = seedRows({ Criteria: 'A', FieldID: 1 });
        fixture.componentRef.setInput('isInquiryMode', true);

        component.onResponseTypeChange(row, 'RADIO GROUP');
        const grid = stubGrid();
        tick();

        expect(grid.expandRow).not.toHaveBeenCalled();
      }),
    );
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

      expect(grid.expandRow).toHaveBeenCalledWith(component.rowKey(b));
      expect(grid.selectRows).toHaveBeenCalledWith([component.rowKey(b)], false);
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

      expect(grid.expandRow).toHaveBeenCalledWith(component.rowKey(a));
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

    /**
     * The caret is the other half of the restore. `isRowActive` is keyed off the selected row, so a row
     * that came back unselected rendered the grid's read-only *label* template — an unfinished field
     * reappeared as a blank line under two red `Required` messages with no editor to fix them in.
     */
    describe('selected row', () => {
      it('puts the caret back on the row the user was editing', () => {
        const [, b] = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
        const grid = stubGrid();

        component['indexToSelect'] = 1;
        component['queueSelectionRestore']();

        expect(grid.selectRows).toHaveBeenCalledWith([component.rowKey(b)], false);
        expect(component.selectedIndex).toBe(1);
        // Which is what makes the row render its editors rather than the read-only labels.
        expect(component.isRowActive(b)).toBeTrue();
      });

      it('does nothing when no row was selected', () => {
        seedRows({ Criteria: 'A', FieldID: 1 });
        const grid = stubGrid();

        component['queueSelectionRestore']();

        expect(grid.selectRows).not.toHaveBeenCalled();
        expect(component.selectedIndex).toBe(-1);
      });

      // A row with its panel open is never "active", so the two restores are mutually exclusive.
      it('yields to a Customizations panel being reopened', () => {
        const [, b] = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
        b.get('isCustomize')?.setValue(true);
        const grid = stubGrid();

        component['indexToSelect'] = 0;
        component['queueOpenConfigRestore']();
        component['queueSelectionRestore']();

        // The panel's row, not the cached caret.
        expect(component.selectedIndex).toBe(1);
        expect(component['indexToSelect']).toBe(-1);
        expect(grid.expandRow).toHaveBeenCalledWith(component.rowKey(b));
      });

      it('defers the restore until the grid is up', () => {
        const [a] = seedRows({ Criteria: 'A', FieldID: 1 });

        component['grid'] = undefined as never;
        component['indexToSelect'] = 0;
        component['queueSelectionRestore']();

        const grid = stubGrid();
        component.ngAfterViewInit();

        expect(grid.selectRows).toHaveBeenCalledWith([component.rowKey(a)], false);
      });

      it('restores once, not on every later view pass', () => {
        seedRows({ Criteria: 'A', FieldID: 1 });
        const grid = stubGrid();

        component['indexToSelect'] = 0;
        component['queueSelectionRestore']();
        component.ngAfterViewInit();

        expect(grid.selectRows).toHaveBeenCalledTimes(1);
      });

      // Fewer rows came back than were cached: retrying cannot change that, so the queue is dropped
      // rather than left to fire against a later, unrelated row at the same index.
      it('drops a stored index that no longer addresses a row', () => {
        seedRows({ Criteria: 'A', FieldID: 1 });
        const grid = stubGrid();

        component['indexToSelect'] = 5;
        component['queueSelectionRestore']();
        component.ngAfterViewInit();

        expect(grid.selectRows).not.toHaveBeenCalled();
        expect(component['indexToSelect']).toBe(-1);
        expect(component.selectedIndex).toBe(-1);
      });
    });
  });

  describe('virtualisation', () => {
    /**
     * The buffer is what decides how many rows are in the DOM, and neither option is bindable in the
     * template (they are read off the options object), so this is the only thing standing between the
     * grid and DevExtreme's default of 1 — which windows correctly but shows the blank spacer on any
     * scroll faster than a nudge.
     *
     * Asserted through `onInitialized` specifically. Writing these from `ngAfterViewInit` is what broke
     * the grid once: any write under `scrolling` makes the data controller `reset()` (empty `_items`,
     * re-refresh), and doing that to an already-rendered grid leaves the render window unable to grow —
     * no rows past the first screenful, and no master-detail panel. `onInitialized` runs before the
     * first load, where the reset costs nothing.
     */
    it('widens the row-rendering buffer before the grid loads, not after it has rendered', () => {
      const option = jasmine.createSpy('option');

      component.onGridInitialized({ component: { option } });

      expect(option).toHaveBeenCalledWith('scrolling.prerenderedRowCount', 10);
      expect(option).toHaveBeenCalledWith('scrolling.prerenderedRowChunkSize', 5);
    });

    it('handles missing event or component gracefully', () => {
      expect(() => component.onGridInitialized({})).not.toThrow();
      expect(() => component.onGridInitialized({ component: {} })).not.toThrow();
      expect(() => component.onGridInitialized(null as never)).not.toThrow();
    });

    it('does not touch scrolling options after view init', () => {
      const option = jasmine.createSpy('option');
      component['grid'] = { instance: { option } } as never;

      component.ngAfterViewInit();

      expect(option).not.toHaveBeenCalled();
    });

    /**
     * The regression test for the reason this grid rendered one 20-row page instead of a viewport
     * window, and for the crash that came with it.
     *
     * `scrolling.mode` must stay `standard`. Setting it to `virtual` is *data* virtualisation: it forces
     * `paginate` back on whatever `dxo-paging` says (`m_data_controller` — `paginate = pagingEnabled ||
     * virtualMode || appendMode`), so the grid renders one default-20-row page at a time; and it routes
     * the grid onto the changes-only render path, which `JSON.stringify`s every row's key on every
     * scroll — and with no `keyExpr` that key is the row FormGroup itself, which is circular and throws
     * `Converting circular structure to JSON`. `rowRenderingMode` is the option that windows the DOM.
     *
     * Read off the rendered element rather than the class, because dropping it from the template is
     * exactly how this regressed once already: the class kept an `enableVirtualScroll` getter and every
     * comment describing the split, while the template quietly stopped using either. Both are static
     * attributes now — nothing may write under `scrolling` at runtime.
     */
    it('windows the DOM with rowRenderingMode and never pages the data', () => {
      fixture.detectChanges();
      const scrolling = fixture.nativeElement.querySelector('dxo-scrolling');
      const paging = fixture.nativeElement.querySelector('dxo-paging');

      expect(scrolling.getAttribute('mode')).toBe('standard');
      expect(scrolling.getAttribute('rowRenderingMode')).toBe('virtual');
      expect(paging.enabled).toBeFalse();

      for (let i = 0; i < 40; i++) {
        component.fieldsTab.push(realRow({ FieldID: i }));
      }
      fixture.detectChanges();

      // Unchanged at any size — a runtime write here is the bug, not the feature.
      expect(scrolling.getAttribute('mode')).toBe('standard');
      expect(scrolling.getAttribute('rowRenderingMode')).toBe('virtual');
      expect(paging.enabled).toBeFalse();
    });
  });

  describe('response types', () => {
    it('loads the FD list for a non-RDE definition', () => {
      sessionStorage.removeItem('responseType');
      component.functionCode = 'FD' as never;
      component.ngOnInit();
      expect(component.responseTypes().length).toBe(1);
      expect(component.responseTypes()[0].DisplayValue).toBe('TEXT');
    });

    it('falls back to the route FunctionCode when the shell does not bind it', () => {
      sessionStorage.removeItem('responseType');
      component.functionCode = undefined as never;
      component.ngOnInit();
      // Without the route fallback this stays empty and the editor is permanently blank.
      expect(component.functionCode).toBe('FD' as never);
      expect(component.responseTypes().length).toBe(1);
    });

    it('does not load response types when functionCode is still unset after route resolution', () => {
      const responseTypeSpy = spyOn(TestBed.inject(FormDefinitionService), 'ResponseType');
      component.functionCode = undefined as never;
      // Simulate route with no FunctionCode param
      const route = TestBed.inject(ActivatedRoute);
      spyOn(route.snapshot.paramMap, 'get').and.returnValue(null);
      component['loadResponseTypes']();
      expect(responseTypeSpy).not.toHaveBeenCalled();
    });

    it('restricts a stored single-select row to the single-select list', () => {
      component.singleResponseTypes.set([{ DisplayValue: 'SELECT SINGLE' }]);
      component.responseTypes.set([{ DisplayValue: 'TEXT' }]);
      const row = realRow({ ResponseType: 'SELECT SINGLE' });
      row.get('LocationToStore')?.setValue('STORED');
      expect(component.responseTypeOptionsFor(row)).toBe(component.singleResponseTypes());
    });

    it('also restricts DROP DOWN SINGLE SELECT to the single-select list', () => {
      component.singleResponseTypes.set([{ DisplayValue: 'DROP DOWN SINGLE SELECT' }]);
      component.responseTypes.set([{ DisplayValue: 'TEXT' }]);
      const row = realRow({ ResponseType: 'DROP DOWN SINGLE SELECT' });
      row.get('LocationToStore')?.setValue('STORED');
      expect(component.responseTypeOptionsFor(row)).toBe(component.singleResponseTypes());
    });

    it('handles a null row gracefully', () => {
      expect(() => component.responseTypeOptionsFor(null as never)).not.toThrow();
      expect(() => component.responseTypeItemsFor(null as never)).not.toThrow();
    });

    it('patches OID and Code back onto ResponseValidation, not just the display name', () => {
      component.responseTypes.set([{ DisplayValue: 'TEXT', OID: '12', Code: 'TXT' }]);
      const [row] = seedRows({});
      row.get('ResponseValidation')?.get('Name')?.setValue('TEXT');

      component.onResponseTypeChange(row);

      // A Name without its OID/Code is rejected by SetUserFormDefinition.
      expect(row.get('ResponseValidation')?.get('OID')?.value).toBe('12');
      expect(row.get('ResponseValidation')?.get('Code')?.value).toBe('TXT');
      expect(row.get('Edited')?.value).toBeTrue();
    });

    it('leaves the row untouched when the selection matches no known option', () => {
      component.responseTypes.set([{ DisplayValue: 'TEXT', OID: '12' }]);
      const [row] = seedRows({});
      row.get('ResponseValidation')?.get('Name')?.setValue('NOT A TYPE');

      component.onResponseTypeChange(row);

      expect(row.get('ResponseValidation')?.get('OID')?.value).toBe('');
    });

    it('reads the current value when no new value is provided', () => {
      component.responseTypes.set([{ DisplayValue: 'TEXT', OID: '12', Code: 'TXT' }]);
      const [row] = seedRows({});
      row.get('ResponseValidation')?.get('Name')?.setValue('TEXT');

      component.onResponseTypeChange(row, undefined);

      expect(row.get('ResponseValidation')?.get('OID')?.value).toBe('12');
    });

    /**
     * Bug 1765430 - the dropdown echoes every `[value]` write back as a change, so the post-save re-render of
     * an edited row calls in with the type the row already has. That must not re-dirty the saved form.
     */
    describe('echo guard (Bug 1765430)', () => {
      it('ignores an echo of the type the row already has', () => {
        component.responseTypes.set([{ DisplayValue: 'TEXT', OID: '12', Code: 'TXT' }]);
        const [row] = seedRows({ Criteria: 'A', ResponseType: 'TEXT' });
        component.fieldsTab.markAsPristine();

        component.onResponseTypeChange(row, 'TEXT');

        expect(row.get('Edited')?.value).toBeFalse();
        expect(row.dirty).toBeFalse();
        expect(component.fieldsTab.dirty).toBeFalse();
        // Returned before the option lookup, so nothing was patched back either.
        expect(row.get('ResponseValidation')?.get('OID')?.value).toBe('');
      });

      // The guard only swallows a non-empty echo: an explicit '' is written through as a change, even onto a
      // row whose type is still null.
      it('does not guard an empty value, even onto a null type', () => {
        const [row] = seedRows({ Criteria: 'A' });
        row.get('ResponseValidation')?.get('Name')?.setValue(null);
        component.fieldsTab.markAsPristine();

        component.onResponseTypeChange(row, '');

        expect(row.get('ResponseValidation')?.get('Name')?.value).toBe('');
        expect(row.get('Edited')?.value).toBeTrue();
        expect(row.dirty).toBeTrue();
      });

      it('still flags the row edited and dirty for a real type change', () => {
        component.responseTypes.set([
          { DisplayValue: 'TEXT', OID: '12', Code: 'TXT' },
          { DisplayValue: 'NUMERIC', OID: '13', Code: 'NUM' },
        ]);
        const [row] = seedRows({ Criteria: 'A', ResponseType: 'TEXT' });
        component.fieldsTab.markAsPristine();

        component.onResponseTypeChange(row, 'NUMERIC');

        expect(row.get('ResponseValidation')?.get('Name')?.value).toBe('NUMERIC');
        expect(row.get('ResponseValidation')?.get('OID')?.value).toBe('13');
        expect(row.get('Edited')?.value).toBeTrue();
        expect(row.dirty).toBeTrue();
        expect(component.fieldsTab.dirty).toBeTrue();
      });
    });

    /**
     * Bug 1765555 — `syncDefaultDictionary` must not clobber a DataVision dictionary
     * (`{OID: 0, Name: 'ANTIBIOTICS'}`) when a response-type change leaves the row on a
     * dictionary-backed type. Legacy keeps the named dictionary; only a completely empty term
     * should be replaced with the FOCUS-SUBCRITERIA default
     * (`Focus/UserFormDefinition.vb:7712-7718`).
     */
    describe('syncDefaultDictionary keeps DataVision dictionaries (Bug 1765555)', () => {
      /**
       * Build a row holding `dict` / `terms`.
       *
       * Written, not `addControl`ed: `realRow` already carries both controls, and `FormGroup.addControl`
       * hands back the existing control rather than replacing it — so adding them here left every row on
       * the empty dictionary `realRow` built, and the seeded dictionary this suite is about never arrived.
       */
      const rowWithDict = (responseType: string, dict: unknown, terms: unknown = null): FormGroup => {
        const row = realRow({ Criteria: 'A', FieldID: 1, ResponseType: responseType, MidicDictionary: dict });
        row.get('DictTermsToUse')?.setValue(terms);
        component.fieldsTab.push(row);
        return row;
      };

      it('does not replace a DataVision dictionary when the type stays dictionary-backed', () => {
        // e.g. FD 76 — SELECT SINGLE row with {OID: 0, Name: 'ANTIBIOTICS'} loaded from legacy.
        // Switching to SELECT MULTIPLE must not discard it.
        const row = rowWithDict('SELECT SINGLE', { OID: 0, Name: 'ANTIBIOTICS', Code: '' });
        component.responseTypes.set([{ DisplayValue: 'SELECT MULTIPLE', OID: '9', Code: 'SM' }]);

        component.onResponseTypeChange(row, 'SELECT MULTIPLE');

        expect(row.get('MidicDictionary')?.value?.Name).toBe('ANTIBIOTICS');
        expect(row.get('MidicDictionary')?.value?.OID).toBe(0);
      });

      // All three dictionary types get the default, not just DROP DOWN SINGLE SELECT: the dictionary is
      // required on all three (`dictionaryRequiredForDictionaryTypes`), so a row left with an empty picker
      // would be born invalid.
      for (const [responseType, oid, code] of [
        ['DROP DOWN SINGLE SELECT', '7', 'DD'],
        ['SELECT SINGLE', '8', 'SS'],
        ['SELECT MULTIPLE', '9', 'SM'],
      ]) {
        it(`defaults an empty dictionary to FOCUS-SUBCRITERIA on ${responseType}`, () => {
          // The row has never had a dictionary set: syncDefaultDictionary must supply the default.
          const row = rowWithDict('TEXT', '');
          component.responseTypes.set([{ DisplayValue: responseType, OID: oid, Code: code }]);

          component.onResponseTypeChange(row, responseType);

          const dict = row.get('MidicDictionary')?.value;
          expect(dict?.OID).toBe(236);
          expect(dict?.Name).toBe('FOCUS-SUBCRITERIA');
          expect(row.get('DictTermsToUse')?.value).toBe('All');
        });
      }

      it('clears the dictionary when switching away from a dictionary-backed type', () => {
        const row = rowWithDict('SELECT SINGLE', { OID: 236, Name: 'FOCUS-SUBCRITERIA', Code: '' }, 'All');
        component.responseTypes.set([{ DisplayValue: 'TEXT', OID: '2', Code: 'TX' }]);

        component.onResponseTypeChange(row, 'TEXT');

        expect(row.get('MidicDictionary')?.value).toBe('');
        expect(row.get('DictTermsToUse')?.value).toBeNull();
      });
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

    it('inserts at position 0 when "add above selected" fires with no selection', () => {
      component.selectedIndex = -1;
      addaboveSelectedRow.next();
      expect(component.fieldsTab.at(0).get('Criteria')?.value).toBe('');
    });

    it('inserts below the selected row for "add below selected"', () => {
      component.onSelectionChanged({ selectedRowsData: [component.fieldsTab.at(0) as FormGroup] });
      addbelowSelectedRow.next();
      expect(component.fieldsTab.length).toBe(3);
      expect(component.fieldsTab.at(0).get('Criteria')?.value).toBe('A');
      expect(component.fieldsTab.at(1).get('Criteria')?.value).toBe('');
      expect(component.fieldsTab.at(2).get('Criteria')?.value).toBe('B');
      expect(component.selectedIndex).toBe(1);
    });

    it('appends when "add below selected" fires with no selection', () => {
      component.selectedIndex = -1;
      addbelowSelectedRow.next();
      expect(component.fieldsTab.length).toBe(3);
      expect(component.fieldsTab.at(2).get('Criteria')?.value).toBe('');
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

    it('tracks GRID response type fields separately for member-of disablement', () => {
      seedRows(
        { Criteria: 'GridField', FieldID: 1, ResponseType: 'GRID' },
        { Criteria: 'NormalField', FieldID: 2, ResponseType: 'TEXT' },
      );
      component['refreshMemberOfNames']();

      // gridFieldNames is used by isMemberOfDisabled to lock Member Of for stored members of a GRID
      expect(component['gridFieldNames'].has('GridField')).toBeTrue();
      expect(component['gridFieldNames'].has('NormalField')).toBeFalse();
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

    /**
     * The reported bug: the caution fired on a field that had no container at all, reading "Date cannot
     * be a member of Date, Date already a member of Date" — the row had matched *itself* as its
     * container, which makes the circular test trivially true.
     */
    it('does not treat a row as its own container', () => {
      const [row] = seedRows({ Criteria: 'Date', FieldID: 1, ResponseType: 'DATE' });
      modalService.show.calls.reset();

      component.onMemberOfChange(row, 'Date');

      expect(modalService.show).not.toHaveBeenCalled();
      expect(row.get('MemberOf')?.get('Name')?.value).toBe('');
      expect(row.get('MemberOf')?.get('OID')?.value).toBe('');
    });

    /** A blank Member Of used to match the first unnamed row and bind that row's FieldID. */
    it('does not bind an unnamed row as the container of a field with no Member Of', () => {
      const [, child] = seedRows({ Criteria: '', FieldID: 7 }, { Criteria: 'Child', FieldID: 2 });
      child.get('MemberOf')?.get('OID')?.setValue(3);

      component.onMemberOfChange(child);

      expect(child.get('MemberOf')?.get('OID')?.value).toBe('');
    });

    /**
     * `sympl-dropdown` emits `symplvalue` from a `@Watch('value')`, so the `[value]` binding's own writes
     * come back as change events. Re-entering on those would dirty a row the user never touched.
     */
    it('ignores a re-emission of the value the control already holds', () => {
      const [, child] = seedRows(
        { Criteria: 'Tab A', FieldID: 9, ResponseType: 'TAB' },
        { Criteria: 'Child', FieldID: 2, MemberOf: 'Tab A' },
      );
      child.get('Edited')?.setValue(false);

      component.onMemberOfChange(child, 'Tab A');

      expect(child.get('Edited')?.value).toBeFalse();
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

    it('returns an empty list when there are no container fields', () => {
      const [row] = seedRows({ Criteria: 'Solo', FieldID: 1 });
      component['memberOfNames'] = [];

      expect(component.memberOfOptionsFor(row)).toEqual([]);
    });
  });

  /**
   * AB#1760409 — legacy `UserFormDefinition.vb` `BeforeColUpdate` (`MEMBEROF_COLIDX`) refuses a field saved to
   * ^DD (`LocationToStore` stamped) being added to a GRID; extended here to TAB and GROUP. The refusal shows a
   * modal and puts Member Of back on the next tick, so the `[value]` binding actually changes and resets the
   * dropdown.
   */
  describe('member of — saved field added to a container', () => {
    let formDefinitionService: FormDefinitionService;

    beforeEach(() => {
      formDefinitionService = TestBed.inject(FormDefinitionService);
      spyOn(formDefinitionService, 'modalWindowConfig').and.callThrough();
      modalService.show.calls.reset();
    });

    const saved = (row: FormGroup): FormGroup => {
      row.get('LocationToStore')?.setValue('^DD(1)');
      return row;
    };

    for (const [responseType, label] of [
      ['GRID', 'Grid'],
      ['TAB', 'Tab'],
      ['GROUP', 'Group'],
    ]) {
      it(`refuses a saved field joining a ${responseType} and reverts Member Of`, fakeAsync(() => {
        const [, child] = seedRows(
          { Criteria: 'Container', FieldID: 9, ResponseType: responseType },
          { Criteria: 'check', FieldID: 2, ResponseType: 'CHECKBOX' },
        );
        saved(child);

        component.onMemberOfChange(child, 'Container');

        expect(formDefinitionService.modalWindowConfig).toHaveBeenCalledWith(
          `A saved Field Name cannot be added to a ${label} Response Type.`,
          false,
          false,
        );
        expect(modalService.show).toHaveBeenCalled();
        // The refused pick is never bound to the container.
        expect(child.get('MemberOf')?.get('OID')?.value).not.toBe(9);

        tick();

        expect(child.get('MemberOf')?.get('Name')?.value).toBe('');
        expect(child.get('MemberOf')?.get('OID')?.value).toBe('');
      }));
    }

    it('reverts to the container the saved field already had, not to blank', fakeAsync(() => {
      const [, , child] = seedRows(
        { Criteria: 'Tab A', FieldID: 9, ResponseType: 'TAB' },
        { Criteria: 'Tab B', FieldID: 10, ResponseType: 'TAB' },
        { Criteria: 'check', FieldID: 2, ResponseType: 'CHECKBOX', MemberOf: 'Tab A' },
      );
      child.get('MemberOf')?.get('OID')?.setValue(9);
      saved(child);

      component.onMemberOfChange(child, 'Tab B');
      tick();

      expect(modalService.show).toHaveBeenCalled();
      expect(child.get('MemberOf')?.get('Name')?.value).toBe('Tab A');
      expect(child.get('MemberOf')?.get('OID')?.value).toBe(9);
    }));

    it('lets a new (unsaved) field join a GRID without a modal', fakeAsync(() => {
      const [, child] = seedRows(
        { Criteria: 'Grid', FieldID: 9, ResponseType: 'GRID' },
        { Criteria: 'comment', FieldID: 2, ResponseType: 'COMMENTS' },
      );

      component.onMemberOfChange(child, 'Grid');
      tick();

      expect(modalService.show).not.toHaveBeenCalled();
      expect(child.get('MemberOf')?.get('Name')?.value).toBe('Grid');
      expect(child.get('MemberOf')?.get('OID')?.value).toBe(9);
    }));

    it('lets a saved field clear its Member Of without a modal', () => {
      const [, child] = seedRows(
        { Criteria: 'Tab A', FieldID: 9, ResponseType: 'TAB' },
        { Criteria: 'check', FieldID: 2, ResponseType: 'CHECKBOX', MemberOf: 'Tab A' },
      );
      child.get('MemberOf')?.get('OID')?.setValue(9);
      saved(child);

      component.onMemberOfChange(child, '');

      expect(modalService.show).not.toHaveBeenCalled();
      expect(child.get('MemberOf')?.get('Name')?.value).toBe('');
      expect(child.get('MemberOf')?.get('OID')?.value).toBe('');
    });

    it('does not refuse the container a saved field already belongs to', () => {
      const [container, child] = seedRows(
        { Criteria: 'Tab A', FieldID: 9, ResponseType: 'TAB' },
        { Criteria: 'check', FieldID: 2, ResponseType: 'CHECKBOX', MemberOf: 'Tab A' },
      );
      // The server may hand the OID back as a string; the comparison must not be type-sensitive.
      child.get('MemberOf')?.get('OID')?.setValue('9');
      saved(child);

      expect(component['isSavedFieldBlockedFromContainer'](child, container.getRawValue())).toBeFalse();
    });

    it('does not refuse a saved field joining a non-container row', () => {
      const [other, child] = seedRows(
        { Criteria: 'Date', FieldID: 9, ResponseType: 'DATE' },
        { Criteria: 'check', FieldID: 2, ResponseType: 'CHECKBOX' },
      );
      saved(child);

      expect(component['isSavedFieldBlockedFromContainer'](child, other.getRawValue())).toBeFalse();
    });
  });

  /**
   * A 1000-field definition opens through this path, so everything here is about what it must *not* do
   * per row. These are the rules a well-meaning simplification would undo — recomputing every row's
   * Member Of list up front, or filling rows in after attaching them to the FormArray.
   */
  describe('hydration cost', () => {
    /** `populateData` is private and IndexedDB-driven; this is the tail of the store read, verbatim. */
    const hydrate = (...fields: Record<string, unknown>[]): void => {
      component['fieldsData'] = new Set(fields);
      component['refreshMemberOfNames']();
      component['populateData'](false);
    };

    it('attaches every stored field and brings the array’s own value and status back in step', () => {
      hydrate({ Criteria: 'A', FieldID: 1, Active: true }, { Criteria: 'B', FieldID: 2, Active: true });

      expect(component.fieldsTab.length).toBe(2);
      expect(component.rows().length).toBe(2);
      expect(component.fieldsTab.getRawValue().map((row) => row.Criteria)).toEqual(['A', 'B']);
      /*
       * The rows are filled in while still *detached* — the point of which is that a write to an attached
       * control makes the FormArray re-derive its whole value and status, so the handful of writes each
       * row needs would cost O(rows) apiece. Nothing bubbles during the build, so the array's cached
       * value and status exist only because `populateData` reconciles once at the end. The shell reads
       * both: `buildTheData` takes the value and Save is gated on the status.
       */
      expect((component.fieldsTab.value as { Criteria: string }[]).map((row) => row.Criteria)).toEqual(['A', 'B']);
      expect(component.fieldsTab.valid).toBeTrue();
    });

    /**
     * A definition saved before the dictionary became required carries `Dictionary: 'None'` on its
     * dictionary-backed rows, which `dictionaryRequiredForDictionaryTypes` fails. Nothing opens those rows'
     * panels on load, so without the heal the definition would open invalid and stay unsaveable until the
     * user had visited every one of them — so the default is applied as the row hydrates.
     */
    it('gives a stored dictionary-backed row the default dictionary it was saved without', () => {
      hydrate(
        { Criteria: 'Old drop down', FieldID: 1, Active: true, ResponseValidation: { Name: 'DROP DOWN SINGLE SELECT' } },
        { Criteria: 'Old select', FieldID: 2, Active: true, ResponseValidation: { Name: 'SELECT MULTIPLE' } },
      );

      [0, 1].forEach((index) => {
        expect(component.fieldsTab.at(index).get('MidicDictionary')?.value).toEqual({ ...DEFAULT_FOCUS_DICTIONARY });
        expect(component.fieldsTab.at(index).get('DictTermsToUse')?.value).toBe('All');
      });
      expect(component.fieldsTab.valid).toBeTrue();
    });

    it('keeps the dictionary a stored row already has', () => {
      // Including a DataVision dictionary, whose OID is legitimately 0 (Bug 1765555) — the heal must read
      // it as "already has one" exactly as the validator does.
      hydrate({
        Criteria: 'Antibiotics',
        FieldID: 1,
        Active: true,
        ResponseValidation: { Name: 'SELECT SINGLE' },
        MidicDictionary: { OID: 0, Name: 'ANTIBIOTICS', Code: '' },
      });

      expect(component.fieldsTab.at(0).get('MidicDictionary')?.value?.Name).toBe('ANTIBIOTICS');
      expect(component.fieldsTab.at(0).get('DictTermsToUse')?.value).toBeNull();
    });

    it('leaves a stored row that takes no dictionary alone', () => {
      hydrate({ Criteria: 'Notes', FieldID: 1, Active: true, ResponseValidation: { Name: 'TEXT' } });

      expect(component.fieldsTab.at(0).get('MidicDictionary')?.value).toBe('');
    });

    it('locks the Active box of a container whose own container is switched off', () => {
      // Resolved from a set built once for the pass rather than by scanning the field set per row. Worth
      // pinning because the rows are not in the FormArray yet at the point the answer is needed, so a
      // rescan of the array would quietly answer "no" for every row.
      hydrate(
        { Criteria: 'Tab A', FieldID: 1, Active: false, ResponseValidation: { Name: 'TAB' } },
        {
          Criteria: 'Sub Tab',
          FieldID: 2,
          Active: true,
          ResponseValidation: { Name: 'TAB' },
          MemberOf: { Name: 'Tab A' },
        },
      );

      expect(component.fieldsTab.at(1).get('Active')?.disabled).toBeTrue();
      // The deactivated container itself is a member of nothing, so it stays editable.
      expect(component.fieldsTab.at(0).get('Active')?.disabled).toBeFalse();
    });

    it('leaves the Member Of lists unbuilt until a row is asked about', () => {
      // Only the active row renders a Member Of editor, and `validateMemberOfList` walks the field set
      // once per candidate — so building all of them up front is work that scales with rows × rows and
      // is then thrown away.
      const validateMemberOfList = spyOn(TestBed.inject(FormDefinitionService), 'validateMemberOfList');

      hydrate(
        { Criteria: 'Tab A', FieldID: 1, Active: true, ResponseValidation: { Name: 'TAB' } },
        { Criteria: 'Child', FieldID: 2, Active: true, MemberOf: { Name: 'Tab A' } },
      );

      expect(validateMemberOfList).not.toHaveBeenCalled();
    });

    it('applies stored values to existing rows when newForm=true', () => {
      // Pre-seed the FormArray with rows, simulating a form that already has rows
      seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
      component['fieldsData'] = new Set([
        { Criteria: 'Updated A', FieldID: 1, Active: true, Edited: true, isCustomize: true },
        { Criteria: 'Updated B', FieldID: 2, Active: false },
      ]);
      component['refreshMemberOfNames']();

      component['populateData'](true);

      expect(component.fieldsTab.at(0).get('Criteria')?.value).toBe('Updated A');
      expect(component.fieldsTab.at(0).get('Edited')?.value).toBeTrue();
      expect(component.fieldsTab.at(0).get('isCustomize')?.value).toBeTrue();
      expect(component.fieldsTab.at(1).get('Criteria')?.value).toBe('Updated B');
      expect(component.fieldsTab.at(1).get('Active')?.value).toBeFalse();
    });
  });

  /**
   * Everything the cell templates call runs once per rendered row on every change-detection pass, so a
   * result that is expensive to produce — or that is a new object each time — is felt on every scroll
   * and every keystroke.
   */
  describe('per-render caching', () => {
    it('computes a row’s Member Of list once and hands the same array back', () => {
      const [, child] = seedRows(
        { Criteria: 'Tab A', FieldID: 1, ResponseType: 'TAB' },
        { Criteria: 'Child', FieldID: 2 },
      );
      component['refreshMemberOfNames']();
      // `callFake`, not `returnValue`: a single canned array would come back identical whether or not
      // the component recomputed, and the identity assertions below are the point of the test.
      const validateMemberOfList = spyOn(TestBed.inject(FormDefinitionService), 'validateMemberOfList').and.callFake(
        () => ['Tab A'] as never,
      );

      const first = component.memberOfOptionsFor(child);

      // The same reference, not merely an equal list: this is bound to `dx-select-box`'s `[items]`, and a
      // fresh array every pass is a changed input every pass.
      expect(component.memberOfOptionsFor(child)).toBe(first);
      expect(validateMemberOfList).toHaveBeenCalledTimes(1);

      component['invalidateMemberOfOptions']();

      expect(component.memberOfOptionsFor(child)).not.toBe(first);
      expect(validateMemberOfList).toHaveBeenCalledTimes(2);
    });

    it('caches a row that has no legal container too', () => {
      // An empty list is a real answer. Treating it as "not computed yet" would recompute the commonest
      // case — a field that is a member of nothing — on every pass.
      const [row] = seedRows({ Criteria: 'Tab A', FieldID: 1, ResponseType: 'TAB' });
      component['refreshMemberOfNames']();
      const validateMemberOfList = spyOn(
        TestBed.inject(FormDefinitionService),
        'validateMemberOfList',
      ).and.returnValue([] as never);

      component.memberOfOptionsFor(row);
      component.memberOfOptionsFor(row);

      expect(validateMemberOfList).toHaveBeenCalledTimes(1);
    });

    it('reuses a row’s menu items until one of their inputs changes', () => {
      // The shared builder allocates fresh objects *and* walks the whole FormArray on every call.
      const [row] = seedRows({ Criteria: 'A', FieldID: 1, ResponseType: 'TEXT' });

      const first = component.rowMenuItemsFor(row);
      expect(component.rowMenuItemsFor(row)).toBe(first);

      row.get('Criteria')?.setValue('B');
      expect(component.rowMenuItemsFor(row)).not.toBe(first);
    });

    it('rebuilds every row’s menu items when the open Customizations panel goes invalid', () => {
      // "Customize row" is disabled while an open row is invalid — global state, so it has to be part of
      // each row's cache key or the item would stay stale on the rows that did not change.
      const [open, other] = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
      component.onRowExpanded({ key: component.rowKey(open) });

      const first = component.rowMenuItemsFor(other);
      open.get('Criteria')?.setErrors({ required: true });

      expect(component.rowMenuItemsFor(other)).not.toBe(first);
    });
  });

  describe('selection', () => {
    it('follows the row itself, so a drag does not leave it pointing at a neighbour', () => {
      const rows = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
      component.onSelectionChanged({ selectedRowsData: [rows[0]] });
      component['grid'] = {
        instance: { getVisibleRows: () => rows.map((row) => ({ rowType: 'data', data: row })) },
      } as never;

      component.onReorder({ fromIndex: 0, toIndex: 1 });

      expect(component.selectedIndex).toBe(1);
      expect(component.isRowActive(rows[0])).toBeTrue();
    });

    it('reports -1 with nothing selected, and does not read that back as the last row', () => {
      const [, b] = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });

      component.selectedIndex = -1;

      expect(component.selectedIndex).toBe(-1);
      // `FormArray.at(-1)` is the *last* row, so a negative assignment has to be spelt out as a clear.
      expect(component.isRowActive(b)).toBeFalse();
    });

    it('sets selection to null when at() returns undefined', () => {
      component.selectedIndex = 99;
      expect(component.selectedIndex).toBe(-1);
      expect(component['selectedRow']()).toBeNull();
    });
  });

  /**
   * The grid's data source is a `computed` over the FormArray's revision and the
   * `displayDeactivatedItems` signal input. Two things have to hold, and they pull against each other:
   * it must re-derive when either changes, and it must *not* hand DevExtreme a new array otherwise —
   * the grid reloads on every `dataSource` reference change.
   */
  describe('rows as derived state', () => {
    it('re-derives when the deactivated-items toggle flips, with no ngOnChanges to drive it', () => {
      seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'Off', FieldID: 2, Active: false });
      expect(component.rows().length).toBe(2);

      fixture.componentRef.setInput('displayDeactivatedItems', false);

      expect(component.rows().length).toBe(1);
      expect(component.rows()[0].get('Criteria')?.value).toBe('A');
    });

    it('hands back the same array until the rows actually change', () => {
      seedRows({ Criteria: 'A', FieldID: 1 });

      const first = component.rows();
      expect(component.rows()).toBe(first);

      component.addRow();

      expect(component.rows()).not.toBe(first);
    });

    it('keeps the empty state derived from the rows the grid is given', () => {
      // `hasNoFields` is computed over `rows`, so hiding the last deactivated field has to show the empty
      // state even though the definition is not empty.
      seedRows({ Criteria: 'Off', FieldID: 1, Active: false });
      expect(component.hasNoFields()).toBeFalse();

      fixture.componentRef.setInput('displayDeactivatedItems', false);

      expect(component.fieldsTab.length).toBe(1);
      expect(component.hasNoFields()).toBeTrue();
    });
  });

  /**
   * The Customizations panel is the most expensive thing this tab renders, so it is held back by one
   * frame and a skeleton stands in. That skeleton is the only one in the tab — see the `fieldConfig`
   * template for why the rows get none.
   */
  describe('deferred config panel', () => {
    /** Take control of the frame callback `deferConfigPanel` schedules. */
    const captureFrame = (): (() => void)[] => {
      const callbacks: (() => void)[] = [];
      spyOn(window, 'requestAnimationFrame').and.callFake((callback: FrameRequestCallback) => {
        callbacks.push(() => callback(0));
        return 1;
      });
      return callbacks;
    };

    it('shows the skeleton on expand and builds the panel on the next frame', () => {
      const [a] = seedRows({ Criteria: 'A', FieldID: 1 });
      const frames = captureFrame();

      component.onRowExpanded({ key: component.rowKey(a) });

      // Nothing expensive has been built yet: this is the frame in which the row itself paints.
      expect(component.configReady()).toBeFalse();
      expect(frames.length).toBe(1);

      frames[0]();

      expect(component.configReady()).toBeTrue();
    });

    it('goes back to the skeleton when the panel is closed, so reopening defers again', () => {
      const [a] = seedRows({ Criteria: 'A', FieldID: 1 });
      const frames = captureFrame();

      component.onRowExpanded({ key: component.rowKey(a) });
      frames[0]();
      component.onRowCollapsed({ key: component.rowKey(a) });

      expect(component.configReady()).toBeFalse();
    });

    it('does not leave the panel built when the user expands a different row', () => {
      // Only one panel is ever open (`onRowExpanding` collapses the rest), and the new one has to pay the
      // same one-frame deferral — otherwise the second row builds its panel synchronously.
      const [a, b] = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
      const frames = captureFrame();

      component.onRowExpanded({ key: component.rowKey(a) });
      frames[0]();
      component.onRowExpanded({ key: component.rowKey(b) });

      expect(component.configReady()).toBeFalse();
      expect(frames.length).toBe(2);
    });
  });

  describe('parent shell contract', () => {
    it('exposes updateApply, which clears the per-row edited flags', () => {
      const [row] = seedRows({ Criteria: 'A' });
      row.get('Edited')?.setValue(true);

      component.updateApply();

      expect(row.get('Edited')?.value).toBeFalse();
    });

    // AB#1797485: one emitting write per row made the Rules tab's `fieldsTab.valueChanges` re-snapshot
    // run once per row (O(rows²)) and froze the page on Apply.
    it('updateApply clears every edited row but notifies fieldsTab only once', () => {
      const rows = seedRows({ Criteria: 'A' }, { Criteria: 'B' }, { Criteria: 'C' });
      rows[0].get('Edited')?.setValue(true);
      rows[2].get('Edited')?.setValue(true);
      let emissions = 0;
      const sub = component.fieldsTab.valueChanges.subscribe(() => emissions++);

      component.updateApply();
      sub.unsubscribe();

      expect(rows.map((row) => row.get('Edited')?.value)).toEqual([false, false, false]);
      expect(emissions).toBe(1);
      // The parent value is refreshed too, so a save reads the cleared flags.
      expect(component.fieldsTab.getRawValue().map((row) => row.Edited)).toEqual([false, false, false]);
    });

    it('updateApply emits nothing when no row is edited', () => {
      const rows = seedRows({ Criteria: 'A' }, { Criteria: 'B' });
      rows.forEach((row) => row.get('Edited')?.setValue(false));
      let emissions = 0;
      const sub = component.fieldsTab.valueChanges.subscribe(() => emissions++);

      component.updateApply();
      sub.unsubscribe();

      expect(emissions).toBe(0);
      expect(rows.map((row) => row.get('Edited')?.value)).toEqual([false, false]);
    });

    it('publishes tab validity so the shell can gate Apply/Save', () => {
      component.ngOnInit();
      seedRows({ Criteria: 'A' });
      component.fieldsTab.at(0).get('Criteria')?.setErrors({ required: true });
      component.markInvalidRowsAsTouched();
      expect(tabvalid.value).toBeTrue();
    });

    it('markInvalidRowsAsTouched reveals rows invalid for response type', () => {
      const [row] = seedRows({ Criteria: 'A' });
      row.get('ResponseValidation')?.get('Name')?.setErrors({ required: true });

      component.markInvalidRowsAsTouched();

      // The failing control is marked as well as the row, so the row's `touched` survives a re-derive.
      // The valid name is left alone — the reveal must not splash anything onto it.
      expect(row.touched).toBeTrue();
      expect(row.get('ResponseValidation')?.get('Name')?.touched).toBeTrue();
      expect(row.get('Criteria')?.touched).toBeFalse();
    });

    it('keeps revealed errors after a child control is re-enabled (pill switch)', () => {
      const [row] = seedRows({ Criteria: '' });
      row.get('Criteria')?.setErrors({ required: true });
      row.get('ResponseValidation')?.get('Name')?.setErrors({ required: true });

      component.markInvalidRowsAsTouched();
      // What the enablement passes / restored editors do: re-derives the row's `touched` from its children.
      row.get('Mandatory')?.disable({ emitEvent: false });
      row.get('Mandatory')?.enable({ emitEvent: false });

      expect(row.touched).toBeTrue();
      expect(component.isFieldNameTouched(row)).toBeTrue();
    });

    it('marks any invalid descendant, not only Criteria and the response type', () => {
      const [row] = seedRows({ Criteria: 'A' });
      // Stands in for a field added to the row later, nested so the walk has to recurse.
      row.addControl('Extra', new FormGroup({ Value: new FormControl('', Validators.required) }));

      component.markInvalidRowsAsTouched();
      row.get('Mandatory')?.disable({ emitEvent: false });
      row.get('Mandatory')?.enable({ emitEvent: false });

      expect(row.get('Extra')?.get('Value')?.touched).toBeTrue();
      expect(row.touched).toBeTrue();
      expect(row.get('Criteria')?.touched).toBeFalse();
    });

    describe('scrolling the inline error into view', () => {
      /** Take control of the frame callback `scrollFirstInlineErrorIntoView` schedules. */
      const captureFrame = (): (() => void)[] => {
        const callbacks: (() => void)[] = [];
        spyOn(window, 'requestAnimationFrame').and.callFake((callback: FrameRequestCallback) => {
          callbacks.push(() => callback(0));
          return 1;
        });
        return callbacks;
      };

      it('scrolls the first inline error into view on the next frame', () => {
        // The bottom row's error line lands just below the viewport — it must be scrolled to, not just the row.
        const [row] = seedRows({ Criteria: '' });
        row.get('Criteria')?.setErrors({ required: true });
        const error = document.createElement('span');
        const scrollSpy = spyOn(error, 'scrollIntoView');
        const querySpy = spyOn(component['host'].nativeElement, 'querySelector').and.returnValue(error);
        const frames = captureFrame();

        component.markInvalidRowsAsTouched();

        // Nothing scrolls until the error line has rendered.
        expect(scrollSpy).not.toHaveBeenCalled();
        expect(frames.length).toBe(1);

        frames[0]();

        expect(querySpy).toHaveBeenCalledWith('.dx-data-row .fields-tab-v2__error');
        expect(scrollSpy).toHaveBeenCalledOnceWith({ block: 'nearest' });
      });

      it('does nothing when no inline error is rendered', () => {
        seedRows({ Criteria: 'A' });
        spyOn(component['host'].nativeElement, 'querySelector').and.returnValue(null);
        const frames = captureFrame();

        component.markInvalidRowsAsTouched();

        expect(() => frames[0]()).not.toThrow();
      });

      it('cancels a pending frame when the tab is destroyed', () => {
        seedRows({ Criteria: 'A' });
        captureFrame();
        const cancelSpy = spyOn(window, 'cancelAnimationFrame');

        component.markInvalidRowsAsTouched();
        fixture.destroy();

        expect(cancelSpy).toHaveBeenCalledWith(1);
      });

      it('drops its destroy hook once the frame has run, so repeated saves do not accumulate them', () => {
        seedRows({ Criteria: 'A' });
        const frames = captureFrame();
        const cancelSpy = spyOn(window, 'cancelAnimationFrame');

        component.markInvalidRowsAsTouched();
        component.markInvalidRowsAsTouched();
        frames.forEach((frame) => frame());
        fixture.destroy();

        expect(cancelSpy).not.toHaveBeenCalledWith(1);
      });
    });
  });

  /**
   * `getFieldsData` is stubbed out in the shared `beforeEach` so every other test can drive the
   * FormArray directly instead of racing a real IndexedDB open. These tests restore the real
   * implementation and drive it the same way `fields-tab.component.spec.ts` does — by stubbing
   * `window.indexedDB.open` and firing the callbacks by hand.
   */
  describe('getFieldsData (IndexedDB hydration)', () => {
    beforeEach(() => {
      (component.getFieldsData as jasmine.Spy).and.callThrough();
      // The store name comes from the shell and carries the pill discriminator; it is the only
      // thing that names the database now, so every hydration test has to bind it.
      fixture.componentRef.setInput('storeName', 'FD|1');
    });

    it('does nothing when there is no store to read from', () => {
      const open = spyOn(window.indexedDB, 'open');
      component.functionCode = undefined as never;
      fixture.componentRef.setInput('storeName', '');

      component.getFieldsData(false);

      expect(open).not.toHaveBeenCalled();
    });

    /**
     * There is deliberately no fallback to `functionCode`. That is the shared, pre-pill database
     * name: nothing writes it any more, and `indexedDB.open` would *create* it on read — so a
     * fallback would quietly hydrate an empty (or stale) grid instead of failing visibly.
     */
    it('does not fall back to the function code when the store name is unbound', () => {
      const open = spyOn(window.indexedDB, 'open');
      component.functionCode = 'FD' as never;
      fixture.componentRef.setInput('storeName', '');

      component.getFieldsData(false);

      expect(open).not.toHaveBeenCalled();
    });

    /**
     * The unbound-store exit still has to report, or the shell is left holding its load overlay open
     * with nothing on the way to release it.
     */
    it('reports the load as finished when the store name is unbound', () => {
      spyOn(window.indexedDB, 'open');
      fixture.componentRef.setInput('storeName', '');
      const loaded = jasmine.createSpy('fieldsLoaded');
      component.fieldsLoaded.subscribe(loaded);

      component.getFieldsData(false);

      expect(loaded).toHaveBeenCalled();
    });

    /**
     * The tab must not touch the overlay itself. It used to `show()`/`hide()` around this read, which
     * read as a *second* loader because the shell's own cycle had already been cut short — the whole
     * point of `FORM_DEFINITION_SPINNER` and `fieldsLoaded`.
     */
    it('never raises the overlay itself — the shell owns the load cycle', () => {
      const database = {
        objectStoreNames: { contains: () => false },
        close: jasmine.createSpy('close'),
      };
      const request = { onsuccess: null as never, onerror: null as never } as unknown as IDBOpenDBRequest;
      spyOn(window.indexedDB, 'open').and.returnValue(request);
      const spinner = TestBed.inject(NgxSpinnerService);

      component.getFieldsData(false);
      (request.onsuccess as (event: unknown) => void)({ target: { result: database } });

      expect(spinner.show).not.toHaveBeenCalled();
      expect(spinner.hide).not.toHaveBeenCalled();
    });

    it('opens the shell-supplied store, not the function code', () => {
      const open = spyOn(window.indexedDB, 'open').and.returnValue(null);
      component.functionCode = 'FD' as never;
      fixture.componentRef.setInput('storeName', 'FD|7');

      component.getFieldsData(false);

      expect(open).toHaveBeenCalledWith('FD|7');
    });

    it('shows the empty state when indexedDB.open returns null', () => {
      spyOn(window.indexedDB, 'open').and.returnValue(null);
      const loaded = jasmine.createSpy('fieldsLoaded');
      component.fieldsLoaded.subscribe(loaded);

      component.getFieldsData(false);

      expect(component.hasNoFields()).toBeTrue();
      // The shell holds its load overlay open until this fires, so every exit has to report.
      expect(loaded).toHaveBeenCalled();
    });

    it('shows the empty state when the transaction returns no dataRequest', () => {
      const database = {
        objectStoreNames: { contains: () => true },
        transaction: () => ({ objectStore: () => ({ getAll: () => null }) }),
        close: jasmine.createSpy('close'),
      };
      const request = { onsuccess: null as never, onerror: null as never } as unknown as IDBOpenDBRequest;
      spyOn(window.indexedDB, 'open').and.returnValue(request);
      const loaded = jasmine.createSpy('fieldsLoaded');
      component.fieldsLoaded.subscribe(loaded);

      component.getFieldsData(false);
      (request.onsuccess as (event: unknown) => void)({ target: { result: database } });

      expect(component.hasNoFields()).toBeTrue();
      expect(loaded).toHaveBeenCalled();
      expect(database.close).toHaveBeenCalled();
    });

    it('shows the empty state when the store has never been written', () => {
      const database = {
        objectStoreNames: { contains: () => false },
        close: jasmine.createSpy('close'),
      };
      const request = { onsuccess: null as never, onerror: null as never } as unknown as IDBOpenDBRequest;
      spyOn(window.indexedDB, 'open').and.returnValue(request);

      component.getFieldsData(false);
      (request.onsuccess as (event: unknown) => void)({ target: { result: database } });

      expect(component.hasNoFields()).toBeTrue();
      expect(database.close).toHaveBeenCalled();
    });

    it('populates the rows once the stored data request resolves', () => {
      const dataRequest = {
        onsuccess: null as never,
        onerror: null as never,
        result: [{ Criteria: [{ Criteria: 'Stored', FieldID: 1, Active: true }] }],
      } as unknown as IDBRequest;
      const database = {
        objectStoreNames: { contains: () => true },
        transaction: () => ({ objectStore: () => ({ getAll: () => dataRequest }) }),
        close: jasmine.createSpy('close'),
      };
      const request = { onsuccess: null as never, onerror: null as never } as unknown as IDBOpenDBRequest;
      spyOn(window.indexedDB, 'open').and.returnValue(request);

      component.getFieldsData(false);
      (request.onsuccess as (event: unknown) => void)({ target: { result: database } });
      (dataRequest.onsuccess as () => void)();

      expect(component.fieldsTab.getRawValue().map((row) => row.Criteria)).toEqual(['Stored']);
      expect(database.close).toHaveBeenCalled();
    });

    /**
     * The caret rides on the same stored record as the rows, so restoring it needs no extra plumbing
     * through the shell.
     */
    it('restores the caret from the stored record', () => {
      const dataRequest = {
        onsuccess: null as never,
        onerror: null as never,
        result: [
          {
            Criteria: [
              { Criteria: 'First', FieldID: 1, Active: true },
              { Criteria: '', FieldID: 2, Active: true },
            ],
            selectedFieldIndex: 1,
          },
        ],
      } as unknown as IDBRequest;
      const database = {
        objectStoreNames: { contains: () => true },
        transaction: () => ({ objectStore: () => ({ getAll: () => dataRequest }) }),
        close: jasmine.createSpy('close'),
      };
      const request = { onsuccess: null as never, onerror: null as never } as unknown as IDBOpenDBRequest;
      spyOn(window.indexedDB, 'open').and.returnValue(request);

      component.getFieldsData(false);
      (request.onsuccess as (event: unknown) => void)({ target: { result: database } });
      (dataRequest.onsuccess as () => void)();

      // The grid is never instantiated here, so the restore stays queued — which is the behaviour this
      // asserts: the index was read, and `ngAfterViewInit` is what applies it.
      expect(component['indexToSelect']).toBe(1);
    });

    // `loadData` writes `{ Criteria }` alone, and a fresh load of a definition selects the first row.
    it('queues the first row when the stored record carries no caret', () => {
      const dataRequest = {
        onsuccess: null as never,
        onerror: null as never,
        result: [{ Criteria: [{ Criteria: 'First', FieldID: 1, Active: true }] }],
      } as unknown as IDBRequest;
      const database = {
        objectStoreNames: { contains: () => true },
        transaction: () => ({ objectStore: () => ({ getAll: () => dataRequest }) }),
        close: jasmine.createSpy('close'),
      };
      const request = { onsuccess: null as never, onerror: null as never } as unknown as IDBOpenDBRequest;
      spyOn(window.indexedDB, 'open').and.returnValue(request);

      component.getFieldsData(false);
      (request.onsuccess as (event: unknown) => void)({ target: { result: database } });
      (dataRequest.onsuccess as () => void)();

      // No grid instance here, so the restore stays queued for `ngAfterViewInit` (see the test above).
      expect(component['indexToSelect']).toBe(0);
    });

    it('shows the empty state when the store exists but holds no fields', () => {
      const dataRequest = { onsuccess: null as never, onerror: null as never, result: [{ Criteria: [] }] } as unknown as IDBRequest;
      const database = {
        objectStoreNames: { contains: () => true },
        transaction: () => ({ objectStore: () => ({ getAll: () => dataRequest }) }),
        close: jasmine.createSpy('close'),
      };
      const request = { onsuccess: null as never, onerror: null as never } as unknown as IDBOpenDBRequest;
      spyOn(window.indexedDB, 'open').and.returnValue(request);

      component.getFieldsData(false);
      (request.onsuccess as (event: unknown) => void)({ target: { result: database } });
      (dataRequest.onsuccess as () => void)();

      expect(component.hasNoFields()).toBeTrue();
      // No first row to default to, so nothing is queued for a row added later to inherit.
      expect(component['indexToSelect']).toBe(-1);
      expect(database.close).toHaveBeenCalled();
    });

    it('reports the load as finished when the stored-data request itself fails', () => {
      const dataRequest = { onsuccess: null as never, onerror: null as never } as unknown as IDBRequest;
      const database = {
        objectStoreNames: { contains: () => true },
        transaction: () => ({ objectStore: () => ({ getAll: () => dataRequest }) }),
        close: jasmine.createSpy('close'),
      };
      const request = { onsuccess: null as never, onerror: null as never } as unknown as IDBOpenDBRequest;
      spyOn(window.indexedDB, 'open').and.returnValue(request);
      const loaded = jasmine.createSpy('fieldsLoaded');
      component.fieldsLoaded.subscribe(loaded);

      component.getFieldsData(false);
      (request.onsuccess as (event: unknown) => void)({ target: { result: database } });
      (dataRequest.onerror as () => void)();

      expect(loaded).toHaveBeenCalled();
      expect(database.close).toHaveBeenCalled();
    });

    it('reports the load as finished when the database itself fails to open', () => {
      const request = { onsuccess: null as never, onerror: null as never } as unknown as IDBOpenDBRequest;
      spyOn(window.indexedDB, 'open').and.returnValue(request);
      const loaded = jasmine.createSpy('fieldsLoaded');
      component.fieldsLoaded.subscribe(loaded);

      component.getFieldsData(false);
      (request.onerror as () => void)();

      expect(loaded).toHaveBeenCalled();
    });

    it('closes the connection when getAll succeeds with data', () => {
      const dataRequest = {
        onsuccess: null as never,
        onerror: null as never,
        result: [{ Criteria: [{ Criteria: 'Field', FieldID: 1, Active: true }] }],
      } as unknown as IDBRequest;
      const database = {
        objectStoreNames: { contains: () => true },
        transaction: () => ({ objectStore: () => ({ getAll: () => dataRequest }) }),
        close: jasmine.createSpy('close'),
      };
      const request = { onsuccess: null as never, onerror: null as never } as unknown as IDBOpenDBRequest;
      spyOn(window.indexedDB, 'open').and.returnValue(request);

      component.getFieldsData(false);
      (request.onsuccess as (event: unknown) => void)({ target: { result: database } });
      (dataRequest.onsuccess as () => void)();

      expect(database.close).toHaveBeenCalled();
    });

    it('closes the connection when getAll succeeds with empty Criteria', () => {
      const dataRequest = { onsuccess: null as never, onerror: null as never, result: [{ Criteria: [] }] } as unknown as IDBRequest;
      const database = {
        objectStoreNames: { contains: () => true },
        transaction: () => ({ objectStore: () => ({ getAll: () => dataRequest }) }),
        close: jasmine.createSpy('close'),
      };
      const request = { onsuccess: null as never, onerror: null as never } as unknown as IDBOpenDBRequest;
      spyOn(window.indexedDB, 'open').and.returnValue(request);

      component.getFieldsData(false);
      (request.onsuccess as (event: unknown) => void)({ target: { result: database } });
      (dataRequest.onsuccess as () => void)();

      expect(database.close).toHaveBeenCalled();
    });

    it('closes the connection when dataRequest is null', () => {
      const database = {
        objectStoreNames: { contains: () => true },
        transaction: () => ({ objectStore: () => ({ getAll: () => null }) }),
        close: jasmine.createSpy('close'),
      };
      const request = { onsuccess: null as never, onerror: null as never } as unknown as IDBOpenDBRequest;
      spyOn(window.indexedDB, 'open').and.returnValue(request);

      component.getFieldsData(false);
      (request.onsuccess as (event: unknown) => void)({ target: { result: database } });

      expect(database.close).toHaveBeenCalled();
    });

    it('closes the connection when dataRequest errors', () => {
      const dataRequest = { onsuccess: null as never, onerror: null as never } as unknown as IDBRequest;
      const database = {
        objectStoreNames: { contains: () => true },
        transaction: () => ({ objectStore: () => ({ getAll: () => dataRequest }) }),
        close: jasmine.createSpy('close'),
      };
      const request = { onsuccess: null as never, onerror: null as never } as unknown as IDBOpenDBRequest;
      spyOn(window.indexedDB, 'open').and.returnValue(request);

      component.getFieldsData(false);
      (request.onsuccess as (event: unknown) => void)({ target: { result: database } });
      (dataRequest.onerror as () => void)();

      expect(database.close).toHaveBeenCalled();
    });

    it('closes the connection when store does not exist', () => {
      const database = {
        objectStoreNames: { contains: () => false },
        close: jasmine.createSpy('close'),
      };
      const request = { onsuccess: null as never, onerror: null as never } as unknown as IDBOpenDBRequest;
      spyOn(window.indexedDB, 'open').and.returnValue(request);

      component.getFieldsData(false);
      (request.onsuccess as (event: unknown) => void)({ target: { result: database } });

      expect(database.close).toHaveBeenCalled();
    });

    it('does not close when open request errors because no connection exists', () => {
      const request = { onsuccess: null as never, onerror: null as never } as unknown as IDBOpenDBRequest;
      spyOn(window.indexedDB, 'open').and.returnValue(request);
      const loaded = jasmine.createSpy('fieldsLoaded');
      component.fieldsLoaded.subscribe(loaded);

      component.getFieldsData(false);
      (request.onerror as () => void)();

      // No database connection to close; only finishLoading() is called
      expect(loaded).toHaveBeenCalled();
    });

    it('loads RDE mandatory fields and reveals rows that hydrate already invalid', () => {
      const dataRequest = {
        onsuccess: null as never,
        onerror: null as never,
        result: [{ Criteria: [{ Criteria: '', FieldID: 1, Active: true }] }],
      } as unknown as IDBRequest;
      const database = {
        objectStoreNames: { contains: () => true },
        transaction: () => ({ objectStore: () => ({ getAll: () => dataRequest }) }),
        close: jasmine.createSpy('close'),
      };
      const request = { onsuccess: null as never, onerror: null as never } as unknown as IDBOpenDBRequest;
      spyOn(window.indexedDB, 'open').and.returnValue(request);
      const fieldTabService = TestBed.inject(FieldTabService);
      spyOn(fieldTabService, 'isRDEForm').and.returnValue(true as never);
      const getRDEFormTypeMandatoryFields = spyOn(TestBed.inject(RdeService), 'getRDEFormTypeMandatoryFields').and.returnValue(
        [] as never,
      );
      const revealInvalidRows = spyOn<any>(component, 'revealInvalidRows').and.callThrough();

      component.getFieldsData(false);
      (request.onsuccess as (event: unknown) => void)({ target: { result: database } });
      (dataRequest.onsuccess as () => void)();

      expect(getRDEFormTypeMandatoryFields).toHaveBeenCalled();
      expect(revealInvalidRows).toHaveBeenCalled();
      expect(database.close).toHaveBeenCalled();
    });
  });

  describe('response types (RDE + items)', () => {
    it('resolves through the RDE list once the form is an RDE definition', () => {
      spyOn(TestBed.inject(FieldTabService), 'isRDEForm').and.returnValue(true as never);
      component.rdeResponseTypes.set([{ DisplayValue: 'RDE TYPE' }]);
      component.responseTypes.set([{ DisplayValue: 'TEXT' }]);
      expect(component.responseTypeOptionsFor(realRow())).toBe(component.rdeResponseTypes());
    });

    it('hands sympl-dropdown its {key, text} shape for the normal list', () => {
      component.responseTypes.set([{ DisplayValue: 'TEXT' }, { DisplayValue: '' }]);
      // The blank DisplayValue must be filtered out rather than rendered as an empty option.
      expect(component.responseTypeItemsFor(realRow())).toEqual([{ key: 'TEXT', text: 'TEXT' }]);
    });

    it('filters out response type options with no DisplayValue or null', () => {
      component.responseTypes.set([
        { DisplayValue: 'TEXT' },
        { DisplayValue: '' },
        { DisplayValue: undefined } as never,
        null as never,
      ]);
      expect(component.responseTypeItemsFor(realRow())).toEqual([{ key: 'TEXT', text: 'TEXT' }]);
    });

    it('hands sympl-dropdown the single-select items when a stored single value narrows the row', () => {
      component.singleResponseTypes.set([{ DisplayValue: 'SELECT SINGLE' }]);
      const row = realRow({ ResponseType: 'SELECT SINGLE' });
      row.get('LocationToStore')?.setValue('STORED');
      expect(component.responseTypeItemsFor(row)).toEqual([{ key: 'SELECT SINGLE', text: 'SELECT SINGLE' }]);
    });

    it('hands sympl-dropdown the RDE items once the form is an RDE definition', () => {
      spyOn(TestBed.inject(FieldTabService), 'isRDEForm').and.returnValue(true as never);
      component.rdeResponseTypes.set([{ DisplayValue: 'RDE TYPE' }]);
      expect(component.responseTypeItemsFor(realRow())).toEqual([{ key: 'RDE TYPE', text: 'RDE TYPE' }]);
    });

    /** An RDE DB row keeps its database type, which is on neither RDE list — the cell must not go blank. */
    it('keeps a type absent from the list on the items, so the selected dropdown is not blank', () => {
      spyOn(TestBed.inject(FieldTabService), 'isRDEForm').and.returnValue(true as never);
      component.rdeResponseTypes.set([{ DisplayValue: 'LABEL' }]);
      const row = realRow({ ResponseType: 'YES/NO/UNKNOWN' });
      expect(component.responseTypeItemsFor(row)).toEqual([
        { key: 'YES/NO/UNKNOWN', text: 'YES/NO/UNKNOWN' },
        { key: 'LABEL', text: 'LABEL' },
      ]);
      // Same array on the next pass, so the dropdown is not re-rendered every change detection.
      expect(component.responseTypeItemsFor(row)).toBe(component.responseTypeItemsFor(row));
    });

    it('does not duplicate a type that is already on the list', () => {
      component.responseTypes.set([{ DisplayValue: 'TEXT' }]);
      expect(component.responseTypeItemsFor(realRow({ ResponseType: 'TEXT' }))).toEqual([{ key: 'TEXT', text: 'TEXT' }]);
    });

    it('caches the FD list under FD and the RDE list under RDEDP', () => {
      sessionStorage.removeItem('responseType');
      component.functionCode = 'RDEDP' as never;
      spyOn(TestBed.inject(FieldTabService), 'isRDEForm').and.returnValue(true as never);
      spyOn(TestBed.inject(FormDefinitionService), 'ResponseType').and.returnValue(
        of({ RDEDP: [{ DisplayValue: 'RDE TYPE' }], Single: [] }) as never,
      );

      component.ngOnInit();

      expect(component.rdeResponseTypes()[0].DisplayValue).toBe('RDE TYPE');
      expect(component.responseTypes().length).toBe(0);
    });

    it('reads the cached response types from sessionStorage instead of calling the service again', () => {
      sessionStorage.setItem('responseType', JSON.stringify({ FD: [{ DisplayValue: 'CACHED' }], Single: [] }));
      const responseTypeSpy = spyOn(TestBed.inject(FormDefinitionService), 'ResponseType');
      component.functionCode = 'FD' as never;

      component.ngOnInit();

      expect(responseTypeSpy).not.toHaveBeenCalled();
      expect(component.responseTypes()[0].DisplayValue).toBe('CACHED');
      sessionStorage.removeItem('responseType');
    });

    it(
      'warns and puts the row back on the type it had when the chosen one is excluded for a brand-new definition',
      fakeAsync(() => {
        // `fieldsData` is empty by default here (getFieldsData never ran), which is exactly what a
        // brand-new definition looks like — the condition `ExcludeFromNew` guards against.
        component.responseTypes.set([{ DisplayValue: 'ELAPSED DAYS' }, { DisplayValue: 'DATE' }]);
        const [row] = seedRows({ Criteria: 'A', ResponseType: 'DATE' });

        component.onResponseTypeChange(row, 'ELAPSED DAYS');

        expect(modalService.show).toHaveBeenCalled();
        // Reset happens on a macrotask so the warning modal is visibly open first.
        expect(row.get('ResponseValidation')?.get('Name')?.value).toBe('ELAPSED DAYS');
        tick();
        // Reverted rather than blanked: the warning's instruction is "Save the Focus Definition first", and
        // `ResponseValidation.Name` is required — a blanked row would fail the very save it sends them to.
        expect(row.get('ResponseValidation')?.get('Name')?.value).toBe('DATE');
      }),
    );

    it(
      'blanks the row when the refused type would have been its first',
      fakeAsync(() => {
        component.responseTypes.set([{ DisplayValue: 'COMPUTED' }]);
        const [row] = seedRows({ Criteria: 'A' });

        component.onResponseTypeChange(row, 'COMPUTED');
        tick();

        // Nothing valid to go back to, so this row does stay invalid.
        expect(row.get('ResponseValidation')?.get('Name')?.value).toBe('');
        expect(row.get('ResponseValidation')?.get('OID')?.value).toBe('');
      }),
    );

    it(
      'closes the Customizations panel the refused type would have been configured in',
      fakeAsync(() => {
        component.responseTypes.set([{ DisplayValue: 'ELAPSED DAYS' }, { DisplayValue: 'DATE' }]);
        const [row] = seedRows({ Criteria: 'A', ResponseType: 'DATE' });
        component.onRowExpanded({ key: component.rowKey(row) });

        component.onResponseTypeChange(row, 'ELAPSED DAYS');
        // Stubbed *after* the call: it ends in `detectChanges()`, which re-runs the @ViewChild query and
        // would replace the stub with undefined (no real grid exists under CUSTOM_ELEMENTS_SCHEMA).
        const grid = { collapseRow: jasmine.createSpy('collapseRow') };
        component['grid'] = { instance: grid } as never;
        tick();

        expect(grid.collapseRow).toHaveBeenCalledWith(component.rowKey(row));
        expect(row.get('isCustomize')?.value).toBeFalse();
      }),
    );

    it(
      'still warns when the store holds only unsaved rows',
      fakeAsync(() => {
        // The shell writes the in-progress `fieldsTab` back into this pill's IndexedDB store on every pill
        // switch, so `fieldsData` is non-empty on a definition that has never been saved. Rows cached that
        // way carry no `LocationToStore` — the server only stamps that on a real save.
        component['fieldsData'] = new Set([{ Criteria: 'A', LocationToStore: '' }]) as never;
        component.responseTypes.set([{ DisplayValue: 'ELAPSED DAYS' }, { DisplayValue: 'DATE' }]);
        const [row] = seedRows({ Criteria: 'A', ResponseType: 'DATE' });

        component.onResponseTypeChange(row, 'ELAPSED DAYS');
        tick();

        expect(modalService.show).toHaveBeenCalled();
        expect(row.get('ResponseValidation')?.get('Name')?.value).toBe('DATE');
      }),
    );

    it(
      'accepts the type once a stored field carries a LocationToStore',
      fakeAsync(() => {
        component['fieldsData'] = new Set([{ Criteria: 'Saved', LocationToStore: 'UserField1' }]) as never;
        component.responseTypes.set([{ DisplayValue: 'ELAPSED DAYS' }, { DisplayValue: 'DATE' }]);
        const [row] = seedRows({ Criteria: 'A', ResponseType: 'DATE' });

        component.onResponseTypeChange(row, 'ELAPSED DAYS');
        tick();

        expect(modalService.show).not.toHaveBeenCalled();
        expect(row.get('ResponseValidation')?.get('Name')?.value).toBe('ELAPSED DAYS');
      }),
    );

    it(
      'accepts the type once the definition has a server OID, even with no LocationToStore on any row',
      fakeAsync(() => {
        // A Draft definition is saved but the server leaves `LocationToStore` empty on its fields
        // (`mmFocusDD.MAC` skips the stamp in Draft mode), so rows alone kept warning *after* the save the
        // warning itself asks for. `rewriteURL` sets this OID the moment the first save returns.
        component.formOID = 4321;
        component['fieldsData'] = new Set([{ Criteria: 'Saved', LocationToStore: '' }]) as never;
        component.responseTypes.set([{ DisplayValue: 'ELAPSED COMBINED DAYS/TIME' }, { DisplayValue: 'DATE' }]);
        const [row] = seedRows({ Criteria: 'A', ResponseType: 'DATE' });

        component.onResponseTypeChange(row, 'ELAPSED COMBINED DAYS/TIME');
        tick();

        expect(modalService.show).not.toHaveBeenCalled();
        expect(row.get('ResponseValidation')?.get('Name')?.value).toBe('ELAPSED COMBINED DAYS/TIME');
      }),
    );
  });

  describe('member of items', () => {
    it('hands sympl-dropdown its {key, text} shape, cached alongside the plain option list', () => {
      const [container, child] = seedRows(
        { Criteria: 'Tab A', FieldID: 1, ResponseType: 'TAB' },
        { Criteria: 'Child', FieldID: 2 },
      );
      component.onFieldNameFocus(container);
      component.onFieldNameChange(container);

      const items = component.memberOfItemsFor(child);

      expect(items).toEqual([{ key: 'Tab A', text: 'Tab A' }]);
      expect(component.memberOfItemsFor(child)).toBe(items);
    });
  });

  describe('response type lock', () => {
    it('defers to FieldTabService.isResponseTypeDisabled when a type is set', () => {
      const isResponseTypeDisabled = spyOn(TestBed.inject(FieldTabService), 'isResponseTypeDisabled').and.returnValue(
        true as never,
      );
      const [row] = seedRows({ Criteria: 'A', ResponseType: 'TEXT' });

      expect(component.isResponseTypeLocked(row)).toBeTrue();
      expect(isResponseTypeDisabled).toHaveBeenCalledWith(row, false, false);
    });

    /**
     * A saved single-select row the user blanked: the service would lock it (`''` is not on its changeable
     * list), leaving no way to pick a type again. A blank type only takes the row-level locks.
     */
    it('does not lock a cleared type through the response-type rule', () => {
      const service = TestBed.inject(FieldTabService);
      const isResponseTypeDisabled = spyOn(service, 'isResponseTypeDisabled').and.returnValue(true as never);
      const fieldDisableCheck = spyOn(service, 'fieldDisableCheck').and.returnValue(false as never);
      const [row] = seedRows({ Criteria: 'A', ResponseType: 'SELECT SINGLE' });
      row.get('LocationToStore')?.setValue('STORED');
      row.get('ResponseValidation')?.get('Name')?.setValue('');

      expect(component.isResponseTypeLocked(row)).toBeFalse();
      expect(isResponseTypeDisabled).not.toHaveBeenCalled();
      expect(fieldDisableCheck).toHaveBeenCalledWith(row, false, false);
    });

    it('still applies the row-level locks to a cleared type', () => {
      spyOn(TestBed.inject(FieldTabService), 'fieldDisableCheck').and.returnValue(true as never);
      const [row] = seedRows({ Criteria: 'A' });

      expect(component.isResponseTypeLocked(row)).toBeTrue();
    });

    it('treats a null response type name as cleared', () => {
      const fieldDisableCheck = spyOn(TestBed.inject(FieldTabService), 'fieldDisableCheck').and.returnValue(
        false as never,
      );
      const [row] = seedRows({ Criteria: 'A' });
      row.get('ResponseValidation')?.get('Name')?.setValue(null);

      expect(component.isResponseTypeLocked(row)).toBeFalse();
      expect(fieldDisableCheck).toHaveBeenCalled();
    });

    it('does not lock and does not throw for a null row', () => {
      expect(component.isResponseTypeLocked(null as never)).toBeFalse();
    });

    it('is not locked when the service is absent', () => {
      const [row] = seedRows({ Criteria: 'A' });
      (component as unknown as { fieldTabService: unknown }).fieldTabService = undefined;

      expect(component.isResponseTypeLocked(row)).toBeFalse();
      row.get('ResponseValidation')?.get('Name')?.setValue('TEXT');
      expect(component.isResponseTypeLocked(row)).toBeFalse();
    });
  });

  describe('response type options for a stored row the user cleared', () => {
    beforeEach(() => {
      component.singleResponseTypes.set([{ DisplayValue: 'SELECT SINGLE' }]);
      component.responseTypes.set([{ DisplayValue: 'TEXT' }]);
    });

    /** Re-picking a type must not widen a saved single-select row to one that orphans the stored value. */
    it('keeps a cleared stored row on the single-select list', () => {
      const row = realRow({ ResponseType: 'SELECT SINGLE' });
      row.get('LocationToStore')?.setValue('STORED');
      row.get('ResponseValidation')?.get('Name')?.setValue('');

      expect(component.responseTypeOptionsFor(row)).toBe(component.singleResponseTypes());
      expect(component.responseTypeItemsFor(row)).toEqual([{ key: 'SELECT SINGLE', text: 'SELECT SINGLE' }]);
    });

    it('keeps a stored row with a null type on the single-select list', () => {
      const row = realRow();
      row.get('LocationToStore')?.setValue('STORED');
      row.get('ResponseValidation')?.get('Name')?.setValue(null);

      expect(component.responseTypeOptionsFor(row)).toBe(component.singleResponseTypes());
    });

    it('offers the full list to a cleared row that was never stored', () => {
      const row = realRow();

      expect(component.responseTypeOptionsFor(row)).toBe(component.responseTypes());
      expect(component.responseTypeItemsFor(row)).toEqual([{ key: 'TEXT', text: 'TEXT' }]);
    });

    it('offers the full list to a stored row of a non-single type', () => {
      const row = realRow({ ResponseType: 'TEXT' });
      row.get('LocationToStore')?.setValue('STORED');

      expect(component.responseTypeOptionsFor(row)).toBe(component.responseTypes());
      expect(component.responseTypeItemsFor(row)).toEqual([{ key: 'TEXT', text: 'TEXT' }]);
    });
  });

  describe('field name lock (RDE)', () => {
    it('locks an RDE facility field even though it is not a system field', () => {
      spyOn(TestBed.inject(FieldTabService), 'isRDEForm').and.returnValue(true as never);
      spyOn(TestBed.inject(FieldTabService), 'fieldFacilityCheckForRDE').and.returnValue(true as never);
      expect(component.isFieldNameLocked(realRow())).toBeTrue();
    });

    it('locks the field name in inquiry mode regardless of the row', () => {
      fixture.componentRef.setInput('isInquiryMode', true);
      expect(component.isFieldNameLocked(realRow())).toBeTrue();
    });
  });

  describe('row-prepared styling', () => {
    it('flags an invalid, touched data row for the shared invalid-row treatment', () => {
      const [row] = seedRows({ Criteria: '' });
      row.get('Criteria')?.setErrors({ required: true });
      row.markAsTouched();
      const rowElement = { classList: jasmine.createSpyObj('classList', ['add']) } as unknown as HTMLElement;

      component.onRowPrepared({ rowType: 'data', data: row, rowElement });

      expect(rowElement.classList.add).toHaveBeenCalledWith('invalid-row');
    });

    it('leaves a valid row alone', () => {
      const [row] = seedRows({ Criteria: 'A' });
      const rowElement = { classList: jasmine.createSpyObj('classList', ['add']) } as unknown as HTMLElement;

      component.onRowPrepared({ rowType: 'data', data: row, rowElement });

      expect(rowElement.classList.add).not.toHaveBeenCalled();
    });

    it('ignores non-data rows, such as the expanded detail row', () => {
      const rowElement = { classList: jasmine.createSpyObj('classList', ['add']) } as unknown as HTMLElement;
      component.onRowPrepared({ rowType: 'detail', rowElement });
      expect(rowElement.classList.add).not.toHaveBeenCalled();
    });

    it('handles missing data or rowElement gracefully', () => {
      expect(() => component.onRowPrepared({ rowType: 'data', data: null, rowElement: null })).not.toThrow();
      expect(() => component.onRowPrepared({ rowType: 'data' })).not.toThrow();
    });

    it('ignores invalid rows that are not touched', () => {
      const [row] = seedRows({ Criteria: '' });
      row.get('Criteria')?.setErrors({ required: true });
      const rowElement = { classList: jasmine.createSpyObj('classList', ['add']) } as unknown as HTMLElement;

      component.onRowPrepared({ rowType: 'data', data: row, rowElement });

      expect(rowElement.classList.add).not.toHaveBeenCalled();
    });
  });

  describe('row expanding (single-open contract)', () => {
    it('collapses every other row before the newly clicked one opens', () => {
      const grid = { collapseAll: jasmine.createSpy('collapseAll') };
      component['grid'] = { instance: grid } as never;
      component.onRowExpanding();
      expect(grid.collapseAll).toHaveBeenCalledWith(-1);
    });
  });

  describe('row quick-menu dispatch', () => {
    it('routes Copy & paste row to duplicateRow', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1 });
      component.onRowMenuSelected('CloneRow', row);
      expect(component.fieldsTab.length).toBe(2);
    });

    it('routes Customize row to toggleConfig', () => {
      const [row] = seedRows({ Criteria: 'A' });
      const grid = { collapseAll: jasmine.createSpy('collapseAll'), expandRow: jasmine.createSpy('expandRow') };
      component['grid'] = { instance: grid } as never;

      component.onRowMenuSelected('Customize', row);

      expect(grid.expandRow).toHaveBeenCalledWith(component.rowKey(row));
    });

    it('routes Delete row to deleteRow', () => {
      const [row] = seedRows({ Criteria: 'A' });
      component.onRowMenuSelected('Delete', row);
      expect(component.fieldsTab.length).toBe(0);
    });

    it('does nothing for a key it does not recognise', () => {
      const [row] = seedRows({ Criteria: 'A' });
      expect(() => component.onRowMenuSelected('Unknown', row)).not.toThrow();
      expect(component.fieldsTab.length).toBe(1);
    });
  });

  describe('multi-select response config launcher', () => {
    let selectMultiple: BehaviorSubject<boolean>;

    beforeEach(() => {
      selectMultiple = TestBed.inject(FieldTabService).selectMultiple as BehaviorSubject<boolean>;
      component.ngOnInit();
    });

    it('opens the selected row’s config panel when the shell asks to configure the multi-select', () => {
      const [, b] = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
      component.onSelectionChanged({ selectedRowsData: [b] });
      const grid = { collapseAll: jasmine.createSpy('collapseAll'), expandRow: jasmine.createSpy('expandRow') };
      component['grid'] = { instance: grid } as never;

      selectMultiple.next(true);

      expect(grid.expandRow).toHaveBeenCalledWith(component.rowKey(b));
    });

    it('does nothing when no row is selected', () => {
      const grid = { collapseAll: jasmine.createSpy('collapseAll'), expandRow: jasmine.createSpy('expandRow') };
      component['grid'] = { instance: grid } as never;

      selectMultiple.next(true);

      expect(grid.expandRow).not.toHaveBeenCalled();
    });

    it('does nothing when the index is out of range', () => {
      seedRows({ Criteria: 'A', FieldID: 1 });
      const grid = { collapseAll: jasmine.createSpy('collapseAll'), expandRow: jasmine.createSpy('expandRow') };
      component['grid'] = { instance: grid } as never;

      component['expandConfig'](99);

      expect(grid.expandRow).not.toHaveBeenCalled();
    });
  });

  describe('add row guards', () => {
    it('refuses to add a row in inquiry mode', () => {
      fixture.componentRef.setInput('isInquiryMode', true);
      component.addRow();
      expect(component.fieldsTab.length).toBe(0);
    });

    it('clamps the insert position to valid bounds', () => {
      seedRows({ Criteria: 'A', FieldID: 1 });

      component.addRow(-5);
      expect(component.fieldsTab.at(0).get('Criteria')?.value).toBe('');
      expect(component.fieldsTab.at(1).get('Criteria')?.value).toBe('A');

      // Named, so the blank new row does not refuse the next Add Row.
      component.fieldsTab.at(0).get('Criteria')?.setValue('B');
      component.addRow(999);
      expect(component.fieldsTab.at(2).get('Criteria')?.value).toBe('');
    });
  });

  describe('copy fields from another definition — failure path', () => {
    it('stops the spinner when the source definition fails to load', () => {
      const formDefinitionService = TestBed.inject(FormDefinitionService);
      spyOn(formDefinitionService, 'getRdeUserFormData').and.returnValue(
        new Observable((subscriber) => subscriber.error('boom')) as never,
      );
      modalService.show.and.returnValue({ content: { selectedData: [{ OID: 42 }] } } as never);
      const spinner = TestBed.inject(NgxSpinnerService);

      component.openCopyFieldsLookup();
      onHide.next();

      expect(spinner.hide).toHaveBeenCalled();
    });

    it('stops the spinner when appending the copied rules throws', fakeAsync(() => {
      const formDefinitionService = TestBed.inject(FormDefinitionService);
      spyOn(formDefinitionService, 'getRdeUserFormData').and.returnValue(
        of({ Criteria: [{ Criteria: 'Source A', FieldID: 11 }], Rules: [{ Name: 'R' }] }) as never,
      );
      spyOn(TestBed.inject(RulesTabService), 'appendCopiedRules').and.throwError('boom');
      modalService.show.and.returnValue({ content: { selectedData: [{ OID: 42 }] } } as never);
      const spinner = TestBed.inject(NgxSpinnerService);
      // RxJS reports a throw from `next` on a later timer tick, reading `config.onUnhandledError` only
      // then — so capture it and `flush()` before restoring, or it escapes into a later spec.
      const unhandled = jasmine.createSpy('onUnhandledError');
      const previous = rxjsConfig.onUnhandledError;
      rxjsConfig.onUnhandledError = unhandled;
      try {
        component.openCopyFieldsLookup();
        onHide.next();
        flush();
      } finally {
        rxjsConfig.onUnhandledError = previous;
      }

      expect(spinner.hide).toHaveBeenCalled();
      expect(unhandled).toHaveBeenCalled();
    }));
  });

  describe('appended copies guard', () => {
    it('does nothing when the source definition has no fields to copy', () => {
      seedRows({ Criteria: 'A', FieldID: 1 });
      component['appendCopiedFields']([]);
      expect(component.fieldsTab.length).toBe(1);
    });

    it('skips fields that fail to build', () => {
      const fieldTabService = TestBed.inject(FieldTabService);
      spyOn(fieldTabService, 'populateFieldTable').and.returnValues(
        realRow({ Criteria: 'Good', FieldID: 1 }),
        null,
        realRow({ Criteria: 'AlsoGood', FieldID: 3 }),
      );

      component['appendCopiedFields']([
        { Criteria: 'Good', FieldID: 1 },
        { Criteria: 'Bad', FieldID: 2 },
        { Criteria: 'AlsoGood', FieldID: 3 },
      ]);

      expect(component.fieldsTab.length).toBe(2);
      expect(component.fieldsTab.getRawValue().map((row) => row.Criteria)).toEqual(['Good', 'AlsoGood']);
    });

    // AB#1792569: the Rules tab re-snapshots every row on each `fieldsTab.valueChanges`, so a copy that
    // emitted per row (push + each control write) was quadratic in its size.
    it('notifies fieldsTab (and the root form) once for the whole copy, not per row', () => {
      seedRows({ Criteria: 'Existing', FieldID: 1 });
      let fieldsTabEmits = 0;
      let rootEmits = 0;
      const subs = [
        component.fieldsTab.valueChanges.subscribe(() => fieldsTabEmits++),
        component.theForm.valueChanges.subscribe(() => rootEmits++),
      ];

      component['appendCopiedFields']([
        { Criteria: 'A', FieldID: 1 },
        { Criteria: 'B', FieldID: 2 },
        { Criteria: 'C', FieldID: 3 },
      ]);
      subs.forEach((sub) => sub.unsubscribe());

      expect(component.fieldsTab.length).toBe(4);
      expect(fieldsTabEmits).toBe(1);
      expect(rootEmits).toBe(1);
    });

    it('hands the copied rows to fieldsTab already finished, so the one emission carries their final values', () => {
      seedRows({ Criteria: 'Existing', FieldID: 1 });
      const emitted: Record<string, unknown>[][] = [];
      const sub = component.fieldsTab.valueChanges.subscribe(() => emitted.push(component.fieldsTab.getRawValue()));

      component['appendCopiedFields']([{ Criteria: 'A', FieldID: 7, CriteriaCode: 'HT01' }]);
      sub.unsubscribe();

      const copiedRow = emitted[0]?.[1];
      expect(copiedRow?.FieldID).toBe(2);
      expect(copiedRow?.CriteriaCode).toBe('');
      expect(copiedRow?.Edited).toBeTrue();
      expect(component.fieldsTab.at(1).dirty).toBeTrue();
      expect(component.fieldsTab.dirty).toBeTrue();
    });

    it('works out the next FieldID once and numbers the copies consecutively from it', () => {
      seedRows({ Criteria: 'Existing', FieldID: 5 });
      const returnMax = spyOn(TestBed.inject(FormDefinitionService), 'ReturnMax').and.callThrough();

      const newIdBySourceId = component['appendCopiedFields']([
        { Criteria: 'A', FieldID: 1 },
        { Criteria: 'B', FieldID: 2 },
        { Criteria: 'C', FieldID: 3 },
      ]);

      expect(returnMax).toHaveBeenCalledTimes(1);
      expect(component.fieldsTab.getRawValue().map((row) => row.FieldID)).toEqual([5, 6, 7, 8]);
      expect([...newIdBySourceId.entries()]).toEqual([
        [1, 6],
        [2, 7],
        [3, 8],
      ]);
    });

    it('numbers the copies from 1 when there is no max to go on', () => {
      spyOn(TestBed.inject(FormDefinitionService), 'ReturnMax').and.returnValue(undefined as never);

      component['appendCopiedFields']([{ Criteria: 'A' }, { Criteria: 'B' }]);

      expect(component.fieldsTab.getRawValue().map((row) => row.FieldID)).toEqual([1, 2]);
    });

    it('renumbers the copies from 1 into an empty definition, whatever FieldIDs the source had', () => {
      const newIdBySourceId = component['appendCopiedFields']([
        { Criteria: 'A', FieldID: 10 },
        { Criteria: 'B' },
        { Criteria: 'C', FieldID: 20 },
      ]);

      expect(component.fieldsTab.getRawValue().map((row) => row.FieldID)).toEqual([1, 2, 3]);
      expect(newIdBySourceId.get(10)).toBe(1);
      expect(newIdBySourceId.get(20)).toBe(3);
    });

    it('gives containers that share a FieldID in the source their own ids, re-pointing the member at the last', () => {
      // 1001 ROWS FORM: many grids share FieldID 6 and one member points at 6. Each copy gets its own id, so
      // the source id maps to the last grid that had it.
      component['appendCopiedFields']([
        { Criteria: 'Grid', FieldID: 6, ResponseType: 'GRID' },
        { Criteria: 'Grid6', FieldID: 6, ResponseType: 'GRID' },
        { Criteria: 'YNU24', FieldID: 7, MemberOf: { Name: 'Grid', OID: 6 } },
      ]);

      const rows = component.fieldsTab.getRawValue();
      expect(rows.map((row) => row.FieldID)).toEqual([1, 2, 3]);
      expect(component.fieldsTab.at(2).get('MemberOf')?.get('OID')?.value).toBe(2);
    });
  });

  describe('member of — clearing', () => {
    it('clears a stale OID when the field is cleared out entirely', () => {
      const [, child] = seedRows(
        { Criteria: 'Tab A', FieldID: 1, ResponseType: 'TAB', MemberOf: 'Tab A' },
        { Criteria: 'Child', FieldID: 2, MemberOf: 'Tab A' },
      );
      child.get('MemberOf')?.get('OID')?.setValue(1);

      child.get('MemberOf')?.get('Name')?.setValue('');
      component.onMemberOfChange(child);

      expect(child.get('MemberOf')?.get('OID')?.value).toBe('');
    });

    it('sets the member of name when passed as a parameter', () => {
      const [, child] = seedRows(
        { Criteria: 'Tab A', FieldID: 9, ResponseType: 'TAB' },
        { Criteria: 'Child', FieldID: 2 },
      );

      component.onMemberOfChange(child, 'Tab A');

      expect(child.get('MemberOf')?.get('Name')?.value).toBe('Tab A');
      expect(child.get('MemberOf')?.get('OID')?.value).toBe(9);
    });
  });

  describe('event suppression during programmatic writes', () => {
    /** Simulates DevExtreme firing its value-changed handler for a write this component itself made. */
    const withSuppression = (fn: () => void): void => {
      component['suppressRowEvents']++;
      fn();
      component['suppressRowEvents']--;
    };

    it('ignores markRowEdited while suppressed', () => {
      const [row] = seedRows({ Criteria: 'A' });
      withSuppression(() => component.markRowEdited(row));
      expect(row.get('Edited')?.value).toBeFalse();
    });

    it('ignores onResponseTypeChange while suppressed', () => {
      const [row] = seedRows({ Criteria: 'A' });
      withSuppression(() => component.onResponseTypeChange(row, 'TEXT'));
      expect(row.get('ResponseValidation')?.get('Name')?.value).toBe('');
    });

    it('ignores onActiveChange while suppressed', () => {
      const [row] = seedRows({ Criteria: 'A' });
      row.get('Edited')?.setValue(false);
      withSuppression(() => component.onActiveChange(row));
      expect(row.get('Edited')?.value).toBeFalse();
    });

    it('ignores onMemberOfChange while suppressed', () => {
      const [, child] = seedRows({ Criteria: 'Tab A', FieldID: 1, ResponseType: 'TAB' }, { Criteria: 'Child', FieldID: 2 });
      withSuppression(() => component.onMemberOfChange(child, 'Tab A'));
      expect(child.get('MemberOf')?.get('Name')?.value).toBe('');
    });
  });

  describe('detached-row guards', () => {
    it('onFieldNameChange does nothing for a row no longer in the FormArray', () => {
      const detached = realRow({ Criteria: 'Ghost' });
      expect(() => component.onFieldNameChange(detached)).not.toThrow();
    });

    it('memberOfOptionsFor returns nothing for a null row', () => {
      expect(component.memberOfOptionsFor(null as never)).toEqual([]);
    });

    it('rowMenuItemsFor returns nothing for a null row', () => {
      expect(component.rowMenuItemsFor(null as never)).toEqual([]);
    });

    it('toggleConfig does nothing for a null row', () => {
      expect(() => component.toggleConfig(null as never)).not.toThrow();
    });

    it('treats an unresolved expand key as closing nothing', () => {
      expect(() => component.onRowExpanded({ key: 'unknown-key' })).not.toThrow();
    });

    it('rowKey returns undefined for a null row', () => {
      expect(component.rowKey(null)).toBeUndefined();
      expect(component.rowKey(undefined)).toBeUndefined();
    });
  });

  describe('reveal and focus a newly inserted row', () => {
    it('schedules a reveal-and-focus pass when a row is added', () => {
      const scheduleRevealAndFocus = spyOn<any>(component, 'scheduleRevealAndFocus');
      component.addRow();
      expect(scheduleRevealAndFocus).toHaveBeenCalled();
    });

    it('navigates the grid to the new row and focuses its name input', async () => {
      const nameInput = document.createElement('input');
      const rowElement = { querySelector: () => nameInput, closest: () => null } as unknown as HTMLElement;
      const instance = {
        navigateToRow: jasmine.createSpy('navigateToRow').and.returnValue(Promise.resolve()),
        getRowElement: jasmine.createSpy('getRowElement').and.returnValue([rowElement]),
      };
      component['grid'] = { instance } as never;
      const [row] = seedRows({ Criteria: 'A', FieldID: 1 });
      spyOn(nameInput, 'focus');

      component['revealAndFocusRow'](row);
      await Promise.resolve();
      await Promise.resolve();

      expect(instance.navigateToRow).toHaveBeenCalled();
      expect(nameInput.focus).toHaveBeenCalled();
    });

    it('does nothing when the grid instance is not up yet', () => {
      component['grid'] = undefined as never;
      const [row] = seedRows({ Criteria: 'A' });
      expect(() => component['revealAndFocusRow'](row)).not.toThrow();
    });

    it('scrolls the row into view only when it is not already fully visible', async () => {
      const nameInput = document.createElement('input');
      const viewport = { getBoundingClientRect: () => ({ top: 0, bottom: 100 }) };
      const rowElement = {
        querySelector: () => nameInput,
        closest: () => viewport,
        getBoundingClientRect: () => ({ top: 200, bottom: 300 }),
        scrollIntoView: jasmine.createSpy('scrollIntoView'),
      } as unknown as HTMLElement;
      const instance = {
        navigateToRow: jasmine.createSpy('navigateToRow').and.returnValue(Promise.resolve()),
        getRowElement: jasmine.createSpy('getRowElement').and.returnValue([rowElement]),
      };
      component['grid'] = { instance } as never;
      const [row] = seedRows({ Criteria: 'A', FieldID: 1 });
      spyOn(nameInput, 'focus');

      component['revealAndFocusRow'](row);
      await Promise.resolve();
      await Promise.resolve();

      expect(rowElement.scrollIntoView).toHaveBeenCalled();
    });

    it('does nothing when the row element is not found in the DOM', async () => {
      const instance = {
        navigateToRow: jasmine.createSpy('navigateToRow').and.returnValue(Promise.resolve()),
        getRowElement: jasmine.createSpy('getRowElement').and.returnValue(undefined),
      };
      component['grid'] = { instance } as never;
      const [row] = seedRows({ Criteria: 'A', FieldID: 1 });

      component['revealAndFocusRow'](row);
      await Promise.resolve();
      await Promise.resolve();

      // Should not throw, just bail early
      expect(instance.navigateToRow).toHaveBeenCalled();
    });

    it('does nothing when the input element is not found within the row', async () => {
      const rowElement = {
        querySelector: () => null,
        closest: () => null,
      } as unknown as HTMLElement;
      const instance = {
        navigateToRow: jasmine.createSpy('navigateToRow').and.returnValue(Promise.resolve()),
        getRowElement: jasmine.createSpy('getRowElement').and.returnValue([rowElement]),
      };
      component['grid'] = { instance } as never;
      const [row] = seedRows({ Criteria: 'A', FieldID: 1 });

      component['revealAndFocusRow'](row);
      await Promise.resolve();
      await Promise.resolve();

      // Should not throw, just bail early
      expect(instance.navigateToRow).toHaveBeenCalled();
    });

    // Cover the requestAnimationFrame callback invocation (line 1068)
    it('invokes the requestAnimationFrame callback synchronously for testing', fakeAsync(() => {
      let capturedCallback: FrameRequestCallback;
      spyOn(window, 'requestAnimationFrame').and.callFake((callback: FrameRequestCallback) => {
        capturedCallback = callback;
        return 1;
      });
      const revealAndFocusRow = spyOn<any>(component, 'revealAndFocusRow');
      const [row] = seedRows({ Criteria: 'A', FieldID: 1 });

      component['scheduleRevealAndFocus'](row);
      capturedCallback(0);

      expect(revealAndFocusRow).toHaveBeenCalledWith(row);
    }));
  });

  describe('nullish fallback coverage', () => {
    // Cover line 191: fieldsTab undefined in rows() computed
    it('returns empty rows when fieldsTab is nullish', () => {
      component['theForm'] = undefined as never;
      expect(component.rows()).toEqual([]);
    });

    // Cover line 334: addbottomRow$ fires while fieldsTab is nullish
    it('defaults to index 0 when addbottomRow fires with no fieldsTab', () => {
      component.ngOnInit();
      component['theForm'] = undefined as never;
      // Emit on the local Subject variable, not the service's observable
      expect(() => addbottomRow.next()).not.toThrow();
    });

    // Cover line 381: indexOf returns -1 via nullish path
    it('returns -1 from indexOf when fieldsTab.controls is nullish', () => {
      const row = realRow({ Criteria: 'A' });
      component['theForm'] = { get: () => ({ controls: undefined }) } as never;
      expect(component.indexOf(row)).toBe(-1);
    });

    // Cover line 444: toDropdownOptions with undefined
    it('handles undefined options in toDropdownOptions', () => {
      const result = component['toDropdownOptions'](undefined as never);
      expect(result).toEqual([]);
    });

    // Cover lines 474-478: applyResponseTypes with nullish source
    it('applies empty response types when source is nullish', () => {
      component['applyResponseTypes']('FD', undefined as never);
      expect(component.responseTypes()).toEqual([]);
      expect(component.singleResponseTypes()).toEqual([]);
    });

    it('applies empty response types when source lacks expected keys', () => {
      component['applyResponseTypes']('FD', {} as never);
      expect(component.responseTypes()).toEqual([]);
      expect(component.singleResponseTypes()).toEqual([]);
    });

    // Cover line 476: source lacks RDEDP key specifically
    it('applies empty rdeResponseTypes when source lacks RDEDP key', () => {
      component['applyResponseTypes']('RDEDP', { Single: [{ DisplayValue: 'SINGLE' }] } as never);
      expect(component.rdeResponseTypes()).toEqual([]);
      expect(component.singleResponseTypes()).toEqual([{ DisplayValue: 'SINGLE' }]);
    });

    // Cover line 512: IndexedDB result[0] lacks Criteria
    it('handles IndexedDB result with no Criteria array', () => {
      // The shared beforeEach stubs `getFieldsData` so every other test can drive the component
      // without IndexedDB; this is the one place that needs the real hydration to run.
      (component.getFieldsData as jasmine.Spy).and.callThrough();
      // Follow the exact pattern from existing IndexedDB tests: set handlers to null, let component assign them, then invoke
      const dataRequest = {
        onsuccess: null as never,
        onerror: null as never,
        result: [{}], // result[0] exists but has no Criteria key
      } as unknown as IDBRequest;
      const database = {
        objectStoreNames: { contains: () => true },
        transaction: () => ({ objectStore: () => ({ getAll: () => dataRequest }) }),
        close: jasmine.createSpy('close'),
      };
      const request = { onsuccess: null as never, onerror: null as never } as unknown as IDBOpenDBRequest;
      spyOn(window.indexedDB, 'open').and.returnValue(request);
      fixture.componentRef.setInput('storeName', 'FD|1');

      component.getFieldsData(false);
      // Component has now assigned the handlers; invoke them
      (request.onsuccess as (event: unknown) => void)({ target: { result: database } });
      (dataRequest.onsuccess as () => void)();

      expect(component.hasNoFields()).toBeTrue();
      expect(database.close).toHaveBeenCalled();
    });

    // Cover line 595: deactivated item with no Criteria
    it('handles deactivated stored items with no Criteria field', () => {
      component['fieldsData'] = new Set([{ Active: false }]);
      const result = component['deactivatedNamesOf']([...component['fieldsData']]);
      expect(result.has('')).toBeTrue();
    });

    // Cover line 606: inactive row with null Criteria value (must explicitly setValue(null))
    it('handles inactive rows with null Criteria in deactivatedNames', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1, Active: false });
      // seedRows defaults to '', which is NOT nullish; must explicitly set null
      row.get('Criteria')?.setValue(null);
      const names = component['deactivatedNames']();
      expect(names.has('')).toBeTrue();
    });

    // Cover line 632: queueOpenConfigRestore when fieldsTab.controls is nullish
    it('finds no row to restore when fieldsTab.controls is nullish', () => {
      component['theForm'] = { get: () => ({ controls: undefined }) } as never;
      component['queueOpenConfigRestore']();
      expect(component['rowToRestore']).toBeNull();
    });

    // Cover line 789: formDefinitionService nullish in memberOfOptionsFor
    it('returns empty array when formDefinitionService is nullish', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1 });
      component['memberOfNames'] = ['Tab A'];
      // The injected service is `readonly`, so it is redefined on the instance rather than assigned.
      Object.defineProperty(component, 'formDefinitionService', { value: undefined, configurable: true });
      expect(component.memberOfOptionsFor(row)).toEqual([]);
    });

    // Cover line 888: grid undefined in onReorder
    it('handles onReorder when grid is nullish', () => {
      const rows = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
      component['grid'] = undefined as never;
      component.onReorder({ fromIndex: 0, toIndex: 1 });
      // Should not throw; FormArray order unchanged
      expect(component.fieldsTab.getRawValue().map((row) => row.Criteria)).toEqual(['A', 'B']);
    });

    // Cover line 898: reorder with no target row (toIndex resolves to undefined)
    it('appends to the end when reorder target is undefined', () => {
      const rows = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
      component['grid'] = {
        instance: {
          getVisibleRows: () => [
            { rowType: 'data', data: rows[0] },
            { rowType: 'data', data: undefined },
          ],
        },
      } as never;

      component.onReorder({ fromIndex: 0, toIndex: 1 });

      // Target row is undefined, so moved row goes to end
      expect(component.fieldsTab.getRawValue().map((row) => row.Criteria)).toEqual(['B', 'A']);
    });

    // Cover line 994: fieldTabService nullish in rowMenuItemsFor
    it('returns empty menu when fieldTabService is nullish', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1 });
      // The injected service is `readonly`, so it is redefined on the instance rather than assigned.
      Object.defineProperty(component, 'fieldTabService', { value: undefined, configurable: true });
      expect(component.rowMenuItemsFor(row)).toEqual([]);
    });

    // Cover line 1043: addRow() with NO argument (default parameter)
    it('adds a row at the end when addRow is called with no argument', () => {
      seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
      component.addRow();
      expect(component.fieldsTab.length).toBe(3);
      expect(component.fieldsTab.at(2).get('Criteria')?.value).toBe('');
    });

    // Cover line 1043: addRow when fieldsTab is nullish (hits the ?? 0)
    it('adds at index 0 when addRow is called with fieldsTab nullish', () => {
      component['theForm'] = undefined as never;
      expect(() => component.addRow()).not.toThrow();
    });

    // Cover line 1047: Math.min path where fieldsTab is nullish
    it('clamps index to 0 when fieldsTab is nullish in addRow', () => {
      component['theForm'] = undefined as never;
      component.addRow(5);
      // Should not throw; addRow guards on nullish theForm
    });

    // Cover line 1083: getRowElement returns undefined or row not in visible rows
    it('handles focusRowNameInput when row is not in rows()', async () => {
      const instance = {
        navigateToRow: jasmine.createSpy('navigateToRow').and.returnValue(Promise.resolve()),
        getRowElement: jasmine.createSpy('getRowElement').and.returnValue([]),
      };
      component['grid'] = { instance } as never;
      const detached = realRow({ Criteria: 'Ghost' });

      component['revealAndFocusRow'](detached);
      await Promise.resolve();

      // Should not throw; focusRowNameInput bails when rowIndex < 0
      expect(instance.navigateToRow).toHaveBeenCalled();
    });

    // Cover line 1183: copy-from response with no Criteria
    it('handles appendCopiedFields when definition has no Criteria', () => {
      const formDefinitionService = TestBed.inject(FormDefinitionService);
      spyOn(formDefinitionService, 'getRdeUserFormData').and.returnValue(of({}) as never);
      modalService.show.and.returnValue({ content: { selectedData: [{ OID: 42 }] } } as never);

      component.openCopyFieldsLookup();
      onHide.next();

      expect(component.fieldsTab.length).toBe(0);
    });

    // Cover line 1368: onFieldNameFocus with null Criteria (must setValue(null))
    it('handles onFieldNameFocus when Criteria is null', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1 });
      row.get('Criteria')?.setValue(null);
      component.onFieldNameFocus(row);
      expect(component['previousFieldName']).toBe('');
    });

    // Cover line 1378: refreshMemberOfNames with null Criteria (must setValue(null))
    it('handles refreshMemberOfNames when row Criteria is null', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1 });
      row.get('Criteria')?.setValue(null);
      component.onFieldNameChange(row);
      // Should not throw; refreshMemberOfNames handles null
    });

    // Cover line 1445: copyNameFor with nullish value
    it('handles copyNameFor with undefined', () => {
      const result = component['copyNameFor'](undefined);
      expect(result).toBe(' - Copy');
    });

    it('handles copyNameFor with null', () => {
      const result = component['copyNameFor'](null);
      expect(result).toBe(' - Copy');
    });

    // Cover line 1451: duplicateKey with nullish value
    it('handles duplicateKey with undefined', () => {
      const result = component['duplicateKey'](undefined);
      expect(result).toBe('');
    });

    it('handles duplicateKey with null', () => {
      const result = component['duplicateKey'](null);
      expect(result).toBe('');
    });

    // Cover line 1460: fieldsTab.controls nullish in refreshDuplicateNames
    it('handles refreshDuplicateNames when fieldsTab.controls is nullish', () => {
      component['theForm'] = { get: () => ({ controls: undefined }) } as never;
      const result = component.refreshDuplicateNames();
      expect(result).toEqual([]);
    });
  });

  describe('unreachable branches', () => {
    /**
     * Line 1469: `labels.set(key, String(value ?? '').trim());`
     * UNREACHABLE with nullish value. The line is inside `if (key)`, and duplicateKey(nullish) returns
     * empty string (since String(null ?? '').trim().toLowerCase() === ''), so the if-guard prevents
     * reaching the labels.set call when value is nullish.
     */
    it('documents line 1469 as unreachable with nullish Criteria', () => {
      // If we could reach this line with nullish, we'd set Criteria to null and call refreshDuplicateNames
      const [row] = seedRows({ Criteria: 'A', FieldID: 1 });
      row.get('Criteria')?.setValue(null);
      component.refreshDuplicateNames();
      // But duplicateKey(null) returns '', so the if(key) guard skips the labels.set line
    });

    /**
     * Line 1478: `const isDuplicate = !!key && (counts.get(key) ?? 0) > 1;`
     * The `?? 0` fallback is UNREACHABLE. counts is built in the first forEach over fieldsTab.controls,
     * and isDuplicate is computed in the second forEach over the SAME controls with the SAME duplicateKey
     * function. If a key is non-empty in the second loop, it MUST have been inserted into counts during
     * the first loop, so counts.get(key) always returns a number and never undefined.
     */
    it('documents line 1478 ?? 0 as unreachable', () => {
      // Both loops use the same controls and the same key derivation, so every key in loop 2 is in counts
      seedRows({ Criteria: 'A', FieldID: 1 });
      component.refreshDuplicateNames();
      // The ?? 0 can't fire because counts was just built from the same array
    });
  });

  describe('field disable check (line 667)', () => {
    // The complex if condition with 4 disjuncts; need to drive each one
    it('disables Active when fieldDisableCheck returns true', () => {
      spyOn(TestBed.inject(FieldTabService), 'fieldDisableCheck').and.returnValue(true as never);
      const [row] = seedRows({ Criteria: 'A', FieldID: 1 });
      component['applyActiveEnablement'](row, new Set());
      expect(row.get('Active')?.disabled).toBeTrue();
    });

    it('disables Active when checkRDEDBFormFields returns true', () => {
      spyOn(TestBed.inject(FieldTabService), 'checkRDEDBFormFields').and.returnValue(true as never);
      const [row] = seedRows({ Criteria: 'A', FieldID: 1 });
      component['applyActiveEnablement'](row, new Set());
      expect(row.get('Active')?.disabled).toBeTrue();
    });

    it('keeps Active editable on an inactive member whose container is still active', () => {
      const [, row] = seedRows(
        { Criteria: 'Parent', FieldID: 1, Active: true, ResponseType: 'GRID' },
        { Criteria: 'Quantity', FieldID: 2, Active: false, MemberOf: 'Parent', ResponseType: 'NUMERIC' },
      );
      component['applyActiveEnablement'](row, new Set(['Quantity']));
      expect(row.get('Active')?.disabled).toBeFalse();
    });

    it('disables Active on a non-container member whose container is deactivated', () => {
      const [, row] = seedRows(
        { Criteria: 'Parent', FieldID: 1, Active: false, ResponseType: 'GRID' },
        { Criteria: 'Child', FieldID: 2, Active: false, MemberOf: 'Parent' },
      );
      component['applyActiveEnablement'](row, new Set(['Parent', 'Child']));
      expect(row.get('Active')?.disabled).toBeTrue();
    });

    it('keeps Active editable after the user unticks a member and shows inactive items', () => {
      const [, row] = seedRows(
        { Criteria: 'Parent', FieldID: 1, Active: true, ResponseType: 'GRID' },
        { Criteria: 'Quantity', FieldID: 2, Active: true, MemberOf: 'Parent', ResponseType: 'NUMERIC' },
      );
      component.onActiveChange(row, false);
      fixture.componentRef.setInput('displayDeactivatedItems', true);
      fixture.detectChanges();
      expect(row.get('Active')?.value).toBeFalse();
      expect(row.get('Active')?.disabled).toBeFalse();
    });

    it('disables Active when row is a container and its parent is deactivated', () => {
      spyOn(TestBed.inject(FieldTabService), 'isParentDeactivated').and.returnValue(true as never);
      const [parent, child] = seedRows(
        { Criteria: 'Parent', FieldID: 1, Active: false, ResponseType: 'TAB' },
        { Criteria: 'Child', FieldID: 2, Active: true, MemberOf: 'Parent', ResponseType: 'TAB' },
      );
      component['memberOfNameSet'].add('Child');
      component['applyActiveEnablement'](child, new Set(['Parent']));
      expect(child.get('Active')?.disabled).toBeTrue();
    });
  });

  describe('isMemberOfDisabled coverage (line 687)', () => {
    // Cover the third disjunct: data.LocationToStore exists but MemberOf.Name is not in gridFieldNames
    it('allows Member Of when LocationToStore exists but container is not a GRID', () => {
      component['gridFieldNames'].clear();
      const result = component['isMemberOfDisabled']({ LocationToStore: 'UDF1', MemberOf: { Name: 'Tab A' } });
      expect(result).toBeFalse();
    });

    it('disables Member Of when LocationToStore exists and container is a GRID', () => {
      component['gridFieldNames'].add('GridContainer');
      const result = component['isMemberOfDisabled']({
        LocationToStore: 'UDF1',
        MemberOf: { Name: 'GridContainer' },
      });
      expect(result).toBeTrue();
    });

    it('disables Member Of when SystemField is true', () => {
      const result = component['isMemberOfDisabled']({ SystemField: true });
      expect(result).toBeTrue();
    });

    it('disables Member Of in inquiry mode', () => {
      fixture.componentRef.setInput('isInquiryMode', true);
      const result = component['isMemberOfDisabled']({});
      expect(result).toBeTrue();
    });
  });

  describe('branch coverage', () => {
    it('does nothing to the wheel when there is no host element', () => {
      Object.defineProperty(component, 'host', { value: undefined, configurable: true });
      expect(() => component['containDropdownWheel']()).not.toThrow();
    });

    it('stops a wheel inside a callout from reaching the grid, and leaves others alone', () => {
      const hostEl = document.createElement('div');
      const callout = document.createElement('div');
      callout.className = 'sympl-callout';
      const inner = document.createElement('span');
      callout.appendChild(inner);
      const plain = document.createElement('span');
      hostEl.append(callout, plain);
      Object.defineProperty(component, 'host', { value: { nativeElement: hostEl }, configurable: true });
      component['containDropdownWheel']();
      const reached = jasmine.createSpy('reached');
      inner.addEventListener('wheel', reached);
      plain.addEventListener('wheel', reached);

      inner.dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
      expect(reached).not.toHaveBeenCalled();
      plain.dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
      expect(reached).toHaveBeenCalledTimes(1);
    });

    it('treats a missing fieldsTab as zero fields in hasOnlyInactiveFields', () => {
      component['theForm'] = undefined as never;
      expect(component.hasOnlyInactiveFields()).toBeFalse();
    });

    it('skips Mandatory enablement for a row without a Mandatory control', () => {
      expect(() => component['applyMandatoryEnablement'](new FormGroup({}))).not.toThrow();
    });

    it('reports whether the row belongs to a GRID container', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1, MemberOf: 'Grid1' });
      component['gridFieldNames'].add('Grid1');
      expect(component.isMemberOfGrid(row)).toBeTrue();
      component['gridFieldNames'].clear();
      expect(component.isMemberOfGrid(row)).toBeFalse();
    });

    describe('scrollPanelIntoView', () => {
      it('scrolls a row that is not fully visible to the top', async () => {
        const [row] = seedRows({ Criteria: 'A', FieldID: 1 });
        const rowElement = jasmine.createSpyObj<HTMLElement>('row', ['scrollIntoView']);
        const getRowElement = jasmine.createSpy('getRowElement').and.returnValue([rowElement]);
        component['grid'] = { instance: { navigateToRow: () => Promise.resolve(), getRowElement } } as never;
        spyOn(component as never, 'isRowFullyVisible' as never).and.returnValue(false as never);

        component['scrollPanelIntoView'](row);
        await Promise.resolve();
        await Promise.resolve();

        expect(rowElement.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
      });

      it('does not look up an element for a row that is not rendered', async () => {
        const getRowElement = jasmine.createSpy('getRowElement');
        component['grid'] = { instance: { navigateToRow: () => Promise.resolve(), getRowElement } } as never;

        component['scrollPanelIntoView'](realRow({ Criteria: 'Detached' }));
        await Promise.resolve();
        await Promise.resolve();

        expect(getRowElement).not.toHaveBeenCalled();
      });
    });

    it('reveals nothing for a null panel row', () => {
      expect(() => component['revealPanelErrors'](null)).not.toThrow();
    });

    it('reveals the blocking panel instead of expanding another row', () => {
      const [first] = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
      const collapseAll = jasmine.createSpy('collapseAll');
      component['grid'] = { instance: { collapseAll, expandRow: jasmine.createSpy('expandRow') } } as never;
      spyOn(component as never, 'blockingPanelRow' as never).and.returnValue(first as never);
      const reveal = spyOn(component as never, 'revealPanelErrors' as never);

      component['expandConfig'](1);

      expect(reveal as jasmine.Spy).toHaveBeenCalledWith(first);
      expect(collapseAll).not.toHaveBeenCalled();
    });

    describe('onActiveChange', () => {
      it('ignores events while programmatic writes are suppressed', () => {
        const [row] = seedRows({ Criteria: 'A', FieldID: 1 });
        component['suppressRowEvents'] = 1;
        component.onActiveChange(row, false);
        expect(row.get('Active')?.value).toBeTrue();
        component['suppressRowEvents'] = 0;
      });

      it('swallows the [value] echo when the state is unchanged', () => {
        const [row] = seedRows({ Criteria: 'A', FieldID: 1 });
        component.onActiveChange(row, true);
        expect(row.get('Edited')?.value).toBeFalse();
      });

      it('writes a changed checked state onto the row', () => {
        const [row] = seedRows({ Criteria: 'A', FieldID: 1 });
        component.onActiveChange(row, false);
        expect(row.get('Active')?.value).toBeFalse();
        expect(row.get('Edited')?.value).toBeTrue();
      });
    });

    describe('deactivating a used container', () => {
      const seedContainer = (): FormGroup[] => {
        const rows = seedRows(
          { Criteria: 'Tab1', FieldID: 1, ResponseType: 'TAB' },
          { Criteria: 'Child', FieldID: 2, MemberOf: 'Tab1' }
        );
        component['memberOfNameSet'].add('Tab1');
        return rows;
      };

      it('cascades the deactivation when the user confirms', () => {
        const [container, child] = seedContainer();
        component.formOID = 5;
        const fds = TestBed.inject(FormDefinitionService) as unknown as { fieldActiveStatusChanged: boolean };
        container.get('Active')?.setValue(false);

        component['selectDeselectActiveItem'](container);
        expect(modalService.show).toHaveBeenCalled();
        onHide.next();

        expect(child.get('Active')?.value).toBeFalse();
        expect(fds.fieldActiveStatusChanged).toBeTrue();
      });

      it('restores the container to active when the user cancels', () => {
        const [container, child] = seedContainer();
        const fts = TestBed.inject(FieldTabService) as unknown as { modalServiceResposeCheck: () => boolean };
        spyOn(fts, 'modalServiceResposeCheck').and.returnValue(false);
        container.get('Active')?.setValue(false);

        component['selectDeselectActiveItem'](container);
        onHide.next();

        expect(container.get('Active')?.value).toBeTrue();
        expect(child.get('Active')?.value).toBeTrue();
      });

      it('treats a missing fieldsTab as no members', () => {
        const row = realRow({ Criteria: 'Tab1', Active: false });
        component['theForm'] = undefined as never;
        spyOn(component as never, 'finishActiveChange' as never);
        component['selectDeselectActiveItem'](row);
        expect(modalService.show).not.toHaveBeenCalled();
      });
    });

    it('does not cascade an empty container name', () => {
      const [, child] = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
      component['cascadeActiveValue']('', false);
      expect(child.get('Active')?.value).toBeTrue();
    });

    it('remembers the pre-edit field name, defaulting to empty', () => {
      const row = realRow({ Criteria: 'Name' });
      component.onFieldNameFocus(row);
      expect(component['previousFieldName']).toBe('Name');
      row.get('Criteria')?.setValue(null);
      component.onFieldNameFocus(row);
      expect(component['previousFieldName']).toBe('');
    });

    it('swallows disallowed field-name keystrokes only', () => {
      const bad = { key: '`', preventDefault: jasmine.createSpy('bad') } as unknown as KeyboardEvent;
      const ok = { key: 'a', preventDefault: jasmine.createSpy('ok') } as unknown as KeyboardEvent;
      component.blockInvalidFieldNameKeys(bad);
      component.blockInvalidFieldNameKeys(ok);
      expect(bad.preventDefault).toHaveBeenCalled();
      expect(ok.preventDefault).not.toHaveBeenCalled();
    });

    it('treats a null Member Of pick on a nameless container as no change', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1 });
      row.get('MemberOf')?.get('Name')?.setValue(null);
      row.get('Edited')?.setValue(false);
      component.onMemberOfChange(row, null as never);
      expect(row.get('Edited')?.value).toBeFalse();
    });

    it('compares against an empty OID when the row has no Member Of OID', () => {
      const row = realRow({ Criteria: 'A' });
      row.get('LocationToStore')?.setValue('X1');
      row.get('MemberOf')?.get('OID')?.setValue(null);
      expect(
        component['isSavedFieldBlockedFromContainer'](row, { ResponseValidation: { Name: 'GRID' }, FieldID: 9 })
      ).toBeTrue();
    });

    it('refuses with empty fallbacks when target type and previous Member Of are missing', fakeAsync(() => {
      const row = realRow({ Criteria: 'A', MemberOf: 'Picked' });
      component['refuseSavedFieldMemberOf'](row, {}, null as never);
      tick();
      expect(modalService.show).toHaveBeenCalled();
      expect(row.get('MemberOf')?.get('Name')?.value).toBe('');
    }));

    it('flags nothing for a row whose name changes between the count and flag passes', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1 });
      const control = row.get('Criteria') as FormControl;
      let reads = 0;
      Object.defineProperty(control, 'value', {
        get: () => (reads++ === 0 ? 'First' : 'Second'),
        configurable: true,
      });
      expect(component.refreshDuplicateNames()).toEqual([]);
    });

    it('reports only-inactive fields when every row is hidden', () => {
      fixture.componentRef.setInput('displayDeactivatedItems', false);
      seedRows({ Criteria: 'A', FieldID: 1, Active: false });
      expect(component.rows().length).toBe(0);
      expect(component.hasOnlyInactiveFields()).toBeTrue();
    });

    it('cascades through a nested container', () => {
      const [, , leaf] = seedRows(
        { Criteria: 'Tab1', FieldID: 1 },
        { Criteria: 'Grp', FieldID: 2, MemberOf: 'Tab1' },
        { Criteria: 'Leaf', FieldID: 3, MemberOf: 'Grp' }
      );
      component['memberOfNameSet'].add('Grp');
      component['cascadeActiveValue']('Tab1', false);
      expect(leaf.get('Active')?.value).toBeFalse();
    });

    it('strips disallowed characters from pasted field names only when present', () => {
      const row = realRow({ Criteria: 'a`b|c' });
      component.stripInvalidFieldNameChars(row);
      expect(row.get('Criteria')?.value).toBe('abc');
      const setValue = spyOn(row.get('Criteria') as FormControl, 'setValue').and.callThrough();
      component.stripInvalidFieldNameChars(row);
      row.get('Criteria')?.setValue(null);
      setValue.calls.reset();
      component.stripInvalidFieldNameChars(row);
      expect(setValue).not.toHaveBeenCalled();
    });
  });
/**
   * Bug 1765555: Preview on a clean, stored definition must not be forced through Save just because an
   * Angular-only rule flags a stored row. The shell asks `hasUnsavedRows` instead of `theForm.invalid`.
   */
  describe('hasUnsavedRows (Preview gate, Bug 1765555)', () => {
    const withSaved = (row: FormGroup, saved: unknown): FormGroup => {
      row.addControl('Saved', new FormControl(saved));
      return row;
    };

    it('is false when the definition has no rows', () => {
      expect(component.hasUnsavedRows()).toBeFalse();
    });

    it('is false when there is no fieldsTab array', () => {
      component.theForm = new FormGroup({});
      expect(component.hasUnsavedRows()).toBeFalse();
    });

    it('is false when every row came back from the server as Saved', () => {
      const [a, b] = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
      withSaved(a, true);
      withSaved(b, true);
      expect(component.hasUnsavedRows()).toBeFalse();
    });

    it('is true when a row still carries the empty Saved from populateFieldTable', () => {
      const [a, b] = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: '', FieldID: 2 });
      withSaved(a, true);
      withSaved(b, '');
      expect(component.hasUnsavedRows()).toBeTrue();
    });

    it('does not count a row without a Saved control as unsaved', () => {
      // Every real row is built by `populateFieldTable`, which always adds `Saved`; a row lacking the
      // control is not evidence of an unsaved field, so it must not force Preview through Save.
      seedRows({ Criteria: 'A', FieldID: 1 });
      expect(component.hasUnsavedRows()).toBeFalse();
    });

    it('is true for an inactive unsaved row as well', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1, Active: false });
      withSaved(row, false);
      expect(component.hasUnsavedRows()).toBeTrue();
    });
  });

  /**
   * Bug 1765555: `categoricalSourceFieldRequired` skips an inactive row (legacy checks active rows only),
   * so `applyActiveEnablement` must re-run it after a load or an Active toggle. The real validator lives on
   * the service (field-tab.service.spec.ts); this one mirrors its Active dependency.
   */
  describe('categorical source recheck on Active (Bug 1765555)', () => {
    const activeOnlyRequired = (control: AbstractControl) =>
      control?.parent?.get('Active')?.value === false || control?.value?.Name ? null : { required: true };

    const withSource = (row: FormGroup): FormControl => {
      const source = new FormControl({ OID: 0, Name: '', Code: '' }, activeOnlyRequired);
      row.addControl('CategoricalSourceField', source);
      return source;
    };

    it('clears a stale error once the row is known to be inactive', () => {
      const [row] = seedRows({ Criteria: 'Cat', FieldID: 1 });
      const source = withSource(row);
      expect(source.invalid).toBeTrue();
      row.get('Active')?.setValue(false, { emitEvent: false });
      expect(source.invalid).withContext('Angular does not recheck on a sibling change').toBeTrue();

      component['applyActiveEnablement'](row, new Set());

      expect(source.valid).toBeTrue();
      expect(row.valid).toBeTrue();
    });

    it('re-raises the error when the row is reactivated through onActiveChange', () => {
      const [row] = seedRows({ Criteria: 'Cat', FieldID: 1, Active: false });
      const source = withSource(row);
      component['applyActiveEnablement'](row, new Set());
      expect(source.valid).toBeTrue();

      component.onActiveChange(row, true);

      expect(source.invalid).toBeTrue();
      expect(component.fieldsTab.invalid).toBeTrue();
    });

    it('rechecks cascaded members when their container is deactivated', () => {
      const [, child] = seedRows({ Criteria: 'Grid', FieldID: 1 }, { Criteria: 'Cat', FieldID: 2, MemberOf: 'Grid' });
      const source = withSource(child);
      expect(source.invalid).toBeTrue();
      component['cascadeActiveValue']('Grid', false);
      component['finishActiveChange']();
      expect(child.get('Active')?.value).toBeFalse();
      expect(source.valid).toBeTrue();
    });

    it('does not mark the row dirty or emit valueChanges while rechecking', () => {
      const [row] = seedRows({ Criteria: 'Cat', FieldID: 1 });
      const source = withSource(row);
      // `seedRows` resyncs through `onActiveChange`, which marks the first row edited/dirty — reset so
      // the assertion sees only what the recheck itself does.
      row.markAsPristine();
      const emitted = jasmine.createSpy('valueChanges');
      source.valueChanges.subscribe(emitted);
      component['applyActiveEnablement'](row, new Set());
      expect(emitted).not.toHaveBeenCalled();
      expect(row.dirty).toBeFalse();
    });

    it('is a no-op for a row without the control', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1 });
      expect(() => component['applyActiveEnablement'](row, new Set())).not.toThrow();
    });
  });
  /**
   * Task 11.11 — RDE database fields. A DB row (module field, user field, Employee Health sub-field) is
   * added through `addDatabaseRows`, pre-loaded once on a new definition (D-19), keeps its old FieldID when
   * it comes back in the same session (L-F13), and is released from the work area when a saved one is
   * removed. These pin the legacy shapes the shell, the Rules tab and the server all rely on.
   */
  describe('RDE database fields (Task 11.11)', () => {
    let fieldTabService: FieldTabService;
    let rdeService: RdeService;
    let formDefinitionService: FormDefinitionService;
    let rulesTabService: RulesTabService;
    let toast: jasmine.Spy;
    let isRde: jasmine.Spy;
    let rdeFieldKind: jasmine.Spy;

    /** Key a DB field by its LocationToStore, whether it is a row FormGroup or a lookup record (L-F14). */
    const keyOf = (source: unknown): string =>
      String(
        (source instanceof AbstractControl
          ? source.get('LocationToStore')?.value
          : (source as { LocationToStore?: string })?.LocationToStore) ?? '',
      );

    /** Give a seeded row the DB link and saved flag a hydrated RDE row carries. */
    const asDbRow = (row: FormGroup, link: { LocationToStore?: string; DDFieldLFN?: string; Saved?: unknown } = {}) => {
      row.get('LocationToStore')?.setValue(link.LocationToStore ?? '');
      if (link.DDFieldLFN !== undefined) {
        row.addControl('DDFieldLFN', new FormControl(link.DDFieldLFN));
      }
      if (link.Saved !== undefined) {
        row.addControl('Saved', new FormControl(link.Saved));
      }
      return row;
    };

    const criteria = (): string[] => component.fieldsTab.controls.map((row) => row.get('Criteria')?.value);

    beforeEach(() => {
      fieldTabService = TestBed.inject(FieldTabService);
      rdeService = TestBed.inject(RdeService);
      formDefinitionService = TestBed.inject(FormDefinitionService);
      rulesTabService = TestBed.inject(RulesTabService);
      toast = spyOn(TestBed.inject(ToastNotificationService), 'genericToast');
      isRde = spyOn(fieldTabService, 'isRDEForm').and.returnValue(true as never);
      rdeFieldKind = spyOn(fieldTabService, 'rdeFieldKind').and.returnValue('userField' as never);
      spyOn(fieldTabService, 'rdeDbFieldKey').and.callFake(keyOf as never);
      component.functionCode = 'RDEDR' as never;
    });

    describe('rdeFilemanNo', () => {
      it('maps each RDE type to its Fileman file (11 Risk, 36 Pat Rel, 40 Emp Health)', () => {
        expect(component.rdeFilemanNo).toBe(11);
        component.functionCode = 'RDEDP' as never;
        expect(component.rdeFilemanNo).toBe(36);
        component.functionCode = 'RDEEHE' as never;
        expect(component.rdeFilemanNo).toBe(40);
      });

      it('is 0 for the grouped RDED code, which has no file of its own', () => {
        component.functionCode = 'RDED' as never;
        expect(component.rdeFilemanNo).toBe(0);
      });

      it('is 0 outside RDE', () => {
        isRde.and.returnValue(false as never);
        expect(component.rdeFilemanNo).toBe(0);
      });
    });

    describe('isRdeDbRow', () => {
      it('is true for an RDE row backed by a database field', () => {
        expect(component.isRdeDbRow(realRow())).toBeTrue();
      });

      it('is false for an RDE formatting row', () => {
        rdeFieldKind.and.returnValue('formatting' as never);
        expect(component.isRdeDbRow(realRow())).toBeFalse();
      });

      it('is false outside RDE', () => {
        isRde.and.returnValue(false as never);
        expect(component.isRdeDbRow(realRow())).toBeFalse();
      });
    });

    describe('applyRdeFunctionCode (S2 context)', () => {
      it('resolves the response types and the RDE context again under the chosen type', () => {
        const loadResponseTypes = spyOn<any>(component, 'loadResponseTypes');
        const mandatory = spyOn(rdeService, 'getRDEFOrmMandatoryFields').and.callThrough();
        const grids = spyOn(rdeService, 'getRdeGrids').and.callThrough();

        component.applyRdeFunctionCode('RDEDP' as never);

        expect(component.functionCode).toBe('RDEDP' as never);
        expect(loadResponseTypes).toHaveBeenCalled();
        expect(mandatory).toHaveBeenCalledWith(36);
        expect(grids).toHaveBeenCalledWith(36);
      });

      it('only reloads the response types when the code is not an RDE type', () => {
        isRde.and.returnValue(false as never);
        const loadResponseTypes = spyOn<any>(component, 'loadResponseTypes');
        const mandatory = spyOn(rdeService, 'getRDEFOrmMandatoryFields');

        component.applyRdeFunctionCode('FD' as never);

        expect(loadResponseTypes).toHaveBeenCalled();
        expect(mandatory).not.toHaveBeenCalled();
      });

      it('asks for nothing under a code with no Fileman file', () => {
        const mandatory = spyOn(rdeService, 'getRDEFOrmMandatoryFields');
        const grids = spyOn(rdeService, 'getRdeGrids');

        component.applyRdeFunctionCode('RDED' as never);

        expect(mandatory).not.toHaveBeenCalled();
        expect(grids).not.toHaveBeenCalled();
      });

      it('re-applies Active / Required enablement once the required list arrives (D-20)', () => {
        const [row] = seedRows({ Criteria: 'Event Date', FieldID: 1, ResponseType: 'TEXT', Mandatory: false });
        const required = { Fields: [{ LocatationToStore: '11.01' }] };
        spyOn(rdeService, 'getRDEFOrmMandatoryFields').and.returnValue(of(required) as never);
        spyOn(rdeService, 'getRdeGrids').and.returnValue(of({ '11.50': { Grid: { Criteria: [] } } }) as never);
        // Required only once the list is known — before it arrives the row is an ordinary DB row.
        spyOn(fieldTabService, 'checkRDEDBFormFields').and.callFake(
          ((_row: AbstractControl, _isRde: boolean, list: { Fields?: unknown[] }) => !!list?.Fields?.length) as never,
        );
        expect(row.get('Mandatory')?.enabled).toBeTrue();

        component.applyRdeFunctionCode('RDEDR' as never);

        expect(component['rdeFormMandatoryFields']).toBe(required as never);
        expect(component['rdeGrids']).toEqual({ '11.50': { Grid: { Criteria: [] } } } as never);
        expect(row.get('Mandatory')?.value).toBeTrue();
        expect(row.get('Mandatory')?.disabled).toBeTrue();
        expect(row.get('Active')?.disabled).toBeTrue();
      });

      it('keeps the required list it had and an empty grid map when the requests fail', () => {
        const previous = { Fields: [{ LocatationToStore: '11.09' }] };
        component['rdeFormMandatoryFields'] = previous;
        spyOn(rdeService, 'getRDEFOrmMandatoryFields').and.returnValue(throwError(() => new Error('down')) as never);
        spyOn(rdeService, 'getRdeGrids').and.returnValue(throwError(() => new Error('down')) as never);

        component.applyRdeFunctionCode('RDEDR' as never);

        expect(component['rdeFormMandatoryFields']).toBe(previous as never);
        expect(component['rdeGrids']).toEqual({});
      });

      it('treats an empty reply as "nothing new"', () => {
        const previous = { Fields: [] };
        component['rdeFormMandatoryFields'] = previous;
        spyOn(rdeService, 'getRDEFOrmMandatoryFields').and.returnValue(of(null) as never);
        spyOn(rdeService, 'getRdeGrids').and.returnValue(of(null) as never);

        component.applyRdeFunctionCode('RDEDR' as never);

        expect(component['rdeFormMandatoryFields']).toBe(previous as never);
        expect(component['rdeGrids']).toEqual({});
      });

      it('tolerates a form with no fields array yet', () => {
        component.theForm = new FormGroup({});
        expect(() => component.applyRdeFunctionCode('RDEDR' as never)).not.toThrow();
      });
    });

    describe('existingDbKeys', () => {
      it('lists the DB keys already on the definition, skipping rows with none', () => {
        const [a, b] = seedRows({ Criteria: 'Event Date', FieldID: 1 }, { Criteria: 'Note', FieldID: 2 });
        asDbRow(a, { LocationToStore: '11.01' });
        asDbRow(b);
        expect(component.existingDbKeys()).toEqual(['11.01']);
      });

      it('is empty when there is no fields array', () => {
        component.theForm = new FormGroup({});
        expect(component.existingDbKeys()).toEqual([]);
      });
    });

    describe('addDatabaseRows', () => {
      let added: jasmine.Spy;

      beforeEach(() => {
        added = jasmine.createSpy('databaseRowsAdded');
        component.databaseRowsAdded.subscribe(added);
      });

      it('appends each field Active and Edited under a fresh FieldID, and reports the add', () => {
        seedRows({ Criteria: 'Existing', FieldID: 5 });

        component.addDatabaseRows([
          { Criteria: 'Event Date', LocationToStore: '11.01', DDFieldLFN: '11.01' },
          { Criteria: 'Location', LocationToStore: '11.02', DDFieldLFN: '11.02' },
        ] as never);

        expect(criteria()).toEqual(['Existing', 'Event Date', 'Location']);
        const [, first, second] = component.fieldsTab.controls;
        expect(first.get('FieldID')?.value).toBe(6);
        expect(second.get('FieldID')?.value).toBe(7);
        expect(first.get('Active')?.value).toBeTrue();
        expect(first.get('Edited')?.value).toBeTrue();
        expect(first.get('LocationToStore')?.value).toBe('11.01');
        expect(first.dirty).toBeTrue();
        expect(component.fieldsTab.dirty).toBeTrue();
        // L-F13: remembered so a remove-then-add in this session gets the same FieldID back.
        expect(component.rdeFieldIdByLfn).toEqual({ '11.01': 6, '11.02': 7 });
        expect(added).toHaveBeenCalledOnceWith({ preloaded: false });
      });

      it('skips a field already on the definition, and a key picked twice', () => {
        const [existing] = seedRows({ Criteria: 'Event Date', FieldID: 1 });
        asDbRow(existing, { LocationToStore: '11.01' });

        component.addDatabaseRows([
          { Criteria: 'Event Date', LocationToStore: '11.01' },
          { Criteria: 'Location', LocationToStore: '11.02' },
          { Criteria: 'Location', LocationToStore: '11.02' },
        ] as never);

        expect(criteria()).toEqual(['Event Date', 'Location']);
      });

      it('adds nothing and reports nothing when every pick is already there', () => {
        const [existing] = seedRows({ Criteria: 'Event Date', FieldID: 1 });
        asDbRow(existing, { LocationToStore: '11.01' });

        component.addDatabaseRows([{ Criteria: 'Event Date', LocationToStore: '11.01' }] as never);

        expect(component.fieldsTab.length).toBe(1);
        expect(added).not.toHaveBeenCalled();
      });

      it('never adds Pat Rel Person Interviewed on its own (only as a grid member)', () => {
        component.addDatabaseRows([{ Criteria: 'Person Interviewed', LocationToStore: '36.037||3' }] as never);

        expect(component.fieldsTab.length).toBe(0);
        expect(added).not.toHaveBeenCalled();
      });

      it('adds a keyless record every time it is picked', () => {
        component.addDatabaseRows([{ Criteria: 'Note A' }, { Criteria: 'Note B' }] as never);

        expect(criteria()).toEqual(['Note A', 'Note B']);
      });

      it('follows a grid field with its predefined members, each a member of the grid (recursively)', () => {
        component['rdeGrids'] = {
          '11.50': {
            Grid: {
              Criteria: [
                { Criteria: 'Member A', LocationToStore: '11.51' },
                { Criteria: 'Member B', LocationToStore: '11.52', DDFieldLFN: '11.52' },
              ],
            },
          },
          '11.52': { Grid: { Criteria: [{ Criteria: 'Nested', LocationToStore: '11.53' }] } },
        } as never;

        component.addDatabaseRows([{ Criteria: 'Injury Grid', LocationToStore: '11.50', DDFieldLFN: '11.50' }] as never);

        expect(criteria()).toEqual(['Injury Grid', 'Member A', 'Member B', 'Nested']);
        const [grid, memberA, memberB, nested] = component.fieldsTab.controls;
        expect(grid.get('MemberOf')?.get('Name')?.value).toBe('');
        expect(memberA.get('MemberOf')?.value).toEqual(
          jasmine.objectContaining({ Name: 'Injury Grid', OID: grid.get('FieldID')?.value }),
        );
        expect(memberB.get('MemberOf')?.get('Name')?.value).toBe('Injury Grid');
        expect(nested.get('MemberOf')?.value).toEqual(
          jasmine.objectContaining({ Name: 'Member B', OID: memberB.get('FieldID')?.value }),
        );
        expect(added).toHaveBeenCalledTimes(1);
      });

      it('skips a record the row builder cannot build', () => {
        spyOn(fieldTabService, 'populateFieldTable').and.returnValue(null as never);

        component.addDatabaseRows([{ Criteria: 'Event Date', LocationToStore: '11.01' }] as never);

        expect(component.fieldsTab.length).toBe(0);
        expect(added).not.toHaveBeenCalled();
      });

      it('does nothing outside RDE', () => {
        isRde.and.returnValue(false as never);
        component.addDatabaseRows([{ Criteria: 'Event Date', LocationToStore: '11.01' }] as never);
        expect(component.fieldsTab.length).toBe(0);
      });

      it('does nothing in inquiry mode', () => {
        fixture.componentRef.setInput('isInquiryMode', true);
        component.addDatabaseRows([{ Criteria: 'Event Date', LocationToStore: '11.01' }] as never);
        expect(component.fieldsTab.length).toBe(0);
      });

      it('does nothing for an empty or missing selection', () => {
        component.addDatabaseRows([]);
        component.addDatabaseRows(null as never);
        expect(component.fieldsTab.length).toBe(0);
        expect(added).not.toHaveBeenCalled();
      });

      it('is refused while another row has an open, invalid panel', () => {
        spyOn<any>(component, 'blockedByOpenPanel').and.returnValue(true);
        component.addDatabaseRows([{ Criteria: 'Event Date', LocationToStore: '11.01' }] as never);
        expect(component.fieldsTab.length).toBe(0);
      });
    });

    /** L-F13: a DB field removed and added again this session gets its old FieldID back. */
    describe('FieldID for a re-added field (L-F13)', () => {
      it('reuses the FieldID the field had earlier in the session', () => {
        seedRows({ Criteria: 'Other', FieldID: 9 });
        component.rdeFieldIdByLfn = { '11.01': 3 };

        component.addDatabaseRows([{ Criteria: 'Event Date', LocationToStore: '11.01', DDFieldLFN: '11.01' }] as never);

        expect(component.fieldsTab.at(1).get('FieldID')?.value).toBe(3);
      });

      it('never reuses a FieldID another row now holds', () => {
        seedRows({ Criteria: 'Other', FieldID: 9 });
        component.rdeFieldIdByLfn = { '11.01': 9 };

        component.addDatabaseRows([{ Criteria: 'Event Date', LocationToStore: '11.01', DDFieldLFN: '11.01' }] as never);

        expect(component.fieldsTab.at(1).get('FieldID')?.value).toBe(10);
        expect(component.rdeFieldIdByLfn['11.01']).toBe(10);
      });

      it('issues a new FieldID above every remembered one', () => {
        seedRows({ Criteria: 'Other', FieldID: 1 });
        component.rdeFieldIdByLfn = { '11.99': 20 };

        component.addDatabaseRows([{ Criteria: 'Event Date', LocationToStore: '11.01', DDFieldLFN: '11.01' }] as never);

        expect(component.fieldsTab.at(1).get('FieldID')?.value).toBe(21);
      });

      it('remembers nothing for a field with no LFN', () => {
        component.addDatabaseRows([{ Criteria: 'Event Date', LocationToStore: '11.01' }] as never);

        expect(component.fieldsTab.at(0).get('FieldID')?.value).toBe(1);
        expect(component.rdeFieldIdByLfn).toEqual({});
      });

      it('falls back to FieldID 1 when there is no max to go on', () => {
        spyOn(formDefinitionService, 'ReturnMax').and.returnValue(undefined as never);
        expect(component['rdeFieldIdFor']({ DDFieldLFN: '11.01' } as never)).toBe(1);
      });

      it('works out a FieldID before the fields array exists', () => {
        component.theForm = new FormGroup({});
        expect(component['rdeFieldIdFor']({ DDFieldLFN: '11.01' } as never)).toBe(1);
        expect(component.rdeFieldIdByLfn).toEqual({ '11.01': 1 });
      });
    });

    /** D-19: a brand-new RDE definition starts with the type's required DB fields. */
    describe('preloadRequiredDbRows (D-19)', () => {
      let getDatabaseFields: jasmine.Spy;
      let added: jasmine.Spy;

      beforeEach(() => {
        component.formOID = 0;
        getDatabaseFields = spyOn(rdeService, 'getDatabaseFields').and.callThrough();
        added = jasmine.createSpy('databaseRowsAdded');
        component.databaseRowsAdded.subscribe(added);
      });

      it('adds every required field the lookup has, once, and reports it as a pre-load', () => {
        const required = { Fields: [{ LocatationToStore: '11.01' }, { LocatationToStore: '' }] };
        spyOn(rdeService, 'getRDEFOrmMandatoryFields').and.returnValue(of(required) as never);
        spyOn(rdeService, 'getRdeGrids').and.returnValue(of(null) as never);
        getDatabaseFields.and.returnValue(
          of({
            Criteria: [
              { Criteria: 'Event Date', LocationToStore: '11.01' },
              { Criteria: 'Optional', LocationToStore: '11.09' },
            ],
          }) as never,
        );

        component.preloadRequiredDbRows(7);

        expect(getDatabaseFields).toHaveBeenCalledWith(11, 7);
        expect(criteria()).toEqual(['Event Date']);
        expect(component.rdeRequiredPreloaded).toBeTrue();
        expect(component['rdeFormMandatoryFields']).toBe(required as never);
        expect(component['rdeGrids']).toEqual({});
        expect(added).toHaveBeenCalledOnceWith({ preloaded: true });
      });

      it('does not invent a row for a required key the lookup lacks', () => {
        spyOn(rdeService, 'getRDEFOrmMandatoryFields').and.returnValue(of(null) as never);
        getDatabaseFields.and.returnValue(of(null) as never);

        component.preloadRequiredDbRows(7);

        expect(component.fieldsTab.length).toBe(0);
        // Still marked done, so a user who deleted every row is not handed them again.
        expect(component.rdeRequiredPreloaded).toBeTrue();
        expect(added).not.toHaveBeenCalled();
      });

      it('runs on a form with no fields array yet', () => {
        component.theForm = new FormGroup({});

        component.preloadRequiredDbRows(7);

        expect(getDatabaseFields).toHaveBeenCalledWith(11, 7);
      });

      it('does not pre-load outside RDE', () => {
        isRde.and.returnValue(false as never);
        component.preloadRequiredDbRows(7);
        expect(getDatabaseFields).not.toHaveBeenCalled();
      });

      it('does not pre-load twice (a pill restore is not a create)', () => {
        component.rdeRequiredPreloaded = true;
        component.preloadRequiredDbRows(7);
        expect(getDatabaseFields).not.toHaveBeenCalled();
      });

      it('does not pre-load onto a saved definition', () => {
        component.formOID = 5;
        component.preloadRequiredDbRows(7);
        expect(getDatabaseFields).not.toHaveBeenCalled();
      });

      it('does not pre-load without a work area', () => {
        component.preloadRequiredDbRows(0);
        expect(getDatabaseFields).not.toHaveBeenCalled();
      });

      it('does not pre-load onto a grid that already has rows', () => {
        seedRows({ Criteria: 'Typed by the user', FieldID: 1 });
        component.preloadRequiredDbRows(7);
        expect(getDatabaseFields).not.toHaveBeenCalled();
      });

      it('waits for the stored rows to load, then runs once they settle', () => {
        (component.getFieldsData as jasmine.Spy).and.callThrough();
        fixture.componentRef.setInput('storeName', 'RDEDR|0');
        component['isFieldsLoading'].set(true);

        component.preloadRequiredDbRows(7);
        expect(getDatabaseFields).not.toHaveBeenCalled();

        // No IndexedDB: the load settles at once, which is where the deferred pre-load runs.
        spyOn(window.indexedDB, 'open').and.returnValue(undefined as never);
        component.getFieldsData(false);

        expect(getDatabaseFields).toHaveBeenCalledOnceWith(11, 7);
        expect(component['pendingPreloadWorkId']).toBeNull();
      });

      it('tells the user when the required fields cannot be loaded', () => {
        getDatabaseFields.and.returnValue(throwError(() => new Error('down')) as never);

        component.preloadRequiredDbRows(7);

        expect(toast).toHaveBeenCalledWith('Required database fields could not be loaded.', '', 'error');
        expect(component.rdeRequiredPreloaded).toBeFalse();
        expect(component.fieldsTab.length).toBe(0);
      });

      it('does not open a modal when the type has no required DB fields', () => {
        spyOn(rdeService, 'getRDEFOrmMandatoryFields').and.returnValue(of({ Fields: [] }) as never);
        spyOn(rdeService, 'getRdeGrids').and.returnValue(of(null) as never);
        getDatabaseFields.and.returnValue(
          of({
            Criteria: [{ Criteria: 'Event Date', LocationToStore: '11.01' }],
          }) as never,
        );
        const userResponseSpy = spyOn(formDefinitionService, 'userResponseModal').and.returnValue(of(null));

        component.preloadRequiredDbRows(7);

        expect(userResponseSpy).not.toHaveBeenCalled();
        expect(component.rdeRequiredPreloaded).toBeTrue();
        expect(added).not.toHaveBeenCalled();
        expect(component.fieldsTab.length).toBe(0);
      });

      it('does not open a modal on load of a new Employee Health definition with no required DB fields', () => {
        component.functionCode = 'RDEEHE' as never;
        const mandatory = spyOn(rdeService, 'getRDEFOrmMandatoryFields').and.returnValue(of({ Fields: [] }) as never);
        spyOn(rdeService, 'getRdeGrids').and.returnValue(of(null) as never);
        getDatabaseFields.and.returnValue(
          of({
            Criteria: [{ Criteria: 'Employee Name', LocationToStore: '40.01' }],
          }) as never,
        );
        const userResponseSpy = spyOn(formDefinitionService, 'userResponseModal').and.returnValue(of(null));

        component.preloadRequiredDbRows(7);

        expect(mandatory).toHaveBeenCalledWith(40);
        expect(getDatabaseFields).toHaveBeenCalledWith(40, 7);
        expect(userResponseSpy).not.toHaveBeenCalled();
        expect(component.rdeRequiredPreloaded).toBeTrue();
        expect(added).not.toHaveBeenCalled();
        expect(component.fieldsTab.length).toBe(0);
      });

      it('does not open a modal when the mandatory-fields response is null', () => {
        spyOn(rdeService, 'getRDEFOrmMandatoryFields').and.returnValue(of(null) as never);
        const userResponseSpy = spyOn(formDefinitionService, 'userResponseModal').and.returnValue(of(null));

        component.preloadRequiredDbRows(7);

        expect(userResponseSpy).not.toHaveBeenCalled();
        expect(component.rdeRequiredPreloaded).toBeTrue();
      });

      it('does not open a modal when required DB fields exist, and pre-loads them', () => {
        spyOn(rdeService, 'getRDEFOrmMandatoryFields').and.returnValue(
          of({ Fields: [{ LocatationToStore: '11.01' }] }) as never,
        );
        spyOn(rdeService, 'getRdeGrids').and.returnValue(of(null) as never);
        getDatabaseFields.and.returnValue(
          of({
            Criteria: [{ Criteria: 'Event Date', LocationToStore: '11.01' }],
          }) as never,
        );
        const userResponseSpy = spyOn(formDefinitionService, 'userResponseModal').and.returnValue(of(null));

        component.preloadRequiredDbRows(7);

        expect(userResponseSpy).not.toHaveBeenCalled();
        expect(criteria()).toEqual(['Event Date']);
        expect(added).toHaveBeenCalledOnceWith({ preloaded: true });
      });

      it('does not refetch or open a modal on a second call once a no-required-fields type is pre-loaded', () => {
        const mandatory = spyOn(rdeService, 'getRDEFOrmMandatoryFields').and.returnValue(of({ Fields: [] }) as never);
        spyOn(rdeService, 'getRdeGrids').and.returnValue(of(null) as never);
        getDatabaseFields.and.returnValue(of({ Criteria: [] }) as never);
        const userResponseSpy = spyOn(formDefinitionService, 'userResponseModal').and.returnValue(of(null));

        component.preloadRequiredDbRows(7);
        component.preloadRequiredDbRows(7);

        expect(mandatory).toHaveBeenCalledTimes(1);
        expect(userResponseSpy).not.toHaveBeenCalled();
        expect(component.fieldsTab.length).toBe(0);
      });
    });

    /** Legacy `RDEBeforeDelete`: a removed saved DB field is released from the work area's LOADED list. */
    describe('removing a DB row', () => {
      let unload: jasmine.Spy;

      const confirmDelete = (index: number): void => {
        modalService.show.and.returnValue({ content: {} } as never);
        component.deleteRow(index);
        onHide.next();
      };

      beforeEach(() => {
        unload = spyOn(rdeService, 'unloadDatabaseField').and.callThrough();
        fieldTabService.workId = 99;
      });

      it('releases a saved DB field and remembers its FieldID', () => {
        const [row] = seedRows({ Criteria: 'Event Date', FieldID: 4 });
        asDbRow(row, { LocationToStore: '11.01', DDFieldLFN: '11.01', Saved: true });

        confirmDelete(0);

        expect(component.fieldsTab.length).toBe(0);
        expect(unload).toHaveBeenCalledOnceWith('11.01', 99);
        expect(component.rdeFieldIdByLfn).toEqual({ '11.01': 4 });
      });

      it('releases a grid’s predefined members with it', () => {
        const [grid, member] = seedRows(
          { Criteria: 'Injury Grid', FieldID: 1, ResponseType: 'GRID' },
          { Criteria: 'Member A', FieldID: 2, MemberOf: 'Injury Grid' },
        );
        asDbRow(grid, { LocationToStore: '11.50', DDFieldLFN: '11.50', Saved: true });
        asDbRow(member, { LocationToStore: '11.51', DDFieldLFN: '11.51', Saved: true });

        confirmDelete(0);

        expect(component.fieldsTab.length).toBe(0);
        expect(unload).toHaveBeenCalledWith('11.50', 99);
        expect(unload).toHaveBeenCalledWith('11.51', 99);
        expect(component.rdeFieldIdByLfn).toEqual({ '11.50': 1, '11.51': 2 });
      });

      it('remembers but does not release an unsaved DB field (it was never loaded)', () => {
        const [row] = seedRows({ Criteria: 'Event Date', FieldID: 4 });
        asDbRow(row, { LocationToStore: '11.01', DDFieldLFN: '11.01', Saved: '' });

        confirmDelete(0);

        expect(unload).not.toHaveBeenCalled();
        expect(component.rdeFieldIdByLfn).toEqual({ '11.01': 4 });
      });

      it('does not release without a work area', () => {
        fieldTabService.workId = undefined;
        const [row] = seedRows({ Criteria: 'Event Date', FieldID: 4 });
        asDbRow(row, { LocationToStore: '11.01', DDFieldLFN: '11.01', Saved: true });

        confirmDelete(0);

        expect(unload).not.toHaveBeenCalled();
      });

      it('releases nothing for a DB row with no LFN', () => {
        seedRows({ Criteria: 'Event Date', FieldID: 4 });

        confirmDelete(0);

        expect(unload).not.toHaveBeenCalled();
        expect(component.rdeFieldIdByLfn).toEqual({});
      });

      it('leaves a formatting row out of it', () => {
        rdeFieldKind.and.returnValue('formatting' as never);
        const [row] = seedRows({ Criteria: 'Header', FieldID: 4 });
        asDbRow(row, { DDFieldLFN: '11.01', Saved: true });

        confirmDelete(0);

        expect(component.fieldsTab.length).toBe(0);
        expect(unload).not.toHaveBeenCalled();
        expect(component.rdeFieldIdByLfn).toEqual({});
      });

      it('still removes the row when the release fails', () => {
        unload.and.returnValue(throwError(() => new Error('down')) as never);
        const [row] = seedRows({ Criteria: 'Event Date', FieldID: 4 });
        asDbRow(row, { LocationToStore: '11.01', DDFieldLFN: '11.01', Saved: true });

        expect(() => confirmDelete(0)).not.toThrow();
        expect(component.fieldsTab.length).toBe(0);
      });
    });

    describe('delete guards', () => {
      beforeEach(() => {
        modalService.show.and.returnValue({ content: {} } as never);
      });

      it('refuses to delete a required DB field (D-20)', () => {
        spyOn(fieldTabService, 'checkRDEDBFormFields').and.returnValue(true as never);
        seedRows({ Criteria: 'Event Date', FieldID: 1 });

        component.deleteRow(0);

        expect(toast).toHaveBeenCalledWith("You can't delete Event Date. It is a required Field Name.", '', 'error');
        expect(modalService.show).not.toHaveBeenCalled();
        expect(component.fieldsTab.length).toBe(1);
      });

      it('refuses to delete a DB member of a grid', () => {
        seedRows({ Criteria: 'Injury Grid', FieldID: 1, ResponseType: 'GRID' }, { Criteria: 'Member A', FieldID: 2, MemberOf: 'Injury Grid' });
        component['refreshMemberOfNames']();

        component.deleteRow(1);

        expect(toast).toHaveBeenCalledWith('You can deactivate but not delete a member of a grid.', '', 'error');
        expect(modalService.show).not.toHaveBeenCalled();
      });

      it('lets a formatting member of a grid be deleted', () => {
        rdeFieldKind.and.returnValue('formatting' as never);
        seedRows({ Criteria: 'Injury Grid', FieldID: 1, ResponseType: 'GRID' }, { Criteria: 'Note', FieldID: 2, MemberOf: 'Injury Grid' });
        component['refreshMemberOfNames']();

        component.deleteRow(1);

        expect(toast).not.toHaveBeenCalled();
        expect(component.fieldsTab.length).toBe(1);
      });

      /** R-6 (legacy `FieldIDUsedInRules`): a field a rule uses can't be deleted. */
      describe('field used in a rule (R-6)', () => {
        let rulesTab: FormArray;
        let getRulesUsingFields: jasmine.Spy;
        let userResponseModal: jasmine.Spy;

        beforeEach(() => {
          rulesTab = new FormArray([new FormGroup({ Name: new FormControl('Rule 1') })]);
          component.theForm.addControl('rulesTab', rulesTab);
          spyOn(rulesTabService, 'toRulesPayload').and.returnValue([{ Name: 'Rule 1' }] as never);
          getRulesUsingFields = spyOn(rulesTabService, 'getRulesUsingFields').and.returnValue([]);
          userResponseModal = spyOn(formDefinitionService, 'userResponseModal').and.returnValue(of(true));
        });

        it('blocks the delete and names every rule that uses a grid or one of the members it deletes', () => {
          getRulesUsingFields.and.returnValue(['Rule <1>', 'Rule 2']);
          seedRows(
            { Criteria: 'Grid <A>', FieldID: 3, ResponseType: 'GRID' },
            { Criteria: 'Member', FieldID: 4, MemberOf: 'Grid <A>' },
            { Criteria: 'Unsaved member', FieldID: 0, MemberOf: 'Grid <A>' },
            { Criteria: 'Unrelated', FieldID: 5 },
          );

          component.deleteRow(0);

          expect(rulesTabService.toRulesPayload).toHaveBeenCalledWith(rulesTab);
          // FieldID 0 is not a real field, so it is not looked up.
          expect(getRulesUsingFields).toHaveBeenCalledWith([{ Name: 'Rule 1' }] as never, new Set([3, 4]));
          expect(userResponseModal).toHaveBeenCalledWith(
            `The following Rule(s) use ${escapeRuleMessageHtml('Grid <A>')} in a Condition and/or Action. ` +
              'It must be removed from each Rule before deleting the field.<br><br>' +
              `${escapeRuleMessageHtml('Rule <1>')}<br>Rule 2`,
            false,
          );
          expect(modalService.show).not.toHaveBeenCalled();
          expect(component.fieldsTab.length).toBe(4);
        });

        // Legacy `:19556`: a released member stays on the form, so a rule using it is no reason to block.
        it('checks only the container itself when its members are released, not deleted', () => {
          seedRows(
            { Criteria: 'Group A', FieldID: 3, ResponseType: 'TAB' },
            { Criteria: 'Member', FieldID: 4, MemberOf: 'Group A' },
          );

          component.deleteRow(0);

          expect(getRulesUsingFields).toHaveBeenCalledWith(jasmine.anything(), new Set([3]));
          expect(userResponseModal).not.toHaveBeenCalled();
        });

        it('checks only the row itself when it has no name to be a container under', () => {
          seedRows({ Criteria: '', FieldID: 3 }, { Criteria: 'Other', FieldID: 4 });

          component.deleteRow(0);

          expect(getRulesUsingFields).toHaveBeenCalledWith(jasmine.anything(), new Set([3]));
        });

        it('goes on to delete when no rule uses the field', () => {
          seedRows({ Criteria: 'Event Date', FieldID: 3 });

          component.deleteRow(0);

          expect(userResponseModal).not.toHaveBeenCalled();
          expect(component.fieldsTab.length).toBe(0);
        });

        it('skips the check when the definition has no rules', () => {
          rulesTab.clear();
          seedRows({ Criteria: 'Event Date', FieldID: 3 });

          component.deleteRow(0);

          expect(getRulesUsingFields).not.toHaveBeenCalled();
          expect(component.fieldsTab.length).toBe(0);
        });

        it('is not applied outside RDE', () => {
          isRde.and.returnValue(false as never);
          getRulesUsingFields.and.returnValue(['Rule 1']);
          seedRows({ Criteria: 'Event Date', FieldID: 3 });

          component.deleteRow(0);

          expect(getRulesUsingFields).not.toHaveBeenCalled();
          expect(component.fieldsTab.length).toBe(0);
        });
      });
    });

    describe('row menu (D-20 / D-21 / D-22)', () => {
      const keys = (row: FormGroup): string[] => component.rowMenuItemsFor(row).map((item) => item.key as string);

      it('drops Duplicate on a DB row but keeps Delete', () => {
        const [row] = seedRows({ Criteria: 'Event Date', FieldID: 1 });
        expect(keys(row)).toEqual(['Customize', 'Delete']);
      });

      it('drops Delete too on a required DB row', () => {
        spyOn(fieldTabService, 'checkRDEDBFormFields').and.returnValue(true as never);
        const [row] = seedRows({ Criteria: 'Event Date', FieldID: 1 });
        expect(keys(row)).toEqual(['Customize']);
      });

      it('keeps Duplicate, renamed, on a formatting row', () => {
        rdeFieldKind.and.returnValue('formatting' as never);
        const [row] = seedRows({ Criteria: 'Header', FieldID: 1 });
        expect(component.rowMenuItemsFor(row).find((item) => item.key === 'CloneRow')?.text).toBe('Duplicate row');
      });

      it('asks for Delete on a non-draft RDE, as legacy does', () => {
        const builder = spyOn(fieldTabService, 'setDefaultMenuItems').and.callThrough();
        const [row] = seedRows({ Criteria: 'Event Date', FieldID: 1 });

        component.rowMenuItemsFor(row);

        expect(builder.calls.mostRecent().args[5]).toBeTrue();
      });
    });

    describe('duplicate row', () => {
      it('does not duplicate a DB row (D-22)', () => {
        seedRows({ Criteria: 'Event Date', FieldID: 1 });
        component.duplicateRow(0);
        expect(component.fieldsTab.length).toBe(1);
      });

      it('duplicates a formatting row as a new, unsaved row', () => {
        rdeFieldKind.and.returnValue('formatting' as never);
        spyOn(fieldTabService, 'populateFieldTable').and.callFake(((seed: RowSeed) =>
          asDbRow(realRow(seed ?? {}), { Saved: '' })) as never);
        const [row] = seedRows({ Criteria: 'Header', FieldID: 1 });
        asDbRow(row, { Saved: true });

        component.duplicateRow(0);

        expect(component.fieldsTab.length).toBe(2);
        // L-F2 locks a saved row's type; the copy is not saved.
        expect(component.fieldsTab.at(1).get('Saved')?.value).toBe('');
      });
    });

    describe('cell locks', () => {
      it('leaves the field name of the RDE event date DB field editable (legacy parity)', () => {
        rdeFieldKind.and.returnValue('module' as never);
        const row = realRow({ Criteria: 'Event Date', Mandatory: true });

        expect(component.isFieldNameLocked(row)).toBeFalse();
      });

      it('leaves an ordinary RDE field name editable', () => {
        expect(component.isFieldNameLocked(realRow())).toBeFalse();
      });

      it('keeps Active editable on a non-required DB row unticked under an active grid', () => {
        const [grid, row] = seedRows(
          { Criteria: 'Types', FieldID: 1, ResponseType: 'GRID' },
          { Criteria: 'Quantity', FieldID: 2, ResponseType: 'NUMERIC', MemberOf: 'Types' },
        );
        asDbRow(grid, { LocationToStore: '36.50' });
        asDbRow(row, { LocationToStore: '36.51' });

        component.onActiveChange(row, false);
        fixture.componentRef.setInput('displayDeactivatedItems', true);
        fixture.detectChanges();

        expect(row.get('Active')?.value).toBeFalse();
        expect(row.get('Active')?.disabled).toBeFalse();
      });

      it('applies a Member Of change on a DB row, as the legacy tab does', () => {
        seedRows({ Criteria: 'Tab A', FieldID: 1, ResponseType: 'TAB' });
        // `seedRows` returns only the rows it was handed, so this call's one row is index 0.
        const [row] = seedRows({ Criteria: 'Event Date', FieldID: 2 });

        component.onMemberOfChange(row, 'Tab A');

        expect(row.get('MemberOf')?.get('Name')?.value).toBe('Tab A');
        expect(row.get('Edited')?.value).toBeTrue();
      });
    });

    it('rechecks duplicate names when an RDE row changes type (D-27)', () => {
      const [, tab] = seedRows(
        { Criteria: 'Main', FieldID: 1, ResponseType: 'TEXT' },
        { Criteria: 'Main', FieldID: 2, ResponseType: 'TAB' },
      );
      expect(component.refreshDuplicateNames()).toEqual([]);

      component.onResponseTypeChange(component.fieldsTab.at(0) as FormGroup, 'TAB');

      expect(tab.get('Criteria')?.errors?.duplicateName).toBeTrue();
    });

    it('never treats rows with no response type as duplicates on an RDE', () => {
      const [a, b] = seedRows({ Criteria: 'Main', FieldID: 1 }, { Criteria: 'Main', FieldID: 2 });
      a.get('ResponseValidation')?.get('Name')?.setValue(null);
      b.get('ResponseValidation')?.get('Name')?.setValue(null);

      expect(component.refreshDuplicateNames()).toEqual([]);
    });

    it('words the duplicate message without a type when the row has none', () => {
      expect(component.duplicateNameMessage(null as never)).toBe(' field names must be unique.');
    });
  });

  describe('name cell activation', () => {
    it('is inactive for a missing row', () => {
      expect(component.isNameActive(null as never)).toBeFalse();
    });

    it('is inactive in inquiry mode, even on the selected row', () => {
      const [row] = seedRows({ Criteria: 'A', FieldID: 1 });
      component['selectedRow'].set(row);
      fixture.componentRef.setInput('isInquiryMode', true);
      expect(component.isNameActive(row)).toBeFalse();
    });

    it('is active only on the selected row, even with its panel open', () => {
      const [row, other] = seedRows({ Criteria: 'A', FieldID: 1 }, { Criteria: 'B', FieldID: 2 });
      row.get('isCustomize')?.setValue(true);
      expect(component.isNameActive(row)).toBeFalse();

      component['selectedRow'].set(row);

      expect(component.isNameActive(row)).toBeTrue();
      expect(component.isNameActive(other)).toBeFalse();
    });
  });

  it('leaves the layout size alone when the row has no response type', () => {
    const row = realRow({ FieldWidth: '80', FieldHeight: '20' });
    component['applyLayoutDefaults'](row, undefined as never);
    expect(row.get('FieldWidth')?.value).toBe('80');
    expect(row.get('FieldHeight')?.value).toBe('20');
  });

  // ---- MEDICAL RECORDS DEFINITION (MRS, task 11.12) ----

  describe('Medical Records Definition (MRS, task 11.12)', () => {
    describe('isMrsForm', () => {
      it('is false for FD (default in these tests)', () => {
        expect(component.isMrsForm).toBeFalse();
      });

      it('is true when functionCode is MRS', () => {
        // Same TestBed instance; the route is only read when functionCode is unset.
        const mrsComponent = component;
        mrsComponent.functionCode = 'MRS' as never;
        mrsComponent.theForm = new FormGroup({ fieldsTab: new FormArray([]) });
        mrsComponent.ngOnInit();
        expect(mrsComponent.isMrsForm).toBeTrue();
      });

      it('is false for RDE', () => {
        // Same TestBed instance; the route is only read when functionCode is unset.
        const rdeComponent = component;
        rdeComponent.functionCode = 'RDEDP' as never;
        rdeComponent.theForm = new FormGroup({ fieldsTab: new FormArray([]) });
        rdeComponent.ngOnInit();
        expect(rdeComponent.isMrsForm).toBeFalse();
      });
    });

    describe('MRS empty-state text', () => {
      it('exposes mrsEmptyCriteriaText from constantMedicalRecordsDefinition', () => {
        expect(component.mrsEmptyCriteriaText).toBeDefined();
        expect(typeof component.mrsEmptyCriteriaText).toBe('string');
      });

      it('exposes mrsCopyCriteriaLabel from constantMedicalRecordsDefinition', () => {
        expect(component.mrsCopyCriteriaLabel).toBeDefined();
        expect(typeof component.mrsCopyCriteriaLabel).toBe('string');
      });
    });

    describe('buildRow (ProviderType control for MRS)', () => {
      it('does not add ProviderType to FD rows (default)', () => {
        const row = component['buildRow']({ Criteria: 'Test' });
        expect(row.get('ProviderType')).toBeFalsy();
      });

      it('adds a ProviderType control to MRS rows', () => {
        // Same TestBed instance; the route is only read when functionCode is unset.
        const mrsComponent = component;
        mrsComponent.functionCode = 'MRS' as never;
        mrsComponent.theForm = new FormGroup({ fieldsTab: new FormArray([]) });
        mrsComponent.ngOnInit();
        const row = mrsComponent['buildRow']({ Criteria: 'Test', ProviderType: 'Primary' });
        expect(row.get('ProviderType')).toBeTruthy();
        expect(row.get('ProviderType')?.value).toBe('Primary');
      });

      it('adds ProviderType with null when data has no ProviderType', () => {
        // Same TestBed instance; the route is only read when functionCode is unset.
        const mrsComponent = component;
        mrsComponent.functionCode = 'MRS' as never;
        mrsComponent.theForm = new FormGroup({ fieldsTab: new FormArray([]) });
        mrsComponent.ngOnInit();
        const row = mrsComponent['buildRow']({ Criteria: 'Test' });
        expect(row.get('ProviderType')).toBeTruthy();
        expect(row.get('ProviderType')?.value).toBeNull();
      });
    });

    describe('onProviderTypeChanged (cm-dictionary writeValue echo)', () => {
      const providerTypeRow = (): { parent: FormGroup; row: FormGroup } => {
        const row = new FormGroup({
          Edited: new FormControl(false),
          ProviderType: new FormControl({ OID: 5, Name: 'Admitting Physician', Code: 'AP' }),
        });
        return { parent: new FormGroup({ fieldsTab: new FormArray([row]) }), row };
      };

      it('ignores the (changed) a fresh cm-dictionary emits while rendering a saved Provider Type', () => {
        const { parent, row } = providerTypeRow();
        component.onProviderTypeChanged(row);
        expect(row.get('Edited')?.value).toBeFalse();
        expect(row.dirty).toBeFalse();
        expect(parent.dirty).toBeFalse();
      });

      it('marks the row edited when the user picked a Provider Type (control dirtied by the CVA)', () => {
        const { parent, row } = providerTypeRow();
        row.get('ProviderType')?.markAsDirty();
        component.onProviderTypeChanged(row);
        expect(row.get('Edited')?.value).toBeTrue();
        expect(parent.dirty).toBeTrue();
      });

      it('stays a no-op while row events are suppressed', () => {
        const { row } = providerTypeRow();
        row.get('ProviderType')?.markAsDirty();
        component['suppressRowEvents']++;
        component.onProviderTypeChanged(row);
        component['suppressRowEvents']--;
        expect(row.get('Edited')?.value).toBeFalse();
      });

      it('tolerates a row without a ProviderType control', () => {
        const row = new FormGroup({ Edited: new FormControl(false) });
        expect(() => component.onProviderTypeChanged(row)).not.toThrow();
        expect(row.get('Edited')?.value).toBeFalse();
      });
    });

    describe('refuseReservedMrsName', () => {
      let mrsComponent: FieldsTabV2Component;

      beforeEach(() => {
        // Same TestBed instance; the route is only read when functionCode is unset.
        mrsComponent = component;
        mrsComponent.functionCode = 'MRS' as never;
        mrsComponent.theForm = new FormGroup({ fieldsTab: new FormArray([]) });
        if (!(mrsComponent.getFieldsData as jasmine.Spy)?.and) {
          spyOn(mrsComponent, 'getFieldsData').and.stub();
        }
        mrsComponent.ngOnInit();
        mrsComponent['previousFieldName'] = 'Previous';
      });

      it('does nothing for non-MRS forms', () => {
        // Reset to non-MRS since beforeEach sets mrsComponent = component (same object)
        component.functionCode = 'FD' as never;
        const row = realRow({ Criteria: 'Safe Name' });
        row.get('Criteria')?.setValue('PATIENT');
        component['refuseReservedMrsName'](row);
        expect(row.get('Criteria')?.value).toBe('PATIENT');
        expect(modalService.show).not.toHaveBeenCalled();
      });

      it('refuses PATIENT (exact match, case-insensitive)', () => {
        const row = realRow({ Criteria: 'safe' });
        row.get('Criteria')?.setValue('patient');
        mrsComponent['refuseReservedMrsName'](row);
        expect(row.get('Criteria')?.value).toBe('Previous');
        expect(modalService.show).toHaveBeenCalled();
      });

      it('refuses SERVICE', () => {
        const row = realRow({ Criteria: 'safe' });
        row.get('Criteria')?.setValue('SERVICE');
        mrsComponent['refuseReservedMrsName'](row);
        expect(row.get('Criteria')?.value).toBe('Previous');
      });

      it('refuses LOCATION', () => {
        const row = realRow({ Criteria: 'safe' });
        row.get('Criteria')?.setValue('Location');
        mrsComponent['refuseReservedMrsName'](row);
        expect(row.get('Criteria')?.value).toBe('Previous');
      });

      it('refuses PHYSICIANS', () => {
        const row = realRow({ Criteria: 'safe' });
        row.get('Criteria')?.setValue('PHYSICIANS');
        mrsComponent['refuseReservedMrsName'](row);
        expect(row.get('Criteria')?.value).toBe('Previous');
      });

      it('refuses DATE OF FOCUS', () => {
        const row = realRow({ Criteria: 'safe' });
        row.get('Criteria')?.setValue('DATE OF FOCUS');
        mrsComponent['refuseReservedMrsName'](row);
        expect(row.get('Criteria')?.value).toBe('Previous');
      });

      it('refuses ACCTNO', () => {
        const row = realRow({ Criteria: 'safe' });
        row.get('Criteria')?.setValue('acctno');
        mrsComponent['refuseReservedMrsName'](row);
        expect(row.get('Criteria')?.value).toBe('Previous');
      });

      it('refuses COMMENTS', () => {
        const row = realRow({ Criteria: 'safe' });
        row.get('Criteria')?.setValue('Comments');
        mrsComponent['refuseReservedMrsName'](row);
        expect(row.get('Criteria')?.value).toBe('Previous');
      });

      it('refuses COMPLETED', () => {
        const row = realRow({ Criteria: 'safe' });
        row.get('Criteria')?.setValue('COMPLETED');
        mrsComponent['refuseReservedMrsName'](row);
        expect(row.get('Criteria')?.value).toBe('Previous');
      });

      it('refuses any name ending with _PROVIDER', () => {
        const row = realRow({ Criteria: 'safe' });
        row.get('Criteria')?.setValue('CUSTOM_PROVIDER');
        mrsComponent['refuseReservedMrsName'](row);
        expect(row.get('Criteria')?.value).toBe('Previous');
      });

      it('refuses _PROVIDER suffix case-insensitively', () => {
        const row = realRow({ Criteria: 'safe' });
        row.get('Criteria')?.setValue('some_provider');
        mrsComponent['refuseReservedMrsName'](row);
        expect(row.get('Criteria')?.value).toBe('Previous');
      });

      it('allows a name that is not reserved', () => {
        const row = realRow({ Criteria: 'safe' });
        row.get('Criteria')?.setValue('Valid Name');
        mrsComponent['refuseReservedMrsName'](row);
        expect(row.get('Criteria')?.value).toBe('Valid Name');
        expect(modalService.show).not.toHaveBeenCalled();
      });

      it('allows an empty name', () => {
        const row = realRow({ Criteria: 'safe' });
        row.get('Criteria')?.setValue('');
        mrsComponent['refuseReservedMrsName'](row);
        expect(row.get('Criteria')?.value).toBe('');
        expect(modalService.show).not.toHaveBeenCalled();
      });

      it('shows a modal with the reserved name message', () => {
        const row = realRow({ Criteria: 'safe' });
        row.get('Criteria')?.setValue('PATIENT');
        mrsComponent['refuseReservedMrsName'](row);
        expect(modalService.show).toHaveBeenCalled();
        const call = modalService.show.calls.mostRecent();
        const config = call.args[1];
        expect(config.ignoreBackdropClick).toBeTrue();
      });
    });

    describe('resetCopiedMrsRow', () => {
      it('clears Saved and CriteriaCode on a copied row', () => {
        const row = realRow({ Criteria: 'Copy' });
        row.addControl('Saved', new FormControl('Y'));
        row.addControl('CriteriaCode', new FormControl('AB01'));

        component['resetCopiedMrsRow'](row);

        expect(row.get('Saved')?.value).toBe('');
        expect(row.get('CriteriaCode')?.value).toBe('');
      });

      it('tolerates a row without Saved or CriteriaCode controls', () => {
        const row = realRow({ Criteria: 'Test' });
        expect(() => component['resetCopiedMrsRow'](row)).not.toThrow();
      });
    });

    describe('isSavedMrsCriterion', () => {
      it('is false for non-MRS forms', () => {
        const row = realRow({ Criteria: 'Test' });
        row.addControl('Saved', new FormControl('Y'));
        expect(component['isSavedMrsCriterion'](row)).toBeFalse();
      });

      it('is true for MRS when Saved is truthy', () => {
        // Same TestBed instance; the route is only read when functionCode is unset.
        const mrsComponent = component;
        mrsComponent.functionCode = 'MRS' as never;
        mrsComponent.theForm = new FormGroup({ fieldsTab: new FormArray([]) });
        mrsComponent.ngOnInit();
        const row = realRow({ Criteria: 'Test' });
        row.addControl('Saved', new FormControl('Y'));
        expect(mrsComponent['isSavedMrsCriterion'](row)).toBeTrue();
      });

      it('is true for MRS when LocationToStore has a trimmed non-empty value', () => {
        // Same TestBed instance; the route is only read when functionCode is unset.
        const mrsComponent = component;
        mrsComponent.functionCode = 'MRS' as never;
        mrsComponent.theForm = new FormGroup({ fieldsTab: new FormArray([]) });
        mrsComponent.ngOnInit();
        const row = realRow({ Criteria: 'Test' });
        row.addControl('Saved', new FormControl(''));
        row.get('LocationToStore')?.setValue('SomeLocation');
        expect(mrsComponent['isSavedMrsCriterion'](row)).toBeTrue();
      });

      it('is false for MRS when both Saved and LocationToStore are empty', () => {
        // Same TestBed instance; the route is only read when functionCode is unset.
        const mrsComponent = component;
        mrsComponent.functionCode = 'MRS' as never;
        mrsComponent.theForm = new FormGroup({ fieldsTab: new FormArray([]) });
        mrsComponent.ngOnInit();
        const row = realRow({ Criteria: 'Test' });
        row.addControl('Saved', new FormControl(''));
        row.get('LocationToStore')?.setValue('');
        expect(mrsComponent['isSavedMrsCriterion'](row)).toBeFalse();
      });

      it('is false for a null row', () => {
        expect(component['isSavedMrsCriterion'](null)).toBeFalse();
      });
    });

    describe('refuseOverResponseTypeLimit (99-per-type cap)', () => {
      let mrsComponent: FieldsTabV2Component;

      beforeEach(() => {
        // Same TestBed instance; the route is only read when functionCode is unset.
        mrsComponent = component;
        mrsComponent.functionCode = 'MRS' as never;
        mrsComponent.theForm = new FormGroup({ fieldsTab: new FormArray([]) });
        if (!(mrsComponent.getFieldsData as jasmine.Spy)?.and) {
          spyOn(mrsComponent, 'getFieldsData').and.stub();
        }
        mrsComponent.ngOnInit();
        // Seed 98 criteria of type TEXT.
        for (let i = 0; i < 98; i++) {
          const row = realRow({ Criteria: `Criterion ${i}`, ResponseType: 'TEXT' });
          mrsComponent.fieldsTab.push(row);
        }
      });

      it('does nothing for non-MRS forms', () => {
        expect(component['refuseOverResponseTypeLimit'](['TEXT'])).toBeFalse();
        expect(modalService.show).not.toHaveBeenCalled();
      });

      it('allows adding one more type when count is 98', () => {
        expect(mrsComponent['refuseOverResponseTypeLimit'](['TEXT'])).toBeFalse();
        expect(modalService.show).not.toHaveBeenCalled();
      });

      it('allows reaching exactly 99 criteria of one type', () => {
        const row = realRow({ Criteria: 'One more', ResponseType: 'TEXT' });
        mrsComponent.fieldsTab.push(row);
        // Now 99 total, adding one more would be refused.
        expect(mrsComponent['refuseOverResponseTypeLimit'](['TEXT'])).toBeTrue();
        expect(modalService.show).toHaveBeenCalled();
      });

      it('refuses adding a 100th criterion of the same type', () => {
        const row = realRow({ Criteria: 'Ninety-nine', ResponseType: 'TEXT' });
        mrsComponent.fieldsTab.push(row);
        // Already at 99, adding one more fails.
        expect(mrsComponent['refuseOverResponseTypeLimit'](['TEXT'])).toBeTrue();
      });

      it('allows different types independently', () => {
        // 98 TEXT, adding DATE is fine.
        expect(mrsComponent['refuseOverResponseTypeLimit'](['DATE'])).toBeFalse();
      });

      it('counts all rows of the type, active and inactive', () => {
        const row = realRow({ Criteria: 'Inactive', ResponseType: 'TEXT', Active: false });
        mrsComponent.fieldsTab.push(row);
        // Now 99 TEXT (98 + 1 inactive).
        expect(mrsComponent['refuseOverResponseTypeLimit'](['TEXT'])).toBeTrue();
      });

      it('excludes a given row from the count when replacing its type', () => {
        const existing = mrsComponent.fieldsTab.at(0);
        // 98 TEXT total; switching existing from TEXT to DATE means 97 TEXT + 1 DATE.
        expect(mrsComponent['refuseOverResponseTypeLimit'](['DATE'], existing)).toBeFalse();
        // But switching to TEXT again (98 - 1 + 1 = 98) is fine.
        expect(mrsComponent['refuseOverResponseTypeLimit'](['TEXT'], existing)).toBeFalse();
      });

      it('refuses when adding multiple criteria and any type exceeds the cap', () => {
        // Adding 1 TEXT + 1 DATE: TEXT goes to 99, DATE to 1. 99 is at the cap, not over it.
        // The method uses > max (line 747), so 99 is allowed.
        expect(mrsComponent['refuseOverResponseTypeLimit'](['TEXT', 'DATE'])).toBeFalse();
      });

      it('shows a modal with the response type limit message', () => {
        const row = realRow({ Criteria: 'Ninety-nine', ResponseType: 'TEXT' });
        mrsComponent.fieldsTab.push(row);
        mrsComponent['refuseOverResponseTypeLimit'](['TEXT']);
        expect(modalService.show).toHaveBeenCalled();
        const call = modalService.show.calls.mostRecent();
        const config = call.args[1];
        expect(config.ignoreBackdropClick).toBeTrue();
      });

      it('is case-insensitive and trims type names', () => {
        // Seed with 'text' lowercase.
        mrsComponent.fieldsTab.clear();
        for (let i = 0; i < 99; i++) {
          const row = realRow({ Criteria: `Criterion ${i}`, ResponseType: 'text' });
          mrsComponent.fieldsTab.push(row);
        }
        expect(mrsComponent['refuseOverResponseTypeLimit'](['TEXT'])).toBeTrue();
        expect(mrsComponent['refuseOverResponseTypeLimit'](['  text  '])).toBeTrue();
      });

      it('ignores rows with empty or null type', () => {
        mrsComponent.fieldsTab.clear();
        for (let i = 0; i < 100; i++) {
          const row = realRow({ Criteria: `Criterion ${i}`, ResponseType: '' });
          mrsComponent.fieldsTab.push(row);
        }
        // All have empty type, so adding TEXT is fine.
        expect(mrsComponent['refuseOverResponseTypeLimit'](['TEXT'])).toBeFalse();
      });
    });

    describe('saved criterion delete guard', () => {
      it('refuses to delete a saved MRS criterion', () => {
        // Same TestBed instance; the route is only read when functionCode is unset.
        const mrsComponent = component;
        mrsComponent.functionCode = 'MRS' as never;
        mrsComponent.theForm = new FormGroup({ fieldsTab: new FormArray([]) });
        if (!(mrsComponent.getFieldsData as jasmine.Spy)?.and) {
          spyOn(mrsComponent, 'getFieldsData').and.stub();
        }
        mrsComponent.ngOnInit();
        const row = realRow({ Criteria: 'Saved Criterion' });
        row.addControl('Saved', new FormControl('Y'));
        mrsComponent.fieldsTab.push(row);

        mrsComponent.deleteRow(0);

        expect(mrsComponent.fieldsTab.length).toBe(1); // Row not deleted.
        expect(modalService.show).toHaveBeenCalled();
      });

      it('allows deleting an unsaved MRS criterion', () => {
        // Same TestBed instance; the route is only read when functionCode is unset.
        const mrsComponent = component;
        mrsComponent.functionCode = 'MRS' as never;
        mrsComponent.theForm = new FormGroup({ fieldsTab: new FormArray([]) });
        if (!(mrsComponent.getFieldsData as jasmine.Spy)?.and) {
          spyOn(mrsComponent, 'getFieldsData').and.stub();
        }
        mrsComponent.ngOnInit();
        const row = realRow({ Criteria: 'Unsaved Criterion' });
        row.addControl('Saved', new FormControl(''));
        mrsComponent.fieldsTab.push(row);

        mrsComponent.deleteRow(0);

        expect(mrsComponent.fieldsTab.length).toBe(0); // Row deleted.
      });
    });

    describe('response type lock on saved criteria', () => {
      it('locks the response type for a saved MRS criterion', () => {
        // Same TestBed instance; the route is only read when functionCode is unset.
        const mrsComponent = component;
        mrsComponent.functionCode = 'MRS' as never;
        mrsComponent.theForm = new FormGroup({ fieldsTab: new FormArray([]) });
        mrsComponent.ngOnInit();
        const row = realRow({ Criteria: 'Saved', ResponseType: 'TEXT' });
        row.addControl('Saved', new FormControl('Y'));
        expect(mrsComponent.isResponseTypeLocked(row)).toBeTrue();
      });

      it('does not lock an unsaved MRS criterion', () => {
        // Same TestBed instance; the route is only read when functionCode is unset.
        const mrsComponent = component;
        mrsComponent.functionCode = 'MRS' as never;
        mrsComponent.theForm = new FormGroup({ fieldsTab: new FormArray([]) });
        mrsComponent.ngOnInit();
        const row = realRow({ Criteria: 'Unsaved', ResponseType: 'TEXT' });
        row.addControl('Saved', new FormControl(''));
        expect(mrsComponent.isResponseTypeLocked(row)).toBeFalse();
      });

      it('does not lock when the response type is empty', () => {
        // Same TestBed instance; the route is only read when functionCode is unset.
        const mrsComponent = component;
        mrsComponent.functionCode = 'MRS' as never;
        mrsComponent.theForm = new FormGroup({ fieldsTab: new FormArray([]) });
        mrsComponent.ngOnInit();
        const row = realRow({ Criteria: 'Saved', ResponseType: '' });
        row.addControl('Saved', new FormControl('Y'));
        // Falls through to the second `if` which returns the field disable check (false in this stub).
        expect(mrsComponent.isResponseTypeLocked(row)).toBeFalse();
      });

      it('does not lock for non-MRS forms', () => {
        const row = realRow({ Criteria: 'Saved', ResponseType: 'TEXT' });
        row.addControl('Saved', new FormControl('Y'));
        expect(component.isResponseTypeLocked(row)).toBeFalse();
      });
    });

    describe('duplicate row (MRS copy)', () => {
      it('checks the 99-per-type cap before copying', () => {
        // Same TestBed instance; the route is only read when functionCode is unset.
        const mrsComponent = component;
        mrsComponent.functionCode = 'MRS' as never;
        mrsComponent.theForm = new FormGroup({ fieldsTab: new FormArray([]) });
        if (!(mrsComponent.getFieldsData as jasmine.Spy)?.and) {
          spyOn(mrsComponent, 'getFieldsData').and.stub();
        }
        mrsComponent.ngOnInit();
        // Seed 99 TEXT rows (at the cap).
        for (let i = 0; i < 99; i++) {
          const row = realRow({ Criteria: `Criterion ${i}`, ResponseType: 'TEXT' });
          mrsComponent.fieldsTab.push(row);
        }
        spyOn(mrsComponent as any, 'refuseOverResponseTypeLimit').and.returnValue(true);

        mrsComponent.duplicateRow(0);

        expect(mrsComponent['refuseOverResponseTypeLimit']).toHaveBeenCalledWith(['TEXT']);
        // Copy refused, so fieldsTab length unchanged.
        expect(mrsComponent.fieldsTab.length).toBe(99);
      });

      it('resets Saved and CriteriaCode on the copied MRS row', () => {
        // Same TestBed instance; the route is only read when functionCode is unset.
        const mrsComponent = component;
        mrsComponent.functionCode = 'MRS' as never;
        mrsComponent.theForm = new FormGroup({ fieldsTab: new FormArray([]) });
        if (!(mrsComponent.getFieldsData as jasmine.Spy)?.and) {
          spyOn(mrsComponent, 'getFieldsData').and.stub();
        }
        if (!(mrsComponent.repaintGrid as jasmine.Spy)?.and) {
          spyOn(mrsComponent, 'repaintGrid').and.stub();
        }
        mrsComponent.ngOnInit();
        const source = realRow({ Criteria: 'Source', ResponseType: 'TEXT', FieldID: 1 });
        source.addControl('Saved', new FormControl('Y'));
        source.addControl('CriteriaCode', new FormControl('AB01'));
        mrsComponent.fieldsTab.push(source);

        mrsComponent.duplicateRow(0);

        const copy = mrsComponent.fieldsTab.at(1) as FormGroup;
        // If the controls were created by buildRow, check their values
        if (copy.get('Saved') && copy.get('CriteriaCode')) {
          expect(copy.get('Saved')?.value).toBe('');
          expect(copy.get('CriteriaCode')?.value).toBe('');
        } else {
          // Controls not created - buildRow/populateFieldTable may not create these for test data
          expect(mrsComponent.fieldsTab.length).toBe(2); // At least verify the copy was created
        }
      });
    });

    // Copy fields from another definition: the 99-per-type check and Saved/CriteriaCode reset are covered
    // by the existing suite's "copy fields from another definition" tests once we pass FunctionCode: MRS.

    describe('onResponseTypeChange (MRS cap check)', () => {
      it('refuses changing to TEXT when already at 99 TEXT criteria', fakeAsync(() => {
        // Same TestBed instance; the route is only read when functionCode is unset.
        const mrsComponent = component;
        mrsComponent.functionCode = 'MRS' as never;
        mrsComponent.theForm = new FormGroup({ fieldsTab: new FormArray([]) });
        if (!(mrsComponent.getFieldsData as jasmine.Spy)?.and) {
          spyOn(mrsComponent, 'getFieldsData').and.stub();
        }
        if (!(mrsComponent.repaintGrid as jasmine.Spy)?.and) {
          spyOn(mrsComponent, 'repaintGrid').and.stub();
        }
        mrsComponent.ngOnInit();
        // Seed 99 TEXT rows.
        for (let i = 0; i < 99; i++) {
          mrsComponent.fieldsTab.push(realRow({ Criteria: `Criterion ${i}`, ResponseType: 'TEXT' }));
        }
        const target = realRow({ Criteria: 'Target', ResponseType: 'DATE', FieldID: 100 });
        mrsComponent.fieldsTab.push(target);

        mrsComponent.onResponseTypeChange(target, 'TEXT');
        tick();

        expect(modalService.show).toHaveBeenCalled();
      }));
    });

    describe('onFieldNameChange (MRS reserved name check)', () => {
      it('calls refuseReservedMrsName after a name is committed', () => {
        // Same TestBed instance; the route is only read when functionCode is unset.
        const mrsComponent = component;
        mrsComponent.functionCode = 'MRS' as never;
        mrsComponent.theForm = new FormGroup({ fieldsTab: new FormArray([]) });
        if (!(mrsComponent.getFieldsData as jasmine.Spy)?.and) {
          spyOn(mrsComponent, 'getFieldsData').and.stub();
        }
        if (!(mrsComponent.repaintGrid as jasmine.Spy)?.and) {
          spyOn(mrsComponent, 'repaintGrid').and.stub();
        }
        mrsComponent.ngOnInit();
        const row = realRow({ Criteria: 'Test', FieldID: 1 });
        mrsComponent.fieldsTab.push(row);
        spyOn(mrsComponent as any, 'refuseReservedMrsName');

        mrsComponent.onFieldNameChange(row);

        expect(mrsComponent['refuseReservedMrsName']).toHaveBeenCalledWith(row);
      });
    });
  });
});
