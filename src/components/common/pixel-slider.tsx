import type { InputHTMLAttributes } from "react";

import styles from "./pixel-slider.module.css";

export type PixelSliderProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type"
>;

export function PixelSlider({ className, ...restProps }: PixelSliderProps) {
  const classes = [styles.slider, className ?? ""].filter(Boolean).join(" ");

  return <input type="range" className={classes} {...restProps} />;
}
