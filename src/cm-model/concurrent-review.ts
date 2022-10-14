import { HCMConcurrentReview, UserFormForm } from 'projects/cm-midas-api';
import { Patient, PillEntity } from './public-api';

export interface HCMConcurrentReviewStorageEntity extends PillEntity {
  theData: HCMConcurrentReview;
  seriesExtScreenData: UserFormForm;
  episodeExtScreenData: UserFormForm;
  patient: Patient;
}

/** HCMCurrentReviewEventTabs enum for validation checking and navigation */
export enum HCMConcurrentReviewEventTabs {
  General,
  Payers,
  Referral,
  Comments,
  EpisodeUserFields,
  SeriesUserFields,
}
