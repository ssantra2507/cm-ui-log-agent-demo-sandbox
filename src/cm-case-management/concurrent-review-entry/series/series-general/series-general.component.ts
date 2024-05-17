import { Component, Input } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { isIOSDevice } from 'src/cm-core/classes/utilities';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-app-series-general',
  standalone: true,
  imports: [CmCoreModule, TooltipModule],
  templateUrl: './series-general.component.html',
  styleUrl: './series-general.component.scss',
})
export class SeriesGeneralComponent {
  @Input() theForm: FormGroup;
  @Input() multiSelect;
  @Input() isInquiry: boolean;
  public isTabDevice: boolean;
  public tooltipVar: boolean;
  constructor() {
    this.isTabDevice = isIOSDevice();
  }
}
