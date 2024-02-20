import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ChangeDetectorRef } from '@angular/core';
import { HtmlTabComponent } from './html-tab.component';
import { Utilities } from 'src/cm-core/classes/utilities';

describe('HtmlTabComponent', () => {
  let component: HtmlTabComponent;
  let fixture: ComponentFixture<HtmlTabComponent>;
  let modalService: BsModalService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [HtmlTabComponent],
      providers: [BsModalService, ChangeDetectorRef],
    }).compileComponents();

    fixture = TestBed.createComponent(HtmlTabComponent);
    component = fixture.componentInstance;
    modalService = TestBed.inject(BsModalService);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
  describe(`ngOnInit`, () => {
    it(`should Initialize Page Tracking`, () => {
      component.ngOnInit();
    });
    it('should update charCounter correctly', () => {
      const eventValue = '10';
      component.updateCharCount(eventValue);
      expect(component.charCounter).toBe(eventValue);
    });
    it('should call checkSpelling', () => {
      spyOn(Utilities, 'refreshKeyotiControls');
      //component.spellCheckerInit = true;
      component.checkSpelling();
      expect(Utilities.refreshKeyotiControls).toHaveBeenCalled();
    });
  });
});
