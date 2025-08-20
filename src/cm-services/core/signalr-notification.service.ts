import { Injectable } from '@angular/core';
import * as signalR from '@microsoft/signalr'
import { BehaviorSubject } from 'rxjs';
import { NotificationMessage } from 'src/cm-model/notification-message.model';

@Injectable({
  providedIn: 'root'
})
export class SignalRNotificationService {

  private hubConnection!: signalR.HubConnection;
  private notificationSubject = new BehaviorSubject<NotificationMessage | null>(null);

  public notifications$ = this.notificationSubject.asObservable();

  constructor() { }



  public startConnection = (hubUrl: string) => {

    this.hubConnection = new signalR.HubConnectionBuilder()
                            .withUrl(hubUrl)
                            .withAutomaticReconnect()
                            .configureLogging(signalR.LogLevel.Information)
                            .build();
    this.hubConnection
    .start()
    .then(() => {
      console.log(`Connection started`);
    })
    .catch(err => console.log('Error while starting connection: ' + err));

    this.listenForNotifications();
  }

  private listenForNotifications(): void {
    this.hubConnection.on('broadcastnotification', (notification: NotificationMessage) => {
      this.notificationSubject.next(notification);
    });
  }

joinGroup(groupName: string): void {
  this.hubConnection
    .invoke('JoinGroup', groupName)
    .then(() => console.log(`Joined group: ${groupName}`))
    .catch(err => console.error('Error while joining group: ', err));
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
    .catch(err => console.error('Error while stopping SignalR connection: ', err));
}
}
