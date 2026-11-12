// NOTE: a shared replacement now exists at src/cm-core/layout/form-footer (cm-form-footer). This copy is
// intentionally left in place; it will be migrated separately. Do not copy this file into a new module.

import { CUSTOM_ELEMENTS_SCHEMA, Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-app-footer',
  standalone: true,
  imports: [CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './footer.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './footer.component.scss',
})
export class FooterComponent {
  @Input() isInquiry: boolean;
  @Input() disabledStatus: boolean = false;

  @Output() concurrentSaveCallback = new EventEmitter<Boolean>();

  @Output() cancelCallback = new EventEmitter();

  public concurrentReviewSave(action: boolean) {
    this.concurrentSaveCallback.emit(action);
  }

  public cancelForm() {
    this.cancelCallback.emit();
  }
}
