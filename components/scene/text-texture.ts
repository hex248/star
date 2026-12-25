import { CanvasTexture, Color, LinearFilter, LinearMipmapLinearFilter, ShaderMaterial } from "three";

/**
 * In-world text: a line drawn into a canvas texture in the page's mono font,
 * shown on a plane with `createTextMaterial`. It sits in the scene, so it goes
 * through the low-res post pass with everything else.
 */

/**
 * Render layer for text that should stay legible: PostPass draws it into its
 * own target and composites it after the glow and VHS colour smear, so it
 * isn't blurred by them. Text on the default layer is treated like any other
 * object (the whisper).
 */
export const TEXT_LAYER = 1;

const FONT_PX = 64;
const CANVAS_HEIGHT = 128;
/** Blank space left and right of the text in its canvas, in canvas pixels. */
const SIDE_PADDING = FONT_PX / 2;

/**
 * Width of the text itself (without padding) relative to the plane's height,
 * given the aspect `write` returned.
 */
export const textWidthRatio = (aspect: number) => aspect - (2 * SIDE_PADDING) / CANVAS_HEIGHT;
const LETTER_SPACING_PX = 6;

/**
 * A canvas texture that draws one line of text, sized to fit. `write`
 * returns the line's width / height aspect, for scaling its plane.
 */
export function createTextWriter({ weight = 400 }: { weight?: number } = {}) {
  const canvas = document.createElement("canvas");
  canvas.height = CANVAS_HEIGHT;
  const ctx = canvas.getContext("2d")!;
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-geist-mono").trim() || "monospace";
  const font = `${weight} ${FONT_PX}px ${family}`;

  const texture = new CanvasTexture(canvas);
  // Mipmaps keep the text smooth when it shrinks to a few low-res pixels.
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;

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
    const width = Math.ceil(ctx.measureText(text).width + 2 * SIDE_PADDING);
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

  // Redraw once the font has loaded, in case the scene mounted first. Only the
  // first family is requested: next/font's fallback face is local(Arial), which
  // makes the whole load reject on systems without Arial.
  const [webFont] = font.split(",");
  void document.fonts.load(webFont).then(() => current && write(current));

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
