import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DocumentListPopupComponent } from './document-list-popup.component';

describe('DocumentListPopupComponent', () => {
  let component: DocumentListPopupComponent;
  let fixture: ComponentFixture<DocumentListPopupComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [],
    }).compileComponents();

    fixture = TestBed.createComponent(DocumentListPopupComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
