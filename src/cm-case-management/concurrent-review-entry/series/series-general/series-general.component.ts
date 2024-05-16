import { Component, Input } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-app-series-general',
  standalone: true,
  imports: [CmCoreModule],
  templateUrl: './series-general.component.html',
  styleUrl: './series-general.component.scss',
})
export class SeriesGeneralComponent {
  @Input() theForm: FormGroup;
  @Input() multiSelect;
  @Input() isInquiry: boolean;
}
