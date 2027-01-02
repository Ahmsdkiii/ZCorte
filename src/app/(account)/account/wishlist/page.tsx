import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getWishlistItemsAction } from "@/actions/wishlist.actions";
import { WishlistGridView } from "@/components/organisms/Account/WishlistGridView";
import { buildPageMetadata } from "@/lib/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "My Wishlist — Saved Pieces",
  description: "View and manage your saved ZCorté technical pieces and move them to your bag.",
  path: "/account/wishlist",
});

export default async function AccountWishlistPage() {
  const result = await getWishlistItemsAction();

  if (!result.success || !result.data) {
    redirect("/login?callbackUrl=/account/wishlist");
  }

  return <WishlistGridView initialItems={result.data} />;
}
