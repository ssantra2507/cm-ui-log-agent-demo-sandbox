import { Injectable } from '@angular/core';
import * as signalR from '@microsoft/signalr';
import { BehaviorSubject } from 'rxjs';
import { NotificationMessage } from 'src/cm-model/notification-message.model';

@Injectable({
  providedIn: 'root',
})
export class SignalRNotificationService {
  private hubConnection!: signalR.HubConnection;
  private notificationSubject = new BehaviorSubject<NotificationMessage | null>(null);
  private connectionReady!: Promise<void>;
  private resolveReady!: () => void;

  public notifications$ = this.notificationSubject.asObservable();

  constructor() {}

  public startConnection = (hubUrl: string, groupName: string) => {
    this.connectionReady = new Promise((resolve) => (this.resolveReady = resolve));

    this.hubConnection = new signalR.HubConnectionBuilder()
      .withUrl(hubUrl)
      .withAutomaticReconnect()
      .configureLogging(signalR.LogLevel.Information)
      .build();
    this.hubConnection
      .start()
      .then(() => {
        console.log(`Connection started`);
        this.resolveReady();
        this.joinGroup(groupName);
        this.listenForNotifications();
      })
      .catch((err) => console.log('Error while starting connection: ' + err));
  };

  private listenForNotifications(): void {
    this.hubConnection.on('broadcastnotification', (notification: NotificationMessage) => {
      this.notificationSubject.next(notification);
    });
  }
  getConnectionState(): signalR.HubConnectionState {
    return this.hubConnection.state;
  }

  isConnected(): boolean {
    return this.hubConnection.state === signalR.HubConnectionState.Connected;
  }

  async joinGroup(groupName: string): Promise<void> {
    await this.connectionReady; // Ensure connection is ready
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
