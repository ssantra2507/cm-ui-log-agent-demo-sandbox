import { RemoveCharsPipe } from './remove-chars.pipe';

describe('RemoveCharsPipe', () => {
  const pipe = new RemoveCharsPipe();
  it('create an instance', () => {
    expect(pipe).toBeTruthy();
  });

  it('transforms "abc:" to "abc"', () => {
    expect(pipe.transform('abc:', ':')).toBe('abc');
  });

  it('transforms "abc:d&:" to "abc"', () => {
    expect(pipe.transform('abc:d&:', ':&')).toBe('abcd');
  });

  //in case the char to removed is not present in the string
  it('transforms "abc" to "abc"', () => {
    expect(pipe.transform('abc', ':&')).toBe('abc');
  });
});
