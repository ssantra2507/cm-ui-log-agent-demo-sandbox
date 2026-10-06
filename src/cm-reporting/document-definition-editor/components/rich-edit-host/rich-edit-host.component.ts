import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  effect,
  ElementRef,
  inject,
  OnDestroy,
  output,
  viewChild,
} from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { RichEditBridge } from '../../services/rich-edit-bridge';

/** `data-testid` constants. */
export const RichEditHostTestIds = {
  host: 'dde-rich-edit-host',
  frame: 'dde-rich-edit-frame',
} as const;

/** The DocViewer iframe in definition mode (spec §9.12, U-1); every call goes through the host-provided `RichEditBridge`. */
@Component({
  selector: 'cm-app-dde-rich-edit-host',
  changeDetection: ChangeDetectionStrategy.OnPush,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <div class="rich-edit-host" [attr.data-testid]="testIds.host">
      <iframe
        #frame
        class="rich-edit-frame"
        title="Document editor"
        [src]="frameSource"
        [attr.data-testid]="testIds.frame"
        (load)="onFrameLoad()"
      ></iframe>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
        height: 100%;
      }
      .rich-edit-host {
        height: 100%;
        min-height: 30rem;
      }
      .rich-edit-frame {
        width: 100%;
        height: 100%;
        min-height: 30rem;
        border: 0;
        display: block;
      }
    `,
  ],
})
export class RichEditHostComponent implements AfterViewInit, OnDestroy {
  private readonly bridge = inject(RichEditBridge);
  private readonly sanitizer = inject(DomSanitizer);

  readonly testIds = RichEditHostTestIds;
  readonly frame = viewChild.required<ElementRef<HTMLIFrameElement>>('frame');
  /** Fires each time the page reports `rtd:ready`. */
  readonly ready = output<void>();

  readonly frameSource: SafeResourceUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.bridge.pageUrl);

  constructor() {
    effect(() => {
      if (this.bridge.ready()) {
        this.ready.emit();
      }
    });
  }

  ngAfterViewInit(): void {
    this.bridge.attach(this.frame().nativeElement);
  }

  onFrameLoad(): void {
    this.bridge.hello();
  }

  ngOnDestroy(): void {
    this.bridge.detach();
  }
}
