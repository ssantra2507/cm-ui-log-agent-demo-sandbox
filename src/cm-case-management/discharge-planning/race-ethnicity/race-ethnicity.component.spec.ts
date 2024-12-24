import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RaceEthnicityComponent } from './race-ethnicity.component';

describe('RaceEthnicityComponent', () => {
  let component: RaceEthnicityComponent;
  let fixture: ComponentFixture<RaceEthnicityComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RaceEthnicityComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(RaceEthnicityComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
