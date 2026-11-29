/**
 * A choice in a ToggleGroup (a format, a size, a scale, a look), on its
 * surface: no edge and no fill at rest, a soft fill on hover, and the chosen
 * one filled with a ring around it. Keyboard focus keeps its own ring, and a
 * chosen item that has focus keeps the ring in the foreground colour. Give
 * the group `spacing={2}` so the items keep their corners and sit 8px apart
 * (at spacing 0 the group joins them into one bar).
 */
export const toggleTileClass =
  "text-muted-foreground rounded-[10px] transition-[color,background-color,box-shadow] hover:bg-foreground/5 hover:text-foreground focus-visible:bg-foreground/5 focus-visible:ring-ring/40 focus-visible:ring-[3px] data-[state=on]:bg-foreground/5 data-[state=on]:text-foreground data-[state=on]:ring-2 data-[state=on]:ring-foreground data-[state=on]:focus-visible:ring-[3px] data-[state=on]:focus-visible:ring-foreground";
