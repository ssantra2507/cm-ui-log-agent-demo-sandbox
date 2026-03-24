import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { trackByFn } from 'src/cm-core/classes/utilities';
import { EncounterModel } from '../../classes/encounter-model';

/** component declarator for cm-encounter-history */
@Component({
  standalone: false,
  selector: 'cm-encounter-history',
  templateUrl: './history.component.html',
  styleUrls: ['./history.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
/** History Component declaration */
export class HistoryComponent {
  /** theData is the data object for the Encounter.  This is different than most form component tabs as that everything
   * on this history is readonly and not in a table, so all we need to do is display the data in grids.  As such, the form is not required.
   */
  @Input() theData: EncounterModel;
  public trackByFn = trackByFn;

  /** History constructor */
  constructor() {}

  /** simple callback to make sure to return null if something isn't found */
  get(field: string) {
    if (this.theData) {
      if (this.theData[field]) {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-return
        return this.theData[field];
      }
    }
    return null;
  }
}
