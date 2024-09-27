import { Utilities, getStyledText } from './utilities';
import { UntypedFormGroup, UntypedFormArray, UntypedFormControl } from '@angular/forms';
import * as moment from 'moment';

xdescribe('Utilities', () => {
  it('should create an instance', () => {
    expect(new Utilities()).toBeTruthy();
  });
});

xdescribe(`removeEmptyFormArrays`, () => {
  it(`should remove controls without values from form array`, () => {
    // Arrange
    const utils = new Utilities();
    const form = new UntypedFormGroup({
      tests: new UntypedFormArray([new UntypedFormControl({ field: null })]),
    });

    // Act
    utils.removeEmptyFormArrays(form);

    // Assert
    expect(form.value.tests.length).toEqual(0);
  });
});

xdescribe(`calculateAge`, () => {
  xit(`should calculate age`, () => {
    // Arrange
    const utils = new Utilities();

    // Assert
    expect(utils.calculateAge('1/1/2000', '1/2/2000')).toEqual('1D');
    expect(utils.calculateAge('1/1/2000', '3/2/2000')).toEqual('2M');
    expect(utils.calculateAge('1/1/2000', '1/1/2020')).toEqual('20Y');
    expect(utils.calculateAge('1/1/2000', '1/1/1900')).toEqual('');
    expect(utils.calculateAge('aaaaaa', 'bbbbbbb')).toEqual('');
  });
});

xdescribe(`elapsedTime`, () => {
  xit(`should calculate elapsed time`, () => {
    // Arrange
    const utils = new Utilities();

    // Assert
    expect(utils.elapsedTime('01:00', '02:00', true)).toEqual('01:00');
    expect(utils.elapsedTime('01:00', '05:35', true)).toEqual('04:35');
    expect(utils.elapsedTime('02:00', '01:00', true)).toEqual('23:00');
    expect(utils.elapsedTime('02:00', '01:00', false)).toEqual('0 Days 23:00');
    expect(utils.elapsedTime('02:00', 'g', true)).toEqual('');
  });
});

xdescribe(`elapsedDateTime`, () => {
  it(`should calculate the elapsed time`, () => {
    // Arrange
    const utils = new Utilities();

    const momentStartDT1 = moment('01/01/2000', 'MM DD YYYY').utc();
    momentStartDT1.hour(12);
    momentStartDT1.minute(0);
    const momentEndDT1 = moment('01/01/2000', 'MM DD YYYY').utc();
    momentEndDT1.hour(14);
    momentEndDT1.minute(0);

    const momentStartDT2 = moment('01/01/2000', 'MM DD YYYY').utc();
    momentStartDT2.hour(12);
    momentStartDT2.minute(0);
    const momentEndDT2 = moment('01/02/2000', 'MM DD YYYY').utc();
    momentEndDT2.hour(14);
    momentEndDT2.minute(0);

    const momentStartDT3 = moment('01/01/2000', 'MM DD YYYY').utc();
    momentStartDT3.hour(12);
    momentStartDT3.minute(0);
    const momentEndDT3 = moment('01/04/2000', 'MM DD YYYY').utc();
    momentEndDT3.hour(14);
    momentEndDT3.minute(0);

    const momentStartDT4 = moment('01/01/2000', 'MM DD YYYY').utc();
    momentStartDT4.hour(12);
    momentStartDT4.minute(0);
    const momentEndDT4 = moment('01/05/2000', 'MM DD YYYY').utc();
    momentEndDT4.hour(15);
    momentEndDT4.minute(45);

    const momentStartDT5 = moment('01/01/2000', 'MM DD YYYY').utc();
    momentStartDT5.hour(12);
    momentStartDT5.minute(0);
    const momentEndDT5 = moment('07/22/2000', 'MM DD YYYY').utc();
    momentEndDT5.hour(13);
    momentEndDT5.minute(0);

    const momentStartDT6 = moment('01/01/2000', 'MM DD YYYY').utc();
    momentStartDT6.hour(12);
    momentStartDT6.minute(0);
    const momentEndDT6 = moment('01/03/2000', 'MM DD YYYY').utc();
    momentEndDT6.hour(14);
    momentEndDT6.minute(0);

    const momentStartDT7 = moment('01/01/2000', 'MM DD YYYY').utc();
    momentStartDT7.hour(12);
    momentStartDT7.minute(0);
    const momentEndDT7 = moment('01/05/2000', 'MM DD YYYY').utc();
    momentEndDT7.hour(16);
    momentEndDT7.minute(0);

    // Assert
    expect(utils.elapsedDateTime(momentStartDT1, momentEndDT1, true)).toEqual('02:00');
    expect(utils.elapsedDateTime(momentStartDT2, momentEndDT2, true)).toEqual('26:00');
    expect(utils.elapsedDateTime(momentStartDT3, momentEndDT3, false)).toEqual('3 Days 02:00');
    expect(utils.elapsedDateTime(momentEndDT3, momentStartDT3, false)).toEqual('-3 Days 02:00');
    expect(utils.elapsedDateTime(momentStartDT4, momentEndDT4, false)).toEqual('4 Days 03:45');
    expect(utils.elapsedDateTime(momentEndDT4, momentStartDT4, false)).toEqual('-4 Days 03:45');
    expect(utils.elapsedDateTime(momentStartDT5, momentEndDT5, false)).toEqual('203 Days 01:00');
    expect(utils.elapsedDateTime(momentEndDT5, momentStartDT5, false)).toEqual('-203 Days 01:00');
    expect(utils.elapsedDateTime(momentStartDT6, momentEndDT6, true)).toEqual('50:00');
    expect(utils.elapsedDateTime(momentStartDT7, momentEndDT7, true)).toEqual('100:00');
  });
});

