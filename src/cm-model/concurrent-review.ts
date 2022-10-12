import { HCMConcurrentReview, UserFormForm } from 'projects/cm-midas-api';
import { Patient, PillEntity } from './public-api';

export interface HCMConcurrentReviewStorageEntity extends PillEntity {
  theData: HCMConcurrentReview;
  extScreenData: UserFormForm;
}

/** HCMCurrentReviewEventTabs enum for validation checking and navigation */
export enum HCMConcurrentReviewEventTabs {
  General,
  Payers,
  Referral,
}
