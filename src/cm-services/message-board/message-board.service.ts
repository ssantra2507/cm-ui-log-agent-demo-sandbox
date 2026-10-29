import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import moment from 'moment';
import {
  MsgBoardMessageDefinition,
  MsgBoardMessageDefinitions,
  MsgBoardMessageRecipient,
} from 'projects/cm-midas-api';
import { EnvironmentService } from 'src/cm-services/core/environment.service';

@Injectable({
  providedIn: 'root',
})
export class MessageBoardService {
  private http = inject(HttpClient);
  private environmentService = inject(EnvironmentService);

  private get baseUrl(): string {
    return this.environmentService?.Config?.ApiUrl ?? '';
  }

  getMessageBoardDefinitions(
    getAll: boolean,
    sentToYou: boolean,
    includeExpired: boolean,
    search?: string
  ): Observable<MsgBoardMessageDefinitions> {
    let params = new HttpParams()
      .set('getAll', getAll.toString())
      .set('sentToYou', sentToYou.toString())
      .set('includeExpired', includeExpired.toString());

    if (search) {
      params = params.set('search', search);
    }

    return this.http.get<MsgBoardMessageDefinitions>(`${this.baseUrl}/api/MessageBoard/definitions`, { params });
  }

  saveMessageBoardMessage(message: MsgBoardMessageDefinition, clientDateTime: Date): Observable<boolean> {
    const payload = {
      message,
      clientDateTime: moment(clientDateTime).format('M/D/YYYY HH:mm:ss'),
    };
    return this.http.post<boolean>(`${this.baseUrl}/api/MessageBoard/save`, payload);
  }

  deleteMessageBoardMessages(definitions: MsgBoardMessageDefinition[]): Observable<boolean> {
    return this.http.post<boolean>(`${this.baseUrl}/api/MessageBoard/delete`, { Definitions: definitions });
  }

  getMessageBoardRecipient(oid: number): Observable<MsgBoardMessageRecipient> {
    return this.http.get<MsgBoardMessageRecipient>(`${this.baseUrl}/api/MessageBoard/recipient/${oid}`);
  }

  setupMessageBoardRecipientDLU(): Observable<boolean> {
    return this.http.post<boolean>(`${this.baseUrl}/api/MessageBoard/recipientdlusetup`, {});
  }
}
