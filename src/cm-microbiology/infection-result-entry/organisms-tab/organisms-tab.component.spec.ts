import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NgZone, NO_ERRORS_SCHEMA } from '@angular/core';
import {
  FormGroup,
  ReactiveFormsModule,
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormGroup,
} from '@angular/forms';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ToastrModule } from 'ngx-toastr';
import { Subject } from 'rxjs';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  HomeService as ApiHomeService,
  DocumentViewerService,
  DocumentListService,
  WorklistService,
  HCMService,
  MicrobiologyResults,
} from 'projects/cm-midas-api';
import { OrganismsTabComponent } from './organisms-tab.component';

describe('OrganismsTabComponent', () => {
  let component: OrganismsTabComponent;
  let fixture: ComponentFixture<OrganismsTabComponent>;
  let fb: UntypedFormBuilder;
  let theForm: FormGroup;
  let ngZone: NgZone;

  /** Drives the shared grid's "add row" channel, which the component subscribes to. */
  let newRowSubject: Subject<{ length: number; pTableId: string }>;

  const caseManagementServiceMock = {
    getNewRow: (): unknown => newRowSubject.asObservable(),
    setNewRow: jasmine.createSpy('setNewRow'),
  };

  /** A model organism with optional susceptibilities, shaped like the API payload. */
  const buildOrganism = (name: string, drugs: string[] = []): unknown => ({
    Organism: { OID: 1, Code: name.substring(0, 3), Name: name },
    Method: { OID: 2, Code: 'CULT', Name: 'Culture' },
    Susceptibilities: drugs.map((d) => ({
      LabAntimicrobial: { OID: 3, Code: d.substring(0, 3), Name: d },
      Resistance: { OID: 4, Code: 'S', Name: 'Sensitive' },
      ResultValue: '<=0.5',
    })),
  });

  const buildModel = (organisms: unknown[]): MicrobiologyResults =>
    ({ OID: 1, ResultID: 'MR001', Organisms: organisms }) as unknown as MicrobiologyResults;

  const organismsArray = (): UntypedFormArray => theForm.get('Organisms') as UntypedFormArray;

  beforeEach(async () => {
    newRowSubject = new Subject<{ length: number; pTableId: string }>();
    caseManagementServiceMock.setNewRow.calls.reset();

    // CmCoreModule supplies the real cm-dictionary/cm-text value accessors used in the
    // expanded-row templates; its DI chain is satisfied by the generated API services.
    // Same provider set as src/cm-case-management/avoidable-denied/avoidable-denied.component.spec.ts.
    await TestBed.configureTestingModule({
      imports: [
        OrganismsTabComponent,
        ReactiveFormsModule,
        CmCoreModule,
        HttpClientTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
      ],
      providers: [
        ApiAuthService,
        ApiCoreService,
        ApiHelpService,
        ApiPatientService,
        ApiHomeService,
        WorklistService,
        DocumentViewerService,
        DocumentListService,
        HCMService,
        Router,
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({
                PatientOID: '1',
                EncounterOID: '1',
                FunctionCode: 'MICE',
              }),
            },
          },
        },
        { provide: CmCaseManagementService, useValue: caseManagementServiceMock },
        BsModalService,
        FieldRulesService,
        LoaderService,
        RulesService,
        HelpService,
        CMValidators,
        provideNoopAnimations(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fb = TestBed.inject(UntypedFormBuilder);
    theForm = fb.group({ Organisms: fb.array([]) });
    ngZone = TestBed.inject(NgZone);

    fixture = TestBed.createComponent(OrganismsTabComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('theForm', theForm);
  });

  afterEach(() => {
    try {
      fixture?.destroy();
    } catch {
      /* teardown of CmCoreModule children is not under test */
    }
  });

  // INITIAL STATE
  describe('INITIAL STATE', () => {
    // Verifies the component instantiates with the required theForm input bound
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    // Verifies mode flags default to entry / non-interfaced
    it('should default isInquiry and isInterfaced to false', () => {
      expect(component.isInquiry()).toBeFalse();
      expect(component.isInterfaced()).toBeFalse();
    });

    // Verifies no organism row is expanded initially (sentinel ID -1)
    it('should start with no organism row expanded', () => {
      expect(component.expandedRowIndex()).toEqual({ ID: -1, Status: false });
    });

    // Verifies no susceptibility row is expanded initially
    it('should start with no susceptibility row expanded', () => {
      expect(component.susceptibilityExpandedRowIndex()).toEqual({ ID: -1, Status: false });
    });

    // Verifies no organism is selected initially, which gates the detail grid
    it('should start with no organism selected', () => {
      expect(component.selectedOrganismIndex()).toBe(-1);
      expect(component.selectedOrganismName()).toBe('');
    });
  });

  // Grid configuration — column order and mandatory flags come from engg-task 8.2
  describe('grid configuration', () => {
    // Verifies the master grid exposes Organism then Method, with Organism mandatory (col 0)
    it('should configure the organisms grid columns', () => {
      expect(component.tableData.length).toBe(2);
      expect(component.tableData[0].formControl).toBe('Organism');
      expect(component.tableData[0].tableHeader.isMandatory).toBeTrue();
      expect(component.tableData[1].formControl).toBe('Method');
      expect(component.tableData[1].tableHeader.isMandatory).toBeFalsy();
    });

    // Verifies the detail grid exposes Lab Antimicrobial, Result and Sensitivity, with Lab
    // Antimicrobial mandatory (col 0) — matches legacy's grdDrugs, whose Drug column is the only
    // mandatory field (InfectionResult.resx grdDrugs.ColumnProperties); Result/Sensitivity are not.
    it('should configure the susceptibilities grid columns', () => {
      expect(component.susceptibilityTableData.length).toBe(3);
      expect(component.susceptibilityTableData[0].formControl).toBe('LabAntimicrobial');
      expect(component.susceptibilityTableData[0].tableHeader.isMandatory).toBeTrue();
      expect(component.susceptibilityTableData[1].formControl).toBe('ResultValue');
      expect(component.susceptibilityTableData[1].tableHeader.isMandatory).toBeFalsy();
      expect(component.susceptibilityTableData[2].formControl).toBe('Resistance');
      expect(component.susceptibilityTableData[2].tableHeader.isMandatory).toBeFalsy();
    });

    // Verifies the two grids carry distinct ids — the add-row channel routes on these
    it('should give the two grids distinct ids', () => {
      expect(component.tableParam.id).toBe('Organisms');
      expect(component.susceptibilityTableParam.id).toBe('Susceptibilities');
      expect(component.tableParam.id).not.toBe(component.susceptibilityTableParam.id);
    });
  });

  // EFFECT — model/form driven population
  describe('EFFECT — populateOrganisms()', () => {
    // Verifies the empty-model path leaves the FormArray empty rather than throwing
    it('should leave the array empty when no model is bound', () => {
      fixture.detectChanges();
      expect(organismsArray().length).toBe(0);
    });

    // Verifies the `|| []` fallback when the model has no Organisms property
    it('should leave the array empty when the model has no Organisms', () => {
      fixture.componentRef.setInput('theModel', { OID: 1 } as MicrobiologyResults);
      fixture.detectChanges();
      expect(organismsArray().length).toBe(0);
    });

    // Verifies one row group is built per organism in the model
    it('should build one row per organism in the model', () => {
      fixture.componentRef.setInput(
        'theModel',
        buildModel([buildOrganism('E coli'), buildOrganism('S aureus')]),
      );
      fixture.detectChanges();

      expect(organismsArray().length).toBe(2);
      expect(organismsArray().at(0).get('Organism')?.value.Name).toBe('E coli');
      expect(organismsArray().at(1).get('Organism')?.value.Name).toBe('S aureus');
    });

    // Verifies nested susceptibilities are built as a FormArray under their organism
    it('should build nested susceptibility rows', () => {
      fixture.componentRef.setInput(
        'theModel',
        buildModel([buildOrganism('E coli', ['Ampicillin', 'Gentamicin'])]),
      );
      fixture.detectChanges();

      const nested = organismsArray().at(0).get('Susceptibilities') as UntypedFormArray;
      expect(nested.length).toBe(2);
      expect(nested.at(0).get('LabAntimicrobial')?.value.Name).toBe('Ampicillin');
      expect(nested.at(0).get('ResultValue')?.value).toBe('<=0.5');
    });

    // Verifies each row is assigned its positional FieldID (the grid's dataKey)
    it('should assign sequential FieldIDs to the rows', () => {
      fixture.componentRef.setInput(
        'theModel',
        buildModel([buildOrganism('E coli'), buildOrganism('S aureus')]),
      );
      fixture.detectChanges();

      expect(organismsArray().at(0).get('FieldID')?.value).toBe(0);
      expect(organismsArray().at(1).get('FieldID')?.value).toBe(1);
    });

    // Verifies rows loaded from the model are not flagged as new
    it('should not mark model-loaded rows as new', () => {
      fixture.componentRef.setInput('theModel', buildModel([buildOrganism('E coli')]));
      fixture.detectChanges();

      expect(organismsArray().at(0).get('isNew')?.value).toBeFalse();
    });

    // Verifies the array is cleared before repopulating, so switching results does not
    // leave the previous result's organisms behind
    it('should clear previous rows when the model changes', () => {
      fixture.componentRef.setInput(
        'theModel',
        buildModel([buildOrganism('E coli'), buildOrganism('S aureus')]),
      );
      fixture.detectChanges();
      expect(organismsArray().length).toBe(2);

      fixture.componentRef.setInput('theModel', buildModel([buildOrganism('Klebsiella')]));
      fixture.detectChanges();

      expect(organismsArray().length).toBe(1);
      expect(organismsArray().at(0).get('Organism')?.value.Name).toBe('Klebsiella');
    });

    // Verifies the `if (!organisms) return` guard: populating against a form that has no
    // Organisms array is a no-op rather than a throw. Asserted on the method directly —
    // rendering such a form legitimately fails in the child grid, which requires a real
    // FormArray, so that is not the component guard under test here.
    it('should not throw when the form has no Organisms array', () => {
      fixture.componentRef.setInput('theForm', fb.group({ Other: [''] }));
      fixture.componentRef.setInput('theModel', buildModel([buildOrganism('E coli')]));

      expect(component.organismsArray()).toBeNull();
      expect(() => component['populateOrganisms']()).not.toThrow();
    });

    // Verifies the same guard on the add path — no row is created and nothing throws
    it('should not throw when adding an organism to a form without the array', () => {
      fixture.componentRef.setInput('theForm', fb.group({ Other: [''] }));

      expect(() => newRowSubject.next({ length: 0, pTableId: 'Organisms' })).not.toThrow();
    });

    // Verifies an organism row that arrives invalid from the model (e.g. this component was just
    // destroyed and recreated — navigating home and back — while the row was mid-edit) re-expands
    // itself on population instead of staying collapsed, the same way it would if the tab had merely
    // been switched (which never destroys this instance and so never loses `expandedRowIndex`).
    it('should re-expand an organism row that arrives invalid from the model', () => {
      fixture.componentRef.setInput(
        'theModel',
        buildModel([buildOrganism('E coli'), { Organism: { OID: 0, Code: '', Name: '' }, Susceptibilities: [] }]),
      );
      fixture.detectChanges();

      expect(component.expandedRowIndex()).toEqual({ ID: 1, Status: true });
    });

  });

  // Selection policy (resolveOrganismSelection): the tab must always open on an organism so its Lab
  // antimicrobial list is showing — pre-select the first one, but ONLY when nothing is selected yet.
  // An existing selection survives a repopulation (tab switch, save-refresh) and a selection restored
  // from the pill's session storage (home navigation) wins over the first-row default.
  describe('organism selection policy', () => {
    // Verifies the default: a freshly populated grid pre-selects row 0 and its antimicrobials
    it('should pre-select the first organism when nothing is selected', () => {
      fixture.componentRef.setInput(
        'theModel',
        buildModel([buildOrganism('E coli', ['Ampicillin']), buildOrganism('S aureus', ['Vancomycin'])]),
      );
      fixture.detectChanges();

      expect(component.selectedOrganismIndex()).toBe(0);
      expect(component.selectedOrganismName()).toBe('E coli');
      expect(component.selectedSusceptibilitiesArray().length).toBe(1);
      expect(component.selectedSusceptibilitiesArray().at(0).get('LabAntimicrobial')?.value.Name).toBe('Ampicillin');
    });

    // Verifies nothing is pre-selected when the result has no organisms at all
    it('should select nothing when the result has no organisms', () => {
      fixture.componentRef.setInput('theModel', buildModel([]));
      fixture.detectChanges();

      expect(component.selectedOrganismIndex()).toBe(-1);
      expect(component.selectedOrganismRow()).toBeNull();
    });

    // Verifies an existing selection is kept when the SAME result is repopulated — buildData()
    // re-creates the model object on every pill snapshot/save, and switching tabs never destroys this
    // instance, so the user's chosen organism must not snap back to the first row
    it('should keep the selected organism when the same result is repopulated', () => {
      fixture.componentRef.setInput(
        'theModel',
        buildModel([buildOrganism('E coli', ['Ampicillin']), buildOrganism('S aureus', ['Vancomycin'])]),
      );
      fixture.detectChanges();
      component.getSelectedRowIndex(1);

      fixture.componentRef.setInput(
        'theModel',
        buildModel([buildOrganism('E coli', ['Ampicillin']), buildOrganism('S aureus', ['Vancomycin'])]),
      );
      fixture.detectChanges();

      expect(component.selectedOrganismIndex()).toBe(1);
      // The rebuild replaced every nested array — the detail grid must be on the NEW one, not the
      // orphaned array cached from before the rebuild
      expect(component.selectedSusceptibilitiesArray()).toBe(
        organismsArray().at(1).get('Susceptibilities') as UntypedFormArray,
      );
    });

    // Verifies the index restored from pill session storage wins over the first-row default,
    // so navigating home and back reopens the tab on the organism the user was working on
    it('should restore the organism index carried over from pill storage', () => {
      fixture.componentRef.setInput('initialSelectedOrganismIndex', 1);
      fixture.componentRef.setInput('theModel', buildModel([buildOrganism('E coli'), buildOrganism('S aureus')]));
      fixture.detectChanges();

      expect(component.selectedOrganismIndex()).toBe(1);
      expect(component.selectedOrganismName()).toBe('S aureus');
    });

    // Verifies a stored index that outlived its row (deleted on an earlier visit) is clamped
    // to the last row rather than leaving the detail grid bound to nothing
    it('should clamp a stored index past the end of the grid', () => {
      fixture.componentRef.setInput('initialSelectedOrganismIndex', 5);
      fixture.componentRef.setInput('theModel', buildModel([buildOrganism('E coli'), buildOrganism('S aureus')]));
      fixture.detectChanges();

      expect(component.selectedOrganismIndex()).toBe(1);
    });

    // Verifies a switch to a DIFFERENT result drops the previous one's selection and starts
    // over on its own first organism
    it('should drop the selection when a different result is loaded', () => {
      fixture.componentRef.setInput('theModel', buildModel([buildOrganism('E coli'), buildOrganism('S aureus')]));
      fixture.detectChanges();
      component.getSelectedRowIndex(1);

      fixture.componentRef.setInput('theModel', {
        OID: 2,
        ResultID: 'MR002',
        Organisms: [buildOrganism('Klebsiella'), buildOrganism('Proteus')],
      } as unknown as MicrobiologyResults);
      fixture.detectChanges();

      expect(component.selectedOrganismIndex()).toBe(0);
      expect(component.selectedOrganismName()).toBe('Klebsiella');
    });

    // Verifies the shared GridComponent's automatic `selectedRowIndex.emit(-1)` (rowExpand() runs on
    // every ngAfterViewInit/ngOnChanges pass and emits expandedRowIndex.ID, which is -1 when no row is
    // expanded) is ignored — taking it as a deselection would wipe the pre-selection ~100ms after render
    it('should ignore the grid deselection emit and keep the pre-selected organism', () => {
      fixture.componentRef.setInput('theModel', buildModel([buildOrganism('E coli'), buildOrganism('S aureus')]));
      fixture.detectChanges();
      expect(component.selectedOrganismIndex()).toBe(0);

      component.getSelectedRowIndex(-1);

      expect(component.selectedOrganismIndex()).toBe(0);
      expect(component.susceptibilitiesLoading()).toBeFalse();
    });

    // Verifies the row group fed to the grid's [entrySelectedRow] highlight tracks the selection,
    // so a pre-selected/restored organism reads as selected without its editor being expanded
    it('should expose the selected row group for the grid highlight', () => {
      fixture.componentRef.setInput('theModel', buildModel([buildOrganism('E coli'), buildOrganism('S aureus')]));
      fixture.detectChanges();

      expect(component.selectedOrganismRow()).toBe(organismsArray().at(0) as UntypedFormGroup);

      component.getSelectedRowIndex(1);

      expect(component.selectedOrganismRow()).toBe(organismsArray().at(1) as UntypedFormGroup);
    });

    // Verifies the host is told about the selection so it can persist it with the rest of the pill state
    it('should report the selected organism index to the host', () => {
      const spy = jasmine.createSpy('selectedOrganismIndexChanged');
      component.selectedOrganismIndexChanged.subscribe(spy);

      fixture.componentRef.setInput('theModel', buildModel([buildOrganism('E coli'), buildOrganism('S aureus')]));
      fixture.detectChanges();
      expect(spy).toHaveBeenCalledWith(0);

      component.getSelectedRowIndex(1);

      expect(spy).toHaveBeenCalledWith(1);
    });

    // Verifies an unchanged selection is not re-reported (a repopulation resolves to the same row)
    it('should not re-report an unchanged organism index', () => {
      const spy = jasmine.createSpy('selectedOrganismIndexChanged');
      component.selectedOrganismIndexChanged.subscribe(spy);

      fixture.componentRef.setInput('theModel', buildModel([buildOrganism('E coli'), buildOrganism('S aureus')]));
      fixture.detectChanges();
      component.getSelectedRowIndex(0);

      expect(spy).toHaveBeenCalledTimes(1);
    });
  });

  // getSelectedRowIndex() — this is the ONLY place that ever sets susceptibilityExpandedRowIndex on
  // organism selection. The shared GridComponent (avoidable-denied/grid/grid.component.ts:282)
  // unconditionally emits `selectedRowIndex` at the end of every rowExpand() call — including the
  // automatic ngAfterViewInit/ngOnChanges re-expand of an invalid organism row on a freshly
  // (re)constructed component (see populateOrganisms()'s expandedRowIndex derivation) — so this method
  // runs right after that auto re-expand, not just on a user click, and MUST derive the susceptibility
  // grid's expand state from validity rather than unconditionally collapsing it, or it would immediately
  // re-collapse the very antimicrobial row a home-navigation destroy/recreate needs to keep open.
  describe('getSelectedRowIndex() — susceptibility expansion', () => {
    // Verifies selecting an organism with a bad Lab Antimicrobial re-expands that row — whether the
    // selection came from a user click or (as on a restore) from the grid's own auto re-expand emit.
    it('should re-expand an antimicrobial row left invalid on the selected organism', () => {
      fixture.componentRef.setInput(
        'theModel',
        buildModel([
          {
            Organism: { OID: 5, Code: 'KLE', Name: 'Klebsiella' },
            Susceptibilities: [{ LabAntimicrobial: { OID: 0, Code: '', Name: '' }, ResultValue: '<=0.5' }],
          },
        ]),
      );
      fixture.detectChanges();

      component.getSelectedRowIndex(0);

      expect(component.susceptibilityExpandedRowIndex()).toEqual({ ID: 0, Status: true });
    });

    // Verifies selecting a clean organism still collapses the susceptibility panel — the derivation
    // must not leave a stale expanded row showing once the user moves to a different, valid organism.
    it('should collapse the susceptibility panel when the selected organism has no invalid row', () => {
      fixture.componentRef.setInput('theModel', buildModel([buildOrganism('E coli', ['Ampicillin'])]));
      fixture.detectChanges();

      component.getSelectedRowIndex(0);

      expect(component.susceptibilityExpandedRowIndex()).toEqual({ ID: -1, Status: false });
    });
  });

  // EFFECT — read-only gating (engg-task 8.2: interfaced results are read-only)
  describe('EFFECT — applyFormEnabledState()', () => {
    // Verifies the else branch: an editable entry form stays enabled
    it('should keep the form enabled in entry mode on a non-interfaced result', () => {
      fixture.detectChanges();
      expect(theForm.disabled).toBeFalse();
    });

    // Verifies the isInquiry branch disables the whole tab (MICI)
    it('should disable the form in inquiry mode', () => {
      fixture.componentRef.setInput('isInquiry', true);
      fixture.detectChanges();
      expect(theForm.disabled).toBeTrue();
    });

    // Verifies the isInterfaced branch disables the whole tab
    it('should disable the form for an interfaced result', () => {
      fixture.componentRef.setInput('isInterfaced', true);
      fixture.detectChanges();
      expect(theForm.disabled).toBeTrue();
    });

    // Verifies the both-true path disables the form
    it('should disable the form when both inquiry and interfaced', () => {
      fixture.componentRef.setInput('isInquiry', true);
      fixture.componentRef.setInput('isInterfaced', true);
      fixture.detectChanges();
      expect(theForm.disabled).toBeTrue();
    });

    // Verifies the form is re-enabled when the read-only condition is lifted
    it('should re-enable the form when inquiry mode is cleared', () => {
      fixture.componentRef.setInput('isInquiry', true);
      fixture.detectChanges();
      expect(theForm.disabled).toBeTrue();

      fixture.componentRef.setInput('isInquiry', false);
      fixture.detectChanges();
      expect(theForm.disabled).toBeFalse();
    });
  });

  // COMPUTED SIGNALS
  describe('COMPUTED SIGNALS', () => {
    // Verifies organismsArray() resolves the live FormArray off the bound form
    it('should expose the live Organisms FormArray', () => {
      expect(component.organismsArray()).toBe(organismsArray());
    });

    // Verifies organismsArray() re-reads when the form input changes identity
    it('should re-read the FormArray when theForm changes', () => {
      const replacement = fb.group({ Organisms: fb.array([]) });
      fixture.componentRef.setInput('theForm', replacement);

      expect(component.organismsArray()).toBe(replacement.get('Organisms') as UntypedFormArray);
    });

    // Verifies the index<0 branch returns the shared empty array, so the detail grid
    // renders empty rather than binding to undefined
    it('should return an empty susceptibilities array when no organism is selected', () => {
      expect(component.selectedOrganismIndex()).toBe(-1);
      expect(component.selectedSusceptibilitiesArray().length).toBe(0);
    });

    // Verifies the selected organism's own susceptibilities array is returned
    it('should return the selected organism susceptibilities', () => {
      fixture.componentRef.setInput(
        'theModel',
        buildModel([
          buildOrganism('E coli', ['Ampicillin']),
          buildOrganism('S aureus', ['Vancomycin', 'Oxacillin']),
        ]),
      );
      fixture.detectChanges();

      component.getSelectedRowIndex(1);

      expect(component.selectedSusceptibilitiesArray().length).toBe(2);
      expect(component.selectedSusceptibilitiesArray().at(0).get('LabAntimicrobial')?.value.Name).toBe(
        'Vancomycin',
      );
    });

    // Verifies the `|| emptySusceptibilitiesArray` fallback for an out-of-range index
    it('should fall back to an empty array for an out-of-range organism index', () => {
      component.getSelectedRowIndex(99);
      expect(component.selectedSusceptibilitiesArray().length).toBe(0);
    });

  });

  describe('selectedOrganismName()', () => {
    // Verifies the index<0 branch (nothing selected yet) returns an empty string
    it('should be empty when no organism is selected', () => {
      expect(component.selectedOrganismName()).toBe('');
    });

    // Verifies the selected organism's Name is surfaced once a row is chosen
    it('should return the selected organism Name', () => {
      fixture.componentRef.setInput('theModel', buildModel([buildOrganism('E coli'), buildOrganism('S aureus')]));
      fixture.detectChanges();

      component.getSelectedRowIndex(1);

      expect(component.selectedOrganismName()).toBe('S aureus');
    });

    // Verifies the `?.Name || ''` fallback when the selected organism has no Name
    it('should fall back to an empty string when the selected organism has no Name', () => {
      fixture.componentRef.setInput(
        'theModel',
        buildModel([{ Organism: { OID: 0, Code: '', Name: '' }, Susceptibilities: [] }]),
      );
      fixture.detectChanges();

      component.getSelectedRowIndex(0);

      expect(component.selectedOrganismName()).toBe('');
    });
  });

  // PUBLIC METHODS
  describe('getSelectedRowIndex()', () => {
    // Verifies selecting an organism records the index (drives the detail grid)
    it('should store the selected organism index', () => {
      component.getSelectedRowIndex(2);
      expect(component.selectedOrganismIndex()).toBe(2);
    });

    // Verifies switching organisms collapses any expanded susceptibility row, so the
    // detail grid cannot show an expanded row belonging to the previous organism
    it('should collapse the expanded susceptibility row when the organism changes', () => {
      component.setSusceptibilityExpandedRow({ ID: 3, Status: true });
      expect(component.susceptibilityExpandedRowIndex()).toEqual({ ID: 3, Status: true });

      component.getSelectedRowIndex(1);

      expect(component.susceptibilityExpandedRowIndex()).toEqual({ ID: -1, Status: false });
    });

    // Verifies the loading overlay flag is set synchronously on selection, so the
    // template can show the spinner as soon as the click is handled
    it('should set susceptibilitiesLoading synchronously when an organism is selected', () => {
      component.getSelectedRowIndex(0);
      expect(component.susceptibilitiesLoading()).toBeTrue();
    });

    // Verifies the loading overlay clears once the zone stabilises (grid re-render
    // for the newly selected organism has settled), not synchronously.
    // NgZone.onStable only fires on a real unstable→stable transition, which is timing-
    // dependent on Zone.js's task queue and unreliable to provoke deterministically in a
    // test harness. onStable is a public EventEmitter, so emitting it directly simulates
    // "the zone just stabilised" without depending on real macrotask timing.
    it('should clear susceptibilitiesLoading once the zone stabilises', () => {
      component.getSelectedRowIndex(0);
      expect(component.susceptibilitiesLoading()).toBeTrue();

      ngZone.onStable.emit();

      expect(component.susceptibilitiesLoading()).toBeFalse();
    });

    // Verifies each new selection re-arms the loading flag, so repeated organism
    // switches each show the overlay rather than only the first one
    it('should re-arm susceptibilitiesLoading on a subsequent selection', () => {
      component.getSelectedRowIndex(0);
      ngZone.onStable.emit();
      expect(component.susceptibilitiesLoading()).toBeFalse();

      component.getSelectedRowIndex(1);
      expect(component.susceptibilitiesLoading()).toBeTrue();

      ngZone.onStable.emit();
      expect(component.susceptibilitiesLoading()).toBeFalse();
    });
  });

  describe('setExpandedRow() / setSusceptibilityExpandedRow()', () => {
    // Verifies the organism grid's expand event is recorded
    it('should store the expanded organism row', () => {
      component.setExpandedRow({ ID: 5, Status: true });
      expect(component.expandedRowIndex()).toEqual({ ID: 5, Status: true });
    });

    // Verifies a collapse event is recorded
    it('should store a collapsed organism row', () => {
      component.setExpandedRow({ ID: 5, Status: false });
      expect(component.expandedRowIndex()).toEqual({ ID: 5, Status: false });
    });

    // Verifies the susceptibility grid's expand event is recorded independently
    it('should store the expanded susceptibility row', () => {
      component.setSusceptibilityExpandedRow({ ID: 2, Status: true });
      expect(component.susceptibilityExpandedRowIndex()).toEqual({ ID: 2, Status: true });
      expect(component.expandedRowIndex()).toEqual({ ID: -1, Status: false });
    });
  });

  // FORM / row lifecycle driven by the shared grid's add-row channel
  describe('add row via the grid channel', () => {
    // Verifies an Organisms-grid add pushes a new organism row
    it('should add an organism row when the organisms grid requests one', () => {
      fixture.detectChanges();

      newRowSubject.next({ length: organismsArray().length, pTableId: 'Organisms' });

      expect(organismsArray().length).toBe(1);
      expect(organismsArray().at(0).get('isNew')?.value).toBeTrue();
    });

    // Verifies a new organism row starts with the empty dictionary entry, not null
    it('should initialise a new organism row with an empty dictionary entry', () => {
      fixture.detectChanges();
      newRowSubject.next({ length: organismsArray().length, pTableId: 'Organisms' });

      expect(organismsArray().at(0).get('Organism')?.value).toEqual({ OID: 0, Code: '', Name: '' });
    });

    // Verifies a new organism row is invalid until an organism is chosen (CF-001: col 0 mandatory)
    it('should make a new organism row invalid until an organism is picked', () => {
      fixture.detectChanges();
      newRowSubject.next({ length: organismsArray().length, pTableId: 'Organisms' });

      expect(organismsArray().at(0).get('Organism')?.invalid).toBeTrue();
    });

    // Verifies added rows receive incrementing FieldIDs (max + 1)
    it('should assign incrementing FieldIDs to added organism rows', () => {
      fixture.detectChanges();

      newRowSubject.next({ length: organismsArray().length, pTableId: 'Organisms' });
      newRowSubject.next({ length: organismsArray().length, pTableId: 'Organisms' });

      expect(organismsArray().at(0).get('FieldID')?.value).toBe(0);
      expect(organismsArray().at(1).get('FieldID')?.value).toBe(1);
    });

    // Verifies that the FieldID assigned to a new row comes from the payload's length property
    it('should use the payload length as the FieldID for a new row', () => {
      fixture.detectChanges();

      newRowSubject.next({ length: 7, pTableId: 'Organisms' });

      expect(organismsArray().at(0).get('FieldID')?.value).toBe(7);
    });

    // Verifies the `index ?? ''` fallback for FieldID inside buildOrganismGroup(): every real call
    // site (populateOrganisms's forEach, addNewOrganism's getFieldID() result) always supplies a
    // numeric index, so this fallback is otherwise unreachable. Exercised directly on the private
    // builder to guard the FieldID assignment without a real code path that omits the index.
    it('should default a new organism row FieldID to an empty string when no index is supplied', () => {
      const group = component['buildOrganismGroup']({ Organism: { OID: 1, Code: 'E', Name: 'E coli' } });

      expect(group.get('FieldID')?.value).toBe('');
    });

    // Verifies the same `index ?? ''` fallback inside buildSusceptibilityGroup(), for the same
    // reason — every real call site always supplies a numeric index.
    it('should default a new susceptibility row FieldID to an empty string when no index is supplied', () => {
      const group = component['buildSusceptibilityGroup']({ LabAntimicrobial: { OID: 3, Code: 'A', Name: 'Amp' } });

      expect(group.get('FieldID')?.value).toBe('');
    });

    // Verifies a new FieldID continues past the model-loaded rows rather than colliding
    it('should continue FieldIDs past the model-loaded rows', () => {
      fixture.componentRef.setInput(
        'theModel',
        buildModel([buildOrganism('E coli'), buildOrganism('S aureus')]),
      );
      fixture.detectChanges();

      newRowSubject.next({ length: organismsArray().length, pTableId: 'Organisms' });

      expect(organismsArray().at(2).get('FieldID')?.value).toBe(2);
    });

    // Verifies adding an organism marks the form dirty and notifies the parent,
    // so the unsaved-changes guard fires
    it('should mark the form dirty and emit dataChanged when an organism is added', () => {
      const spy = jasmine.createSpy('dataChanged');
      component.dataChanged.subscribe(spy);
      fixture.detectChanges();

      newRowSubject.next({ length: organismsArray().length, pTableId: 'Organisms' });

      expect(theForm.dirty).toBeTrue();
      expect(theForm.touched).toBeTrue();
      expect(spy).toHaveBeenCalledTimes(1);
    });

    // Verifies a Susceptibilities-grid add targets the selected organism's nested array
    it('should add a susceptibility row to the selected organism', () => {
      fixture.componentRef.setInput('theModel', buildModel([buildOrganism('E coli')]));
      fixture.detectChanges();
      component.getSelectedRowIndex(0);

      newRowSubject.next({ length: component.selectedSusceptibilitiesArray().length, pTableId: 'Susceptibilities' });

      const nested = organismsArray().at(0).get('Susceptibilities') as UntypedFormArray;
      expect(nested.length).toBe(1);
      expect(nested.at(0).get('isNew')?.value).toBeTrue();
    });

    // Verifies a new susceptibility row is invalid until a lab antimicrobial is picked, mirroring
    // the Organism grid's mandatory-column behavior — regression test for the legacy Drug-column
    // mandatory check (MGrid.vb CheckMandatoryColumns) that Angular had dropped.
    it('should make a new susceptibility row invalid until a lab antimicrobial is picked', () => {
      fixture.componentRef.setInput('theModel', buildModel([buildOrganism('E coli')]));
      fixture.detectChanges();
      component.getSelectedRowIndex(0);

      newRowSubject.next({ length: component.selectedSusceptibilitiesArray().length, pTableId: 'Susceptibilities' });

      const nested = organismsArray().at(0).get('Susceptibilities') as UntypedFormArray;
      expect(nested.at(0).get('LabAntimicrobial')?.invalid).toBeTrue();
    });

    // Verifies Result and Sensitivity remain optional on a fresh susceptibility row
    it('should leave a new susceptibility row valid on Result and Sensitivity', () => {
      fixture.componentRef.setInput('theModel', buildModel([buildOrganism('E coli')]));
      fixture.detectChanges();
      component.getSelectedRowIndex(0);

      newRowSubject.next({ length: component.selectedSusceptibilitiesArray().length, pTableId: 'Susceptibilities' });

      const nested = organismsArray().at(0).get('Susceptibilities') as UntypedFormArray;
      expect(nested.at(0).get('ResultValue')?.valid).toBeTrue();
      expect(nested.at(0).get('Resistance')?.valid).toBeTrue();
    });

    // Verifies a susceptibility add with no organism selected lands on the shared empty array rather
    // than on a real row. Reached with an empty master grid: while organisms exist the tab always has
    // one selected (see the organism selection policy describe), so that is the only unselected state.
    it('should not add a susceptibility to any organism when none is selected', () => {
      fixture.componentRef.setInput('theModel', buildModel([]));
      fixture.detectChanges();
      expect(component.selectedOrganismIndex()).toBe(-1);

      expect(() =>
        newRowSubject.next({ length: component.selectedSusceptibilitiesArray().length, pTableId: 'Susceptibilities' }),
      ).not.toThrow();

      expect(organismsArray().length).toBe(0);
    });

    // Verifies the defensive guard when the susceptibilities array itself is unavailable
    it('should not throw when the susceptibilities array is unavailable', () => {
      fixture.detectChanges();
      Object.defineProperty(component, 'selectedSusceptibilitiesArray', {
        value: () => null,
      });

      expect(() => newRowSubject.next({ length: 0, pTableId: 'Susceptibilities' })).not.toThrow();
    });

    // Verifies an unrelated grid id is ignored by both branches
    it('should ignore an add request from an unrelated grid', () => {
      fixture.detectChanges();

      newRowSubject.next({ length: 0, pTableId: 'SomeOtherGrid' });

      expect(organismsArray().length).toBe(0);
    });

    // Verifies the `value?.pTableId` guard tolerates a null payload
    it('should ignore a null add-row payload', () => {
      fixture.detectChanges();

      expect(() =>
        newRowSubject.next(null as unknown as { length: number; pTableId: string }),
      ).not.toThrow();
      expect(organismsArray().length).toBe(0);
    });

    // Verifies the subscription is torn down on destroy, so a late emission cannot
    // mutate the form of a closed pill
    it('should stop reacting to add-row events after destroy', () => {
      fixture.detectChanges();
      fixture.destroy();

      newRowSubject.next({ length: organismsArray().length, pTableId: 'Organisms' });

      expect(organismsArray().length).toBe(0);
    });
  });

  describe('add-row selection (newRowAdded)', () => {
    // Verifies Add organism opens and selects the row it just created, not the one being edited before
    it('should expand and select the newly added organism instead of the previously open one', () => {
      fixture.componentRef.setInput('theModel', buildModel([buildOrganism('E coli'), buildOrganism('S aureus')]));
      fixture.detectChanges();
      component.setExpandedRow({ ID: 0, Status: true });
      component.getSelectedRowIndex(0);

      // The grid's Add organism sequence: push, emit newRowAdded, then report the expanded index.
      const newIndex = organismsArray().length;
      newRowSubject.next({ length: newIndex, pTableId: 'Organisms' });
      component.onOrganismRowAdded();
      component.getSelectedRowIndex(newIndex);

      expect(component.expandedRowIndex()).toEqual({ ID: newIndex, Status: true });
      expect(component.selectedOrganismIndex()).toBe(newIndex);
    });

    // Verifies a plain row click still leaves the expand state to the grid's own emissions
    it('should leave expandedRowIndex alone for an organism row index that was not just added', () => {
      fixture.componentRef.setInput('theModel', buildModel([buildOrganism('E coli'), buildOrganism('S aureus')]));
      fixture.detectChanges();
      component.setExpandedRow({ ID: 1, Status: true });

      component.getSelectedRowIndex(0);

      expect(component.expandedRowIndex()).toEqual({ ID: 1, Status: true });
    });

    // Verifies the same adoption on the Lab antimicrobial (detail) grid
    it('should expand the newly added lab antimicrobial row instead of the previously open one', () => {
      fixture.componentRef.setInput('theModel', buildModel([buildOrganism('E coli', ['Ampicillin'])]));
      fixture.detectChanges();
      component.getSelectedRowIndex(0);
      component.setSusceptibilityExpandedRow({ ID: 0, Status: true });

      const newIndex = component.selectedSusceptibilitiesArray().length;
      newRowSubject.next({ length: newIndex, pTableId: 'Susceptibilities' });
      component.onSusceptibilityRowAdded();
      component.getSelectedSusceptibilityRowIndex(newIndex);

      expect(component.susceptibilityExpandedRowIndex()).toEqual({ ID: newIndex, Status: true });
    });

    // Verifies the detail handler is inert for every emission that is not the row just added
    it('should leave the lab antimicrobial expand state alone for a row index that was not just added', () => {
      fixture.componentRef.setInput('theModel', buildModel([buildOrganism('E coli', ['Ampicillin'])]));
      fixture.detectChanges();
      component.getSelectedRowIndex(0);
      component.setSusceptibilityExpandedRow({ ID: 1, Status: true });

      component.getSelectedSusceptibilityRowIndex(0);

      expect(component.susceptibilityExpandedRowIndex()).toEqual({ ID: 1, Status: true });
    });
  });

  // The grid removes the row from the FormArray BEFORE emitting getDeletedRow and moves its own
  // selection to the neighbouring row (removeRow() in grid.component.ts), which the tests below
  // reproduce with an explicit removeAt() ahead of the call.
  describe('getDeletedOrganism()', () => {
    // Verifies the tab follows the grid to the row above, so the detail grid shows that
    // neighbour's antimicrobials instead of the tab being left with nothing selected
    it('should select the row above the deleted organism', () => {
      fixture.componentRef.setInput(
        'theModel',
        buildModel([buildOrganism('E coli', ['Ampicillin']), buildOrganism('S aureus', ['Vancomycin'])]),
      );
      fixture.detectChanges();
      component.getSelectedRowIndex(1);

      organismsArray().removeAt(1);
      component.getDeletedOrganism(1);

      expect(component.selectedOrganismIndex()).toBe(0);
      expect(component.selectedOrganismName()).toBe('E coli');
    });

    // Verifies deleting the first organism keeps the selection on the new first row
    it('should select the new first row when the first organism is deleted', () => {
      fixture.componentRef.setInput('theModel', buildModel([buildOrganism('E coli'), buildOrganism('S aureus')]));
      fixture.detectChanges();

      organismsArray().removeAt(0);
      component.getDeletedOrganism(0);

      expect(component.selectedOrganismIndex()).toBe(0);
      expect(component.selectedOrganismName()).toBe('S aureus');
    });

    // Verifies emptying the grid clears the selection and collapses the detail row, since there
    // is no longer any organism whose antimicrobials could be shown
    it('should clear the selection when the last organism is deleted', () => {
      fixture.componentRef.setInput('theModel', buildModel([buildOrganism('E coli')]));
      fixture.detectChanges();
      component.setSusceptibilityExpandedRow({ ID: 2, Status: true });

      organismsArray().removeAt(0);
      component.getDeletedOrganism(0);

      expect(component.selectedOrganismIndex()).toBe(-1);
      expect(component.selectedOrganismName()).toBe('');
      expect(component.susceptibilityExpandedRowIndex()).toEqual({ ID: -1, Status: false });
    });

    // Verifies the delete marks the form dirty and notifies the parent
    it('should mark the form dirty and emit dataChanged', () => {
      const spy = jasmine.createSpy('dataChanged');
      component.dataChanged.subscribe(spy);

      component.getDeletedOrganism(0);

      expect(theForm.dirty).toBeTrue();
      expect(spy).toHaveBeenCalledTimes(1);
    });
  });

  describe('getDeletedSusceptibility()', () => {
    // Verifies deleting a drug row marks dirty and notifies, without losing the
    // organism selection (the detail grid stays open on the same organism)
    it('should mark dirty and emit dataChanged while keeping the organism selected', () => {
      const spy = jasmine.createSpy('dataChanged');
      component.dataChanged.subscribe(spy);
      component.getSelectedRowIndex(0);

      component.getDeletedSusceptibility();

      expect(theForm.dirty).toBeTrue();
      expect(spy).toHaveBeenCalledTimes(1);
      expect(component.selectedOrganismIndex()).toBe(0);
    });
  });

  describe('validationError()', () => {
    // Verifies delegation to the shared Utilities helper (no submittedInvalid on this tab —
    // expanded-row errors surface immediately)
    it('should delegate to Utilities.validationError with the field label', () => {
      const spy = spyOn(Utilities, 'validationError').and.returnValue('Organism is required');
      const control = fb.control('');

      const message = component.validationError(control, 'Organism');

      expect(spy).toHaveBeenCalledWith(control, 'Organism');
      expect(message).toBe('Organism is required');
    });

    // Verifies the fieldLabel default is an empty string when omitted
    it('should default fieldLabel to an empty string', () => {
      const spy = spyOn(Utilities, 'validationError').and.returnValue(false);
      const control = fb.control('');

      component.validationError(control);

      expect(spy).toHaveBeenCalledWith(control, '');
    });

    // Verifies a real mandatory-organism error yields a message (real helper, not stubbed)
    it('should return a message for an empty mandatory organism control', () => {
      fixture.detectChanges();
      newRowSubject.next({ length: organismsArray().length, pTableId: 'Organisms' });

      const control = (organismsArray().at(0) as UntypedFormGroup).get('Organism')!;

      expect(component.validationError(control, 'Organism')).toBeTruthy();
    });
  });

  // TEMPLATE INTERACTIONS
  describe('TEMPLATE INTERACTIONS', () => {
    // Verifies the two-grid layout renders in the default editable mode
    it('should render without error in entry mode', () => {
      expect(() => fixture.detectChanges()).not.toThrow();
    });

    // Verifies rendering with organisms and nested drugs present
    it('should render without error with populated organisms', () => {
      fixture.componentRef.setInput(
        'theModel',
        buildModel([buildOrganism('E coli', ['Ampicillin'])]),
      );
      expect(() => fixture.detectChanges()).not.toThrow();
    });

    // Verifies the read-only inquiry rendering path
    it('should render without error in inquiry mode', () => {
      fixture.componentRef.setInput('isInquiry', true);
      fixture.componentRef.setInput('theModel', buildModel([buildOrganism('E coli')]));
      expect(() => fixture.detectChanges()).not.toThrow();
    });

    // Verifies rendering once an organism is selected (detail grid enabled)
    it('should render without error with an organism selected', () => {
      fixture.componentRef.setInput(
        'theModel',
        buildModel([buildOrganism('E coli', ['Ampicillin'])]),
      );
      fixture.detectChanges();
      component.getSelectedRowIndex(0);
      expect(() => fixture.detectChanges()).not.toThrow();
    });

    // Verifies the loading overlay is present in the DOM while susceptibilitiesLoading is true
    it('should show the loading overlay while susceptibilities are loading', () => {
      fixture.componentRef.setInput(
        'theModel',
        buildModel([buildOrganism('E coli', ['Ampicillin'])]),
      );
      fixture.detectChanges();

      component.getSelectedRowIndex(0);
      fixture.detectChanges();

      const overlay = fixture.nativeElement.querySelector('.susceptibilities-loading-overlay');
      expect(overlay).toBeTruthy();
    });

    // Verifies the loading overlay is removed from the DOM once loading clears.
    // onStable is emitted directly to simulate zone stabilisation deterministically —
    // see the getSelectedRowIndex() describe block for why real macrotask timing is unreliable here.
    it('should hide the loading overlay once susceptibilities finish loading', () => {
      fixture.componentRef.setInput(
        'theModel',
        buildModel([buildOrganism('E coli', ['Ampicillin'])]),
      );
      fixture.detectChanges();

      component.getSelectedRowIndex(0);
      ngZone.onStable.emit();
      fixture.detectChanges();

      const overlay = fixture.nativeElement.querySelector('.susceptibilities-loading-overlay');
      expect(overlay).toBeFalsy();
    });
  });
});
