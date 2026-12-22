import { describe, it, expect } from "vitest";
import { parseClassFromBatchCode, classFromBatchCodes } from "./batchClass";

describe("parseClassFromBatchCode", () => {
  it("parses Vidhigya PAN-India codes", () => {
    expect(parseClassFromBatchCode("CLAT-XI")).toBe("XI");
    expect(parseClassFromBatchCode("CLAT-XII")).toBe("XII");
    expect(parseClassFromBatchCode("IPM-XIII")).toBe("XIII");
    expect(parseClassFromBatchCode("CLATPG-PG")).toBe("PG");
    expect(parseClassFromBatchCode("CUET-XII-E")).toBe("XII");
  });
  it("returns null when zero or several segments match", () => {
    expect(parseClassFromBatchCode("CLAT")).toBeNull();
    expect(parseClassFromBatchCode("CLATPG")).toBeNull();
    expect(parseClassFromBatchCode("demo")).toBeNull();
    expect(parseClassFromBatchCode("XI-XII")).toBeNull();
    expect(parseClassFromBatchCode(null)).toBeNull();
    expect(parseClassFromBatchCode("")).toBeNull();
  });
});

describe("classFromBatchCodes", () => {
  it("returns the single shared class", () => {
    expect(classFromBatchCodes(["CLAT-XII", "IPM-XII", "TEST"])).toBe("XII");
  });
  it("returns null for mixed or unparseable sets", () => {
    expect(classFromBatchCodes(["CLAT-XI", "CLAT-XII"])).toBeNull();
    expect(classFromBatchCodes(["demo", null])).toBeNull();
    expect(classFromBatchCodes([])).toBeNull();
  });
});
