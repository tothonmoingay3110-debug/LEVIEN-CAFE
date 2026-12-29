"use client";

import { useEffect, useRef, useState } from "react";
import { useSiteData } from "@/components/SiteDataProvider";

const promotionSessionKey = "levien-promotion-session";
const promotionAttributionKey = "levien-promotion-attribution";

function promotionSession() {
  try {
    const current = window.sessionStorage.getItem(promotionSessionKey);
    if (current) return current;
    const next = crypto.randomUUID();
    window.sessionStorage.setItem(promotionSessionKey, next);
    return next;
  } catch {
    return crypto.randomUUID();
  }
}

function recordPromotion(promotionId: string, eventType: "impression" | "click") {
  void fetch("/api/promotions/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ promotionId, eventType, sessionKey: promotionSession() }),
    keepalive: eventType === "click",
  }).catch(() => undefined);
}

export function PromotionSlider() {
  const { promotions, content } = useSiteData();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const viewed = useRef(new Set<string>());

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (active >= promotions.length) setActive(0);
  }, [active, promotions.length]);

  useEffect(() => {
    if (promotions.length < 2 || paused || interacting || reducedMotion) return;
    const timer = window.setInterval(() => setActive((current) => (current + 1) % promotions.length), 5500);
    return () => window.clearInterval(timer);
  }, [promotions.length, paused, interacting, reducedMotion]);

  const promotion = promotions[active] || promotions[0];

  useEffect(() => {
    if (!promotion?.id || viewed.current.has(promotion.id)) return;
    viewed.current.add(promotion.id);
    recordPromotion(promotion.id, "impression");
  }, [promotion?.id]);

  if (!promotions.length) return null;
  const interaction = {
    onMouseEnter: () => setInteracting(true),
    onMouseLeave: () => setInteracting(false),
    onFocusCapture: () => setInteracting(true),
    onBlurCapture: (event: React.FocusEvent<HTMLElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setInteracting(false);
    },
  };
  const playback = promotions.length > 1 && !reducedMotion ? <button type="button" className="heroPlaybackButton" aria-label={paused ? 'Resume slideshow' : 'Pause slideshow'} onClick={() => setPaused(value => !value)}>
    <svg viewBox="0 0 20 20" aria-hidden="true">{paused ? <path d="m6 4 10 6-10 6z" /> : <><path d="M6 4v12M13 4v12" fill="none" stroke="currentColor" strokeWidth="3" /></>}</svg>
  </button> : null;
  const move = (step: number) => setActive((current) => (current + step + promotions.length) % promotions.length);
  const selectPromotion = () => {
    try {
      window.sessionStorage.setItem(promotionAttributionKey, JSON.stringify({
        promotionId: promotion.id,
        attributedAt: new Date().toISOString(),
      }));
    } catch {
      // Attribution must never prevent customers from reaching the menu.
    }
    recordPromotion(promotion.id, "click");
  };

  if (promotion.displayMode === "full_image" && promotion.image) {
    return <section className="heroSlider fullAdvertisement" aria-label="Current homepage content" {...interaction}>
      {playback}
      <a className="fullAdvertisementLink" href={promotion.linkUrl||"/menu"} onClick={selectPromotion}><picture>{promotion.mobileImage&&<source media="(max-width:650px)" srcSet={promotion.mobileImage}/>}<img src={promotion.image} alt={promotion.title||"LEVIEN CAFE advertisement"} onError={(event)=>{if(event.currentTarget.src!==promotion.image) event.currentTarget.src=promotion.image}}/></picture></a>
      {promotions.length>1&&<><button className="sliderArrow left" onClick={()=>move(-1)} aria-label="Previous slide">‹</button><button className="sliderArrow right" onClick={()=>move(1)} aria-label="Next slide">›</button><div className="sliderDots">{promotions.map((item,index)=><button key={item.id} className={index===active?"active":""} onClick={()=>setActive(index)} aria-label={`Show slide ${index+1}`}/>)}</div></>}
    </section>;
  }

  return (
    <section className="heroSlider" aria-label="Current homepage content" {...interaction}>
      {playback}
      <div className="heroPattern" />
      <button className="sliderArrow left" onClick={() => move(-1)} aria-label="Previous promotion">‹</button>
      <div className="heroCopy" key={`copy-${promotion.id}`}>
        <span className="eyebrow">{promotion.eyebrow}</span>
        <h1><span className="heroTitle">{promotion.title}</span><em>{promotion.priceText}</em></h1>
        <p>{promotion.description}</p>
        <div className="heroActions">{content.onlineOrderingEnabled && <a className="button gold" href={`/menu?promotion=${promotion.id}`} onClick={selectPromotion}>Order Now</a>}<a className="button ghost" href={`/menu?promotion=${promotion.id}`} onClick={selectPromotion}>View Menu</a></div>
        <div className="heroTrust"><span>✓ Made to order</span><span>✓ Pickup & delivery</span></div>
      </div>
      <div className={`heroVisual ${promotion.image ? "hasUploadedPromotion" : ""}`} key={`visual-${promotion.id}`}>
        <div className="visualHalo" />
        {promotion.image ? <img className="heroUploadedImage" src={promotion.image} alt={promotion.title} /> : <div className="heroBrandMark" aria-hidden="true"><span>LEVIEN</span><strong>CAFE</strong><small>Vietnamese coffee & bánh mì</small></div>}
        <div className="promoInfoCard"><span>{promotion.eyebrow}</span><strong>{promotion.title}</strong><small>{promotion.description}</small></div>
      </div>
      <button className="sliderArrow right" onClick={() => move(1)} aria-label="Next promotion">›</button>
      <div className="sliderDots">{promotions.map((item, index) => <button key={item.id} className={index === active ? "active" : ""} onClick={() => setActive(index)} aria-label={`Show promotion ${index + 1}`} />)}</div>
    </section>
  );
}
