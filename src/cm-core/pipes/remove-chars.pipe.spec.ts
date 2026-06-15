import { RemoveCharsPipe } from './remove-chars.pipe';

describe('RemoveCharsPipe', () => {
  let pipe: RemoveCharsPipe;

  beforeEach(() => {
    pipe = new RemoveCharsPipe();
  });

  it('should create an instance', () => {
    expect(pipe).toBeTruthy();
  });

  it('should remove a single character from the string', () => {
    expect(pipe.transform('abc:', ':')).toBe('abc');
  });

  it('should remove multiple different characters from the string', () => {
    expect(pipe.transform('abc:d&:', ':&')).toBe('abcd');
  });

  it('should return the original string when chars to remove are not present', () => {
    expect(pipe.transform('abc', ':&')).toBe('abc');
  });

  it('should remove all occurrences of a character globally', () => {
    expect(pipe.transform('a:b:c:d', ':')).toBe('abcd');
  });

  it('should handle removing characters from a string that results in an empty string', () => {
    expect(pipe.transform(':::', ':')).toBe('');
  });

  it('should handle an empty input string', () => {
    expect(pipe.transform('', ':')).toBe('');
  });

  it('should handle removing special regex characters', () => {
    expect(pipe.transform('hello.world', '.')).toBe('helloworld');
  });

  it('should handle removing numeric characters', () => {
    expect(pipe.transform('a1b2c3', '123')).toBe('abc');
  });

  it('should handle removing spaces', () => {
    expect(pipe.transform('hello world', ' ')).toBe('helloworld');
  });

  it('should handle a single character string', () => {
    expect(pipe.transform('x', 'x')).toBe('');
  });

  it('should handle removing a character not in the string leaving it unchanged', () => {
    expect(pipe.transform('hello', 'z')).toBe('hello');
  });
});
