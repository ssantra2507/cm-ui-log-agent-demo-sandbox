import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RailGroup } from '../../models/rule-indicator-processing-tab';
import { RipOptionRailComponent } from './option-rail.component';

describe('RipOptionRailComponent', () => {
  let fixture: ComponentFixture<RipOptionRailComponent>;
  let component: RipOptionRailComponent;

  const groups: RailGroup<string>[] = [
    {
      group: 'WorklistRules',
      caption: 'WORKLIST RULES',
      options: [
        { id: 'Worklists', label: 'Worklists', group: 'WorklistRules' },
        { id: 'Focus', label: 'Focus Entries', group: 'WorklistRules' },
      ],
    },
    {
      group: 'Indicators',
      caption: 'INDICATORS',
      options: [{ id: 'IndicatorSummaries', label: 'Indicator Summaries', group: 'Indicators' }],
    },
  ];

  const setUp = (opts: { groups?: RailGroup<string>[]; selected?: string; ariaLabel?: string; testId?: string } = {}): void => {
    fixture.componentRef.setInput('groups', opts.groups ?? groups);
    fixture.componentRef.setInput('selected', opts.selected ?? 'Worklists');
    if (opts.ariaLabel !== undefined) {
      fixture.componentRef.setInput('ariaLabel', opts.ariaLabel);
    }
    if (opts.testId !== undefined) {
      fixture.componentRef.setInput('testId', opts.testId);
    }
    fixture.detectChanges();
  };

  const option = (id: string): HTMLElement => fixture.nativeElement.querySelector(`[data-option-id="${id}"]`);

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [RipOptionRailComponent] });
    fixture = TestBed.createComponent(RipOptionRailComponent);
    component = fixture.componentInstance;
    // onKeydown()'s cross-group fallback queries `document` directly (its own-group query comes up empty
    // when the next option lives in a different group's <div>) — only reachable while the fixture is
    // actually attached to the document, unlike the TestBed default.
    document.body.appendChild(fixture.nativeElement);
  });

  afterEach(() => {
    fixture.nativeElement.remove();
  });

  // ─── rendering ──────────────────────────────────────────────────────────

  describe('rendering', () => {
    it('renders every group caption and option label', () => {
      setUp();
      const text = fixture.nativeElement.textContent as string;
      expect(text).toContain('WORKLIST RULES');
      expect(text).toContain('INDICATORS');
      expect(text).toContain('Worklists');
      expect(text).toContain('Focus Entries');
      expect(text).toContain('Indicator Summaries');
    });

    it('marks the selected option aria-selected and with the selected class', () => {
      setUp({ selected: 'Focus' });
      expect(option('Focus').getAttribute('aria-selected')).toBe('true');
      expect(option('Focus').classList.contains('rip-rail__option--selected')).toBeTrue();
      expect(option('Worklists').getAttribute('aria-selected')).toBe('false');
      expect(option('Worklists').classList.contains('rip-rail__option--selected')).toBeFalse();
    });

    it('omits the caption element when a group has none', () => {
      setUp({ groups: [{ group: 'WorklistRules', caption: '', options: groups[0].options }] });
      expect(fixture.nativeElement.querySelector('.rip-rail__caption')).toBeNull();
    });

    it('renders a divider between groups but not after the last one', () => {
      setUp();
      expect(fixture.nativeElement.querySelectorAll('.rip-rail__divider').length).toBe(1);
    });

    it('reflects ariaLabel (default "Options") and testId (default "rip-option-rail")', () => {
      setUp();
      const root: HTMLElement = fixture.nativeElement.querySelector('.rip-rail');
      expect(root.getAttribute('aria-label')).toBe('Options');
      expect(root.getAttribute('data-testid')).toBe('rip-option-rail');

      setUp({ ariaLabel: 'Process options', testId: 'rip-process-rail' });
      expect(root.getAttribute('aria-label')).toBe('Process options');
      expect(root.getAttribute('data-testid')).toBe('rip-process-rail');
    });
  });

  // ─── choose ─────────────────────────────────────────────────────────────

  describe('choose', () => {
    it('emits selectedChange when the id differs from the current selection', () => {
      setUp({ selected: 'Worklists' });
      spyOn(component.selectedChange, 'emit');
      component.choose('Focus');
      expect(component.selectedChange.emit).toHaveBeenCalledWith('Focus');
    });

    it('does not emit when the id matches the current selection', () => {
      setUp({ selected: 'Worklists' });
      spyOn(component.selectedChange, 'emit');
      component.choose('Worklists');
      expect(component.selectedChange.emit).not.toHaveBeenCalled();
    });

    it('a click on an option calls choose', () => {
      setUp({ selected: 'Worklists' });
      spyOn(component.selectedChange, 'emit');
      option('Focus').click();
      expect(component.selectedChange.emit).toHaveBeenCalledWith('Focus');
    });
  });

  // ─── onKeydown ──────────────────────────────────────────────────────────

  describe('onKeydown', () => {
    const keyEvent = (key: string, target: HTMLElement): KeyboardEvent => {
      const evt = new KeyboardEvent('keydown', { key, cancelable: true });
      Object.defineProperty(evt, 'target', { value: target });
      return evt;
    };

    it('ArrowDown moves focus to the next option within the same group', () => {
      setUp();
      spyOn(option('Focus'), 'focus');
      const evt = keyEvent('ArrowDown', option('Worklists'));
      spyOn(evt, 'preventDefault');
      component.onKeydown(evt, 'Worklists');
      expect(evt.preventDefault).toHaveBeenCalled();
      expect(option('Focus').focus).toHaveBeenCalled();
    });

    it('ArrowUp moves focus to the previous option', () => {
      setUp();
      spyOn(option('Worklists'), 'focus');
      component.onKeydown(keyEvent('ArrowUp', option('Focus')), 'Focus');
      expect(option('Worklists').focus).toHaveBeenCalled();
    });

    it('ArrowDown across a group boundary still finds and focuses the next option', () => {
      setUp();
      spyOn(option('IndicatorSummaries'), 'focus');
      component.onKeydown(keyEvent('ArrowDown', option('Focus')), 'Focus');
      expect(option('IndicatorSummaries').focus).toHaveBeenCalled();
    });

    it('ArrowDown on the last option does nothing (no next option)', () => {
      setUp();
      expect(() => component.onKeydown(keyEvent('ArrowDown', option('IndicatorSummaries')), 'IndicatorSummaries')).not.toThrow();
    });

    it('ArrowUp on the first option does nothing (no previous option)', () => {
      setUp();
      expect(() => component.onKeydown(keyEvent('ArrowUp', option('Worklists')), 'Worklists')).not.toThrow();
    });

    it('Enter selects the option', () => {
      setUp({ selected: 'Worklists' });
      spyOn(component.selectedChange, 'emit');
      const evt = keyEvent('Enter', option('Focus'));
      spyOn(evt, 'preventDefault');
      component.onKeydown(evt, 'Focus');
      expect(evt.preventDefault).toHaveBeenCalled();
      expect(component.selectedChange.emit).toHaveBeenCalledWith('Focus');
    });

    it('Space selects the option', () => {
      setUp({ selected: 'Worklists' });
      spyOn(component.selectedChange, 'emit');
      component.onKeydown(keyEvent(' ', option('Focus')), 'Focus');
      expect(component.selectedChange.emit).toHaveBeenCalledWith('Focus');
    });

    it('any other key does nothing', () => {
      setUp({ selected: 'Worklists' });
      spyOn(component.selectedChange, 'emit');
      component.onKeydown(keyEvent('Tab', option('Focus')), 'Focus');
      expect(component.selectedChange.emit).not.toHaveBeenCalled();
    });
  });
});
