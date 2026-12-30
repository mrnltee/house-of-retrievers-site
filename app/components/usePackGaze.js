import { useEffect } from "react";
import { HEADS, gaze } from "../lib/packGaze.mjs";

const PAD = 0.12; // room around the picture, as a share of its width, for a head that leans past its edge
const VERTEX = "attribute vec2 a;varying vec2 q;uniform vec2 size;uniform float pad;void main(){gl_Position=vec4(a,0.,1.);q=vec2(a.x+1.,1.-a.y)*.5*(size+2.*pad)-pad;}";
// Bends the painting at the neck, so there is no cut-out head and no seam. q and p are in picture pixels.
const FRAGMENT = `precision highp float;varying vec2 q;uniform sampler2D art;uniform vec2 size,head;uniform vec3 neck,look;uniform float radius;
void main(){
  vec2 pivot=vec2(neck.x,neck.z),p=q;
  for(int i=0;i<5;i++){
    float w=1.-smoothstep(neck.y-(neck.z-neck.y)*.5,neck.z,p.y),t=-look.x*w;
    vec2 d=q-pivot-vec2(look.y*size.x*.022*w,0.);
    p=pivot+mat2(cos(t),sin(t),-sin(t),cos(t))*d;
  }
  float f=max(0.,1.-dot(p-head,p-head)/(radius*radius));
  p-=look.yz*vec2(.045,.03)*size.x*f*f;
  vec2 uv=p/size;
  gl_FragColor=(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)?vec4(0.):texture2D(art,uv);
}`;

function painter() {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { failIfMajorPerformanceCaveat: true, preserveDrawingBuffer: true }); // no graphics chip: plain pictures
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(gl.getAttribLocation(program, "a"), 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const places = Object.fromEntries(["size", "pad", "head", "neck", "radius", "look"].map((name) => [name, gl.getUniformLocation(program, name)]));
  const at = (name) => places[name];
  const textures = new Map();

  return {
    lost: () => gl.isContextLost(),
    end: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
    paint(dog, img, out, look) {
      const { head, neck, radius } = HEADS[dog];
      const w = img.naturalWidth, h = img.naturalHeight, pad = w * PAD;
      const scale = Math.min(1.5, (img.clientWidth * Math.min(devicePixelRatio, 2)) / w);
      const W = Math.round((w + 2 * pad) * scale), H = Math.round((h + 2 * pad) * scale);
      if (canvas.width < W || canvas.height < H) { canvas.width = Math.max(canvas.width, W); canvas.height = Math.max(canvas.height, H); }
      if (!textures.has(dog)) {
        textures.set(dog, gl.createTexture());
        gl.bindTexture(gl.TEXTURE_2D, textures.get(dog));
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        for (const [key, value] of [["WRAP_S", "CLAMP_TO_EDGE"], ["WRAP_T", "CLAMP_TO_EDGE"], ["MIN_FILTER", "LINEAR"]]) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${key}`], gl[value]);
      }
      gl.bindTexture(gl.TEXTURE_2D, textures.get(dog));
      gl.viewport(0, 0, W, H);
      gl.uniform2f(at("size"), w, h);
      gl.uniform1f(at("pad"), pad);
      gl.uniform2f(at("head"), head[0] * w, head[1] * h);
      gl.uniform3f(at("neck"), neck[0] * w, neck[1] * h, neck[2] * h);
      gl.uniform1f(at("radius"), radius * w);
      gl.uniform3f(at("look"), ...look);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (out.width !== W || out.height !== H) { out.width = W; out.height = H; }
      const ctx = out.getContext("2d");
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(canvas, 0, canvas.height - H, W, H, 0, 0, W, H);
    },
  };
}

/**
 * The dogs in the hero watch the visitor's cursor. Only with a mouse and without reduced motion; the plain pictures
 * stay until the first move, and without WebGL. Nothing runs once the heads have settled.
 */
export default function usePackGaze(hero) {
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return undefined;
    const section = hero.current;
    const looks = new Map();
    let brush, ball = null, frame = 0;

    const tick = () => {
      frame = 0;
      brush ??= painter() ?? false;
      const pack = section.querySelectorAll(".promise-dog");
      if (!brush || brush.lost()) { pack.forEach((el) => el.classList.remove("is-watching")); return; }
      let moving = false;
      pack.forEach((el, i) => {
        const [img, out] = el.children;
        const box = el.getBoundingClientRect();
        if (!box.width || !img.complete || !img.naturalWidth) return;
        const { dog, flip } = el.dataset;
        const { head, faces } = HEADS[dog];
        const mirror = flip === "true" ? -1 : 1;
        const x = box.left + box.width * (mirror > 0 ? head[0] : 1 - head[0]);
        const aim = ball ? gaze(faces, (ball.x - x) * mirror, ball.y - box.top - box.height * head[1]) : [0, 0, 0];
        const now = looks.get(dog) ?? [0, 0, 0];
        const ease = 0.09 + (i % 3) * 0.025; // not all at once
        const next = now.map((n, k) => (Math.abs(aim[k] - n) < 0.002 ? aim[k] : n + (aim[k] - n) * ease));
        if (next.some((n, k) => n !== now[k])) moving = true;
        else if (el.classList.contains("is-watching")) return;
        looks.set(dog, next);
        brush.paint(dog, img, out, next);
        el.classList.add("is-watching");
      });
      if (moving) wake();
    };
    const wake = () => { frame ||= requestAnimationFrame(tick); };
    const move = (event) => { if (event.pointerType === "mouse") { ball = { x: event.clientX, y: event.clientY }; wake(); } };
    const leave = () => { ball = null; wake(); };
    section.addEventListener("pointermove", move);
    section.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      section.removeEventListener("pointermove", move);
      section.removeEventListener("pointerleave", leave);
      if (brush) brush.end();
    };
  }, [hero]);
}
