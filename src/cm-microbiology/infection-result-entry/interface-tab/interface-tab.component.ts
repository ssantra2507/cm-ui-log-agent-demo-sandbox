import { ChangeDetectionStrategy, Component, effect, inject, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MicrobiologyResults } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MicroInterfaceTabTestIds } from './interface-tab.testids';

@Component({
  standalone: true,
  selector: 'cm-micro-interface-tab',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, CmCoreModule, ReactiveFormsModule],
  templateUrl: './interface-tab.component.html',
  styleUrls: ['./interface-tab.component.scss'],
})
export class InterfaceTabComponent {
  /** Test IDs for e2e testing */
  public readonly testIds = MicroInterfaceTabTestIds;

  private readonly fb = inject(FormBuilder);

  theModel = input<MicrobiologyResults>();
  interfaceForm: FormGroup = this.fb.group({
    InterfaceTransaction: [''],
  });

  constructor() {
    // Update form when model changes
    effect(() => {
      const model = this.theModel();
      if (model) {
        this.interfaceForm.patchValue({
          InterfaceTransaction: model.InterfaceTransaction || '',
        });
      }
    });
  }
}
