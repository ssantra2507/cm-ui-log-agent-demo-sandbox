export interface NotificationMessage {
  message: string;
  type: NotificationType;
  publish: boolean;
  subject: string;
  jobId: string;
  status: string;
}

export enum NotificationType {
  Error = 0,
  Information = 1,
  Warning = 2
}
