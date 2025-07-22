import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GenerateComponentDictlookupComponent } from './generate-document-dictlookup.component';

describe('GenerateComponentDictlookupComponent', () => {
  let component: GenerateComponentDictlookupComponent;
  let fixture: ComponentFixture<GenerateComponentDictlookupComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GenerateComponentDictlookupComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(GenerateComponentDictlookupComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
