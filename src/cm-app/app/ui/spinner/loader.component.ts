import { Component, CUSTOM_ELEMENTS_SCHEMA, Input } from '@angular/core';
import { SymplSpinner } from '@symplr-ux/alloy-ng';
@Component({
  selector: 'app-loader',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './loader.component.html',
  styleUrl: './loader.component.scss',
  standalone: true,
})
export class LoaderComponent {
  /** Show/hide overlay */
  @Input() open;
  /** Progress 0–100 (optional) */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private _progress: any = '';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  @Input() set progress(v: any | null) {
    const n = typeof v === 'number' ? Math.max(0, Math.min(100, Math.round(v))) : '';
    this._progress = n + '%';
  }
  /* eslint-disable @typescript-eslint/no-unsafe-return */

  get progress() {
    return this._progress;
  }

  /** Title (right side) */
  @Input() title = 'Compiling report';

  /** Subtitle (right side) */
  @Input() subtitle = 'This may take some time. Please wait a while.';
}
