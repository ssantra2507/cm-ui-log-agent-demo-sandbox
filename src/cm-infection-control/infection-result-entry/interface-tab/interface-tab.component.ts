import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MicrobiologyResults } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  standalone: true,
  selector: 'cm-micro-interface-tab',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, CmCoreModule],
  templateUrl: './interface-tab.component.html',
  styleUrls: ['./interface-tab.component.scss'],
})
export class InterfaceTabComponent {
  theModel = input<MicrobiologyResults>();
}
