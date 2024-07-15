import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component, EventEmitter, Input, Output } from '@angular/core';
import { CmCoreModule } from 'src/app/cm-core/cm-core.module';

@Component({
  selector: 'cm-app-footer',
  standalone: true,
  imports: [CommonModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './footer.component.html',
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
