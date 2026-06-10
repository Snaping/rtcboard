export class ThicknessSlider {
  constructor() {
    this.value = 3;
    this.onChange = null;

    this.slider = document.getElementById('thickness-slider');
    this.preview = document.getElementById('thickness-preview');

    this.updatePreview();
    this.bindEvents();
  }

  bindEvents() {
    this.slider.addEventListener('input', (e) => {
      this.value = parseInt(e.target.value, 10);
      this.updatePreview();
      this.onChange?.(this.value);
    });
  }

  updatePreview() {
    const size = Math.max(4, this.value);
    this.preview.style.cssText = '';
    const after = this.preview.querySelector('::after') || this.preview;
    this.preview.setAttribute('style', `--size: ${size}px`);
    this.preview.style.setProperty('--size', size + 'px');
    // 通过伪元素显示
    if (!this.styleEl) {
      this.styleEl = document.createElement('style');
      document.head.appendChild(this.styleEl);
    }
    this.styleEl.textContent = `.thickness-preview::after { width: ${size}px; height: ${size}px; }`;
  }
}
