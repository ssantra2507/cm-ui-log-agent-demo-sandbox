export interface NotificationMessage {
  message: string;
  type: NotificationType;
  publish: boolean;
  jobId: string;
  status: string;
  filename: string;
  userId: string;
}

export enum NotificationType {
  Error = 0,
  Information = 1,
  Warning = 2,
}
