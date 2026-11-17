import { CUSTOM_ELEMENTS_SCHEMA, Component, ChangeDetectionStrategy } from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { HelpService } from 'src/cm-help/service/help.service';
import { HeaderTestIds } from './header.testids';

/** Medical History title + tools bar (Exception A shell).
 *  Only Help is present: the design drops Document list / Generate documents / Print / Letter that
 *  `MedHxEntry.vb:727-733` carries (divergence row 15, still ⚠ CONFIRM).
 *  A form-specific header is the convention - `cm-app-header` hard-codes its own title and help key.
 */
@Component({
  selector: 'cm-mh-header',
  standalone: true,
  imports: [CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './header.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './header.component.scss',
})
export class MedicalHistoryHeaderComponent {
  readonly testIds: Readonly<Record<string, string>> = HeaderTestIds;


  /** Constructor for the current instance
   * @param helpService is the instance of the Help service
   */
  constructor(protected helpService: HelpService) {}

  /** Loads the Medical History help document.
   *  TODO CF-CONFIRM: the help document key is open question 10 on the engg-task - the legacy source
   *  does not name it. `PatientMedicalHistory_PatMedHx` follows the existing
   *  `<Area>_<Form>` convention (cf. `HCMAvoidableDeniedDays_HCMAvoidDenyDays`) and must be confirmed
   *  against the published help set before ship.
   */
  public loadHelpDocument(): void {
    this.helpService?.loadHelpDocument('PatientMedicalHistory_PatMedHx');
  }
}
