"use client";

type Props = { src: string; alt: string; normalize: boolean };

// Preserve the source photo and its color on every screen size.
export default function NormalizedProductImage({ src, alt, normalize }: Props) {
  return <img className={`normalizedProductImage ready${normalize ? " drinkProductPhoto" : ""}`} src={src} alt={alt} loading="lazy" decoding="async" />;
}
