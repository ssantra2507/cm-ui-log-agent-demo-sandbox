import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

/**
 * **Values for `<variable>`** — the free-text (FTX) counterpart to `DictlookupSelectValueComponent`: a crosstab
 * variable with `DictionaryNumber` 0 has no dictionary to look up, so "Select values" opens this one-shot
 * free-text entry modal instead, matching the direct-popup pattern used for dictionary-type variables (no
 * intermediate docked "Values for <x>" sub-panel).
 */
@Component({
  selector: 'cm-crosstab-free-text-modal',
  standalone: true,
  templateUrl: './crosstab-free-text-modal.component.html',
  styleUrls: ['./crosstab-free-text-modal.component.scss'],
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class CrosstabFreeTextModalComponent implements OnInit {
  // initialState
  public variableName = '';
  public initialValues: string[] = [];
  public maxLength = 40;
  public isInquiry = false;

  /** Set on Done; null when closed any other way (X button). */
  public result: string[] | null = null;

  protected values: string[] = [];
  protected errorMessage = '';
  protected readonly inputControl: FormControl<string | null>;

  private readonly cv = new CMValidators();

  constructor(public modalRef: BsModalRef) {
    this.inputControl = new FormControl('', [this.cv.noInvalidCacheCharacters()]);
  }

  ngOnInit(): void {
    this.values = [...this.initialValues];
    this.inputControl.setValue('', { emitEvent: false });
    if (this.isInquiry) {
      this.inputControl.disable({ emitEvent: false });
    }
  }

  protected addValue(): void {
    if (this.isInquiry) {
      return;
    }
    const value = `${this.inputControl.value ?? ''}`.trim();
    if (!value) {
      return;
    }
    if (this.inputControl.hasError('invalidCacheCharacters')) {
      return;
    }
    if (value.length > this.maxLength) {
      this.errorMessage = `Cannot exceed ${this.maxLength} characters.`;
      return;
    }
    if (this.values.some((existing) => existing.toLowerCase() === value.toLowerCase())) {
      this.errorMessage = 'Duplicate entries found';
      return;
    }
    this.values = [...this.values, value];
    this.errorMessage = '';
    this.inputControl.setValue('');
  }

  protected removeValue(index: number): void {
    if (this.isInquiry) {
      return;
    }
    this.values = this.values.filter((_, i) => i !== index);
  }

  protected close(): void {
    this.result = null;
    this.modalRef.hide();
  }

  protected save(): void {
    this.result = this.values;
    this.modalRef.hide();
  }
}
