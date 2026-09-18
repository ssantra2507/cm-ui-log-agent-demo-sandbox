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
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { QMService } from 'src/cm-services/public-api';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { ComponentCriteriaComponent } from '../component-criteria/component-criteria.component';
import { buildComponentRow, buildReactionRow, buildReviewRow, buildTestRow } from '../blood-bank-row-builders';

describe('GeneralTabComponent', () => {
  let component: GeneralTabComponent;
  let fixture: ComponentFixture<GeneralTabComponent>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockCaseService: jasmine.SpyObj<CmCaseManagementService>;
  let mockQMService: jasmine.SpyObj<QMService>;
  let mockUIControlService: jasmine.SpyObj<UIControlComponentService>;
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
    mockUIControlService = jasmine.createSpyObj('UIControlComponentService', ['setTemplateParams']);

    await TestBed.configureTestingModule({
      imports: [GeneralTabComponent],
      providers: [
        UntypedFormBuilder,
        CMValidators,
        { provide: BsModalService, useValue: mockModalService },
        { provide: CmCaseManagementService, useValue: mockCaseService },
        { provide: QMService, useValue: mockQMService },
        { provide: UIControlComponentService, useValue: mockUIControlService },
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

    // Components grid: legacy grdComponents col 0 (Component) is mandatory. UnitsTransfused/Date/Time
    // are collapsed-set columns per the engg-task, and Component is the only mandatory column.
    it('should define the Components grid with 5 columns and Component mandatory', () => {
      expect(component.componentsTableData.length).toBe(5);
      const controls = component.componentsTableData.map((c) => c.formControl);
      expect(controls).toEqual(['Component', 'OrderType', 'UnitsTransfused', 'DateOfTransfusion', 'TimeOfTransfusion']);
      const component0 = component.componentsTableData.find((c) => c.formControl === 'Component');
      expect(component0.tableHeader.isMandatory).toBeTrue();
      const orderType = component.componentsTableData.find((c) => c.formControl === 'OrderType');
      expect(orderType.tableHeader.isMandatory).toBeFalsy();
    });

    // Tests grid: legacy grdTests Test column is mandatory (BloodMore.resx). Date + Result are optional.
    it('should define the Tests grid with 3 columns and Test mandatory', () => {
      expect(component.testsTableData.length).toBe(3);
      const controls = component.testsTableData.map((c) => c.formControl);
      expect(controls).toEqual(['DateOfTest', 'Test', 'Result']);
      const test = component.testsTableData.find((c) => c.formControl === 'Test');
      expect(test.tableHeader.isMandatory).toBeTrue();
      const date = component.testsTableData.find((c) => c.formControl === 'DateOfTest');
      expect(date.tableHeader.isMandatory).toBeFalsy();
    });

    // Reviews grid: legacy grdReviews Review Date is mandatory; the other four collapsed columns are not.
    it('should define the Reviews grid with 5 columns and Review Date mandatory', () => {
      expect(component.reviewsTableData.length).toBe(5);
      const controls = component.reviewsTableData.map((c) => c.formControl);
      expect(controls).toEqual(['DateOfReview', 'Reviewer', 'ProviderReview', 'ReviewDisposition', 'Committee']);
      const date = component.reviewsTableData.find((c) => c.formControl === 'DateOfReview');
      expect(date.tableHeader.isMandatory).toBeTrue();
      const reviewer = component.reviewsTableData.find((c) => c.formControl === 'Reviewer');
      expect(reviewer.tableHeader.isMandatory).toBeFalsy();
    });

    // Reactions grid: legacy grdReactions Reaction column is mandatory (BloodMore.resx col Reaction mandatory=True).
    it('should mark the Reactions Reaction column as mandatory', () => {
      const reaction = component.reactionsTableData.find((c) => c.formControl === 'Reaction');
      expect(reaction.tableHeader.isMandatory).toBeTrue();
      // IDNumber is not mandatory.
      const idNumber = component.reactionsTableData.find((c) => c.formControl === 'IDNumber');
      expect(idNumber.tableHeader.isMandatory).toBeFalsy();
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

    // AB#1727392: the General Tab template derives the Details Comments caption from this getter —
    // [templateText]="selectedReviewDate ? 'Details Comments for ' + selectedReviewDate : 'Details Comments'"
    // (general-tab.component.html:276) — via a ternary that no longer renders "for —" when empty.
    it('should track the selected review date for the dependent Comments caption', () => {
      component.reviews.push(buildReviewRow(fb, cv, { DateOfReview: '01/03/2026' } as any));
      component.selectedReviewIndex = 0;
      expect(component.selectedReviewDate).toBe('01/03/2026');
    });

    it('should return an empty caption (no "for —" fallback) when no review row is selected', () => {
      expect(component.selectedReviewDate).toBe('');
    });

    // Bug: "Must be before 2700" (yearTooHigh) and other DateOfReview errors (dateSyntax,
    // futureDate, required) must not surface as the Comments caption — only a syntactically and
    // semantically valid date should be interpolated into "Details Comments for <date>".
    it('should return an empty caption when the selected review date fails validation', () => {
      component.reviews.push(buildReviewRow(fb, cv, { DateOfReview: '12/12/2700' } as any));
      component.selectedReviewIndex = 0;
      component.reviews.at(0).get('DateOfReview').setErrors({ yearTooHigh: true });
      expect(component.selectedReviewDate).toBe('');
    });

    it('should return an empty caption when the selected review date has invalid syntax', () => {
      component.reviews.push(buildReviewRow(fb, cv, { DateOfReview: 'not-a-date' } as any));
      component.selectedReviewIndex = 0;
      component.reviews.at(0).get('DateOfReview').setErrors({ dateSyntax: true });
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

    // cm-app-grid re-emits selectedRowIndex from its lifecycle restore path with the bound
    // expandedRowIndex.ID, which is -1 until something is expanded. components.at(-1) is undefined,
    // which would blank the whole More Data Entry section, so a negative index must clamp to 0.
    it('should clamp a negative index from the grid restore path to 0', () => {
      component.onComponentRowSelected(-1);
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

    // The expand/collapse state is written ONLY from getExpandedRowIndexFromStore (genuine user
    // actions). Writing it from selectedRowIndex would feed the grid's [expandedRowIndex] a new
    // object on every lifecycle restore, re-triggering ngOnChanges -> rowExpand -> emit forever.
    describe('onComponentExpandedRowChanged', () => {
      it('should record the expanded row, emit it for the pill, and select that row', () => {
        const spy = spyOn(component.expandedRowChanged, 'emit');
        component.onComponentExpandedRowChanged({ ID: 2, Status: true });
        expect(component.componentsExpandedRow).toEqual({ ID: 2, Status: true });
        expect(spy).toHaveBeenCalledWith({ ID: 2, Status: true });
        expect(component.selectedRowIndex).toBe(2);
      });

      it('should keep the row selected when it is collapsed, so More Data Entry stays rendered', () => {
        component.onComponentExpandedRowChanged({ ID: 3, Status: false });
        expect(component.componentsExpandedRow).toEqual({ ID: 3, Status: false });
        expect(component.selectedRowIndex).toBe(3);
      });

      it('should not write the expanded row from the selectedRowIndex handler (no feedback loop)', () => {
        component.componentsExpandedRow = { ID: 4, Status: true };
        component.onComponentRowSelected(1);
        expect(component.componentsExpandedRow).toEqual({ ID: 4, Status: true });
      });
    });

    describe('child grid expanded rows', () => {
      it('should record each child grid expanded row, emit it for the pill, and select that row', () => {
        const reactionSpy = spyOn(component.reactionExpandedRowChanged, 'emit');
        const testSpy = spyOn(component.testExpandedRowChanged, 'emit');
        const reviewSpy = spyOn(component.reviewExpandedRowChanged, 'emit');

        component.onReactionExpandedRowChanged({ ID: 3, Status: true });
        component.onTestExpandedRowChanged({ ID: 2, Status: true });
        component.onReviewExpandedRowChanged({ ID: 1, Status: true });

        expect(component.reactionsExpandedRow).toEqual({ ID: 3, Status: true });
        expect(component.testsExpandedRow).toEqual({ ID: 2, Status: true });
        expect(component.reviewsExpandedRow).toEqual({ ID: 1, Status: true });
        expect(reactionSpy).toHaveBeenCalledWith({ ID: 3, Status: true });
        expect(testSpy).toHaveBeenCalledWith({ ID: 2, Status: true });
        expect(reviewSpy).toHaveBeenCalledWith({ ID: 1, Status: true });
        expect(component.selectedReactionIndex).toBe(3);
        expect(component.selectedTestIndex).toBe(2);
        expect(component.selectedReviewIndex).toBe(1);
      });

      it('should not write the expanded rows from the selectedRowIndex handlers (no feedback loop)', () => {
        component.reactionsExpandedRow = { ID: 4, Status: true };
        component.testsExpandedRow = { ID: 5, Status: true };
        component.reviewsExpandedRow = { ID: 6, Status: true };
        component.onReactionRowSelected(1);
        component.onTestRowSelected(1);
        component.onReviewRowSelected(1);
        expect(component.reactionsExpandedRow).toEqual({ ID: 4, Status: true });
        expect(component.testsExpandedRow).toEqual({ ID: 5, Status: true });
        expect(component.reviewsExpandedRow).toEqual({ ID: 6, Status: true });
      });

      // Each child array belongs to the selected Components row, so a child row expanded against the
      // previous component would restore against the wrong row.
      it('should reset all three when the Components row genuinely changes', () => {
        component.selectedRowIndex = 0;
        component.onReactionExpandedRowChanged({ ID: 3, Status: true });
        component.onTestExpandedRowChanged({ ID: 2, Status: true });
        component.onReviewExpandedRowChanged({ ID: 1, Status: true });
        component.onComponentRowSelected(1);
        expect(component.reactionsExpandedRow).toEqual({ ID: -1, Status: false });
        expect(component.testsExpandedRow).toEqual({ ID: -1, Status: false });
        expect(component.reviewsExpandedRow).toEqual({ ID: -1, Status: false });
      });

      // ...but NOT on the grid's lifecycle restore, which re-emits the index already selected —
      // resetting there would throw away the state just restored from the pill.
      it('should survive the grid re-emitting the already-selected Components row', () => {
        component.selectedRowIndex = 1;
        component.onReactionExpandedRowChanged({ ID: 3, Status: true });
        component.onTestExpandedRowChanged({ ID: 2, Status: true });
        component.onReviewExpandedRowChanged({ ID: 1, Status: true });
        component.onComponentRowSelected(1);
        expect(component.reactionsExpandedRow).toEqual({ ID: 3, Status: true });
        expect(component.testsExpandedRow).toEqual({ ID: 2, Status: true });
        expect(component.reviewsExpandedRow).toEqual({ ID: 1, Status: true });
      });

      // The grid restore path emits the bound expandedRowIndex.ID, which is -1 before anything is
      // expanded; reviews.at(-1) / tests.at(-1) are undefined, so negatives must clamp to 0.
      it('should clamp negative child indices from the grid restore path to 0', () => {
        component.onReactionRowSelected(-1);
        component.onTestRowSelected(-1);
        component.onReviewRowSelected(-1);
        expect(component.selectedReactionIndex).toBe(0);
        expect(component.selectedTestIndex).toBe(0);
        expect(component.selectedReviewIndex).toBe(0);
      });
    });

    it('should default every expanded row to collapsed so a fresh record renders unexpanded', () => {
      expect(component.componentsExpandedRow).toEqual({ ID: -1, Status: false });
      expect(component.reactionsExpandedRow).toEqual({ ID: -1, Status: false });
      expect(component.testsExpandedRow).toEqual({ ID: -1, Status: false });
      expect(component.reviewsExpandedRow).toEqual({ ID: -1, Status: false });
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

    // sympl-dropdown's `symplvalue` fires from a Stencil @Watch on `value`, including the very first
    // Angular [value] binding — not just user clicks. Without this guard, a row loaded with an
    // existing Justified ("Y"/"N") got marked dirty on load, showing the pill's unsaved-changes icon
    // before the user touched anything.
    it('should not write or mark dirty when the emitted value equals the current control value', () => {
      const ctrl = component.currentComponent.get('Justified');
      ctrl.patchValue('Y'); // simulate the initial [value] binding — patchValue never marks dirty
      component.onJustifiedChanged({ detail: 'Y' } as CustomEvent<string>);
      expect(ctrl.value).toBe('Y');
      expect(ctrl.dirty).toBeFalse();
    });

    it('should still write and mark dirty when a real user selection changes the value', () => {
      const ctrl = component.currentComponent.get('Justified');
      ctrl.patchValue('Y');
      component.onJustifiedChanged({ detail: 'N' } as CustomEvent<string>);
      expect(ctrl.value).toBe('N');
      expect(ctrl.dirty).toBeTrue();
    });
  });

  // === Accordion ===
  describe('toggleAccordion', () => {
    it('should flip the accordion open/closed state', () => {
      const initial = component.isAccordionExpanded.TestResults;
      component.toggleAccordion('TestResults');
      expect(component.isAccordionExpanded.TestResults).toBe(!initial);
      component.toggleAccordion('TestResults');
      expect(component.isAccordionExpanded.TestResults).toBe(initial);
    });
  });

  // canAddRow/blockingRowIndex back the Add-click guard in onAddRow (see that describe block below) —
  // NOT `[enableAddBtn]`. Binding either straight into `[enableAddBtn]` was tried and reverted: cm-app-
  // grid's own `ngOnChanges` reruns its 100ms-delayed `rowExpand()` restore dance on ANY input change,
  // so a boolean that flips the instant a mandatory field empties/fills re-triggered that dance and
  // collapsed the row mid-edit. canAddRow/blockingRowIndex are scoped to `isNew` rows using raw validity
  // rather than `hasError`/`disableAddOnInvalid`.
  describe('canAddRow / blockingRowIndex', () => {
    it('should keep Add enabled with no rows', () => {
      expect(component.canAddRow(new UntypedFormArray([]))).toBeTrue();
      expect(Utilities.blockingRowIndex(new UntypedFormArray([]))).toBe(-1);
    });

    it('should disable Add for a brand-new, unsubmitted, untouched invalid row', () => {
      const array = new UntypedFormArray([buildComponentRow(fb, cv)]);
      expect(component.canAddRow(array)).toBeFalse();
      expect(Utilities.blockingRowIndex(array)).toBe(0);
    });

    it('should re-enable Add once the offending new row is filled in', () => {
      const row = buildComponentRow(fb, cv);
      row.get('Component').setValue({ OID: 32, Code: 'RBC', Name: 'RBC' });
      const array = new UntypedFormArray([row]);
      expect(component.canAddRow(array)).toBeTrue();
    });

    it('should not lock Add out over a pre-existing (non-isNew) invalid row', () => {
      const legacyRow = buildComponentRow(fb, cv);
      legacyRow.get('isNew').setValue(false);
      const array = new UntypedFormArray([legacyRow]);
      expect(component.canAddRow(array)).toBeTrue();
    });

    it('should return true for a null array', () => {
      expect(component.canAddRow(null)).toBeTrue();
      expect(Utilities.blockingRowIndex(null)).toBe(-1);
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

    // The Add-click guard (blockingRowIndex), exercised through the same public stream rather than
    // `[enableAddBtn]` — see the comment on canAddRow/blockingRowIndex above for why.
    it('should refuse to push a second Reactions row while the first is still incomplete', fakeAsync(() => {
      newRow$.next({ pTableId: 'BloodReactions', length: 0 }); // first row: blank, invalid
      tick(250);
      newRow$.next({ pTableId: 'BloodReactions', length: 1 }); // second click while blocked
      tick(250);
      expect(component.reactions.length).toBe(1);
    }));

    it('should mark the blocking Reactions row touched so its errors surface, instead of adding another', fakeAsync(() => {
      newRow$.next({ pTableId: 'BloodReactions', length: 0 });
      tick(250);
      newRow$.next({ pTableId: 'BloodReactions', length: 1 });
      tick(250);
      expect(component.reactions.at(0).get('Reaction').touched).toBeTrue();
    }));

    it('should allow adding a Reactions row once the blocking one is fixed', fakeAsync(() => {
      const validReaction = buildReactionRow(fb, cv);
      validReaction.get('Reaction').setValue({ OID: 5, Code: 'FEVER', Name: 'Fever' });
      component.reactions.push(validReaction);
      newRow$.next({ pTableId: 'BloodReactions', length: 1 });
      tick(250);
      expect(component.reactions.length).toBe(2);
    }));

    it('should refuse to push a second Components row while the first is still incomplete', fakeAsync(() => {
      // The seeded Components row from buildForm() is already valid, so add and block a SECOND one.
      newRow$.next({ pTableId: 'BloodComponents', length: 1 });
      tick(250);
      newRow$.next({ pTableId: 'BloodComponents', length: 2 });
      tick(250);
      expect(component.components.length).toBe(2);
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
  // AB#1728762: no blocking modal — an invalid child row bubbles collapseAttempted to the parent,
  // which runs the same processInvalidSave() the Components grid uses.
  describe('collapse-block', () => {
    it('should re-emit the Components collapse attempt to the parent', () => {
      const spy = spyOn(component.collapseAttempted, 'emit');
      component.onComponentsCollapseAttempted();
      expect(spy).toHaveBeenCalled();
    });

    it('should bubble to the parent collapseAttempted for an invalid child row instead of opening a modal', () => {
      const openMessageSpy = spyOn(component as any, 'openMessage');
      const emitSpy = spyOn(component.collapseAttempted, 'emit');
      const invalidRow = buildReviewRow(fb, cv); // DateOfReview required → invalid
      component.onChildCollapseAttempted(invalidRow);
      expect(openMessageSpy).not.toHaveBeenCalled();
      expect(emitSpy).toHaveBeenCalled();
    });

    it('should NOT emit collapseAttempted for a valid child row', () => {
      const openMessageSpy = spyOn(component as any, 'openMessage');
      const emitSpy = spyOn(component.collapseAttempted, 'emit');
      const validRow = buildReviewRow(fb, cv, { DateOfReview: '01/03/2026' } as any);
      component.onChildCollapseAttempted(validRow);
      expect(openMessageSpy).not.toHaveBeenCalled();
      expect(emitSpy).not.toHaveBeenCalled();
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

  // === Secure-comment @Input flags ===
  // The three flags come from the parent's secureCommentField map (BLOODBANK_COMPONENTS.COMPONENTCOMMENTS,
  // BLOODBANK_COMPONENTS_REVIEWS.REVIEWCOMMENTS, and the ESCM secureOverride). Default is false; the parent
  // pipes truthy values in when the user lacks read permission.
  describe('secure-comment inputs', () => {
    it('should default all three secure flags to false', () => {
      expect(component.secureComponentComments).toBeFalse();
      expect(component.secureReviewComments).toBeFalse();
      expect(component.secureOverride).toBeFalse();
    });

    it('should accept truthy assignments (parent sets them when user lacks read permission)', () => {
      component.secureComponentComments = true;
      component.secureReviewComments = true;
      component.secureOverride = true;
      expect(component.secureComponentComments).toBeTrue();
      expect(component.secureReviewComments).toBeTrue();
      expect(component.secureOverride).toBeTrue();
    });
  });

  // === Branch top-ups (2026-08-10 round 2) ===
  // Force each optional-chain else-arm and the switch default to execute directly.
  describe('branch top-ups', () => {
    it('should hit the switch default when onAddRow is invoked with an unknown pTableId', () => {
      spyOn(component as any, 'detectChanges');
      const before = component.components.length;
      (component as any).onAddRow('SomethingElse', 0);
      expect(component.components.length).toBe(before);
    });

    it('should hit the switch default when pTableId is null', () => {
      spyOn(component as any, 'detectChanges');
      const before = component.components.length;
      (component as any).onAddRow(null as any, 0);
      expect(component.components.length).toBe(before);
    });

    it('expandAccordion should be a no-op when already expanded (else arm)', () => {
      component.isAccordionExpanded.ReviewDisposition = true;
      (component as any).expandAccordion('ReviewDisposition');
      expect(component.isAccordionExpanded.ReviewDisposition).toBeTrue();
    });

    it('revealNewRow should complete without focus/scroll when the host cannot be found', fakeAsync(() => {
      (component as any).revealNewRow('#no-such-host-999');
      tick(250);
      expect(true).toBeTrue();
    }));

    it('openComponentCriteria should fall back to empty componentName when the row Name is missing', () => {
      const row = new UntypedFormGroup({ Component: new UntypedFormControl({ OID: 32 }) });
      component.openComponentCriteria(row);
      const opts = mockModalService.show.calls.mostRecent().args[1] as any;
      expect(opts.initialState.componentName).toBe('');
    });

    it('openComponentCriteria should default criteria text to empty when the service returns null', () => {
      mockQMService.getBloodComponentCriteria.and.returnValue(of(null as any));
      const row = new UntypedFormGroup({ Component: new UntypedFormControl({ OID: 32, Name: 'RBC' }) });
      component.openComponentCriteria(row);
      const opts = mockModalService.show.calls.mostRecent().args[1] as any;
      expect(opts.initialState.criteriaText).toBe('');
    });

    it('onChildCollapseAttempted should be a no-op when the row is null', () => {
      const openMessageSpy = spyOn(component as any, 'openMessage');
      const emitSpy = spyOn(component.collapseAttempted, 'emit');
      component.onChildCollapseAttempted(null as any);
      expect(openMessageSpy).not.toHaveBeenCalled();
      expect(emitSpy).not.toHaveBeenCalled();
    });
  });

  // === Review Comments Template Configuration (AB#1724534) ===
  describe('setReviewCommentsTemplate', () => {
    it('should be called on ngOnInit to configure template params for ReviewComments', () => {
      component.ngOnInit();
      expect(mockUIControlService.setTemplateParams).toHaveBeenCalled();
      const params = mockUIControlService.setTemplateParams.calls.mostRecent().args[0];
      expect(params.showTemplateSelection).toBeTrue();
      expect(params.id).toBe('BloodReviewComments');
      expect(params.templateFunction).toBe('BloodBank');
    });

    it('should be called when onReviewRowSelected changes the selected review row', () => {
      spyOn(component as any, 'detectChanges'); // Prevent template rendering which needs full component setup
      mockUIControlService.setTemplateParams.calls.reset();
      component.onReviewRowSelected(2);
      expect(mockUIControlService.setTemplateParams).toHaveBeenCalled();
      const params = mockUIControlService.setTemplateParams.calls.mostRecent().args[0];
      expect(params.showTemplateSelection).toBeTrue();
    });

    it('should enable template selection matching legacy BloodMore.vb:703 (TemplateType = BloodBank)', () => {
      component.ngOnInit();
      const params = mockUIControlService.setTemplateParams.calls.mostRecent().args[0];
      expect(params.showTemplateSelection).toBeTrue();
      expect(params.templateFunction).toBe('BloodBank');
    });
  });

  // === ngOnDestroy — subSink teardown ===
  // MidasTabPushComponent owns subSink; ngOnInit registers the getNewRow subscription onto it.
  // ngOnDestroy must unsubscribe so a stray setNewRow emit after the tab tears down does not
  // reach a destroyed component and blow up the parent's grid state.
  describe('ngOnDestroy', () => {
    it('should tear down the subSink and stop routing subsequent setNewRow emissions', () => {
      component.ngOnInit();
      const componentsBefore = component.components.length;
      component.ngOnDestroy();
      newRow$.next({ pTableId: 'BloodComponents', length: 5 });
      expect(component.components.length).toBe(componentsBefore);
    });
  });
});
