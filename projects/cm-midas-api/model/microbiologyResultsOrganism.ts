import { DictTerm } from './dictTerm';
import { MicrobiologyResultsSusceptibility } from './microbiologyResultsSusceptibility';

export interface MicrobiologyResultsOrganism {
    Organism?: DictTerm;
    Method?: DictTerm;
    Susceptibilities?: Array<MicrobiologyResultsSusceptibility>;
}
