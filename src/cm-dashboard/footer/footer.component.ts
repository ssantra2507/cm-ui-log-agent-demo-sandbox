// NOTE: a shared replacement now exists at src/cm-core/layout/form-footer (cm-form-footer). This copy is
// intentionally left in place; it will be migrated separately. Do not copy this file into a new module.

import { CUSTOM_ELEMENTS_SCHEMA, Component, EventEmitter, Output, ChangeDetectionStrategy } from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DashboardService } from 'src/cm-services/app/dashboard.service';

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
  @Output() saveCallback = new EventEmitter<Boolean>();

  @Output() cancelCallback = new EventEmitter();

  /**
   * Creates an instance of FooterComponent.
   * @param dasboardService is the Dashboard service
   */
  constructor(public dashboardService: DashboardService) {}

  public saveForm(action: boolean) {
    this.saveCallback.emit(action);
  }

  public cancelForm() {
    this.cancelCallback.emit();
  }
}
