import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, DestroyRef, inject, OnInit, signal, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, UntypedFormGroup } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { Observable, of } from 'rxjs';
import { take } from 'rxjs/operators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';

import { IndicatorDetailsModalTestIds } from './indicator-details-modal.testids';

@Component({
  selector: 'cm-indicator-details-modal',
  standalone: true,
  templateUrl: './indicator-details-modal.component.html',
  styleUrl: './indicator-details-modal.component.scss',
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, SelectFirstInvalidDirective],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class IndicatorDetailsModalComponent implements OnInit {
  /** Test IDs for e2e testing */
  public readonly testIds = IndicatorDetailsModalTestIds;

  form = new UntypedFormGroup({});
  typeLabel = '';
  readOnly = false;
  errorFor: (name: string, label: string) => string = () => '';
  /** Name leave-check: a duplicate is flagged inline; the Yes/No prompt waits for OK. */
  nameBlur: () => void = () => undefined;
  save: () => Observable<boolean> = () => of(true);

  saved = false;

  protected readonly saving = signal(false);
  protected readonly selectInvalidField = signal(true);
  protected readonly typeDisplay = new FormControl<string>('');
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
