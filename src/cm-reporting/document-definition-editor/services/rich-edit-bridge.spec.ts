/// <reference types="jasmine" />
import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { EnvironmentService } from 'src/cm-services/core/environment.service';
import { RichEditBridge, RTD_VERSION } from './rich-edit-bridge';

describe('RichEditBridge', () => {
  const ORIGIN = 'http://viewer.test';
  let bridge: RichEditBridge;
  let docViewerUrl: string;
  let postMessage: jasmine.Spy;
  let frame: HTMLIFrameElement;

  const send = (data: unknown, source: unknown = frame.contentWindow, origin = ORIGIN): void => {
    const event = new MessageEvent('message', { data, origin });
    Object.defineProperty(event, 'source', { value: source });
    window.dispatchEvent(event);
  };

  const makeReady = (): void => {
    bridge.attach(frame);
    send({ type: 'rtd:ready', v: 1 });
  };

  beforeEach(() => {
    docViewerUrl = `${ORIGIN}/docviewer`;
    postMessage = jasmine.createSpy('postMessage');
    frame = { contentWindow: { postMessage } } as unknown as HTMLIFrameElement;
    TestBed.configureTestingModule({
      providers: [
        RichEditBridge,
        { provide: EnvironmentService, useValue: { get DocViewerURL() { return docViewerUrl; } } },
      ],
    });
    bridge = TestBed.inject(RichEditBridge);
  });

  describe('INITIAL STATE', () => {
    it('starts not ready, unprotected and with zero changes', () => {
      expect(bridge.ready()).toBeFalse();
      expect(bridge.isProtected()).toBeFalse();
      expect(bridge.changes()).toBe(0);
    });

    it('exposes the contract version', () => {
      expect(RTD_VERSION).toBe(1);
    });
  });

  describe('pageUrl / targetOrigin', () => {
    it('appends mode=definition to the viewer URL', () => {
      expect(bridge.pageUrl).toBe(`${ORIGIN}/docviewer?mode=definition`);
    });

    it('returns the origin of the viewer URL', () => {
      expect(bridge.targetOrigin).toBe(ORIGIN);
    });

    it('resolves a relative URL against the current location', () => {
      docViewerUrl = '/docviewer';
      expect(bridge.targetOrigin).toBe(window.location.origin);
    });

    it('returns empty string when the URL is invalid', () => {
      docViewerUrl = 'http://[bad';
      expect(bridge.targetOrigin).toBe('');
    });
  });

  describe('attach / detach / hello', () => {
    it('attach resets ready', () => {
      makeReady();
      expect(bridge.ready()).toBeTrue();
      bridge.attach(frame);
      expect(bridge.ready()).toBeFalse();
    });

    it('hello posts rtd:hello to the target origin', () => {
      bridge.attach(frame);
      bridge.hello();
      expect(postMessage).toHaveBeenCalledWith({ type: 'rtd:hello', v: RTD_VERSION }, ORIGIN);
    });

    it('hello is a no-op without a frame', () => {
      bridge.hello();
      expect(postMessage).not.toHaveBeenCalled();
    });

    it('hello is a no-op when the frame has no contentWindow', () => {
      bridge.attach({ contentWindow: null } as unknown as HTMLIFrameElement);
      expect(() => bridge.hello()).not.toThrow();
    });

    it('detach clears the frame and ready', async () => {
      makeReady();
      bridge.detach();
      expect(bridge.ready()).toBeFalse();
      await expectAsync(bridge.request('rtd:getBody')).toBeRejectedWithError('The document editor is not ready.');
    });
  });

  describe('request', () => {
    it('rejects when no frame is attached', async () => {
      await expectAsync(bridge.request('rtd:x')).toBeRejectedWithError('The document editor is not ready.');
    });

    it('rejects when the frame has no contentWindow', async () => {
      bridge.attach({ contentWindow: null } as unknown as HTMLIFrameElement);
      await expectAsync(bridge.request('rtd:x')).toBeRejectedWithError('The document editor is not ready.');
    });

    it('rejects before rtd:ready arrives', async () => {
      bridge.attach(frame);
      await expectAsync(bridge.request('rtd:x')).toBeRejectedWithError('The document editor is not ready.');
      expect(postMessage).not.toHaveBeenCalled();
    });

    it('posts type, version, requestId and payload to the target origin', () => {
      makeReady();
      void bridge.request('rtd:load', { docxBase64: 'abc' }).catch(() => undefined);
      const [message, origin] = postMessage.calls.mostRecent().args;
      expect(origin).toBe(ORIGIN);
      expect(message.type).toBe('rtd:load');
      expect(message.v).toBe(RTD_VERSION);
      expect(message.docxBase64).toBe('abc');
      expect(typeof message.requestId).toBe('string');
    });

    it('resolves with the reply matching the requestId', async () => {
      makeReady();
      const promise = bridge.request('rtd:save');
      const { requestId } = postMessage.calls.mostRecent().args[0];
      send({ type: 'rtd:saved', v: 1, requestId, docxBase64: 'xyz' });
      const reply = await promise;
      expect(reply.type).toBe('rtd:saved');
      expect(reply.docxBase64).toBe('xyz');
    });

    it('rejects with the page message on rtd:error', async () => {
      makeReady();
      const promise = bridge.request('rtd:save');
      const { requestId } = postMessage.calls.mostRecent().args[0];
      send({ type: 'rtd:error', v: 1, requestId, message: 'boom' });
      await expectAsync(promise).toBeRejectedWithError('boom');
    });

    it('rejects with a default message on rtd:error without text', async () => {
      makeReady();
      const promise = bridge.request('rtd:save');
      const { requestId } = postMessage.calls.mostRecent().args[0];
      send({ type: 'rtd:error', v: 1, requestId });
      await expectAsync(promise).toBeRejectedWithError('The document editor reported an error.');
    });

    it('rejects with a timeout error after timeoutMs', fakeAsync(() => {
      makeReady();
      let error: Error | undefined;
      bridge.request('rtd:save', {}, 500).catch((e) => (error = e));
      tick(499);
      expect(error).toBeUndefined();
      tick(1);
      expect(error?.message).toBe('rtd:save timed out');
    }));

    it('uses a 15000 ms default timeout', fakeAsync(() => {
      makeReady();
      let error: Error | undefined;
      bridge.request('rtd:save').catch((e) => (error = e));
      tick(14999);
      expect(error).toBeUndefined();
      tick(1);
      expect(error?.message).toBe('rtd:save timed out');
    }));

    it('ignores a reply that arrives after the timeout', fakeAsync(() => {
      makeReady();
      bridge.request('rtd:save', {}, 10).catch(() => undefined);
      const { requestId } = postMessage.calls.mostRecent().args[0];
      tick(10);
      expect(() => send({ type: 'rtd:saved', v: 1, requestId })).not.toThrow();
    }));

    it('falls back to a generated id when crypto.randomUUID is unavailable', () => {
      makeReady();
      const original = window.crypto.randomUUID;
      Object.defineProperty(window.crypto, 'randomUUID', { value: undefined, configurable: true });
      try {
        void bridge.request('rtd:x').catch(() => undefined);
        const { requestId } = postMessage.calls.mostRecent().args[0];
        expect(requestId).toMatch(/^\d+-[a-z0-9]*$/);
      } finally {
        Object.defineProperty(window.crypto, 'randomUUID', { value: original, configurable: true });
      }
    });
  });

  describe('onMessage filtering', () => {
    it('ignores messages when no frame is attached', () => {
      send({ type: 'rtd:ready', v: 1 }, null);
      expect(bridge.ready()).toBeFalse();
    });

    it('ignores messages from another source', () => {
      bridge.attach(frame);
      send({ type: 'rtd:ready', v: 1 }, {});
      expect(bridge.ready()).toBeFalse();
    });

    it('ignores messages from another origin', () => {
      bridge.attach(frame);
      send({ type: 'rtd:ready', v: 1 }, frame.contentWindow, 'http://evil.test');
      expect(bridge.ready()).toBeFalse();
    });

    it('ignores null data and non-rtd types', () => {
      bridge.attach(frame);
      send(null);
      send({ type: 'other:ready' });
      send({ type: 42 });
      expect(bridge.ready()).toBeFalse();
    });

    it('rtd:ready sets ready', () => {
      bridge.attach(frame);
      send({ type: 'rtd:ready', v: 1 });
      expect(bridge.ready()).toBeTrue();
    });

    it('rtd:changed bumps changes on each message', () => {
      bridge.attach(frame);
      send({ type: 'rtd:changed', v: 1 });
      send({ type: 'rtd:changed', v: 1 });
      expect(bridge.changes()).toBe(2);
    });

    it('records isProtected from a boolean reply', () => {
      bridge.attach(frame);
      send({ type: 'rtd:protection', v: 1, isProtected: true });
      expect(bridge.isProtected()).toBeTrue();
      send({ type: 'rtd:protection', v: 1, isProtected: false });
      expect(bridge.isProtected()).toBeFalse();
    });

    it('leaves isProtected unchanged when the flag is not boolean', () => {
      bridge.attach(frame);
      send({ type: 'rtd:protection', v: 1, isProtected: true });
      send({ type: 'rtd:opened', v: 1, isProtected: 'no' });
      expect(bridge.isProtected()).toBeTrue();
    });

    it('ignores replies with no requestId or an unknown requestId', () => {
      makeReady();
      expect(() => {
        send({ type: 'rtd:saved', v: 1 });
        send({ type: 'rtd:saved', v: 1, requestId: 'unknown' });
      }).not.toThrow();
    });
  });

  describe('destroy', () => {
    it('stops listening after the injector is destroyed', () => {
      bridge.attach(frame);
      TestBed.resetTestingModule();
      send({ type: 'rtd:ready', v: 1 });
      expect(bridge.ready()).toBeFalse();
    });

    it('clears pending timers on destroy', fakeAsync(() => {
      makeReady();
      let settled = false;
      bridge.request('rtd:save', {}, 100).then(
        () => (settled = true),
        () => (settled = true)
      );
      TestBed.resetTestingModule();
      tick(200);
      expect(settled).toBeFalse();
    }));
  });
});
