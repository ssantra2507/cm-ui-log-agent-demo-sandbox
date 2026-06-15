import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { PageNotFoundComponent } from './page-not-found.component';
import { pageNotFound } from 'src/cm-core/classes/constant';

describe('PageNotFoundComponent', () => {
  let component: PageNotFoundComponent;
  let fixture: ComponentFixture<PageNotFoundComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [PageNotFoundComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(PageNotFoundComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have PAGENOTFOUND set to the pageNotFound constant', () => {
      expect(component.PAGENOTFOUND).toEqual(pageNotFound);
    });

    it('should have PAGENOTFOUND.code as 404', () => {
      expect(component.PAGENOTFOUND.code).toBe(404);
    });

    it('should have PAGENOTFOUND.header defined', () => {
      expect(component.PAGENOTFOUND.header).toBe('File or directory not found.');
    });
  });

  describe('ngOnInit', () => {
    it('should execute without error', () => {
      expect(() => component.ngOnInit()).not.toThrow();
    });
  });
});
