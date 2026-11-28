import { LOGO_ASPECTS } from "./logo-aspects";

// Logos that look the same size (issue #107). Logo files are trimmed to their content, so a
// logo's shape is its width ÷ height (`LOGO_ASPECTS`, written by `npm run logos:aspects`). Fitting
// every logo into the same box made wide wordmarks tiny next to square marks, so each logo gets
// the same *area* instead: wide ones grow wider and shorter, square ones stay compact. Nothing
// goes past the box.

/** Share of the box's area a logo covers; the box still caps width and height. */
export const LOGO_FILL = 0.42;

export type LogoBox = { width: number; height: number };

/** The size of a logo with this width ÷ height that covers `fill` of a `maxW` × `maxH` box. */
export function fitByArea(
  aspect: number,
  maxW: number,
  maxH: number,
  fill = LOGO_FILL,
): LogoBox {
  const a = aspect > 0 && Number.isFinite(aspect) ? aspect : 1;
  let height = Math.min(maxH, Math.sqrt((maxW * maxH * fill) / a));
  let width = height * a;
  if (width > maxW) {
    width = maxW;
    height = width / a;
  }
  return { width: Math.round(width), height: Math.round(height) };
}

/** The display size of a file in `public/retailers/`; an unknown file is treated as square. */
export function logoBox(
  logoFile: string,
  maxW: number,
  maxH: number,
  fill = LOGO_FILL,
): LogoBox {
  return fitByArea(LOGO_ASPECTS[logoFile] ?? 1, maxW, maxH, fill);
}
