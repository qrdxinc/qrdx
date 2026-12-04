"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import { useTranslations } from "next-intl";
import { useId, useMemo } from "react";
import {
  FieldRow,
  SwitchField,
  TextField,
  UrlField,
} from "@/components/landing/editor/fields";
import {
  currentTimeZoneName,
  deviceTimeZone,
  timeZoneNames,
} from "@/lib/time-zones";
import type { BlockEditorProps } from "../registry";
import type { EventProps } from "./event-schema";

const selectClass =
  "border-input dark:bg-input/30 focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full rounded-md border bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px]";

/** Current zone names (lib/time-zones.ts), plus `current` if not listed. */
function timeZones(current: string): string[] {
  const zones = timeZoneNames();
  return zones.includes(current) ? zones : [current, ...zones];
}

function DateTimeField({
  label,
  value,
  allDay,
  onChange,
  min,
  hint,
}: {
  label: string;
  value: string;
  allDay: boolean;
  onChange: (value: string) => void;
  min?: string;
  hint?: string;
}) {
  const id = useId();
  return (
    <FieldRow hint={hint} htmlFor={id} label={label}>
      <Input
        id={id}
        min={min || undefined}
        onChange={(event) => onChange(event.target.value)}
        type={allDay ? "date" : "datetime-local"}
        value={allDay ? value.slice(0, 10) : value}
      />
    </FieldRow>
  );
}

/** Keeps start/end in the format the all-day switch expects. */
function convert(value: string, allDay: boolean, time: string): string {
  if (!value) return value;
  return allDay ? value.slice(0, 10) : `${value.slice(0, 10)}T${time}`;
}

export function EventEditor({ value, onChange }: BlockEditorProps<EventProps>) {
  const t = useTranslations("app.dashboard.pages.blockEditors.eventEditor");
  const set = (patch: Partial<EventProps>) => onChange({ ...value, ...patch });
  // A page saved under a retired name (Asia/Calcutta) shows the current one
  // (Asia/Kolkata): the same zone, so the page's times don't change.
  const zone = currentTimeZoneName(value.timeZone);
  const zones = useMemo(() => timeZones(zone), [zone]);
  const zoneId = useId();
  const localZone = useMemo(deviceTimeZone, []);

  return (
    <div className="space-y-4">
      <TextField
        label={t("eventName")}
        maxLength={120}
        onChange={(title) => set({ title })}
        value={value.title}
      />
      <TextField
        label={t("description")}
        maxLength={2000}
        multiline
        onChange={(description) => set({ description })}
        rows={3}
        value={value.description}
      />
      <SwitchField
        checked={value.allDay}
        label={t("allDayEvent")}
        onChange={(allDay) =>
          set({
            allDay,
            start: convert(value.start, allDay, "19:00"),
            end: convert(value.end, allDay, "21:00"),
          })
        }
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <DateTimeField
          allDay={value.allDay}
          label={t("starts")}
          onChange={(start) => start && set({ start })}
          value={value.start}
        />
        <DateTimeField
          allDay={value.allDay}
          hint={value.allDay ? t("lastDayOptional") : t("optionalDefault1Hour")}
          label={t("ends")}
          min={value.allDay ? value.start.slice(0, 10) : value.start}
          onChange={(end) => set({ end })}
          value={value.end}
        />
      </div>
      {!value.allDay && (
        <FieldRow
          hint={t("timesAreShownToVisitors")}
          htmlFor={zoneId}
          label={t("timeZone")}
        >
          <div className="flex gap-2">
            <select
              className={selectClass}
              id={zoneId}
              onChange={(event) => set({ timeZone: event.target.value })}
              value={zone}
            >
              {zones.map((zone) => (
                <option key={zone} value={zone}>
                  {zone.replaceAll("_", " ")}
                </option>
              ))}
            </select>
            {localZone !== zone && (
              <Button
                className="shrink-0"
                onClick={() => set({ timeZone: localZone })}
                size="sm"
                title={t("useLocalzone", { localZone })}
                type="button"
                variant="outline"
              >
                {t("useMine")}
              </Button>
            )}
          </div>
        </FieldRow>
      )}
      <TextField
        label={t("venue")}
        maxLength={120}
        onChange={(venue) => set({ venue })}
        placeholder={t("theGrandHall")}
        value={value.venue}
      />
      <TextField
        hint={t("usedForTheMapLink")}
        label={t("address")}
        maxLength={300}
        onChange={(address) => set({ address })}
        placeholder={t("n1MainStreetSpringfield")}
        value={value.address}
      />
      <UrlField
        hint={t("livestreamOrVideoCallIf")}
        label={t("onlineLink")}
        onChange={(onlineUrl) => set({ onlineUrl })}
        value={value.onlineUrl}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          label={t("organizer")}
          maxLength={120}
          onChange={(organizer) => set({ organizer })}
          value={value.organizer}
        />
        <TextField
          autoComplete="email"
          inputMode="email"
          label={t("organizerEmail")}
          maxLength={254}
          onChange={(organizerEmail) => set({ organizerEmail })}
          type="email"
          value={value.organizerEmail}
        />
      </div>
      <UrlField
        label={t("organizerWebsite")}
        onChange={(organizerUrl) => set({ organizerUrl })}
        value={value.organizerUrl}
      />
      <div className="space-y-3 rounded-md border p-3">
        <p className="text-xs font-medium">{t("buttonOptional")}</p>
        <TextField
          label={t("label")}
          maxLength={40}
          onChange={(label) =>
            set({
              cta:
                label || value.cta?.url
                  ? { label, url: value.cta?.url ?? "" }
                  : undefined,
            })
          }
          placeholder={t("getTickets")}
          value={value.cta?.label}
        />
        <UrlField
          allowActions
          label={t("link")}
          onChange={(url) =>
            set({
              cta:
                url || value.cta?.label
                  ? { label: value.cta?.label ?? "", url }
                  : undefined,
            })
          }
          value={value.cta?.url}
        />
      </div>
      <SwitchField
        checked={value.showCalendar}
        hint={t("googleAppleIcsOutlookAnd")}
        label={t("addToCalendarButton")}
        onChange={(showCalendar) => set({ showCalendar })}
      />
    </div>
  );
}
