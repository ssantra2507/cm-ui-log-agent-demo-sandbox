import { ChangeDetectionStrategy, Component } from '@angular/core';

import { CriteriaCell } from './criteria-cell';

/** Read-only cell: a Literal/Space/HTMLCode heading (no response at all) or a grid-backed criterion the
 *  grid has no inline editor for, shown so its value stays visible and round-trips untouched. */
@Component({
  standalone: true,
  selector: 'cm-criteria-static',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (cell.text) {
      <span class="text-muted" [title]="cell.text">{{ cell.text }}</span>
    } @else {
      <span>&nbsp;</span>
    }
  `,
})
export class CriteriaStaticComponent extends CriteriaCell {}
