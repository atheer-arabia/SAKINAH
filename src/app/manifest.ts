import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "سَكِينَة | رفيق المسلم اليومي",
    short_name: "سكينة",
    description: "منظومة إسلامية يومية متكاملة للعبادة والطمأنينة وأعمال الخير.",
    lang: "ar",
    dir: "rtl",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#063b32",
    theme_color: "#063b32",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
