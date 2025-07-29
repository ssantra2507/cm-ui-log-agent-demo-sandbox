import { DictFilter, Dictionary, ReporTrackDocumentListQuery } from 'projects/cm-midas-api';

export interface CommentsObj {
  showTemplateSelection?: boolean;
  isSecure?: boolean;
  templateOrigin?: Dictionary;
  filterTemplates?: DictFilter;
  templateFunction?: string;
  commentsData?: string;
  overrideSecure?: boolean;
  id: string;
  inSidebar?: boolean;
  showNewCommentLabel?: boolean;
  isEditMode?: boolean;
  isInquiryMode?: boolean;
  disableFields?: boolean;
  hasOldComments?: boolean;
  label?: string;
}

export interface DocumentObj {
  documentList?: Array<ReporTrackDocumentListQuery>;
  id?: string;
}
