import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DebugElement, getDebugNode, NO_ERRORS_SCHEMA, ViewContainerRef } from '@angular/core';
import { By } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, UntypedFormGroup } from '@angular/forms';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import {
  AuthService,
  CoreService as ApiCoreService,
  HomeService,
  NeonatalService,
  QMService,
} from 'projects/cm-midas-api';
import { DictionaryService as ApiDictionaryService } from 'projects/cm-midas-api/api/dictionary.service';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { EhExpandableGridComponent } from '../expandable-grid/eh-expandable-grid.component';
import { ImmunizationsTestingTabComponent } from './immunizations-testing-tab.component';

/** Immunizations & Testing tab — the renamed successor to the deleted Risks/Tests tab, created by the
 *  Figma tab-consolidation redesign. Two things make it worth its own suite rather than inheriting the
 *  old Risks/Tests specs verbatim:
 *
 *  1. Immunizations moved IN from the Medical tab and brought its own secure-comment identity
 *     (`secureImmunizationComments`) alongside StdDxTests' existing `secureComments`. Two distinct
 *     Secure Comment Maintenance entries now feed one tab, and crossing the two bindings would leak a
 *     secured comment — invisible to any spec that only checks the tab renders.
 *  2. The Risks grid moved OUT (to Medical), so this tab owns no plain grid at all: both grids are
 *     expandable, which is why there is no addRow/removeRow/duplicateRow here — the grid component owns
 *     the row lifecycle. A spec asserting those methods would be asserting the old tab's shape.
 */
