import { describe, expect, it } from "vitest";
import { deepClone, deepEqual, getByPath, setByPath, unsetByPath } from "../src/core/path";

describe("path helpers", () => {
  it("reads nested values", () => {
    const obj = { user: { address: { city: "Kyiv" } }, items: [{ n: 1 }] };
    expect(getByPath(obj, "user.address.city")).toBe("Kyiv");
    expect(getByPath(obj, "items.0.n")).toBe(1);
    expect(getByPath(obj, "missing.path")).toBeUndefined();
  });

  it("writes nested values, creating intermediates", () => {
    const obj: any = {};
    setByPath(obj, "user.address.city", "Lviv");
    expect(obj.user.address.city).toBe("Lviv");
    setByPath(obj, "items.0.name", "a");
    expect(Array.isArray(obj.items)).toBe(true);
    expect(obj.items[0].name).toBe("a");
  });

  it("supports bracket notation", () => {
    const obj: any = {};
    setByPath(obj, "items[1].name", "b");
    expect(obj.items[1].name).toBe("b");
  });

  it("unsets array items via splice", () => {
    const obj: any = { items: [1, 2, 3] };
    unsetByPath(obj, "items.1");
    expect(obj.items).toEqual([1, 3]);
  });

  it("deep clones without sharing references", () => {
    const obj = { a: { b: 1 }, d: new Date(0), list: [{ x: 1 }] };
    const clone = deepClone(obj);
    expect(clone).toEqual(obj);
    expect(clone.a).not.toBe(obj.a);
    expect(clone.list[0]).not.toBe(obj.list[0]);
    expect(clone.d.getTime()).toBe(0);
  });

  it("compares structurally", () => {
    expect(deepEqual({ a: [1, 2] }, { a: [1, 2] })).toBe(true);
    expect(deepEqual({ a: [1, 2] }, { a: [1, 3] })).toBe(false);
    expect(deepEqual(new Date(0), new Date(0))).toBe(true);
  });
});
