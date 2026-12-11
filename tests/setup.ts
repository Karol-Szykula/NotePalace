/**
 * Global jest setup: silences console.warn and console.log in every suite.
 *
 * Production code logs routine diagnostics (e.g. Anki duplicate notes),
 * which would drown real test failures in noise. console.error stays loud
 * on purpose - it usually signals genuine trouble worth seeing.
 */
import "@testing-library/jest-dom";
import { webcrypto } from "crypto";

class ResizeObserverStub implements ResizeObserver {
  disconnect(): void {}
  observe(): void {}
  unobserve(): void {}
}

if (!("ResizeObserver" in globalThis)) {
  Object.defineProperty(globalThis, "ResizeObserver", {
    configurable: true,
    value: ResizeObserverStub,
    writable: true,
  });
}

if (!("requestAnimationFrame" in globalThis)) {
  Object.defineProperty(globalThis, "requestAnimationFrame", {
    configurable: true,
    value: (callback: FrameRequestCallback): number =>
      window.setTimeout(() => callback(0), 0),
    writable: true,
  });
  Object.defineProperty(globalThis, "cancelAnimationFrame", {
    configurable: true,
    value: (frame: number): void => {
      window.clearTimeout(frame);
    },
    writable: true,
  });
}

if (!globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis, "crypto", {
    configurable: true,
    value: webcrypto,
    writable: true,
  });
}

beforeEach(() => {
  // jest.spyOn(console, "warn").mockImplementation(() => undefined);
  //  jest.spyOn(console, "log").mockImplementation(() => undefined);
});
