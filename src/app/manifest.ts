import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Manoj Chinese Corner",
    short_name: "MCC Ledger",
    description:
      "Weekly expense, revenue, staff attendance, supplies, and investment tracker for Manoj Chinese Corner.",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f6f8",
    theme_color: "#b91c1c",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/logo.jpg",
        sizes: "512x512",
        type: "image/jpeg",
        purpose: "any",
      },
      {
        src: "/logo.jpg",
        sizes: "192x192",
        type: "image/jpeg",
        purpose: "maskable",
      },
    ],
  };
}
