'use client';
import { useEffect, useRef } from 'react';

// "Mesh drift" (21st.dev Shader Builder, 9 Dec), trimmed to the settings the site uses:
// 4 greys, scale 1.16, intensity .34, contrast 1.16, grain .09, cursor swirl.
// Full original source: docs/ideas/05-background-mesh-drift.md.
const FRAG = `
precision highp float;
uniform vec2 u_res; uniform float u_time; uniform vec3 u_mouse; // xy -1..1, z presence
const vec3 C0=vec3(.063), C1=vec3(.961), C2=vec3(.690), C3=vec3(.227);
float grain(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
vec2 ctr(float i,float t){return vec2(sin(t*(.21+i*.071)+i*2.4+1453.),cos(t*(.17+i*.093)+i*1.7))*(.45+.34*.35);}
void main(){
  float m=min(u_res.x,u_res.y);
  vec2 p=(gl_FragCoord.xy-.5*u_res)/m;
  if(u_mouse.z>.001){
    vec2 c=.5*u_mouse.xy*u_res/m, d=p-c;
    float k=u_mouse.z*(1.-smoothstep(0.,.46,length(d)))*.65*2.2;
    p=c+mat2(cos(k),-sin(k),sin(k),cos(k))*d;
  }
  p*=1.16;
  vec3 acc=C0*.15; float tot=.15;
  vec3 cs[4]; cs[0]=C0; cs[1]=C1; cs[2]=C2; cs[3]=C3;
  for(int i=0;i<4;i++){vec2 q=p-ctr(float(i),u_time);float w=exp(-dot(q,q)*6.);acc+=cs[i]*w;tot+=w;}
  vec3 col=(acc/tot-.5)*1.16+.5;
  col+=(grain(gl_FragCoord.xy+vec2(1453.*17.,1453.*31.))-.5)*.09;
  gl_FragColor=vec4(clamp(col,0.,1.),1.);
}`;
const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';

// Draws only while `running` is true; the parent fades and stops it after the intro.
export default function Mesh({ running }: { running: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const runRef = useRef(running);
  runRef.current = running;

  useEffect(() => {
    const cv = ref.current!;
    const gl = cv.getContext('webgl', { antialias: false });
    if (!gl) return; // black fallback
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
      return s;
    };
    const pr = gl.createProgram()!;
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(pr)); return; }
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'a');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uRes = gl.getUniformLocation(pr, 'u_res'), uTime = gl.getUniformLocation(pr, 'u_time'), uMouse = gl.getUniformLocation(pr, 'u_mouse');

    const mouse = { x: 0, y: 0, p: 0, tp: 0 };
    const onMove = (e: PointerEvent) => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = 1 - e.clientY / innerHeight * 2; mouse.tp = 1; };
    const onLeave = () => { mouse.tp = 0; };
    const size = () => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr);
      gl.viewport(0, 0, cv.width, cv.height);
    };
    size();
    addEventListener('resize', size);
    addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);

    const t0 = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      if (runRef.current) {
        mouse.p += (mouse.tp - mouse.p) * 0.08;
        gl.uniform2f(uRes, cv.width, cv.height);
        gl.uniform1f(uTime, (now - t0) / 1000 * 0.73);
        gl.uniform3f(uMouse, mouse.x, mouse.y, mouse.p);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('resize', size);
      removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return <canvas ref={ref} className="mesh" aria-hidden="true" style={{ opacity: running ? 1 : 0 }} />;
}
