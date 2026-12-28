import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return [
    { url: "https://restaurant-template-seven-kohl.vercel.app/", lastModified, changeFrequency: "weekly", priority: 1 },

  ];
}
