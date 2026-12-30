import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import CourseEnquiryDialog from "@/components/CourseEnquiryDialog";

const auth = vi.hoisted(() => ({ user: null as { id: string } | null }));
const tables = vi.hoisted(() => [] as string[]);

vi.mock("@/context/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      tables.push(table);
      return { select: () => ({ order: () => Promise.resolve({ data: [] }) }) };
    },
  },
}));
vi.mock("@/components/CouponInput", () => ({ default: () => null }));

const show = (price: number) =>
  render(
    <MemoryRouter>
      <CourseEnquiryDialog open onOpenChange={() => {}} course={{ id: "c1", name: "Aspire", price }} />
    </MemoryRouter>,
  );

describe("CourseEnquiryDialog", () => {
  beforeEach(() => {
    auth.user = null;
    tables.length = 0;
  });

  it("takes an enquiry, not an enrolment, from a signed-in student when the fee is unpublished", () => {
    auth.user = { id: "u1" };
    show(0);
    expect(screen.getByText("Course enquiry")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /pay/i })).toBeNull();
    expect(tables).not.toContain("enrollments");
  });

  it("sends a signed-in student of a priced course to payment", () => {
    auth.user = { id: "u1" };
    show(1000);
    expect(screen.getByRole("button", { name: /pay ₹1,000/i })).toBeInTheDocument();
  });

  it("asks a visitor to enquire and verify for a priced course", () => {
    show(1000);
    expect(screen.getByText("Enquiry & Enrollment")).toBeInTheDocument();
  });
});
