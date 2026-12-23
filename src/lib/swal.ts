import Swal from "sweetalert2";
import type { SweetAlertOptions, SweetAlertResult } from "sweetalert2";

/* SweetAlert follows the page theme. The site sets the `dark` class on
   <html>, and SweetAlert's own "auto" would instead follow the computer's
   setting, which can differ. So the class decides, and globals.css restyles
   the popup to match our zinc palette. */
export function swalTheme(): "dark" | "light" {
  if (typeof document === "undefined") return "dark";
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

export function swalFire(options: SweetAlertOptions): Promise<SweetAlertResult> {
  return Swal.fire({ theme: swalTheme(), ...options });
}

/* The old delete-data dialog asked the admin to type DELETE before the button
   unlocked. Returns the typed word, or null when cancelled. */
export async function confirmByTyping(word: string): Promise<boolean> {
  const res = await swalFire({
    title: "Delete all election data?",
    html: `<p style="margin:0 0 12px">Every vote will be removed. This cannot be undone.</p>
      <p style="margin:0 0 8px">Type <strong>${word}</strong> to confirm.</p>`,
    input: "text",
    inputPlaceholder: word,
    inputAttributes: { autocapitalize: "off", autocorrect: "off", spellcheck: "false" },
    showCancelButton: true,
    confirmButtonColor: "#dc2626",
    confirmButtonText: "Delete",
    cancelButtonText: "Cancel",
    didOpen: () => {
      const confirmBtn = Swal.getConfirmButton();
      const input = Swal.getInput();
      if (confirmBtn) confirmBtn.disabled = true;
      input?.focus();
      input?.addEventListener("input", () => {
        if (confirmBtn) confirmBtn.disabled = input.value.trim() !== word;
      });
    },
    preConfirm: () => String((Swal.getInput()?.value ?? "").trim()),
  });
  return res.isConfirmed && String(res.value).trim() === word;
}
