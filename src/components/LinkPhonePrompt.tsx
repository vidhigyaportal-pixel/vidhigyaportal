import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { claimPendingPhone, clearPhoneProof, pendingPhone } from "@/lib/phoneProof";
import { phoneTail } from "../../supabase/functions/_shared/phone-identity";

interface Props {
  userId: string | null;
  /** null until the server has answered. */
  role: string | null;
  /** Shared exam machines are never asked. */
  kiosk: boolean;
}

/**
 * Asks before a number verified on the login screen is linked to the account that
 * has just signed in: on a shared computer these may be two different people.
 */
export function LinkPhonePrompt({ userId, role, kiosk }: Props) {
  const [phone, setPhone] = useState<string | null>(null);

  useEffect(() => {
    setPhone(null);
    if (!userId || !role) return;
    const waiting = pendingPhone();
    if (!waiting) return;
    // Staff and kiosk sessions never take a number this way.
    if (role !== "student" || kiosk) {
      clearPhoneProof();
      return;
    }
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("phone_e164, phone_verified")
        .eq("user_id", userId)
        .maybeSingle();
      if (cancelled) return;
      if (data?.phone_verified && phoneTail(data.phone_e164) === waiting) clearPhoneProof();
      else setPhone(waiting);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, role, kiosk]);

  const decline = () => {
    clearPhoneProof();
    setPhone(null);
  };

  const link = async () => {
    setPhone(null);
    const linked = await claimPendingPhone(supabase);
    if (linked) toast.success("Phone number linked. You can now sign in with an OTP.");
    else toast.error("Could not link this number. If your profile shows a different number, change it there first.");
  };

  return (
    <AlertDialog open={!!phone}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Link +91 {phone} to this account?</AlertDialogTitle>
          <AlertDialogDescription>
            This number was just verified on this device. Whoever holds it will be able to sign in to this
            account and reset its password. Link it only if it is your number.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={decline}>Do not link</AlertDialogCancel>
          <AlertDialogAction onClick={link}>Link number</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
