import { DatePipe } from '@angular/common';
import { TestBed } from '@angular/core/testing';

import { DateTimeOrDashPipe } from './date-time-or-dash.pipe';

describe('DateTimeOrDashPipe', () => {
  let pipe: DateTimeOrDashPipe;
  let datePipeMock: jasmine.SpyObj<DatePipe>;

  beforeEach(() => {
    datePipeMock = jasmine.createSpyObj('DatePipe', ['transform']);

    TestBed.configureTestingModule({
      providers: [DateTimeOrDashPipe, { provide: DatePipe, useValue: datePipeMock }],
    });

    pipe = TestBed.inject(DateTimeOrDashPipe);
  });

  it('should create an instance', () => {
    expect(pipe).toBeTruthy();
  });

  it('should return an em dash when date is null', () => {
    expect(pipe.transform(null, '10:00 AM')).toBe('—');
    expect(datePipeMock.transform).not.toHaveBeenCalled();
  });

  it('should return an em dash when date is undefined', () => {
    expect(pipe.transform(undefined, '10:00 AM')).toBe('—');
    expect(datePipeMock.transform).not.toHaveBeenCalled();
  });

  it('should return an em dash when date is an empty string', () => {
    expect(pipe.transform('', '10:00 AM')).toBe('—');
    expect(datePipeMock.transform).not.toHaveBeenCalled();
  });

  it('should return an em dash when time is null', () => {
    expect(pipe.transform('2024-01-15', null)).toBe('—');
    expect(datePipeMock.transform).not.toHaveBeenCalled();
  });

  it('should return an em dash when time is undefined', () => {
    expect(pipe.transform('2024-01-15', undefined)).toBe('—');
    expect(datePipeMock.transform).not.toHaveBeenCalled();
  });

  it('should return an em dash when time is an empty string', () => {
    expect(pipe.transform('2024-01-15', '')).toBe('—');
    expect(datePipeMock.transform).not.toHaveBeenCalled();
  });

  it('should return an em dash when both date and time are missing', () => {
    expect(pipe.transform(null, null)).toBe('—');
    expect(datePipeMock.transform).not.toHaveBeenCalled();
  });

  it('should return the formatted date combined with the raw time when both are present', () => {
    datePipeMock.transform.and.returnValue('01/15/2024');

    const result = pipe.transform('2024-01-15', '10:00 AM');

    expect(datePipeMock.transform).toHaveBeenCalledWith('2024-01-15', 'MM/dd/yyyy');
    expect(result).toBe('01/15/2024 10:00 AM');
  });

  it('should return an em dash when DatePipe fails to format the date', () => {
    datePipeMock.transform.and.returnValue(null);

    const result = pipe.transform('not-a-real-date', '10:00 AM');

    expect(datePipeMock.transform).toHaveBeenCalledWith('not-a-real-date', 'MM/dd/yyyy');
    expect(result).toBe('—');
  });

  it('should return an em dash when DatePipe returns an empty string', () => {
    datePipeMock.transform.and.returnValue('');

    const result = pipe.transform('2024-01-15', '10:00 AM');

    expect(result).toBe('—');
  });
});
