import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewAgencyDetailsComponent } from './view-agency-details.component';

describe('ViewAgencyDetailsComponent', () => {
  let component: ViewAgencyDetailsComponent;
  let fixture: ComponentFixture<ViewAgencyDetailsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ViewAgencyDetailsComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(ViewAgencyDetailsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