xdescribe(`elapsedDateTimeFromString`, () => {
  it(`should calculate elapsed DateTime from a string`, () => {
    // Arrange
    const utils = new Utilities();

    // Assert
    expect(utils.elapsedDateTimeFromString('1/1/2020#12:00 PM', '1/1/2020#12:00 PM')).toEqual('0 Days 00:00');
    expect(utils.elapsedDateTimeFromString('1/1/2020#12:00 PM', '1/2/2020#12:00 PM')).toEqual('1 Days 00:00');
    expect(utils.elapsedDateTimeFromString('1/1/2020#12:00 PM', '1/3/2020#12:00 PM')).toEqual('2 Days 00:00');
    expect(utils.elapsedDateTimeFromString('06/01/2021#12:00 AM', '06/29/2021#12:00 PM')).toEqual('28 Days 12:00');
    expect(utils.elapsedDateTimeFromString('06/01/2021#12:00 AM', '06/01/2021#4:44 PM')).toEqual('0 Days 16:44');
  });
});

describe(`getProcessedDateTimeString`, () => {
  it(`should get the Processed DateTime String`, () => {
    // Arrange
    const utils = new Utilities();

    // Assert
    expect(utils.getProcessedDateTimeString('1/1/2020#12:00 PM')).toEqual('1/1/2020 12:00 PM');
  });
});

xdescribe(`calculateDays`, () => {
  it(`should calculate days`, () => {
    // Arrange
    const utils = new Utilities();

    // Assert
    expect(utils.calculateDays('1/1/2000#12:00 AM', '1/20/2000#12:00 PM')).toEqual('19');
    expect(utils.calculateDays('1/1/2000#12:00 AM', '1/20/2000#12:00 AM')).toEqual('19');
    expect(utils.calculateDays('1/1/2000', '1/20/2000')).toEqual('19');
    expect(utils.calculateDays('1/20/2000#12:00 PM', '1/1/2000#12:00 AM')).toEqual('-19');
    expect(utils.calculateDays('1/20/2000#12:00 AM', '1/1/2000#12:00 AM')).toEqual('-19');
    expect(utils.calculateDays('1/20/2000', '1/1/2000')).toEqual('-19');
    expect(utils.calculateDays('1/1/2000#12:00 AM', '1/1/2000#11:00 PM')).toEqual('1');
    expect(utils.calculateDays('1/1/2000#12:00 AM', '1/1/2000#01:00 AM')).toEqual('1');
    expect(utils.calculateDays('1/1/2000', '1/2/2000')).toEqual('1');
    expect(utils.calculateDays('1/1/2000#11:00 PM', '1/1/2000#12:00 AM')).toEqual('-1');
    expect(utils.calculateDays('1/1/2000#01:00 AM', '1/1/2000#12:00 AM')).toEqual('-1');
    expect(utils.calculateDays('1/1/2000#00:00 AM', '1/1/2000#00:00 AM')).toEqual('0');
    expect(utils.calculateDays('1/1/2000', '1/1/2000')).toEqual('0');
    expect(utils.calculateDays('', '')).toEqual('');
  });
});

xdescribe(`allPropertiesNull`, () => {
  it(`should determine if all properties are null`, () => {
    // Arrange
    const utils = new Utilities();

    // Assert
    expect(utils.allPropertiesNull({ F1: null, F2: null })).toEqual(true);
    expect(utils.allPropertiesNull({ F1: null, F2: 1 })).toEqual(false);
  });
});

describe(`getStyledText`, () => {
  it(`should return styled text`, () => {
    // Assert
    expect(getStyledText('Hello World', ['W'])).toEqual('Hello <span class="query-highlight">W</span>orld');
    expect(getStyledText('Hello World', ['d'])).toEqual('Hello Worl<span class="query-highlight">d</span>');
    expect(getStyledText('Hello World', [''])).toEqual('<span class="query-highlight"></span>Hello World');
    expect(getStyledText('Hello World', ['BUGS'])).toEqual('Hello World');
  });
});

describe(`updateCommentValue`, () => {
  it(`should return comment Text`, () => {
    const utils = new Utilities();
    // Assert
    expect(Utilities.updateCommentValue('test')).toEqual('test');
    expect(
      Utilities.updateCommentValue(
        '---   9/25/2024 11:21 AM by test1   ---\nSuccess in the Linux world.---E IsEditMode: false'
      )
    ).toEqual('\nSuccess in the Linux world.');
    expect(
      Utilities.updateCommentValue('---   9/25/2024 11:21 AM by test1   ---\nSuccess in the Linux world.')
    ).toEqual('\nSuccess in the Linux world.');
    expect(Utilities.updateCommentValue(null)).toEqual(null);
  });
});
