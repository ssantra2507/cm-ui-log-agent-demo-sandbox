import { ChangeDetectionStrategy, Component, effect, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MicrobiologyResults } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  standalone: true,
  selector: 'cm-micro-interface-tab',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, CmCoreModule, ReactiveFormsModule],
  templateUrl: './interface-tab.component.html',
  styleUrls: ['./interface-tab.component.scss'],
})
export class InterfaceTabComponent {
  theModel = input<MicrobiologyResults>();
  interfaceForm: FormGroup;

  constructor(private fb: FormBuilder) {
    this.interfaceForm = this.fb.group({
      InterfaceTransaction: [''],
    });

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
