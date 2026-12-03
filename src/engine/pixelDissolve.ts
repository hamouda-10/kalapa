export class PixelDissolve {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private vw = 0;
  private vh = 0;
  private cs = 12;
  private cols = 0;
  private rows = 0;
  private rands: Float32Array = new Float32Array(0);

  private lastP = -1;
  private lastColor = '';
  private lastCx = -1;
  private lastCy = -1;
  private visible = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) {
      throw new Error('Could not initialize 2D context for dissolve canvas');
    }
    this.ctx = ctx;
    this.canvas.style.visibility = 'hidden';
  }

  resize(vw: number, vh: number): void {
    if (vw === this.vw && vh === this.vh) return;
    this.vw = vw;
    this.vh = vh;
    this.canvas.width = vw;
    this.canvas.height = vh;

    this.cs = Math.max(9, Math.round(0.012 * vw));
    this.cols = Math.ceil(vw / this.cs);
    this.rows = Math.ceil(vh / this.cs);

    const total = this.cols * this.rows;
    this.rands = new Float32Array(total);
    let seed = 7;
    for (let i = 0; i < total; i++) {
      seed = (seed * 16807) % 2147483647;
      this.rands[i] = (seed - 1) / 2147483646;
    }

    // Force redraw on next render
    this.lastP = -1;
  }

  render(
    rawP: number,
    color: string,
    cx: number,
    cy: number,
    reducedMotion: boolean
  ): void {
    const p = reducedMotion ? (rawP >= 0.5 ? 1 : 0) : rawP <= 0 ? 0 : rawP >= 1 ? 1 : rawP;

    if (p <= 0) {
      if (this.visible) {
        this.ctx.clearRect(0, 0, this.vw, this.vh);
        this.canvas.style.visibility = 'hidden';
        this.visible = false;
        this.lastP = 0;
      }
      return;
    }

    const qCx = Math.round(cx);
    const qCy = Math.round(cy);
    if (
      Math.abs(p - this.lastP) < 0.0005 &&
      color === this.lastColor &&
      qCx === this.lastCx &&
      qCy === this.lastCy &&
      this.visible
    ) {
      return;
    }

    this.lastP = p;
    this.lastColor = color;
    this.lastCx = qCx;
    this.lastCy = qCy;

    if (!this.visible) {
      this.canvas.style.visibility = 'visible';
      this.visible = true;
    }

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.vw, this.vh);
    ctx.fillStyle = color;

    if (p >= 1) {
      ctx.fillRect(0, 0, this.vw, this.vh);
      return;
    }

    const cs = this.cs;
    const drawSize = cs + 1;
    const half = cs * 0.5;
    const maxDist = Math.max(
      Math.hypot(qCx, qCy),
      Math.hypot(this.vw - qCx, qCy),
      Math.hypot(qCx, this.vh - qCy),
      Math.hypot(this.vw - qCx, this.vh - qCy),
      1
    );
    const invMaxDist = 0.6 / maxDist;

    let idx = 0;
    for (let r = 0; r < this.rows; r++) {
      const py = r * cs;
      const dy = py + half - qCy;
      const dy2 = dy * dy;
      for (let c = 0; c < this.cols; c++) {
        const px = c * cs;
        const dx = px + half - qCx;
        const dist = Math.sqrt(dx * dx + dy2);
        const threshold = dist * invMaxDist + 0.4 * this.rands[idx++];
        if (threshold < p) {
          ctx.fillRect(px, py, drawSize, drawSize);
        }
      }
    }
  }
}
