import { defineConfig } from "tsup";

// ESM for Metro and bundlers, CJS for Jest and require(), with types for
// both. qrdx, React and react-native-svg stay imports: the app's own copies.
export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm", "cjs"],
  outDir: "dist",
  dts: true,
  clean: true,
  sourcemap: true,
  splitting: false,
  treeshake: true,
  target: "es2022",
  external: ["qrdx", "react", "react-native", "react-native-svg"],
});
