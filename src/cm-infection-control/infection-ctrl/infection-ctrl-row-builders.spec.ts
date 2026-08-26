import { UntypedFormBuilder } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { EMPTY_DICT_ENTRY, InfectionCtrlRowBuilders } from './infection-ctrl-row-builders';

describe('InfectionCtrlRowBuilders', () => {
  let builders: InfectionCtrlRowBuilders;

  beforeEach(() => {
    builders = new InfectionCtrlRowBuilders(new UntypedFormBuilder(), new CMValidators());
  });

  describe('Organisms()', () => {
    // Regression test: `organisms.component.ts`'s own buildOrganismGroup() requires `Organism` (it's
    // the master grid's mandatory column), but this parallel builder — used when importing an organism
    // from the Microbiology Results tab (InfectionCtrlComponent.addOrganismFromMicroResult()) — had no
    // validator on the same field, so a row built here could never be flagged invalid even if its
    // Organism were later cleared. Matches the fix already applied to LabAntimicrobial below.
    it('should require the Organism field', () => {
      const row = builders.Organisms({ Organism: EMPTY_DICT_ENTRY }, 0);
      expect(row.get('Organism')?.invalid).toBeTrue();
    });

    it('should be valid when Organism has a real dictionary entry', () => {
      const row = builders.Organisms({ Organism: { OID: 1, Code: 'ORG', Name: 'Organism' } }, 0);
      expect(row.get('Organism')?.valid).toBeTrue();
    });
  });

  describe('Sensitivities()', () => {
    it('should require the LabAntimicrobial field', () => {
      const row = builders.Sensitivities({ LabAntimicrobial: EMPTY_DICT_ENTRY }, 0);
      expect(row.get('LabAntimicrobial')?.invalid).toBeTrue();
    });
  });
});
