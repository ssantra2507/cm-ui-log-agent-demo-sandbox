import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { EnvironmentService } from 'src/cm-services/core/environment.service';

/** Bridge contract version (spec §2.3). */
export const RTD_VERSION = 1;

/** A header/footer or main sub-document location reported by `rtd:found`. */
export interface MergeFieldHit {
  subDocument: string;
  count: number;
  excerpt: string;
  index: number;
}

/** Replies the page sends back (`rtd:*`). */
export interface RtdReply {
  type: string;
  v: number;
  requestId?: string;
  message?: string;
  docxBase64?: string;
  dirty?: boolean;
  isProtected?: boolean;
  /** `rtd:protectionPassword`: the password matches / the body carries a hash the page can check. */
  valid?: boolean;
  verifiable?: boolean;
  reason?: string;
  hits?: MergeFieldHit[];
  inHeaderFooter?: boolean;
}

/** Typed `rtd:*` client over the DocViewer iframe — origin- and source-checked, every request times out with a REJECT. */
@Injectable()
export class RichEditBridge {
  private readonly environmentService = inject(EnvironmentService);
  private frame?: HTMLIFrameElement;
  private readonly pending = new Map<string, { resolve: (m: RtdReply) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> }>();

  readonly ready = signal(false);
  /** Last protection state the page reported (`rtd:opened` / `rtd:protection`). */
  readonly isProtected = signal(false);
  /** Bumped on every unsolicited `rtd:changed` (the body was edited in the page). */
  readonly changes = signal(0);

  constructor() {
    const onMessage = (event: MessageEvent): void => this.onMessage(event);
    window.addEventListener('message', onMessage);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('message', onMessage);
      this.pending.forEach((p) => clearTimeout(p.timer));
      this.pending.clear();
    });
  }

  /** The DocViewer page URL for definition mode — no data in the query string (spec §4.4). */
  get pageUrl(): string {
    return `${this.environmentService.DocViewerURL}?mode=definition`;
  }

  /** The only origin this bridge posts to or accepts from. */
  get targetOrigin(): string {
    try {
      return new URL(this.environmentService.DocViewerURL, window.location.href).origin;
    } catch {
      return '';
    }
  }

  attach(frame: HTMLIFrameElement): void {
    this.frame = frame;
    this.ready.set(false);
  }

  /** Iframe `load` handshake: the page answers `rtd:hello` with `rtd:ready` (covers a ready posted before attach). */
  hello(): void {
    this.frame?.contentWindow?.postMessage({ type: 'rtd:hello', v: RTD_VERSION }, this.targetOrigin);
  }

  detach(): void {
    this.frame = undefined;
    this.ready.set(false);
  }

  /** Send one request and await its matching reply; a timeout rejects (never "resolve true", cf. document-viewer :1049-1055). */
  request<T extends RtdReply = RtdReply>(type: string, payload: object = {}, timeoutMs = 15000): Promise<T> {
    const target = this.frame?.contentWindow;
    if (!target || !this.ready()) {
      return Promise.reject(new Error('The document editor is not ready.'));
    }
    const requestId = this.newRequestId();
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(requestId);
        reject(new Error(`${type} timed out`));
      }, timeoutMs);
      this.pending.set(requestId, { resolve: resolve as (m: RtdReply) => void, reject, timer });
      target.postMessage({ type, v: RTD_VERSION, requestId, ...payload }, this.targetOrigin);
    });
  }

  private onMessage(event: MessageEvent): void {
    if (!this.frame || event.source !== this.frame.contentWindow || event.origin !== this.targetOrigin) {
      return;
    }
    const message = (event.data ?? {}) as RtdReply;
    if (typeof message.type !== 'string' || !message.type.startsWith('rtd:')) {
      return;
    }
    if (message.type === 'rtd:ready') {
      this.ready.set(true);
      return;
    }
    if (message.type === 'rtd:changed') {
      this.changes.update((n) => n + 1);
      return;
    }
    if (typeof message.isProtected === 'boolean') {
      this.isProtected.set(message.isProtected);
    }
    const pending = message.requestId ? this.pending.get(message.requestId) : undefined;
    if (!pending) {
      return;
    }
    clearTimeout(pending.timer);
    this.pending.delete(message.requestId);
    if (message.type === 'rtd:error') {
      pending.reject(new Error(message.message || 'The document editor reported an error.'));
    } else {
      pending.resolve(message);
    }
  }

  private newRequestId(): string {
    const cryptoApi = window.crypto as Crypto & { randomUUID?: () => string };
    return cryptoApi?.randomUUID ? cryptoApi.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}
