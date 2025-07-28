import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GenerateDocumentsComponent } from './generate-documents.component';

describe('GenerateDocumentsComponent', () => {
  let component: GenerateDocumentsComponent;
  let fixture: ComponentFixture<GenerateDocumentsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GenerateDocumentsComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(GenerateDocumentsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // describe('onGenerateButtonClick', () => {
  //   it('should emit isFormValid event', () => {
  //     spyOn(component.isFormValid, 'emit');

  //     component.onGenerateButtonClick();

  //     expect(component.isFormValid.emit).toHaveBeenCalled();
  //   });
  // });

  describe('toolsMenuSelected', () => {
    let mockPanel: any;

    beforeEach(() => {
      mockPanel = {
        visible: false,
        show: jasmine.createSpy('show'),
        hide: jasmine.createSpy('hide'),
      };
      component.Overlay = { nativeElement: mockPanel } as any;
    });

    it('should call hide() when panel is visible', () => {
      mockPanel.visible = true;

      component.toolsMenuSelected();

      expect(mockPanel.hide).toHaveBeenCalled();
      expect(mockPanel.show).not.toHaveBeenCalled();
    });

    it('should call show() when panel is not visible', () => {
      mockPanel.visible = false;

      component.toolsMenuSelected();

      expect(mockPanel.show).toHaveBeenCalled();
      expect(mockPanel.hide).not.toHaveBeenCalled();
    });
  });
});
