import { CUSTOM_ELEMENTS_SCHEMA, Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { FooterTestIds } from './footer.testids';

/** Emergency Room bottom button bar: Cancel / Save / Save & close (Close in inquiry mode).
 * Mirrors the Observation footer shell. */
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
  readonly testIds: Readonly<Record<string, string>> = FooterTestIds;


  @Input() isInquiry: boolean;
  @Input() disabledStatus: boolean = false;

  @Output() saveCallback = new EventEmitter<boolean>();

  @Output() cancelCallback = new EventEmitter();

  public saveForm(action: boolean) {
    this.saveCallback.emit(action);
  }

  public cancelForm() {
    this.cancelCallback.emit();
  }
}
