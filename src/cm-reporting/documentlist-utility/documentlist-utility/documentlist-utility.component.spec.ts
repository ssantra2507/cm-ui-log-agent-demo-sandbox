import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DocumentlistUtilityComponent } from './documentlist-utility.component';

describe('DocumentlistUtilityComponent', () => {
  let component: DocumentlistUtilityComponent;
  let fixture: ComponentFixture<DocumentlistUtilityComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DocumentlistUtilityComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(DocumentlistUtilityComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
