import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-loader',
  templateUrl: './loader.component.html',
  styleUrl: './loader.component.scss',
  standalone: true,
})
export class LoaderComponent {
  /** Show/hide overlay */
  @Input() open;
  
  /** Progress 0–100 (optional) */
  private _progress:any = '';
  @Input() set progress(v: any | null) {
    const n = typeof v === 'number' ? Math.max(0, Math.min(100, Math.round(v))) : '';
    this._progress = n+'%';
  }
  get progress() { return this._progress; }

  /** Title (right side) */
  @Input() title = 'Compiling report';

  /** Subtitle (right side) */
  @Input() subtitle = 'This may take some time. Please wait a while.';
}
