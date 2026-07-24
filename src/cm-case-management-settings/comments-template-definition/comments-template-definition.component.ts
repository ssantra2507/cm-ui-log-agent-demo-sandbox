import { Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { AbstractControl, FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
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
import { OpenitemsService } from 'src/cm-services/public-api';
import { PillEntity } from 'src/cm-model/core';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';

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

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService,
    sessionStorage: SessionStorageService,
    private fb: FormBuilder,
    private hcmApiService: HCMService,
    private toastService: ToastNotificationService,
    private customValidators: CMValidators,
    private route: ActivatedRoute
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);
    this.functionsTemplate = {
      Function: [{ OID: 0, Name: '', Code: '' }],
    };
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

  /** fieldsEnabled controls whether Code, Functions and Review Comment are editable.
   * They stay disabled until a Description has been chosen (existing entry) or typed (Add mode).
   */
  get fieldsEnabled(): boolean {
    if (this.isAddMode) {
      return !!this.theForm?.get('Description')?.value;
    }
    return this.isDescriptionSelected;
  }

  /** saveDisabled keeps Save disabled until fields are enabled and, once an existing template
   * has been selected, until the user actually changes something on the form.
   */
  get saveDisabled(): boolean {
    if (!this.fieldsEnabled) {
      return true;
    }
    return this.isDescriptionSelected && this.theForm.pristine;
  }

  /** true once Deactivate has been clicked for the currently loaded template, i.e. its Name ends with '@' */
  private get isDeactivated(): boolean {
    const description = this.theForm?.get('Description')?.value as DictTerm;
    return !!description?.Name?.endsWith('@');
  }

  /** addButtonLabel switches to 'Activate'/'Deactivate' once an existing template has been loaded */
  get addButtonLabel(): string {
    if (!this.isDescriptionSelected) {
      return 'Add';
    }
    return this.isDeactivated ? 'Activate' : 'Deactivate';
  }

  /** onAddOrDeactivateClicked routes to Add (new template) or Deactivate/Activate (loaded template) based on current state */
  onAddOrDeactivateClicked(): void {
    if (this.isDescriptionSelected) {
      this.toggleActivation();
      return;
    }
    this.onAddClicked();
  }

  /** toggleActivation appends or removes the '@' suffix on the loaded template's Name in the Description field,
   * following the same convention used by Form Definition since HCM has no dedicated (de)activate endpoint.
   * The actual persistence happens when the user clicks Save, same as any other change.
   */
  private toggleActivation(): void {
    const descriptionControl = this.theForm.get('Description');
    const description = descriptionControl.value as DictTerm;
    if (!description?.Name) {
      return;
    }
    const newName = this.isDeactivated ? description.Name.slice(0, -1) : `${description.Name}@`;
    descriptionControl.setValue({ ...description, Name: newName });
    descriptionControl.markAsDirty();
  }

  /** onAddClicked resets the form and switches Description to free-text entry for a brand-new template */
  onAddClicked(): void {
    this.isAddMode = true;
    this.isDescriptionSelected = false;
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

  /** save runs the duplicate code check and, if the code is unique, persists the template */
  save(): void {
    if (!this.theForm.valid) {
      this.theForm.markAllAsTouched();
      return;
    }
    const description = this.theForm.get('Description').value;
    // const descriptionOID = typeof description === 'object' ? description?.OID : undefined;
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
      Name: isDescriptionObject ? description?.Name : description,
      Code: this.theForm.get('Code').value,
      Functions: this.functionsFormArray.controls
        .filter((fn) => hasValue(fn))
        .map((fn) => ({ CTFunction: fn.get('Function').value })),
      Prompts: this.reviewCommentFormArray.controls
        .filter((prompt) => hasValue(prompt))
        .map((prompt) => ({ Comments: prompt.get('Comments').value, Lines: prompt.get('Lines').value })),
    };

    this.hcmApiService.hCMCmtTemplDefnSet(request).subscribe((oid: number) => {
      this.theForm.get('Description').setValue({ OID: oid, Name: request.Name, Code: request.Code });
      this.isAddMode = false;
      this.isDescriptionSelected = true;
      this.theForm.markAsPristine();
      this.toastService.successToast();
    });
  }

  private patchFormFromResponse(response: CommentTemplate): void {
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
