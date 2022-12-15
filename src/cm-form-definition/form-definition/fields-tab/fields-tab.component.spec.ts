import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalService } from 'ngx-bootstrap/modal';

import { FieldsTabComponent } from './fields-tab.component';

xdescribe('FieldsTabComponent', () => {
  let component: FieldsTabComponent;
  let fixture: ComponentFixture<FieldsTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ FieldsTabComponent ],
      providers: [
        BsModalService
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(FieldsTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
