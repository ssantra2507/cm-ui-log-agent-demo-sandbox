import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableModule } from 'primeng/table';
import { MicrobiologyResults } from 'projects/cm-midas-api';

@Component({
  standalone: true,
  selector: 'cm-micro-responses-tab',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, TableModule],
  templateUrl: './responses-tab.component.html',
  styleUrls: ['./responses-tab.component.scss'],
})
export class ResponsesTabComponent {
  theModel = input<MicrobiologyResults>();

  responses = computed(() => this.theModel()?.Response || []);
}