describe('ImmunizationsTestingTabComponent', () => {
  let component: ImmunizationsTestingTabComponent;
  let fixture: ComponentFixture<ImmunizationsTestingTabComponent>;
  let fb: FormBuilder;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        ImmunizationsTestingTabComponent,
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
        // Both detail panels render real cm-dictionary controls. LockingService (reached via
        // DictionaryService -> AuthenticationService -> OpenitemsService) needs QMService and
        // NeonatalService alongside CoreService.
        QMService,
        NeonatalService,
        { provide: ApiDictionaryService, useValue: {} },
        // Both detail panels project cm-comment, which injects ActivatedRoute.
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: new Map() } } },
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(ImmunizationsTestingTabComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fb = new FormBuilder();
    component.theForm = fb.group({
      Immunizations: fb.array([]),
      StdDxTests: fb.array([]),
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
    // Figma shows both section cards expanded on arrival; defaulting either to false would hide a
    // populated grid behind a chevron the user has no reason to suspect.
    it('should default both collapsible sections to expanded', () => {
      expect(component.sectionExpanded.medicalImmunization).toBeTrue();
      expect(component.sectionExpanded.diagnosticTesting).toBeTrue();
    });

    // tabIsSelected is passed straight through to both expandable grids, which own the
    // re-expand-on-arrival behavior. It must default false so a background tab does not act selected.
    it('should default tabIsSelected to false', () => {
      expect(component.tabIsSelected).toBeFalse();
    });
  });

  // verifies toggleSection flips exactly the named section, in both directions, leaving the other alone
  describe('toggleSection', () => {
    it('should collapse the Medical Immunization section', () => {
      component.toggleSection('medicalImmunization');
      expect(component.sectionExpanded.medicalImmunization).toBeFalse();
    });

    it('should re-expand the Medical Immunization section on a second call', () => {
      component.toggleSection('medicalImmunization');
      component.toggleSection('medicalImmunization');
      expect(component.sectionExpanded.medicalImmunization).toBeTrue();
    });

    it('should collapse the Diagnostic Testing section', () => {
      component.toggleSection('diagnosticTesting');
      expect(component.sectionExpanded.diagnosticTesting).toBeFalse();
    });

    // The two sections are independently collapsible per Figma — a shared flag would close both.
    it('should not affect Diagnostic Testing when Medical Immunization is toggled', () => {
      component.toggleSection('medicalImmunization');
      expect(component.sectionExpanded.diagnosticTesting).toBeTrue();
    });

    it('should not affect Medical Immunization when Diagnostic Testing is toggled', () => {
      component.toggleSection('diagnosticTesting');
      expect(component.sectionExpanded.medicalImmunization).toBeTrue();
    });
  });

  // verifies the section chevron actually drives the grid's presence in the DOM, and points the right
  // way — a chevron that renders but never gates the body looks correct and does nothing
  describe('section collapse (template)', () => {
    it('should render both grids while both sections are expanded', () => {
      fixture.detectChanges();
      expect(gridFor('Immunizations')).not.toBeNull();
      expect(gridFor('StdDxTests')).not.toBeNull();
    });

    it('should remove the Immunizations grid when its section is collapsed', () => {
      component.sectionExpanded.medicalImmunization = false;
      fixture.detectChanges();

      expect(gridFor('Immunizations')).toBeNull();
      expect(gridFor('StdDxTests')).not.toBeNull();
    });

    it('should remove the Std Diagnostic Tests grid when its section is collapsed', () => {
      component.sectionExpanded.diagnosticTesting = false;
      fixture.detectChanges();

      expect(gridFor('StdDxTests')).toBeNull();
      expect(gridFor('Immunizations')).not.toBeNull();
    });

    // Split expanded/collapsed into two tests: the component uses push change detection, so mutating
    // sectionExpanded after a first detectChanges() trips NG0100 rather than re-rendering.
    it('should point both section chevrons up while expanded', () => {
      fixture.detectChanges();

      expect(chevronNames()).toEqual(['si-chevron-up', 'si-chevron-up']);
    });

    it('should point both section chevrons down while collapsed', () => {
      component.sectionExpanded.medicalImmunization = false;
      component.sectionExpanded.diagnosticTesting = false;
      fixture.detectChanges();

      expect(chevronNames()).toEqual(['si-chevron-down', 'si-chevron-down']);
    });

    it('should collapse a section when its header is clicked', () => {
      fixture.detectChanges();

      (fixture.nativeElement.querySelectorAll('.eh-section-header')[0] as HTMLElement).click();

      expect(component.sectionExpanded.medicalImmunization).toBeFalse();
    });
  });

  // Both grids hand the tab a row factory. verifies each builds the right grid's row shape — swapping
  // the two factories would produce rows whose controls silently do not match the rendered columns.
  describe('immunizationRowBuilder', () => {
    it('should build a fresh Immunizations row with its detail fields and a Files array', () => {
      const row = component.immunizationRowBuilder();

      expect(row.get('Immunization')).toBeTruthy();
      expect(row.get('DateOfImmunization')).toBeTruthy();
      expect(row.get('FollowUpAction')).toBeTruthy();
      expect(row.get('AdministeredBy')).toBeTruthy();
      expect(row.get('LotNo')).toBeTruthy();
      expect(row.get('Files')).toBeTruthy();
    });

    it('should build a new, independent group instance on each call', () => {
      expect(component.immunizationRowBuilder()).not.toBe(component.immunizationRowBuilder());
    });
  });

  describe('stdDxTestRowBuilder', () => {
    it('should build a fresh StdDxTests row with the reduced 4-column shape plus detail fields', () => {
      const row = component.stdDxTestRowBuilder();

      expect(row.get('Test')).toBeTruthy();
      expect(row.get('DateOfTest')).toBeTruthy();
      expect(row.get('FinalResult')).toBeTruthy();
      expect(row.get('FollowUpDate')).toBeTruthy();
      expect(row.get('AnatomicSite')).toBeTruthy();
      expect(row.get('Files')).toBeTruthy();
    });

    // The redesign dropped these two columns from StdDxTests only. Immunizations kept FollowUpAction,
    // so the two factories must not be interchangeable.
    it('should not build the dropped ResultDate / FollowUpAction controls', () => {
      const row = component.stdDxTestRowBuilder();

      expect(row.get('ResultDate')).toBeNull();
      expect(row.get('FollowUpAction')).toBeNull();
    });

    it('should build a new, independent group instance on each call', () => {
      expect(component.stdDxTestRowBuilder()).not.toBe(component.stdDxTestRowBuilder());
    });
  });

  // Refactor contract: Immunizations moved in from medical-tab and StdDxTests from risks-tests-tab. A
  // relocated template that loses or mistypes `dictionary="..."` renders an empty lookup silently, so
  // the field -> dictionary pairing is asserted off the rendered DOM rather than assumed.
  describe('dictionary bindings (refactor contract)', () => {
    it('should preserve the Immunizations dictionaries across the move from the Medical tab', () => {
      const bindings = dictionaryBindings(detailNodesFor('Immunizations'));

      expect(bindings.get('Immunization')).toEqual('EmpHlthImmunization');
      expect(bindings.get('FollowUpAction')).toEqual('EmpHlthActions');
      expect(bindings.get('AdministeredBy')).toEqual('Employees');
      expect(bindings.get('Route')).toEqual('MedicationRoute');
      expect(bindings.get('Site')).toEqual('Site');
      expect(bindings.get('Manufacturer')).toEqual('DrugManufacturers');
    });

    it('should preserve the StdDxTests dictionaries across the tab rename', () => {
      const bindings = dictionaryBindings(detailNodesFor('StdDxTests'));

      expect(bindings.get('Test')).toEqual('EmpHlthStdDxTests');
      expect(bindings.get('FinalResult')).toEqual('EmpHlthResults');
      expect(bindings.get('AnatomicSite')).toEqual('WorkAnatomicSite');
    });

    // The dropped Follow-up Action column must be gone from the markup too, not just the row model —
    // a leftover cm-dictionary would bind to a control that no longer exists.
    it('should not render a Follow-up Action dictionary in the StdDxTests detail panel', () => {
      expect(dictionaryBindings(detailNodesFor('StdDxTests')).has('FollowUpAction')).toBeFalse();
    });
  });

  // The two grids draw their `secure` flag from two DIFFERENT @Inputs because they are two distinct
  // Secure Comment Maintenance entries (EMPLOYEEHEALTH_IMMUNIZATIONS.COMMENTS vs
  // EMPLOYEEHEALTH_STDDXTESTS.COMMENTS). Crossing them would secure the wrong comment — or expose one.
  describe('secure comment routing', () => {
    it('should bind the Immunizations comment to secureImmunizationComments, not secureComments', () => {
      component.secureImmunizationComments = true;
      component.secureComments = false;
      fixture.detectChanges();

      expect(commentSecureFlag('Immunizations')).toBeTrue();
    });

    it('should bind the Std Diagnostic Tests comment to secureComments, not secureImmunizationComments', () => {
      component.secureImmunizationComments = false;
      component.secureComments = true;
      fixture.detectChanges();

      expect(commentSecureFlag('StdDxTests')).toBeTrue();
    });

    it('should leave the Immunizations comment unsecured when only secureComments is set', () => {
      component.secureImmunizationComments = false;
      component.secureComments = true;
      fixture.detectChanges();

      expect(commentSecureFlag('Immunizations')).toBeFalsy();
    });

    it('should leave the Std Diagnostic Tests comment unsecured when only secureImmunizationComments is set', () => {
      component.secureImmunizationComments = true;
      component.secureComments = false;
      fixture.detectChanges();

      expect(commentSecureFlag('StdDxTests')).toBeFalsy();
    });

    it('should pass secureOverride through to both comment fields', () => {
      component.secureOverride = true;
      fixture.detectChanges();

      expect(commentOverrideFlag('Immunizations')).toBeTrue();
      expect(commentOverrideFlag('StdDxTests')).toBeTrue();
    });
  });

  // verifies the @Inputs the parent binds uniformly across every tab child reach both grids
  describe('input pass-through', () => {
    it('should pass isInquiry to both grids', () => {
      component.isInquiry = true;
      fixture.detectChanges();

      expect(gridInstance('Immunizations').isInquiry).toBeTrue();
      expect(gridInstance('StdDxTests').isInquiry).toBeTrue();
    });

    it('should pass tabIsSelected to both grids', () => {
      component.tabIsSelected = true;
      fixture.detectChanges();

      expect(gridInstance('Immunizations').tabIsSelected).toBeTrue();
      expect(gridInstance('StdDxTests').tabIsSelected).toBeTrue();
    });

    // The grids sit inside the tab's own chevron cards, so they must NOT also draw their own collapsible
    // header — two nested chevrons for one grid is the bug this guards.
    it('should leave both grids non-collapsible (the tab owns the chevron layer)', () => {
      fixture.detectChanges();

      expect(gridInstance('Immunizations').collapsible).toBeFalse();
      expect(gridInstance('StdDxTests').collapsible).toBeFalse();
    });
  });

  /** The grid element for a named FormArray, or null when its section is collapsed. */
  function gridFor(arrayName: string): Element | null {
    return fixture.nativeElement.querySelector(`cm-eh-expandable-grid[arrayName="${arrayName}"]`);
  }

  /** The grid component instance for a named FormArray. */
  function gridInstance(arrayName: string): EhExpandableGridComponent {
    return gridDebugElement(arrayName).componentInstance as EhExpandableGridComponent;
  }

  function gridDebugElement(arrayName: string) {
    const grid = fixture.debugElement
      .queryAll(By.directive(EhExpandableGridComponent))
      .find((el) => (el.componentInstance as EhExpandableGridComponent).arrayName === arrayName);
    expect(grid).withContext(`no rendered grid for ${arrayName}`).toBeTruthy();
    return grid;
  }

  /** formControlName -> dictionary for every cm-dictionary under the given roots. */
  function dictionaryBindings(root: Element | Element[]): Map<string, string> {
    const roots = Array.isArray(root) ? root : [root];
    const found = roots.flatMap((node) => Array.from(node.querySelectorAll?.('cm-dictionary') ?? []));
    return new Map(
      found.map((el: Element) => [el.getAttribute('formControlName') ?? '', el.getAttribute('dictionary') ?? ''])
    );
  }

  /** The `[secure]` value actually bound to a grid's detail-panel cm-comment. */
  function commentSecureFlag(arrayName: string): boolean {
    return commentInstance(arrayName).secure;
  }

  /** The `[override]` value actually bound to a grid's detail-panel cm-comment. */
  function commentOverrideFlag(arrayName: string): boolean {
    return commentInstance(arrayName).override;
  }

  /** cm-comment is a real component here (CmCoreModule is imported), so `[secure]`/`[override]` are
   *  property bindings on the instance rather than DOM attributes. The detail panel is rendered outside
   *  the fixture's own view, so reach the instance through getDebugNode rather than fixture.query. */
  function commentInstance(arrayName: string): { secure: boolean; override: boolean } {
    const el = detailNodesFor(arrayName).flatMap((node) =>
      Array.from(node.querySelectorAll?.('cm-comment') ?? [])
    )[0];
    expect(el).withContext(`no cm-comment in the ${arrayName} detail panel`).toBeTruthy();

    return (getDebugNode(el) as DebugElement).componentInstance as { secure: boolean; override: boolean };
  }

  /** The expandable grid's detail panel only renders once PrimeNG expands a row, which needs a real
   *  Table. Render the projected detail template directly instead — the bindings under test are static
   *  or component-scoped, so an embedded view of the same TemplateRef is equivalent and far less brittle. */
  function detailNodesFor(arrayName: string): Element[] {
    fixture.detectChanges();
    const grid = gridDebugElement(arrayName);
    const row: UntypedFormGroup =
      arrayName === 'Immunizations' ? component.immunizationRowBuilder() : component.stdDxTestRowBuilder();
    const view = grid.injector
      .get(ViewContainerRef)
      .createEmbeddedView((grid.componentInstance as EhExpandableGridComponent).detailTemplate, {
        $implicit: row,
      });
    view.detectChanges();
    return view.rootNodes.filter((node: Node) => node.nodeType === Node.ELEMENT_NODE) as Element[];
  }

  /** The `name` each section chevron is currently rendering, in document order. `sympl-icon` is an Alloy
   *  custom element, so Angular writes `[name]` as a DOM property rather than an attribute. */
  function chevronNames(): string[] {
    return Array.from(
      fixture.nativeElement.querySelectorAll('.eh-section-header sympl-icon') as NodeListOf<Element>
    ).map((el) => (el as unknown as { name?: string }).name ?? el.getAttribute('name') ?? '');
  }
});
