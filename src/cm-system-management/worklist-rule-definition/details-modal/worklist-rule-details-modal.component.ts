import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, DestroyRef, inject, OnInit, signal, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, UntypedFormGroup } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { Observable, of } from 'rxjs';
import { take } from 'rxjs/operators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';
import { MAX_LENGTH } from '../models/worklist-rule-definition.constants';
import { WorklistRuleDetailsModalTestIds } from './worklist-rule-details-modal.testids';

@Component({
  selector: 'cm-app-worklist-rule-details-modal',
  standalone: true,
  templateUrl: './worklist-rule-details-modal.component.html',
  styleUrl: './worklist-rule-details-modal.component.scss',
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, SelectFirstInvalidDirective],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class WorklistRuleDetailsModalComponent implements OnInit {
  /** Test IDs for e2e testing */
  public readonly testIds = WorklistRuleDetailsModalTestIds;
  protected readonly maxLength = MAX_LENGTH;

  form = new UntypedFormGroup({});
  typeLabel = '';
  showTitle = false;
  readOnly = false;
  errorFor: (name: string, label: string) => string = () => '';
  nameBlur: () => void = () => undefined;
  save: () => Observable<boolean> = () => of(true);

  saved = false;

  protected readonly saving = signal(false);
  protected readonly selectInvalidField = signal(true);
  protected readonly typeDisplay = new FormControl<string>({ value: '', disabled: true });
  private readonly bsModalRef = inject(BsModalRef);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    this.typeDisplay.setValue(this.typeLabel);
  }

  protected get canSave(): boolean {
    return !this.readOnly && !this.saving() && !!`${this.form.get('Name')?.value ?? ''}`.trim();
  }

  protected onSave(): void {
    if (!this.canSave) {
      return;
    }
    this.saving.set(true);
    this.save()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe((ok) => {
        this.saving.set(false);
        if (ok) {
          this.saved = true;
          this.bsModalRef.hide();
        } else {
          this.selectInvalidField.set(true);
        }
      });
  }

  protected close(): void {
    this.bsModalRef.hide();
  }
}
