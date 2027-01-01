import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { withAuthRetry } from "../_shared/retry.ts";
import { disallowedCourseIds, isStaffAccount } from "../_shared/account-guard.ts";
import { staffPhoneFields } from "../_shared/phone-identity.ts";
import { hasPermission, isSuspended, loadAccount } from "../_shared/permissions.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json(401, { error: "Unauthorized" });
    const token = authHeader.replace("Bearer ", "").trim();

    const admin = createClient(supabaseUrl, serviceKey);
    // getUser() verifies the token's signature; decoding it would not.
    const { data: authUser, error: authUserErr } = await withAuthRetry(() => admin.auth.getUser(token));
    if (authUserErr || !authUser?.user) return json(401, { error: "Unauthorized" });
    const userData = { user: authUser.user };
    const callerId = authUser.user.id;

    const { data: isAdmin } = await admin.rpc("has_role", { _user_id: callerId, _role: "admin" });
    const { data: isSuper } = await admin.rpc("has_role", { _user_id: callerId, _role: "super_admin" });
    const isPlatformAdmin = !!isAdmin || !!isSuper;

    // Centre admins run the same Students screen as platform admins, so they
    // need this function too (emails, edit, delete) — but strictly limited to
    // students of the centre(s) they staff. Without this they got a blanket
    // 403: no email column, and Edit/Delete silently failed.
    let staffCentreIds: string[] = [];
    if (!isPlatformAdmin) {
      const { data: staffRows } = await admin
        .from("centre_staff")
        .select("centre_id")
        .eq("user_id", callerId);
      staffCentreIds = (staffRows ?? [])
        .map((r: { centre_id: string | null }) => r.centre_id)
        .filter((x): x is string => !!x);
      if (!staffCentreIds.length) return json(403, { error: "Only admins can manage students" });
      if (await isSuspended(admin, callerId)) return json(403, { error: "This centre is currently suspended" });
    }

    // Custom roles: platform admins need the Students or Users permission, centre
    // staff the Students permission at the student's own centre.
    const allowedAt = new Map<string, boolean>();
    const may = async (action: "view" | "edit" | "delete", centreId: string | null) => {
      const key = `${action}:${centreId}`;
      let ok = allowedAt.get(key);
      if (ok === undefined) {
        ok = await hasPermission(admin, callerId, "students", action, centreId) ||
          (centreId === null && await hasPermission(admin, callerId, "users", action));
        allowedAt.set(key, ok);
      }
      return ok;
    };

    /** True when the caller may take this action on the target student. */
    const inCallerScope = async (uid: string, action: "edit" | "delete") => {
      if (isPlatformAdmin) return may(action, null);
      const { data: p } = await admin
        .from("profiles")
        .select("centre_id")
        .eq("user_id", uid)
        .maybeSingle();
      return !!p?.centre_id && staffCentreIds.includes(p.centre_id) && (await may(action, p.centre_id));
    };

    const body = await req.json();
    const action: string = body?.action;

    // Ensure target user is a student. Admins may not be touched by anyone here;
    // centre staff may not touch any staff account (their centre admin included).
    const ensureStudent = async (uid: string) => {
      const account = await loadAccount(admin, uid);
      if (account.roles.includes("super_admin") || account.roles.includes("admin")) return false;
      return isPlatformAdmin || !isStaffAccount(account);
    };

    if (action === "get_emails") {
      let ids: string[] = Array.isArray(body?.user_ids) ? body.user_ids : [];
      if (!ids.length) return json(200, { emails: {} });
      if (isPlatformAdmin) {
        if (!(await may("view", null))) return json(403, { error: "Your role does not allow viewing students" });
      } else {
        // Never hand a centre admin an email for a student outside their centre.
        const viewable: string[] = [];
        for (const centreId of staffCentreIds) {
          if (await may("view", centreId)) viewable.push(centreId);
        }
        const { data: scoped } = await admin
          .from("profiles")
          .select("user_id")
          .in("user_id", ids)
          .in("centre_id", viewable);
        const allowedIds = new Set((scoped ?? []).map((r: { user_id: string }) => r.user_id));
        ids = ids.filter((id) => allowedIds.has(id));
        if (!ids.length) return json(200, { emails: {} });
      }
      const { data: usersList } = await admin.auth.admin.listUsers({ perPage: 1000 });
      const map: Record<string, string | null> = {};
      ids.forEach((id) => {
        const u = usersList?.users.find((x) => x.id === id);
        map[id] = u?.email ?? null;
      });
      return json(200, { emails: map });
    }

    if (action === "update") {
      const user_id = String(body?.user_id ?? "");
      if (!user_id) return json(400, { error: "user_id required" });
      if (!(await ensureStudent(user_id))) return json(403, { error: "Target is not a student" });
      if (!(await inCallerScope(user_id, "edit"))) return json(403, { error: "You may not edit this student" });

      const allowed = ["full_name", "father_name", "roll_number", "dob", "phone", "parent_phone", "target_exam", "class_level", "city", "country", "plan", "goal", "centre_id", "batch_id", "batch_label"];
      const update: Record<string, unknown> = { user_id };
      for (const k of allowed) {
        if (body?.[k] !== undefined) update[k] = body[k];
      }
      // A centre admin must not be able to move a student into another centre.
      if (!isPlatformAdmin && update.centre_id !== undefined) {
        if (!staffCentreIds.includes(String(update.centre_id))) {
          return json(403, { error: "Cannot move a student to another centre" });
        }
      }

      // Centre staff may only set batches of their own centre, shared batches, or
      // ones the student already has, and only courses a centre may give out.
      if (!isPlatformAdmin) {
        const wantedBatches: string[] = (Array.isArray(body?.batch_ids) ? body.batch_ids : [body?.batch_id])
          .map((x: unknown) => String(x ?? "").trim())
          .filter((x: string) => x.length > 0);
        const [{ data: owned }, { data: held }, { data: prof }] = await Promise.all([
          wantedBatches.length
            ? admin.from("course_batches").select("id, centre_id, course_id").in("id", wantedBatches)
            : Promise.resolve({ data: [] }),
          admin.from("student_batches").select("batch_id").eq("user_id", user_id),
          admin.from("profiles").select("batch_id").eq("user_id", user_id).maybeSingle(),
        ]);
        const alreadyHas = new Set((held ?? []).map((r: { batch_id: string }) => r.batch_id));
        if (prof?.batch_id) alreadyHas.add(prof.batch_id);
        const known = new Map(
          (owned ?? []).map((b: { id: string; centre_id: string | null }) => [b.id, b.centre_id]),
        );
        const foreign = wantedBatches.some((id) => {
          if (alreadyHas.has(id)) return false;
          const centre = known.get(id);
          return centre === undefined || (centre !== null && !staffCentreIds.includes(centre as string));
        });
        if (foreign) return json(403, { error: "Cannot assign a batch from another centre" });

        if (Array.isArray(body?.course_ids) && body.course_ids.length) {
          const requested: string[] = body.course_ids.map((x: unknown) => String(x ?? "").trim()).filter(Boolean);
          const [{ data: courses }, { data: enrolled }] = await Promise.all([
            admin.from("courses").select("id, centre_id, is_global, price, mode").in("id", requested),
            admin.from("enrollments").select("course_id").eq("user_id", user_id).eq("is_active", true),
          ]);
          const refused = disallowedCourseIds({
            requested,
            courses: courses ?? [],
            staffCentreIds,
            batchCourseIds: (owned ?? []).map((b: { course_id: string | null }) => b.course_id ?? ""),
            currentCourseIds: (enrolled ?? []).map((e: { course_id: string }) => e.course_id),
          });
          if (refused.length) return json(403, { error: "A centre cannot give this course. Paid online courses and other centres' courses are handled by HQ." });
        }
      }

      // Multi-batch membership (student_batches). profiles.batch_id is kept as
      // the deprecated "primary" batch: keep the current primary while it's
      // still selected, otherwise prefer a classroom batch over a
      // test-series-only one (AITS etc.) so a test series never becomes the
      // student's home batch.
      let batchIds: string[] | null = null;
      if (Array.isArray(body?.batch_ids)) {
        batchIds = Array.from(new Set(
          (body.batch_ids as unknown[])
            .map((x) => String(x ?? "").trim())
            .filter((x) => x.length > 0),
        ));
        const { data: cur } = await admin
          .from("profiles")
          .select("batch_id")
          .eq("user_id", user_id)
          .maybeSingle();
        const currentPrimary = (cur?.batch_id as string | null) ?? null;
        let primary: string | null = null;
        if (currentPrimary && batchIds.includes(currentPrimary)) {
          primary = currentPrimary;
        } else if (batchIds.length) {
          const { data: bRows } = await admin
            .from("course_batches")
            .select("id, course:courses(included_services)")
            .in("id", batchIds);
          const testSeriesOnly = new Set(
            (bRows ?? [])
              .filter((b: any) => {
                const svc = b.course?.included_services;
                return Array.isArray(svc) && svc.length > 0 && svc.every((s: string) => s === "test_series");
              })
              .map((b: any) => b.id as string),
          );
          primary = batchIds.find((id) => !testSeriesOnly.has(id)) ?? batchIds[0];
        }
        update.batch_id = primary;
      }
      // A number staff changed here is one the student can sign in with.
      if (update.phone !== undefined || update.parent_phone !== undefined) {
        const { data: numbers, error: nErr } = await admin
          .from("profiles").select("phone, parent_phone").eq("user_id", user_id).maybeSingle();
        if (nErr) throw nErr;
        Object.assign(update, staffPhoneFields(update, numbers ?? {}));
      }
      if (Object.keys(update).length > 1) {
        const { error: pErr } = await admin
          .from("profiles")
          .upsert(update, { onConflict: "user_id" });
        if (pErr) throw pErr;
      }

      // Sync batch memberships if provided. Runs after the profile write: the
      // trg_sync_primary_batch trigger has already mirrored the primary, and
      // only batches explicitly deselected in the UI are removed here.
      if (batchIds) {
        if (batchIds.length > 0) {
          const rows = batchIds.map((batch_id) => ({ user_id, batch_id }));
          const { error: sbErr } = await admin
            .from("student_batches")
            .upsert(rows, { onConflict: "user_id,batch_id", ignoreDuplicates: true });
          if (sbErr) throw sbErr;
        }
        let dq = admin.from("student_batches").delete().eq("user_id", user_id);
        if (batchIds.length > 0) dq = dq.not("batch_id", "in", `(${batchIds.join(",")})`);
        const { error: sdErr } = await dq;
        if (sdErr) throw sdErr;
      }

      // Sync course enrollments if provided
      if (Array.isArray(body?.course_ids)) {
        const courseIds: string[] = (body.course_ids as unknown[])
          .map((x) => String(x ?? "").trim())
          .filter((x) => x.length > 0);

        if (courseIds.length > 0) {
          const rows = courseIds.map((course_id) => ({ user_id, course_id, is_active: true }));
          const { error: eErr } = await admin
            .from("enrollments")
            .upsert(rows, { onConflict: "user_id,course_id" });
          if (eErr) throw eErr;
        }

        // Deactivate any active enrollments not in the new set
        let q = admin
          .from("enrollments")
          .update({ is_active: false })
          .eq("user_id", user_id)
          .eq("is_active", true);
        if (courseIds.length > 0) {
          q = q.not("course_id", "in", `(${courseIds.join(",")})`);
        }
        const { error: dErr } = await q;
        if (dErr) throw dErr;
      }

      return json(200, { success: true });
    }

    if (action === "delete") {
      const user_id = String(body?.user_id ?? "");
      if (!user_id) return json(400, { error: "user_id required" });
      if (user_id === userData.user.id) return json(400, { error: "Cannot delete yourself" });
      if (!(await ensureStudent(user_id))) return json(403, { error: "Target is not a student" });
      if (!(await inCallerScope(user_id, "delete"))) return json(403, { error: "You may not delete this student" });
      // Cleanup roles then delete auth user (profile cascades via FK)
      await admin.from("user_roles").delete().eq("user_id", user_id);
      const { error: dErr } = await withAuthRetry(() => admin.auth.admin.deleteUser(user_id));
      if (dErr) throw dErr;
      return json(200, { success: true });
    }

    return json(400, { error: "Unknown action" });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return json(500, { error: msg });
  }
});
