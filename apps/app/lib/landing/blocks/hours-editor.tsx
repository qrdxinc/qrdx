"use client";

import { Close as X } from "@repo/design-system/components/icons";
import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import { Switch } from "@repo/design-system/components/ui/switch";
import { Copy, Gps as LocateFixed, Add as Plus } from "iconsax-reactjs";
import { useLocale, useTranslations } from "next-intl";
import { useId, useMemo } from "react";
import { FieldRow, TextField } from "@/components/landing/editor/fields";
import { WEEKDAYS, weekdayNames } from "@/components/landing/opening-hours";
import { deviceTimeZone, timeZoneNames } from "@/lib/time-zones";
import type { BlockEditorProps } from "../registry";
import type { HoursProps } from "./hours";

type Day = HoursProps["days"][number];

export function HoursEditor({ value, onChange }: BlockEditorProps<HoursProps>) {
  const t = useTranslations("app.dashboard.pages.blockEditors.hoursEditor");
  const set = (patch: Partial<HoursProps>) => onChange({ ...value, ...patch });
  const zoneId = useId();
  const listId = useId();
  // Current zone names (lib/time-zones.ts), not Chrome's Asia/Calcutta.
  const zones = useMemo(timeZoneNames, []);
  const locale = useLocale();
  // Monday first, like WEEKDAYS; "Monday" … in English as before.
  const dayNames = useMemo(() => weekdayNames(locale), [locale]);

  const setDay = (index: number, day: Day) =>
    set({
      days: value.days.map((current, i) => (i === index ? day : current)),
    });

  return (
    <div className="space-y-4">
      <TextField
        label={t("title")}
        maxLength={80}
        onChange={(title) => set({ title })}
        value={value.title}
      />
      <FieldRow
        hint={t("usedForTheOpenNow")}
        htmlFor={zoneId}
        label={t("timeZone")}
      >
        <div className="flex gap-2">
          <Input
            id={zoneId}
            list={listId}
            maxLength={64}
            onChange={(event) => set({ timezone: event.target.value })}
            placeholder={t("europeBerlin")}
            value={value.timezone}
          />
          <Button
            onClick={() =>
              set({
                timezone: deviceTimeZone(),
              })
            }
            size="sm"
            title={t("useMyTimeZone")}
            type="button"
            variant="outline"
          >
            <LocateFixed />
            {t("mine")}
          </Button>
        </div>
        <datalist id={listId}>
          {zones.map((zone) => (
            <option key={zone} value={zone} />
          ))}
        </datalist>
      </FieldRow>

      <div className="space-y-2">
        {WEEKDAYS.map((weekday, index) => {
          const name = dayNames[index] ?? weekday;
          const day = value.days[index] ?? { ranges: [] };
          const open = day.ranges.length > 0;
          return (
            <div className="space-y-2 rounded-md border p-2.5" key={weekday}>
              <div className="flex items-center gap-2">
                <Switch
                  aria-label={t("openOnName", { name })}
                  checked={open}
                  onCheckedChange={(checked) =>
                    setDay(index, {
                      ranges: checked
                        ? [{ open: "09:00", close: "17:00" }]
                        : [],
                    })
                  }
                />
                <span className="flex-1 text-sm font-medium">{name}</span>
                {!open && (
                  <span className="text-muted-foreground text-xs">
                    {t("closed")}
                  </span>
                )}
                {index > 0 && (
                  <Button
                    aria-label={t("copyHoursFromValue", {
                      value: dayNames[index - 1] ?? WEEKDAYS[index - 1],
                    })}
                    className="size-7"
                    onClick={() =>
                      setDay(
                        index,
                        structuredClone(value.days[index - 1] ?? day),
                      )
                    }
                    size="icon"
                    title={t("sameAsTheDayBefore")}
                    type="button"
                    variant="ghost"
                  >
                    <Copy />
                  </Button>
                )}
              </div>
              {day.ranges.map((range, rangeIndex) => (
                <div className="flex items-center gap-2 ps-10" key={rangeIndex}>
                  <Input
                    aria-label={t("nameOpens", { name })}
                    className="h-8"
                    onChange={(event) =>
                      setDay(index, {
                        ranges: day.ranges.map((r, i) =>
                          i === rangeIndex
                            ? { ...r, open: event.target.value }
                            : r,
                        ),
                      })
                    }
                    type="time"
                    value={range.open}
                  />
                  <span className="text-muted-foreground text-xs">
                    {t("to")}
                  </span>
                  <Input
                    aria-label={t("nameCloses", { name })}
                    className="h-8"
                    onChange={(event) =>
                      setDay(index, {
                        ranges: day.ranges.map((r, i) =>
                          i === rangeIndex
                            ? { ...r, close: event.target.value }
                            : r,
                        ),
                      })
                    }
                    type="time"
                    value={range.close}
                  />
                  <Button
                    aria-label={t("removeTheseHours")}
                    className="size-7"
                    onClick={() =>
                      setDay(index, {
                        ranges: day.ranges.filter((_, i) => i !== rangeIndex),
                      })
                    }
                    size="icon"
                    type="button"
                    variant="ghost"
                  >
                    <X />
                  </Button>
                </div>
              ))}
              {open && day.ranges.length < 3 && (
                <Button
                  className="ms-8 h-7"
                  onClick={() =>
                    setDay(index, {
                      ranges: [
                        ...day.ranges,
                        { open: "18:00", close: "22:00" },
                      ],
                    })
                  }
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  <Plus />
                  {t("addHours")}
                </Button>
              )}
            </div>
          );
        })}
      </div>
      <TextField
        label={t("note")}
        maxLength={200}
        onChange={(note) => set({ note })}
        placeholder={t("optionalEGClosedOn")}
        value={value.note}
      />
    </div>
  );
}
