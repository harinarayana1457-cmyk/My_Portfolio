import React, { useMemo } from 'react';

interface CrtBarrelFilterProps {
  /** Matches FaultyTerminalBackground curvature (0 to 0.4) */
  curvature: number;
  id?: string;
}

/**
 * Generates a smooth 2D barrel-distortion displacement map matching the
 * WebGL FaultyTerminalBackground shader's `barrel(uv)` formula:
 *   c = (1 + uCurvature * dot(c, c)) * c
 *
 * Because displacement is 0 at the center and grows smoothly toward the edges,
 * text in the middle stays crisp while the window borders and corners visibly
 * curve in sync with the WebGL background.
 */
function createBarrelMapDataUrl(size = 256): string {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const img = ctx.createImageData(size, size);
  const data = img.data;

  // Max r2 at corners is 2.0 (nx=±1, ny=±1)
  for (let y = 0; y < size; y++) {
    const ny = (y / (size - 1)) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const nx = (x / (size - 1)) * 2 - 1;
      const r2 = nx * nx + ny * ny;

      // Barrel displacement: pull corners inward (bowing edges outward like a CRT)
      const dx = (nx * r2) / 2; // normalized to [-1, 1]
      const dy = (ny * r2) / 2;

      const idx = (y * size + x) * 4;
      data[idx] = Math.round(128 + dx * 127); // R -> X displacement
      data[idx + 1] = Math.round(128 + dy * 127); // G -> Y displacement
      data[idx + 2] = 128;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}

export const CrtBarrelFilter: React.FC<CrtBarrelFilterProps> = ({
  curvature,
  id = 'crt-barrel-warp',
}) => {
  const mapUrl = useMemo(() => createBarrelMapDataUrl(256), []);

  if (!mapUrl || curvature <= 0.001) return null;

  // Map shader curvature (0.05..0.40) to smooth pixel displacement scale
  const scale = Math.min(Math.max(curvature * 155, 0), 68);

  return (
    <svg
      aria-hidden="true"
      width="0"
      height="0"
      className="fixed pointer-events-none opacity-0"
      style={{ position: 'fixed', width: 0, height: 0 }}
    >
      <defs>
        <filter
          id={id}
          x="-6%"
          y="-6%"
          width="112%"
          height="112%"
          colorInterpolationFilters="sRGB"
        >
          <feImage
            href={mapUrl}
            x="0"
            y="0"
            width="100%"
            height="100%"
            preserveAspectRatio="none"
            result="barrelMap"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="barrelMap"
            scale={scale}
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  );
};
