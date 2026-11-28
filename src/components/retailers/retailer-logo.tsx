"use client";

import Image from "next/image";
import { useState } from "react";
import { initialsOf } from "@/lib/retailers/labels";
import { logoBox } from "@/lib/retailers/logo-size";

// C-102's logo: the file from public/retailers/ (never hotlinked, A-16), or the name's initials
// on the muted colour when there's no file or it fails to load. Every logo covers the same area of
// its box (issue #107, lib/retailers/logo-size.ts), so wide wordmarks don't look smaller.
export function RetailerLogo({
  name,
  logoFile,
  size = 48,
  wide = false,
  large = false,
  tile,
}: {
  name: string;
  logoFile: string | null;
  size?: number;
  /** Discover's logo card (decision 0016): up to 150 × 56, no tile behind it. */
  wide?: boolean;
  /** With `wide`: the brand page's bigger logo, up to 170 × 80 (decision 0016 prototype). */
  large?: boolean;
  /** The white tile's size when it isn't square (e.g. a list row), so wide wordmarks have room. */
  tile?: { width: number; height: number };
}) {
  const [failed, setFailed] = useState(false);
  const box = tile ?? { width: size, height: size };
  if (!logoFile || failed)
    return (
      <span
        aria-hidden="true"
        style={box}
        className="flex shrink-0 items-center justify-center rounded-md bg-muted text-sm font-semibold text-muted-foreground"
      >
        {initialsOf(name)}
      </span>
    );
  if (wide) {
    const fit = large ? logoBox(logoFile, 170, 80) : logoBox(logoFile, 150, 56);
    return (
      <Image
        src={`/retailers/${logoFile}`}
        alt={name}
        width={fit.width}
        height={fit.height}
        onError={() => setFailed(true)}
        className="shrink-0 object-contain"
        style={fit}
      />
    );
  }
  // The tile keeps its size; the logo inside it covers the same area as every other logo.
  const fit = logoBox(logoFile, box.width - 8, box.height - 8, 0.6);
  return (
    <span
      style={box}
      className="flex shrink-0 items-center justify-center rounded-md bg-white"
    >
      <Image
        src={`/retailers/${logoFile}`}
        alt={name}
        width={fit.width}
        height={fit.height}
        onError={() => setFailed(true)}
        className="object-contain"
        style={fit}
      />
    </span>
  );
}
