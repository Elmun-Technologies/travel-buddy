import { expect, it } from "vitest";
import { acquireStream } from "./stream-cap";

it("caps live streams per person and frees a slot on release (once)", () => {
  const releases = Array.from({ length: 6 }, () => acquireStream("u-cap"));
  expect(releases.every(Boolean)).toBe(true);
  expect(acquireStream("u-cap")).toBeNull();
  expect(acquireStream("someone-else")).not.toBeNull();
  releases[0]!();
  releases[0]!(); // a second call must not free two slots
  expect(acquireStream("u-cap")).not.toBeNull();
  expect(acquireStream("u-cap")).toBeNull();
});
