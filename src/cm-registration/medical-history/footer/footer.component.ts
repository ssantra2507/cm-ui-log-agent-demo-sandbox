import { CUSTOM_ELEMENTS_SCHEMA, Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { FooterTestIds } from './footer.testids';

/** Medical History footer strip (Exception A shell).
 *  Button order is Cancel -> Save -> Save & close, collapsing to a single Close in inquiry mode -
 *  same contract as `src/cm-case-management/avoidable-denied/footer/footer.component.html`.
 *  A local copy keeps `cm-registration` free of a `cm-case-management` dependency; the selector is
 *  scoped by the standalone import, so it never collides with the HCM one.
 */
@Component({
  selector: 'cm-mh-footer',
  standalone: true,
  imports: [CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './footer.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './footer.component.scss',
})
export class MedicalHistoryFooterComponent {
  readonly testIds: Readonly<Record<string, string>> = FooterTestIds;


  /** Inquiry (PMHI) mode - hides Save / Save & close and shows Close. */
  @Input() isInquiry: boolean;

  /** Disables the save buttons while a save is in flight. */
  @Input() disabledStatus: boolean = false;

  /** CPT/AMA copyright notice HTML - shown for PMHE only (divergence row 14). */
  @Input() cptCopyright: string;

  /** Emits true for Save & close, false for Save. */
  @Output() saveCallback = new EventEmitter<boolean>();

  /** Emits on Cancel / Close. */
  @Output() cancelCallback = new EventEmitter();

  /** Raises the save request.
   * @param action true when the user pressed Save & close
   */
  public saveForm(action: boolean) {
    this.saveCallback.emit(action);
  }

  /** Raises the cancel request. */
  public cancelForm() {
    this.cancelCallback.emit();
  }
}
