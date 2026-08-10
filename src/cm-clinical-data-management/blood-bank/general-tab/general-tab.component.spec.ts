import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  ReactiveFormsModule,
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormControl,
  UntypedFormGroup,
} from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, Subject, throwError } from 'rxjs';

import { GeneralTabComponent } from './general-tab.component';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { QMService } from 'src/cm-services/public-api';
import { ComponentCriteriaComponent } from '../component-criteria/component-criteria.component';
import { buildComponentRow, buildReactionRow, buildReviewRow, buildTestRow } from '../blood-bank-row-builders';

describe('GeneralTabComponent', () => {
  let component: GeneralTabComponent;
  let fixture: ComponentFixture<GeneralTabComponent>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockCaseService: jasmine.SpyObj<CmCaseManagementService>;
  let mockQMService: jasmine.SpyObj<QMService>;
  let newRow$: Subject<{ length: number; pTableId: string }>;
  let fb: UntypedFormBuilder;
  let cv: CMValidators;

  /** Build the parent form the way BloodBankComponent does: a Components FormArray of full rows. */
  const buildForm = (): UntypedFormGroup => {
    const componentRow = buildComponentRow(fb, cv, { Component: { OID: 32, Code: 'RBC', Name: 'RBC' } } as any, 0);
    return new UntypedFormGroup({ Components: new UntypedFormArray([componentRow]) });
  };

  beforeEach(async () => {
    fb = new UntypedFormBuilder();
    cv = new CMValidators();
    newRow$ = new Subject();

    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    mockCaseService = jasmine.createSpyObj('CmCaseManagementService', ['getNewRow']);
    mockCaseService.getNewRow.and.returnValue(newRow$.asObservable());
    mockQMService = jasmine.createSpyObj('QMService', ['getBloodComponentCriteria']);
    mockQMService.getBloodComponentCriteria.and.returnValue(of('criteria text'));

    await TestBed.configureTestingModule({
      imports: [GeneralTabComponent],
      providers: [
        UntypedFormBuilder,
        CMValidators,
        { provide: BsModalService, useValue: mockModalService },
        { provide: CmCaseManagementService, useValue: mockCaseService },
        { provide: QMService, useValue: mockQMService },
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    })
      // Drop GridComponent / CmCoreModule / AlloyFormsModule / directives — the tab's own logic is
      // pure TS and the child elements render fine under CUSTOM_ELEMENTS_SCHEMA.
      .overrideComponent(GeneralTabComponent, {
        set: { imports: [CommonModule, ReactiveFormsModule] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(GeneralTabComponent);
    component = fixture.componentInstance;
    component.theForm = buildForm();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // === Grid config ===
  describe('initGridConfigs (ngOnInit)', () => {
    beforeEach(() => component.ngOnInit());

    it('should define all four grids with disableAddOnInvalid false', () => {
      expect(component.componentsTableParam.id).toBe('BloodComponents');
      expect(component.reactionsTableParam.id).toBe('BloodReactions');
      expect(component.testsTableParam.id).toBe('BloodTests');
      expect(component.reviewsTableParam.id).toBe('BloodReviews');
      expect(component.componentsTableParam.disableAddOnInvalid).toBeFalse();
      expect(component.reactionsTableParam.disableAddOnInvalid).toBeFalse();
      expect(component.testsTableParam.disableAddOnInvalid).toBeFalse();
      expect(component.reviewsTableParam.disableAddOnInvalid).toBeFalse();
    });

    it('should mark the Reactions Confirmed column as a read-only checkbox cell', () => {
      const confirmed = component.reactionsTableData.find((c) => c.formControl === 'Confirmed');
      expect(confirmed.isCheckbox).toBeTrue();
    });

    it('should expose the two static Justified options as key/text pairs', () => {
      expect(component.justifiedOptions).toEqual([
        { key: 'Y', text: 'Yes' },
        { key: 'N', text: 'No' },
      ]);
    });
  });

  // === FormArray accessors ===
  describe('accessors', () => {
    it('should expose Components and the current component form', () => {
      expect(component.components.length).toBe(1);
      expect(component.currentComponent).toBe(component.components.at(0) as UntypedFormGroup);
    });

    it('should reach the current component child arrays', () => {
      component.reactions.push(buildReactionRow(fb, cv));
      component.reviews.push(buildReviewRow(fb, cv));
      component.tests.push(buildTestRow(fb, cv));
      expect(component.reactions.length).toBe(1);
      expect(component.reviews.length).toBe(1);
      expect(component.tests.length).toBe(1);
    });

    it('should track the selected review date for the dependent Comments caption', () => {
      component.reviews.push(buildReviewRow(fb, cv, { DateOfReview: '01/03/2026' } as any));
      component.selectedReviewIndex = 0;
      expect(component.selectedReviewDate).toBe('01/03/2026');
    });

    it('should return an empty caption when no review row is selected', () => {
      expect(component.selectedReviewDate).toBe('');
    });
  });

  // === Row selection ===
  describe('row selection', () => {
    // These handlers call detectChanges(); stub it so we don't render the grid template (whose
    // form controls need value accessors the stripped-down test module doesn't provide).
    beforeEach(() => spyOn(component as any, 'detectChanges'));

    it('should emit the selected component index and default a null to 0', () => {
      const spy = spyOn(component.rowSelected, 'emit');
      component.onComponentRowSelected(2);
      expect(component.selectedRowIndex).toBe(2);
      expect(spy).toHaveBeenCalledWith(2);

      component.onComponentRowSelected(null as any);
      expect(component.selectedRowIndex).toBe(0);
    });

    it('should track the child grid selections (default null to 0)', () => {
      component.onReviewRowSelected(1);
      component.onReactionRowSelected(3);
      component.onTestRowSelected(2);
      expect(component.selectedReviewIndex).toBe(1);
      expect(component.selectedReactionIndex).toBe(3);
      expect(component.selectedTestIndex).toBe(2);

      component.onReviewRowSelected(null as any);
      component.onReactionRowSelected(null as any);
      component.onTestRowSelected(null as any);
      expect(component.selectedReviewIndex).toBe(0);
      expect(component.selectedReactionIndex).toBe(0);
      expect(component.selectedTestIndex).toBe(0);
    });
  });

  // === Justified dropdown ===
  describe('onJustifiedChanged', () => {
    it('should write the dropdown key onto the Justified control and mark it dirty', () => {
      component.onJustifiedChanged({ detail: 'Y' } as CustomEvent<string>);
      const ctrl = component.currentComponent.get('Justified');
      expect(ctrl.value).toBe('Y');
      expect(ctrl.dirty).toBeTrue();
    });

    it('should fall back to an empty string when the event carries no detail', () => {
      component.onJustifiedChanged({ detail: undefined } as any);
      expect(component.currentComponent.get('Justified').value).toBe('');
    });
  });

  // === Accordion ===
  describe('toggleAccordion', () => {
    it('should flip the accordion open/closed state', () => {
      expect(component.isAccordionExpanded.TestResults).toBeFalse();
      component.toggleAccordion('TestResults');
      expect(component.isAccordionExpanded.TestResults).toBeTrue();
      component.toggleAccordion('TestResults');
      expect(component.isAccordionExpanded.TestResults).toBeFalse();
    });
  });

  // === Add-row wiring (ngOnInit subscription + onAddRow switch) ===
  describe('onAddRow', () => {
    beforeEach(fakeAsync(() => {
      component.ngOnInit();
      spyOn(component as any, 'detectChanges');
    }));

    it('should add a Components row, select it, expand Transfusion Details and reveal it', fakeAsync(() => {
      newRow$.next({ pTableId: 'BloodComponents', length: 1 });
      tick(250);
      expect(component.components.length).toBe(2);
      expect(component.selectedRowIndex).toBe(1);
      expect(component.isAccordionExpanded.TransfusionDetails).toBeTrue();
    }));

    it('should add a Reactions row under the current component', fakeAsync(() => {
      newRow$.next({ pTableId: 'BloodReactions', length: 0 });
      tick(250);
      expect(component.reactions.length).toBe(1);
      expect(component.selectedReactionIndex).toBe(0);
    }));

    it('should add a Reviews row and expand Review & Disposition', fakeAsync(() => {
      newRow$.next({ pTableId: 'BloodReviews', length: 0 });
      tick(250);
      expect(component.reviews.length).toBe(1);
      expect(component.selectedReviewIndex).toBe(0);
      expect(component.isAccordionExpanded.ReviewDisposition).toBeTrue();
    }));

    it('should add a Tests row and expand Test Results', fakeAsync(() => {
      newRow$.next({ pTableId: 'BloodTests', length: 0 });
      tick(250);
      expect(component.tests.length).toBe(1);
      expect(component.selectedTestIndex).toBe(0);
      expect(component.isAccordionExpanded.TestResults).toBeTrue();
    }));

    it('should ignore an unknown pTableId', fakeAsync(() => {
      newRow$.next({ pTableId: 'Unknown', length: 0 });
      tick(250);
      expect(component.components.length).toBe(1);
    }));

    it('should leave an already-expanded accordion untouched when adding a row', fakeAsync(() => {
      component.isAccordionExpanded.ReviewDisposition = true;
      newRow$.next({ pTableId: 'BloodReviews', length: 0 });
      tick(250);
      expect(component.isAccordionExpanded.ReviewDisposition).toBeTrue();
    }));
  });

  describe('expandAccordion', () => {
    it('should open a collapsed accordion', () => {
      component.isAccordionExpanded.TestResults = false;
      (component as any).expandAccordion('TestResults');
      expect(component.isAccordionExpanded.TestResults).toBeTrue();
    });

    it('should be a no-op when the accordion is already open', () => {
      component.isAccordionExpanded.TransfusionDetails = true;
      (component as any).expandAccordion('TransfusionDetails');
      expect(component.isAccordionExpanded.TransfusionDetails).toBeTrue();
    });
  });

  describe('revealNewRow (focus/scroll)', () => {
    it('should scroll and focus the target host after the animation delay', fakeAsync(() => {
      const host = document.createElement('div');
      host.id = 'cm_Component0';
      const input = document.createElement('input');
      host.appendChild(input);
      document.body.appendChild(host);
      const scrollSpy = spyOn(host, 'scrollIntoView');
      const focusSpy = spyOn(input, 'focus');

      (component as any).revealNewRow('#cm_Component0');
      tick(250);

      expect(scrollSpy).toHaveBeenCalled();
      expect(focusSpy).toHaveBeenCalled();
      document.body.removeChild(host);
    }));

    it('should focus the host itself when it has no input child', fakeAsync(() => {
      const host = document.createElement('div');
      host.id = 'cm_DateOfReview0';
      document.body.appendChild(host);
      const focusSpy = spyOn(host, 'focus');

      (component as any).revealNewRow('#cm_DateOfReview0');
      tick(250);

      expect(focusSpy).toHaveBeenCalled();
      document.body.removeChild(host);
    }));

    it('should not throw when the target host is not in the DOM', fakeAsync(() => {
      expect(() => {
        (component as any).revealNewRow('#does-not-exist');
        tick(250);
      }).not.toThrow();
    }));
  });

  // === Collapse-block modals ===
  describe('collapse-block', () => {
    it('should re-emit the Components collapse attempt to the parent', () => {
      const spy = spyOn(component.collapseAttempted, 'emit');
      component.onComponentsCollapseAttempted();
      expect(spy).toHaveBeenCalled();
    });

    it('should open the unresolved-errors modal for an invalid child row', () => {
      const spy = spyOn(component as any, 'openMessage');
      const invalidRow = buildReviewRow(fb, cv); // DateOfReview required → invalid
      component.onChildCollapseAttempted(invalidRow);
      expect(spy).toHaveBeenCalled();
      expect((spy.calls.mostRecent().args[0] as string)).toBe('Unresolved errors');
    });

    it('should NOT open the modal for a valid child row', () => {
      const spy = spyOn(component as any, 'openMessage');
      const validRow = buildReviewRow(fb, cv, { DateOfReview: '01/03/2026' } as any);
      component.onChildCollapseAttempted(validRow);
      expect(spy).not.toHaveBeenCalled();
    });
  });

  // === Component Criteria modal ===
  describe('openComponentCriteria', () => {
    it('should resolve the criteria text and open the read-only modal', () => {
      const row = new UntypedFormGroup({
        Component: new UntypedFormControl({ OID: 32, Name: 'Red Blood Cells' }),
      });
      component.openComponentCriteria(row);
      expect(mockQMService.getBloodComponentCriteria).toHaveBeenCalledWith(32);
      expect(mockModalService.show).toHaveBeenCalledWith(ComponentCriteriaComponent, jasmine.any(Object));
      const opts = mockModalService.show.calls.mostRecent().args[1] as any;
      expect(opts.initialState.componentName).toBe('Red Blood Cells');
      expect(opts.initialState.criteriaText).toBe('criteria text');
    });

    it('should trim whitespace/padding from the resolved criteria text', () => {
      mockQMService.getBloodComponentCriteria.and.returnValue(of('  padded criteria \n'));
      const row = new UntypedFormGroup({ Component: new UntypedFormControl({ OID: 32, Name: 'RBC' }) });
      component.openComponentCriteria(row);
      const opts = mockModalService.show.calls.mostRecent().args[1] as any;
      expect(opts.initialState.criteriaText).toBe('padded criteria');
    });

    it('should no-op when the row has no selected Component (OID 0)', () => {
      const row = new UntypedFormGroup({ Component: new UntypedFormControl({ OID: 0 }) });
      component.openComponentCriteria(row);
      expect(mockQMService.getBloodComponentCriteria).not.toHaveBeenCalled();
      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('should swallow a service error without opening the modal', () => {
      mockQMService.getBloodComponentCriteria.and.returnValue(throwError(() => new Error('boom')));
      const row = new UntypedFormGroup({ Component: new UntypedFormControl({ OID: 32, Name: 'RBC' }) });
      expect(() => component.openComponentCriteria(row)).not.toThrow();
      expect(mockModalService.show).not.toHaveBeenCalled();
    });
  });

  describe('validationError', () => {
    it('should delegate to the base class implementation', () => {
      const ctrl = component.currentComponent.get('Component');
      expect(() => component.validationError(ctrl, 'Component')).not.toThrow();
    });
  });
});
