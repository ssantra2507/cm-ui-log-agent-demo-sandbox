import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import { ReportDefinitionEditorService } from './report-definition-editor.service';

describe('ReportDefinitionEditorService payload rules', () => {
  /** A legacy-authored definition carrying fields the editor never surfaces. */
  const loaded = (): ReporTrackReport => ({
    OID: 42,
    Name: 'OLD_REPORT',
    FriendlyName: 'Old title',
    Tracer: 'OLD-TRC',
    Comments: 'old comments',
    LockID: 9001,
    LockMessage: 'stale',
    Message: 'well-baby message',
    IsProtected: true,
    ProtectPassword: 'secret',
    DataFontStyle: 3,
    DataFontColor: -65536,
    HTMLTabularCellBorders: 2,
    PreviewSampleSize: 25,
    ReportItems: [
      {
        OID: 7,
        Type: 3,
        FontColor: -16711936,
        FontStyle: 1,
        RightClickCode: 'MIDS_NTH(...)',
        CustomFormats: { DateOrder: 1 } as never,
        AssociatedReportItemOID: 8,
        ContainerReportItemOID: 2,
      },
    ],
    Parameters: [{ OID: 11, Operator: 'NotInList', LogicalJoin: 'OR', ContainerParameterOID: 10 }],
  });

  const surfaced = { Name: 'OLD_REPORT', FriendlyName: 'New title', Tracer: 'NEW-TRC', Comments: 'new comments' };

  describe('buildSavePayload (§4.2 echo rule)', () => {
    it('echoes every unsurfaced field untouched and overwrites only the four surfaced ones', () => {
      const source = loaded();
      const payload = ReportDefinitionEditorService.buildSavePayload(source, surfaced);
      expect(payload.FriendlyName).toBe('New title');
      expect(payload.Tracer).toBe('NEW-TRC');
      expect(payload.Comments).toBe('new comments');
      expect(payload.IsProtected).toBeTrue();
      expect(payload.ProtectPassword).toBe('secret');
      expect(payload.DataFontStyle).toBe(3);
      expect(payload.DataFontColor).toBe(-65536);
      expect(payload.HTMLTabularCellBorders).toBe(2);
      expect(payload.PreviewSampleSize).toBe(25);
      expect(payload.ReportItems).toEqual(source.ReportItems);
      expect(payload.Parameters).toEqual(source.Parameters);
    });

    it('keeps LockID so Set releases the lock it names, and drops the load-only messages', () => {
      const payload = ReportDefinitionEditorService.buildSavePayload(loaded(), surfaced);
      expect(payload.LockID).toBe(9001);
      expect(payload.OID).toBe(42);
      expect(payload.Message).toBeNull();
      expect(payload.LockMessage).toBeNull();
    });

    it('posts empty strings, never null, for blank surfaced text', () => {
      const payload = ReportDefinitionEditorService.buildSavePayload(loaded(), {
        Name: 'OLD_REPORT',
        FriendlyName: null,
        Tracer: undefined,
        Comments: null,
      });
      expect(payload.FriendlyName).toBe('');
      expect(payload.Tracer).toBe('');
      expect(payload.Comments).toBe('');
    });
  });

  describe('buildSaveAsPayload (§4.5)', () => {
    it('writes a NEW record: OID 0, new name, Title/Tracer/Comments cleared to empty strings', () => {
      const edited = ReportDefinitionEditorService.buildSavePayload(loaded(), surfaced);
      const copy = ReportDefinitionEditorService.buildSaveAsPayload(edited, 'NEW_REPORT');
      expect(copy.OID).toBe(0);
      expect(copy.Name).toBe('NEW_REPORT');
      expect(copy.FriendlyName).toBe('');
      expect(copy.Tracer).toBe('');
      expect(copy.Comments).toBe('');
    });

    it('carries the in-memory edits and every other field, and keeps the original lock id for release', () => {
      const edited = ReportDefinitionEditorService.buildSavePayload(loaded(), surfaced);
      const copy = ReportDefinitionEditorService.buildSaveAsPayload(edited, 'NEW_REPORT');
      expect(copy.ReportItems).toEqual(edited.ReportItems);
      expect(copy.IsProtected).toBeTrue();
      expect(copy.LockID).toBe(9001);
    });

    it('never mutates the source payload (the original stays intact in memory)', () => {
      const edited = ReportDefinitionEditorService.buildSavePayload(loaded(), surfaced);
      ReportDefinitionEditorService.buildSaveAsPayload(edited, 'NEW_REPORT');
      expect(edited.OID).toBe(42);
      expect(edited.Name).toBe('OLD_REPORT');
      expect(edited.FriendlyName).toBe('New title');
    });
  });

  describe('saveAsCarryOverMessage (literal port of btnSaveAs_Click)', () => {
    const tail = '\nThis data is specific to OLD and was not saved to NEW.';
    const msg = (title: string, tracer: string, comments: string): string =>
      ReportDefinitionEditorService.saveAsCarryOverMessage('OLD', 'NEW', title, tracer, comments);

    it('is empty when nothing is populated', () => {
      expect(msg('', '', '')).toBe('');
    });

    it('builds the singular and plural forms legacy builds', () => {
      expect(msg('t', '', '')).toBe(`Title data was defined to OLD.${tail}`);
      expect(msg('t', 'r', '')).toBe(`Title and Tracer were defined to OLD.${tail}`);
      expect(msg('t', 'r', 'c')).toBe(`Title, Tracer, and Comments were defined to OLD.${tail}`);
      expect(msg('t', '', 'c')).toBe(`Title and Comments were defined to OLD.${tail}`);
      expect(msg('', '', 'c')).toBe(`Comments were defined to OLD.${tail}`);
    });

    it('keeps the two legacy quirks for parity', () => {
      // Tracer alone: the counter is never bumped, so the plural form is used.
      expect(msg('', 'r', '')).toBe(`Tracer were defined to OLD.${tail}`);
      // Tracer + Comments without Title: the Comments branch overwrites "Tracer".
      expect(msg('', 'r', 'c')).toBe(`Comments were defined to OLD.${tail}`);
    });
  });
});
