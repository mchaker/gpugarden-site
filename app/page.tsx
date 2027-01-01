import HomePageClient from "../components/HomePageClient";
import { getServiceCatalog } from "../lib/services";
import { getSiteConfig } from "../lib/site";

export default async function Home() {
  const [catalog, siteConfig] = await Promise.all([
    getServiceCatalog(),
    getSiteConfig(),
  ]);
  const currentYear = new Date().getFullYear();

  return (
    <HomePageClient
      serviceGroups={catalog.groups}
      categoryLabels={catalog.categoryLabels}
      siteConfig={siteConfig}
      currentYear={currentYear}
    />
  );
}
