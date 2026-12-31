// Gets a small picture back from the graphics chip without the game standing still for it.
// Three.js' own way (`readRenderTargetPixelsAsync`) waits until the chip has the picture, and then takes it at any moment. Taking it still waits until the browser has worked through everything that the game
// sent in between, such as the picture that was just drawn: 70 to 110 ms in a fight on a computer with a fast graphics card. So this takes it at the beginning of a picture, and only if nothing was waiting there any more.
import * as THREE from 'three';

/** After so many pictures it is taken anyway, for a computer whose graphics chip is never done in time. */
const MOST = 240;
interface Asked { buffer: WebGLBuffer; data: Uint8Array; pictures: number; done(): void; failed(why: Error): void }

export class ReadBack {
  private readonly gl: WebGL2RenderingContext;
  private readonly asked: Asked[] = [];
  /** Everything up to the end of the last picture. */
  private sent: WebGLSync | null = null;
  constructor(private readonly renderer: THREE.WebGLRenderer) { this.gl = renderer.getContext() as WebGL2RenderingContext; }

  /** Asks for a square that was just drawn. Fills `data`, some pictures later. */
  ask(target: THREE.WebGLRenderTarget, size: number, data: Uint8Array): Promise<void> {
    const { gl, renderer: { state, properties } } = this, frame = (properties.get(target) as { __webglFramebuffer?: WebGLFramebuffer }).__webglFramebuffer, buffer = gl.createBuffer();
    if (!frame || !buffer) return Promise.reject(new Error('Nothing to read'));
    state.bindFramebuffer(gl.READ_FRAMEBUFFER, frame);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer); gl.bufferData(gl.PIXEL_PACK_BUFFER, data.byteLength, gl.STREAM_READ);
    gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    this.mark();
    return new Promise((done, failed) => { this.asked.push({ buffer, data, pictures: 0, done, failed }); });
  }
  /** Call at the beginning of each picture, before anything is drawn. */
  look() {
    const [first] = this.asked, { gl, sent } = this;
    if (!first) return;
    first.pictures++;
    const says = sent && gl.clientWaitSync(sent, 0, 0), free = says === gl.ALREADY_SIGNALED || says === gl.CONDITION_SATISFIED;
    if (sent) { gl.deleteSync(sent); this.sent = null; }
    if (free || first.pictures > MOST || gl.isContextLost()) {
      this.asked.shift();
      if (gl.isContextLost()) first.failed(new Error('The graphics chip was lost'));
      else { gl.bindBuffer(gl.PIXEL_PACK_BUFFER, first.buffer); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, first.data); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); first.done(); }
      gl.deleteBuffer(first.buffer);
    }
    if (this.asked.length) this.mark();
  }
  /** Once this picture's code is done, notes how far the chip has to come. */
  private mark() { queueMicrotask(() => { if (!this.sent) { this.sent = this.gl.fenceSync(this.gl.SYNC_GPU_COMMANDS_COMPLETE, 0); this.gl.flush(); } }); }
}
