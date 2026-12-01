import React, { useMemo } from 'react';

interface CrtBarrelFilterProps {
  /** Matches FaultyTerminalBackground curvature (0 to 0.4) */
  curvature: number;
  id?: string;
}

/**
 * Generates a 2D convex dome / forward-bulge displacement map for SVG feDisplacementMap.
 *
 * Formula: offset = p * (r² - 1)
 * - Interior (r² < 1): negative radial sample offset -> magnifies & bulges the center
 *   forward toward the viewer like a 3D convex CRT glass screen.
 * - Mid-edges (r² = 1): zero offset -> edges bow fully outward.
 * - Corners (r² > 1): positive radial sample offset -> corners tuck back into depth.
 */
function createConvexBulgeMapDataUrl(size = 256): string {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    const ny = (y / (size - 1)) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const nx = (x / (size - 1)) * 2 - 1;
      const r2 = nx * nx + ny * ny;

      // Convex bulge: magnifies center (r² < 1), bows mid-edges, tucks corners (r² > 1)
      const factor = r2 - 1.0;
      const dx = Math.max(-1, Math.min(1, nx * factor));
      const dy = Math.max(-1, Math.min(1, ny * factor));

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
  const mapUrl = useMemo(() => createConvexBulgeMapDataUrl(256), []);

  if (!mapUrl || curvature <= 0.001) return null;

  // Responsive convex bulge intensity synced to CRT CURVE slider (0.00 .. 0.40)
  // At default 0.12 -> ~34px smooth convex bulge; at 0.30+ -> dramatic 3D CRT dome
  const scale = Math.min(Math.max(curvature * 280, 0), 110);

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
          x="-8%"
          y="-8%"
          width="116%"
          height="116%"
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
