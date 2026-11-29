import { QRCode } from "qrdx";

export function PaletteCode() {
  return (
    <QRCode
      value="https://example.com"
      size={256}
      bodyPattern="liquid"
      fgColor={{
        type: "palette",
        colors: ["#1d4ed8", "#b91c1c", "#065f46", "#6d28d9"],
        mode: "groups",
        seed: 0,
      }}
    />
  );
}
