"use client";

import { useEffect, useState } from "react";

/** True after the first client render, once persisted state has loaded from localStorage. */
export function useHydrated() {
  const [ok, setOk] = useState(false);
  useEffect(() => setOk(true), []);
  return ok;
}
