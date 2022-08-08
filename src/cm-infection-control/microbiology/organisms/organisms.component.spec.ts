import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MicrobiologyOrganismsComponent } from './organisms.component';

describe('MicrobiologyOrganismsComponent', () => {
  let component: MicrobiologyOrganismsComponent;
  let fixture: ComponentFixture<MicrobiologyOrganismsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [MicrobiologyOrganismsComponent],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(MicrobiologyOrganismsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
