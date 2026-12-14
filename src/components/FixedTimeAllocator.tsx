"use client";

import { useRef } from "react";
import { Calendar, Clock, Lock, AlertCircle } from "lucide-react";
import { toDateTimeLocalValue } from "@/lib/time-allocation";

interface FixedTimeAllocatorProps {
  assignedAt: string;
  dueDate: string;
  allocatedHours: string;
  onChange: (next: { assignedAt: string; dueDate: string; allocatedHours: string }) => void;
  showHeader?: boolean;
  helperText?: string;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function computeHoursDiff(assignedMs: number, dueMs: number): number {
  return Math.max(1, Math.round((dueMs - assignedMs) / (1000 * 60 * 60)));
}

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

interface DateTimeBlockProps {
  label: string;
  value: string;
  onChangeValue: (nextVal: string) => void;
  fallbackDate: Date;
  hasError?: boolean;
  actionButton?: React.ReactNode;
}

/**
 * Reusable dark-mode Date & Time selector with calendar popup and Day/Month/Year/Time controls.
 */
function DateTimeBlock({
  label,
  value,
  onChangeValue,
  fallbackDate,
  hasError = false,
  actionButton,
}: DateTimeBlockProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const currentYear = new Date().getFullYear();

  const parsedObj = value ? new Date(value) : null;
  const isValidObj = Boolean(parsedObj && !Number.isNaN(parsedObj.getTime()));
  const baseDate = isValidObj ? parsedObj! : fallbackDate;

  const selectedYear = baseDate.getFullYear();
  const selectedMonth = baseDate.getMonth();
  const maxDay = daysInMonth(selectedYear, selectedMonth);
  const selectedDay = Math.min(baseDate.getDate(), maxDay);
  const pad2 = (n: number) => String(n).padStart(2, "0");
  const selectedTimeStr = `${pad2(baseDate.getHours())}:${pad2(baseDate.getMinutes())}`;

  const yearOptions = Array.from(
    new Set([selectedYear, ...Array.from({ length: 6 }, (_, idx) => currentYear + idx)])
  ).sort((a, b) => a - b);
  const daysList = Array.from({ length: maxDay }, (_, idx) => idx + 1);

  function updatePart(parts: { year?: number; month?: number; day?: number; time?: string }) {
    const y = parts.year ?? selectedYear;
    const m = parts.month ?? selectedMonth;
    const maxD = daysInMonth(y, m);
    const d = Math.min(parts.day ?? selectedDay, maxD);
    const [hhStr, mmStr] = (parts.time ?? selectedTimeStr).split(":");
    const hh = parseInt(hhStr ?? "0", 10) || 0;
    const mm = parseInt(mmStr ?? "0", 10) || 0;

    onChangeValue(toDateTimeLocalValue(new Date(y, m, d, hh, mm, 0, 0)));
  }

  function openNativePicker() {
    const el = inputRef.current;
    if (!el) return;
    try {
      if (typeof el.showPicker === "function") {
        el.showPicker();
      } else {
        el.focus();
      }
    } catch {
      el.focus();
    }
  }

  return (
    <div className="p-3.5 rounded-xl bg-zinc-900/70 border border-zinc-800/90 space-y-2.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <label className="block text-[11px] font-semibold tracking-tight text-zinc-200">
          {label} <span className="text-rose-400">*</span>
        </label>
        <div className="flex items-center gap-2">
          {actionButton}
          <button
            type="button"
            onClick={openNativePicker}
            className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-300 hover:text-white transition-colors cursor-pointer"
            title="Open full Month / Year / Day / Time calendar popup"
          >
            <Calendar className="w-3 h-3 text-indigo-300" />
            <span>Pick Date</span>
          </button>
        </div>
      </div>

      <input
        ref={inputRef}
        type="datetime-local"
        required
        value={value}
        onChange={(e) => onChangeValue(e.target.value)}
        className={`w-full px-3 py-2 rounded-lg bg-zinc-950 border text-xs text-zinc-100 font-mono tabular-nums [color-scheme:dark] [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-100 focus:outline-none focus:ring-2 ${
          hasError
            ? "border-rose-500/60 focus:ring-rose-500/30"
            : "border-zinc-800 focus:ring-indigo-500/40 focus:border-indigo-500/60"
        }`}
      />

      <div className="grid grid-cols-4 gap-1.5">
        <div>
          <label className="block text-[9px] text-zinc-500 mb-0.5 uppercase tracking-wider">Day (DD)</label>
          <select
            value={selectedDay}
            onChange={(e) => updatePart({ day: parseInt(e.target.value, 10) })}
            className="w-full px-1.5 py-1 rounded-md bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-100 font-mono tabular-nums focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
          >
            {daysList.map((day) => (
              <option key={day} value={day}>
                {pad2(day)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[9px] text-zinc-500 mb-0.5 uppercase tracking-wider">Month (MM)</label>
          <select
            value={selectedMonth}
            onChange={(e) => updatePart({ month: parseInt(e.target.value, 10) })}
            className="w-full px-1.5 py-1 rounded-md bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
          >
            {MONTH_NAMES.map((name, idx) => (
              <option key={name} value={idx}>
                {pad2(idx + 1)} - {name.slice(0, 3)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[9px] text-zinc-500 mb-0.5 uppercase tracking-wider">Year (YYYY)</label>
          <select
            value={selectedYear}
            onChange={(e) => updatePart({ year: parseInt(e.target.value, 10) })}
            className="w-full px-1.5 py-1 rounded-md bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-100 font-mono tabular-nums focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
          >
            {yearOptions.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[9px] text-zinc-500 mb-0.5 uppercase tracking-wider">Time (HH:MM)</label>
          <input
            type="time"
            value={selectedTimeStr}
            onChange={(e) => updatePart({ time: e.target.value })}
            className="w-full px-1.5 py-1 rounded-md bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-100 font-mono tabular-nums [color-scheme:dark] [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>
      </div>
    </div>
  );
}

export function FixedTimeAllocator({
  assignedAt,
  dueDate,
  allocatedHours,
  onChange,
  showHeader = true,
  helperText = "Presets calculate from Assigning Date. Allocated Hours auto-update from Deadline minus Assigning Date (and can be manually adjusted).",
}: FixedTimeAllocatorProps) {
  const parsedAssignedObj = assignedAt ? new Date(assignedAt) : null;
  const isAssignedValid = Boolean(
    parsedAssignedObj && !Number.isNaN(parsedAssignedObj.getTime())
  );
  const effectiveAssignedDate = isAssignedValid ? parsedAssignedObj! : new Date();

  const parsedDueDateObj = dueDate ? new Date(dueDate) : null;
  const isDueDateParsed = Boolean(
    parsedDueDateObj && !Number.isNaN(parsedDueDateObj.getTime())
  );
  const isTimelineOrderValid = Boolean(
    isAssignedValid &&
      isDueDateParsed &&
      parsedDueDateObj!.getTime() > parsedAssignedObj!.getTime()
  );

  const parsedHoursNum =
    allocatedHours.trim() !== "" ? parseInt(allocatedHours, 10) : NaN;
  const isHoursValid = !Number.isNaN(parsedHoursNum) && parsedHoursNum > 0;

  function applyHoursPreset(hours: number) {
    const baseAssignedStr = isAssignedValid
      ? assignedAt
      : toDateTimeLocalValue(effectiveAssignedDate);
    const target = new Date(effectiveAssignedDate.getTime() + hours * 60 * 60 * 1000);
    onChange({
      assignedAt: baseAssignedStr,
      dueDate: toDateTimeLocalValue(target),
      allocatedHours: String(hours),
    });
  }

  function applyMonthsPreset(months: number) {
    const baseAssignedStr = isAssignedValid
      ? assignedAt
      : toDateTimeLocalValue(effectiveAssignedDate);
    const target = new Date(effectiveAssignedDate.getTime());
    target.setMonth(target.getMonth() + months);
    const recalculated = computeHoursDiff(effectiveAssignedDate.getTime(), target.getTime());
    onChange({
      assignedAt: baseAssignedStr,
      dueDate: toDateTimeLocalValue(target),
      allocatedHours: String(recalculated),
    });
  }

  function handleAssignedAtChange(nextAssigned: string) {
    if (!nextAssigned) {
      onChange({ assignedAt: "", dueDate, allocatedHours });
      return;
    }
    const nextAssignedMs = new Date(nextAssigned).getTime();
    if (
      !Number.isNaN(nextAssignedMs) &&
      isDueDateParsed &&
      parsedDueDateObj!.getTime() > nextAssignedMs
    ) {
      onChange({
        assignedAt: nextAssigned,
        dueDate,
        allocatedHours: String(computeHoursDiff(nextAssignedMs, parsedDueDateObj!.getTime())),
      });
      return;
    }
    onChange({ assignedAt: nextAssigned, dueDate, allocatedHours });
  }

  function handleDueDateChange(nextDue: string) {
    if (!nextDue) {
      onChange({ assignedAt, dueDate: "", allocatedHours });
      return;
    }
    const nextDueMs = new Date(nextDue).getTime();
    if (
      !Number.isNaN(nextDueMs) &&
      isAssignedValid &&
      nextDueMs > parsedAssignedObj!.getTime()
    ) {
      onChange({
        assignedAt,
        dueDate: nextDue,
        allocatedHours: String(computeHoursDiff(parsedAssignedObj!.getTime(), nextDueMs)),
      });
      return;
    }
    onChange({ assignedAt, dueDate: nextDue, allocatedHours });
  }

  function handleAllocatedHoursManualInput(val: string) {
    const parsed = parseInt(val, 10);
    if (!dueDate && !Number.isNaN(parsed) && parsed > 0) {
      onChange({
        assignedAt: isAssignedValid ? assignedAt : toDateTimeLocalValue(effectiveAssignedDate),
        dueDate: toDateTimeLocalValue(
          new Date(effectiveAssignedDate.getTime() + parsed * 60 * 60 * 1000)
        ),
        allocatedHours: val,
      });
      return;
    }
    onChange({ assignedAt, dueDate, allocatedHours: val });
  }

  const hourPresets = [
    { label: "4h", hours: 4 },
    { label: "8h (1d)", hours: 8 },
    { label: "24h", hours: 24 },
    { label: "48h (2d)", hours: 48 },
    { label: "1 Week", hours: 168 },
    { label: "+2 Weeks", hours: 336 },
  ];

  const monthPresets = [
    { label: "+1 Month", months: 1 },
    { label: "+3 Months", months: 3 },
  ];

  return (
    <div className="p-4 rounded-xl bg-zinc-950/80 border border-indigo-500/25 space-y-3.5">
      {showHeader && (
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-400" />
            <span className="text-xs font-bold text-zinc-100 uppercase tracking-wider">
              Fixed Time Allocation (Manager Only)
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/25">
            <Lock className="w-3 h-3" />
            Required
          </span>
        </div>
      )}

      {/* Block 1: Assigning Date (Start Date & Time) */}
      <DateTimeBlock
        label="Assigning Date (Start Date & Time)"
        value={assignedAt}
        onChangeValue={handleAssignedAtChange}
        fallbackDate={new Date()}
        hasError={Boolean(assignedAt && !isAssignedValid)}
        actionButton={
          <button
            type="button"
            onClick={() => handleAssignedAtChange(toDateTimeLocalValue(new Date()))}
            className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 hover:border-zinc-700 transition-colors cursor-pointer"
            title="Reset Assigning Date to current time"
          >
            Now
          </button>
        }
      />

      {/* Quick Presets (Calculated Relative to Assigning Date — No "No Limit") */}
      <div className="space-y-1.5">
        <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
          Deadline Presets (From Assigning Date)
        </span>
        <div className="flex flex-wrap gap-1.5">
          {hourPresets.map((preset) => {
            const isSelected = Number(allocatedHours) === preset.hours;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyHoursPreset(preset.hours)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono tabular-nums font-semibold border transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-indigo-600 text-white border-indigo-500 shadow-sm"
                    : "bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-700"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
          {monthPresets.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyMonthsPreset(preset.months)}
              className="px-2.5 py-1 rounded-md text-[11px] font-mono tabular-nums font-semibold border transition-colors cursor-pointer bg-zinc-900 text-indigo-300 border-indigo-500/25 hover:bg-indigo-500/15"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Block 2: Deadline Date (Fixed Due Date & Time) */}
      <DateTimeBlock
        label="Deadline Date (Fixed Due Date & Time)"
        value={dueDate}
        onChangeValue={handleDueDateChange}
        fallbackDate={new Date(effectiveAssignedDate.getTime() + 24 * 60 * 60 * 1000)}
        hasError={Boolean(dueDate && !isTimelineOrderValid)}
      />

      {dueDate && isAssignedValid && isDueDateParsed && !isTimelineOrderValid && (
        <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>Deadline Date must be strictly after Assigning Date.</span>
        </div>
      )}

      {/* Allocated Hours (Auto-computed from dueDate - assignedAt, manually adjustable) */}
      <div>
        <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
          Allocated Hours (Between Assigning &amp; Deadline Date){" "}
          <span className="text-rose-400">*</span>
        </label>
        <div className="relative">
          <Clock className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="number"
            required
            min={1}
            step={1}
            value={allocatedHours}
            onChange={(e) => handleAllocatedHoursManualInput(e.target.value)}
            placeholder="e.g. 24"
            className={`w-full pl-8 pr-3 py-2 rounded-lg bg-zinc-900 border text-xs text-zinc-100 font-mono tabular-nums focus:outline-none focus:ring-2 ${
              allocatedHours !== "" && !isHoursValid
                ? "border-rose-500/60 focus:ring-rose-500/30"
                : "border-zinc-800 focus:ring-indigo-500/40 focus:border-indigo-500/60"
            }`}
          />
        </div>
        {allocatedHours !== "" && !isHoursValid && (
          <p className="text-[10px] text-rose-400 mt-0.5">Enter at least 1 hour.</p>
        )}
      </div>

      <p className="text-[11px] text-zinc-500">{helperText}</p>
    </div>
  );
}
