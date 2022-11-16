import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MicrobiologyOrganismsComponent } from './organisms.component';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { BsModalService, BsModalRef, ModalModule } from 'ngx-bootstrap/modal';
import { ChangeDetectorRef } from '@angular/core';

describe('MicrobiologyOrganismsComponent', () => {
  let component: MicrobiologyOrganismsComponent;
  let fixture: ComponentFixture<MicrobiologyOrganismsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [MicrobiologyOrganismsComponent],
      imports: [ModalModule.forRoot()],
      providers: [
        { provider: MidasTabPushComponent, useClass: MicrobiologyOrganismsComponent },
        BsModalService,
        BsModalRef,
        ChangeDetectorRef,
      ],
      teardown: { destroyAfterEach: false },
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
