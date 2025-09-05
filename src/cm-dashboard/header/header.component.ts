import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component, EventEmitter, Output } from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { HelpService } from 'src/cm-help/service/help.service';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { AuthenticationService } from 'src/cm-services/public-api';
@Component({
  selector: 'cm-app-header',
  standalone: true,
  imports: [CommonModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
})
export class HeaderComponent extends CleanUpComponent {
  @Output() toggleSidebarEvent = new EventEmitter();
  items = [
    {
      key: '1',
      text: 'Dashboards',
      icon: 'si-database',
    },
  ];

  constructor(protected helpService: HelpService, protected authenticationService: AuthenticationService) {
    super();
  }

  /** Loads Help Documentation */
  public loadHelpDocument(): void {
    this.helpService?.loadHelpDocument('HCMDischargePlanning_HCMDischPlanning');
  }

  public emitSidebarChange() {
    this.toggleSidebarEvent.emit();
  }
}
