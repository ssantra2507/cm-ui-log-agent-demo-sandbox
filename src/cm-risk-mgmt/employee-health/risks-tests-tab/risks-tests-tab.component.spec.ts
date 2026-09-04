import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, ViewContainerRef } from '@angular/core';
import { By } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { AuthService, CoreService as ApiCoreService, HomeService } from 'projects/cm-midas-api';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { EhExpandableGridComponent } from '../expandable-grid/eh-expandable-grid.component';
import { RisksTestsTabComponent } from './risks-tests-tab.component';

describe('RisksTestsTabComponent', () => {
  let component: RisksTestsTabComponent;
  let fixture: ComponentFixture<RisksTestsTabComponent>;
  let fb: FormBuilder;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        RisksTestsTabComponent,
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
        // The StdDxTests detail panel projects cm-comment, which injects ActivatedRoute.
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: new Map() } } },
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(RisksTestsTabComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fb = new FormBuilder();
    component.theForm = fb.group({
      Risks: fb.array([]),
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

  describe('getArray', () => {
    it('should return the FormArray for a given grid name', () => {
      expect(component.getArray('Risks')).toBe(component.theForm.get('Risks') as any);
    });
  });

  describe('addRow', () => {
    it('should append a Risks row with Risk/DateRiskStarts/DateRiskEnds fields', () => {
      component.addRow('Risks');

      const row = component.getArray('Risks').at(0);
      expect(row.get('Risk')).toBeTruthy();
      expect(row.get('DateRiskStarts')).toBeTruthy();
      expect(row.get('DateRiskEnds')).toBeTruthy();
    });

    it('should append a StdDxTests row with the full 8-field expandable-row shape', () => {
      component.addRow('StdDxTests');

      const row = component.getArray('StdDxTests').at(0);
      expect(row.get('Test')).toBeTruthy();
      expect(row.get('AnatomicSite')).toBeTruthy();
      expect(row.get('Comments')).toBeTruthy();
    });

    it('should mark the target array dirty', () => {
      component.addRow('Risks');

      expect(component.getArray('Risks').dirty).toBeTrue();
    });
  });

  describe('removeRow', () => {
    it('should remove the row at the given index', () => {
      component.addRow('Risks');
      component.addRow('Risks');

      component.removeRow('Risks', 1);

      expect(component.getArray('Risks').length).toEqual(1);
    });

    it('should remove index 0 correctly (falsy-index guard)', () => {
      component.addRow('StdDxTests');

      component.removeRow('StdDxTests', 0);

      expect(component.getArray('StdDxTests').length).toEqual(0);
    });

    it('should mark the target array dirty', () => {
      component.addRow('Risks');

      component.removeRow('Risks', 0);

      expect(component.getArray('Risks').dirty).toBeTrue();
    });
  });

  // verifies stdDxTestRowBuilder (bound row-factory passed into the expandable grid) produces a fresh
  // StdDxTests row using the shared buildEmployeeHealthRow factory
  describe('stdDxTestRowBuilder', () => {
    it('should build a fresh StdDxTests row group', () => {
      const row = component.stdDxTestRowBuilder();

      expect(row.get('AnatomicSite')).toBeTruthy();
      expect(row.get('Files')).toBeTruthy();
    });

    it('should build a new, independent group instance on each call', () => {
      const first = component.stdDxTestRowBuilder();
      const second = component.stdDxTestRowBuilder();

      expect(first).not.toBe(second);
    });
  });

  // verifies duplicateRow clones the row in place (the modern analog of legacy MGrid Cut+Paste,
  // AB#1711218). Only the plain Risks grid routes here; the StdDxTests expandable grid owns its own
  // duplicate (which additionally re-stamps _rowId).
  describe('duplicateRow', () => {
    it('should insert the clone directly after the source row', () => {
      component.addRow('Risks');
      component.getArray('Risks').at(0).get('DateRiskStarts').setValue('06/01/2025');
      component.addRow('Risks');

      component.duplicateRow('Risks', 0);

      expect(component.getArray('Risks').length).toEqual(3);
      expect(component.getArray('Risks').at(1).get('DateRiskStarts').value).toEqual('06/01/2025');
    });

    it('should clone independently of the source row', () => {
      component.addRow('Risks');
      component.getArray('Risks').at(0).get('DateRiskStarts').setValue('06/01/2025');

      component.duplicateRow('Risks', 0);
      component.getArray('Risks').at(1).get('DateRiskStarts').setValue('07/01/2025');

      expect(component.getArray('Risks').at(0).get('DateRiskStarts').value).toEqual('06/01/2025');
    });

    it('should mark the target array dirty', () => {
      component.addRow('Risks');
      component.getArray('Risks').markAsPristine();

      component.duplicateRow('Risks', 0);

      expect(component.getArray('Risks').dirty).toBeTrue();
    });
  });

  // verifies the sympl-quick-menu row-action keys route to the right handler — a renamed key silently
  // turns the menu item into a no-op
  describe('onRowMenuSelected', () => {
    it('should duplicate the row on the Duplicate key', () => {
      component.addRow('Risks');

      component.onRowMenuSelected('Duplicate', 'Risks', 0);

      expect(component.getArray('Risks').length).toEqual(2);
    });

    it('should remove the row on the Delete key', () => {
      component.addRow('Risks');

      component.onRowMenuSelected('Delete', 'Risks', 0);

      expect(component.getArray('Risks').length).toEqual(0);
    });

    it('should ignore an unrecognized menu key', () => {
      component.addRow('Risks');

      component.onRowMenuSelected('Something', 'Risks', 0);

      expect(component.getArray('Risks').length).toEqual(1);
    });
  });

  // Refactor guard: the field -> dictionary pairing is the contract a tab move must preserve. A
  // template relocated into another tab file that loses or mistypes `dictionary="..."` renders an
  // empty lookup silently, so the pairing is asserted off the rendered DOM rather than assumed.
  describe('dictionary bindings (refactor contract)', () => {
    it('should bind the Risks grid fields to their established dictionaries', () => {
      component.addRow('Risks');
      fixture.detectChanges();

      expect(dictionaryBindings(fixture.nativeElement).get('Risk')).toEqual('EmpHlthRisk');
    });

    it('should bind the StdDxTests detail-panel fields to their established dictionaries', () => {
      component.addRow('StdDxTests');
      fixture.detectChanges();

      const bindings = dictionaryBindings(renderDetailTemplate(component.getArray('StdDxTests').at(0)));

      expect(bindings.get('Test')).toEqual('EmpHlthStdDxTests');
      expect(bindings.get('FinalResult')).toEqual('EmpHlthResults');
      expect(bindings.get('FollowUpAction')).toEqual('EmpHlthActions');
      expect(bindings.get('AnatomicSite')).toEqual('WorkAnatomicSite');
    });
  });

  /** formControlName -> dictionary for every cm-dictionary under the given roots. */
  function dictionaryBindings(root: Element | Element[]): Map<string, string> {
    const roots = Array.isArray(root) ? root : [root];
    const found = roots.flatMap((node) => Array.from(node.querySelectorAll?.('cm-dictionary') ?? []));
    return new Map(
      found.map((el: Element) => [el.getAttribute('formControlName') ?? '', el.getAttribute('dictionary') ?? ''])
    );
  }

  /** The expandable grid's detail panel only renders once PrimeNG expands a row, which needs a real
   *  Table. Render the projected detail template directly instead — the bindings under test are static
   *  attributes, so an embedded view of the same TemplateRef is equivalent and far less brittle. */
  function renderDetailTemplate(row: unknown): Element[] {
    const grid = fixture.debugElement.query(By.directive(EhExpandableGridComponent));
    const view = grid.injector
      .get(ViewContainerRef)
      .createEmbeddedView(grid.componentInstance.detailTemplate, { $implicit: row });
    view.detectChanges();
    return view.rootNodes.filter((node: Node) => node.nodeType === Node.ELEMENT_NODE) as Element[];
  }
});
