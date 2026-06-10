export class ColorPicker {
  constructor() {
    this.currentColor = '#000000';
    this.onChange = null;

    this.swatches = document.querySelectorAll('.color-swatch');
    this.customInput = document.getElementById('custom-color');

    this.bindEvents();
  }

  bindEvents() {
    this.swatches.forEach(swatch => {
      swatch.addEventListener('click', () => {
        this.setColor(swatch.dataset.color);
        this.swatches.forEach(s => s.classList.remove('active'));
        swatch.classList.add('active');
      });
    });

    this.customInput.addEventListener('input', (e) => {
      this.setColor(e.target.value);
      this.swatches.forEach(s => s.classList.remove('active'));
    });
  }

  setColor(color) {
    this.currentColor = color;
    this.customInput.value = color;
    this.onChange?.(color);
  }
}
