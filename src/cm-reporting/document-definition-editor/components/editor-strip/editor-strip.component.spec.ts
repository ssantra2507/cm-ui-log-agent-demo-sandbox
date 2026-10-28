import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DOCUMENT_SPECIAL_FIELDS } from '../../services/document-items';
import { DocumentStyle } from '../../services/document-type';
import { EditorStripComponent, EditorStripTestIds as T } from './editor-strip.component';

describe('EditorStripComponent', () => {
  let fixture: ComponentFixture<EditorStripComponent>;
  let component: EditorStripComponent;

  const q = (id: string): HTMLElement | null => fixture.nativeElement.querySelector(`[data-testid="${id}"]`);
  const setInput = (name: string, value: unknown): void => {
    fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [EditorStripComponent] }).compileComponents();
    fixture = TestBed.createComponent(EditorStripComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  describe('initial state', () => {
    it('defaults inputs and closes the special menu', () => {
      expect(component.reportStyle()).toBe(2);
      expect(component.readOnly()).toBeFalse();
      expect(component.activePanel()).toBeNull();
      expect(component.fullScreen()).toBeFalse();
      expect(component.editorReady()).toBeFalse();
      expect(component.showProtect()).toBeTrue();
      expect(component.isProtected()).toBeFalse();
      expect(component.specialMenuOpen()).toBeFalse();
    });

    it('renders the toolbar with the full-screen button', () => {
      expect(q(T.strip)?.getAttribute('role')).toBe('toolbar');
      expect(q(T.fullScreen)).not.toBeNull();
    });
  });

  describe('special menu items', () => {
    it('lists ungrouped fields, then the Report User header, then the grouped fields', () => {
      const ungrouped = DOCUMENT_SPECIAL_FIELDS.filter((f) => !f.group);
      const grouped = DOCUMENT_SPECIAL_FIELDS.filter((f) => f.group === 'Report User');
      const items = component.specialMenuItems;

      expect(items.length).toBe(ungrouped.length + 1 + grouped.length);
      expect(items.slice(0, ungrouped.length).map((i) => i.text)).toEqual(ungrouped.map((f) => f.text));
      expect(items[ungrouped.length]).toEqual({ key: 'hdr-report-user', text: 'Report User', isHeader: true });
      expect(items.slice(ungrouped.length + 1).map((i) => i.text)).toEqual(grouped.map((f) => f.text));
    });

    it('keys each field item as sf-<type>', () => {
      const first = DOCUMENT_SPECIAL_FIELDS.find((f) => !f.group)!;
      expect(component.specialMenuItems[0].key).toBe(`sf-${first.type}`);
    });
  });

  describe('visibility by report style', () => {
    it('Word document: header/footer shown, label and envelope options hidden', () => {
      setInput('reportStyle', DocumentStyle.WordDocument);
      expect(q(T.headerFooter)).not.toBeNull();
      expect(q(T.labelOptions)).toBeNull();
      expect(q(T.envelopeOptions)).toBeNull();
    });

    it('Word listing: header/footer shown', () => {
      setInput('reportStyle', DocumentStyle.WordListing);
      expect(q(T.headerFooter)).not.toBeNull();
      expect(q(T.labelOptions)).toBeNull();
    });

    it('Labels: label options only', () => {
      setInput('reportStyle', DocumentStyle.WordLabels);
      expect(q(T.headerFooter)).toBeNull();
      expect(q(T.labelOptions)).not.toBeNull();
      expect(q(T.envelopeOptions)).toBeNull();
    });

    it('Envelope: envelope options only', () => {
      setInput('reportStyle', DocumentStyle.WordEnvelope);
      expect(q(T.headerFooter)).toBeNull();
      expect(q(T.labelOptions)).toBeNull();
      expect(q(T.envelopeOptions)).not.toBeNull();
    });
  });

  describe('read-only', () => {
    it('hides every action except full screen', () => {
      setInput('readOnly', true);
      [T.orderBy, T.headerFooter, T.prompts, T.specialFields, T.specialFieldsMenu, T.fields, T.formatDateTime, T.protect, T.encrypt].forEach((id) =>
        expect(q(id)).toBeNull(id),
      );
      expect(q(T.fullScreen)).not.toBeNull();
    });
  });

  describe('editorReady gating', () => {
    const gated = [T.headerFooter, T.prompts, T.specialFields, T.protect, T.encrypt];

    it('disables the iframe-dependent actions until the editor is ready', () => {
      gated.forEach((id) => expect(q(id)?.getAttribute('disabled')).toBe('', id));
    });

    it('does not disable Order by, Fields or Format date/time', () => {
      [T.orderBy, T.fields, T.formatDateTime].forEach((id) => expect(q(id)?.hasAttribute('disabled')).toBeFalse());
    });

    it('enables the gated actions once ready', () => {
      setInput('editorReady', true);
      gated.forEach((id) => expect(q(id)?.hasAttribute('disabled')).toBeFalse());
    });
  });

  describe('Protect', () => {
    it('is shown by default and hidden when showProtect is false', () => {
      expect(q(T.protect)).not.toBeNull();
      setInput('showProtect', false);
      expect(q(T.protect)).toBeNull();
    });
  });

  describe('Protect / Encrypt toggles', () => {
    const icon = (id: string): string | undefined => (q(id) as unknown as { icon?: string }).icon;
    const text = (id: string): string | undefined => (q(id) as unknown as { text?: string }).text;

    it('places Encrypt right after Protect, both following showProtect', () => {
      expect(q(T.protect)?.nextElementSibling).toBe(q(T.encrypt));
      setInput('showProtect', false);
      expect(q(T.encrypt)).toBeNull();
    });

    it('switches Protect to Unprotect while the body is protected', () => {
      expect([icon(T.protect), text(T.protect)]).toEqual(['si-lock', 'Protect']);
      setInput('isProtected', true);
      expect([icon(T.protect), text(T.protect)]).toEqual(['si-unlock', 'Unprotect']);
      expect(q(T.protect)?.getAttribute('aria-pressed')).toBe('true');
    });

    it('switches Encrypt to Decrypt while the template is encrypted', () => {
      expect([icon(T.encrypt), text(T.encrypt)]).toEqual(['si-shield', 'Encrypt']);
      setInput('isEncrypted', true);
      expect([icon(T.encrypt), text(T.encrypt)]).toEqual(['si-shield-off', 'Decrypt']);
      expect(q(T.encrypt)?.getAttribute('aria-pressed')).toBe('true');
    });
  });

  describe('active panel and full screen state', () => {
    it('marks Prompts pressed when activePanel is prompts', () => {
      setInput('activePanel', 'prompts');
      expect(q(T.prompts)?.getAttribute('aria-pressed')).toBe('true');
      expect(q(T.prompts)?.classList).toContain('action-active');
      expect(q(T.fields)?.getAttribute('aria-pressed')).not.toBe('true');
      expect(q(T.fields)?.classList).not.toContain('action-active');
    });

    it('marks Fields pressed when fieldsOpen is true', () => {
      setInput('fieldsOpen', true);
      expect(q(T.fields)?.getAttribute('aria-pressed')).toBe('true');
      expect(q(T.fields)?.classList).toContain('action-active');
      expect(q(T.prompts)?.getAttribute('aria-pressed')).not.toBe('true');
    });

    it('switches the full-screen button icon by state', () => {
      const icon = (): string | undefined => (q(T.fullScreen) as unknown as { icon?: string }).icon;
      expect(icon()).toBe('si-maximize');
      setInput('fullScreen', true);
      expect(icon()).toBe('si-minimize');
    });
  });

  describe('emitted outputs', () => {
    const clickEmits = (id: string, output: keyof EditorStripComponent): void => {
      const spy = jasmine.createSpy(String(output));
      (component[output] as unknown as { subscribe: (fn: () => void) => void }).subscribe(spy);
      q(id)?.click();
      expect(spy).toHaveBeenCalledTimes(1);
    };

    it('emits orderBy', () => clickEmits(T.orderBy, 'orderBy'));
    it('emits headerFooter', () => clickEmits(T.headerFooter, 'headerFooter'));
    it('emits prompts', () => clickEmits(T.prompts, 'prompts'));
    it('emits fields', () => clickEmits(T.fields, 'fields'));
    it('emits formatDateTime', () => clickEmits(T.formatDateTime, 'formatDateTime'));
    it('emits toggleProtect', () => clickEmits(T.protect, 'toggleProtect'));
    it('emits toggleEncrypt', () => clickEmits(T.encrypt, 'toggleEncrypt'));
    it('emits toggleFullScreen', () => clickEmits(T.fullScreen, 'toggleFullScreen'));

    it('emits labelOptions for a labels document', () => {
      setInput('reportStyle', DocumentStyle.WordLabels);
      clickEmits(T.labelOptions, 'labelOptions');
    });

    it('emits envelopeOptions for an envelope document', () => {
      setInput('reportStyle', DocumentStyle.WordEnvelope);
      clickEmits(T.envelopeOptions, 'envelopeOptions');
    });
  });

  describe('Special fields menu', () => {
    it('toggles open on button click and reflects aria-expanded', () => {
      q(T.specialFields)?.click();
      fixture.detectChanges();
      expect(component.specialMenuOpen()).toBeTrue();
      expect(q(T.specialFields)?.getAttribute('aria-expanded')).toBe('true');

      q(T.specialFields)?.click();
      expect(component.specialMenuOpen()).toBeFalse();
    });

    it('closes when the menu raises menuClose', () => {
      component.specialMenuOpen.set(true);
      q(T.specialFieldsMenu)?.dispatchEvent(new CustomEvent('menuClose'));
      expect(component.specialMenuOpen()).toBeFalse();
    });

    it('emits specialField and closes the menu when a field is selected', () => {
      const spy = jasmine.createSpy('specialField');
      component.specialField.subscribe(spy);
      component.specialMenuOpen.set(true);
      const field = DOCUMENT_SPECIAL_FIELDS[0];

      q(T.specialFieldsMenu)?.dispatchEvent(new CustomEvent('selected', { detail: `sf-${field.type}` }));

      expect(spy).toHaveBeenCalledOnceWith(field);
      expect(component.specialMenuOpen()).toBeFalse();
    });

    it('emits the grouped Report User field for its key', () => {
      const spy = jasmine.createSpy('specialField');
      component.specialField.subscribe(spy);
      const field = DOCUMENT_SPECIAL_FIELDS.find((f) => f.group === 'Report User')!;

      component.onSpecialSelected(new CustomEvent('selected', { detail: `sf-${field.type}` }));

      expect(spy).toHaveBeenCalledOnceWith(field);
    });

    it('ignores a key without the sf- prefix', () => {
      const spy = jasmine.createSpy('specialField');
      component.specialField.subscribe(spy);

      component.onSpecialSelected(new CustomEvent('selected', { detail: DOCUMENT_SPECIAL_FIELDS[0].type }));

      expect(spy).not.toHaveBeenCalled();
    });

    it('ignores the header key but still closes the menu', () => {
      const spy = jasmine.createSpy('specialField');
      component.specialField.subscribe(spy);
      component.specialMenuOpen.set(true);

      component.onSpecialSelected(new CustomEvent('selected', { detail: 'hdr-report-user' }));

      expect(spy).not.toHaveBeenCalled();
      expect(component.specialMenuOpen()).toBeFalse();
    });

    it('ignores an unknown sf- type', () => {
      const spy = jasmine.createSpy('specialField');
      component.specialField.subscribe(spy);

      component.onSpecialSelected(new CustomEvent('selected', { detail: 'sf-999999' }));

      expect(spy).not.toHaveBeenCalled();
    });

    it('treats a null detail as an empty key', () => {
      const spy = jasmine.createSpy('specialField');
      component.specialField.subscribe(spy);

      component.onSpecialSelected(new CustomEvent('selected', { detail: null }));

      expect(spy).not.toHaveBeenCalled();
    });
  });
});
