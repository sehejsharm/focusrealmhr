"use client";

import Image from "next/image";
import logo from "@/public/focus-realm-logo.png";
import { formatLongDate } from "@/lib/onboarding/contract";
import { LETTERHEAD } from "@/lib/onboarding/letterhead";
import type { CertificateText } from "@/lib/onboarding/types";

/** A paper-like rendering of the draft, so founders approve what will be printed. */
export default function CertificatePreview({ text }: { text: CertificateText }) {
  const issued = formatLongDate(new Date(text.issuedOn));
  const sans = { fontFamily: "Arial, Helvetica, sans-serif" } as const;
  const serif = { fontFamily: "Georgia, 'Times New Roman', serif" } as const;

  if (text.kind === "completion") {
    return (
      <div
        className="rounded-lg p-2 text-sm leading-relaxed"
        style={{ backgroundColor: "var(--paper)", color: "var(--paper-ink)" }}
      >
        <div className="rounded-md border-4 border-double p-5 text-center sm:p-7" style={{ borderColor: "#024AAC", ...serif }}>
          <Image src={logo} unoptimized alt="Focus Realm" width={28} height={40} className="mx-auto" />
          <p className="mt-2 text-[10px] font-bold tracking-[0.3em]" style={{ color: "#0B1F3A", ...sans }}>
            FOCUS REALM
          </p>
          <p className="text-[8px] tracking-[0.2em]" style={{ color: "#024AAC", ...sans }}>
            {LETTERHEAD.tagline}
          </p>
          <p className="mt-3 text-xl font-bold" style={{ color: "#0B1F3A" }}>
            {text.title}
          </p>
          <p className="mt-2 italic" style={{ color: "var(--paper-muted)" }}>
            This is to certify that
          </p>
          <p className="mt-1 text-2xl font-bold" style={{ color: "#0B1F3A" }}>
            {text.recipientName}
          </p>
          {text.paragraphs.map((p, i) => (
            <p key={i} className="mt-2">
              {p}
            </p>
          ))}
          <p className="mt-4 text-xs" style={{ color: "var(--paper-muted)", ...sans }}>
            {text.signatory.name}, {text.signatory.designation} · Date of issue {issued} · No.{" "}
            {text.serial}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="rounded-lg p-5 text-[13px] leading-relaxed sm:p-7"
      style={{ backgroundColor: "var(--paper)", color: "#1F2937", ...sans }}
    >
      {/* The letterhead. */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Image src={logo} unoptimized alt="" width={20} height={28} />
          <div>
            <p className="text-base leading-tight font-bold" style={{ color: "#0B1F3A" }}>
              {LETTERHEAD.name}
            </p>
            <p className="text-[7px] tracking-[0.18em]" style={{ color: "#024AAC" }}>
              {LETTERHEAD.tagline}
            </p>
          </div>
        </div>
        <div className="text-right text-[9px] leading-snug" style={{ color: "#5B6675" }}>
          <p>{LETTERHEAD.web}</p>
          <p>{LETTERHEAD.email}</p>
          <p>{LETTERHEAD.phone}</p>
        </div>
      </div>
      <div className="mt-2 h-px" style={{ backgroundColor: "#024AAC" }} />
      <div className="mt-0.5 h-[3px] w-14" style={{ backgroundColor: "#53BAFA" }} />

      <div className="mt-5 flex justify-between gap-3 text-xs">
        <span>{issued}</span>
        <span style={{ color: "#5B6675" }}>Ref. No.: {text.serial}</span>
      </div>
      {text.subject ? (
        <>
          <p className="mt-4 text-center font-bold underline" style={{ color: "#0B1F3A" }}>
            {(text.salutation ?? "To Whom It May Concern").toUpperCase()}
          </p>
          <p className="mt-3 font-bold" style={{ color: "#0B1F3A" }}>
            Subject: {text.subject}
          </p>
        </>
      ) : (
        <>
          <p className="mt-3 text-base font-bold" style={{ color: "#0B1F3A" }}>
            {text.title}
          </p>
          {text.salutation && <p className="mt-3">{text.salutation}</p>}
        </>
      )}
      {text.paragraphs.map((p, i) => (
        <p key={i} className="mt-3 text-justify whitespace-pre-line">
          {p}
        </p>
      ))}
      {text.closing && <p className="mt-4">{text.closing}</p>}
      <p className="font-bold" style={{ color: "#0B1F3A" }}>
        For Focus Realm
      </p>
      <p className="mt-3 text-xl italic" style={{ color: "#0B1F3A", ...serif }}>
        {text.signatory.name}
      </p>
      <p className="font-bold" style={{ color: "#0B1F3A" }}>
        {text.signatory.name}
      </p>
      <p style={{ color: "#5B6675" }}>{text.signatory.designation}, Focus Realm</p>
      {(text.signatory.contactPhone || text.signatory.contactEmail) && (
        <p style={{ color: "#5B6675" }}>
          {[text.signatory.contactPhone, text.signatory.contactEmail].filter(Boolean).join(" · ")}
        </p>
      )}

      <div className="mt-6 border-t pt-2 text-center text-[9px]" style={{ borderColor: "#53BAFA", color: "#5B6675" }}>
        <span className="font-bold" style={{ color: "#0B1F3A" }}>
          {LETTERHEAD.name}
        </span>{" "}
        | {LETTERHEAD.address} | {LETTERHEAD.web} | {LETTERHEAD.email}
      </div>
    </div>
  );
}
