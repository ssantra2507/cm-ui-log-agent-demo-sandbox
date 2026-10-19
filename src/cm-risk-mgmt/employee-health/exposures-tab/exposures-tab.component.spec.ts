import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, ViewContainerRef } from '@angular/core';
import { By } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { AuthService, CoreService as ApiCoreService, HomeService, NeonatalService, QMService } from 'projects/cm-midas-api';
import { DictionaryService as ApiDictionaryService } from 'projects/cm-midas-api/api/dictionary.service';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { EhExpandableGridComponent } from '../expandable-grid/eh-expandable-grid.component';
import { ExposuresTabComponent } from './exposures-tab.component';

describe('ExposuresTabComponent', () => {
  let component: ExposuresTabComponent;
  let fixture: ComponentFixture<ExposuresTabComponent>;
  let fb: FormBuilder;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        ExposuresTabComponent,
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
        // The Communicable Exposures detail panel projects cm-comment, which injects ActivatedRoute.
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: new Map() } } },
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(ExposuresTabComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fb = new FormBuilder();
    component.theForm = fb.group({
      CommunicableExposures: fb.array([]),
      EnvironmentalExposures: fb.array([]),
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
      expect(component.getArray('EnvironmentalExposures')).toBe(
        component.theForm.get('EnvironmentalExposures') as any
      );
    });
  });

  describe('addRow', () => {
    // Environmental Exposures is the plain grid rendered last on the tab (independent of the communicable expandable grid)
    it('should append an EnvironmentalExposures row with Exposure/Location/DateFrom/DateTo fields', () => {
      component.addRow('EnvironmentalExposures');

      const row = component.getArray('EnvironmentalExposures').at(0);
      expect(row.get('Exposure')).toBeTruthy();
      expect(row.get('Location')).toBeTruthy();
      expect(row.get('DateFrom')).toBeTruthy();
      expect(row.get('DateTo')).toBeTruthy();
    });

    it('should mark the target array dirty', () => {
      component.addRow('EnvironmentalExposures');

      expect(component.getArray('EnvironmentalExposures').dirty).toBeTrue();
    });
  });

  describe('removeRow', () => {
    it('should remove the row at the given index', () => {
      component.addRow('EnvironmentalExposures');
      component.addRow('EnvironmentalExposures');

      component.removeRow('EnvironmentalExposures', 1);

      expect(component.getArray('EnvironmentalExposures').length).toEqual(1);
    });

    it('should remove index 0 correctly (falsy-index guard)', () => {
      component.addRow('EnvironmentalExposures');

      component.removeRow('EnvironmentalExposures', 0);

      expect(component.getArray('EnvironmentalExposures').length).toEqual(0);
    });

    it('should mark the target array dirty', () => {
      component.addRow('EnvironmentalExposures');

      component.removeRow('EnvironmentalExposures', 0);

      expect(component.getArray('EnvironmentalExposures').dirty).toBeTrue();
    });
  });

  // verifies communicableExposureRowBuilder (bound row-factory passed into the expandable grid) produces
  // a fresh CommunicableExposures row with the full 8-field detail shape
  describe('communicableExposureRowBuilder', () => {
    it('should build a fresh CommunicableExposures row group with the full detail-field shape', () => {
      const row = component.communicableExposureRowBuilder();

      expect(row.get('Type')).toBeTruthy();
      expect(row.get('Patient')).toBeTruthy();
      expect(row.get('TransmissionMode')).toBeTruthy();
      expect(row.get('Comments')).toBeTruthy();
    });

    it('should build a new, independent group instance on each call', () => {
      const first = component.communicableExposureRowBuilder();
      const second = component.communicableExposureRowBuilder();

      expect(first).not.toBe(second);
    });
  });

  // verifies duplicateRow clones the row in place (the modern analog of legacy MGrid Cut+Paste,
  // AB#1711218). Only the plain EnvironmentalExposures grid routes here; the CommunicableExposures
  // expandable grid owns its own duplicate (which additionally re-stamps _rowId).
  describe('duplicateRow', () => {
    it('should insert the clone directly after the source row', () => {
      component.addRow('EnvironmentalExposures');
      component.getArray('EnvironmentalExposures').at(0).get('DateFrom').setValue('06/01/2025');
      component.addRow('EnvironmentalExposures');

      component.duplicateRow('EnvironmentalExposures', 0);

      expect(component.getArray('EnvironmentalExposures').length).toEqual(3);
      expect(component.getArray('EnvironmentalExposures').at(1).get('DateFrom').value).toEqual('06/01/2025');
    });

    it('should clone independently of the source row', () => {
      component.addRow('EnvironmentalExposures');
      component.getArray('EnvironmentalExposures').at(0).get('DateFrom').setValue('06/01/2025');

      component.duplicateRow('EnvironmentalExposures', 0);
      component.getArray('EnvironmentalExposures').at(1).get('DateFrom').setValue('07/01/2025');

      expect(component.getArray('EnvironmentalExposures').at(0).get('DateFrom').value).toEqual('06/01/2025');
    });

    it('should mark the target array dirty', () => {
      component.addRow('EnvironmentalExposures');
      component.getArray('EnvironmentalExposures').markAsPristine();

      component.duplicateRow('EnvironmentalExposures', 0);

      expect(component.getArray('EnvironmentalExposures').dirty).toBeTrue();
    });
  });

  // verifies the sympl-quick-menu row-action keys route to the right handler — a renamed key silently
  // turns the menu item into a no-op
  describe('onRowMenuSelected', () => {
    it('should duplicate the row on the Duplicate key', () => {
      component.addRow('EnvironmentalExposures');

      component.onRowMenuSelected('Duplicate', 'EnvironmentalExposures', 0);

      expect(component.getArray('EnvironmentalExposures').length).toEqual(2);
    });

    it('should remove the row on the Delete key', () => {
      component.addRow('EnvironmentalExposures');

      component.onRowMenuSelected('Delete', 'EnvironmentalExposures', 0);

      expect(component.getArray('EnvironmentalExposures').length).toEqual(0);
    });

    it('should ignore an unrecognized menu key', () => {
      component.addRow('EnvironmentalExposures');

      component.onRowMenuSelected('Something', 'EnvironmentalExposures', 0);

      expect(component.getArray('EnvironmentalExposures').length).toEqual(1);
    });
  });

  // Refactor guard: the field -> dictionary pairing is the contract a tab move must preserve. A
  // template relocated into another tab file that loses or mistypes `dictionary="..."` renders an
  // empty lookup silently, so the pairing is asserted off the rendered DOM rather than assumed.
  describe('dictionary bindings (refactor contract)', () => {
    it('should bind the collapsed-grid fields to their established dictionaries', () => {
      component.addRow('CommunicableExposures');
      component.addRow('EnvironmentalExposures');
      fixture.detectChanges();

      const bindings = dictionaryBindings(fixture.nativeElement);

      expect(bindings.get('Exposure')).toEqual('EmpHlthEnvExposure');
      expect(bindings.get('Location')).toEqual('Locations');
    });

    it('should bind the Communicable Exposures detail-panel fields to their established dictionaries', () => {
      component.addRow('CommunicableExposures');
      fixture.detectChanges();

      const bindings = dictionaryBindings(
        renderDetailTemplate(component.getArray('CommunicableExposures').at(0))
      );

      expect(bindings.get('Type')).toEqual('EmpHlthCommExposure');
      expect(bindings.get('Result')).toEqual('EmpHlthResults');
      expect(bindings.get('FollowUpAction')).toEqual('EmpHlthActions');
      expect(bindings.get('Test')).toEqual('EmpHlthStdDxTests');
      expect(bindings.get('TransmissionMode')).toEqual('EmpHlthTransmission');
      expect(bindings.get('TestResult')).toEqual('EmpHlthResults');
    });
  });

  // The tab-consolidation redesign added a Files column to the *plain* Environmental Exposures grid.
  // Each row already owned (and the parent already hydrated) a Files FormArray — only the grid's
  // affordance was missing, so these two methods mirror EhExpandableGridComponent's countRowFiles /
  // attachRowFiles for a grid that has no expandable-row component to inherit them from.
  describe('countEnvExposureFiles', () => {
    it('should return 0 for a row with an empty Files array', () => {
      component.addRow('EnvironmentalExposures');

      expect(component.countEnvExposureFiles(0)).toEqual(0);
    });

    it('should count the files attached to the row at the given index', () => {
      component.addRow('EnvironmentalExposures');
      pushFiles(0, 2);

      expect(component.countEnvExposureFiles(0)).toEqual(2);
    });

    // Each row owns its own Files array — a lookup that ignored the index would report the wrong count
    // on every row but the first.
    it('should scope the count to the requested row, not the whole grid', () => {
      component.addRow('EnvironmentalExposures');
      component.addRow('EnvironmentalExposures');
      pushFiles(1, 3);

      expect(component.countEnvExposureFiles(0)).toEqual(0);
      expect(component.countEnvExposureFiles(1)).toEqual(3);
    });

    // Index 0 is falsy — guard against an `if (index && ...)`-style regression in the row lookup.
    it('should resolve index 0 rather than treating it as absent', () => {
      component.addRow('EnvironmentalExposures');
      pushFiles(0, 1);

      expect(component.countEnvExposureFiles(0)).toEqual(1);
    });

    it('should return 0 for an index with no corresponding row', () => {
      expect(component.countEnvExposureFiles(5)).toEqual(0);
    });
  });

  describe('attachEnvExposureFiles', () => {
    it('should open the attach-files modal for the row at the given index', () => {
      component.addRow('EnvironmentalExposures');
      const attachSpy = spyOn(component, 'AttachFile');

      component.attachEnvExposureFiles(0);

      expect(attachSpy).toHaveBeenCalled();
      expect(attachSpy.calls.mostRecent().args[0]).toBe(
        component.getArray('EnvironmentalExposures').at(0) as UntypedFormGroup
      );
    });

    // The modal title is what the user reads in the dialog header; legacy names this entity
    // "Environmental Exposure", distinct from the expandable grid's "Exposure".
    it('should pass the inquiry flag and the Environmental Exposure title through to AttachFile', () => {
      component.addRow('EnvironmentalExposures');
      component.isInquiry = true;
      const attachSpy = spyOn(component, 'AttachFile');

      component.attachEnvExposureFiles(0);

      const [, , isInquiry, title] = attachSpy.calls.mostRecent().args;
      expect(isInquiry).toBeTrue();
      expect(title).toEqual('Environmental Exposure');
    });

    it('should target the requested row rather than always the first', () => {
      component.addRow('EnvironmentalExposures');
      component.addRow('EnvironmentalExposures');
      const attachSpy = spyOn(component, 'AttachFile');

      component.attachEnvExposureFiles(1);

      expect(attachSpy.calls.mostRecent().args[0]).toBe(
        component.getArray('EnvironmentalExposures').at(1) as UntypedFormGroup
      );
    });

    it('should do nothing for an index with no corresponding row', () => {
      const attachSpy = spyOn(component, 'AttachFile');

      component.attachEnvExposureFiles(5);

      expect(attachSpy).not.toHaveBeenCalled();
    });
  });

  /** Pushes `count` attached-file entries onto the Files array of the Environmental Exposures row at
   *  `rowIndex`, shaped the way CountFiles reads them (a File with a non-zero OID counts). */
  function pushFiles(rowIndex: number, count: number): void {
    const row = component.getArray('EnvironmentalExposures').at(rowIndex) as UntypedFormGroup;
    const files = row.get('Files') as UntypedFormArray;
    for (let i = 0; i < count; i++) {
      files.push(fb.group({ File: [{ OID: i + 1, Name: `file-${i + 1}.pdf` }] }));
    }
  }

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
