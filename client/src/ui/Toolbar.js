export class Toolbar {
  constructor() {
    this.currentTool = 'pencil';
    this.onToolChange = null;
    this.onUndo = null;
    this.onRedo = null;
    this.onClear = null;
    this.onImageInsert = null;

    this.toolBtns = document.querySelectorAll('.tool-btn[data-tool]');
    this.btnUndo = document.getElementById('btn-undo');
    this.btnRedo = document.getElementById('btn-redo');
    this.btnClear = document.getElementById('btn-clear');
    this.imageInput = document.getElementById('image-input');

    this.bindEvents();
  }

  bindEvents() {
    this.toolBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const tool = btn.dataset.tool;
        if (tool === 'image') {
          this.imageInput.click();
          return;
        }
        this.setActiveTool(tool);
      });
    });

    this.btnUndo.addEventListener('click', () => this.onUndo?.());
    this.btnRedo.addEventListener('click', () => this.onRedo?.());
    this.btnClear.addEventListener('click', () => this.onClear?.());

    this.imageInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) {
        this.onImageInsert?.(file);
        this.imageInput.value = '';
      }
    });
  }

  setActiveTool(tool) {
    this.currentTool = tool;
    this.toolBtns.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tool === tool);
    });
    this.onToolChange?.(tool);
  }
}
