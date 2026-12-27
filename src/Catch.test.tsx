// @vitest-environment jsdom
/** A screen that cannot be drawn: a line and "Load again", never a blank page. */
import { act, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

import { I18nProvider } from "./i18n/index.tsx";
import { Catch, drawLoadAgain } from "./Catch.tsx";

it("says so when a screen's file is gone, and loads the page again on a press", async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const Gone = lazy(() => Promise.reject(new TypeError("Failed to fetch dynamically imported module")));
  const again = vi.fn();
  const box = document.body.appendChild(document.createElement("div"));
  const root = createRoot(box);
  await act(async () => root.render(<I18nProvider><Catch again={again}><Suspense fallback={null}><Gone /></Suspense></Catch></I18nProvider>));
  expect(box.querySelector("[data-load-again] h1")!.textContent).not.toBe("");
  await act(async () => box.querySelector("button")!.click());
  expect(again).toHaveBeenCalledTimes(1);
  await act(async () => root.unmount());
  vi.restoreAllMocks();
});

it("draws the same where the app's start itself could not be loaded", async () => {
  const again = vi.fn();
  const box = document.body.appendChild(document.createElement("div"));
  await act(async () => drawLoadAgain(box, again));
  await act(async () => box.querySelector("button")!.click());
  expect(again).toHaveBeenCalledTimes(1);
});
