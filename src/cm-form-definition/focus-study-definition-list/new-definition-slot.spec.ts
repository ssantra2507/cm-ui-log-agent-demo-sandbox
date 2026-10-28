import { CMComponent } from 'src/cm-model/core';
import { allocateNewDefinitionSlot } from './new-definition-slot';

describe('allocateNewDefinitionSlot', () => {
  const pill = (componentKey: string): CMComponent => ({ componentKey } as unknown as CMComponent);

  it('returns -1 when there are no open items', () => {
    expect(allocateNewDefinitionSlot([])).toBe(-1);
  });

  it('returns -1 when open items is null', () => {
    expect(allocateNewDefinitionSlot(null)).toBe(-1);
  });

  it('ignores pills for a different function code', () => {
    expect(allocateNewDefinitionSlot([pill('ESD|0|0|-1|0')])).toBe(-1);
  });

  it('skips the slot already used by an open unsaved-definition pill', () => {
    expect(allocateNewDefinitionSlot([pill('FD|0|0|-1|0')])).toBe(-2);
  });

  it('skips every used slot, taking the first gap', () => {
    const items = [pill('FD|0|0|-1|0'), pill('FD|0|0|-2|0')];
    expect(allocateNewDefinitionSlot(items)).toBe(-3);
  });

  it('ignores a saved definition’s positive formOID', () => {
    expect(allocateNewDefinitionSlot([pill('FD|0|0|42|0')])).toBe(-1);
  });

  it('ignores a componentKey with no formOID segment', () => {
    expect(allocateNewDefinitionSlot([pill('FD|')])).toBe(-1);
  });

  it('ignores a malformed componentKey entirely', () => {
    expect(allocateNewDefinitionSlot([pill(null as never)])).toBe(-1);
    expect(allocateNewDefinitionSlot([{} as unknown as CMComponent])).toBe(-1);
  });

  it('defaults functionCode to FD when not given', () => {
    expect(allocateNewDefinitionSlot([pill('FD|0|0|-1|0')], undefined)).toBe(-2);
  });

  it('scopes by the given functionCode, independently of FD slots', () => {
    const items = [pill('FD|0|0|-1|0'), pill('ESD|0|0|-1|0')];
    expect(allocateNewDefinitionSlot(items, 'ESD')).toBe(-2);
  });

  it('treats an array of function codes as one shared slot space', () => {
    const items = [pill('RDED|0|0|-1|0'), pill('RDEA|0|0|-2|0'), pill('FD|0|0|-3|0')];
    expect(allocateNewDefinitionSlot(items, ['RDED', 'RDEA', 'RDEB', 'RDEC'])).toBe(-3);
  });

  it('ignores a null entry in the open-items list', () => {
    expect(allocateNewDefinitionSlot([null as unknown as CMComponent, pill('FD|0|0|-1|0')])).toBe(-2);
  });
});
