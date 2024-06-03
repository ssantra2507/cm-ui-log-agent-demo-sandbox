export enum HCMTabs {
  General,
  Referral,
  InterQual,
  MCG,
  UserFields,
}

export const ConcurrentMandatoryFields = {
  DateOfReview: 'Review date',
  ReviewedBy: 'Reviewed by',
};
// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function GetHCMTabReference() {
  // ByTab is only used for validation purposes, so we will suppress fields that do not require validation.
  return {
    ByField: {
      DateOfReview: HCMTabs?.General,
      TimeOfReview: HCMTabs?.General,
      CareDate: HCMTabs?.General,
      LevelOfCare: HCMTabs?.General,
      ReviewCategory: HCMTabs?.General,
      ReviewedBy: HCMTabs?.General,
      ReviewLocation: HCMTabs?.General,
      SeverityOfIllness: HCMTabs?.General,
      IntensityOfService: HCMTabs?.General,
      DateToPA: HCMTabs?.Referral,
      PATime: HCMTabs?.Referral,
      ReferralReason: HCMTabs?.Referral,
      PAPhysicianAdvisor: HCMTabs?.Referral,
      HCMDisposition: HCMTabs?.Referral,
      DispositionDate: HCMTabs?.Referral,
      DispositionTime: HCMTabs?.Referral,
      ElapsedTimePAToDspositn: HCMTabs?.Referral,
      MillimanGuidelineCareDate: HCMTabs?.MCG,
      MillimanGuideline: HCMTabs?.MCG,
      MillimanGuidelineLOS: HCMTabs?.MCG,
      MillimanGuidelineDocument: HCMTabs?.MCG,
      MillimanGuidelineStatus: HCMTabs?.MCG,
      MillimanGuidelineDay: HCMTabs?.MCG,
    },
  };
}
