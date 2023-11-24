import { RemoveCharsPipe } from './remove-chars.pipe';

xdescribe('RemoveCharsPipe', () => {
  const pipe = new RemoveCharsPipe();
  xit('create an instance', () => {
    expect(pipe).toBeTruthy();
  });

  xit('transforms "abc:" to "abc"', () => {
    expect(pipe.transform('abc:', ':')).toBe('abc');
  });

  xit('transforms "abc:d&:" to "abc"', () => {
    expect(pipe.transform('abc:d&:', ':&')).toBe('abcd');
  });

  //in case the char to removed is not present in the string
  xit('transforms "abc" to "abc"', () => {
    expect(pipe.transform('abc', ':&')).toBe('abc');
  });
});
