import { DictFilter, Dictionary } from 'projects/cm-midas-api';

export interface CommentsObj {
    showTemplate?: boolean,
    isSecure?: boolean,
    dictName?: Dictionary,
    dictFilter?: DictFilter,
    dictTemplate?: string,
    commentsData?: string
}