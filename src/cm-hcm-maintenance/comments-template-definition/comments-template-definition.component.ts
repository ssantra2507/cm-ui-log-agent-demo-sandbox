import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommentTemplate, Dictionary, DictTerm, HCMService } from 'projects/cm-midas-api';
import { hasValue } from 'src/cm-core/classes/utilities';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

@Component({
  selector: 'cm-comments-template-definition',
  templateUrl: './comments-template-definition.component.html',
  styleUrls: ['./comments-template-definition.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
})
export class CommentsTemplateDefinitionComponent implements OnInit {
  theForm: FormGroup;

  /** allow imported function to run from HTML Template */
  hasValue = hasValue;

  /** clipboard for cut/copy/paste row actions, keyed by grid name */
  private clipboard: Record<string, AbstractControl> = {};

  functionsTemplate = { Function: [{ OID: 0, Name: '', Code: '' }] };
  reviewCommentTemplate = { Comments: [''], Lines: [''] };

  /** true once a dictionary value has been selected for Description, showing it as read-only text */
  isDescriptionSelected = false;

  constructor(
    private fb: FormBuilder,
    private hcmApiService: HCMService,
    private toastService: ToastNotificationService
  ) {}

  ngOnInit(): void {
    this.theForm = this.fb.group({
      Code: [null, Validators.required],
      Description: [null, Validators.required],
      Functions: this.fb.array([], Validators.required),
      ReviewComment: this.fb.array([], Validators.required),
    });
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

  onDescriptionSelected(item: DictTerm): void {
    if (!item?.OID) {
      return;
    }
    this.isDescriptionSelected = true;
    this.hcmApiService.hCMCmtTemplDefnGet(item.OID).subscribe((response: CommentTemplate) => {
      this.patchFormFromResponse(response);
    });
  }

  /** save runs the duplicate code check and, if the code is unique, persists the template */
  save(): void {
    if (!this.theForm.valid) {
      this.theForm.markAllAsTouched();
      return;
    }
    const description = this.theForm.get('Description').value as DictTerm;
    const code = this.theForm.get('Code').value as string;

    this.hcmApiService
        .codeCheckDuplicate(Dictionary.HCMCommentsTemplates531, code, description?.OID)
        .subscribe({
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
    const description = this.theForm.get('Description').value as DictTerm;
    const request: CommentTemplate = {
      OID: description?.OID,
      Name: description?.Name,
      Code: this.theForm.get('Code').value,
      Functions: this.functionsFormArray.controls
        .filter((fn) => hasValue(fn))
        .map((fn) => ({ CTFunction: fn.get('Function').value })),
      Prompts: this.reviewCommentFormArray.controls
        .filter((prompt) => hasValue(prompt))
        .map((prompt) => ({ Comments: prompt.get('Comments').value, Lines: prompt.get('Lines').value })),
    };

    this.hcmApiService.hCMCmtTemplDefnSet(request).subscribe({
      next: () => this.toastService.successToast(),
      error: (err) => this.toastService.ErrorToast('Save failed', err?.message ?? 'An error occurred'),
    });
  }

  private patchFormFromResponse(response: CommentTemplate): void {
    this.theForm.patchValue({
      Code: response?.Code,
    });

    this.functionsFormArray.clear();
    (response?.Functions ?? []).forEach((fn) => {
      this.functionsFormArray.push(this.fb.group({ Function: [fn?.CTFunction ?? { OID: 0, Name: '', Code: '' }] }));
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
