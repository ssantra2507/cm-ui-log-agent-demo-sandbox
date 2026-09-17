import { DictTerm } from './dictTerm';

export interface MicrobiologyResultsSusceptibility {
    Drug?: DictTerm;
    Sensitivity?: DictTerm;
    Result?: string;
}
