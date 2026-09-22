import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { EnvironmentService } from 'src/cm-services/core/environment.service';

/*
 * Raw wire shapes for api/MessageQueue/*.
 *
 * Declared locally rather than imported from `projects/cm-midas-api` because the generated client is
 * produced by `projects/cm-midas-api/build.bat` (swagger-codegen against a running WebAPI) and must
 * never be hand-edited; this service's public surface can be pointed at the generated client later
 * without changing its callers. Same precedent as `system-manager.service.ts`.
 */

export interface MessageQueueRequest {
  Queues: string;
  Contains: boolean;
  ContainsText: string;
  WordWrap: boolean;
  StartDate: string;
  EndDate: string;
  Variables: string[];
  Namespace: string;
}

/** Request for fetching detailed error information including variables. */
export interface MessageQueueErrorRequest {
  Code: string;
  Namespace: string;
  ContainsMode: 'ShowAllVariables' | 'VariableNameContains' | 'ValueContains';
  Contains: boolean;
  ContainsText: string;
}

export interface MessageQueueMessage {
  Code: string;
  Message: string;
  Queue: string;
  Date: string;
  Time: string;
}

/** Variable data for a message queue error. */
export interface MessageQueueVariable {
  Variable: string;
  Value: string;
}

/**
 * Detailed error info including variables, returned by getMessageDetail.
 * Maps to MessageQueueError DTO from the WebAPI.
 */
export interface MessageQueueMessageDetail {
  Code: string;
  Date: string;
  Time: string;
  Routine: string;
  Line: string;
  Error: string;
  SourceCode: string;
  Variables: MessageQueueVariable[];
}

export interface MessageQueueResult {
  Messages: MessageQueueMessage[];
  NumberFound: number;
  NumberReturned: number;
}

export interface MessageQueueBackupLog {
  Filename: string;
  Date: string;
}

export interface MessageQueueBackupLogs {
  Server: string;
  Folder: string;
  Logs: MessageQueueBackupLog[];
}

/** The five message-type checkboxes, as the filter component holds them. */
export interface MessageQueueTypeSelection {
  error: boolean;
  highPriority: boolean;
  lowPriority: boolean;
  interfaceType: boolean;
  backup: boolean;
}

/**
 * Data-access for System Management -> Message Queue (legacy SystemManager/MsgQueueExam.vb, function
 * code ERR, engg-task 18.38). A dedicated service per the user's instruction — not a method on
 * `SystemManagerService`, whose 1241 lines are all Files-and-Interfaces tab logic and whose WebAPI
 * counterpart (`SystemManagerController`) gates on an OR across five other codes.
 */
@Injectable({
  providedIn: 'root',
})
export class MessageQueueService {
  private environmentService = inject(EnvironmentService);
  private http = inject(HttpClient);

  private get baseUrl(): string {
    return this.environmentService?.Config?.ApiUrl ?? '';
  }

  /**
   * The one place the queue-code mapping lives. Backup deliberately maps to 'H', matching legacy
   * MsgQueueExam.vb:810 — NOT the UX prototype's 'B'. See divergence D-2: shipping 'B' would silently
   * return zero Backup results against the real server.
   */
  private static readonly QUEUE_CODE: Record<keyof MessageQueueTypeSelection, string> = {
    error: 'E',
    highPriority: 'H',
    lowPriority: 'L',
    interfaceType: 'I',
    backup: 'H',
  };

  /** Legacy's forced text when Backup is checked (MsgQueueExam.vb:754). */
  static readonly BACKUP_FORCED_TEXT = 'BACKUP';

  /**
   * Comma-joined queue codes for the checked types, de-duplicated (Backup and High Priority both
   * contribute 'H', and legacy's own string can carry the duplicate — de-duping here is harmless and
   * keeps the wire value tidy without changing which messages match).
   */
  buildQueuesString(selection: MessageQueueTypeSelection): string {
    const codes = (Object.keys(selection) as Array<keyof MessageQueueTypeSelection>)
      .filter((key) => selection[key])
      .map((key) => MessageQueueService.QUEUE_CODE[key]);

    return Array.from(new Set(codes)).join(',');
  }

  /** True once at least one message type is checked — legacy's btnDisplay.Enabled gate (:508, :754). */
  anyTypeChecked(selection: MessageQueueTypeSelection): boolean {
    return Object.values(selection).some((checked) => checked);
  }

  /**
   * Runs the message-queue query. Legacy: MsgQueueExam.vb btnDisplay_Click (:810).
   * `Namespace` is always sent as 'ALL' — cboArea is dropped (D-9).
   */
  getMessages(request: Omit<MessageQueueRequest, 'Namespace'>): Observable<MessageQueueResult> {
    const url = `${this.baseUrl}/api/MessageQueue/messages`;

    return this.http.post<MessageQueueResult>(url, { ...request, Namespace: 'ALL' });
  }

  /** Legacy: MsgQueueExam.vb btnBkupLog_Click (:707). */
  getBackupLogs(): Observable<MessageQueueBackupLogs> {
    const url = `${this.baseUrl}/api/MessageQueue/backuplogs`;

    return this.http.get<MessageQueueBackupLogs>(url);
  }

  /**
   * Fetches detailed error information including variables for a specific message.
   * Used when a message row is clicked to display the Error Detail modal.
   *
   * Legacy: MsgQueueExam.vb - double-clicking an error message row loads detailed error information
   * including all variables associated with the error. The variables are displayed in a searchable
   * grid and can be downloaded as CSV. Uses MsgQueueErrorGet server method (ServerFactory.vb:8750).
   *
   * Legacy XML payload structure:
   * <MsgQueueErrorGet>
   *   <Code>ANGULAR-4330</Code>
   *   <Namespace>CMQA3</Namespace>
   *   <ContainsMode>VariableNameContains</ContainsMode>
   *   <Contains>true</Contains>
   *   <ContainsText/>
   * </MsgQueueErrorGet>
   *
   * API Endpoint: POST /api/MessageQueue/error
   *
   * @param code - The message code/ID from MessageQueueMessage.Code field
   * @param options - Optional filter parameters for variables (namespace, containsMode, contains, containsText)
   * @returns Observable<MessageQueueMessageDetail> containing the full error detail with Variables array
   */
  getMessageDetail(
    code: string,
    options?: {
      namespace?: string;
      containsMode?: 'ShowAllVariables' | 'VariableNameContains' | 'ValueContains';
      contains?: boolean;
      containsText?: string;
    }
  ): Observable<MessageQueueMessageDetail> {
    const url = `${this.baseUrl}/api/MessageQueue/error`;

    const request: MessageQueueErrorRequest = {
      Code: code,
      Namespace: options?.namespace ?? 'CMQA3',
      ContainsMode: options?.containsMode ?? 'ShowAllVariables',
      Contains: options?.contains ?? false,
      ContainsText: options?.containsText ?? '',
    };

    return this.http.post<MessageQueueMessageDetail>(url, request);
  }
}
