import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  ViewChild,
} from '@angular/core';
import { ToastConfig } from '@symplr-ux/alloy-components';
import { ClipboardService } from 'ngx-clipboard';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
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
  constructor(private toastService: ToastNotificationService, private clipboard: ClipboardService) {}
  ngAfterViewInit(): void {
    throw new Error('Method not implemented.');
  }
  /* eslint-disable @typescript-eslint/no-explicit-any */
  copyStatus: any;

  ngOnAfterViewInit() {
    this.toastService.ToastNotification.subscribe((resp) => {
      this.copyStatus = resp?.copiedText;
      if (resp) {
        let toasts: ToastConfig;
        toasts = {
          header: resp.header,
          secondaryText: resp.secondaryText,
          detailText: resp.detailedText,
          severity: resp.type,
          sticky: false,
          life: 3000,
        };
        this.openToast(toasts);
      }
    });
  }

  // eslint-disable-next-line no-undef
  @ViewChild('toastElement') toastyValue: ElementRef<HTMLSymplToastElement>;

  openToast(toasts: ToastConfig) {
    this.toastyValue.nativeElement.position = 'top-right';
    this.toastyValue?.nativeElement?.show(toasts);
  }
  copyErrorMessage() {
    if (this.copyStatus) {
      this.clipboard.copy(JSON.stringify(this.copyStatus));
    }
  }
}
