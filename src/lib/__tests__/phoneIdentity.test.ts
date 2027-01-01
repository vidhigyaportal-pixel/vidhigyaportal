import { describe, expect, it } from "vitest";
import {
  newPhoneProof,
  staffPhoneFields,
  studentOrParentFilter,
  toIndianE164,
} from "../../../supabase/functions/_shared/phone-identity";

describe("toIndianE164", () => {
  it("normalises the usual ways of writing an Indian mobile number", () => {
    for (const written of ["9876543210", "09876543210", "919876543210", "+91 98765 43210"]) {
      expect(toIndianE164(written)).toBe("+919876543210");
    }
  });
  it("returns null for anything else", () => {
    for (const written of ["", "12345", "1234567890", null, undefined]) expect(toIndianE164(written)).toBeNull();
  });
});

describe("staffPhoneFields", () => {
  it("marks numbers staff entered as verified", () => {
    expect(staffPhoneFields({ phone: "9876543210", parent_phone: "9123456780" })).toEqual({
      phone: "9876543210", phone_e164: "+919876543210", phone_verified: true,
      parent_phone: "9123456780", parent_phone_e164: "+919123456780", parent_phone_verified: true,
    });
  });
  it("leaves the status of an unchanged number alone", () => {
    const fields = staffPhoneFields(
      { phone: "+919876543210", parent_phone: "9000000001" },
      { phone: "9876543210", parent_phone: "9123456780" },
    );
    expect(fields).toEqual({
      phone: "+919876543210",
      parent_phone: "9000000001", parent_phone_e164: "+919000000001", parent_phone_verified: true,
    });
  });
  it("clears the login number when staff remove or mistype it", () => {
    expect(staffPhoneFields({ phone: "" }, { phone: "9876543210" })).toEqual({
      phone: null, phone_e164: null, phone_verified: false,
    });
    expect(staffPhoneFields({ phone: "12345" })).toEqual({ phone: "12345", phone_e164: null, phone_verified: false });
  });
  it("ignores numbers that were not sent", () => {
    expect(staffPhoneFields({}, { phone: "9876543210" })).toEqual({});
  });
});

describe("login lookups", () => {
  it("only matches verified numbers", () => {
    expect(studentOrParentFilter("+919876543210")).toBe(
      "and(phone_verified.eq.true,phone_e164.eq.+919876543210),and(parent_phone_verified.eq.true,parent_phone_e164.eq.+919876543210)",
    );
  });
  it("issues a random token and the hash the database keeps", async () => {
    const a = await newPhoneProof();
    const b = await newPhoneProof();
    expect(a.token).toMatch(/^[0-9a-f]{64}$/);
    expect(a.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(a.hash).not.toBe(a.token);
    expect(a.token).not.toBe(b.token);
  });
});
