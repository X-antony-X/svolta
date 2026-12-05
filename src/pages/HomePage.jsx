import HeroSection from "../components/home/HeroSection";
import OffersSection from "../components/home/OffersSectoin";
import Categories from "../components/home/Categories";
import BundlesSlider from "../components/home/BundlesSlider";
import BestSellersSlider from "../components/home/BestSellersSlider";

const heroSlides = [
  {
    id: "signature-scent",
    type: "image",
    url: "/assets/images/hero/signature-scent.jpg",
    title: "Find Your Signature Scent",
    desc: "Discover the world of SVOLTA",
    ctaLabel: "Shop fragrances",
    ctaHref: "/shop",
  },
];

export default function HomePage() {
    return (
        <>
            <HeroSection slides={heroSlides} />
            <OffersSection offers={[]} isLoading={false} error={null} currency="EGP" shopHref="/shop" />
            <BundlesSlider />
            <BestSellersSlider />
            <Categories />
        </>
    )
}