/* eslint-disable jsx-a11y/no-static-element-interactions */
import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { Typography } from "..";
import { CallbackEvent } from "@shopify/polaris-types";

interface RGBArray extends Array<number> {
  0: number; 1: number; 2: number;
}

function hsvToRgb(h: number, s: number, v: number): RGBArray {
  const i = Math.floor(h / 60) % 6;
  const f = h / 60 - Math.floor(h / 60);
  const p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
  let r = 0, g = 0, b = 0;
  switch (i) {
    case 0: [r,g,b]=[v,t,p]; break; case 1: [r,g,b]=[q,v,p]; break;
    case 2: [r,g,b]=[p,v,t]; break; case 3: [r,g,b]=[p,q,v]; break;
    case 4: [r,g,b]=[t,p,v]; break; case 5: [r,g,b]=[v,p,q]; break;
  }
  return [Math.round(r*255), Math.round(g*255), Math.round(b*255)];
}

function rgbToHex(r: number, g: number, b: number): string {
  return "#" + [r,g,b].map(x => x.toString(16).padStart(2,"0")).join("");
}
function hsvToHex(h: number, s: number, v: number): string {
  return rgbToHex(...hsvToRgb(h, s, v));
}
function hexToRgb(hex: string): RGBArray {
  const clean = hex.replace("#","");
  const full = clean.length===3 ? clean.split("").map(c=>c+c).join("") : clean;
  const n = parseInt(full,16);
  return [(n>>16)&255,(n>>8)&255,n&255];
}
function rgbToHsv(r: number, g: number, b: number) {
  r/=255; g/=255; b/=255;
  const max=Math.max(r,g,b), min=Math.min(r,g,b), d=max-min;
  const v=max, s=max===0?0:d/max;
  let h=0;
  if (d!==0) {
    switch(max){
      case r: h=((g-b)/d+(g<b?6:0))/6; break;
      case g: h=((b-r)/d+2)/6; break;
      case b: h=((r-g)/d+4)/6; break;
    }
  }
  return [h*360,s,v];
}
function hexToHsv(hex: string) { return rgbToHsv(...hexToRgb(hex)); }
function isValidHex(hex: string) { return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex); }

