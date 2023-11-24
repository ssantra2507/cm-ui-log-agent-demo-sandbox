import { WorklistColumns } from './worklist';
import { WorklistUtilities } from './worklist';

xdescribe('WorklistColumns', () => {
  it('should create an instance', () => {
    expect(new WorklistColumns()).toBeTruthy();
  });
});

describe('WorklistUtilities', () => {
  it('should create an instance', () => {
    expect(new WorklistUtilities()).toBeTruthy();
  });

  xdescribe(`getMissingEpisodeError`, () => {
    const instance = new WorklistUtilities();
    it(`should return 'Cannot locate Item' if no or invalid function code`, () => {
      // Arrange
      const functionCode = null;
      const textValue = 'PATIENT,TEST';

      // Act
      const episodeErrorMessage = instance.getMissingEpisodeError(functionCode, textValue);

      // Assert
      expect(episodeErrorMessage).toEqual('Cannot locate Item');
    });

    it(`should return 'The selected Patient Relations Episode does not exist' if function code = PRE/PRI and no patient name`, () => {
      // Arrange
      const functionCode1 = 'PRE';
      const functionCode2 = 'PRI';
      const textValue = '';

      // Act
      const episodeErrorMessage1 = instance.getMissingEpisodeError(functionCode1, textValue);
      const episodeErrorMessage2 = instance.getMissingEpisodeError(functionCode2, textValue);

      // Assert
      expect(episodeErrorMessage1).toEqual('The selected Patient Relations Episode does not exist.');
      expect(episodeErrorMessage2).toEqual('The selected Patient Relations Episode does not exist.');
    });

    it(`should return 'The selected Patient Relations Episode for (<patientname>) does not exist' if function code = PRE/PRI and patient name = <patientname>`, () => {
      // Arrange
      const functionCode1 = 'PRE';
      const functionCode2 = 'PRI';
      const textValue = 'PATIENT,TEST';

      // Act
      const episodeErrorMessage1 = instance.getMissingEpisodeError(functionCode1, textValue);
      const episodeErrorMessage2 = instance.getMissingEpisodeError(functionCode2, textValue);

      // Assert
      expect(episodeErrorMessage1).toEqual('The selected Patient Relations Episode for (PATIENT,TEST) does not exist.');
      expect(episodeErrorMessage2).toEqual('The selected Patient Relations Episode for (PATIENT,TEST) does not exist.');
    });

    it(`should return 'The selected Risk Management Episode does not exist' if function code = RE/RI and no patient name`, () => {
      // Arrange
      const functionCode1 = 'RE';
      const functionCode2 = 'RI';
      const textValue = '';

      // Act
      const episodeErrorMessage1 = instance.getMissingEpisodeError(functionCode1, textValue);
      const episodeErrorMessage2 = instance.getMissingEpisodeError(functionCode2, textValue);

      // Assert
      expect(episodeErrorMessage1).toEqual('The selected Risk Management Episode does not exist.');
      expect(episodeErrorMessage2).toEqual('The selected Risk Management Episode does not exist.');
    });

    it(`should return 'The selected Risk Management Episode for (<patientname>) does not exist' if function code = RE/RI and patient name = <patientname>`, () => {
      // Arrange
      const functionCode1 = 'RE';
      const functionCode2 = 'RI';
      const textValue = 'PATIENT,TEST';

      // Act
      const episodeErrorMessage1 = instance.getMissingEpisodeError(functionCode1, textValue);
      const episodeErrorMessage2 = instance.getMissingEpisodeError(functionCode2, textValue);

      // Assert
      expect(episodeErrorMessage1).toEqual('The selected Risk Management Episode for (PATIENT,TEST) does not exist.');
      expect(episodeErrorMessage2).toEqual('The selected Risk Management Episode for (PATIENT,TEST) does not exist.');
    });

    it(`should return 'The selected Claims Management Episode does not exist' if function code = CME/CMI and no patient name`, () => {
      // Arrange
      const functionCode1 = 'CME';
      const functionCode2 = 'CMI';
      const textValue = '';

      // Act
      const episodeErrorMessage1 = instance.getMissingEpisodeError(functionCode1, textValue);
      const episodeErrorMessage2 = instance.getMissingEpisodeError(functionCode2, textValue);

      // Assert
      expect(episodeErrorMessage1).toEqual('The selected Claims Management Episode does not exist.');
      expect(episodeErrorMessage2).toEqual('The selected Claims Management Episode does not exist.');
    });

    it(`should return 'The selected Claims Management Episode for (<patientname>) does not exist' if function code = CME/CMI and patient name = <patientname>`, () => {
      // Arrange
      const functionCode1 = 'CME';
      const functionCode2 = 'CMI';
      const textValue = 'PATIENT,TEST';

      // Act
      const episodeErrorMessage1 = instance.getMissingEpisodeError(functionCode1, textValue);
      const episodeErrorMessage2 = instance.getMissingEpisodeError(functionCode2, textValue);

      // Assert
      expect(episodeErrorMessage1).toEqual('The selected Claims Management Episode for (PATIENT,TEST) does not exist.');
      expect(episodeErrorMessage2).toEqual('The selected Claims Management Episode for (PATIENT,TEST) does not exist.');
    });

    it(`should return 'The selected Employee Health Episode does not exist' if function code = EMHE/EMHI and no patient name`, () => {
      // Arrange
      const functionCode1 = 'EMHE';
      const functionCode2 = 'EMHI';
      const textValue = '';

      // Act
      const episodeErrorMessage1 = instance.getMissingEpisodeError(functionCode1, textValue);
      const episodeErrorMessage2 = instance.getMissingEpisodeError(functionCode2, textValue);

      // Assert
      expect(episodeErrorMessage1).toEqual('The selected Employee Health Episode does not exist.');
      expect(episodeErrorMessage2).toEqual('The selected Employee Health Episode does not exist.');
    });

    it(`should return 'The selected Employee Health Episode for (<patientname>) does not exist' if function code = EMHE/EMHI and patient name = <patientname>`, () => {
      // Arrange
      const functionCode1 = 'EMHE';
      const functionCode2 = 'EMHI';
      const textValue = 'PATIENT,TEST';

      // Act
      const episodeErrorMessage1 = instance.getMissingEpisodeError(functionCode1, textValue);
      const episodeErrorMessage2 = instance.getMissingEpisodeError(functionCode2, textValue);

      // Assert
      expect(episodeErrorMessage1).toEqual('The selected Employee Health Episode for (PATIENT,TEST) does not exist.');
      expect(episodeErrorMessage2).toEqual('The selected Employee Health Episode for (PATIENT,TEST) does not exist.');
    });

    it(`should return 'The selected Worker's Compensation Episode does not exist' if function code = WKCPE/WKCPI and no patient name`, () => {
      // Arrange
      const functionCode1 = 'WKCPE';
      const functionCode2 = 'WKCPI';
      const textValue = '';

      // Act
      const episodeErrorMessage1 = instance.getMissingEpisodeError(functionCode1, textValue);
      const episodeErrorMessage2 = instance.getMissingEpisodeError(functionCode2, textValue);

      // Assert
      expect(episodeErrorMessage1).toEqual(`The selected Worker's Compensation Episode does not exist.`);
      expect(episodeErrorMessage2).toEqual(`The selected Worker's Compensation Episode does not exist.`);
    });

    it(`should return 'The selected Worker's Compensation Episode for (<patientname>) does not exist' if function code = WKCPE/WKCPI and patient name = <patientname>`, () => {
      // Arrange
      const functionCode1 = 'WKCPE';
      const functionCode2 = 'WKCPI';
      const textValue = 'PATIENT,TEST';

      // Act
      const episodeErrorMessage1 = instance.getMissingEpisodeError(functionCode1, textValue);
      const episodeErrorMessage2 = instance.getMissingEpisodeError(functionCode2, textValue);

      // Assert
      expect(episodeErrorMessage1).toEqual(
        `The selected Worker's Compensation Episode for (PATIENT,TEST) does not exist.`
      );
      expect(episodeErrorMessage2).toEqual(
        `The selected Worker's Compensation Episode for (PATIENT,TEST) does not exist.`
      );
    });
  });
});
