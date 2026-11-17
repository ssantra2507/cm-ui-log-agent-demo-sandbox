import { Component, CUSTOM_ELEMENTS_SCHEMA, inject, NgZone, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { AbstractControl, FormArray, FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { forkJoin, of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictTerm, FacilityCriteriaAssignment, HCMService, MidasFunctions } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { CoreService, OpenitemsService } from 'src/cm-services/public-api';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { PillEntity } from 'src/cm-model/core';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { HelpService } from 'src/cm-help/service/help.service';
import { readFacilityOptions } from '../concurrent-review-staff-assignment/assignment-lookups';

export interface FacilityCriteriaFormValue {
  InterQualActive: boolean;
  InterQualTabOrder: number | null;
  MillimanActive: boolean;
  MillimanTabOrder: number | null;
  InterQualMRSActive: boolean;
  InterQualTabOrderMRS: number | null;
}

export interface ReviewCriteriaAssignmentStorageEntity extends PillEntity {
  Title: string;
  Facilities?: { Facility: DictTerm; Criteria: FacilityCriteriaFormValue; Dirty?: boolean }[];
  IsInquiryMode?: boolean;
  FilterText?: string;
  CurrentPage?: number;
}

@Component({
  selector: 'cm-review-criteria-assignment',
  templateUrl: './review-criteria-assignment.component.html',
  styleUrls: ['./review-criteria-assignment.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
})
export class ReviewCriteriaAssignmentComponent
  extends OpenComponent<ReviewCriteriaAssignmentStorageEntity>
  implements OnInit, OnDestroy
{
  title: string = 'Review Criteria Assignment';
  functionCode: MidasFunctions;

  private readonly helpService = inject(HelpService);
  private readonly dictionaryService = inject(DictionaryService);
  private readonly ngZone = inject(NgZone);
  private readonly coreService = inject(CoreService);

  theForm: FormGroup;

  facilityTemplate = { Facility: [null] };

  /** Text typed into the Filter box; narrows the already-loaded facility rows by name */
  filterText = '';

  /** Rows shown per page of the facility table. */
  readonly pageSize = 10;

  /** 1-based page currently shown in the facility table. */
  currentPage = 1;

  /** True when this pill was opened read-only (e.g. "Open as Read-Only" on a locked record) - mirrors CertificationComponent.isInquiryMode */
  isInquiryMode = false;

  /** False hides the InterQualMRS column entirely - false when site param INTERQUALMRS? = 'N' */
  showInterQualMRSColumn = true;

  /** False hides the MCG column entirely - false when site param MCG GUIDELINES? = 'N' */
  showMCGColumn = true;

  private criteriaByRow = new WeakMap<AbstractControl, FormGroup>();

  private messageRef: BsModalRef<MessageComponent>;
  /** Set when the pill is being closed/purged so ngOnDestroy doesn't re-save stale state to session storage */
  private pageCleanup = false;

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService,
    sessionStorage: SessionStorageService,
    private fb: FormBuilder,
    private hcmApiService: HCMService,
    private toastService: ToastNotificationService,
    private route: ActivatedRoute
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);
    this.isInquiryMode = !!this.router.getCurrentNavigation()?.extras?.state?.navParams?.readOnly;
  }

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;
    // Mirrors ModuleComponent.setInquiryMode's `functionCode === inquirycode` check: Navigation
    // retries "Open as Read-Only" by switching to CMFunctionsTree.ReviewCriteriaAssignment.IDView
    // (CS), so arriving on that code means this pill should render read-only.
    this.isInquiryMode = this.isInquiryMode || this.functionCode === MidasFunctions.CS;

    this.theForm = this.fb.group({
      Facilities: this.fb.array([]),
    });

    const moduleFunction = CMFunctionsTree.ReviewCriteriaAssignment;
    const pillKey = moduleFunction.GetPillKey(this.functionCode, 0, 0, 0, 0);
    const routeParams = moduleFunction.GetRouteParams(moduleFunction.DefaultRoute, this.functionCode, 0, 0, 0, 0, '');

    const foundPill = this.getOrInitializePill({
      Name: this.title,
      Description: this.title,
      Route: routeParams.join('/'),
      componentKey: pillKey,
    });

    if (foundPill) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.assignDataFromStorage(storedData);
      }
    }

    if (this.facilitiesFormArray.length === 0) {
      this.loadAllFacilities();
    }

    this.loadMCGColumnVisibility();

    if (this.isInquiryMode) {
      this.theForm.disable({ emitEvent: false });
      this.updateMyFooter({ name: this.title + ' - Read-Only' });
    }

    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm();
      }
    });
  }

  loadHelpDocument(): void {
    this.helpService.loadHelpDocument('');
  }

  cancelForm(): void {

    if (this.hasUnsavedChanges) {
      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Unsaved Changes',
          message: 'Would you like to save your changes before closing this page?',
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
            { text: 'Discard Changes', value: 'Discard', buttonType: MessageButtonType.secondary, action: MessageAction.save },
            { text: 'Save Changes', value: 'Save', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
        },
        'message-dialog'
      );
      modalOptions.ignoreBackdropClick = true;
      const saveWarningRef = this.modalService.show(MessageComponent, modalOptions);
      const cancelSubscription = this.modalService.onHide.subscribe(() => {
        cancelSubscription.unsubscribe();
        saveWarningRef.hide();
        if (saveWarningRef.content?.formsaved) {
          if (saveWarningRef.content.value === 'Save') {
            this.save(true);
          } else {
            this.leavePage();
          }
        }
      });
    } else {
      this.leavePage();
    }
  }

  private leavePage(): void {
    this.pageCleanup = true;
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  protected getDataToStore(): ReviewCriteriaAssignmentStorageEntity {
    return {
      Title: this.title,
      Facilities: this.facilitiesFormArray.controls.map((row) => ({
        Facility: row.get('Facility').value as DictTerm,
        Criteria: this.criteriaByRow.get(row)?.value as FacilityCriteriaFormValue,
        Dirty: this.criteriaByRow.get(row)?.dirty ?? false,
      })),
      IsInquiryMode: this.isInquiryMode,
      FilterText: this.filterText,
      CurrentPage: this.currentPage,
    };
  }

  /** Restores form state (selected facilities, per-row criteria, dirty flag, read-only mode, filter text) from session storage when returning to this pill */
  private assignDataFromStorage(storedData: ReviewCriteriaAssignmentStorageEntity): void {
    this.title = storedData.Title;
    this.isInquiryMode = this.isInquiryMode || !!storedData.IsInquiryMode;
    this.filterText = storedData.FilterText ?? '';
    this.currentPage = storedData.CurrentPage ?? 1;

    (storedData.Facilities ?? []).forEach((entry) => {
      const rowGroup = this.fb.group({ Facility: [entry.Facility] });
      this.facilitiesFormArray.push(rowGroup, { emitEvent: false });
      const criteriaGroup = this.buildCriteriaGroup();
      if (entry.Criteria) {
        criteriaGroup.patchValue(entry.Criteria, { emitEvent: false });
      }
      if (entry.Dirty) {
        criteriaGroup.markAsDirty();
      }
      this.criteriaByRow.set(rowGroup, criteriaGroup);
    });
  }

  override ngOnDestroy(): void {
    if (!this.pageCleanup) {
      this.saveDataToSessionStorage();
    }
    super.ngOnDestroy();
  }

  get facilitiesFormArray(): FormArray {
    return this.theForm.get('Facilities') as FormArray;
  }

  /** Facility rows whose name matches the typed filter, paired with their real FormArray index for [formGroupName] binding */
  filteredFacilitiesControls(): { control: AbstractControl; index: number }[] {
    const term = this.filterText.trim().toLowerCase();
    return this.facilitiesFormArray.controls
      .map((control, index) => ({ control, index }))
      .filter(
        ({ control }) => !term || ((control.get('Facility')?.value as DictTerm)?.Name ?? '').toLowerCase().includes(term)
      );
  }

  onFilterChange(value: string): void {
    // sympl-search-box emits outside Angular's zone, so the write is brought back in by hand.
    this.ngZone.run(() => {
      this.filterText = value ?? '';
      this.currentPage = 1;
    });
  }

  /** Filtered facility rows for the page currently on screen. */
  pagedFacilitiesControls(): { control: AbstractControl; index: number }[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredFacilitiesControls().slice(start, start + this.pageSize);
  }

  get totalFilteredCount(): number {
    return this.filteredFacilitiesControls().length;
  }

  onPageChange(event: CustomEvent<{ page?: number; current?: number }>): void {
    const detail = event?.detail ?? {};
    this.ngZone.run(() => {
      this.currentPage = detail.page ?? detail.current ?? 1;
    });
  }

  /** Keeps the table on a page that still has rows after a filter or reload shrinks the row count. */
  private clampPage(): void {
    const maxPage = Math.max(1, Math.ceil(this.totalFilteredCount / this.pageSize));
    if (this.currentPage > maxPage) {
      this.currentPage = maxPage;
    }
  }

  /** criteriaGroupFor returns (and lazily builds) the criteria form group for a given facility row */
  criteriaGroupFor(item: AbstractControl): FormGroup {
    let group = this.criteriaByRow.get(item);
    if (!group) {
      group = this.buildCriteriaGroup();
      this.criteriaByRow.set(item, group);
    }
    return group;
  }

  /** Each column is hidden independently when its own site parameter is 'N' (e.g. InterQualMRS = Y and MCG = N shows only the InterQualMRS column) */
  private loadMCGColumnVisibility(): void {
    this.subSink.sink = forkJoin([
      this.coreService.getSiteParameter('INTERQUALMRS?'),
      this.coreService.getSiteParameter('MCG GUIDELINES?'),
    ]).subscribe(([interQualMRSParam, mcgParam]) => {
      this.showInterQualMRSColumn = interQualMRSParam !== 'N';
      this.showMCGColumn = mcgParam !== 'N';
    });
  }

  /** Every facility in the tenant, paired with its saved InterQual/MCG criteria in one coordinated read, so nothing needs to be searched for and added manually */
  private loadAllFacilities(): void {
    this.subSink.sink = readFacilityOptions(this.dictionaryService)
      .pipe(
        switchMap((options) => {
          const facilities: DictTerm[] = options.map((option) => ({ OID: option.key, Name: option.text, Code: option.code }));
          if (!facilities.length) {
            return of([] as { facility: DictTerm; criteria?: FacilityCriteriaAssignment }[]);
          }
          return forkJoin(
            facilities.map((facility) =>
              this.hcmApiService.getFacilityCriteria(facility.OID).pipe(
                map((criteria) => ({ facility, criteria })),
                catchError(() => of({ facility, criteria: undefined as FacilityCriteriaAssignment }))
              )
            )
          );
        })
      )
      .subscribe((rows) => {
        rows.forEach(({ facility, criteria }) => this.addFacilityRow(facility, criteria));
        this.clampPage();
      });
  }

  private addFacilityRow(facility: DictTerm, criteria?: FacilityCriteriaAssignment): void {
    const rowGroup = this.fb.group({ Facility: [facility] });
    this.facilitiesFormArray.push(rowGroup, { emitEvent: false });
    this.criteriaByRow.set(rowGroup, this.buildCriteriaGroup(criteria));
  }

private buildCriteriaGroup(response?: FacilityCriteriaAssignment): FormGroup {
  const group = this.fb.group({
    InterQualActive: [response?.InterQual === 'Y'],
    InterQualTabOrder: [response?.InterQualTabOrder ?? null],

    MillimanActive: [response?.Milliman === 'Y'],
    MillimanTabOrder: [response?.MillimanTabOrder ?? null],

    InterQualMRSActive: [response?.InterQualMRS === 'Y'],
    InterQualTabOrderMRS: [response?.InterQualTabOrderMRS ?? null],
  });
  if (this.isInquiryMode) {
    group.disable({ emitEvent: false });
  }
  return group;
}
  // Normalize toggle event values to boolean. Some toggle implementations emit string "true"/"false".
  private parseToggleValue(val: unknown): boolean {
    if (val == null) {
      return false;
    }
    if (typeof val === 'boolean') {
      return val;
    }
    if (typeof val === 'string') {
      const s = val.trim().toLowerCase();
      return s === 'true' || s === 'y' || s === 'yes' || s === '1';
    }
    if (typeof val === 'number') {
      return val !== 0;
    }
    if (typeof val === 'object') {
      try {
        type ToggleShape = { value?: unknown; detail?: unknown; target?: { checked?: unknown }; checked?: unknown };
        const anyVal = val as ToggleShape;
        // Common emitted shapes: { value: boolean }, { detail: boolean }, DOM Event with target.checked
        if ('value' in anyVal) return this.parseToggleValue(anyVal.value);
        if ('detail' in anyVal) return this.parseToggleValue(anyVal.detail);
        if (anyVal.target && 'checked' in anyVal.target) return !!anyVal.target.checked;
        if ('checked' in anyVal) return !!anyVal.checked;
      } catch (_e) {
        // fallthrough
      }
      return false;
    }
    return false;
  }

  /** Mark the row criteria group and form dirty when a checkbox changes */
  onCriteriaChanged(item: AbstractControl): void {
    if (this.isInquiryMode) {
      return;
    }
    const group = this.criteriaByRow.get(item);
    if (group) {
      group.markAsDirty();
      this.updateMyFooter({ isDirty: true });
    }
  }

  /** True only when at least one facility row's criteria checkboxes were actually changed */
  get hasUnsavedChanges(): boolean {
    return this.facilitiesFormArray.controls.some((row) => this.criteriaByRow.get(row)?.dirty);
  }

  get saveDisabled(): boolean {
    if (this.isInquiryMode || this.facilitiesFormArray.length === 0) {
      return true;
    }
    return !this.hasUnsavedChanges;
  }

  save(closeAfter?: boolean): void {
    if (this.saveDisabled) {
      return;
    }

    // debug: log save invocation and current criteria values

    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Midas',
        message: this.buildSaveConfirmationMessage(),
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);
    this.messageRef.onHidden.subscribe(() => {
      // debug: log modal result
      if (this.messageRef.content.value === 'Yes') {
        this.persistAll(closeAfter);
      }
    });
  }

  cancel(): void {
    this.facilitiesFormArray.clear();
    this.theForm.markAsPristine();
    this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
  }

  private buildSaveConfirmationMessage(): string {
    const dirtyRows = this.facilitiesFormArray.controls.filter((row) => {
      const g = this.criteriaByRow.get(row);
      return g && g.dirty;
    });
    const lines = dirtyRows.map((row) => {
      const facility = row.get('Facility')?.value as DictTerm;
      const g = this.criteriaByRow.get(row);
      const c = g ? g.value : this.buildCriteriaGroup().value;
      return `${facility?.Name ?? ''}: InterQualMRS ${this.describe(c.InterQualMRSActive, c.InterQualTabOrderMRS)}, MCG ${this.describe(
        c.MillimanActive,
        c.MillimanTabOrder
      )}`;
    });
    return `The following change(s) will be applied:<br/>${lines.join('<br/>')}<br/>Do you want to apply the change(s)?`;
  }

  private describe(active: boolean, tabOrder: number | null): string {
    return active && tabOrder ? `(Active, Tab Order ${tabOrder})` : `(${active ? 'Active' : 'Inactive'})`;
  }

  private persistAll(closeAfter: boolean): void {
    if (this.facilitiesFormArray.length === 0) {
      return;
    }


    const calls = this.facilitiesFormArray.controls.map((row) => {
      const g = this.criteriaByRow.get(row) ?? this.buildCriteriaGroup();
      const facility = row.get('Facility')?.value as DictTerm;
      const criteria = g.value;
      const interQualActive = this.parseToggleValue(criteria.InterQualActive);
      const millimanActive = this.parseToggleValue(criteria.MillimanActive);
      const interQualMRSActive = this.parseToggleValue(criteria.InterQualMRSActive);
      // debug: show criteria values before building request

      // Concurrent Review Entry only renders the MCG/InterQualMRS tabs when their TabOrder is > 0
      // (see ConcurrentReviewEntryComponent.showAndHideTabs) - it never has a UI of its own to set
      // that value, and per that method's own comment the actual number is meaningless in CM Web, so
      // turning a criteria on here has to stamp a positive TabOrder itself or the tab can never appear.
      // Turning it off leaves the stored TabOrder alone; Active === 'N' already keeps the tab hidden.
      const request: FacilityCriteriaAssignment = {
        FacilityOID: facility.OID,
        InterQual: interQualActive ? 'Y' : 'N',
        InterQualTabOrder: criteria.InterQualTabOrder,
        Milliman: millimanActive ? 'Y' : 'N',
        MillimanTabOrder: millimanActive ? criteria.MillimanTabOrder || 1 : criteria.MillimanTabOrder,
        InterQualMRS: interQualMRSActive ? 'Y' : 'N',
        InterQualTabOrderMRS: interQualMRSActive ? criteria.InterQualTabOrderMRS || 1 : criteria.InterQualTabOrderMRS,
      };
      return this.hcmApiService.facilityCriteriaSet(request).pipe(catchError((err) => of({ error: err })));
    });

    forkJoin(calls).subscribe((results: (string | { error: unknown })[]) => {
      const failed = results.find((r): r is { error: unknown } => typeof r === 'object' && r !== null && 'error' in r);
      if (failed) {
        const err = failed.error as { message?: string } | undefined;
        this.toastService.ErrorToast('Unable to save', err?.message ?? 'An error occurred');
        return;
      }
      this.facilitiesFormArray.controls.forEach((row) => this.criteriaByRow.get(row)?.markAsPristine());
      this.theForm.markAsPristine();
      this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
      this.toastService.successToast();
      if (closeAfter) {
        this.leavePage();
      }
    });
  }
}
