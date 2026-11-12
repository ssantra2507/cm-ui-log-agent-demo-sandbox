import { Component, signal, ChangeDetectionStrategy } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TruncationCheckDirective } from './truncation-check.directive';

const LONG_TEXT = 'Encounter: Injury severity of the patient';

@Component({
  standalone: true,
  imports: [TruncationCheckDirective],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <span
      #check="truncation"
      [appTruncationCheck]="text()"
      [style.width.px]="width()"
      style="display: inline-block; overflow: hidden; white-space: nowrap; font-size: 12px"
      >{{ text() }}</span
    >
    <i class="state">{{ check.truncated() }}</i>
  `,
})
class HostComponent {
  readonly text = signal('Short');
  readonly width = signal(80);
}

@Component({
  standalone: true,
  imports: [TruncationCheckDirective],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <span
      appTruncationCheck
      #check="truncation"
      style="display: inline-block; width: 40px; overflow: hidden; white-space: nowrap"
      >{{ text }}</span
    >
    <i class="state">{{ check.truncated() }}</i>
  `,
})
class NoInputHostComponent {
  readonly text = LONG_TEXT;
}

describe('TruncationCheckDirective', () => {
  const settle = async (fixture: ComponentFixture<unknown>): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    fixture.detectChanges();
  };

  const state = (fixture: ComponentFixture<unknown>): string =>
    fixture.nativeElement.querySelector('.state').textContent.trim();

  describe('with the text bound', () => {
    let fixture: ComponentFixture<HostComponent>;

    beforeEach(async () => {
      await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
      fixture = TestBed.createComponent(HostComponent);
    });

    it('reports text that fits as not truncated', async () => {
      await settle(fixture);
      expect(state(fixture)).toBe('false');
    });

    it('reports text wider than its box as truncated', async () => {
      fixture.componentInstance.text.set(LONG_TEXT);
      await settle(fixture);
      expect(state(fixture)).toBe('true');
    });

    it('re-checks when the text changes', async () => {
      fixture.componentInstance.text.set(LONG_TEXT);
      await settle(fixture);
      fixture.componentInstance.text.set('Short');
      await settle(fixture);
      expect(state(fixture)).toBe('false');
    });

    it('re-checks when the box resizes', async () => {
      fixture.componentInstance.text.set(LONG_TEXT);
      await settle(fixture);
      fixture.componentInstance.width.set(1000);
      await settle(fixture);
      expect(state(fixture)).toBe('false');
    });
  });

  it('works without a bound text', async () => {
    await TestBed.configureTestingModule({ imports: [NoInputHostComponent] }).compileComponents();
    const fixture = TestBed.createComponent(NoInputHostComponent);
    await settle(fixture);
    expect(state(fixture)).toBe('true');
  });
});
