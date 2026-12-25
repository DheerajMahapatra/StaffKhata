import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import {
  addMonths,
  currentCycle,
  cycleBounds,
  cycleHalfKey,
  cycleMonthKey,
  type Cycle,
  type CyclePart,
} from '@/utils/keys';

interface CycleContextValue {
  cycle: Cycle;
  selectedDay: number;
  monthKey: string;
  halfKey: string;
  bounds: ReturnType<typeof cycleBounds>;
  setPart: (part: CyclePart) => void;
  shiftMonth: (delta: number) => void;
  setSelectedDay: (day: number) => void;
}

const CycleContext = createContext<CycleContextValue | null>(null);

function defaultDayForCycle(cycle: Cycle): number {
  const bounds = cycleBounds(cycle);
  const today = new Date();
  const isCurrentMonth =
    today.getFullYear() === cycle.year && today.getMonth() === cycle.monthIndex;
  if (isCurrentMonth && today.getDate() >= bounds.fromDay && today.getDate() <= bounds.toDay) {
    return today.getDate();
  }
  return bounds.fromDay;
}

export function CycleProvider({ children }: { children: React.ReactNode }) {
  const [cycle, setCycle] = useState<Cycle>(() => currentCycle());
  const [selectedDay, setSelectedDayState] = useState<number>(() =>
    defaultDayForCycle(currentCycle()),
  );

  const setPart = useCallback(
    (part: CyclePart) => {
      setCycle((previous) => {
        const next = { ...previous, part };
        if (previous.part === part) return previous;
        setSelectedDayState(defaultDayForCycle(next));
        return next;
      });
    },
    [],
  );

  const shiftMonth = useCallback(
    (delta: number) => {
      setCycle((previous) => {
        const next = addMonths(previous, delta);
        setSelectedDayState(defaultDayForCycle(next));
        return next;
      });
    },
    [],
  );

  const setSelectedDay = useCallback(
    (day: number) => {
      const bounds = cycleBounds(cycle);
      const clamped = Math.min(Math.max(day, bounds.fromDay), bounds.toDay);
      setSelectedDayState(clamped);
    },
    [cycle],
  );

  const value = useMemo<CycleContextValue>(() => {
    const bounds = cycleBounds(cycle);
    return {
      cycle,
      selectedDay,
      monthKey: cycleMonthKey(cycle),
      halfKey: cycleHalfKey(cycle),
      bounds,
      setPart,
      shiftMonth,
      setSelectedDay,
    };
  }, [cycle, selectedDay, setPart, shiftMonth, setSelectedDay]);

  return <CycleContext.Provider value={value}>{children}</CycleContext.Provider>;
}

export function useCycle(): CycleContextValue {
  const ctx = useContext(CycleContext);
  if (!ctx) throw new Error('useCycle must be used inside CycleProvider');
  return ctx;
}
