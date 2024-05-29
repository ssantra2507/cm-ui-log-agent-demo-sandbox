import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component, EventEmitter, Input, Output } from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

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

  @Output() concurrentSaveCallabck = new EventEmitter<Boolean>();

  @Output() cancelCallabck = new EventEmitter();

  public concurrentReviewSave(action: boolean) {
    this.concurrentSaveCallabck.emit(action);
  }

  public cancelForm() {
    this.cancelCallabck.emit();
  }
}
