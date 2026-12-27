import type { Object3D } from "three";
import type { Block, BlockLimits } from "../partition";

/** Where a sky-island scene stands: floating, on a counter, in a town, in open country, in a valley, in the sea, in a city, or on a coast. */
export type IslandSetting =
  | "sky"
  | "counter"
  | "town"
  | "land"
  | "valley"
  | "sea"
  | "city"
  | "coast";

/** What a scene builder gets: the parts to draw and the code's size. */
export interface BuildContext {
  blocks: Block[];
  /** The code's modules, row by row, `true` for dark (no quiet zone) */
  dark: readonly (readonly boolean[])[];
  /** The options that need a rebuild (the frame) and the first colour and light */
  choice?: {
    colour: string;
    frame: string;
    light: import("../catalog").LightId;
  };
  /** False for reduced motion (and in tests): no smoke or other movement */
  motion?: boolean;
  rand: () => number;
  /** Modules across the symbol, without the quiet zone */
  size: number;
}

/**
 * One scene. Every scene is seen from above when it faces the viewer: the
 * tops of its parts are the dark modules, the ground is the light ones, and
 * everything else (walls, windows, ribbons down a side) sits on surfaces
 * that turn edge-on and vanish.
 */
export interface SceneDefinition {
  /** The view at an angle */
  angled: {
    fov: number;
    pitch: number;
    targetY: number;
    yaw: number;
    /** How much room around the code at an angle (1 = the code's half width) */
    zoom: number;
  };
  /** Light at an angle, as a share of the faced light (dusk to day) */
  angledLight?: number;
  /** The bed under the parts, exactly on the dark modules (older scenes) */
  bed?: number;
  build: (context: BuildContext) => Object3D;
  /** The ground's colour (the light modules) */
  ground: number;
  /** A subtle repeating texture on the ground (light values only) */
  groundMap?: () => import("three").Texture;
  /**
   * A hero scene: one object on its own base, drawn with environment light,
   * bloom on its lights and gentle falling snow (stage.ts). Its build sets
   * `userData.framePoints` (what an angled view keeps in frame),
   * `userData.onTurn(t)`, `userData.onFrame(time)` and `userData.effects`.
   */
  hero?: {
    /** Screen-space ambient occlusion at an angle (gone before it faces you) */
    ao?: { intensity: number; radius: number };
    /**
     * Seen at an angle from the code's far side: the view's yaw turned 180
     * degrees (from behind the finder eye opposite the free corner), so all
     * three eyes show in front of the subject. The turn then spins 135
     * degrees under its blur to face you upright, and the sun turns with
     * the view so the light falls the same way.
     */
    back?: boolean;
    bloom: { radius: number; strength: number; threshold: number };
    /**
     * A calm scene (the picture-first ones): Day's light whatever is picked,
     * no bloom, no blur or pull-back in the turn, nothing in the air, no
     * stars or far-off lights behind it. Only the camera moves.
     */
    calm?: boolean;
    /** Environment (image-based) light, as a share of full */
    environment: number;
    exposure: number;
    /** Sun and sky intensities at an angle and faced */
    light: {
      skyAngled: number;
      skyFaced: number;
      sunAngled: number;
      sunFaced: number;
    };
    /** Falling flakes at an angle (0 for none) */
    snowfall: number;
    /**
     * A calm scene whose turn still reads as motion: the soft blur in the
     * middle of the turn stays (seasons.ts). Everything else as `calm`.
     */
    soft?: boolean;
    /**
     * How far the picture rolls in its own plane in the middle of the turn,
     * in degrees (none at either end): a small spin as it tilts to face you.
     */
    spin?: number;
    /**
     * A strong blur in the middle of the turn, in pixels at its peak on a
     * frame 900 pixels high (none at either end, none with reduced motion).
     * It hides the moment a scene's parts fold into the code.
     */
    turnBlur?: number;
    /** A full turn in seconds, where the page's own pace does not suit */
    turnSeconds?: number;
  };
  /** Hemisphere light: sky and bounce colours, intensity */
  hemisphere: { bounce: number; intensity: number; sky: number };
  /**
   * A sky island (island-kit.ts): the code is the island's top, with a
   * quiet zone of 4 modules, and the stage draws it in its island mode
   * (island-sky.ts): a sky sphere and a sea of clouds for the light and
   * backdrop, a camera that rises from a low angle to straight above
   * (the only thing the turn moves), and focus blur, ambient occlusion and
   * bloom that fade out as it faces you. tests/scene/island.test.ts
   * checks the island rule.
   */
  island?: {
    /**
     * Where the island stands (island-sky.ts, `ISLAND_SETTINGS`): `"sky"`
     * floats it over a sea of clouds (the default; the castle), `"counter"`
     * sets it on a board on a real-size counter in a warm room (pizza), and
     * `"town"` puts it on the ground as a square in a town that goes on in
     * every direction under an evening sky (Diwali); `"land"` stands it in
     * open country (the flowers), `"valley"` in open country seen from
     * lower and further out (the village) and `"sea"` at sea level in the
     * open sea (the lighthouse). The stage draws the setting's sky,
     * haze and light; the kit draws its ground.
     */
    setting?: IslandSetting;
    /** A full turn in seconds */
    turnSeconds: number;
    /**
     * The scene's own angled view, where its setting's doesn't fit it (a
     * cake standing tall on its stand): `closer` and `wide` replace the
     * setting's (island-sky.ts, `IslandSettingLook.view`), `aim` replaces
     * `ISLAND_VIEW.targetY`. Faced, every scene frames the code the same.
     */
    view?: { aim?: number; closer?: number; wide?: number };
  };
  /** Seeds the picture (stage.ts: `${id}:${link}`) */
  id: string;
  /**
   * What the stage caches the built picture under and its scan score names
   * it by, where one id draws more than one picture (a generated scene's
   * safety levels, components/scene/generated/adapter.ts); the id otherwise.
   */
  key?: string;
  limits: BlockLimits;
  /** How many flakes fall at an angle (0 for none) */
  snow: number;
  /** The low sun at an angle; it climbs overhead as the scene faces you */
  sun: {
    azimuth: number;
    color: number;
    elevation: number;
    intensity: number;
  };
}
