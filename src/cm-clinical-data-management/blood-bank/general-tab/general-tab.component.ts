import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, inject, Input, OnDestroy, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { delay, of, take } from 'rxjs';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';
import { DictFilter, Dictionary } from 'projects/cm-midas-api';
import { customTable, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { QMService } from 'src/cm-services/public-api';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { BloodBankEvent } from 'src/cm-model/public-api';
import { buildComponentRow, buildReactionRow, buildReviewRow, buildTestRow } from '../blood-bank-row-builders';
import { ComponentCriteriaComponent } from '../component-criteria/component-criteria.component';

/**
 * Blood Bank — General tab (grid-heavy child, MidasTabPushComponent for the extra detectChanges).
 *
 * Owns the four grid definitions: the parent `Components` grid plus the three per-component child
 * grids (Reactions / Reviews / Tests) that live inside the `More Data Entry` accordions. The parent
 * FormGroup and its FormArrays are owned by BloodBankComponent — this child only renders and wires
 * them. Row-add flows come through CmCaseManagementService.getNewRow() (the shared cm-app-grid emits
 * `setNewRow` on `+ Add`); each grid is disambiguated by its pTableParam.id.
 *
 * Four grids ⇒ four `attemptCollapse` scopes, each keyed to *its own* current row form.
 */
@Component({
  standalone: true,
  selector: 'cm-app-blood-bank-general-tab',
  templateUrl: './general-tab.component.html',
  styleUrls: ['./general-tab.component.scss'],
  imports: [CommonModule, ReactiveFormsModule, AlloyFormsModule, CmCoreModule, GridComponent, SelectFirstInvalidDirective],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class GeneralTabComponent extends MidasTabPushComponent<BloodBankEvent> implements OnInit, OnDestroy {
  /** Index of the currently selected / expanded Components row (owned by the parent). */
  @Input() selectedRowIndex = 0;
  /** Secured-comment flags for the two child comment fields + the ESCM override. */
  @Input() secureComponentComments = false;
  @Input() secureReviewComments = false;
  @Input() secureOverride = false;

  /** Emits the newly selected Components row index up to the parent. */
  @Output() rowSelected = new EventEmitter<number>();
  /** Emits when a collapse was blocked by an invalid open row (parent shows the modal + focuses). */
  @Output() collapseAttempted = new EventEmitter<void>();

  /** Grid column defs + table params, one set per grid. */
  public componentsTableData: Array<customTable> = [];
  public componentsTableParam: pTableParameters;
  public reactionsTableData: Array<customTable> = [];
  public reactionsTableParam: pTableParameters;
  public testsTableData: Array<customTable> = [];
  public testsTableParam: pTableParameters;
  public reviewsTableData: Array<customTable> = [];
  public reviewsTableParam: pTableParameters;

  /** Accordion open/closed state — the More Data Entry stack. */
  public isAccordionExpanded = {
    TransfusionDetails: true,
    TestResults: true,
    ReviewDisposition: true,
  };

  /**
   * Static options for the Justified dropdown. sympl-dropdown consumes ISymplDropdownValueOption
   * ({ key, text }) — a { name, code } shape renders every option blank, which read as "the dropdown
   * is missing". `key` is the persisted value: a 1-char string, not a boolean (cboJustified MaxLength = 1).
   */
  public justifiedOptions: Array<{ key: string; text: string }> = [
    { key: 'Y', text: 'Yes' },
    { key: 'N', text: 'No' },
  ];

  /** Two-way flag for the appSelectFirstInvalid directive — focuses the first invalid entry field. */
  public focusInvalidInEntry = false;

  /** Extra deps beyond the base class's super() signature — injected via inject(), not the constructor. */
  private fb = inject(UntypedFormBuilder);
  private cv = inject(CMValidators);
  private caseManagementService = inject(CmCaseManagementService);
  private qmService = inject(QMService);
  private uiControlService = inject(UIControlComponentService);

  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {
    this.initGridConfigs();
    // Shared cm-app-grid raises setNewRow on '+ Add' — one stream, disambiguated by pTableId.
    this.subSink.sink = this.caseManagementService.getNewRow().subscribe((value: { length: number; pTableId: string }) => {
      this.onAddRow(value?.pTableId, value?.length);
    });
    // Configure comment templates for Review & Disposition comments (AB#1724534)
    this.setReviewCommentsTemplate();
  }

  /* -------- FormArray accessors -------- */
  get components(): UntypedFormArray {
    return this.theForm?.get('Components') as UntypedFormArray;
  }

  /** The currently selected Components row (the accordions bind to its child arrays). */
  get currentComponent(): UntypedFormGroup {
    return this.components?.at(this.selectedRowIndex) as UntypedFormGroup;
  }

  get reactions(): UntypedFormArray {
    return this.currentComponent?.get('Reactions') as UntypedFormArray;
  }

  get reviews(): UntypedFormArray {
    return this.currentComponent?.get('Reviews') as UntypedFormArray;
  }

  get tests(): UntypedFormArray {
    return this.currentComponent?.get('Tests') as UntypedFormArray;
  }

  /** Caption for the dependent Details Comments field — tracks the selected review's Review Date. */
  get selectedReviewDate(): string {
    const dateOfReview = (this.reviews?.at(this.selectedReviewIndex) as UntypedFormGroup)?.get('DateOfReview')?.value;
    return (dateOfReview as string) || '';
  }

  /** Currently selected Reviews row — the single ReviewComments editor binds to it (CF-017). */
  public selectedReviewIndex = 0;
  /** Currently selected row per child grid — each collapse block keys to *its own* row, not the last one. */
  public selectedReactionIndex = 0;
  public selectedTestIndex = 0;

  /* -------- Row selection -------- */
  public onComponentRowSelected(index: number): void {
    this.selectedRowIndex = index ?? 0;
    this.rowSelected.emit(this.selectedRowIndex);
    this.detectChanges();
  }

  public onReviewRowSelected(index: number): void {
    this.selectedReviewIndex = index ?? 0;
    this.setReviewCommentsTemplate(); // AB#1724534: Reconfigure template params when review row changes
    this.detectChanges();
  }

  public onReactionRowSelected(index: number): void {
    this.selectedReactionIndex = index ?? 0;
    this.detectChanges();
  }

  public onTestRowSelected(index: number): void {
    this.selectedTestIndex = index ?? 0;
    this.detectChanges();
  }

  /**
   * Justified selection. sympl-dropdown reports the chosen option's `key` on event.detail — reading
   * `$event.value.code` (the previous binding) always yielded undefined and never wrote the control.
   *
   * sympl-dropdown's `symplvalue` fires from a Stencil @Watch on its `value` property — that includes
   * the very first Angular [value] binding, not just user selections. Without the equality guard, any
   * row that already has a saved Justified ("Y"/"N", e.g. every record opened from Patient Explorer)
   * dirtied the form on load, showing the pill's unsaved-changes icon before the user touched anything.
   */
  public onJustifiedChanged(event: CustomEvent<string>): void {
    const control = this.currentComponent?.get('Justified');
    const newValue = event?.detail ?? '';
    if (control?.value === newValue) return;
    control?.setValue(newValue);
    control?.markAsDirty();
  }

  /* -------- Accordion toggle -------- */
  public toggleAccordion(key: 'TransfusionDetails' | 'TestResults' | 'ReviewDisposition'): void {
    this.isAccordionExpanded[key] = !this.isAccordionExpanded[key];
  }

  /* -------- Add-row (shared grid → service → here) -------- */
  private onAddRow(pTableId: string, length: number): void {
    switch (pTableId) {
      case 'BloodComponents':
        this.components?.push(buildComponentRow(this.fb, this.cv, undefined, length));
        this.selectedRowIndex = this.components.length - 1;
        this.rowSelected.emit(this.selectedRowIndex);
        this.expandAccordion('TransfusionDetails');
        this.detectChanges();
        this.revealNewRow(`#cm_Component${this.selectedRowIndex}`);
        break;
      case 'BloodReactions':
        this.reactions?.push(buildReactionRow(this.fb, this.cv, undefined, length));
        this.selectedReactionIndex = this.reactions.length - 1;
        this.expandAccordion('TransfusionDetails');
        this.revealNewRow(`#cm_Reaction${this.selectedReactionIndex}`);
        break;
      case 'BloodReviews':
        this.reviews?.push(buildReviewRow(this.fb, this.cv, undefined, length));
        this.selectedReviewIndex = this.reviews.length - 1;
        this.expandAccordion('ReviewDisposition');
        this.revealNewRow(`#cm_DateOfReview${this.selectedReviewIndex}`);
        break;
      case 'BloodTests':
        this.tests?.push(buildTestRow(this.fb, this.cv, undefined, length));
        this.selectedTestIndex = this.tests.length - 1;
        this.expandAccordion('TestResults');
        this.revealNewRow(`#cm_DateOfTest${this.selectedTestIndex}`);
        break;
    }
  }

  /** Expand the target accordion on add, mirroring avoidable-denied.component.ts:1242-1244 —
   * a newly added row must be visible without a separate manual expand click. */
  private expandAccordion(key: 'TransfusionDetails' | 'TestResults' | 'ReviewDisposition'): void {
    if (!this.isAccordionExpanded[key]) this.isAccordionExpanded[key] = true;
  }

  /**
   * Scroll the freshly added row into view and focus its first field.
   *
   * cm-app-grid only does this on its `else if` branch: because every mandatory row builder attaches
   * its validator at construction, a brand-new row is already INVALID, so rowExpand() takes the
   * `isExpandInError` branch — which opens the row but never calls setFocus(). Done here instead of
   * relying on that branch, so it holds for all four grids.
   * The delay lets the grid's own 150ms expand animation finish before we measure/focus.
   */
  private revealNewRow(selector: string): void {
    this.subSink.sink = of(null)
      .pipe(delay(250), take(1))
      .subscribe(() => {
        const host = document.querySelector<HTMLElement>(selector);
        host?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        (host?.querySelector('input') ?? host)?.focus();
      });
  }

  /* -------- Collapse-block per grid (each keyed to its own current row) -------- */
  public onComponentsCollapseAttempted(): void {
    this.collapseAttempted.emit();
  }

  /** The three child grids show the same modal, keyed to their own current invalid row. */
  public onChildCollapseAttempted(row: AbstractControl): void {
    if (row?.invalid) {
      this.openMessage(
        'Unresolved errors',
        'This entry has invalid data in one or more fields. Please resolve these before duplicating or closing it.',
        MessageIcon.warning,
        [{ text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.close }]
      );
    }
  }

  /* -------- Component Criteria modal (read-only; enabled in inquiry — Blood.vb:602-603) -------- */
  public openComponentCriteria(row: UntypedFormGroup): void {
    const componentOID = Number(row?.get('Component')?.value?.OID ?? 0);
    if (!componentOID) return;
    this.subSink.sink = this.qmService.getBloodComponentCriteria(componentOID).subscribe({
      next: (criteria: string) => {
        const modalOptions = {
          initialState: {
            componentName: row?.get('Component')?.value?.Name ?? '',
            // Trimmed: the Cache string carries trailing newlines/padding that white-space: pre-wrap
            // preserves verbatim, so short criteria still overflowed and showed a scrollbar.
            criteriaText: (criteria ?? '').trim(),
          },
          class: 'modal-lg modal-dialog-centered blood-component-criteria-modal',
        };
        this.modalService.show(ComponentCriteriaComponent, modalOptions);
      },
      error: (err) => console.log(err),
    });
  }

  public validationError(field: AbstractControl, fieldLabel: string = ''): string | boolean {
    return super.validationError(field, fieldLabel);
  }

  /* -------- Grid configs -------- */
  private initGridConfigs(): void {
    // Column widths sum to 12 (the Actions column is frozen outside the grid at a fixed 65px), so the
    // headers fill the available width evenly instead of leaving ragged trailing whitespace.
    this.componentsTableData = [
      { tableHeader: { headerName: 'Component', headerCssClass: 'col-3', isMandatory: true }, formControl: 'Component' },
      { tableHeader: { headerName: 'Order Type', headerCssClass: 'col-3' }, formControl: 'OrderType' },
      { tableHeader: { headerName: 'No. Transfusion', headerCssClass: 'col-2' }, formControl: 'UnitsTransfused' },
      { tableHeader: { headerName: 'Date', headerCssClass: 'col-2' }, formControl: 'DateOfTransfusion' },
      { tableHeader: { headerName: 'Time', headerCssClass: 'col-2' }, formControl: 'TimeOfTransfusion' },
    ];
    this.componentsTableParam = {
      cssClass: 'color-table',
      id: 'BloodComponents',
      tooltipEnable: true,
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: 'No components have been added.',
      actionsRowFrozen: false,
      addText: 'Add Component',
      editText: 'Edit Component',
      deleteText: 'component',
      tableHeight: '240px',
      heightPro: '240px',
      deleteTitle: 'component?',
      SelectionRequired: true,
      isExpandInError: true,
      // Component is mandatory — without this, adding the first empty row invalidates the whole
      // array and permanently disables Add (blood-bank.component.ts:292-293's stated intent).
      disableAddOnInvalid: false,
    };

    this.reactionsTableData = [
      { tableHeader: { headerName: 'Reaction', headerCssClass: 'col-4', isMandatory: true }, formControl: 'Reaction' },
      { tableHeader: { headerName: 'Unit ID Number', headerCssClass: 'col-4' }, formControl: 'IDNumber' },
      { tableHeader: { headerName: 'Confirmed', headerCssClass: 'col-4' }, formControl: 'Confirmed', isCheckbox: true },
    ];
    this.reactionsTableParam = {
      cssClass: 'color-table',
      id: 'BloodReactions',
      tooltipEnable: true,
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: 'No data has been added.',
      actionsRowFrozen: false,
      addText: 'Add entry',
      editText: 'Edit entry',
      deleteText: 'reaction',
      tableHeight: '220px',
      heightPro: '220px',
      deleteTitle: 'reaction?',
      SelectionRequired: true,
      isExpandInError: true,
      disableAddOnInvalid: false,
    };

    this.testsTableData = [
      { tableHeader: { headerName: 'Date', headerCssClass: 'col-4' }, formControl: 'DateOfTest' },
      { tableHeader: { headerName: 'Test', headerCssClass: 'col-4', isMandatory: true }, formControl: 'Test' },
      { tableHeader: { headerName: 'Result', headerCssClass: 'col-4' }, formControl: 'Result' },
    ];
    this.testsTableParam = {
      cssClass: 'color-table',
      id: 'BloodTests',
      tooltipEnable: true,
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: 'No data has been added.',
      actionsRowFrozen: false,
      addText: 'Add entry',
      editText: 'Edit entry',
      deleteText: 'test',
      tableHeight: '220px',
      heightPro: '220px',
      deleteTitle: 'test?',
      SelectionRequired: true,
      isExpandInError: true,
      disableAddOnInvalid: false,
    };

    this.reviewsTableData = [
      { tableHeader: { headerName: 'Review Date', headerCssClass: 'col-2', isMandatory: true }, formControl: 'DateOfReview' },
      { tableHeader: { headerName: 'Reviewed By', headerCssClass: 'col-3' }, formControl: 'Reviewer' },
      { tableHeader: { headerName: 'Provider Review', headerCssClass: 'col-2' }, formControl: 'ProviderReview' },
      { tableHeader: { headerName: 'Review Disposition', headerCssClass: 'col-3' }, formControl: 'ReviewDisposition' },
      { tableHeader: { headerName: 'Service/Committee', headerCssClass: 'col-2' }, formControl: 'Committee' },
    ];
    this.reviewsTableParam = {
      cssClass: 'color-table',
      id: 'BloodReviews',
      tooltipEnable: true,
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: 'No data has been added.',
      actionsRowFrozen: false,
      addText: 'Add entry',
      editText: 'Edit entry',
      deleteText: 'review',
      tableHeight: '220px',
      heightPro: '220px',
      deleteTitle: 'review?',
      SelectionRequired: true,
      isExpandInError: true,
      disableAddOnInvalid: false,
    };
  }

  /**
   * Configure comment template functionality for Review & Disposition comments.
   * Called on ngOnInit() and whenever a review row is selected.
   * Enables the template dropdown + "Add" button for the BloodReviewComments field.
   * AB#1724534 — Add comment template option missing in Review & Disposition grid
   *
   * Note: Legacy BloodMore.vb:703 sets TemplateType = CommentTemplateFunction.BloodBank,
   * which maps to Dictionary #538 (BloodReviewTemplates_538) WITHOUT a filter
   * (TemplateSelection.vb:140-141). This differs from AB#1722885 (EpisodeComments),
   * which correctly has TemplateType = None.
   */
  private setReviewCommentsTemplate(): void {
    this.uiControlService?.setTemplateParams({
      showTemplateSelection: true, // AB#1724534: Enable templates for ReviewComments
      templateOrigin: Dictionary.BloodReviewTemplates538,
      filterTemplates: DictFilter.DefaultValue, // No specific filter - legacy TemplateSelection.vb:140-141 doesn't set one
      templateFunction: 'BloodBank',
      inSidebar: false,
      showNewCommentLabel: true,
      id: 'BloodReviewComments',
    });
  }
}
