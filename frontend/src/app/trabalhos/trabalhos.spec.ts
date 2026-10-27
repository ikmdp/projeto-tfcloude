import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Trabalhos } from './trabalhos';

describe('Trabalhos', () => {
  let component: Trabalhos;
  let fixture: ComponentFixture<Trabalhos>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Trabalhos],
    }).compileComponents();

    fixture = TestBed.createComponent(Trabalhos);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
