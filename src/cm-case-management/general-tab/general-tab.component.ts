import { CUSTOM_ELEMENTS_SCHEMA, Component, Input } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { HCMConcurrentReview } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-app-general-tab',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CmCoreModule],
  templateUrl: './general-tab.component.html',
  styleUrl: './general-tab.component.scss',
})
export class GeneralTabComponent {
  @Input() generalForm: FormGroup;
  @Input() theData: HCMConcurrentReview;
  @Input() isInquiry: boolean;
}
