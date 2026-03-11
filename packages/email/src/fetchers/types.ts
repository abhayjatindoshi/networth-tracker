export interface EmailMessage {
  messageId: string;
  subject: string;
  from: string;
  date: Date;
  textBody: string;
  htmlBody: string;
}

export interface FetchEmailsOptions {
  accessToken: string;
  after?: Date;
  maxResults?: number;
  query?: string;
}
