import { CUSTOM_ELEMENTS_SCHEMA, Component } from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-app-general-tab',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CmCoreModule],
  templateUrl: './general-tab.component.html',
  styleUrl: './general-tab.component.scss',
})
export class GeneralTabComponent {}
