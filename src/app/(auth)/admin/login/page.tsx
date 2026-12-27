import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthSplitLayout } from "@/components/organisms/Auth/AuthSplitLayout";
import { LoginForm } from "@/components/organisms/Auth/LoginForm";
import { buildPageMetadata } from "@/lib/metadata";

export const metadata: Metadata = {
  ...buildPageMetadata({
    title: "Owner Studio Sign In — ZCorté Command Center",
    description:
      "Authorized Owner portal for ZCorté order dispatch, inventory, store settings, and Telegram operations.",
    path: "/admin/login",
    image: "/images/apex/tactix-access.jpeg",
  }),
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminLoginPage() {
  return (
    <AuthSplitLayout
      variant="owner"
      image="/images/apex/tactix-access.jpeg"
      imageAlt="ZCorté Owner Studio technical garment detail"
      eyebrow="ZCORTÉ / OWNER STUDIO"
      headline="Command access."
    >
      <Suspense fallback={<div className="min-h-[300px]" aria-hidden="true" />}>
        <LoginForm portal="admin" />
      </Suspense>
    </AuthSplitLayout>
  );
}
