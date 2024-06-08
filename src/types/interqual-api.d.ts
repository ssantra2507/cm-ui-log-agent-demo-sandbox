// src/types/interqual-api.d.ts
/* eslint-disable */

declare namespace InterQualOnline {
  interface Config {
    interqualFrameElementId?: string;
    errorHandler?: (errorMessage: any) => void;
    timeoutHandler?: (error: any) => void;
    applicationLogoutHandler?: (error: any) => void;
    initializedHandler?: (data: any) => void;
    applicationReadyHandler?: (data: any) => void;
    newReviewStartedHandler?: (data: any) => void;
    reviewSavedHandler?: (data: any) => void;
    reviewOpenedHandler?: (data: any) => void;
    reviewCopiedHandler?: (data: any) => void;
    reviewSharedHandler?: (data: any) => void;
    reviewUnsharedHandler?: (data: any) => void;
    reviewSummaryPdfHandler?: (data: any) => void;
    reviewStateChangedHandler?: (data: any) => void;
    guidelineSearchHandler?: (data: any) => void;
    newAssessmentStartedHandler?: (data: any) => void;
    assessmentSavedHandler?: (data: any) => void;
    assessmentOpenedHandler?: (data: any) => void;
    carePlanPdfHandler?: (data: any) => void;
    headless?: boolean;
    guidelineRestricted?: boolean;
    selectedFacilityId?: string;
    customSettings?: any;
    productType?: string;
    samlAssertion?: string;
    container?: string | HTMLElement;
    css?: string;
    style?: string;
    utfFlag?: boolean;
    timeout?: number;
    environmentBaseUrl?: string;
    onload?: () => void;
    appHandlers?: any;
    reviewHandlers?: any;
    assessmentHandlers?: any;
  }

  interface ActionParams {
    productType?: 'REVIEW' | 'ASSESSMENT';
    guidelineId?: string;
    productId?: string;
    isCarePlan?: boolean;
    [key: string]: any;
  }

  const ReviewStatus: {
    IN_PRIMARY: number;
    COMPLETED: number;
    IN_PROGRESS: number;
  };

  const GenderType: {
    MALE: 'MALE';
    FEMALE: 'FEMALE';
    OTHER: 'OTHER';
  };

  function initialize(config: Config): void;
  function newReview(params: ActionParams, success?: (data: any) => void, failure?: (error: any) => void): void;
  function saveReview(params: ActionParams, success?: (data: any) => void, failure?: (error: any) => void): void;
  function newAssessment(params: ActionParams, success?: (data: any) => void, failure?: (error: any) => void): void;
  function saveAssessment(params: ActionParams, success?: (data: any) => void, failure?: (error: any) => void): void;
  function completeReview(params: ActionParams, success?: (data: any) => void, failure?: (error: any) => void): void;
  function openReview(params: ActionParams, success?: (data: any) => void, failure?: (error: any) => void): void;
  function openAssessment(params: ActionParams, success?: (data: any) => void, failure?: (error: any) => void): void;
  function copyReview(params: ActionParams, success?: (data: any) => void, failure?: (error: any) => void): void;
  function shareReview(params: ActionParams, success?: (data: any) => void, failure?: (error: any) => void): void;
  function unshareReview(params: ActionParams, success?: (data: any) => void, failure?: (error: any) => void): void;
  function reviewSummaryPdf(params: ActionParams, success?: (data: any) => void, failure?: (error: any) => void): void;
  function carePlanPdf(params: ActionParams, success?: (data: any) => void, failure?: (error: any) => void): void;
  function setupApp(): void;
  function logoutIQ(params?: any): void;
  function loadIQFrame(config: Config): void;
  function guidelineSearch(params: ActionParams, success?: (data: any) => void, failure?: (error: any) => void): void;
}

declare module 'InterQualOnline' {
  export = InterQualOnline;
}
