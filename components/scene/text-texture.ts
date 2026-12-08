import { CanvasTexture, Color, LinearFilter, ShaderMaterial } from "three";

/**
 * In-world text: a line drawn into a canvas texture in the page's mono font,
 * shown on a plane with `createTextMaterial`. It sits in the scene, so it goes
 * through the low-res post pass with everything else.
 */

const FONT_PX = 64;
const CANVAS_HEIGHT = 128;
const LETTER_SPACING_PX = 6;

/**
 * A canvas texture that draws one line of text, sized to fit. `write`
 * returns the line's width / height aspect, for scaling its plane.
 */
export function createTextWriter() {
  const canvas = document.createElement("canvas");
  canvas.height = CANVAS_HEIGHT;
  const ctx = canvas.getContext("2d")!;
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-geist-mono").trim() || "monospace";
  const font = `${FONT_PX}px ${family}`;

  const texture = new CanvasTexture(canvas);
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;

  const setup = () => {
    ctx.font = font;
    ctx.letterSpacing = `${LETTER_SPACING_PX}px`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff";
  };

  let current = "";
  const write = (text: string) => {
    current = text;
    setup();
    // Resizing the canvas resets its state and needs a new GPU texture.
    const width = Math.ceil(ctx.measureText(text).width + FONT_PX);
    if (canvas.width !== width) {
      canvas.width = width;
      texture.dispose();
      setup();
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);
    texture.needsUpdate = true;
    return canvas.width / canvas.height;
  };

  // Redraw once the font has loaded, in case the scene mounted first.
  void document.fonts.load(font).then(() => current && write(current));

  return { texture, write };
}

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const fragmentShader = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uColor;
uniform float uOpacity;
varying vec2 vUv;
void main() {
  float alpha = texture2D(uMap, vUv).a * uOpacity;
  gl_FragColor = vec4(uColor, alpha);
  #include <colorspace_fragment>
}
`;

/** Material for a text plane; set `uniforms.uOpacity` to fade it. */
export function createTextMaterial(texture: CanvasTexture, color: string, intensity: number) {
  return new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uMap: { value: texture },
      uColor: { value: new Color(color).multiplyScalar(intensity) },
      uOpacity: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
  });
}
