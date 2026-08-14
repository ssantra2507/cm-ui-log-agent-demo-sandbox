import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { HelpService } from 'src/cm-help/service/help.service';

import { FormHeaderComponent } from './form-header.component';

describe('FormHeaderComponent', () => {
  let component: FormHeaderComponent;
  let fixture: ComponentFixture<FormHeaderComponent>;
  let helpServiceSpy: jasmine.SpyObj<HelpService>;

  beforeEach(async () => {
    helpServiceSpy = jasmine.createSpyObj<HelpService>('HelpService', ['loadHelpDocument']);

    await TestBed.configureTestingModule({
      imports: [FormHeaderComponent],
      providers: [{ provide: HelpService, useValue: helpServiceSpy }],
    }).compileComponents();

    fixture = TestBed.createComponent(FormHeaderComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('title', 'Certification');
    fixture.detectChanges();
  });

  /**
   * Reads a button's label. `[text]="..."` binds as a DOM property on the custom element, while a
   * static `text="..."` lands as an attribute — check the property first, then fall back.
   */
  const labelOf = (el: Element): string | null =>
    (el as HTMLElement & { text?: string }).text ?? el.getAttribute('text');

  /** Finds a rendered tools button by its label */
  const buttonByText = (text: string): HTMLElement =>
    Array.from(fixture.nativeElement.querySelectorAll('sympl-tertiary-button')).find(
      (el: Element) => labelOf(el) === text
    ) as HTMLElement;

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render the title', () => {
    expect(fixture.nativeElement.querySelector('.page-title').textContent.trim()).toBe('Certification');
  });

  it('should apply form-top-bar by default and drop it when useTopBarHeight is false', () => {
    expect(fixture.nativeElement.querySelector('.form-top-bar')).toBeTruthy();

    fixture.componentRef.setInput('useTopBarHeight', false);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.form-top-bar')).toBeNull();
    expect(fixture.nativeElement.querySelector('.container-fluid')).toBeTruthy();
  });

  it('should add flex-wrap to the tools group when wrapTools is true', () => {
    expect(fixture.nativeElement.querySelector('.tools-container.flex-wrap')).toBeNull();

    fixture.componentRef.setInput('wrapTools', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.tools-container.flex-wrap')).toBeTruthy();
  });

  it('should hide all optional tools by default', () => {
    expect(fixture.nativeElement.querySelectorAll('sympl-tertiary-button').length).toBe(0);
  });

  it('should hide the Document list button when documentLength is null', () => {
    expect(component.documentLength()).toBeNull();
    expect(buttonByText('Document list (0)')).toBeUndefined();
  });

  it('should show the Document list button with the count when documentLength is set', () => {
    fixture.componentRef.setInput('documentLength', 3);
    fixture.detectChanges();

    expect(buttonByText('Document list (3)')).toBeTruthy();
  });

  it('should show the Document list button when documentLength is zero', () => {
    fixture.componentRef.setInput('documentLength', 0);
    fixture.detectChanges();

    expect(buttonByText('Document list (0)')).toBeTruthy();
  });

  it('should emit documentList when the Document list button is clicked', () => {
    fixture.componentRef.setInput('documentLength', 1);
    fixture.detectChanges();
    let emitted = false;
    component.documentList.subscribe(() => (emitted = true));

    buttonByText('Document list (1)').click();

    expect(emitted).toBeTrue();
  });

  it('should emit toggleComments when the Comments button is clicked', () => {
    fixture.componentRef.setInput('showComments', true);
    fixture.detectChanges();
    let emitted = false;
    component.toggleComments.subscribe(() => (emitted = true));

    buttonByText('Comments').click();

    expect(emitted).toBeTrue();
  });

  it('should load the help topic when helpDocumentKey is provided', () => {
    fixture.componentRef.setInput('showHelp', true);
    fixture.componentRef.setInput('helpDocumentKey', 'HCMCertification_HCMCert');
    fixture.detectChanges();
    let emitted = false;
    component.helpRequested.subscribe(() => (emitted = true));

    buttonByText('Help').click();

    expect(helpServiceSpy.loadHelpDocument).toHaveBeenCalledWith('HCMCertification_HCMCert');
    expect(emitted).toBeFalse();
  });

  it('should emit helpRequested when no helpDocumentKey is provided', () => {
    fixture.componentRef.setInput('showHelp', true);
    fixture.detectChanges();
    let emitted = false;
    component.helpRequested.subscribe(() => (emitted = true));

    buttonByText('Help').click();

    expect(helpServiceSpy.loadHelpDocument).not.toHaveBeenCalled();
    expect(emitted).toBeTrue();
  });

  it('should update the Document list label when the count changes', () => {
    fixture.componentRef.setInput('documentLength', 1);
    fixture.detectChanges();
    expect(buttonByText('Document list (1)')).toBeTruthy();

    fixture.componentRef.setInput('documentLength', 4);
    fixture.detectChanges();

    expect(buttonByText('Document list (4)')).toBeTruthy();
    expect(buttonByText('Document list (1)')).toBeUndefined();
  });

  it('should hide the Document list button again when documentLength returns to null', () => {
    fixture.componentRef.setInput('documentLength', 2);
    fixture.detectChanges();
    expect(buttonByText('Document list (2)')).toBeTruthy();

    fixture.componentRef.setInput('documentLength', null);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('sympl-tertiary-button').length).toBe(0);
  });

  it('should render Help last, after the other tools', () => {
    fixture.componentRef.setInput('documentLength', 2);
    fixture.componentRef.setInput('showComments', true);
    fixture.componentRef.setInput('showHelp', true);
    fixture.detectChanges();

    const labels = Array.from(fixture.nativeElement.querySelectorAll('sympl-tertiary-button')).map((el: Element) =>
      labelOf(el)
    );

    expect(labels).toEqual(['Document list (2)', 'Comments', 'Help']);
  });

  describe('with an unavailable HelpService', () => {
    // `HelpService` is `providedIn: 'root'`, so the token always resolves in a real app; the guard in
    // onHelp() covers a null-valued provider (e.g. a test or host that stubs it out).
    beforeEach(async () => {
      TestBed.resetTestingModule();
      await TestBed.configureTestingModule({
        imports: [FormHeaderComponent],
        providers: [{ provide: HelpService, useValue: null }],
      }).compileComponents();

      fixture = TestBed.createComponent(FormHeaderComponent);
      component = fixture.componentInstance;
      fixture.componentRef.setInput('title', 'Certification');
      fixture.componentRef.setInput('showHelp', true);
      fixture.componentRef.setInput('helpDocumentKey', 'HCMCertification_HCMCert');
      fixture.detectChanges();
    });

    it('should not throw when Help is clicked and the service is unavailable', () => {
      expect(() => buttonByText('Help').click()).not.toThrow();
    });

    it('should not emit helpRequested when a topic was configured', () => {
      let emitted = false;
      component.helpRequested.subscribe(() => (emitted = true));

      buttonByText('Help').click();

      expect(emitted).toBeFalse();
    });
  });

  describe('content projection', () => {
    @Component({
      standalone: true,
      imports: [FormHeaderComponent],
      template: `<cm-form-header title="Support Services" [documentLength]="1" [showHelp]="true">
        <span titleAfter id="after-title">History</span>
        <span toolsStart id="tools-start">Careport</span>
        <span toolsMain id="tools-main">Generate</span>
        <span toolsEnd id="tools-end">Extra</span>
      </cm-form-header>`,
    })
    class HostComponent {}

    it('should project all four slots', () => {
      const hostFixture = TestBed.createComponent(HostComponent);
      hostFixture.detectChanges();

      expect(hostFixture.nativeElement.querySelector('#after-title')).toBeTruthy();
      expect(hostFixture.nativeElement.querySelector('#tools-start')).toBeTruthy();
      expect(hostFixture.nativeElement.querySelector('#tools-main')).toBeTruthy();
      expect(hostFixture.nativeElement.querySelector('#tools-end')).toBeTruthy();
    });

    it('should project titleAfter inside the title container', () => {
      const hostFixture = TestBed.createComponent(HostComponent);
      hostFixture.detectChanges();

      expect(hostFixture.nativeElement.querySelector('.title-container #after-title')).toBeTruthy();
    });

    it('should project toolsStart and toolsMain before Document list, and toolsEnd before Help', () => {
      const hostFixture = TestBed.createComponent(HostComponent);
      hostFixture.detectChanges();

      const tools = hostFixture.debugElement.query(By.css('.tools-container')).nativeElement as HTMLElement;
      const order = Array.from(tools.children).map((el) => el.id || labelOf(el));

      expect(order).toEqual(['tools-start', 'tools-main', 'Document list (1)', 'tools-end', 'Help']);
    });
  });
});
