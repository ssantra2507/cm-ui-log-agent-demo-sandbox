import { assignmentTerm, emptyTerm, sharedAssignmentFacility } from './assignment-payload';

describe('assignment-payload', () => {
  const options = [
    { key: 1, text: 'Location' },
    { key: '2', text: 'Attending Physician' },
  ];

  it('emptyTerm returns a zero term with a null name', () => {
    expect(emptyTerm()).toEqual({ OID: 0, Name: null });
  });

  it('emptyTerm returns a fresh object each call', () => {
    expect(emptyTerm()).not.toBe(emptyTerm());
  });

  it('sharedAssignmentFacility returns facility 1 with no name', () => {
    expect(sharedAssignmentFacility()).toEqual({ OID: 1, Name: null });
  });

  it('assignmentTerm returns the matching option as a term', () => {
    expect(assignmentTerm(options, 1)).toEqual({ OID: 1, Name: 'Location' });
  });

  it('assignmentTerm matches string keys numerically', () => {
    expect(assignmentTerm(options, 2)).toEqual({ OID: 2, Name: 'Attending Physician' });
  });

  it('assignmentTerm returns the zero term when nothing matches', () => {
    expect(assignmentTerm(options, 99)).toEqual({ OID: 0, Name: null });
  });

  it('assignmentTerm returns the zero term for a null oid', () => {
    expect(assignmentTerm(options, null)).toEqual({ OID: 0, Name: null });
  });

  it('assignmentTerm returns the zero term for an empty option list', () => {
    expect(assignmentTerm([], 1)).toEqual({ OID: 0, Name: null });
  });
});
