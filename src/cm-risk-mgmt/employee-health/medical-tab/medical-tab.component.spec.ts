import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { AuthService, CoreService as ApiCoreService, HomeService, NeonatalService, QMService } from 'projects/cm-midas-api';
import { DictionaryService as ApiDictionaryService } from 'projects/cm-midas-api/api/dictionary.service';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { ActivatedRoute } from '@angular/router';
import { MedicalTabComponent } from './medical-tab.component';

describe('MedicalTabComponent', () => {
  let component: MedicalTabComponent;
  let fixture: ComponentFixture<MedicalTabComponent>;
  let fb: FormBuilder;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        MedicalTabComponent,
        ReactiveFormsModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        FormBuilder,
        HomeService,
        CoreService,
        ApiCoreService,
        AuthService,
        AuthenticationService,
        CMValidators,
        // LockingService (injected via DictionaryService -> AuthenticationService -> OpenitemsService)
        // needs QMService and NeonatalService alongside CoreService.
        QMService,
        NeonatalService,
        { provide: ApiDictionaryService, useValue: {} },
        // The Immunizations detail panel projects cm-comment, which injects ActivatedRoute.
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: new Map() } } },
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(MedicalTabComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fb = new FormBuilder();
    component.theForm = fb.group({
      Medications: fb.array([]),
      Allergies: fb.array([]),
      Immunizations: fb.array([]),
      Risks: fb.array([]),
      PastHistory: fb.array([]),
      Visits: fb.array([]),
    });
    component.isInquiry = false;
  });

  afterEach(() => {
    httpMock?.match(() => true);
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    // Figma shows all 3 section cards expanded on arrival.
    it('should default all three collapsible sections to expanded', () => {
      expect(component.sectionExpanded.medicationAllergy).toBeTrue();
      expect(component.sectionExpanded.medicalHistory).toBeTrue();
      expect(component.sectionExpanded.healthRisk).toBeTrue();
    });
  });

  // verifies toggleSection flips exactly the named section, in both directions, leaving the others alone
  describe('toggleSection', () => {
    (['medicationAllergy', 'medicalHistory', 'healthRisk'] as const).forEach((section) => {
      it(`should collapse the ${section} section`, () => {
        component.toggleSection(section);
        expect(component.sectionExpanded[section]).toBeFalse();
      });

      it(`should re-expand the ${section} section on a second call`, () => {
        component.toggleSection(section);
        component.toggleSection(section);
        expect(component.sectionExpanded[section]).toBeTrue();
      });

      // Independently collapsible per Figma — a shared flag would close all three at once.
      it(`should leave the other sections expanded when ${section} is toggled`, () => {
        component.toggleSection(section);

        const others = (['medicationAllergy', 'medicalHistory', 'healthRisk'] as const).filter(
          (s) => s !== section
        );
        others.forEach((s) => expect(component.sectionExpanded[s]).withContext(s).toBeTrue());
      });
    });
  });

  // verifies each chevron actually gates its own grids in the DOM — a chevron that renders but never
  // gates the body looks correct and does nothing. Each case mutates before the single detectChanges()
  // because the component uses push change detection (a post-render mutation trips NG0100).
  describe('section collapse (template)', () => {
    /** The p-table elements currently rendered, keyed by their formArrayName. */
    const renderedGrids = (): string[] =>
      Array.from(fixture.nativeElement.querySelectorAll('p-table') as NodeListOf<Element>).map(
        (el) => el.getAttribute('formArrayName') ?? ''
      );

    it('should render all five grids while every section is expanded', () => {
      fixture.detectChanges();

      expect(renderedGrids()).toEqual([
        'Medications',
        'Allergies',
        'PastHistory',
        'Visits',
        'Risks',
      ]);
    });

    it('should hide Medications and Allergies when the Medication & Allergies section is collapsed', () => {
      component.sectionExpanded.medicationAllergy = false;
      fixture.detectChanges();

      expect(renderedGrids()).toEqual(['PastHistory', 'Visits', 'Risks']);
    });

    it('should hide PastHistory and Visits when the Medical History section is collapsed', () => {
      component.sectionExpanded.medicalHistory = false;
      fixture.detectChanges();

      expect(renderedGrids()).toEqual(['Medications', 'Allergies', 'Risks']);
    });

    it('should hide Risks when the Health risk section is collapsed', () => {
      component.sectionExpanded.healthRisk = false;
      fixture.detectChanges();

      expect(renderedGrids()).toEqual(['Medications', 'Allergies', 'PastHistory', 'Visits']);
    });

    it('should point every section chevron up while expanded', () => {
      fixture.detectChanges();

      expect(chevronNames()).toEqual(['si-chevron-up', 'si-chevron-up', 'si-chevron-up']);
    });

    it('should point every section chevron down while collapsed', () => {
      component.sectionExpanded.medicationAllergy = false;
      component.sectionExpanded.medicalHistory = false;
      component.sectionExpanded.healthRisk = false;
      fixture.detectChanges();

      expect(chevronNames()).toEqual(['si-chevron-down', 'si-chevron-down', 'si-chevron-down']);
    });

    it('should collapse a section when its header is clicked', () => {
      fixture.detectChanges();

      (fixture.nativeElement.querySelectorAll('.eh-section-header')[1] as HTMLElement).click();

      expect(component.sectionExpanded.medicalHistory).toBeFalse();
    });
  });

  // Immunizations moved OUT to the renamed Immunizations & Testing tab. The old immunizationRowBuilder
  // and the EhExpandableGridComponent import went with it, so this tab must own no expandable grid at
  // all — a leftover would render Immunizations on two tabs against one shared FormArray.
  describe('Immunizations moved out (refactor contract)', () => {
    it('should no longer expose an immunizationRowBuilder', () => {
      expect((component as unknown as { immunizationRowBuilder?: unknown }).immunizationRowBuilder)
        .toBeUndefined();
    });

    it('should not render an expandable grid, even with rows in the shared Immunizations array', () => {
      component.addRow('Immunizations');
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('cm-eh-expandable-grid')).toBeNull();
    });
  });

  // verifies getArray resolves the named FormArray off the parent-owned theForm
  describe('getArray', () => {
    it('should return the FormArray for a given grid name', () => {
      expect(component.getArray('Medications')).toBe(component.theForm.get('Medications') as any);
    });
  });

  // verifies addRow appends a new row of the correct shape and marks the array dirty
  describe('addRow', () => {
    it('should append a Medication row to the Medications array', () => {
      component.addRow('Medications');

      expect(component.getArray('Medications').length).toEqual(1);
      expect(component.getArray('Medications').at(0).get('Medication')).toBeTruthy();
    });

    // The tab-consolidation redesign moved PastHistory/Visits IN from the deleted History tab and Risks
    // IN from the renamed Immunizations & Testing tab. Immunizations moved OUT. These replace the old
    // `addRow('Immunizations')` case, which asserted the pre-refactor tab shape.
    it('should append a PastHistory row with its condition/restriction fields (moved in from History)', () => {
      component.addRow('PastHistory');

      const row = component.getArray('PastHistory').at(0);
      expect(row.get('PastHistory')).toBeTruthy();
      expect(row.get('Restriction')).toBeTruthy();
    });

    it('should append a Visits row with its visit/disposition fields (moved in from History)', () => {
      component.addRow('Visits');

      const row = component.getArray('Visits').at(0);
      expect(row.get('Visit')).toBeTruthy();
      expect(row.get('Disposition')).toBeTruthy();
    });

    it('should append a Risks row with its risk/date fields (moved in from Risks-Tests)', () => {
      component.addRow('Risks');

      const row = component.getArray('Risks').at(0);
      expect(row.get('Risk')).toBeTruthy();
      expect(row.get('DateRiskStarts')).toBeTruthy();
      expect(row.get('DateRiskEnds')).toBeTruthy();
    });

    it('should mark the target array dirty', () => {
      component.addRow('Allergies');

      expect(component.getArray('Allergies').dirty).toBeTrue();
    });
  });

  // verifies removeRow removes the row at the given index (including index 0) and marks the array dirty
  describe('removeRow', () => {
    it('should remove the row at the given index', () => {
      component.addRow('Medications');
      component.addRow('Medications');

      component.removeRow('Medications', 0);

      expect(component.getArray('Medications').length).toEqual(1);
    });

    it('should remove index 0 correctly (falsy-index guard)', () => {
      component.addRow('Allergies');

      component.removeRow('Allergies', 0);

      expect(component.getArray('Allergies').length).toEqual(0);
    });

    it('should mark the target array dirty', () => {
      component.addRow('Medications');

      component.removeRow('Medications', 0);

      expect(component.getArray('Medications').dirty).toBeTrue();
    });
  });

  // verifies duplicateRow clones the row in place (the modern analog of legacy MGrid Cut+Paste,
  // AB#1711218) — the plain grids get no _rowId, so the clone is a straight value/validator copy
  describe('duplicateRow', () => {
    it('should insert the clone directly after the source row', () => {
      component.addRow('Medications');
      component.getArray('Medications').at(0).get('Medication').setValue({ OID: 7, Code: 'ASA', Name: 'Aspirin' });
      component.addRow('Medications');

      component.duplicateRow('Medications', 0);

      const array = component.getArray('Medications');
      expect(array.length).toEqual(3);
      expect(array.at(1).get('Medication').value).toEqual({ OID: 7, Code: 'ASA', Name: 'Aspirin' });
    });

    it('should clone independently of the source row', () => {
      component.addRow('Allergies');
      component.getArray('Allergies').at(0).get('Allergy').setValue({ OID: 3, Code: 'PCN', Name: 'Penicillin' });

      component.duplicateRow('Allergies', 0);
      component.getArray('Allergies').at(1).get('Allergy').setValue({ OID: 4, Code: 'LTX', Name: 'Latex' });

      expect(component.getArray('Allergies').at(0).get('Allergy').value.OID).toEqual(3);
    });

    it('should mark the target array dirty', () => {
      component.addRow('Medications');
      component.getArray('Medications').markAsPristine();

      component.duplicateRow('Medications', 0);

      expect(component.getArray('Medications').dirty).toBeTrue();
    });
  });

  // verifies the sympl-quick-menu row-action keys route to the right handler — a renamed key silently
  // turns the menu item into a no-op, which is why the keys are pinned in the row-builders spec too
  describe('onRowMenuSelected', () => {
    it('should duplicate the row on the Duplicate key', () => {
      component.addRow('Medications');

      component.onRowMenuSelected('Duplicate', 'Medications', 0);

      expect(component.getArray('Medications').length).toEqual(2);
    });

    it('should remove the row on the Delete key', () => {
      component.addRow('Medications');

      component.onRowMenuSelected('Delete', 'Medications', 0);

      expect(component.getArray('Medications').length).toEqual(0);
    });

    it('should ignore an unrecognized menu key', () => {
      component.addRow('Medications');

      component.onRowMenuSelected('Something', 'Medications', 0);

      expect(component.getArray('Medications').length).toEqual(1);
    });
  });

  // verifies the Formulary synonym rule (AB#1720759): the dictionary Name arrives as
  // "Code Description {Synonym}" and must be stripped to the bracketed synonym, which is the composed
  // name legacy saves and reloads. Without this the value round-trips differently than in legacy.
  describe('medicationChanged', () => {
    it('should strip a bracketed synonym down to just the synonym', () => {
      component.addRow('Medications');
      const row = component.getArray('Medications').at(0) as any;
      row.get('Medication').setValue({ OID: 12, Code: 'AKT', Name: 'A K-TRACIN {Bacitracin}' });

      component.medicationChanged(row, 'Medication');

      expect(row.get('Medication').value).toEqual({ OID: 12, Code: 'AKT', Name: 'Bacitracin' });
    });

    it('should leave a Name with no bracketed synonym unchanged', () => {
      component.addRow('Medications');
      const row = component.getArray('Medications').at(0) as any;
      row.get('Medication').setValue({ OID: 12, Code: 'ASA', Name: 'Aspirin' });

      component.medicationChanged(row, 'Medication');

      expect(row.get('Medication').value.Name).toEqual('Aspirin');
    });

    it('should do nothing when the selection has no OID (cleared field)', () => {
      component.addRow('Medications');
      const row = component.getArray('Medications').at(0) as any;
      row.get('Medication').setValue({ OID: 0, Code: '', Name: 'x {y}' });

      component.medicationChanged(row, 'Medication');

      expect(row.get('Medication').value.Name).toEqual('x {y}');
    });

    it('should not throw when the named control is absent', () => {
      component.addRow('Medications');
      const row = component.getArray('Medications').at(0) as any;

      expect(() => component.medicationChanged(row, 'NotAField')).not.toThrow();
    });
  });

  // Refactor guard: the field -> dictionary pairing is the contract a tab move must preserve. A
  // template relocated into another tab file that loses or mistypes `dictionary="..."` renders an
  // empty lookup silently, so the pairing is asserted off the rendered DOM rather than assumed.
  describe('dictionary bindings (refactor contract)', () => {
    it('should bind the collapsed-grid fields to their established dictionaries', () => {
      component.addRow('Medications');
      component.addRow('Allergies');
      fixture.detectChanges();

      const bindings = dictionaryBindings(fixture.nativeElement);

      expect(bindings.get('Medication')).toEqual('Formulary');
      expect(bindings.get('Allergy')).toEqual('EmpHlthAllergies');
    });

    // PastHistory/Visits arrived from the deleted History tab and Risks from the renamed
    // Immunizations & Testing tab. Their dictionaries must survive the move verbatim.
    it('should preserve the Medical History dictionaries moved in from the History tab', () => {
      component.addRow('PastHistory');
      component.addRow('Visits');
      fixture.detectChanges();

      const bindings = dictionaryBindings(fixture.nativeElement);

      expect(bindings.get('PastHistory')).toEqual('EmpHlthPastHistory');
      expect(bindings.get('Restriction')).toEqual('EmpHlthRestrictions');
      expect(bindings.get('Visit')).toEqual('EmpHlthVisit');
      expect(bindings.get('Disposition')).toEqual('EmpHlthDisposition');
    });

    it('should preserve the Risks dictionary moved in from the Risks-Tests tab', () => {
      component.addRow('Risks');
      fixture.detectChanges();

      expect(dictionaryBindings(fixture.nativeElement).get('Risk')).toEqual('EmpHlthRisk');
    });
  });

  /** The `name` each section chevron is currently rendering, in document order. `sympl-icon` is an Alloy
   *  custom element, so Angular writes `[name]` as a DOM property rather than an attribute. */
  function chevronNames(): string[] {
    return Array.from(
      fixture.nativeElement.querySelectorAll('.eh-section-header sympl-icon') as NodeListOf<Element>
    ).map((el) => (el as unknown as { name?: string }).name ?? el.getAttribute('name') ?? '');
  }

  /** formControlName -> dictionary for every cm-dictionary under the given roots. */
  function dictionaryBindings(root: Element | Element[]): Map<string, string> {
    const roots = Array.isArray(root) ? root : [root];
    const found = roots.flatMap((node) => Array.from(node.querySelectorAll?.('cm-dictionary') ?? []));
    return new Map(
      found.map((el: Element) => [el.getAttribute('formControlName') ?? '', el.getAttribute('dictionary') ?? ''])
    );
  }
});
