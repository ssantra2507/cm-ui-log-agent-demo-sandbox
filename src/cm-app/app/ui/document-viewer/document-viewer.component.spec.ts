import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { DocumentViewerComponent } from './document-viewer.component';
import { HttpClient } from '@angular/common/http';
import { ModalModule, BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { DocumentListPopupComponent } from '../document-list-popup/document-list-popup.component';

describe('DocumentViewerComponent', () => {
  let component: DocumentViewerComponent;
  let fixture: ComponentFixture<DocumentViewerComponent>;
  let modalServiceSpy: jasmine.SpyObj<BsModalService>;

  beforeEach(async () => {
    modalServiceSpy = jasmine.createSpyObj('BsModalService', ['show']);

    await TestBed.configureTestingModule({
      imports: [HttpClientTestingModule, ModalModule.forRoot(), BrowserAnimationsModule],
      providers: [{ provide: BsModalService, useValue: modalServiceSpy }],
    }).compileComponents();

    fixture = TestBed.createComponent(DocumentViewerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should set documentName to "Denial letter" when loadDocumentName is called', () => {
    component.loadDocumentName();
    expect(component.documentName).toBe('Denial letter');
  });

  it('should toggle showDownloadOptions and call detectChanges', () => {
    const event = new MouseEvent('click');
    spyOn(event, 'stopPropagation');

    component.showDownloadOptions = false;
    component.showDocumentListOptions = true;

    component.toggleDownloadDropdown(event);

    expect(event.stopPropagation).toHaveBeenCalled();
    expect(component.showDownloadOptions).toBeTrue();
    expect(component.showDocumentListOptions).toBeFalse();
  });

  it('should toggle showDocumentListOptions and call detectChanges', () => {
    const event = new MouseEvent('click');
    spyOn(event, 'stopPropagation');

    component.showDocumentListOptions = false;
    component.showDownloadOptions = true;

    component.toggleDocumentListDropdown(event);

    expect(event.stopPropagation).toHaveBeenCalled();
    expect(component.showDocumentListOptions).toBeTrue();
    expect(component.showDownloadOptions).toBeFalse();
  });

  it('should call openDocumentListPopup and emit event when onDownloadOptionSelected is triggered', () => {
    spyOn(component, 'openDocumentListPopup');
    spyOn(component.getEpisode, 'emit');

    const event = { detail: 1 };
    component.onDownloadOptionSelected(event);

    expect(component.openDocumentListPopup).toHaveBeenCalledWith(
      'Select documents to download',
      'Download selected documents'
    );
    expect(component.getEpisode.emit).toHaveBeenCalledWith(jasmine.objectContaining({ key: 1 }));
    expect(component.showDownloadOptions).toBeFalse();
    expect(component.listRenderKey).toBe(1);
  });

  it('should call openDocumentListPopup and emit event when onDocumentOptionSelected is triggered', () => {
    spyOn(component, 'openDocumentListPopup');
    spyOn(component.getEpisode, 'emit');

    const event = { detail: 1 };
    component.onDocumentOptionSelected(event);

    expect(component.openDocumentListPopup).toHaveBeenCalledWith(
      'Add documents to the document list',
      'Add selected documents'
    );
    expect(component.getEpisode.emit).toHaveBeenCalledWith({
      key: 1,
      icon: 'si-file-plus-2',
      text: 'Add selected documents to the document list',
    });
    expect(component.showDocumentListOptions).toBeFalse();
    expect(component.listRenderKey).toBe(1);
  });

  it('should call modalService.show with correct config in openDocumentListPopup', () => {
    const mockModalRef = {} as BsModalRef;
    modalServiceSpy.show.and.returnValue(mockModalRef);

    const title = 'Test Title';
    const buttonText = 'Submit';

    component.openDocumentListPopup(title, buttonText);

    expect(modalServiceSpy.show).toHaveBeenCalledWith(DocumentListPopupComponent, {
      class: 'document-list-modal',
      backdrop: true,
      keyboard: true,
      initialState: {
        modalData: {
          popupTitle: title,
          actionBtnText: buttonText,
        },
      },
    });

    // Using bracket notation to access private property
    expect((component as any).popupRef).toBe(mockModalRef);
  });

  it('should hide both dropdowns and call detectChanges if clicked outside target elements', () => {
    const fakeTarget = document.createElement('div');
    const event = new MouseEvent('click');
    Object.defineProperty(event, 'target', { value: fakeTarget });

    component.showDownloadOptions = true;
    component.showDocumentListOptions = true;

    component.onDocumentClick(event);

    expect(component.showDownloadOptions).toBeFalse();
    expect(component.showDocumentListOptions).toBeFalse();
  });
});
