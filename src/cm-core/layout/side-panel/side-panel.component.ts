import { Component, CUSTOM_ELEMENTS_SCHEMA, input, output } from '@angular/core';

@Component({
  selector: 'cm-side-panel',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './side-panel.component.html',
  styleUrl: './side-panel.component.scss',
  host: {
    '[class.cm-side-panel--open]': 'open()',
    '[attr.inert]': 'open() ? null : true',

    '[attr.aria-hidden]': 'open() ? null : true',
  },
})
export class SidePanelComponent {
  readonly open = input<boolean>(false);
  readonly title = input.required<string>();
  readonly testId = input<string>('side-panel');
  readonly closed = output<void>();
}
