import { Component } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';

/**
 * Blood Bank — Component Criteria (read-only modal).
 *
 * Shows the transfusion criteria text configured for a blood component. Opened from the Components
 * grid row action; the parent resolves the text via `QMService.getBloodComponentCriteria(componentOID)`
 * and passes it through `initialState`. Kept local to the Blood Bank feature.
 *
 * Legacy note (Blood.vb:602-603): the criteria button stays available even in inquiry mode, so this
 * modal is NOT gated by isInquiry.
 */
@Component({
  standalone: false,
  selector: 'cm-app-blood-bank-component-criteria',
  templateUrl: './component-criteria.component.html',
  styleUrls: ['./component-criteria.component.scss'],
})
export class ComponentCriteriaComponent {
  /** Component name shown in the modal heading (from the selected grid row). */
  public componentName = '';
  /** Criteria text resolved server-side; may be empty. */
  public criteriaText = '';

  constructor(public bsModalRef: BsModalRef) {}

  public close(): void {
    this.bsModalRef.hide();
  }
}
