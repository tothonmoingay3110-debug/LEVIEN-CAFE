"use client";

import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { MenuExplorer } from "@/components/MenuExplorer";
import { useSiteData } from "@/components/SiteDataProvider";
import { SeasonalAccent } from '@/components/SeasonalAccent';

export default function MenuPage() {
  const { content } = useSiteData();
  return (
    <><Header /><main><section className="menuHero"><SeasonalAccent placement="menu" /><div><span className="sectionLabel">{content.onlineOrderingEnabled ? "Made fresh in Philadelphia" : "Browse our menu"}</span><h1>The {content.storeName} menu</h1><p>{content.onlineOrderingEnabled ? "Vietnamese coffee, handcrafted drinks, fresh bánh mì and savory favorites." : "Online ordering is closed right now. You can still explore everything we serve."}</p></div></section><section className="section menuPageSection"><MenuExplorer /></section></main><Footer /></>
  );
}
