import { NgZone } from '@angular/core';
import { TestBed, fakeAsync, flushMicrotasks } from '@angular/core/testing';
import * as signalR from '@microsoft/signalr';

import { SignalRNotificationService } from './signalr-notification.service';

// ─── helpers ──────────────────────────────────────────────────────────────────

function makeMockHubConnection() {
  return {
    start:  jasmine.createSpy('start').and.returnValue(Promise.resolve()),
    stop:   jasmine.createSpy('stop').and.returnValue(Promise.resolve()),
    invoke: jasmine.createSpy('invoke').and.returnValue(Promise.resolve()),
    on:     jasmine.createSpy('on'),
    state:  signalR.HubConnectionState.Disconnected,
  };
}

function makeMockBuilder(mockHubConnection: ReturnType<typeof makeMockHubConnection>) {
  const builder: any = {
    withUrl:               jasmine.createSpy('withUrl').and.callFake(() => builder),
    withAutomaticReconnect: jasmine.createSpy('withAutomaticReconnect').and.callFake(() => builder),
    configureLogging:      jasmine.createSpy('configureLogging').and.callFake(() => builder),
    build:                 jasmine.createSpy('build').and.returnValue(mockHubConnection),
  };
  return builder;
}

// ─── describe ─────────────────────────────────────────────────────────────────

