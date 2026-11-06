import {
  DEFINITION_MODE,
  DOCUMENT_TYPE_LABEL,
  DOCUMENT_TYPE_OPTIONS,
  DocumentStyle,
  documentTypeVisibility,
  FIELD_GUARD_NOUN,
  GENERATE_LABELS,
  isDocumentStyle,
} from './document-type';

describe('document-type', () => {
  const styles = [DocumentStyle.WordDocument, DocumentStyle.WordEnvelope, DocumentStyle.WordLabels, DocumentStyle.WordListing];

  it('numbers the styles 2 to 5', () => {
    expect(styles).toEqual([2, 3, 4, 5]);
  });

  it('keys the type options by the stringified style', () => {
    expect(DOCUMENT_TYPE_OPTIONS.map((o) => o.key)).toEqual(['2', '3', '4', '5']);
    DOCUMENT_TYPE_OPTIONS.forEach((o) => expect(o.text).toBe(DOCUMENT_TYPE_LABEL[Number(o.key) as DocumentStyle]));
  });

  it('maps each style to its definition mode', () => {
    expect(DEFINITION_MODE[DocumentStyle.WordDocument]).toBe(3);
    expect(DEFINITION_MODE[DocumentStyle.WordEnvelope]).toBe(5);
    expect(DEFINITION_MODE[DocumentStyle.WordLabels]).toBe(4);
    expect(DEFINITION_MODE[DocumentStyle.WordListing]).toBe(6);
  });

  it('has generate labels and guard nouns for every style', () => {
    expect(GENERATE_LABELS[DocumentStyle.WordListing]).toEqual({ generate: 'Listing', definition: 'Listing definition' });
    expect(GENERATE_LABELS[DocumentStyle.WordDocument].generate).toBe('Word Document');
    expect(FIELD_GUARD_NOUN[DocumentStyle.WordDocument]).toBe('document');
    expect(FIELD_GUARD_NOUN[DocumentStyle.WordEnvelope]).toBe('envelope');
    expect(FIELD_GUARD_NOUN[DocumentStyle.WordLabels]).toBe('label');
    expect(FIELD_GUARD_NOUN[DocumentStyle.WordListing]).toBe('listing');
  });

  describe('isDocumentStyle', () => {
    it('is true for 2 to 5 inclusive', () => {
      [2, 3, 4, 5].forEach((s) => expect(isDocumentStyle(s)).toBeTrue());
    });

    it('is false just outside the range', () => {
      [0, 1, 6].forEach((s) => expect(isDocumentStyle(s)).toBeFalse());
    });
  });

  describe('documentTypeVisibility', () => {
    const none = {
      displayFields: false,
      headerFooter: false,
      labelOptions: false,
      envelopeOptions: false,
      rejectDataInHeaderFooter: false,
      refuseCollections: false,
      warnCollections: false,
      hidePageLayout: false,
    };

    it('shows display fields and header/footer for a Word document', () => {
      expect(documentTypeVisibility(DocumentStyle.WordDocument)).toEqual({ ...none, displayFields: true, headerFooter: true });
    });

    it('shows envelope options and warns about collections for an envelope', () => {
      expect(documentTypeVisibility(DocumentStyle.WordEnvelope)).toEqual({
        ...none,
        envelopeOptions: true,
        warnCollections: true,
        hidePageLayout: true,
      });
    });

    it('shows label options and warns about collections for labels', () => {
      expect(documentTypeVisibility(DocumentStyle.WordLabels)).toEqual({
        ...none,
        labelOptions: true,
        warnCollections: true,
        hidePageLayout: true,
      });
    });

    it('refuses collections and header/footer data for a listing', () => {
      expect(documentTypeVisibility(DocumentStyle.WordListing)).toEqual({
        ...none,
        headerFooter: true,
        rejectDataInHeaderFooter: true,
        refuseCollections: true,
      });
    });

    it('turns everything off for a non-document style', () => {
      expect(documentTypeVisibility(0)).toEqual(none);
    });
  });
});
