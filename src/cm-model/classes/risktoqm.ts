import { DictTerm } from 'projects/cm-midas-api';

export interface RisktoQM {
  QMEvent: DictTerm;
  QMOutcome: DictTerm;
  QMAbstract: string;
  QMLocation: DictTerm;
  QMDateOfReference: string;
  QMInfoSource: DictTerm;
  QMSignificance: DictTerm;
}
