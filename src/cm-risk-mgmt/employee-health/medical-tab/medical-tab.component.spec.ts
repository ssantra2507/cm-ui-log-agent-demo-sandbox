import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, ViewContainerRef } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { AuthService, CoreService as ApiCoreService, HomeService } from 'projects/cm-midas-api';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { By } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { EhExpandableGridComponent } from '../expandable-grid/eh-expandable-grid.component';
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

    it('should append an Immunizations row with the full detail-field shape', () => {
      component.addRow('Immunizations');

      const row = component.getArray('Immunizations').at(0);
      expect(row.get('AdministeredBy')).toBeTruthy();
      expect(row.get('Comments')).toBeTruthy();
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

  // verifies immunizationRowBuilder (bound row-factory passed into the expandable grid) produces a fresh
  // Immunizations row using the shared buildEmployeeHealthRow factory
  describe('immunizationRowBuilder', () => {
    it('should build a fresh Immunizations row group', () => {
      const row = component.immunizationRowBuilder();

      expect(row.get('Immunization')).toBeTruthy();
      expect(row.get('Site')).toBeTruthy();
      expect(row.get('Files')).toBeTruthy();
    });

    it('should build a new, independent group instance on each call', () => {
      const first = component.immunizationRowBuilder();
      const second = component.immunizationRowBuilder();

      expect(first).not.toBe(second);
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

    it('should bind the Immunizations detail-panel fields to their established dictionaries', () => {
      component.addRow('Immunizations');
      fixture.detectChanges();

      const bindings = dictionaryBindings(renderDetailTemplate(component.getArray('Immunizations').at(0)));

      expect(bindings.get('Immunization')).toEqual('EmpHlthImmunization');
      expect(bindings.get('FollowUpAction')).toEqual('EmpHlthActions');
      expect(bindings.get('AdministeredBy')).toEqual('Employees');
      expect(bindings.get('Route')).toEqual('MedicationRoute');
      expect(bindings.get('Site')).toEqual('Site');
      expect(bindings.get('Manufacturer')).toEqual('DrugManufacturers');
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
