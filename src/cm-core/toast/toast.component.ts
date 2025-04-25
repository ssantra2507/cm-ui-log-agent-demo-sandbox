import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  Input,
  ViewChild,
} from '@angular/core';
import { ToastConfig } from '@symplr-ux/alloy-components';

@Component({
  selector: 'cm-app-toast',
  standalone: true,
  imports: [],
  templateUrl: './toast.component.html',
  styleUrl: './toast.component.scss',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastComponent implements AfterViewInit {
  constructor() {}
  @Input() toastyValue: ToastConfig;
  ngAfterViewInit(): void {
    this.openToast(this.toastyValue);
  }

  // eslint-disable-next-line no-undef
  @ViewChild('ethan') toas: ElementRef<HTMLSymplToastElement>;

  openToast(toasts: ToastConfig) {
    this.toas.nativeElement.position = 'top-right';
    this.toas.nativeElement.show(toasts);
  }
}
