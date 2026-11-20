import { Injectable, NgZone, inject } from '@angular/core';
import * as signalR from '@microsoft/signalr';
import { BehaviorSubject } from 'rxjs';
import { NotificationMessage } from 'src/cm-model/notification-message.model';

@Injectable({
  providedIn: 'root',
})
export class SignalRNotificationService {
  private readonly ngZone = inject(NgZone);
  private hubConnection!: signalR.HubConnection;
  private notificationSubject = new BehaviorSubject<NotificationMessage | null>(null);

  public notifications$ = this.notificationSubject.asObservable();

  constructor() {}

  public startConnection = (hubUrl: string,groupName) => {
    this.hubConnection = new signalR.HubConnectionBuilder()
      .withUrl(hubUrl)
      .withAutomaticReconnect()
      .configureLogging(signalR.LogLevel.Information)
      .build();
    this.hubConnection
      .start()
      .then(() => {
        console.log(`Connection started`);
        this.joinGroup(groupName);
        this.listenForNotifications();
      })
      .catch((err) => console.log('Error while starting connection: ' + err));
  };

  /**
   * Re-enter the Angular zone for every notification. When the server can't upgrade to WebSockets, SignalR falls back
   * to Server-Sent Events, and zone.js does not patch `EventSource` — so without `ngZone.run` the callback (and every
   * timer/HTTP call a subscriber starts from it) runs outside the zone and the view only refreshes on the next unrelated
   * zone tick (the 15s SignalR keep-alive), e.g. the document viewer sitting at 100% for up to 15s after completion.
   */
  private listenForNotifications(): void {
    this.hubConnection.on('broadcastnotification', (notification: NotificationMessage) => {
      this.ngZone.run(() => this.notificationSubject.next(notification));
    });
  }
  getConnectionState(): signalR.HubConnectionState {
    return this.hubConnection.state;
  }

  isConnected(): boolean {
    return this.hubConnection.state === signalR.HubConnectionState.Connected;
  }

  joinGroup(groupName: string): void {
    this.hubConnection
      .invoke('JoinGroup', groupName)
      .then(() => console.log(`Joined group: ${groupName}`))
      .catch((err) => console.error('Error while joining group: ', err));
  }

  leaveGroup(groupName: string): void {
    this.hubConnection
      .invoke('RemoveFromGroup', groupName)
      .then(() => console.log(`Left group: ${groupName}`))
      .catch((err) => console.error(`Error leaving group ${groupName}:`, err));
  }

  stopConnection(): void {
    this.hubConnection
      .stop()
      .then(() => console.log('SignalR connection stopped'))
      .catch((err) => console.error('Error while stopping SignalR connection: ', err));
  }
}
