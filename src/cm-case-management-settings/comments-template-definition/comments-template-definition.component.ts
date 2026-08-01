import { Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasFunctions } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommentTemplate, Dictionary, DictTerm, HCMService } from 'projects/cm-midas-api';
import { hasValue } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { DictionaryService, OpenitemsService } from 'src/cm-services/public-api';
import { PillEntity } from 'src/cm-model/core';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { HelpService } from 'src/cm-help/service/help.service';

export interface CommentsTemplateDefinitionStorageEntity extends PillEntity {
  Title: string;
}

@Component({
  selector: 'cm-comments-template-definition',
  templateUrl: './comments-template-definition.component.html',
  styleUrls: ['./comments-template-definition.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  providers: [CMValidators],
})
export class CommentsTemplateDefinitionComponent
  extends OpenComponent<CommentsTemplateDefinitionStorageEntity>
  implements OnInit, OnDestroy
{
  title: string = 'Comments Template Definition';
  functionCode: MidasFunctions;

  theForm: FormGroup;

  hasValue = hasValue;

  private clipboard: Record<string, AbstractControl> = {};

  functionsTemplate: { Function: [{ OID: number; Name: string; Code: string }, ...unknown[]] };
  reviewCommentTemplate = { Comments: [''], Lines: [''] };

  isDescriptionSelected = false;
  isAddMode = false;

  /** standalone search control for the Functions typeahead — not part of the FormArray */
  functionSearchControl = new FormControl<DictTerm | null>(null);

  /** index of the currently expanded Review Comment accordion row; null = all collapsed */
  expandedReviewCommentIndex: number | null = null;

  private closeAfterSave = false;
  private currentLockID: number | undefined;

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService,
    sessionStorage: SessionStorageService,
    private fb: FormBuilder,
    private hcmApiService: HCMService,
    private dictonaryService: DictionaryService,
    private toastService: ToastNotificationService,
    private customValidators: CMValidators,
    private route: ActivatedRoute,
    private helpService: HelpService
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);
    this.functionsTemplate = {
      Function: [{ OID: 0, Name: '', Code: '' }],
    };
  }

  /** loadHelpDocument - opens the help doc for this page */
  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('');
  }

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;

    this.theForm = this.fb.group({
      Code: [null, Validators.required],
      Description: [null, Validators.required],
      Functions: this.fb.array([], Validators.required),
      ReviewComment: this.fb.array([], Validators.required),
    });

    const moduleFunction = CMFunctionsTree.CommonTemplateDefinition;
    const pillKey = moduleFunction.GetPillKey(this.functionCode, 0);
    const routeParams = moduleFunction.GetRouteParams(moduleFunction.DefaultRoute, this.functionCode, 0);

    const foundPill = this.getOrInitializePill({
      Name: this.title,
      Description: this.title,
      Route: routeParams.join('/'),
      componentKey: pillKey,
    });

    if (foundPill) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.title = storedData.Title;
      }
    }

    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm();
      }
    });
  }

  cancelForm(): void {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  protected getDataToStore(): CommentsTemplateDefinitionStorageEntity {
    return { Title: this.title };
  }

  override ngOnDestroy(): void {
    super.ngOnDestroy();
  }

  get functionsFormArray(): FormArray {
    return this.theForm.get('Functions') as FormArray;
  }

  get reviewCommentFormArray(): FormArray {
    return this.theForm.get('ReviewComment') as FormArray;
  }

  getFunctionsControls(): AbstractControl[] {
    return this.functionsFormArray.controls;
  }

  getReviewCommentControls(): AbstractControl[] {
    return this.reviewCommentFormArray.controls;
  }

  /** Returns only filled function rows with their original FormArray index */
  getFilledFunctionControls(): { control: AbstractControl; index: number }[] {
    return this.functionsFormArray.controls
      .map((control, index) => ({ control, index }))
      .filter(({ control }) => hasValue(control));
  }

  /** Called when a value is selected from the function search input; appends it to the FormArray */
  onFunctionSearchSelected(fn: DictTerm): void {
    if (!fn?.OID) return;
    const fa = this.functionsFormArray;
    if (fa.length > 0 && !hasValue(fa.controls[fa.length - 1])) {
      fa.removeAt(fa.length - 1);
    }
    fa.push(this.fb.group({ Function: [fn, this.customValidators.dictionaryRequiredValidator()] }));
    this.fillLastItem(fa, this.functionsTemplate);
    this.functionSearchControl.reset(null, { emitEvent: false });
  }

  expandReviewCommentRow(index: number): void {
    this.expandedReviewCommentIndex = index;
  }

  closeReviewCommentRow(): void {
    this.expandedReviewCommentIndex = null;
  }

  /** Adds a new Review Comment row and expands it; reuses the existing empty last row if present */
  addReviewComment(): void {
    if (!this.fieldsEnabled) return;
    const fa = this.reviewCommentFormArray;
    const lastIndex = fa.length - 1;
    if (lastIndex >= 0 && !hasValue(fa.controls[lastIndex])) {
      this.expandedReviewCommentIndex = lastIndex;
      return;
    }
    fa.push(this.fb.group({ ...this.reviewCommentTemplate }));
    this.expandedReviewCommentIndex = fa.length - 1;
  }

  /** Duplicates the Review Comment row at the given index and opens the duplicate */
  duplicateReviewComment(index: number): void {
    const item = this.reviewCommentFormArray.controls[index];
    if (!hasValue(item)) return;
    const dup = this.fb.group({ ...item.value });
    this.reviewCommentFormArray.insert(index + 1, dup);
    this.fillLastItem(this.reviewCommentFormArray, this.reviewCommentTemplate);
    this.expandedReviewCommentIndex = index + 1;
  }

  /** canDeleteItem takes an item and its index and returns whether it can be deleted. */
  canDeleteItem(index: number, item: AbstractControl): boolean {
    if (!item) {
      return false;
    }
    const fa = item.parent as FormArray;
    if (hasValue(item) || fa.length > index + 1) {
      return true;
    }
    if (fa.length - 2 >= 0 && !hasValue(fa.controls[fa.length - 2])) {
      return true;
    }
    return false;
  }

  /** removeItem removes an item at an indexed value */
  removeItem(index: number, item: AbstractControl, itemTemplate: {}): void {
    const fa = item.parent as FormArray;
    if (fa.length === 1) {
      this.clearItem(item);
      return;
    }
    if (index === fa.length - 1 && !hasValue(item) && fa.length - 2 >= 0 && hasValue(fa.controls[fa.length - 2])) {
      return;
    }
    fa.removeAt(index);
    this.fillLastItem(fa, itemTemplate);
  }

  /** insertItem inserts a new empty row after the given index */
  insertItem(index: number, item: AbstractControl, itemTemplate: {}): void {
    const fa = item.parent as FormArray;
    fa.insert(index + 1, this.fb.group({ ...itemTemplate }));
    this.clearItem(fa.controls[index + 1]);
  }

  /** cutItem removes an item and places it on the clipboard */
  cutItem(index: number, item: AbstractControl, itemName: string, itemTemplate: {}): void {
    if (!hasValue(item)) {
      return;
    }
    const fa = item.parent as FormArray;
    if (fa.length === 1) {
      return;
    }
    this.clipboard[itemName] = fa.controls[index];
    this.removeItem(index, item, itemTemplate);
  }

  /** copyItem copies an item to the clipboard */
  copyItem(index: number, item: AbstractControl, itemName: string): void {
    if (!hasValue(item)) {
      return;
    }
    const fa = item.parent as FormArray;
    this.clipboard[itemName] = fa.controls[index];
  }

  /** pasteItem takes what is on the clipboard and pastes it into the given position */
  pasteItem(index: number, item: AbstractControl, itemName: string, itemTemplate: {}): void {
    const fa = item.parent as FormArray;
    const fc = this.clipboard[itemName];
    if (!fc) {
      return;
    }
    const pasteGroup = this.fb.group({ ...fc.value });
    if (hasValue(item)) {
      fa.insert(index + 1, pasteGroup);
    } else {
      item.setValue(pasteGroup.value);
    }
    this.fillLastItem(fa, itemTemplate);
  }

  /** isClipboardEmpty checks if the clipboard has no data for the given item name */
  isClipboardEmpty(itemName: string): boolean {
    return !this.clipboard || this.clipboard[itemName] == null;
  }

  private clearItem(item: AbstractControl): void {
    const group = item as FormGroup;
    Object.keys(group.controls).forEach((key) => {
      if (!Array.isArray(group.get(key)?.value)) {
        group.get(key)?.setValue('');
      }
    });
  }

  private fillLastItem(fa: FormArray, itemTemplate: {}): void {
    if (fa.length < 1 || hasValue(fa.controls[fa.length - 1])) {
      fa.insert(fa.length, this.fb.group({ ...itemTemplate }));
    }
  }

  onDescriptionChange(): void {
    this.dictonaryService.getAutoAssignCode(Dictionary.HCMCommentsTemplates531).subscribe({
      next: (autoAssignCode: string) => {
        this.theForm.get('Code')?.setValue(autoAssignCode);
      },
    });
  }

  get fieldsEnabled(): boolean {
    if (this.isAddMode) {
      return !!this.theForm?.get('Description')?.value;
    }
    return this.isDescriptionSelected;
  }

  get saveDisabled(): boolean {
    if (this.isAddMode || this.isDescriptionSelected) {
      if (
        this.getFilledFunctionControls().length === 0 ||
        this.getReviewCommentControls().filter((item) => !!item.value.Comments && !!item.value.Lines).length === 0
      ) {
        return true;
      } else {
        return false;
      }
    } else {
      return true;
    }
  }

  private get isDeactivated(): boolean {
    const description = this.theForm?.get('Description')?.value as DictTerm;
    return !!description?.Name?.endsWith('@');
  }

  get addButtonLabel(): string {
    if (!this.isDescriptionSelected) {
      return 'Add';
    }
    return this.isDeactivated ? 'Activate' : 'Deactivate';
  }

  onAddOrDeactivateClicked(): void {
    if (this.isDescriptionSelected) {
      this.toggleActivation();
      return;
    }
    this.onAddClicked();
  }

  private toggleActivation(): void {
    const descriptionControl = this.theForm.get('Description');
    const description = descriptionControl.value as DictTerm;
    if (!description?.Name) {
      return;
    }
    const newName = this.isDeactivated ? description.Name.slice(0, -1) : `${description.Name} @`;
    descriptionControl.setValue({ ...description, Name: newName });
    descriptionControl.markAsDirty();
  }

  onAddClicked(): void {
    this.isAddMode = true;
    this.isDescriptionSelected = false;
    this.expandedReviewCommentIndex = null;
    this.currentLockID = undefined;
    this.theForm.reset();

    this.functionsFormArray.clear();
    this.functionsFormArray.push(this.fb.group({ ...this.functionsTemplate }));

    this.reviewCommentFormArray.clear();
    this.reviewCommentFormArray.push(this.fb.group({ ...this.reviewCommentTemplate }));
  }

  onDescriptionSelected(item: DictTerm): void {
    if (!item?.OID) {
      return;
    }
    this.isDescriptionSelected = true;
    this.expandedReviewCommentIndex = null;
    this.hcmApiService.hCMCmtTemplDefnGet(item.OID).subscribe({
      next: (response: CommentTemplate) => {
        this.patchFormFromResponse(response);
        this.theForm.markAsPristine();
      },
      error: () => {
        this.isDescriptionSelected = false;
        this.toastService.ErrorToast('Failed to load template', 'Please try again.');
      },
    });
  }

  save(closeAfter = false): void {
    if (!this.theForm.valid) {
      this.theForm.markAllAsTouched();
      return;
    }
    this.closeAfterSave = closeAfter;
    const description = this.theForm.get('Description').value;
    const code = this.theForm.get('Code').value as string;

    this.hcmApiService.codeCheckDuplicate(Dictionary.HCMCommentsTemplates531, code, description?.OID).subscribe({
      next: (duplicateMessage: string) => {
        if (duplicateMessage) {
          this.toastService.ErrorToast('Unable to save the form', duplicateMessage);
          return;
        }
        this.setCommentTemplate();
      },
      error: (err) => this.toastService.ErrorToast('Duplicate check failed', err?.message ?? 'An error occurred'),
    });
  }

  private setCommentTemplate(): void {
    const description = this.theForm.get('Description').value;
    const isDescriptionObject = typeof description === 'object';
    const request: CommentTemplate = {
      OID: isDescriptionObject ? description?.OID : undefined,
      LockID: this.currentLockID,
      Name: isDescriptionObject ? description?.Name : description,
      Code: this.theForm.get('Code').value,
      Functions: this.functionsFormArray.controls
        .filter((fn) => hasValue(fn))
        .map((fn) => ({ CTFunction: fn.get('Function').value })),
      AllServices: false,
      Prompts: this.reviewCommentFormArray.controls
        .filter((prompt) => hasValue(prompt))
        .map((prompt) => ({ Comments: prompt.get('Comments').value, Lines: prompt.get('Lines').value })),
    };

    this.hcmApiService.hCMCmtTemplDefnSet(request).subscribe((oid: number) => {
      this.theForm.get('Description').setValue({ OID: oid, Name: request.Name, Code: request.Code });
      this.isAddMode = false;
      this.isDescriptionSelected = true;
      this.expandedReviewCommentIndex = null;
      this.theForm.markAsPristine();
      this.toastService.successToast();
      if (this.closeAfterSave) {
        this.cancelForm();
      }
    });
  }

  private patchFormFromResponse(response: CommentTemplate): void {
    this.currentLockID = response?.LockID;
    this.theForm.patchValue({
      Code: response?.Code,
    });

    this.functionsFormArray.clear();
    (response?.Functions ?? []).forEach((fn) => {
      this.functionsFormArray.push(
        this.fb.group({
          Function: [
            fn?.CTFunction ?? { OID: 0, Name: '', Code: '' },
            this.customValidators.dictionaryRequiredValidator(),
          ],
        })
      );
    });

    this.reviewCommentFormArray.clear();
    (response?.Prompts ?? []).forEach((prompt) => {
      this.reviewCommentFormArray.push(
        this.fb.group({
          Comments: [prompt?.Comments],
          Lines: [prompt?.Lines],
        })
      );
    });
  }
}
