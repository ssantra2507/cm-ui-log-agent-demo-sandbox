import { FieldNameMaxLengthPipe } from './field-name-max-length.pipe';

describe('FieldNameMaxLengthPipe', () => {
  const pipe = new FieldNameMaxLengthPipe();

  it('is the max for a plain name', () => {
    expect(pipe.transform('Alpha', 80)).toBe(80);
  });

  // The input's `maxlength` must leave room for the prefix, or a deactivated 80-char name can't be edited.
  it('adds room for a deact - prefix already on the name', () => {
    expect(pipe.transform('deact - Alpha', 80)).toBe(88);
  });

  it('is the max for an empty or missing name', () => {
    expect(pipe.transform('', 80)).toBe(80);
    expect(pipe.transform(null, 80)).toBe(80);
    expect(pipe.transform(undefined, 80)).toBe(80);
  });
});