describe('SignalRNotificationService', () => {
  let service: SignalRNotificationService;
  let mockHubConnection: ReturnType<typeof makeMockHubConnection>;
  let mockBuilder: ReturnType<typeof makeMockBuilder>;
  beforeEach(() => {
    mockHubConnection = makeMockHubConnection();
    mockBuilder       = makeMockBuilder(mockHubConnection);

    // signalR.HubConnectionBuilder is non-configurable on the ES module namespace —
    // direct assignment and Object.defineProperty both throw.
    // Instead, spy on its prototype's withUrl (the first builder-chain method) and
    // delegate to mockBuilder. All subsequent chain calls then flow through mockBuilder.
    spyOn(signalR.HubConnectionBuilder.prototype, 'withUrl')
      .and.callFake((...args: any[]) => (mockBuilder.withUrl as jasmine.Spy)(...args));

    TestBed.configureTestingModule({});
    service = TestBed.inject(SignalRNotificationService);
  });

  // spyOn restores automatically after each spec — no afterEach needed

  // ─── INITIAL STATE ─────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('notifications$ should emit null on first subscription', (done) => {
      service.notifications$.subscribe((v) => {
        expect(v).toBeNull();
        done();
      });
    });
  });

  // ─── startConnection ───────────────────────────────────────────────────────

  describe('startConnection', () => {
    it('should call HubConnectionBuilder and configure the URL', () => {
      service.startConnection('https://hub.test', 'group1');
      expect(mockBuilder.withUrl).toHaveBeenCalledWith('https://hub.test');
    });

    it('should configure automatic reconnect', () => {
      service.startConnection('https://hub.test', 'group1');
      expect(mockBuilder.withAutomaticReconnect).toHaveBeenCalled();
    });

    it('should configure logging with Information level', () => {
      service.startConnection('https://hub.test', 'group1');
      expect(mockBuilder.configureLogging).toHaveBeenCalledWith(signalR.LogLevel.Information);
    });

    it('should call build() to create the hub connection', () => {
      service.startConnection('https://hub.test', 'group1');
      expect(mockBuilder.build).toHaveBeenCalled();
    });

    it('should call start() on the newly built hub connection', () => {
      service.startConnection('https://hub.test', 'group1');
      expect(mockHubConnection.start).toHaveBeenCalled();
    });

    it('should call joinGroup with the groupName after successful start', fakeAsync(() => {
      const joinGroupSpy = spyOn(service, 'joinGroup');
      service.startConnection('https://hub.test', 'myGroup');
      flushMicrotasks();
      expect(joinGroupSpy).toHaveBeenCalledWith('myGroup');
    }));

    it('should register the broadcastnotification listener after successful start', fakeAsync(() => {
      service.startConnection('https://hub.test', 'group1');
      flushMicrotasks();
      expect(mockHubConnection.on).toHaveBeenCalledWith('broadcastnotification', jasmine.any(Function));
    }));

    it('should log success message after successful start', fakeAsync(() => {
      spyOn(console, 'log');
      service.startConnection('https://hub.test', 'group1');
      flushMicrotasks();
      expect(console.log).toHaveBeenCalledWith('Connection started');
    }));

    it('should log error message when start() rejects', fakeAsync(() => {
      spyOn(console, 'log');
      const error = new Error('Connection refused');
      mockHubConnection.start.and.returnValue(Promise.reject(error));
      service.startConnection('https://hub.test', 'group1');
      flushMicrotasks();
      expect(console.log).toHaveBeenCalledWith('Error while starting connection: ' + error);
    }));

    it('should NOT call joinGroup or register listeners when start() rejects', fakeAsync(() => {
      mockHubConnection.start.and.returnValue(Promise.reject(new Error('fail')));
      const joinGroupSpy = spyOn(service, 'joinGroup');
      service.startConnection('https://hub.test', 'group1');
      flushMicrotasks();
      expect(joinGroupSpy).not.toHaveBeenCalled();
      expect(mockHubConnection.on).not.toHaveBeenCalled();
    }));
  });

  // ─── listenForNotifications (private — tested via startConnection) ─────────

  describe('listenForNotifications (via startConnection)', () => {
    it('should emit the notification on notifications$ when broadcastnotification fires', fakeAsync(() => {
      service.startConnection('https://hub.test', 'group1');
      flushMicrotasks();

      // Retrieve the registered callback
      const onArgs = mockHubConnection.on.calls.mostRecent().args;
      expect(onArgs[0]).toBe('broadcastnotification');
      const notifyCallback = onArgs[1] as Function;

      const mockNotification = { message: 'hello', type: 'info' } as any;
      notifyCallback(mockNotification);

      let emitted: any;
      service.notifications$.subscribe((v) => (emitted = v));
      expect(emitted).toBe(mockNotification);
    }));

    it('should update notifications$ with each new notification', fakeAsync(() => {
      service.startConnection('https://hub.test', 'group1');
      flushMicrotasks();

      const notifyCallback = mockHubConnection.on.calls.mostRecent().args[1] as Function;
      const notif1 = { message: 'first' } as any;
      const notif2 = { message: 'second' } as any;

      notifyCallback(notif1);
      notifyCallback(notif2);

      let emitted: any;
      service.notifications$.subscribe((v) => (emitted = v));
      expect(emitted).toBe(notif2);
    }));

    // SSE transport (EventSource) is not patched by zone.js, so the hub callback arrives outside the Angular zone;
    // subscribers must still run inside it or their view updates wait for an unrelated zone tick.
    it('should emit inside the Angular zone even when the hub callback fires outside it', fakeAsync(() => {
      // Assert against `ngZone.run` itself rather than `NgZone.isInAngularZone()`, which depends on the
      // NgZone flavour the TestBed environment provides (it is false under a noop/zoneless zone).
      const ngZone = TestBed.inject(NgZone);
      let insideRun = false;
      const runSpy = spyOn(ngZone, 'run').and.callFake(((fn: () => unknown) => {
        insideRun = true;
        try {
          return fn();
        } finally {
          insideRun = false;
        }
      }) as any);

      service.startConnection('https://hub.test', 'group1');
      flushMicrotasks();
      const notifyCallback = mockHubConnection.on.calls.mostRecent().args[1] as Function;

      let emittedInsideRun: boolean | undefined;
      service.notifications$.subscribe((v) => {
        if (v) emittedInsideRun = insideRun;
      });

      ngZone.runOutsideAngular(() => notifyCallback({ message: 'sse' } as any));
      expect(runSpy).toHaveBeenCalled();
      expect(emittedInsideRun).toBeTrue();
    }));
  });

  // ─── getConnectionState ────────────────────────────────────────────────────

  describe('getConnectionState', () => {
    beforeEach(() => {
      service['hubConnection'] = mockHubConnection as any;
    });

    it('should return Connected when hub state is Connected', () => {
      mockHubConnection.state = signalR.HubConnectionState.Connected;
      expect(service.getConnectionState()).toBe(signalR.HubConnectionState.Connected);
    });

    it('should return Disconnected when hub state is Disconnected', () => {
      mockHubConnection.state = signalR.HubConnectionState.Disconnected;
      expect(service.getConnectionState()).toBe(signalR.HubConnectionState.Disconnected);
    });

    it('should return Connecting when hub state is Connecting', () => {
      mockHubConnection.state = signalR.HubConnectionState.Connecting;
      expect(service.getConnectionState()).toBe(signalR.HubConnectionState.Connecting);
    });

    it('should return Reconnecting when hub state is Reconnecting', () => {
      mockHubConnection.state = signalR.HubConnectionState.Reconnecting;
      expect(service.getConnectionState()).toBe(signalR.HubConnectionState.Reconnecting);
    });
  });

  // ─── isConnected ──────────────────────────────────────────────────────────

  describe('isConnected', () => {
    beforeEach(() => {
      service['hubConnection'] = mockHubConnection as any;
    });

    it('should return true when state is Connected', () => {
      mockHubConnection.state = signalR.HubConnectionState.Connected;
      expect(service.isConnected()).toBeTrue();
    });

    it('should return false when state is Disconnected', () => {
      mockHubConnection.state = signalR.HubConnectionState.Disconnected;
      expect(service.isConnected()).toBeFalse();
    });

    it('should return false when state is Connecting', () => {
      mockHubConnection.state = signalR.HubConnectionState.Connecting;
      expect(service.isConnected()).toBeFalse();
    });

    it('should return false when state is Reconnecting', () => {
      mockHubConnection.state = signalR.HubConnectionState.Reconnecting;
      expect(service.isConnected()).toBeFalse();
    });
  });

  // ─── joinGroup ────────────────────────────────────────────────────────────

  describe('joinGroup', () => {
    beforeEach(() => {
      service['hubConnection'] = mockHubConnection as any;
    });

    it('should invoke JoinGroup with the provided group name', () => {
      service.joinGroup('myGroup');
      expect(mockHubConnection.invoke).toHaveBeenCalledWith('JoinGroup', 'myGroup');
    });

    it('should log a success message after joining', fakeAsync(() => {
      spyOn(console, 'log');
      service.joinGroup('testGroup');
      flushMicrotasks();
      expect(console.log).toHaveBeenCalledWith('Joined group: testGroup');
    }));

    it('should log an error message when invoke rejects', fakeAsync(() => {
      spyOn(console, 'error');
      const err = new Error('Invoke error');
      mockHubConnection.invoke.and.returnValue(Promise.reject(err));
      service.joinGroup('failGroup');
      flushMicrotasks();
      expect(console.error).toHaveBeenCalledWith('Error while joining group: ', err);
    }));
  });

  // ─── leaveGroup ───────────────────────────────────────────────────────────

  describe('leaveGroup', () => {
    beforeEach(() => {
      service['hubConnection'] = mockHubConnection as any;
    });

    it('should invoke RemoveFromGroup with the provided group name', () => {
      service.leaveGroup('myGroup');
      expect(mockHubConnection.invoke).toHaveBeenCalledWith('RemoveFromGroup', 'myGroup');
    });

    it('should log a success message after leaving', fakeAsync(() => {
      spyOn(console, 'log');
      service.leaveGroup('testGroup');
      flushMicrotasks();
      expect(console.log).toHaveBeenCalledWith('Left group: testGroup');
    }));

    it('should log an error message when invoke rejects', fakeAsync(() => {
      spyOn(console, 'error');
      const err = new Error('Leave error');
      mockHubConnection.invoke.and.returnValue(Promise.reject(err));
      service.leaveGroup('failGroup');
      flushMicrotasks();
      expect(console.error).toHaveBeenCalledWith('Error leaving group failGroup:', err);
    }));
  });

  // ─── stopConnection ───────────────────────────────────────────────────────

  describe('stopConnection', () => {
    beforeEach(() => {
      service['hubConnection'] = mockHubConnection as any;
    });

    it('should call stop() on the hub connection', () => {
      service.stopConnection();
      expect(mockHubConnection.stop).toHaveBeenCalled();
    });

    it('should log success message after stopping', fakeAsync(() => {
      spyOn(console, 'log');
      service.stopConnection();
      flushMicrotasks();
      expect(console.log).toHaveBeenCalledWith('SignalR connection stopped');
    }));

    it('should log an error message when stop() rejects', fakeAsync(() => {
      spyOn(console, 'error');
      const err = new Error('Stop error');
      mockHubConnection.stop.and.returnValue(Promise.reject(err));
      service.stopConnection();
      flushMicrotasks();
      expect(console.error).toHaveBeenCalledWith('Error while stopping SignalR connection: ', err);
    }));
  });
});