export default function ColorPicker({
  label, color = "#000000", onChange,
}: {
  label: string; color: string; onChange: (value: string) => void;
}): JSX.Element {
  const initialHsv = useMemo(
    () => (isValidHex(color) ? hexToHsv(color) : [120, 0.85, 0.85]),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const [hue, setHue]             = useState<number>(initialHsv[0]);
  const [saturation, setSaturation] = useState<number>(initialHsv[1]);
  const [brightness, setBrightness] = useState<number>(initialHsv[2]);
  // Track whether the last change came from the prop (parent) or the picker (us)
  const internalChangeRef = useRef(false);
  
  // Controlled hex input (may be an in-progress partial string)
  const hexColor = hsvToHex(hue, saturation, brightness);
  const hueColor = `hsl(${hue}, 100%, 50%)`;
  const [inputValue, setInputValue] = useState<string>(color.toUpperCase());

  // Sync prop → internal state (only when parent drives the change)
  useEffect(() => {
    if (internalChangeRef.current) {
      internalChangeRef.current = false;
      return;
    }
    if (isValidHex(color)) {
      const [h, s, v] = hexToHsv(color);
      setHue(h); setSaturation(s); setBrightness(v);
      setInputValue(color.toUpperCase());
    }
  }, [color]);

  // ✅ Call onChange directly — no useEffect needed
  const commitHsv = useCallback((h: number, s: number, v: number) => {
    const hex = hsvToHex(h, s, v).toUpperCase();
    setInputValue(hex);
    internalChangeRef.current = true;
    onChange?.(hex);
  }, [onChange]);

  const sbRef       = useRef<HTMLDivElement|null>(null);
  const hueRef      = useRef<HTMLDivElement|null>(null);
  const sbDragging  = useRef<boolean>(false);
  const hueDragging = useRef<boolean>(false);

  const getSBPosition = useCallback((e: any, rect: DOMRect) => {
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const s = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const v = 1 - Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    setSaturation(s);
    setBrightness(v);
    commitHsv(hue, s, v);           
  }, [hue, commitHsv]);

  const getHuePosition = useCallback((e: any, rect: DOMRect) => {
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const h = Math.round(Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)) * 360);
    setHue(h);
    commitHsv(h, saturation, brightness);
  }, [saturation, brightness, commitHsv]);

  const handleSBMouseDown = useCallback((e: any) => {
    const rect = sbRef.current?.getBoundingClientRect();
    if (!rect) return;
    sbDragging.current = true;
    getSBPosition(e, rect);
  }, [getSBPosition]);

  const handleHueMouseDown = useCallback((e: any) => {
    const rect = hueRef.current?.getBoundingClientRect();
    if (!rect) return;
    hueDragging.current = true;
    getHuePosition(e, rect);
  }, [getHuePosition]);

  useEffect(() => {
    const onMove = (e: any) => {
      if (sbDragging.current && sbRef.current)
        getSBPosition(e, sbRef.current.getBoundingClientRect());
      if (hueDragging.current && hueRef.current)
        getHuePosition(e, hueRef.current.getBoundingClientRect());
    };
    const onUp = () => { sbDragging.current=false; hueDragging.current=false; };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onUp);
    };
  }, [getSBPosition, getHuePosition]);

  // Hex input handlers
  const handleInputChange = (event: CallbackEvent<"s-text-field">) => {
    const value = (event.target as HTMLInputElement)?.value;
    const hexValue = `#${value}`.toUpperCase();
    setInputValue(hexValue);
    if (isValidHex(hexValue)) {
      const [h, s, v] = hexToHsv(hexValue);
      setHue(h); setSaturation(s); setBrightness(v);
      internalChangeRef.current = true;
      onChange?.(hexValue);
    }
  };

  const handleInputBlur = () => {
    // On blur, snap input back to the current valid hex if input is invalid
    if (!isValidHex(inputValue)) setInputValue(hexColor);
  };

  return (
    <div className="flex flex-col gap-5" style={{ width: "fit-content" }}>
      <Typography type="heading" text={label} size="sm" />

      <div className="flex gap-3 items-stretch">

        {/* Saturation / Brightness — square */}
        <div
          className="relative overflow-hidden cursor-crosshair rounded-xl"
          ref={sbRef}
          onMouseDown={handleSBMouseDown}
          onTouchStart={handleSBMouseDown}
          style={{
            width: "220px", height: "220px",
            flexShrink: 0,
            userSelect: "none",
            background: hueColor,
          }}
        >
          <div className="absolute inset-0 rounded-xl"
            style={{ background: "linear-gradient(to right, #fff, transparent)" }} />
          <div className="absolute inset-0 rounded-xl"
            style={{ background: "linear-gradient(to bottom, transparent, #000)" }} />
          <div className="absolute w-[16px] h-[16px] pointer-events-none"
            style={{
              left: `${saturation * 100}%`,
              top: `${(1 - brightness) * 100}%`,
              transform: "translate(-50%, -50%)",
              borderRadius: "50%",
              border: "2.5px solid #fff",
              boxShadow: "0 0 0 1.5px rgba(0,0,0,0.4), 0 2px 6px rgba(0,0,0,0.4)",
              boxSizing: "border-box",
            }}
          />
        </div>

        {/* Hue Slider */}
        <div
          className="relative cursor-pointer rounded-2xl"
          ref={hueRef}
          onMouseDown={handleHueMouseDown}
          onTouchStart={handleHueMouseDown}
          style={{
            width: "30px", height: "220px",
            flexShrink: 0,
            background: `linear-gradient(to bottom,
              hsl(0,100%,50%), hsl(30,100%,50%), hsl(60,100%,50%),
              hsl(90,100%,50%), hsl(120,100%,50%), hsl(150,100%,50%),
              hsl(180,100%,50%), hsl(210,100%,50%), hsl(240,100%,50%),
              hsl(270,100%,50%), hsl(300,100%,50%), hsl(330,100%,50%),
              hsl(360,100%,50%))`,
            userSelect: "none",
          }}
        >
          <div className="absolute w-[20px] h-[20px] pointer-events-none"
            style={{
              left: "50%",
              top: `${(hue / 360) * 100}%`,
              transform: "translate(-50%, -50%)",
              borderRadius: "50%",
              border: "2.5px solid #fff",
              boxShadow: "0 0 0 1.5px rgba(0,0,0,0.35), 0 2px 6px rgba(0,0,0,0.5)",
              background: hueColor,
              boxSizing: "border-box",
            }}
          />
        </div>

        {/* Hex input column */}
        <div className="w-[150px] flex flex-col gap-3 justify-center">
          <Typography type="heading" text="Hex Code" size="sm" />
          <s-text-field
            autocomplete="off"
            required={true}
            value={inputValue?.startsWith("#") ? inputValue.slice(1) : inputValue}
            onChange={handleInputChange}
            onBlur={handleInputBlur}
            prefix={"#"}
          />
        </div>

      </div>
    </div>
  );
}