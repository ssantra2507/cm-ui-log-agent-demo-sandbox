import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GenerateDocumentDictlookupComponent } from './generate-document-dictlookup.component';

describe('GenerateComponentDictlookupComponent', () => {
  let component: GenerateDocumentDictlookupComponent;
  let fixture: ComponentFixture<GenerateDocumentDictlookupComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GenerateDocumentDictlookupComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(GenerateDocumentDictlookupComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
