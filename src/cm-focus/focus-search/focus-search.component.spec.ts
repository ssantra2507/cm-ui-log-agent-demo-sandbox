import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FocusSearchComponent } from './focus-search.component';

describe('FocusSearchComponent', () => {
  let component: FocusSearchComponent;
  let fixture: ComponentFixture<FocusSearchComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FocusSearchComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(FocusSearchComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
